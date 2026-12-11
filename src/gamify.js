import { shiftIsoDay, splitFenceSegments } from "./card-meta.js";
import { rng } from "./utils.js";

export const FX_PACKS = ["marimba", "paper", "chime"];
export const normalizeFxPack = (v) => (FX_PACKS.includes(v) ? v : "marimba");
export const WALK_STYLES = ["standard", "warmup", "archaeology", "minefield"];
export const normalizeWalkStyle = (v) => (WALK_STYLES.includes(v) ? v : "standard");
export const SWIPE_MODES = ["off", "mobile", "always"];
export const normalizeSwipeMode = (v) => (SWIPE_MODES.includes(v) ? v : "off");
export const isSwipeEnabled = (mode, isMobile) => mode === "always" || (mode === "mobile" && !!isMobile);
export const resolvePlayMode = (enabled, localVal) => !!(enabled && localVal !== false);

export const STAGES = [
    { id: 0, minDays: 0 },
    { id: 1, minDays: 3 },
    { id: 2, minDays: 14 },
    { id: 3, minDays: 60 },
    { id: 4, minDays: 180 },
];

export function stageOf(ivlDays, queue = 2) {
    if (queue === 0 || queue === 1 || queue === 3) return STAGES[0];
    const d = Math.max(0, Number(ivlDays) || 0);
    let hit = STAGES[0];
    for (const s of STAGES) if (d >= s.minDays) hit = s;
    return hit;
}

export function crossedStage(prevIvl, nextIvl, ease, prevQueue = 2) {
    if (ease < 3 || prevIvl == null || nextIvl == null) return null;
    const from = stageOf(prevIvl, prevQueue), to = stageOf(nextIvl, 2);
    return to.id > from.id ? { from, to, major: to.id >= 2 } : null;
}

export const flowTier = (count) => (count >= 13 ? 3 : count >= 7 ? 2 : count >= 3 ? 1 : 0);

export function advanceFlow(state, nowMs, { paused = false, idleMs = 180000 } = {}) {
    let count = Math.max(0, Number(state?.count) || 0);
    if (!paused && state?.lastAt && nowMs - state.lastAt > idleMs) count = Math.floor(count / 2);
    const prevTier = flowTier(count);
    count += 1;
    const tier = flowTier(count);
    return { count, lastAt: nowMs, tier, tieredUp: tier > prevTier };
}

const PENTATONIC = [0, 2, 4, 7, 9, 12];
export const flowPitchStep = (count) => PENTATONIC[Math.min(PENTATONIC.length - 1, Math.floor(Math.max(0, (Number(count) || 1) - 1) / 2))];

export function goalMilestone(done, goal) {
    const d = Math.max(0, Number(done) || 0), g = Math.max(1, Number(goal) || 1);
    if (g >= 4 && d === g - 1) return "lastOne";
    if (g >= 6 && d === Math.ceil(g / 2) && d < g - 1) return "halfway";
    return "";
}

export function pickAnswerFx({ goalRecent, stageHit, rescued, ghostCleared = false, tieredUp = false, ease }) {
    const kind = stageHit?.major ? "milestone" : (rescued || ghostCleared) ? "rescue" : tieredUp ? "flowUp" : ease === 4 ? "easy" : ease === 3 ? "up" : ease === 2 ? "hard" : "down";
    return { sound: goalRecent ? "none" : kind, kind };
}

export const ALL_FRAME_CLASSES = [
    "is-frame-leech",
    "is-frame-again",
    "is-frame-veteran",
    "is-frame-ct-correction",
    "is-frame-ct-check",
    "is-frame-ct-contrast",
];

export function cardFrameClasses({ again, typeTag, interval, lapses, lateTier, leechThreshold, veteranDays = 90 }) {
    const out = [];
    if (leechThreshold > 0 && Number(lapses) >= leechThreshold) out.push("is-frame-leech");
    else if (again) out.push("is-frame-again");
    else if ((interval != null && Number(interval) >= veteranDays) || (interval == null && Number(lateTier) >= 3)) {
        out.push("is-frame-veteran");
    }
    const tag = String(typeTag || "").toLowerCase();
    if (tag === "#ct/correction") out.push("is-frame-ct-correction");
    else if (tag === "#ct/check") out.push("is-frame-ct-check");
    else if (tag === "#ct/contrast") out.push("is-frame-ct-contrast");
    return out;
}

export const canBurnCard = ({ revealed, answered, canSuspendCard, cardId, interval, minDays = 180 }) =>
    !!(revealed && !answered && canSuspendCard && cardId && Number(interval) >= minDays);

export function planWrapUp(visibleCards, queuedItems, maxNormal = 2) {
    const vis = Array.isArray(visibleCards) ? visibleCards : [], queue = Array.isArray(queuedItems) ? queuedItems : [];
    const keepVis = new Set();
    let keptNormal = 0;
    for (const c of vis) {
        if (c.again || c.revealed) { keepVis.add(c.id); if (!c.again) keptNormal++; }
    }
    let budget = Math.max(0, maxNormal - keptNormal);
    for (const c of vis) if (!keepVis.has(c.id) && c.priority && budget > 0) { keepVis.add(c.id); budget--; }
    for (const c of vis) if (!keepVis.has(c.id) && budget > 0) { keepVis.add(c.id); budget--; }
    const dropVisibleIds = new Set(vis.filter((c) => !keepVis.has(c.id)).map((c) => c.id));
    const keepQueueIds = new Set();
    for (const q of queue) {
        if (q.again) keepQueueIds.add(q.id);
        else if (budget > 0) { keepQueueIds.add(q.id); budget--; }
    }
    return { dropVisibleIds, keepQueueIds, remainingCount: keepVis.size + keepQueueIds.size };
}

export const createSessionRecap = () => ({ answered: 0, ms: 0, rescued: 0, milestones: 0, burned: 0, helped: 0, leeches: 0, subjects: {}, oldest: null });

function isOlderReunion(cand, cur) {
    if (!cur) return true;
    const cIvl = cand.prevIvl != null ? Number(cand.prevIvl) : -1, oIvl = cur.prevIvl != null ? Number(cur.prevIvl) : -1;
    if (cIvl !== oIvl) return cIvl > oIvl;
    const cLate = Number(cand.lateTier) || 0, oLate = Number(cur.lateTier) || 0;
    if (cLate !== oLate) return cLate > oLate;
    if (cand.at > 0 && cur.at > 0 && cand.at !== cur.at) return cand.at < cur.at;
    return cand.at > 0 && !cur.at;
}

export function recordSessionAnswer(recap, { ms = 0, rescued = false, majorMilestone = false, subject = "", prevIvl = null, at = 0, lateTier = 0, title = "", path = "", line = 0 }) {
    if (!recap) return;
    recap.answered = (recap.answered || 0) + 1;
    recap.ms = (recap.ms || 0) + Math.max(0, Number(ms) || 0);
    if (rescued) recap.rescued = (recap.rescued || 0) + 1;
    if (majorMilestone) recap.milestones = (recap.milestones || 0) + 1;
    if (subject) recap.subjects[subject] = (recap.subjects[subject] || 0) + 1;
    if (path && ((prevIvl != null && Number(prevIvl) >= 14) || Number(lateTier) >= 2)) {
        const cand = { prevIvl: prevIvl != null ? Number(prevIvl) : null, at: Number(at) || 0, lateTier: Number(lateTier) || 0, title, path, line };
        if (isOlderReunion(cand, recap.oldest)) recap.oldest = cand;
    }
}

export function recordSessionBurn(recap, delta = 1) { if (recap) recap.burned = Math.max(0, (recap.burned || 0) + delta); }
export function recordSessionHelped(recap, delta = 1) { if (recap) recap.helped = Math.max(0, (recap.helped || 0) + delta); }
export function recordSessionLeech(recap, delta = 1) { if (recap) recap.leeches = Math.max(0, (recap.leeches || 0) + delta); }

export function formatRecapCopy({ header, stats, highlights = [], oldest = "" }) {
    return [header, stats, highlights.filter(Boolean).join(" · "), oldest].filter(Boolean).join("\n");
}

export function computeStreak(dayCounts, goal, todayBiz, { restPass = true, windowDays = 60, passEvery = 5, maxPasses = 2 } = {}) {
    const g = Math.max(1, Number(goal) || 1);
    if (!shiftIsoDay(todayBiz, 0)) return { streak: 0, passes: 0, restDays: new Set(), nextPassIn: restPass ? passEvery : 0 };
    const getCount = typeof dayCounts === "function" ? dayCounts : (d) => Number(dayCounts?.[d]) || 0;
    const restDays = new Set();
    let streak = 0, passes = 0, metSincePass = 0;

    for (let i = windowDays - 1; i >= 0; i--) {
        const d = shiftIsoDay(todayBiz, -i), count = Math.max(0, Number(getCount(d)) || 0);
        if (count >= g) {
            streak++;
            if (restPass && passes < maxPasses && ++metSincePass >= passEvery) { passes++; metSincePass = 0; }
        } else if (count > 0) {
            streak++;
        } else if (d !== todayBiz) {
            if (streak > 0 && restPass && passes > 0) { passes--; streak++; restDays.add(d); }
            else { streak = 0; passes = 0; metSincePass = 0; }
        }
    }
    return { streak, passes, restDays, nextPassIn: restPass && passes < maxPasses ? passEvery - metSincePass : 0 };
}

export const emptyDayPlay = () => ({
    rescued: 0, milestones: 0, burned: 0, pruned: 0, helped: 0, leechIds: [],
    ctxExpanded: 0, inboxActed: 0, tutorActed: 0, focusAnswered: 0, reunionHit: 0, subjects: {}, oldest: null,
});

export function ensureDayPlay(map, todayBiz, keepDays = 7) {
    const cutoff = shiftIsoDay(todayBiz, -(Math.max(1, keepDays) - 1));
    if (cutoff) for (const k of Object.keys(map)) if (k < cutoff) delete map[k];
    const cur = map[todayBiz], base = emptyDayPlay();
    if (!cur || typeof cur !== "object") return (map[todayBiz] = base);
    for (const f of ["rescued", "milestones", "burned", "pruned", "helped", "ctxExpanded", "inboxActed", "tutorActed", "focusAnswered", "reunionHit"]) {
        base[f] = Math.max(0, Number(cur[f]) || 0);
    }
    base.leechIds = Array.isArray(cur.leechIds) ? cur.leechIds.map(String).filter(Boolean) : [];
    if (Array.isArray(cur.subjects)) {
        for (const s of cur.subjects) if (s) base.subjects[s] = (base.subjects[s] || 0) + 1;
    } else if (cur.subjects && typeof cur.subjects === "object") {
        for (const [k, v] of Object.entries(cur.subjects)) {
            const n = Math.max(0, Number(v) || 0);
            if (k && n > 0) base.subjects[k] = n;
        }
    }
    base.oldest = cur.oldest && typeof cur.oldest === "object" && cur.oldest.path ? cur.oldest : null;
    return (map[todayBiz] = base);
}

export function recordDayAnswer(entry, { rescued = false, majorMilestone = false, focused = false, reunion = false, subject = "", prevIvl = null, at = 0, lateTier = 0, title = "", path = "", line = 0 }) {
    if (!entry) return;
    if (rescued) entry.rescued = (entry.rescued || 0) + 1;
    if (majorMilestone) entry.milestones = (entry.milestones || 0) + 1;
    if (focused) entry.focusAnswered = (entry.focusAnswered || 0) + 1;
    if (reunion) entry.reunionHit = (entry.reunionHit || 0) + 1;
    if (subject) { entry.subjects ||= {}; entry.subjects[subject] = (entry.subjects[subject] || 0) + 1; }
    if (path && ((prevIvl != null && Number(prevIvl) >= 14) || Number(lateTier) >= 2)) {
        const cand = { prevIvl: prevIvl != null ? Number(prevIvl) : null, at: Number(at) || 0, lateTier: Number(lateTier) || 0, title, path, line };
        if (isOlderReunion(cand, entry.oldest)) entry.oldest = cand;
    }
}

export function recordDayCount(entry, field, delta = 1) {
    if (!entry || !field) return;
    entry[field] = Math.max(0, (Number(entry[field]) || 0) + delta);
}

export function recordDayLeech(entry, id, cap = 100) {
    const k = String(id || "").trim();
    if (!entry || !k) return false;
    entry.leechIds ||= [];
    if (entry.leechIds.includes(k)) return false;
    entry.leechIds.push(k);
    if (entry.leechIds.length > cap) entry.leechIds = entry.leechIds.slice(-cap);
    return true;
}

export function dayPlayToRecap(entry) {
    if (!entry) return null;
    const leeches = entry.leechIds?.length || 0, hasSubj = Object.keys(entry.subjects || {}).length > 0;
    if (!entry.rescued && !entry.milestones && !entry.burned && !entry.helped && !leeches && !hasSubj && !entry.oldest) return null;
    return {
        answered: 0, ms: 0, rescued: entry.rescued || 0, milestones: entry.milestones || 0,
        burned: entry.burned || 0, helped: entry.helped || 0, leeches,
        subjects: { ...entry.subjects }, oldest: entry.oldest || null,
    };
}

export function dailyQuests(todayBiz, dayPlay, caps = {}) {
    const dp = dayPlay || emptyDayPlay();
    const goal = Math.max(1, Number(caps.goal) || 20), goalDone = Math.max(0, Number(caps.goalDone) || 0);
    const eligible = [];
    if (caps.canAnswer !== false) eligible.push({ id: "rescue", target: 1, progress: dp.rescued || 0 });
    if (caps.hasInboxOrTutor) {
        eligible.push({ id: "prune", target: 1, progress: (dp.inboxActed || 0) + (dp.tutorActed || 0) + (dp.pruned || 0) + (dp.burned || 0) + (dp.helped || 0) });
    }
    if (caps.hasReunion !== false) eligible.push({ id: "reunion", target: 1, progress: dp.reunionHit || 0 });
    if (Number(caps.subjectCount) >= 2) {
        eligible.push({ id: "wander", target: 2, progress: Object.values(dp.subjects || {}).filter((n) => n >= 2).length });
    }
    eligible.push({ id: "focus5", target: Math.min(5, goal), progress: dp.focusAnswered || 0 });

    const rand = rng(`${todayBiz}#quests`), shuffled = [...eligible];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const picked = shuffled.slice(0, 3);
    if (picked.length < 3) picked.push({ id: "warmup", target: Math.min(5, goal), progress: goalDone });
    const items = picked.map((q) => {
        const progress = Math.min(q.target, Math.max(0, Number(q.progress) || 0));
        return { id: q.id, target: q.target, progress, done: progress >= q.target };
    });
    return { items, done: items.filter((q) => q.done).length, total: items.length };
}

export function sortByWalkStyle(items, style, getMeta) {
    const list = Array.isArray(items) ? items : [], norm = normalizeWalkStyle(style);
    if (norm === "standard" || list.length <= 1) return [...list];
    const wrapped = list.map((it, idx) => ({ it, idx, m: (getMeta && getMeta(it)) || {} }));
    if (norm === "warmup") {
        const easy = wrapped
            .filter(({ m }) => (Number(m.len) || 0) <= 120 && !m.isLeech && (Number(m.lateTier) || 0) <= 1)
            .sort((a, b) => (Number(a.m.len) || 0) - (Number(b.m.len) || 0) || a.idx - b.idx)
            .slice(0, 3);
        const used = new Set(easy.map((x) => x.idx));
        return [...easy, ...wrapped.filter((x) => !used.has(x.idx))].map((x) => x.it);
    }
    if (norm === "archaeology") {
        wrapped.sort((a, b) =>
            (b.m.isDue ? 1 : 0) - (a.m.isDue ? 1 : 0)
            || (Number(b.m.lateTier) || 0) - (Number(a.m.lateTier) || 0)
            || (Number(a.m.at) || 0) - (Number(b.m.at) || 0)
            || a.idx - b.idx);
        return wrapped.map((x) => x.it);
    }
    const mineScore = (m) => {
        const tag = String(m.typeTag || "").toLowerCase();
        return (m.isLeech ? 4 : 0) + (tag === "#ct/correction" || tag === "#ct/check" ? 2 : 0) + ((Number(m.lateTier) || 0) >= 2 ? Number(m.lateTier) : 0);
    };
    wrapped.sort((a, b) =>
        mineScore(b.m) - mineScore(a.m)
        || (b.m.isDue ? 1 : 0) - (a.m.isDue ? 1 : 0)
        || (Number(b.m.lateTier) || 0) - (Number(a.m.lateTier) || 0)
        || a.idx - b.idx);
    return wrapped.map((x) => x.it);
}

export function ghostProgress(revlog, cardId, maxDots = 3) {
    if (!Array.isArray(revlog) || !cardId) return null;
    let streak = 0;
    for (let i = revlog.length - 1; i >= 0; i--) {
        const row = revlog[i];
        if (row?.[1] !== cardId) continue;
        const ease = Number(row[2]);
        if (ease === 1) return { lit: streak, total: maxDots };
        if (ease >= 3 && ++streak >= maxDots) return null;
    }
    return null;
}

export function computeUpcomingDue(cards, day0Ms, todayBiz, days = 7) {
    const buckets = Array.from({ length: days }, (_, i) => ({ day: shiftIsoDay(todayBiz, i), offset: i, count: 0 }));
    if (!cards || !shiftIsoDay(todayBiz, 0)) return buckets;
    const DAY = 86400000;
    for (const rec of Object.values(cards)) {
        if (!rec || rec.q === -1 || rec.q === 0) continue;
        let off = rec.q === 2 ? Math.round((rec.due - day0Ms) / DAY) : Math.floor((rec.due - day0Ms) / DAY);
        if (!Number.isFinite(off)) continue;
        if (rec.buriedDay === todayBiz && off <= 0) off = 1;
        else if (off < 0) off = 0;
        if (off >= 0 && off < days) buckets[off].count++;
    }
    return buckets;
}

export function parseInterludeQuotes(raw, privateRe = null) {
    const src = String(raw || "").split(/\r?\n/);
    let bodyStart = 0;
    if (src[0]?.trim() === "---") {
        const end = src.indexOf("---", 1);
        if (end > 0) bodyStart = end + 1;
    }
    const out = [];
    let lineIdx = 0;
    for (const seg of splitFenceSegments(raw)) {
        if (seg.fenced) { lineIdx += seg.lines.length; continue; }
        for (const line of seg.lines) {
            const cur = lineIdx++;
            if (cur < bodyStart || (privateRe && privateRe.test(line)) || /!\[[^\]]*\]\(https?:\/\//i.test(line)) continue;
            const tr = line.trim();
            if (!tr || /^#+\s/.test(tr) || /^[-*_]{3,}$/.test(tr) || /^\|?[\s:|-]+\|?$/.test(tr) || /^<!--[\s\S]*-->$/.test(tr)) continue;
            const text = tr
                .replace(/<!--[\s\S]*?-->/g, "")
                .replace(/^(?:>\s*)+/, "")
                .replace(/^(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?/, "")
                .replace(/\s+\^[\w-]+$/, "")
                .trim();
            if (text.length >= 4) out.push({ text, line: cur });
        }
    }
    return out;
}

export function mapInboxKey(key) {
    if (key === "ArrowDown" || key === "j" || key === "J") return { type: "nav", dir: 1 };
    if (key === "ArrowUp" || key === "k" || key === "K") return { type: "nav", dir: -1 };
    if (key === "Enter" || key === " ") return { type: "promote" };
    if (key === "p" || key === "P") return { type: "promoteNow" };
    if (key === "Backspace" || key === "x" || key === "X") return { type: "dismiss" };
    if (key === "d" || key === "D") return { type: "defer" };
    if (key === "t" || key === "T") return { type: "tutor" };
    if (key === "e" || key === "E") return { type: "edit" };
    return null;
}

export function mapTutorKey(key) {
    if (key === "ArrowDown" || key === "j" || key === "J") return { type: "nav", dir: 1 };
    if (key === "ArrowUp" || key === "k" || key === "K") return { type: "nav", dir: -1 };
    if (key === "Enter" || key === " " || key === "t" || key === "T") return { type: "chat" };
    if (key === "Backspace" || key === "x" || key === "X" || key === "d" || key === "D") return { type: "done" };
    return null;
}

export function mapGamepadAction(btnIdx, { revealed = false, simpleRating = false } = {}) {
    if (btnIdx === 12 || btnIdx === 4) return { type: "nav", dir: -1 };
    if (btnIdx === 13) return { type: "nav", dir: 1 };
    if (btnIdx === 8) return { type: "back" };
    if (btnIdx === 9) return { type: "focus" };
    if (!revealed) return [0, 1, 2, 3, 5].includes(btnIdx) ? { type: "reveal" } : null;
    if (btnIdx === 5) return { type: "nav", dir: 1 };
    if (btnIdx === 1) return { type: "ease", ease: 1 };
    if (btnIdx === 2) return { type: "ease", ease: simpleRating ? 3 : 2 };
    if (btnIdx === 0) return { type: "ease", ease: 3 };
    if (btnIdx === 3) return { type: "ease", ease: simpleRating ? 3 : 4 };
    return null;
}
