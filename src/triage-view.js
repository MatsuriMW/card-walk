import { MarkdownRenderer, Menu, Notice } from "obsidian";
import { INBOX_BADGE_CAP, INBOX_STALE_DAYS, PACING_TTL_MS } from "./constants.js";
import { diffIsoDays, formatTutorPrompt, parseSrcRef } from "./card-meta.js";
import { cardMd } from "./card-text.js";
import { openAt } from "./dom.js";
import { t } from "./i18n.js";
import { deferDraft, dismissDraft, dismissMany, keepPlainDraft, moveDraftToTutor, promoteDraft, toggleTutorDone } from "./inbox.js";
import { allCards } from "./pool.js";

export async function copyTutorPrompt(text) {
    try {
        await window.navigator?.clipboard?.writeText(text);
        new Notice(t("tutorCopied"));
    } catch (e) {
        new Notice(t("tutorCopyFail", { e: e?.message || e }));
    }
}

export function getTutorDelegator(plugin) {
    const ad = !plugin.mobile && plugin.app.plugins?.plugins?.["agent-deck"];
    return typeof ad?.api?.delegate === "function" ? ad.api.delegate : null;
}

export async function dispatchToTutor(view, item, promptText) {
    const delegate = getTutorDelegator(view.plugin);
    if (!delegate) { await copyTutorPrompt(promptText); return; }
    try {
        await delegate({ file: item.file, line: item.line, newSession: true, promptSuffix: promptText, explicitVault: true });
        new Notice(t("tutorDispatched"));
    } catch (e) {
        try { await window.navigator?.clipboard?.writeText(promptText); } catch { /* 剪贴板兜底失败不覆盖原错误 */ }
        new Notice(t("tutorDispatchFallback", { e: e?.message || e }));
    }
}

export function buildCardTutorPrompt(it, reason) {
    const ctx = (it.ctx || []).map((x) => x.text).join(" › ");
    const pathLoc = `${it.file.path}#L${it.line + 1}`;
    return formatTutorPrompt(t("tutorPrompt"), {
        typeOrTutor: it.type || (it.kind === "card" ? t("kCard") : t("kCloze")),
        contextOrSrc: ctx ? `${pathLoc} (${ctx})` : pathLoc,
        text: cardMd(it.text),
        reason: reason || t("tutorManual"),
    });
}

export async function openMetaSrc(app, src, fallbackFile, fallbackLine = 0, evt = null) {
    const ref = parseSrcRef(src);
    if (!ref) {
        if (fallbackFile) await openAt(app, fallbackFile, fallbackLine, evt);
        return;
    }
    if (ref.kind === "session") {
        try { await window.navigator?.clipboard?.writeText(ref.raw); } catch { /* 剪贴板不可用时照样提示 */ }
        new Notice(t("srcCopied", { s: ref.raw }));
        return;
    }
    const f = app.vault.getAbstractFileByPath(ref.path);
    if (!f) {
        new Notice(t("srcMissing", { s: ref.path }));
        return;
    }
    let line = ref.line ?? 0;
    if (ref.blockId) {
        const hit = app.metadataCache.getFileCache(f)?.blocks?.[ref.blockId]?.position?.start?.line;
        if (hit != null) line = hit;
        else new Notice(t("srcFallback"));
    }
    await openAt(app, f, line, evt);
}

function undoNotice(msg, undoFn) {
    if (!undoFn) { new Notice(msg); return; }
    new Notice(createFragment((f) => {
        f.appendText(msg);
        f.createEl("button", { text: t("undo") }).onclick = async () => new Notice(t((await undoFn()) ? "undone" : "cantUndo"));
    }), 10000);
}

export function renderLeechBar(view, cardEl, st, onUncard) {
    cardEl.querySelector(".cw-leech")?.remove();
    const p = view.plugin, lt = Math.max(0, Number(p.settings.leechThreshold) || 0);
    const lapses = Number(st.card?.lapses) || 0;
    if (!st.revealed || st.answered || !lt || lapses < lt) return;
    const bar = cardEl.createDiv({ cls: "cw-leech" });
    bar.createSpan({ cls: "cw-leech-msg", text: t("leechMsg", { n: lapses }) });
    const btns = bar.createSpan({ cls: "cw-leech-btns" });
    btns.createEl("button", { text: t("copyTutor") }).onclick = (evt) => {
        evt.stopPropagation();
        copyTutorPrompt(buildCardTutorPrompt(st.it, t("leechMsg", { n: lapses })));
    };
    if (getTutorDelegator(p)) {
        btns.createEl("button", { text: t("dispatchTutor") }).onclick = (evt) => {
            evt.stopPropagation();
            dispatchToTutor(view, st.it, buildCardTutorPrompt(st.it, t("leechMsg", { n: lapses })));
        };
    }
    if (!p.mobile && st.card?.cardId) {
        btns.createEl("button", { text: t("suspendOne") }).onclick = async (evt) => {
            evt.stopPropagation();
            try {
                const res = await p.ankiClient.suspendCard(st.card.cardId);
                p.sync.snapSoon();
                undoNotice(t("suspendedOne"), res.undo);
                st.done?.();
            } catch (e) { new Notice(t("notRecorded", { e: e.message || e })); }
        };
    }
    btns.createEl("button", { text: t("uncardShort") }).onclick = (evt) => { evt.stopPropagation(); onUncard(); };
}

function renderSrcLink(view, wrap, item) {
    const src = item.meta?.src;
    if (!src) return;
    const a = wrap.createEl("button", { cls: "cw-src-link", text: src });
    a.onclick = (evt) => { evt.stopPropagation(); openMetaSrc(view.app, src, item.file, item.line, evt); };
}

function renderInboxCard(view, box, d, todayIso) {
    const p = view.plugin, card = box.createDiv({ cls: "cw-card cw-triage-card" });
    const meta = card.createDiv({ cls: "cw-triage-meta" });
    meta.createSpan({ text: `${d.file.basename} · ${t("draftStats", { c: d.cardCount, b: d.blankCount })}` });
    if (d.type) meta.createSpan({ cls: "cw-type-badge", text: d.type });
    if (!d.hasLink) meta.createSpan({ cls: "cw-muted-tag", text: t("noLinkTag") });
    if (d.meta?.reason) meta.createSpan({ cls: "cw-muted-tag", text: d.meta.reason });

    const body = card.createDiv({ cls: "cw-text cw-md markdown-rendered" });
    MarkdownRenderer.render(view.app, cardMd(d.text), body, d.file.path, view);
    renderSrcLink(view, card, d);

    const actions = card.createDiv({ cls: "cw-actions cw-triage-actions" });
    actions.createEl("button", { text: t("promote"), cls: "mod-cta" }).onclick = async () => {
        const res = await promoteDraft(p, d);
        if (!res.ok) { new Notice(t(res.reason, { p: res.targetPath || "" })); return; }
        undoNotice(t("promotedTo", { p: res.targetPath }), async () => { const ok = await res.undo(); view.render(); return ok; });
        view.render();
    };
    actions.createEl("button", { text: t("dismiss") }).onclick = async () => {
        const res = await dismissDraft(p, d, todayIso);
        if (!res.ok) { new Notice(t(res.reason)); return; }
        undoNotice(t("dismissedMsg"), async () => { const ok = await res.undo(); view.render(); return ok; });
        view.render();
    };
    actions.createEl("button", { text: t("toTutor") }).onclick = async () => {
        const res = await moveDraftToTutor(p, d);
        if (!res.ok) { new Notice(t(res.reason)); return; }
        undoNotice(t("movedTutorMsg"), async () => { const ok = await res.undo(); view.render(); return ok; });
        view.render();
    };
    actions.createEl("button", { text: t("defer1d"), cls: "cw-btn-quiet" }).onclick = async () => {
        const res = await deferDraft(p, d, todayIso);
        if (!res.ok) { new Notice(t(res.reason)); return; }
        new Notice(t("deferredTo", { d: res.cool }));
        view.render();
    };
    card.addEventListener("contextmenu", (evt) => {
        evt.preventDefault(); evt.stopPropagation();
        const menu = new Menu();
        menu.addItem((i) => i.setTitle(t("keepPlain")).setIcon("eraser").onClick(async () => {
            const res = await keepPlainDraft(p, d);
            if (!res.ok) { new Notice(t(res.reason)); return; }
            undoNotice(t("keptPlainMsg"), async () => { const ok = await res.undo(); view.render(); return ok; });
            view.render();
        }));
        menu.addItem((i) => i.setTitle(t("openSrc")).setIcon("file-text").onClick(() => openMetaSrc(view.app, d.meta?.src, d.file, d.line)));
        menu.showAtMouseEvent(evt);
    });
}

export function renderInboxTab(view, sec, pool, todayIso) {
    const drafts = pool.inbox || [];
    if (!drafts.length) { sec.createDiv({ cls: "cw-hint", text: t("inboxEmpty") }); return; }
    const ready = [], cooling = [], stale = [];
    for (const d of drafts) {
        const cool = d.meta?.cool || "";
        const age = diffIsoDays(d.dateIso, todayIso);
        if (cool && cool > todayIso) cooling.push(d);
        else if (age > INBOX_STALE_DAYS) stale.push(d);
        else ready.push(d);
    }
    for (const d of ready) renderInboxCard(view, sec, d, todayIso);
    if (cooling.length) {
        const det = sec.createEl("details", { cls: "cw-triage-details" });
        det.createEl("summary", { text: t("coolingH", { n: cooling.length }) });
        for (const d of cooling) {
            const row = det.createDiv({ cls: "cw-tutor-row" });
            row.createSpan({ text: `${d.file.basename} · ${t("coolUntil", { d: d.meta.cool })}` });
            row.createSpan({ cls: "cw-hint", text: cardMd(d.text).split("\n")[0].slice(0, 60) });
        }
    }
    if (stale.length) {
        const det = sec.createEl("details", { cls: "cw-triage-details" });
        const sum = det.createEl("summary");
        sum.createSpan({ text: t("staleH", { n: stale.length }) });
        const btn = sum.createEl("button", { text: t("dismissAllStale"), cls: "cw-btn-quiet" });
        btn.onclick = async (evt) => {
            evt.preventDefault(); evt.stopPropagation();
            const res = await dismissMany(view.plugin, stale, todayIso);
            if (!res.ok) return;
            undoNotice(t("dismissedManyMsg", { n: res.count }), async () => { const ok = await res.undo(); view.render(); return ok; });
            view.render();
        };
        for (const d of stale) renderInboxCard(view, det, d, todayIso);
    }
}

export function renderTutorTab(view, sec, pool) {
    const items = pool.tutor || [];
    if (!items.length) { sec.createDiv({ cls: "cw-hint", text: t("tutorEmpty") }); return; }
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
        actions.createEl("button", { text: t("copyTutor") }).onclick = () => copyTutorPrompt(prompt);
        if (getTutorDelegator(view.plugin)) {
            actions.createEl("button", { text: t("dispatchTutor") }).onclick = () => dispatchToTutor(view, it, prompt);
        }
        actions.createEl("button", { text: t("tutorDone") }).onclick = async () => {
            const res = await toggleTutorDone(view.plugin, it);
            if (!res.ok) { new Notice(t(res.reason)); return; }
            undoNotice(t("tutorDoneMsg"), async () => { const ok = await res.undo(); view.render(); return ok; });
            view.render();
        };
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
    const cached = p.ankiClient.pacingCache;
    const fresh = cached && Date.now() - cached.at < PACING_TTL_MS;
    const nids = fresh ? null : new Set(allCards(pool).map((it) => p.ankiClient.nidOf(it)).filter(Boolean));
    p.ankiClient.recentAddedCount(nids).then((cnt) => {
        if (stale() || !slot.isConnected || cnt == null) return;
        const goal = p.tracker.goalTarget();
        if ((cnt / 14) * 8 > goal) slot.createDiv({ cls: "cw-pacing-hint", text: t("pacingHint", { c: cnt, g: goal }) });
    });
}

export function renderTypeChips(view, sec, { typeRules, typeFilter, pool, since, subj, canDraw }) {
    if (!typeRules.length) return;
    const p = view.plugin, row = sec.createDiv({ cls: "cw-subjects cw-types" });
    const list = allCards(pool).filter((it) => !it.lang && it.at >= since && (!subj || p.subjects.of(it) === subj) && canDraw(it));
    const counts = {};
    for (const it of list) if (it.type) counts[it.type] = (counts[it.type] || 0) + 1;
    const add = (val, label, k) => {
        const b = row.createEl("button", { cls: "cw-subject" + (typeFilter === val ? " is-active" : "") });
        b.createSpan({ text: label }); b.createSpan({ cls: "cw-subject-n", text: String(k) });
        b.onclick = () => { p.local.walkType = val; p.saveLocal(); view.render(); };
    };
    add("", t("all"), list.length);
    for (const r of typeRules) {
        const k = counts[r.name] || 0;
        if (k || typeFilter === r.name) add(r.name, r.name, k);
    }
}

export function renderSubjectChips(view, sec, { subs, mode, paused, pool, since, canDraw }) {
    const p = view.plugin, row = sec.createDiv({ cls: "cw-subjects" });
    const inRange = allCards(pool).filter((it) => !it.lang && it.at >= since && canDraw(it));
    const count = {};
    let activeTotal = 0;
    for (const it of inRange) {
        const k = p.subjects.of(it);
        count[k] = (count[k] || 0) + 1;
        if (!paused.has(k)) activeTotal++;
    }
    const chips = [["main", t("all"), activeTotal, false], ...subs.map((x) => ["s:" + x.name, x.name, count[x.name] || 0, paused.has(x.name)]), ["s:" + t("other"), t("other"), count[t("other")] || 0, paused.has(t("other"))]];
    for (const [m, label, k, isPaused] of chips) {
        if (m !== "main" && !k && m !== mode) continue;
        const b = row.createEl("button", { cls: "cw-subject" + (m === mode ? " is-active" : "") + (isPaused ? " is-paused" : "") });
        b.createSpan({ text: isPaused ? `⏸ ${label}` : label });
        b.createSpan({ cls: "cw-subject-n", text: String(k) });
        b.onclick = async () => { p.local.walkMode = m; p.saveLocal(); view.render(); };
    }
}

export function showWalkCardMenu(view, evt, it, onUncard) {
    evt.preventDefault(); evt.stopPropagation();
    const menu = new Menu();
    menu.addItem((i) => i.setTitle(it.kind === "card" ? t("uncardCard") : t("uncardCloze")).setIcon("eraser").onClick(onUncard));
    menu.addItem((i) => i.setTitle(t("copyTutor")).setIcon("message-circle").onClick(() => copyTutorPrompt(buildCardTutorPrompt(it, t("tutorManual")))));
    if (getTutorDelegator(view.plugin)) {
        menu.addItem((i) => i.setTitle(t("dispatchTutor")).setIcon("send").onClick(() => dispatchToTutor(view, it, buildCardTutorPrompt(it, t("tutorManual")))));
    }
    menu.addItem((i) => i.setTitle(t("openSrc")).setIcon("file-text").onClick(() => openAt(view.app, it.file, it.line)));
    menu.showAtMouseEvent(evt);
}
