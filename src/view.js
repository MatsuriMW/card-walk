import { ItemView, Notice, Scope, moment } from "obsidian";
import { GLIDE_EASE, LIVE_SEL, VIEW, WALK_RANGES } from "./constants.js";
import { t } from "./i18n.js";
import { parseCardTypes } from "./card-meta.js";
import { allCards } from "./pool.js";
import { todayKey } from "./tracker.js";
import { rng, weightedShuffle } from "./utils.js";
import { collapseCard, glide, reducedMotion } from "./dom.js";
import { FocusController } from "./focus.js";
import { renderSync } from "./sync-panel.js";
import { renderInboxTab, renderPacingSlot, renderSubjectChips, renderTutorTab, renderTypeChips, renderWalkTabs } from "./triage-view.js";
import { renderWalkCard } from "./walk-card.js";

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
        if (this.activeMode === "inbox" || this.activeMode === "tutor") return;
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
        this.focusBtn = btns.createEl("button", { text: "◎", cls: "cw-focus-btn", attr: { "aria-label": t("focusTip") } });
        this.focusBtn.onclick = () => {
            if (this.focusBtn.disabled) return;
            if (this.focus.focused) this.focus.exit(); else this.focus.enter();
        };
        btns.createEl("button", { text: "↻", attr: { "aria-label": t("againTip") } }).onclick = () => {
            if (this.activeMode === "inbox" || this.activeMode === "tutor") p.poolService.cache = null;
            else this.shift++;
            this.render();
        };
        this.pauseBtn = p.settings.reviewLog ? btns.createEl("button", { cls: "cw-pause-btn" }) : null;
        if (this.pauseBtn) this.pauseBtn.onclick = () => p.tracker.setPaused(!p.tracker.paused);
        this.updatePause();
        this.syncEl = top.createDiv({ cls: "cw-sync" }); renderSync(this);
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

    renderSync() { renderSync(this); }

    updateGoal() {
        const g = this.goalEl;
        if (!g?.isConnected) return;
        const p = this.plugin, done = p.tracker.goalDone(), goal = p.tracker.goalTarget();
        g.empty(); g.toggleClass("is-met", done >= goal);
        g.createDiv({ cls: "cw-goal-bar" }).createDiv({ cls: "cw-goal-fill" }).setCssStyles({ width: Math.min(100, (done / goal) * 100) + "%" });
        g.createSpan({ cls: "cw-goal-text", text: t(done >= goal ? "goalMet" : "goal", { done, goal }) });
        const days = p.scheduler.getReviewDaysMap();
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
        } else p.scheduler.reviewDays().then((ok) => { if (ok) this.updateGoal(); });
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
        const k = this.activeMode === "inbox" || this.activeMode === "tutor" ? 0 : this.contentEl.querySelectorAll(LIVE_SEL + ":not(.is-prev)").length + (this.walkQueue?.length || 0);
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
        const p = this.plugin, n = p.settings.reviewCount, subs = p.subjects.list(), hasLang = p.poolService.langOn();
        const inboxOn = !!String(p.settings.inboxFolder || "").trim(), want = p.local.walkMode;
        const typeRules = parseCardTypes(p.settings.cardTypes);
        const typeFilter = typeRules.some((r) => r.name === p.local.walkType) ? p.local.walkType : "";
        const mode = want === "main" || (want === "lang" && hasLang) || ((want === "inbox" || want === "tutor") && inboxOn) || (want?.startsWith("s:") && (subs.some((x) => "s:" + x.name === want) || want === "s:" + t("other"))) ? want : "main";
        this.activeMode = mode;
        const triage = mode === "inbox" || mode === "tutor";
        if (triage && this.focus.focused) this.focus.exit();
        if (this.focusBtn) this.focusBtn.disabled = triage;
        if (this.backBtn) this.backBtn.disabled = triage || !this.history?.length;

        const subj = mode.startsWith("s:") ? mode.slice(2) : null;
        const range = WALK_RANGES.some((r) => r[0] === p.local.walkRange) ? p.local.walkRange : "all";
        const days = WALK_RANGES.find((r) => r[0] === range)[2];
        const since = days ? moment(today, "YYYY-MM-DD").subtract(days - 1, "days").valueOf() : -Infinity;
        const pool = await p.poolService.walk();
        if (stale()) return;

        const todayBiz = p.tracker.businessDay(), s = el.createDiv({ cls: "cw-sec cw-walk-sec" }), h = s.createDiv({ cls: "cw-sec-h" }), title = h.createEl("span", { text: t("walk") });
        renderWalkTabs(this, title, { mode, subj, hasLang, inboxOn, pool, todayBiz });
        if (mode === "inbox") { renderInboxTab(this, s, pool, todayBiz); return; }
        if (mode === "tutor") { renderTutorTab(this, s, pool); return; }

        const lang = mode === "lang", paused = new Set(Array.isArray(p.settings.pausedSubjects) ? p.settings.pausedSubjects : []);
        let notes = null;
        if (p.scheduler.enabled) { try { notes = await p.scheduler.openNotes(pool); } catch { /* 排程不可达：照常随机 */ } }
        if (stale()) return;
        const inScope = (it) => !!it.lang === lang && it.at >= since && (!subj || p.subjects.of(it) === subj) && (lang || subj || !paused.has(p.subjects.of(it))) && (lang || !typeFilter || it.type === typeFilter);
        const canDraw = (it) => { if (!notes) return true; const k = p.scheduler.noteKey(it); return !k || notes.open.has(k); };
        const pick = (arr) => arr.filter((it) => inScope(it) && canDraw(it));
        const src = { card: pick(pool.card), cloze: pick(pool.cloze) }, dueN = notes?.due || new Set();
        const rand = rng(today + "#" + this.shift + "#" + mode + "#" + range + "#" + typeFilter), weigh = p.poolService.drawWeigher(notes), shuffle = (arr, r) => weightedShuffle(arr, r, weigh);
        const due = dueN.size ? shuffle([...src.card, ...src.cloze].filter((it) => dueN.has(p.scheduler.noteKey(it))), rand) : [];
        h.createEl("span", { cls: "cw-hint", text: t("counts", { c: src.card.length, z: src.cloze.length }) + (due.length ? t("dueN", { n: due.length }) : "") });
        this.leftEl = h.createSpan({ cls: "cw-hint cw-left" });
        const rtabs = title.createSpan({ cls: "cw-tabs cw-range" });
        for (const [r, key] of WALK_RANGES) rtabs.createEl("button", { text: t(key), cls: r === range ? "is-active" : "" }).onclick = async () => { p.local.walkRange = r; p.saveLocal(); this.render(); };

        if (p.scheduler.enabled && !lang) renderPacingSlot(this, s, pool, stale);
        if (subs.length && (mode === "main" || subj)) renderSubjectChips(this, s, { subs, mode, paused, pool, since, canDraw });
        if (!lang) renderTypeChips(this, s, { typeRules, typeFilter, pool, since, subj, canDraw });
        const order = [...due], taken = new Set(due);
        const lists = weightedShuffle(Object.keys(src), rand, () => 1).map((k) => shuffle(src[k], rand).filter((x) => !taken.has(x)));
        for (let i = 0; lists.some((l) => i < l.length); i++) for (const l of lists) if (i < l.length) order.push(l[i]);
        if (notes) { const can = (it) => notes.open.has(p.scheduler.noteKey(it)); order.splice(0, order.length, ...order.filter(can), ...order.filter((it) => !can(it))); }
        if (!order.length) {
            const held = allCards(pool).some(inScope);
            s.createDiv({ cls: "cw-hint", text: held ? t("emptyDue") : lang ? t("emptyLang") : typeFilter ? t("emptyType") : subj ? t("emptySubj", { s: subj }) : days ? t("emptyRange", { n: days }) : t("emptyAll") });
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

    walkCard(parent, it, depth) { return renderWalkCard(this, parent, it, depth); }
    recheck() { for (const c of this.contentEl.querySelectorAll(LIVE_SEL)) c.cwState?.refill(); }
}
