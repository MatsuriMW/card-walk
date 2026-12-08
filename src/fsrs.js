export const DAY_MS = 86400000;
export const MIN_S = 0.001;
export const MAX_S = 36500;

export const FSRS6_DEFAULTS = [
    0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194,
    0.001, 1.8722, 0.1666, 0.796, 1.4835, 0.0614, 0.2629,
    1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542,
];

export const FSRS5_DEFAULTS = [
    0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604,
    0.0046, 1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605,
    2.2698, 0.2315, 2.9898, 0.51655, 0.6621,
];

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function parseNumList(raw) {
    if (Array.isArray(raw)) return raw.map(Number).filter(Number.isFinite);
    const s = String(raw ?? "").trim();
    return s ? s.split(/[,，\s]+/).map(Number).filter(Number.isFinite) : [];
}

export function normalizeWeights(raw) {
    const nums = parseNumList(raw);
    if (nums.length === 21) return [...nums];
    if (nums.length === 19) return [...nums, 0, 0.5];
    return [...FSRS6_DEFAULTS];
}

export function isValidWeightsInput(raw) {
    if (Array.isArray(raw)) return (raw.length === 19 || raw.length === 21) && raw.every(Number.isFinite);
    const s = String(raw ?? "").trim();
    if (!s) return true;
    const parts = s.split(/[,，\s]+/).filter(Boolean);
    const nums = parts.map(Number);
    if ((nums.length !== 19 && nums.length !== 21) || nums.some((n) => !Number.isFinite(n))) return false;
    return nums.length === 19 || nums[20] > 0;
}

export function parseSteps(raw, fallback = [60000, 600000]) {
    if (raw == null) return [...fallback];
    const s = String(raw).trim();
    if (!s) return [];
    const mul = { s: 1000, m: 60000, h: 3600000, d: DAY_MS };
    return s.split(/[,，\s]+/).map((p) => {
        const m = p.match(/^(\d+(?:\.\d+)?)([smhd])?$/i);
        return m ? Math.max(1000, Math.round(Number(m[1]) * mul[(m[2] || "m").toLowerCase()])) : 0;
    }).filter((x) => x > 0);
}

export function decayFactor(w) {
    const decay = Math.max(0.01, Number(w?.[20]) || 0.5);
    return { decay, factor: Math.pow(0.9, -1 / decay) - 1 };
}

export function forgettingCurve(elapsedDays, stability, w = FSRS6_DEFAULTS) {
    if (stability <= 0) return 0;
    const { decay, factor } = decayFactor(w);
    return Math.pow(1 + (factor * Math.max(0, elapsedDays)) / stability, -decay);
}

export const initStability = (g, w = FSRS6_DEFAULTS) => clamp(w[clamp(g, 1, 4) - 1], MIN_S, MAX_S);
export const rawInitDifficulty = (g, w = FSRS6_DEFAULTS) => w[4] - Math.exp(w[5] * (clamp(g, 1, 4) - 1)) + 1;
export const initDifficulty = (g, w = FSRS6_DEFAULTS) => clamp(rawInitDifficulty(g, w), 1, 10);

export function nextDifficulty(d, g, w = FSRS6_DEFAULTS) {
    const delta = -w[6] * (g - 3);
    const damped = d + (delta * (10 - d)) / 9;
    return clamp(w[7] * (rawInitDifficulty(4, w) - damped) + damped, 1, 10);
}

export function shortTermStability(s, g, w = FSRS6_DEFAULTS) {
    let inc = Math.exp(w[17] * (g - 3 + w[18])) * Math.pow(Math.max(MIN_S, s), -w[19]);
    if (g >= 2) inc = Math.max(1, inc);
    return clamp(s * inc, MIN_S, MAX_S);
}

export function nextRecallStability(d, s, r, g, w = FSRS6_DEFAULTS) {
    const hardPen = g === 2 ? w[15] : 1, easyBon = g === 4 ? w[16] : 1;
    return clamp(s * (1 + Math.exp(w[8]) * (11 - d) * Math.pow(s, -w[9]) * (Math.exp(w[10] * (1 - r)) - 1) * hardPen * easyBon), MIN_S, MAX_S);
}

export function nextForgetStability(d, s, r, w = FSRS6_DEFAULTS) {
    const sf = w[11] * Math.pow(d, -w[12]) * (Math.pow(s + 1, w[13]) - 1) * Math.exp(w[14] * (1 - r));
    const sMin = s / Math.exp(w[17] * w[18]);
    return clamp(Math.min(sf, sMin), MIN_S, MAX_S);
}

export function applyFuzz(ivl, minIvl, maxIvl, fuzzRand, dayCost = null) {
    if (!fuzzRand || ivl < 2.5) return clamp(Math.round(ivl), minIvl, maxIvl);
    const d = 1 + 0.15 * Math.max(0, Math.min(ivl, 7) - 2.5) + 0.10 * Math.max(0, Math.min(ivl, 20) - 7) + 0.05 * Math.max(0, ivl - 20);
    let lo = Math.max(minIvl, Math.round(ivl - d));
    const hi = Math.min(maxIvl, Math.round(ivl + d));
    if (ivl > minIvl && lo <= minIvl) lo = Math.min(hi, minIvl + 1);
    if (dayCost) {
        let bestCost = Infinity, bestDays = [];
        for (let day = lo; day <= hi; day++) {
            const cost = dayCost(day);
            if (cost < bestCost - 1e-9) { bestCost = cost; bestDays = [day]; }
            else if (Math.abs(cost - bestCost) <= 1e-9) bestDays.push(day);
        }
        return bestDays[Math.floor(clamp(fuzzRand(), 0, 0.999999) * bestDays.length)];
    }
    return lo + Math.floor(clamp(fuzzRand(), 0, 0.999999) * (hi - lo + 1));
}

export function nextInterval(s, retention = 0.9, w = FSRS6_DEFAULTS, maxInterval = 36500, fuzzRand = null, minIvl = 1, dayCost = null) {
    const r = clamp(Number(retention) || 0.9, 0.7, 0.97);
    const maxI = Math.max(1, Math.round(Number(maxInterval) || 36500));
    const { decay, factor } = decayFactor(w);
    const raw = (Math.max(MIN_S, s) / factor) * (Math.pow(r, -1 / decay) - 1);
    return applyFuzz(raw, Math.min(minIvl, maxI), maxI, fuzzRand, dayCost);
}

export function createNewCard(nowMs = Date.now(), addedDay = "") {
    return { s: 0, d: 0, q: 0, due: nowMs, ivl: 0, step: 0, reps: 0, lapses: 0, last: 0, added: addedDay };
}

const hardDelay = (steps, step) => {
    if (!steps.length) return 0;
    if (step === 0) return steps.length >= 2 ? Math.round((steps[0] + steps[1]) / 2) : Math.round(steps[0] * 1.5);
    return steps[Math.min(step, steps.length - 1)];
};

export function reviewCard(card, rating, nowMs, opts = {}) {
    const g = clamp(Number(rating) || 3, 1, 4);
    const w = normalizeWeights(opts.w);
    const ret = clamp(Number(opts.retention) || 0.9, 0.7, 0.97);
    const maxI = Math.max(1, Math.round(Number(opts.maxInterval) || 36500));
    const learn = opts.learnSteps ?? [60000, 600000];
    const relearn = opts.relearnSteps ?? [600000];
    const fuzz = opts.fuzzRand || null;
    const dayCost = fuzz ? (opts.dayCost || null) : null;
    const dueFor = opts.nextDayDueMs || ((d) => nowMs + d * DAY_MS);
    const q = card.q ?? 0, lapsed = q === 2 && g === 1 ? 1 : 0;

    const toRev = (s, d, ivl) => ({
        card: { ...card, s, d, q: 2, step: 0, ivl, due: dueFor(ivl), reps: (card.reps || 0) + 1, lapses: (card.lapses || 0) + lapsed, last: nowMs },
        stepMs: 0, ivlDays: ivl, isReview: true,
    });
    const toStep = (s, d, nq, step, stepMs) => ({
        card: { ...card, s, d, q: nq, step, ivl: 0, due: nowMs + stepMs, reps: (card.reps || 0) + 1, lapses: (card.lapses || 0) + lapsed, last: nowMs },
        stepMs, ivlDays: 0, isReview: false,
    });

    if (q === 0) {
        const s = initStability(g, w), d = initDifficulty(g, w);
        if (!learn.length) {
            const againI = nextInterval(initStability(1, w), ret, w, maxI, g === 1 ? fuzz : null, 1, g === 1 ? dayCost : null);
            const hardI = nextInterval(initStability(2, w), ret, w, maxI, g === 2 ? fuzz : null, againI, g === 2 ? dayCost : null);
            const goodI = nextInterval(initStability(3, w), ret, w, maxI, g === 3 ? fuzz : null, hardI, g === 3 ? dayCost : null);
            const easyI = nextInterval(initStability(4, w), ret, w, maxI, g === 4 ? fuzz : null, Math.min(maxI, goodI + 1), g === 4 ? dayCost : null);
            return toRev(s, d, g === 1 ? againI : g === 2 ? hardI : g === 3 ? goodI : easyI);
        }
        if (g === 4) {
            const goodI = nextInterval(initStability(3, w), ret, w, maxI, null, 1);
            return toRev(s, d, nextInterval(s, ret, w, maxI, fuzz, Math.min(maxI, goodI + 1), dayCost));
        }
        if (g === 1) return toStep(s, d, 1, 0, learn[0]);
        if (g === 2) return toStep(s, d, 1, 0, hardDelay(learn, 0));
        if (learn.length === 1) return toRev(s, d, nextInterval(s, ret, w, maxI, fuzz, 1, dayCost));
        return toStep(s, d, 1, 1, learn[1]);
    }

    const elapsed = card.last
        ? (opts.dayDiff ? Math.max(0, Math.round(opts.dayDiff(card.last, nowMs))) : Math.max(0, Math.floor((nowMs - card.last) / DAY_MS)))
        : Math.max(0, Math.round(card.ivl || 0));
    const sCur = clamp(card.s || MIN_S, MIN_S, MAX_S), dCur = clamp(card.d || initDifficulty(3, w), 1, 10);

    if (q === 1 || q === 3) {
        const steps = q === 3 ? relearn : learn;
        const r = forgettingCurve(elapsed, sCur, w);
        const upd = (x) => (elapsed === 0 ? shortTermStability(sCur, x, w) : x === 1 ? nextForgetStability(dCur, sCur, r, w) : nextRecallStability(dCur, sCur, r, x, w));
        const s = upd(g), d = nextDifficulty(dCur, g, w);
        if (!steps.length || g === 4) {
            const goodI = nextInterval(upd(3), ret, w, maxI, null, 1);
            const minI = g === 4 ? Math.min(maxI, goodI + 1) : 1;
            return toRev(s, d, nextInterval(s, ret, w, maxI, fuzz, minI, dayCost));
        }
        const curStep = card.step || 0;
        if (g === 1) return toStep(s, d, q, 0, steps[0]);
        if (g === 2) return toStep(s, d, q, curStep, hardDelay(steps, curStep));
        const nextStep = curStep + 1;
        return nextStep >= steps.length
            ? toRev(s, d, nextInterval(s, ret, w, maxI, fuzz, 1, dayCost))
            : toStep(s, d, q, nextStep, steps[nextStep]);
    }

    const r = forgettingCurve(elapsed, sCur, w), d = nextDifficulty(dCur, g, w);
    if (g === 1) {
        const s = elapsed === 0 ? shortTermStability(sCur, 1, w) : nextForgetStability(dCur, sCur, r, w);
        return !relearn.length
            ? toRev(s, d, nextInterval(s, ret, w, maxI, fuzz, 1, dayCost))
            : toStep(s, d, 3, 0, relearn[0]);
    }
    const updRev = (x) => (elapsed === 0 ? shortTermStability(sCur, x, w) : nextRecallStability(dCur, sCur, r, x, w));
    const hardS = updRev(2), goodS = updRev(3), easyS = updRev(4);
    const hardI = nextInterval(hardS, ret, w, maxI, g === 2 ? fuzz : null, 1, g === 2 ? dayCost : null);
    const goodI = nextInterval(goodS, ret, w, maxI, g === 3 ? fuzz : null, hardI, g === 3 ? dayCost : null);
    const easyI = nextInterval(easyS, ret, w, maxI, g === 4 ? fuzz : null, Math.min(maxI, goodI + 1), g === 4 ? dayCost : null);
    return toRev(g === 2 ? hardS : g === 3 ? goodS : easyS, d, g === 2 ? hardI : g === 3 ? goodI : easyI);
}

export function formatShortDuration(res, isZh) {
    if (res.isReview) {
        const d = res.ivlDays;
        if (d >= 365) return `${(d / 365).toFixed(1)}${isZh ? "年" : "y"}`;
        if (d >= 30) return `${(d / 30).toFixed(1)}${isZh ? "月" : "mo"}`;
        return `${d}${isZh ? "天" : "d"}`;
    }
    const s = Math.max(1, Math.round((res.stepMs || 60000) / 1000));
    if (s < 60) return `${s}s`;
    const m = Math.round(s / 60);
    return m < 60 ? `${m}m` : `${Math.round(m / 60)}h`;
}

export function previewRatings(card, nowMs, opts, isZh) {
    const out = {}, noFuzz = { ...opts, fuzzRand: null };
    for (const g of [1, 2, 3, 4]) out[g] = formatShortDuration(reviewCard(card, g, nowMs, noFuzz), isZh);
    return out;
}

export function isoDayNum(iso) {
    const [y, m, d] = String(iso || "").split("-").map(Number);
    return y ? Math.floor(Date.UTC(y, (m || 1) - 1, d || 1) / DAY_MS) : 0;
}

export function memoryStateFromSm2(easeFactor, interval, sm2Retention = 0.9, w = FSRS6_DEFAULTS) {
    const weights = normalizeWeights(w);
    const { decay, factor } = decayFactor(weights);
    const ret = clamp(Number(sm2Retention) || 0.9, 0.7, 0.97);
    const ivl = Math.max(MIN_S, Number(interval) || MIN_S);
    const s = clamp((ivl * factor) / (Math.pow(ret, -1 / decay) - 1), MIN_S, MAX_S);
    const ef = Math.max(1.3, Number(easeFactor) || 2.5);
    const denom = Math.exp(weights[8]) * Math.pow(s, -weights[9]) * Math.expm1((1 - ret) * weights[10]);
    const rawD = denom > 0 ? 11 - (ef - 1) / denom : NaN;
    const d = Number.isFinite(rawD) ? clamp(rawD, 1, 10) : clamp(10 - (ef * 1000 - 1300) / 150, 1, 10);
    return { s, d };
}

export function parseSubjectWeights(raw) {
    const map = new Map();
    for (const line of String(raw ?? "").split("\n")) {
        const s = line.trim();
        if (!s || s.startsWith("#")) continue;
        const idx = s.search(/[:：]/);
        if (idx <= 0) continue;
        const name = s.slice(0, idx).trim(), rest = s.slice(idx + 1).trim();
        if (name && rest && isValidWeightsInput(rest)) map.set(name, normalizeWeights(rest));
    }
    return map;
}

export function isValidSubjectWeightsInput(raw) {
    const lines = String(raw ?? "").split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
    return lines.every((line) => {
        const idx = line.search(/[:：]/);
        return idx > 0 && !!line.slice(0, idx).trim() && !!line.slice(idx + 1).trim() && isValidWeightsInput(line.slice(idx + 1));
    });
}

const DAY_ALIASES = {
    "0": 0, "7": 0, sun: 0, sunday: 0, "周日": 0, "周天": 0, "星期日": 0, "星期天": 0, "日": 0, "天": 0,
    "1": 1, mon: 1, monday: 1, "周一": 1, "星期一": 1, "一": 1,
    "2": 2, tue: 2, tues: 2, tuesday: 2, "周二": 2, "星期二": 2, "二": 2,
    "3": 3, wed: 3, wednesday: 3, "周三": 3, "星期三": 3, "三": 3,
    "4": 4, thu: 4, thur: 4, thursday: 4, "周四": 4, "星期四": 4, "四": 4,
    "5": 5, fri: 5, friday: 5, "周五": 5, "星期五": 5, "五": 5,
    "6": 6, sat: 6, saturday: 6, "周六": 6, "星期六": 6, "六": 6,
};

export function parseEasyDays(raw) {
    const out = new Set();
    for (const tok of String(raw ?? "").trim().toLowerCase().split(/[,，、\s]+/).filter(Boolean)) {
        if (tok in DAY_ALIASES) out.add(DAY_ALIASES[tok]);
    }
    return out;
}

const csvCell = (v) => {
    const s = String(v ?? "");
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function formatRevlogCsv(revlog) {
    const rows = [...(revlog || [])].filter((r) => Array.isArray(r) && r.length >= 4).sort((a, b) => a[0] - b[0]);
    const seen = new Set(), lines = ["card_id,review_time,review_rating,review_state,review_duration"];
    for (const r of rows) {
        const cid = String(r[1]), hasState = r.length >= 6 && r[5] != null;
        const st = hasState ? clamp(Number(r[5]) || 1, 1, 3) : (seen.has(cid) ? 2 : 1);
        seen.add(cid);
        lines.push(`${csvCell(cid)},${Math.round(Number(r[0]) || 0)},${clamp(Number(r[2]) || 3, 1, 4)},${st},${Math.max(0, Math.round(Number(r[3]) || 0))}`);
    }
    return lines.join("\n") + "\n";
}
