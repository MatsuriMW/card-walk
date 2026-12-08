import { moment } from "obsidian";
import { POOL_TTL_MS, RECENT_HALF_LIFE_MS } from "./constants.js";
import { CARD_TAG_DETECT_RE, CLOZE_DETECT_RE, LIST_PREFIX_RE, cardText, extractClozeBlanks, isForeignText, listEnds, plain, stripBlockId, stripCardMarks } from "./card-text.js";
import { detectCardType, isTutorQueueLine, parseCardTypes, parseCwMeta, stripCognitiveMarks } from "./card-meta.js";
import { escapeRe, posNum, sleep, split, trimSlashes, withTrailingSlash } from "./utils.js";
import { restoreExact, swapExactBlock } from "./vault-edit.js";

const nowMs = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
export const allCards = (pool) => [...(pool?.card || []), ...(pool?.cloze || [])];

export class CardPool {
    constructor(plugin) {
        this.plugin = plugin;
        this.cache = null;
    }

    excludeList() { return split(this.plugin.settings.excludeFolders); }

    privateRe() {
        const names = split(this.plugin.settings.privateLinks);
        return names.length ? new RegExp(`\\[\\[(?:[^\\]|]*/)?(?:${names.map(escapeRe).join("|")})(?:[|#\\]])`) : null;
    }

    langOn() { return !!(String(this.plugin.settings.langPattern).trim() || this.plugin.settings.langGuess); }

    // 日记：文件夹和日期格式跟核心「日记」插件（设置里填了文件夹就用填的）
    dailyCfg() {
        const o = this.plugin.app.internalPlugins?.getPluginById?.("daily-notes")?.instance?.options || {};
        return {
            folder: trimSlashes(this.plugin.settings.journalFolder || o.folder || ""),
            format: o.format || "YYYY-MM-DD",
        };
    }

    journalDate(file) {
        const { folder, format } = this.dailyCfg();
        if (folder && !file.path.startsWith(folder + "/")) return null;
        const d = moment(file.basename, format, true);
        return d.isValid() ? d : null;
    }

    async allKnowledge() {
        return allCards(await this.walk());
    }

    // 卡池：#card 卡片、==挖空== 所在的列表项（连同子项）。全库扫一遍要读文件，结果留 10 分钟
    async walk() {
        if (this.cache && Date.now() - this.cache.at < POOL_TTL_MS) return this.cache;
        const p = this.plugin, mc = p.app.metadataCache;
        const ex = this.excludeList(), priv = this.privateRe();
        const inboxDir = trimSlashes(p.settings.inboxFolder || "");
        const isInbox = (fp) => !!inboxDir && (fp === inboxDir || fp.startsWith(inboxDir + "/"));
        const isEx = (fp) => ex.some((x) => fp === x || fp.startsWith(withTrailingSlash(x)));
        const typeRules = parseCardTypes(p.settings.cardTypes);
        const pool = { card: [], cloze: [], inbox: [], tutor: [], at: Date.now() };
        let langRe = null;
        try {
            langRe = String(p.settings.langPattern).trim() ? new RegExp(p.settings.langPattern) : null;
        } catch (e) { console.warn("[card-walk] 语言类规则写错了", e); }
        const langExcept = new Set(split(p.settings.langExcept));
        const langName = (n) => !!langRe && langRe.test(n) && !langExcept.has(n);
        const knowledge = split(p.settings.knowledgeFolders).map(withTrailingSlash);
        let n = 0, lastYield = nowMs();

        for (const f of p.app.vault.getMarkdownFiles()) {
            const inInbox = isInbox(f.path);
            if (!inInbox && isEx(f.path)) continue;
            if (inInbox && f.basename.startsWith("_")) continue;
            if (++n % 64 === 0 && nowMs() - lastYield >= 16) { await sleep(0); lastYield = nowMs(); }   // 让出界面
            const raw = await p.app.vault.cachedRead(f);
            if (!CARD_TAG_DETECT_RE.test(raw) && !CLOZE_DETECT_RE.test(raw) && !(inInbox && /#ct\/tutor(?![\w-])/i.test(raw))) continue;
            const L = raw.split("\n");
            const c = mc.getFileCache(f) || {};
            const items = c.listItems || [];
            const jd = this.journalDate(f), born = jd ? jd.valueOf() : f.stat.ctime;
            const dIso = inInbox ? moment(f.basename, "YYYY-MM-DD", true) : null;
            const draftDateIso = inInbox ? (dIso.isValid() ? f.basename : moment(f.stat.ctime).format("YYYY-MM-DD")) : "";
            const draftAt = inInbox ? (dIso.isValid() ? dIso.valueOf() : f.stat.ctime) : born;
            const skip = new Set();
            for (const sec of c.sections || []) {
                if (sec.type === "code" || sec.type === "yaml") {
                    for (let i = sec.position.start.line; i <= sec.position.end.line; i++) skip.add(i);
                }
            }
            const owner = Array.from({ length: L.length }, () => null), endOf = listEnds(items);
            for (const sec of c.sections || []) {
                for (let i = sec.position.start.line; i <= sec.position.end.line && i < L.length; i++) {
                    owner[i] = { s: sec.position.start.line, e: sec.position.end.line };
                }
            }
            for (const it of items) {
                const st = it.position.start.line;
                for (let i = st; i <= it.position.end.line && i < L.length; i++) owner[i] = st;
            }
            const blockAt = (k) => {
                const o = owner[k];
                if (o == null) return { s: k, e: k };
                return typeof o === "number" ? { s: o, e: endOf.get(o) } : o;
            };
            const linksAt = new Map();
            for (const l of c.links || []) {
                const k = l.position.start.line;
                if (!linksAt.has(k)) linksAt.set(k, []);
                linksAt.get(k).push(l.link.split("|")[0].split("#")[0].trim());
            }
            const lineItem = new Map(items.map((x) => [x.position.start.line, x]));
            const chain = (s0) => {
                const out = [s0];
                let x = lineItem.get(s0), d = 0;
                while (x && x.parent >= 0 && x.parent !== x.position.start.line && d++ < 30) {
                    out.push(x.parent);
                    x = lineItem.get(x.parent);
                }
                return out;
            };
            const collectBlockLinks = (s0, e0) => {
                const lines = [...chain(s0)];
                for (let k2 = s0 + 1; k2 <= e0; k2++) lines.push(k2);
                return lines.flatMap((k2) => linksAt.get(k2) || []);
            };
            const isLang = (kind, s0, e0, text) => {
                const names = collectBlockLinks(s0, e0);
                if (names.some(langName)) return true;
                if (!p.settings.langGuess || kind !== "cloze") return false;
                if (knowledge.length && names.some((x) => {
                    const dest = mc.getFirstLinkpathDest(x, f.path)?.path;
                    return dest && knowledge.some((k) => dest.startsWith(k));
                })) return false;
                return isForeignText(text, names.length > 0);
            };
            const ctxOf = (s0) => chain(s0).slice(1).reverse().map((k) => ({
                line: k,
                text: stripBlockId(cardText(L[k] || "").replace(LIST_PREFIX_RE, "")).trim(),
            })).filter((x) => x.text);

            const seen = new Set(), taken = [], inboxCards = [];
            const targetBucket = (kind) => (inInbox ? inboxCards : pool[kind]);
            const add = (kind, k) => {
                const b = blockAt(k);
                // 和 Flashcards 一样：已经包含在上层卡片 / 挖空里的子项不再单算一张
                if (seen.has(b.s) || taken.some((r) => b.s > r.s && b.s <= r.e)) return;
                seen.add(b.s);
                taken.push(b);
                const text = L.slice(b.s, b.e + 1).join("\n");
                if (plain(text).length < 6 || (priv && priv.test(text))) return;
                const ch = chain(b.s);
                const links = [...new Set(collectBlockLinks(b.s, b.e).map((x) => x.split("/").pop().toLowerCase()))];
                const ct = detectCardType(L, ch, typeRules);
                targetBucket(kind).push({
                    kind, file: f, line: b.s, end: b.e, text,
                    lang: isLang(kind, b.s, b.e, text),
                    ctx: ctxOf(b.s), at: inInbox ? draftAt : born, links,
                    type: ct?.name || null, typeTag: ct?.tag || null,
                });
            };
            if (inInbox) {
                L.forEach((line, k) => {
                    if (skip.has(k) || !isTutorQueueLine(line)) return;
                    pool.tutor.push({
                        file: f, line: k, text: line,
                        summary: plain(stripCognitiveMarks(line.replace(/^\s*-\s+\[\s\]\s+/, ""))),
                        meta: parseCwMeta(line), at: draftAt,
                    });
                });
            }
            L.forEach((line, k) => { if (!skip.has(k) && !(inInbox && isTutorQueueLine(line)) && CARD_TAG_DETECT_RE.test(line)) add("card", k); });
            L.forEach((line, k) => { if (!skip.has(k) && !(inInbox && isTutorQueueLine(line)) && CLOZE_DETECT_RE.test(line) && !CARD_TAG_DETECT_RE.test(line)) add("cloze", k); });
            if (inInbox && inboxCards.length) {
                const groups = new Map();
                for (const card of inboxCards) {
                    const root = chain(card.line).at(-1);
                    if (!groups.has(root)) groups.set(root, []);
                    groups.get(root).push(card);
                }
                for (const [rootLine, cards] of groups) {
                    const o = owner[rootLine];
                    const baseEnd = typeof o === "number" ? endOf.get(rootLine) : o ? o.e : rootLine;
                    const rootEnd = Math.max(baseEnd, ...cards.map((g) => g.end));
                    const rootText = L.slice(rootLine, rootEnd + 1).join("\n");
                    const blankCount = cards.reduce((sum, g) => sum + (g.kind === "cloze" ? extractClozeBlanks(g.text).length : 0), 0);
                    const hasLink = collectBlockLinks(rootLine, rootEnd).length > 0 || /\[\[[^\]]+\]\]/.test(stripCognitiveMarks(rootText));
                    const type = cards.find((g) => g.type)?.type || detectCardType(L, [rootLine], typeRules)?.name || null;
                    pool.inbox.push({
                        file: f, line: rootLine, end: rootEnd, text: rootText,
                        meta: parseCwMeta(rootText), cardCount: cards.length, blankCount,
                        hasLink, type, cards, at: draftAt, dateIso: draftDateIso,
                    });
                }
            }
        }
        this.cache = pool;
        return pool;
    }

    // 抽卡权重：几项相乘，全是 1 就是纯随机
    drawWeigher(notes) {
        const p = this.plugin, s = p.settings;
        const recent = posNum(s.recentBoost), link = posNum(s.linkBoost), late = posNum(s.dueBoost), now = Date.now();
        const hot = new Set(split(s.boostLinks).map((x) => x.toLowerCase()));
        const keyOf = (it) => (p.scheduler ? p.scheduler.noteKey(it) : p.ankiClient.nidOf(it));
        return (it) =>
            (1 + (recent - 1) * Math.pow(0.5, Math.max(0, now - it.at) / RECENT_HALF_LIFE_MS))
            * (it.links?.some((x) => hot.has(x)) ? link : 1)
            * posNum(s.subjectBoost?.[p.subjects.of(it)])
            * (it.type ? posNum(s.typeBoost?.[it.type], 0.1, 1) : 1)
            * (late > 1 ? Math.pow(late, notes?.late.get(keyOf(it)) || 0) : 1);
    }

    // 把一张卡变回普通文字：改之前核对原文没变；返回撤销回调交由视图展示通知
    async uncard(it) {
        const next = stripCardMarks(it.text, it.kind);
        if (next == null) return { ok: false, reason: "noMark" };
        const vault = this.plugin.app.vault;
        const res = await swapExactBlock(vault, it.file, it.line, it.text, next);
        if (!res.ok) return { ok: false, reason: "changed" };
        this.cache = null;
        let schedRes = null;
        if (this.plugin.scheduler) {
            try { schedRes = await this.plugin.scheduler.suspendNote(it); } catch { /* 排程不可达仍保留笔记去卡 */ }
        } else {
            const canSuspend = !this.plugin.mobile && this.plugin.settings.ankiReview && typeof this.plugin.ankiClient?.suspendNote === "function";
            const nid = canSuspend ? this.plugin.ankiClient.nidOf(it) : null;
            if (nid) {
                try { schedRes = await this.plugin.ankiClient.suspendNote(nid); } catch { /* Anki 未开或不可达 */ }
            }
        }
        return {
            ok: true,
            undo: async () => {
                if (!(await restoreExact(vault, it.file, res.after, res.before))) return false;
                if (schedRes?.undo) {
                    try { await schedRes.undo(); } catch { /* 排程不可达时不影响恢复笔记 */ }
                }
                this.cache = null;
                return true;
            },
        };
    }
}
