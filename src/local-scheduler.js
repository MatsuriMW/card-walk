import { FSRS_REVLOG_CAP, FSRS_REVLOG_FILE, FSRS_SAVE_DEBOUNCE_MS, FSRS_STATE_FILE, PACING_TTL_MS } from "./constants.js";
import { DAY_MS, clamp, createNewCard, formatRevlogCsv, isoDayNum, memoryStateFromSm2, normalizeWeights, parseEasyDays, parseSteps, parseSubjectWeights, previewRatings, reviewCard } from "./fsrs.js";
import { cardText, clozeNumbers, extractBlockId, isReversedCard } from "./card-text.js";
import { lang, t } from "./i18n.js";
import { allCards } from "./pool.js";
import { fnv, rng, trimSlash } from "./utils.js";

const emptyState = () => ({ v: 1, updatedAt: 0, cards: {}, byDay: {}, revlog: [] });

export function mergeState(disk, local) {
    const a = disk || emptyState(), b = local || emptyState();
    const cards = { ...a.cards };
    for (const [k, rv] of Object.entries(b.cards || {})) {
        const dv = cards[k];
        if (!dv || (rv.last || 0) > (dv.last || 0) || ((rv.last || 0) === (dv.last || 0) && (rv.reps || 0) >= (dv.reps || 0))) {
            cards[k] = rv;
        }
    }
    const byDay = { ...a.byDay };
    for (const [d, n] of Object.entries(b.byDay || {})) byDay[d] = Math.max(byDay[d] || 0, Number(n) || 0);
    const seen = new Map();
    for (const row of [...(a.revlog || []), ...(b.revlog || [])]) {
        if (Array.isArray(row) && row.length >= 4) seen.set(`${row[0]}:${row[1]}`, row);
    }
    const revlog = [...seen.values()].sort((x, y) => x[0] - y[0]).slice(-FSRS_REVLOG_CAP);
    return { v: 1, updatedAt: Math.max(a.updatedAt || 0, b.updatedAt || 0), cards, byDay, revlog };
}

export class LocalScheduler {
    constructor(plugin) {
        this.plugin = plugin;
        this.enabled = true;
        this.canAnswer = true;
        this.canSuspendCard = true;
        this.state = emptyState();
        this.loaded = false;
        this.saveTimer = null;
        this.pacingCache = null;
        this._keyCache = new WeakMap();
    }

    statePath() {
        const dir = trimSlash(this.plugin.manifest?.dir || "");
        return dir ? `${dir}/${FSRS_STATE_FILE}` : FSRS_STATE_FILE;
    }

    async init() {
        if (this.loaded) return;
        this.loaded = true;
        const ad = this.plugin.app?.vault?.adapter, p = this.statePath();
        if (!ad?.exists || !ad?.read) return;
        try {
            if (await ad.exists(p)) {
                const disk = JSON.parse(await ad.read(p));
                this.state = mergeState(disk, this.state);
            }
        } catch (e) { console.warn("[card-walk] 读取本地 FSRS 状态失败", e); }
    }

    scheduleSave() {
        clearTimeout(this.saveTimer);
        this.saveTimer = setTimeout(() => this.flush().catch((e) => console.warn("[card-walk] 保存 FSRS 状态", e)), FSRS_SAVE_DEBOUNCE_MS);
    }

    async flush() {
        clearTimeout(this.saveTimer);
        this.saveTimer = null;
        const ad = this.plugin.app?.vault?.adapter, p = this.statePath();
        if (!ad?.write) return;
        const dir = p.includes("/") ? p.split("/").slice(0, -1).join("/") : "";
        if (dir && ad.exists && !(await ad.exists(dir))) await ad.mkdir?.(dir);
        if (ad.exists && ad.read && (await ad.exists(p))) {
            try { this.state = mergeState(JSON.parse(await ad.read(p)), this.state); } catch { /* 磁盘损坏按当前内存覆写 */ }
        }
        this.state.updatedAt = Date.now();
        await ad.write(p, JSON.stringify(this.state));
    }

    resolveWeights(subject = "") {
        const s = this.plugin.settings;
        if (subject) {
            const bySubj = parseSubjectWeights(s.fsrsSubjectWeights);
            if (bySubj.has(subject)) return bySubj.get(subject);
        }
        return normalizeWeights(s.fsrsWeights);
    }

    buildDayCost(todayBiz, day0, activeCardId) {
        const s = this.plugin.settings;
        const counts = new Map();
        for (const [cid, rec] of Object.entries(this.state.cards)) {
            if (cid === activeCardId || rec?.q !== 2 || rec.buriedDay === todayBiz) continue;
            const off = Math.round((rec.due - day0) / DAY_MS);
            counts.set(off, (counts.get(off) || 0) + 1);
        }
        const todayNum = isoDayNum(todayBiz);
        const easyDays = parseEasyDays(s.fsrsEasyDays);
        return (d) => {
            const dow = new Date((todayNum + d) * DAY_MS).getUTCDay();
            return ((counts.get(d) || 0) + 1) / (easyDays.has(dow) ? 0.5 : 1);
        };
    }

    fsrsOpts(nowMs = Date.now(), cardId = "", reps = 0, withFuzz = false, subject = "") {
        const s = this.plugin.settings, tr = this.plugin.tracker;
        const biz = tr.businessDay(nowMs);
        const day0 = tr.businessMoment(nowMs).valueOf();
        const useFuzz = !!(withFuzz && s.fsrsFuzz !== false);
        return {
            w: this.resolveWeights(subject),
            retention: s.fsrsRetention ?? 0.9,
            maxInterval: s.fsrsMaxInterval ?? 36500,
            learnSteps: parseSteps(s.fsrsLearnSteps, [60000, 600000]),
            relearnSteps: parseSteps(s.fsrsRelearnSteps, [600000]),
            nextDayDueMs: (days) => day0 + days * DAY_MS,
            dayDiff: (fromMs, toMs) => Math.max(0, isoDayNum(tr.businessDay(toMs)) - isoDayNum(tr.businessDay(fromMs))),
            fuzzRand: useFuzz ? rng(`${cardId}#${reps}#${biz}`) : null,
            dayCost: useFuzz ? this.buildDayCost(biz, day0, cardId) : null,
        };
    }

    noteKey(it) {
        const c = this.plugin.app?.metadataCache?.getFileCache(it.file) || null;
        const hit = this._keyCache.get(it);
        if (hit && hit.c === c) return hit.key;
        const end = it.end ?? it.line, cand = [];
        it.text.split("\n").forEach((l, i) => { const id = extractBlockId(l); if (id) cand.push({ id, line: it.line + i }); });
        for (const [id, b] of Object.entries(c?.blocks || {})) {
            if (b.position.start.line >= it.line && b.position.start.line <= end + 1) cand.push({ id, line: b.position.start.line });
        }
        const rank = (x) => (x.line === it.line ? 0 : x.line === end + 1 ? 1 : 2);
        cand.sort((a, b) => rank(a) - rank(b) || a.line - b.line);
        const key = cand[0]?.id ? `b:${it.file.path}#${cand[0].id.toLowerCase()}` : `h:${it.file.path}#${fnv(cardText(it.text))}`;
        this._keyCache.set(it, { c, key });
        return key;
    }

    subCardsOf(it) {
        const nk = this.noteKey(it);
        if (it.kind === "cloze") {
            const nums = clozeNumbers(it.text);
            return (nums.length ? nums : [1]).map((n) => ({ cardId: `${nk}:${n - 1}`, ord: n - 1, _clozeNum: n, _reverse: false }));
        }
        return isReversedCard(it.text)
            ? [0, 1].map((ord) => ({ cardId: `${nk}:${ord}`, ord, _clozeNum: null, _reverse: ord === 1 }))
            : [{ cardId: `${nk}:0`, ord: 0, _clozeNum: null, _reverse: false }];
    }

    isDue(rec, nowMs, todayEndMs, todayBiz) {
        if (!rec || rec.q === -1 || rec.buriedDay === todayBiz || rec.q === 0) return false;
        return rec.q === 2 ? rec.due < todayEndMs : rec.due <= nowMs;
    }

    async openNotes(pool) {
        if (!pool) return null;
        const now = Date.now(), tr = this.plugin.tracker, biz = tr.businessDay(now);
        const day0 = tr.businessMoment(now).valueOf(), todayEnd = day0 + DAY_MS;
        const due = new Set(), open = new Set(), late = new Map();
        for (const it of allCards(pool)) {
            const nk = this.noteKey(it);
            for (const sc of this.subCardsOf(it)) {
                const rec = this.state.cards[sc.cardId];
                if (rec?.q === -1 || rec?.buriedDay === biz) continue;
                if (!rec || rec.q === 0) { open.add(nk); continue; }
                if (this.isDue(rec, now, todayEnd, biz)) {
                    due.add(nk); open.add(nk);
                    if (rec.q === 2) {
                        const ov = Math.floor((day0 - rec.due) / DAY_MS);
                        const tier = ov >= 30 ? 3 : ov >= 7 ? 2 : ov >= 1 ? 1 : 0;
                        if (tier > (late.get(nk) || 0)) late.set(nk, tier);
                    }
                }
            }
        }
        return { due, open, late };
    }

    async inspectItem(it, { again } = {}) {
        const now = Date.now(), tr = this.plugin.tracker, biz = tr.businessDay(now);
        const day0 = tr.businessMoment(now).valueOf(), todayEnd = day0 + DAY_MS;
        const subs = this.subCardsOf(it);
        const cards = subs.map((sc) => {
            const rec = this.state.cards[sc.cardId] || createNewCard(now, biz);
            const queue = rec.buriedDay === biz ? -2 : rec.q;
            const _due = this.isDue(rec, now, todayEnd, biz);
            return { ...rec, ...sc, queue, interval: rec.ivl, _due };
        });
        const live = cards.filter((x) => x.queue >= 0);
        const card = live.find((x) => x._due) || live.find((x) => x.queue === 0) || [...live].sort((a, b) => a.due - b.due)[0] || cards[0];
        const statusText = card.queue === -1 ? t("suspended")
            : card.queue < -1 ? t("buried")
            : card.queue === 0 ? t("isNew")
            : card._due ? (card.queue === 2 ? t("dueToday") : t("learning"))
            : card.queue !== 2 ? t("learning")
            : card.due > day0 ? t("inDays", { n: Math.max(1, Math.round((card.due - day0) / DAY_MS)) })
            : t("interval", { n: card.interval });
        const reviewable = card.queue === 0 || (card.queue > 0 && card._due) || (!!again && (card.queue === 1 || card.queue === 3));
        const subject = !it.lang && this.plugin.subjects?.list?.().length ? this.plugin.subjects.of(it) : "";
        const opts = this.fsrsOpts(now, card.cardId, card.reps, false, subject);
        const _preview = reviewable ? previewRatings(card, now, opts, lang() === "zh") : null;
        const _siblings = subs.map((sc) => sc.cardId).filter((id) => id !== card.cardId);
        return {
            ok: true, statusText, card: { ...card, _preview, _subject: subject, _siblings }, reviewable,
            targetCloze: cards.length > 1 && it.kind === "cloze" ? card._clozeNum : null,
            reverse: !!card._reverse, off: !reviewable,
        };
    }

    async answer(card, ease, durSec) {
        const now = Date.now(), biz = this.plugin.tracker.businessDay(now);
        const prev = this.state.cards[card.cardId] || createNewCard(now, biz);
        const clean = { s: prev.s, d: prev.d, q: prev.q, due: prev.due, ivl: prev.ivl, step: prev.step, reps: prev.reps, lapses: prev.lapses, last: prev.last, added: prev.added || biz };
        const res = reviewCard(clean, ease, now, this.fsrsOpts(now, card.cardId, clean.reps, true, card._subject || ""));
        this.state.cards[card.cardId] = res.card;
        if (this.plugin.settings.fsrsBurySiblings && card._siblings?.length) {
            for (const sid of card._siblings) {
                const sib = (this.state.cards[sid] ||= createNewCard(now, biz));
                if (sib.q !== -1) sib.buriedDay = biz;
            }
        }
        this.state.byDay[biz] = (this.state.byDay[biz] || 0) + 1;
        this.state.revlog.push([now, card.cardId, ease, Math.round(durSec * 1000), res.ivlDays, clean.q === 0 ? 1 : clamp(clean.q, 1, 3)]);
        this.scheduleSave();
        return { label: res.isReview ? t("nextDays", { n: res.ivlDays }) : t("soon"), prevIvl: clean.ivl, nextIvl: res.isReview ? res.ivlDays : 0, prevLast: clean.last, prevQueue: clean.q };
    }

    async suspendNote(it) {
        const subs = this.subCardsOf(it), biz = this.plugin.tracker.businessDay(), prevs = [];
        for (const sc of subs) {
            const rec = (this.state.cards[sc.cardId] ||= createNewCard(Date.now(), biz));
            if (rec.q !== -1) { prevs.push([sc.cardId, rec.q]); rec.pq = rec.q; rec.q = -1; rec.last = Date.now(); }
        }
        if (prevs.length) this.scheduleSave();
        return {
            suspendedIds: prevs.map((x) => x[0]),
            undo: async () => {
                for (const [cid, pq] of prevs) {
                    const rec = this.state.cards[cid];
                    if (rec && rec.q === -1) { rec.q = rec.pq ?? pq; delete rec.pq; rec.last = Date.now(); }
                }
                if (prevs.length) this.scheduleSave();
                return true;
            },
        };
    }

    async suspendCard(cardId) {
        const biz = this.plugin.tracker.businessDay(), rec = (this.state.cards[cardId] ||= createNewCard(Date.now(), biz));
        const pq = rec.q === -1 ? (rec.pq ?? 0) : rec.q;
        rec.pq = pq; rec.q = -1; rec.last = Date.now();
        this.scheduleSave();
        return {
            undo: async () => {
                const cur = this.state.cards[cardId];
                if (cur && cur.q === -1) { cur.q = cur.pq ?? pq; delete cur.pq; cur.last = Date.now(); this.scheduleSave(); }
                return true;
            },
        };
    }

    async buryCard(cardId) {
        const biz = this.plugin.tracker.businessDay(), rec = (this.state.cards[cardId] ||= createNewCard(Date.now(), biz));
        const prev = rec.buriedDay || "";
        rec.buriedDay = biz;
        this.scheduleSave();
        return {
            undo: async () => {
                const cur = this.state.cards[cardId];
                if (cur) { if (prev) cur.buriedDay = prev; else delete cur.buriedDay; this.scheduleSave(); }
                return true;
            },
        };
    }

    async nudgeNoteDue(it) {
        const now = Date.now(), tr = this.plugin.tracker, biz = tr.businessDay(now);
        const day0 = tr.businessMoment(now).valueOf(), todayEnd = day0 + DAY_MS, snaps = [];
        for (const sc of this.subCardsOf(it)) {
            const rec = this.state.cards[sc.cardId];
            if (!rec || rec.q === -1 || rec.q === 0) continue;
            if (this.isDue(rec, now, todayEnd, biz) && rec.buriedDay !== biz) continue;
            snaps.push([sc.cardId, rec.due, rec.buriedDay || "", rec.last || 0]);
            rec.due = rec.q === 2 ? day0 : now;
            delete rec.buriedDay;
            rec.last = now;
        }
        if (!snaps.length) return { ok: false, count: 0, undo: async () => true };
        this.scheduleSave();
        return {
            ok: true, count: snaps.length,
            undo: async () => {
                for (const [id, due, bDay, last] of snaps) {
                    const cur = this.state.cards[id];
                    if (!cur) continue;
                    cur.due = due; cur.last = last;
                    if (bDay) cur.buriedDay = bDay; else delete cur.buriedDay;
                }
                this.scheduleSave();
                return true;
            },
        };
    }

    async reviewDays() { return true; }
    getReviewDaysMap() { return this.state.byDay; }
    hasFreshPacingCache() { return !!(this.pacingCache && Date.now() - this.pacingCache.at < PACING_TTL_MS); }

    async recentAddedCount(pool) {
        if (this.hasFreshPacingCache()) return this.pacingCache.count;
        const now = Date.now(), cutMs = now - 14 * DAY_MS, cutIso = this.plugin.tracker.businessDay(cutMs);
        let count = 0;
        for (const it of allCards(pool)) {
            const subs = this.subCardsOf(it);
            const recs = subs.map((sc) => this.state.cards[sc.cardId]).filter(Boolean);
            const addedDates = recs.map((r) => r.added).filter(Boolean);
            if (addedDates.length ? addedDates.some((d) => d >= cutIso) : it.at >= cutMs) count++;
        }
        this.pacingCache = { at: now, count };
        return count;
    }

    revlogCsvPath() {
        const dir = trimSlash(this.plugin.manifest?.dir || "");
        return dir ? `${dir}/${FSRS_REVLOG_FILE}` : FSRS_REVLOG_FILE;
    }

    async exportRevlogCsv() {
        await this.init();
        const rows = (this.state.revlog || []).filter((r) => Array.isArray(r) && r.length >= 4);
        const path = this.revlogCsvPath();
        if (!rows.length) return { csv: "", count: 0, path };
        const csv = formatRevlogCsv(rows);
        const ad = this.plugin.app?.vault?.adapter;
        if (ad?.write) {
            const dir = path.includes("/") ? path.split("/").slice(0, -1).join("/") : "";
            if (dir && ad.exists && !(await ad.exists(dir))) await ad.mkdir?.(dir);
            await ad.write(path, csv);
        }
        return { csv, count: rows.length, path };
    }

    async resolveAnkiTodayDue(ac, infos, dueSet) {
        try {
            const infoMap = new Map(infos.map((c) => [c.cardId, c]));
            const zero = await ac.anki("findCards", { query: "is:review -is:suspended prop:due=0" });
            if (zero?.length) {
                const hit = infoMap.get(zero[0]) || (await ac.anki("cardsInfo", { cards: [zero[0]] }))?.[0];
                if (hit && Number(hit.queue) === 2 && hit.due != null && Number.isFinite(Number(hit.due))) return Number(hit.due);
            }
            const anchor = infos.find((c) => Number(c.queue) === 2 && c.due != null && Number.isFinite(Number(c.due)));
            if (!anchor) return null;
            const hasProp = async (expr) => !!((await ac.anki("findCards", { query: `cid:${anchor.cardId} ${expr}` }))?.length);
            if (dueSet.has(anchor.cardId)) {
                let lo = 0, hi = 0;
                if (!(await hasProp("prop:due>=0"))) {
                    lo = -1;
                    while (!(await hasProp(`prop:due>=${lo}`))) {
                        if (lo <= -36500) return null;
                        hi = lo;
                        lo = Math.max(-36500, lo * 2);
                    }
                    hi = hi || -1;
                    while (lo < hi) {
                        const mid = Math.ceil((lo + hi) / 2);
                        if (await hasProp(`prop:due>=${mid}`)) lo = mid;
                        else hi = mid - 1;
                    }
                }
                return Number(anchor.due) - lo;
            }
            let lo = 1, hi = Math.max(2, Number(anchor.interval) || 2);
            while (!(await hasProp(`prop:due<=${hi}`))) {
                if (hi >= 36500) return null;
                lo = hi + 1;
                hi = Math.min(36500, hi * 2);
            }
            while (lo < hi) {
                const mid = Math.floor((lo + hi) / 2);
                if (await hasProp(`prop:due<=${mid}`)) hi = mid;
                else lo = mid + 1;
            }
            return Number(anchor.due) - lo;
        } catch { return null; }
    }

    async importFromAnki(pool) {
        const p = this.plugin, ac = p.ankiClient;
        if (p.mobile) throw new Error("AnkiConnect is desktop only");
        if (!pool) pool = await p.poolService.walk();
        const byNid = new Map();
        for (const it of allCards(pool)) { const nid = ac.nidOf(it); if (nid && !byNid.has(nid)) byNid.set(nid, it); }
        const nids = [...byNid.keys()], cardIds = [], now = Date.now(), tr = p.tracker, day0 = tr.businessMoment(now).valueOf();
        for (let i = 0; i < nids.length; i += 200) {
            const notes = await ac.anki("notesInfo", { notes: nids.slice(i, i + 200) });
            for (const x of notes || []) for (const cid of x?.cards || []) cardIds.push(cid);
        }
        const infos = [];
        for (let i = 0; i < cardIds.length; i += 200) infos.push(...((await ac.anki("cardsInfo", { cards: cardIds.slice(i, i + 200) })) || []));
        const revIds = infos.filter((c) => c.queue === 2).map((c) => c.cardId);
        const dueSet = new Set();
        if (revIds.length) {
            const dues = await ac.anki("areDue", { cards: revIds });
            revIds.forEach((cid, i) => { if (dues?.[i]) dueSet.add(cid); });
        }
        const todayAnkiDue = await this.resolveAnkiTodayDue(ac, infos, dueSet);
        let imported = 0, skipped = 0;
        for (const c of infos) {
            const it = byNid.get(Number(c.note ?? c.noteId));
            if (!it) { skipped++; continue; }
            const cid = `${this.noteKey(it)}:${Number(c.ord) || 0}`;
            const cur = this.state.cards[cid];
            const added = c.note ? tr.businessDay(Number(c.note)) : tr.businessDay(it.at);
            const q = Number(c.queue), ivl = Math.max(0, Number(c.interval) || 0);
            const due = q === 2
                ? (todayAnkiDue != null && c.due != null && Number.isFinite(Number(c.due))
                    ? day0 + (Number(c.due) - todayAnkiDue) * DAY_MS
                    : dueSet.has(c.cardId) ? day0 : day0 + Math.max(1, ivl) * DAY_MS)
                : (q === 1 || q === 3) && c.due ? (Number(c.due) < 1e11 ? Number(c.due) * 1000 : Number(c.due)) : now;
            const importedLast = c.reps ? (q === 2 ? Math.min(now, due - Math.max(1, ivl) * DAY_MS + 12 * 3600000) : now) : 0;
            if (cur && cur.reps && cur.last >= importedLast && cur.reps >= (c.reps || 0)) { skipped++; continue; }
            const ms = c.memory_state || {};
            const subj = !it.lang && p.subjects?.list?.().length ? p.subjects.of(it) : "";
            const sm2 = memoryStateFromSm2((Number(c.factor) || 2500) / 1000, ivl || 0.4, p.settings.fsrsRetention ?? 0.9, this.resolveWeights(subj));
            this.state.cards[cid] = {
                s: Number(ms.stability) || sm2.s, d: Number(ms.difficulty) || sm2.d,
                q: q < -1 ? 2 : q, due, ivl,
                step: 0, reps: Number(c.reps) || 0, lapses: Number(c.lapses) || 0,
                last: importedLast, added,
            };
            imported++;
        }
        try {
            const byDay = await ac.anki("getNumCardsReviewedByDay");
            for (const [day, cnt] of byDay || []) this.state.byDay[day] = Math.max(this.state.byDay[day] || 0, Number(cnt) || 0);
        } catch { /* 忽略无历史接口 */ }
        await this.flush();
        return { imported, skipped };
    }
}
