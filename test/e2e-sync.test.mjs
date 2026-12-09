import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { AnkiClient } from "../src/anki.js";
import { CLAIM_STALE_MS, DEFAULTS, ONLINE_MS, RELAY_KEYS } from "../src/constants.js";
import { initI18n, t } from "../src/i18n.js";
import { CardPool } from "../src/pool.js";
import { Relay, SyncManager } from "../src/relay.js";
import { SubjectIndex } from "../src/subjects.js";
import { ReviewTracker, todayKey } from "../src/tracker.js";
import { createFetchRequestUrl, setRequestUrl } from "./helpers/obsidian-stub.mjs";

function listen(server) {
    return new Promise((resolve) => {
        server.listen(0, "127.0.0.1", () => {
            const { port } = server.address();
            resolve(`http://127.0.0.1:${port}`);
        });
    });
}

function readBody(req) {
    return new Promise((resolve, reject) => {
        const chunks = [];
        req.on("data", (c) => chunks.push(c));
        req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
        req.on("error", reject);
    });
}

function createHarness({ mobile, dev, name, relayUrl, relayToken, ankiUrl, noteFile }) {
    const ls = new Map();
    let files = [];
    const fileCaches = new Map();
    if (noteFile) {
        files = [{ path: noteFile.path, basename: noteFile.basename, stat: { ctime: Date.UTC(2026, 11, 1) } }];
        fileCaches.set(noteFile.path, noteFile.cache);
    }

    const plugin = {
        mobile,
        manifest: { version: "1.4.0" },
        settings: {
            ...DEFAULTS,
            relayUrl,
            relayToken,
            ankiUrl,
            ankiAutoSync: false,
            reviewGoal: 20,
        },
        local: { dev, name, mine: [], goalHist: {} },
        app: {
            plugins: { plugins: {} },
            internalPlugins: { getPluginById: () => null },
            metadataCache: {
                getFileCache: (f) => fileCaches.get(f?.path || f) || null,
                getFirstLinkpathDest: () => null,
                unresolvedLinks: {},
            },
            vault: {
                getMarkdownFiles: () => files,
                cachedRead: async () => noteFile?.content || "",
            },
        },
        views: () => [{ renderSync() {}, updateGoal() {}, bumpGoal() {}, recheck() {}, updatePause() {} }],
        saveLocal() {},
        onGoalMet() {},
        lsGet: (k) => ls.get(k) || null,
        lsSet: (k, v) => ls.set(k, v),
    };

    plugin.ankiClient = new AnkiClient(plugin);
    plugin.poolService = new CardPool(plugin);
    plugin.subjects = new SubjectIndex(plugin);
    plugin.tracker = new ReviewTracker(plugin);
    plugin.sync = new SyncManager(plugin);
    return plugin;
}

test("E2E Upstash + AnkiConnect round-trip, offline HSETNX queue, deleted rejection, stale claim recovery, and goal sync", async (tCtx) => {
    initI18n(() => "en");

    // 1. In-memory mock Upstash Redis /pipeline server
    const kv = new Map();
    const hashes = new Map();
    const counts = { getSnap: 0 };
    let upstashFailStatus = 0;
    const token = "secret-test-token";

    const getHash = (k) => {
        if (!hashes.has(k)) hashes.set(k, new Map());
        return hashes.get(k);
    };

    const upstashServer = http.createServer(async (req, res) => {
        if (req.headers.authorization !== `Bearer ${token}`) {
            res.writeHead(401, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ error: "unauthorized" }));
            return;
        }
        if (upstashFailStatus) {
            res.writeHead(upstashFailStatus, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ error: `HTTP ${upstashFailStatus}` }));
            return;
        }
        const cmds = JSON.parse(await readBody(req));
        const out = cmds.map(([cmd, key, ...rest]) => {
            if (cmd === "GET") {
                if (key === RELAY_KEYS.snap) counts.getSnap++;
                return { result: kv.has(key) ? kv.get(key) : null };
            }
            if (cmd === "SET") {
                kv.set(key, rest[0]);
                return { result: "OK" };
            }
            if (cmd === "HSET") {
                const h = getHash(key);
                for (let i = 0; i < rest.length; i += 2) h.set(rest[i], rest[i + 1]);
                return { result: 1 };
            }
            if (cmd === "HSETNX") {
                const h = getHash(key);
                if (h.has(rest[0])) return { result: 0 };
                h.set(rest[0], rest[1]);
                return { result: 1 };
            }
            if (cmd === "HGETALL") {
                const h = getHash(key);
                const flat = [];
                for (const [f, v] of h.entries()) flat.push(f, v);
                return { result: flat };
            }
            if (cmd === "HDEL") {
                const h = getHash(key);
                let n = 0;
                for (const f of rest) if (h.delete(f)) n++;
                return { result: n };
            }
            return { error: `unsupported ${cmd}` };
        });
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify(out));
    });

    // 2. In-memory mock AnkiConnect server (/api/v1 + v6)
    const ankiAnswered = [];
    const ankiCards = new Map([
        [101, { cardId: 101, queue: 2, interval: 14, noteId: 10, lapses: 0 }],
        [102, { cardId: 102, queue: 2, interval: 7, noteId: 10, lapses: 5 }],
        [103, { cardId: 103, queue: 2, interval: 21, noteId: 10, lapses: 1 }],
        [104, { cardId: 104, queue: 2, interval: 5, noteId: 10, lapses: 0 }],
    ]);
    const deletedCards = new Set([999]);
    let reviewsFor103 = [];

    const ankiServer = http.createServer(async (req, res) => {
        const body = JSON.parse(await readBody(req));
        if (req.url === "/api/v1") {
            if (body.method === "scheduling.predict") {
                if (deletedCards.has(Number(body.params.cardId))) {
                    res.writeHead(200, { "Content-Type": "application/json" });
                    res.end(JSON.stringify({
                        jsonrpc: "2.0",
                        id: body.id,
                        error: { code: -32000, message: "not found", data: { type: "notFound" } },
                    }));
                    return;
                }
                res.writeHead(200, { "Content-Type": "application/json" });
                res.end(JSON.stringify({ jsonrpc: "2.0", id: body.id, result: { stateToken: "st-" + body.params.cardId } }));
                return;
            }
            if (body.method === "scheduling.answer") {
                ankiAnswered.push(body.params);
                res.writeHead(200, { "Content-Type": "application/json" });
                res.end(JSON.stringify({ jsonrpc: "2.0", id: body.id, result: null }));
                return;
            }
        }
        const { action, params } = body;
        let result = null;
        if (action === "version") result = 6;
        else if (action === "notesInfo") result = [{ noteId: 10, cards: [101, 102, 103, 104] }];
        else if (action === "findCards") result = params.query.startsWith("is:due") ? [101, 102] : params.query.startsWith("prop:lapses>=") ? [102] : [];
        else if (action === "findNotes") result = params.query.includes("prop:due<=-1") ? [10] : [];
        else if (action === "cardsInfo") result = (params.cards || []).map((cid) => ankiCards.get(cid) || null).filter(Boolean);
        else if (action === "getNumCardsReviewedByDay") result = [[todayKey(), 4]];
        else if (action === "getReviewsOfCards") {
            const map = {};
            for (const cid of params.cards || []) map[String(cid)] = cid === 103 ? reviewsFor103 : [];
            result = map;
        }
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: null, result }));
    });

    const relayUrl = await listen(upstashServer);
    const ankiUrl = await listen(ankiServer);
    setRequestUrl(createFetchRequestUrl());

    const noteFile = {
        path: "Deck/note.md",
        basename: "note",
        content: "- What is E2E sync testing? ^q-e2e #card\n  - Full pipeline",
        cache: {
            frontmatter: { flashcards: { "q-e2e": { nid: 10 } } },
            listItems: [{ parent: -1, position: { start: { line: 0 }, end: { line: 0 } } }],
            blocks: { "q-e2e": { position: { start: { line: 0 } } } },
        },
    };
    const desktop = createHarness({ mobile: false, dev: "pc-1", name: "Mac", relayUrl, relayToken: token, ankiUrl, noteFile });
    const mobile = createHarness({ mobile: true, dev: "phone-1", name: "Phone", relayUrl, relayToken: token, ankiUrl, noteFile });

    tCtx.after(() => {
        desktop.sync.stop();
        mobile.sync.stop();
        clearTimeout(desktop.ankiClient.syncTimer);
        clearTimeout(mobile.ankiClient.syncTimer);
        clearTimeout(desktop.tracker.reviewTimer);
        clearTimeout(mobile.tracker.reviewTimer);
        setRequestUrl(null);
        upstashServer.closeAllConnections?.();
        ankiServer.closeAllConnections?.();
        upstashServer.close();
        ankiServer.close();
    });

    // Scenario 1: Desktop pushes snapshot -> mobile fetches once & deduplicates -> ONLINE_MS offline branch
    await desktop.sync.poll();
    assert.ok(kv.has(RELAY_KEYS.snap));
    assert.ok(kv.has(RELAY_KEYS.snapv));

    await mobile.sync.poll();
    assert.equal(counts.getSnap, 1);
    assert.deepEqual(mobile.sync.snap.due, new Set([101, 102]));
    assert.deepEqual(mobile.sync.snap.lapses, { "102": 5 });
    assert.equal(mobile.sync.statusView().level, "ok");

    // Legacy snapshot without lapses defaults cleanly
    const savedSnap = mobile.sync.snap, savedSnapV = mobile.sync.snapV;
    mobile.sync.setSnap({ due: [], new: [], learn: [] }, "legacy");
    assert.deepEqual(mobile.sync.snap.lapses, {});
    mobile.sync.snap = savedSnap;
    mobile.sync.snapV = savedSnapV;

    await mobile.sync.poll();
    assert.equal(counts.getSnap, 1);

    mobile.sync.devices["pc-1"].at = Date.now() - ONLINE_MS - 1000;
    assert.equal(mobile.sync.statusView().level, "warn");
    assert.match(mobile.sync.statusView().text, /offline since/);

    mobile.sync.devices["pc-1"].at = Date.now();
    mobile.sync.devices["pc-1"].anki = false;
    assert.equal(mobile.sync.statusView().level, "warn");
    assert.match(mobile.sync.statusView().text, /Anki not running/);

    // Scenario 2: Mobile answers card 101 -> desktop applies via /api/v1 -> mobile sees applied + interval
    const uploaded = await mobile.sync.recordAnswer(101, 3, 12.5);
    assert.equal(uploaded, true);
    assert.equal(mobile.sync.answeredSince([101]), "phone-1");
    const openOnPhone = await mobile.ankiClient.openNotes();
    assert.equal(openOnPhone.due.has(10), false);

    await desktop.sync.poll();
    assert.equal(ankiAnswered.length, 1);
    assert.deepEqual(ankiAnswered[0], { cardId: "101", rating: "good", stateToken: "st-101", elapsedMs: 12500 });

    await mobile.sync.poll();
    const ans101 = Object.values(mobile.sync.ans).find((x) => x.cid === 101);
    assert.equal(ans101.state, "applied");
    assert.equal(ans101.ivl, 14);
    assert.match(mobile.sync.mobileSummary(), /in Anki 1/);

    // Scenario 3: Offline failure -> local outbox -> HSETNX does not overwrite applied -> recovery & apply
    upstashFailStatus = 500;
    const offlineOk = await mobile.sync.recordAnswer(102, 2, 8);
    assert.equal(offlineOk, false);
    assert.equal(mobile.sync.outbox().length, 1);
    assert.equal(mobile.sync.statusView().level, "bad");
    assert.match(mobile.sync.statusView().text, /1 answers saved here/);

    // Simulate HSETNX protection against overwriting an already-applied entry with identical ID
    upstashFailStatus = 0;
    const ansHash = getHash(RELAY_KEYS.ans);
    const id101 = mobile.local.mine[0].id;
    mobile.local.mine[0].up = false;
    await mobile.sync.poll();
    assert.equal(JSON.parse(ansHash.get(id101)).state, "applied");
    assert.equal(mobile.sync.outbox().length, 0);

    await desktop.sync.poll();
    assert.equal(ankiAnswered.length, 2);
    assert.equal(ankiAnswered[1].cardId, "102");
    assert.equal(ankiAnswered[1].rating, "hard");

    // Scenario 4: Deleted card rejection
    assert.equal(await mobile.sync.recordAnswer(999, 3, 5), true);
    await desktop.sync.poll();
    await mobile.sync.poll();
    const ans999 = Object.values(mobile.sync.ans).find((x) => x.cid === 999);
    assert.equal(ans999.state, "rejected");
    assert.equal(ans999.err, t("cardDeleted"));

    // Scenario 5: Stale applying recovery (103 already reviewed >= claimAt, 104 not yet reviewed)
    const staleAt = Date.now() - CLAIM_STALE_MS - 10_000;
    reviewsFor103 = [{ id: staleAt + 100 }];
    ansHash.set("stale-103", JSON.stringify({ cid: 103, ease: 3, dur: 6, at: staleAt - 1000, dev: "phone-1", state: "applying", by: "pc-1", claimAt: staleAt }));
    ansHash.set("stale-104", JSON.stringify({ cid: 104, ease: 4, dur: 4, at: staleAt - 500, dev: "phone-1", state: "applying", by: "pc-1", claimAt: staleAt }));

    const beforeStaleCount = ankiAnswered.length;
    await desktop.sync.poll();
    assert.equal(ankiAnswered.length, beforeStaleCount + 1);
    assert.equal(ankiAnswered[beforeStaleCount].cardId, "104");
    assert.equal(JSON.parse(ansHash.get("stale-103")).state, "applied");
    assert.equal(JSON.parse(ansHash.get("stale-104")).state, "applied");

    // Scenario 6: Cross-device daily goal total
    const today = todayKey();
    desktop.local.goalHist[today] = 7;
    mobile.local.goalHist[today] = 5;
    await desktop.sync.poll();
    await mobile.sync.poll();
    await desktop.sync.poll();
    assert.equal(desktop.tracker.dayCount(today), 12);
    assert.equal(mobile.tracker.dayCount(today), 12);
});

test("Relay.run surfaces HTTP status error when proxy returns non-JSON body", async () => {
    setRequestUrl(async () => ({
        status: 502,
        text: "<html><body>502 Bad Gateway</body></html>",
        get json() { return JSON.parse(this.text); },
    }));
    const relay = new Relay({ settings: { relayUrl: "https://example.upstash.io", relayToken: "tok" } });
    await assert.rejects(() => relay.run([["PING"]]), { message: /^HTTP 502$/ });
});
