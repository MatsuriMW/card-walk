import { Keymap, MarkdownRenderer, Notice } from "obsidian";
import { logRetiredCard, readHelpedCount } from "./alpha-log.js";
import { BURN_MIN_DAYS, GOAL_FX_SUPPRESS_MS, MATURE_SCENARIO_MIN_DAYS } from "./constants.js";
import { SELF_MARK, cardMd, clozeMask, clozeReveal, ctxMd, listEnds, plain } from "./card-text.js";
import { openAt } from "./dom.js";
import { FX, fxVol } from "./fx.js";
import {
    canBurnCard,
    crossedStage,
    flowPitchStep,
    goalMilestone,
    normalizeFxPack,
    pickAnswerFx,
    recordDayAnswer,
    recordDayCount,
    recordSessionAnswer,
    recordSessionBurn,
    stageOf,
} from "./gamify.js";
import { applyCardFrames, flashCardSweep, stageLabel, tryResolveLeech } from "./gamify-ui.js";
import { t } from "./i18n.js";
import { renderLeechBar, triggerMarkHelped } from "./inbox-tools.js";
import { clearInterlude, maybeShowInterlude } from "./interlude.js";
import { attachFocusSwipe } from "./swipe.js";
import { showWalkCardMenu } from "./triage-view.js";
import { openCardTutor } from "./tutor-chat.js";
import { resolveTutorEngine } from "./tutor-llm.js";
import { bindInternalLinks, getTutorDelegator, undoNotice } from "./ui-shared.js";
import { trimSlashes } from "./utils.js";

function createCardState(it, prev, full, hidden, done) {
    return { revealed: !!prev || hidden === full, answered: !!prev, level: null, card: null, reviewable: false, reverse: false, it, goal: !!it.again, done };
}

export function renderWalkCard(view, parent, it, depth) {
    const prev = depth ? it : null;
    if (prev) it = prev.it;
    const p = view.plugin, c = parent.createDiv({ cls: `cw-card cw-walk is-${it.kind}` + (prev ? " is-prev" : "") });
    const jd = p.poolService.journalDate(it.file), where = jd ? jd.format("YYYY-MM-DD") : it.file.basename;
    const subj = !it.lang && p.subjects.list().length ? ` · ${p.subjects.of(it)}` : "";
    const metaEl = c.createDiv({ cls: "cw-meta" });
    metaEl.createEl("span", { text: `${it.kind === "card" ? t("kCard") : t("kCloze")} · ${where}${subj}` + (it.again ? t("again") : "") + (prev ? t("prevTag", { n: depth }) : "") });
    if (it.type) metaEl.createSpan({ cls: "cw-type-badge", text: it.type });
    const helpedBadge = metaEl.createSpan({ cls: "cw-helped-badge" });
    helpedBadge.setCssStyles({ display: "none" });
    let helpedCnt = 0;
    const paintStarBtns = () => {
        for (const sb of c.querySelectorAll(".cw-star-btn")) {
            sb.setText(helpedCnt > 0 ? `★ ${helpedCnt}` : "★");
            sb.toggleClass("is-lit", helpedCnt > 0);
        }
    };
    const refreshHelped = () => readHelpedCount(p, it).then((cnt) => {
        helpedCnt = cnt;
        if (!helpedBadge.isConnected) return;
        helpedBadge.setCssStyles({ display: cnt > 0 ? "" : "none" });
        if (cnt > 0) {
            helpedBadge.setText(`★ ${cnt}`);
            helpedBadge.setAttr("aria-label", t("helpedBadgeTip", { n: cnt }));
        }
        paintStarBtns();
    });
    refreshHelped();
    const bc = it.ctx?.length ? c.createDiv({ cls: "cw-crumbs" }) : null, body = c.createDiv({ cls: "cw-text cw-md markdown-rendered" });
    bindInternalLinks(view.app, body, it.file.path);

    let md = cardMd(it.text), lines = md.split("\n"), full = clozeReveal(md);
    const hiddenOf = (target, rev) => {
        if (it.kind === "card") {
            if (rev && lines.length > 1) return cardMd(lines.slice(1).join("\n")) + "\n\n…";
            return lines[0] + (lines.length > 1 ? "\n\n…" : "");
        }
        return clozeMask(md, target);
    };
    const st = createCardState(it, prev, full, hiddenOf(null, false), (opts) => view.dismissWalk(c, opts));
    const makeTutorBtn = (target) => {
        const eng = resolveTutorEngine(p.settings.tutorEngine, !!getTutorDelegator(p));
        const tb = target.createEl("button", {
            text: t("tutorBtn"), cls: "cw-tutor-btn",
            attr: { "aria-label": t(eng === "agent-deck" ? "tutorBtnDeckTip" : "tutorBtnChatTip") },
        });
        tb.onclick = (evt) => { evt.stopPropagation(); openCardTutor(view, c, st, tb); };
    };
    const makeStarBtn = (target) => {
        if (!trimSlashes(p.settings.inboxFolder || "")) return;
        const sb = target.createEl("button", {
            text: helpedCnt > 0 ? `★ ${helpedCnt}` : "★",
            cls: "cw-star-btn cw-btn-quiet" + (helpedCnt > 0 ? " is-lit" : ""),
            attr: { "aria-label": t("starShortTip") },
        });
        sb.onclick = async (evt) => {
            evt.stopPropagation();
            if (sb.disabled) return;
            sb.disabled = true;
            try { await triggerMarkHelped(view, it, c, sb, { badgeEl: helpedBadge, onChanged: refreshHelped }); }
            finally { if (sb.isConnected) sb.disabled = false; }
        };
    };
    const lateOf = () => view.lastLate?.get(p.scheduler.noteKey(it)) || 0;
    const leechLimit = () => Math.max(0, Number(p.settings.leechThreshold) || 0);
    const refreshFrames = () => applyCardFrames(c, st, lateOf(), p.isPlayMode(), leechLimit(), p.isPlayMode() ? p.scheduler.ghostOf(st.card) : null);

    const paint = async () => {
        const seq = (st.paintSeq = (st.paintSeq || 0) + 1), m = st.revealed ? full : hiddenOf(st.target ?? null, st.reverse), x = st.level != null && it.ctx[st.level];
        let out = m;
        if (x) {
            const L = (await view.app.vault.cachedRead(it.file)).split("\n"), items = view.app.metadataCache.getFileCache(it.file)?.listItems || [], end = listEnds(items).get(x.line);
            if (seq !== st.paintSeq) return;
            if (end == null || L.slice(it.line, it.end + 1).join("\n") !== it.text) { new Notice(t("ctxStale")); st.level = null; crumbs(); }
            else out = ctxMd(L, x.line, end, it, !st.revealed && it.kind === "card" ? lines[0] + (lines.length > 1 ? "\n\t- …" : "") : m);
        }
        body.empty();
        await MarkdownRenderer.render(view.app, out, body, it.file.path, view);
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
            a.onclick = (evt) => {
                evt.stopPropagation();
                if (Keymap.isModEvent(evt)) openAt(view.app, it.file, x.line, evt);
                else { st.level = i; p.recordDayPlay((dp) => recordDayCount(dp, "ctxExpanded", 1)); crumbs(); paint(); }
            };
        });
        if (st.level == null) return;
        bc.createSpan({ cls: "cw-crumb cw-crumb-fold", text: t("fold") }).onclick = (evt) => { evt.stopPropagation(); st.level = null; crumbs(); paint(); };
    };
    const cycleCrumb = () => {
        if (!it.ctx?.length) return false;
        st.level = st.level == null ? it.ctx.length - 1 : (st.level > 0 ? st.level - 1 : null);
        if (st.level != null) p.recordDayPlay((dp) => recordDayCount(dp, "ctxExpanded", 1));
        crumbs(); paint();
        return true;
    };
    crumbs(); paint();
    st.onReplace = (nextText) => {
        it.text = nextText;
        it.end = it.line + nextText.split("\n").length - 1;
        md = cardMd(nextText);
        lines = md.split("\n");
        full = clozeReveal(md);
        paint();
    };
    if (prev) {
        c.cwState = { st, refill: () => {}, refreshMode: refreshFrames, cycleCrumb };
        refreshFrames();
        const foot = c.createDiv({ cls: "cw-prev-foot" });
        foot.createDiv({ cls: "cw-anki is-done", text: `${t("ease" + prev.ease)} · ${prev.label}` });
        const fBtns = foot.createSpan({ cls: "cw-prev-btns" });
        makeStarBtn(fBtns);
        makeTutorBtn(fBtns);
        c.addEventListener("mousedown", () => view.select(c));
        c.onclick = (evt) => { if (Keymap.isModEvent(evt)) openAt(view.app, it.file, it.line, evt); };
        c.addEventListener("contextmenu", (evt) => showWalkCardMenu(view, evt, it, st, null, c, { onHelped: refreshHelped, helpedBadge }));
        return c;
    }

    const packNow = () => (p.isPlayMode() ? normalizeFxPack(p.settings.fxPack) : "classic");
    const retireCard = async (mode = "uncard") => {
        const res = await p.poolService.uncard(it);
        if (!res.ok) { new Notice(t(res.reason)); return; }
        const ret = mode === "obsolete" ? await logRetiredCard(p, it, { tag: "obsolete" }) : null;
        p.recordDayPlay((dp) => recordDayCount(dp, "pruned", 1));
        tryResolveLeech(view, c, st);
        for (const v of p.views()) v.updateGoal();
        undoNotice(mode === "obsolete" ? t("retiredObsoleteMsg") : t("uncarded", { f: it.file.basename }), async () => {
            const ok = await res.undo();
            if (ok) {
                if (ret?.undo) await ret.undo();
                p.recordDayPlay((dp) => recordDayCount(dp, "pruned", -1));
                for (const v of p.views()) v.updateGoal();
            }
            return ok;
        });
        if (p.settings.fxSound) FX.erase(fxVol(p.settings), packNow());
        view.dismissWalk(c);
    };
    const doUncard = () => retireCard("uncard");
    const doRetireObsolete = () => retireCard("obsolete");
    const row = c.createDiv({ cls: "cw-actions" }), statusEl = p.scheduler.enabled ? c.createDiv({ cls: "cw-anki", text: "…" }) : null;
    const doBurn = async (bb) => {
        const rect = bb.getBoundingClientRect();
        row.querySelectorAll("button").forEach((x) => (x.disabled = true));
        p.tracker.spend(st);
        try {
            const res = await p.scheduler.suspendCard(st.card.cardId);
            if (!p.scheduler.isLocal()) p.sync.snapSoon();
            st.answered = true;
            if (!st.goal) p.tracker.tick(st, "look");
            row.empty(); c.querySelector(".cw-leech")?.remove();
            if (statusEl) { statusEl.removeClass("is-off"); statusEl.addClass("is-done"); statusEl.setText(t("burnFloat")); }
            recordSessionBurn(view.recap, 1);
            p.recordDayPlay((dp) => recordDayCount(dp, "burned", 1));
            const pack = normalizeFxPack(p.settings.fxPack), vol = fxVol(p.settings);
            if (p.settings.fxSound) FX.burn(vol, pack);
            if (p.settings.fxAnim) { FX.burst(rect, true, true, "burn"); FX.float(rect, t("burnFloat"), "is-burn"); FX.cardReact(c, "big"); }
            tryResolveLeech(view, c, st, rect, 260);
            for (const v of p.views()) v.updateGoal();
            if (p.settings.fxAnim) {
                const target = view.goalEl?.querySelector(".cw-trail-walker, .cw-trail-lamp, .cw-goal-text");
                if (target?.isConnected) FX.sparkTo(rect, target.getBoundingClientRect(), { color: "#e5a93c", gold: true, onArrive: () => FX.hopWalker(view.goalEl) });
            }
            flashCardSweep(c);
            undoNotice(t("burnedOne"), async () => {
                const ok = await res.undo();
                if (ok) {
                    recordSessionBurn(view.recap, -1);
                    p.recordDayPlay((dp) => recordDayCount(dp, "burned", -1));
                    for (const v of p.views()) v.updateGoal();
                }
                return ok;
            });
            setTimeout(() => st.done?.(), 650);
        } catch (e) {
            row.querySelectorAll("button").forEach((x) => (x.disabled = false));
            new Notice(t("notRecorded", { e: e.message || e }));
        }
    };
    const syncScenarioBtn = () => {
        if (st.answered || !st.card || stageOf(st.card.interval, st.card.queue ?? 2).id < 2 || Number(st.card.interval) < MATURE_SCENARIO_MIN_DAYS || row.querySelector(".cw-scenario-btn")) return;
        const sb = row.createEl("button", { text: t("scenarioBtn"), cls: "cw-scenario-btn cw-btn-quiet", attr: { "aria-label": t("scenarioTip") } });
        sb.onclick = (evt) => { evt.stopPropagation(); openCardTutor(view, c, st, sb, { scenarioCheck: true }); };
    };
    const syncButtons = () => {
        if (!st.revealed || st.answered) return;
        row.empty();
        if (st.reviewable) answerButtons(view, row, statusEl, st, c);
        if (p.isPlayMode() && canBurnCard({
            revealed: st.revealed, answered: st.answered, canSuspendCard: p.scheduler.canSuspendCard,
            cardId: st.card?.cardId, interval: st.card?.interval, minDays: BURN_MIN_DAYS,
        })) {
            const bb = row.createEl("button", { text: t("burnBtn"), cls: "cw-burn-btn", attr: { "aria-label": t("burnTip") } });
            bb.onclick = (evt) => { evt.stopPropagation(); doBurn(bb); };
        }
        makeTutorBtn(row);
        syncScenarioBtn();
        makeStarBtn(row);
        const ub = row.createEl("button", { text: "⌫", cls: "cw-uncard-btn", attr: { "aria-label": t("uncardShort") } });
        ub.onclick = (evt) => { evt.stopPropagation(); doUncard(); };
        renderLeechBar(view, c, st, doUncard);
    };
    const reveal = () => {
        if (st.revealed) return;
        st.revealed = true; paint();
        if (p.settings.fxSound) FX.reveal(fxVol(p.settings), packNow());
        p.tracker.spend(st); p.tracker.tick(st, "look"); syncButtons();
        if (p.isPlayMode() && p.settings.fxAnim) FX.cardReveal(c, body, row);
    };
    if (hiddenOf(null, false) !== full) {
        const rb = row.createEl("button", { cls: "cw-reveal" });
        rb.createSpan({ text: t("reveal") });
        if (!p.mobile) rb.createEl("kbd", { cls: "cw-kbd", text: "␣" });
        rb.onclick = (evt) => { evt.stopPropagation(); reveal(); };
        makeTutorBtn(row);
    } else syncButtons();

    const refill = async () => {
        if (!statusEl || st.answered) return;
        statusEl.empty(); statusEl.removeClass("is-off");
        const res = await p.scheduler.inspectItem(it, { again: !!it.again, wasReviewable: st.reviewable });
        if (!c.isConnected) return;
        if (!res.ok) {
            statusEl.setText(res.statusText);
            if (res.retryable) statusEl.createEl("button", { text: t("retry") }).onclick = (evt) => { evt.stopPropagation(); refill(); };
            st.reviewable = false; statusEl.toggleClass("is-off", !!res.off); refreshFrames(); syncButtons(); return;
        }
        st.card = res.card || null;
        const needRepaint = (!st.revealed && res.targetCloze && st.target !== res.targetCloze) || (!st.revealed && !!res.reverse !== st.reverse);
        if (res.targetCloze) st.target = res.targetCloze;
        st.reverse = !!res.reverse;
        if (needRepaint) paint();
        st.reviewable = !!res.reviewable;
        statusEl.setText(res.statusText);
        statusEl.toggleClass("is-off", !!res.off);
        refreshFrames(); syncButtons(); syncScenarioBtn();
    };
    c.cwState = { st, refill, refreshMode: () => { refreshFrames(); syncButtons(); }, cycleCrumb };
    refreshFrames();
    if (statusEl) refill();
    attachFocusSwipe(view, c, st);
    let downPt = null;
    c.addEventListener("mousedown", (evt) => { downPt = { x: evt.clientX, y: evt.clientY }; view.select(c); });
    c.onclick = (evt) => {
        if (Keymap.isModEvent(evt)) { openAt(view.app, it.file, it.line, evt); return; }
        if (st.revealed || st.answered || (view.focus.focused && c.hasClass("is-swiping"))) return;
        if (typeof evt.target?.closest === "function" && evt.target.closest("a, button, input, textarea, select, .cw-crumbs, .cw-tutor-drawer")) return;
        const moved = downPt ? Math.hypot(evt.clientX - downPt.x, evt.clientY - downPt.y) : 0;
        if (moved < 6 && window.getSelection?.()?.isCollapsed !== false) reveal();
    };
    c.addEventListener("contextmenu", (evt) => showWalkCardMenu(view, evt, it, st, doUncard, c, { onRetireObsolete: doRetireObsolete, onHelped: refreshHelped, helpedBadge }));
    return c;
}

function answerButtons(view, row, el, st, cardEl) {
    const p = view.plugin, eases = p.settings.simpleRating ? [1, 3] : [1, 2, 3, 4];
    for (const ease of eases) {
        const b = row.createEl("button", { cls: `cw-ease is-${ease}` });
        const top = b.createSpan({ cls: "cw-ease-top" });
        top.createSpan({ text: p.settings.simpleRating ? t(ease === 1 ? "simpleAgain" : "simpleGood") : t("ease" + ease) });
        if (!p.mobile) top.createEl("kbd", { cls: "cw-kbd", text: ease === 3 && p.settings.simpleRating ? "␣" : String(ease) });
        const ivlHint = st.card?._preview?.[ease];
        if (ivlHint) b.createSpan({ cls: "cw-ease-ivl", text: ivlHint });
        b.onclick = async (evt) => {
            evt.stopPropagation();
            const rect = b.getBoundingClientRect();
            row.querySelectorAll("button").forEach((x) => (x.disabled = true));
            p.tracker.spend(st);
            const dur = Math.max(1, Math.round(st.ms / 1000)), prevIvl = st.card?.interval ?? null, prevQ = st.card?.queue ?? 2;
            const swiped = !!st._swipeExit;
            st._swipeExit = false;
            const prevGhost = p.isPlayMode() ? p.scheduler.ghostOf(st.card) : null;
            clearInterlude(view);
            try {
                const res = await p.scheduler.answer(st.card, ease, dur);
                st.answered = true; st.ease = ease; st.label = res.label;
                p.tracker.tick(st, "answer", ease);
                let againOffset = 0;
                if (ease === 1 && st.it && !st.it.again && view.walkQueue) {
                    againOffset = Math.min(3, view.walkQueue.length);
                    view.walkQueue.splice(againOffset, 0, { ...st.it, again: true });
                    view.updateLeft();
                }
                row.empty(); cardEl.querySelector(".cw-leech")?.remove();
                el.removeClass("is-off"); el.addClass("is-done");
                const isPlay = p.isPlayMode(), trackPlay = !!p.settings.gamifyEnabled, effPrev = res.prevIvl ?? prevIvl;
                const stageHit = trackPlay ? crossedStage(effPrev, res.nextIvl, ease, res.prevQueue ?? prevQ) : null;
                const rescued = !!(trackPlay && st.it.again && ease >= 3);
                const ghostCleared = !!(prevGhost && ease >= 3 && prevGhost.lit + 1 >= prevGhost.total);
                el.setText(
                    isPlay && ease === 1 && againOffset > 0
                        ? t("againTuck", { n: againOffset })
                        : res.label + (isPlay && res.nextIvl >= 3 && stageHit && !stageHit.major ? ` · ${stageLabel(stageHit.to.id)}` : ""),
                );
                const lateTier = view.lastLate?.get(p.scheduler.noteKey(st.it)) || 0;
                if (trackPlay) {
                    const subj = !st.it.lang && p.subjects.list().length ? p.subjects.of(st.it) : "";
                    const title = plain(cardMd(st.it.text).split("\n")[0]);
                    const ansInfo = { rescued, majorMilestone: !!stageHit?.major, subject: subj, prevIvl: effPrev, at: st.it.at || 0, lateTier, title, path: st.it.file.path, line: st.it.line };
                    recordSessionAnswer(view.recap, { ms: st.ms || 0, ...ansInfo });
                    p.recordDayPlay((dp) => recordDayAnswer(dp, { ...ansInfo, focused: !!view.focus.focused, reunion: (effPrev != null && Number(effPrev) >= 30) || lateTier >= 2 }));
                }
                const vol = fxVol(p.settings), good = ease >= 3;
                let hasAnswerFloat = false;
                const isBig = !!(isPlay && (stageHit?.major || rescued || ghostCleared));
                if (isPlay) {
                    const pack = normalizeFxPack(p.settings.fxPack), flowRes = view.advanceFlow();
                    const goalRecent = Date.now() - (view.lastGoalFxAt || 0) < GOAL_FX_SUPPRESS_MS;
                    const fx = pickAnswerFx({ goalRecent, stageHit, rescued, ghostCleared, tieredUp: flowRes.tieredUp, ease });
                    if (p.settings.fxSound && fx.sound !== "none") {
                        if (fx.sound === "milestone") FX.milestone(vol, pack);
                        else if (fx.sound === "rescue") FX.rescue(vol, pack);
                        else if (fx.sound === "flowUp") FX.flowUp(vol, flowRes.tier, pack);
                        else if (fx.sound === "easy") FX.easy(vol, flowPitchStep(flowRes.count), pack, flowRes.tier);
                        else if (fx.sound === "up") FX.up(vol, flowPitchStep(flowRes.count), pack, flowRes.tier);
                        else if (fx.sound === "hard") FX.hard(vol, pack);
                        else FX.down(vol, pack);
                    }
                    if (p.settings.fxAnim) {
                        const burstKind = stageHit?.major ? "milestone" : (rescued || ghostCleared) ? "rescue" : ease === 4 ? "easy" : ease === 3 ? "good" : ease === 2 ? "hard" : "again";
                        FX.burst(rect, ease >= 2, isBig, burstKind);
                        FX.cardReact(cardEl, isBig ? "big" : burstKind);
                        if (stageHit?.major) { FX.float(rect, `${stageLabel(stageHit.from.id)} → ${stageLabel(stageHit.to.id)}`, "is-milestone"); hasAnswerFloat = true; }
                        else if (rescued) { FX.float(rect, t("rescuedFloat"), "is-rescue"); hasAnswerFloat = true; }
                        else if (flowRes.tieredUp) { FX.float(rect, t("flowUp", { n: flowRes.count }), "is-flow"); hasAnswerFloat = true; }
                        else if (ease === 4) { FX.float(rect, t("easyFloat"), "is-flow"); hasAnswerFloat = true; }
                    }
                    if (stageHit?.major) flashCardSweep(cardEl);
                } else {
                    if (p.settings.fxAnim) FX.burst(rect, good);
                    if (p.settings.fxSound) { if (good) FX.up(vol, 0, "classic"); else FX.down(vol, "classic"); }
                }
                if (ghostCleared) {
                    cardEl.querySelectorAll(".cw-ghost-dot").forEach((d) => d.addClass("is-lit"));
                    if (isPlay && p.settings.fxAnim) {
                        const popGhost = () => FX.float(rect, t("ghostClearedFloat"), "is-rescue");
                        if (hasAnswerFloat) setTimeout(popGhost, 260); else popGhost();
                        hasAnswerFloat = true;
                    }
                }
                if (ease >= 3) tryResolveLeech(view, cardEl, st, rect, hasAnswerFloat ? 260 : 0);
                if (trackPlay) for (const v of p.views()) v.updateGoal();
                if (isPlay) {
                    FX.pulsePill(view.goalEl?.querySelector(".cw-flow-pill"));
                    const doneNow = p.tracker.goalDone(), goalNow = p.tracker.goalTarget();
                    const gm = goalMilestone(doneNow, goalNow);
                    if (gm && view._lastMilestoneDone !== doneNow) {
                        view._lastMilestoneDone = doneNow;
                        const anchor = view.goalEl?.querySelector(".cw-trail-walker, .cw-trail-lamp, .cw-goal-text");
                        if (p.settings.fxSound && gm === "halfway" && Date.now() - (view.lastGoalFxAt || 0) >= GOAL_FX_SUPPRESS_MS) {
                            setTimeout(() => FX.halfway(vol, normalizeFxPack(p.settings.fxPack)), 160);
                        }
                        if (p.settings.fxAnim && anchor?.isConnected) {
                            FX.float(anchor.getBoundingClientRect(), t(gm === "lastOne" ? "lastOneFloat" : "halfwayFloat"), gm === "lastOne" ? "is-milestone" : "is-flow");
                        }
                    }
                    if (p.settings.fxAnim && !swiped) {
                        const target = view.goalEl?.querySelector(doneNow >= goalNow ? ".cw-trail-lamp" : ".cw-trail-walker") || view.goalEl?.querySelector(".cw-goal-text");
                        if (target?.isConnected) {
                            const color = ease === 1 ? "#e0a53c" : ease === 4 ? "#48dbfb" : isBig ? "#ffd166" : "#5cc495";
                            FX.sparkTo(rect, target.getBoundingClientRect(), { color, gold: isBig, onArrive: () => FX.hopWalker(view.goalEl) });
                        }
                    }
                }
                maybeShowInterlude(view);
                const delay = swiped ? 120 : !isPlay ? 900 : isBig ? 880 : ease === 1 ? 640 : 520;
                setTimeout(() => {
                    if (st.tutorEl?.isConnected && !st.tutorEl.hasClass("is-hidden")) { st.deferredDone = true; return; }
                    st.done?.(swiped ? { skipFlipOut: true } : undefined);
                }, delay);
                if (res.checkDuration && (await res.checkDuration())) el.setText(el.getText() + t("durWarn"));
            } catch (e) {
                if (swiped) {
                    cardEl.removeClass("is-swiping", "is-swipe-fly");
                    cardEl.setCssStyles({ transform: "", opacity: "", transition: "" });
                }
                row.querySelectorAll("button").forEach((x) => (x.disabled = false));
                new Notice(t("notRecorded", { e: e.message || e }));
            }
        };
    }
}
