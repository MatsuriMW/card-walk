import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULTS } from "../src/constants.js";
import { logHelpedCard, logRetiredCard, readAlphaSummary, readHelpedCount, readWeeklyPromotedCount } from "../src/alpha-log.js";

function makeAlphaPlugin(initial = {}) {
    const files = new Map();
    const makeEntry = (p, c) => ({ file: { path: p, basename: p.split("/").pop().replace(/\.md$/, "") }, content: c });
    for (const [p, c] of Object.entries(initial)) files.set(p, makeEntry(p, c));
    const folders = new Set(["Card Inbox"]);
    return {
        settings: { ...DEFAULTS, inboxFolder: "Card Inbox" },
        tracker: { businessDay: () => "2026-12-09" },
        app: {
            vault: {
                getAbstractFileByPath: (p) => files.get(p)?.file || (folders.has(p) ? { path: p } : null),
                createFolder: async (p) => folders.add(p),
                create: async (p, content) => { const e = makeEntry(p, content); files.set(p, e); return e.file; },
                cachedRead: async (f) => files.get(f.path).content,
                process: async (f, fn) => { const e = files.get(f.path); e.content = fn(e.content); },
            },
        },
        _files: files,
    };
}

test("alpha-log records _helped.md, _retired.md, counts weekly promoted, and supports undo", async () => {
    const p = makeAlphaPlugin({
        "Card Inbox/_promoted.md": "---\nprivate: true\n---\n\n- 2026-12-01 `old1`\n- 2026-12-05 `w1` [[Redis]]\n- 2026-12-09 `w2`\n",
    });
    assert.equal(await readWeeklyPromotedCount(p, "2026-12-09"), 2);

    const item = { file: { path: "Concepts/Redis.md" }, line: 9, text: "- [[Redis]] 为什么用 HSETNX？ #card" };
    assert.equal(await readHelpedCount(p, item), 0);

    const h1 = await logHelpedCard(p, item, "2026-12-09");
    assert.equal(h1.ok, true);
    assert.equal(h1.count, 1);
    assert.equal(await readHelpedCount(p, item), 1);
    assert.match(p._files.get("Card Inbox/_helped.md").content, /private: true/);

    assert.equal(await h1.undo(), true);
    assert.equal(await readHelpedCount(p, item), 0);

    const r1 = await logRetiredCard(p, item, { tag: "obsolete", todayIso: "2026-12-09" });
    assert.equal(r1.ok, true);
    const retired = p._files.get("Card Inbox/_retired.md").content;
    assert.match(retired, /\[obsolete\] \[\[Redis\]\] · Concepts\/Redis\.md#L10/);
    assert.equal(await r1.undo(), true);
    assert.doesNotMatch(p._files.get("Card Inbox/_retired.md").content, /\[obsolete\]/);

    await logHelpedCard(p, item, "2026-12-09");
    await logHelpedCard(p, { file: { path: "Concepts/HTTP.md" }, line: 2, text: "- [[HTTP]] 幂等 #card" }, "2026-12-09");
    assert.ok(p._internalWriteAt > 0);
    assert.deepEqual(await readAlphaSummary(p, "2026-12-09"), { weeklyPromoted: 2, totalHelped: 2 });
});
