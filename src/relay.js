import { Notice, requestUrl } from "obsidian";
import { ANKI_LIVE, ANSWER_TTL_MS, CLAIM_STALE_MS, MINE_TTL_MS, ONLINE_MS, PHONE_ACTIVE_MS, RELAY_KEYS, RELAY_TIMEOUT_MS, SNAP_SOON_MS } from "./constants.js";
import { ago, t } from "./i18n.js";
import { allCards } from "./pool.js";
import { dayStartMs } from "./tracker.js";
import { fnv, isTerminalAnswer, omitId, parseHash, shortErr, trimSlash, withTimeout } from "./utils.js";

// ---------- 中转站：Upstash Redis 的 REST 接口，一次请求带多条命令 ----------
export class Relay {
    constructor(plugin) { this.plugin = plugin; }

    get on() {
        const s = this.plugin.settings;
        return !!(String(s.relayUrl).trim() && String(s.relayToken).trim());
    }

    async run(cmds) {
        const s = this.plugin.settings;
        const r = await withTimeout(
            requestUrl({
                url: trimSlash(String(s.relayUrl).trim()) + "/pipeline",
                method: "POST",
                contentType: "application/json",
                headers: { Authorization: "Bearer " + String(s.relayToken).trim() },
                body: JSON.stringify(cmds),
                throw: false,
            }),
            RELAY_TIMEOUT_MS,
            "timeout",
        );
        let out = null;
        try { out = r.json; } catch { /* 非 JSON 错误响应 */ }
        if (r.status !== 200) throw new Error(out?.error || `HTTP ${r.status}`);
        const bad = Array.isArray(out) && out.find((x) => x && x.error);
        if (bad) throw new Error(bad.error);
        return (out || []).map((x) => x?.result);
    }
}

export class SyncManager {
    constructor(plugin) {
        this.plugin = plugin;
        this.relay = new Relay(plugin);
        this.devices = {};
        this.ans = {};
        this.goalAll = {};
        this.snap = null;
        this.snapV = null;
        this.syncState = this.relay.on ? { connecting: true } : { off: true };
        this.ankiUp = false;
        this.polling = false;
        this.snapping = false;
        this.lastPollAt = 0;
        this.snapCheckedAt = 0;
        this.snapSig = null;
        this.goalPushed = null;
        this.snapTimer = null;
        this.noteCards = null;
    }

    initMobileSnap() {
        const c = this.plugin.lsGet("snap");
        if (c?.v && c.snap) this.setSnap(c.snap, c.v);
    }

    stop() {
        clearTimeout(this.snapTimer);
        this.snapTimer = null;
    }

    loopTick() {
        if (this.plugin.scheduler?.isLocal()) return;
        if (!this.relay.on || this.polling) return;
        const since = Date.now() - (this.lastPollAt || 0);
        if (this.plugin.mobile) {
            if (typeof document !== "undefined" && document.hidden) return;
            if ((this.plugin.views().length || this.outbox().length) && since >= 4800) this.poll();
            return;
        }
        if (since >= (this.phoneActive() ? 4800 : this.phoneActive(30 * 60 * 1000) ? 29800 : 59800)) this.poll();
    }

    phoneActive(within = PHONE_ACTIVE_MS) {
        const now = Date.now();
        return Object.values(this.devices).some((d) => d.kind === "mobile" && now - d.at < within);
    }

    devName(id) {
        return id === this.plugin.local.dev ? this.plugin.local.name : this.devices[id]?.name || id;
    }

    async poll(loud) {
        if (this.plugin.scheduler?.isLocal()) return;
        const p = this.plugin;
        if (!this.relay.on) { this.syncState = { off: true }; this.refreshUI(); return; }
        if (this.polling) return;
        this.polling = true;
        let changed = false, err = null;
        try {
            const now = Date.now(), dev = p.local.dev;
            if (!p.mobile) this.ankiUp = await p.ankiClient.anki("version").then(() => true, () => false);
            const hb = { name: p.local.name, kind: p.mobile ? "mobile" : "desktop", at: now, v: p.manifest.version };
            if (!p.mobile) { hb.anki = this.ankiUp; hb.checked = this.snapCheckedAt || 0; }
            const cmds = [["HSET", RELAY_KEYS.hb, dev, JSON.stringify(hb)]];
            const goal = JSON.stringify(p.local.goalHist || {});
            if (goal !== this.goalPushed) cmds.push(["HSET", RELAY_KEYS.goal, dev, goal]);
            // 手机上还没确认到了中转站的作答：用 HSETNX 补推（已经在了就不动，免得把电脑改成 applied 的又改回 queued）
            const out = p.mobile ? this.outbox() : [];
            for (const x of out) {
                cmds.push(["HSETNX", RELAY_KEYS.ans, x.id, JSON.stringify({ cid: x.cid, ease: x.ease, dur: x.dur, at: x.at, dev, state: "queued" })]);
            }
            const iHb = cmds.push(["HGETALL", RELAY_KEYS.hb]) - 1;
            const iV = cmds.push(["GET", RELAY_KEYS.snapv]) - 1;
            const iAns = cmds.push(["HGETALL", RELAY_KEYS.ans]) - 1;
            const iGoal = cmds.push(["HGETALL", RELAY_KEYS.goal]) - 1;
            const r = await this.relay.run(cmds);
            this.goalPushed = goal;
            if (out.length) this.markUploaded(out.map((x) => x.id));
            this.devices = parseHash(r[iHb]);
            this.ans = parseHash(r[iAns]);
            this.goalAll = parseHash(r[iGoal]);
            if (p.mobile) {
                const v = r[iV];
                if (v && v !== this.snapV) {
                    const [raw] = await this.relay.run([["GET", RELAY_KEYS.snap]]);
                    if (raw) {
                        const parsed = JSON.parse(raw);
                        this.setSnap(parsed, v);
                        p.lsSet("snap", { v, snap: parsed });
                        changed = true;
                    }
                }
                this.pruneMine();
            } else if (this.ankiUp) {
                if (await this.applyQueued()) changed = true;
            }
            this.syncState = { ok: true, at: Date.now() };
        } catch (e) {
            err = e;
            this.syncState = { ok: false, err: shortErr(e), at: Date.now() };
            if (loud) new Notice(t("err", { e: this.syncState.err }));
        } finally {
            this.polling = false;
            this.lastPollAt = Date.now();
        }
        if (!err && !p.mobile && this.ankiUp) await this.maybeSnapshot().catch((e) => console.warn("[card-walk] 推快照", e));
        if (changed) { p.ankiClient.invalidateDue(); p.views().forEach((v) => v.recheck()); }
        this.refreshUI();
    }

    refreshUI() {
        for (const v of this.plugin.views()) { v.renderSync(); v.updateGoal(); }
    }

    outbox() { return (this.plugin.local.mine || []).filter((x) => !x.up); }

    markUploaded(ids) {
        const s = new Set(ids);
        for (const x of this.plugin.local.mine || []) if (s.has(x.id)) x.up = true;
        this.plugin.saveLocal();
    }

    pruneMine() {
        const cut = Date.now() - MINE_TTL_MS, mine = this.plugin.local.mine || [];
        const before = mine.length;
        this.plugin.local.mine = mine.filter((x) => !x.up || x.at > cut || (this.ans[x.id] && !isTerminalAnswer(this.ans[x.id])));
        if (this.plugin.local.mine.length !== before) this.plugin.saveLocal();
    }

    async recordAnswer(cid, ease, dur) {
        const p = this.plugin;
        const x = { id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`, cid, ease, dur, at: Date.now(), up: false };
        (p.local.mine ||= []).push(x);
        p.saveLocal();
        try {
            const body = { cid, ease, dur, at: x.at, dev: p.local.dev, state: "queued" };
            await this.relay.run([["HSETNX", RELAY_KEYS.ans, x.id, JSON.stringify(body)]]);
            this.markUploaded([x.id]);
            this.ans[x.id] = body;
            this.syncState = { ok: true, at: Date.now() };
        } catch (e) {
            this.syncState = { ok: false, err: shortErr(e), at: Date.now() };
        }
        this.refreshUI();
        return x.up;
    }

    answeredSince(cids) {
        const p = this.plugin, at = this.snap?.at || 0;
        if ((p.local.mine || []).some((x) => x.at > at && cids.includes(x.cid))) return p.local.dev;
        const hit = Object.values(this.ans).find((x) => x.at > at && x.state !== "rejected" && cids.includes(x.cid));
        return hit ? hit.dev : null;
    }

    pendingFor(cids) {
        return Object.values(this.ans).find((x) => (x.state === "queued" || x.state === "applying") && cids.includes(x.cid)) || null;
    }

    setSnap(raw, v) {
        this.snap = { ...raw, due: new Set(raw.due || []), new: new Set(raw.new || []), learn: new Set(raw.learn || []), notes: raw.notes || {}, subj: raw.subj || {}, lapses: raw.lapses || {} };
        this.snapV = v;
        this.plugin.ankiClient.invalidateReviewDays();
    }

    recentAnswers() {
        const p = this.plugin, day = dayStartMs(), out = new Map();
        for (const [id, x] of Object.entries(this.ans)) {
            if (x.at >= day || !isTerminalAnswer(x)) out.set(id, { id, ...x });
        }
        for (const x of p.local.mine || []) {
            if (!out.has(x.id) && (x.at >= day || !x.up)) {
                out.set(x.id, { id: x.id, cid: x.cid, ease: x.ease, at: x.at, dev: p.local.dev, state: x.up ? "queued" : "local" });
            }
        }
        return [...out.values()].sort((a, b) => b.at - a.at);
    }

    async applyQueued() {
        const p = this.plugin, now = Date.now(), dev = p.local.dev;
        const list = Object.entries(this.ans).map(([id, x]) => ({ id, ...x }));
        const results = [], todo = list.filter((x) => x.state === "queued");
        for (const x of list.filter((x) => x.state === "applying" && now - (x.claimAt || 0) > CLAIM_STALE_MS)) {
            const rv = (await p.ankiClient.anki("getReviewsOfCards", { cards: [x.cid] }))?.[String(x.cid)] || [];
            if (rv.some((r) => r.id >= x.claimAt)) results.push({ ...x, state: "applied", doneAt: now });
            else todo.push(x);
        }
        const old = list.filter((x) => isTerminalAnswer(x) && now - (x.doneAt || x.at) > ANSWER_TTL_MS).map((x) => x.id);
        if (!todo.length && !results.length && !old.length) return false;
        todo.sort((a, b) => a.at - b.at);
        const enc = (x) => JSON.stringify(omitId(x));
        if (todo.length) await this.relay.run(todo.map((x) => ["HSET", RELAY_KEYS.ans, x.id, enc({ ...x, state: "applying", by: dev, claimAt: now })]));
        for (const x of todo) {
            try {
                if (!(await p.ankiClient.answerCard(x.cid, x.ease, x.dur || 0))) {
                    results.push({ ...x, state: "rejected", err: t("cardDeleted"), doneAt: Date.now() });
                    continue;
                }
                let ivl = 0;
                try { const [info] = await p.ankiClient.anki("cardsInfo", { cards: [x.cid] }); if (info?.queue === 2) ivl = info.interval; } catch { /* 只是少个天数 */ }
                results.push({ ...x, state: "applied", ivl, doneAt: Date.now() });
            } catch {
                results.push({ ...x, state: "queued", claimAt: undefined });
                break;
            }
        }
        for (const x of todo) if (!results.some((r) => r.id === x.id)) results.push({ ...x, state: "queued", claimAt: undefined });
        const cmds = results.map((x) => ["HSET", RELAY_KEYS.ans, x.id, enc(x)]);
        if (old.length) cmds.push(["HDEL", RELAY_KEYS.ans, ...old]);
        await this.relay.run(cmds);
        for (const x of results) this.ans[x.id] = omitId(x);
        for (const id of old) delete this.ans[id];
        if (results.some((x) => x.state === "applied")) {
            p.ankiClient.scheduleSync();
            this.snapCheckedAt = 0;
            p.ankiClient.invalidateReviewDays();
        }
        return results.length > 0;
    }

    snapSoon() {
        if (this.plugin.scheduler?.isLocal()) return;
        if (this.plugin.mobile || !this.relay.on) return;
        clearTimeout(this.snapTimer);
        this.snapTimer = setTimeout(() => {
            this.snapCheckedAt = 0;
            this.maybeSnapshot().then(() => this.refreshUI(), () => {});
        }, SNAP_SOON_MS);
    }

    async maybeSnapshot() {
        if (this.plugin.mobile || !this.relay.on || this.snapping) return;
        const now = Date.now();
        if (now - (this.snapCheckedAt || 0) < (this.phoneActive() ? 15000 : 10 * 60 * 1000)) return;
        this.snapping = true;
        try {
            const snap = await this.buildSnapshot();
            const body = JSON.stringify(snap), sig = fnv(body);
            if (sig !== this.snapSig) {
                const v = String(now);
                await this.relay.run([["SET", RELAY_KEYS.snap, JSON.stringify({ ...snap, at: now })], ["SET", RELAY_KEYS.snapv, v]]);
                this.snapSig = sig;
            }
            this.snapCheckedAt = now;
        } finally {
            this.snapping = false;
        }
    }

    async buildSnapshot() {
        const p = this.plugin, pool = await p.poolService.walk();
        const nids = [...new Set(allCards(pool).map((it) => p.ankiClient.nidOf(it)).filter(Boolean).map(String))];
        const known = (this.noteCards ||= {});
        const miss = nids.filter((n) => !known[n]).map(Number);
        for (let i = 0; i < miss.length; i += 200) {
            const info = await p.ankiClient.anki("notesInfo", { notes: miss.slice(i, i + 200) });
            for (const x of info || []) if (x?.noteId) known[String(x.noteId)] = x.cards || [];
        }
        const notes = {}, mineCids = new Set();
        for (const n of nids) if (known[n]) { notes[n] = known[n]; known[n].forEach((c) => mineCids.add(c)); }
        const [due, nw, learn] = await Promise.all([`is:due ${ANKI_LIVE}`, `is:new ${ANKI_LIVE}`, `is:learn ${ANKI_LIVE}`].map((q) => p.ankiClient.anki("findCards", { query: q })));
        let byDay = {};
        try { byDay = Object.fromEntries((await p.ankiClient.anki("getNumCardsReviewedByDay")).slice(0, 60)); } catch { /* 旧版 AnkiConnect 没有 */ }
        const own = (a) => a.filter((c) => mineCids.has(c)).sort((x, y) => x - y);
        const subj = p.lsGet("subj") || {};
        const late = Object.fromEntries([...await p.ankiClient.lateNotes()].filter(([nid]) => notes[nid]));
        const lt = Math.max(0, Number(p.settings.leechThreshold) || 0), lapses = {};
        if (lt > 0) {
            try {
                const leechCids = own(await p.ankiClient.anki("findCards", { query: `prop:lapses>=${lt} ${ANKI_LIVE}` }));
                for (let i = 0; i < leechCids.length; i += 200) {
                    const info = await p.ankiClient.anki("cardsInfo", { cards: leechCids.slice(i, i + 200) });
                    for (const c of info || []) if (c?.lapses >= lt) lapses[String(c.cardId)] = Number(c.lapses);
                }
            } catch { /* 老版或查询失败不影响快照 */ }
        }
        return { v: 1, notes, due: own(due), new: own(nw), learn: own(learn), late, lapses, byDay, subj: subj.map || {}, subjSig: subj.sig || "" };
    }

    statusView() {
        const p = this.plugin, s = this.syncState || {}, now = Date.now();
        if (!this.relay.on) return { level: "off", text: t(p.mobile ? "offM" : "offD") };
        if (s.connecting) return { level: "off", text: t("connecting") };
        const sub = p.mobile ? this.mobileSummary() : "";
        if (s.ok === false) {
            const local = p.mobile ? this.outbox().length : 0;
            return { level: "bad", text: t("err", { e: s.err }) + (local ? t("errLocal", { n: local }) : ""), sub };
        }
        if (!p.mobile) {
            if (!this.ankiUp) {
                const waiting = Object.values(this.ans).filter((x) => x.state === "queued").length;
                return { level: "warn", text: t("dAnkiDown") + (waiting ? t("dWaiting", { n: waiting }) : "") };
            }
            const day = dayStartMs();
            const fromPhone = Object.values(this.ans).filter((x) => x.state === "applied" && x.dev !== p.local.dev && (x.doneAt || 0) >= day).length;
            const phones = Object.values(this.devices).filter((d) => d.kind === "mobile").sort((a, b) => b.at - a.at);
            const extra = fromPhone ? t("dFromPhone", { n: fromPhone }) : "";
            if (phones[0] && now - phones[0].at < PHONE_ACTIVE_MS) return { level: "ok", text: t("dPhone", { dev: phones[0].name, ago: ago(phones[0].at) }), sub: extra };
            return { level: "ok", text: t("dIdle", { ago: ago(this.snapCheckedAt || s.at) }) + (phones[0] ? t("dNoPhone", { ago: ago(phones[0].at) }) : ""), sub: extra };
        }
        const pcs = Object.values(this.devices).filter((d) => d.kind === "desktop").sort((a, b) => b.at - a.at);
        const pc = pcs[0];
        if (!pc) return { level: "warn", text: t("mNever"), sub };
        if (now - pc.at > ONLINE_MS) return { level: "warn", text: t("mOffline", { ago: ago(pc.at) }), sub, hint: t("hintOffline") };
        if (!pc.anki) return { level: "warn", text: t("mNoAnki"), sub, hint: t("hintNoAnki") };
        return { level: "ok", text: t("mLive", { ago: ago(Math.max(pc.checked || 0, this.snap?.at || 0)) }), sub };
    }

    mobileSummary() {
        const day = dayStartMs();
        const mine = (this.plugin.local.mine || []).filter((x) => x.at >= day);
        if (!mine.length) return "";
        const st = (x) => (x.up ? this.ans[x.id]?.state || "queued" : "local");
        const a = mine.filter((x) => st(x) === "applied").length;
        const rj = mine.filter((x) => st(x) === "rejected").length;
        const l = mine.filter((x) => st(x) === "local").length;
        return t("mToday", { n: mine.length, a, w: mine.length - a - rj - l }) + (l ? t("mLocal", { n: l }) : "") + (rj ? t("mRejected", { n: rj }) : "");
    }
}
