import { trimSlashes } from "./utils.js";

export function locateBlockLine(L, hintLine, expectedText) {
    const n = expectedText.split("\n").length;
    if (hintLine >= 0 && hintLine + n <= L.length && L.slice(hintLine, hintLine + n).join("\n") === expectedText) {
        return hintLine;
    }
    let found = -1;
    for (let i = 0; i + n <= L.length; i++) {
        if (L.slice(i, i + n).join("\n") === expectedText) {
            if (found >= 0) return -1;
            found = i;
        }
    }
    return found;
}

export function removeExactBlockText(data, line, expectedText) {
    const L = data.split("\n"), n = expectedText.split("\n").length;
    const at = locateBlockLine(L, line, expectedText);
    if (at < 0) return null;
    let delCount = n;
    if (at + n < L.length && L[at + n].trim() === "") delCount++;
    else if (at > 0 && L[at - 1].trim() === "" && at + n === L.length) {
        L.splice(at - 1, n + 1);
        return L.join("\n");
    }
    L.splice(at, delCount);
    return L.join("\n");
}

export async function swapExactBlock(vault, file, line, fromText, toText) {
    let before = "", after = "", ok = false;
    await vault.process(file, (data) => {
        before = data;
        const L = data.split("\n"), n = fromText.split("\n").length;
        const at = locateBlockLine(L, line, fromText);
        if (at < 0) return data;
        L.splice(at, n, ...toText.split("\n"));
        ok = true;
        after = L.join("\n");
        return after;
    });
    return { ok, before, after };
}

export async function removeExactBlock(vault, file, line, expectedText) {
    let before = "", after = "", ok = false;
    await vault.process(file, (data) => {
        before = data;
        const next = removeExactBlockText(data, line, expectedText);
        if (next == null) return data;
        ok = true;
        after = next;
        return next;
    });
    return { ok, before, after };
}

export async function restoreExact(vault, file, expectedCurrent, original) {
    let ok = false;
    await vault.process(file, (data) => {
        if (data !== expectedCurrent) return data;
        ok = true;
        return original;
    });
    return ok;
}

export async function ensureFolder(vault, folder) {
    const clean = trimSlashes(folder);
    if (!clean || vault.getAbstractFileByPath(clean)) return;
    try { await vault.createFolder(clean); } catch { /* 并发创建忽略 */ }
}

export async function appendLine(vault, filePath, headerIfCreate, line, emptyOnUndo = "") {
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
    return {
        file: f,
        created,
        before,
        after,
        undo: async () => {
            if (!created) return restoreExact(vault, f, after, before);
            if (!vault.getAbstractFileByPath(filePath)) return false;
            if (emptyOnUndo === "" && typeof vault.trash === "function") {
                try {
                    const cur = await vault.cachedRead(f);
                    if (cur !== after) return false;
                    await vault.trash(f, true);
                    return true;
                } catch { return false; }
            }
            return restoreExact(vault, f, after, emptyOnUndo);
        },
    };
}
