import test from "node:test";
import assert from "node:assert/strict";
import { allCards, CardPool } from "../src/pool.js";
import { DEFAULTS } from "../src/constants.js";
import { initI18n } from "../src/i18n.js";

function createVaultHarness(fileMap, caches = {}, dailyOpts = {}) {
    const files = new Map();
    const cachesByPath = new Map(Object.entries(caches));
    for (const [p, spec] of Object.entries(fileMap)) {
        const name = p.split("/").pop();
        const basename = name.replace(/\.md$/, "");
        files.set(p, {
            file: {
                path: p,
                basename,
                stat: { ctime: spec.ctime ?? Date.UTC(2026, 11, 1) },
            },
            content: spec.content,
        });
    }

    const plugin = {
        settings: { ...DEFAULTS },
        app: {
            internalPlugins: {
                getPluginById: (id) => (id === "daily-notes" ? { instance: { options: dailyOpts } } : null),
            },
            metadataCache: {
                getFileCache: (f) => cachesByPath.get(f.path) || null,
                getFirstLinkpathDest: (link, _from) => {
                    for (const [p, entry] of files) {
                        if (entry.file.basename.toLowerCase() === link.toLowerCase() || p === link) {
                            return entry.file;
                        }
                    }
                    return null;
                },
            },
            vault: {
                getMarkdownFiles: () => [...files.values()].map((e) => e.file),
                cachedRead: async (f) => files.get(f.path).content,
                process: async (f, fn) => {
                    const entry = files.get(f.path);
                    entry.content = fn(entry.content);
                },
            },
        },
        subjects: { of: () => "Tech" },
        ankiClient: { nidOf: () => 500 },
        _files: files,
    };
    return plugin;
}

test.beforeEach(() => initI18n(() => "en"));

test("CardPool.walk extracts cards and clozes, suppresses nested children, skips code/yaml/private/short blocks", async () => {
    const content = [
        "---",
        "title: Ignore ==cloze== in yaml",
        "---",
        "- Parent section ^p1",
        "  - What is [[TCP]] congestion control? #card",
        "    - Sub explanation ==window== should NOT become separate cloze",
        "  - Standalone cloze uses ==additive increase== here",
        "  - ==ab==",
        "  - Secret stuff ==hidden== [[SecretPage]]",
        "```js",
        "// ignored ==cloze== and #card in code",
        "```",
    ].join("\n");

    const caches = {
        "Knowledge/net.md": {
            sections: [
                { type: "yaml", position: { start: { line: 0 }, end: { line: 2 } } },
                { type: "code", position: { start: { line: 9 }, end: { line: 11 } } },
            ],
            listItems: [
                { parent: -1, position: { start: { line: 3 }, end: { line: 3 } } },
                { parent: 3, position: { start: { line: 4 }, end: { line: 4 } } },
                { parent: 4, position: { start: { line: 5 }, end: { line: 5 } } },
                { parent: 3, position: { start: { line: 6 }, end: { line: 6 } } },
                { parent: 3, position: { start: { line: 7 }, end: { line: 7 } } },
                { parent: 3, position: { start: { line: 8 }, end: { line: 8 } } },
            ],
            links: [
                { link: "TCP", position: { start: { line: 4 } } },
                { link: "SecretPage", position: { start: { line: 8 } } },
            ],
        },
    };

    const plugin = createVaultHarness({
        "Knowledge/net.md": { content },
        "Archive/skip.md": { content: "- Old card question text #card" },
    }, caches);
    plugin.settings.excludeFolders = "Archive";
    plugin.settings.privateLinks = "SecretPage";

    const poolService = new CardPool(plugin);
    const pool = await poolService.walk();

    assert.equal(pool.card.length, 1);
    assert.equal(pool.cloze.length, 1);
    assert.equal(pool.card[0].line, 4);
    assert.equal(pool.card[0].end, 5);
    assert.deepEqual(pool.card[0].ctx, [{ line: 3, text: "Parent section" }]);
    assert.deepEqual(pool.card[0].links, ["tcp"]);
    assert.equal(pool.cloze[0].line, 6);

    const pool2 = await poolService.walk();
    assert.equal(pool2, pool);
});

test("CardPool.walk classifies language cards by link regex, langExcept, and knowledgeFolders", async () => {
    const content = [
        "- English word ==serendipity== in context",
        "- Knowledge concept ==epistemology== with link [[ConceptPage]]",
        "- Tagged lang ==bonjour== via [[FrenchWords]]",
        "- Excepted Chinese ==架构概念== via [[CoreTerms]]",
    ].join("\n");

    const caches = {
        "Daily/2026-12-07.md": {
            listItems: [
                { parent: -1, position: { start: { line: 0 }, end: { line: 0 } } },
                { parent: -1, position: { start: { line: 1 }, end: { line: 1 } } },
                { parent: -1, position: { start: { line: 2 }, end: { line: 2 } } },
                { parent: -1, position: { start: { line: 3 }, end: { line: 3 } } },
            ],
            links: [
                { link: "ConceptPage", position: { start: { line: 1 } } },
                { link: "FrenchWords", position: { start: { line: 2 } } },
                { link: "CoreTerms", position: { start: { line: 3 } } },
            ],
        },
    };

    const plugin = createVaultHarness({
        "Daily/2026-12-07.md": { content },
        "Concepts/ConceptPage.md": { content: "# ConceptPage" },
    }, caches, { folder: "Daily", format: "YYYY-MM-DD" });
    plugin.settings.langPattern = "(Words|Terms)$";
    plugin.settings.langExcept = "CoreTerms";
    plugin.settings.langGuess = true;
    plugin.settings.knowledgeFolders = "Concepts";

    const pool = await new CardPool(plugin).walk();
    assert.equal(pool.cloze.length, 4);
    const byLine = new Map(pool.cloze.map((c) => [c.line, c]));
    assert.equal(byLine.get(0).lang, true);
    assert.equal(byLine.get(1).lang, false);
    assert.equal(byLine.get(2).lang, true);
    assert.equal(byLine.get(3).lang, false);
});

test("CardPool.drawWeigher multiplies recency, boostLinks, subjectBoost, and overdue tier", () => {
    const plugin = createVaultHarness({});
    plugin.settings.recentBoost = 3;
    plugin.settings.boostLinks = "HotLink";
    plugin.settings.linkBoost = 2;
    plugin.settings.subjectBoost = { Tech: 4 };
    plugin.settings.dueBoost = 1.5;

    const poolService = new CardPool(plugin);
    const weigh = poolService.drawWeigher({ late: new Map([[500, 2]]) });
    const w = weigh({ at: Date.now(), links: ["hotlink"], text: "- card" });
    // recent=3 * link=2 * subject=4 * due=1.5^2 (2.25) = 54
    assert.ok(Math.abs(w - 54) < 0.01, `expected ~54, got ${w}`);
});

test("CardPool.uncard removes card marks, clears cache, supports undo, and aborts on edits", async () => {
    const filePath = "notes/card.md";
    const original = "- Question line #card\n  - Answer detail";
    const plugin = createVaultHarness({
        [filePath]: { content: original },
    });
    const poolService = new CardPool(plugin);
    poolService.cache = { card: [], cloze: [], at: Date.now() };
    const file = plugin._files.get(filePath).file;

    const item = { kind: "card", file, line: 0, text: original };
    const res = await poolService.uncard(item);
    assert.equal(res.ok, true);
    assert.equal(poolService.cache, null);
    assert.equal(plugin._files.get(filePath).content, "- Question line\n  - Answer detail");

    const undone = await res.undo();
    assert.equal(undone, true);
    assert.equal(plugin._files.get(filePath).content, original);

    const drifted = await poolService.uncard({ kind: "card", file, line: 0, text: "- Different #card" });
    assert.deepEqual(drifted, { ok: false, reason: "changed" });

    const unmarked = await poolService.uncard({ kind: "card", file, line: 0, text: "- No mark here" });
    assert.deepEqual(unmarked, { ok: false, reason: "noMark" });
});

test("CardPool separates inbox & tutor from main pool, parses card types, and allows 0.1-0.5 typeBoost", async () => {
    const inboxContent = [
        "- [[Topic]] 父块综述 <!-- cw:src=日记/2026_12_07.md#L9;cool=2026-12-08;key=d1 -->",
        "  - 子问题 #ct/correction #card",
        "    - 答案细节",
        "  - 子挖空 ==closure== ==scope==",
        "- [ ] [[Topic]] 追问模型边界 #ct/tutor <!-- cw:reason=高风险 -->",
    ].join("\n");
    const regularContent = [
        "- 父纲 #ct/term",
        "  - 正文术语 ==alpha==",
    ].join("\n");
    const caches = {
        "Card Inbox/2026-12-08.md": {
            listItems: [
                { parent: -1, position: { start: { line: 0 }, end: { line: 0 } } },
                { parent: 0, position: { start: { line: 1 }, end: { line: 1 } } },
                { parent: 1, position: { start: { line: 2 }, end: { line: 2 } } },
                { parent: 0, position: { start: { line: 3 }, end: { line: 3 } } },
                { parent: -1, position: { start: { line: 4 }, end: { line: 4 } } },
            ],
            links: [{ link: "Topic", position: { start: { line: 0 } } }],
        },
        "Knowledge/t.md": {
            listItems: [
                { parent: -1, position: { start: { line: 0 }, end: { line: 0 } } },
                { parent: 0, position: { start: { line: 1 }, end: { line: 1 } } },
            ],
        },
    };
    const plugin = createVaultHarness({
        "Card Inbox/2026-12-08.md": { content: inboxContent },
        "Card Inbox/_dismissed.md": { content: "- 2026-12-07 `x` ==should be ignored==" },
        "Knowledge/t.md": { content: regularContent },
    }, caches);
    plugin.settings.inboxFolder = "Card Inbox";
    plugin.settings.excludeFolders = "Card Inbox";
    plugin.settings.cardTypes = "术语：#ct/term\n纠错：#ct/correction";
    plugin.settings.typeBoost = { "术语": 0.5, "纠错": 1.8 };

    const poolService = new CardPool(plugin);
    const pool = await poolService.walk();
    assert.equal(allCards(pool).length, 1);
    assert.equal(pool.cloze[0].type, "术语");
    assert.equal(pool.inbox.length, 1);
    assert.equal(pool.inbox[0].cardCount, 2);
    assert.equal(pool.inbox[0].blankCount, 2);
    assert.equal(pool.inbox[0].hasLink, true);
    assert.equal(pool.inbox[0].type, "纠错");
    assert.equal(pool.tutor.length, 1);

    const weigh = poolService.drawWeigher(null);
    const wTerm = weigh({ ...pool.cloze[0], at: Date.now() });
    assert.ok(Math.abs(wTerm - 0.5) < 0.01, `expected ~0.5, got ${wTerm}`);
});
