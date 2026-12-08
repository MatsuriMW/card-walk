import { Notice } from "obsidian";
import { formatTutorPrompt, parseSrcRef } from "./card-meta.js";
import { cardMd } from "./card-text.js";
import { openAt } from "./dom.js";
import { t } from "./i18n.js";

export function undoNotice(msg, undoFn) {
    if (!undoFn) { new Notice(msg); return; }
    new Notice(createFragment((f) => {
        f.appendText(msg);
        f.createEl("button", { text: t("undo") }).onclick = async () => new Notice(t((await undoFn()) ? "undone" : "cantUndo"));
    }), 10000);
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
    if (!f) { new Notice(t("srcMissing", { s: ref.path })); return; }
    let line = ref.line ?? 0;
    if (ref.blockId) {
        const hit = app.metadataCache.getFileCache(f)?.blocks?.[ref.blockId]?.position?.start?.line;
        if (hit != null) line = hit;
        else new Notice(t("srcFallback"));
    }
    await openAt(app, f, line, evt);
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
