import { MarkdownRenderer, Menu, Notice } from "obsidian";
import { INBOX_BADGE_CAP, INBOX_STALE_DAYS } from "./constants.js";
import { diffIsoDays, formatTutorPrompt } from "./card-meta.js";
import { cardMd } from "./card-text.js";
import { openAt } from "./dom.js";
import { recordDayCount } from "./gamify.js";
import { playTriageFx, tryResolveLeech } from "./gamify-ui.js";
import { peekDeltaPulse } from "./harvest.js";
import { t } from "./i18n.js";
import { renderHarvestPanel, runHarvestNow } from "./harvest-view.js";
import { addToMergeBasket, queueWalkCard, renderInboxBudgetBar, renderInboxQuickAdd, renderMergePanel, triggerMarkHelped } from "./inbox-tools.js";
import { deferDraft, dismissDraft, dismissMany, editDraft, keepPlainDraft, moveDraftToTutor, promoteDraft, queueTutorItem, toggleTutorDone } from "./inbox.js";
import { openTutorQueueChat } from "./tutor-chat.js";
import {
    bindDraftKeys,
    bindInternalLinks,
    buildCardTutorPrompt,
    copyTutorPrompt,
    dispatchToTutor,
    exitTriageRow,
    getTutorDelegator,
    openMetaSrc,
    renderSrcLink,
    restoreTriageSelection,
    undoNotice,
} from "./ui-shared.js";
import { trimSlashes } from "./utils.js";

const BTW_REASON_RE = /\bbtw\b|\/btw/i;
const INBOX_LIVE_SEL = ".cw-harvest-item, .cw-triage-card";
const withBusy = (btn, fn) => async (evt) => {
    if (btn.disabled) return;
    btn.disabled = true;
    try { await fn(evt); } finally { if (btn.isConnected) btn.disabled = false; }
};

function renderInboxCard(view, box, d, todayIso, opts = {}) {
    const p = view.plugin, card = box.createDiv({ cls: "cw-card cw-triage-card" });
    card.addEventListener("mousedown", () => view.select(card));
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
        if (ok && field) { p.recordDayPlay((dp) => recordDayCount(dp, field, -delta)); for (const v of p.views()) v.updateGoal(); }
        view.render();
        return ok;
    });
    const exitCard = () => exitTriageRow(view, card, INBOX_LIVE_SEL);
    const actions = card.createDiv({ cls: "cw-actions cw-triage-actions" });
    const bProm = actions.createEl("button", { text: t("promote"), cls: "mod-cta", attr: { "data-action": "promote" } });
    bProm.onclick = withBusy(bProm, async () => {
        const rect = bProm.getBoundingClientRect();
        const res = await promoteDraft(p, d, todayIso);
        if (!res.ok) { new Notice(t(res.reason, { p: res.targetPath || "" })); return; }
        p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", 1));
        for (const v of p.views()) v.updateGoal();
        playTriageFx(view, rect, "promote");
        wrapUndo(res, t("promotedTo", { p: res.targetPath }));
        exitCard();
    });
    const bDis = actions.createEl("button", { text: t("dismiss"), attr: { "data-action": "dismiss" } });
    bDis.onclick = withBusy(bDis, async () => {
        const rect = bDis.getBoundingClientRect();
        const res = await dismissDraft(p, d, todayIso);
        if (!res.ok) { new Notice(t(res.reason)); return; }
        p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", 1));
        for (const v of p.views()) v.updateGoal();
        playTriageFx(view, rect, "dismiss");
        wrapUndo(res, t("dismissedMsg"));
        exitCard();
    });
    const bTut = actions.createEl("button", { text: t("toTutor"), attr: { "data-action": "tutor" } });
    bTut.onclick = withBusy(bTut, async () => {
        const rect = bTut.getBoundingClientRect();
        const res = await moveDraftToTutor(p, d);
        if (!res.ok) { new Notice(t(res.reason)); return; }
        p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", 1));
        for (const v of p.views()) v.updateGoal();
        playTriageFx(view, rect, "draft");
        wrapUndo(res, t("movedTutorMsg"));
        exitCard();
    });
    const bDef = actions.createEl("button", { text: t("defer1d"), cls: "cw-btn-quiet", attr: { "data-action": "defer" } });
    bDef.onclick = withBusy(bDef, async () => {
        const res = await deferDraft(p, d, todayIso);
        if (!res.ok) { new Notice(t(res.reason)); return; }
        p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", 1));
        for (const v of p.views()) v.updateGoal();
        wrapUndo(res, t("deferredTo", { d: res.cool }));
        exitCard();
    });
    actions.createEl("button", { text: t("editDraftBtn"), cls: "cw-btn-quiet", attr: { "data-action": "edit" } }).onclick = () => {
        const old = card.querySelector(".cw-draft-ed");
        if (old) { old.remove(); return; }
        const ed = card.createDiv({ cls: "cw-draft-ed" });
        const ta = ed.createEl("textarea", { attr: { rows: 4 } });
        ta.value = d.text;
        ta.focus();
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
            const rect = bSaveProm.getBoundingClientRect();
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
                for (const v of p.views()) v.updateGoal();
                playTriageFx(view, rect, "promote");
                wrapUndo({
                    undo: async () => {
                        if (!(await promRes.undo())) return false;
                        return edRes.unchanged ? true : edRes.undo();
                    },
                }, t("promotedTo", { p: promRes.targetPath }));
                exitCard();
            } finally { if (ed.isConnected) setBusy(false); }
        };
        bindDraftKeys(ta, { onSubmit: () => bSaveProm.click(), onCancel: () => { ed.remove(); view.select(card); } });
    };
    card.addEventListener("contextmenu", (evt) => {
        evt.preventDefault(); evt.stopPropagation();
        const menu = new Menu();
        menu.addItem((i) => i.setTitle(t("keepPlain")).setIcon("eraser").onClick(async () => {
            const res = await keepPlainDraft(p, d);
            if (!res.ok) { new Notice(t(res.reason)); return; }
            p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", 1));
            for (const v of p.views()) v.updateGoal();
            wrapUndo(res, t("keptPlainMsg"));
            view.render();
        }));
        menu.addItem((i) => i.setTitle(t("openSrc")).setIcon("file-text").onClick(() => openMetaSrc(view.app, d.meta?.src, d.file, d.line)));
        menu.showAtMouseEvent(evt);
    });
}

export function renderInboxTab(view, sec, pool, todayIso) {
    const p = view.plugin;
    if (!view.harvestState && !view.harvestBusy && view._autoHarvestDay !== todayIso) {
        view._autoHarvestDay = todayIso;
        if (p._deltaPulse?.day === todayIso && p._deltaPulse.result) {
            view.harvestState = p._deltaPulse.result;
            view.harvestOpen = p._deltaPulse.count > 0;
        } else {
            setTimeout(() => { if (view.activeMode === "inbox" && !view.harvestState && !view.harvestBusy) runHarvestNow(view, 1); }, 0);
        }
    }
    renderHarvestPanel(view, sec, todayIso);
    renderInboxQuickAdd(view, sec, todayIso);
    const drafts = pool.inbox || [];
    const hasHarvestItems = !!(view.harvestOpen !== false && view.harvestState?.candidates?.length);
    renderInboxBudgetBar(view, sec, todayIso, drafts.length > 0 || hasHarvestItems);
    renderMergePanel(view, sec, drafts, todayIso);
    if (!drafts.length) {
        sec.createDiv({ cls: "cw-hint", text: t("inboxEmpty") });
        restoreTriageSelection(view, sec, INBOX_LIVE_SEL);
        return;
    }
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
    restoreTriageSelection(view, sec, INBOX_LIVE_SEL);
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
            const res = await dismissMany(p, stale, todayIso);
            if (!res.ok) return;
            p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", res.count || 0));
            for (const v of p.views()) v.updateGoal();
            playTriageFx(view, disAll, "dismiss");
            undoNotice(t("dismissedManyMsg", { n: res.count }), async () => {
                const ok = await res.undo();
                if (ok) { p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", -(res.count || 0))); for (const v of p.views()) v.updateGoal(); }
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
            for (const v of p.views()) v.updateGoal();
            p._pendingTutorSummary = res.summary;
            undoNotice(t("queuedTutorMsg"), async () => {
                const ok = await res.undo();
                if (ok) { p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", -1)); for (const v of p.views()) v.updateGoal(); }
                view.render();
                return ok;
            });
            view.render();
        } finally { if (addBtn.isConnected) { addBtn.disabled = false; inp.disabled = false; } }
    };
    addBtn.onclick = submitAdd;
    inp.addEventListener("keydown", (evt) => { if (evt.key === "Enter" && !evt.isComposing) { evt.preventDefault(); submitAdd(); } });

    const items = pool.tutor || [];
    if (!items.length) { sec.createDiv({ cls: "cw-hint", text: t("tutorEmpty") }); return; }
    if (!p.mobile) sec.createDiv({ cls: "cw-hint cw-inbox-keys cw-tutor-keys", text: t("tutorKeysHint") });
    const wantOpen = p._pendingTutorSummary;
    for (const it of items) {
        const row = sec.createDiv({ cls: "cw-card cw-tutor-row" });
        row.addEventListener("mousedown", () => view.select(row));
        row.createDiv({ cls: "cw-text", text: it.summary });
        const meta = row.createDiv({ cls: "cw-triage-meta" });
        meta.createSpan({ text: it.file.basename });
        if (it.meta?.reason) meta.createSpan({ cls: "cw-muted-tag", text: it.meta.reason });
        renderSrcLink(view, row, it);
        const actions = row.createDiv({ cls: "cw-actions" });
        const prompt = formatTutorPrompt(t("tutorPrompt"), {
            typeOrTutor: t("tutorLabel"), contextOrSrc: it.meta?.src || `${it.file.path}#L${it.line + 1}`,
            text: it.summary, reason: it.meta?.reason || t("tutorLabel"),
        });
        actions.createEl("button", { text: t("tutorChat"), cls: "mod-cta", attr: { "data-action": "chat" } }).onclick = () => openTutorQueueChat(view, row, it);
        actions.createEl("button", { text: t("copyTutor") }).onclick = () => copyTutorPrompt(prompt);
        if (getTutorDelegator(p)) actions.createEl("button", { text: t("dispatchTutor") }).onclick = () => dispatchToTutor(view, it, prompt);
        const bDone = actions.createEl("button", { text: t("tutorDone"), attr: { "data-action": "done" } });
        bDone.onclick = withBusy(bDone, async () => {
            const rect = bDone.getBoundingClientRect();
            const res = await toggleTutorDone(p, it);
            if (!res.ok) { new Notice(t(res.reason)); return; }
            p.recordDayPlay((dp) => recordDayCount(dp, "tutorActed", 1));
            for (const v of p.views()) v.updateGoal();
            playTriageFx(view, rect, "promote");
            undoNotice(t("tutorDoneMsg"), async () => {
                const ok = await res.undo();
                if (ok) { p.recordDayPlay((dp) => recordDayCount(dp, "tutorActed", -1)); for (const v of p.views()) v.updateGoal(); }
                view.render();
                return ok;
            });
            exitTriageRow(view, row, ".cw-tutor-row");
        });
        if (wantOpen && it.summary === wantOpen) { p._pendingTutorSummary = ""; view.select(row); openTutorQueueChat(view, row, it); }
    }
    restoreTriageSelection(view, sec, ".cw-tutor-row");
}

export function renderWalkTabs(view, title, { mode, subj, hasLang, inboxOn, pool, todayBiz, beforeEl = null }) {
    if (!hasLang && !inboxOn) return;
    const p = view.plugin, tabs = title.createSpan({ cls: "cw-tabs cw-mode-tabs" });
    if (beforeEl?.parentElement === title) title.insertBefore(tabs, beforeEl);
    const readyCount = (pool.inbox || []).filter((d) => (!d.meta?.cool || d.meta.cool <= todayBiz) && diffIsoDays(d.dateIso, todayBiz) <= INBOX_STALE_DAYS).length;
    const tutorCount = (pool.tutor || []).length;
    const pulse = p._deltaPulse?.day === todayBiz ? p._deltaPulse : null;
    const fmtInboxBadge = (pl) => {
        const base = readyCount ? (readyCount > INBOX_BADGE_CAP ? `${INBOX_BADGE_CAP}+` : String(readyCount)) : "";
        return pl?.highCount > 0 ? (base ? `${base}✦` : `✦${pl.highCount}`) : base;
    };
    const mk = (label, active, m, badge, isPulse = false) => {
        const b = tabs.createEl("button", { text: label, cls: active ? "is-active" : "" });
        if (badge) b.createSpan({ cls: "cw-badge-cap" + (isPulse ? " is-pulse" : ""), text: badge });
        b.onclick = () => { view._wantSelectIdx = null; p.local.walkMode = m; p.saveLocal(); view.render(); };
        return b;
    };
    mk(t("tabMain"), mode === "main" || !!subj, "main");
    if (hasLang) mk(t("tabLang"), mode === "lang", "lang");
    if (inboxOn) {
        const inbBtn = mk(t("tabInbox"), mode === "inbox", "inbox", fmtInboxBadge(pulse), !!(pulse?.highCount > 0));
        if (!pulse && !p._deltaPulsePromise) {
            peekDeltaPulse(p).then((pl) => {
                if (!inbBtn.isConnected || !pl?.highCount) return;
                inbBtn.querySelector(".cw-badge-cap")?.remove();
                inbBtn.createSpan({ cls: "cw-badge-cap is-pulse", text: fmtInboxBadge(pl) });
            });
        }
        mk(t("tabTutor"), mode === "tutor", "tutor", tutorCount ? String(tutorCount) : "");
    }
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
        menu.addItem((i) => i.setTitle(t("markHelped")).setIcon("sparkles").onClick(() => {
            triggerMarkHelped(view, it, cardEl, cardEl, { badgeEl: opts.helpedBadge, onChanged: opts.onHelped });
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
