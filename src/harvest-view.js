import { Notice } from "obsidian";
import { setCwCool, shiftIsoDay } from "./card-meta.js";
import { buildBatchDeltaPrompt, buildTemplateDraft } from "./delta.js";
import { recordDayCount } from "./gamify.js";
import { playTriageFx } from "./gamify-ui.js";
import {
    dismissCandidate,
    enableDefaultInbox,
    generateDraftWithLlm,
    harvestDelta,
    saveInboxDraft,
    saveTutorCandidate,
} from "./harvest.js";
import { promoteBlockDirect } from "./inbox.js";
import { renderPasteExtractBox } from "./inbox-tools.js";
import { lang, t } from "./i18n.js";
import { allCards } from "./pool.js";
import { openWildLapseTutor } from "./tutor-chat.js";
import { hasTutorCredentials } from "./tutor-llm.js";
import { bindDraftKeys, copyTutorPrompt, exitTriageRow, formatSrcLabel, getTutorDelegator, openMetaSrc, undoNotice } from "./ui-shared.js";
import { trimSlashes } from "./utils.js";

const REASON_KEY = {
    btw: "reasonBtw", alpha: "reasonAlpha", concept: "reasonConcept", confuse: "reasonConfuse",
    contrast: "reasonContrast", hypothesis: "reasonHypothesis", belief: "reasonBelief", taste: "reasonTaste",
    custom: "reasonCustom", digest: "reasonDigest", termFix: "reasonTermFix", verify: "reasonVerify",
    qMark: "reasonQMark", userAns: "reasonUserAns", refuted: "reasonRefuted", dream: "reasonDream",
};

const reasonText = (r) => (REASON_KEY[r] ? t(REASON_KEY[r]) : r);
const CT_OPTS = ["#ct/term", "#ct/contrast", "#ct/correction", "#ct/check"];

export function renderInboxSetupCard(view, sec) {
    const p = view.plugin, box = sec.createDiv({ cls: "cw-card cw-harvest" });
    box.createDiv({ cls: "cw-text", text: t("inboxSetupMsg") });
    const acts = box.createDiv({ cls: "cw-actions" });
    acts.createEl("button", { text: t("inboxSetupBtn"), cls: "mod-cta" }).onclick = async () => {
        await enableDefaultInbox(p, lang());
        view.showInboxSetup = false;
        p.local.walkMode = "inbox";
        p.saveLocal();
        new Notice(t("inboxSetupDone"));
        await runHarvestNow(view, view.harvestDays || 1);
    };
}

export async function runHarvestNow(view, days = view.harvestDays || 1) {
    const p = view.plugin, seq = (view._harvestSeq = (view._harvestSeq || 0) + 1);
    view.harvestDays = days;
    view.harvestBusy = true;
    view.harvestOpen = true;
    view.render();
    try {
        const res = await harvestDelta(p, { days });
        if (seq !== view._harvestSeq) return;
        view.harvestState = res;
    } catch (e) {
        if (seq === view._harvestSeq) new Notice(t("notRecorded", { e: e?.message || e }));
    } finally {
        if (seq === view._harvestSeq) {
            view.harvestBusy = false;
            if (view.contentEl?.isConnected) view.render();
        }
    }
}

function renderDraftEditor(view, row, cand, todayIso, onSaved) {
    row.querySelector(".cw-draft-ed")?.remove();
    const p = view.plugin, ed = row.createDiv({ cls: "cw-draft-ed" });
    let style = "card", typeTag = cand.suggestedType || "#ct/term", coolIso = todayIso, pendingResetStyle = "";
    const reasonLabel = (cand.reasons || []).slice(0, 2).map(reasonText).join(" · ");
    const makeDraft = () => buildTemplateDraft(cand, { coolIso, style, typeTag, reasonLabel });

    const top = ed.createDiv({ cls: "cw-draft-bar" });
    const mkSeg = (parent) => parent.createSpan({ cls: "cw-harvest-days cw-seg" });
    const mkBtn = (seg, label, active, onClick) => {
        const b = seg.createEl("button", { text: label, cls: active ? "is-active" : "" });
        b.onclick = onClick;
        return b;
    };
    const ta = ed.createEl("textarea", { attr: { rows: 4 } });
    let lastAuto = makeDraft();
    ta.value = lastAuto;

    const patchLine1 = (fn) => {
        const lines = ta.value.split(/\r?\n/);
        lines[0] = fn(lines[0] || "");
        ta.value = lines.join("\n");
    };
    const applyCool = (nextCool) => {
        coolIso = nextCool;
        pendingResetStyle = "";
        if (ta.value === lastAuto) ta.value = lastAuto = makeDraft();
        else patchLine1((l) => setCwCool(l, nextCool));
        refreshControls();
    };
    const applyType = (nextType) => {
        typeTag = nextType;
        pendingResetStyle = "";
        if (ta.value === lastAuto) { ta.value = lastAuto = makeDraft(); return; }
        patchLine1((l) => (/(^|\s)#ct\/[a-z0-9-]+/i.test(l)
            ? l.replace(/((?:^|\s))#ct\/[a-z0-9-]+/i, `$1${nextType}`)
            : l.replace(/(\s+(?:#card\b|<!--\s*cw:|\^[\w-]+)|$)/i, ` ${nextType}$1`)));
    };
    const switchStyle = (nextStyle) => {
        if (nextStyle === style) return;
        if (ta.value === lastAuto || pendingResetStyle === nextStyle) {
            style = nextStyle;
            pendingResetStyle = "";
            ta.value = lastAuto = makeDraft();
            refreshControls();
            return;
        }
        pendingResetStyle = nextStyle;
        new Notice(t("harvestConfirmReset"));
    };

    const refreshControls = () => {
        top.empty();
        const styleSeg = mkSeg(top);
        mkBtn(styleSeg, t("harvestStyleQa"), style === "card", () => switchStyle("card"));
        mkBtn(styleSeg, t("harvestStyleCloze"), style === "cloze", () => switchStyle("cloze"));
        const sel = top.createEl("select", { cls: "cw-ct-sel" });
        for (const ct of CT_OPTS) {
            const opt = sel.createEl("option", { text: ct, attr: { value: ct } });
            if (ct === typeTag) opt.selected = true;
        }
        sel.onchange = () => applyType(sel.value);
        const coolSeg = mkSeg(top);
        mkBtn(coolSeg, t("harvestCoolNow"), coolIso === todayIso, () => applyCool(todayIso));
        mkBtn(coolSeg, t("harvestCool1d"), coolIso !== todayIso, () => applyCool(shiftIsoDay(todayIso, 1)));
    };
    refreshControls();

    const acts = ed.createDiv({ cls: "cw-actions" });
    if (hasTutorCredentials(p.settings)) {
        const aiBtn = acts.createEl("button", { text: t("harvestAiGen"), cls: "cw-btn-quiet" });
        aiBtn.onclick = async () => {
            aiBtn.disabled = true; aiBtn.setText(t("harvestAiBusy"));
            try {
                ta.value = await generateDraftWithLlm(p, cand, { langCode: lang(), coolIso, reasonLabel });
                pendingResetStyle = "";
            } catch (e) { new Notice(t("tutorErr", { e: e?.message || e })); }
            finally { if (aiBtn.isConnected) { aiBtn.disabled = false; aiBtn.setText(t("harvestAiGen")); } }
        };
    }
    const saveBtn = acts.createEl("button", { text: t("harvestSave"), cls: "mod-cta" });
    const promBtn = acts.createEl("button", { text: t("harvestPromoteNow") });
    const setBusy = (busy) => {
        if (saveBtn.isConnected) saveBtn.disabled = busy;
        if (promBtn.isConnected) promBtn.disabled = busy;
    };
    const commit = async (btnEl, fxKind, fn, fmtMsg) => {
        setBusy(true);
        const rect = btnEl.getBoundingClientRect();
        try {
            const res = await fn();
            if (!res.ok) { new Notice(t(res.reason, { p: res.targetPath || "" })); return; }
            p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", 1));
            for (const v of p.views()) v.updateGoal();
            playTriageFx(view, rect, fxKind);
            onSaved();
            undoNotice(fmtMsg(res), async () => {
                const ok = await res.undo();
                if (ok) {
                    p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", -1));
                    for (const v of p.views()) v.updateGoal();
                    if (view.harvestState?.candidates && !view.harvestState.candidates.includes(cand)) view.harvestState.candidates.unshift(cand);
                }
                view.render();
                return ok;
            });
            exitTriageRow(view, row);
        } finally { setBusy(false); }
    };
    saveBtn.onclick = () => commit(saveBtn, "draft", () => saveInboxDraft(p, ta.value, { dateIso: todayIso, key: cand.key }), (r) => t("harvestSaved", { p: r.path }));
    promBtn.onclick = () => commit(promBtn, "promote", () => promoteBlockDirect(p, ta.value, { key: cand.key, src: cand.src, todayIso }), (r) => t("promotedTo", { p: r.targetPath }));
    bindDraftKeys(ta, { onSubmit: () => saveBtn.click(), onCancel: () => { ed.remove(); view.select(row); } });
    ta.focus();
}

function renderCandidateRow(view, wrap, cand, todayIso) {
    const p = view.plugin, row = wrap.createDiv({ cls: "cw-harvest-item" + (cand.isBtw ? " is-btw" : "") });
    row.addEventListener("mousedown", () => view.select(row));
    const meta = row.createDiv({ cls: "cw-triage-meta" });
    if (cand.isBtw) meta.createSpan({ cls: "cw-btw-badge", text: "BTW" });
    if (cand.alphaHits > 0) meta.createSpan({ cls: "cw-alpha-chip", text: t("reasonAlpha") });
    meta.createSpan({ cls: "cw-score-chip", text: `${cand.tier} · ${cand.score}` });
    if (cand.suggestedType) meta.createSpan({ cls: "cw-type-badge", text: cand.suggestedType });
    const srcName = cand.source.replace(/^transcript:/, "");
    const reasonParts = (cand.reasons || []).filter((x) => x !== "btw" && x !== "alpha").slice(0, 2).map(reasonText);
    meta.createSpan({ cls: "cw-meta-sep", text: [srcName, ...reasonParts].filter(Boolean).join(" · ") });
    if (cand.hasCard && cand.existingCardRef) {
        const refBtn = meta.createEl("button", {
            cls: "cw-src-link is-dup is-lapse",
            text: t("harvestHasCard", { r: formatSrcLabel(cand.existingCardRef) }),
            attr: { "aria-label": cand.existingCardRef, title: cand.existingCardRef },
        });
        refBtn.onclick = (evt) => { evt.stopPropagation(); openMetaSrc(view.app, cand.existingCardRef, null, 0, evt); };
    }

    row.createDiv({ cls: "cw-text", text: cand.text });
    if (cand.parentTitle || (cand.isBtw && cand.parentSid)) {
        const label = t("harvestParentTask", { t: cand.parentTitle || cand.parentSid.slice(0, 8) });
        if (cand.parentSid) {
            const client = String(cand.src || "").split(":")[0] || cand.source.replace(/^transcript:/, "").replace(/^antigravity$/, "agy");
            const parentSrc = `${client}:${cand.parentSid}`;
            const pBtn = row.createEl("button", { cls: "cw-harvest-parent", text: label, attr: { title: parentSrc } });
            pBtn.onclick = (evt) => { evt.stopPropagation(); openMetaSrc(view.app, parentSrc, null, 0, evt); };
        } else {
            row.createDiv({ cls: "cw-hint", text: label });
        }
    }
    if (cand.prevAsk) row.createDiv({ cls: "cw-hint", text: t("harvestPrevQ", { q: cand.prevAsk }) });
    if (cand.answer) {
        const det = row.createEl("details", { cls: "cw-harvest-ans" });
        det.createEl("summary", { text: t("harvestAnsPreview") });
        det.createDiv({ cls: "cw-harvest-ans-body", text: cand.answer });
    } else if (cand.isBtw && cand.btwOrigin === "claude-history") {
        row.createDiv({ cls: "cw-hint", text: t("harvestNoBtwAns") });
    }

    const dropCand = () => {
        if (!view.harvestState?.candidates) return -1;
        const idx = view.harvestState.candidates.indexOf(cand);
        if (idx >= 0) view.harvestState.candidates.splice(idx, 1);
        return idx;
    };
    const restoreCand = (idx) => {
        if (!view.harvestState?.candidates || view.harvestState.candidates.includes(cand)) return;
        view.harvestState.candidates.splice(Math.max(0, idx), 0, cand);
    };
    const exitRow = () => exitTriageRow(view, row);

    const acts = row.createDiv({ cls: "cw-actions" });
    const reasonLabel = (cand.reasons || []).slice(0, 2).map(reasonText).join(" · ");
    const findHit = async () => allCards(await p.poolService.walk()).find((x) => `${x.file.path}#L${x.line + 1}` === cand.existingCardRef) || null;
    const runQuickCommit = async (btn, fxKind, fn, fmtMsg) => {
        if (btn.disabled) return;
        btn.disabled = true;
        const rect = btn.getBoundingClientRect();
        try {
            const draft = buildTemplateDraft(cand, { coolIso: todayIso, style: "card", typeTag: cand.suggestedType, reasonLabel });
            const res = await fn(draft);
            if (!res.ok) { new Notice(t(res.reason, { p: res.targetPath || "" })); return; }
            const idx = dropCand();
            p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", 1));
            for (const v of p.views()) v.updateGoal();
            playTriageFx(view, rect, fxKind);
            undoNotice(fmtMsg(res), async () => {
                const ok = await res.undo();
                if (ok) {
                    p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", -1));
                    for (const v of p.views()) v.updateGoal();
                    restoreCand(idx);
                }
                view.render();
                return ok;
            });
            exitRow();
        } finally { if (btn.isConnected) btn.disabled = false; }
    };

    if (cand.hasCard && cand.existingCardRef) {
        const revBtn = acts.createEl("button", { text: t("harvestRevisitTutor"), cls: "mod-cta", attr: { "data-action": "promote" } });
        revBtn.onclick = async () => openWildLapseTutor(view, row, cand, await findHit());
        if (p.scheduler.isLocal()) {
            const nb = acts.createEl("button", { text: t("nudgeDueBtn"), attr: { "data-action": "defer" } });
            nb.onclick = async () => {
                const hit = await findHit();
                if (!hit) { new Notice(t("lapseCardMissing")); return; }
                const res = await p.scheduler.nudgeNoteDue(hit);
                if (!res.ok) { new Notice(t("nudgeAlreadyDue")); return; }
                undoNotice(t("nudgedDueMsg"), async () => { const ok = await res.undo(); view.render(); return ok; });
            };
        }
    } else {
        const qBtn = acts.createEl("button", { text: t("harvestQuickInbox"), cls: "mod-cta", attr: { "data-action": "promote" } });
        qBtn.onclick = () => runQuickCommit(qBtn, "draft", (d) => saveInboxDraft(p, d, { dateIso: todayIso, key: cand.key }), (r) => t("harvestSaved", { p: r.path }));
        if (cand.answer) {
            const pBtn = acts.createEl("button", { text: t("harvestPromoteNow"), attr: { "data-action": "promoteNow" } });
            pBtn.onclick = () => runQuickCommit(pBtn, "promote", (d) => promoteBlockDirect(p, d, { key: cand.key, src: cand.src, todayIso }), (r) => t("promotedTo", { p: r.targetPath }));
        }
    }
    acts.createEl("button", { text: t("harvestDraft"), cls: "cw-btn-quiet", attr: { "data-action": "edit" } }).onclick = () => {
        if (row.querySelector(".cw-draft-ed")) { row.querySelector(".cw-draft-ed").remove(); return; }
        renderDraftEditor(view, row, cand, todayIso, () => dropCand());
    };
    const tutorBtn = acts.createEl("button", { text: t("toTutor"), attr: { "data-action": "tutor" } });
    tutorBtn.onclick = async () => {
        tutorBtn.disabled = true;
        const rect = tutorBtn.getBoundingClientRect();
        try {
            const rLabel = cand.hasCard ? [t("wildLapseReason"), reasonLabel].filter(Boolean).join(" · ") : reasonLabel;
            const cSend = cand.hasCard && cand.existingCardRef ? { ...cand, src: cand.existingCardRef } : cand;
            const res = await saveTutorCandidate(p, cSend, todayIso, rLabel);
            if (!res.ok) { new Notice(t(res.reason)); return; }
            const idx = dropCand();
            p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", 1));
            for (const v of p.views()) v.updateGoal();
            playTriageFx(view, rect, "draft");
            undoNotice(t("movedTutorMsg"), async () => {
                const ok = await res.undo();
                if (ok) { p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", -1)); for (const v of p.views()) v.updateGoal(); restoreCand(idx); }
                view.render();
                return ok;
            });
            exitRow();
        } finally { if (tutorBtn.isConnected) tutorBtn.disabled = false; }
    };
    const disBtn = acts.createEl("button", { text: t("dismiss"), cls: "cw-btn-quiet", attr: { "data-action": "dismiss" } });
    disBtn.onclick = async () => {
        disBtn.disabled = true;
        const rect = disBtn.getBoundingClientRect();
        try {
            const res = await dismissCandidate(p, cand, todayIso);
            if (!res.ok) { new Notice(t(res.reason)); return; }
            const idx = dropCand();
            p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", 1));
            for (const v of p.views()) v.updateGoal();
            playTriageFx(view, rect, "dismiss");
            undoNotice(t("harvestDismissed"), async () => {
                const ok = await res.undo();
                if (ok) { p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", -1)); for (const v of p.views()) v.updateGoal(); restoreCand(idx); }
                view.render();
                return ok;
            });
            exitRow();
        } finally { if (disBtn.isConnected) disBtn.disabled = false; }
    };
    if (cand.src) {
        const srcBtn = acts.createEl("button", {
            cls: "cw-src-link cw-src-tail",
            text: formatSrcLabel(cand.src),
            attr: { "aria-label": cand.src, title: cand.src },
        });
        srcBtn.onclick = (evt) => { evt.stopPropagation(); openMetaSrc(view.app, cand.src, null, 0, evt); };
    }
}

async function findDelegateAnchor(view, inboxDir, todayIso) {
    const p = view.plugin, vault = view.app.vault, files = vault.getMarkdownFiles();
    const jp = p.tracker?.journalPath?.(Date.now());
    const todayJournal = (jp && vault.getAbstractFileByPath(jp)) || files.find((f) => p.poolService.journalDate(f)?.format("YYYY-MM-DD") === todayIso);
    const inboxFiles = inboxDir ? files.filter((f) => f.path.startsWith(inboxDir + "/") && !f.basename.startsWith("_")).sort((a, b) => b.path.localeCompare(a.path)) : [];
    for (const f of [todayJournal, ...inboxFiles].filter(Boolean)) {
        const lines = (await vault.cachedRead(f)).split(/\r?\n/);
        const line = lines.findIndex((l) => /^\s*(?:[-*+]|\d+[.)])\s+/.test(l));
        if (line >= 0) return { file: f, line };
    }
    return null;
}

export function renderHarvestPanel(view, sec, todayIso) {
    const p = view.plugin, days = view.harvestDays || 1, box = sec.createDiv({ cls: "cw-card cw-harvest" });
    const bar = box.createDiv({ cls: "cw-harvest-bar" });
    bar.createSpan({ cls: "cw-harvest-title", text: t("harvestTitle") });
    const dGroup = bar.createSpan({ cls: "cw-harvest-days" });
    for (const d of [1, 3, 7]) {
        const b = dGroup.createEl("button", { text: `${d}d`, cls: "cw-btn-quiet" + (days === d ? " is-active" : "") });
        b.onclick = () => { view.harvestDays = d; runHarvestNow(view, d); };
    }
    const scanBtn = bar.createEl("button", { text: view.harvestBusy ? t("harvestScanning") : t("harvestScan"), cls: "mod-cta" });
    scanBtn.disabled = !!view.harvestBusy;
    scanBtn.onclick = () => runHarvestNow(view, view.harvestDays || 1);
    const pasteBtn = bar.createEl("button", { text: t("pasteChatBtn"), cls: "cw-btn-quiet" + (view._pasteOpen ? " is-active" : "") });
    pasteBtn.onclick = () => { view._pasteOpen = !view._pasteOpen; view.render(); };

    const st = view.harvestState;
    if (st && st.candidates?.length) {
        const open = view.harvestOpen !== false;
        bar.createEl("button", { text: open ? t("harvestHide") : t("harvestExpand"), cls: "cw-btn-quiet" }).onclick = () => {
            view.harvestOpen = !open;
            view.render();
        };
    }
    if (view._pasteOpen) renderPasteExtractBox(view, box, todayIso);
    if (!st) return;

    const cands = st.candidates || [];
    const srcLabel = st.usedAgentDeck ? t("harvestSrcDeck") : (st.usedBtwFeed ? t("harvestSrcFeed") : t("harvestSrcLocal"));
    const btwCount = cands.filter((c) => c.isBtw).length;
    const sub = box.createDiv({ cls: "cw-harvest-sub" });
    sub.createSpan({ cls: "cw-hint", text: cands.length ? t("harvestStats", { n: cands.length, b: btwCount, src: srcLabel }) : t("harvestEmpty") });
    if (!cands.length || view.harvestOpen === false) return;

    const batchBar = sub.createSpan({ cls: "cw-harvest-batch" });
    const inboxDir = trimSlashes(p.settings.inboxFolder || "") || "Card Inbox";
    const batchPrompt = buildBatchDeltaPrompt(cands, { langCode: lang(), todayIso, coolIso: shiftIsoDay(todayIso, 1), inboxFolder: inboxDir });
    batchBar.createEl("button", { text: t("harvestBatchPrompt"), cls: "cw-btn-quiet" }).onclick = () => copyTutorPrompt(batchPrompt);
    const delegate = getTutorDelegator(p);
    if (delegate) {
        const delBtn = batchBar.createEl("button", { text: t("harvestBatchDelegate"), cls: "cw-btn-quiet" });
        delBtn.onclick = async () => {
            delBtn.disabled = true;
            try {
                const anchor = await findDelegateAnchor(view, inboxDir, todayIso);
                if (!anchor) { await copyTutorPrompt(batchPrompt); return; }
                const out = await delegate({ file: anchor.file, line: anchor.line, newSession: true, promptSuffix: batchPrompt, explicitVault: true });
                if (out === false) throw new Error("dispatch cancelled");
                new Notice(t("tutorDispatched"));
            } catch (e) {
                await copyTutorPrompt(batchPrompt);
                new Notice(t("tutorDispatchFallback", { e: e?.message || e }));
            } finally { if (delBtn.isConnected) delBtn.disabled = false; }
        };
    }

    const list = box.createDiv({ cls: "cw-harvest-list" });
    for (const cand of cands) renderCandidateRow(view, list, cand, todayIso);
}
