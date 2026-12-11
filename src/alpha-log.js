import { parseCwMeta, shiftIsoDay, stripCognitiveMarks } from "./card-meta.js";
import { countRecentEntries, deltaKey, parseDeltaLogEntries } from "./delta.js";
import { trimSlashes } from "./utils.js";
import { appendLine } from "./vault-edit.js";

const helpedCache = new WeakMap();
const HELPED_TTL_MS = 30 * 1000;

export function invalidateAlphaCache(vault) {
    if (vault) helpedCache.delete(vault);
}

export function alphaKeyOf(item) {
    const k = parseCwMeta(item?.text || "").key;
    if (k && /^[A-Za-z0-9_-]+$/.test(k)) return k;
    return deltaKey(`${item?.file?.path || ""}\n${stripCognitiveMarks(item?.text || "").slice(0, 160)}`);
}

function entryLine(item, day, tag = "") {
    const key = alphaKeyOf(item);
    const clean = stripCognitiveMarks(item?.text || "");
    const linkM = clean.match(/\[\[([^\]|#\n]+)/);
    const topic = linkM ? linkM[1].trim() : "";
    const src = item?.file?.path ? `${item.file.path}#L${(item.line ?? 0) + 1}` : "";
    return {
        key,
        line: `- ${day} \`${key}\`` + (tag ? ` [${tag}]` : "") + (topic ? ` [[${topic}]]` : "") + (src ? ` · ${src}` : ""),
    };
}

async function readHelpedEntries(plugin) {
    const inboxDir = trimSlashes(plugin.settings?.inboxFolder || "");
    const vault = plugin.app?.vault;
    if (!inboxDir || !vault) return [];
    const logPath = `${inboxDir}/_helped.md`;
    const cached = helpedCache.get(vault);
    if (cached && cached.logPath === logPath && Date.now() - cached.at < HELPED_TTL_MS) return cached.entries;
    const f = vault.getAbstractFileByPath(logPath);
    const raw = f ? await vault.cachedRead(f) : "";
    const entries = raw ? parseDeltaLogEntries(raw) : [];
    helpedCache.set(vault, { at: Date.now(), logPath, entries });
    return entries;
}

export async function readHelpedCount(plugin, item) {
    if (!item || !trimSlashes(plugin.settings?.inboxFolder || "")) return 0;
    const entries = await readHelpedEntries(plugin);
    if (!entries.length) return 0;
    const k = alphaKeyOf(item);
    const src = item.file?.path ? `${item.file.path}#L${(item.line ?? 0) + 1}` : "";
    let count = 0;
    for (const e of entries) if (e.key === k || (src && e.src === src)) count++;
    return count;
}

export async function logHelpedCard(plugin, item, todayIso = "") {
    const inboxDir = trimSlashes(plugin.settings?.inboxFolder || ""), vault = plugin.app?.vault;
    if (!inboxDir || !vault || !item) return { ok: false, reason: "noTarget" };
    const day = todayIso || plugin.tracker?.businessDay?.() || new Date().toISOString().slice(0, 10);
    const { key, line } = entryLine(item, day);
    plugin._internalWriteAt = Date.now();
    const res = await appendLine(vault, `${inboxDir}/_helped.md`, "---\nprivate: true\n---\n\n", line, "---\nprivate: true\n---\n\n");
    invalidateAlphaCache(vault);
    plugin._deltaPulse = null;
    const count = await readHelpedCount(plugin, item);
    return {
        ok: true, key, count,
        undo: async () => {
            plugin._internalWriteAt = Date.now();
            const ok = await res.undo();
            if (ok) { invalidateAlphaCache(vault); plugin._deltaPulse = null; }
            return ok;
        },
    };
}

export async function logRetiredCard(plugin, item, { tag = "obsolete", todayIso = "" } = {}) {
    const inboxDir = trimSlashes(plugin.settings?.inboxFolder || ""), vault = plugin.app?.vault;
    if (!inboxDir || !vault || !item) return { ok: true, key: "", undo: async () => true };
    const day = todayIso || plugin.tracker?.businessDay?.() || new Date().toISOString().slice(0, 10);
    const { key, line } = entryLine(item, day, tag);
    plugin._internalWriteAt = Date.now();
    const res = await appendLine(vault, `${inboxDir}/_retired.md`, "---\nprivate: true\n---\n\n", line, "---\nprivate: true\n---\n\n");
    plugin._deltaPulse = null;
    return {
        ok: true, key,
        undo: async () => {
            plugin._internalWriteAt = Date.now();
            const ok = await res.undo();
            if (ok) plugin._deltaPulse = null;
            return ok;
        },
    };
}

export async function readWeeklyPromotedCount(plugin, todayIso = "") {
    const inboxDir = trimSlashes(plugin.settings?.inboxFolder || ""), vault = plugin.app?.vault;
    if (!inboxDir || !vault) return 0;
    const f = vault.getAbstractFileByPath(`${inboxDir}/_promoted.md`);
    if (!f) return 0;
    const end = todayIso || plugin.tracker?.businessDay?.() || new Date().toISOString().slice(0, 10);
    const start = shiftIsoDay(end, -6);
    return countRecentEntries(await vault.cachedRead(f), start, end);
}

export async function readAlphaSummary(plugin, todayIso = "") {
    const [weeklyPromoted, entries] = await Promise.all([
        readWeeklyPromotedCount(plugin, todayIso),
        readHelpedEntries(plugin),
    ]);
    return { weeklyPromoted, totalHelped: entries.length };
}
