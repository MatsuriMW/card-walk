import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DEFAULTS } from "../src/constants.js";
import { logHelpedCard, logRetiredCard, readHelpedCount, readWeeklyPromotedCount } from "../src/alpha-log.js";
import { parseCwMeta } from "../src/card-meta.js";
import {
    buildBeliefTemplate,
    classifyQuestion,
    deltaKey,
    extractPastedChatCandidates,
    redactText,
    splitBeliefArrow,
} from "../src/delta.js";
import { stageOf } from "../src/gamify.js";
import { consolidateWithLlm, extractDeepDeltaWithLlm, enableDefaultInbox, harvestDelta, saveInboxDraft } from "../src/harvest.js";
import { dismissMany, promoteBlockDirect, promoteDraft, replaceCardBlock } from "../src/inbox.js";
import { LocalScheduler } from "../src/local-scheduler.js";
import { CardPool, allCards } from "../src/pool.js";
import { SubjectIndex } from "../src/subjects.js";
import { buildTutorSystemPrompt } from "../src/tutor-llm.js";
import { clearLastUndo, handleViewKey, triggerLastUndo, undoNotice } from "../src/ui-shared.js";
import { collectReplay } from "../scripts/replay-delta.mjs";
import { setRequestUrl } from "./helpers/obsidian-stub.mjs";

function parseListCache(content) {
    const lines = content.split("\n"), listItems = [], stack = [];
    for (let i = 0; i < lines.length; i++) {
        const m = /^(\s*)(?:[-*+]|\d+[.)])\s+/.exec(lines[i]);
        if (!m) continue;
        const indent = m[1].replace(/\t/g, "    ").length;
        while (stack.length && stack[stack.length - 1].indent >= indent) stack.pop();
        listItems.push({ position: { start: { line: i }, end: { line: i } }, parent: stack.length ? stack[stack.length - 1].line : -1 });
        stack.push({ indent, line: i });
    }
    return { listItems };
}

function makeE2ePlugin(filesInit = {}, settingsExtra = {}) {
    const files = new Map(), disk = new Map(), folders = new Set(["日记", "Concepts", "Notes"]);
    const makeEntry = (p, content) => ({
        file: { path: p, basename: p.split("/").pop().replace(/\.md$/, ""), stat: { ctime: Date.UTC(2026, 11, 8) } },
        content,
    });
    for (const [p, c] of Object.entries(filesInit)) files.set(p, makeEntry(p, c));

    const p = {
        mobile: false,
        manifest: { dir: "vault-cfg/plugins/card-walk" },
        settings: { ...DEFAULTS, schedulerMode: "local", fsrsFuzz: false, journalFolder: "日记", ...settingsExtra },
        local: { dev: "pc-1", name: "Mac", goalHist: {}, mine: [] },
        saveSettings: async () => {},
        tracker: {
            businessDay: () => "2026-12-09",
            businessMoment: () => ({ valueOf: () => Date.UTC(2026, 11, 9, 0, 0, 0) }),
            journalPath: () => "日记/2026-12-09.md",
        },
        sync: { relay: { on: false }, snap: null, devName: (id) => id },
        ankiClient: { nidOf: () => null },
        app: {
            internalPlugins: { getPluginById: () => ({ instance: { options: { folder: "日记", format: "YYYY-MM-DD" } } }) },
            plugins: { plugins: {} },
            metadataCache: {
                getFileCache: (f) => (files.has(f.path) ? parseListCache(files.get(f.path).content) : null),
                getFirstLinkpathDest: () => null,
            },
            vault: {
                getMarkdownFiles: () => [...files.values()].map((e) => e.file),
                getAbstractFileByPath: (fp) => files.get(fp)?.file || (folders.has(fp) ? { path: fp } : null),
                createFolder: async (fp) => folders.add(fp),
                create: async (fp, content) => { const e = makeEntry(fp, content); files.set(fp, e); return e.file; },
                cachedRead: async (f) => files.get(f.path).content,
                process: async (f, fn) => { const e = files.get(f.path); e.content = fn(e.content); },
                adapter: {
                    exists: async (fp) => disk.has(fp),
                    read: async (fp) => disk.get(fp),
                    mkdir: async () => {},
                    write: async (fp, c) => disk.set(fp, c),
                },
            },
        },
        _files: files,
    };
    p.subjects = new SubjectIndex(p);
    p.poolService = new CardPool(p);
    return p;
}

test("E2E Cognitive Delta Loop: preset -> custom rules & beliefs -> paste/AI mine -> wild lapse -> mature scenario -> consolidate & alpha outcomes", async () => {
    const p = makeE2ePlugin({
        "日记/2026-12-09.md": [
            "# 今日",
            "- 不要用 innerHTML 直接拼 DOM，以后一律用 createEl，避免 XSS。",
            "- 原以为 useEffect cleanup 只在卸载时跑，实际每次重渲染前都会跑。",
            "- ⚡ 记录一个异步锁防重入原则，即使多列表：\n  - 要点一",
            "- ignore-this-line 不要抓 ⚡",
            "- 为什么 FSRS short-term stability clamp 会限制 decay？",
            "## DONE",
        ].join("\n"),
        "Concepts/FSRS.md": "- FSRS short-term stability decay clamp prevents sudden drop #card ^fsrs-1\n  - 仅在评分 >= Hard 时生效",
        "Notes/CSS.md": [
            "- Flex child `width` collapses without `min-width: 0` #card ^css-1",
            "  - default min-width: auto vs 0",
            "- Keep unrelated plain note untouched",
            "- Grid `minmax(0, 1fr)` prevents column blowout #card ^css-2",
            "  - 1fr alone implies minmax(auto, 1fr)",
        ].join("\n"),
    }, {
        inboxInsertBefore: "^##\\s+DONE",
        tutorProvider: "openai",
        tutorApiKey: "sk-e2e-mock",
        deltaCustomTriggers: "#ct/check: ⚡, 异步锁\n/\\binvariant\\b/i",
        deltaCustomIgnore: "ignore-this-line",
    });

    assert.equal(p.settings.inboxFolder, "");
    await enableDefaultInbox(p, "zh");
    assert.equal(p.settings.inboxFolder, "Card Inbox");
    assert.match(p.settings.cardTypes, /#ct\/correction/);

    const hRes = await harvestDelta(p, { days: 1 });
    const texts = hRes.candidates.map((c) => c.text);
    assert.equal(texts.some((x) => x.includes("innerHTML") && x.includes("createEl")), true);
    assert.equal(texts.some((x) => x.includes("useEffect cleanup")), true);
    assert.equal(texts.some((x) => x.includes("⚡")), true);
    assert.equal(texts.some((x) => x.includes("ignore-this-line")), false);
    const fsrsCand = hRes.candidates.find((c) => c.text.includes("FSRS"));
    assert.equal(fsrsCand.hasCard, true);
    assert.equal(fsrsCand.existingCardRef, "Concepts/FSRS.md#L1");

    const pasted = extractPastedChatCandidates(
        "User: 多列表里带 invariant 的长消息：\n- item 1\n- item 2\nAssistant: invariant 必须在状态转移后保持。",
        { todayIso: "2026-12-09", classifyFn: classifyQuestion, deltaKeyFn: deltaKey, redactFn: redactText, customRules: { triggers: [{ raw: "/\\binvariant\\b/i", re: /\binvariant\b/i, typeTag: "#ct/check" }], ignore: [] } },
    );
    assert.equal(pasted.length, 1);

    setRequestUrl(async () => ({
        status: 200,
        json: { choices: [{ message: { content: "- [[幂等]] 原以为 PUT 可以局部更新，实际会整体替换？ #ct/correction #card\n  - 漏传字段会被清空" } }] },
        text: "",
    }));
    try {
        const aiDrafts = await extractDeepDeltaWithLlm(p, "User: PUT 为什么清了字段？\nAI: 整体替换。", { langCode: "zh", coolIso: "2026-12-10" });
        assert.equal(aiDrafts.length, 1);
        const aiKey = parseCwMeta(aiDrafts[0]).key;
        assert.ok(aiKey, "AI deep extract draft must carry cw key=");
        const sv = await saveInboxDraft(p, aiDrafts[0], { dateIso: "2026-12-09", key: aiKey });
        assert.equal(sv.ok, true);
        const poolAfterSave = await p.poolService.walk();
        const savedDraft = poolAfterSave.inbox.find((d) => d.meta?.key === aiKey);
        const prom = await promoteDraft(p, savedDraft, "2026-12-09");
        assert.equal(prom.ok, true);
        assert.equal(await readWeeklyPromotedCount(p, "2026-12-09"), 1);
    } finally {
        setRequestUrl(null);
    }

    const arrow = splitBeliefArrow("SET 直接覆盖 -> 实际会把已应用的远端状态覆写");
    const bTpl = buildBeliefTemplate(arrow.before, arrow.after, { coolIso: "2026-12-09", langCode: "zh" });
    assert.match(bTpl, /#ct\/correction #card/);

    const lapsePrompt = buildTutorSystemPrompt({
        langCode: "zh", revealed: true, interval: 45, lapseContext: fsrsCand.text,
        cardMdText: p._files.get("Concepts/FSRS.md").content, pathLoc: fsrsCand.existingCardRef,
    });
    assert.match(lapsePrompt, /新提问语境（现实复发）/);
    const fsrsPoolItem = allCards(await p.poolService.walk()).find((c) => c.file.path === "Concepts/FSRS.md");
    const rep = await replaceCardBlock(p, fsrsPoolItem, "- FSRS 短期 decay 仅在评分 ==>= Hard== 时锁定不下降 #ct/correction");
    assert.equal(rep.ok, true);
    assert.match(rep.text, /\^fsrs-1$/);

    const sched = new LocalScheduler(p);
    await sched.init();
    const fsrsCid = `${sched.noteKey(fsrsPoolItem)}:0`;
    sched.state.cards[fsrsCid] = { q: 2, s: 25, d: 5, due: Date.UTC(2026, 11, 25), last: 1000, reps: 4, lapses: 1 };
    const nudged = await sched.nudgeNoteDue(fsrsPoolItem);
    assert.equal(nudged.ok, true);
    assert.equal(sched.state.cards[fsrsCid].due, Date.UTC(2026, 11, 9));
    assert.equal(await nudged.undo(), true);
    assert.equal(sched.state.cards[fsrsCid].due, Date.UTC(2026, 11, 25));

    assert.equal(stageOf(45, 3).id, 0);
    assert.equal(stageOf(45, 2).id, 2);
    const scHidden = buildTutorSystemPrompt({ langCode: "zh", revealed: false, interval: 45, scenarioCheck: true, cardMdText: "- A ==B==" });
    assert.match(scHidden, /严禁剧透原卡答案/);

    const inboxDraft = "- 零散原则草稿 ==X== #ct/term <!-- cw:key=d-tmp -->";
    await saveInboxDraft(p, inboxDraft, { dateIso: "2026-12-09", key: "d-tmp" });
    setRequestUrl(async () => ({
        status: 200,
        json: { choices: [{ message: { content: "- [[CSS]] Flex/Grid 网格何时需要显式指定 `min-width: 0`？ #ct/check #card\n  - Flex 子项与 `minmax(0, 1fr)`" } }] },
        text: "",
    }));
    try {
        const merged = await consolidateWithLlm(p, ["A", "B"], { langCode: "zh", coolIso: "2026-12-10" });
        const mergedKey = parseCwMeta(merged).key;
        assert.ok(mergedKey, "Consolidated draft must carry key=");
        const promMerge = await promoteBlockDirect(p, merged, { key: mergedKey, todayIso: "2026-12-09" });
        assert.equal(promMerge.ok, true);
        assert.equal(await readWeeklyPromotedCount(p, "2026-12-09"), 2);
    } finally {
        setRequestUrl(null);
    }

    const cssBefore = p._files.get("Notes/CSS.md").content;
    const poolNow = await p.poolService.walk();
    const cssCards = allCards(poolNow).filter((c) => c.file.path === "Notes/CSS.md").sort((a, b) => b.line - a.line);
    assert.equal(cssCards.length, 2);
    const undos = [];
    const dm = await dismissMany(p, poolNow.inbox, "2026-12-09");
    if (dm.ok) undos.push(dm.undo);
    for (const c of cssCards) {
        const ur = await p.poolService.uncard(c);
        assert.equal(ur.ok, true);
        undos.push(ur.undo);
        const rr = await logRetiredCard(p, c, { tag: "merged", todayIso: "2026-12-09" });
        undos.push(rr.undo);
    }
    const cssAfter = p._files.get("Notes/CSS.md").content;
    assert.doesNotMatch(cssAfter, /#card/);
    assert.match(cssAfter, /Keep unrelated plain note untouched/);
    assert.match(p._files.get("Card Inbox/_retired.md").content, /\[merged\]/);
    for (const fn of [...undos].reverse()) assert.equal(await fn(), true);
    assert.equal(p._files.get("Notes/CSS.md").content, cssBefore);

    const helpedItem = allCards(await p.poolService.walk())[0];
    const hl = await logHelpedCard(p, helpedItem, "2026-12-09");
    assert.equal(await readHelpedCount(p, helpedItem), 1);
    assert.equal(await hl.undo(), true);
    assert.equal(await readHelpedCount(p, helpedItem), 0);

    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cw-e2e-rep-"));
    try {
        fs.mkdirSync(path.join(tmp, "日记"), { recursive: true });
        fs.mkdirSync(path.join(tmp, "Card Inbox"), { recursive: true });
        fs.writeFileSync(path.join(tmp, "日记/2026_12_09.md"), "- [[缓存]] ⚡ 自定义规则命中。\n- 什么不用管？\n", "utf8");
        fs.writeFileSync(path.join(tmp, "Card Inbox/_helped.md"), "---\nprivate: true\n---\n\n- 2026-12-08 `legacykey1` [[缓存]] · 日记/2026_12_09.md#L1\n", "utf8");
        const repSnap = collectReplay({ vaultDir: tmp, journalDir: "日记", days: 7, endDate: "2026-12-09", triggers: "⚡", ignore: "不用管" });
        assert.equal(repSnap.candidates.length, 1);
        assert.equal(repSnap.candidates[0].alphaHits, 1);
        assert.equal(repSnap.outcomeTotals.helped, 1);
        assert.equal(repSnap.outcomeLogTotals.helped, 1);
    } finally {
        fs.rmSync(tmp, { recursive: true, force: true });
    }

    // Multi-step LIFO Z undo stack & unified keyboard routing across Tutor / Inbox / Walk
    const prevCreateFrag = globalThis.createFragment;
    const prevWin = globalThis.window;
    globalThis.createFragment = (cb) => {
        const buttons = [];
        cb({ appendText: () => {}, createEl: (_t, o) => { const b = { text: o?.text, onclick: null }; buttons.push(b); return b; } });
        return { buttons };
    };
    globalThis.window = { matchMedia: () => ({ matches: true }) };
    try {
        clearLastUndo();
        const steps = [];
        undoNotice("op1", async () => { steps.push("undo1"); return true; });
        undoNotice("op2", async () => { steps.push("undo2"); return true; });

        class FakeView {}
        const fakeView = new FakeView();
        fakeView.app = { workspace: { getActiveViewOfType: () => fakeView } };
        fakeView.activeMode = "inbox";
        let prevented = 0;
        const mkEvt = (key) => ({ key, metaKey: false, ctrlKey: false, altKey: false, isComposing: false, target: null, preventDefault: () => { prevented++; } });

        handleViewKey(fakeView, mkEvt("z"), FakeView);
        await new Promise((r) => setTimeout(r, 5));
        assert.deepEqual(steps, ["undo2"]);
        assert.equal(prevented, 1);

        assert.equal(await triggerLastUndo(), true);
        assert.deepEqual(steps, ["undo2", "undo1"]);
        assert.equal(await triggerLastUndo(), false);
    } finally {
        clearLastUndo();
        globalThis.createFragment = prevCreateFrag;
        globalThis.window = prevWin;
    }
});
