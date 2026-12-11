import { ItemView, Notice, Scope, moment } from "obsidian";
import { GLIDE_EASE, INBOX_STALE_DAYS, LIVE_SEL, REST_PASS_EVERY, REST_PASS_MAX, SESSION_IDLE_MS, VIEW, WALK_RANGES } from "./constants.js";
import { t } from "./i18n.js";
import { diffIsoDays, parseCardTypes, shiftIsoDay } from "./card-meta.js";
import { cardMd, plain } from "./card-text.js";
import {
    advanceFlow as stepFlow,
    computeStreak,
    createSessionRecap,
    flowTier,
    isSwipeEnabled,
    normalizeWalkStyle,
    planWrapUp,
    sortByWalkStyle,
} from "./gamify.js";
import {
    checkQuestFx,
    getDailyQuests,
    openWalkStyleMenu,
    renderFinishCard,
    renderFlowPill,
    renderGoalExtras,
    renderTrailBar,
    walkStyleLabel,
} from "./gamify-ui.js";
import { FX } from "./fx.js";
import { peekDeltaPulse } from "./harvest.js";
import { allCards } from "./pool.js";
import { rng, weightedShuffle } from "./utils.js";
import { collapseCard, glide, reducedMotion } from "./dom.js";
import { FocusController } from "./focus.js";
import { GamepadController } from "./gamepad.js";
import { renderSync } from "./sync-panel.js";
import { renderInboxSetupCard, runHarvestNow } from "./harvest-view.js";
import { renderInboxTab, renderTutorTab, renderWalkTabs } from "./triage-view.js";
import { handleViewKey, renderPacingSlot, renderSubjectChips, renderTypeChips } from "./ui-shared.js";
import { renderWalkCard } from "./walk-card.js";

export class CardView extends ItemView {
    constructor(leaf, plugin) {
        super(leaf);
        this.plugin = plugin;
        this.shift = 0;
        this.focus = new FocusController(this);
        this.flow = { count: 0, lastAt: 0 };
        this.recap = createSessionRecap();
        this.recapDay = "";
        this.wrappedUp = false;
        this.lastGoalFxAt = 0;
        this.lastLate = null;
        this.finishBox = null;
        this.wrapBtn = null;
        this.playBtn = null;
        this.styleBtn = null;
        this.tabsTitleEl = null;
        this._tabsMeta = null;
        this.questsOpen = false;
        this._seenQuestsDay = "";
        this._seenQuests = new Set();
        this.gamepad = new GamepadController(this, CardView);
        this.interludeCount = 0;
        this.lastInterludeKey = "";
        this.harvestState = null;
        this.harvestDays = 1;
        this.showInboxSetup = false;
    }
    getViewType() { return VIEW; }
    getDisplayText() { return t("viewTitle"); }
    getIcon() { return "layers"; }
    async onClose() { this.plugin.viewClosed(); }

    async onOpen() {
        this.registerDomEvent(document, "keydown", (evt) => this.onKey(evt));
        this.registerDomEvent(document, "keydown", (evt) => this.focus.onEscape(evt, CardView), true);
        this.scope = new Scope(this.app.scope);
        this.register(() => this.focus.dispose());
        this.register(() => this.gamepad.dispose());
        this.plugin.tracker.mark = Date.now();
        await this.render(); if (!this.plugin.scheduler.isLocal()) this.plugin.sync.poll();
        this.gamepad.sync();
    }

    stepCard(dir) {
        const cards = [...this.contentEl.querySelectorAll(LIVE_SEL)], c = this.selected?.isConnected && this.selected.matches(LIVE_SEL) ? this.selected : null;
        if (!cards.length) return;
        if (dir < 0 && c && cards[0] === c && this.history?.length > this.backEls.length) { this.back(); return; }
        const i = c ? cards.indexOf(c) + (dir > 0 ? 1 : -1) : 0, to = cards[Math.max(0, Math.min(cards.length - 1, i))];
        if (this.focus.focused) { if (to !== c) { this.focus.flipOut(c, dir); this.focus.focusOn(to, null, dir); } }
        else this.select(to, true);
    }

    onKey(evt) { handleViewKey(this, evt, CardView); }

    isEditingInline() {
        const el = this.contentEl;
        if (!el?.isConnected) return false;
        if (el.querySelector(".cw-draft-ed, .cw-tutor-save, .cw-paste-box, .cw-merge-panel, .cw-tutor-drawer:not(.is-hidden), .is-leaving")) return true;
        const ae = el.ownerDocument?.activeElement;
        if (typeof ae?.matches === "function" && el.contains(ae) && ae.matches("input, textarea, select, [contenteditable='true']")) return true;
        return [...el.querySelectorAll(".cw-inbox-add input, .cw-tutor-add input")].some((i) => i.value?.trim());
    }

    async refreshTabBadges() {
        const title = this.tabsTitleEl;
        if (!title?.isConnected || !this._tabsMeta) return;
        const prevPulse = title.querySelector(".cw-mode-tabs .cw-badge-cap.is-pulse")?.textContent || "";
        const pool = await this.plugin.poolService.walk();
        if (!title.isConnected || !this._tabsMeta) return;
        const rangeEl = title.querySelector(".cw-range");
        title.querySelector(".cw-mode-tabs")?.remove();
        renderWalkTabs(this, title, { ...this._tabsMeta, pool, todayBiz: this.plugin.tracker.businessDay(), beforeEl: rangeEl });
        const nextBadge = title.querySelector(".cw-mode-tabs .cw-badge-cap.is-pulse");
        if (nextBadge && nextBadge.textContent !== prevPulse && this.plugin.isPlayMode() && this.plugin.settings.fxAnim) {
            FX.pulsePill(nextBadge);
        }
        if (this.finishBox?.isConnected) this.paintFinish();
    }

    select(c, scroll) {
        if (this.selected && this.selected !== c) this.selected.removeClass("is-selected");
        this.selected = c || null;
        if (c) { c.addClass("is-selected"); if (scroll) c.scrollIntoView({ block: "nearest" }); }
    }

    async render() {
        const seq = (this.renderSeq = (this.renderSeq || 0) + 1), stale = () => seq !== this.renderSeq;
        const el = this.contentEl, p = this.plugin, today = p.tracker.businessDay();
        if (this.recapDay !== today) { this.recap = createSessionRecap(); this.recapDay = today; }
        this.finishBox = null; this.wrapBtn = null; this.styleBtn = null; this.tabsTitleEl = null; this._tabsMeta = null;
        el.empty(); el.addClass("cw-view"); el.toggleClass("cw-swipe-on", isSwipeEnabled(p.settings.swipeGesture, p.mobile));
        this.selected = null; this.focus.bindKeys();
        if (p.settings.gamifyEnabled) checkQuestFx(this, today, true);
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
            this.wrappedUp = false;
            this.render();
        };
        this.playBtn = p.settings.gamifyEnabled ? btns.createEl("button", { text: "✦", cls: "cw-play-btn" }) : null;
        if (this.playBtn) this.playBtn.onclick = () => p.setPlayMode(!p.isPlayMode());
        this.pauseBtn = p.settings.reviewLog ? btns.createEl("button", { cls: "cw-pause-btn" }) : null;
        if (this.pauseBtn) this.pauseBtn.onclick = () => p.tracker.setPaused(!p.tracker.paused);
        this.updatePause();
        this.applyPlayMode();
        this.syncEl = top.createDiv({ cls: "cw-sync" }); renderSync(this);
        this.goalEl = top.createDiv({ cls: "cw-goal" }); this.updateGoal();
        await this.renderWalk(el, today, stale);
        if (!stale()) {
            if (this.focus.focused) { const f = el.querySelector(LIVE_SEL); if (f) this.focus.focusOn(f, null); }
            else if (!this.selected?.isConnected) { const f = el.querySelector(LIVE_SEL); if (f) this.select(f); }
        }
    }

    applyPlayMode() {
        const on = this.plugin.isPlayMode();
        this.contentEl.toggleClass("cw-play-mode", on);
        this.contentEl.setAttr("data-flow", on ? String(flowTier(this.flow.count)) : "0");
        if (this.playBtn) this.playBtn.setAttr("aria-label", t(on ? "playTipOff" : "playTipOn"));
        for (const c of this.contentEl.querySelectorAll(".cw-walk")) c.cwState?.refreshMode?.();
        if (this.goalEl?.isConnected) this.updateGoal();
        if (this.finishBox?.isConnected) this.paintFinish();
    }

    advanceFlow() {
        this.flow = stepFlow(this.flow, Date.now(), { paused: this.plugin.tracker.paused, idleMs: SESSION_IDLE_MS });
        if (this.plugin.isPlayMode()) this.contentEl.setAttr("data-flow", String(this.flow.tier));
        return this.flow;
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
        const p = this.plugin, isPlay = p.isPlayMode(), done = p.tracker.goalDone(), goal = p.tracker.goalTarget(), today = p.tracker.businessDay();
        g.empty(); g.toggleClass("is-met", done >= goal);
        if (isPlay) renderTrailBar(g, done, goal);
        else g.createDiv({ cls: "cw-goal-bar" }).createDiv({ cls: "cw-goal-fill" }).setCssStyles({ width: Math.min(100, (done / goal) * 100) + "%" });
        if (isPlay) renderFlowPill(g, this.flow.count);
        g.createSpan({ cls: "cw-goal-text", text: t(done >= goal ? "goalMet" : "goal", { done, goal }) });
        const days = p.scheduler.getReviewDaysMap(), quests = isPlay ? getDailyQuests(p, today) : null;
        if (days) {
            const row = g.createDiv({ cls: "cw-streak" });
            const n = (d) => Math.max(days[d] || 0, p.tracker.dayCount(d));
            const showRestPass = isPlay && !!p.settings.gamifyRestPass;
            const info = isPlay ? computeStreak(n, goal, today, { restPass: showRestPass, passEvery: REST_PASS_EVERY, maxPasses: REST_PASS_MAX }) : null;
            for (let i = 13; i >= 0; i--) {
                const d = shiftIsoDay(today, -i), k = n(d), isRest = !!(info && k === 0 && info.restDays.has(d));
                row.createSpan({
                    cls: "cw-day" + (k >= goal ? " is-met" : k ? " is-some" : isRest ? " is-rest" : ""),
                    attr: { "aria-label": isRest ? t("dayRestTip", { d }) : t("dayTip", { d, n: k }) },
                });
            }
            let streak = 0;
            if (info) streak = info.streak;
            else for (let i = n(today) ? 0 : 1; n(shiftIsoDay(today, -i)); i++) streak++;
            row.createSpan({ cls: "cw-streak-text", text: streak ? t("streak", { n: streak }) : t("streak0") });
            if (isPlay) renderGoalExtras(this, g, row, { streakInfo: info, showRestPass, quests });
        } else {
            if (isPlay) {
                const row = g.createDiv({ cls: "cw-streak" });
                renderGoalExtras(this, g, row, { streakInfo: { passes: 0, nextPassIn: 0 }, showRestPass: false, quests });
            }
            p.scheduler.reviewDays().then((ok) => { if (ok) this.updateGoal(); });
        }
        if (isPlay) checkQuestFx(this, today, false);
        this.updateLeft();
    }

    bumpGoal() {
        const g = this.goalEl;
        if (!g?.isConnected || reducedMotion()) return;
        g.querySelector(".cw-goal-fill")?.animate?.([{ filter: "brightness(1.35)", transform: "scaleY(1.6)" }, { filter: "none", transform: "none" }], { duration: 420, easing: GLIDE_EASE });
        g.querySelector(".cw-trail-walker")?.animate?.([{ transform: "translate(-50%, -50%) scale(1.5)" }, { transform: "translate(-50%, -50%) scale(1)" }], { duration: 420, easing: GLIDE_EASE });
        g.querySelector(".cw-goal-text")?.animate?.([{ transform: "scale(1.18)" }, { transform: "none" }], { duration: 320, easing: GLIDE_EASE });
    }

    updateLeft() {
        const el = this.leftEl;
        if (!el?.isConnected) return;
        const k = this.activeMode === "inbox" || this.activeMode === "tutor" ? 0 : this.contentEl.querySelectorAll(LIVE_SEL + ":not(.is-prev)").length + (this.walkQueue?.length || 0);
        el.setText(k ? t(this.wrappedUp ? "leftWrap" : "left", { n: k }) : "");
        if (this.wrapBtn) this.wrapBtn.setCssStyles({ display: k > 2 && !this.wrappedUp ? "" : "none" });
    }

    doWrapUp() {
        if (!this.walkBox?.isConnected || this.wrappedUp || this.activeMode === "inbox" || this.activeMode === "tutor") return;
        const vis = [...this.walkBox.querySelectorAll(LIVE_SEL + ":not(.is-prev)")].map((el) => ({
            id: el, again: !!el.cwState?.st?.it?.again, revealed: !!el.cwState?.st?.revealed,
            priority: el === this.selected || el.hasClass("is-focus"),
        }));
        const q = (this.walkQueue || []).map((it, idx) => ({ id: idx, again: !!it.again }));
        const plan = planWrapUp(vis, q, 2);
        this.walkQueue = (this.walkQueue || []).filter((_, idx) => plan.keepQueueIds.has(idx));
        this.wrappedUp = true;
        let droppedSelected = false;
        for (const v of vis) {
            if (!plan.dropVisibleIds.has(v.id)) continue;
            if (this.selected === v.id) { this.select(null); droppedSelected = true; }
            collapseCard(v.id, () => this.updateLeft());
        }
        if (droppedSelected) {
            const first = this.walkBox.querySelector(LIVE_SEL + ":not(.is-prev)");
            if (first) this.select(first, true);
        }
        this.updateLeft();
    }

    paintFinish() {
        if (!this.finishBox?.isConnected) return;
        const p = this.plugin, done = p.tracker.goalDone(), goal = p.tracker.goalTarget(), today = p.tracker.businessDay();
        const inboxOn = !!String(p.settings.inboxFolder || "").trim();
        const readyDrafts = inboxOn ? (p.poolService.cache?.inbox || []).filter((d) => (!d.meta?.cool || d.meta.cool <= today) && diffIsoDays(d.dateIso, today) <= INBOX_STALE_DAYS).length : 0;
        const pulse = inboxOn && p._deltaPulse?.day === today ? p._deltaPulse : null;
        if (inboxOn && !pulse && !p._deltaPulsePromise) {
            peekDeltaPulse(p).then((pl) => { if (pl?.count && this.finishBox?.isConnected) this.paintFinish(); });
        }
        renderFinishCard(this, this.finishBox, {
            done, goal, wrappedUp: this.wrappedUp, isPlay: p.isPlayMode(),
            recap: this.recap, dayPlay: p.settings.gamifyEnabled ? p.local.dayPlay?.[today] : null,
            quests: p.isPlayMode() ? getDailyQuests(p, today) : null, today,
            deltaBridge: inboxOn ? {
                pulseCount: pulse?.count || 0,
                readyDrafts,
                onOpenInbox: async (scan) => {
                    this._wantSelectIdx = null;
                    p.local.walkMode = "inbox";
                    p.saveLocal();
                    if (scan && pulse?.result) { this.harvestState = pulse.result; this.harvestOpen = true; await this.render(); }
                    else if (scan) await runHarvestNow(this, 1);
                    else await this.render();
                },
            } : null,
            onMore: (n) => { this.target = this.wrappedUp && done < goal ? done + n : Math.max(goal, done) + n; this.wrappedUp = false; this.targetDay = today; this.render(); },
            onResumeGoal: () => { this.target = 0; this.wrappedUp = false; this.render(); },
        });
    }

    walkFinished(box) {
        this.finishBox = box.createDiv({ cls: "cw-finish" });
        this.paintFinish();
        this.updateLeft();
    }

    async renderWalk(el, today, stale = () => false) {
        const p = this.plugin, n = p.settings.reviewCount, subs = p.subjects.list(), hasLang = p.poolService.langOn();
        const inboxOn = !!String(p.settings.inboxFolder || "").trim(), want = p.local.walkMode;
        const setupInbox = !inboxOn && want === "inbox" && this.showInboxSetup;
        const typeRules = parseCardTypes(p.settings.cardTypes);
        const typeFilter = typeRules.some((r) => r.name === p.local.walkType) ? p.local.walkType : "";
        const mode = want === "main" || (want === "lang" && hasLang) || ((want === "inbox" || want === "tutor") && inboxOn) || setupInbox || (want?.startsWith("s:") && (subs.some((x) => "s:" + x.name === want) || want === "s:" + t("other"))) ? want : "main";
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
        this.tabsTitleEl = title;
        this._tabsMeta = { mode, subj, hasLang, inboxOn };
        renderWalkTabs(this, title, { mode, subj, hasLang, inboxOn, pool, todayBiz });
        if (mode === "inbox") { if (setupInbox) renderInboxSetupCard(this, s); else renderInboxTab(this, s, pool, todayBiz); return; }
        if (mode === "tutor") { renderTutorTab(this, s, pool, todayBiz); return; }

        const lang = mode === "lang", paused = new Set(Array.isArray(p.settings.pausedSubjects) ? p.settings.pausedSubjects : []);
        let notes = null;
        if (p.scheduler.enabled) { try { notes = await p.scheduler.openNotes(pool); } catch { /* 排程不可达：照常随机 */ } }
        if (stale()) return;
        this.lastLate = notes?.late || null;
        const inScope = (it) => !!it.lang === lang && it.at >= since && (!subj || p.subjects.of(it) === subj) && (lang || subj || !paused.has(p.subjects.of(it))) && (lang || !typeFilter || it.type === typeFilter);
        const canDraw = (it) => { if (!notes) return true; const k = p.scheduler.noteKey(it); return !k || notes.open.has(k); };
        const pick = (arr) => arr.filter((it) => inScope(it) && canDraw(it));
        const src = { card: pick(pool.card), cloze: pick(pool.cloze) }, dueN = notes?.due || new Set();
        const rand = rng(today + "#" + this.shift + "#" + mode + "#" + range + "#" + typeFilter), weigh = p.poolService.drawWeigher(notes), shuffle = (arr, r) => weightedShuffle(arr, r, weigh);
        const due = dueN.size ? shuffle([...src.card, ...src.cloze].filter((it) => dueN.has(p.scheduler.noteKey(it))), rand) : [];
        h.createEl("span", { cls: "cw-hint", text: t("counts", { c: src.card.length, z: src.cloze.length }) + (due.length ? t("dueN", { n: due.length }) : "") });
        this.leftEl = h.createSpan({ cls: "cw-hint cw-left" });
        this.styleBtn = h.createEl("button", { text: `${walkStyleLabel(normalizeWalkStyle(p.local.walkStyle))} ▾`, cls: "cw-style-btn", attr: { "aria-label": t("walkStyleTip") } });
        this.styleBtn.onclick = (evt) => openWalkStyleMenu(this, evt, today);
        this.wrapBtn = h.createEl("button", { text: t("wrapUp"), cls: "cw-wrap-btn", attr: { "aria-label": t("wrapUpTip") } });
        this.wrapBtn.setCssStyles({ display: "none" });
        this.wrapBtn.onclick = () => this.doWrapUp();
        const rtabs = title.createSpan({ cls: "cw-tabs cw-range" });
        for (const [r, key] of WALK_RANGES) rtabs.createEl("button", { text: t(key), cls: r === range ? "is-active" : "" }).onclick = async () => { p.local.walkRange = r; p.saveLocal(); this.render(); };

        if (p.scheduler.enabled && !lang) renderPacingSlot(this, s, pool, stale);
        if (subs.length && (mode === "main" || subj)) renderSubjectChips(this, s, { subs, mode, paused, pool, since, canDraw });
        if (!lang) renderTypeChips(this, s, { typeRules, typeFilter, pool, since, subj, canDraw });
        const order = [...due], taken = new Set(due);
        const lists = weightedShuffle(Object.keys(src), rand, () => 1).map((k) => shuffle(src[k], rand).filter((x) => !taken.has(x)));
        for (let i = 0; lists.some((l) => i < l.length); i++) for (const l of lists) if (i < l.length) order.push(l[i]);
        const walkStyle = normalizeWalkStyle(p.local.walkStyle);
        if (p.isPlayMode() && walkStyle !== "standard") {
            const lt = Math.max(0, Number(p.settings.leechThreshold) || 0);
            const leeches = lt > 0 && (walkStyle === "minefield" || walkStyle === "warmup") ? await p.scheduler.leechNoteKeys(lt, walkStyle === "minefield") : new Set();
            if (stale()) return;
            const can = (it) => !notes || notes.open.has(p.scheduler.noteKey(it));
            const openOrder = order.filter(can), heldOrder = order.filter((it) => !can(it));
            const sortedOpen = sortByWalkStyle(openOrder, walkStyle, (it) => {
                const nk = p.scheduler.noteKey(it);
                return { len: plain(cardMd(it.text)).length, at: it.at || 0, isDue: dueN.has(nk), lateTier: notes?.late?.get(nk) || 0, typeTag: it.typeTag || "", isLeech: !!(nk && leeches.has(nk)) };
            });
            order.splice(0, order.length, ...sortedOpen, ...heldOrder);
        } else if (notes) {
            const can = (it) => notes.open.has(p.scheduler.noteKey(it));
            order.splice(0, order.length, ...order.filter(can), ...order.filter((it) => !can(it)));
        }
        if (!order.length) {
            const held = allCards(pool).some(inScope);
            s.createDiv({ cls: "cw-hint", text: held ? t("emptyDue") : lang ? t("emptyLang") : typeFilter ? t("emptyType") : subj ? t("emptySubj", { s: subj }) : days ? t("emptyRange", { n: days }) : t("emptyAll") });
            return;
        }
        this.walkBox = s;
        if (this.targetDay !== today) { this.target = 0; this.wrappedUp = false; this.targetDay = today; }
        const wantTarget = this.target > 0 ? this.target : p.tracker.goalTarget();
        const left = Math.max(0, wantTarget - p.tracker.goalDone());
        if (!left) { this.walkQueue = []; this.walkFinished(s); return; }
        const batch = order.slice(0, left);
        this.walkQueue = batch.slice(n);
        for (const it of batch.slice(0, n)) this.walkCard(s, it);
        this.updateLeft();
    }

    dismissWalk(c, { skipFlipOut = false } = {}) {
        if (!c.matches(LIVE_SEL)) return;
        const st = c.cwState?.st;
        if (st?.answered) { this.dropBack(); (this.history ||= []).push({ it: st.it, ease: st.ease, label: st.label }); if (this.backBtn) this.backBtn.disabled = false; }
        const inFocus = this.focus.focused && c.hasClass("is-focus");
        const finish = () => {
            const box = c.parentElement, wasSel = this.selected === c, at = box ? [...box.querySelectorAll(".cw-walk:not(.is-prev)")].indexOf(c) : -1;
            c.remove();
            const next = box === this.walkBox ? this.walkQueue?.shift() : null;
            if (next) {
                const nc = this.walkCard(box, next);
                if (this.plugin.isPlayMode() && this.plugin.settings.fxAnim && !inFocus) FX.cardDeal(nc);
            }
            else if (box && !box.querySelector(".cw-walk:not(.is-prev)") && box === this.walkBox) this.walkFinished(box);
            this.updateLeft();
            if (wasSel || inFocus) {
                const rest = box ? [...box.querySelectorAll(LIVE_SEL + ":not(.is-prev)")] : [];
                const to = rest[Math.min(at, rest.length - 1)];
                if (inFocus && this.focus.focused && to) this.focus.focusOn(to, null);
                else this.select(to, true);
            }
        };
        if (inFocus) { c.addClass("is-exiting"); if (!skipFlipOut) this.focus.flipOut(c, 1); finish(); }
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
