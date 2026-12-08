import { Notice, requestUrl } from "obsidian";
import { ANKI_LIVE, ANKI_PROBE_TIMEOUT_MS, ANKI_SYNC_TIMEOUT_MS, ANKI_TIMEOUT_MS, DUE_TTL_MS, PACING_TTL_MS, REVIEW_DAYS_TTL_MS, SYNC_DEBOUNCE_MS } from "./constants.js";
import { t } from "./i18n.js";
import { extractBlockId } from "./card-text.js";
import { trimSlash, withTimeout } from "./utils.js";

export const ANKI_PLUGIN_IDS = ["flashcards-obsidian", "obsidian-to-anki"];

export function shouldProbeAnki({ mobile, schedulerMode, ankiPrompt } = {}) {
    return !mobile && schedulerMode !== "anki" && !ankiPrompt;
}

export function hasAnkiVaultHint({ manifests, files, getCache, relayUrl } = {}) {
    if (String(relayUrl || "").trim()) return true;
    for (const id of ANKI_PLUGIN_IDS) {
        if (manifests && id in manifests) return true;
    }
    if (files && getCache) {
        for (const f of files) {
            const fc = getCache(f)?.frontmatter?.flashcards;
            if (fc && typeof fc === "object") return true;
        }
    }
    return false;
}

export class AnkiClient {
    constructor(plugin) {
        this.plugin = plugin;
        this.rpcOn = undefined;
        this.dueCache = null;
        this.reviewDaysCache = null;
        this.reviewDaysLoading = false;
        this.pacingCache = null;
        this.pacingLoading = false;
        this.leechCache = null;
        this._nidCache = new WeakMap();
        this.syncTimer = null;
    }

    invalidateDue() { this.dueCache = null; this.leechCache = null; }
    invalidateReviewDays() { this.reviewDaysCache = null; }

    flushPending() {
        if (this.syncTimer) this.sync();
    }

    scheduleSync() {
        const p = this.plugin;
        if (p.mobile || !p.settings.ankiAutoSync) return;
        clearTimeout(this.syncTimer);
        this.syncTimer = setTimeout(() => this.sync(), SYNC_DEBOUNCE_MS);
    }

    async sync() {
        clearTimeout(this.syncTimer);
        this.syncTimer = null;
        try {
            // 同步可能要几十秒，不能用 anki() 那个 4 秒超时
            const r = await withTimeout(
                requestUrl({
                    url: this.plugin.settings.ankiUrl,
                    method: "POST",
                    contentType: "application/json",
                    body: JSON.stringify({ action: "sync", version: 6 }),
                }),
                ANKI_SYNC_TIMEOUT_MS,
                "timeout",
            );
            if (r.json?.error) throw new Error(r.json.error);
        } catch (e) {
            new Notice(t("ankiSyncFail", { e: e.message || e }), 8000);
        }
    }

    // 作答写进 Anki，带上用时（秒）；false = Anki 里没这张卡。新版 AnkiConnect（有 /api/v1）的老接口 answerCards 不转用时，
    // 所以先走新接口（scheduling.predict 拿状态令牌，scheduling.answer 带 elapsedMs）；没有新接口的老版用 answerCards 的 duration（要打补丁才认）
    async answerCard(cid, ease, dur) {
        if (this.rpcOn !== false) {
            try {
                const { stateToken } = await this.rpc("scheduling.predict", { cardId: String(cid) });
                await this.rpc("scheduling.answer", {
                    cardId: String(cid),
                    rating: ["again", "hard", "good", "easy"][ease - 1],
                    stateToken,
                    elapsedMs: Math.round(dur * 1000),
                });
                this.rpcOn = true;
                return true;
            } catch (e) {
                if (e.type === "notFound") return false;
                if (!e.noRpc) throw e;
                this.rpcOn = false;
            }
        }
        const ok = await this.anki("answerCards", { answers: [{ cardId: cid, ease, duration: dur }] });
        return !!ok?.[0];
    }

    async rpc(method, params) {
        const r = await withTimeout(
            requestUrl({
                url: trimSlash(this.plugin.settings.ankiUrl) + "/api/v1",
                method: "POST",
                contentType: "application/json",
                body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
                throw: false,
            }),
            ANKI_TIMEOUT_MS,
            "Anki timeout",
        );
        let j = null;
        try { j = r.json; } catch { /* 老版回的不是 JSON（404 之类） */ }
        if (j?.jsonrpc !== "2.0") throw Object.assign(new Error("AnkiConnect has no /api/v1"), { noRpc: true });
        if (j.error) throw Object.assign(new Error(j.error.message), { type: j.error.data?.type });
        return j.result;
    }

    async anki(action, params = {}) {
        if (this.plugin.mobile) throw new Error("AnkiConnect is desktop only");
        const r = await withTimeout(
            requestUrl({
                url: this.plugin.settings.ankiUrl,
                method: "POST",
                contentType: "application/json",
                body: JSON.stringify({ action, version: 6, params }),
            }),
            ANKI_TIMEOUT_MS,
            "Anki timeout",
        );
        if (r.json?.error) throw new Error(r.json.error);
        return r.json?.result;
    }

    async probeVersion(timeoutMs = ANKI_PROBE_TIMEOUT_MS) {
        if (this.plugin.mobile) return false;
        const url = String(this.plugin.settings.ankiUrl || "").trim();
        if (!url) return false;
        try {
            const r = await withTimeout(
                requestUrl({
                    url,
                    method: "POST",
                    contentType: "application/json",
                    body: JSON.stringify({ action: "version", version: 6 }),
                }),
                timeoutMs,
                "Anki probe timeout",
            );
            const j = r?.json;
            return !j?.error && typeof j?.result === "number";
        } catch {
            return false;
        }
    }

    // 块对应的 Anki 笔记：Flashcards 把「块 id → nid」记在笔记属性 flashcards 里；块 id 在块首行末尾，或紧跟在块后面单独一行（^q-xxxx）
    nidOf(it) {
        const c = this.plugin.app.metadataCache.getFileCache(it.file) || null;
        const hit = this._nidCache.get(it);
        if (hit && hit.c === c) return hit.nid;
        const fc = c?.frontmatter?.flashcards;
        let nid = null;
        if (fc && typeof fc === "object") {
            const end = it.end ?? it.line;
            const cand = [];
            it.text.split("\n").forEach((l, i) => {
                const id = extractBlockId(l);
                if (id) cand.push({ id, line: it.line + i });
            });
            for (const [id, b] of Object.entries(c.blocks || {})) {
                if (b.position.start.line >= it.line && b.position.start.line <= end + 1) cand.push({ id, line: b.position.start.line });
            }
            const rank = (x) => (x.line === it.line ? 0 : x.line === end + 1 ? 1 : 2);
            cand.sort((a, b) => rank(a) - rank(b) || a.line - b.line);
            for (const x of cand) {
                const e = fc[x.id] || fc[x.id.toLowerCase()];
                if (e?.nid) { nid = Number(e.nid); break; }
            }
        }
        this._nidCache.set(it, { c, nid });
        return nid;
    }

    // 逾期分档：到期超过 1 / 7 / 30 天的笔记记 1 / 2 / 3 档（AnkiConnect 不直接给逾期天数）
    async lateNotes() {
        const late = new Map();
        const sets = await Promise.all([1, 7, 30].map((d) => this.anki("findNotes", { query: `is:due ${ANKI_LIVE} prop:due<=-${d}` })));
        sets.forEach((ids, i) => ids.forEach((x) => late.set(x, i + 1)));
        return late;
    }

    // 现在能答的卡所属的笔记：due 今天到期的，open 到期的加新卡，late 逾期分档（两分钟内复用）；手机上按快照，去掉快照之后已经在哪台设备上答过的，没有快照返回 null
    async openNotes() {
        const p = this.plugin;
        if (p.mobile) {
            const snap = p.sync.snap;
            if (!snap) return null;
            const due = new Set(), open = new Set();
            for (const [nid, cids] of Object.entries(snap.notes)) {
                if (p.sync.answeredSince(cids)) continue;
                if (cids.some((c) => snap.due.has(c))) due.add(Number(nid));
                if (cids.some((c) => snap.due.has(c) || snap.new.has(c))) open.add(Number(nid));
            }
            return { due, open, late: new Map(Object.entries(snap.late || {}).map(([nid, x]) => [Number(nid), x])) };
        }
        if (this.dueCache && Date.now() - this.dueCache.at < DUE_TTL_MS) return this.dueCache.notes;
        const [due, nw] = await Promise.all([`is:due ${ANKI_LIVE}`, `is:new ${ANKI_LIVE}`].map((query) => this.anki("findNotes", { query })));
        this.dueCache = { at: Date.now(), notes: { due: new Set(due), open: new Set([...due, ...nw]), late: await this.lateNotes() } };
        return this.dueCache.notes;
    }

    async leechNoteKeys(lt, allowRpc = false) {
        if (!lt || lt <= 0) return new Set();
        if (this.plugin.mobile) {
            const snap = this.plugin.sync.snap;
            if (!snap?.lapses || !snap?.notes) return new Set();
            const leechCids = new Set();
            for (const [cid, n] of Object.entries(snap.lapses)) {
                if (Number(n) >= lt) leechCids.add(Number(cid));
            }
            const out = new Set();
            if (!leechCids.size) return out;
            for (const [nid, cids] of Object.entries(snap.notes)) {
                if (Array.isArray(cids) && cids.some((c) => leechCids.has(Number(c)))) out.add(Number(nid));
            }
            return out;
        }
        if (this.leechCache && this.leechCache.lt === lt && Date.now() - this.leechCache.at < DUE_TTL_MS) return this.leechCache.set;
        if (!allowRpc) return new Set();
        try {
            const ids = await this.anki("findNotes", { query: `prop:lapses>=${lt} ${ANKI_LIVE}` });
            const set = new Set((ids || []).map(Number));
            this.leechCache = { at: Date.now(), lt, set };
            return set;
        } catch {
            return new Set();
        }
    }

    // 卡片状态的说法；复习卡的「还有几天」用 Anki 搜索 prop:due<=k 二分出来（AnkiConnect 不直接给日期）
    async cardState(card) {
        if (card.queue === -1) return t("suspended");
        if (card.queue < -1) return t("buried");
        if (card.queue === 0) return t("isNew");
        if (card._due) return card.queue === 2 ? t("dueToday") : t("learning");
        if (card.queue !== 2) return t("learning");
        let lo = 1, hi = Math.max(2, card.interval * 2 + 30), left = null;
        try {
            if ((await this.anki("findCards", { query: `cid:${card.cardId} prop:due<=${hi}` })).length) {
                while (lo < hi) {
                    const mid = (lo + hi) >> 1;
                    if ((await this.anki("findCards", { query: `cid:${card.cardId} prop:due<=${mid}` })).length) hi = mid;
                    else lo = mid + 1;
                }
                left = lo;
            }
        } catch { /* 算不出来就不写天数 */ }
        return left != null ? t("inDays", { n: left }) : t("interval", { n: card.interval });
    }

    // 最近 14 天每天在 Anki 里复习了几张（5 分钟内复用）：电脑上问 Anki，手机上看快照
    async reviewDays() {
        const c = this.reviewDaysCache;
        if (c && Date.now() - c.at < REVIEW_DAYS_TTL_MS) return !!c.map;
        if (this.reviewDaysLoading) return false;
        this.reviewDaysLoading = true;
        try {
            if (this.plugin.mobile) {
                this.reviewDaysCache = { at: Date.now(), map: this.plugin.sync.snap?.byDay || null };
                return !!this.plugin.sync.snap;
            }
            this.reviewDaysCache = { at: Date.now(), map: Object.fromEntries(await this.anki("getNumCardsReviewedByDay")) };
            return true;
        } catch {
            this.reviewDaysCache = { at: Date.now() - (REVIEW_DAYS_TTL_MS - 30 * 1000), map: null };
            return false;
        } finally {
            this.reviewDaysLoading = false;
        }
    }

    async suspendNote(nid) {
        const ids = await this.anki("findCards", { query: `nid:${nid}` });
        if (!ids?.length) return { suspendedIds: [], undo: async () => true };
        const info = await this.anki("cardsInfo", { cards: ids });
        const activeIds = (info || []).filter((x) => x.queue !== -1).map((x) => x.cardId);
        if (activeIds.length) {
            await this.anki("suspend", { cards: activeIds });
            this.invalidateDue();
        }
        return {
            suspendedIds: activeIds,
            undo: async () => {
                if (activeIds.length) {
                    await this.anki("unsuspend", { cards: activeIds });
                    this.invalidateDue();
                }
                return true;
            },
        };
    }

    async suspendCard(cardId) {
        await this.anki("suspend", { cards: [cardId] });
        this.invalidateDue();
        return {
            undo: async () => {
                await this.anki("unsuspend", { cards: [cardId] });
                this.invalidateDue();
                return true;
            },
        };
    }

    hasFreshPacingCache() { return !!(this.pacingCache && Date.now() - this.pacingCache.at < PACING_TTL_MS); }

    async recentAddedCount(vaultNids) {
        if (this.plugin.mobile) return null;
        if (this.hasFreshPacingCache()) return this.pacingCache.count;
        const c = this.pacingCache;
        if (this.pacingLoading) return c?.count ?? null;
        this.pacingLoading = true;
        try {
            const ids = await this.anki("findCards", { query: "added:14" });
            if (!ids?.length) {
                this.pacingCache = { at: Date.now(), count: 0 };
                return 0;
            }
            const info = await this.anki("cardsInfo", { cards: ids });
            const nids = new Set();
            for (const card of info || []) {
                const nid = Number(card.note);
                if (nid && (!vaultNids || vaultNids.has(nid))) nids.add(nid);
            }
            this.pacingCache = { at: Date.now(), count: nids.size };
            return nids.size;
        } catch {
            this.pacingCache = { at: Date.now() - (PACING_TTL_MS - 60 * 1000), count: null };
            return null;
        } finally {
            this.pacingLoading = false;
        }
    }
}
