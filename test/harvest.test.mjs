import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULTS } from "../src/constants.js";
import { buildTemplateDraft } from "../src/delta.js";
import { enableDefaultInbox, harvestDelta, saveInboxDraft, saveTutorCandidate, dismissCandidate } from "../src/harvest.js";
import { promoteDraft } from "../src/inbox.js";
import { LocalScheduler } from "../src/local-scheduler.js";
import { CardPool } from "../src/pool.js";
import { SubjectIndex } from "../src/subjects.js";

function parseListCache(content) {
    const lines = content.split("\n");
    const listItems = [];
    const stack = [];
    for (let i = 0; i < lines.length; i++) {
        const m = /^(\s*)(?:[-*+]|\d+[.)])\s+/.exec(lines[i]);
        if (!m) continue;
        const indent = m[1].replace(/\t/g, "    ").length;
        while (stack.length && stack[stack.length - 1].indent >= indent) stack.pop();
        const parent = stack.length ? stack[stack.length - 1].line : -1;
        listItems.push({ position: { start: { line: i }, end: { line: i } }, parent });
        stack.push({ indent, line: i });
    }
    return { listItems };
}

function makeVaultPlugin({ filesInit = {}, recentQuestions = null } = {}) {
    const files = new Map();
    const disk = new Map();
    const folders = new Set(["日记"]);
    const makeEntry = (p, content) => {
        const name = p.split("/").pop();
        return {
            file: { path: p, basename: name.replace(/\.md$/, ""), stat: { ctime: Date.UTC(2026, 11, 8) } },
            content,
        };
    };
    for (const [p, c] of Object.entries(filesInit)) files.set(p, makeEntry(p, c));

    const plugin = {
        mobile: false,
        manifest: { dir: "vault-cfg/plugins/card-walk" },
        settings: { ...DEFAULTS, schedulerMode: "local", fsrsFuzz: false, journalFolder: "日记" },
        local: { dev: "pc-1", name: "Mac", goalHist: {}, mine: [] },
        saveSettings: async () => {},
        tracker: {
            businessDay: () => "2026-12-08",
            businessMoment: () => ({ valueOf: () => Date.UTC(2026, 11, 8, 0, 0, 0) }),
            journalPath: () => "日记/2026-12-08.md",
        },
        sync: { relay: { on: false }, snap: null, devName: (id) => id },
        ankiClient: { nidOf: () => null },
        app: {
            internalPlugins: { getPluginById: () => ({ instance: { options: { folder: "日记", format: "YYYY-MM-DD" } } }) },
            plugins: {
                plugins: recentQuestions
                    ? { "agent-deck": { api: { getRecentQuestions: async () => recentQuestions } } }
                    : {},
            },
            metadataCache: {
                getFileCache: (f) => {
                    const entry = files.get(f.path);
                    return entry ? parseListCache(entry.content) : null;
                },
                getFirstLinkpathDest: () => null,
            },
            vault: {
                getMarkdownFiles: () => [...files.values()].map((e) => e.file),
                getAbstractFileByPath: (p) => {
                    if (files.has(p)) return files.get(p).file;
                    if (folders.has(p)) return { path: p };
                    return null;
                },
                createFolder: async (p) => { folders.add(p); },
                create: async (p, content) => {
                    const e = makeEntry(p, content);
                    files.set(p, e);
                    return e.file;
                },
                cachedRead: async (f) => files.get(f.path).content,
                process: async (f, fn) => {
                    const e = files.get(f.path);
                    e.content = fn(e.content);
                },
                adapter: {
                    exists: async (p) => disk.has(p),
                    read: async (p) => disk.get(p),
                    mkdir: async () => {},
                    write: async (p, c) => { disk.set(p, c); },
                },
            },
        },
        _files: files,
    };
    plugin.subjects = new SubjectIndex(plugin);
    plugin.poolService = new CardPool(plugin);
    return plugin;
}

test("Primary closed loop: enable Inbox -> harvest /btw -> save draft -> walk pool -> promote -> FSRS review -> Tutor & dismiss", async () => {
    const p = makeVaultPlugin({
        filesInit: {
            "日记/2026-12-08.md": "# 今日\n- 普通待办\n",
            "Agent Deck/记忆/mem1.md": "---\nid: m1\nkind: lesson\ncreatedAt: 2026-12-08\n---\n统计周期账目时先对齐上次结算日期，避免重复计入\n",
        },
        recentQuestions: [
            {
                agent: "antigravity", client: "agy", sid: "s-btw", parentSid: "s-main", parentTitle: "架构重构任务", round: 1,
                at: Date.UTC(2026, 11, 8, 8, 0), date: "2026-12-08", project: "card-walk",
                ask: "高信号问题是什么？", said: "直接影响正确性、性能或架构的关键问题。",
                isBtw: true, isSideQuestion: true, btwOrigin: "slash-btw", src: "agy:s-btw#R1",
            },
            {
                agent: "claude", client: "claude", sid: "s-norm", round: 2,
                at: Date.UTC(2026, 11, 8, 7, 0), date: "2026-12-08", project: "card-walk",
                ask: "什么是幂等性？", said: "多次执行结果一致。",
                isBtw: false, isSideQuestion: false, btwOrigin: "", src: "claude:s-norm#R2",
            },
        ],
    });

    // 1) Opt-in Inbox setup
    const inboxDir = await enableDefaultInbox(p, "zh");
    assert.equal(inboxDir, "Card Inbox");
    assert.ok(p.settings.cardTypes.includes("#ct/correction"));

    // 2) Harvest ranks /btw higher than equivalent non-/btw question
    const res1 = await harvestDelta(p, { days: 1 });
    assert.equal(res1.usedAgentDeck, true);
    assert.equal(res1.stats.btwCount, 1);
    assert.equal(res1.candidates[0].isBtw, true);
    assert.equal(res1.candidates[0].score, 95);
    assert.equal(res1.candidates[0].parentSid, "s-main");
    assert.equal(res1.candidates[0].parentTitle, "架构重构任务");
    assert.equal(res1.candidates[1].score, 80);

    // 3) Save draft to Card Inbox & guard duplicate key
    const btwCand = res1.candidates[0];
    const draftText = buildTemplateDraft(btwCand, { coolIso: "2026-12-08", style: "card", reasonLabel: "/btw 旁问" });
    const saveRes = await saveInboxDraft(p, draftText, { dateIso: "2026-12-08", key: btwCand.key });
    assert.equal(saveRes.ok, true);
    assert.equal(saveRes.path, "Card Inbox/2026-12-08.md");
    const dupRes = await saveInboxDraft(p, draftText, { dateIso: "2026-12-08", key: btwCand.key });
    assert.equal(dupRes.ok, false);
    assert.equal(dupRes.reason, "harvestDupKey");

    // 4) Pool isolates draft inside pool.inbox (main pool still empty)
    const pool1 = await p.poolService.walk();
    assert.equal(pool1.card.length, 0);
    assert.equal(pool1.inbox.length, 1);

    // 5) Promote draft into today's journal -> strips <!-- cw:... -->, enters main pool
    const prom = await promoteDraft(p, pool1.inbox[0]);
    assert.equal(prom.ok, true);
    assert.equal(p._files.get("日记/2026-12-08.md").content.includes("<!-- cw:"), false);
    assert.equal(p._files.get("日记/2026-12-08.md").content.includes("#ct/term #card"), true);

    const pool2 = await p.poolService.walk();
    assert.equal(pool2.inbox.length, 0);
    assert.equal(pool2.card.length, 1);

    // 6) LocalScheduler schedules & records review of promoted card
    const sched = new LocalScheduler(p);
    await sched.init();
    const open = await sched.openNotes(pool2);
    assert.equal(open.open.size, 1);
    const ins = await sched.inspectItem(pool2.card[0]);
    await sched.answer(ins.card, 3, 4);
    assert.equal(sched.state.byDay["2026-12-08"], 1);

    // 7) Route second candidate to Tutor Queue & verify pool.tutor + dismissCandidate exclusion
    const normCand = res1.candidates[1];
    const tRes = await saveTutorCandidate(p, normCand, "2026-12-08", "概念");
    assert.equal(tRes.ok, true);
    const tDup = await saveTutorCandidate(p, normCand, "2026-12-08", "概念");
    assert.equal(tDup.ok, false);
    assert.equal(tDup.reason, "harvestDupKey");
    const dRes = await dismissCandidate(p, res1.candidates[2], "2026-12-08");
    assert.equal(dRes.ok, true);
    const dBefore = p._files.get("Card Inbox/_dismissed.md").content;
    const dDup = await dismissCandidate(p, res1.candidates[2], "2026-12-08");
    assert.equal(dDup.ok, true);
    assert.equal(p._files.get("Card Inbox/_dismissed.md").content, dBefore);
    assert.equal(p._files.get("Card Inbox/_dismissed.md").content.startsWith("---\nprivate: true\n---"), true);

    const pool3 = await p.poolService.walk();
    assert.equal(pool3.tutor.length, 1);

    const res2 = await harvestDelta(p, { days: 1 });
    assert.equal(res2.stats.skippedPromoted, 1);
    assert.equal(res2.candidates.some((c) => c.key === btwCand.key), false, "promoted candidate excluded");
    assert.equal(res2.candidates.some((c) => c.key === res1.candidates[2].key), false, "dismissed candidate excluded");
});

test("harvestDelta falls back to journal AI rounds and _btw-feed.md when Agent Deck is absent", async () => {
    const feed = [
        "---",
        "private: true",
        "agent-deck-btw-feed: 1",
        "---",
        "",
        "```json",
        JSON.stringify([
            {
                agent: "claude", client: "claude", sid: "feed-btw-1",
                parentSid: "feed-main-1", parentTitle: "优化渲染管线",
                round: 1, at: Date.UTC(2026, 11, 8, 9, 0), date: "2026-12-08",
                project: "card-walk", ask: "什么是层叠上下文？",
                said: "决定 z-index 比较边界。", isBtw: true, btwOrigin: "slash-btw",
                src: "claude:feed-btw-1#B1",
            },
            {
                agent: "claude", client: "claude", sid: "feed-hist-1",
                parentSid: "feed-hist-1", parentTitle: "历史任务标题",
                round: 1, at: Date.UTC(2026, 11, 8, 8, 30), date: "2026-12-08",
                project: "card-walk", ask: "什么是写时复制？",
                said: "", isBtw: true, btwOrigin: "claude-history",
                src: "claude:feed-hist-1#H1",
            },
        ]),
        "```",
    ].join("\n");
    const p = makeVaultPlugin({
        filesInit: {
            "日记/2026-12-08.md": "- DONE 🤖 10:00-10:05 **proj -> 修 bug**\n  - 第1轮：**任务**：什么是事件循环？；**结论**：JS 单线程调度机制。\n",
            "Agent Deck/记忆/_btw-feed.md": feed,
        },
        recentQuestions: null,
    });
    const res = await harvestDelta(p, { days: 1 });
    assert.equal(res.usedAgentDeck, false);
    assert.equal(res.usedBtwFeed, true);
    assert.equal(res.candidates.length, 3);
    const btwC = res.candidates.find((c) => c.src === "claude:feed-btw-1#B1");
    const histC = res.candidates.find((c) => c.src === "claude:feed-hist-1#H1");
    assert.ok(btwC && btwC.isBtw && btwC.score === 95 && btwC.parentTitle === "优化渲染管线");
    assert.ok(histC && histC.btwOrigin === "claude-history" && histC.answer === "");
    assert.equal(res.candidates[2].source, "journal:ai-round");

    // Cross-device key parity with desktop getRecentQuestions path
    const pDesk = makeVaultPlugin({
        filesInit: {},
        recentQuestions: [{
            agent: "claude", client: "claude", sid: "feed-btw-1", parentSid: "feed-main-1", parentTitle: "优化渲染管线",
            round: 1, at: Date.UTC(2026, 11, 8, 9, 0), date: "2026-12-08", project: "card-walk",
            ask: "什么是层叠上下文？", said: "决定 z-index 比较边界。", isBtw: true, btwOrigin: "slash-btw", src: "claude:feed-btw-1#B1",
        }],
    });
    const resDesk = await harvestDelta(pDesk, { days: 1 });
    assert.equal(btwC.key, resDesk.candidates[0].key, "mobile feed key must match desktop key");

    const pool = await p.poolService.walk();
    assert.equal(pool.card.length, 0, "private _btw-feed.md must not leak into card pool");
});

test("harvestDelta skips only private blocks inside journals when privateLinks is set", async () => {
    const p = makeVaultPlugin({
        filesInit: {
            "日记/2026-12-08.md": [
                "- [[私密日记]] 为什么今天很累？",
                "  - 私密细节",
                "- 什么是幂等性？",
                "  - 多次执行结果相同",
            ].join("\n"),
        },
        recentQuestions: null,
    });
    p.settings.privateLinks = "私密日记";
    const res = await harvestDelta(p, { days: 1 });
    assert.equal(res.candidates.length, 1);
    assert.equal(res.candidates[0].text, "什么是幂等性？");
    assert.equal(res.candidates[0].answer, "多次执行结果相同");
});
