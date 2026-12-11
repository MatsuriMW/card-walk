import { Keymap, Notice } from "obsidian";
import { GLIDE_EASE, LIVE_SEL } from "./constants.js";
import { formatTutorPrompt, parseSrcRef } from "./card-meta.js";
import { cardMd } from "./card-text.js";
import { collapseCard, openAt, reducedMotion } from "./dom.js";
import { mapInboxKey, mapTutorKey } from "./gamify.js";
import { t } from "./i18n.js";
import { allCards } from "./pool.js";

const UNDO_TTL_MS = 30 * 1000;
const UNDO_STACK_MAX = 10;
const undoStack = [];

function pruneUndoStack(now = Date.now()) {
    for (let i = undoStack.length - 1; i >= 0; i--) {
        if (now - undoStack[i].at > UNDO_TTL_MS) undoStack.splice(i, 1);
    }
}

export function clearLastUndo() {
    undoStack.length = 0;
}

export async function triggerLastUndo() {
    pruneUndoStack();
    const entry = undoStack.pop();
    return entry ? entry.run() : false;
}

export function undoNotice(msg, undoFn) {
    if (!undoFn) { new Notice(msg); return; }
    let used = false;
    const entry = {
        at: Date.now(),
        run: async () => {
            if (used) return false;
            used = true;
            const idx = undoStack.indexOf(entry);
            if (idx >= 0) undoStack.splice(idx, 1);
            const ok = await undoFn();
            new Notice(t(ok ? "undone" : "cantUndo"));
            return !!ok;
        },
    };
    pruneUndoStack(entry.at);
    if (undoStack.length >= UNDO_STACK_MAX) undoStack.shift();
    undoStack.push(entry);
    new Notice(createFragment((f) => {
        f.appendText(msg);
        f.createEl("button", { text: t("undo") }).onclick = () => entry.run();
    }), 10000);
}

export function exitTriageRow(view, rowEl, selector = ".cw-harvest-item, .cw-triage-card") {
    if (!rowEl?.isConnected) { view.render(); return; }
    const live = [...view.contentEl.querySelectorAll(selector)].filter((el) => !el.hasClass("is-leaving"));
    const idx = live.indexOf(rowEl);
    const next = live[idx + 1] || live[idx - 1] || null;
    view._wantSelectIdx = Math.max(0, idx < live.length - 1 ? idx : idx - 1);
    if (next && view.selected === rowEl) view.select(next, true);
    collapseCard(rowEl, () => {
        rowEl.remove();
        if (!view.contentEl?.isConnected) return;
        if (!view.contentEl.querySelector(".is-leaving")) view.render();
    });
}

export function restoreTriageSelection(view, scopeEl, selector) {
    const items = [...scopeEl.querySelectorAll(selector)].filter((el) => !el.hasClass("is-leaving"));
    if (!items.length || view.selected?.isConnected) return;
    const hasIdx = Number.isInteger(view._wantSelectIdx);
    const idx = hasIdx ? Math.min(Math.max(0, view._wantSelectIdx), items.length - 1) : 0;
    view._wantSelectIdx = null;
    view.select(items[idx], hasIdx && idx > 0);
}

export function bindDraftKeys(ta, { onSubmit, onCancel } = {}) {
    if (!ta) return;
    ta.addEventListener("keydown", (evt) => {
        if ((evt.metaKey || evt.ctrlKey) && evt.key === "Enter" && !evt.isComposing) {
            evt.preventDefault();
            evt.stopPropagation();
            onSubmit?.();
        } else if (evt.key === "Escape" && !evt.isComposing) {
            evt.preventDefault();
            evt.stopPropagation();
            onCancel?.();
        }
    });
}

function springClick(btn) {
    if (!btn || btn.disabled) return false;
    if (!reducedMotion()) {
        btn.animate?.([
            { transform: "scale(.9)" },
            { transform: "scale(1.05)", offset: 0.62 },
            { transform: "none" },
        ], { duration: 150, easing: GLIDE_EASE });
    }
    btn.click();
    return true;
}

export function handleViewKey(view, evt, ViewClass) {
    if (view.app.workspace.getActiveViewOfType(ViewClass) !== view || evt.metaKey || evt.ctrlKey || evt.altKey || evt.isComposing) return;
    if (typeof evt.target?.closest === "function" && evt.target.closest("input, textarea, select, [contenteditable='true']")) return;
    if (evt.key === "z" || evt.key === "Z") {
        pruneUndoStack();
        if (undoStack.length) {
            evt.preventDefault();
            triggerLastUndo();
            return;
        }
    }
    if (view.activeMode === "tutor") {
        const act = mapTutorKey(evt.key);
        if (!act) return;
        const rows = [...view.contentEl.querySelectorAll(".cw-tutor-row:not(.is-leaving)")];
        if (!rows.length) return;
        const cur = view.selected?.isConnected && view.selected.hasClass("cw-tutor-row") ? view.selected : rows[0];
        if (act.type === "nav") {
            evt.preventDefault();
            const i = rows.indexOf(cur), to = rows[Math.max(0, Math.min(rows.length - 1, (i < 0 ? 0 : i) + act.dir))];
            view.select(to, true);
            return;
        }
        const btn = cur.querySelector(`button[data-action="${act.type}"]`);
        if (btn && !btn.disabled) { evt.preventDefault(); view.select(cur, true); springClick(btn); }
        return;
    }
    if (view.activeMode === "inbox") {
        const act = mapInboxKey(evt.key);
        if (!act) return;
        const cards = [...view.contentEl.querySelectorAll(".cw-harvest-item:not(.is-leaving), .cw-triage-card:not(.is-leaving)")];
        if (!cards.length) return;
        const cur = view.selected?.isConnected && cards.includes(view.selected) ? view.selected : cards[0];
        if (act.type === "nav") {
            evt.preventDefault();
            const i = cards.indexOf(cur), to = cards[Math.max(0, Math.min(cards.length - 1, (i < 0 ? 0 : i) + act.dir))];
            view.select(to, true);
            return;
        }
        const btn = act.type === "promoteNow"
            ? (cur.querySelector('button[data-action="promoteNow"]') || cur.querySelector('button[data-action="promote"]'))
            : cur.querySelector(`button[data-action="${act.type}"]`);
        if (btn && !btn.disabled) { evt.preventDefault(); view.select(cur, true); springClick(btn); }
        return;
    }
    if (evt.key === "ArrowDown" || evt.key === "ArrowUp") {
        if (!view.contentEl.querySelector(LIVE_SEL)) return;
        evt.preventDefault();
        view.stepCard(evt.key === "ArrowDown" ? 1 : -1);
        return;
    }
    const c = view.selected?.isConnected && view.selected.matches(LIVE_SEL) ? view.selected : null;
    if (!c) return;
    if ((evt.key === "c" || evt.key === "C") && c.cwState?.cycleCrumb) {
        if (c.cwState.cycleCrumb()) evt.preventDefault();
        return;
    }
    let btn = null;
    if (evt.key === " ") btn = c.querySelector(".cw-reveal") || c.querySelector(".cw-ease.is-3");
    else if (evt.key === "Enter") btn = !c.querySelector(".cw-reveal") ? c.querySelector(".cw-ease.is-3") : null;
    else if (evt.key === "t" || evt.key === "T") btn = c.querySelector(".cw-tutor-btn");
    else if (evt.key === "s" || evt.key === "S") btn = c.querySelector(".cw-star-btn");
    else if (/^[1-4]$/.test(evt.key)) {
        const k = view.plugin.settings.simpleRating && evt.key === "2" ? "3" : evt.key;
        btn = c.querySelector(`.cw-ease.is-${k}`);
    }
    if (evt.key === " " || btn) evt.preventDefault();
    springClick(btn);
}

export async function copyTutorPrompt(text) {
    try {
        if (!window.navigator?.clipboard?.writeText) throw new Error("clipboard unavailable");
        await window.navigator.clipboard.writeText(text);
        new Notice(t("tutorCopied"));
        return true;
    } catch (e) {
        new Notice(t("tutorCopyFail", { e: e?.message || e }));
        return false;
    }
}

export function getTutorDelegator(plugin) {
    const ad = !plugin.mobile && plugin.app.plugins?.plugins?.["agent-deck"];
    return typeof ad?.api?.delegate === "function" ? ad.api.delegate : null;
}

export async function dispatchToTutor(view, item, promptText) {
    const delegate = getTutorDelegator(view.plugin);
    if (!delegate) return copyTutorPrompt(promptText);
    try {
        await delegate({ file: item.file, line: item.line, newSession: true, promptSuffix: promptText, explicitVault: true });
        new Notice(t("tutorDispatched"));
        return true;
    } catch (e) {
        let copied = false;
        try {
            if (window.navigator?.clipboard?.writeText) {
                await window.navigator.clipboard.writeText(promptText);
                copied = true;
            }
        } catch { /* 剪贴板兜底失败不覆盖原错误 */ }
        new Notice(t("tutorDispatchFallback", { e: e?.message || e }));
        return copied;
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

export function bindInternalLinks(app, el, sourcePath) {
    el.addEventListener("click", (evt) => {
        const a = evt.target.closest("a.internal-link");
        if (!a) { if (evt.target.closest("a, img")) evt.stopPropagation(); return; }
        evt.preventDefault(); evt.stopPropagation();
        app.workspace.openLinkText(a.getAttribute("data-href") || a.getAttribute("href"), sourcePath, Keymap.isModEvent(evt));
    });
}

export function formatSrcLabel(src) {
    const ref = parseSrcRef(src);
    if (!ref) return String(src || "");
    if (ref.kind === "session") {
        const shortSid = ref.sid.length > 10 ? ref.sid.slice(0, 8) : ref.sid;
        return `${ref.client} · ${shortSid}${ref.loc ? `#${ref.loc}` : ""}`;
    }
    const base = ref.path.split("/").pop().replace(/\.md$/i, "");
    if (ref.blockId) return `${base}#^${ref.blockId}`;
    if (ref.line != null) return `${base}#L${ref.line + 1}`;
    return base || ref.raw;
}

export async function openMetaSrc(app, src, fallbackFile, fallbackLine = 0, evt = null) {
    const ref = parseSrcRef(src);
    if (!ref) {
        if (fallbackFile) await openAt(app, fallbackFile, fallbackLine, evt);
        return;
    }
    if (ref.kind === "session") {
        const ad = typeof window !== "undefined" ? app?.plugins?.plugins?.["agent-deck"] : null;
        if (ad?.api?.openSession && ref.sid && ref.sid !== "history" && ref.sid !== "side") {
            const agent = ref.client === "agy" ? "antigravity" : ref.client;
            try { await ad.api.openSession(agent, ref.sid); } catch { /* 唤醒失败仍复制出处 */ }
        }
        try { await window.navigator?.clipboard?.writeText(ref.raw); } catch { /* 剪贴板不可用时照样提示 */ }
        new Notice(t("srcCopied", { s: ref.raw }));
        return;
    }
    const f = app.vault.getAbstractFileByPath(ref.path);
    if (!f) { new Notice(t("srcMissing", { s: ref.path })); return; }
    let line = ref.line ?? 0;
    if (ref.blockId) {
        const hit = app.metadataCache.getFileCache(f)?.blocks?.[ref.blockId]?.position?.start?.line;
        if (hit != null) line = hit;
        else new Notice(t("srcFallback"));
    }
    await openAt(app, f, line, evt);
}

export function renderSrcLink(view, wrap, item) {
    const src = item.meta?.src;
    if (!src) return;
    const a = wrap.createEl("button", { cls: "cw-src-link", text: formatSrcLabel(src), attr: { "aria-label": src, title: src } });
    a.onclick = (evt) => { evt.stopPropagation(); openMetaSrc(view.app, src, item.file, item.line, evt); };
}

export function renderChipRow(parent, cls, chips, onSelect) {
    const row = parent.createDiv({ cls });
    for (const ch of chips) {
        const b = row.createEl("button", { cls: "cw-subject" + (ch.active ? " is-active" : "") + (ch.paused ? " is-paused" : "") });
        b.createSpan({ text: ch.paused ? `⏸ ${ch.label}` : ch.label });
        b.createSpan({ cls: "cw-subject-n", text: String(ch.count) });
        b.onclick = () => onSelect(ch.val);
    }
    return row;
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
