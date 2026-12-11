import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULTS } from "../src/constants.js";
import { deferDraft, dismissDraft, dismissMany, editDraft, keepPlainDraft, moveDraftToTutor, promoteBlockDirect, promoteDraft, queueTutorItem, replaceCardBlock, toggleTutorDone } from "../src/inbox.js";
import { appendLine } from "../src/vault-edit.js";

function makePlugin(fileContents = {}, opts = {}) {
    const files = new Map();
    const makeFile = (p, content) => {
        const name = p.split("/").pop();
        return {
            file: { path: p, basename: name.replace(/\.md$/, ""), stat: { ctime: Date.UTC(2026, 11, 7) } },
            content,
        };
    };
    for (const [p, c] of Object.entries(fileContents)) files.set(p, makeFile(p, c));

    const folders = new Set(["Card Inbox", "日记"]);
    const throwOnWrite = new Set(opts.throwOnWrite || []);

    return {
        settings: { ...DEFAULTS, inboxFolder: "Card Inbox", ...opts.settings },
        poolService: { cache: { card: [], cloze: [] } },
        tracker: { journalPath: () => opts.journalPath || "日记/2026_12_08.md" },
        app: {
            vault: {
                getAbstractFileByPath: (p) => {
                    if (files.has(p)) return files.get(p).file;
                    if (folders.has(p)) return { path: p };
                    return null;
                },
                createFolder: async (p) => { folders.add(p); },
                create: async (p, content) => {
                    const entry = makeFile(p, content);
                    files.set(p, entry);
                    return entry.file;
                },
                cachedRead: async (f) => files.get(f.path).content,
                process: async (f, fn) => {
                    if (throwOnWrite.has(f.path)) throw new Error("write failed");
                    const entry = files.get(f.path);
                    entry.content = fn(entry.content);
                },
            },
        },
        _files: files,
    };
}

test("promoteDraft aborts without creating missing journal, handles dedup, anchor, write-target-first, and undo", async () => {
    const draftLine = "- [[Redis]] 为什么用 ==HSETNX== #ct/correction <!-- cw:src=日记/2026_12_07.md#L10;key=abc -->";
    const p1 = makePlugin({ "Card Inbox/2026-12-08.md": draftLine + "\n" });
    const draftFile1 = p1._files.get("Card Inbox/2026-12-08.md").file;
    const draft1 = { file: draftFile1, line: 0, end: 0, text: draftLine, meta: { key: "abc" } };

    const missing = await promoteDraft(p1, draft1);
    assert.deepEqual(missing, { ok: false, reason: "noTarget", targetPath: "日记/2026_12_08.md" });
    assert.equal(p1._files.has("日记/2026_12_08.md"), false);

    const p2 = makePlugin({
        "Card Inbox/2026-12-08.md": draftLine + "\n\n- another",
        "日记/2026_12_08.md": "# 今日\n\n## DONE\n- old",
    }, { settings: { inboxInsertBefore: "^##\\s+DONE" } });
    const draftFile2 = p2._files.get("Card Inbox/2026-12-08.md").file;
    const draft2 = { file: draftFile2, line: 0, end: 0, text: draftLine, meta: { key: "abc" } };

    const res = await promoteDraft(p2, draft2, "2026-12-08");
    assert.equal(res.ok, true);
    assert.equal(p2.poolService.cache, null);
    assert.equal(p2._files.get("日记/2026_12_08.md").content, "# 今日\n\n- [[Redis]] 为什么用 ==HSETNX== #ct/correction\n\n## DONE\n- old");
    assert.equal(p2._files.get("Card Inbox/2026-12-08.md").content, "- another");
    assert.equal(p2._files.get("Card Inbox/_promoted.md").content, "---\nprivate: true\n---\n\n- 2026-12-08 `abc` [[Redis]] · 日记/2026_12_07.md#L10\n");

    assert.equal(await res.undo(), true);
    assert.equal(p2._files.get("Card Inbox/2026-12-08.md").content, draftLine + "\n\n- another");
    assert.equal(p2._files.get("日记/2026_12_08.md").content, "# 今日\n\n## DONE\n- old");
    assert.equal(p2._files.get("Card Inbox/_promoted.md").content, "---\nprivate: true\n---\n\n");

    // Duplicate guard
    const dupRes = await promoteDraft(
        makePlugin({
            "Card Inbox/2026-12-08.md": draftLine,
            "日记/2026_12_08.md": "- [[Redis]] 为什么用 ==HSETNX== #ct/correction\n",
        }),
        { file: draftFile2, line: 0, end: 0, text: draftLine },
    );
    assert.equal(dupRes.reason, "dupTarget");

    // Write target throws -> source untouched
    const pFail = makePlugin(
        { "Card Inbox/2026-12-08.md": draftLine, "日记/2026_12_08.md": "ok" },
        { throwOnWrite: ["日记/2026_12_08.md"] },
    );
    await assert.rejects(() => promoteDraft(pFail, {
        file: pFail._files.get("Card Inbox/2026-12-08.md").file, line: 0, end: 0, text: draftLine,
    }), /write failed/);
    assert.equal(pFail._files.get("Card Inbox/2026-12-08.md").content, draftLine);
});

test("dismissDraft, dismissMany, and undo handle _dismissed.md with private frontmatter", async () => {
    const d1 = "- [[TopicA]] 测试 ==one== <!-- cw:key=k1 -->";
    const d2 = "- 测试 ==two== <!-- cw:key=k2 -->";
    const plugin = makePlugin({ "Card Inbox/2026-11-20.md": `${d1}\n\n${d2}` });
    const file = plugin._files.get("Card Inbox/2026-11-20.md").file;

    const r1 = await dismissDraft(plugin, { file, line: 0, end: 0, text: d1, meta: { key: "k1" } }, "2026-12-08");
    assert.equal(r1.ok, true);
    assert.equal(plugin._files.get("Card Inbox/2026-11-20.md").content, d2);
    assert.equal(plugin._files.get("Card Inbox/_dismissed.md").content, "---\nprivate: true\n---\n\n- 2026-12-08 `k1` [[TopicA]]\n");

    assert.equal(await r1.undo(), true);
    assert.equal(plugin._files.get("Card Inbox/2026-11-20.md").content, `${d1}\n\n${d2}`);

    const batch = await dismissMany(plugin, [
        { file, line: 0, end: 0, text: d1, meta: { key: "k1" } },
        { file, line: 2, end: 2, text: d2, meta: { key: "k2" } },
    ], "2026-12-08");
    assert.equal(batch.count, 2);
    assert.equal(plugin._files.get("Card Inbox/2026-11-20.md").content, "");
});

test("deferDraft, moveDraftToTutor, keepPlainDraft, and toggleTutorDone", async () => {
    const line = "- [[HTTP]] 测试 ==idempotent== 概念 #ct/term <!-- cw:src=a.md#L2;cool=2026-12-08;key=h1 -->";
    const plugin = makePlugin({ "Card Inbox/2026-12-08.md": line });
    const file = plugin._files.get("Card Inbox/2026-12-08.md").file;

    const def = await deferDraft(plugin, { file, line: 0, end: 0, text: line, meta: { cool: "2026-12-08" } }, "2026-12-08");
    assert.equal(def.ok, true);
    assert.equal(def.cool, "2026-12-09");
    assert.equal(typeof def.undo, "function");
    assert.match(plugin._files.get("Card Inbox/2026-12-08.md").content, /cool=2026-12-09/);
    assert.equal(await def.undo(), true);
    assert.equal(plugin._files.get("Card Inbox/2026-12-08.md").content, line);
    await deferDraft(plugin, { file, line: 0, end: 0, text: line, meta: { cool: "2026-12-08" } }, "2026-12-08");
    const deferredLine = plugin._files.get("Card Inbox/2026-12-08.md").content;
    assert.match(deferredLine, /cool=2026-12-09/);

    const plainRes = await keepPlainDraft(plugin, { file, line: 0, end: 0, text: deferredLine, cards: [{ kind: "cloze" }] });
    assert.equal(plainRes.ok, true);
    assert.equal(plugin._files.get("Card Inbox/2026-12-08.md").content, "- [[HTTP]] 测试 idempotent 概念");
    await plainRes.undo();

    const multi = "- [[HTTP]] 综述 <!-- cw:key=m1 -->\n  - Q1 #ct/contrast #card\n    - ==A1==\n  - Q2 #card/reverse\n    - A2";
    const pm = makePlugin({ "Card Inbox/2026-12-08.md": multi });
    const mr = await keepPlainDraft(pm, { file: pm._files.get("Card Inbox/2026-12-08.md").file, line: 0, end: 4, text: multi });
    assert.equal(mr.ok, true);
    assert.equal(pm._files.get("Card Inbox/2026-12-08.md").content, "- [[HTTP]] 综述\n  - Q1\n    - A1\n  - Q2\n    - A2");

    const tutorRes = await moveDraftToTutor(plugin, { file, line: 0, end: 0, text: deferredLine, meta: { src: "a.md#L2", cool: "2026-12-09", key: "h1" } });
    assert.equal(tutorRes.ok, true);
    assert.equal(plugin._files.get("Card Inbox/2026-12-08.md").content, "");
    const tContent = plugin._files.get("Card Inbox/Tutor Queue.md").content;
    assert.match(tContent, /^- \[ \] HTTP 测试 idempotent 概念 #ct\/tutor <!-- cw:src=a\.md#L2;cool=2026-12-09;key=h1 -->\n$/);

    const tLine = tContent.trimEnd();
    const doneRes = await toggleTutorDone(plugin, { file: plugin._files.get("Card Inbox/Tutor Queue.md").file, line: 0, text: tLine });
    assert.equal(doneRes.ok, true);
    assert.match(plugin._files.get("Card Inbox/Tutor Queue.md").content, /^- \[x\] /);
});

test("appendLine.undo trashes newly created empty files and aborts on concurrent writes", async () => {
    const p = makePlugin({});
    const trashed = [];
    p.app.vault.trash = async (f) => {
        trashed.push(f.path);
        p._files.delete(f.path);
    };

    const r1 = await appendLine(p.app.vault, "Card Inbox/2026-12-09.md", "", "- draft 1", "");
    assert.equal(r1.created, true);
    assert.equal(await r1.undo(), true);
    assert.deepEqual(trashed, ["Card Inbox/2026-12-09.md"]);
    assert.equal(p._files.has("Card Inbox/2026-12-09.md"), false);

    const r2 = await appendLine(p.app.vault, "Card Inbox/2026-12-10.md", "", "- draft 1", "");
    await appendLine(p.app.vault, "Card Inbox/2026-12-10.md", "", "- draft 2", "");
    assert.equal(await r2.undo(), false, "aborts undo when file received concurrent edits");
    assert.equal(p._files.get("Card Inbox/2026-12-10.md").content, "- draft 1\n- draft 2\n");
});

test("promoteBlockDirect, editDraft, queueTutorItem, and replaceCardBlock support seamless capture-to-SRS loop", async () => {
    const pMissing = makePlugin({});
    const miss = await promoteBlockDirect(pMissing, "- 题目 #card <!-- cw:key=k0 -->");
    assert.equal(miss.ok, false);
    assert.equal(miss.reason, "noTarget");

    const p = makePlugin({
        "日记/2026_12_08.md": "# 今日\n\n## DONE\n- done",
        "Card Inbox/2026-12-08.md": "- [[HTTP]] 旧草稿 ==A== #ct/term <!-- cw:key=d1 -->",
        "Notes/Redis.md": "- 为什么用 HSETNX？ #ct/correction #card ^blk-top\n  - 原答案\n",
        "Notes/Cloze.md": "- 用 ==HSETNX== 写入\n  - 补充 ^blk-end",
    }, { settings: { inboxInsertBefore: "^##\\s+DONE" } });

    // 1) promoteBlockDirect honors anchor, strips cw:, logs _promoted.md, guards dup, and undoes cleanly
    const prom = await promoteBlockDirect(p, "- [[HTTP]] 幂等 ==不变== #ct/term <!-- cw:src=日记/2026_12_08.md#L1;key=p1 -->", { todayIso: "2026-12-08" });
    assert.equal(prom.ok, true);
    assert.equal(p._files.get("日记/2026_12_08.md").content, "# 今日\n\n- [[HTTP]] 幂等 ==不变== #ct/term\n\n## DONE\n- done");
    assert.match(p._files.get("Card Inbox/_promoted.md").content, /`p1` \[\[HTTP\]\] · 日记\/2026_12_08\.md#L1/);
    const dupProm = await promoteBlockDirect(p, "- [[HTTP]] 幂等 ==不变== #ct/term <!-- cw:key=p1 -->");
    assert.equal(dupProm.reason, "dupTarget");
    assert.equal(await prom.undo(), true);
    assert.equal(p._files.get("日记/2026_12_08.md").content, "# 今日\n\n## DONE\n- done");
    assert.equal(p._files.get("Card Inbox/_promoted.md").content, "---\nprivate: true\n---\n\n");

    // 2) editDraft updates in place, has unchanged fast-path, and undoes cleanly
    const draftFile = p._files.get("Card Inbox/2026-12-08.md").file;
    const origDraft = { file: draftFile, line: 0, text: "- [[HTTP]] 旧草稿 ==A== #ct/term <!-- cw:key=d1 -->" };
    const noOp = await editDraft(p, origDraft, origDraft.text);
    assert.equal(noOp.unchanged, true);
    const ed = await editDraft(p, origDraft, "- [[HTTP]] 新草稿 ==B== #ct/term <!-- cw:key=d1 -->");
    assert.equal(ed.ok, true);
    assert.equal(ed.unchanged, false);
    assert.equal(p._files.get("Card Inbox/2026-12-08.md").content, "- [[HTTP]] 新草稿 ==B== #ct/term <!-- cw:key=d1 -->");
    assert.equal(await ed.undo(), true);
    assert.equal(p._files.get("Card Inbox/2026-12-08.md").content, origDraft.text);

    // 3) queueTutorItem sanitizes cw metadata, deduplicates, and undoes
    const qt = await queueTutorItem(p, { text: "- 什么是写时复制？ #card", src: "日记/2026_12_08.md#L2", reason: "a;b-->c", key: "q1", todayIso: "2026-12-08" });
    assert.equal(qt.ok, true);
    const qContent = p._files.get("Card Inbox/Tutor Queue.md").content;
    assert.match(qContent, /^- \[ \] 什么是写时复制？ #ct\/tutor <!-- cw:src=日记\/2026_12_08\.md#L2;cool=2026-12-08;reason=a%3Bb->c;key=q1 -->\n$/);
    const qtDup = await queueTutorItem(p, { text: "什么是写时复制？", key: "q1" });
    assert.equal(qtDup.reason, "harvestDupKey");
    const qtDupSum = await queueTutorItem(p, { text: "什么是写时复制？" });
    assert.equal(qtDupSum.reason, "dupTarget");
    assert.equal(await qt.undo(), true);
    assert.equal(p._files.get("Card Inbox/Tutor Queue.md").content, "");

    // 4) replaceCardBlock strips cw:, preserves line-0 and last-line ^block-id, and undoes
    const rFile = p._files.get("Notes/Redis.md").file;
    const rep0 = await replaceCardBlock(p, { file: rFile, line: 0, text: "- 为什么用 HSETNX？ #ct/correction #card ^blk-top\n  - 原答案" }, "- 为什么重发要用 HSETNX？ #ct/correction #card <!-- cw:src=x -->\n  - 新答案");
    assert.equal(rep0.ok, true);
    assert.equal(p._files.get("Notes/Redis.md").content, "- 为什么重发要用 HSETNX？ #ct/correction #card ^blk-top\n  - 新答案\n");
    assert.equal(await rep0.undo(), true);
    assert.equal(p._files.get("Notes/Redis.md").content, "- 为什么用 HSETNX？ #ct/correction #card ^blk-top\n  - 原答案\n");

    const cFile = p._files.get("Notes/Cloze.md").file;
    const repEnd = await replaceCardBlock(p, { file: cFile, line: 0, text: "- 用 ==HSETNX== 写入\n  - 补充 ^blk-end" }, "- 用 ==HSETNX== 防覆写\n  - 补充说明");
    assert.equal(repEnd.ok, true);
    assert.equal(p._files.get("Notes/Cloze.md").content, "- 用 ==HSETNX== 防覆写\n  - 补充说明 ^blk-end");
});

test("rapid sequential triage succeeds even after earlier deletions shift line numbers, while ambiguous duplicates fail closed", async () => {
    const d1 = "- [[Redis]] 草稿一 ==A== <!-- cw:key=r1 -->";
    const d2 = "- [[HTTP]] 草稿二 ==B== <!-- cw:key=r2 -->";
    const d3 = "- [[TCP]] 草稿三 ==C== <!-- cw:key=r3 -->";
    const p = makePlugin({
        "Card Inbox/2026-12-08.md": `${d1}\n\n${d2}\n\n${d3}`,
        "日记/2026_12_08.md": "# 今日\n",
    });
    const file = p._files.get("Card Inbox/2026-12-08.md").file;

    // Delete d1 (lines 0..1 removed), then immediately promote d2 and defer d3 using pre-render line numbers (2 and 4)
    const r1 = await dismissDraft(p, { file, line: 0, end: 0, text: d1, meta: { key: "r1" } }, "2026-12-08");
    assert.equal(r1.ok, true);
    const r2 = await promoteDraft(p, { file, line: 2, end: 2, text: d2, meta: { key: "r2" } }, "2026-12-08");
    assert.equal(r2.ok, true);
    const r3 = await deferDraft(p, { file, line: 4, end: 4, text: d3, meta: { key: "r3", cool: "2026-12-08" } }, "2026-12-08");
    assert.equal(r3.ok, true);
    assert.match(p._files.get("Card Inbox/2026-12-08.md").content, /cool=2026-12-09/);

    // Undo in LIFO order restores exact original file
    assert.equal(await r3.undo(), true);
    assert.equal(await r2.undo(), true);
    assert.equal(await r1.undo(), true);
    assert.equal(p._files.get("Card Inbox/2026-12-08.md").content, `${d1}\n\n${d2}\n\n${d3}`);

    // Ambiguous duplicate without unique key at shifted line fails closed
    const dupLine = "- 重复草稿 ==X==";
    const pDup = makePlugin({ "Card Inbox/dup.md": `- 头行\n${dupLine}\n${dupLine}` });
    const dupFile = pDup._files.get("Card Inbox/dup.md").file;
    const amb = await dismissDraft(pDup, { file: dupFile, line: 9, end: 9, text: dupLine, meta: {} }, "2026-12-08");
    assert.equal(amb.ok, false);
    assert.equal(amb.reason, "changed");
});
