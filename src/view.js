import { ItemView, Keymap, MarkdownRenderer, Menu, Notice, Scope, moment } from "obsidian";
import { GLIDE_EASE, LIVE_SEL, ONLINE_MS, PHONE_ACTIVE_MS, VIEW, WALK_RANGES } from "./constants.js";
import { ago, t } from "./i18n.js";
import { SELF_MARK, cardMd, clozeMask, clozeReveal, ctxMd, listEnds, plain } from "./card-text.js";
import { allCards } from "./pool.js";
import { todayKey } from "./tracker.js";
import { rng, weightedShuffle } from "./utils.js";
import { FX, fxVol } from "./fx.js";
import { collapseCard, glide, openAt, reducedMotion } from "./dom.js";
import { FocusController } from "./focus.js";

function createCardState(it, prev, full, hidden, done) {
    return { revealed: !!prev || hidden === full, answered: !!prev, level: null, card: null, reviewable: false, it, goal: !!it.again, done };
}

export class CardView extends ItemView {
    constructor(leaf, plugin) { super(leaf); this.plugin = plugin; this.shift = 0; this.focus = new FocusController(this); }
    getViewType() { return VIEW; }
    getDisplayText() { return t("viewTitle"); }
    getIcon() { return "layers"; }
    async onClose() { this.plugin.viewClosed(); }

    async onOpen() {
        this.registerDomEvent(document, "keydown", (evt) => this.onKey(evt));
        this.registerDomEvent(document, "keydown", (evt) => this.focus.onEscape(evt, CardView), true);
        this.scope = new Scope(this.app.scope);
        this.register(() => this.focus.dispose());
        this.plugin.tracker.mark = Date.now();
        await this.render(); this.plugin.sync.poll();
    }
    onKey(evt) {
        if (this.app.workspace.getActiveViewOfType(CardView) !== this || evt.metaKey || evt.ctrlKey || evt.altKey || evt.isComposing) return;
        if (evt.target instanceof HTMLElement && evt.target.closest("input, textarea, select, [contenteditable='true']")) return;
        const cards = [...this.contentEl.querySelectorAll(LIVE_SEL)], c = this.selected?.isConnected && this.selected.matches(LIVE_SEL) ? this.selected : null;
        if (evt.key === "ArrowDown" || evt.key === "ArrowUp") {
            if (!cards.length) return;
            evt.preventDefault();
            if (evt.key === "ArrowUp" && c && cards[0] === c && this.history?.length > this.backEls.length) { this.back(); return; }
            const i = c ? cards.indexOf(c) + (evt.key === "ArrowDown" ? 1 : -1) : 0, to = cards[Math.max(0, Math.min(cards.length - 1, i))];
            if (this.focus.focused) { if (to !== c) { const dir = evt.key === "ArrowDown" ? 1 : -1; this.focus.flipOut(c, dir); this.focus.focusOn(to, null, dir); } }
            else this.select(to, true);
            return;
        }
        if (!c) return;
        const btn = evt.key === " " ? c.querySelector(".cw-reveal") : /^[1-4]$/.test(evt.key) ? c.querySelector(`.cw-ease.is-${evt.key}`) : null;
        if (evt.key === " " || btn) evt.preventDefault();
        if (btn && !btn.disabled) btn.click();
    }
    select(c, scroll) {
        if (this.selected && this.selected !== c) this.selected.removeClass("is-selected");
        this.selected = c || null;
        if (c) { c.addClass("is-selected"); if (scroll) c.scrollIntoView({ block: "nearest" }); }
    }
    async render() {
        const seq = (this.renderSeq = (this.renderSeq || 0) + 1), stale = () => seq !== this.renderSeq;
        const el = this.contentEl, p = this.plugin, today = todayKey();
        el.empty(); el.addClass("cw-view"); this.selected = null; this.focus.bindKeys();
        const top = el.createDiv({ cls: "cw-top" }), head = top.createDiv({ cls: "cw-head" }), btns = (head.createEl("b", { text: t("head", { date: today }) }), head.createSpan({ cls: "cw-head-btns" }));
        this.backEls = [];
        this.backBtn = btns.createEl("button", { text: "↶", attr: { "aria-label": t("backTip") } });
        this.backBtn.onclick = () => this.back(); this.backBtn.disabled = !this.history?.length;
        btns.createEl("button", { text: "◎", cls: "cw-focus-btn", attr: { "aria-label": t("focusTip") } }).onclick = () => (this.focus.focused ? this.focus.exit() : this.focus.enter());
        btns.createEl("button", { text: "↻", attr: { "aria-label": t("againTip") } }).onclick = () => { this.shift++; this.render(); };
        this.pauseBtn = p.settings.reviewLog ? btns.createEl("button", { cls: "cw-pause-btn" }) : null;
        if (this.pauseBtn) this.pauseBtn.onclick = () => p.tracker.setPaused(!p.tracker.paused);
        this.updatePause();
        this.syncEl = top.createDiv({ cls: "cw-sync" }); this.renderSync();
        this.goalEl = top.createDiv({ cls: "cw-goal" }); this.updateGoal();
        await this.renderWalk(el, today, stale);
        if (!stale() && this.focus.focused) { const f = el.querySelector(LIVE_SEL); if (f) this.focus.focusOn(f, null); }
    }

    updatePause() {
        const on = !!this.plugin.tracker.paused;
        this.contentEl.toggleClass("is-paused", on);
        if (!this.pauseBtn) return;
        this.pauseBtn.setText(on ? "▶︎" : "‖");
        this.pauseBtn.setAttr("aria-label", t(on ? "resumeTip" : "pauseTip"));
    }

    renderSync() {
        const el = this.syncEl;
        if (!el?.isConnected) return;
        const p = this.plugin, v = p.sync.statusView();
        el.empty(); el.className = `cw-sync is-${v.level}`;
        const line = el.createDiv({ cls: "cw-sync-line" });
        line.createSpan({ cls: "cw-dot" });
        line.createSpan({ cls: "cw-sync-text", text: v.text });
        if (p.sync.relay.on) line.createSpan({ cls: "cw-sync-caret", text: this.syncOpen ? "▾" : "▸" });
        if (v.sub) el.createDiv({ cls: "cw-sync-sub", text: v.sub });
        if (v.hint) el.createDiv({ cls: "cw-sync-hint", text: v.hint });
        line.onclick = () => { if (!p.sync.relay.on) return; this.syncOpen = !this.syncOpen; if (this.syncOpen) p.sync.poll(); this.renderSync(); };
        if (this.syncOpen && p.sync.relay.on) this.renderSyncDetail(el.createDiv({ cls: "cw-sync-detail" }));
    }

    renderSyncDetail(box) {
        const p = this.plugin, now = Date.now();
        box.createDiv({ cls: "cw-sync-h", text: t("devices") });
        for (const [id, d] of Object.entries(p.sync.devices || {}).sort((a, b) => b[1].at - a[1].at)) {
            const row = box.createDiv({ cls: "cw-dev" + (now - d.at < (d.kind === "mobile" ? PHONE_ACTIVE_MS : ONLINE_MS) ? " is-on" : "") });
            row.createSpan({ text: (d.kind === "mobile" ? "📱 " : "💻 ") + (d.name || id) + (id === p.local.dev ? t("thisDev") : "") });
            row.createSpan({ cls: "cw-dev-at", text: ago(d.at) + (d.kind === "desktop" ? ` · ${d.anki ? t("ankiOn") : t("ankiOff")}` : "") });
        }
        box.createDiv({ cls: "cw-sync-h", text: t("recent") });
        const list = p.sync.recentAnswers();
        if (!list.length) { box.createDiv({ cls: "cw-hint", text: t("none") }); return; }
        const step = (st, label, done, warn) => st.createSpan({ cls: "cw-stage" + (done ? " is-done" : "") + (warn ? " is-bad" : ""), text: label });
        for (const x of list.slice(0, 30)) {
            const row = box.createDiv({ cls: "cw-ans" }), stage = x.state;
            row.createSpan({ cls: "cw-ans-at", text: moment(x.at).format("HH:mm") });
            row.createSpan({ cls: `cw-ans-ease is-${x.ease}`, text: t("ease" + x.ease) });
            row.createSpan({ cls: "cw-ans-dev", text: p.sync.devName(x.dev) });
            const st = row.createSpan({ cls: "cw-stages" });
            step(st, t("stSaved"), true); st.createSpan({ cls: "cw-stage-sep", text: "→" }); step(st, t("stUp"), stage !== "local"); st.createSpan({ cls: "cw-stage-sep", text: "→" });
            step(st, stage === "rejected" ? t("rejectedAs", { e: x.err || "" }) : stage === "applied" ? `${t("stAnki")} · ${x.ivl ? t("ivl", { n: x.ivl }) : t("ivl0")}` : t("stAnki"), stage === "applied", stage === "rejected");
        }
    }

    updateGoal() {
        const g = this.goalEl;
        if (!g?.isConnected) return;
        const p = this.plugin, done = p.tracker.goalDone(), goal = p.tracker.goalTarget();
        g.empty(); g.toggleClass("is-met", done >= goal);
        g.createDiv({ cls: "cw-goal-bar" }).createDiv({ cls: "cw-goal-fill" }).setCssStyles({ width: Math.min(100, (done / goal) * 100) + "%" });
        g.createSpan({ cls: "cw-goal-text", text: t(done >= goal ? "goalMet" : "goal", { done, goal }) });
        const days = p.ankiClient.reviewDaysCache?.map;
        if (days) {
            const row = g.createDiv({ cls: "cw-streak" }), today = todayKey();
            const n = (d) => Math.max(days[d] || 0, p.tracker.dayCount(d));
            for (let i = 13; i >= 0; i--) {
                const d = moment().subtract(i, "days").format("YYYY-MM-DD"), k = n(d);
                row.createSpan({ cls: "cw-day" + (k >= goal ? " is-met" : k ? " is-some" : ""), attr: { "aria-label": t("dayTip", { d, n: k }) } });
            }
            let streak = 0;
            for (let i = n(today) ? 0 : 1; n(moment().subtract(i, "days").format("YYYY-MM-DD")); i++) streak++;
            row.createSpan({ cls: "cw-streak-text", text: streak ? t("streak", { n: streak }) : t("streak0") });
        } else p.ankiClient.reviewDays().then((ok) => { if (ok) this.updateGoal(); });
        this.updateLeft();
    }

    bumpGoal() {
        const g = this.goalEl;
        if (!g?.isConnected || reducedMotion()) return;
        g.querySelector(".cw-goal-fill")?.animate?.([{ filter: "brightness(1.35)", transform: "scaleY(1.6)" }, { filter: "none", transform: "none" }], { duration: 420, easing: GLIDE_EASE });
        g.querySelector(".cw-goal-text")?.animate?.([{ transform: "scale(1.18)" }, { transform: "none" }], { duration: 320, easing: GLIDE_EASE });
    }

    updateLeft() {
        const el = this.leftEl;
        if (!el?.isConnected) return;
        const k = this.contentEl.querySelectorAll(LIVE_SEL + ":not(.is-prev)").length + (this.walkQueue?.length || 0);
        el.setText(k ? t("left", { n: k }) : "");
    }

    walkFinished(box) {
        const p = this.plugin, done = p.tracker.goalDone(), goal = p.tracker.goalTarget();
        const f = box.createDiv({ cls: "cw-finish" + (done >= goal ? " is-met" : "") });
        if (done >= goal) {
            const svg = f.createDiv({ cls: "cw-check" }).createSvg("svg", { attr: { viewBox: "0 0 52 52" } });
            svg.createSvg("circle", { attr: { cx: 26, cy: 26, r: 23 } });
            svg.createSvg("path", { attr: { d: "M15 27 l7 7 l15 -16" } });
        }
        f.createDiv({ cls: "cw-finish-t", text: done >= goal ? t("finishMet", { goal }) : t("finish") });
        f.createDiv({ cls: "cw-hint", text: done >= goal ? t("finishMetHint") : t("finishHint") });
        f.createEl("button", { text: t("more10") }).onclick = () => { this.target = Math.max(goal, done) + 10; this.targetDay = todayKey(); this.render(); };
        this.updateLeft();
    }

    async renderWalk(el, today, stale = () => false) {
        const p = this.plugin, n = p.settings.reviewCount, subs = p.subjects.list(), hasLang = p.poolService.langOn(), want = p.local.walkMode;
        const mode = want === "main" || (want === "lang" && hasLang) || (want?.startsWith("s:") && (subs.some((x) => "s:" + x.name === want) || want === "s:" + t("other"))) ? want : "main";
        const subj = mode.startsWith("s:") ? mode.slice(2) : null;
        const range = WALK_RANGES.some((r) => r[0] === p.local.walkRange) ? p.local.walkRange : "all";
        const days = WALK_RANGES.find((r) => r[0] === range)[2];
        const since = days ? moment(today, "YYYY-MM-DD").subtract(days - 1, "days").valueOf() : -Infinity;
        const pool = await p.poolService.walk();
        if (stale()) return;
        const lang = mode === "lang";
        let notes = null;
        if (p.settings.ankiReview) { try { notes = await p.ankiClient.openNotes(); } catch { /* Anki 没开：照常随机 */ } }
        if (stale()) return;
        const inScope = (it) => !!it.lang === lang && it.at >= since && (!subj || p.subjects.of(it) === subj);
        const canDraw = (it) => { if (!notes) return true; const nid = p.ankiClient.nidOf(it); return !nid || notes.open.has(nid); };
        const pick = (arr) => arr.filter((it) => inScope(it) && canDraw(it));
        const src = { card: pick(pool.card), cloze: pick(pool.cloze) }, dueN = notes?.due || new Set();
        const rand = rng(today + "#" + this.shift + "#" + mode + "#" + range), weigh = p.poolService.drawWeigher(notes), shuffle = (arr, r) => weightedShuffle(arr, r, weigh);
        const due = dueN.size ? shuffle([...src.card, ...src.cloze].filter((it) => dueN.has(p.ankiClient.nidOf(it))), rand) : [];
        const s = el.createDiv({ cls: "cw-sec cw-walk-sec" }), h = s.createDiv({ cls: "cw-sec-h" }), title = h.createEl("span", { text: t("walk") });
        h.createEl("span", { cls: "cw-hint", text: t("counts", { c: src.card.length, z: src.cloze.length }) + (due.length ? t("dueN", { n: due.length }) : "") });
        this.leftEl = h.createSpan({ cls: "cw-hint cw-left" });
        const mkTab = (wrap, label, active, fn) => { wrap.createEl("button", { text: label, cls: active ? "is-active" : "" }).onclick = fn; };
        if (hasLang) {
            const tabs = title.createSpan({ cls: "cw-tabs" });
            for (const [m, label] of [["main", t("tabMain")], ["lang", t("tabLang")]]) mkTab(tabs, label, m === mode || (m === "main" && subj), async () => { p.local.walkMode = m; p.saveLocal(); this.render(); });
        }
        const rtabs = title.createSpan({ cls: "cw-tabs cw-range" });
        for (const [r, key] of WALK_RANGES) mkTab(rtabs, t(key), r === range, async () => { p.local.walkRange = r; p.saveLocal(); this.render(); });
        if (subs.length && (mode === "main" || subj)) {
            const row = s.createDiv({ cls: "cw-subjects" }), inRange = allCards(pool).filter((it) => !it.lang && it.at >= since && canDraw(it)), count = {};
            for (const it of inRange) { const k = p.subjects.of(it); count[k] = (count[k] || 0) + 1; }
            const chips = [["main", t("all"), inRange.length], ...subs.map((x) => ["s:" + x.name, x.name, count[x.name] || 0]), ["s:" + t("other"), t("other"), count[t("other")] || 0]];
            for (const [m, label, k] of chips) {
                if (m !== "main" && !k && m !== mode) continue;
                const b = row.createEl("button", { cls: "cw-subject" + (m === mode ? " is-active" : "") });
                b.createSpan({ text: label }); b.createSpan({ cls: "cw-subject-n", text: String(k) });
                b.onclick = async () => { p.local.walkMode = m; p.saveLocal(); this.render(); };
            }
        }
        const order = [...due], taken = new Set(due);
        const lists = weightedShuffle(Object.keys(src), rand, () => 1).map((k) => shuffle(src[k], rand).filter((x) => !taken.has(x)));
        for (let i = 0; lists.some((l) => i < l.length); i++) for (const l of lists) if (i < l.length) order.push(l[i]);
        if (notes) { const can = (it) => notes.open.has(p.ankiClient.nidOf(it)); order.splice(0, order.length, ...order.filter(can), ...order.filter((it) => !can(it))); }
        if (!order.length) {
            const held = allCards(pool).some(inScope);
            s.createDiv({ cls: "cw-hint", text: held ? t("emptyDue") : lang ? t("emptyLang") : subj ? t("emptySubj", { s: subj }) : days ? t("emptyRange", { n: days }) : t("emptyAll") });
            return;
        }
        this.walkBox = s;
        if (this.targetDay !== today) { this.target = 0; this.targetDay = today; }
        const left = Math.max(0, Math.max(p.tracker.goalTarget(), this.target || 0) - p.tracker.goalDone());
        if (!left) { this.walkQueue = []; this.walkFinished(s); return; }
        const batch = order.slice(0, left);
        this.walkQueue = batch.slice(n);
        for (const it of batch.slice(0, n)) this.walkCard(s, it);
        this.updateLeft();
    }

    dismissWalk(c) {
        if (!c.matches(LIVE_SEL)) return;
        const st = c.cwState?.st;
        if (st?.answered) { this.dropBack(); (this.history ||= []).push({ it: st.it, ease: st.ease, label: st.label }); if (this.backBtn) this.backBtn.disabled = false; }
        const inFocus = this.focus.focused && c.hasClass("is-focus");
        const finish = () => {
            const box = c.parentElement, wasSel = this.selected === c, at = box ? [...box.querySelectorAll(".cw-walk:not(.is-prev)")].indexOf(c) : -1;
            c.remove();
            const next = box === this.walkBox ? this.walkQueue?.shift() : null;
            if (next) this.walkCard(box, next);
            else if (box && !box.querySelector(".cw-walk:not(.is-prev)") && box === this.walkBox) this.walkFinished(box);
            this.updateLeft();
            if (wasSel || inFocus) {
                const rest = box ? [...box.querySelectorAll(LIVE_SEL + ":not(.is-prev)")] : [];
                const to = rest[Math.min(at, rest.length - 1)];
                if (inFocus && this.focus.focused && to) this.focus.focusOn(to, null);
                else this.select(to, true);
            }
        };
        if (inFocus) { c.addClass("is-exiting"); this.focus.flipOut(c, 1); finish(); }
        else collapseCard(c, finish);
    }

    back() {
        const box = this.walkBox, cur = this.focus.focused ? this.contentEl.querySelector(".cw-walk.is-focus:not(.is-exiting)") : this.selected;
        const depth = (this.backEls.indexOf(cur) + 1) + 1;
        let c = this.backEls[depth - 1];
        if (!c?.isConnected) {
            const h = this.history || [];
            if (depth > h.length || !box?.isConnected) { new Notice(t("noPrev")); return; }
            c = this.walkCard(box, h[h.length - depth], depth);
            const top = [...box.children].find((x) => x !== c && (x.hasClass("cw-walk") || x.hasClass("cw-finish")));
            if (top) box.insertBefore(c, top);
            this.backEls[depth - 1] = c;
            if (!this.focus.focused) glide(c, null, -28);
        }
        if (this.focus.focused) { if (c !== cur) { this.focus.flipOut(cur, -1); this.focus.focusOn(c, null, -1); } }
        else this.select(c, true);
    }

    dropBack() {
        for (const e of this.backEls || []) if (e.isConnected) collapseCard(e);
        this.backEls = [];
    }

    walkCard(parent, it, depth) {
        const prev = depth ? it : null;
        if (prev) it = prev.it;
        const p = this.plugin, c = parent.createDiv({ cls: `cw-card cw-walk is-${it.kind}` + (prev ? " is-prev" : "") });
        const jd = p.poolService.journalDate(it.file), where = jd ? jd.format("YYYY-MM-DD") : it.file.basename;
        const subj = !it.lang && p.subjects.list().length ? ` · ${p.subjects.of(it)}` : "";
        c.createDiv({ cls: "cw-meta" }).createEl("span", { text: `${it.kind === "card" ? t("kCard") : t("kCloze")} · ${where}${subj}` + (it.again ? t("again") : "") + (prev ? t("prevTag", { n: depth }) : "") });
        const bc = it.ctx?.length ? c.createDiv({ cls: "cw-crumbs" }) : null, body = c.createDiv({ cls: "cw-text cw-md markdown-rendered" });
        body.addEventListener("click", (evt) => {
            const a = evt.target.closest("a.internal-link");
            if (!a) { if (evt.target.closest("a, img")) evt.stopPropagation(); return; }
            evt.preventDefault(); evt.stopPropagation();
            this.app.workspace.openLinkText(a.getAttribute("data-href") || a.getAttribute("href"), it.file.path, Keymap.isModEvent(evt));
        });
        const md = cardMd(it.text), lines = md.split("\n"), full = clozeReveal(md);
        const hiddenOf = (target) => (it.kind === "card" ? lines[0] + (lines.length > 1 ? "\n\n…" : "") : clozeMask(md, target));
        const st = createCardState(it, prev, full, hiddenOf(null), () => this.dismissWalk(c));
        const paint = async () => {
            const seq = (st.paintSeq = (st.paintSeq || 0) + 1), m = st.revealed ? full : hiddenOf(st.target ?? null), x = st.level != null && it.ctx[st.level];
            let out = m;
            if (x) {
                const L = (await this.app.vault.cachedRead(it.file)).split("\n"), items = this.app.metadataCache.getFileCache(it.file)?.listItems || [], end = listEnds(items).get(x.line);
                if (seq !== st.paintSeq) return;
                if (end == null || L.slice(it.line, it.end + 1).join("\n") !== it.text) { new Notice(t("ctxStale")); st.level = null; crumbs(); }
                else out = ctxMd(L, x.line, end, it, !st.revealed && it.kind === "card" ? lines[0] + (lines.length > 1 ? "\n\t- …" : "") : m);
            }
            body.empty();
            await MarkdownRenderer.render(this.app, out, body, it.file.path, this);
            if (seq !== st.paintSeq || out === m) return;
            const tw = document.createTreeWalker(body, NodeFilter.SHOW_TEXT); let n;
            while ((n = tw.nextNode()) && !n.data.includes(SELF_MARK));
            const li = n && (n.data = n.data.replace(SELF_MARK, ""), n.parentElement.closest("li"));
            if (!li) return;
            li.addClass("cw-ctx-self");
            body.scrollTop += li.getBoundingClientRect().top - body.getBoundingClientRect().top - 24;
        };
        const crumbs = () => {
            if (!bc) return;
            bc.empty();
            it.ctx.slice(0, st.level ?? it.ctx.length).forEach((x, i) => {
                if (i) bc.createSpan({ cls: "cw-crumb-sep", text: " › " });
                const tx = plain(x.text), a = bc.createSpan({ cls: "cw-crumb", text: tx.length > 40 ? tx.slice(0, 39) + "…" : tx, attr: { "aria-label": (tx.length > 40 ? tx + "\n" : "") + t("crumbTip") } });
                a.onclick = (evt) => { evt.stopPropagation(); if (Keymap.isModEvent(evt)) openAt(this.app, it.file, x.line, evt); else { st.level = i; crumbs(); paint(); } };
            });
            if (st.level == null) return;
            bc.createSpan({ cls: "cw-crumb cw-crumb-fold", text: t("fold") }).onclick = (evt) => { evt.stopPropagation(); st.level = null; crumbs(); paint(); };
        };
        crumbs(); paint();
        if (prev) {
            c.cwState = { st, refill: () => {} };
            c.createDiv({ cls: "cw-anki is-done", text: `${t("ease" + prev.ease)} · ${prev.label}` });
            c.addEventListener("mousedown", () => this.select(c));
            c.onclick = (evt) => { if (Keymap.isModEvent(evt)) openAt(this.app, it.file, it.line, evt); };
            return c;
        }
        const row = c.createDiv({ cls: "cw-actions" }), anki = p.settings.ankiReview ? c.createDiv({ cls: "cw-anki", text: "…" }) : null;
        const onTarget = () => { if (!st.revealed && it.kind === "cloze" && st.target) paint(); };
        const reveal = () => { st.revealed = true; paint(); row.empty(); if (p.settings.fxSound) FX.reveal(fxVol(p.settings)); p.tracker.spend(st); p.tracker.tick(st, "look"); if (st.reviewable) this.answerButtons(row, anki, st); };
        if (hiddenOf(null) !== full) row.createEl("button", { text: t("reveal"), cls: "cw-reveal" }).onclick = (evt) => { evt.stopPropagation(); reveal(); };
        c.cwState = { st, refill: () => anki && !st.answered && this.fill(it, anki, row, st, onTarget) };
        if (anki) this.fill(it, anki, row, st, onTarget);
        c.addEventListener("mousedown", () => this.select(c));
        c.onclick = (evt) => { if (Keymap.isModEvent(evt)) openAt(this.app, it.file, it.line, evt); };
        c.addEventListener("contextmenu", (evt) => {
            evt.preventDefault(); evt.stopPropagation();
            const menu = new Menu();
            menu.addItem((i) => i.setTitle(it.kind === "card" ? t("uncardCard") : t("uncardCloze")).setIcon("eraser").onClick(async () => {
                const res = await p.poolService.uncard(it);
                if (!res.ok) { new Notice(t(res.reason)); return; }
                new Notice(createFragment((f) => { f.appendText(t("uncarded", { f: it.file.basename })); f.createEl("button", { text: t("undo") }).onclick = async () => new Notice(t((await res.undo()) ? "undone" : "cantUndo")); }), 10000);
                if (p.settings.fxSound) FX.erase(fxVol(p.settings));
                this.dismissWalk(c);
            }));
            menu.addItem((i) => i.setTitle(t("openSrc")).setIcon("file-text").onClick(() => openAt(this.app, it.file, it.line)));
            menu.showAtMouseEvent(evt);
        });
        return c;
    }

    recheck() { for (const c of this.contentEl.querySelectorAll(LIVE_SEL)) c.cwState?.refill(); }

    fill(it, el, row, st, onTarget) { return this.plugin.mobile ? this.fillSnap(it, el, row, st) : this.fillAnki(it, el, row, st, onTarget); }

    setReviewable(el, row, st, ok) {
        const was = st.reviewable; st.reviewable = ok; el.toggleClass("is-off", !ok);
        if (st.revealed && was !== ok) { row.empty(); if (ok) this.answerButtons(row, el, st); }
        else if (st.revealed && ok && !row.querySelector(".cw-ease")) { row.empty(); this.answerButtons(row, el, st); }
    }

    denyStatus(el, row, st, key, vars) { el.setText(t(key, vars)); this.setReviewable(el, row, st, false); }

    async fillAnki(it, el, row, st, onTarget) {
        const p = this.plugin; el.empty(); el.removeClass("is-off");
        const nid = p.ankiClient.nidOf(it);
        if (!nid) return this.denyStatus(el, row, st, "notInAnki");
        let cards;
        try {
            const ids = await p.ankiClient.anki("findCards", { query: `nid:${nid}` });
            if (!ids.length) return this.denyStatus(el, row, st, "noAnkiCard");
            cards = await p.ankiClient.anki("cardsInfo", { cards: ids });
            const due = await p.ankiClient.anki("areDue", { cards: ids });
            cards.forEach((x, i) => (x._due = due[i]));
        } catch {
            el.setText(t("ankiDown"));
            el.createEl("button", { text: t("retry") }).onclick = (evt) => { evt.stopPropagation(); this.fillAnki(it, el, row, st, onTarget); };
            this.setReviewable(el, row, st, false);
            return;
        }
        const live = cards.filter((x) => x.queue >= 0);
        const card = live.find((x) => x._due) || live.find((x) => x.queue === 0) || live.sort((a, b) => a.due - b.due)[0] || cards[0];
        st.card = card;
        if (cards.length > 1 && it.kind === "cloze") { st.target = card.ord + 1; onTarget(); }
        const queued = !st.it?.again && p.sync.pendingFor(cards.map((x) => x.cardId));
        if (queued) return this.denyStatus(el, row, st, "queuedPhone", { dev: p.sync.devName(queued.dev) });
        el.setText(await p.ankiClient.cardState(card));
        this.setReviewable(el, row, st, card.queue === 0 || (card.queue > 0 && card._due) || (!!st.it?.again && (card.queue === 1 || card.queue === 3)));
    }

    fillSnap(it, el, row, st) {
        const p = this.plugin, snap = p.sync.snap; el.empty();
        const nid = p.ankiClient.nidOf(it);
        if (!nid) return this.denyStatus(el, row, st, "notInAnki");
        if (!p.sync.relay.on) return this.denyStatus(el, row, st, "noRelay");
        if (!snap) return this.denyStatus(el, row, st, "noSnap");
        const cids = snap.notes[String(nid)];
        if (!cids?.length) return this.denyStatus(el, row, st, "noAnkiCard");
        const due = cids.find((c) => snap.due.has(c)), nw = cids.find((c) => snap.new.has(c)), lr = cids.find((c) => snap.learn.has(c));
        st.card = { cardId: due || nw || lr || cids[0] };
        const by = !st.it?.again && p.sync.answeredSince(cids), ok = !by && (!!(due || nw) || (!!st.it?.again && !!lr));
        el.setText(by ? (by === p.local.dev ? t("answeredHere") : t("answeredOn", { dev: p.sync.devName(by) })) : st.reviewable && !ok ? t("changedElsewhere") : due ? t("dueToday") : nw ? t("isNew") : lr ? t("learning") : t("notDue"));
        this.setReviewable(el, row, st, ok);
    }

    answerButtons(row, el, st) {
        const p = this.plugin;
        for (const ease of [1, 2, 3, 4]) {
            const b = row.createEl("button", { text: t("ease" + ease), cls: `cw-ease is-${ease}` });
            b.onclick = async (evt) => {
                evt.stopPropagation();
                const rect = b.getBoundingClientRect();
                row.querySelectorAll("button").forEach((x) => (x.disabled = true));
                p.tracker.spend(st);
                const dur = Math.max(1, Math.round(st.ms / 1000));
                try {
                    let label;
                    if (p.mobile) label = (await p.sync.recordAnswer(st.card.cardId, ease, dur)) ? t("savedUp") : t("savedLocal");
                    else {
                        if (!(await p.ankiClient.answerCard(st.card.cardId, ease, dur))) throw new Error(t("rejected"));
                        const [after] = await p.ankiClient.anki("cardsInfo", { cards: [st.card.cardId] });
                        p.ankiClient.invalidateDue(); p.ankiClient.scheduleSync(); p.sync.snapSoon();
                        label = after.queue === 2 ? t("nextDays", { n: after.interval }) : t("soon");
                    }
                    st.answered = true; st.ease = ease; st.label = label;
                    p.tracker.tick(st, "answer", ease);
                    if (ease === 1 && st.it && !st.it.again && this.walkQueue) { this.walkQueue.splice(Math.min(3, this.walkQueue.length), 0, { ...st.it, again: true }); this.updateLeft(); }
                    row.empty(); el.removeClass("is-off"); el.addClass("is-done"); el.setText(label);
                    const good = ease >= 3;
                    this.combo = good ? (this.combo || 0) + 1 : ease === 1 ? 0 : this.combo || 0;
                    if (p.settings.fxAnim) FX.burst(rect, good);
                    if (p.settings.fxSound) { if (good) FX.up(fxVol(p.settings), (this.combo - 1) * 2); else FX.down(fxVol(p.settings)); }
                    if (good && this.combo >= 3 && p.settings.fxAnim) FX.float(rect, `×${this.combo}`);
                    setTimeout(() => st.done?.(), 900);
                    if (!p.mobile && p.settings.durationCheck) {
                        try {
                            const rv = (await p.ankiClient.anki("getReviewsOfCards", { cards: [st.card.cardId] }))?.[String(st.card.cardId)] || [];
                            const last = rv.reduce((m, x) => (!m || x.id > m.id ? x : m), null);
                            if (last && last.time < 1000) el.setText(el.getText() + t("durWarn"));
                        } catch { /* 查不到就算了 */ }
                    }
                } catch (e) { row.querySelectorAll("button").forEach((x) => (x.disabled = false)); new Notice(t("notRecorded", { e: e.message || e })); }
            };
        }
    }
}
