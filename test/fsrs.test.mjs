import test from "node:test";
import assert from "node:assert/strict";
import {
    DAY_MS,
    FSRS5_DEFAULTS,
    FSRS6_DEFAULTS,
    applyFuzz,
    createNewCard,
    forgettingCurve,
    formatRevlogCsv,
    initDifficulty,
    initStability,
    isValidSubjectWeightsInput,
    isValidWeightsInput,
    memoryStateFromSm2,
    nextDifficulty,
    nextForgetStability,
    nextInterval,
    normalizeWeights,
    parseEasyDays,
    parseSteps,
    parseSubjectWeights,
    previewRatings,
    reviewCard,
    shortTermStability,
} from "../src/fsrs.js";

test("FSRS weight normalization and input validation handle FSRS-6 (21) and FSRS-5 (19)", () => {
    assert.equal(normalizeWeights("").length, 21);
    assert.deepEqual(normalizeWeights(""), FSRS6_DEFAULTS);

    const w5 = normalizeWeights(FSRS5_DEFAULTS.join(", "));
    assert.equal(w5.length, 21);
    assert.equal(w5[19], 0);
    assert.equal(w5[20], 0.5);

    assert.equal(isValidWeightsInput(""), true);
    assert.equal(isValidWeightsInput(FSRS6_DEFAULTS.join(",")), true);
    assert.equal(isValidWeightsInput(FSRS5_DEFAULTS.join(" ")), true);
    assert.equal(isValidWeightsInput("1, 2, 3"), false);
});

test("forgettingCurve R(S, S) equals 0.9 and nextInterval(S, 0.9) matches S for FSRS-6 and FSRS-5", () => {
    for (const w of [FSRS6_DEFAULTS, normalizeWeights(FSRS5_DEFAULTS)]) {
        for (const s of [3, 12, 60, 240]) {
            assert.ok(Math.abs(forgettingCurve(s, s, w) - 0.9) < 1e-6);
            assert.equal(nextInterval(s, 0.9, w, 36500, null), s);
        }
    }
});

test("difficulty stays bounded [1, 10] and FSRS-6 same-day shortTermStability >= S for Hard/Good/Easy", () => {
    for (let g = 1; g <= 4; g++) {
        const d0 = initDifficulty(g, FSRS6_DEFAULTS);
        assert.ok(d0 >= 1 && d0 <= 10);
        const d1 = nextDifficulty(d0, g, FSRS6_DEFAULTS);
        assert.ok(d1 >= 1 && d1 <= 10);
    }
    for (const g of [2, 3, 4]) {
        assert.ok(shortTermStability(5, g, FSRS6_DEFAULTS) >= 5);
    }
    assert.ok(shortTermStability(5, 1, FSRS6_DEFAULTS) < 5);
});

test("FSRS-6 matches official fsrs-rs v6.6.2 golden vectors (standard and frozen short-term)", () => {
    const runSeq = (w) => {
        const ratings = [1, 3, 3, 3, 3, 3];
        const intervals = [0, 0, 1, 3, 8, 21];
        let now = Date.UTC(2026, 0, 1, 12, 0, 0);
        let card = createNewCard(now, "2026-01-01");
        const opts = { w, learnSteps: [], relearnSteps: [] };
        for (let i = 0; i < ratings.length; i++) {
            now += intervals[i] * DAY_MS;
            if (i > 0) {
                // Step directly at interval days (fsrs-rs computes curve(interval, s))
                card = { ...card, last: now - intervals[i] * DAY_MS, q: 2 };
            }
            card = reviewCard(card, ratings[i], now, opts).card;
        }
        return card;
    };

    const cStd = runSeq(FSRS6_DEFAULTS);
    assert.ok(Math.abs(cStd.s - 53.62691) < 1e-4, `std s=${cStd.s}`);
    assert.ok(Math.abs(cStd.d - 6.3574867) < 1e-4, `std d=${cStd.d}`);

    const wFrozen = [...FSRS6_DEFAULTS.slice(0, 17), 0, 0, 0, FSRS6_DEFAULTS[20]];
    const cFrozen = runSeq(wFrozen);
    assert.ok(Math.abs(cFrozen.s - 53.335106) < 1e-4, `frozen s=${cFrozen.s}`);
    assert.ok(Math.abs(cFrozen.d - 6.3574867) < 1e-4, `frozen d=${cFrozen.d}`);
});

test("nextForgetStability enforces s / exp(w[17] * w[18]) upper cap", () => {
    const w = [...FSRS6_DEFAULTS];
    w[17] = 2.0;
    w[18] = 0.5;
    w[11] = 100; // artificially high raw sf so cap triggers
    const s = 10;
    const expectedCap = s / Math.exp(w[17] * w[18]);
    const sf = nextForgetStability(2, s, 0.2, w);
    assert.ok(Math.abs(sf - expectedCap) < 1e-9, `expected cap ${expectedCap}, got ${sf}`);
});

test("reviewCard lifecycle handles learning steps, graduation, monotonic intervals, and lapse relearning", () => {
    const t0 = Date.UTC(2026, 11, 8, 9, 0, 0);
    const c0 = createNewCard(t0, "2026-12-08");
    const opts = { learnSteps: parseSteps("1m, 10m"), relearnSteps: parseSteps("10m") };

    // New -> Good enters step 1 (10m)
    const r1 = reviewCard(c0, 3, t0, opts);
    assert.equal(r1.isReview, false);
    assert.equal(r1.stepMs, 600_000);
    assert.equal(r1.card.q, 1);
    assert.equal(r1.card.step, 1);

    // Step 1 -> Good graduates to review
    const r2 = reviewCard(r1.card, 3, t0 + 600_000, opts);
    assert.equal(r2.isReview, true);
    assert.equal(r2.card.q, 2);
    assert.ok(r2.ivlDays >= 1);

    // Review recall: Hard <= Good < Easy
    const tRev = r2.card.due;
    const h = reviewCard(r2.card, 2, tRev, opts).ivlDays;
    const g = reviewCard(r2.card, 3, tRev, opts).ivlDays;
    const e = reviewCard(r2.card, 4, tRev, opts).ivlDays;
    assert.ok(h <= g && g < e, `expected ${h} <= ${g} < ${e}`);

    // Lapse increments lapses and moves to relearn queue 3
    const again = reviewCard(r2.card, 1, tRev, opts);
    assert.equal(again.isReview, false);
    assert.equal(again.card.q, 3);
    assert.equal(again.card.lapses, 1);

    // Empty learnSteps -> immediate graduation on Good and monotonic Again <= Hard <= Good < Easy
    assert.deepEqual(parseSteps(""), []);
    const fastAgain = reviewCard(c0, 1, t0, { learnSteps: [], relearnSteps: [] });
    const fastHard = reviewCard(c0, 2, t0, { learnSteps: [], relearnSteps: [] });
    const fastGrad = reviewCard(c0, 3, t0, { learnSteps: [], relearnSteps: [] });
    const fastEasy = reviewCard(c0, 4, t0, { learnSteps: [], relearnSteps: [] });
    assert.equal(fastGrad.isReview, true);
    assert.equal(fastGrad.card.q, 2);
    assert.ok(fastAgain.ivlDays <= fastHard.ivlDays && fastHard.ivlDays <= fastGrad.ivlDays && fastGrad.ivlDays < fastEasy.ivlDays);

    // Single learning step ("10m"): Good graduates immediately, Again stays 10m, Hard is 15m
    const singleOpts = { learnSteps: parseSteps("10m"), relearnSteps: parseSteps("10m") };
    const sAgain = reviewCard(c0, 1, t0, singleOpts);
    const sHard = reviewCard(c0, 2, t0, singleOpts);
    const sGood = reviewCard(c0, 3, t0, singleOpts);
    assert.equal(sAgain.isReview, false);
    assert.equal(sAgain.stepMs, 600_000);
    assert.equal(sHard.isReview, false);
    assert.equal(sHard.stepMs, 900_000);
    assert.equal(sGood.isReview, true);
    assert.equal(sGood.card.q, 2);
});

test("cross-rollover dayDiff triggers long-term recall stability even within < 24h", () => {
    const tNight = Date.UTC(2026, 11, 7, 15, 0, 0); // 23:00 UTC+8
    const tMorning = tNight + 9 * 3600 * 1000; // 9h later
    const card = { ...createNewCard(tNight, "2026-12-07"), q: 2, s: 5, d: 5, ivl: 5, reps: 2, last: tNight, due: tMorning };
    const sameDay = reviewCard(card, 3, tMorning, { dayDiff: () => 0 });
    const nextDay = reviewCard(card, 3, tMorning, { dayDiff: () => 1 });
    assert.ok(Math.abs(sameDay.card.s - shortTermStability(5, 3, FSRS6_DEFAULTS)) < 1e-9);
    assert.ok(nextDay.card.s > sameDay.card.s);
});

test("applyFuzz with dayCost selects minimum-cost day and breaks ties deterministically", () => {
    const cost = (d) => (d === 22 ? 0.5 : d === 23 ? 0.5 : 10);
    assert.equal(applyFuzz(20, 1, 36500, () => 0, cost), 22);
    assert.equal(applyFuzz(20, 1, 36500, () => 0.99, cost), 23);

    const card = { ...createNewCard(1000, "2026-12-08"), q: 2, s: 10, d: 5, ivl: 10, last: 1000, due: 1000 + 10 * DAY_MS };
    const pv = previewRatings(card, card.due, { learnSteps: [60000], relearnSteps: [600000] }, false);
    assert.ok(pv[1] && pv[2] && pv[3] && pv[4]);
});

test("SM-2 conversion, subject weights, easy days, and revlog CSV formatting", () => {
    const sm2 = memoryStateFromSm2(2.5, 20, 0.9, FSRS6_DEFAULTS);
    assert.equal(Math.round(sm2.s), 20);
    assert.ok(sm2.d >= 1 && sm2.d <= 10);
    const nanSm2 = memoryStateFromSm2(2.5, 20, 0.9, [...FSRS6_DEFAULTS.slice(0, 10), 0, ...FSRS6_DEFAULTS.slice(11)]);
    assert.ok(nanSm2.d >= 1 && nanSm2.d <= 10);

    const swText = `Math：${FSRS6_DEFAULTS.join(", ")}\nEng: ${FSRS5_DEFAULTS.join(" ")}`;
    assert.equal(isValidSubjectWeightsInput(swText), true);
    assert.equal(isValidSubjectWeightsInput("Bad: 1, 2, 3"), false);
    const swMap = parseSubjectWeights(swText);
    assert.equal(swMap.get("Math")?.length, 21);
    assert.equal(swMap.get("Eng")?.length, 21);
    assert.equal(swMap.get("Eng")?.[20], 0.5);

    const easy = parseEasyDays("周六, Sun, wed, invalid");
    assert.deepEqual([...easy].sort(), [0, 3, 6]);

    const csv = formatRevlogCsv([
        [2000, "b:a\"b,c#1:0", 3, 4500, 3],
        [1000, "b:a\"b,c#1:0", 1, 1200, 0],
        [3000, "c2:0", 4, 2000, 6, 3],
    ]);
    assert.equal(csv, [
        "card_id,review_time,review_rating,review_state,review_duration",
        "\"b:a\"\"b,c#1:0\",1000,1,1,1200",
        "\"b:a\"\"b,c#1:0\",2000,3,2,4500",
        "c2:0,3000,4,3,2000",
        "",
    ].join("\n"));
    assert.equal(initStability(3, FSRS6_DEFAULTS), FSRS6_DEFAULTS[2]);
});
