import { parseCwMeta, setCwCool, shiftIsoDay, stripCognitiveMarks, stripCwMeta } from "./card-meta.js";
import { CARD_TAG_STRIP_RE, plain, unCloze } from "./card-text.js";
import { trimSlashes } from "./utils.js";
import { appendLine, removeExactBlock, removeExactBlockText, restoreExact, swapExactBlock } from "./vault-edit.js";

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

function serializeCwMeta(meta) {
    const entries = Object.entries(meta || {}).filter(([, v]) => String(v || "").trim());
    return entries.length ? " <!-- cw:" + entries.map(([k, v]) => `${k}=${String(v).replace(/;/g, "%3B")}`).join(";") + " -->" : "";
}

export async function promoteDraft(plugin, draft) {
    const vault = plugin.app.vault;
    const targetPath = trimSlashes(plugin.settings.inboxPromoteTarget) || plugin.tracker.journalPath(Date.now());
    const targetFile = vault.getAbstractFileByPath(targetPath);
    if (!targetFile) return { ok: false, reason: "noTarget", targetPath };

    const srcCur = await vault.cachedRead(draft.file);
    if (removeExactBlockText(srcCur, draft.line, draft.text) == null) return { ok: false, reason: "changed" };

    const cleaned = stripCwMeta(draft.text).trimEnd();
    if ((await vault.cachedRead(targetFile)).includes(cleaned.trim())) return { ok: false, reason: "dupTarget", targetPath };

    let beforeRe = null;
    const rawAnchor = String(plugin.settings.inboxInsertBefore || "").trim();
    if (rawAnchor) { try { beforeRe = new RegExp(rawAnchor); } catch { /* 无效正则按末尾追加 */ } }

    let beforeTarget = "", afterTarget = "";
    await vault.process(targetFile, (data) => { beforeTarget = data; afterTarget = insertIntoTarget(data, cleaned, beforeRe); return afterTarget; });

    const srcDel = await removeExactBlock(vault, draft.file, draft.line, draft.text);
    if (!srcDel.ok) { await restoreExact(vault, targetFile, afterTarget, beforeTarget); return { ok: false, reason: "changed" }; }

    plugin.poolService.cache = null;
    return {
        ok: true, targetPath,
        undo: async () => {
            if (!(await restoreExact(vault, draft.file, srcDel.after, srcDel.before))) return false;
            if (!(await restoreExact(vault, targetFile, afterTarget, beforeTarget))) {
                await restoreExact(vault, draft.file, srcDel.before, srcDel.after);
                return false;
            }
            plugin.poolService.cache = null;
            return true;
        },
    };
}

export async function dismissDraft(plugin, draft, todayIso) {
    const vault = plugin.app.vault;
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
    return {
        ok: true,
        undo: async () => {
            if (!(await restoreExact(vault, draft.file, srcDel.after, srcDel.before))) return false;
            if (logUndo) await logUndo();
            plugin.poolService.cache = null;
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
    const res = await swapExactBlock(plugin.app.vault, draft.file, draft.line, draft.text, lines.join("\n"));
    if (!res.ok) return { ok: false, reason: "changed" };
    plugin.poolService.cache = null;
    return {
        ok: true, cool: nextCool,
        undo: async () => {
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
    const tgt = await appendLine(vault, `${inboxDir}/Tutor Queue.md`, "", `- [ ] ${summary} #ct/tutor${serializeCwMeta(meta)}`);

    const srcDel = await removeExactBlock(vault, draft.file, draft.line, draft.text);
    if (!srcDel.ok) { await tgt.undo(); return { ok: false, reason: "changed" }; }
    plugin.poolService.cache = null;
    return {
        ok: true,
        undo: async () => {
            if (!(await restoreExact(vault, draft.file, srcDel.after, srcDel.before))) return false;
            await tgt.undo();
            plugin.poolService.cache = null;
            return true;
        },
    };
}

export async function keepPlainDraft(plugin, draft) {
    const next = stripCognitiveMarks(unCloze(draft.text.replace(CARD_TAG_STRIP_RE, "")));
    const res = await swapExactBlock(plugin.app.vault, draft.file, draft.line, draft.text, next);
    if (!res.ok) return { ok: false, reason: "changed" };
    plugin.poolService.cache = null;
    return {
        ok: true,
        undo: async () => {
            const ok = await restoreExact(plugin.app.vault, draft.file, res.after, res.before);
            if (ok) plugin.poolService.cache = null;
            return ok;
        },
    };
}

export async function toggleTutorDone(plugin, item) {
    const next = item.text.replace(/^(\s*-\s+\[)\s(\])/, "$1x$2");
    if (next === item.text) return { ok: false, reason: "changed" };
    const res = await swapExactBlock(plugin.app.vault, item.file, item.line, item.text, next);
    if (!res.ok) return { ok: false, reason: "changed" };
    plugin.poolService.cache = null;
    return {
        ok: true,
        undo: async () => {
            const ok = await restoreExact(plugin.app.vault, item.file, res.after, res.before);
            if (ok) plugin.poolService.cache = null;
            return ok;
        },
    };
}
