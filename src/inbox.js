import { parseCwMeta, setCwCool, shiftIsoDay, stripCognitiveMarks, stripCwMeta } from "./card-meta.js";
import { CARD_TAG_STRIP_RE, plain, unCloze } from "./card-text.js";
import { buildCwComment, parseDismissedKeys } from "./delta.js";
import { trimSlashes } from "./utils.js";
import { appendLine, removeExactBlock, removeExactBlockText, restoreExact, swapExactBlock } from "./vault-edit.js";

function markSelf(plugin) {
    if (plugin) plugin._internalWriteAt = Date.now();
}

function insertIntoTarget(data, cleaned, beforeRe) {
    const L = data.split("\n");
    if (beforeRe) {
        const idx = L.findIndex((l) => beforeRe.test(l));
        if (idx >= 0) {
            const ins = cleaned.split("\n");
            if (idx > 0 && L[idx - 1].trim() !== "") ins.unshift("");
            ins.push("");
            L.splice(idx, 0, ...ins);
            return L.join("\n");
        }
    }
    const trimmed = data.replace(/\n+$/, "");
    return trimmed ? `${trimmed}\n\n${cleaned}\n` : `${cleaned}\n`;
}

const fmtCw = (meta) => {
    const cw = buildCwComment(meta || {});
    return cw ? ` ${cw}` : "";
};

function parseAnchorRe(raw) {
    const s = String(raw || "").trim();
    if (!s) return null;
    try { return new RegExp(s); } catch { return null; }
}

async function logPromotedKey(vault, inboxDir, key, text, src, day) {
    if (!key || !inboxDir) return null;
    const logPath = `${inboxDir}/_promoted.md`;
    const existingLog = vault.getAbstractFileByPath(logPath);
    if (existingLog && parseDismissedKeys(await vault.cachedRead(existingLog)).has(key)) return null;
    const linkM = stripCognitiveMarks(text).match(/\[\[([^\]|#\n]+)/);
    const cleanSrc = String(src || "").replace(/[\r\n]+/g, " ").trim();
    const line = `- ${day} \`${key}\`` + (linkM ? ` [[${linkM[1].trim()}]]` : "") + (cleanSrc ? ` · ${cleanSrc}` : "");
    return (await appendLine(vault, logPath, "---\nprivate: true\n---\n\n", line, "---\nprivate: true\n---\n\n")).undo;
}

export async function promoteDraft(plugin, draft, todayIso = "") {
    const vault = plugin.app.vault;
    const targetPath = trimSlashes(plugin.settings.inboxPromoteTarget) || plugin.tracker.journalPath(Date.now());
    const targetFile = vault.getAbstractFileByPath(targetPath);
    if (!targetFile) return { ok: false, reason: "noTarget", targetPath };

    const srcCur = await vault.cachedRead(draft.file);
    if (removeExactBlockText(srcCur, draft.line, draft.text) == null) return { ok: false, reason: "changed" };

    const cleaned = stripCwMeta(draft.text).trimEnd();
    if ((await vault.cachedRead(targetFile)).includes(cleaned.trim())) return { ok: false, reason: "dupTarget", targetPath };

    const beforeRe = parseAnchorRe(plugin.settings.inboxInsertBefore);
    let beforeTarget = "", afterTarget = "";
    markSelf(plugin);
    await vault.process(targetFile, (data) => { beforeTarget = data; afterTarget = insertIntoTarget(data, cleaned, beforeRe); return afterTarget; });

    const srcDel = await removeExactBlock(vault, draft.file, draft.line, draft.text);
    if (!srcDel.ok) { await restoreExact(vault, targetFile, afterTarget, beforeTarget); return { ok: false, reason: "changed" }; }

    const meta = { ...parseCwMeta(draft.text), ...draft.meta };
    const day = todayIso || plugin.tracker?.businessDay?.() || new Date().toISOString().slice(0, 10);
    const logUndo = await logPromotedKey(vault, trimSlashes(plugin.settings.inboxFolder || ""), meta.key, draft.text, meta.src, day);

    plugin.poolService.cache = null;
    plugin._deltaPulse = null;
    return {
        ok: true, targetPath,
        undo: async () => {
            markSelf(plugin);
            if (!(await restoreExact(vault, draft.file, srcDel.after, srcDel.before))) return false;
            if (!(await restoreExact(vault, targetFile, afterTarget, beforeTarget))) {
                await restoreExact(vault, draft.file, srcDel.before, srcDel.after);
                return false;
            }
            if (logUndo) await logUndo();
            plugin.poolService.cache = null;
            plugin._deltaPulse = null;
            return true;
        },
    };
}

export async function promoteBlockDirect(plugin, blockText, { key = "", src = "", todayIso = "" } = {}) {
    const vault = plugin.app.vault;
    const targetPath = trimSlashes(plugin.settings.inboxPromoteTarget) || plugin.tracker.journalPath(Date.now());
    const targetFile = vault.getAbstractFileByPath(targetPath);
    if (!targetFile) return { ok: false, reason: "noTarget", targetPath };

    const raw = String(blockText || "").trim(), meta = parseCwMeta(raw), cleaned = stripCwMeta(raw).trimEnd();
    if (!cleaned) return { ok: false, reason: "changed" };
    if ((await vault.cachedRead(targetFile)).includes(cleaned.trim())) return { ok: false, reason: "dupTarget", targetPath };

    const beforeRe = parseAnchorRe(plugin.settings.inboxInsertBefore);
    let beforeTarget = "", afterTarget = "";
    markSelf(plugin);
    await vault.process(targetFile, (data) => { beforeTarget = data; afterTarget = insertIntoTarget(data, cleaned, beforeRe); return afterTarget; });

    const day = todayIso || plugin.tracker?.businessDay?.() || new Date().toISOString().slice(0, 10);
    const logUndo = await logPromotedKey(vault, trimSlashes(plugin.settings.inboxFolder || ""), key || meta.key, raw, src || meta.src, day);

    plugin.poolService.cache = null;
    plugin._deltaPulse = null;
    return {
        ok: true, targetPath,
        undo: async () => {
            markSelf(plugin);
            if (!(await restoreExact(vault, targetFile, afterTarget, beforeTarget))) return false;
            if (logUndo) await logUndo();
            plugin.poolService.cache = null;
            plugin._deltaPulse = null;
            return true;
        },
    };
}

export async function editDraft(plugin, draft, nextText) {
    const clean = String(nextText || "").trimEnd();
    if (!clean.trim()) return { ok: false, reason: "changed" };
    if (clean === draft.text) return { ok: true, text: clean, unchanged: true, undo: async () => true };
    markSelf(plugin);
    const res = await swapExactBlock(plugin.app.vault, draft.file, draft.line, draft.text, clean);
    if (!res.ok) return { ok: false, reason: "changed" };
    plugin.poolService.cache = null;
    return {
        ok: true, text: clean, unchanged: false,
        undo: async () => {
            markSelf(plugin);
            const ok = await restoreExact(plugin.app.vault, draft.file, res.after, res.before);
            if (ok) plugin.poolService.cache = null;
            return ok;
        },
    };
}

export async function dismissDraft(plugin, draft, todayIso) {
    const vault = plugin.app.vault;
    markSelf(plugin);
    const srcDel = await removeExactBlock(vault, draft.file, draft.line, draft.text);
    if (!srcDel.ok) return { ok: false, reason: "changed" };

    let logUndo = null;
    const key = draft.meta?.key, inboxDir = trimSlashes(plugin.settings.inboxFolder || "");
    if (key && inboxDir) {
        const linkM = stripCognitiveMarks(draft.text).match(/\[\[([^\]|#\n]+)/);
        const line = `- ${todayIso} \`${key}\`` + (linkM ? ` [[${linkM[1].trim()}]]` : "");
        logUndo = (await appendLine(vault, `${inboxDir}/_dismissed.md`, "---\nprivate: true\n---\n\n", line, "---\nprivate: true\n---\n\n")).undo;
    }

    plugin.poolService.cache = null;
    plugin._deltaPulse = null;
    return {
        ok: true,
        undo: async () => {
            markSelf(plugin);
            if (!(await restoreExact(vault, draft.file, srcDel.after, srcDel.before))) return false;
            if (logUndo) await logUndo();
            plugin.poolService.cache = null;
            plugin._deltaPulse = null;
            return true;
        },
    };
}

export async function dismissMany(plugin, drafts, todayIso) {
    const sorted = [...drafts].sort((a, b) => a.file.path.localeCompare(b.file.path) || b.line - a.line);
    const undos = [];
    for (const d of sorted) {
        const res = await dismissDraft(plugin, d, todayIso);
        if (res.ok && res.undo) undos.push(res.undo);
    }
    return {
        ok: undos.length > 0, count: undos.length,
        undo: async () => {
            let all = true;
            for (const fn of [...undos].reverse()) if (!(await fn())) all = false;
            return all;
        },
    };
}

export async function deferDraft(plugin, draft, todayIso) {
    const base = draft.meta?.cool && draft.meta.cool > todayIso ? draft.meta.cool : todayIso;
    const nextCool = shiftIsoDay(base, 1), lines = draft.text.split("\n");
    const idx = Math.max(0, lines.findIndex((l) => /<!--\s*cw:/.test(l)));
    lines[idx] = setCwCool(lines[idx], nextCool);
    markSelf(plugin);
    const res = await swapExactBlock(plugin.app.vault, draft.file, draft.line, draft.text, lines.join("\n"));
    if (!res.ok) return { ok: false, reason: "changed" };
    plugin.poolService.cache = null;
    return {
        ok: true, cool: nextCool,
        undo: async () => {
            markSelf(plugin);
            const ok = await restoreExact(plugin.app.vault, draft.file, res.after, res.before);
            if (ok) plugin.poolService.cache = null;
            return ok;
        },
    };
}

export async function moveDraftToTutor(plugin, draft) {
    const vault = plugin.app.vault, inboxDir = trimSlashes(plugin.settings.inboxFolder || "");
    if (!inboxDir) return { ok: false, reason: "changed" };
    if (removeExactBlockText(await vault.cachedRead(draft.file), draft.line, draft.text) == null) return { ok: false, reason: "changed" };

    const firstRaw = draft.text.split("\n")[0] || "";
    let summary = plain(firstRaw.replace(CARD_TAG_STRIP_RE, "")) || plain(draft.text);
    if (summary.length > 120) summary = summary.slice(0, 119) + "…";
    const meta = Object.keys(draft.meta || {}).length ? draft.meta : parseCwMeta(draft.text);
    markSelf(plugin);
    const tgt = await appendLine(vault, `${inboxDir}/Tutor Queue.md`, "", `- [ ] ${summary} #ct/tutor${fmtCw(meta)}`);

    const srcDel = await removeExactBlock(vault, draft.file, draft.line, draft.text);
    if (!srcDel.ok) { await tgt.undo(); return { ok: false, reason: "changed" }; }
    plugin.poolService.cache = null;
    return {
        ok: true,
        undo: async () => {
            markSelf(plugin);
            if (!(await restoreExact(vault, draft.file, srcDel.after, srcDel.before))) return false;
            await tgt.undo();
            plugin.poolService.cache = null;
            return true;
        },
    };
}

export async function keepPlainDraft(plugin, draft) {
    const next = stripCognitiveMarks(unCloze(draft.text.replace(CARD_TAG_STRIP_RE, "")));
    markSelf(plugin);
    const res = await swapExactBlock(plugin.app.vault, draft.file, draft.line, draft.text, next);
    if (!res.ok) return { ok: false, reason: "changed" };
    plugin.poolService.cache = null;
    return {
        ok: true,
        undo: async () => {
            markSelf(plugin);
            const ok = await restoreExact(plugin.app.vault, draft.file, res.after, res.before);
            if (ok) plugin.poolService.cache = null;
            return ok;
        },
    };
}

export async function toggleTutorDone(plugin, item) {
    const next = item.text.replace(/^(\s*-\s+\[)\s(\])/, "$1x$2");
    if (next === item.text) return { ok: false, reason: "changed" };
    markSelf(plugin);
    const res = await swapExactBlock(plugin.app.vault, item.file, item.line, item.text, next);
    if (!res.ok) return { ok: false, reason: "changed" };
    plugin.poolService.cache = null;
    return {
        ok: true,
        undo: async () => {
            markSelf(plugin);
            const ok = await restoreExact(plugin.app.vault, item.file, res.after, res.before);
            if (ok) plugin.poolService.cache = null;
            return ok;
        },
    };
}

export async function queueTutorItem(plugin, { text = "", src = "", reason = "", key = "", todayIso = "" } = {}) {
    const inboxDir = trimSlashes(plugin.settings.inboxFolder || "");
    if (!inboxDir) return { ok: false, reason: "noTarget" };
    const firstRaw = String(text || "").split(/\r?\n/, 1)[0].replace(/^\s*(?:[-*+]|\d+[.)])\s+/, "").replace(CARD_TAG_STRIP_RE, "");
    let summary = plain(firstRaw) || plain(String(text || ""));
    if (!summary) return { ok: false, reason: "changed" };
    if (summary.length > 120) summary = summary.slice(0, 119) + "…";
    const targetPath = `${inboxDir}/Tutor Queue.md`, vault = plugin.app.vault;
    const day = todayIso || plugin.tracker?.businessDay?.() || new Date().toISOString().slice(0, 10);
    const line = `- [ ] ${summary} #ct/tutor${fmtCw({ src, cool: day, reason, key })}`;
    const existing = vault.getAbstractFileByPath(targetPath);
    if (existing) {
        const cur = await vault.cachedRead(existing);
        if (key && cur.includes(`key=${key}`)) return { ok: false, reason: "harvestDupKey", targetPath, summary };
        if (cur.includes(`- [ ] ${summary} #ct/tutor`)) return { ok: false, reason: "dupTarget", targetPath, summary };
    }
    markSelf(plugin);
    const res = await appendLine(vault, targetPath, "", line, "");
    plugin.poolService.cache = null;
    return {
        ok: true, path: targetPath, line, summary,
        undo: async () => {
            markSelf(plugin);
            const ok = await res.undo();
            if (ok) plugin.poolService.cache = null;
            return ok;
        },
    };
}

export async function replaceCardBlock(plugin, item, nextRaw) {
    let cleaned = stripCwMeta(String(nextRaw || "").trim()).trimEnd();
    if (!cleaned) return { ok: false, reason: "changed" };
    const idRe = /(\s+\^[\w-]+)\s*$/;
    const origLines = String(item.text || "").split("\n"), nextLines = cleaned.split("\n");
    const m0 = origLines[0].match(idRe);
    if (m0 && !idRe.test(nextLines[0])) {
        nextLines[0] += m0[1];
    } else if (origLines.length > 1) {
        const mLast = origLines[origLines.length - 1].match(idRe);
        if (mLast && !nextLines.some((l) => idRe.test(l))) nextLines[nextLines.length - 1] += mLast[1];
    }
    cleaned = nextLines.join("\n");
    if (cleaned === item.text) return { ok: true, text: cleaned, unchanged: true, undo: async () => true };
    markSelf(plugin);
    const res = await swapExactBlock(plugin.app.vault, item.file, item.line, item.text, cleaned);
    if (!res.ok) return { ok: false, reason: "changed" };
    plugin.poolService.cache = null;
    return {
        ok: true, text: cleaned, unchanged: false,
        undo: async () => {
            markSelf(plugin);
            const ok = await restoreExact(plugin.app.vault, item.file, res.after, res.before);
            if (ok) plugin.poolService.cache = null;
            return ok;
        },
    };
}
