import { Menu, Notice } from "obsidian";
import { GOAL_FX_SUPPRESS_MS, LEECH_IDS_CAP, REST_PASS_MAX, VETERAN_MIN_DAYS } from "./constants.js";
import { openAt, reducedMotion } from "./dom.js";
import { FX, fxVol } from "./fx.js";
import {
    ALL_FRAME_CLASSES,
    WALK_STYLES,
    cardFrameClasses,
    dailyQuests,
    dayPlayToRecap,
    flowTier,
    formatRecapCopy,
    normalizeFxPack,
    normalizeWalkStyle,
    recordDayLeech,
    recordSessionLeech,
    stageOf,
} from "./gamify.js";
import { t } from "./i18n.js";

export function stageLabel(id) {
    if (id === 1) return t("stage1");
    if (id === 2) return t("stage2");
    if (id === 3) return t("stage3");
    if (id === 4) return t("stage4");
    return t("stage0");
}

export function fxPackLabel(pack) {
    if (pack === "paper") return t("fxPackPaper");
    if (pack === "chime") return t("fxPackChime");
    return t("fxPackMarimba");
}

export function walkStyleLabel(style) {
    if (style === "warmup") return t("wsWarmup");
    if (style === "archaeology") return t("wsArchaeology");
    if (style === "minefield") return t("wsMinefield");
    return t("wsStandard");
}

export function swipeModeLabel(mode) {
    if (mode === "mobile") return t("swipeMobile");
    if (mode === "always") return t("swipeAlways");
    return t("swipeOff");
}

export function flowTierLabel(tier) {
    if (tier >= 3) return t("flowLv3");
    if (tier === 2) return t("flowLv2");
    if (tier === 1) return t("flowLv1");
    return "";
}

export function renderFlowPill(container, flowCount) {
    const n = Math.max(0, Number(flowCount) || 0);
    if (n < 2) return;
    const tier = flowTier(n), lbl = flowTierLabel(tier);
    container.createSpan({
        cls: `cw-flow-pill is-lv${tier}`,
        text: lbl ? `✦ ${n} · ${lbl}` : `✦ ${n}`,
        attr: { "aria-label": t("flowTip", { n }) },
    });
}

export function questLabel(q) {
    if (q.id === "rescue") return t("qRescue", { target: q.target });
    if (q.id === "prune") return t("qPrune", { target: q.target });
    if (q.id === "reunion") return t("qReunion", { target: q.target });
    if (q.id === "wander") return t("qWander", { target: q.target });
    if (q.id === "focus5") return t("qFocus5", { target: q.target });
    return t("qWarmup", { target: q.target });
}

export function getDailyQuests(plugin, todayBiz) {
    const s = plugin.settings;
    const paused = new Set(Array.isArray(s.pausedSubjects) ? s.pausedSubjects : []);
    const subjectCount = plugin.subjects.list().filter((x) => !paused.has(x.name)).length;
    const dp = s.gamifyEnabled ? plugin.local.dayPlay?.[todayBiz] : null;
    return dailyQuests(todayBiz, dp, {
        goal: plugin.tracker.goalTarget(),
        goalDone: plugin.tracker.goalDone(),
        canAnswer: !plugin.scheduler.enabled || plugin.scheduler.canAnswer,
        hasInboxOrTutor: !!String(s.inboxFolder || "").trim(),
        hasReunion: plugin.scheduler.enabled,
        subjectCount,
    });
}

export function checkQuestFx(view, todayBiz, seedOnly = false) {
    const p = view.plugin;
    if (!p.settings.gamifyEnabled) return;
    if (view._seenQuestsDay !== todayBiz) {
        view._seenQuestsDay = todayBiz;
        view._seenQuests = new Set();
    }
    const q = getDailyQuests(p, todayBiz), newly = [];
    for (const item of q.items) {
        if (item.done && !view._seenQuests.has(item.id)) {
            view._seenQuests.add(item.id);
            if (!seedOnly) newly.push(item);
        }
    }
    if (!newly.length || !p.isPlayMode()) return;
    const s = p.settings;
    if (s.fxSound && Date.now() - (view.lastGoalFxAt || 0) >= GOAL_FX_SUPPRESS_MS) {
        setTimeout(() => FX.quest(fxVol(s), normalizeFxPack(s.fxPack)), 240);
    }
    if (s.fxAnim) {
        const target = view.goalEl?.querySelector(".cw-quest-pill") || view.goalEl;
        if (target?.isConnected) {
            FX.float(target.getBoundingClientRect(), t("questDoneFloat"), "is-milestone");
            FX.pulsePill(target);
        }
    }
}

export function playTriageFx(view, elOrRect, kind = "promote") {
    const p = view?.plugin;
    if (!p) return;
    const s = p.settings, isPlay = p.isPlayMode(), vol = fxVol(s), pack = isPlay ? normalizeFxPack(s.fxPack) : "classic";
    const rect = elOrRect?.getBoundingClientRect ? elOrRect.getBoundingClientRect() : elOrRect;
    if (s.fxSound) {
        if (kind === "dismiss") FX.erase(vol, pack);
        else if (kind === "star") FX.star(vol, isPlay ? pack : "marimba");
        else if (isPlay) FX.stamp(vol, pack);
        else FX.up(vol, 0, "classic");
    }
    if (!s.fxAnim || !rect) return;
    if (!isPlay) {
        if (kind !== "dismiss") FX.burst(rect, true);
        return;
    }
    if (kind === "dismiss") return;
    const isStar = kind === "star", isProm = kind === "promote";
    FX.burst(rect, true, isStar, isStar ? "star" : "stamp");
    FX.float(rect, t(isStar ? "starFloat" : isProm ? "promoteFloat" : "draftFloat"), isStar ? "is-milestone" : "is-rescue");
    const target = view.goalEl?.querySelector(".cw-quest-pill, .cw-trail-walker, .cw-goal-text");
    if (target?.isConnected) {
        FX.sparkTo(rect, target.getBoundingClientRect(), {
            color: isStar ? "#ffd166" : "#5cc495",
            gold: isStar,
            onArrive: () => { FX.hopWalker(view.goalEl); FX.pulsePill(view.goalEl?.querySelector(".cw-quest-pill")); },
        });
    }
}

export function tryResolveLeech(view, cardEl, st, rect = null, delayMs = 0) {
    const p = view.plugin, lt = Math.max(0, Number(p.settings.leechThreshold) || 0);
    if (!p.settings.gamifyEnabled || !lt || Number(st?.card?.lapses) < lt) return false;
    const id = String(st.card?.cardId || p.scheduler.noteKey(st.it) || "");
    const added = p.recordDayPlay((dp) => recordDayLeech(dp, id, LEECH_IDS_CAP));
    if (!added) return false;
    recordSessionLeech(view.recap, 1);
    for (const v of p.views()) v.updateGoal();
    if (p.isPlayMode() && p.settings.fxAnim) {
        const r = rect || cardEl?.getBoundingClientRect?.();
        if (r) {
            const pop = () => FX.float(r, t("leechClearedFloat"), "is-rescue");
            if (delayMs > 0) setTimeout(pop, delayMs);
            else pop();
        }
    }
    return true;
}

export function renderTrailBar(container, done, goal) {
    const g = Math.max(1, Number(goal) || 1), d = Math.max(0, Number(done) || 0), over = d > g;
    const goalPct = over ? 82 : 94, mainRatio = Math.min(1, d / g), mainPct = mainRatio * goalPct;
    const bonusRatio = over ? Math.min(1, (d - g) / Math.max(5, g)) : 0;
    const walkerPct = over ? goalPct + bonusRatio * (100 - goalPct) : mainPct;

    const wrap = container.createDiv({ cls: "cw-trail" + (d >= g ? " is-met" : "") });
    const svg = wrap.createSvg("svg", { cls: "cw-trail-svg", attr: { viewBox: "0 0 200 16", preserveAspectRatio: "none" } });
    const goalX = (goalPct / 100) * 200, mainX = Math.max(4, (mainPct / 100) * 200), walkX = Math.max(goalX, (walkerPct / 100) * 200);

    svg.createSvg("line", { cls: "cw-trail-track", attr: { x1: 4, y1: 8, x2: goalX, y2: 8, "vector-effect": "non-scaling-stroke" } });
    if (over) {
        svg.createSvg("line", { cls: "cw-trail-bonus-track", attr: { x1: goalX, y1: 8, x2: 196, y2: 8, "vector-effect": "non-scaling-stroke" } });
        svg.createSvg("line", { cls: "cw-trail-bonus-fill", attr: { x1: goalX, y1: 8, x2: walkX, y2: 8, "vector-effect": "non-scaling-stroke" } });
    }
    if (d > 0) svg.createSvg("line", { cls: "cw-trail-fill", attr: { x1: 4, y1: 8, x2: mainX, y2: 8, "vector-effect": "non-scaling-stroke" } });
    for (const f of [0.25, 0.5, 0.75]) {
        wrap.createSpan({ cls: "cw-trail-mark" + (mainRatio >= f ? " is-passed" : "") }).setCssStyles({ left: `${(f * goalPct).toFixed(2)}%` });
    }
    const lamp = wrap.createSpan({
        cls: "cw-trail-lamp" + (d >= g ? " is-lit" : d === g - 1 ? " is-last-one" : ""),
        attr: d === g - 1 ? { "aria-label": t("goalLastOne") } : undefined,
    });
    lamp.setCssStyles({ left: `${goalPct}%` });
    lamp.createSvg("svg", { attr: { viewBox: "0 0 16 16" } }).createSvg("path", { attr: { d: "M6 2h4M5 5h6l-.8 7H5.8L5 5zM4 13h8" } });
    wrap.createSpan({ cls: "cw-trail-walker" }).setCssStyles({ left: `${Math.max(2, Math.min(98, walkerPct)).toFixed(2)}%` });
}

export function renderGoalExtras(view, g, row, { streakInfo, showRestPass, quests }) {
    if (showRestPass && streakInfo.passes > 0) {
        const tip = t(streakInfo.passes >= REST_PASS_MAX ? "restPassFullTip" : "restPassTip", { n: streakInfo.passes, left: streakInfo.nextPassIn });
        row.createSpan({ cls: "cw-rest-badge", text: `🛡×${streakInfo.passes}`, attr: { "aria-label": tip } });
    }
    if (!quests) return;
    const allDone = quests.total > 0 && quests.done === quests.total;
    const pill = row.createEl("button", {
        cls: "cw-quest-pill" + (allDone ? " is-done" : ""),
        text: `${allDone ? "✓ " : ""}${quests.done}/${quests.total} ${view.questsOpen ? "▴" : "▾"}`,
        attr: { "aria-label": t("questsTip") },
    });
    pill.onclick = (evt) => { evt.stopPropagation(); view.questsOpen = !view.questsOpen; view.updateGoal(); };
    if (!view.questsOpen) return;
    const det = g.createDiv({ cls: "cw-quest-detail" });
    det.createDiv({ cls: "cw-quest-h", text: t("questsHead") });
    for (const q of quests.items) {
        const r = det.createDiv({ cls: "cw-quest-row" + (q.done ? " is-done" : "") }), top = r.createDiv({ cls: "cw-quest-line" });
        top.createSpan({ text: questLabel(q) });
        top.createSpan({ cls: "cw-quest-num", text: q.done ? "✓" : `${q.progress}/${q.target}` });
        r.createDiv({ cls: "cw-quest-bar" }).createDiv({ cls: "cw-quest-fill" }).setCssStyles({ width: `${Math.min(100, (q.progress / q.target) * 100)}%` });
    }
    renderUpcomingHill(det, view.plugin.scheduler.upcomingDue(7));
}

export function renderGhostDots(cardEl, ghost) {
    cardEl.querySelector(".cw-ghost")?.remove();
    if (!ghost) return;
    const meta = cardEl.querySelector(".cw-meta");
    if (!meta) return;
    const wrap = meta.createSpan({ cls: "cw-ghost", attr: { "aria-label": t("ghostTip", { lit: ghost.lit, total: ghost.total }) } });
    for (let i = 0; i < ghost.total; i++) wrap.createSpan({ cls: "cw-ghost-dot" + (i < ghost.lit ? " is-lit" : "") });
}

export function renderUpcomingHill(container, buckets) {
    if (!Array.isArray(buckets) || !buckets.length) return;
    const total = buckets.reduce((s, b) => s + b.count, 0);
    if (!total) return;
    const max = Math.max(1, ...buckets.map((b) => b.count)), box = container.createDiv({ cls: "cw-hill" });
    box.createDiv({ cls: "cw-hill-h", text: t("hillHead", { n: total }) });
    const svg = box.createSvg("svg", { cls: "cw-hill-svg", attr: { viewBox: "0 0 210 34", preserveAspectRatio: "none" } });
    const pts = buckets.map((b, i) => ({ x: 4 + (i / Math.max(1, buckets.length - 1)) * 202, y: 30 - (b.count / max) * 23 }));
    let lineD = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 1; i < pts.length; i++) {
        const mx = ((pts[i - 1].x + pts[i].x) / 2).toFixed(1), my = ((pts[i - 1].y + pts[i].y) / 2).toFixed(1);
        lineD += ` Q ${pts[i - 1].x.toFixed(1)} ${pts[i - 1].y.toFixed(1)} ${mx} ${my}`;
    }
    const last = pts[pts.length - 1];
    lineD += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
    svg.createSvg("path", { cls: "cw-hill-area", attr: { d: `${lineD} L ${last.x.toFixed(1)} 32 L ${pts[0].x.toFixed(1)} 32 Z` } });
    svg.createSvg("path", { cls: "cw-hill-line", attr: { d: lineD, "vector-effect": "non-scaling-stroke" } });
    const cols = box.createDiv({ cls: "cw-hill-cols" });
    buckets.forEach((b, i) => cols.createSpan({ cls: "cw-hill-col", text: i === 0 ? t("hillToday") : b.day.slice(8), attr: { "aria-label": t("dayTip", { d: b.day, n: b.count }) } }));
}

export function openWalkStyleMenu(view, evt, todayBiz) {
    const p = view.plugin, cur = normalizeWalkStyle(p.local.walkStyle), menu = new Menu();
    for (const st of WALK_STYLES) {
        menu.addItem((i) => i.setTitle(walkStyleLabel(st)).setChecked(cur === st).onClick(() => { p.local.walkStyle = st; p.saveLocal(); view.render(); }));
    }
    menu.addSeparator();
    menu.addItem((i) => i.setTitle(t("wsWarmup5")).setIcon("flame").onClick(() => {
        view.target = p.tracker.goalDone() + 5;
        view.targetDay = todayBiz;
        view.wrappedUp = false;
        view.render();
    }));
    menu.showAtMouseEvent(evt);
}

export function applyCardFrames(cardEl, st, lateTier, isPlay, leechThreshold, ghost = null) {
    if (!cardEl) return;
    cardEl.removeClass(...ALL_FRAME_CLASSES);
    cardEl.querySelector(".cw-stage-chip")?.remove();
    cardEl.querySelector(".cw-ghost")?.remove();
    if (!isPlay) return;
    const cls = cardFrameClasses({
        again: !!st.it.again, typeTag: st.it.typeTag, interval: st.card?.interval ?? null,
        lapses: st.card?.lapses ?? 0, lateTier: lateTier || 0, leechThreshold, veteranDays: VETERAN_MIN_DAYS,
    });
    if (cls.length) cardEl.addClass(...cls);
    const meta = cardEl.querySelector(".cw-meta");
    if (meta && st.card && st.card.queue === 2 && Number(st.card.interval) >= 3) {
        meta.createSpan({ cls: "cw-stage-chip", text: stageLabel(stageOf(st.card.interval, 2).id) });
    }
    renderGhostDots(cardEl, ghost);
}

export function flashCardSweep(cardEl) {
    if (reducedMotion() || !cardEl?.isConnected) return;
    cardEl.removeClass("is-sweep");
    requestAnimationFrame(() => {
        if (!cardEl.isConnected) return;
        cardEl.addClass("is-sweep");
        setTimeout(() => cardEl.removeClass("is-sweep"), 650);
    });
}

function drawCheckSvg(box) {
    const svg = box.createDiv({ cls: "cw-check" }).createSvg("svg", { attr: { viewBox: "0 0 52 52" } });
    svg.createSvg("circle", { attr: { cx: 26, cy: 26, r: 23 } });
    svg.createSvg("path", { attr: { d: "M15 27 l7 7 l15 -16" } });
}

function renderDeltaBridge(container, deltaBridge) {
    if (!deltaBridge?.onOpenInbox) return;
    const { pulseCount = 0, readyDrafts = 0, onOpenInbox } = deltaBridge;
    if (!pulseCount && !readyDrafts) return;
    const label = pulseCount > 0 ? t("finishDeltaPulse", { n: pulseCount }) : t("finishInboxBridge", { n: readyDrafts });
    const btn = container.createEl("button", { cls: "cw-delta-bridge", text: label });
    btn.onclick = () => onOpenInbox(pulseCount > 0);
}

export function renderFinishCard(view, box, { done, goal, wrappedUp, isPlay, recap, dayPlay, quests, today, deltaBridge, onMore, onResumeGoal }) {
    const met = done >= goal;
    box.empty();
    box.className = "cw-finish" + (met ? " is-met" : "") + (isPlay ? " is-recap" : "");
    if (met || (isPlay && wrappedUp)) drawCheckSvg(box);
    const title = met ? t("finishMet", { goal }) : wrappedUp ? t("finishWrap") : t("finish");
    const hint = met ? t("finishMetHint") : wrappedUp ? t("finishWrapHint") : t("finishHint");
    box.createDiv({ cls: "cw-finish-t", text: title });
    box.createDiv({ cls: "cw-hint", text: hint });

    if (!isPlay) {
        renderDeltaBridge(box, deltaBridge);
        const btns = box.createDiv({ cls: "cw-finish-btns" });
        btns.createEl("button", { text: t("more10") }).onclick = () => onMore(10);
        if (wrappedUp && !met && onResumeGoal) btns.createEl("button", { text: t("resumeGoal") }).onclick = onResumeGoal;
        return;
    }

    const fallback = dayPlayToRecap(dayPlay);
    const hasSession = recap && (recap.answered || recap.burned || recap.helped || recap.leeches);
    const r = hasSession ? recap : fallback || recap || { answered: 0, ms: 0, rescued: 0, milestones: 0, burned: 0, helped: 0, leeches: 0, subjects: {}, oldest: null };
    const card = box.createDiv({ cls: "cw-recap" + (met ? " is-met" : "") });
    const head = card.createDiv({ cls: "cw-recap-head" });
    head.createSpan({ cls: "cw-recap-stamp", text: `Card Walk · ${today}` });
    const steps = r.answered || done, mins = r.ms > 0 ? Math.max(1, Math.round(r.ms / 60000)) : 0;
    const statsText = mins ? t("recapStats", { n: steps, m: mins }) : t("recapStepsOnly", { n: steps });
    head.createSpan({ cls: "cw-recap-stats", text: statsText });

    const hiTexts = [];
    if (r.rescued) hiTexts.push(t("recapRescued", { n: r.rescued }));
    if (r.milestones) hiTexts.push(t("recapMilestones", { n: r.milestones }));
    if (r.helped) hiTexts.push(t("recapHelped", { n: r.helped }));
    if (r.burned) hiTexts.push(t("recapBurned", { n: r.burned }));
    if (r.leeches) hiTexts.push(t("recapLeeches", { n: r.leeches }));
    if (quests?.done > 0) hiTexts.push(t("recapQuests", { d: quests.done, total: quests.total }));
    if (hiTexts.length) {
        const chips = card.createDiv({ cls: "cw-recap-chips" });
        hiTexts.forEach((tx, i) => chips.createSpan({ cls: "cw-recap-chip", text: tx }).setCssStyles({ animationDelay: `${120 + i * 60}ms` }));
    }

    let oldestText = "";
    if (r.oldest) {
        const prefix = r.oldest.prevIvl != null && r.oldest.prevIvl >= 14 ? t("recapOldestDays", { d: Math.round(r.oldest.prevIvl) }) : t("recapOldestLate");
        oldestText = r.oldest.title ? `${prefix} · ${r.oldest.title}` : prefix;
        card.createEl("button", { cls: "cw-recap-oldest", text: oldestText }).onclick = (evt) => {
            const f = view.app.vault.getAbstractFileByPath(r.oldest.path);
            if (f) openAt(view.app, f, r.oldest.line || 0, evt);
        };
    }

    const subjEntries = Object.entries(r.subjects || {}).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
    if (subjEntries.length >= 2) {
        const total = subjEntries.reduce((s, [, n]) => s + n, 0), hues = [228, 152, 34, 275, 195, 12];
        const bar = card.createDiv({ cls: "cw-recap-bar", attr: { "aria-label": subjEntries.map(([k, n]) => `${k} ${n}`).join(" · ") } });
        subjEntries.forEach(([name, count], i) => {
            bar.createSpan({ cls: "cw-recap-seg", attr: { "aria-label": `${name}: ${count}` } })
                .setCssStyles({ width: `${(count / total) * 100}%`, backgroundColor: `hsl(${hues[i % hues.length]}, 55%, 64%)` });
        });
    }

    renderUpcomingHill(card, view.plugin.scheduler.upcomingDue(7));
    renderDeltaBridge(card, deltaBridge);

    const btns = card.createDiv({ cls: "cw-finish-btns" });
    btns.createEl("button", { text: t("more5") }).onclick = () => onMore(5);
    btns.createEl("button", { text: t("more10") }).onclick = () => onMore(10);
    if (wrappedUp && !met && onResumeGoal) btns.createEl("button", { text: t("resumeGoal") }).onclick = onResumeGoal;
    btns.createEl("button", { text: t("recapCopy"), cls: "cw-btn-quiet" }).onclick = async () => {
        const text = formatRecapCopy({ header: `Card Walk · ${today} (${title})`, stats: statsText, highlights: hiTexts, oldest: oldestText });
        try {
            await window.navigator?.clipboard?.writeText(text);
            new Notice(t("recapCopied"));
        } catch (e) { new Notice(t("tutorCopyFail", { e: e?.message || e })); }
    };
}
