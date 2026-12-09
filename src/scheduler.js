import { computeUpcomingDue, ghostProgress } from "./gamify.js";
import { t } from "./i18n.js";
import { LocalScheduler } from "./local-scheduler.js";
import { allCards } from "./pool.js";

export class AnkiScheduler {
    constructor(plugin) { this.plugin = plugin; }
    get enabled() { return !!this.plugin.settings.ankiReview; }
    get canAnswer() { return !this.plugin.mobile || !!this.plugin.sync.relay.on; }
    get canSuspendCard() { return !this.plugin.mobile; }
    async init() {}
    async flush() {}
    noteKey(it) { return this.plugin.ankiClient.nidOf(it); }
    openNotes(_pool) { return this.plugin.ankiClient.openNotes(); }
    leechNoteKeys(lt, allowRpc = false) { return this.plugin.ankiClient.leechNoteKeys(lt, allowRpc); }
    hasFreshPacingCache() { return this.plugin.ankiClient.hasFreshPacingCache(); }

    recentAddedCount(pool) {
        if (this.plugin.mobile) return Promise.resolve(null);
        const nids = this.hasFreshPacingCache()
            ? null
            : new Set(allCards(pool).map((it) => this.plugin.ankiClient.nidOf(it)).filter(Boolean));
        return this.plugin.ankiClient.recentAddedCount(nids);
    }

    reviewDays() { return this.plugin.ankiClient.reviewDays(); }
    getReviewDaysMap() { return this.plugin.ankiClient.reviewDaysCache?.map || null; }

    async inspectItem(it, { again, wasReviewable } = {}) {
        const p = this.plugin, nid = p.ankiClient.nidOf(it);
        if (!nid) return { ok: true, statusText: t("notInAnki"), reviewable: false, off: true };
        if (p.mobile) {
            const snap = p.sync.snap;
            if (!p.sync.relay.on) return { ok: true, statusText: t("noRelay"), reviewable: false, off: true };
            if (!snap) return { ok: true, statusText: t("noSnap"), reviewable: false, off: true };
            const cids = snap.notes[String(nid)];
            if (!cids?.length) return { ok: true, statusText: t("noAnkiCard"), reviewable: false, off: true };
            const due = cids.find((c) => snap.due.has(c)), nw = cids.find((c) => snap.new.has(c)), lr = cids.find((c) => snap.learn.has(c));
            const cid = due || nw || lr || cids[0];
            const card = { cardId: cid, lapses: Number(snap.lapses?.[String(cid)] || 0) };
            const by = !again && p.sync.answeredSince(cids);
            const ok = !by && (!!(due || nw) || (!!again && !!lr));
            const statusText = by ? (by === p.local.dev ? t("answeredHere") : t("answeredOn", { dev: p.sync.devName(by) }))
                : wasReviewable && !ok ? t("changedElsewhere")
                : due ? t("dueToday") : nw ? t("isNew") : lr ? t("learning") : t("notDue");
            return { ok: true, statusText, card, reviewable: ok, targetCloze: null, reverse: false, off: !ok };
        }
        let cards;
        try {
            const ids = await p.ankiClient.anki("findCards", { query: `nid:${nid}` });
            if (!ids.length) return { ok: true, statusText: t("noAnkiCard"), reviewable: false, off: true };
            cards = await p.ankiClient.anki("cardsInfo", { cards: ids });
            const due = await p.ankiClient.anki("areDue", { cards: ids });
            cards.forEach((x, i) => (x._due = due[i]));
        } catch {
            return { ok: false, retryable: true, statusText: t("ankiDown"), reviewable: false, off: false };
        }
        const live = cards.filter((x) => x.queue >= 0);
        const card = live.find((x) => x._due) || live.find((x) => x.queue === 0) || live.sort((a, b) => a.due - b.due)[0] || cards[0];
        const queued = !again && p.sync.pendingFor(cards.map((x) => x.cardId));
        if (queued) return { ok: true, statusText: t("queuedPhone", { dev: p.sync.devName(queued.dev) }), card, reviewable: false, off: true };
        const statusText = await p.ankiClient.cardState(card);
        const reviewable = card.queue === 0 || (card.queue > 0 && card._due) || (!!again && (card.queue === 1 || card.queue === 3));
        return {
            ok: true, statusText, card, reviewable,
            targetCloze: cards.length > 1 && it.kind === "cloze" ? card.ord + 1 : null,
            reverse: false, off: !reviewable,
        };
    }

    async answer(card, ease, dur) {
        const p = this.plugin;
        if (p.mobile) {
            return { label: (await p.sync.recordAnswer(card.cardId, ease, dur)) ? t("savedUp") : t("savedLocal"), prevIvl: null, nextIvl: null, prevLast: null, prevQueue: null };
        }
        if (!(await p.ankiClient.answerCard(card.cardId, ease, dur))) throw new Error(t("rejected"));
        const [after] = await p.ankiClient.anki("cardsInfo", { cards: [card.cardId] });
        p.ankiClient.invalidateDue(); p.ankiClient.scheduleSync(); p.sync.snapSoon();
        return {
            label: after.queue === 2 ? t("nextDays", { n: after.interval }) : t("soon"),
            prevIvl: Number(card.interval) || 0,
            nextIvl: after?.queue === 2 ? Number(after.interval) || 0 : 0,
            prevLast: null,
            prevQueue: Number(card.queue) || 0,
            checkDuration: p.settings.durationCheck ? async () => {
                try {
                    const rv = (await p.ankiClient.anki("getReviewsOfCards", { cards: [card.cardId] }))?.[String(card.cardId)] || [];
                    const last = rv.reduce((m, x) => (!m || x.id > m.id ? x : m), null);
                    return !!(last && last.time < 1000);
                } catch { return false; }
            } : null,
        };
    }

    async suspendNote(it) {
        if (this.plugin.mobile || !this.plugin.settings.ankiReview) return null;
        const nid = this.plugin.ankiClient.nidOf(it);
        return nid ? this.plugin.ankiClient.suspendNote(nid) : null;
    }

    suspendCard(cardId) { return this.plugin.ankiClient.suspendCard(cardId); }
}

export class SchedulerRouter {
    constructor(plugin) {
        this.plugin = plugin;
        this.anki = new AnkiScheduler(plugin);
        this.local = new LocalScheduler(plugin);
    }
    isLocal() { return this.plugin.settings.schedulerMode !== "anki"; }
    active() { return this.isLocal() ? this.local : this.anki; }
    get enabled() { return this.active().enabled; }
    get canAnswer() { return this.active().canAnswer; }
    get canSuspendCard() { return this.active().canSuspendCard; }
    init() { return this.isLocal() ? this.local.init() : Promise.resolve(); }
    flush() { return this.local.loaded ? this.local.flush() : Promise.resolve(); }
    noteKey(it) { return this.active().noteKey(it); }
    openNotes(pool) { return this.active().openNotes(pool); }
    hasFreshPacingCache() { return this.active().hasFreshPacingCache(); }
    recentAddedCount(pool) { return this.active().recentAddedCount(pool); }
    reviewDays() { return this.active().reviewDays(); }
    getReviewDaysMap() { return this.active().getReviewDaysMap(); }
    inspectItem(it, opts) { return this.active().inspectItem(it, opts); }
    answer(card, ease, dur) { return this.active().answer(card, ease, dur); }
    suspendNote(it) { return this.active().suspendNote(it); }
    suspendCard(cardId) { return this.active().suspendCard(cardId); }
    buryCard(cardId) { return this.active().buryCard?.(cardId) || null; }
    nudgeNoteDue(it) { return this.isLocal() ? this.local.nudgeNoteDue(it) : Promise.resolve({ ok: false, count: 0, undo: async () => true }); }

    async leechNoteKeys(lt, allowRpc = false) {
        if (!lt || lt <= 0) return new Set();
        if (this.isLocal()) {
            const out = new Set();
            for (const [cid, rec] of Object.entries(this.local.state.cards || {})) {
                if (rec?.q !== -1 && Number(rec?.lapses) >= lt) {
                    const idx = cid.lastIndexOf(":");
                    if (idx > 0) out.add(cid.slice(0, idx));
                }
            }
            return out;
        }
        return this.anki.leechNoteKeys(lt, allowRpc);
    }

    ghostOf(card) {
        if (!this.isLocal() || !card?.cardId || !(Number(card.reps) > 0)) return null;
        return ghostProgress(this.local.state.revlog, card.cardId, 3);
    }

    upcomingDue(days = 7) {
        if (!this.isLocal()) return null;
        const now = Date.now(), tr = this.plugin.tracker;
        return computeUpcomingDue(this.local.state.cards, tr.businessMoment(now).valueOf(), tr.businessDay(now), days);
    }
}
