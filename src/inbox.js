import { parseCwMeta, setCwCool, shiftIsoDay, stripCognitiveMarks, stripCwMeta } from "./card-meta.js";
import { CARD_TAG_STRIP_RE, plain, unCloze } from "./card-text.js";
import { trimSlashes } from "./utils.js";

function removeExactBlock(data, line, expectedText) {
    const L = data.split("\n"), n = expectedText.split("\n").length;
    if (L.slice(line, line + n).join("\n") !== expectedText) return null;
    let delCount = n;
    if (line + n < L.length && L[line + n].trim() === "") delCount++;
    else if (line > 0 && L[line - 1].trim() === "" && line + n === L.length) {
        L.splice(line - 1, n + 1);
        return L.join("\n");
    }
    L.splice(line, delCount);
    return L.join("\n");
}

async function ensureFolder(vault, folder) {
    const clean = trimSlashes(folder);
    if (!clean) return;
    if (!vault.getAbstractFileByPath(clean)) {
        try { await vault.createFolder(clean); } catch { /* 并发创建忽略 */ }
    }
}

async function appendLine(vault, filePath, headerIfCreate, line) {
    let f = vault.getAbstractFileByPath(filePath), created = false, before = "", after = "";
    if (!f) {
        const dir = filePath.split("/").slice(0, -1).join("/");
        if (dir) await ensureFolder(vault, dir);
        after = (headerIfCreate || "") + line + "\n";
        f = await vault.create(filePath, after);
        created = true;
    } else {
        await vault.process(f, (data) => {
            before = data;
            const trimmed = data.replace(/\n+$/, "");
            after = (trimmed ? trimmed + "\n" : "") + line + "\n";
            return after;
        });
    }
    return { file: f, created, before, after };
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
    if (!trimmed) return cleaned + "\n";
    return trimmed + "\n\n" + cleaned + "\n";
}

function serializeCwMeta(meta) {
    const entries = Object.entries(meta || {}).filter(([, v]) => String(v || "").trim());
    if (!entries.length) return "";
    return " <!-- cw:" + entries.map(([k, v]) => `${k}=${String(v).replace(/;/g, "%3B")}`).join(";") + " -->";
}

export async function promoteDraft(plugin, draft) {
    const vault = plugin.app.vault;
    const targetPath = trimSlashes(plugin.settings.inboxPromoteTarget) || plugin.tracker.journalPath(Date.now());
    const targetFile = vault.getAbstractFileByPath(targetPath);
    if (!targetFile) return { ok: false, reason: "noTarget", targetPath };

    const srcCur = await vault.cachedRead(draft.file);
    if (removeExactBlock(srcCur, draft.line, draft.text) == null) return { ok: false, reason: "changed" };

    const cleaned = stripCwMeta(draft.text).trimEnd();
    const targetCur = await vault.cachedRead(targetFile);
    if (targetCur.includes(cleaned.trim())) return { ok: false, reason: "dupTarget", targetPath };

    let beforeRe = null;
    const rawAnchor = String(plugin.settings.inboxInsertBefore || "").trim();
    if (rawAnchor) {
        try { beforeRe = new RegExp(rawAnchor); } catch { /* 无效正则按末尾追加 */ }
    }

    let beforeTarget = "", afterTarget = "";
    await vault.process(targetFile, (data) => {
        beforeTarget = data;
        afterTarget = insertIntoTarget(data, cleaned, beforeRe);
        return afterTarget;
    });

    let beforeSource = "", afterSource = "", removed = false;
    await vault.process(draft.file, (data) => {
        beforeSource = data;
        const next = removeExactBlock(data, draft.line, draft.text);
        if (next == null) return data;
        removed = true;
        afterSource = next;
        return next;
    });

    if (!removed) {
        await vault.process(targetFile, (data) => (data === afterTarget ? beforeTarget : data));
        return { ok: false, reason: "changed" };
    }

    plugin.poolService.cache = null;
    return {
        ok: true,
        targetPath,
        undo: async () => {
            let srcOk = false, tgtOk = false;
            await vault.process(draft.file, (data) => {
                if (data !== afterSource) return data;
                srcOk = true;
                return beforeSource;
            });
            if (!srcOk) return false;
            await vault.process(targetFile, (data) => {
                if (data !== afterTarget) return data;
                tgtOk = true;
                return beforeTarget;
            });
            if (!tgtOk) {
                await vault.process(draft.file, (data) => (data === beforeSource ? afterSource : data));
                return false;
            }
            plugin.poolService.cache = null;
            return true;
        },
    };
}

export async function dismissDraft(plugin, draft, todayIso) {
    const vault = plugin.app.vault;
    let beforeSource = "", afterSource = "", removed = false;
    await vault.process(draft.file, (data) => {
        beforeSource = data;
        const next = removeExactBlock(data, draft.line, draft.text);
        if (next == null) return data;
        removed = true;
        afterSource = next;
        return next;
    });
    if (!removed) return { ok: false, reason: "changed" };

    let logUndo = null;
    const key = draft.meta?.key;
    const inboxDir = trimSlashes(plugin.settings.inboxFolder || "");
    if (key && inboxDir) {
        const linkM = stripCognitiveMarks(draft.text).match(/\[\[([^\]|#\n]+)/);
        const entryLine = `- ${todayIso} \`${key}\`` + (linkM ? ` [[${linkM[1].trim()}]]` : "");
        const logRes = await appendLine(vault, `${inboxDir}/_dismissed.md`, "---\nprivate: true\n---\n\n", entryLine);
        logUndo = async () => {
            if (logRes.created) {
                await vault.process(logRes.file, () => "---\nprivate: true\n---\n\n");
                return;
            }
            await vault.process(logRes.file, (data) => (data === logRes.after ? logRes.before : data));
        };
    }

    plugin.poolService.cache = null;
    return {
        ok: true,
        undo: async () => {
            let srcOk = false;
            await vault.process(draft.file, (data) => {
                if (data !== afterSource) return data;
                srcOk = true;
                return beforeSource;
            });
            if (!srcOk) return false;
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
        ok: undos.length > 0,
        count: undos.length,
        undo: async () => {
            let all = true;
            for (const fn of [...undos].reverse()) if (!(await fn())) all = false;
            return all;
        },
    };
}

export async function deferDraft(plugin, draft, todayIso) {
    const base = draft.meta?.cool && draft.meta.cool > todayIso ? draft.meta.cool : todayIso;
    const nextCool = shiftIsoDay(base, 1);
    const lines = draft.text.split("\n");
    const targetIdx = Math.max(0, lines.findIndex((l) => /<!--\s*cw:/.test(l)));
    lines[targetIdx] = setCwCool(lines[targetIdx], nextCool);
    const nextText = lines.join("\n");
    let ok = false;
    await plugin.app.vault.process(draft.file, (data) => {
        const L = data.split("\n"), n = draft.text.split("\n").length;
        if (L.slice(draft.line, draft.line + n).join("\n") !== draft.text) return data;
        L.splice(draft.line, n, ...nextText.split("\n"));
        ok = true;
        return L.join("\n");
    });
    if (!ok) return { ok: false, reason: "changed" };
    plugin.poolService.cache = null;
    return { ok: true, cool: nextCool };
}

export async function moveDraftToTutor(plugin, draft) {
    const vault = plugin.app.vault;
    const inboxDir = trimSlashes(plugin.settings.inboxFolder || "");
    if (!inboxDir) return { ok: false, reason: "changed" };
    const srcCur = await vault.cachedRead(draft.file);
    if (removeExactBlock(srcCur, draft.line, draft.text) == null) return { ok: false, reason: "changed" };

    const firstRaw = draft.text.split("\n")[0] || "";
    let summary = plain(firstRaw.replace(/#(card|flashcard|reversed)(-reminder|-reverse|\/reverse)?(?![\w-])/gi, ""));
    if (!summary) summary = plain(draft.text);
    if (summary.length > 120) summary = summary.slice(0, 119) + "…";
    const meta = Object.keys(draft.meta || {}).length ? draft.meta : parseCwMeta(draft.text);
    const tutorLine = `- [ ] ${summary} #ct/tutor${serializeCwMeta(meta)}`;

    const tgtRes = await appendLine(vault, `${inboxDir}/Tutor Queue.md`, "", tutorLine);
    let beforeSource = "", afterSource = "", removed = false;
    await vault.process(draft.file, (data) => {
        beforeSource = data;
        const next = removeExactBlock(data, draft.line, draft.text);
        if (next == null) return data;
        removed = true;
        afterSource = next;
        return next;
    });
    if (!removed) {
        if (!tgtRes.created) await vault.process(tgtRes.file, (data) => (data === tgtRes.after ? tgtRes.before : data));
        return { ok: false, reason: "changed" };
    }
    plugin.poolService.cache = null;
    return {
        ok: true,
        undo: async () => {
            let srcOk = false;
            await vault.process(draft.file, (data) => {
                if (data !== afterSource) return data;
                srcOk = true;
                return beforeSource;
            });
            if (!srcOk) return false;
            if (tgtRes.created) await vault.process(tgtRes.file, () => "");
            else await vault.process(tgtRes.file, (data) => (data === tgtRes.after ? tgtRes.before : data));
            plugin.poolService.cache = null;
            return true;
        },
    };
}

export async function keepPlainDraft(plugin, draft) {
    const next = stripCognitiveMarks(unCloze(draft.text.replace(CARD_TAG_STRIP_RE, "")));
    let beforeSource = "", afterSource = "", ok = false;
    await plugin.app.vault.process(draft.file, (data) => {
        beforeSource = data;
        const L = data.split("\n"), n = draft.text.split("\n").length;
        if (L.slice(draft.line, draft.line + n).join("\n") !== draft.text) return data;
        L.splice(draft.line, n, ...next.split("\n"));
        ok = true;
        afterSource = L.join("\n");
        return afterSource;
    });
    if (!ok) return { ok: false, reason: "changed" };
    plugin.poolService.cache = null;
    return {
        ok: true,
        undo: async () => {
            let restored = false;
            await plugin.app.vault.process(draft.file, (data) => {
                if (data !== afterSource) return data;
                restored = true;
                return beforeSource;
            });
            if (restored) plugin.poolService.cache = null;
            return restored;
        },
    };
}

export async function toggleTutorDone(plugin, item) {
    const next = item.text.replace(/^(\s*-\s+\[)\s(\])/, "$1x$2");
    if (next === item.text) return { ok: false, reason: "changed" };
    let ok = false;
    await plugin.app.vault.process(item.file, (data) => {
        const L = data.split("\n");
        if (L[item.line] !== item.text) return data;
        L[item.line] = next;
        ok = true;
        return L.join("\n");
    });
    if (!ok) return { ok: false, reason: "changed" };
    plugin.poolService.cache = null;
    return {
        ok: true,
        undo: async () => {
            let restored = false;
            await plugin.app.vault.process(item.file, (data) => {
                const L = data.split("\n");
                if (L[item.line] !== next) return data;
                L[item.line] = item.text;
                restored = true;
                return L.join("\n");
            });
            if (restored) plugin.poolService.cache = null;
            return restored;
        },
    };
}
