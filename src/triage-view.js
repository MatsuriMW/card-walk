import { MarkdownRenderer, Menu, Notice } from "obsidian";
import { logHelpedCard } from "./alpha-log.js";
import { INBOX_BADGE_CAP, INBOX_STALE_DAYS } from "./constants.js";
import { diffIsoDays, formatTutorPrompt } from "./card-meta.js";
import { cardMd } from "./card-text.js";
import { openAt } from "./dom.js";
import { recordDayCount } from "./gamify.js";
import { tryResolveLeech } from "./gamify-ui.js";
import { t } from "./i18n.js";
import { renderHarvestPanel } from "./harvest-view.js";
import { addToMergeBasket, renderInboxBudgetBar, renderInboxQuickAdd, renderMergePanel } from "./inbox-tools.js";
import { deferDraft, dismissDraft, dismissMany, editDraft, keepPlainDraft, moveDraftToTutor, promoteDraft, queueTutorItem, toggleTutorDone } from "./inbox.js";
import { allCards } from "./pool.js";
import { openTutorQueueChat } from "./tutor-chat.js";
import { bindInternalLinks, buildCardTutorPrompt, copyTutorPrompt, dispatchToTutor, formatSrcLabel, getTutorDelegator, openMetaSrc, renderChipRow, undoNotice } from "./ui-shared.js";
import { trimSlashes } from "./utils.js";

async function queueWalkCard(view, it, reason) {
    const p = view.plugin;
    const res = await queueTutorItem(p, { text: it.text, src: `${it.file.path}#L${it.line + 1}`, reason, todayIso: p.tracker.businessDay() });
    if (!res.ok) { new Notice(t(res.reason, { p: res.targetPath || "" })); return false; }
    p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", 1));
    undoNotice(t("queuedTutorMsg"), async () => {
        const ok = await res.undo();
        if (ok) p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", -1));
        return ok;
    });
    return true;
}

export function renderLeechBar(view, cardEl, st, onUncard) {
    cardEl.querySelector(".cw-leech")?.remove();
    const p = view.plugin, lt = Math.max(0, Number(p.settings.leechThreshold) || 0);
    const lapses = Number(st.card?.lapses) || 0;
    if (!st.revealed || st.answered || !lt || lapses < lt) return;
    const bar = cardEl.createDiv({ cls: "cw-leech" });
    bar.createSpan({ cls: "cw-leech-msg", text: t(p.isPlayMode() ? "leechPlayMsg" : "leechMsg", { n: lapses }) });
    const btns = bar.createSpan({ cls: "cw-leech-btns" });
    btns.createEl("button", { text: t("copyTutor") }).onclick = async (evt) => {
        evt.stopPropagation();
        const r = evt.currentTarget.getBoundingClientRect();
        if (await copyTutorPrompt(buildCardTutorPrompt(st.it, t("leechMsg", { n: lapses })))) {
            tryResolveLeech(view, cardEl, st, r);
        }
    };
    if (getTutorDelegator(p)) {
        btns.createEl("button", { text: t("dispatchTutor") }).onclick = async (evt) => {
            evt.stopPropagation();
            const r = evt.currentTarget.getBoundingClientRect();
            if (await dispatchToTutor(view, st.it, buildCardTutorPrompt(st.it, t("leechMsg", { n: lapses })))) {
                tryResolveLeech(view, cardEl, st, r);
            }
        };
    }
    if (trimSlashes(p.settings.inboxFolder || "")) {
        btns.createEl("button", { text: t("queueTutorShort") }).onclick = async (evt) => {
            evt.stopPropagation();
            const r = evt.currentTarget.getBoundingClientRect();
            if (await queueWalkCard(view, st.it, t("leechMsg", { n: lapses }))) tryResolveLeech(view, cardEl, st, r);
        };
    }
    if (p.scheduler.canSuspendCard && st.card?.cardId) {
        btns.createEl("button", { text: t("suspendOne") }).onclick = async (evt) => {
            evt.stopPropagation();
            const r = evt.currentTarget.getBoundingClientRect();
            try {
                const res = await p.scheduler.suspendCard(st.card.cardId);
                if (!p.scheduler.isLocal()) p.sync.snapSoon();
                p.recordDayPlay((dp) => recordDayCount(dp, "pruned", 1));
                tryResolveLeech(view, cardEl, st, r);
                for (const v of p.views()) v.updateGoal();
                undoNotice(t("suspendedOne"), async () => {
                    const ok = await res.undo();
                    if (ok) { p.recordDayPlay((dp) => recordDayCount(dp, "pruned", -1)); for (const v of p.views()) v.updateGoal(); }
                    return ok;
                });
                st.done?.();
            } catch (e) { new Notice(t("notRecorded", { e: e.message || e })); }
        };
    }
    btns.createEl("button", { text: t("uncardShort") }).onclick = (evt) => { evt.stopPropagation(); onUncard(); };
}

function renderSrcLink(view, wrap, item) {
    const src = item.meta?.src;
    if (!src) return;
    const a = wrap.createEl("button", { cls: "cw-src-link", text: formatSrcLabel(src), attr: { "aria-label": src, title: src } });
    a.onclick = (evt) => { evt.stopPropagation(); openMetaSrc(view.app, src, item.file, item.line, evt); };
}

const BTW_REASON_RE = /\bbtw\b|\/btw/i;
const withBusy = (btn, fn) => async (evt) => {
    if (btn.disabled) return;
    btn.disabled = true;
    try { await fn(evt); } finally { if (btn.isConnected) btn.disabled = false; }
};

function renderInboxCard(view, box, d, todayIso, opts = {}) {
    const p = view.plugin, card = box.createDiv({ cls: "cw-card cw-triage-card" });
    const meta = card.createDiv({ cls: "cw-triage-meta" });
    if (view._mergeMode) {
        const ids = (view._mergeDraftIds ||= new Set()), uid = `${d.file.path}#L${d.line}`;
        const chk = meta.createEl("input", { cls: "cw-merge-chk", attr: { type: "checkbox" } });
        chk.checked = ids.has(uid);
        chk.onclick = (e) => e.stopPropagation();
        chk.onchange = () => { if (chk.checked) ids.add(uid); else ids.delete(uid); view.render(); };
    }
    meta.createSpan({ text: `${d.file.basename} · ${t("draftStats", { c: d.cardCount, b: d.blankCount })}` });
    if (BTW_REASON_RE.test(String(d.meta?.reason || ""))) meta.createSpan({ cls: "cw-btw-badge", text: "BTW" });
    if (opts.coolBadge) meta.createSpan({ cls: "cw-muted-tag", text: t("coolUntil", { d: opts.coolBadge }) });
    if (d.type) meta.createSpan({ cls: "cw-type-badge", text: d.type });
    if (!d.hasLink) meta.createSpan({ cls: "cw-muted-tag", text: t("noLinkTag") });
    if (d.meta?.reason) meta.createSpan({ cls: "cw-muted-tag", text: d.meta.reason });

    const body = card.createDiv({ cls: "cw-text cw-md markdown-rendered" });
    bindInternalLinks(view.app, body, d.file.path);
    MarkdownRenderer.render(view.app, cardMd(d.text), body, d.file.path, view);
    renderSrcLink(view, card, d);

    const wrapUndo = (res, msg, field = "inboxActed", delta = 1) => undoNotice(msg, async () => {
        const ok = await res.undo();
        if (ok && field) p.recordDayPlay((dp) => recordDayCount(dp, field, -delta));
        view.render();
        return ok;
    });
    const actions = card.createDiv({ cls: "cw-actions cw-triage-actions" });
    const bProm = actions.createEl("button", { text: t("promote"), cls: "mod-cta" });
    bProm.onclick = withBusy(bProm, async () => {
        const res = await promoteDraft(p, d, todayIso);
        if (!res.ok) { new Notice(t(res.reason, { p: res.targetPath || "" })); return; }
        p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", 1));
        wrapUndo(res, t("promotedTo", { p: res.targetPath }));
        view.render();
    });
    const bDis = actions.createEl("button", { text: t("dismiss") });
    bDis.onclick = withBusy(bDis, async () => {
        const res = await dismissDraft(p, d, todayIso);
        if (!res.ok) { new Notice(t(res.reason)); return; }
        p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", 1));
        wrapUndo(res, t("dismissedMsg"));
        view.render();
    });
    const bTut = actions.createEl("button", { text: t("toTutor") });
    bTut.onclick = withBusy(bTut, async () => {
        const res = await moveDraftToTutor(p, d);
        if (!res.ok) { new Notice(t(res.reason)); return; }
        p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", 1));
        wrapUndo(res, t("movedTutorMsg"));
        view.render();
    });
    const bDef = actions.createEl("button", { text: t("defer1d"), cls: "cw-btn-quiet" });
    bDef.onclick = withBusy(bDef, async () => {
        const res = await deferDraft(p, d, todayIso);
        if (!res.ok) { new Notice(t(res.reason)); return; }
        p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", 1));
        wrapUndo(res, t("deferredTo", { d: res.cool }));
        view.render();
    });
    actions.createEl("button", { text: t("editDraftBtn"), cls: "cw-btn-quiet" }).onclick = () => {
        const old = card.querySelector(".cw-draft-ed");
        if (old) { old.remove(); return; }
        const ed = card.createDiv({ cls: "cw-draft-ed" });
        const ta = ed.createEl("textarea", { attr: { rows: 4 } });
        ta.value = d.text;
        const eActs = ed.createDiv({ cls: "cw-actions" });
        const bSave = eActs.createEl("button", { text: t("saveDraftBtn") });
        const bSaveProm = eActs.createEl("button", { text: t("saveAndPromote"), cls: "mod-cta" });
        const setBusy = (busy) => { bSave.disabled = busy; bSaveProm.disabled = busy; };
        bSave.onclick = async () => {
            setBusy(true);
            try {
                const res = await editDraft(p, d, ta.value);
                if (!res.ok) { new Notice(t(res.reason)); return; }
                if (res.unchanged) { ed.remove(); return; }
                wrapUndo(res, t("draftUpdated"), "", 0);
                view.render();
            } finally { if (ed.isConnected) setBusy(false); }
        };
        bSaveProm.onclick = async () => {
            setBusy(true);
            try {
                const edRes = await editDraft(p, d, ta.value);
                if (!edRes.ok) { new Notice(t(edRes.reason)); return; }
                const updated = { ...d, text: edRes.text, end: d.line + edRes.text.split("\n").length - 1 };
                const promRes = await promoteDraft(p, updated, todayIso);
                if (!promRes.ok) {
                    if (!edRes.unchanged) await edRes.undo();
                    new Notice(t(promRes.reason, { p: promRes.targetPath || "" }));
                    return;
                }
                p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", 1));
                wrapUndo({
                    undo: async () => {
                        if (!(await promRes.undo())) return false;
                        return edRes.unchanged ? true : edRes.undo();
                    },
                }, t("promotedTo", { p: promRes.targetPath }));
                view.render();
            } finally { if (ed.isConnected) setBusy(false); }
        };
    };
    card.addEventListener("contextmenu", (evt) => {
        evt.preventDefault(); evt.stopPropagation();
        const menu = new Menu();
        menu.addItem((i) => i.setTitle(t("keepPlain")).setIcon("eraser").onClick(async () => {
            const res = await keepPlainDraft(p, d);
            if (!res.ok) { new Notice(t(res.reason)); return; }
            p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", 1));
            wrapUndo(res, t("keptPlainMsg"));
            view.render();
        }));
        menu.addItem((i) => i.setTitle(t("openSrc")).setIcon("file-text").onClick(() => openMetaSrc(view.app, d.meta?.src, d.file, d.line)));
        menu.showAtMouseEvent(evt);
    });
}

export function renderInboxTab(view, sec, pool, todayIso) {
    renderHarvestPanel(view, sec, todayIso);
    renderInboxQuickAdd(view, sec, todayIso);
    renderInboxBudgetBar(view, sec, todayIso);
    const drafts = pool.inbox || [];
    renderMergePanel(view, sec, drafts, todayIso);
    if (!drafts.length) { sec.createDiv({ cls: "cw-hint", text: t("inboxEmpty") }); return; }
    const ready = [], cooling = [], stale = [];
    for (const d of drafts) {
        const cool = d.meta?.cool || "", age = diffIsoDays(d.dateIso, todayIso);
        if (cool && cool > todayIso) cooling.push(d);
        else if (age > INBOX_STALE_DAYS) stale.push(d);
        else ready.push(d);
    }
    const isBtwDraft = (d) => (BTW_REASON_RE.test(String(d.meta?.reason || "")) ? 1 : 0);
    ready.sort((a, b) => String(b.dateIso || "").localeCompare(String(a.dateIso || "")) || (isBtwDraft(b) - isBtwDraft(a)));
    for (const d of ready) renderInboxCard(view, sec, d, todayIso);
    if (cooling.length) {
        const det = sec.createEl("details", { cls: "cw-triage-details" });
        det.createEl("summary", { text: t("coolingH", { n: cooling.length }) });
        for (const d of cooling) renderInboxCard(view, det, d, todayIso, { coolBadge: d.meta.cool });
    }
    if (stale.length) {
        const det = sec.createEl("details", { cls: "cw-triage-details" }), sum = det.createEl("summary");
        sum.createSpan({ text: t("staleH", { n: stale.length }) });
        const disAll = sum.createEl("button", { text: t("dismissAllStale"), cls: "cw-btn-quiet" });
        disAll.onclick = withBusy(disAll, async (evt) => {
            evt.preventDefault(); evt.stopPropagation();
            const res = await dismissMany(view.plugin, stale, todayIso);
            if (!res.ok) return;
            view.plugin.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", res.count || 0));
            undoNotice(t("dismissedManyMsg", { n: res.count }), async () => {
                const ok = await res.undo();
                if (ok) view.plugin.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", -(res.count || 0)));
                view.render();
                return ok;
            });
            view.render();
        });
        for (const d of stale) renderInboxCard(view, det, d, todayIso);
    }
}

export function renderTutorTab(view, sec, pool, todayIso) {
    const p = view.plugin, addBar = sec.createDiv({ cls: "cw-tutor-add" });
    const inp = addBar.createEl("input", { attr: { type: "text", placeholder: t("tutorAddPlaceholder") } });
    const addBtn = addBar.createEl("button", { text: t("tutorAddBtn"), cls: "mod-cta" });
    const submitAdd = async () => {
        const val = inp.value.trim();
        if (!val || addBtn.disabled) return;
        addBtn.disabled = true; inp.disabled = true;
        try {
            const res = await queueTutorItem(p, { text: val, todayIso: todayIso || p.tracker.businessDay(), reason: t("tutorManualAdd") });
            if (!res.ok) {
                if ((res.reason === "dupTarget" || res.reason === "harvestDupKey") && res.summary) {
                    p._pendingTutorSummary = res.summary;
                    new Notice(t(res.reason, { p: res.targetPath || "" }));
                    view.render();
                    return;
                }
                new Notice(t(res.reason, { p: res.targetPath || "" }));
                return;
            }
            p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", 1));
            p._pendingTutorSummary = res.summary;
            undoNotice(t("queuedTutorMsg"), async () => {
                const ok = await res.undo();
                if (ok) p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", -1));
                view.render();
                return ok;
            });
            view.render();
        } finally { if (addBtn.isConnected) { addBtn.disabled = false; inp.disabled = false; } }
    };
    addBtn.onclick = submitAdd;
    inp.addEventListener("keydown", (evt) => {
        if (evt.key === "Enter" && !evt.isComposing) { evt.preventDefault(); submitAdd(); }
    });

    const items = pool.tutor || [];
    if (!items.length) { sec.createDiv({ cls: "cw-hint", text: t("tutorEmpty") }); return; }
    const wantOpen = p._pendingTutorSummary;
    for (const it of items) {
        const row = sec.createDiv({ cls: "cw-card cw-tutor-row" });
        row.createDiv({ cls: "cw-text", text: it.summary });
        const meta = row.createDiv({ cls: "cw-triage-meta" });
        meta.createSpan({ text: it.file.basename });
        if (it.meta?.reason) meta.createSpan({ cls: "cw-muted-tag", text: it.meta.reason });
        renderSrcLink(view, row, it);
        const actions = row.createDiv({ cls: "cw-actions" });
        const prompt = formatTutorPrompt(t("tutorPrompt"), {
            typeOrTutor: t("tutorLabel"),
            contextOrSrc: it.meta?.src || `${it.file.path}#L${it.line + 1}`,
            text: it.summary,
            reason: it.meta?.reason || t("tutorLabel"),
        });
        actions.createEl("button", { text: t("tutorChat"), cls: "mod-cta" }).onclick = () => openTutorQueueChat(view, row, it);
        actions.createEl("button", { text: t("copyTutor") }).onclick = () => copyTutorPrompt(prompt);
        if (getTutorDelegator(view.plugin)) {
            actions.createEl("button", { text: t("dispatchTutor") }).onclick = () => dispatchToTutor(view, it, prompt);
        }
        const bDone = actions.createEl("button", { text: t("tutorDone") });
        bDone.onclick = withBusy(bDone, async () => {
            const res = await toggleTutorDone(view.plugin, it);
            if (!res.ok) { new Notice(t(res.reason)); return; }
            view.plugin.recordDayPlay((dp) => recordDayCount(dp, "tutorActed", 1));
            undoNotice(t("tutorDoneMsg"), async () => {
                const ok = await res.undo();
                if (ok) view.plugin.recordDayPlay((dp) => recordDayCount(dp, "tutorActed", -1));
                view.render();
                return ok;
            });
            view.render();
        });
        if (wantOpen && it.summary === wantOpen) {
            p._pendingTutorSummary = "";
            openTutorQueueChat(view, row, it);
        }
    }
}

export function renderWalkTabs(view, title, { mode, subj, hasLang, inboxOn, pool, todayBiz }) {
    if (!hasLang && !inboxOn) return;
    const p = view.plugin, tabs = title.createSpan({ cls: "cw-tabs" });
    const readyCount = (pool.inbox || []).filter((d) => (!d.meta?.cool || d.meta.cool <= todayBiz) && diffIsoDays(d.dateIso, todayBiz) <= INBOX_STALE_DAYS).length;
    const tutorCount = (pool.tutor || []).length;
    const mk = (label, active, m, badge) => {
        const b = tabs.createEl("button", { text: label, cls: active ? "is-active" : "" });
        if (badge) b.createSpan({ cls: "cw-badge-cap", text: badge });
        b.onclick = () => { p.local.walkMode = m; p.saveLocal(); view.render(); };
    };
    mk(t("tabMain"), mode === "main" || !!subj, "main");
    if (hasLang) mk(t("tabLang"), mode === "lang", "lang");
    if (inboxOn) {
        mk(t("tabInbox"), mode === "inbox", "inbox", readyCount ? (readyCount > INBOX_BADGE_CAP ? `${INBOX_BADGE_CAP}+` : String(readyCount)) : "");
        mk(t("tabTutor"), mode === "tutor", "tutor", tutorCount ? String(tutorCount) : "");
    }
}

export function renderPacingSlot(view, sec, pool, stale) {
    const p = view.plugin, slot = sec.createDiv();
    p.scheduler.recentAddedCount(pool).then((cnt) => {
        if (stale() || !slot.isConnected || cnt == null) return;
        const goal = p.tracker.goalTarget();
        if ((cnt / 14) * 8 > goal) slot.createDiv({ cls: "cw-pacing-hint", text: t("pacingHint", { c: cnt, g: goal }) });
    });
}

export function renderSubjectChips(view, sec, { subs, mode, paused, pool, since, canDraw }) {
    const p = view.plugin, inRange = allCards(pool).filter((it) => !it.lang && it.at >= since && canDraw(it));
    const count = {};
    let activeTotal = 0;
    for (const it of inRange) {
        const k = p.subjects.of(it);
        count[k] = (count[k] || 0) + 1;
        if (!paused.has(k)) activeTotal++;
    }
    const chips = [{ val: "main", label: t("all"), count: activeTotal, active: mode === "main", paused: false }];
    for (const name of [...subs.map((x) => x.name), t("other")]) {
        const m = "s:" + name, k = count[name] || 0;
        if (k || m === mode) chips.push({ val: m, label: name, count: k, active: m === mode, paused: paused.has(name) });
    }
    renderChipRow(sec, "cw-subjects", chips, (m) => { p.local.walkMode = m; p.saveLocal(); view.render(); });
}

export function renderTypeChips(view, sec, { typeRules, typeFilter, pool, since, subj, canDraw }) {
    if (!typeRules.length) return;
    const p = view.plugin, list = allCards(pool).filter((it) => !it.lang && it.at >= since && (!subj || p.subjects.of(it) === subj) && canDraw(it));
    const counts = {};
    for (const it of list) if (it.type) counts[it.type] = (counts[it.type] || 0) + 1;
    const chips = [{ val: "", label: t("all"), count: list.length, active: typeFilter === "", paused: false }];
    for (const r of typeRules) {
        const k = counts[r.name] || 0;
        if (k || typeFilter === r.name) chips.push({ val: r.name, label: r.name, count: k, active: typeFilter === r.name, paused: false });
    }
    renderChipRow(sec, "cw-subjects cw-types", chips, (val) => { p.local.walkType = val; p.saveLocal(); view.render(); });
}

export function showWalkCardMenu(view, evt, it, st, onUncard, cardEl, opts = {}) {
    evt.preventDefault(); evt.stopPropagation();
    const p = view.plugin, menu = new Menu(), hasInbox = !!trimSlashes(p.settings.inboxFolder || "");
    if (typeof onUncard === "function") {
        menu.addItem((i) => i.setTitle(it.kind === "card" ? t("uncardCard") : t("uncardCloze")).setIcon("eraser").onClick(onUncard));
    }
    if (hasInbox && typeof opts.onRetireObsolete === "function") {
        menu.addItem((i) => i.setTitle(t("retireObsolete")).setIcon("archive").onClick(opts.onRetireObsolete));
    }
    if (st?.card?.cardId && p.scheduler.isLocal()) {
        menu.addItem((i) => i.setTitle(t("buryCard")).setIcon("clock").onClick(async () => {
            const res = await p.scheduler.buryCard(st.card.cardId);
            if (res?.undo) undoNotice(t("buriedOne"), res.undo);
            st.done?.();
        }));
    }
    if (hasInbox) {
        menu.addItem((i) => i.setTitle(t("markHelped")).setIcon("sparkles").onClick(async () => {
            const res = await logHelpedCard(p, it, p.tracker.businessDay());
            if (!res.ok) return;
            opts.onHelped?.();
            undoNotice(t("markedHelpedMsg"), async () => { const ok = await res.undo(); if (ok) opts.onHelped?.(); return ok; });
        }));
        menu.addItem((i) => i.setTitle(t("mergeAddCard")).setIcon("layers").onClick(() => addToMergeBasket(view, it)));
        menu.addItem((i) => i.setTitle(t("queueTutor")).setIcon("list-plus").onClick(() => queueWalkCard(view, it, t("tutorManual"))));
    }
    menu.addItem((i) => i.setTitle(t("copyTutor")).setIcon("message-circle").onClick(async () => {
        if (await copyTutorPrompt(buildCardTutorPrompt(it, t("tutorManual")))) tryResolveLeech(view, cardEl, st);
    }));
    if (getTutorDelegator(p)) {
        menu.addItem((i) => i.setTitle(t("dispatchTutor")).setIcon("send").onClick(async () => {
            if (await dispatchToTutor(view, it, buildCardTutorPrompt(it, t("tutorManual")))) tryResolveLeech(view, cardEl, st);
        }));
    }
    menu.addItem((i) => i.setTitle(t("openSrc")).setIcon("file-text").onClick(() => openAt(view.app, it.file, it.line)));
    menu.showAtMouseEvent(evt);
}
