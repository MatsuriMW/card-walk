import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULTS } from "../src/constants.js";
import {
    advanceFlow,
    canBurnCard,
    cardFrameClasses,
    computeStreak,
    computeUpcomingDue,
    createSessionRecap,
    crossedStage,
    dailyQuests,
    dayPlayToRecap,
    ensureDayPlay,
    flowPitchStep,
    flowTier,
    formatRecapCopy,
    ghostProgress,
    goalMilestone,
    isSwipeEnabled,
    mapGamepadAction,
    mapInboxKey,
    mapTutorKey,
    normalizeFxPack,
    normalizeSwipeMode,
    normalizeWalkStyle,
    parseInterludeQuotes,
    pickAnswerFx,
    planWrapUp,
    recordDayAnswer,
    recordDayCount,
    recordDayLeech,
    recordSessionAnswer,
    recordSessionBurn,
    recordSessionHelped,
    recordSessionLeech,
    resolvePlayMode,
    sortByWalkStyle,
    stageOf,
} from "../src/gamify.js";
import { shiftIsoDay } from "../src/card-meta.js";

test("normalizeFxPack and resolvePlayMode default Play ON while honoring per-device override", () => {
    assert.equal(normalizeFxPack("marimba"), "marimba");
    assert.equal(normalizeFxPack("paper"), "paper");
    assert.equal(normalizeFxPack("chime"), "chime");
    assert.equal(normalizeFxPack("lofi"), "marimba");
    assert.equal(normalizeFxPack(""), "marimba");

    assert.equal(DEFAULTS.gamifyEnabled, true);
    assert.equal(resolvePlayMode(true, null), true);
    assert.equal(resolvePlayMode(true, undefined), true);
    assert.equal(resolvePlayMode(true, true), true);
    assert.equal(resolvePlayMode(true, false), false);
    assert.equal(resolvePlayMode(false, null), false);
    assert.equal(resolvePlayMode(false, true), false);
});

test("stageOf and crossedStage classify memory stages and major milestones", () => {
    assert.equal(stageOf(10, 0).id, 0);
    assert.equal(stageOf(10, 1).id, 0);
    assert.equal(stageOf(10, 3).id, 0);
    assert.equal(stageOf(2, 2).id, 0);
    assert.equal(stageOf(3, 2).id, 1);
    assert.equal(stageOf(13, 2).id, 1);
    assert.equal(stageOf(14, 2).id, 2);
    assert.equal(stageOf(59, 2).id, 2);
    assert.equal(stageOf(60, 2).id, 3);
    assert.equal(stageOf(179, 2).id, 3);
    assert.equal(stageOf(180, 2).id, 4);
    assert.equal(stageOf(365, 2).id, 4);

    assert.equal(crossedStage(10, 20, 1), null);
    assert.equal(crossedStage(10, 20, 2), null);
    assert.equal(crossedStage(null, 20, 3), null);
    assert.equal(crossedStage(14, 30, 3), null);
    assert.equal(crossedStage(20, 10, 3), null);

    const sprout = crossedStage(0, 5, 4, 0);
    assert.equal(sprout.from.id, 0);
    assert.equal(sprout.to.id, 1);
    assert.equal(sprout.major, false);

    const rooted = crossedStage(12, 20, 3, 2);
    assert.equal(rooted.from.id, 1);
    assert.equal(rooted.to.id, 2);
    assert.equal(rooted.major, true);

    const evergreen = crossedStage(120, 190, 4, 2);
    assert.equal(evergreen.from.id, 3);
    assert.equal(evergreen.to.id, 4);
    assert.equal(evergreen.major, true);
});

test("advanceFlow honors all ratings, freezes when paused, and halves after idle", () => {
    assert.equal(flowTier(0), 0);
    assert.equal(flowTier(2), 0);
    assert.equal(flowTier(3), 1);
    assert.equal(flowTier(7), 2);
    assert.equal(flowTier(13), 3);

    let f = { count: 0, lastAt: 0 };
    f = advanceFlow(f, 1000);
    f = advanceFlow(f, 2000);
    assert.equal(f.count, 2);
    assert.equal(f.tieredUp, false);

    f = advanceFlow(f, 3000);
    assert.equal(f.count, 3);
    assert.equal(f.tier, 1);
    assert.equal(f.tieredUp, true);

    f = advanceFlow({ count: 8, lastAt: 1000 }, 500000, { paused: true, idleMs: 180000 });
    assert.equal(f.count, 9);

    f = advanceFlow({ count: 8, lastAt: 1000 }, 500000, { paused: false, idleMs: 180000 });
    assert.equal(f.count, 5);
    assert.equal(f.tier, 1);

    assert.deepEqual([1, 2, 3, 4, 9, 20].map(flowPitchStep), [0, 0, 2, 2, 9, 12]);
});

test("pickAnswerFx enforces priority and goalRecent suppression", () => {
    assert.deepEqual(
        pickAnswerFx({ goalRecent: false, stageHit: { major: true }, rescued: true, ease: 3 }),
        { sound: "milestone", kind: "milestone" },
    );
    assert.deepEqual(
        pickAnswerFx({ goalRecent: true, stageHit: { major: true }, rescued: true, ease: 3 }),
        { sound: "none", kind: "milestone" },
    );
    assert.deepEqual(
        pickAnswerFx({ goalRecent: false, stageHit: null, rescued: true, ease: 4 }),
        { sound: "rescue", kind: "rescue" },
    );
    assert.deepEqual(
        pickAnswerFx({ goalRecent: false, stageHit: null, rescued: false, ghostCleared: true, tieredUp: true, ease: 4 }),
        { sound: "rescue", kind: "rescue" },
    );
    assert.deepEqual(
        pickAnswerFx({ goalRecent: false, stageHit: null, rescued: false, tieredUp: true, ease: 4 }),
        { sound: "flowUp", kind: "flowUp" },
    );
    assert.deepEqual(
        pickAnswerFx({ goalRecent: false, stageHit: null, rescued: false, ease: 4 }),
        { sound: "easy", kind: "easy" },
    );
    assert.deepEqual(
        pickAnswerFx({ goalRecent: false, stageHit: null, rescued: false, ease: 3 }),
        { sound: "up", kind: "up" },
    );
    assert.deepEqual(
        pickAnswerFx({ goalRecent: false, stageHit: { major: false }, rescued: false, ease: 2 }),
        { sound: "hard", kind: "hard" },
    );
    assert.deepEqual(
        pickAnswerFx({ goalRecent: false, stageHit: null, rescued: false, ease: 1 }),
        { sound: "down", kind: "down" },
    );
});

test("cardFrameClasses respects priority, mobile fallback, and combinable #ct strips", () => {
    assert.deepEqual(
        cardFrameClasses({ again: true, typeTag: "#CT/Correction", interval: 100, lapses: 5, lateTier: 3, leechThreshold: 4 }),
        ["is-frame-leech", "is-frame-ct-correction"],
    );
    assert.deepEqual(
        cardFrameClasses({ again: true, typeTag: "#ct/check", interval: 100, lapses: 1, lateTier: 3, leechThreshold: 4 }),
        ["is-frame-again", "is-frame-ct-check"],
    );
    assert.deepEqual(
        cardFrameClasses({ again: false, typeTag: "#ct/contrast", interval: null, lapses: 0, lateTier: 3, leechThreshold: 4 }),
        ["is-frame-veteran", "is-frame-ct-contrast"],
    );
    assert.deepEqual(
        cardFrameClasses({ again: false, typeTag: "", interval: 30, lapses: 0, lateTier: 3, leechThreshold: 4 }),
        [],
    );
});

test("canBurnCard gates on revealed, unanswered, suspend capability, cardId, and 180d threshold", () => {
    const base = { revealed: true, answered: false, canSuspendCard: true, cardId: "c1", interval: 180 };
    assert.equal(canBurnCard(base), true);
    assert.equal(canBurnCard({ ...base, interval: 179 }), false);
    assert.equal(canBurnCard({ ...base, revealed: false }), false);
    assert.equal(canBurnCard({ ...base, answered: true }), false);
    assert.equal(canBurnCard({ ...base, canSuspendCard: false }), false);
    assert.equal(canBurnCard({ ...base, cardId: null }), false);
});

test("planWrapUp keeps all again & revealed cards and caps unrevealed normal cards", () => {
    const vis = [
        { id: "v1", again: false, revealed: false, priority: false },
        { id: "v2", again: false, revealed: true, priority: false },
        { id: "v3", again: true, revealed: false, priority: false },
        { id: "v4", again: false, revealed: false, priority: true },
        { id: "v5", again: false, revealed: false, priority: false },
    ];
    const q = [
        { id: 0, again: false },
        { id: 1, again: true },
        { id: 2, again: false },
    ];
    const plan = planWrapUp(vis, q, 2);
    assert.deepEqual([...plan.dropVisibleIds].sort(), ["v1", "v5"]);
    assert.deepEqual([...plan.keepQueueIds], [1]);
    assert.equal(plan.remainingCount, 4);
});

test("session recap tracks stats, longest reunion tie-breakers, burn undo floor, and copy text", () => {
    const r = createSessionRecap();
    recordSessionAnswer(r, { ms: 45000, rescued: true, subject: "HTTP", prevIvl: 10, lateTier: 2, title: "First", path: "a.md", line: 1 });
    recordSessionAnswer(r, { ms: 75000, majorMilestone: true, subject: "HTTP", prevIvl: 95, lateTier: 1, title: "Oldest", path: "b.md", line: 8 });
    recordSessionAnswer(r, { ms: 10000, subject: "SQL", prevIvl: 95, lateTier: 3, title: "OlderLate", path: "c.md", line: 3 });
    recordSessionBurn(r, 1);
    recordSessionBurn(r, -5);
    recordSessionBurn(r, 1);

    assert.equal(r.answered, 3);
    assert.equal(r.ms, 130000);
    assert.equal(r.rescued, 1);
    assert.equal(r.milestones, 1);
    assert.equal(r.burned, 1);
    assert.deepEqual(r.subjects, { HTTP: 2, SQL: 1 });
    assert.equal(r.oldest.path, "c.md");

    const text = formatRecapCopy({
        header: "Card Walk · 2026-12-08",
        stats: "3 cards · ~2 min",
        highlights: ["Rescued 1", "", "Graduated 1"],
        oldest: "Longest reunion · 95d · OlderLate",
    });
    assert.equal(text, "Card Walk · 2026-12-08\n3 cards · ~2 min\nRescued 1 · Graduated 1\nLongest reunion · 95d · OlderLate");
});

test("computeStreak handles 60-day window, rest pass earning/spending/capping, keep-alive, and today grace", () => {
    const today = "2026-12-08";
    const counts = {};
    for (let i = 11; i >= 2; i--) counts[shiftIsoDay(today, -i)] = 20;
    counts[shiftIsoDay(today, -1)] = 0;
    counts[today] = 0;

    const r1 = computeStreak(counts, 20, today, { restPass: true });
    assert.equal(r1.streak, 11);
    assert.equal(r1.passes, 1);
    assert.equal(r1.restDays.has(shiftIsoDay(today, -1)), true);
    assert.equal(r1.nextPassIn, 5);

    const ka = {};
    for (let i = 6; i >= 2; i--) ka[shiftIsoDay(today, -i)] = 20;
    ka[shiftIsoDay(today, -1)] = 3;
    const rKa = computeStreak(ka, 20, today, { restPass: true });
    assert.equal(rKa.streak, 6);
    assert.equal(rKa.passes, 1);
    assert.equal(rKa.restDays.size, 0);

    const capped = {};
    for (let i = 18; i >= 4; i--) capped[shiftIsoDay(today, -i)] = 20;
    capped[shiftIsoDay(today, -3)] = 0;
    capped[shiftIsoDay(today, -2)] = 0;
    capped[shiftIsoDay(today, -1)] = 0;
    const rReset = computeStreak(capped, 20, today, { restPass: true });
    assert.equal(rReset.streak, 0);
    assert.equal(rReset.passes, 0);

    const rOff = computeStreak(counts, 20, today, { restPass: false });
    assert.equal(rOff.streak, 0);
    assert.equal(rOff.passes, 0);
    assert.equal(rOff.restDays.size, 0);
});

test("dayPlay helpers prune 7-day window, track counters, dedup leechIds up to cap, and convert to recap", () => {
    const map = {
        "2026-12-01": { rescued: 9 },
        "2026-12-02": { rescued: 1 },
    };
    const dp = ensureDayPlay(map, "2026-12-08", 7);
    assert.equal(map["2026-12-01"], undefined);
    assert.ok(map["2026-12-02"]);
    assert.equal(dp.rescued, 0);

    recordDayAnswer(dp, { rescued: true, majorMilestone: true, focused: true, reunion: true, subject: "Math", prevIvl: 40, title: "Limit", path: "m.md", line: 4 });
    recordDayCount(dp, "pruned", 2);
    recordDayCount(dp, "pruned", -5);
    recordDayCount(dp, "burned", 1);
    assert.equal(dp.pruned, 0);
    assert.equal(dp.burned, 1);
    assert.equal(dp.focusAnswered, 1);
    assert.equal(dp.reunionHit, 1);
    assert.equal(dp.subjects.Math, 1);
    assert.equal(dp.oldest.path, "m.md");

    assert.equal(recordDayLeech(dp, "c1", 2), true);
    assert.equal(recordDayLeech(dp, "c1", 2), false);
    assert.equal(recordDayLeech(dp, "c2", 2), true);
    assert.equal(recordDayLeech(dp, "c3", 2), true);
    assert.deepEqual(dp.leechIds, ["c2", "c3"]);

    const rec = createSessionRecap();
    recordSessionLeech(rec, 1);
    recordSessionLeech(rec, -3);
    assert.equal(rec.leeches, 0);

    const recap = dayPlayToRecap(dp);
    assert.equal(recap.rescued, 1);
    assert.equal(recap.milestones, 1);
    assert.equal(recap.burned, 1);
    assert.equal(recap.leeches, 2);
});

test("dailyQuests are deterministic per day, filter by capabilities, and fall back to warmup", () => {
    const q1 = dailyQuests("2026-12-08", null, { canAnswer: false, hasInboxOrTutor: false, hasReunion: false, subjectCount: 0, goal: 20, goalDone: 3 });
    assert.equal(q1.total, 2);
    assert.equal(q1.items.some((x) => x.id === "focus5"), true);
    assert.equal(q1.items.some((x) => x.id === "warmup" && x.progress === 3 && !x.done), true);

    const qA = dailyQuests("2026-12-08", { rescued: 1, subjects: { A: 2, B: 2 } }, { canAnswer: true, hasInboxOrTutor: true, hasReunion: true, subjectCount: 3, goal: 20 });
    const qB = dailyQuests("2026-12-08", { rescued: 1, subjects: { A: 2, B: 2 } }, { canAnswer: true, hasInboxOrTutor: true, hasReunion: true, subjectCount: 3, goal: 20 });
    assert.deepEqual(qA.items.map((x) => x.id), qB.items.map((x) => x.id));
    assert.equal(qA.total, 3);
});

test("sortByWalkStyle preserves all items and sorts warmup, archaeology, and minefield", () => {
    const items = [
        { id: "a", len: 250, at: 500, isDue: false, lateTier: 0, typeTag: "", isLeech: false },
        { id: "b", len: 40, at: 300, isDue: true, lateTier: 1, typeTag: "#ct/check", isLeech: false },
        { id: "c", len: 80, at: 100, isDue: true, lateTier: 3, typeTag: "", isLeech: false },
        { id: "d", len: 30, at: 400, isDue: false, lateTier: 0, typeTag: "", isLeech: true },
        { id: "e", len: 60, at: 200, isDue: false, lateTier: 0, typeTag: "#ct/correction", isLeech: false },
    ];
    const meta = (x) => x;
    assert.deepEqual(sortByWalkStyle(items, "standard", meta).map((x) => x.id), ["a", "b", "c", "d", "e"]);
    assert.deepEqual(sortByWalkStyle(items, "warmup", meta).map((x) => x.id), ["b", "e", "a", "c", "d"]);
    assert.deepEqual(sortByWalkStyle(items, "archaeology", meta).map((x) => x.id), ["c", "b", "e", "d", "a"]);
    assert.deepEqual(sortByWalkStyle(items, "minefield", meta).map((x) => x.id), ["d", "c", "b", "e", "a"]);

    assert.equal(normalizeWalkStyle("bad"), "standard");
    assert.equal(normalizeSwipeMode("bad"), "off");
    assert.equal(isSwipeEnabled("mobile", true), true);
    assert.equal(isSwipeEnabled("mobile", false), false);
    assert.equal(isSwipeEnabled("always", false), true);
});

test("ghostProgress tracks 3-step recovery, preserves Hard, and clears after 3 recalls", () => {
    const c1 = "b:note.md#a:0", c2 = "b:note.md#b:0";
    assert.equal(ghostProgress([], c1), null);
    assert.equal(ghostProgress([[10, c1, 3], [20, c1, 4]], c1), null);

    const log1 = [[10, c1, 1], [15, c2, 3]];
    assert.deepEqual(ghostProgress(log1, c1), { lit: 0, total: 3 });

    const log2 = [[10, c1, 1], [20, c1, 3], [30, c1, 2], [40, c1, 4]];
    assert.deepEqual(ghostProgress(log2, c1), { lit: 2, total: 3 });

    const log3 = [...log2, [50, c1, 3]];
    assert.equal(ghostProgress(log3, c1), null);

    assert.deepEqual(ghostProgress([...log3, [60, c1, 1]], c1), { lit: 0, total: 3 });
});

test("computeUpcomingDue buckets overdue, buried-today, and next 7 days", () => {
    const DAY = 86400000;
    const today = "2026-12-08";
    const day0 = Date.UTC(2026, 11, 8);
    const cards = {
        newCard: { q: 0, due: day0 },
        susp: { q: -1, due: day0 },
        overdue: { q: 2, due: day0 - 3 * DAY },
        todayDue: { q: 2, due: day0 },
        buriedToday: { q: 2, due: day0 - DAY, buriedDay: today },
        day3: { q: 2, due: day0 + 3 * DAY },
        day6: { q: 2, due: day0 + 6 * DAY },
        day7: { q: 2, due: day0 + 7 * DAY },
    };
    const buckets = computeUpcomingDue(cards, day0, today, 7);
    assert.deepEqual(buckets.map((b) => b.count), [2, 1, 0, 1, 0, 0, 1]);
    assert.equal(buckets[0].day, "2026-12-08");
    assert.equal(buckets[6].day, "2026-12-14");
});

test("parseInterludeQuotes strips frontmatter, fences, remote images, and private lines", () => {
    const md = [
        "---",
        "title: Quotes",
        "---",
        "# Heading",
        "> - Keep going steady ^blk1",
        "- [ ] Secret note [[Diary]]",
        "![remote](https://example.com/a.png)",
        "```js",
        "const notQuote = 'skip me';",
        "```",
        "Plain reflection line <!-- cw:note=1 -->",
        "---",
        "ok",
    ].join("\n");
    const qs = parseInterludeQuotes(md, /\[\[Diary\]\]/);
    assert.deepEqual(qs, [
        { text: "Keep going steady", line: 4 },
        { text: "Plain reflection line", line: 10 },
    ]);
});

test("mapGamepadAction maps reveal, ratings (standard & simpleRating), nav, back, and focus", () => {
    assert.deepEqual(mapGamepadAction(0, { revealed: false }), { type: "reveal" });
    assert.deepEqual(mapGamepadAction(12, { revealed: false }), { type: "nav", dir: -1 });
    assert.deepEqual(mapGamepadAction(13, { revealed: true }), { type: "nav", dir: 1 });
    assert.deepEqual(mapGamepadAction(8, { revealed: true }), { type: "back" });
    assert.deepEqual(mapGamepadAction(9, { revealed: false }), { type: "focus" });

    assert.deepEqual(mapGamepadAction(1, { revealed: true }), { type: "ease", ease: 1 });
    assert.deepEqual(mapGamepadAction(2, { revealed: true }), { type: "ease", ease: 2 });
    assert.deepEqual(mapGamepadAction(0, { revealed: true }), { type: "ease", ease: 3 });
    assert.deepEqual(mapGamepadAction(3, { revealed: true }), { type: "ease", ease: 4 });
    assert.deepEqual(mapGamepadAction(2, { revealed: true, simpleRating: true }), { type: "ease", ease: 3 });
    assert.deepEqual(mapGamepadAction(3, { revealed: true, simpleRating: true }), { type: "ease", ease: 3 });
});

test("goalMilestone, mapInboxKey, and helped counters power low-friction triage and real-world star hits", () => {
    assert.equal(goalMilestone(3, 5), "", "goal < 6 skips halfway");
    assert.equal(goalMilestone(4, 5), "lastOne");
    assert.equal(goalMilestone(5, 10), "halfway");
    assert.equal(goalMilestone(9, 10), "lastOne");
    assert.equal(goalMilestone(10, 10), "");

    assert.deepEqual(mapInboxKey("ArrowDown"), { type: "nav", dir: 1 });
    assert.deepEqual(mapInboxKey("j"), { type: "nav", dir: 1 });
    assert.deepEqual(mapInboxKey("ArrowUp"), { type: "nav", dir: -1 });
    assert.deepEqual(mapInboxKey("K"), { type: "nav", dir: -1 });
    assert.deepEqual(mapInboxKey("Enter"), { type: "promote" });
    assert.deepEqual(mapInboxKey(" "), { type: "promote" });
    assert.deepEqual(mapInboxKey("Backspace"), { type: "dismiss" });
    assert.deepEqual(mapInboxKey("x"), { type: "dismiss" });
    assert.deepEqual(mapInboxKey("d"), { type: "defer" });
    assert.deepEqual(mapInboxKey("p"), { type: "promoteNow" });
    assert.deepEqual(mapInboxKey("P"), { type: "promoteNow" });
    assert.deepEqual(mapInboxKey("t"), { type: "tutor" });
    assert.deepEqual(mapInboxKey("E"), { type: "edit" });
    assert.equal(mapInboxKey("z"), null);

    assert.deepEqual(mapTutorKey("ArrowDown"), { type: "nav", dir: 1 });
    assert.deepEqual(mapTutorKey("j"), { type: "nav", dir: 1 });
    assert.deepEqual(mapTutorKey("ArrowUp"), { type: "nav", dir: -1 });
    assert.deepEqual(mapTutorKey("K"), { type: "nav", dir: -1 });
    assert.deepEqual(mapTutorKey("Enter"), { type: "chat" });
    assert.deepEqual(mapTutorKey(" "), { type: "chat" });
    assert.deepEqual(mapTutorKey("T"), { type: "chat" });
    assert.deepEqual(mapTutorKey("Backspace"), { type: "done" });
    assert.deepEqual(mapTutorKey("x"), { type: "done" });
    assert.deepEqual(mapTutorKey("D"), { type: "done" });
    assert.equal(mapTutorKey("z"), null);

    const rec = createSessionRecap();
    recordSessionHelped(rec, 1);
    recordSessionHelped(rec, 1);
    recordSessionHelped(rec, -1);
    assert.equal(rec.helped, 1);

    const map = {};
    const dp = ensureDayPlay(map, "2026-12-08", 7);
    recordDayCount(dp, "helped", 1);
    const ensured = ensureDayPlay(map, "2026-12-08", 7);
    assert.equal(ensured.helped, 1);
    const fromDp = dayPlayToRecap(ensured);
    assert.equal(fromDp.helped, 1);

    const q = dailyQuests("2026-12-09", { helped: 1 }, { canAnswer: false, hasInboxOrTutor: true, hasReunion: false, subjectCount: 0, goal: 20 });
    const pruneQ = q.items.find((it) => it.id === "prune");
    assert.ok(pruneQ && pruneQ.done);
});
