import { escapeRe } from "./utils.js";

const SECRET_PATTERNS = [
    /(Bearer\s+)[A-Za-z0-9._~+/-]{8,}=*/gi,
    /\bsk-(?:proj-|ant-|live-|test-)?[A-Za-z0-9_-]{12,}\b/g,
    /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{16,}\b/g,
    /\bgithub_pat_[A-Za-z0-9_]{20,}\b/g,
    /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g,
    /\bAKIA[0-9A-Z]{16}\b/g,
    /((?:ANTHROPIC|OPENAI|DEEPSEEK|DASHSCOPE|OPENROUTER|GEMINI)_(?:API_KEY|AUTH_TOKEN)\s*[:=]\s*["']?)[^\s"'`]+/gi,
    /((?:password|passwd|secret|token|api_?key)\s*[:=]\s*["']?)[A-Za-z0-9._~+/=-]{16,}/gi,
];

export function redactText(text, maxLen = 800) {
    let out = String(text ?? "");
    for (const re of SECRET_PATTERNS) out = out.replace(re, (m, p) => (p ? `${p}[REDACTED]` : "[REDACTED]"));
    out = out.trim();
    return out.length > maxLen ? `${out.slice(0, maxLen - 3)}...` : out;
}

export function deltaKey(seed) {
    const s = String(seed || "");
    const h32 = (init) => {
        let h = init;
        for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
        return (h >>> 0).toString(16).padStart(8, "0");
    };
    return (h32(0x811c9dc5) + h32(0x9e3779b1)).slice(0, 12);
}

export const BELIEF_UPDATE_RE = /(?:原来是|原来如此|原来不是|我还以为|我原以为|原以为|误以为|搞反了|弄反了|记反了|记混了|踩(?:了个?)?坑|差点(?:被|以为|掉)|不是.{1,16}而是|才发现(?:原来)?|\bturns?\s+out\b|\bused\s+to\s+think\b|\bi\s+was\s+wrong\b|\bgotcha\b|\btil\s*[:： ])/i;
export const TASTE_CHECK_RE = /(?:不要用.{1,20}(?:要用|改用|换成)|以后(?:一律|都要|不要用|别用|记住)|切记|千万(?:别|不要)|验收红线|必须先.{1,16}再|优先用.{1,16}而不是|\binstead\s+of\b|\bnever\s+use\b|\balways\s+(?:check|verify)\b|\brule\s+of\s+thumb\b)/i;

export const STOP_WORDS = new Set(["the", "and", "for", "with", "that", "this", "what", "why", "how", "does", "are", "was", "from", "into", "is", "it", "to", "of", "in", "on", "or", "an", "as", "by", "be"]);
const GENERIC_CJK_QUERY = new Set(["什么", "为什么", "怎么", "如何", "区别", "原理", "问题", "方法", "东西", "意思", "概念", "作用", "原因", "情况", "功能"]);
const REGEX_LIT_RE = /^\/(.+)\/([a-z]*)$/;
const TAG_PREFIX_RE = /^(#ct\/[a-z0-9-]+)\s*[:：]\s*(.+)$/i;
const SAFE_FLAGS = new Set(["i", "u"]);
const PASTE_USER_RE = /^\s*(?:[-*+]|\d+[.)])?\s*(?:user|me|you|human|q|用户|我|提问)\s*[:：]\s*(.*)$/i;
const PASTE_ASST_RE = /^\s*(?:[-*+]|\d+[.)])?\s*(?:assistant|ai|claude|chatgpt|gpt|gemini|bot|a|助手|回答|答)\s*[:：]\s*(.*)$/i;

export function tokenize(text) {
    const out = new Set(), s = String(text || "").toLowerCase();
    for (const m of s.matchAll(/\b[a-z0-9_+-]{2,24}\b/g)) if (!STOP_WORDS.has(m[0]) && !/^\d+$/.test(m[0])) out.add(m[0]);
    const cjk = s.replace(/[^\u4e00-\u9fff]/g, "");
    for (let i = 0; i + 1 < cjk.length; i++) out.add(cjk.slice(i, i + 2));
    return out;
}

export function jaccard(a, b) {
    if (!a.size || !b.size) return 0;
    let inter = 0;
    for (const x of a) if (b.has(x)) inter++;
    return inter / (a.size + b.size - inter);
}

export function parseCustomRules(raw, { allowTag = false } = {}) {
    const rules = [], invalid = [];
    for (const rawLine of String(raw || "").split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith("//") || /^#\s/.test(line)) continue;
        let lineTag = "", body = line;
        if (allowTag) {
            const tm = TAG_PREFIX_RE.exec(line);
            if (tm) { lineTag = tm[1].toLowerCase(); body = tm[2].trim(); }
        }
        const rm = REGEX_LIT_RE.exec(body);
        const parts = rm ? [body] : body.split(/[,，]/).map((x) => x.trim()).filter(Boolean);
        for (const part of parts) {
            let item = part, typeTag = lineTag;
            if (allowTag && !typeTag) {
                const pm = TAG_PREFIX_RE.exec(item);
                if (pm) { typeTag = pm[1].toLowerCase(); item = pm[2].trim(); }
            }
            if (!item) continue;
            const m = REGEX_LIT_RE.exec(item);
            if (m) {
                if (m[1].length > 200) { invalid.push(item); continue; }
                const flags = [...new Set([...m[2]].filter((f) => SAFE_FLAGS.has(f)))].join("");
                try {
                    rules.push({ raw: item, re: new RegExp(m[1], flags), typeTag });
                } catch { invalid.push(item); }
                continue;
            }
            if (item.length < 2 && [...item].every((ch) => ch.charCodeAt(0) <= 127)) continue;
            rules.push({ raw: item, lit: item.toLowerCase(), typeTag });
        }
    }
    return { rules, invalid };
}

export function buildCustomRuleSet(triggersRaw = "", ignoreRaw = "") {
    const t = parseCustomRules(triggersRaw, { allowTag: true });
    const g = parseCustomRules(ignoreRaw, { allowTag: false });
    return { triggers: t.rules, ignore: g.rules, invalidTriggers: t.invalid, invalidIgnore: g.invalid };
}

export function matchCustomRule(text, rules) {
    if (!rules?.length || !text) return null;
    const low = String(text).toLowerCase();
    for (const r of rules) {
        if (r.re ? r.re.test(text) : low.includes(r.lit)) return { raw: r.raw, typeTag: r.typeTag || "" };
    }
    return null;
}

export function indexExistingCards(existingCards) {
    return (existingCards || []).map((card) => {
        const text = String(card.text || "");
        return { card, low: text.toLowerCase(), tok: tokenize(text) };
    });
}

export function findExistingCardMatch(cand, candTokens, indexed) {
    if (!indexed?.length) return null;
    const qLow = String(cand?.query || "").trim().toLowerCase();
    if (qLow) {
        const isAscii = /^[a-z0-9_+-]+$/.test(qLow);
        if (isAscii && qLow.length >= 3) {
            const wordRe = new RegExp(`(^|[^a-z0-9_])${escapeRe(qLow)}($|[^a-z0-9_])`);
            const hit = indexed.find((x) => wordRe.test(x.low));
            if (hit) return { card: hit.card, ref: `${hit.card.file.path}#L${hit.card.line + 1}`, matchKind: "query" };
        } else if (!isAscii && qLow.length >= 2 && !GENERIC_CJK_QUERY.has(qLow)) {
            const hit = indexed.find((x) => x.low.includes(qLow));
            if (hit) return { card: hit.card, ref: `${hit.card.file.path}#L${hit.card.line + 1}`, matchKind: "query" };
        }
    }
    const toks = candTokens || tokenize(cand?.text || "");
    if (toks.size < 3) return null;
    let best = null, bestScore = 0;
    for (const x of indexed) {
        if (!x.tok.size) continue;
        let inter = 0;
        for (const tk of toks) if (x.tok.has(tk)) inter++;
        if (inter < 3) continue;
        const jac = inter / (toks.size + x.tok.size - inter);
        const cov = inter / Math.min(toks.size, x.tok.size);
        if (jac >= 0.28 || cov >= 0.5) {
            const score = jac + cov * 0.5;
            if (score > bestScore) { bestScore = score; best = x.card; }
        }
    }
    return best ? { card: best, ref: `${best.file.path}#L${best.line + 1}`, matchKind: "overlap" } : null;
}

export const ALPHA_TOPIC_BONUS = 12;
const OBSOLETE_TOPIC_PENALTY = 10;

export function parseDeltaLogEntries(raw) {
    const out = [];
    for (const line of String(raw || "").split(/\r?\n/)) {
        const m = /^\s*-\s+(\d{4}-\d{2}-\d{2})\s+`([A-Za-z0-9_-]+)`(.*)$/.exec(line);
        if (!m) continue;
        const tail = m[3] || "";
        const tm = /^\s*\[([a-z0-9_-]+)\]/i.exec(tail);
        const lm = /\[\[([^\]|#\r\n]+)(?:[|#][^\]]*)?\]\]/.exec(tail);
        const sm = /\s·\s([^\r\n]+)$/.exec(tail);
        const topic = lm ? lm[1].trim() : "";
        out.push({ date: m[1], key: m[2], tag: tm ? tm[1].toLowerCase() : "", topic, src: sm ? sm[1].trim() : "", line });
    }
    return out;
}

const normTopic = (s) => String(s || "").trim().split("/").pop().toLowerCase();

export function buildAlphaProfile(helpedRaw = "", retiredRaw = "") {
    const helpedTopics = new Map(), helpedKeys = new Set(), obsoleteKeys = new Set(), obsoleteTopics = new Set();
    for (const e of parseDeltaLogEntries(helpedRaw)) {
        if (e.key) helpedKeys.add(e.key);
        const tp = normTopic(e.topic);
        if (tp.length >= 2) helpedTopics.set(tp, (helpedTopics.get(tp) || 0) + 1);
    }
    for (const e of parseDeltaLogEntries(retiredRaw)) {
        if (e.tag !== "merged" && e.key && !helpedKeys.has(e.key)) obsoleteKeys.add(e.key);
        const tp = normTopic(e.topic);
        if (e.tag === "obsolete" && tp.length >= 2 && !helpedTopics.has(tp)) obsoleteTopics.add(tp);
    }
    return { helpedTopics, helpedKeys, obsoleteKeys, obsoleteTopics };
}

export function scoreAlphaSignal(cand, alphaProfile) {
    if (!cand || !alphaProfile) return { bonus: 0, helpedHits: 0, obsolete: false };
    const probes = new Set();
    for (const p of cand.projects || []) { const k = normTopic(p); if (k.length >= 2) probes.add(k); }
    for (const m of String(cand.text || "").matchAll(/\[\[([^\]|#\n]+)(?:[|#][^\]]*)?\]\]/g)) {
        const k = normTopic(m[1]);
        if (k.length >= 2) probes.add(k);
    }
    const qk = normTopic(cand.query);
    if (qk.length >= 2) probes.add(qk);
    let helpedHits = 0, hitObsolete = false;
    for (const k of probes) {
        if (alphaProfile.helpedTopics?.has(k)) helpedHits += alphaProfile.helpedTopics.get(k);
        else if (alphaProfile.obsoleteTopics?.has(k)) hitObsolete = true;
    }
    if (helpedHits > 0) return { bonus: ALPHA_TOPIC_BONUS + Math.min(6, (helpedHits - 1) * 3), helpedHits, obsolete: false };
    if (hitObsolete && cand.tier !== "P0" && !cand.isBtw) return { bonus: -OBSOLETE_TOPIC_PENALTY, helpedHits: 0, obsolete: true };
    return { bonus: 0, helpedHits: 0, obsolete: false };
}

export function countRecentEntries(raw, startIso, endIso) {
    let n = 0;
    for (const e of parseDeltaLogEntries(raw)) {
        if ((!startIso || e.date >= startIso) && (!endIso || e.date <= endIso)) n++;
    }
    return n;
}

export function extractPastedChatCandidates(raw, { todayIso = "", classifyFn, deltaKeyFn, redactFn, customRules = null } = {}) {
    const lines = String(raw || "").replace(/\r\n/g, "\n").split("\n");
    const turns = [];
    let cur = null;
    const flush = () => { if (cur && cur.buf.join("\n").trim()) turns.push({ role: cur.role, text: cur.buf.join("\n").trim() }); cur = null; };
    for (const l of lines) {
        const um = PASTE_USER_RE.exec(l), am = !um ? PASTE_ASST_RE.exec(l) : null;
        if (um) { flush(); cur = { role: "user", buf: [um[1]] }; }
        else if (am) { flush(); cur = { role: "assistant", buf: [am[1]] }; }
        else if (cur) cur.buf.push(l);
    }
    flush();

    const blocks = turns.length
        ? turns
        : String(raw || "").replace(/\r\n/g, "\n").split(/\n{2,}/).map((s) => ({ role: "user", text: s.trim() })).filter((x) => x.text);

    const out = [];
    for (let i = 0; i < blocks.length; i++) {
        if (blocks[i].role !== "user") continue;
        const cls = classifyFn(blocks[i].text, { mode: "transcript", customRules });
        if (!cls) continue;
        const nextAns = blocks[i + 1]?.role === "assistant" ? blocks[i + 1].text : "";
        out.push({
            key: deltaKeyFn(`paste\n${i + 1}\n${cls.text}`),
            tier: cls.tier, baseScore: cls.baseScore, score: cls.score, isBtw: cls.isBtw,
            source: "paste", reasons: cls.reasons, projects: [], seen: 1,
            src: `paste#T${out.length + 1}`, date: todayIso, conceptHint: cls.conceptHint, query: cls.queryHint,
            text: redactFn(cls.text, 600), answer: redactFn(nextAns, 400),
            prevAsk: "", suggestedType: cls.suggestedType,
        });
    }
    return out;
}
