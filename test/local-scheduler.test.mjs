import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULTS } from "../src/constants.js";
import { DAY_MS, FSRS5_DEFAULTS, FSRS6_DEFAULTS, reviewCard } from "../src/fsrs.js";
import { initI18n, t } from "../src/i18n.js";
import { LocalScheduler, mergeState } from "../src/local-scheduler.js";
import { SchedulerRouter } from "../src/scheduler.js";
import { setRequestUrl } from "./helpers/obsidian-stub.mjs";

function makePlugin(overrides = {}) {
    const disk = new Map();
    const caches = new Map();
    const ANCHOR_MS = Date.UTC(2026, 11, 8, 12, 0, 0);
    const REAL_START = Date.now();
    const plugin = {
        mobile: false,
        manifest: { dir: "vault-cfg/plugins/card-walk" },
        settings: { ...DEFAULTS, schedulerMode: "local", fsrsFuzz: false },
        local: { dev: "pc-1", name: "Mac", goalHist: {}, mine: [] },
        tracker: {
            businessDay: (ts) => {
                const eff = ts == null ? ANCHOR_MS : (Math.abs(ts - REAL_START) < 60000 ? ANCHOR_MS : ts);
                return new Date(eff).toISOString().slice(0, 10);
            },
            businessMoment: () => ({ valueOf: () => Date.UTC(2026, 11, 8, 0, 0, 0) }),
        },
        sync: { relay: { on: false }, snap: null, devName: (id) => id },
        ankiClient: {
            nidOf: (it) => caches.get(it.file.path)?.frontmatter?.flashcards?.["q-1"]?.nid || null,
            anki: async () => [],
            reviewDays: async () => false,
            recentAddedCount: async () => null,
            hasFreshPacingCache: () => false,
        },
        poolService: { walk: async () => ({ card: [], cloze: [], inbox: [], tutor: [] }) },
        app: {
            metadataCache: { getFileCache: (f) => caches.get(f.path) || null },
            vault: {
                adapter: {
                    exists: async (p) => disk.has(p),
                    read: async (p) => disk.get(p),
                    mkdir: async () => {},
                    write: async (p, content) => { disk.set(p, content); },
                },
            },
        },
        _disk: disk,
        _caches: caches,
        ...overrides,
    };
    return plugin;
}

test.beforeEach(() => initI18n(() => "en"));
test.afterEach(() => setRequestUrl(null));

test("LocalScheduler stabilizes noteKey, expands multi-cloze & reversed cards independently, and persists via manifest.dir", async () => {
    const p = makePlugin();
    p._caches.set("notes/a.md", { blocks: { "q-1": { position: { start: { line: 0 } } } } });
    const sched = new LocalScheduler(p);
    await sched.init();
    assert.equal(sched.statePath(), "vault-cfg/plugins/card-walk/fsrs-state.json");

    const clozeItem = { kind: "cloze", file: { path: "notes/a.md" }, line: 0, end: 1, text: "- ==one== and ==two== ^q-1", at: Date.UTC(2026, 11, 7) };
    const revItem = { kind: "card", file: { path: "notes/b.md" }, line: 0, end: 1, text: "- front #card-reverse\n  - back", at: Date.UTC(2026, 11, 7) };
    assert.equal(sched.noteKey(clozeItem), "b:notes/a.md#q-1");
    assert.equal(sched.noteKey(revItem).startsWith("h:notes/b.md#"), true);

    const pool = { card: [revItem], cloze: [clozeItem] };
    const notes = await sched.openNotes(pool);
    assert.equal(notes.open.size, 2);

    const ins1 = await sched.inspectItem(clozeItem);
    assert.equal(ins1.targetCloze, 1);
    assert.ok(ins1.card._preview[3]);
    await sched.answer(ins1.card, 4, 5); // Easy graduates c1 immediately

    // c2 is still new so the note stays open and targetCloze shifts to 2
    const ins2 = await sched.inspectItem(clozeItem);
    assert.equal(ins2.targetCloze, 2);

    // Reversed card expands into 2 cards (ord 0 normal, ord 1 reverse: true)
    const rIns1 = await sched.inspectItem(revItem);
    assert.equal(rIns1.reverse, false);
    await sched.answer(rIns1.card, 4, 3);
    const rIns2 = await sched.inspectItem(revItem);
    assert.equal(rIns2.reverse, true);

    await sched.flush();
    assert.equal(p._disk.has("vault-cfg/plugins/card-walk/fsrs-state.json"), true);

    const sched2 = new LocalScheduler(p);
    await sched2.init();
    assert.equal(sched2.state.byDay["2026-12-08"], 2);
    assert.equal(sched2.state.revlog.length, 2);
});

test("LocalScheduler selective suspendNote, suspendCard, buryCard, overdue tiers, and recentAddedCount", async () => {
    const p = makePlugin();
    const sched = new LocalScheduler(p);
    const it = { kind: "cloze", file: { path: "notes/s.md" }, line: 0, end: 0, text: "- ==a== and ==b==", at: Date.UTC(2026, 11, 7) };
    const nk = sched.noteKey(it);
    const day0 = Date.UTC(2026, 11, 8, 0, 0, 0);
    sched.state.cards[`${nk}:0`] = { s: 10, d: 5, q: 2, due: day0 - 31 * DAY_MS, ivl: 10, step: 0, reps: 2, lapses: 4, last: day0 - 41 * DAY_MS, added: "2026-11-01" };
    sched.state.cards[`${nk}:1`] = { s: 5, d: 5, q: -1, due: day0, ivl: 5, step: 0, reps: 1, lapses: 0, last: day0 - 5 * DAY_MS, added: "2026-12-07" };

    const open = await sched.openNotes({ card: [], cloze: [it] });
    assert.equal(open.due.has(nk), true);
    assert.equal(open.late.get(nk), 3);

    const ins = await sched.inspectItem(it);
    assert.equal(ins.card.lapses, 4);
    assert.equal(ins.statusText, t("dueToday"));

    // buryCard hides only for todayBiz
    const bRes = await sched.buryCard(ins.card.cardId);
    assert.equal((await sched.inspectItem(it)).card.queue, -2);
    await bRes.undo();
    assert.equal((await sched.inspectItem(it)).card.queue, 2);

    // suspendNote skips card 1 which was already q=-1, and undo restores only card 0
    const sRes = await sched.suspendNote(it);
    assert.deepEqual(sRes.suspendedIds, [`${nk}:0`]);
    await sRes.undo();
    assert.equal(sched.state.cards[`${nk}:0`].q, 2);
    assert.equal(sched.state.cards[`${nk}:1`].q, -1);

    const recent = await sched.recentAddedCount({ card: [], cloze: [it] });
    assert.equal(recent, 1);
});

test("LocalScheduler.mergeState reconciles cards by latest timestamp, max byDay, and revlog union", () => {
    const disk = { v: 1, updatedAt: 100, cards: { "c1": { last: 200, reps: 3 }, "c2": { last: 50, reps: 1 } }, byDay: { "2026-12-08": 5 }, revlog: [[100, "c1", 3, 5000, 1]] };
    const local = { v: 1, updatedAt: 300, cards: { "c1": { last: 150, reps: 2 }, "c2": { last: 250, reps: 2 } }, byDay: { "2026-12-08": 3, "2026-12-07": 2 }, revlog: [[100, "c1", 3, 5000, 1], [250, "c2", 4, 3000, 4]] };
    const merged = mergeState(disk, local);
    assert.equal(merged.cards.c1.last, 200);
    assert.equal(merged.cards.c2.last, 250);
    assert.equal(merged.byDay["2026-12-08"], 5);
    assert.equal(merged.byDay["2026-12-07"], 2);
    assert.equal(merged.revlog.length, 2);
});

test("LocalScheduler.importFromAnki maps Anki stability/difficulty/due and skips newer local records", async () => {
    const p = makePlugin();
    const it = { kind: "card", file: { path: "notes/imp.md" }, line: 0, end: 1, text: "- q ^q-1 #card\n  - a", at: Date.UTC(2026, 11, 1) };
    p._caches.set("notes/imp.md", { frontmatter: { flashcards: { "q-1": { nid: 55 } } } });
    p.poolService.walk = async () => ({ card: [it], cloze: [] });
    p.ankiClient.anki = async (action) => {
        if (action === "notesInfo") return [{ noteId: 55, cards: [5501] }];
        if (action === "cardsInfo") {
            return [{
                cardId: 5501, note: 55, ord: 0, queue: 2, interval: 18, factor: 2500, reps: 4, lapses: 1,
                memory_state: { stability: 19.5, difficulty: 4.8 },
            }];
        }
        if (action === "areDue") return [true];
        if (action === "getNumCardsReviewedByDay") return [["2026-12-08", 12]];
        return null;
    };

    const sched = new LocalScheduler(p);
    const res = await sched.importFromAnki();
    assert.deepEqual(res, { imported: 1, skipped: 0 });
    const rec = sched.state.cards[`${sched.noteKey(it)}:0`];
    assert.equal(rec.s, 19.5);
    assert.equal(rec.d, 4.8);
    assert.equal(rec.lapses, 1);
    assert.equal(sched.state.byDay["2026-12-08"], 12);
});

test("DEFAULTS uses local FSRS mode and unprompted ankiPrompt by default", () => {
    assert.equal(DEFAULTS.schedulerMode, "local");
    assert.equal(DEFAULTS.ankiPrompt, "");
});

test("SchedulerRouter defaults to local and toggles cleanly to anki mode", () => {
    const p = makePlugin({ settings: { ...DEFAULTS, schedulerMode: undefined } });
    const router = new SchedulerRouter(p);
    assert.equal(router.isLocal(), true);
    assert.equal(router.active(), router.local);
    p.settings.schedulerMode = "";
    assert.equal(router.isLocal(), true);
    p.settings.schedulerMode = "local";
    assert.equal(router.isLocal(), true);
    p.settings.schedulerMode = "anki";
    assert.equal(router.isLocal(), false);
    assert.equal(router.active(), router.anki);
});

test("LocalScheduler auto-buries un-suspended siblings only when fsrsBurySiblings is enabled", async () => {
    const pOff = makePlugin();
    const schedOff = new LocalScheduler(pOff);
    const it = { kind: "cloze", file: { path: "notes/sib.md" }, line: 0, end: 0, text: "- ==a== ==b== ==c==", at: Date.UTC(2026, 11, 7) };
    const nk = schedOff.noteKey(it);
    schedOff.state.cards[`${nk}:2`] = { s: 2, d: 5, q: -1, due: 0, ivl: 1, step: 0, reps: 1, lapses: 0, last: 1000, added: "2026-12-07" };
    const iOff = await schedOff.inspectItem(it);
    await schedOff.answer(iOff.card, 4, 2);
    assert.equal(schedOff.state.cards[`${nk}:1`], undefined);

    const pOn = makePlugin();
    pOn.settings.fsrsBurySiblings = true;
    const schedOn = new LocalScheduler(pOn);
    schedOn.state.cards[`${nk}:2`] = { s: 2, d: 5, q: -1, due: 0, ivl: 1, step: 0, reps: 1, lapses: 0, last: 1000, added: "2026-12-07" };
    const iOn = await schedOn.inspectItem(it);
    await schedOn.answer(iOn.card, 4, 2);
    assert.equal(schedOn.state.cards[`${nk}:1`].buriedDay, "2026-12-08");
    assert.equal(schedOn.state.cards[`${nk}:2`].q, -1);
    assert.equal(schedOn.state.cards[`${nk}:2`].buriedDay, undefined);
});

test("LocalScheduler resolves per-subject FSRS weights with fallback to global weights", async () => {
    const customW = [...FSRS6_DEFAULTS];
    customW[3] = 20; // much larger Easy initial stability for Math
    const p = makePlugin();
    p.settings.fsrsSubjectWeights = `Math: ${customW.join(", ")}`;
    p.subjects = {
        list: () => [{ name: "Math" }, { name: "History" }],
        of: (it) => (it.file.path.includes("math") ? "Math" : "History"),
    };
    const sched = new LocalScheduler(p);
    const mathIt = { kind: "card", file: { path: "math/a.md" }, line: 0, end: 1, text: "- q1 #card\n  - a1", at: 1000 };
    const histIt = { kind: "card", file: { path: "hist/b.md" }, line: 0, end: 1, text: "- q2 #card\n  - a2", at: 1000 };
    const insM = await sched.inspectItem(mathIt);
    const insH = await sched.inspectItem(histIt);
    await sched.answer(insM.card, 4, 2);
    await sched.answer(insH.card, 4, 2);
    assert.equal(sched.state.cards[`${sched.noteKey(mathIt)}:0`].s, 20);
    assert.equal(sched.state.cards[`${sched.noteKey(histIt)}:0`].s, FSRS6_DEFAULTS[3]);

    // 19-weight subject line normalizes as FSRS-5
    p.settings.fsrsSubjectWeights = `FSRS5Subj: ${FSRS5_DEFAULTS.join(", ")}`;
    assert.equal(sched.resolveWeights("FSRS5Subj")[20], 0.5);
});

test("LocalScheduler load-balanced fuzz avoids crowded days and Easy Days", async () => {
    const p = makePlugin();
    p.settings.fsrsFuzz = true;
    const day0 = Date.UTC(2026, 11, 8, 0, 0, 0); // Tuesday (dow=2)
    const it = { kind: "card", file: { path: "notes/lb.md" }, line: 0, end: 1, text: "- lb #card\n  - a", at: day0 - 30 * DAY_MS };
    const sched = new LocalScheduler(p);
    const cid = `${sched.noteKey(it)}:0`;
    sched.state.cards[cid] = { s: 10, d: 5, q: 2, due: day0, ivl: 10, step: 0, reps: 3, lapses: 0, last: day0 - 10 * DAY_MS, added: "2026-11-08" };
    const ins = await sched.inspectItem(it);
    const nowMs = day0 + 10 * 3600000;
    const rawIvl = reviewCard(sched.state.cards[cid], 3, nowMs, sched.fsrsOpts(nowMs, cid, 3, false)).ivlDays;
    const target = rawIvl - 1;
    const easyOff = rawIvl + 1;
    const easyDow = new Date(day0 + easyOff * DAY_MS).getUTCDay();
    p.settings.fsrsEasyDays = String(easyDow);
    // Crowd all surrounding days in window except `target` (empty, normal day) and `easyOff` (empty, Easy Day -> higher cost 2 vs 1)
    for (let off = rawIvl - 5; off <= rawIvl + 5; off++) {
        if (off === target || off === easyOff) continue;
        sched.state.cards[`other:${off}`] = { s: 10, d: 5, q: 2, due: day0 + off * DAY_MS, ivl: off, step: 0, reps: 2, lapses: 0, last: day0, added: "2026-11-01" };
    }
    const realNow = Date.now;
    Date.now = () => day0 + 10 * 3600000;
    try {
        const res = await sched.answer(ins.card, 3, 4);
        assert.match(res.label, new RegExp(String(target)));
    } finally { Date.now = realNow; }
});

test("LocalScheduler uses rollover dayDiff across midnight cutoff for short-term vs long-term updates", async () => {
    const cutoffHours = 4;
    const bizMoment = (ts) => {
        const d = new Date(ts + 8 * 3600000); // UTC+8
        const h = d.getUTCHours();
        const utcDay = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - (h < cutoffHours ? DAY_MS : 0);
        return { valueOf: () => utcDay, iso: new Date(utcDay).toISOString().slice(0, 10) };
    };
    const p = makePlugin({
        tracker: {
            businessDay: (ts = Date.now()) => bizMoment(ts).iso,
            businessMoment: (ts = Date.now()) => bizMoment(ts),
        },
    });
    const sched = new LocalScheduler(p);
    const it = { kind: "card", file: { path: "notes/cut.md" }, line: 0, end: 1, text: "- cut #card\n  - a", at: Date.UTC(2026, 11, 1) };
    const cid = `${sched.noteKey(it)}:0`;
    // Reviewed yesterday at 23:00 UTC+8 (15:00 UTC)
    const t23 = Date.UTC(2026, 11, 7, 15, 0, 0);
    // Case 1: 02:00 UTC+8 is STILL 2026-12-07 under 4am cutoff -> elapsed_days = 0 (same-day)
    const t02 = t23 + 3 * 3600000;
    sched.state.cards[cid] = { s: 5, d: 5, q: 2, due: t23, ivl: 5, step: 0, reps: 2, lapses: 0, last: t23, added: "2026-12-01" };
    const opts02 = sched.fsrsOpts(t02, cid, 2, false);
    assert.equal(opts02.dayDiff(t23, t02), 0);
    // Case 2: 08:00 UTC+8 crosses 4am cutoff -> 2026-12-08 -> elapsed_days = 1 (even though < 24h)
    const t08 = t23 + 9 * 3600000;
    const opts08 = sched.fsrsOpts(t08, cid, 2, false);
    assert.equal(opts08.dayDiff(t23, t08), 1);
});

test("LocalScheduler.importFromAnki resolves exact due via binary-search anchor, computes SM-2 fallback, and anchors noon last", async () => {
    const p = makePlugin();
    const it1 = { kind: "card", file: { path: "notes/i1.md" }, line: 0, end: 1, text: "- q1 ^q-1 #card\n  - a1", at: Date.UTC(2026, 11, 1) };
    const it2 = { kind: "card", file: { path: "notes/i2.md" }, line: 0, end: 1, text: "- q2 ^q-2 #card\n  - a2", at: Date.UTC(2026, 11, 1) };
    p._caches.set("notes/i1.md", { frontmatter: { flashcards: { "q-1": { nid: 101 } } } });
    p._caches.set("notes/i2.md", { frontmatter: { flashcards: { "q-2": { nid: 102 } } } });
    p.poolService.walk = async () => ({ card: [it1, it2], cloze: [] });
    // Suppose Anki's collection today due counter is 500: card 10101 has due=497 (overdue 3d), card 10201 has due=512 (+12d) without memory_state
    p.ankiClient.nidOf = (it) => (it.file.path.includes("i1") ? 101 : 102);
    p.ankiClient.anki = async (action, params) => {
        if (action === "notesInfo") return (params.notes || []).map((n) => ({ noteId: n, cards: [n * 100 + 1] }));
        if (action === "cardsInfo") {
            return [
                { cardId: 10101, note: 101, ord: 0, queue: 2, due: 497, interval: 10, factor: 2500, reps: 3, lapses: 0, memory_state: { stability: 12, difficulty: 5 } },
                { cardId: 10201, note: 102, ord: 0, queue: 2, due: 512, interval: 20, factor: 2500, reps: 4, lapses: 0 },
            ];
        }
        if (action === "areDue") return [true, false];
        if (action === "findCards") {
            const q = params.query || "";
            if (q.includes("prop:due=0")) return [];
            const ge = q.match(/prop:due>=(-?\d+)/);
            if (ge) return -3 >= Number(ge[1]) ? [10101] : [];
        }
        if (action === "getNumCardsReviewedByDay") return [];
        return [];
    };

    const sched = new LocalScheduler(p);
    const res = await sched.importFromAnki();
    assert.deepEqual(res, { imported: 2, skipped: 0 });
    const day0 = Date.UTC(2026, 11, 8, 0, 0, 0);
    const r1 = sched.state.cards[`${sched.noteKey(it1)}:0`];
    const r2 = sched.state.cards[`${sched.noteKey(it2)}:0`];
    assert.equal(r1.due, day0 - 3 * DAY_MS);
    assert.equal(r2.due, day0 + 12 * DAY_MS);
    assert.equal(Math.round(r2.s), 20);
    // r1 last review was 10 days before due (noon-anchored: (day0 - 13d) + 12h)
    assert.equal(r1.last, day0 - 13 * DAY_MS + 12 * 3600000);
});

test("LocalScheduler.exportRevlogCsv writes standard CSV file and skips when empty", async () => {
    const p = makePlugin();
    const sched = new LocalScheduler(p);
    const emptyRes = await sched.exportRevlogCsv();
    assert.equal(emptyRes.count, 0);
    assert.equal(p._disk.has("vault-cfg/plugins/card-walk/fsrs-revlog.csv"), false);

    sched.state.revlog.push([1700000000000, "b:a#1:0", 3, 4200, 4, 2]);
    const res = await sched.exportRevlogCsv();
    assert.equal(res.count, 1);
    assert.equal(res.path, "vault-cfg/plugins/card-walk/fsrs-revlog.csv");
    const saved = p._disk.get("vault-cfg/plugins/card-walk/fsrs-revlog.csv");
    assert.equal(saved, "card_id,review_time,review_rating,review_state,review_duration\nb:a#1:0,1700000000000,3,2,4200\n");
});

test("LocalScheduler.nudgeNoteDue pulls future card due today without mutating s/d/revlog and supports undo", async () => {
    const p = makePlugin();
    const sched = new LocalScheduler(p);
    const it = { file: { path: "Notes/A.md" }, line: 0, kind: "card", text: "- Future question #card\n  - Ans" };
    const cid = `${sched.noteKey(it)}:0`;
    const futureDue = Date.UTC(2026, 11, 20);
    sched.state.cards[cid] = { q: 2, s: 14, d: 5, due: futureDue, last: 1000, reps: 3, lapses: 0, buriedDay: "2026-12-08" };

    const res = await sched.nudgeNoteDue(it);
    assert.equal(res.ok, true);
    assert.equal(res.count, 1);
    assert.equal(sched.state.cards[cid].s, 14);
    assert.equal(sched.state.cards[cid].d, 5);
    assert.equal(sched.state.cards[cid].buriedDay, undefined);
    assert.equal(sched.state.cards[cid].due, Date.UTC(2026, 11, 8));
    assert.equal(sched.state.revlog.length, 0);

    // Already due today -> no-op
    const res2 = await sched.nudgeNoteDue(it);
    assert.equal(res2.ok, false);

    assert.equal(await res.undo(), true);
    assert.equal(sched.state.cards[cid].due, futureDue);
    assert.equal(sched.state.cards[cid].buriedDay, "2026-12-08");
});
