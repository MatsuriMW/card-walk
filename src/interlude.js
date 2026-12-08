import { POOL_TTL_MS } from "./constants.js";
import { collapseCard, openAt } from "./dom.js";
import { parseInterludeQuotes } from "./gamify.js";
import { t } from "./i18n.js";
import { trimSlashes, withTrailingSlash } from "./utils.js";

const IMG_EXTS = new Set(["png", "jpg", "jpeg", "webp", "gif", "avif", "bmp"]);
let cache = null;

export async function loadInterludes(plugin) {
    const s = plugin.settings;
    const target = trimSlashes(s.interludeFolder || "");
    if (!target) return [];
    const cacheKey = `${target}|${s.excludeFolders || ""}|${s.privateLinks || ""}`;
    if (cache && cache.key === cacheKey && Date.now() - cache.at < POOL_TTL_MS) return cache.items;

    const ex = plugin.poolService.excludeList();
    const isEx = (fp) => ex.some((x) => fp === x || fp.startsWith(withTrailingSlash(x)));
    const privRe = plugin.poolService.privateRe();
    const mc = plugin.app.metadataCache;
    const items = [];

    for (const f of plugin.app.vault.getFiles()) {
        const fp = f.path;
        if (fp !== target && fp !== `${target}.md` && !fp.startsWith(`${target}/`)) continue;
        if (isEx(fp) || f.basename.startsWith("_")) continue;
        const ext = String(f.extension || "").toLowerCase();
        if (IMG_EXTS.has(ext)) {
            items.push({ kind: "img", key: fp, file: f, line: 0 });
        } else if (ext === "md") {
            if (mc.getFileCache(f)?.frontmatter?.private === true) continue;
            const raw = await plugin.app.vault.cachedRead(f);
            for (const q of parseInterludeQuotes(raw, privRe)) {
                items.push({ kind: "quote", key: `${fp}:${q.line}`, file: f, line: q.line, text: q.text });
            }
        }
    }
    cache = { key: cacheKey, at: Date.now(), items };
    return items;
}

export function clearInterlude(view) {
    for (const el of view.contentEl.querySelectorAll(".cw-interlude")) collapseCard(el);
}

export async function maybeShowInterlude(view) {
    const p = view.plugin;
    if (!p.isPlayMode() || !String(p.settings.interludeFolder || "").trim()) return;
    view.interludeCount = (view.interludeCount || 0) + 1;
    const every = Math.max(1, parseInt(p.settings.interludeEvery, 10) || 10);
    if (view.interludeCount % every !== 0) return;

    const items = await loadInterludes(p);
    if (!items.length || !view.walkBox?.isConnected) return;
    const pool = items.length > 1 ? items.filter((x) => x.key !== view.lastInterludeKey) : items;
    const pick = pool[Math.floor(Math.random() * pool.length)] || items[0];
    view.lastInterludeKey = pick.key;

    view.contentEl.querySelectorAll(".cw-interlude").forEach((el) => el.remove());
    const card = view.walkBox.createDiv({ cls: "cw-card cw-interlude" });
    const anchor = [...view.walkBox.children].find((x) => x !== card && (x.hasClass("cw-walk") || x.hasClass("cw-finish")));
    if (anchor) view.walkBox.insertBefore(card, anchor);

    const meta = card.createDiv({ cls: "cw-meta" });
    meta.createSpan({ text: `${t("interludeTag")} · ` });
    const src = meta.createEl("button", { cls: "cw-interlude-src", text: pick.file.basename });
    src.onclick = (evt) => { evt.stopPropagation(); openAt(view.app, pick.file, pick.line, evt); };

    if (pick.kind === "img") {
        card.createEl("img", {
            cls: "cw-interlude-img",
            attr: { src: view.app.vault.getResourcePath(pick.file), alt: pick.file.basename, loading: "lazy" },
        });
    } else {
        card.createDiv({ cls: "cw-interlude-quote", text: pick.text });
    }

    const acts = card.createDiv({ cls: "cw-actions" });
    acts.createEl("button", { text: t("interludeNext"), cls: "cw-btn-quiet" }).onclick = (evt) => {
        evt.stopPropagation();
        collapseCard(card);
    };
}
