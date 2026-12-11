import { Notice } from "obsidian";
import { MERGE_BASKET_MAX } from "./constants.js";
import { logHelpedCard, logRetiredCard, readAlphaSummary } from "./alpha-log.js";
import { parseCwMeta, shiftIsoDay } from "./card-meta.js";
import {
    buildBeliefTemplate,
    buildConsolidatePrompt,
    buildConsolidateTemplate,
    buildDeepDeltaPrompt,
    buildTemplateDraft,
    classifyQuestion,
    deltaKey,
    extractPastedChatCandidates,
    normalizeLlmDraft,
    rankAndDedupeCandidates,
    redactText,
    splitBeliefArrow,
} from "./delta.js";
import { FX } from "./fx.js";
import { recordDayCount, recordSessionHelped } from "./gamify.js";
import { flashCardSweep, playTriageFx, tryResolveLeech } from "./gamify-ui.js";
import { consolidateWithLlm, extractDeepDeltaWithLlm, getCustomRuleSet, saveInboxDraft } from "./harvest.js";
import { lang, t } from "./i18n.js";
import { dismissMany, promoteBlockDirect, queueTutorItem } from "./inbox.js";
import { allCards } from "./pool.js";
import { hasTutorCredentials } from "./tutor-llm.js";
import { bindDraftKeys, buildCardTutorPrompt, copyTutorPrompt, dispatchToTutor, getTutorDelegator, undoNotice } from "./ui-shared.js";
import { trimSlashes } from "./utils.js";

export async function queueWalkCard(view, it, reason) {
    const p = view.plugin;
    const res = await queueTutorItem(p, { text: it.text, src: `${it.file.path}#L${it.line + 1}`, reason, todayIso: p.tracker.businessDay() });
    if (!res.ok) { new Notice(t(res.reason, { p: res.targetPath || "" })); return false; }
    p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", 1));
    for (const v of p.views()) v.updateGoal();
    undoNotice(t("queuedTutorMsg"), async () => {
        const ok = await res.undo();
        if (ok) { p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", -1)); for (const v of p.views()) v.updateGoal(); }
        return ok;
    });
    return true;
}

export async function triggerMarkHelped(view, it, cardEl, anchorEl, { badgeEl = null, onChanged = null } = {}) {
    const p = view.plugin;
    const res = await logHelpedCard(p, it, p.tracker.businessDay());
    if (!res.ok) return false;
    await onChanged?.();
    recordSessionHelped(view.recap, 1);
    p.recordDayPlay((dp) => recordDayCount(dp, "helped", 1));
    for (const v of p.views()) v.updateGoal();
    playTriageFx(view, anchorEl || cardEl, "star");
    if (p.isPlayMode()) {
        if (cardEl) flashCardSweep(cardEl);
        if (badgeEl) FX.pulsePill(badgeEl);
    }
    undoNotice(t("markedHelpedMsg"), async () => {
        const ok = await res.undo();
        if (ok) {
            await onChanged?.();
            recordSessionHelped(view.recap, -1);
            p.recordDayPlay((dp) => recordDayCount(dp, "helped", -1));
            for (const v of p.views()) v.updateGoal();
        }
        return ok;
    });
    return true;
}

export function renderLeechBar(view, cardEl, st, onUncard) {
    cardEl.querySelector(".cw-leech")?.remove();
    const p = view.plugin, lt = Math.max(0, Number(p.settings.leechThreshold) || 0), lapses = Number(st.card?.lapses) || 0;
    if (!st.revealed || st.answered || !lt || lapses < lt) return;
    const bar = cardEl.createDiv({ cls: "cw-leech" });
    bar.createSpan({ cls: "cw-leech-msg", text: t(p.isPlayMode() ? "leechPlayMsg" : "leechMsg", { n: lapses }) });
    const btns = bar.createSpan({ cls: "cw-leech-btns" });
    btns.createEl("button", { text: t("copyTutor") }).onclick = async (evt) => {
        evt.stopPropagation();
        const r = evt.currentTarget.getBoundingClientRect();
        if (await copyTutorPrompt(buildCardTutorPrompt(st.it, t("leechMsg", { n: lapses })))) tryResolveLeech(view, cardEl, st, r);
    };
    if (getTutorDelegator(p)) {
        btns.createEl("button", { text: t("dispatchTutor") }).onclick = async (evt) => {
            evt.stopPropagation();
            const r = evt.currentTarget.getBoundingClientRect();
            if (await dispatchToTutor(view, st.it, buildCardTutorPrompt(st.it, t("leechMsg", { n: lapses })))) tryResolveLeech(view, cardEl, st, r);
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

export function addToMergeBasket(view, it) {
    if (!it) return;
    const basket = (view._mergeCards ||= []);
    const uid = `${it.file.path}#L${it.line}`;
    if (basket.some((x) => `${x.file.path}#L${x.line}` === uid)) { new Notice(t("mergeBasketDup")); return; }
    if (basket.length >= MERGE_BASKET_MAX) { new Notice(t("mergeBasketFull")); return; }
    basket.push(it);
    view._mergeMode = true;
    new Notice(t("mergeAddedMsg"));
}

export function renderInboxQuickAdd(view, sec, todayIso) {
    const p = view.plugin, wrap = sec.createDiv({ cls: "cw-inbox-add" });
    const row = wrap.createDiv({ cls: "cw-tutor-add" });
    let beliefMode = !!view._inboxBeliefMode;
    const singleInp = row.createEl("input", { attr: { type: "text", placeholder: t("inboxAddPlaceholder") } });
    const pairBox = row.createDiv({ cls: "cw-belief-pair" });
    const beforeInp = pairBox.createEl("input", { attr: { type: "text", placeholder: t("inboxBeliefBefore") } });
    const afterInp = pairBox.createEl("input", { attr: { type: "text", placeholder: t("inboxBeliefAfter") } });
    const modeBtn = row.createEl("button", { text: t("inboxBeliefToggle"), cls: "cw-btn-quiet" });
    const addBtn = row.createEl("button", { text: t("tutorAddBtn"), cls: "mod-cta" });
    const syncMode = () => {
        modeBtn.toggleClass("is-active", beliefMode);
        singleInp.setCssStyles({ display: beliefMode ? "none" : "" });
        pairBox.setCssStyles({ display: beliefMode ? "" : "none" });
    };
    syncMode();
    modeBtn.onclick = () => { beliefMode = view._inboxBeliefMode = !beliefMode; syncMode(); (beliefMode ? beforeInp : singleInp).focus(); };
    const submit = async () => {
        if (addBtn.disabled) return;
        const today = todayIso || p.tracker.businessDay(), lc = lang(), reasonLabel = t("manualCapture");
        let draft, key;
        if (beliefMode) {
            const b = beforeInp.value.trim(), a = afterInp.value.trim();
            if (!b || !a) return;
            key = deltaKey(`manual\nbelief\n${b}\n${a}`);
            draft = buildBeliefTemplate(b, a, { coolIso: today, key, reasonLabel, langCode: lc });
        } else {
            const raw = singleInp.value.trim();
            if (!raw) return;
            key = deltaKey(`manual\n${today}\n${raw}`);
            const arrow = splitBeliefArrow(raw);
            if (arrow) {
                draft = buildBeliefTemplate(arrow.before, arrow.after, { coolIso: today, key, reasonLabel, langCode: lc });
            } else {
                const isCard = /(?:^|\s)#(?:card|flashcard|reversed)\b|==[^=\n]+==/i.test(raw);
                const cls = classifyQuestion(raw, { mode: "journal", customRules: getCustomRuleSet(p.settings) });
                draft = isCard
                    ? normalizeLlmDraft(raw, { src: "", key, seen: 1 }, { coolIso: today, reasonLabel })
                    : buildTemplateDraft({ text: raw, src: "", key, seen: 1, conceptHint: cls?.conceptHint || "", query: cls?.queryHint || "", suggestedType: cls?.suggestedType || "#ct/term" }, { coolIso: today, style: "card", reasonLabel });
            }
        }
        addBtn.disabled = true;
        const rect = addBtn.getBoundingClientRect();
        try {
            const res = await saveInboxDraft(p, draft, { dateIso: today, key });
            if (!res.ok) { new Notice(t(res.reason, { p: res.targetPath || "" })); return; }
            beforeInp.value = ""; afterInp.value = ""; singleInp.value = "";
            p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", 1));
            for (const v of p.views()) v.updateGoal();
            playTriageFx(view, rect, "draft");
            undoNotice(t("harvestSaved", { p: res.path }), async () => {
                const ok = await res.undo();
                if (ok) { p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", -1)); for (const v of p.views()) v.updateGoal(); }
                view.render();
                return ok;
            });
            view.render();
        } finally { if (addBtn.isConnected) addBtn.disabled = false; }
    };
    addBtn.onclick = submit;
    for (const el of [singleInp, beforeInp, afterInp]) {
        el.addEventListener("keydown", (evt) => { if (evt.key === "Enter" && !evt.isComposing) { evt.preventDefault(); submit(); } });
    }
}

export function renderInboxBudgetBar(view, sec, todayIso, hasItems = false) {
    const p = view.plugin, bar = sec.createDiv({ cls: "cw-budget-bar" });
    const info = bar.createSpan({ cls: "cw-budget-info" });
    const budget = Math.max(0, Number(p.settings.inboxWeeklyBudget) || 0);
    readAlphaSummary(p, todayIso).then(({ weeklyPromoted, totalHelped }) => {
        if (!info.isConnected) return;
        info.empty();
        if (budget > 0) {
            const chip = info.createSpan({ cls: "cw-hint" + (weeklyPromoted >= budget ? " is-over" : ""), text: t("budgetLabel", { n: weeklyPromoted, max: budget }) });
            if (weeklyPromoted >= budget) chip.createSpan({ cls: "cw-budget-warn", text: " " + t("budgetFull") });
        }
        if (totalHelped > 0) {
            info.createSpan({ cls: "cw-alpha-chip cw-alpha-total", text: t("alphaHitChip", { n: totalHelped }) });
        }
    });
    const right = bar.createSpan({ cls: "cw-budget-acts" });
    if (hasItems && !p.mobile) right.createSpan({ cls: "cw-hint cw-inbox-keys", text: t("inboxKeysHint") });
    const basketCount = view._mergeCards?.length || 0;
    const mLabel = t(view._mergeMode ? "mergeCancelBtn" : "mergeToggleBtn") + (!view._mergeMode && basketCount ? ` (${basketCount})` : "");
    right.createEl("button", { text: mLabel, cls: "cw-btn-quiet" + (view._mergeMode ? " is-active" : "") }).onclick = () => {
        view._mergeMode = !view._mergeMode;
        if (!view._mergeMode) { view._mergeDraftIds?.clear(); view._mergePreview = ""; }
        view.render();
    };
}

export function renderPasteExtractBox(view, box, todayIso) {
    const p = view.plugin, wrap = box.createDiv({ cls: "cw-paste-box" });
    const ta = wrap.createEl("textarea", { attr: { rows: 4, placeholder: t("pasteChatPh") } });
    ta.value = view._pasteDraft || "";
    ta.addEventListener("input", () => { view._pasteDraft = ta.value; });
    const acts = wrap.createDiv({ cls: "cw-actions" });
    const coolIso = shiftIsoDay(todayIso, 1), inboxFolder = trimSlashes(p.settings.inboxFolder || "") || "Card Inbox";
    const lc = lang();

    let primaryBtn = null;
    if (hasTutorCredentials(p.settings)) {
        const aiBtn = acts.createEl("button", { text: t("pasteDeepAiBtn"), cls: "mod-cta" });
        primaryBtn = aiBtn;
        aiBtn.onclick = async () => {
            const raw = ta.value.trim();
            if (!raw) { new Notice(t("pasteEmpty")); return; }
            aiBtn.disabled = true; aiBtn.setText(t("harvestAiBusy"));
            try {
                const cards = await extractDeepDeltaWithLlm(p, raw, { langCode: lc, coolIso });
                if (!cards.length) { new Notice(t("pasteNoHits")); return; }
                view._pasteAiCards = cards;
                view.render();
            } catch (e) { new Notice(t("tutorErr", { e: e?.message || e })); }
            finally { if (aiBtn.isConnected) { aiBtn.disabled = false; aiBtn.setText(t("pasteDeepAiBtn")); } }
        };
    }

    const locBtn = acts.createEl("button", { text: t("pasteLocalBtn"), cls: hasTutorCredentials(p.settings) ? "" : "mod-cta" });
    if (!primaryBtn) primaryBtn = locBtn;
    locBtn.onclick = async () => {
        const raw = ta.value.trim();
        if (!raw) { new Notice(t("pasteEmpty")); return; }
        const cands = extractPastedChatCandidates(raw, {
            todayIso, classifyFn: classifyQuestion, deltaKeyFn: deltaKey, redactFn: redactText, customRules: getCustomRuleSet(p.settings),
        });
        if (!cands.length) { new Notice(t("pasteNoHits")); return; }
        const existingCards = allCards(await p.poolService.walk());
        const ranked = rankAndDedupeCandidates(cands, { existingCards, maxCandidates: 20, dreamQuota: 0 });
        const cur = view.harvestState?.candidates || [];
        const seen = new Set(cur.map((c) => c.key));
        const merged = [...ranked.candidates.filter((c) => !seen.has(c.key)), ...cur];
        view.harvestState = { ...(view.harvestState || { startDate: todayIso, endDate: todayIso, days: 1, usedAgentDeck: false, usedBtwFeed: false, stats: {} }), candidates: merged };
        view.harvestOpen = true;
        new Notice(t("pasteFound", { n: ranked.candidates.length }));
        view.render();
    };

    acts.createEl("button", { text: t("pasteCopyPromptBtn"), cls: "cw-btn-quiet" }).onclick = () => {
        const raw = ta.value.trim();
        if (!raw) { new Notice(t("pasteEmpty")); return; }
        copyTutorPrompt(buildDeepDeltaPrompt(redactText(raw, 12000), { langCode: lc, coolIso, inboxFolder }));
    };
    bindDraftKeys(ta, { onSubmit: () => primaryBtn?.click(), onCancel: () => { view._pasteOpen = false; view.render(); } });

    const aiCards = view._pasteAiCards || [];
    if (!aiCards.length) return;
    const out = wrap.createDiv({ cls: "cw-paste-ai-out" });
    out.createDiv({ cls: "cw-hint", text: t("pasteAiSaved", { n: aiCards.length }) });
    const tas = aiCards.map((md, idx) => {
        const area = out.createEl("textarea", { attr: { rows: 3 } });
        area.value = md;
        area.addEventListener("input", () => { aiCards[idx] = area.value; });
        return area;
    });
    const saveAll = out.createEl("button", { text: t("pasteSaveAll"), cls: "mod-cta" });
    saveAll.onclick = async () => {
        saveAll.disabled = true;
        const rect = saveAll.getBoundingClientRect();
        const undos = [];
        let targetPath = "", lastErr = "", lastPath = "";
        try {
            for (const area of tas) {
                const key = parseCwMeta(area.value).key || deltaKey(`paste-ai\n${area.value}`);
                const res = await saveInboxDraft(p, area.value, { dateIso: todayIso, key });
                if (res.ok) { undos.push(res.undo); targetPath = res.path; }
                else if (res.reason) { lastErr = res.reason; lastPath = res.targetPath || ""; }
            }
            if (!undos.length) {
                if (lastErr) new Notice(t(lastErr, { p: lastPath }));
                return;
            }
            p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", undos.length));
            for (const v of p.views()) v.updateGoal();
            playTriageFx(view, rect, "draft");
            view._pasteAiCards = [];
            undoNotice(t("harvestSaved", { p: targetPath }), async () => {
                let ok = true;
                for (const fn of [...undos].reverse()) if (!(await fn())) ok = false;
                if (ok) { p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", -undos.length)); for (const v of p.views()) v.updateGoal(); }
                view.render();
                return ok;
            });
            view.render();
        } finally { if (saveAll.isConnected) saveAll.disabled = false; }
    };
}

export function renderMergePanel(view, sec, drafts, todayIso) {
    const basket = (view._mergeCards ||= []), ids = (view._mergeDraftIds ||= new Set());
    if (!view._mergeMode && !basket.length && !ids.size) return;
    const selDrafts = (drafts || []).filter((d) => ids.has(`${d.file.path}#L${d.line}`));
    const selBlocks = [...selDrafts.map((d) => d.text), ...basket.map((c) => c.text)];
    const box = sec.createDiv({ cls: "cw-card cw-merge-panel" });
    const head = box.createDiv({ cls: "cw-draft-bar" });
    head.createSpan({ cls: "cw-hint", text: basket.length ? t("mergeBasketLabel", { n: basket.length }) : t("mergeToggleBtn") });
    if (basket.length) {
        head.createEl("button", { text: t("mergeClearBasket"), cls: "cw-btn-quiet" }).onclick = () => { view._mergeCards = []; view.render(); };
    }
    if (selBlocks.length < 2) {
        box.createDiv({ cls: "cw-hint", text: t("mergeNeedTwo") });
        return;
    }

    const p = view.plugin, coolIso = shiftIsoDay(todayIso, 1), lc = lang();
    const ta = box.createEl("textarea", { attr: { rows: 4 } });
    ta.value = view._mergePreview || buildConsolidateTemplate(selBlocks, { coolIso, langCode: lc });
    ta.addEventListener("input", () => { view._mergePreview = ta.value; });

    const genRow = box.createDiv({ cls: "cw-actions" });
    if (hasTutorCredentials(p.settings)) {
        const aiBtn = genRow.createEl("button", { text: t("mergeAiBtn"), cls: "mod-cta" });
        aiBtn.onclick = async () => {
            aiBtn.disabled = true; aiBtn.setText(t("harvestAiBusy"));
            try { ta.value = view._mergePreview = await consolidateWithLlm(p, selBlocks, { langCode: lc, coolIso }); }
            catch (e) { new Notice(t("tutorErr", { e: e?.message || e })); }
            finally { if (aiBtn.isConnected) { aiBtn.disabled = false; aiBtn.setText(t("mergeAiBtn")); } }
        };
    }
    genRow.createEl("button", { text: t("mergeTplBtn"), cls: "cw-btn-quiet" }).onclick = () => {
        ta.value = view._mergePreview = buildConsolidateTemplate(selBlocks, { coolIso, langCode: lc });
    };
    genRow.createEl("button", { text: t("mergeCopyBtn"), cls: "cw-btn-quiet" }).onclick = () => copyTutorPrompt(buildConsolidatePrompt(selBlocks, { langCode: lc, coolIso }));

    const optsRow = box.createDiv({ cls: "cw-merge-opts" });
    let clearSrc = true, retireCards = false;
    if (selDrafts.length) {
        const lbl = optsRow.createEl("label");
        const chk = lbl.createEl("input", { attr: { type: "checkbox" } });
        chk.checked = true;
        chk.onchange = () => { clearSrc = chk.checked; };
        lbl.appendText(" " + t("mergeClearSrc"));
    }
    if (basket.length) {
        const lbl = optsRow.createEl("label");
        const chk = lbl.createEl("input", { attr: { type: "checkbox" } });
        chk.onchange = () => { retireCards = chk.checked; };
        lbl.appendText(" " + t("mergeRetireCards"));
    }

    const commitRow = box.createDiv({ cls: "cw-actions" });
    const saveBtn = commitRow.createEl("button", { text: t("harvestSave") });
    const promBtn = commitRow.createEl("button", { text: t("harvestPromoteNow"), cls: "mod-cta" });
    const runCommit = async (direct, btn) => {
        if (saveBtn.disabled || promBtn.disabled) return;
        saveBtn.disabled = true; promBtn.disabled = true;
        const rect = btn.getBoundingClientRect();
        try {
            const undos = [], key = parseCwMeta(ta.value).key || deltaKey(`merge\n${ta.value}`);
            const res = direct
                ? await promoteBlockDirect(p, ta.value, { key, todayIso })
                : await saveInboxDraft(p, ta.value, { dateIso: todayIso, key });
            if (!res.ok) { new Notice(t(res.reason, { p: res.targetPath || "" })); return; }
            undos.push(res.undo);
            if (clearSrc && selDrafts.length) {
                const dr = await dismissMany(p, selDrafts, todayIso);
                if (dr.ok && dr.undo) undos.push(dr.undo);
            }
            if (retireCards && basket.length) {
                const sorted = [...basket].sort((a, b) => a.file.path.localeCompare(b.file.path) || b.line - a.line);
                for (const c of sorted) {
                    const ur = await p.poolService.uncard(c);
                    if (ur.ok) {
                        undos.push(ur.undo);
                        const rr = await logRetiredCard(p, c, { tag: "merged", todayIso });
                        if (rr.undo) undos.push(rr.undo);
                    }
                }
            }
            p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", 1));
            for (const v of p.views()) v.updateGoal();
            playTriageFx(view, rect, direct ? "promote" : "draft");
            view._mergeCards = []; view._mergeDraftIds?.clear(); view._mergePreview = ""; view._mergeMode = false;
            undoNotice(t("mergeDoneMsg"), async () => {
                let ok = true;
                for (const fn of [...undos].reverse()) if (!(await fn())) ok = false;
                if (ok) { p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", -undos.length)); for (const v of p.views()) v.updateGoal(); }
                view.render();
                return ok;
            });
            view.render();
        } finally {
            if (saveBtn.isConnected) saveBtn.disabled = false;
            if (promBtn.isConnected) promBtn.disabled = false;
        }
    };
    saveBtn.onclick = () => runCommit(false, saveBtn);
    promBtn.onclick = () => runCommit(true, promBtn);
    bindDraftKeys(ta, {
        onSubmit: () => promBtn.click(),
        onCancel: () => { view._mergeMode = false; view._mergeDraftIds?.clear(); view._mergePreview = ""; view.render(); },
    });
}
