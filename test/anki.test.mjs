import test from "node:test";
import assert from "node:assert/strict";
import { AnkiClient, hasAnkiVaultHint, shouldProbeAnki } from "../src/anki.js";
import { DEFAULTS, DUE_TTL_MS, REVIEW_DAYS_TTL_MS } from "../src/constants.js";
import { initI18n, t } from "../src/i18n.js";
import { setRequestUrl } from "./helpers/obsidian-stub.mjs";

function makePlugin(overrides = {}) {
    const fileCaches = new Map();
    const plugin = {
        mobile: false,
        settings: { ...DEFAULTS, ankiUrl: "http://127.0.0.1:8765" },
        app: {
            metadataCache: {
                getFileCache: (f) => fileCaches.get(f?.path || f) || null,
            },
        },
        sync: {
            snap: null,
            answeredSince: () => null,
        },
        _fileCaches: fileCaches,
        ...overrides,
    };
    return plugin;
}

test.beforeEach(() => initI18n(() => "en"));
test.afterEach(() => setRequestUrl(null));

test("AnkiClient.answerCard uses /api/v1 JSON-RPC predict + answer with elapsedMs", async () => {
    const calls = [];
    setRequestUrl(async (opts) => {
        const body = JSON.parse(opts.body);
        calls.push({ url: opts.url, body });
        if (body.method === "scheduling.predict") {
            return { status: 200, json: { jsonrpc: "2.0", id: 1, result: { stateToken: "tok-9" } } };
        }
        if (body.method === "scheduling.answer") {
            return { status: 200, json: { jsonrpc: "2.0", id: 1, result: null } };
        }
        throw new Error("unexpected call");
    });

    const client = new AnkiClient(makePlugin());
    const ok = await client.answerCard(42, 3, 12.345);
    assert.equal(ok, true);
    assert.equal(client.rpcOn, true);
    assert.equal(calls.length, 2);
    assert.equal(calls[0].url, "http://127.0.0.1:8765/api/v1");
    assert.deepEqual(calls[0].body.params, { cardId: "42" });
    assert.deepEqual(calls[1].body.params, {
        cardId: "42",
        rating: "good",
        stateToken: "tok-9",
        elapsedMs: 12345,
    });
});

test("AnkiClient.answerCard returns false on RPC notFound without falling back", async () => {
    const calls = [];
    setRequestUrl(async (opts) => {
        const body = JSON.parse(opts.body);
        calls.push(body);
        return {
            status: 200,
            json: { jsonrpc: "2.0", id: 1, error: { code: -32000, message: "missing", data: { type: "notFound" } } },
        };
    });

    const client = new AnkiClient(makePlugin());
    const ok = await client.answerCard(999, 1, 5);
    assert.equal(ok, false);
    assert.equal(calls.length, 1);
});

test("AnkiClient.answerCard falls back to v6 answerCards when /api/v1 is unavailable", async () => {
    const calls = [];
    setRequestUrl(async (opts) => {
        const body = JSON.parse(opts.body);
        calls.push({ url: opts.url, body });
        if (opts.url.endsWith("/api/v1")) {
            return {
                status: 404,
                get json() {
                    throw new SyntaxError("Unexpected token <");
                },
            };
        }
        return { status: 200, json: { error: null, result: [true] } };
    });

    const client = new AnkiClient(makePlugin());
    assert.equal(await client.answerCard(10, 4, 7), true);
    assert.equal(client.rpcOn, false);
    assert.equal(calls.length, 2);
    assert.equal(calls[1].body.action, "answerCards");
    assert.deepEqual(calls[1].body.params, { answers: [{ cardId: 10, ease: 4, duration: 7 }] });

    await client.answerCard(11, 2, 3);
    assert.equal(calls.length, 3);
    assert.equal(calls[2].url, "http://127.0.0.1:8765");
});

test("AnkiClient.anki rejects mobile devices", async () => {
    const client = new AnkiClient(makePlugin({ mobile: true }));
    await assert.rejects(() => client.anki("version"), /desktop only/);
});

test("AnkiClient.nidOf ranks own line > trailing block id > child line, case-insensitively", () => {
    const p = makePlugin();
    const file = { path: "notes/a.md" };
    p._fileCaches.set("notes/a.md", {
        frontmatter: {
            flashcards: {
                "q-own": { nid: 101 },
                "q-tail": { nid: 202 },
                "q-child": { nid: 303 },
            },
        },
        blocks: {
            "q-tail": { position: { start: { line: 12 } } },
        },
    });

    const client = new AnkiClient(p);
    assert.equal(client.nidOf({ file, line: 10, end: 11, text: "- parent ^Q-OWN\n  - child ^q-child" }), 101);
    assert.equal(client.nidOf({ file, line: 10, end: 11, text: "- parent\n  - child ^q-child" }), 202);
    assert.equal(client.nidOf({ file, line: 10, end: 10, text: "- parent\n  - child ^q-child" }), 303);
    assert.equal(client.nidOf({ file: { path: "notes/none.md" }, line: 0, end: 0, text: "- x" }), null);
});

test("AnkiClient.lateNotes and openNotes cover desktop caching and mobile snapshot filtering", async () => {
    const queries = [];
    setRequestUrl(async (opts) => {
        const body = JSON.parse(opts.body);
        queries.push(body.params.query);
        if (body.params.query.includes("prop:due<=-30")) return { status: 200, json: { error: null, result: [3] } };
        if (body.params.query.includes("prop:due<=-7")) return { status: 200, json: { error: null, result: [2, 3] } };
        if (body.params.query.includes("prop:due<=-1")) return { status: 200, json: { error: null, result: [1, 2, 3] } };
        if (body.params.query.startsWith("is:due")) return { status: 200, json: { error: null, result: [1, 2, 3] } };
        if (body.params.query.startsWith("is:new")) return { status: 200, json: { error: null, result: [4] } };
        return { status: 200, json: { error: null, result: [] } };
    });

    const p = makePlugin();
    const client = new AnkiClient(p);
    const n1 = await client.openNotes();
    assert.equal(n1.due.has(1), true);
    assert.equal(n1.open.has(4), true);
    assert.equal(n1.late.get(1), 1);
    assert.equal(n1.late.get(2), 2);
    assert.equal(n1.late.get(3), 3);

    const countBefore = queries.length;
    await client.openNotes();
    assert.equal(queries.length, countBefore);

    client.dueCache.at = Date.now() - DUE_TTL_MS - 1;
    await client.openNotes();
    assert.ok(queries.length > countBefore);

    const mp = makePlugin({ mobile: true });
    const mc = new AnkiClient(mp);
    assert.equal(await mc.openNotes(), null);

    mp.sync = {
        snap: {
            notes: { "10": [101], "20": [201], "30": [301] },
            due: new Set([101, 201]),
            new: new Set([301]),
            late: { "20": 2 },
        },
        answeredSince: (cids) => (cids.includes(101) ? "phone-1" : null),
    };
    const mn = await mc.openNotes();
    assert.equal(mn.due.has(10), false);
    assert.equal(mn.due.has(20), true);
    assert.equal(mn.open.has(30), true);
    assert.equal(mn.late.get(20), 2);
});

test("AnkiClient.cardState covers queues and binary search interval days", async () => {
    setRequestUrl(async (opts) => {
        const body = JSON.parse(opts.body);
        const m = body.params.query.match(/prop:due<=(\d+)/);
        const k = Number(m[1]);
        return { status: 200, json: { error: null, result: k >= 9 ? [77] : [] } };
    });

    const client = new AnkiClient(makePlugin());
    assert.equal(await client.cardState({ queue: -1 }), t("suspended"));
    assert.equal(await client.cardState({ queue: -2 }), t("buried"));
    assert.equal(await client.cardState({ queue: 0 }), t("isNew"));
    assert.equal(await client.cardState({ queue: 2, _due: true }), t("dueToday"));
    assert.equal(await client.cardState({ queue: 1, _due: true }), t("learning"));
    assert.equal(await client.cardState({ queue: 3 }), t("learning"));
    assert.equal(await client.cardState({ cardId: 77, queue: 2, interval: 10 }), t("inDays", { n: 9 }));

    setRequestUrl(async () => {
        throw new Error("anki down");
    });
    assert.equal(await client.cardState({ cardId: 78, queue: 2, interval: 14 }), t("interval", { n: 14 }));
});

test("AnkiClient.reviewDays caches hits and sets 30s retry backoff on failure", async () => {
    const client = new AnkiClient(makePlugin());
    setRequestUrl(async () => {
        throw new Error("offline");
    });

    assert.equal(await client.reviewDays(), false);
    assert.equal(client.reviewDaysLoading, false);
    assert.equal(client.reviewDaysCache.map, null);
    assert.ok(Date.now() - client.reviewDaysCache.at >= REVIEW_DAYS_TTL_MS - 31_000);

    client.reviewDaysCache = null;
    setRequestUrl(async () => ({
        status: 200,
        json: { error: null, result: [["2026-12-07", 15]] },
    }));
    assert.equal(await client.reviewDays(), true);
    assert.deepEqual(client.reviewDaysCache.map, { "2026-12-07": 15 });
});

test("AnkiClient.suspendNote suspends only previously active cards and undo only unsuspends those", async () => {
    const calls = [];
    setRequestUrl(async (opts) => {
        const body = JSON.parse(opts.body);
        calls.push(body);
        if (body.action === "findCards") return { status: 200, json: { error: null, result: [11, 12, 13] } };
        if (body.action === "cardsInfo") {
            return { status: 200, json: { error: null, result: [{ cardId: 11, queue: 2 }, { cardId: 12, queue: -1 }, { cardId: 13, queue: 0 }] } };
        }
        return { status: 200, json: { error: null, result: null } };
    });

    const client = new AnkiClient(makePlugin());
    const res = await client.suspendNote(501);
    assert.deepEqual(res.suspendedIds, [11, 13]);
    assert.deepEqual(calls.find((c) => c.action === "suspend").params.cards, [11, 13]);

    await res.undo();
    assert.deepEqual(calls.find((c) => c.action === "unsuspend").params.cards, [11, 13]);

    const s1 = await client.suspendCard(99);
    assert.deepEqual(calls.filter((c) => c.action === "suspend").pop().params.cards, [99]);
    await s1.undo();
    assert.deepEqual(calls.filter((c) => c.action === "unsuspend").pop().params.cards, [99]);
});

test("AnkiClient.recentAddedCount caches results and counts distinct vault note IDs", async () => {
    let findCalls = 0;
    setRequestUrl(async (opts) => {
        const body = JSON.parse(opts.body);
        if (body.action === "findCards") {
            findCalls++;
            return { status: 200, json: { error: null, result: [1, 2, 3, 4] } };
        }
        if (body.action === "cardsInfo") {
            return {
                status: 200,
                json: {
                    error: null,
                    result: [
                        { cardId: 1, note: 10 },
                        { cardId: 2, note: 10 },
                        { cardId: 3, note: 20 },
                        { cardId: 4, note: 999 },
                    ],
                },
            };
        }
        return { status: 200, json: { error: null, result: null } };
    });

    const client = new AnkiClient(makePlugin());
    const n = await client.recentAddedCount(new Set([10, 20, 30]));
    assert.equal(n, 2);
    assert.equal(await client.recentAddedCount(new Set([10, 20, 30])), 2);
    assert.equal(findCalls, 1);
});

test("AnkiClient.nidOf WeakMap cache hits on unchanged cache ref and invalidates on new cache ref", () => {
    let cacheGets = 0;
    const file = { path: "notes/cache.md" };
    let curCache = { frontmatter: { flashcards: { "q-1": { nid: 777 } } } };
    const p = makePlugin({
        app: {
            metadataCache: {
                getFileCache: () => { cacheGets++; return curCache; },
            },
        },
    });
    const client = new AnkiClient(p);
    const item = { file, line: 0, end: 0, text: "- q ^q-1" };
    assert.equal(client.nidOf(item), 777);
    assert.equal(client.nidOf(item), 777);
    assert.equal(cacheGets, 2);

    curCache = { frontmatter: { flashcards: { "q-1": { nid: 888 } } } };
    assert.equal(client.nidOf(item), 888);
});

test("shouldProbeAnki only triggers on desktop in non-anki mode when unprompted", () => {
    assert.equal(shouldProbeAnki({ mobile: false, schedulerMode: "local", ankiPrompt: "" }), true);
    assert.equal(shouldProbeAnki({ mobile: false, schedulerMode: undefined, ankiPrompt: "" }), true);
    assert.equal(shouldProbeAnki({ mobile: true, schedulerMode: "local", ankiPrompt: "" }), false);
    assert.equal(shouldProbeAnki({ mobile: false, schedulerMode: "anki", ankiPrompt: "" }), false);
    assert.equal(shouldProbeAnki({ mobile: false, schedulerMode: "local", ankiPrompt: "dismissed" }), false);
    assert.equal(shouldProbeAnki({ mobile: false, schedulerMode: "local", ankiPrompt: "accepted" }), false);
});

test("hasAnkiVaultHint detects Anki plugins, flashcards frontmatter, or legacy relayUrl", () => {
    assert.equal(hasAnkiVaultHint({ manifests: {}, files: [], getCache: () => null, relayUrl: "" }), false);
    assert.equal(hasAnkiVaultHint({ manifests: { "flashcards-obsidian": {} } }), true);
    assert.equal(hasAnkiVaultHint({ manifests: { "obsidian-to-anki": {} } }), true);
    assert.equal(hasAnkiVaultHint({ relayUrl: "https://example.upstash.io" }), true);
    assert.equal(hasAnkiVaultHint({
        files: [{ path: "a.md" }, { path: "b.md" }],
        getCache: (f) => (f.path === "b.md" ? { frontmatter: { flashcards: { "q-1": { nid: 1 } } } } : null),
    }), true);
});

test("AnkiClient.probeVersion detects live AnkiConnect and fails closed cleanly", async () => {
    setRequestUrl(async (opts) => {
        const body = JSON.parse(opts.body);
        assert.equal(body.action, "version");
        return { status: 200, json: { error: null, result: 6 } };
    });
    assert.equal(await new AnkiClient(makePlugin()).probeVersion(), true);

    setRequestUrl(async () => ({ status: 200, json: { error: "bad", result: null } }));
    assert.equal(await new AnkiClient(makePlugin()).probeVersion(), false);

    setRequestUrl(async () => { throw new Error("ECONNREFUSED"); });
    assert.equal(await new AnkiClient(makePlugin()).probeVersion(), false);

    assert.equal(await new AnkiClient(makePlugin({ mobile: true })).probeVersion(), false);
});
