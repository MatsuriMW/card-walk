var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.js
var main_exports = {};
__export(main_exports, {
  default: () => CardWalk
});
module.exports = __toCommonJS(main_exports);
var obsidian = __toESM(require("obsidian"), 1);
var import_obsidian18 = require("obsidian");

// src/card-meta.js
var CT_TAG_STRIP_RE = /[ \t]*#ct\/[a-z0-9-]+(?![\w-])/gi;
var CW_COMMENT_STRIP_RE = /[ \t]*<!--\s*cw:[\s\S]*?-->/gi;
var CW_ALLOWED_KEYS = /* @__PURE__ */ new Set(["src", "cool", "seen", "reason", "key"]);
var CT_TAG_FIND_RE = /(?:^|[\s(（「"'\x5b])(#ct\/[a-z0-9-]+)(?![\w-])/gi;
var CW_COMMENT_FIND_RE = /<!--\s*cw:([\s\S]*?)-->/g;
var FENCE_RE = /^\s*(`{3,}|~{3,})/;
function splitFenceSegments(text) {
  const lines = String(text ?? "").split("\n");
  const segs = [];
  let buf = [], inFence = false, fenceChar = "", fenceLen = 0;
  const flush = (fenced) => {
    if (buf.length) {
      segs.push({ fenced, lines: buf });
      buf = [];
    }
  };
  for (const line of lines) {
    const m = line.match(FENCE_RE);
    if (!inFence && m) {
      flush(false);
      inFence = true;
      fenceChar = m[1][0];
      fenceLen = m[1].length;
      buf.push(line);
    } else if (inFence && m && m[1][0] === fenceChar && m[1].length >= fenceLen && /^\s*$/.test(line.slice(m[0].length))) {
      buf.push(line);
      flush(true);
      inFence = false;
    } else {
      buf.push(line);
    }
  }
  flush(inFence);
  return segs;
}
function mapNonFenced(text, fn) {
  return splitFenceSegments(text).map((seg) => seg.fenced ? seg.lines.join("\n") : fn(seg.lines.join("\n"))).join("\n");
}
function parseCardTypes(raw) {
  const out = [];
  for (const row of String(raw || "").split(/\r?\n/)) {
    const line = row.trim();
    if (!line) continue;
    const m = line.match(/^([^:：]+)[:：]\s*(.+)$/);
    if (!m) continue;
    const name = m[1].trim();
    let tag = m[2].trim().toLowerCase();
    if (tag.startsWith("ct/")) tag = "#" + tag;
    if (!name || !/^#ct\/[a-z0-9-]+$/.test(tag)) continue;
    out.push({ name, tag });
  }
  return out;
}
function detectCardType(lines, chainLines, rules) {
  if (!rules?.length || !chainLines?.length) return null;
  for (const idx of chainLines) {
    const text = lines[idx];
    if (!text) continue;
    const tags = /* @__PURE__ */ new Set();
    for (const m of text.matchAll(CT_TAG_FIND_RE)) tags.add(m[1].toLowerCase());
    if (!tags.size) continue;
    const hit = rules.find((r) => tags.has(r.tag));
    if (hit) return hit;
  }
  return null;
}
function parseCwMeta(text) {
  const s = String(text ?? "");
  if (!s.includes("<!--")) return {};
  const meta = {};
  const nonFenced = splitFenceSegments(s).filter((x) => !x.fenced).map((x) => x.lines.join("\n")).join("\n");
  for (const m of nonFenced.matchAll(CW_COMMENT_FIND_RE)) {
    for (const part of m[1].split(";")) {
      const eq = part.indexOf("=");
      if (eq <= 0) continue;
      const k = part.slice(0, eq).trim();
      if (!CW_ALLOWED_KEYS.has(k) || k in meta) continue;
      meta[k] = part.slice(eq + 1).trim().replace(/%3B/gi, ";");
    }
  }
  return meta;
}
var tidyStrippedLines = (s) => s.split("\n").map((l) => l.replace(/[ \t]+$/, "")).join("\n");
function stripCwMeta(text) {
  const s = String(text ?? "");
  return s.includes("<!--") ? mapNonFenced(s, (chunk) => tidyStrippedLines(chunk.replace(CW_COMMENT_STRIP_RE, ""))) : s;
}
function stripCtTags(text) {
  const s = String(text ?? "");
  return /#ct\//i.test(s) ? mapNonFenced(s, (chunk) => tidyStrippedLines(chunk.replace(CT_TAG_STRIP_RE, ""))) : s;
}
function stripCognitiveMarks(text) {
  return stripCtTags(stripCwMeta(text));
}
var isTutorQueueLine = (line) => /^\s*-\s+\[\s\]\s+.*(?:^|\s)#ct\/tutor(?![\w-])/i.test(String(line || ""));
var SESSION_SRC_RE = /^(agy|antigravity|claude|codex|dsh|workbuddy|opencode|qoder|hermes|minimax|qwenwork|teleagent|cursor|trae|grokbot|t3code|cindy|orca|muse|kimicode|doubaowork|gemini|chatcut):([^#]+)(?:#(.+))?$/i;
function parseSrcRef(src) {
  const s = String(src || "").trim();
  if (!s) return null;
  const sm = s.match(SESSION_SRC_RE);
  if (sm) {
    return { kind: "session", client: sm[1].toLowerCase(), sid: sm[2], loc: sm[3] || "", raw: s };
  }
  const blockMatch = s.match(/^(.+?)#\^([\w-]+)$/);
  if (blockMatch) {
    return { kind: "vault", path: blockMatch[1].trim(), blockId: blockMatch[2], line: null, raw: s };
  }
  const lineMatch = s.match(/^(.+?)#L(\d+)$/i);
  if (lineMatch) {
    return { kind: "vault", path: lineMatch[1].trim(), blockId: null, line: Math.max(0, Number(lineMatch[2]) - 1), raw: s };
  }
  return { kind: "vault", path: s, blockId: null, line: null, raw: s };
}
function parseIsoUtc(iso) {
  const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return NaN;
  const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(ms);
  if (d.getUTCFullYear() !== Number(m[1]) || d.getUTCMonth() !== Number(m[2]) - 1 || d.getUTCDate() !== Number(m[3])) return NaN;
  return ms;
}
function shiftIsoDay(iso, deltaDays) {
  const ms = parseIsoUtc(iso);
  if (!Number.isFinite(ms)) return "";
  const d = new Date(ms + Number(deltaDays || 0) * 864e5);
  return [
    String(d.getUTCFullYear()).padStart(4, "0"),
    String(d.getUTCMonth() + 1).padStart(2, "0"),
    String(d.getUTCDate()).padStart(2, "0")
  ].join("-");
}
function diffIsoDays(fromIso, toIso) {
  const a = parseIsoUtc(fromIso), b = parseIsoUtc(toIso);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.round((b - a) / 864e5);
}
function setCwCool(line, nextIso) {
  const s = String(line || "");
  if (/<!--\s*cw:[\s\S]*?-->/.test(s)) {
    return s.replace(/<!--\s*cw:([\s\S]*?)-->/, (_, body) => {
      const parts = body.split(";").map((x) => x.trim()).filter(Boolean);
      const idx = parts.findIndex((x) => x.slice(0, x.indexOf("=")).trim() === "cool");
      if (idx >= 0) parts[idx] = `cool=${nextIso}`;
      else parts.push(`cool=${nextIso}`);
      return `<!-- cw:${parts.join(";")} -->`;
    });
  }
  const idMatch = s.match(/(\s+\^[\w-]+\s*)$/);
  if (idMatch) {
    return s.slice(0, idMatch.index) + ` <!-- cw:cool=${nextIso} -->` + idMatch[1];
  }
  return s.replace(/[ \t]+$/, "") + ` <!-- cw:cool=${nextIso} -->`;
}
function formatTutorPrompt(template, { typeOrTutor, contextOrSrc, text, reason }) {
  const map = {
    typeOrTutor: String(typeOrTutor || "").trim() || "-",
    contextOrSrc: String(contextOrSrc || "").trim() || "-",
    text: String(text || "").trim() || "-",
    reason: String(reason || "").trim() || "-"
  };
  return String(template || "").replace(/\{(typeOrTutor|contextOrSrc|text|reason)\}/g, (_, k) => map[k]);
}

// src/utils.js
var sleep = (ms) => new Promise((r) => setTimeout(r, ms));
var withTimeout = (promise, ms, msg = "timeout") => {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(msg)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
};
function fnv(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}
var split = (v) => String(v || "").split(/[,，\n]/).map((x) => x.trim()).filter(Boolean);
var escapeRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
var trimSlash = (s) => String(s || "").replace(/\/+$/, "");
var trimSlashes = (s) => String(s || "").replace(/^\/+|\/+$/g, "");
var withTrailingSlash = (s) => String(s || "").replace(/\/?$/, "/");
var posNum = (v, min = 1, fallback = min) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= min ? n : fallback;
};
var shortErr = (e, max = 80) => String(e?.message || e || "").slice(0, max);
var omitId = ({ id: _id, ...rest }) => rest;
var isTerminalAnswer = (x) => x?.state === "applied" || x?.state === "rejected";
function parseHash(arr) {
  const o = {};
  for (let i = 0; arr && i + 1 < arr.length; i += 2) {
    try {
      o[arr[i]] = JSON.parse(arr[i + 1]);
    } catch {
    }
  }
  return o;
}
function rng(seedStr) {
  let h = 1779033703 ^ seedStr.length;
  for (let i = 0; i < seedStr.length; i++) {
    h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353);
    h = h << 13 | h >>> 19;
  }
  return () => {
    h = Math.imul(h ^ h >>> 16, 2246822507);
    h = Math.imul(h ^ h >>> 13, 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}
function weightedShuffle(arr, rand, weight) {
  return arr.map((x) => [Math.pow(rand(), 1 / Math.max(weight(x), 1e-6)), x]).sort((a, b) => b[0] - a[0]).map((x) => x[1]);
}

// src/delta-rules.js
var SECRET_PATTERNS = [
  /(Bearer\s+)[A-Za-z0-9._~+/-]{8,}=*/gi,
  /\bsk-(?:proj-|ant-|live-|test-)?[A-Za-z0-9_-]{12,}\b/g,
  /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{16,}\b/g,
  /\bgithub_pat_[A-Za-z0-9_]{20,}\b/g,
  /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g,
  /\bAKIA[0-9A-Z]{16}\b/g,
  /((?:ANTHROPIC|OPENAI|DEEPSEEK|DASHSCOPE|OPENROUTER|GEMINI)_(?:API_KEY|AUTH_TOKEN)\s*[:=]\s*["']?)[^\s"'`]+/gi,
  /((?:password|passwd|secret|token|api_?key)\s*[:=]\s*["']?)[A-Za-z0-9._~+/=-]{16,}/gi
];
function redactText(text, maxLen = 800) {
  let out = String(text ?? "");
  for (const re of SECRET_PATTERNS) out = out.replace(re, (m, p) => p ? `${p}[REDACTED]` : "[REDACTED]");
  out = out.trim();
  return out.length > maxLen ? `${out.slice(0, maxLen - 3)}...` : out;
}
function deltaKey(seed) {
  const s = String(seed || "");
  const h32 = (init) => {
    let h = init;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(16).padStart(8, "0");
  };
  return (h32(2166136261) + h32(2654435761)).slice(0, 12);
}
var BELIEF_UPDATE_RE = /(?:原来是|原来如此|原来不是|我还以为|我原以为|原以为|误以为|搞反了|弄反了|记反了|记混了|踩(?:了个?)?坑|差点(?:被|以为|掉)|不是.{1,16}而是|才发现(?:原来)?|\bturns?\s+out\b|\bused\s+to\s+think\b|\bi\s+was\s+wrong\b|\bgotcha\b|\btil\s*[:： ])/i;
var TASTE_CHECK_RE = /(?:不要用.{1,20}(?:要用|改用|换成)|以后(?:一律|都要|不要用|别用|记住)|切记|千万(?:别|不要)|验收红线|必须先.{1,16}再|优先用.{1,16}而不是|\binstead\s+of\b|\bnever\s+use\b|\balways\s+(?:check|verify)\b|\brule\s+of\s+thumb\b)/i;
var STOP_WORDS = /* @__PURE__ */ new Set(["the", "and", "for", "with", "that", "this", "what", "why", "how", "does", "are", "was", "from", "into", "is", "it", "to", "of", "in", "on", "or", "an", "as", "by", "be"]);
var GENERIC_CJK_QUERY = /* @__PURE__ */ new Set(["什么", "为什么", "怎么", "如何", "区别", "原理", "问题", "方法", "东西", "意思", "概念", "作用", "原因", "情况", "功能"]);
var REGEX_LIT_RE = /^\/(.+)\/([a-z]*)$/;
var TAG_PREFIX_RE = /^(#ct\/[a-z0-9-]+)\s*[:：]\s*(.+)$/i;
var SAFE_FLAGS = /* @__PURE__ */ new Set(["i", "u"]);
var PASTE_USER_RE = /^\s*(?:[-*+]|\d+[.)])?\s*(?:user|me|you|human|q|用户|我|提问)\s*[:：]\s*(.*)$/i;
var PASTE_ASST_RE = /^\s*(?:[-*+]|\d+[.)])?\s*(?:assistant|ai|claude|chatgpt|gpt|gemini|bot|a|助手|回答|答)\s*[:：]\s*(.*)$/i;
function tokenize(text) {
  const out = /* @__PURE__ */ new Set(), s = String(text || "").toLowerCase();
  for (const m of s.matchAll(/\b[a-z0-9_+-]{2,24}\b/g)) if (!STOP_WORDS.has(m[0]) && !/^\d+$/.test(m[0])) out.add(m[0]);
  const cjk = s.replace(/[^\u4e00-\u9fff]/g, "");
  for (let i = 0; i + 1 < cjk.length; i++) out.add(cjk.slice(i, i + 2));
  return out;
}
function parseCustomRules(raw, { allowTag = false } = {}) {
  const rules = [], invalid = [];
  for (const rawLine of String(raw || "").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("//") || /^#\s/.test(line)) continue;
    let lineTag = "", body = line;
    if (allowTag) {
      const tm = TAG_PREFIX_RE.exec(line);
      if (tm) {
        lineTag = tm[1].toLowerCase();
        body = tm[2].trim();
      }
    }
    const rm = REGEX_LIT_RE.exec(body);
    const parts = rm ? [body] : body.split(/[,，]/).map((x) => x.trim()).filter(Boolean);
    for (const part of parts) {
      let item = part, typeTag = lineTag;
      if (allowTag && !typeTag) {
        const pm = TAG_PREFIX_RE.exec(item);
        if (pm) {
          typeTag = pm[1].toLowerCase();
          item = pm[2].trim();
        }
      }
      if (!item) continue;
      const m = REGEX_LIT_RE.exec(item);
      if (m) {
        if (m[1].length > 200) {
          invalid.push(item);
          continue;
        }
        const flags = [...new Set([...m[2]].filter((f) => SAFE_FLAGS.has(f)))].join("");
        try {
          rules.push({ raw: item, re: new RegExp(m[1], flags), typeTag });
        } catch {
          invalid.push(item);
        }
        continue;
      }
      if (item.length < 2 && [...item].every((ch) => ch.charCodeAt(0) <= 127)) continue;
      rules.push({ raw: item, lit: item.toLowerCase(), typeTag });
    }
  }
  return { rules, invalid };
}
function buildCustomRuleSet(triggersRaw = "", ignoreRaw = "") {
  const t2 = parseCustomRules(triggersRaw, { allowTag: true });
  const g = parseCustomRules(ignoreRaw, { allowTag: false });
  return { triggers: t2.rules, ignore: g.rules, invalidTriggers: t2.invalid, invalidIgnore: g.invalid };
}
function matchCustomRule(text, rules) {
  if (!rules?.length || !text) return null;
  const low = String(text).toLowerCase();
  for (const r of rules) {
    if (r.re ? r.re.test(text) : low.includes(r.lit)) return { raw: r.raw, typeTag: r.typeTag || "" };
  }
  return null;
}
function indexExistingCards(existingCards) {
  return (existingCards || []).map((card) => {
    const text = String(card.text || "");
    return { card, low: text.toLowerCase(), tok: tokenize(text) };
  });
}
function findExistingCardMatch(cand, candTokens, indexed) {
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
      if (score > bestScore) {
        bestScore = score;
        best = x.card;
      }
    }
  }
  return best ? { card: best, ref: `${best.file.path}#L${best.line + 1}`, matchKind: "overlap" } : null;
}
var ALPHA_TOPIC_BONUS = 12;
var OBSOLETE_TOPIC_PENALTY = 10;
function parseDeltaLogEntries(raw) {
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
var normTopic = (s) => String(s || "").trim().split("/").pop().toLowerCase();
function buildAlphaProfile(helpedRaw = "", retiredRaw = "") {
  const helpedTopics = /* @__PURE__ */ new Map(), helpedKeys = /* @__PURE__ */ new Set(), obsoleteKeys = /* @__PURE__ */ new Set(), obsoleteTopics = /* @__PURE__ */ new Set();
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
function scoreAlphaSignal(cand, alphaProfile) {
  if (!cand || !alphaProfile) return { bonus: 0, helpedHits: 0, obsolete: false };
  const probes = /* @__PURE__ */ new Set();
  for (const p of cand.projects || []) {
    const k = normTopic(p);
    if (k.length >= 2) probes.add(k);
  }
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
function countRecentEntries(raw, startIso, endIso) {
  let n = 0;
  for (const e of parseDeltaLogEntries(raw)) {
    if ((!startIso || e.date >= startIso) && (!endIso || e.date <= endIso)) n++;
  }
  return n;
}
function extractPastedChatCandidates(raw, { todayIso = "", classifyFn, deltaKeyFn, redactFn, customRules = null } = {}) {
  const lines = String(raw || "").replace(/\r\n/g, "\n").split("\n");
  const turns = [];
  let cur = null;
  const flush = () => {
    if (cur && cur.buf.join("\n").trim()) turns.push({ role: cur.role, text: cur.buf.join("\n").trim() });
    cur = null;
  };
  for (const l of lines) {
    const um = PASTE_USER_RE.exec(l), am = !um ? PASTE_ASST_RE.exec(l) : null;
    if (um) {
      flush();
      cur = { role: "user", buf: [um[1]] };
    } else if (am) {
      flush();
      cur = { role: "assistant", buf: [am[1]] };
    } else if (cur) cur.buf.push(l);
  }
  flush();
  const blocks = turns.length ? turns : String(raw || "").replace(/\r\n/g, "\n").split(/\n{2,}/).map((s) => ({ role: "user", text: s.trim() })).filter((x) => x.text);
  const out = [];
  for (let i = 0; i < blocks.length; i++) {
    if (blocks[i].role !== "user") continue;
    const cls = classifyFn(blocks[i].text, { mode: "transcript", customRules });
    if (!cls) continue;
    const nextAns = blocks[i + 1]?.role === "assistant" ? blocks[i + 1].text : "";
    out.push({
      key: deltaKeyFn(`paste
${i + 1}
${cls.text}`),
      tier: cls.tier,
      baseScore: cls.baseScore,
      score: cls.score,
      isBtw: cls.isBtw,
      source: "paste",
      reasons: cls.reasons,
      projects: [],
      seen: 1,
      src: `paste#T${out.length + 1}`,
      date: todayIso,
      conceptHint: cls.conceptHint,
      query: cls.queryHint,
      text: redactFn(cls.text, 600),
      answer: redactFn(nextAns, 400),
      prevAsk: "",
      suggestedType: cls.suggestedType
    });
  }
  return out;
}

// src/delta-draft.js
var sanitizeCwVal = (s) => String(s || "").replace(/-->/g, "->").replace(/[\r\n]+/g, " ").trim().replace(/;/g, "%3B");
function buildCwComment({ src = "", cool = "", seen = 1, reason = "", key = "" } = {}) {
  const parts = [src && `src=${sanitizeCwVal(src)}`, seen > 1 && `seen=${seen}`, cool && `cool=${sanitizeCwVal(cool)}`, reason && `reason=${sanitizeCwVal(reason)}`, key && `key=${sanitizeCwVal(key)}`].filter(Boolean);
  return parts.length ? `<!-- cw:${parts.join(";")} -->` : "";
}
var QUESTION_CLAUSE_LEAD_RE = /^(?:为什么|为啥|为何|怎么|如何|原以为|我以为|误以为|是不是|能不能|要不要|有没有|\bwhy\b|\bhow\b|\bwhat\b)/i;
function buildTemplateDraft(cand, { coolIso = "", style = "card", typeTag = "", reasonLabel = "" } = {}) {
  const tag = /^#ct\/[a-z0-9-]+$/i.test(typeTag) ? typeTag.toLowerCase() : cand.suggestedType || "#ct/term";
  const cw = buildCwComment({ src: cand.src, cool: coolIso, seen: cand.seen, reason: reasonLabel || (cand.isBtw ? "/btw" : ""), key: cand.key });
  const q = String(cand.text || "").replace(/\s+/g, " ").trim(), ans = String(cand.answer || "").replace(/\r\n/g, "\n").trim();
  const hasWiki = /\[\[[^\]\n]+\]\]/.test(q);
  const proj = String(cand.projects?.[0] || "").replace(/[[\]]/g, "").trim();
  const hint = String(cand.conceptHint || "").replace(/[[\]]/g, "").replace(/\s+/g, " ").trim();
  const qHint = String(cand.query || "").replace(/[[\]]/g, "").replace(/\s+/g, " ").trim();
  const qStem = q.replace(/[？?。！!]+$/g, "").trim();
  const cleanQuery = qHint && qHint.length <= 20 && qHint !== qStem && !/[？?。！!；;：:，,]/.test(qHint) && !QUESTION_CLAUSE_LEAD_RE.test(qHint) ? qHint : "";
  const topic = proj || (hint.length <= 24 ? hint : "") || cleanQuery;
  const linkPrefix = !hasWiki && topic ? `[[${topic}]] ` : "";
  if (style === "cloze") {
    const ansOne = (ans.split("\n")[0] || topic || "核心要点").replace(/==/g, "").slice(0, 120);
    return `- ${linkPrefix}${q}：==${ansOne}== ${tag}${cw ? " " + cw : ""}`;
  }
  const bodyLine = ans ? ans.split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 3).join(" ") : "（待补充核心答案）";
  return `- ${linkPrefix}${q} ${tag} #card${cw ? " " + cw : ""}
  - ${bodyLine}`;
}
function buildTutorQueueLine(cand, { todayIso = "", reasonLabel = "" } = {}) {
  const cw = buildCwComment({ src: cand.src, cool: todayIso, seen: cand.seen, reason: reasonLabel || (cand.isBtw ? "/btw" : ""), key: cand.key });
  const summary = String(cand.text || "").replace(/\s+/g, " ").trim().slice(0, 110);
  return `- [ ] ${cand.projects?.[0] ? `[[${cand.projects[0]}]] ` : ""}${summary} #ct/tutor${cw ? " " + cw : ""}`;
}
function buildDeltaCardPrompt(cand, { langCode = "zh", coolIso = "" } = {}) {
  const cw = buildCwComment({ src: cand.src, cool: coolIso, seen: cand.seen, reason: cand.isBtw ? "/btw" : "", key: cand.key });
  const zh = langCode === "zh";
  return [
    zh ? "请把下面的提问与回答改写成 1 张原子化 Obsidian 闪卡（纯 Markdown 列表，不要代码块包裹）：" : "Rewrite the Q&A below into 1 atomic Obsidian flashcard (plain Markdown list, no code fence):",
    zh ? "- 问答卡格式：`- 题目 #ct/term #card` 换行 `  - 答案`（`#ct/*` 必须在 `#card` 之前，可选 `#ct/term | #ct/contrast | #ct/correction | #ct/check`）" : "- Q&A: `- Question #ct/term #card` then `  - Answer` (`#ct/*` MUST precede `#card`)",
    zh ? "- 或挖空卡格式：`- 命题里挖出 1-2 个 ==关键概念== #ct/term`" : "- Or cloze: `- Statement with ==key concept== #ct/term`",
    zh ? `- 保留真实概念双链 \`[[概念]]\`，并在第一行末尾附上：\`${cw}\`` : `- Keep relevant \`[[Concept]]\` wikilinks and append on line 1: \`${cw}\``,
    `${zh ? "提问" : "Question"}：${cand.text}`,
    cand.prevAsk ? `${zh ? "前文追问" : "Prior turn"}：${cand.prevAsk}` : "",
    cand.answer ? `${zh ? "参考回答" : "Answer context"}：${cand.answer}` : ""
  ].filter(Boolean).join("\n");
}
function buildBatchDeltaPrompt(cands, { langCode = "zh", todayIso = "", coolIso = "", inboxFolder = "Card Inbox" } = {}) {
  const list = (cands || []).slice(0, 8).map((c, idx) => `${idx + 1}. [${c.isBtw ? "/btw · " : ""}${c.tier}] (${c.src}) ${c.text}${c.answer ? `
   Ans: ${c.answer.slice(0, 180)}` : ""}`).join("\n");
  return langCode === "zh" ? `请按 Cognitive Delta 4 桶规则分流以下近期提问（重点关注 \`/btw\` 旁问），严格控制在 1-2 张 SRS 草稿并写入 \`${inboxFolder}/${todayIso}.md\`（#ct/* 在 #card 前，附 \`<!-- cw:src=...;cool=${coolIso};key=... -->\`），概念心智模型写入 \`${inboxFolder}/Tutor Queue.md\`：
${list}` : `Triage the recent questions below into Cognitive Delta buckets (prioritizing \`/btw\` side-questions). Keep SRS drafts to 1-2 cards in \`${inboxFolder}/${todayIso}.md\` (#ct/* before #card, with \`<!-- cw:src=...;cool=${coolIso};key=... -->\`) and route mental models to \`${inboxFolder}/Tutor Queue.md\`:
${list}`;
}
function normalizeLlmDraft(rawReply, cand, { coolIso = "", reasonLabel = "" } = {}) {
  const text = String(rawReply || "").trim().replace(/^```(?:markdown|md)?\s*\r?\n/i, "").replace(/\r?\n```\s*$/, "").trim();
  if (!text) return buildTemplateDraft(cand, { coolIso, reasonLabel });
  const lines = text.split(/\r?\n/);
  if (!/^\s*(?:[-*+]|\d+[.)])\s+/.test(lines[0])) lines[0] = `- ${lines[0].trimStart()}`;
  lines[0] = lines[0].replace(/(#(?:card|flashcard|reversed)(?:-\w+)?)\s+(#ct\/[a-z0-9-]+)/i, "$2 $1");
  if (!/<!--\s*cw:/.test(lines[0])) {
    const cw = buildCwComment({ src: cand.src, cool: coolIso, seen: cand.seen, reason: reasonLabel || (cand.isBtw ? "/btw" : ""), key: cand.key });
    if (cw) {
      const bid = lines[0].match(/(\s+\^[\w-]+\s*)$/);
      lines[0] = bid ? `${lines[0].slice(0, bid.index)} ${cw}${bid[1]}` : `${lines[0].replace(/[ \t]+$/, "")} ${cw}`;
    }
  }
  return lines.join("\n");
}
function splitBeliefArrow(raw) {
  const m = /^([\s\S]+?)\s*(?:->|→)\s*([\s\S]+)$/.exec(String(raw || "").trim());
  if (!m) return null;
  const before = m[1].trim(), after = m[2].trim();
  return before && after ? { before, after } : null;
}
function buildBeliefTemplate(before, after, { coolIso = "", src = "", key = "", reasonLabel = "", langCode = "zh" } = {}) {
  const b = String(before || "").trim(), a = String(after || "").trim();
  if (!b || !a) return "";
  const cw = buildCwComment({ src, cool: coolIso, seen: 1, reason: reasonLabel, key });
  const stem = langCode === "zh" ? `原以为${b.replace(/^原以为\s*/, "")}，实际是？` : `I thought ${b} — what actually happens?`;
  const ans = langCode === "zh" ? `实际：${a.replace(/^实际[：:]?\s*/, "")}` : `Turns out: ${a}`;
  return `- ${stem} #ct/correction #card${cw ? " " + cw : ""}
  - ${ans}`;
}
function buildDeepDeltaPrompt(transcriptText, { langCode = "zh", coolIso = "", inboxFolder = "Card Inbox" } = {}) {
  const zh = langCode === "zh";
  const body = String(transcriptText || "").trim().slice(0, 12e3);
  return zh ? `请从下面这段人机对话中**仅提炼 1–3 条高 Alpha 的非显性认知增量**（只留：1. 信念反转「原以为 X，实际 Y」；2. 你或用户在方案权衡/审稿时体现的品味与取舍边界；3. 隐蔽坑点与验收红线；**严禁收录**随手可查的 API 语法或一次性调试噪音）。直接输出纯 Markdown 列表卡片（不要代码块，\`#ct/correction\` / \`#ct/check\` / \`#ct/contrast\` 放在 \`#card\` 之前，第一行末尾带 \`<!-- cw:src=paste;cool=${coolIso};reason=深度挖掘 -->\`；写入目标：\`${inboxFolder}\`）：

${body}` : `Extract ONLY 1–3 high-Alpha implicit Cognitive Deltas from the human–AI dialogue below (focus purely on: 1. belief reversals "thought X, actually Y"; 2. taste/tradeoff rules from rejected options; 3. subtle edge cases & review redlines; SKIP trivial syntax lookups and one-off debug noise). Output ONLY plain Markdown list cards (no code fences, put \`#ct/correction\` / \`#ct/check\` / \`#ct/contrast\` before \`#card\`, append \`<!-- cw:src=paste;cool=${coolIso};reason=DeepMine -->\` on line 1; target: \`${inboxFolder}\`):

${body}`;
}
function parseMultiDraftReply(rawReply, { src = "paste", coolIso = "", reasonLabel = "AI" } = {}) {
  const stripped = String(rawReply || "").trim().replace(/^```(?:markdown|md)?\s*\r?\n/i, "").replace(/\r?\n```\s*$/, "").trim();
  if (!stripped) return [];
  const blocks = [];
  let buf = [];
  for (const line of stripped.split(/\r?\n/)) {
    if (/^(?:[-*+]|\d+[.)])\s+/.test(line) && buf.length) {
      blocks.push(buf.join("\n"));
      buf = [line];
    } else if (buf.length || line.trim()) {
      buf.push(line);
    }
  }
  if (buf.length) blocks.push(buf.join("\n"));
  return blocks.map((b) => b.trim()).filter((b) => b && (/#(?:card|flashcard|reversed)\b/i.test(b) || /==[^=\n]+==/.test(b) || /#ct\//i.test(b))).slice(0, 5).map((b) => normalizeLlmDraft(b, { src, seen: 1, key: deltaKey(`paste-ai
${b}`) }, { coolIso, reasonLabel }));
}
function buildConsolidatePrompt(blocks, { langCode = "zh", coolIso = "" } = {}) {
  const zh = langCode === "zh";
  const list = (blocks || []).slice(0, 5).map((b, i) => `### ${i + 1}
${String(b || "").trim()}`).join("\n\n");
  return zh ? `请将下面 ${Math.min(5, (blocks || []).length)} 张零散认知卡压缩合并为 **1 张**更高层的心智模型、对比辨析或验收清单卡（纯 Markdown 列表，不要代码块；保留核心 \`[[双链]]\`，\`#ct/check\` / \`#ct/contrast\` / \`#ct/correction\` 写在 \`#card\` 之前，第一行末尾保留或附上 \`<!-- cw:cool=${coolIso};reason=多卡合并 -->\`）：

${list}` : `Consolidate the ${Math.min(5, (blocks || []).length)} granular cards below into **1** higher-level mental model, contrast, or check card (plain Markdown list, no code fence; preserve key \`[[wikilinks]]\`, put \`#ct/check\` / \`#ct/contrast\` / \`#ct/correction\` before \`#card\`, and keep \`<!-- cw:cool=${coolIso};reason=Consolidated -->\` on line 1):

${list}`;
}
function buildConsolidateTemplate(blocks, { coolIso = "", langCode = "zh" } = {}) {
  const zh = langCode === "zh";
  const items = (blocks || []).slice(0, 5).map((b) => String(b || "").split(/\r?\n/)[0]?.replace(/^\s*(?:[-*+]|\d+[.)])\s+/, "").replace(/\s*<!--\s*cw:[\s\S]*?-->/g, "").trim()).filter(Boolean);
  if (!items.length) return "";
  const cw = buildCwComment({ cool: coolIso, reason: zh ? "多卡合并" : "Consolidated", key: deltaKey(`merge
${items.join("\n")}`) });
  const head = zh ? `- [[认知合并]] 以下 ${items.length} 条经验背后的共同验收原则是什么？ #ct/check #card` : `- [[Consolidated]] What shared check principle unifies these ${items.length} notes? #ct/check #card`;
  return `${head}${cw ? " " + cw : ""}
${items.map((x) => `  - ${x}`).join("\n")}`;
}

// src/delta.js
var BTW_WEIGHT_BONUS = 15;
var SYSTEM_PREFIX_RE = /^(?:\[E2E-TEST-TMP\]|<SYSTEM_MESSAGE>|\[plan review\]|<task-notification>|<command-|<local-command|<system-reminder|# AGENTS\.md\b|<environment_context>|<INSTRUCTIONS>|<permissions|<user_instructions>)/i;
var DSH_BTW_ZH_RE = /^你是专注解答旁问的独立专家。[\s\S]*?不要在回答中重复无关的主会话内容。\s*([\s\S]*)$/;
var DSH_BTW_EN_RE = /^You are a focused side-question expert\.[\s\S]*?Do not include unrelated main-session content\.\s*([\s\S]*)$/;
var CLAUDE_CMD_BTW_RE = /<command-name>\s*\/?btw\s*<\/command-name>/i;
var CLAUDE_CMD_ARGS_RE = /<command-args>([\s\S]*?)<\/command-args>/i;
var LITERAL_BTW_RE = /^\s*\/btw(?=$|[\s:：])(?:[:：\s]+([\s\S]*))?$/i;
var CONCEPT_Q_RE = /(?:是什么(?:意思|东西|概念|原理|机制|作用)?|什么是|啥意思|什么叫|什么意思|帮我解释|解释一下|科普一下|讲讲|介绍一下|怎么理解|如何理解|\bwhat\s+(?:is|are|does)\b|\bexplain\b|\bhow\s+does\b)/i;
var CONCEPT_HINT_RE = /(?:^|[\n，。！？：:；;「」"'])([^\n，。！？：:；;「」"']{1,40}?)\s*(?:是什么(?:意思|东西|概念|原理|机制|作用)?|啥意思|什么意思)/;
var CONCEPT_LEAD_HINT_RE = /(?:什么是|什么叫(?:做|作)?|帮我解释(?:一下)?|解释一下|科普一下|讲讲|介绍一下)\s*[「“『"'`]?([^\n，。！？?：:；;「」“”『』"'`]{2,36})/;
var QUOTED_CONCEPT_RE = /[「“『"']([^「」“”『』"'\n]{2,32})[」”』"']\s*(?:是什么(?:意思|东西|概念|原理|机制|作用)?|啥意思|什么意思)/;
var CONFUSE_Q_RE = /(?:没看懂|看不懂|不太懂|不懂|没理解|没明白|不太明白|不清楚|不知道它?(?:到底)?(?:干了|做了|是|怎么)|换个说法|举个例子|通俗(?:点|一点)|展开说说|能具体说)/i;
var CONTRAST_Q_RE = /(?:为什么|为啥|为何|有什么(?:区别|不同|差异|变化|优缺点|好处|坏处|坑|关系|影响)|改之前和改之后|前后有什么变化|和.{1,20}的区别|\bvs\.?\b|底层(?:原理|机制)|trade-?off|\bwhy\s+(?:is|are|does|do|did|not)\b|\bdifference\s+between\b)/i;
var HYPOTHESIS_Q_RE = /(?:还有人用吗|应该不用了|是不是意味着|原以为|我以为|原来不是|不是.{1,16}而是|误以为|难道不是|是这样吗|对不对|对吧|是吧|算是.{1,12}(?:吗|[?？])|\bright\s*\?|\bcorrect\s*\?)/i;
var WORK_STATUS_RE = /(?:装好了(?:吧|吗)|已经安装了|好了吗|好了没|做完了没|完事了吗|快点做完|跑完了吗|弄了吗|有改动吗|发吧|提交发版|推上去|要不要|有没有必要|怎么改呢|怎么修|现在进度|在哪(?:里|儿)?|还有什么(?:需要|可以|没有)?(?:优化|改进|问题|改动|要改|要修|去掉|增加))/i;
var TRIVIAL_ACK_RE = /^(?:ok|okay|yes|no|thx|thanks|got it|continue|go|done|好的|好吧|行|行吧|可以|谢谢|收到|继续|发吧|提交|\d+)$/i;
var QUOTE_STRIP_RE = /“[^”]{0,800}”|「[^」]{0,800}」|『[^』]{0,800}』|"[^"\n]{0,400}"/g;
var JOURNAL_META_RE = /(?:^(?:\d+[.)]\s*)?(?:我今天问出了|card walk[，,]|推翻你原本假设|录制视频|做视频|自动进阶版)|我来跟你讲一讲|我们来聊一聊|不如我们从.{0,12}来说一下|做口播视频|（\*\*.*\*\*）)/i;
var JOURNAL_END_Q_RE = /(?:是什么(?:意思)?|啥意思|什么意思|怎么理解|如何理解)$/;
var DOC_WRAPPER_RE = /(?:(?:看下|看看|读一下|评估一下|审视一下|审查一下|分析一下|改一下|润色一下|总结一下|翻译一下).{0,16}(?:以下|下面|这篇|这段|这个)?(?:文章|稿子|文稿|口播稿|视频稿|文案|脚本|对话|内容|截图|代码|PR|diff)|这篇文章写的怎么样|我又写了一篇稿子|帮我改稿|做口播视频的话|用来发在.{0,16}(?:稿子|文章|文案)|给出(?:你的)?(?:看法|评价|反馈)|给个评价|我来跟你讲一讲|审视一下.*(?:有没有|还有什么).*优化)/i;
var TASK_CLAUSE_RE = /^(?:\/[a-z][\w-]*|帮我(?:把.{1,24}[改删移换加调]|改|写|修|删|查|审|评估|总结|翻译|润色|重排|整理|跑|提交|发版|部署|新建|创建|生成|重构|优化|实现|检查)|把.{1,40}(?:删了|删掉|改了|改掉|改成|移到|替换|去掉|合并|拆开|提交|推上去)|(?:请|麻烦)?(?:给出|给个)(?:你的)?(?:看法|评价|建议|反馈)|(?:继续|直接)?(?:往下做|按照?.*来改|部署上线|提交发版|审查一下|优化一下|改一下|修一下|重构一下|跑一下测试|走\s*[\w-]*skill))|(?:优化一下|审查一下|改一下|修一下|删了|删掉|部署上线|提交发版|来改|给出(?:你的)?看法|给个评价|走\s*[\w-]*skill)[。！!吧啊呀]*$/i;
var META_PAREN_RE = /[（(][^）)\n]{0,60}(?:触发|生效|调用|命中|有没有走|走了|skill|hook|tool|plugin|debug)[^）)\n]{0,40}[）)]/gi;
var LEAD_FILLER_RE = /^(?:(?:(?:另外|顺便|对了|还有|此外|顺带|不过|那么|那|顺手)(?:问一下|问下|请教一下|请教下)?[，,、:\s]*)|(?:(?:also|btw|by the way|side question)[,:\s]+))+/i;
var POLITE_LEAD_RE = /^(?:请问|帮我问下|教我(?:一下)?|教教我)\s*(?=(?:什么|为啥|为什么|为何|怎么|如何|啥))/;
var RHETORICAL_LEAD_RE = /^(?:比如|例如|举例来说|譬如)[，,\s:：]?/;
var BARE_Q_RE = /^(?:什么|啥|为什么|为啥|为何|怎么|如何|是)?(?:意思|概念|原理|东西|呢|呀|啊|吗)?[?？]*$/;
var ENG_CODE_RE = /(?:\b[\w.-]+\.(?:m?js|cjs|tsx?|jsx?|py|go|rs|java|swift|kt|rb|php|css|scss|html?|jsonc?|ya?ml|toml|lock|mdx?|sh|zsh|bash|sql|plist|xml|ini|cfg|conf|env|log|csv|txt|png|jpe?g|webp|gif|svg|pdf|mp4|mov)\b|https?\\?:\/\/|(?:^|[\s「（("'`])(?:~\/|\/(?:Users|home|etc|var|tmp|opt)\/|(?:src|test|scripts|docs|dist|build)\/[\w.-]+)|(?:^|\s)--[a-z][a-z0-9-]+|\b[a-z]{2,}[A-Z][a-z][A-Za-z0-9]*\b|\b[A-Z][A-Z0-9]*_[A-Z0-9_]{2,}\b|\b[a-z][a-z0-9]*_[a-z0-9_]{2,}\b|\b[A-Za-z_]\w*\([^)\n\u4e00-\u9fff]{0,40}\)|(?:^|[^\w-])(?:[\w-]+-(?:lint|arch|check|test|sync|build|deploy|hook|cli|mcp|skill|script|config|plugin|guard|modal|panel)|(?:lint|check|build|deploy|test|sync)-[a-z0-9-]+)\b)/;
var ENG_OPS_RE = /(?:hook\s*误报|被拦截|报错|崩溃|不生效|没生效|不触发|触发.{1,28}了吗|仍未开启|未开启|尚未实现|还没做到|支不支持|不支持吗|兼容吗|在哪(?:里|儿)?同步|什么功能[，,]?在哪里|哪个文件|哪一行|什么项目提供|哪个插件|我(?:的)?电脑[上里]|本地(?:环境|配置|仓库|路径)|(?:改动|修改|重构|审查|提交|升级|合并).{0,12}(?:之后|后|完).{0,16}(?:变得怎么样|怎么样了|有什么变化|干了些什么)|不知道它?(?:到底)?(?:干了|做了)些?什么|结合现在(?:的)?实现|哪些已经能用|最少还要补什么|具体要怎么交接|怎么(?:配置|安装|部署|启动|排查|修|改)|如何修复)/i;
var CONTEXT_Q_RE = /(?:^(?:这人|这个人|他|她|对方|楼主|评论区|上面这(?:句|段)).{0,16}(?:想要|说|指|问|表达|意思)|这(?:个|张|条|段|幅)?(?:表情包|梗图|截图|图片|照片|视频|音频|报错|日志|警告|链接|帖子|评论|消息|邮件|报错信息)是什么(?:意思)?)/;
var DREAM_AI_CODE_RE = /(?:\b[\w-]+\.(?:js|mjs|ts|py|json|md|css|sh)\b|主包|体积红线|计时漏判|仅约\s*\d+\s*KB|插件配置|环境变量|硬编码路径|发版前|检查清单|版本号|双目标构建|脱敏校验|不可共享|绕法|快捷键|Windows\s*runner|POSIX\s*路径|path\.resolve|默认展开|折叠的空栏|点击.{0,8}按钮|设置\s*[→>])/i;
var TERM_FIX_RE = /^(?:术语更正|術語更正)[：:]\s*([^=＝]{1,72})[=＝]\s*(.{2,320})$/;
var VERIFY_OK_RE = /^(?:验收通过|驗收通過|验证通过|驗證通過|已实测|已實測)[：:]\s*(.{4,450})$/;
var PIN_MARK_RE = /^(?:Pin[：:\s]|📌\s*)(.{4,450})$/i;
var DIGEST_HEAD_RE = /^\s*-\s+昨天的问题[｜|](.*)$/;
var DISMISSED_RE = /^\s*-\s+(\d{4}-\d{2}-\d{2})\s+`([A-Za-z0-9_-]+)`/;
var INTERNAL_ID_RE = /^(?:ad|agy|claude|codex|dsh|cursor|trae|mem)-/i;
var AI_HEAD_RE = /^\s*(?:[-*+]|\d+[.)])\s+(?:(?:\[[ xX]\]|TODO|DOING|DONE|PAUSED|TOREVIEW|FAILED|CANCELLED|CANCELED|SUSPENDED)\s+)*(?:\*{0,2}\d{1,2}[:：]\d{2}(?:\s*[-–~～到至]\s*\d{1,2}[:：]\d{2})?\*{0,2}\s+)?🤖(?:\s|$)/i;
var AI_ROUND_RE = /^\s*(?:[-*+]|\d+[.)])\s+第\d+轮[：:]\s*\*\*任务\*\*[：:]\s*([\s\S]*?)(?:[；;]\s*\*\*结论\*\*[：:]\s*([\s\S]*?))?(?:\s*<!--[\s\S]*?-->)?\s*$/;
var BTW_LOG_RE = /^\s*(?:[-*+]|\d+[.)])\s+💡\s*(?:旁问|Side Q)[：:]/;
var EXPLICIT_CHILD_RE = /^\s*(?:[-*+]|\d+[.)])\s+(?:❓(?:\s|$)|📌\s*|(?:Pin|术语更正|術語更正|验收通过|驗收通過|验证通过|驗證通過|已实测|已實測)[：:\s])/i;
var CARD_OR_CLOZE_RE = /==[^=\n]+==|(?:^|\s)#card(?:\s|$)/;
function unwrapPromptWrappers(raw) {
  const s = String(raw || ""), m = s.match(/<(?:user_message|user_query|USER_REQUEST)>\s*([\s\S]*?)\s*<\/(?:user_message|user_query|USER_REQUEST)>/i);
  return (m && m[1].trim() ? m[1] : s).replace(/<system-reminder\b[^>]*>[\s\S]*?<\/system-reminder>/gi, "").replace(/<(?:ADDITIONAL_METADATA|USER_SETTINGS_CHANGE|CONTEXT_SUMMARY|environment_context|user_instructions)\b[^>]*>[\s\S]*?<\/(?:ADDITIONAL_METADATA|USER_SETTINGS_CHANGE|CONTEXT_SUMMARY|environment_context|user_instructions)>/gi, "").trim();
}
function parseBtwInput(raw) {
  const s = String(raw || "");
  if (CLAUDE_CMD_BTW_RE.test(s)) {
    const am = CLAUDE_CMD_ARGS_RE.exec(s);
    const body = am ? am[1] : s.replace(/<command-(?:name|message|args)>[\s\S]*?<\/command-(?:name|message|args)>/gi, "");
    return { isBtw: true, text: unwrapPromptWrappers(body), origin: "slash-btw" };
  }
  const cleaned = unwrapPromptWrappers(s), dm = DSH_BTW_ZH_RE.exec(cleaned) || DSH_BTW_EN_RE.exec(cleaned);
  if (dm) return { isBtw: true, text: dm[1].trim(), origin: "dsh-btw" };
  const lm = LITERAL_BTW_RE.exec(cleaned);
  return lm ? { isBtw: true, text: String(lm[1] || "").trim(), origin: "slash-btw" } : { isBtw: false, text: cleaned, origin: "" };
}
function stripPrefixes(line) {
  return String(line || "").split(/\r?\n/, 1)[0].trim().replace(/^(?:[-*+]\s+)?(?:\d+[.)]\s+)?/, "").replace(/^(?:\[[ xX]\]\s+)?(?:(?:TODO|DOING|DONE|PAUSED|TOREVIEW|FAILED|CANCELLED|CANCELED|SUSPENDED)\s+)?/i, "").replace(/^(?:🤖\s*)?(?:\*{0,2}\d{1,2}[:：]\d{2}(?:\s*[-–~～到至]\s*\d{1,2}[:：]\d{2})?\*{0,2}\s+)?(?:🤖\s*|❓\s*|✍️\s*答[：:]\s*)?/, "").replace(/\s+\^[\w-]+$/, "").trim();
}
function extractConceptHint(text, probe, unquoted) {
  const hm = CONCEPT_HINT_RE.exec(probe) || CONCEPT_HINT_RE.exec(unquoted);
  const qm = !hm ? QUOTED_CONCEPT_RE.exec(text) : null;
  const lm = !hm && !qm ? CONCEPT_LEAD_HINT_RE.exec(text) || CONCEPT_LEAD_HINT_RE.exec(probe) || CONCEPT_LEAD_HINT_RE.exec(unquoted) : null;
  const m = hm || qm || lm;
  if (!m) return "";
  let q = m[1].trim().replace(/^[-*+\s「"'`]+/, "").replace(lm ? /^(?:这个|那个|所谓|关于)\s*/i : /^(?:请问|另外|所以|那|这个|那个|帮我看看|关于|你(?:刚才|刚刚)?说的(?:这个|那个)?)\s*/i, "").replace(/[`"'」]+$/g, "").trim();
  if (lm) q = q.replace(/(?:的?(?:概念|原理|机制|作用)|[呢呀啊吗])+$/, "").trim();
  return q.length >= 2 && q.length <= 36 ? q : "";
}
function pickQueryHint(text, hasConcept, probe, unquoted) {
  if (hasConcept) {
    const q = extractConceptHint(text, probe, unquoted);
    if (q) return q;
  }
  const linkM = /\[\[([^\]|#\n]+)(?:[|#][^\]]*)?\]\]/.exec(text);
  if (linkM && !/^\d{4}[-_]\d{2}[-_]\d{2}$/.test(linkM[1].trim())) return linkM[1].trim().split("/").pop();
  const tokM = /\b[A-Za-z][A-Za-z0-9_+-]{2,28}\b/.exec(text);
  if (tokM && !STOP_WORDS.has(tokM[0].toLowerCase())) return tokM[0];
  const head = text.split(/[；;。！？?\n]/)[0].trim();
  return head.length > 24 ? head.slice(0, 24) : head;
}
var OPEN_TO_CLOSE = { "「": "」", "『": "』", "“": "”", "（": "）", "(": ")", "[": "]" };
var CLOSE_CHARS = new Set(Object.values(OPEN_TO_CLOSE));
var stripQuotes = (s) => String(s || "").replace(QUOTE_STRIP_RE, " ").replace(/[「“『][^」”』\n]{24,}$/g, " ").replace(/\s+/g, " ").trim();
var cleanClause = (s) => String(s || "").replace(META_PAREN_RE, "").trim().replace(LEAD_FILLER_RE, "").replace(POLITE_LEAD_RE, "").trim();
var isEngDetail = (s) => ENG_CODE_RE.test(s) || ENG_OPS_RE.test(s) || CONTEXT_Q_RE.test(s);
function splitTopClauses(text) {
  const out = [], stack = [];
  let buf = "", inTick = false;
  const flush = (extra = "") => {
    if (extra) buf += extra;
    if (buf.trim()) out.push(buf.trim());
    buf = "";
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i], next = text[i + 1] || "";
    if (ch === "`") {
      inTick = !inTick;
      buf += ch;
      continue;
    }
    if (!inTick) {
      if (OPEN_TO_CLOSE[ch]) {
        stack.push(OPEN_TO_CLOSE[ch]);
        buf += ch;
        continue;
      }
      if (CLOSE_CHARS.has(ch) && stack[stack.length - 1] === ch) {
        stack.pop();
        buf += ch;
        continue;
      }
      if (!stack.length) {
        if (ch === "\n" || (ch === "," || ch === "，") && /^\s*(?:另外|顺便|对了|顺带)/.test(text.slice(i + 1))) {
          flush();
          continue;
        }
        if ("。！!？?；;".includes(ch) || ch === "." && /\s/.test(next) && !/(?:\bvs|\d)$/i.test(buf)) {
          flush(ch);
          continue;
        }
      }
    }
    buf += ch;
  }
  flush();
  return out;
}
function classifyQuestion(rawText, { mode = "transcript", isBtw = false, isSideQuestion = false, customRules = null } = {}) {
  const parsed = parseBtwInput(rawText), effBtw = Boolean(isBtw || isSideQuestion || parsed.isBtw);
  const text = parsed.text.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  const ig = customRules?.ignore || [], tr = customRules?.triggers || [];
  if (text.replace(/\s+/g, "").length < 4 || SYSTEM_PREFIX_RE.test(text) || effBtw && TRIVIAL_ACK_RE.test(text)) return null;
  if (ig.length && matchCustomRule(text, ig)) return null;
  const clauses = splitTopClauses(text);
  const wholeCustom = tr.length ? matchCustomRule(text, tr) : null;
  const jLimit = wholeCustom ? 240 : BELIEF_UPDATE_RE.test(text) || TASTE_CHECK_RE.test(text) ? 140 : 80;
  if (!effBtw && mode === "journal" && (text.length > jLimit || JOURNAL_META_RE.test(text))) return null;
  if (!effBtw && mode !== "journal") {
    const firstClean = cleanClause(clauses[0] || ""), firstUnq = stripQuotes(firstClean);
    const firstIsQ = (CONCEPT_Q_RE.test(firstUnq) || CONFUSE_Q_RE.test(firstUnq)) && !isEngDetail(firstClean) && !DOC_WRAPPER_RE.test(firstClean);
    const bullets = (text.match(/(?:^|\s)-\s+|\n\s*(?:\*|\+|\d+[.)])\s+/g) || []).length;
    if (!firstIsQ && !wholeCustom && (text.length > 36 && DOC_WRAPPER_RE.test(text.slice(0, 140)) || text.length > 1200 || /^[「“]/.test(text) && text.length > 120 || bullets >= 2 && text.length > 160)) return null;
  }
  const qClauses = [], plainBtwClauses = [];
  let customTag = "", hasCustom = false;
  for (const rawC of clauses) {
    if (!effBtw && clauses.length >= 4 && text.length > 260 && (/^[「“>#]/.test(rawC) || /\s-\s+/.test(rawC))) break;
    const c = cleanClause(rawC), unq = stripQuotes(c);
    if (ig.length && matchCustomRule(c, ig)) continue;
    const cCustom = tr.length ? matchCustomRule(c, tr) : null;
    if (cCustom && c.replace(/\s+/g, "").length >= 2) {
      hasCustom = true;
      if (!customTag && cCustom.typeTag) customTag = cCustom.typeTag;
      qClauses.push(c);
      continue;
    }
    if (c.replace(/\s+/g, "").length < 4 || TRIVIAL_ACK_RE.test(c) || BARE_Q_RE.test(c)) continue;
    if (/^[「“『]/.test(c) && unq.replace(/[?？。！!，,\s]/g, "").length < 2) continue;
    const cBelief = BELIEF_UPDATE_RE.test(unq), cTaste = TASTE_CHECK_RE.test(unq);
    const hardEng = ENG_OPS_RE.test(c) || CONTEXT_Q_RE.test(c) || /https?\\?:\/\/|(?:^|[\s「（("'`])(?:~\/|\/(?:Users|home|etc|var|tmp|opt)\/)/.test(c);
    if (!effBtw && (clauses.length >= 3 || text.length > 140) && RHETORICAL_LEAD_RE.test(c) || (cBelief || cTaste ? hardEng : isEngDetail(c))) continue;
    const cConcept = CONCEPT_Q_RE.test(unq), cConfuse = CONFUSE_Q_RE.test(unq), cContrast = CONTRAST_Q_RE.test(unq), cHypo = HYPOTHESIS_Q_RE.test(unq);
    if (TASK_CLAUSE_RE.test(unq) && !cConcept && !cConfuse) continue;
    if (WORK_STATUS_RE.test(unq) && !cConcept && !cConfuse && !/改之前和改之后|还有人用吗|有什么(?:区别|变化)/.test(unq)) continue;
    if (cConcept || cConfuse || cContrast || cHypo || cBelief || cTaste) qClauses.push(c);
    else if (effBtw && !TASK_CLAUSE_RE.test(unq)) plainBtwClauses.push(c);
  }
  const kept = qClauses.length ? qClauses : effBtw ? plainBtwClauses : [];
  if (!kept.length) return null;
  const finalText = kept.reduce((acc, cur) => acc ? /[。！？；：]$/.test(acc) ? `${acc}${cur}` : `${acc} ${cur}` : cur, "");
  const unquoted = stripQuotes(finalText), probe = unquoted.slice(0, 600);
  const hasConcept = CONCEPT_Q_RE.test(unquoted), hasConfuse = CONFUSE_Q_RE.test(unquoted), hasContrast = CONTRAST_Q_RE.test(unquoted), hasHypo = HYPOTHESIS_Q_RE.test(unquoted);
  const hasBelief = BELIEF_UPDATE_RE.test(unquoted), hasTaste = TASTE_CHECK_RE.test(unquoted);
  if (!effBtw && mode === "journal" && /[；;。)）]$/.test(finalText) && !/[?？]/.test(finalText) && !JOURNAL_END_Q_RE.test(unquoted) && !hasBelief && !hasTaste && !hasCustom && !/^(?:为什么|为啥|为何|没看懂|看不懂|不太懂|解释一下|讲讲|介绍一下)/.test(unquoted)) return null;
  const reasons = [effBtw && "btw", hasCustom && "custom", hasConcept && "concept", hasConfuse && "confuse", hasBelief && "belief", hasTaste && "taste", hasContrast && "contrast", hasHypo && "hypothesis"].filter(Boolean);
  const isP0 = hasConcept || hasConfuse || hasBelief || hasCustom;
  const baseScore = hasCustom ? 85 : hasConcept || hasConfuse ? 80 : hasBelief ? 75 : hasTaste ? 70 : hasContrast || hasHypo ? 60 : 45;
  const suggestedType = customTag || (hasBelief || /(?:原以为|误以为|原来不是|不是.{1,16}而是)/.test(probe) ? "#ct/correction" : hasTaste ? "#ct/check" : hasContrast ? "#ct/contrast" : "#ct/term");
  const conceptHint = hasConcept ? extractConceptHint(finalText, probe, unquoted) : "";
  return { tier: isP0 ? "P0" : "P1", baseScore, score: baseScore + (effBtw ? BTW_WEIGHT_BONUS : 0), isBtw: effBtw, reasons, conceptHint, queryHint: pickQueryHint(finalText, hasConcept, probe, unquoted), suggestedType, text: finalText };
}
function safeLineSrc(relPath, lineStr, lineNo) {
  const bm = /\s\^([\w-]+)\s*$/.exec(lineStr || "");
  return bm && !INTERNAL_ID_RE.test(bm[1]) ? `${relPath}#^${bm[1]}` : `${relPath}#L${lineNo}`;
}
function extractJournalCandidates(relPath, raw, fileDate, { startDate = "", endDate = "", includeAiRounds = false, markerOnly = false, privateRe = null, customRules = null } = {}) {
  const content = String(raw || "");
  if (/^---\r?\n[\s\S]*?\bprivate\s*:\s*true\b[\s\S]*?\r?\n---/.test(content)) return [];
  const lines = content.split(/\r?\n/), out = [], ig = customRules?.ignore || [];
  const outOfRange = (d) => startDate && d < startDate || endDate && d > endDate;
  let fence = null, inLayout = false, aiIndent = -1, privIndent = -1, digestMode = false, digestIndent = -1, digestOrigin = "", curDate = fileDate;
  const indentOf = (l) => (l.match(/^\s*/)?.[0] || "").replace(/\t/g, "    ").length;
  const collectAnswer = (startIdx, baseIndent, { stopOnMarkers = false } = {}) => {
    const ans = [];
    let k = startIdx + 1, subFence = null, hasPriv = false;
    while (k < lines.length) {
      const nl = lines[k], nfm = /^\s*(`{3,}|~{3,})/.exec(nl);
      if (nfm) {
        subFence = subFence === null ? nfm[1][0] : subFence === nfm[1][0] ? null : subFence;
        k++;
        continue;
      }
      if (!nl.trim()) {
        k++;
        continue;
      }
      if (subFence === null && indentOf(nl) <= baseIndent) break;
      if (subFence === null && (AI_HEAD_RE.test(nl) || stopOnMarkers && (EXPLICIT_CHILD_RE.test(nl) || CARD_OR_CLOZE_RE.test(nl)))) break;
      if (privateRe && privateRe.test(nl)) hasPriv = true;
      if (subFence === null && BTW_LOG_RE.test(nl)) {
        k++;
        continue;
      }
      ans.push(subFence === null ? nl.replace(/^\s*(?:[-*+]|\d+[.)])\s+/, "").replace(/\s+\^[\w-]+$/, "").trim() : nl.trimEnd());
      k++;
    }
    return { answer: ans.filter(Boolean).join("\n"), hasPriv, endIdx: k - 1 };
  };
  const push = (seed, line, ln, d, obj) => out.push({
    key: deltaKey(seed),
    projects: [],
    seen: 1,
    src: safeLineSrc(relPath, line, ln),
    date: d,
    answer: "",
    prevAsk: "",
    ...obj
  });
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i], fm = /^\s*(`{3,}|~{3,})/.exec(line);
    if (fm) {
      fence = fence === null ? fm[1][0] : fence === fm[1][0] ? null : fence;
      continue;
    }
    if (fence !== null) continue;
    if (markerOnly) {
      const hdm = /^#{1,4}\s*(?:\[\[)?(\d{4})[-_](\d{2})[-_](\d{2})/.exec(line);
      if (hdm) {
        curDate = `${hdm[1]}-${hdm[2]}-${hdm[3]}`;
        continue;
      }
    }
    if (/<!--\s*agent-deck:layout:start\s*-->/i.test(line)) {
      inLayout = true;
      continue;
    }
    if (/<!--\s*agent-deck:layout:end\s*-->/i.test(line)) {
      inLayout = false;
      aiIndent = -1;
      privIndent = -1;
      continue;
    }
    if (inLayout && !includeAiRounds && !markerOnly) continue;
    const isList = /^\s*(?:[-*+]|\d+[.)])\s+/.test(line), w = indentOf(line);
    if (privIndent >= 0) {
      if (!line.trim() || w > privIndent) continue;
      privIndent = -1;
    }
    if (privateRe && isList && privateRe.test(line)) {
      privIndent = w;
      continue;
    }
    if (!markerOnly && aiIndent >= 0) {
      if (isList && w > aiIndent) {
        if (includeAiRounds && !outOfRange(curDate)) {
          const rm = AI_ROUND_RE.exec(line), cls2 = rm && classifyQuestion(rm[1], { mode: "transcript", customRules });
          if (cls2) push(`ai
${relPath}
${cls2.text}`, line, i + 1, curDate, {
            tier: cls2.tier,
            baseScore: cls2.baseScore,
            score: cls2.score,
            isBtw: cls2.isBtw,
            source: "journal:ai-round",
            reasons: cls2.reasons,
            conceptHint: cls2.conceptHint,
            query: cls2.queryHint,
            text: redactText(cls2.text, 600),
            answer: redactText(rm[2] || "", 400),
            suggestedType: cls2.suggestedType
          });
        }
        continue;
      }
      if (!isList && line.trim() && w > 0) continue;
      aiIndent = -1;
    }
    if (!markerOnly && inLayout) {
      if (!outOfRange(curDate) && isList && AI_HEAD_RE.test(line)) aiIndent = w;
      continue;
    }
    if (!markerOnly) {
      if (digestMode && (isList && w <= digestIndent || !isList && /^\S/.test(line))) digestMode = false;
      const dh = DIGEST_HEAD_RE.exec(line);
      if (dh) {
        digestMode = true;
        digestIndent = w;
        const om = /\[\[(\d{4})_(\d{2})_(\d{2})\]\]/.exec(dh[1]);
        digestOrigin = om ? `${om[1]}-${om[2]}-${om[3]}` : "";
        continue;
      }
      if (digestMode && isList && w > digestIndent) {
        const wantDate = digestOrigin || curDate;
        if (!outOfRange(wantDate)) {
          const qText = line.replace(/^\s*(?:[-*+]|\d+[.)])\s+/, "").replace(/\s+\^[\w-]+$/, "").trim();
          const sub = collectAnswer(i, w);
          if (!sub.hasPriv && qText.length >= 4 && !(ig.length && matchCustomRule(qText, ig))) push(`digest
${relPath}
${qText}`, line, i + 1, wantDate, {
            tier: "P0",
            baseScore: 90,
            score: 90,
            isBtw: false,
            source: "journal:digest",
            reasons: ["digest"],
            query: pickQueryHint(qText, false, qText, qText),
            text: redactText(qText, 600),
            answer: redactText(sub.answer, 400),
            suggestedType: "#ct/term"
          });
          i = sub.endIdx;
        }
        continue;
      }
    }
    if (outOfRange(curDate) || !isList) continue;
    if (AI_HEAD_RE.test(line)) {
      if (markerOnly) {
        const dm = /(\d{4})[-_](\d{2})[-_](\d{2})/.exec(line);
        if (dm) curDate = `${dm[1]}-${dm[2]}-${dm[3]}`;
      } else aiIndent = w;
      continue;
    }
    if (CARD_OR_CLOZE_RE.test(line) || BTW_LOG_RE.test(line)) continue;
    const body = stripPrefixes(line), termM = TERM_FIX_RE.exec(body), verifyM = VERIFY_OK_RE.exec(body), pinM = PIN_MARK_RE.exec(body);
    const isQMark = /^\s*(?:[-*+]|\d+[.)])\s+❓(?:\s|$)/.test(line), isAns = /^\s*(?:[-*+]|\d+[.)])\s+✍️\s*答[：:]/.test(line);
    if (termM || verifyM || pinM || isQMark || isAns) {
      if (ig.length && matchCustomRule(body, ig)) continue;
      const baseScore = isAns ? 65 : 100, cleanBody = pinM ? pinM[1].trim() : body;
      const sub = collectAnswer(i, w, { stopOnMarkers: true });
      if (!sub.hasPriv) push(`marker
${relPath}
${cleanBody}`, line, i + 1, curDate, {
        tier: isAns ? "P1" : "P0",
        baseScore,
        score: baseScore,
        isBtw: false,
        source: markerOnly ? "deck:done" : "journal:marker",
        reasons: [termM ? "termFix" : verifyM || pinM ? "verify" : isQMark ? "qMark" : "userAns"],
        query: termM ? termM[1].trim() : pickQueryHint(cleanBody, false, cleanBody, cleanBody),
        text: redactText(cleanBody, 600),
        answer: redactText(sub.answer, 400),
        suggestedType: termM ? "#ct/correction" : verifyM || pinM ? "#ct/check" : "#ct/term"
      });
      i = sub.endIdx;
      continue;
    }
    if (markerOnly) continue;
    const cls = classifyQuestion(body, { mode: "journal", customRules });
    if (cls) {
      const sub = collectAnswer(i, w, { stopOnMarkers: true });
      if (!sub.hasPriv) push(`jq
${relPath}
${cls.text}`, line, i + 1, curDate, {
        tier: cls.tier,
        baseScore: cls.baseScore,
        score: cls.score,
        isBtw: cls.isBtw,
        source: "journal:question",
        reasons: cls.reasons,
        conceptHint: cls.conceptHint,
        query: cls.queryHint,
        text: redactText(cls.text, 600),
        answer: redactText(sub.answer, 400),
        suggestedType: cls.suggestedType
      });
      i = sub.endIdx;
    }
  }
  return out;
}
function parseDreamMemoryCandidate(relPath, raw, { memoryStart = "", endDate = "", privateRe = null } = {}) {
  const fmM = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(String(raw || ""));
  if (!fmM) return null;
  const fm = fmM[1], body = fmM[2].trim();
  if (!body || /^\s*private\s*:\s*true\b/m.test(fm) || privateRe && privateRe.test(raw)) return null;
  const status = /^\s*status\s*:\s*([^\r\n]+)/m.exec(fm)?.[1]?.trim().toLowerCase() || "";
  if (status === "rejected" || status === "superseded") return null;
  const verdict = /^\s*verdict\s*:\s*([^\r\n]+)/m.exec(fm)?.[1]?.trim().toLowerCase() || "";
  const kind = /^\s*kind\s*:\s*([^\r\n]+)/m.exec(fm)?.[1]?.trim().toLowerCase() || "", isRefuted = verdict === "refuted";
  if (!isRefuted && kind !== "lesson" && kind !== "pattern") return null;
  const d = /^\s*(?:statusAt|updatedAt|createdAt|date)\s*:\s*["']?(\d{4}-\d{2}-\d{2})/m.exec(fm)?.[1] || "";
  if (d && (memoryStart && d < memoryStart || endDate && d > endDate)) return null;
  const proj = /^\s*project\s*:\s*["']?([^"'\r\n]+)["']?/m.exec(fm)?.[1]?.trim() || "";
  const id = /^\s*id\s*:\s*["']?([^"'\r\n]+)["']?/m.exec(fm)?.[1]?.trim() || deltaKey(`dream
${relPath}`);
  const bodyLines = body.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
  const firstLine = (bodyLines[0] || body).replace(/^(?:[-*+]|\d+[.)])\s+/, "").trim();
  if (!isRefuted && DREAM_AI_CODE_RE.test(firstLine)) return null;
  const restAns = bodyLines.slice(1).map((l) => l.replace(/^(?:[-*+]|\d+[.)])\s+/, "").trim()).filter(Boolean).join("\n");
  const baseScore = isRefuted ? 100 : 35;
  return {
    key: id,
    tier: isRefuted ? "P0" : "P2",
    baseScore,
    score: baseScore,
    isBtw: false,
    source: "dream",
    reasons: [isRefuted ? "refuted" : "dream"],
    projects: proj ? [proj] : [],
    seen: 1,
    src: `${relPath}#L1`,
    date: d || endDate,
    query: pickQueryHint(firstLine, false, firstLine, firstLine),
    text: redactText(firstLine, 600),
    answer: redactText(restAns, 400),
    prevAsk: "",
    suggestedType: isRefuted ? "#ct/correction" : "#ct/check"
  };
}
function parseDismissedKeys(raw) {
  const out = /* @__PURE__ */ new Set();
  for (const line of String(raw || "").split(/\r?\n/)) {
    const m = DISMISSED_RE.exec(line);
    if (m) out.add(m[2]);
  }
  return out;
}
function parsePendingKeys(raw) {
  const out = /* @__PURE__ */ new Set();
  for (const seg of splitFenceSegments(raw)) if (!seg.fenced) for (const line of seg.lines) {
    const k = parseCwMeta(line).key;
    if (k) out.add(k);
  }
  return out;
}
function rankAndDedupeCandidates(rawItems, { dismissedKeys = /* @__PURE__ */ new Set(), pendingKeys = /* @__PURE__ */ new Set(), promotedKeys = /* @__PURE__ */ new Set(), alphaProfile = null, existingCards = [], maxCandidates = 20, dreamQuota = 3 } = {}) {
  let skippedDismissed = 0, skippedPromoted = 0, skippedPending = 0, skippedRetired = 0;
  const filtered = [];
  for (const it of rawItems || []) {
    if (!it?.key) continue;
    if (dismissedKeys.has(it.key)) {
      skippedDismissed++;
      continue;
    }
    if (promotedKeys.has(it.key)) {
      skippedPromoted++;
      continue;
    }
    if (pendingKeys.has(it.key)) {
      skippedPending++;
      continue;
    }
    if (alphaProfile?.obsoleteKeys?.has(it.key)) {
      skippedRetired++;
      continue;
    }
    filtered.push({ ...it, _tok: tokenize(it.text), _dates: new Set(it.date ? [it.date] : []) });
  }
  const cmp = (a, b) => b.score - a.score || (b.isBtw ? 1 : 0) - (a.isBtw ? 1 : 0) || String(b.date || "").localeCompare(String(a.date || "")) || String(a.key).localeCompare(String(b.key));
  filtered.sort(cmp);
  const deduped = [];
  for (const it of filtered) {
    const dup = deduped.find((ex) => {
      if (ex.key === it.key) return true;
      if (it._tok.size < 2 || !ex._tok.size) return false;
      let inter = 0;
      for (const t2 of it._tok) if (ex._tok.has(t2)) inter++;
      return inter / (it._tok.size + ex._tok.size - inter) >= 0.65;
    });
    if (!dup) {
      deduped.push(it);
      continue;
    }
    dup.isBtw = Boolean(dup.isBtw || it.isBtw);
    for (const r of it.reasons || []) if (!dup.reasons.includes(r)) dup.reasons.push(r);
    for (const pr of it.projects || []) if (!dup.projects.includes(pr)) dup.projects.push(pr);
    if (it.date) dup._dates.add(it.date);
    dup.seen = Math.max(dup.seen || 1, dup._dates.size);
    dup.baseScore = Math.max(dup.baseScore || 0, it.baseScore || 0);
    dup.score = Math.min(130, dup.baseScore + (dup.isBtw ? BTW_WEIGHT_BONUS : 0) + Math.min(3, Math.max(0, dup.seen - 1)) * 10);
    if (!dup.answer && it.answer) dup.answer = it.answer;
    if (!dup.prevAsk && it.prevAsk) dup.prevAsk = it.prevAsk;
    if (!dup.parentTitle && it.parentTitle) {
      dup.parentTitle = it.parentTitle;
      dup.parentSid = it.parentSid || dup.parentSid || "";
    }
    if (dup.tier !== "P0" && it.tier === "P0") dup.tier = "P0";
  }
  if (alphaProfile) {
    for (const c of deduped) {
      const sig = scoreAlphaSignal(c, alphaProfile);
      if (sig.bonus > 0) {
        if (!c.reasons.includes("alpha")) c.reasons.push("alpha");
        c.alphaHits = sig.helpedHits;
        c.score = Math.min(145, c.score + sig.bonus);
      } else if (sig.bonus < 0) {
        c.score = Math.max(5, c.score + sig.bonus);
      }
    }
  }
  deduped.sort(cmp);
  const p2 = deduped.filter((c) => c.tier === "P2"), primary = deduped.filter((c) => c.tier !== "P2");
  const dreamSlots = Math.min(dreamQuota, p2.length, maxCandidates);
  const picked = [...primary.slice(0, Math.max(0, maxCandidates - dreamSlots)), ...p2.slice(0, dreamSlots)];
  const indexed = picked.length && existingCards.length ? indexExistingCards(existingCards) : [];
  const clean = picked.map(({ _tok, _dates, ...c }) => {
    const hit = indexed.length ? findExistingCardMatch(c, _tok, indexed) : null;
    return { ...c, hasCard: !!hit, existingCardRef: hit ? hit.ref : "", existingCardText: hit ? hit.card.text : "", existingCardMatch: hit ? hit.matchKind : "" };
  });
  return { candidates: clean, stats: { totalRaw: (rawItems || []).length, skippedDismissed, skippedPromoted, skippedPending, skippedRetired } };
}

// src/vault-edit.js
function locateBlockLine(L, hintLine, expectedText) {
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
function removeExactBlockText(data, line, expectedText) {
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
async function swapExactBlock(vault, file, line, fromText, toText) {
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
async function removeExactBlock(vault, file, line, expectedText) {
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
async function restoreExact(vault, file, expectedCurrent, original) {
  let ok = false;
  await vault.process(file, (data) => {
    if (data !== expectedCurrent) return data;
    ok = true;
    return original;
  });
  return ok;
}
async function ensureFolder(vault, folder) {
  const clean = trimSlashes(folder);
  if (!clean || vault.getAbstractFileByPath(clean)) return;
  try {
    await vault.createFolder(clean);
  } catch {
  }
}
async function appendLine(vault, filePath, headerIfCreate, line, emptyOnUndo = "") {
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
        } catch {
          return false;
        }
      }
      return restoreExact(vault, f, after, emptyOnUndo);
    }
  };
}

// src/alpha-log.js
var helpedCache = /* @__PURE__ */ new WeakMap();
var HELPED_TTL_MS = 30 * 1e3;
function invalidateAlphaCache(vault) {
  if (vault) helpedCache.delete(vault);
}
function alphaKeyOf(item) {
  const k = parseCwMeta(item?.text || "").key;
  if (k && /^[A-Za-z0-9_-]+$/.test(k)) return k;
  return deltaKey(`${item?.file?.path || ""}
${stripCognitiveMarks(item?.text || "").slice(0, 160)}`);
}
function entryLine(item, day, tag = "") {
  const key = alphaKeyOf(item);
  const clean = stripCognitiveMarks(item?.text || "");
  const linkM = clean.match(/\[\[([^\]|#\n]+)/);
  const topic = linkM ? linkM[1].trim() : "";
  const src = item?.file?.path ? `${item.file.path}#L${(item.line ?? 0) + 1}` : "";
  return {
    key,
    line: `- ${day} \`${key}\`` + (tag ? ` [${tag}]` : "") + (topic ? ` [[${topic}]]` : "") + (src ? ` · ${src}` : "")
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
async function readHelpedCount(plugin, item) {
  if (!item || !trimSlashes(plugin.settings?.inboxFolder || "")) return 0;
  const entries = await readHelpedEntries(plugin);
  if (!entries.length) return 0;
  const k = alphaKeyOf(item);
  const src = item.file?.path ? `${item.file.path}#L${(item.line ?? 0) + 1}` : "";
  let count = 0;
  for (const e of entries) if (e.key === k || src && e.src === src) count++;
  return count;
}
async function logHelpedCard(plugin, item, todayIso = "") {
  const inboxDir = trimSlashes(plugin.settings?.inboxFolder || ""), vault = plugin.app?.vault;
  if (!inboxDir || !vault || !item) return { ok: false, reason: "noTarget" };
  const day = todayIso || plugin.tracker?.businessDay?.() || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const { key, line } = entryLine(item, day);
  plugin._internalWriteAt = Date.now();
  const res = await appendLine(vault, `${inboxDir}/_helped.md`, "---\nprivate: true\n---\n\n", line, "---\nprivate: true\n---\n\n");
  invalidateAlphaCache(vault);
  plugin._deltaPulse = null;
  const count = await readHelpedCount(plugin, item);
  return {
    ok: true,
    key,
    count,
    undo: async () => {
      plugin._internalWriteAt = Date.now();
      const ok = await res.undo();
      if (ok) {
        invalidateAlphaCache(vault);
        plugin._deltaPulse = null;
      }
      return ok;
    }
  };
}
async function logRetiredCard(plugin, item, { tag = "obsolete", todayIso = "" } = {}) {
  const inboxDir = trimSlashes(plugin.settings?.inboxFolder || ""), vault = plugin.app?.vault;
  if (!inboxDir || !vault || !item) return { ok: true, key: "", undo: async () => true };
  const day = todayIso || plugin.tracker?.businessDay?.() || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const { key, line } = entryLine(item, day, tag);
  plugin._internalWriteAt = Date.now();
  const res = await appendLine(vault, `${inboxDir}/_retired.md`, "---\nprivate: true\n---\n\n", line, "---\nprivate: true\n---\n\n");
  plugin._deltaPulse = null;
  return {
    ok: true,
    key,
    undo: async () => {
      plugin._internalWriteAt = Date.now();
      const ok = await res.undo();
      if (ok) plugin._deltaPulse = null;
      return ok;
    }
  };
}
async function readWeeklyPromotedCount(plugin, todayIso = "") {
  const inboxDir = trimSlashes(plugin.settings?.inboxFolder || ""), vault = plugin.app?.vault;
  if (!inboxDir || !vault) return 0;
  const f = vault.getAbstractFileByPath(`${inboxDir}/_promoted.md`);
  if (!f) return 0;
  const end = todayIso || plugin.tracker?.businessDay?.() || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const start = shiftIsoDay(end, -6);
  return countRecentEntries(await vault.cachedRead(f), start, end);
}
async function readAlphaSummary(plugin, todayIso = "") {
  const [weeklyPromoted, entries] = await Promise.all([
    readWeeklyPromotedCount(plugin, todayIso),
    readHelpedEntries(plugin)
  ]);
  return { weeklyPromoted, totalHelped: entries.length };
}

// src/constants.js
var VIEW = "card-walk";
var SB_ID = "second-brain-local";
var WALK_RANGES = [
  ["7d", "r7", 7],
  ["30d", "r30", 30],
  ["all", "rAll", 0]
];
var RELAY_KEYS = {
  hb: "cw:hb",
  snap: "cw:snap",
  snapv: "cw:snapv",
  ans: "cw:ans",
  goal: "cw:goal"
};
var ANKI_LIVE = "-is:suspended -is:buried";
var CARD_MAX_MS = 60 * 1e3;
var PHONE_ACTIVE_MS = 3 * 60 * 1e3;
var ONLINE_MS = 150 * 1e3;
var POOL_TTL_MS = 10 * 60 * 1e3;
var DUE_TTL_MS = 2 * 60 * 1e3;
var PACING_TTL_MS = 10 * 60 * 1e3;
var FSRS_SAVE_DEBOUNCE_MS = 1500;
var FSRS_REVLOG_CAP = 5e4;
var FSRS_STATE_FILE = "fsrs-state.json";
var FSRS_REVLOG_FILE = "fsrs-revlog.csv";
var INBOX_STALE_DAYS = 14;
var INBOX_BADGE_CAP = 10;
var REVIEW_DAYS_TTL_MS = 5 * 60 * 1e3;
var SESSION_IDLE_MS = 3 * 60 * 1e3;
var SESSION_MERGE_MS = 10 * 60 * 1e3;
var SYNC_DEBOUNCE_MS = 3 * 60 * 1e3;
var CLAIM_STALE_MS = 5 * 60 * 1e3;
var ANSWER_TTL_MS = 7 * 864e5;
var MINE_TTL_MS = 3 * 864e5;
var RECENT_HALF_LIFE_MS = 90 * 864e5;
var SNAP_SOON_MS = 2e3;
var ANKI_TIMEOUT_MS = 4e3;
var ANKI_PROBE_TIMEOUT_MS = 1200;
var ANKI_SYNC_TIMEOUT_MS = 120 * 1e3;
var RELAY_TIMEOUT_MS = 12e3;
var TUTOR_TIMEOUT_MS = 45e3;
var GOAL_FX_SUPPRESS_MS = 1500;
var VETERAN_MIN_DAYS = 90;
var BURN_MIN_DAYS = 180;
var DAY_PLAY_DAYS = 7;
var LEECH_IDS_CAP = 100;
var REST_PASS_EVERY = 5;
var REST_PASS_MAX = 2;
var MATURE_SCENARIO_MIN_DAYS = 14;
var MERGE_BASKET_MAX = 5;
var GLIDE_MS = 260;
var GLIDE_EASE = "cubic-bezier(.2,.8,.2,1)";
var LIVE_SEL = ".cw-walk:not(.is-leaving):not(.is-exiting)";
var DEFAULTS = {
  journalFolder: "",
  excludeFolders: "",
  privateLinks: "",
  reviewCount: 5,
  reviewGoal: 20,
  recentBoost: 1,
  dueBoost: 1,
  subjectBoost: {},
  boostLinks: "",
  linkBoost: 3,
  subjects: "",
  langPattern: "",
  langExcept: "",
  langGuess: false,
  knowledgeFolders: "",
  ankiReview: true,
  ankiUrl: "http://127.0.0.1:8765",
  durationCheck: false,
  ankiAutoSync: false,
  reviewLog: false,
  reviewLogTemplate: "",
  fxSound: true,
  fxAnim: true,
  fxVolume: 40,
  autoOpen: false,
  relayUrl: "",
  relayToken: "",
  cardTypes: "",
  typeBoost: {},
  inboxFolder: "",
  inboxPromoteTarget: "",
  inboxInsertBefore: "",
  inboxWeeklyBudget: 7,
  deltaCustomTriggers: "",
  deltaCustomIgnore: "",
  leechThreshold: 4,
  pausedSubjects: [],
  schedulerMode: "local",
  ankiPrompt: "",
  fsrsRetention: 0.9,
  fsrsMaxInterval: 36500,
  fsrsLearnSteps: "1m, 10m",
  fsrsRelearnSteps: "10m",
  fsrsWeights: "",
  fsrsSubjectWeights: "",
  fsrsEasyDays: "",
  fsrsBurySiblings: false,
  fsrsFuzz: true,
  gamifyEnabled: true,
  fxPack: "marimba",
  simpleRating: false,
  gamifyRestPass: true,
  swipeGesture: "off",
  gamepadEnabled: false,
  interludeFolder: "",
  interludeEvery: 10,
  tutorEngine: "auto",
  tutorProvider: "openai",
  tutorBaseUrl: "",
  tutorModel: "",
  tutorApiKey: ""
};

// src/i18n.js
var STR = {
  zh: {
    viewTitle: "刷卡",
    open: "打开刷卡",
    syncNow: "立刻同步",
    head: "🃏 刷卡 · {date}",
    focusTip: "聚焦：只看一张（⌥⌘→ 进，⌥⌘← 或 Esc 出）",
    againTip: "重新抽",
    noFocus: "没有可以聚焦的卡片",
    backTip: "往回看答过的卡，可以一直往回（在最上面一张按 ↑ 也行）",
    noPrev: "没有更早答过的卡了",
    prevTag: " · ↶ 倒数第 {n} 张",
    crumbTip: "点一下或按 C 展开到这一层，⌘ 点打开原文",
    fold: "收起",
    ctxStale: "原文改过了，展开不了：点 ↻ 重新抽",
    pauseTip: "暂停计时：这一轮先记进日记，回来另起一行",
    resumeTip: "继续计时",
    goal: "今天 {done} / {goal} 张",
    goalMet: "✓ 今天 {done} / {goal} 张",
    dayTip: "{d} · {n} 张",
    streak: "连续 {n} 天",
    streak0: "今天开个头",
    left: "这一批还剩 {n} 张",
    finishMet: "今天的 {goal} 张刷完了",
    finish: "这一批刷完了",
    finishMetHint: "可以收工了。点「重来」的卡之后会再排给你",
    finishHint: "符合当前范围的卡抽完了，换个范围或类别试试",
    more10: "再来 10 张",
    walk: "🎲 随机漫步",
    counts: "卡片 {c} · 挖空 {z}",
    dueN: " · 今天到期 {n}",
    tabMain: "知识",
    tabLang: "语言",
    tabInbox: "待审",
    tabTutor: "Tutor",
    all: "全部",
    other: "其他",
    r7: "7 天",
    r30: "1 个月",
    rAll: "全部",
    emptyDue: "这个范围里今天没有到期的卡或新卡了，换个范围试试",
    emptyAll: "没有可抽的卡片或挖空",
    emptyRange: "最近 {n} 天没有新增的卡片或挖空",
    emptyLang: "没有语言类的卡片或挖空",
    emptySubj: "「{s}」下没有卡片或挖空",
    emptyType: "这个卡型下没有卡片或挖空",
    kCard: "🃏 卡片",
    kCloze: "✂️ 挖空",
    again: " · 🔁 再想一次",
    reveal: "👁 揭开",
    uncardCard: "不再作为卡片（去掉 #card）",
    uncardCloze: "不再作为卡片（去掉挖空）",
    uncardShort: "不再制卡",
    openSrc: "打开原文",
    leechMsg: "已忘 {n} 次",
    copyTutor: "复制给 Tutor",
    dispatchTutor: "派发 Tutor",
    suspendOne: "先暂停",
    suspendedOne: "已暂停这张卡 ",
    buryCard: "今天先搁置",
    buriedOne: "今天已搁置 ",
    localModeStatus: "本地模式 · 直接在插件内刷卡",
    localSaved: "已保存本地 FSRS 进度",
    ankiOfferLive: "检测到本机已启动 Anki，是否同步 Anki？",
    ankiOfferVault: "检测到库里有 Anki 闪卡配置，是否连接 Anki 同步？",
    ankiOfferYes: "同步 Anki",
    ankiOfferNo: "不用，就在这里刷",
    tutorDispatched: "已派发到 Agent Deck",
    tutorDispatchFallback: "派发失败，已改复制到剪贴板：{e}",
    tutorCopied: "已复制给 socratic-tutor",
    tutorCopyFail: "复制失败：{e}",
    tutorManual: "手动触发复核",
    tutorLabel: "Tutor 追问",
    tutorPrompt: "请用 socratic-tutor 模式对我做 2～3 轮针对性追问，不要直接讲解或剧透挖空答案：\n- 主题/卡型：{typeOrTutor}\n- 路径：{contextOrSrc}\n- 内容：\n{text}\n- 触发：{reason}\n先让我用自己的话解释机制或边界；只在暴露答错或卡壳断点时给 1 张改写草稿或建议删卡。",
    pacingHint: "近 14 天新增 {c} 张，按当前日目标 {g} 张预计很快排满",
    inboxEmpty: "候诊室是空的",
    draftStats: "含 {c} 张卡 · {b} 个空",
    noLinkTag: "无双链关联",
    promote: "收进",
    dismiss: "放过",
    toTutor: "转 Tutor",
    defer1d: "延后 1 天",
    keepPlain: "保留纯文字",
    promotedTo: "已收进「{p}」 ",
    noTarget: "找不到目标笔记「{p}」（未自动新建）",
    dupTarget: "目标笔记「{p}」里已有相同内容",
    dismissedMsg: "已放过这条草稿 ",
    dismissedManyMsg: "已放过 {n} 条过期草稿 ",
    movedTutorMsg: "已移到 Tutor 队列 ",
    keptPlainMsg: "已保留纯文字 ",
    deferredTo: "已延后到 {d}",
    coolingH: "冷静中 ({n})",
    coolUntil: "冷静至 {d}",
    staleH: "放凉了 ({n})",
    dismissAllStale: "全部放过",
    srcCopied: "已复制会话出处：{s}",
    srcMissing: "找不到出处笔记：{s}",
    srcFallback: "没找到原文块号，已打开笔记",
    tutorEmpty: "Tutor 队列是空的",
    tutorDone: "完成",
    tutorDoneMsg: "已标记完成 ",
    notInAnki: "没同步到 Anki",
    noAnkiCard: "Anki 里没这张卡",
    ankiDown: "Anki 没开 ",
    retry: "重试",
    suspended: "已暂停",
    buried: "已搁置",
    isNew: "新卡",
    dueToday: "今天到期",
    learning: "学习中",
    inDays: "{n} 天后",
    interval: "间隔 {n} 天",
    noSnap: "还没收到电脑上的 Anki 进度",
    noRelay: "没开同步，手机上只能看，不能作答",
    answeredHere: "✓ 这台设备上答过了",
    answeredOn: "已在 {dev} 上答过",
    queuedPhone: "{dev} 上答过了，等着补进 Anki",
    notDue: "还没到期",
    changedElsewhere: "进度刚更新：已经在别处答过",
    ease1: "重来",
    ease2: "困难",
    ease3: "良好",
    ease4: "简单",
    nextDays: "✓ {n} 天后",
    soon: "✓ 一会儿再来",
    savedUp: "✓ 已到中转站 · 电脑会写进 Anki",
    savedLocal: "✓ 存在本机 · 联网后上传",
    durWarn: " · ⚠️ 用时没记进 Anki",
    notRecorded: "没记进 Anki：{e}",
    rejected: "Anki 没接受这次作答",
    goalDone: "今天的 {goal} 张刷完了 🎉",
    noMark: "这一块里没找到 #card 或挖空标记",
    changed: "原文已经改过了，没动。刷新一下再试",
    uncarded: "「{f}」这一块已不再是卡片 ",
    undo: "撤销",
    undone: "已撤销",
    cantUndo: "原文又改过了，没法撤销",
    logFail: "复习计时没记进日记：{e}",
    logTpl: "DONE {start}-{end} 复习卡片 {n} 张（{detail}）",
    logAns: "作答 {n}",
    logAgain: "重来 {n}",
    logLook: "只看 {n}",
    ankiSyncFail: "Anki 同步没成功：{e}。复习记录已经在本机 Anki 里了，下次同步会带上",
    justNow: "刚刚",
    sAgo: "{n} 秒前",
    mAgo: "{n} 分钟前",
    hAgo: "{n} 小时前",
    dAgo: "{n} 天前",
    offD: "手机同步没开 · 设置里填上 Upstash 就能在手机上刷",
    offM: "没开同步 · 在设置里填上和电脑一样的 Upstash 地址和 token 才能作答",
    err: "连不上中转站：{e}",
    errLocal: " · {n} 张存在本机，联网后自动传",
    connecting: "正在连中转站…",
    dPhone: "📱 {dev} {ago}在刷",
    dFromPhone: "今天从手机补进 Anki {n} 张",
    dIdle: "中转站正常 · 进度 {ago}核对过",
    dNoPhone: " · 手机 {ago}来过",
    dAnkiDown: "Anki 没开 · 手机上的作答等 Anki 开了再补",
    dWaiting: " · {n} 张等着补",
    mLive: "电脑在线 · Anki 开着 · 进度 {ago}对齐",
    mNoAnki: "电脑在线，但 Anki 没开 · 作答先排队",
    mOffline: "电脑 {ago}下线 · 用的是那时的进度",
    mNever: "还没有电脑连上中转站",
    mToday: "今天在这台设备上答 {n} 张：已进 Anki {a} · 等电脑 {w}",
    mLocal: " · 没上传 {n}",
    mRejected: " · Anki 不收 {n}",
    hintOffline: "电脑关着就没人改 Anki，进度仍然准；这里答的先排队，电脑上线后补进去",
    hintNoAnki: "Anki 一开，排队的作答会自动补进去",
    devices: "设备",
    recent: "最近的作答",
    none: "今天还没有",
    stSaved: "已记",
    stUp: "中转",
    stAnki: "Anki",
    thisDev: "（这台）",
    rejectedAs: "Anki 不收：{e}",
    ivl: "{n} 天后",
    ivl0: "一会儿再来",
    ankiOn: "Anki 开着",
    ankiOff: "Anki 没开",
    cardDeleted: "Anki 没接受（卡可能删了）",
    sJournal: "日记文件夹",
    sJournalD: "留空 = 跟着核心插件「日记」的文件夹和日期格式。日记里的卡按日记日期算新增时间，别的笔记按文件建立时间",
    sExclude: "不参与的文件夹 / 文件",
    sExcludeD: "逗号分隔",
    sPrivate: "私密链接",
    sPrivateD: "带这些双链的块不抽（逗号分隔）",
    sCount: "同时摆几张",
    sGoal: "每天的目标（张）",
    sAutoOpen: "每天自动放一个刷卡标签",
    sAutoOpenD: "每天第一次打开 Obsidian 时在右侧栏加一个标签（不抢焦点）",
    sWeight: "抽卡权重",
    sRecent: "越新的卡越容易抽到",
    sRecentD: "最新的卡被抽到的权重是很久以前那些的几倍，中间按时间慢慢降，约 3 个月减半；1 = 不偏向",
    sDue: "到期的卡里，逾期越久越靠前",
    sDueD: "到期的卡总排在最前，这一项只决定它们之间的先后：逾期超过 1 / 7 / 30 天，每多一档权重再乘一次这个数；1 = 不偏向",
    sSubjB: "按学科调权重",
    sSubjBD: "这门的卡被抽到的权重乘几；1 = 不偏向。几项权重相乘",
    sSubjPauseTip: "休眠该学科（在「全部」抽卡队列中暂不出现，仍可点芯片单独看）",
    sBoost: "这些双链的卡更容易抽到",
    sBoostD: "卡片本身或上层母块链到这些页（逗号分隔，不分大小写），权重乘下面的倍数",
    sBoostN: "上面这些双链的倍数",
    sBoostND: "1 = 不偏向",
    sSubjects: "学科",
    sSubjectsD: "一行一门：「名称：双链, 双链 | 文件夹, 文件夹」。卡片本身或上层母块链到这些页、或在这些文件夹里，就归这门（从上往下第一个对上的）。都没对上的：装了第二大脑就按意思归到最像的一门，否则算「其他」",
    sSuggest: "从卡片里推荐学科",
    sSuggestD: "看卡片本身和母块里链到的页、卡片所在的文件夹，挑出能把卡分得最开的几个，加到上面的学科里（已经归了类的卡不再算）。加完可以改名、合并或删掉",
    sSuggestB: "推荐",
    suggestNone: "没找到够多卡片共用的双链或文件夹",
    suggestAdded: "加了 {n} 门学科，在设置里可以改名、合并或删掉",
    sLang: "语言类",
    sLangP: "语言类双链（正则）",
    sLangPD: "卡片本身、上层或下层链到名字符合它的页就算语言类，单独一个「语言」分类。留空 = 不分语言类。例：^.{1,4}[语文](记录|表达)$",
    sLangE: "不算语言类的页",
    sLangED: "逗号分隔",
    sLangG: "没挂双链的外文挖空也算语言类",
    sLangGD: "挖掉的全是英文生词 / 日文、或整句是英文句子的挖空",
    sKnow: "知识概念文件夹",
    sKnowD: "链到这些文件夹里的页的挖空，不按外文猜成语言类（逗号分隔）",
    sAnki: "Anki",
    sAnkiR: "作答写进 Anki",
    sAnkiRD: "揭开后可以按「重来 / 困难 / 良好 / 简单」作答，直接写进 Anki 的复习记录（电脑上要 Anki 开着、装了 AnkiConnect）。只抽今天到期的卡和新卡，没到期的不抽。每张的用时按真实时间记：从上一次操作算到这次，暂停的不算，一张最多 60 秒（新版 AnkiConnect 直接认；老版不认，要打补丁）",
    sSched: "排程引擎",
    sSchedMode: "使用模式",
    sSchedModeD: "默认直接在插件内刷卡（内置 FSRS-6，状态存插件目录 fsrs-state.json）；如需联动桌面 Anki，可切换为连接 Anki。",
    sSchedAnki: "连接 Anki（调用 AnkiConnect）",
    sSchedLocal: "仅在插件内刷卡（默认，不调用 Anki）",
    sFsrsRet: "目标记忆保留率",
    sFsrsRetD: "建议 0.85–0.92，默认 0.90；越高复习越密",
    sFsrsMax: "最大复习间隔（天）",
    sFsrsLearn: "新卡学习步长",
    sFsrsLearnD: "支持 s/m/h/d，逗号分隔；留空 = 首轮直接毕业",
    sFsrsRelearn: "遗忘重学步长",
    sFsrsFuzz: "间隔加随机扰动（Fuzz）",
    sFsrsFuzzD: "避免同一天批量制卡总在同一天到期扎堆；开启后会自动向较空闲的日子分散",
    sFsrsBury: "自动掩埋同笔记兄弟卡",
    sFsrsBuryD: "答完同一条笔记里的某张卡（如 {{c1}}）后，其余挖空或正反卡顺延到明天（模拟 Anki 兄弟卡掩埋）",
    sFsrsEasyDays: "轻松日（Easy Days）",
    sFsrsEasyDaysD: "少排复习的星期（如：周六, 周日 或 Sat, Sun；逗号分隔）",
    sFsrsWeights: "FSRS 权重（可选，19 个 FSRS-5 或 21 个 FSRS-6）",
    sFsrsWeightsD: "留空用默认参数；可直接粘贴 Anki 优化器算出的逗号分隔权重",
    sFsrsWeightsBad: "权重格式不对：需留空或填满 19 / 21 个有效数字",
    sFsrsSubjWeights: "按学科单独指定 FSRS 权重（可选）",
    sFsrsSubjWeightsD: "一行一门：「学科名：19 或 21 个逗号分隔权重」，未列出的学科回落到全局权重",
    sFsrsSubjWeightsBad: "学科权重格式不对：每行需为「学科名：19 或 21 个数字」",
    sExportRevlog: "导出复习记录（revlog.csv）",
    sExportRevlogD: "生成符合 fsrs-optimizer 标准的 CSV（同时写入插件目录 fsrs-revlog.csv），用于训练个性化 21 权重",
    sExportRevlogB: "导出 CSV",
    exportRevlogOk: "已导出 {count} 条记录到 {path}",
    exportRevlogEmpty: "还没有可导出的本地复习记录",
    exportRevlogFail: "导出 CSV 失败：{e}",
    sImportAnki: "从 Anki 迁移现有进度",
    sImportAnkiD: "一次性读取当前本机 Anki 卡片的稳定性、难度、间隔与复习次数到内置 FSRS",
    sImportAnkiB: "立刻导入",
    importAnkiOk: "已导入 {imported} 张卡片进度（跳过 {skipped} 张）",
    importAnkiFail: "从 Anki 导入失败：{e}",
    sAnkiUrl: "AnkiConnect 地址",
    sDurChk: "核对用时有没有记上",
    sDurChkD: "作答后查一下这次的用时进没进 Anki，没进就在卡片上提示。新版 AnkiConnect（有 /api/v1 接口）直接认用时；老版要打补丁（answerCards 里 card.timer_started -= duration），自动更新后补丁会丢",
    sAutoSync: "答完同步 AnkiWeb",
    sAutoSyncD: "最后一次作答 3 分钟后（或关掉刷卡面板时）让 Anki 同步一次。要在 Anki 里登录过 AnkiWeb",
    sLog: "复习计时记进日记",
    sLogD: "一轮复习（最后一次操作 3 分钟后，或关掉面板时算结束）在今天日记属性区后面插一行；10 分钟内接着复习就延长那一行。用时是这一轮每张卡的真实用时加起来。中途要走开就点面板顶上的 ⏸：表停，这一轮当场记一行，回来另起一行",
    sLogTpl: "那一行的格式",
    sLogTplD: "可用 {start} {end} {n} {detail} {recap}。留空 = 「{tpl}」",
    sSync: "手机同步（Upstash）",
    sSyncD: "手机上答的卡经 Upstash Redis 中转，电脑几秒内写进 Anki。每台设备都填同一个库。上传的只有卡号、作答等级、时间、设备名和 Anki 进度快照（卡号列表），不传卡片内容。",
    sRelayUrl: "REST 地址",
    sRelayUrlD: "Upstash 控制台里 REST API 一栏的 URL（https://…upstash.io）",
    sRelayTok: "REST token",
    sRelayTokD: "同一栏的 token（不是只读的那个）",
    sDevName: "这台设备的名字",
    sDevNameD: "同步状态里显示，只存在这台设备上",
    sTest: "测试连接",
    sTestOk: "连上了（{ms} 毫秒）",
    sTestFail: "连不上：{e}",
    sSound: "提示音",
    sSoundD: "答对一小段往上走的音，答错往下走；揭开、去掉卡片也各有一声。Web Audio 现场合成",
    sAnim: "小烟花",
    sAnimD: "在作答按钮那儿炸一小簇：答对往上散，答错往下落",
    sVol: "音量",
    sVolD: "0 = 静音",
    sTry: "试听",
    sCardTypes: "卡片类型",
    sCardTypesD: "一行一类：「显示名：#ct/标签」。卡片本身或上层母块带该标签时归这一类",
    sTypeBoost: "按卡型调权重",
    sTypeBoostD: "这类卡被抽到的权重乘几（最低 0.1，1 = 不偏向）",
    sInbox: "候诊室文件夹",
    sInboxD: "放每日草稿的目录（留空 = 关闭「待审」和「Tutor」标签页）",
    sPromoteTarget: "「收进」目标笔记",
    sPromoteTargetD: "留空 = 今天业务日日记（按日界）",
    sInsertBefore: "插入到目标行之前（正则）",
    sInsertBeforeD: "在目标笔记里匹配第一行并插在它前面；留空 = 追加到末尾",
    sLeech: "水蛭卡提醒阈值（遗忘次数）",
    sLeechD: "卡片遗忘次数达到这个数时提示复制给 Socratic Tutor；0 = 关闭",
    togglePlayMode: "切换正常/游戏刷卡模式",
    playModeDisabled: "请先在设置 → 游戏模式（Play）中开启",
    playTipOn: "当前为游戏模式（Play），点一下切回正常模式",
    playTipOff: "当前为正常模式（Classic），点一下切到游戏模式",
    sGamify: "启用游戏模式开关",
    sGamifyD: "开启后顶栏显示 ✦ 切换键，随时在正常刷卡与游戏手感间无损切换；不影响排程与笔记",
    sFxPack: "游戏模式音色包",
    sFxPackD: "均由 Web Audio 现场合成，不带音频文件",
    fxPackMarimba: "温润木琴（Marimba）",
    fxPackPaper: "翻纸机械轴（Paper）",
    fxPackChime: "玻璃风铃（Chime）",
    sSimpleRating: "二键极简评分（忘了 / 记得）",
    sSimpleRatingD: "作答区只保留「忘了 (1)」与「记得 (3)」，降低疲惫时的决策负担（双模式通用）",
    simpleAgain: "忘了",
    simpleGood: "记得",
    sSwipe: "聚焦模式滑卡手势",
    sSwipeD: "仅在聚焦模式 ◎ 生效：左滑重来、右滑良好，短卡还可上滑简单 / 下滑困难（双模式通用）",
    swipeOff: "关闭",
    swipeMobile: "仅手机端",
    swipeAlways: "桌面与手机均开启",
    sGamepad: "蓝牙手柄（Gamepad）",
    sGamepadD: "用小手柄 / 游戏手柄刷卡：A 揭开/良好 · B 重来 · X 困难 · Y 简单 · 方向键切卡（仅连上手柄时轮询）",
    sInterludeFolder: "图库 / 语录夹页目录（可选）",
    sInterludeFolderD: "填入库内文件夹或笔记路径（如 Extras/Cheer），Play 模式下每刷几张穿插本地图片或语录；遵守排除目录与私密约束",
    sInterludeEvery: "夹页触发间隔（张）",
    sInterludeEveryD: "每答完多少张卡出现一次本地图库或语录夹页",
    ghostTip: "幽灵复健进度：连续记得 {lit}/{total} 次即可消去红点",
    ghostClearedFloat: "幽灵驱散 ✓",
    hillHead: "未来 7 天到期预测（共 {n} 张）",
    hillToday: "今",
    interludeTag: "🌿 歇一口气",
    interludeNext: "继续走",
    sRestPass: "休整券（温和连签缓冲）",
    sRestPassD: "每满 5 个完整达标日自动攒 1 张休整券（上限 2 张）；漏刷一天时自动消耗 1 张续上连签",
    dayRestTip: "{d} · 使用休整券保留连签",
    restPassTip: "休整券 {n} 张（再达标 {left} 天再攒 1 张）",
    restPassFullTip: "休整券已满 {n} 张（漏刷一天时自动顶上）",
    questsTip: "今日轻委托（点一下展开或收起）",
    questsHead: "今日轻委托",
    questDoneFloat: "轻委托完成 ✦",
    qWarmup: "先热身 {target} 张卡",
    qFocus5: "在聚焦模式 ◎ 答完 {target} 张",
    qRescue: "拾回 {target} 张曾点「重来」的卡",
    qPrune: "整理或修剪 {target} 张卡（候诊室 / 毕业 / 退卡）",
    qReunion: "重温 {target} 张久别重逢的旧卡",
    qWander: "今天走过 {target} 门学科（每门至少 2 张）",
    walkStyleTip: "切换起手抽卡节奏",
    wsStandard: "标准",
    wsWarmup: "低阻热身",
    wsArchaeology: "老卡考古",
    wsMinefield: "排雷挑刺",
    wsWarmup5: "来 5 张热身",
    leechPlayMsg: "顽固记忆 · 第 {n} 次交手",
    leechClearedFloat: "化解顽固卡 ✓",
    recapLeeches: "化解顽固 {n}",
    recapQuests: "轻委托 {d}/{total}",
    stage0: "初见",
    stage1: "发芽",
    stage2: "扎根",
    stage3: "笃定",
    stage4: "常青",
    rescuedFloat: "拾回 ✓",
    flowUp: "心流 · {n}",
    burnFloat: "已毕业 ✦",
    againTuck: "✓ 记下了 · {n} 张后再见",
    flowTip: "诚实心流 · 连答 {n} 张（点「重来」不清零）",
    flowLv1: "入流",
    flowLv2: "顺手",
    flowLv3: "心流",
    goalLastOne: "最后 1 张，点亮露营灯！",
    burnBtn: "毕业",
    burnTip: "光荣毕业：在排程中永久暂停（笔记里的卡片标记原样保留，可撤销）",
    burnedOne: "已毕业封存（原文保留） ",
    wrapUp: "收尾",
    wrapUpTip: "优雅收尾：只保留待拾回的卡与最多 2 张普通卡，答完即刻结算",
    leftWrap: "收尾中 · 还剩 {n} 张",
    finishWrap: "这一轮体面收尾了",
    finishWrapHint: "剩下的卡下次接着走",
    resumeGoal: "继续今日目标",
    more5: "再来 5 张",
    recapStats: "{n} 张 · 约 {m} 分钟",
    recapStepsOnly: "{n} 张",
    recapRescued: "拾回 {n}",
    recapMilestones: "跨阶 {n}",
    recapBurned: "毕业 {n}",
    recapOldestDays: "最久重逢 · {d} 天前",
    recapOldestLate: "久违重逢",
    recapCopy: "复制今日小结",
    recapCopied: "已复制今日小结",
    tutorBtn: "追问",
    tutorBtnDeckTip: "交给 Agent Deck 启动 Socratic Tutor 深入追问 (T)",
    tutorBtnChatTip: "原地打开 Socratic Tutor 深入追问 (T)",
    tutorBeforeReveal: "揭开前卡壳：需要引导式提示",
    tutorAfterReveal: "揭开后深挖：请带我吃透机制与边界",
    tutorKickoff: "我卡在这张卡片上了，请用 Socratic Tutor 模式开始第一问。",
    tutorThinking: "正在组织追问…",
    tutorPlaceholder: "用自己的话回答，或输入疑问（Enter 发送，Shift+Enter 换行）",
    tutorSend: "发送",
    tutorJustTell: "直接告诉我",
    tutorJustTellPrompt: "直接告诉我（请先简要讲清，再出 1 题反问检验）",
    tutorResetTip: "重新开始这段追问",
    tutorCloseTip: "收起追问（保留记录）",
    tutorToDeck: "转 Agent Deck",
    tutorCopyShort: "复制",
    tutorNoKey: "还没配置内置 AI 接口密钥（支持 OpenAI 兼容 / Claude / Gemini，或本机 Ollama）。",
    tutorOpenSettings: "去设置填写",
    tutorErr: "追问请求失败：{e}",
    sTutorEngine: "追问方式",
    sTutorEngineD: "检测到已安装 Agent Deck：默认优先派发给它完整运行 Socratic Tutor；也可切为面板内直连大模型追问",
    sTutorNoDeckD: "未检测到 Agent Deck：点击卡片上的「追问 (T)」将直接在当前卡片下方开启内置 Socratic Tutor 对话",
    tutorEngAuto: "自动（优先 Agent Deck）",
    tutorEngDeck: "Agent Deck（外部 Agent）",
    tutorEngBuiltin: "内置原地追问（BYOK）",
    sTutorProvider: "模型接口格式",
    sTutorProvOpenai: "OpenAI 兼容（OpenAI / DeepSeek / Ollama 等）",
    sTutorProvAnthropic: "Anthropic Claude",
    sTutorProvGemini: "Google Gemini",
    sTutorBaseUrl: "接口地址（可选）",
    sTutorBaseUrlD: "留空使用官方默认地址；填本机地址（如 http://127.0.0.1:11434/v1）时可不填密钥",
    sTutorModel: "模型名称（可选）",
    sTutorModelD: "留空使用所选接口的默认推荐模型",
    sTutorApiKey: "API 密钥",
    sTutorApiKeyD: "仅保存在本库插件配置 data.json 中，直连你填的模型接口",
    harvestCmd: "扫描近期提问并制卡",
    harvestTitle: "认知增量扫描",
    harvestScan: "扫描提问",
    harvestScanning: "扫描中…",
    harvestEmpty: "这个时间窗口内没有新的高信号提问",
    harvestStats: "发现 {n} 条候选（含 {b} 条 /btw · {src}）",
    harvestSrcDeck: "Agent Deck + 日记",
    harvestSrcFeed: "日记 + /btw 同步",
    harvestSrcLocal: "日记 + 本地记忆",
    harvestDraft: "制卡",
    harvestSave: "存入候诊室",
    harvestSaved: "已存草稿到「{p}」 ",
    harvestDupKey: "候诊室里已有这条草稿",
    harvestAiGen: "AI 生成",
    harvestAiBusy: "生成中…",
    harvestStyleQa: "问答卡",
    harvestStyleCloze: "挖空卡",
    harvestCoolNow: "立即待审",
    harvestCool1d: "冷静 1 天",
    harvestConfirmReset: "已保留你的修改；再点一次切换模板会覆盖当前内容",
    harvestHide: "收起",
    harvestExpand: "展开扫描",
    harvestHasCard: "旧卡复发：{r}",
    harvestPrevQ: "前问：{q}",
    harvestParentTask: "主任务：{t}",
    harvestNoBtwAns: "该客户端历史仅记录了提问，未落盘回答",
    harvestAnsPreview: "查看回答参考",
    harvestBatchPrompt: "复制批量 Prompt",
    harvestBatchDelegate: "派发 AI 整理",
    harvestDismissed: "已放过并记录去重 ",
    inboxSetupMsg: "候诊室（Card Inbox）还没开启。启用后会把扫描到的草稿放进 `Card Inbox/`，经你点「收进」后才进入正式笔记与刷卡。",
    inboxSetupBtn: "启用候诊室（Card Inbox）",
    inboxSetupDone: "已启用候诊室（Card Inbox）",
    tutorChat: "追问",
    tutorSaveDraft: "存草稿",
    reasonBtw: "/btw 旁问",
    reasonConcept: "概念",
    reasonConfuse: "困惑",
    reasonContrast: "辨析",
    reasonHypothesis: "校验",
    reasonBelief: "信念更新",
    reasonTaste: "品味红线",
    reasonCustom: "自定义规则",
    reasonDigest: "昨天的问题",
    reasonTermFix: "术语更正",
    reasonVerify: "验收",
    reasonQMark: "❓",
    reasonUserAns: "✍️",
    reasonRefuted: "被推翻",
    reasonDream: "Dream",
    harvestPromoteNow: "直接收进",
    editDraftBtn: "编辑",
    saveDraftBtn: "保存",
    saveAndPromote: "保存并收进",
    draftUpdated: "已更新草稿 ",
    replaceCardBtn: "替换原卡",
    cardReplaced: "已替换原卡 ",
    queueTutor: "加入 Tutor 队列",
    queueTutorShort: "稍后追问",
    queuedTutorMsg: "已加入 Tutor 队列 ",
    tutorAddPlaceholder: "输入想弄懂的概念或问题，回车开始追问…",
    tutorAddBtn: "加入",
    tutorManualAdd: "手动加入",
    manualCapture: "随手捕获",
    cmdSendTutor: "将当前行 / 选中内容加入 Tutor 追问",
    cmdSendInbox: "将当前行 / 选中内容存为候诊室草稿",
    cmdEmptyLine: "当前行和选区都是空的",
    sGrpCore: "核心刷卡与排程模式",
    sGrpDelta: "Cognitive Delta 认知增量工作流",
    sGrpTutor: "Socratic Tutor（刷卡追问）",
    sGrpPlay: "声音、动效与 Play 体验",
    sGrpAdv: "权重、语言卡、进阶排程与同步",
    sCogPreset: "一键开启 Cognitive Delta 工作流",
    sCogPresetD: "自动配置 `Card Inbox` 目录与 4 类 `#ct/*` 标签（不改动现有卡片或笔记）",
    sCogPresetBtn: "一键配置预设",
    sWeeklyBudget: "每周收进上限提醒",
    sWeeklyBudgetD: "用于保护消化带宽的柔和周预算（0 = 关闭提醒）",
    sDeltaTriggers: "自定义触发词 / 正则",
    sDeltaTriggersD: "扫描日记与对话时额外抓取（每行一条或逗号分隔；支持 `#ct/check: 词` 与 `/正则/iu`）",
    sDeltaIgnore: "自定义忽略词 / 正则",
    sDeltaIgnoreD: "命中这些词或 `/正则/iu` 的条目一律跳过（优先级高于触发词与 /btw）",
    sDeltaRuleBad: "规则中有无效或过长的正则（已忽略）：{r}",
    harvestRevisitTutor: "回炉追问",
    wildLapseReason: "现实复发（已有旧卡）",
    nudgeDueBtn: "提前复习",
    nudgedDueMsg: "已将该卡调回今日待复习 ",
    nudgeAlreadyDue: "这张卡今天已在待复习队列里",
    wildLapseKickoff: "我有这张旧卡，但在真实场景里又问了一遍这个问题。请先对比我之前的盲区，帮我诊断为什么没迁移出来。",
    lapseCardMissing: "暂未定位到原卡块，已改为在对话中梳理断点（可存新草稿）",
    scenarioBtn: "场景考我",
    scenarioTip: "针对成熟卡出 1 个没见过的新场景或反例，检验迁移判断力",
    scenarioKickoff: "请针对这张卡出 1 个我没见过的新场景或带隐蔽坑的变体，考考我能不能迁移判断。",
    tutorScenarioReason: "成熟卡场景迁移校验",
    retireObsolete: "已过时 / AI 可代劳（退卡）",
    retiredObsoleteMsg: "已归档为过时退卡 ",
    markHelped: "现实用上了 ★",
    markedHelpedMsg: "已记录 1 次现实派上用场 ★ ",
    helpedBadgeTip: "已在真实工作/决策中派上用场 {n} 次",
    inboxAddPlaceholder: "随手记一条疑问/结论入待审（支持 `原以为 → 实际是`，回车保存）",
    inboxBeliefToggle: "反转",
    inboxBeliefBefore: "原以为…",
    inboxBeliefAfter: "实际是…",
    budgetLabel: "本周已收 {n} / {max} 张",
    budgetFull: "· 接近饱和，优先选能改变判断的卡，或合并淘汰旧卡",
    pasteChatBtn: "粘贴 AI 对话",
    pasteChatPh: "粘贴与 ChatGPT / Claude / Gemini 等工具的对话或关键段落…",
    pasteDeepAiBtn: "AI 深度挖掘（1–3 条）",
    pasteLocalBtn: "本地规则提取",
    pasteCopyPromptBtn: "复制深挖 Prompt",
    pasteEmpty: "请先粘贴一段对话内容",
    pasteNoHits: "未命中触发规则，可改用「AI 深度挖掘」",
    pasteFound: "从粘贴对话里提取了 {n} 条候选",
    pasteAiSaved: "AI 深挖得到 {n} 条高 Alpha 草稿：",
    pasteSaveAll: "全部存入候诊室",
    mergeToggleBtn: "合并多卡",
    mergeCancelBtn: "退出合并",
    mergeAddCard: "加入合并篮",
    mergeAddedMsg: "已加入 Inbox「合并篮」",
    mergeBasketFull: "合并篮最多放 5 张卡片",
    mergeBasketDup: "这张卡已在合并篮里",
    mergeNeedTwo: "请至少勾选 2 条待审草稿，或在刷卡右键选「加入合并篮」",
    mergeAiBtn: "AI 压成 1 张原则卡",
    mergeTplBtn: "模板合并",
    mergeCopyBtn: "复制合并 Prompt",
    mergeClearSrc: "合并后移除所选待审草稿",
    mergeRetireCards: "合并后退掉所选旧卡（记为已合并）",
    mergeDoneMsg: "已合并并生成 1 张原则卡 ",
    mergeBasketLabel: "来自刷卡篮子 {n} 张",
    mergeClearBasket: "清空篮子",
    reasonAlpha: "★ 高效用域",
    harvestQuickInbox: "⚡ 入候诊",
    starShortTip: "现实用上了 ★ (S)",
    starFloat: "★ 现实命中！",
    recapHelped: "现实命中 ★ {n}",
    easyFloat: "轻松 ✦",
    halfwayFloat: "半程达成 ✦",
    lastOneFloat: "最后 1 张！",
    promoteFloat: "收进 ✓",
    draftFloat: "入候诊 ✓",
    inboxKeysHint: "↑↓ 选卡 · ␣/⏎ 确认 · P 直进 · X 放过 · D 延后 · E 编辑 · Z 撤销",
    tutorKeysHint: "↑↓ 选 · ␣/⏎ 追问 · X 完成 · Z 撤销",
    alphaHitChip: "★ 累计命中 {n}",
    tutorPromoteDone: "收进并完成",
    finishDeltaPulse: "✦ 顺手收割今日 {n} 条新提问 →",
    finishInboxBridge: "前往候诊室分诊 ({n}) →"
  },
  en: {
    viewTitle: "Card Walk",
    open: "Open Card Walk",
    syncNow: "Sync now",
    head: "🃏 Card Walk · {date}",
    focusTip: "Focus on one card (⌥⌘→ in, ⌥⌘← or Esc out)",
    againTip: "Draw again",
    noFocus: "No card to focus",
    backTip: "Look back at answered cards, one by one (or ↑ on the top card)",
    noPrev: "No earlier answered cards",
    prevTag: " · ↶ {n} back",
    crumbTip: "Click or press C to expand to this level, ⌘-click to open the note",
    fold: "Collapse",
    ctxStale: "The note has changed and can't be expanded: press ↻ to draw again",
    pauseTip: "Pause the timer: log this session now, start a new one when you're back",
    resumeTip: "Resume the timer",
    goal: "Today {done} / {goal}",
    goalMet: "✓ Today {done} / {goal}",
    dayTip: "{d} · {n} cards",
    streak: "{n}-day streak",
    streak0: "Start your streak today",
    left: "{n} left in this batch",
    finishMet: "Today's {goal} cards are done",
    finish: "This batch is done",
    finishMetHint: "You can stop here. Cards marked Again will come back later.",
    finishHint: "No more cards in this range. Try another range or category.",
    more10: "10 more",
    walk: "🎲 Random walk",
    counts: "Cards {c} · Clozes {z}",
    dueN: " · {n} due today",
    tabMain: "Knowledge",
    tabLang: "Language",
    tabInbox: "Inbox",
    tabTutor: "Tutor",
    all: "All",
    other: "Other",
    r7: "7 days",
    r30: "1 month",
    rAll: "All",
    emptyDue: "Nothing due or new in this range today. Try another range.",
    emptyAll: "No cards or clozes to draw",
    emptyRange: "No cards or clozes added in the last {n} days",
    emptyLang: "No language cards or clozes",
    emptySubj: "No cards or clozes in “{s}”",
    emptyType: "No cards or clozes for this card type",
    kCard: "🃏 Card",
    kCloze: "✂️ Cloze",
    again: " · 🔁 One more time",
    reveal: "👁 Reveal",
    uncardCard: "Stop using as a card (remove #card)",
    uncardCloze: "Stop using as a card (remove cloze marks)",
    uncardShort: "Drop card",
    openSrc: "Open source note",
    leechMsg: "{n} lapses",
    copyTutor: "Copy for Tutor",
    dispatchTutor: "Send to Tutor",
    suspendOne: "Suspend card",
    suspendedOne: "Suspended this card ",
    buryCard: "Bury until tomorrow",
    buriedOne: "Buried until tomorrow ",
    localModeStatus: "Plugin mode · Built-in FSRS",
    localSaved: "Saved local FSRS progress",
    ankiOfferLive: "Detected Anki running on this computer. Sync with Anki?",
    ankiOfferVault: "Detected Anki flashcards setup in this vault. Connect to Anki?",
    ankiOfferYes: "Sync with Anki",
    ankiOfferNo: "No thanks, stay here",
    tutorDispatched: "Dispatched to Agent Deck",
    tutorDispatchFallback: "Dispatch failed, copied to clipboard instead: {e}",
    tutorCopied: "Copied for socratic-tutor",
    tutorCopyFail: "Copy failed: {e}",
    tutorManual: "Manual review check",
    tutorLabel: "Tutor check",
    tutorPrompt: "Run a targeted 2-3 turn socratic-tutor check below. Do NOT lecture or reveal cloze answers upfront:\n- Topic/Type: {typeOrTutor}\n- Context: {contextOrSrc}\n- Content:\n{text}\n- Trigger: {reason}\nAsk me to explain the mechanism or boundary first. Only on a real gap, propose 1 sharper rewrite draft or suggest dropping the card.",
    pacingHint: "{c} notes added in 14d; at {g}/day your queue will fill soon",
    inboxEmpty: "Inbox is empty",
    draftStats: "{c} cards · {b} clozes",
    noLinkTag: "Unlinked",
    promote: "Promote",
    dismiss: "Dismiss",
    toTutor: "To Tutor",
    defer1d: "Defer 1d",
    keepPlain: "Keep plain text",
    promotedTo: "Promoted to “{p}” ",
    noTarget: "Target note “{p}” not found (not created)",
    dupTarget: "Target note “{p}” already has this block",
    dismissedMsg: "Dismissed draft ",
    dismissedManyMsg: "Dismissed {n} stale drafts ",
    movedTutorMsg: "Moved to Tutor queue ",
    keptPlainMsg: "Kept plain text ",
    deferredTo: "Deferred until {d}",
    coolingH: "Cooling ({n})",
    coolUntil: "Until {d}",
    staleH: "Stale ({n})",
    dismissAllStale: "Dismiss all",
    srcCopied: "Copied session source: {s}",
    srcMissing: "Source note not found: {s}",
    srcFallback: "Block ID not found; opened note",
    tutorEmpty: "Tutor queue is empty",
    tutorDone: "Done",
    tutorDoneMsg: "Marked done ",
    notInAnki: "Not in Anki yet",
    noAnkiCard: "Not found in Anki",
    ankiDown: "Anki is not running ",
    retry: "Retry",
    suspended: "Suspended",
    buried: "Buried",
    isNew: "New",
    dueToday: "Due today",
    learning: "Learning",
    inDays: "Due in {n} days",
    interval: "Interval {n} days",
    noSnap: "No Anki progress from a computer yet",
    noRelay: "Sync is off: you can read cards here but not answer them",
    answeredHere: "✓ Answered on this device",
    answeredOn: "Already answered on {dev}",
    queuedPhone: "Answered on {dev}, waiting to go into Anki",
    notDue: "Not due yet",
    changedElsewhere: "Progress just updated: already answered elsewhere",
    ease1: "Again",
    ease2: "Hard",
    ease3: "Good",
    ease4: "Easy",
    nextDays: "✓ Next in {n} days",
    soon: "✓ Back soon",
    savedUp: "✓ Uploaded · your computer will add it to Anki",
    savedLocal: "✓ Saved here · will upload when online",
    durWarn: " · ⚠️ Review time not recorded in Anki",
    notRecorded: "Not recorded in Anki: {e}",
    rejected: "Anki did not accept the answer",
    goalDone: "Today's {goal} cards are done 🎉",
    noMark: "No #card or cloze marks in this block",
    changed: "The note has changed since it was loaded. Refresh and try again.",
    uncarded: "This block in “{f}” is no longer a card ",
    undo: "Undo",
    undone: "Undone",
    cantUndo: "The note changed again, can't undo",
    logFail: "Couldn't log the review session: {e}",
    logTpl: "DONE {start}-{end} Reviewed {n} cards ({detail})",
    logAns: "answered {n}",
    logAgain: "again {n}",
    logLook: "viewed {n}",
    ankiSyncFail: "Anki sync failed: {e}. Your reviews are saved in Anki and will go up with the next sync.",
    justNow: "just now",
    sAgo: "{n}s ago",
    mAgo: "{n} min ago",
    hAgo: "{n} h ago",
    dAgo: "{n} d ago",
    offD: "Phone sync is off · add an Upstash database in settings to review on your phone",
    offM: "Sync is off · enter the same Upstash URL and token as on your computer to answer cards",
    err: "Can't reach the sync server: {e}",
    errLocal: " · {n} answers saved here, they'll upload when online",
    connecting: "Connecting…",
    dPhone: "📱 {dev} active {ago}",
    dFromPhone: "{n} phone answers added to Anki today",
    dIdle: "Sync OK · progress checked {ago}",
    dNoPhone: " · phone seen {ago}",
    dAnkiDown: "Anki isn't running · phone answers will be added when it starts",
    dWaiting: " · {n} waiting",
    mLive: "Computer online · Anki running · progress synced {ago}",
    mNoAnki: "Computer online, Anki not running · answers are queued",
    mOffline: "Computer offline since {ago} · using its last progress",
    mNever: "No computer has connected yet",
    mToday: "Answered here today: {n} · in Anki {a} · waiting {w}",
    mLocal: " · not uploaded {n}",
    mRejected: " · rejected {n}",
    hintOffline: "Nobody changes Anki while the computer is off, so this progress is still current. Answers here wait until it's back.",
    hintNoAnki: "Queued answers go into Anki as soon as it starts.",
    devices: "Devices",
    recent: "Recent answers",
    none: "None today",
    stSaved: "Saved",
    stUp: "Uploaded",
    stAnki: "Anki",
    thisDev: " (this one)",
    rejectedAs: "Rejected by Anki: {e}",
    ivl: "in {n} d",
    ivl0: "back soon",
    ankiOn: "Anki running",
    ankiOff: "Anki not running",
    cardDeleted: "Anki did not accept it (card deleted?)",
    sJournal: "Journal folder",
    sJournalD: "Leave empty to follow the core Daily notes folder and date format. Cards in journals are dated by the journal date, others by file creation time.",
    sExclude: "Excluded folders / files",
    sExcludeD: "Comma separated",
    sPrivate: "Private links",
    sPrivateD: "Blocks containing these links are never drawn (comma separated)",
    sCount: "Cards shown at once",
    sGoal: "Daily goal (cards)",
    sAutoOpen: "Open a Card Walk tab every day",
    sAutoOpenD: "The first time you open Obsidian each day, add a tab to the right sidebar without taking focus",
    sWeight: "Weighting",
    sRecent: "Favor newer cards",
    sRecentD: "The newest cards are this many times more likely to be drawn than very old ones, fading with age (halves about every 3 months); 1 = no preference",
    sDue: "Among due cards, favor the most overdue",
    sDueD: "Due cards always come first; this only sets their order. Each step overdue (more than 1 / 7 / 30 days) multiplies the weight by this number; 1 = no preference",
    sSubjB: "Weight by subject",
    sSubjBD: "Multiply how likely this subject's cards are to be drawn; 1 = no preference. All weights multiply together",
    sSubjPauseTip: "Pause subject (skip in All deck while keeping its chip browsable)",
    sBoost: "Favor cards linking to",
    sBoostD: "Cards whose block or parent blocks link to these pages (comma separated, case-insensitive) get the multiplier below",
    sBoostN: "Multiplier for those links",
    sBoostND: "1 = no preference",
    sSubjects: "Subjects",
    sSubjectsD: "One per line: “Name: link, link | folder, folder”. A card belongs to the first subject whose links appear in it or its parent blocks, or whose folders contain it. Others go to “Other”, or, if Second Brain is installed, to the most similar subject by meaning.",
    sSuggest: "Suggest subjects from your cards",
    sSuggestD: "Looks at the pages your cards and their parent blocks link to and the folders they're in, and picks the few that split your cards best (cards already in a subject don't count). They're added above; rename, merge or delete them as you like.",
    sSuggestB: "Suggest",
    suggestNone: "No links or folders are shared by enough cards",
    suggestAdded: "Added {n} subjects; rename, merge or delete them in settings",
    sLang: "Language cards",
    sLangP: "Language link pattern (regex)",
    sLangPD: "Cards linking (in the block or its parents/children) to a page whose name matches go to a separate “Language” tab. Leave empty to turn this off.",
    sLangE: "Pages that don't count",
    sLangED: "Comma separated",
    sLangG: "Guess foreign-word clozes",
    sLangGD: "Clozes that hide only English or Japanese words, or whole English sentences, count as language cards even without links",
    sKnow: "Concept folders",
    sKnowD: "Clozes linking to pages in these folders are never guessed as language cards (comma separated)",
    sAnki: "Anki",
    sAnkiR: "Answer into Anki",
    sAnkiRD: "After revealing, answer Again / Hard / Good / Easy and the review goes straight into Anki (on a computer, Anki must be running with AnkiConnect). Only cards that are due or new are drawn. Each review records the real time spent, from the previous action to this one, excluding pauses, at most 60 seconds per card (newer AnkiConnect takes it directly; older versions ignore it unless patched).",
    sSched: "Scheduler",
    sSchedMode: "Mode",
    sSchedModeD: "Review inside the plugin by default (built-in FSRS-6, saved to fsrs-state.json). Switch to Anki only if you want AnkiConnect sync.",
    sSchedAnki: "Connect to Anki (AnkiConnect)",
    sSchedLocal: "Review in plugin only (default, no Anki)",
    sFsrsRet: "Desired retention",
    sFsrsRetD: "Recommended 0.85–0.92 (default 0.90); higher means shorter intervals",
    sFsrsMax: "Maximum interval (days)",
    sFsrsLearn: "Learning steps",
    sFsrsLearnD: "Comma-separated s/m/h/d; empty = graduate on first pass",
    sFsrsRelearn: "Relearning steps",
    sFsrsFuzz: "Interval fuzz (load-balanced)",
    sFsrsFuzzD: "Spread intervals toward lighter days so cards don't pile up on one date",
    sFsrsBury: "Bury sibling cards on answer",
    sFsrsBuryD: "After answering one cloze/reversed card of a note, defer its siblings until tomorrow",
    sFsrsEasyDays: "Easy days",
    sFsrsEasyDaysD: "Weekdays to lighten review load (e.g. Sat, Sun or 周六, 周日; comma-separated)",
    sFsrsWeights: "FSRS weights (optional: 19 for FSRS-5 or 21 for FSRS-6)",
    sFsrsWeightsD: "Leave empty for defaults, or paste comma-separated weights from the Anki FSRS optimizer",
    sFsrsWeightsBad: "Invalid weights: leave empty or provide 19 or 21 numbers",
    sFsrsSubjWeights: "Per-subject FSRS weights (optional)",
    sFsrsSubjWeightsD: "One per line: “Subject: 19 or 21 comma-separated weights”. Unlisted subjects use global weights.",
    sFsrsSubjWeightsBad: "Invalid subject weights: each line must be “Subject: 19 or 21 numbers”",
    sExportRevlog: "Export revlog CSV",
    sExportRevlogD: "Export standard fsrs-optimizer CSV (also saved as fsrs-revlog.csv in the plugin folder)",
    sExportRevlogB: "Export CSV",
    exportRevlogOk: "Exported {count} review rows to {path}",
    exportRevlogEmpty: "No local review logs to export yet",
    exportRevlogFail: "Export failed: {e}",
    sImportAnki: "Import progress from Anki",
    sImportAnkiD: "One-time migration of stability, difficulty, interval, and reps from local Anki into built-in FSRS",
    sImportAnkiB: "Import now",
    importAnkiOk: "Imported {imported} cards (skipped {skipped})",
    importAnkiFail: "Anki import failed: {e}",
    sAnkiUrl: "AnkiConnect URL",
    sDurChk: "Check the review time",
    sDurChkD: "After answering, check that the review time reached Anki and warn on the card if it didn't. Newer AnkiConnect (with the /api/v1 interface) takes the time directly; older versions need a patch (card.timer_started -= duration in answerCards), which updates remove",
    sAutoSync: "Sync AnkiWeb after answering",
    sAutoSyncD: "Ask Anki to sync 3 minutes after the last answer (or when the panel is closed). Requires an AnkiWeb login in Anki.",
    sLog: "Log review sessions in the journal",
    sLogD: "Each session (ends 3 minutes after the last action or when the panel closes) adds a line after today's properties; reviewing again within 10 minutes extends it. The time is the real time spent on each card, added up. Stepping away? Press ⏸ at the top of the panel: the timer stops, the session is logged now and a new line starts when you're back.",
    sLogTpl: "Log line format",
    sLogTplD: "Use {start} {end} {n} {detail} {recap}. Empty = “{tpl}”",
    sSync: "Phone sync (Upstash)",
    sSyncD: "Answers made on your phone go through an Upstash Redis database and reach Anki on your computer within seconds. Use the same database on every device. Only card IDs, ratings, times, device names and an Anki progress snapshot (card IDs) are uploaded, never card content.",
    sRelayUrl: "REST URL",
    sRelayUrlD: "The REST API URL from the Upstash console (https://…upstash.io)",
    sRelayTok: "REST token",
    sRelayTokD: "The token from the same section (not the read-only one)",
    sDevName: "This device's name",
    sDevNameD: "Shown in the sync status; stored on this device only",
    sTest: "Test connection",
    sTestOk: "Connected ({ms} ms)",
    sTestFail: "Failed: {e}",
    sSound: "Sounds",
    sSoundD: "A rising chime for Good / Easy, a falling one for Again / Hard, plus small sounds for reveal and remove. Synthesized with Web Audio.",
    sAnim: "Sparks",
    sAnimD: "A small burst at the answer button: up for right, down for wrong",
    sVol: "Volume",
    sVolD: "0 = mute",
    sTry: "Preview",
    sCardTypes: "Card types",
    sCardTypesD: "One per line: “Name: #ct/tag”. Matches on the card line or its parent chain.",
    sTypeBoost: "Weight by card type",
    sTypeBoostD: "Multiplier for each card type (min 0.1, 1 = neutral)",
    sInbox: "Inbox folder",
    sInboxD: "Folder for daily card drafts (leave empty to hide Inbox & Tutor tabs)",
    sPromoteTarget: "Promote target note",
    sPromoteTargetD: "Leave empty for today's business-day journal",
    sInsertBefore: "Insert before matching line (regex)",
    sInsertBeforeD: "Insert before the first line matching this regex; leave empty to append",
    sLeech: "Leech threshold (lapses)",
    sLeechD: "Prompt Socratic Tutor help once Anki lapses reach this number; 0 = off",
    togglePlayMode: "Toggle Classic / Play mode",
    playModeDisabled: "Enable Play mode in Settings first",
    playTipOn: "Play mode active — click to switch back to Classic",
    playTipOff: "Classic mode — click to switch to Play mode",
    sGamify: "Enable Play mode toggle",
    sGamifyD: "Shows a ✦ toggle in the header to switch losslessly between Classic and Play; scheduling and notes stay untouched",
    sFxPack: "Play sound pack",
    sFxPackD: "Synthesized live with Web Audio; no audio files bundled",
    fxPackMarimba: "Warm Marimba",
    fxPackPaper: "Paper & Tactile",
    fxPackChime: "Glass Chime",
    sSimpleRating: "Two-button rating (Forgot / Good)",
    sSimpleRatingD: "Show only “Forgot (1)” and “Good (3)” to reduce decision fatigue in either mode",
    simpleAgain: "Forgot",
    simpleGood: "Good",
    sSwipe: "Focus-mode swipe gestures",
    sSwipeD: "Active only in Focus mode ◎: swipe left Again, right Good; short cards also support up Easy / down Hard",
    swipeOff: "Off",
    swipeMobile: "Mobile only",
    swipeAlways: "Desktop & mobile",
    sGamepad: "Bluetooth gamepad",
    sGamepadD: "Review with a controller: A reveal/Good · B Again · X Hard · Y Easy · D-pad navigate (polls only while connected)",
    sInterludeFolder: "Local gallery / quotes folder (optional)",
    sInterludeFolderD: "Vault folder or note path (e.g. Extras/Cheer) for Play-mode interludes; respects excluded folders and privacy rules",
    sInterludeEvery: "Interlude interval (cards)",
    sInterludeEveryD: "Show a local image or quote after every N answers",
    ghostTip: "Ghost recovery: recall {lit}/{total} times in a row",
    ghostClearedFloat: "Ghost cleared ✓",
    hillHead: "Next 7 days due ({n} cards)",
    hillToday: "Today",
    interludeTag: "🌿 Breather",
    interludeNext: "Keep walking",
    sRestPass: "Rest Pass (gentle streak buffer)",
    sRestPassD: "Earn 1 Rest Pass every 5 full goal days (max 2); auto-spent if a day is missed",
    dayRestTip: "{d} · Streak kept by Rest Pass",
    restPassTip: "{n} Rest Pass(es) ({left} more goal days for +1)",
    restPassFullTip: "Rest Passes full ({n} max)",
    questsTip: "Daily light quests (click to toggle)",
    questsHead: "Today's light quests",
    questDoneFloat: "Quest done ✦",
    qWarmup: "Warm up with {target} cards",
    qFocus5: "Answer {target} cards in Focus mode ◎",
    qRescue: "Rescue {target} Again card",
    qPrune: "Prune or triage {target} item (Inbox / Graduate / Drop)",
    qReunion: "Revisit {target} long-seen card",
    qWander: "Walk across {target} subjects (2+ cards each)",
    walkStyleTip: "Switch opening draw style",
    wsStandard: "Standard",
    wsWarmup: "Low-friction",
    wsArchaeology: "Archaeology",
    wsMinefield: "Minefield",
    wsWarmup5: "5-card warmup",
    leechPlayMsg: "Stubborn card · encounter #{n}",
    leechClearedFloat: "Stubborn card tamed ✓",
    recapLeeches: "Tamed {n}",
    recapQuests: "Quests {d}/{total}",
    stage0: "New",
    stage1: "Sprout",
    stage2: "Rooted",
    stage3: "Steady",
    stage4: "Evergreen",
    rescuedFloat: "Rescued ✓",
    flowUp: "Flow · {n}",
    burnFloat: "Graduated ✦",
    againTuck: "✓ Tucked · back in {n}",
    flowTip: "Honest flow · {n} cards (Again never resets)",
    flowLv1: "Warmed",
    flowLv2: "Rhythm",
    flowLv3: "In flow",
    goalLastOne: "Last card — light the lantern!",
    burnBtn: "Graduate",
    burnTip: "Graduate card: suspend in scheduler while keeping note marks intact (undoable)",
    burnedOne: "Graduated and suspended (note kept) ",
    wrapUp: "Wrap up",
    wrapUpTip: "Wrap up gracefully: finish Again cards plus at most 2 regular cards",
    leftWrap: "Wrapping up · {n} left",
    finishWrap: "Wrapped up cleanly",
    finishWrapHint: "Remaining cards will wait for next time",
    resumeGoal: "Resume daily goal",
    more5: "5 more",
    recapStats: "{n} cards · ~{m} min",
    recapStepsOnly: "{n} cards",
    recapRescued: "Rescued {n}",
    recapMilestones: "Leveled {n}",
    recapBurned: "Graduated {n}",
    recapOldestDays: "Longest reunion · {d}d",
    recapOldestLate: "Long time no see",
    recapCopy: "Copy summary",
    recapCopied: "Summary copied",
    tutorBtn: "Tutor",
    tutorBtnDeckTip: "Dive deeper in Agent Deck with Socratic Tutor (T)",
    tutorBtnChatTip: "Open inline Socratic Tutor drawer (T)",
    tutorBeforeReveal: "Stuck before reveal: guide without spoilers",
    tutorAfterReveal: "Dive deeper after reveal: probe mechanism & edge cases",
    tutorKickoff: "I am stuck on this card. Start your first Socratic Tutor question.",
    tutorThinking: "Thinking of a question…",
    tutorPlaceholder: "Explain in your own words or ask (Enter to send, Shift+Enter newline)",
    tutorSend: "Send",
    tutorJustTell: "Just tell me",
    tutorJustTellPrompt: "Just tell me clearly, then test me with one follow-up.",
    tutorResetTip: "Restart this tutor chat",
    tutorCloseTip: "Collapse drawer (keeps history)",
    tutorToDeck: "Agent Deck",
    tutorCopyShort: "Copy",
    tutorNoKey: "Built-in Tutor needs an API key (OpenAI-compatible / Claude / Gemini, or a local Ollama URL).",
    tutorOpenSettings: "Open settings",
    tutorErr: "Tutor request failed: {e}",
    sTutorEngine: "Tutor mode",
    sTutorEngineD: "Agent Deck is installed: Auto dispatches to it for full Socratic Tutor sessions, or switch to the built-in inline chat",
    sTutorNoDeckD: "Agent Deck is not installed: clicking Tutor (T) on any card opens the built-in Socratic Tutor drawer directly",
    tutorEngAuto: "Auto (prefer Agent Deck)",
    tutorEngDeck: "Agent Deck (external agent)",
    tutorEngBuiltin: "Built-in inline chat (BYOK)",
    sTutorProvider: "API format",
    sTutorProvOpenai: "OpenAI-compatible (OpenAI / DeepSeek / Ollama)",
    sTutorProvAnthropic: "Anthropic Claude",
    sTutorProvGemini: "Google Gemini",
    sTutorBaseUrl: "Base URL (optional)",
    sTutorBaseUrlD: "Leave empty for provider default; local URLs (e.g. http://127.0.0.1:11434/v1) work without a key",
    sTutorModel: "Model (optional)",
    sTutorModelD: "Leave empty for the provider's default model",
    sTutorApiKey: "API key",
    sTutorApiKeyD: "Stored locally in plugin data.json; sent only to the endpoint you configure",
    harvestCmd: "Harvest recent questions to drafts",
    harvestTitle: "Cognitive Delta Harvest",
    harvestScan: "Scan questions",
    harvestScanning: "Scanning…",
    harvestEmpty: "No new high-signal questions in this window",
    harvestStats: "{n} candidates ({b} /btw · {src})",
    harvestSrcDeck: "Agent Deck + Journal",
    harvestSrcFeed: "Journal + /btw feed",
    harvestSrcLocal: "Journal + Local memory",
    harvestDraft: "Draft",
    harvestSave: "Save to Inbox",
    harvestSaved: "Saved draft to “{p}” ",
    harvestDupKey: "Draft with this key is already in Inbox",
    harvestAiGen: "AI Draft",
    harvestAiBusy: "Drafting…",
    harvestStyleQa: "Q&A",
    harvestStyleCloze: "Cloze",
    harvestCoolNow: "Ready now",
    harvestCool1d: "Cool 1d",
    harvestConfirmReset: "Edits kept; click again to reset draft to template",
    harvestHide: "Hide",
    harvestExpand: "Show harvest",
    harvestHasCard: "Re-asked card: {r}",
    harvestPrevQ: "Prev: {q}",
    harvestParentTask: "Parent: {t}",
    harvestNoBtwAns: "Client history stored question only (no answer recorded)",
    harvestAnsPreview: "View answer snippet",
    harvestBatchPrompt: "Copy Batch Prompt",
    harvestBatchDelegate: "Delegate Batch",
    harvestDismissed: "Dismissed & recorded ",
    inboxSetupMsg: "Card Inbox is not enabled yet. Enabling creates drafts in `Card Inbox/` so you review before promoting to active cards.",
    inboxSetupBtn: "Enable Card Inbox",
    inboxSetupDone: "Card Inbox enabled",
    tutorChat: "Chat",
    tutorSaveDraft: "Save draft",
    reasonBtw: "/btw",
    reasonConcept: "Concept",
    reasonConfuse: "Confused",
    reasonContrast: "Contrast",
    reasonHypothesis: "Check",
    reasonBelief: "Belief update",
    reasonTaste: "Taste / rule",
    reasonCustom: "Custom rule",
    reasonDigest: "Yesterday",
    reasonTermFix: "Term fix",
    reasonVerify: "Verify",
    reasonQMark: "❓",
    reasonUserAns: "✍️",
    reasonRefuted: "Refuted",
    reasonDream: "Dream",
    harvestPromoteNow: "Promote now",
    editDraftBtn: "Edit",
    saveDraftBtn: "Save",
    saveAndPromote: "Save & promote",
    draftUpdated: "Draft updated ",
    replaceCardBtn: "Replace card",
    cardReplaced: "Card replaced ",
    queueTutor: "Add to Tutor queue",
    queueTutorShort: "Queue Tutor",
    queuedTutorMsg: "Added to Tutor queue ",
    tutorAddPlaceholder: "Type a concept or question, Enter to tutor…",
    tutorAddBtn: "Add",
    tutorManualAdd: "Manual",
    manualCapture: "Captured",
    cmdSendTutor: "Send line / selection to Socratic Tutor",
    cmdSendInbox: "Save line / selection to Inbox draft",
    cmdEmptyLine: "Current line and selection are empty",
    sGrpCore: "Core Review & Scheduler",
    sGrpDelta: "Cognitive Delta Workflow",
    sGrpTutor: "Socratic Tutor",
    sGrpPlay: "Audio, Visuals & Play Mode",
    sGrpAdv: "Weights, Language, Advanced & Sync",
    sCogPreset: "One-click Cognitive Delta setup",
    sCogPresetD: "Fill default `Card Inbox` folder and 4 `#ct/*` card types without touching existing notes",
    sCogPresetBtn: "Enable preset",
    sWeeklyBudget: "Weekly promote budget",
    sWeeklyBudgetD: "Gentle weekly cap in Inbox to protect attention bandwidth (0 = off)",
    sDeltaTriggers: "Custom triggers / regex",
    sDeltaTriggersD: "Extra words or `/regex/iu` to harvest from notes & chats (line or comma-separated; supports `#ct/check: word`)",
    sDeltaIgnore: "Custom ignore rules / regex",
    sDeltaIgnoreD: "Skip lines matching these words or `/regex/iu` (overrides triggers & /btw)",
    sDeltaRuleBad: "Ignored invalid or oversized regex in rules: {r}",
    harvestRevisitTutor: "Revisit in Tutor",
    wildLapseReason: "Re-asked in real work",
    nudgeDueBtn: "Review sooner",
    nudgedDueMsg: "Moved card back to today's queue ",
    nudgeAlreadyDue: "Already due in today's queue",
    wildLapseKickoff: "I already had this card, yet asked it again in real work. Contrast my prior mental model with the new context and find why transfer failed.",
    lapseCardMissing: "Original card block not found; opened Tutor chat to draft a fresh insight instead",
    scenarioBtn: "Test transfer",
    scenarioTip: "Test this mature card with an unseen scenario or subtle failure case",
    scenarioKickoff: "Test my transfer on this card using 1 unseen practical scenario or subtle failure case.",
    tutorScenarioReason: "Mature card transfer check",
    retireObsolete: "Obsolete / AI handles now (Drop card)",
    retiredObsoleteMsg: "Retired as obsolete ",
    markHelped: "Helped in real work ★",
    markedHelpedMsg: "Logged 1 real-world hit ★ ",
    helpedBadgeTip: "Marked useful in real work {n} time(s)",
    inboxAddPlaceholder: "Quick note to Inbox (supports `thought X -> actually Y`, Enter)",
    inboxBeliefToggle: "Flip",
    inboxBeliefBefore: "Thought…",
    inboxBeliefAfter: "Actually…",
    budgetLabel: "Promoted {n} / {max} this 7d",
    budgetFull: "· Near cap — prioritize decision-changing cards or consolidate old ones",
    pasteChatBtn: "Paste AI chat",
    pasteChatPh: "Paste a ChatGPT / Claude / Gemini conversation or key excerpt…",
    pasteDeepAiBtn: "AI deep extract (1–3)",
    pasteLocalBtn: "Local rule extract",
    pasteCopyPromptBtn: "Copy deep prompt",
    pasteEmpty: "Paste some conversation text first",
    pasteNoHits: "No rule matches — try “AI deep extract”",
    pasteFound: "Extracted {n} candidate(s) from pasted chat",
    pasteAiSaved: "AI mined {n} high-Alpha draft(s):",
    pasteSaveAll: "Save all to Inbox",
    mergeToggleBtn: "Consolidate",
    mergeCancelBtn: "Cancel merge",
    mergeAddCard: "Add to merge basket",
    mergeAddedMsg: "Added card to Inbox merge basket",
    mergeBasketFull: "Merge basket holds at most 5 cards",
    mergeBasketDup: "Card is already in merge basket",
    mergeNeedTwo: "Select at least 2 Inbox drafts, or use “Add to merge basket” on walk cards",
    mergeAiBtn: "AI condense to 1 card",
    mergeTplBtn: "Template merge",
    mergeCopyBtn: "Copy merge prompt",
    mergeClearSrc: "Remove selected drafts after merge",
    mergeRetireCards: "Uncard selected walk cards as merged",
    mergeDoneMsg: "Consolidated into 1 principle card ",
    mergeBasketLabel: "{n} walk card(s) in basket",
    mergeClearBasket: "Clear basket",
    reasonAlpha: "★ High-Alpha",
    harvestQuickInbox: "⚡ Quick Inbox",
    starShortTip: "Helped in real work ★ (S)",
    starFloat: "★ Real-world hit!",
    recapHelped: "Real-world ★ {n}",
    easyFloat: "Breezy ✦",
    halfwayFloat: "Halfway there ✦",
    lastOneFloat: "Last card!",
    promoteFloat: "Promoted ✓",
    draftFloat: "Queued ✓",
    inboxKeysHint: "↑↓ select · ␣/⏎ act · P promote · X dismiss · D defer · E edit · Z undo",
    tutorKeysHint: "↑↓ select · ␣/⏎ chat · X done · Z undo",
    alphaHitChip: "★ {n} hits",
    tutorPromoteDone: "Promote & done",
    finishDeltaPulse: "✦ Harvest {n} new question(s) from today →",
    finishInboxBridge: "Triage {n} Inbox draft(s) →"
  }
};
var getLang = () => "en";
function initI18n(langFn) {
  getLang = typeof langFn === "function" ? langFn : () => "en";
}
var lang = () => String(getLang() || "en").startsWith("zh") ? "zh" : "en";
var t = (k, vars) => {
  const s = STR[lang()][k] ?? STR.en[k] ?? k;
  return vars ? s.replace(/\{(\w+)\}/g, (m, n) => vars[n] ?? m) : s;
};
function ago(ts) {
  const s = Math.max(0, Math.round((Date.now() - ts) / 1e3));
  if (s < 5) return t("justNow");
  if (s < 60) return t("sAgo", { n: s });
  if (s < 3600) return t("mAgo", { n: Math.round(s / 60) });
  if (s < 86400) return t("hAgo", { n: Math.round(s / 3600) });
  return t("dAgo", { n: Math.round(s / 86400) });
}

// src/anki.js
var import_obsidian = require("obsidian");

// src/card-text.js
var BLOCK_ID_LINE_RE = /^\s*\^[\w-]+\s*$/;
var BLOCK_ID_END_RE = /(?:^|\s+)\^[\w-]+\s*$/;
var BLOCK_ID_CAPTURE_RE = /(?:^|\s)\^([\w-]+)\s*$/;
var CARD_TAG_DETECT_RE = /#(card|flashcard|reversed)\b/i;
var CARD_TAG_FULL_RE = /#(card|flashcard|reversed)(-reminder|-reverse|\/reverse)?(?![\w-])/i;
var REVERSED_CARD_RE = /#(reversed|(?:card|flashcard)(?:-reverse|\/reverse))(?![\w-])/i;
var CARD_TAG_STRIP_RE = /\s*#(card|flashcard|reversed)(-reminder|-reverse|\/reverse)?(?![\w-])/gi;
var isReversedCard = (text) => REVERSED_CARD_RE.test(String(text || ""));
var CLOZE_DETECT_RE = /==[^=\s][^=\n]*==|\{\{c\d+::/;
var CLOZE_SPAN_RE = /\{\{c(\d+)::((?:(?!::|\}\})[\s\S])*?)(?:::[^}]*)?\}\}|\{(\d+):([^{}\n]*?)\}|==([^=\n]+)==/g;
var LIST_PREFIX_RE = /^\s*(?:[-*+]|\d+[.)])\s+(?:\[.\]\s+)?/;
var LINE_PREFIX_RE = /^\s*(?:>\s*)*(?:(?:[-*+]|\d+[.)])\s+)?(?:\[.\]\s+)?(?:#{1,6}\s+)?/;
var SELF_MARK = "";
var isBlockIdLine = (l) => BLOCK_ID_LINE_RE.test(l);
var stripBlockId = (l) => String(l).replace(BLOCK_ID_END_RE, "");
var extractBlockId = (l) => String(l).match(BLOCK_ID_CAPTURE_RE)?.[1] || null;
var cardText = (s) => stripCognitiveMarks(String(s).replace(CARD_TAG_STRIP_RE, ""));
function plain(s) {
  return stripCognitiveMarks(s).replace(/^\s*(?:[-*+]|\d+[.)])\s+/gm, "").replace(/\s\^[\w-]+\s*$/gm, "").replace(/\[\[([^\]|]*\|)?([^\]]*)\]\]/g, "$2").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/==|\*\*|__/g, "").replace(/\s+/g, " ").trim();
}
function clozeMask(text, target) {
  let auto = 0;
  return String(text).replace(CLOZE_SPAN_RE, (m, n1, b1, n2, b2, b3) => {
    const num = n1 ? +n1 : n2 ? +n2 : ++auto;
    const body = b1 ?? b2 ?? b3;
    return target === null || num === target ? "［⋯］" : body;
  });
}
var clozeReveal = (s) => String(s).replace(CLOZE_SPAN_RE, (m, n1, b1, n2, b2, b3) => `==${b1 ?? b2 ?? b3}==`);
var unCloze = (s) => String(s).replace(CLOZE_SPAN_RE, (m, n1, b1, n2, b2, b3) => b1 ?? b2 ?? b3);
var extractClozeBlanks = (text) => [...String(text).matchAll(CLOZE_SPAN_RE)].map((m) => (m[2] ?? m[4] ?? m[5] ?? "").trim());
function clozeNumbers(text) {
  let auto = 0;
  const nums = /* @__PURE__ */ new Set();
  for (const m of String(text).matchAll(CLOZE_SPAN_RE)) {
    nums.add(m[1] ? +m[1] : m[3] ? +m[3] : ++auto);
  }
  return [...nums].sort((a, b) => a - b);
}
function isForeignText(text, hasLinks) {
  const blanks = extractClozeBlanks(text);
  const foreign = (x) => /^[A-Za-z぀-ヿ][A-Za-z぀-ヿ\s'’.,!?-]*$/.test(x) || /[぀-ヿ]/.test(x) && /^[぀-ヿ一-鿿\s]+$/.test(x);
  if (!blanks.length || !blanks.every(foreign)) return false;
  const first = plain(String(text).split("\n")[0]);
  const latin = (first.match(/[A-Za-z]/g) || []).length;
  const cjk = (first.match(/[一-鿿]/g) || []).length;
  const sentence = (first.match(/[A-Za-z]+ +[A-Za-z]+/g) || []).length >= 2;
  return !hasLinks || latin > cjk && sentence;
}
function cardMd(text) {
  const L = cardText(text).split("\n").filter((l) => !isBlockIdLine(l)).map(stripBlockId);
  const ind = Math.min(...L.filter((l) => l.trim()).map((l) => (l.match(/^[\t ]*/) || [""])[0].replace(/ {4}/g, "	").length));
  return L.map((l) => l.replace(/ {4}/g, "	").replace(new RegExp(`^\\t{0,${Number.isFinite(ind) ? ind : 0}}`), "")).join("\n").trim();
}
function listEnds(items) {
  const endOf = /* @__PURE__ */ new Map();
  for (const it of items) {
    const s = it.position.start.line;
    endOf.set(s, Math.max(endOf.get(s) ?? -1, it.position.end.line));
  }
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i], p = it.parent;
    if (p >= 0 && endOf.has(p)) endOf.set(p, Math.max(endOf.get(p), endOf.get(it.position.start.line)));
  }
  return endOf;
}
function ctxMd(L, s, e, it, own) {
  const indent = (l) => (l.match(/^[\t ]*/) || [""])[0];
  const base = indent(L[s]), out = [];
  for (let k = s; k <= e; k++) {
    if (k === it.line) {
      const ind = indent(L[k]).slice(base.length);
      own.split("\n").forEach((l2, i) => out.push(l2 && ind + l2 + (i ? "" : SELF_MARK)));
      k = it.end;
      continue;
    }
    if (isBlockIdLine(L[k])) continue;
    const l = L[k].startsWith(base) ? L[k].slice(base.length) : L[k].trimStart();
    out.push(stripBlockId(clozeReveal(cardText(l))));
  }
  return out.join("\n");
}
function stripCardMarks(text, kind) {
  const L = String(text).split("\n");
  if (kind === "card") {
    const k = L.findIndex((l) => CARD_TAG_FULL_RE.test(l));
    if (k < 0) return null;
    L[k] = L[k].replace(CARD_TAG_STRIP_RE, "");
    return stripCognitiveMarks(unCloze(L.join("\n")));
  }
  const out = unCloze(text);
  return out === text ? null : stripCognitiveMarks(out);
}

// src/anki.js
var ANKI_PLUGIN_IDS = ["flashcards-obsidian", "obsidian-to-anki"];
function shouldProbeAnki({ mobile, schedulerMode, ankiPrompt } = {}) {
  return !mobile && schedulerMode !== "anki" && !ankiPrompt;
}
function hasAnkiVaultHint({ manifests, files, getCache, relayUrl } = {}) {
  if (String(relayUrl || "").trim()) return true;
  for (const id of ANKI_PLUGIN_IDS) {
    if (manifests && id in manifests) return true;
  }
  if (files && getCache) {
    for (const f of files) {
      const fc = getCache(f)?.frontmatter?.flashcards;
      if (fc && typeof fc === "object") return true;
    }
  }
  return false;
}
var AnkiClient = class {
  constructor(plugin) {
    this.plugin = plugin;
    this.rpcOn = void 0;
    this.dueCache = null;
    this.reviewDaysCache = null;
    this.reviewDaysLoading = false;
    this.pacingCache = null;
    this.pacingLoading = false;
    this.leechCache = null;
    this._nidCache = /* @__PURE__ */ new WeakMap();
    this.syncTimer = null;
  }
  invalidateDue() {
    this.dueCache = null;
    this.leechCache = null;
  }
  invalidateReviewDays() {
    this.reviewDaysCache = null;
  }
  flushPending() {
    if (this.syncTimer) this.sync();
  }
  scheduleSync() {
    const p = this.plugin;
    if (p.mobile || !p.settings.ankiAutoSync) return;
    clearTimeout(this.syncTimer);
    this.syncTimer = setTimeout(() => this.sync(), SYNC_DEBOUNCE_MS);
  }
  async sync() {
    clearTimeout(this.syncTimer);
    this.syncTimer = null;
    try {
      const r = await withTimeout(
        (0, import_obsidian.requestUrl)({
          url: this.plugin.settings.ankiUrl,
          method: "POST",
          contentType: "application/json",
          body: JSON.stringify({ action: "sync", version: 6 })
        }),
        ANKI_SYNC_TIMEOUT_MS,
        "timeout"
      );
      if (r.json?.error) throw new Error(r.json.error);
    } catch (e) {
      new import_obsidian.Notice(t("ankiSyncFail", { e: e.message || e }), 8e3);
    }
  }
  // 作答写进 Anki，带上用时（秒）；false = Anki 里没这张卡。新版 AnkiConnect（有 /api/v1）的老接口 answerCards 不转用时，
  // 所以先走新接口（scheduling.predict 拿状态令牌，scheduling.answer 带 elapsedMs）；没有新接口的老版用 answerCards 的 duration（要打补丁才认）
  async answerCard(cid, ease, dur) {
    if (this.rpcOn !== false) {
      try {
        const { stateToken } = await this.rpc("scheduling.predict", { cardId: String(cid) });
        await this.rpc("scheduling.answer", {
          cardId: String(cid),
          rating: ["again", "hard", "good", "easy"][ease - 1],
          stateToken,
          elapsedMs: Math.round(dur * 1e3)
        });
        this.rpcOn = true;
        return true;
      } catch (e) {
        if (e.type === "notFound") return false;
        if (!e.noRpc) throw e;
        this.rpcOn = false;
      }
    }
    const ok = await this.anki("answerCards", { answers: [{ cardId: cid, ease, duration: dur }] });
    return !!ok?.[0];
  }
  async rpc(method, params) {
    const r = await withTimeout(
      (0, import_obsidian.requestUrl)({
        url: trimSlash(this.plugin.settings.ankiUrl) + "/api/v1",
        method: "POST",
        contentType: "application/json",
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
        throw: false
      }),
      ANKI_TIMEOUT_MS,
      "Anki timeout"
    );
    let j = null;
    try {
      j = r.json;
    } catch {
    }
    if (j?.jsonrpc !== "2.0") throw Object.assign(new Error("AnkiConnect has no /api/v1"), { noRpc: true });
    if (j.error) throw Object.assign(new Error(j.error.message), { type: j.error.data?.type });
    return j.result;
  }
  async anki(action, params = {}) {
    if (this.plugin.mobile) throw new Error("AnkiConnect is desktop only");
    const r = await withTimeout(
      (0, import_obsidian.requestUrl)({
        url: this.plugin.settings.ankiUrl,
        method: "POST",
        contentType: "application/json",
        body: JSON.stringify({ action, version: 6, params })
      }),
      ANKI_TIMEOUT_MS,
      "Anki timeout"
    );
    if (r.json?.error) throw new Error(r.json.error);
    return r.json?.result;
  }
  async probeVersion(timeoutMs = ANKI_PROBE_TIMEOUT_MS) {
    if (this.plugin.mobile) return false;
    const url = String(this.plugin.settings.ankiUrl || "").trim();
    if (!url) return false;
    try {
      const r = await withTimeout(
        (0, import_obsidian.requestUrl)({
          url,
          method: "POST",
          contentType: "application/json",
          body: JSON.stringify({ action: "version", version: 6 })
        }),
        timeoutMs,
        "Anki probe timeout"
      );
      const j = r?.json;
      return !j?.error && typeof j?.result === "number";
    } catch {
      return false;
    }
  }
  // 块对应的 Anki 笔记：Flashcards 把「块 id → nid」记在笔记属性 flashcards 里；块 id 在块首行末尾，或紧跟在块后面单独一行（^q-xxxx）
  nidOf(it) {
    const c = this.plugin.app.metadataCache.getFileCache(it.file) || null;
    const hit = this._nidCache.get(it);
    if (hit && hit.c === c) return hit.nid;
    const fc = c?.frontmatter?.flashcards;
    let nid = null;
    if (fc && typeof fc === "object") {
      const end = it.end ?? it.line;
      const cand = [];
      it.text.split("\n").forEach((l, i) => {
        const id = extractBlockId(l);
        if (id) cand.push({ id, line: it.line + i });
      });
      for (const [id, b] of Object.entries(c.blocks || {})) {
        if (b.position.start.line >= it.line && b.position.start.line <= end + 1) cand.push({ id, line: b.position.start.line });
      }
      const rank = (x) => x.line === it.line ? 0 : x.line === end + 1 ? 1 : 2;
      cand.sort((a, b) => rank(a) - rank(b) || a.line - b.line);
      for (const x of cand) {
        const e = fc[x.id] || fc[x.id.toLowerCase()];
        if (e?.nid) {
          nid = Number(e.nid);
          break;
        }
      }
    }
    this._nidCache.set(it, { c, nid });
    return nid;
  }
  // 逾期分档：到期超过 1 / 7 / 30 天的笔记记 1 / 2 / 3 档（AnkiConnect 不直接给逾期天数）
  async lateNotes() {
    const late = /* @__PURE__ */ new Map();
    const sets = await Promise.all([1, 7, 30].map((d) => this.anki("findNotes", { query: `is:due ${ANKI_LIVE} prop:due<=-${d}` })));
    sets.forEach((ids, i) => ids.forEach((x) => late.set(x, i + 1)));
    return late;
  }
  // 现在能答的卡所属的笔记：due 今天到期的，open 到期的加新卡，late 逾期分档（两分钟内复用）；手机上按快照，去掉快照之后已经在哪台设备上答过的，没有快照返回 null
  async openNotes() {
    const p = this.plugin;
    if (p.mobile) {
      const snap = p.sync.snap;
      if (!snap) return null;
      const due2 = /* @__PURE__ */ new Set(), open = /* @__PURE__ */ new Set();
      for (const [nid, cids] of Object.entries(snap.notes)) {
        if (p.sync.answeredSince(cids)) continue;
        if (cids.some((c) => snap.due.has(c))) due2.add(Number(nid));
        if (cids.some((c) => snap.due.has(c) || snap.new.has(c))) open.add(Number(nid));
      }
      return { due: due2, open, late: new Map(Object.entries(snap.late || {}).map(([nid, x]) => [Number(nid), x])) };
    }
    if (this.dueCache && Date.now() - this.dueCache.at < DUE_TTL_MS) return this.dueCache.notes;
    const [due, nw] = await Promise.all([`is:due ${ANKI_LIVE}`, `is:new ${ANKI_LIVE}`].map((query) => this.anki("findNotes", { query })));
    this.dueCache = { at: Date.now(), notes: { due: new Set(due), open: /* @__PURE__ */ new Set([...due, ...nw]), late: await this.lateNotes() } };
    return this.dueCache.notes;
  }
  async leechNoteKeys(lt, allowRpc = false) {
    if (!lt || lt <= 0) return /* @__PURE__ */ new Set();
    if (this.plugin.mobile) {
      const snap = this.plugin.sync.snap;
      if (!snap?.lapses || !snap?.notes) return /* @__PURE__ */ new Set();
      const leechCids = /* @__PURE__ */ new Set();
      for (const [cid, n] of Object.entries(snap.lapses)) {
        if (Number(n) >= lt) leechCids.add(Number(cid));
      }
      const out = /* @__PURE__ */ new Set();
      if (!leechCids.size) return out;
      for (const [nid, cids] of Object.entries(snap.notes)) {
        if (Array.isArray(cids) && cids.some((c) => leechCids.has(Number(c)))) out.add(Number(nid));
      }
      return out;
    }
    if (this.leechCache && this.leechCache.lt === lt && Date.now() - this.leechCache.at < DUE_TTL_MS) return this.leechCache.set;
    if (!allowRpc) return /* @__PURE__ */ new Set();
    try {
      const ids = await this.anki("findNotes", { query: `prop:lapses>=${lt} ${ANKI_LIVE}` });
      const set = new Set((ids || []).map(Number));
      this.leechCache = { at: Date.now(), lt, set };
      return set;
    } catch {
      return /* @__PURE__ */ new Set();
    }
  }
  // 卡片状态的说法；复习卡的「还有几天」用 Anki 搜索 prop:due<=k 二分出来（AnkiConnect 不直接给日期）
  async cardState(card) {
    if (card.queue === -1) return t("suspended");
    if (card.queue < -1) return t("buried");
    if (card.queue === 0) return t("isNew");
    if (card._due) return card.queue === 2 ? t("dueToday") : t("learning");
    if (card.queue !== 2) return t("learning");
    let lo = 1, hi = Math.max(2, card.interval * 2 + 30), left = null;
    try {
      if ((await this.anki("findCards", { query: `cid:${card.cardId} prop:due<=${hi}` })).length) {
        while (lo < hi) {
          const mid = lo + hi >> 1;
          if ((await this.anki("findCards", { query: `cid:${card.cardId} prop:due<=${mid}` })).length) hi = mid;
          else lo = mid + 1;
        }
        left = lo;
      }
    } catch {
    }
    return left != null ? t("inDays", { n: left }) : t("interval", { n: card.interval });
  }
  // 最近 14 天每天在 Anki 里复习了几张（5 分钟内复用）：电脑上问 Anki，手机上看快照
  async reviewDays() {
    const c = this.reviewDaysCache;
    if (c && Date.now() - c.at < REVIEW_DAYS_TTL_MS) return !!c.map;
    if (this.reviewDaysLoading) return false;
    this.reviewDaysLoading = true;
    try {
      if (this.plugin.mobile) {
        this.reviewDaysCache = { at: Date.now(), map: this.plugin.sync.snap?.byDay || null };
        return !!this.plugin.sync.snap;
      }
      this.reviewDaysCache = { at: Date.now(), map: Object.fromEntries(await this.anki("getNumCardsReviewedByDay")) };
      return true;
    } catch {
      this.reviewDaysCache = { at: Date.now() - (REVIEW_DAYS_TTL_MS - 30 * 1e3), map: null };
      return false;
    } finally {
      this.reviewDaysLoading = false;
    }
  }
  async suspendNote(nid) {
    const ids = await this.anki("findCards", { query: `nid:${nid}` });
    if (!ids?.length) return { suspendedIds: [], undo: async () => true };
    const info = await this.anki("cardsInfo", { cards: ids });
    const activeIds = (info || []).filter((x) => x.queue !== -1).map((x) => x.cardId);
    if (activeIds.length) {
      await this.anki("suspend", { cards: activeIds });
      this.invalidateDue();
    }
    return {
      suspendedIds: activeIds,
      undo: async () => {
        if (activeIds.length) {
          await this.anki("unsuspend", { cards: activeIds });
          this.invalidateDue();
        }
        return true;
      }
    };
  }
  async suspendCard(cardId) {
    await this.anki("suspend", { cards: [cardId] });
    this.invalidateDue();
    return {
      undo: async () => {
        await this.anki("unsuspend", { cards: [cardId] });
        this.invalidateDue();
        return true;
      }
    };
  }
  hasFreshPacingCache() {
    return !!(this.pacingCache && Date.now() - this.pacingCache.at < PACING_TTL_MS);
  }
  async recentAddedCount(vaultNids) {
    if (this.plugin.mobile) return null;
    if (this.hasFreshPacingCache()) return this.pacingCache.count;
    const c = this.pacingCache;
    if (this.pacingLoading) return c?.count ?? null;
    this.pacingLoading = true;
    try {
      const ids = await this.anki("findCards", { query: "added:14" });
      if (!ids?.length) {
        this.pacingCache = { at: Date.now(), count: 0 };
        return 0;
      }
      const info = await this.anki("cardsInfo", { cards: ids });
      const nids = /* @__PURE__ */ new Set();
      for (const card of info || []) {
        const nid = Number(card.note);
        if (nid && (!vaultNids || vaultNids.has(nid))) nids.add(nid);
      }
      this.pacingCache = { at: Date.now(), count: nids.size };
      return nids.size;
    } catch {
      this.pacingCache = { at: Date.now() - (PACING_TTL_MS - 60 * 1e3), count: null };
      return null;
    } finally {
      this.pacingLoading = false;
    }
  }
};

// src/subjects.js
function parseSubjects(text) {
  return String(text || "").split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
    const m = l.match(/^([^：:]+)[：:](.*)$/);
    if (!m) return null;
    const [links, folders] = m[2].split("|");
    return {
      name: m[1].trim(),
      links: new Set(split(links).map((x) => x.toLowerCase())),
      folders: split(folders).map(trimSlash)
    };
  }).filter(Boolean);
}
var SubjectIndex = class {
  constructor(plugin) {
    this.plugin = plugin;
    this._subsText = null;
    this._subsSig = "";
    this._subs = [];
    this._subjMap = null;
    this._cache = /* @__PURE__ */ new WeakMap();
  }
  list() {
    const raw = this.plugin.settings.subjects;
    if (this._subsText !== raw) {
      this._subsText = raw;
      this._subsSig = fnv(raw);
      this._subs = parseSubjects(raw);
    }
    return this._subs;
  }
  sig() {
    this.list();
    return this._subsSig;
  }
  ruleSubject(it) {
    for (const x of this.list()) {
      if (it.links?.some((n) => x.links.has(n))) return x.name;
      if (x.folders.some((d) => it.file.path.startsWith(d + "/"))) return x.name;
    }
    return null;
  }
  subjectKey(it) {
    return fnv(cardText(it.text));
  }
  of(it) {
    const p = this.plugin;
    const sig = this.sig();
    const snap = p.sync.snap;
    const hit = this._cache.get(it);
    if (hit && hit.sig === sig && hit.snap === snap) return hit.val;
    let s = this.ruleSubject(it);
    if (!s) {
      const saved = p.mobile ? snap?.subjSig === sig ? snap.subj : null : (this._subjMap || (this._subjMap = p.lsGet("subj")))?.sig === sig ? this._subjMap.map : null;
      s = saved?.[this.subjectKey(it)] || null;
    }
    const val = s || t("other");
    this._cache.set(it, { sig, snap, val });
    return val;
  }
  // 从卡片里推荐学科：候选是卡片本身或母块链到的页、卡片所在的顶层文件夹；每轮挑覆盖「还没归类」的卡最多的那个，覆盖太少就停，最多 8 门
  async suggest() {
    const p = this.plugin, mc = p.app.metadataCache, used = this.list();
    const items = (await p.poolService.allKnowledge()).filter((it) => !it.lang);
    const covered = new Set(items.filter((it) => this.ruleSubject(it)));
    const daily = p.poolService.dailyCfg().folder.split("/")[0];
    const caseOf = /* @__PURE__ */ new Map();
    for (const m of Object.values(mc.unresolvedLinks || {})) {
      for (const k of Object.keys(m)) {
        const n = k.split("/").pop();
        caseOf.set(n.toLowerCase(), n);
      }
    }
    const cand = /* @__PURE__ */ new Map();
    const add = (key, name, line, it) => {
      if (/[:：|,，]/.test(name)) return;
      let c = cand.get(key);
      if (!c) cand.set(key, c = { line, cards: /* @__PURE__ */ new Set() });
      c.cards.add(it);
    };
    for (const it of items) {
      for (const l of it.links || []) {
        if (used.some((x) => x.links.has(l))) continue;
        const f = mc.getFirstLinkpathDest(l, it.file.path);
        if (f && p.poolService.journalDate(f)) continue;
        const name = f?.basename || caseOf.get(l) || l;
        add("l:" + l, name, `${name}：${name}`, it);
      }
      const top = it.file.path.includes("/") ? it.file.path.split("/")[0] : "";
      if (top && top !== daily && !used.some((x) => x.folders.includes(top))) {
        add("f:" + top, top, `${top}：| ${top}`, it);
      }
    }
    const out = [], min = Math.max(3, Math.ceil(items.length * 0.02));
    while (out.length < 8) {
      let best = null, gain = 0;
      for (const [k, c2] of cand) {
        let g = 0;
        for (const it of c2.cards) if (!covered.has(it)) g++;
        if (g > gain) {
          gain = g;
          best = k;
        }
      }
      if (!best || gain < min) break;
      const c = cand.get(best);
      out.push(c.line);
      for (const it of c.cards) covered.add(it);
      cand.delete(best);
    }
    return out;
  }
  // 没挂上学科双链、也不在学科文件夹里的卡：找 7 张最像的已归类的卡投票，最像的那张不够像（余弦 < 0.62）就算「其他」
  // 向量借第二大脑的（任何提供 embedCached(texts) 的插件都行）；没装就只按规则归
  async classify() {
    const p = this.plugin;
    if (p.mobile || !this.list().length) return;
    const sb = p.app.plugins.plugins[SB_ID] || Object.values(p.app.plugins.plugins).find((x) => typeof x?.embedCached === "function");
    if (typeof sb?.embedCached !== "function") return;
    const sig = this.sig();
    let saved = p.lsGet("subj");
    if (!saved || saved.sig !== sig) saved = { sig, map: {} };
    const items = (await p.poolService.allKnowledge()).filter((it) => !it.lang);
    const labeled = items.filter((it) => this.ruleSubject(it));
    const todo = items.filter((it) => !this.ruleSubject(it) && !(this.subjectKey(it) in saved.map));
    if (!todo.length || !labeled.length) return;
    const textOf = (it) => (it.ctx.map((c) => c.text).join(" › ") + "\n" + plain(cardText(it.text))).slice(0, 1200);
    const L = await sb.embedCached(labeled.map(textOf)), U = await sb.embedCached(todo.map(textOf));
    if (!L || !U) return;
    const lab = labeled.map((it) => this.ruleSubject(it));
    U.forEach((u, i) => {
      const key = this.subjectKey(todo[i]);
      if (!u) return;
      const top = [];
      for (let j = 0; j < L.length; j++) {
        const v = L[j];
        if (!v) continue;
        let d = 0;
        for (let k = 0; k < u.length; k++) d += u[k] * v[k];
        if (top.length < 7 || d > top[top.length - 1][0]) {
          top.push([d, lab[j]]);
          top.sort((a, b) => b[0] - a[0]);
          if (top.length > 7) top.pop();
        }
      }
      if (!top.length || top[0][0] < 0.62) {
        saved.map[key] = "";
        return;
      }
      const vote = {};
      for (const [d, name] of top) vote[name] = (vote[name] || 0) + d;
      saved.map[key] = Object.entries(vote).sort((a, b) => b[1] - a[1])[0][0];
    });
    p.lsSet("subj", saved);
    this._subjMap = saved;
    p.sync.snapSoon();
  }
};

// src/pool.js
var import_obsidian2 = require("obsidian");
var nowMs = () => typeof performance !== "undefined" ? performance.now() : Date.now();
var allCards = (pool) => [...pool?.card || [], ...pool?.cloze || []];
var CardPool = class {
  constructor(plugin) {
    this.plugin = plugin;
    this.cache = null;
  }
  excludeList() {
    return split(this.plugin.settings.excludeFolders);
  }
  privateRe() {
    const names = split(this.plugin.settings.privateLinks);
    return names.length ? new RegExp(`\\[\\[(?:[^\\]|]*/)?(?:${names.map(escapeRe).join("|")})(?:[|#\\]])`) : null;
  }
  langOn() {
    return !!(String(this.plugin.settings.langPattern).trim() || this.plugin.settings.langGuess);
  }
  // 日记：文件夹和日期格式跟核心「日记」插件（设置里填了文件夹就用填的）
  dailyCfg() {
    const o = this.plugin.app.internalPlugins?.getPluginById?.("daily-notes")?.instance?.options || {};
    return {
      folder: trimSlashes(this.plugin.settings.journalFolder || o.folder || ""),
      format: o.format || "YYYY-MM-DD"
    };
  }
  journalDate(file) {
    const { folder, format } = this.dailyCfg();
    if (folder && !file.path.startsWith(folder + "/")) return null;
    const d = (0, import_obsidian2.moment)(file.basename, format, true);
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
    } catch (e) {
      console.warn("[card-walk] 语言类规则写错了", e);
    }
    const langExcept = new Set(split(p.settings.langExcept));
    const langName = (n2) => !!langRe && langRe.test(n2) && !langExcept.has(n2);
    const knowledge = split(p.settings.knowledgeFolders).map(withTrailingSlash);
    let n = 0, lastYield = nowMs();
    for (const f of p.app.vault.getMarkdownFiles()) {
      const inInbox = isInbox(f.path);
      if (!inInbox && isEx(f.path)) continue;
      if (inInbox && f.basename.startsWith("_")) continue;
      if (++n % 64 === 0 && nowMs() - lastYield >= 16) {
        await sleep(0);
        lastYield = nowMs();
      }
      const raw = await p.app.vault.cachedRead(f);
      if (!CARD_TAG_DETECT_RE.test(raw) && !CLOZE_DETECT_RE.test(raw) && !(inInbox && /#ct\/tutor(?![\w-])/i.test(raw))) continue;
      const L = raw.split("\n");
      const c = mc.getFileCache(f) || {};
      const items = c.listItems || [];
      const jd = this.journalDate(f), born = jd ? jd.valueOf() : f.stat.ctime;
      const dIso = inInbox ? (0, import_obsidian2.moment)(f.basename, "YYYY-MM-DD", true) : null;
      const draftDateIso = inInbox ? dIso.isValid() ? f.basename : (0, import_obsidian2.moment)(f.stat.ctime).format("YYYY-MM-DD") : "";
      const draftAt = inInbox ? dIso.isValid() ? dIso.valueOf() : f.stat.ctime : born;
      const skip = /* @__PURE__ */ new Set();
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
      const linksAt = /* @__PURE__ */ new Map();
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
        text: stripBlockId(cardText(L[k] || "").replace(LIST_PREFIX_RE, "")).trim()
      })).filter((x) => x.text);
      const seen = /* @__PURE__ */ new Set(), taken = [], inboxCards = [];
      const targetBucket = (kind) => inInbox ? inboxCards : pool[kind];
      const add = (kind, k) => {
        const b = blockAt(k);
        if (seen.has(b.s) || taken.some((r) => b.s > r.s && b.s <= r.e)) return;
        seen.add(b.s);
        taken.push(b);
        const text = L.slice(b.s, b.e + 1).join("\n");
        if (plain(text).length < 6 || priv && priv.test(text)) return;
        const ch = chain(b.s);
        const links = [...new Set(collectBlockLinks(b.s, b.e).map((x) => x.split("/").pop().toLowerCase()))];
        const ct = detectCardType(L, ch, typeRules);
        targetBucket(kind).push({
          kind,
          file: f,
          line: b.s,
          end: b.e,
          text,
          lang: isLang(kind, b.s, b.e, text),
          ctx: ctxOf(b.s),
          at: inInbox ? draftAt : born,
          links,
          type: ct?.name || null,
          typeTag: ct?.tag || null
        });
      };
      if (inInbox) {
        L.forEach((line, k) => {
          if (skip.has(k) || !isTutorQueueLine(line)) return;
          pool.tutor.push({
            file: f,
            line: k,
            text: line,
            summary: plain(stripCognitiveMarks(line.replace(/^\s*-\s+\[\s\]\s+/, ""))),
            meta: parseCwMeta(line),
            at: draftAt
          });
        });
      }
      L.forEach((line, k) => {
        if (!skip.has(k) && !(inInbox && isTutorQueueLine(line)) && CARD_TAG_DETECT_RE.test(line)) add("card", k);
      });
      L.forEach((line, k) => {
        if (!skip.has(k) && !(inInbox && isTutorQueueLine(line)) && CLOZE_DETECT_RE.test(line) && !CARD_TAG_DETECT_RE.test(line)) add("cloze", k);
      });
      if (inInbox && inboxCards.length) {
        const groups = /* @__PURE__ */ new Map();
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
            file: f,
            line: rootLine,
            end: rootEnd,
            text: rootText,
            meta: parseCwMeta(rootText),
            cardCount: cards.length,
            blankCount,
            hasLink,
            type,
            cards,
            at: draftAt,
            dateIso: draftDateIso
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
    const keyOf = (it) => p.scheduler ? p.scheduler.noteKey(it) : p.ankiClient.nidOf(it);
    return (it) => (1 + (recent - 1) * Math.pow(0.5, Math.max(0, now - it.at) / RECENT_HALF_LIFE_MS)) * (it.links?.some((x) => hot.has(x)) ? link : 1) * posNum(s.subjectBoost?.[p.subjects.of(it)]) * (it.type ? posNum(s.typeBoost?.[it.type], 0.1, 1) : 1) * (late > 1 ? Math.pow(late, notes?.late.get(keyOf(it)) || 0) : 1);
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
      try {
        schedRes = await this.plugin.scheduler.suspendNote(it);
      } catch {
      }
    } else {
      const canSuspend = !this.plugin.mobile && this.plugin.settings.ankiReview && typeof this.plugin.ankiClient?.suspendNote === "function";
      const nid = canSuspend ? this.plugin.ankiClient.nidOf(it) : null;
      if (nid) {
        try {
          schedRes = await this.plugin.ankiClient.suspendNote(nid);
        } catch {
        }
      }
    }
    return {
      ok: true,
      undo: async () => {
        if (!await restoreExact(vault, it.file, res.after, res.before)) return false;
        if (schedRes?.undo) {
          try {
            await schedRes.undo();
          } catch {
          }
        }
        this.cache = null;
        return true;
      }
    };
  }
};

// src/tracker.js
var import_obsidian3 = require("obsidian");
var todayKey = () => (0, import_obsidian3.moment)().format("YYYY-MM-DD");
var dayStartMs = () => (0, import_obsidian3.moment)().startOf("day").valueOf();
var ReviewTracker = class {
  constructor(plugin) {
    this.plugin = plugin;
    this.paused = false;
    this.mark = Date.now();
    this.reviewSession = null;
    this.reviewTimer = null;
    this.lastReview = null;
  }
  goalTarget() {
    return Math.max(1, Number(this.plugin.settings.reviewGoal) || 20);
  }
  // 某天刷了几张：这台设备的 + 中转站上别的设备的
  dayCount(d) {
    const p = this.plugin;
    let n = p.local.goalHist?.[d] || 0;
    for (const [dev, h] of Object.entries(p.sync.goalAll || {})) {
      if (dev !== p.local.dev) n += h?.[d] || 0;
    }
    return n;
  }
  goalDone(ts = Date.now()) {
    return this.dayCount(this.businessDay(ts));
  }
  goalTick(ts = Date.now()) {
    var _a;
    const p = this.plugin, day = this.businessDay(ts), goal = this.goalTarget(), before = this.goalDone(ts);
    const h = (_a = p.local).goalHist || (_a.goalHist = {});
    h[day] = (h[day] || 0) + 1;
    const cut = this.businessMoment(ts).subtract(60, "days").format("YYYY-MM-DD");
    for (const d of Object.keys(h)) if (d < cut) delete h[d];
    p.saveLocal();
    const views = p.views();
    for (const v of views) {
      v.updateGoal();
      v.bumpGoal();
    }
    if (before < goal && before + 1 >= goal) {
      p.onGoalMet(goal, views);
    }
  }
  // 这张卡又花了多少时间：从上一次操作（或继续计时、打开面板）算到现在，暂停的不算；一张最多 60 秒
  spend(st) {
    if (this.paused) this.setPaused(false);
    const now = Date.now();
    st.ms = (st.ms || 0) + Math.max(0, Math.min(now - this.mark, CARD_MAX_MS - (st.ms || 0)));
    this.mark = now;
  }
  tick(st, kind, ease) {
    if (!st.goal) {
      st.goal = true;
      this.goalTick();
    }
    if (!this.plugin.settings.reviewLog) return;
    const s = this.reviewSession || (this.reviewSession = { start: Date.now(), end: Date.now(), answer: 0, again: 0, look: 0, ms: 0 });
    s.ms += (st.ms || 0) - (st.logged || 0);
    st.logged = st.ms;
    if (kind === "look" && !st.counted) {
      s.look++;
      st.counted = "look";
    }
    if (kind === "answer" && st.counted !== "answer") {
      if (st.counted === "look") s.look--;
      s.answer++;
      if (ease === 1) s.again++;
      st.counted = "answer";
    }
    s.end = Date.now();
    clearTimeout(this.reviewTimer);
    this.reviewTimer = setTimeout(() => this.flush(), SESSION_IDLE_MS);
  }
  // 暂停：这一轮当场记进日记，回来另起一行（不和暂停前那行合并）
  async setPaused(on) {
    this.paused = on;
    if (!on) this.mark = Date.now();
    for (const v of this.plugin.views()) v.updatePause();
    if (on) {
      await this.flush();
      this.lastReview = null;
    }
  }
  // 日记路径和「今天」：装了螺旋日程（nautilus-spiral）就跟它一致（凌晨分界前算前一天），否则按核心「日记」插件的设置
  businessMoment(ts = Date.now()) {
    const ns = this.plugin.app.plugins?.plugins?.["nautilus-spiral"];
    const m = (0, import_obsidian3.moment)(ts);
    if (ns?.settings?.dayCutoff != null || ns?.today && ns?.journalPath) {
      const cut = ns.settings?.dayCutoff ?? 0;
      if (m.hours() * 60 + m.minutes() < cut * 60) m.subtract(1, "day");
    }
    return m.startOf("day");
  }
  businessDay(ts = Date.now()) {
    return this.businessMoment(ts).format("YYYY-MM-DD");
  }
  journalPath(ts) {
    const ns = this.plugin.app.plugins?.plugins?.["nautilus-spiral"];
    const m = this.businessMoment(ts);
    if (ns?.today && ns?.journalPath) return ns.journalPath(m);
    const { folder, format } = this.plugin.poolService.dailyCfg();
    return (folder ? folder + "/" : "") + m.format(format) + ".md";
  }
  async flush() {
    clearTimeout(this.reviewTimer);
    this.reviewTimer = null;
    const s = this.reviewSession;
    this.reviewSession = null;
    if (!s || !(s.answer + s.look)) return;
    const path = this.journalPath(s.start);
    const last = this.lastReview;
    const merge = last && last.path === path && s.start - last.end < SESSION_MERGE_MS;
    const hm = (ts) => (0, import_obsidian3.moment)(ts).format("HH:mm");
    const tpl = String(this.plugin.settings.reviewLogTemplate || "").trim() || t("logTpl");
    const lineOf = (x) => {
      const mins = Math.max(1, Math.round((x.ms || 0) / 6e4));
      const parts = [
        x.answer ? t("logAns", { n: x.answer }) : "",
        x.again ? t("logAgain", { n: x.again }) : "",
        x.look ? t("logLook", { n: x.look }) : ""
      ].filter(Boolean);
      const dp = this.plugin.settings.gamifyEnabled ? this.plugin.local?.dayPlay?.[this.businessDay(x.start)] : null;
      const recapParts = dp ? [
        dp.rescued ? t("recapRescued", { n: dp.rescued }) : "",
        dp.milestones ? t("recapMilestones", { n: dp.milestones }) : "",
        dp.burned ? t("recapBurned", { n: dp.burned }) : "",
        dp.leechIds?.length ? t("recapLeeches", { n: dp.leechIds.length }) : ""
      ].filter(Boolean) : [];
      return "- " + tpl.replace(/\{start\}/g, hm(x.end - mins * 60 * 1e3)).replace(/\{end\}/g, hm(x.end)).replace(/\{n\}/g, String(x.answer + x.look)).replace(/\{detail\}/g, parts.join(" · ")).replace(/\{recap\}/g, recapParts.join(" · "));
    };
    const tot = merge ? {
      start: last.start,
      end: s.end,
      answer: last.answer + s.answer,
      again: last.again + s.again,
      look: last.look + s.look,
      ms: (last.ms || 0) + s.ms
    } : null;
    let wrote = { ...s, line: lineOf(s) };
    try {
      const vault = this.plugin.app.vault;
      let f = vault.getAbstractFileByPath(path);
      if (!f) f = await vault.create(path, wrote.line + "\n");
      else await vault.process(f, (data) => {
        const L = data.split("\n");
        const at = merge ? L.indexOf(last.line) : -1;
        if (at >= 0) {
          wrote = { ...tot, line: lineOf(tot) };
          L[at] = wrote.line;
          return L.join("\n");
        }
        let i = 0;
        if (L[0] === "---") {
          const e = L.indexOf("---", 1);
          if (e > 0) i = e + 1;
        }
        L.splice(i, 0, wrote.line);
        return L.join("\n");
      });
      this.lastReview = { ...wrote, path };
    } catch (e) {
      console.warn("[card-walk] 复习计时", e);
      new import_obsidian3.Notice(t("logFail", { e: e.message || e }));
    }
  }
};

// src/gamify.js
var FX_PACKS = ["marimba", "paper", "chime"];
var normalizeFxPack = (v) => FX_PACKS.includes(v) ? v : "marimba";
var WALK_STYLES = ["standard", "warmup", "archaeology", "minefield"];
var normalizeWalkStyle = (v) => WALK_STYLES.includes(v) ? v : "standard";
var SWIPE_MODES = ["off", "mobile", "always"];
var normalizeSwipeMode = (v) => SWIPE_MODES.includes(v) ? v : "off";
var isSwipeEnabled = (mode, isMobile) => mode === "always" || mode === "mobile" && !!isMobile;
var resolvePlayMode = (enabled, localVal) => !!(enabled && localVal !== false);
var STAGES = [
  { id: 0, minDays: 0 },
  { id: 1, minDays: 3 },
  { id: 2, minDays: 14 },
  { id: 3, minDays: 60 },
  { id: 4, minDays: 180 }
];
function stageOf(ivlDays, queue = 2) {
  if (queue === 0 || queue === 1 || queue === 3) return STAGES[0];
  const d = Math.max(0, Number(ivlDays) || 0);
  let hit = STAGES[0];
  for (const s of STAGES) if (d >= s.minDays) hit = s;
  return hit;
}
function crossedStage(prevIvl, nextIvl, ease, prevQueue = 2) {
  if (ease < 3 || prevIvl == null || nextIvl == null) return null;
  const from = stageOf(prevIvl, prevQueue), to = stageOf(nextIvl, 2);
  return to.id > from.id ? { from, to, major: to.id >= 2 } : null;
}
var flowTier = (count) => count >= 13 ? 3 : count >= 7 ? 2 : count >= 3 ? 1 : 0;
function advanceFlow(state, nowMs2, { paused = false, idleMs = 18e4 } = {}) {
  let count = Math.max(0, Number(state?.count) || 0);
  if (!paused && state?.lastAt && nowMs2 - state.lastAt > idleMs) count = Math.floor(count / 2);
  const prevTier = flowTier(count);
  count += 1;
  const tier = flowTier(count);
  return { count, lastAt: nowMs2, tier, tieredUp: tier > prevTier };
}
var PENTATONIC = [0, 2, 4, 7, 9, 12];
var flowPitchStep = (count) => PENTATONIC[Math.min(PENTATONIC.length - 1, Math.floor(Math.max(0, (Number(count) || 1) - 1) / 2))];
function goalMilestone(done, goal) {
  const d = Math.max(0, Number(done) || 0), g = Math.max(1, Number(goal) || 1);
  if (g >= 4 && d === g - 1) return "lastOne";
  if (g >= 6 && d === Math.ceil(g / 2) && d < g - 1) return "halfway";
  return "";
}
function pickAnswerFx({ goalRecent, stageHit, rescued, ghostCleared = false, tieredUp = false, ease }) {
  const kind = stageHit?.major ? "milestone" : rescued || ghostCleared ? "rescue" : tieredUp ? "flowUp" : ease === 4 ? "easy" : ease === 3 ? "up" : ease === 2 ? "hard" : "down";
  return { sound: goalRecent ? "none" : kind, kind };
}
var ALL_FRAME_CLASSES = [
  "is-frame-leech",
  "is-frame-again",
  "is-frame-veteran",
  "is-frame-ct-correction",
  "is-frame-ct-check",
  "is-frame-ct-contrast"
];
function cardFrameClasses({ again, typeTag, interval, lapses, lateTier, leechThreshold, veteranDays = 90 }) {
  const out = [];
  if (leechThreshold > 0 && Number(lapses) >= leechThreshold) out.push("is-frame-leech");
  else if (again) out.push("is-frame-again");
  else if (interval != null && Number(interval) >= veteranDays || interval == null && Number(lateTier) >= 3) {
    out.push("is-frame-veteran");
  }
  const tag = String(typeTag || "").toLowerCase();
  if (tag === "#ct/correction") out.push("is-frame-ct-correction");
  else if (tag === "#ct/check") out.push("is-frame-ct-check");
  else if (tag === "#ct/contrast") out.push("is-frame-ct-contrast");
  return out;
}
var canBurnCard = ({ revealed, answered, canSuspendCard, cardId, interval, minDays = 180 }) => !!(revealed && !answered && canSuspendCard && cardId && Number(interval) >= minDays);
function planWrapUp(visibleCards, queuedItems, maxNormal = 2) {
  const vis = Array.isArray(visibleCards) ? visibleCards : [], queue = Array.isArray(queuedItems) ? queuedItems : [];
  const keepVis = /* @__PURE__ */ new Set();
  let keptNormal = 0;
  for (const c of vis) {
    if (c.again || c.revealed) {
      keepVis.add(c.id);
      if (!c.again) keptNormal++;
    }
  }
  let budget = Math.max(0, maxNormal - keptNormal);
  for (const c of vis) if (!keepVis.has(c.id) && c.priority && budget > 0) {
    keepVis.add(c.id);
    budget--;
  }
  for (const c of vis) if (!keepVis.has(c.id) && budget > 0) {
    keepVis.add(c.id);
    budget--;
  }
  const dropVisibleIds = new Set(vis.filter((c) => !keepVis.has(c.id)).map((c) => c.id));
  const keepQueueIds = /* @__PURE__ */ new Set();
  for (const q of queue) {
    if (q.again) keepQueueIds.add(q.id);
    else if (budget > 0) {
      keepQueueIds.add(q.id);
      budget--;
    }
  }
  return { dropVisibleIds, keepQueueIds, remainingCount: keepVis.size + keepQueueIds.size };
}
var createSessionRecap = () => ({ answered: 0, ms: 0, rescued: 0, milestones: 0, burned: 0, helped: 0, leeches: 0, subjects: {}, oldest: null });
function isOlderReunion(cand, cur) {
  if (!cur) return true;
  const cIvl = cand.prevIvl != null ? Number(cand.prevIvl) : -1, oIvl = cur.prevIvl != null ? Number(cur.prevIvl) : -1;
  if (cIvl !== oIvl) return cIvl > oIvl;
  const cLate = Number(cand.lateTier) || 0, oLate = Number(cur.lateTier) || 0;
  if (cLate !== oLate) return cLate > oLate;
  if (cand.at > 0 && cur.at > 0 && cand.at !== cur.at) return cand.at < cur.at;
  return cand.at > 0 && !cur.at;
}
function recordSessionAnswer(recap, { ms = 0, rescued = false, majorMilestone = false, subject = "", prevIvl = null, at = 0, lateTier = 0, title = "", path = "", line = 0 }) {
  if (!recap) return;
  recap.answered = (recap.answered || 0) + 1;
  recap.ms = (recap.ms || 0) + Math.max(0, Number(ms) || 0);
  if (rescued) recap.rescued = (recap.rescued || 0) + 1;
  if (majorMilestone) recap.milestones = (recap.milestones || 0) + 1;
  if (subject) recap.subjects[subject] = (recap.subjects[subject] || 0) + 1;
  if (path && (prevIvl != null && Number(prevIvl) >= 14 || Number(lateTier) >= 2)) {
    const cand = { prevIvl: prevIvl != null ? Number(prevIvl) : null, at: Number(at) || 0, lateTier: Number(lateTier) || 0, title, path, line };
    if (isOlderReunion(cand, recap.oldest)) recap.oldest = cand;
  }
}
function recordSessionBurn(recap, delta = 1) {
  if (recap) recap.burned = Math.max(0, (recap.burned || 0) + delta);
}
function recordSessionHelped(recap, delta = 1) {
  if (recap) recap.helped = Math.max(0, (recap.helped || 0) + delta);
}
function recordSessionLeech(recap, delta = 1) {
  if (recap) recap.leeches = Math.max(0, (recap.leeches || 0) + delta);
}
function formatRecapCopy({ header, stats, highlights = [], oldest = "" }) {
  return [header, stats, highlights.filter(Boolean).join(" · "), oldest].filter(Boolean).join("\n");
}
function computeStreak(dayCounts, goal, todayBiz, { restPass = true, windowDays = 60, passEvery = 5, maxPasses = 2 } = {}) {
  const g = Math.max(1, Number(goal) || 1);
  if (!shiftIsoDay(todayBiz, 0)) return { streak: 0, passes: 0, restDays: /* @__PURE__ */ new Set(), nextPassIn: restPass ? passEvery : 0 };
  const getCount = typeof dayCounts === "function" ? dayCounts : (d) => Number(dayCounts?.[d]) || 0;
  const restDays = /* @__PURE__ */ new Set();
  let streak = 0, passes = 0, metSincePass = 0;
  for (let i = windowDays - 1; i >= 0; i--) {
    const d = shiftIsoDay(todayBiz, -i), count = Math.max(0, Number(getCount(d)) || 0);
    if (count >= g) {
      streak++;
      if (restPass && passes < maxPasses && ++metSincePass >= passEvery) {
        passes++;
        metSincePass = 0;
      }
    } else if (count > 0) {
      streak++;
    } else if (d !== todayBiz) {
      if (streak > 0 && restPass && passes > 0) {
        passes--;
        streak++;
        restDays.add(d);
      } else {
        streak = 0;
        passes = 0;
        metSincePass = 0;
      }
    }
  }
  return { streak, passes, restDays, nextPassIn: restPass && passes < maxPasses ? passEvery - metSincePass : 0 };
}
var emptyDayPlay = () => ({
  rescued: 0,
  milestones: 0,
  burned: 0,
  pruned: 0,
  helped: 0,
  leechIds: [],
  ctxExpanded: 0,
  inboxActed: 0,
  tutorActed: 0,
  focusAnswered: 0,
  reunionHit: 0,
  subjects: {},
  oldest: null
});
function ensureDayPlay(map, todayBiz, keepDays = 7) {
  const cutoff = shiftIsoDay(todayBiz, -(Math.max(1, keepDays) - 1));
  if (cutoff) {
    for (const k of Object.keys(map)) if (k < cutoff) delete map[k];
  }
  const cur = map[todayBiz], base = emptyDayPlay();
  if (!cur || typeof cur !== "object") return map[todayBiz] = base;
  for (const f of ["rescued", "milestones", "burned", "pruned", "helped", "ctxExpanded", "inboxActed", "tutorActed", "focusAnswered", "reunionHit"]) {
    base[f] = Math.max(0, Number(cur[f]) || 0);
  }
  base.leechIds = Array.isArray(cur.leechIds) ? cur.leechIds.map(String).filter(Boolean) : [];
  if (Array.isArray(cur.subjects)) {
    for (const s of cur.subjects) if (s) base.subjects[s] = (base.subjects[s] || 0) + 1;
  } else if (cur.subjects && typeof cur.subjects === "object") {
    for (const [k, v] of Object.entries(cur.subjects)) {
      const n = Math.max(0, Number(v) || 0);
      if (k && n > 0) base.subjects[k] = n;
    }
  }
  base.oldest = cur.oldest && typeof cur.oldest === "object" && cur.oldest.path ? cur.oldest : null;
  return map[todayBiz] = base;
}
function recordDayAnswer(entry, { rescued = false, majorMilestone = false, focused = false, reunion = false, subject = "", prevIvl = null, at = 0, lateTier = 0, title = "", path = "", line = 0 }) {
  if (!entry) return;
  if (rescued) entry.rescued = (entry.rescued || 0) + 1;
  if (majorMilestone) entry.milestones = (entry.milestones || 0) + 1;
  if (focused) entry.focusAnswered = (entry.focusAnswered || 0) + 1;
  if (reunion) entry.reunionHit = (entry.reunionHit || 0) + 1;
  if (subject) {
    entry.subjects || (entry.subjects = {});
    entry.subjects[subject] = (entry.subjects[subject] || 0) + 1;
  }
  if (path && (prevIvl != null && Number(prevIvl) >= 14 || Number(lateTier) >= 2)) {
    const cand = { prevIvl: prevIvl != null ? Number(prevIvl) : null, at: Number(at) || 0, lateTier: Number(lateTier) || 0, title, path, line };
    if (isOlderReunion(cand, entry.oldest)) entry.oldest = cand;
  }
}
function recordDayCount(entry, field, delta = 1) {
  if (!entry || !field) return;
  entry[field] = Math.max(0, (Number(entry[field]) || 0) + delta);
}
function recordDayLeech(entry, id, cap = 100) {
  const k = String(id || "").trim();
  if (!entry || !k) return false;
  entry.leechIds || (entry.leechIds = []);
  if (entry.leechIds.includes(k)) return false;
  entry.leechIds.push(k);
  if (entry.leechIds.length > cap) entry.leechIds = entry.leechIds.slice(-cap);
  return true;
}
function dayPlayToRecap(entry) {
  if (!entry) return null;
  const leeches = entry.leechIds?.length || 0, hasSubj = Object.keys(entry.subjects || {}).length > 0;
  if (!entry.rescued && !entry.milestones && !entry.burned && !entry.helped && !leeches && !hasSubj && !entry.oldest) return null;
  return {
    answered: 0,
    ms: 0,
    rescued: entry.rescued || 0,
    milestones: entry.milestones || 0,
    burned: entry.burned || 0,
    helped: entry.helped || 0,
    leeches,
    subjects: { ...entry.subjects },
    oldest: entry.oldest || null
  };
}
function dailyQuests(todayBiz, dayPlay, caps = {}) {
  const dp = dayPlay || emptyDayPlay();
  const goal = Math.max(1, Number(caps.goal) || 20), goalDone = Math.max(0, Number(caps.goalDone) || 0);
  const eligible = [];
  if (caps.canAnswer !== false) eligible.push({ id: "rescue", target: 1, progress: dp.rescued || 0 });
  if (caps.hasInboxOrTutor) {
    eligible.push({ id: "prune", target: 1, progress: (dp.inboxActed || 0) + (dp.tutorActed || 0) + (dp.pruned || 0) + (dp.burned || 0) + (dp.helped || 0) });
  }
  if (caps.hasReunion !== false) eligible.push({ id: "reunion", target: 1, progress: dp.reunionHit || 0 });
  if (Number(caps.subjectCount) >= 2) {
    eligible.push({ id: "wander", target: 2, progress: Object.values(dp.subjects || {}).filter((n) => n >= 2).length });
  }
  eligible.push({ id: "focus5", target: Math.min(5, goal), progress: dp.focusAnswered || 0 });
  const rand = rng(`${todayBiz}#quests`), shuffled = [...eligible];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const picked = shuffled.slice(0, 3);
  if (picked.length < 3) picked.push({ id: "warmup", target: Math.min(5, goal), progress: goalDone });
  const items = picked.map((q) => {
    const progress = Math.min(q.target, Math.max(0, Number(q.progress) || 0));
    return { id: q.id, target: q.target, progress, done: progress >= q.target };
  });
  return { items, done: items.filter((q) => q.done).length, total: items.length };
}
function sortByWalkStyle(items, style, getMeta) {
  const list = Array.isArray(items) ? items : [], norm = normalizeWalkStyle(style);
  if (norm === "standard" || list.length <= 1) return [...list];
  const wrapped = list.map((it, idx) => ({ it, idx, m: getMeta && getMeta(it) || {} }));
  if (norm === "warmup") {
    const easy = wrapped.filter(({ m }) => (Number(m.len) || 0) <= 120 && !m.isLeech && (Number(m.lateTier) || 0) <= 1).sort((a, b) => (Number(a.m.len) || 0) - (Number(b.m.len) || 0) || a.idx - b.idx).slice(0, 3);
    const used = new Set(easy.map((x) => x.idx));
    return [...easy, ...wrapped.filter((x) => !used.has(x.idx))].map((x) => x.it);
  }
  if (norm === "archaeology") {
    wrapped.sort((a, b) => (b.m.isDue ? 1 : 0) - (a.m.isDue ? 1 : 0) || (Number(b.m.lateTier) || 0) - (Number(a.m.lateTier) || 0) || (Number(a.m.at) || 0) - (Number(b.m.at) || 0) || a.idx - b.idx);
    return wrapped.map((x) => x.it);
  }
  const mineScore = (m) => {
    const tag = String(m.typeTag || "").toLowerCase();
    return (m.isLeech ? 4 : 0) + (tag === "#ct/correction" || tag === "#ct/check" ? 2 : 0) + ((Number(m.lateTier) || 0) >= 2 ? Number(m.lateTier) : 0);
  };
  wrapped.sort((a, b) => mineScore(b.m) - mineScore(a.m) || (b.m.isDue ? 1 : 0) - (a.m.isDue ? 1 : 0) || (Number(b.m.lateTier) || 0) - (Number(a.m.lateTier) || 0) || a.idx - b.idx);
  return wrapped.map((x) => x.it);
}
function ghostProgress(revlog, cardId, maxDots = 3) {
  if (!Array.isArray(revlog) || !cardId) return null;
  let streak = 0;
  for (let i = revlog.length - 1; i >= 0; i--) {
    const row = revlog[i];
    if (row?.[1] !== cardId) continue;
    const ease = Number(row[2]);
    if (ease === 1) return { lit: streak, total: maxDots };
    if (ease >= 3 && ++streak >= maxDots) return null;
  }
  return null;
}
function computeUpcomingDue(cards, day0Ms, todayBiz, days = 7) {
  const buckets = Array.from({ length: days }, (_, i) => ({ day: shiftIsoDay(todayBiz, i), offset: i, count: 0 }));
  if (!cards || !shiftIsoDay(todayBiz, 0)) return buckets;
  const DAY = 864e5;
  for (const rec of Object.values(cards)) {
    if (!rec || rec.q === -1 || rec.q === 0) continue;
    let off = rec.q === 2 ? Math.round((rec.due - day0Ms) / DAY) : Math.floor((rec.due - day0Ms) / DAY);
    if (!Number.isFinite(off)) continue;
    if (rec.buriedDay === todayBiz && off <= 0) off = 1;
    else if (off < 0) off = 0;
    if (off >= 0 && off < days) buckets[off].count++;
  }
  return buckets;
}
function parseInterludeQuotes(raw, privateRe = null) {
  const src = String(raw || "").split(/\r?\n/);
  let bodyStart = 0;
  if (src[0]?.trim() === "---") {
    const end = src.indexOf("---", 1);
    if (end > 0) bodyStart = end + 1;
  }
  const out = [];
  let lineIdx = 0;
  for (const seg of splitFenceSegments(raw)) {
    if (seg.fenced) {
      lineIdx += seg.lines.length;
      continue;
    }
    for (const line of seg.lines) {
      const cur = lineIdx++;
      if (cur < bodyStart || privateRe && privateRe.test(line) || /!\[[^\]]*\]\(https?:\/\//i.test(line)) continue;
      const tr = line.trim();
      if (!tr || /^#+\s/.test(tr) || /^[-*_]{3,}$/.test(tr) || /^\|?[\s:|-]+\|?$/.test(tr) || /^<!--[\s\S]*-->$/.test(tr)) continue;
      const text = tr.replace(/<!--[\s\S]*?-->/g, "").replace(/^(?:>\s*)+/, "").replace(/^(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?/, "").replace(/\s+\^[\w-]+$/, "").trim();
      if (text.length >= 4) out.push({ text, line: cur });
    }
  }
  return out;
}
function mapInboxKey(key) {
  if (key === "ArrowDown" || key === "j" || key === "J") return { type: "nav", dir: 1 };
  if (key === "ArrowUp" || key === "k" || key === "K") return { type: "nav", dir: -1 };
  if (key === "Enter" || key === " ") return { type: "promote" };
  if (key === "p" || key === "P") return { type: "promoteNow" };
  if (key === "Backspace" || key === "x" || key === "X") return { type: "dismiss" };
  if (key === "d" || key === "D") return { type: "defer" };
  if (key === "t" || key === "T") return { type: "tutor" };
  if (key === "e" || key === "E") return { type: "edit" };
  return null;
}
function mapTutorKey(key) {
  if (key === "ArrowDown" || key === "j" || key === "J") return { type: "nav", dir: 1 };
  if (key === "ArrowUp" || key === "k" || key === "K") return { type: "nav", dir: -1 };
  if (key === "Enter" || key === " " || key === "t" || key === "T") return { type: "chat" };
  if (key === "Backspace" || key === "x" || key === "X" || key === "d" || key === "D") return { type: "done" };
  return null;
}
function mapGamepadAction(btnIdx, { revealed = false, simpleRating = false } = {}) {
  if (btnIdx === 12 || btnIdx === 4) return { type: "nav", dir: -1 };
  if (btnIdx === 13) return { type: "nav", dir: 1 };
  if (btnIdx === 8) return { type: "back" };
  if (btnIdx === 9) return { type: "focus" };
  if (!revealed) return [0, 1, 2, 3, 5].includes(btnIdx) ? { type: "reveal" } : null;
  if (btnIdx === 5) return { type: "nav", dir: 1 };
  if (btnIdx === 1) return { type: "ease", ease: 1 };
  if (btnIdx === 2) return { type: "ease", ease: simpleRating ? 3 : 2 };
  if (btnIdx === 0) return { type: "ease", ease: 3 };
  if (btnIdx === 3) return { type: "ease", ease: simpleRating ? 3 : 4 };
  return null;
}

// src/fsrs.js
var DAY_MS = 864e5;
var MIN_S = 1e-3;
var MAX_S = 36500;
var FSRS6_DEFAULTS = [
  0.212,
  1.2931,
  2.3065,
  8.2956,
  6.4133,
  0.8334,
  3.0194,
  1e-3,
  1.8722,
  0.1666,
  0.796,
  1.4835,
  0.0614,
  0.2629,
  1.6483,
  0.6014,
  1.8729,
  0.5425,
  0.0912,
  0.0658,
  0.1542
];
var clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
function parseNumList(raw) {
  if (Array.isArray(raw)) return raw.map(Number).filter(Number.isFinite);
  const s = String(raw ?? "").trim();
  return s ? s.split(/[,，\s]+/).map(Number).filter(Number.isFinite) : [];
}
function normalizeWeights(raw) {
  const nums = parseNumList(raw);
  if (nums.length === 21) return [...nums];
  if (nums.length === 19) return [...nums, 0, 0.5];
  return [...FSRS6_DEFAULTS];
}
function isValidWeightsInput(raw) {
  if (Array.isArray(raw)) return (raw.length === 19 || raw.length === 21) && raw.every(Number.isFinite);
  const s = String(raw ?? "").trim();
  if (!s) return true;
  const parts = s.split(/[,，\s]+/).filter(Boolean);
  const nums = parts.map(Number);
  if (nums.length !== 19 && nums.length !== 21 || nums.some((n) => !Number.isFinite(n))) return false;
  return nums.length === 19 || nums[20] > 0;
}
function parseSteps(raw, fallback = [6e4, 6e5]) {
  if (raw == null) return [...fallback];
  const s = String(raw).trim();
  if (!s) return [];
  const mul = { s: 1e3, m: 6e4, h: 36e5, d: DAY_MS };
  return s.split(/[,，\s]+/).map((p) => {
    const m = p.match(/^(\d+(?:\.\d+)?)([smhd])?$/i);
    return m ? Math.max(1e3, Math.round(Number(m[1]) * mul[(m[2] || "m").toLowerCase()])) : 0;
  }).filter((x) => x > 0);
}
function decayFactor(w) {
  const decay = Math.max(0.01, Number(w?.[20]) || 0.5);
  return { decay, factor: Math.pow(0.9, -1 / decay) - 1 };
}
function forgettingCurve(elapsedDays, stability, w = FSRS6_DEFAULTS) {
  if (stability <= 0) return 0;
  const { decay, factor } = decayFactor(w);
  return Math.pow(1 + factor * Math.max(0, elapsedDays) / stability, -decay);
}
var initStability = (g, w = FSRS6_DEFAULTS) => clamp(w[clamp(g, 1, 4) - 1], MIN_S, MAX_S);
var rawInitDifficulty = (g, w = FSRS6_DEFAULTS) => w[4] - Math.exp(w[5] * (clamp(g, 1, 4) - 1)) + 1;
var initDifficulty = (g, w = FSRS6_DEFAULTS) => clamp(rawInitDifficulty(g, w), 1, 10);
function nextDifficulty(d, g, w = FSRS6_DEFAULTS) {
  const delta = -w[6] * (g - 3);
  const damped = d + delta * (10 - d) / 9;
  return clamp(w[7] * (rawInitDifficulty(4, w) - damped) + damped, 1, 10);
}
function shortTermStability(s, g, w = FSRS6_DEFAULTS) {
  let inc = Math.exp(w[17] * (g - 3 + w[18])) * Math.pow(Math.max(MIN_S, s), -w[19]);
  if (g >= 2) inc = Math.max(1, inc);
  return clamp(s * inc, MIN_S, MAX_S);
}
function nextRecallStability(d, s, r, g, w = FSRS6_DEFAULTS) {
  const hardPen = g === 2 ? w[15] : 1, easyBon = g === 4 ? w[16] : 1;
  return clamp(s * (1 + Math.exp(w[8]) * (11 - d) * Math.pow(s, -w[9]) * (Math.exp(w[10] * (1 - r)) - 1) * hardPen * easyBon), MIN_S, MAX_S);
}
function nextForgetStability(d, s, r, w = FSRS6_DEFAULTS) {
  const sf = w[11] * Math.pow(d, -w[12]) * (Math.pow(s + 1, w[13]) - 1) * Math.exp(w[14] * (1 - r));
  const sMin = s / Math.exp(w[17] * w[18]);
  return clamp(Math.min(sf, sMin), MIN_S, MAX_S);
}
function applyFuzz(ivl, minIvl, maxIvl, fuzzRand, dayCost = null) {
  if (!fuzzRand || ivl < 2.5) return clamp(Math.round(ivl), minIvl, maxIvl);
  const d = 1 + 0.15 * Math.max(0, Math.min(ivl, 7) - 2.5) + 0.1 * Math.max(0, Math.min(ivl, 20) - 7) + 0.05 * Math.max(0, ivl - 20);
  let lo = Math.max(minIvl, Math.round(ivl - d));
  const hi = Math.min(maxIvl, Math.round(ivl + d));
  if (ivl > minIvl && lo <= minIvl) lo = Math.min(hi, minIvl + 1);
  if (dayCost) {
    let bestCost = Infinity, bestDays = [];
    for (let day = lo; day <= hi; day++) {
      const cost = dayCost(day);
      if (cost < bestCost - 1e-9) {
        bestCost = cost;
        bestDays = [day];
      } else if (Math.abs(cost - bestCost) <= 1e-9) bestDays.push(day);
    }
    return bestDays[Math.floor(clamp(fuzzRand(), 0, 0.999999) * bestDays.length)];
  }
  return lo + Math.floor(clamp(fuzzRand(), 0, 0.999999) * (hi - lo + 1));
}
function nextInterval(s, retention = 0.9, w = FSRS6_DEFAULTS, maxInterval = 36500, fuzzRand = null, minIvl = 1, dayCost = null) {
  const r = clamp(Number(retention) || 0.9, 0.7, 0.97);
  const maxI = Math.max(1, Math.round(Number(maxInterval) || 36500));
  const { decay, factor } = decayFactor(w);
  const raw = Math.max(MIN_S, s) / factor * (Math.pow(r, -1 / decay) - 1);
  return applyFuzz(raw, Math.min(minIvl, maxI), maxI, fuzzRand, dayCost);
}
function createNewCard(nowMs2 = Date.now(), addedDay = "") {
  return { s: 0, d: 0, q: 0, due: nowMs2, ivl: 0, step: 0, reps: 0, lapses: 0, last: 0, added: addedDay };
}
var hardDelay = (steps, step) => {
  if (!steps.length) return 0;
  if (step === 0) return steps.length >= 2 ? Math.round((steps[0] + steps[1]) / 2) : Math.round(steps[0] * 1.5);
  return steps[Math.min(step, steps.length - 1)];
};
function reviewCard(card, rating, nowMs2, opts = {}) {
  const g = clamp(Number(rating) || 3, 1, 4);
  const w = normalizeWeights(opts.w);
  const ret = clamp(Number(opts.retention) || 0.9, 0.7, 0.97);
  const maxI = Math.max(1, Math.round(Number(opts.maxInterval) || 36500));
  const learn = opts.learnSteps ?? [6e4, 6e5];
  const relearn = opts.relearnSteps ?? [6e5];
  const fuzz = opts.fuzzRand || null;
  const dayCost = fuzz ? opts.dayCost || null : null;
  const dueFor = opts.nextDayDueMs || ((d2) => nowMs2 + d2 * DAY_MS);
  const q = card.q ?? 0, lapsed = q === 2 && g === 1 ? 1 : 0;
  const toRev = (s, d2, ivl) => ({
    card: { ...card, s, d: d2, q: 2, step: 0, ivl, due: dueFor(ivl), reps: (card.reps || 0) + 1, lapses: (card.lapses || 0) + lapsed, last: nowMs2 },
    stepMs: 0,
    ivlDays: ivl,
    isReview: true
  });
  const toStep = (s, d2, nq, step, stepMs) => ({
    card: { ...card, s, d: d2, q: nq, step, ivl: 0, due: nowMs2 + stepMs, reps: (card.reps || 0) + 1, lapses: (card.lapses || 0) + lapsed, last: nowMs2 },
    stepMs,
    ivlDays: 0,
    isReview: false
  });
  if (q === 0) {
    const s = initStability(g, w), d2 = initDifficulty(g, w);
    if (!learn.length) {
      const againI = nextInterval(initStability(1, w), ret, w, maxI, g === 1 ? fuzz : null, 1, g === 1 ? dayCost : null);
      const hardI2 = nextInterval(initStability(2, w), ret, w, maxI, g === 2 ? fuzz : null, againI, g === 2 ? dayCost : null);
      const goodI2 = nextInterval(initStability(3, w), ret, w, maxI, g === 3 ? fuzz : null, hardI2, g === 3 ? dayCost : null);
      const easyI2 = nextInterval(initStability(4, w), ret, w, maxI, g === 4 ? fuzz : null, Math.min(maxI, goodI2 + 1), g === 4 ? dayCost : null);
      return toRev(s, d2, g === 1 ? againI : g === 2 ? hardI2 : g === 3 ? goodI2 : easyI2);
    }
    if (g === 4) {
      const goodI2 = nextInterval(initStability(3, w), ret, w, maxI, null, 1);
      return toRev(s, d2, nextInterval(s, ret, w, maxI, fuzz, Math.min(maxI, goodI2 + 1), dayCost));
    }
    if (g === 1) return toStep(s, d2, 1, 0, learn[0]);
    if (g === 2) return toStep(s, d2, 1, 0, hardDelay(learn, 0));
    if (learn.length === 1) return toRev(s, d2, nextInterval(s, ret, w, maxI, fuzz, 1, dayCost));
    return toStep(s, d2, 1, 1, learn[1]);
  }
  const elapsed = card.last ? opts.dayDiff ? Math.max(0, Math.round(opts.dayDiff(card.last, nowMs2))) : Math.max(0, Math.floor((nowMs2 - card.last) / DAY_MS)) : Math.max(0, Math.round(card.ivl || 0));
  const sCur = clamp(card.s || MIN_S, MIN_S, MAX_S), dCur = clamp(card.d || initDifficulty(3, w), 1, 10);
  if (q === 1 || q === 3) {
    const steps = q === 3 ? relearn : learn;
    const r2 = forgettingCurve(elapsed, sCur, w);
    const upd = (x) => elapsed === 0 ? shortTermStability(sCur, x, w) : x === 1 ? nextForgetStability(dCur, sCur, r2, w) : nextRecallStability(dCur, sCur, r2, x, w);
    const s = upd(g), d2 = nextDifficulty(dCur, g, w);
    if (!steps.length || g === 4) {
      const goodI2 = nextInterval(upd(3), ret, w, maxI, null, 1);
      const minI = g === 4 ? Math.min(maxI, goodI2 + 1) : 1;
      return toRev(s, d2, nextInterval(s, ret, w, maxI, fuzz, minI, dayCost));
    }
    const curStep = card.step || 0;
    if (g === 1) return toStep(s, d2, q, 0, steps[0]);
    if (g === 2) return toStep(s, d2, q, curStep, hardDelay(steps, curStep));
    const nextStep = curStep + 1;
    return nextStep >= steps.length ? toRev(s, d2, nextInterval(s, ret, w, maxI, fuzz, 1, dayCost)) : toStep(s, d2, q, nextStep, steps[nextStep]);
  }
  const r = forgettingCurve(elapsed, sCur, w), d = nextDifficulty(dCur, g, w);
  if (g === 1) {
    const s = elapsed === 0 ? shortTermStability(sCur, 1, w) : nextForgetStability(dCur, sCur, r, w);
    return !relearn.length ? toRev(s, d, nextInterval(s, ret, w, maxI, fuzz, 1, dayCost)) : toStep(s, d, 3, 0, relearn[0]);
  }
  const updRev = (x) => elapsed === 0 ? shortTermStability(sCur, x, w) : nextRecallStability(dCur, sCur, r, x, w);
  const hardS = updRev(2), goodS = updRev(3), easyS = updRev(4);
  const hardI = nextInterval(hardS, ret, w, maxI, g === 2 ? fuzz : null, 1, g === 2 ? dayCost : null);
  const goodI = nextInterval(goodS, ret, w, maxI, g === 3 ? fuzz : null, hardI, g === 3 ? dayCost : null);
  const easyI = nextInterval(easyS, ret, w, maxI, g === 4 ? fuzz : null, Math.min(maxI, goodI + 1), g === 4 ? dayCost : null);
  return toRev(g === 2 ? hardS : g === 3 ? goodS : easyS, d, g === 2 ? hardI : g === 3 ? goodI : easyI);
}
function formatShortDuration(res, isZh) {
  if (res.isReview) {
    const d = res.ivlDays;
    if (d >= 365) return `${(d / 365).toFixed(1)}${isZh ? "年" : "y"}`;
    if (d >= 30) return `${(d / 30).toFixed(1)}${isZh ? "月" : "mo"}`;
    return `${d}${isZh ? "天" : "d"}`;
  }
  const s = Math.max(1, Math.round((res.stepMs || 6e4) / 1e3));
  if (s < 60) return `${s}s`;
  const m = Math.round(s / 60);
  return m < 60 ? `${m}m` : `${Math.round(m / 60)}h`;
}
function previewRatings(card, nowMs2, opts, isZh) {
  const out = {}, noFuzz = { ...opts, fuzzRand: null };
  for (const g of [1, 2, 3, 4]) out[g] = formatShortDuration(reviewCard(card, g, nowMs2, noFuzz), isZh);
  return out;
}
function isoDayNum(iso) {
  const [y, m, d] = String(iso || "").split("-").map(Number);
  return y ? Math.floor(Date.UTC(y, (m || 1) - 1, d || 1) / DAY_MS) : 0;
}
function memoryStateFromSm2(easeFactor, interval, sm2Retention = 0.9, w = FSRS6_DEFAULTS) {
  const weights = normalizeWeights(w);
  const { decay, factor } = decayFactor(weights);
  const ret = clamp(Number(sm2Retention) || 0.9, 0.7, 0.97);
  const ivl = Math.max(MIN_S, Number(interval) || MIN_S);
  const s = clamp(ivl * factor / (Math.pow(ret, -1 / decay) - 1), MIN_S, MAX_S);
  const ef = Math.max(1.3, Number(easeFactor) || 2.5);
  const denom = Math.exp(weights[8]) * Math.pow(s, -weights[9]) * Math.expm1((1 - ret) * weights[10]);
  const rawD = denom > 0 ? 11 - (ef - 1) / denom : NaN;
  const d = Number.isFinite(rawD) ? clamp(rawD, 1, 10) : clamp(10 - (ef * 1e3 - 1300) / 150, 1, 10);
  return { s, d };
}
function parseSubjectWeights(raw) {
  const map = /* @__PURE__ */ new Map();
  for (const line of String(raw ?? "").split("\n")) {
    const s = line.trim();
    if (!s || s.startsWith("#")) continue;
    const idx = s.search(/[:：]/);
    if (idx <= 0) continue;
    const name = s.slice(0, idx).trim(), rest = s.slice(idx + 1).trim();
    if (name && rest && isValidWeightsInput(rest)) map.set(name, normalizeWeights(rest));
  }
  return map;
}
function isValidSubjectWeightsInput(raw) {
  const lines = String(raw ?? "").split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
  return lines.every((line) => {
    const idx = line.search(/[:：]/);
    return idx > 0 && !!line.slice(0, idx).trim() && !!line.slice(idx + 1).trim() && isValidWeightsInput(line.slice(idx + 1));
  });
}
var DAY_ALIASES = {
  "0": 0,
  "7": 0,
  sun: 0,
  sunday: 0,
  "周日": 0,
  "周天": 0,
  "星期日": 0,
  "星期天": 0,
  "日": 0,
  "天": 0,
  "1": 1,
  mon: 1,
  monday: 1,
  "周一": 1,
  "星期一": 1,
  "一": 1,
  "2": 2,
  tue: 2,
  tues: 2,
  tuesday: 2,
  "周二": 2,
  "星期二": 2,
  "二": 2,
  "3": 3,
  wed: 3,
  wednesday: 3,
  "周三": 3,
  "星期三": 3,
  "三": 3,
  "4": 4,
  thu: 4,
  thur: 4,
  thursday: 4,
  "周四": 4,
  "星期四": 4,
  "四": 4,
  "5": 5,
  fri: 5,
  friday: 5,
  "周五": 5,
  "星期五": 5,
  "五": 5,
  "6": 6,
  sat: 6,
  saturday: 6,
  "周六": 6,
  "星期六": 6,
  "六": 6
};
function parseEasyDays(raw) {
  const out = /* @__PURE__ */ new Set();
  for (const tok of String(raw ?? "").trim().toLowerCase().split(/[,，、\s]+/).filter(Boolean)) {
    if (tok in DAY_ALIASES) out.add(DAY_ALIASES[tok]);
  }
  return out;
}
var csvCell = (v) => {
  const s = String(v ?? "");
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
function formatRevlogCsv(revlog) {
  const rows = [...revlog || []].filter((r) => Array.isArray(r) && r.length >= 4).sort((a, b) => a[0] - b[0]);
  const seen = /* @__PURE__ */ new Set(), lines = ["card_id,review_time,review_rating,review_state,review_duration"];
  for (const r of rows) {
    const cid = String(r[1]), hasState = r.length >= 6 && r[5] != null;
    const st = hasState ? clamp(Number(r[5]) || 1, 1, 3) : seen.has(cid) ? 2 : 1;
    seen.add(cid);
    lines.push(`${csvCell(cid)},${Math.round(Number(r[0]) || 0)},${clamp(Number(r[2]) || 3, 1, 4)},${st},${Math.max(0, Math.round(Number(r[3]) || 0))}`);
  }
  return lines.join("\n") + "\n";
}

// src/local-scheduler.js
var emptyState = () => ({ v: 1, updatedAt: 0, cards: {}, byDay: {}, revlog: [] });
function mergeState(disk, local) {
  const a = disk || emptyState(), b = local || emptyState();
  const cards = { ...a.cards };
  for (const [k, rv] of Object.entries(b.cards || {})) {
    const dv = cards[k];
    if (!dv || (rv.last || 0) > (dv.last || 0) || (rv.last || 0) === (dv.last || 0) && (rv.reps || 0) >= (dv.reps || 0)) {
      cards[k] = rv;
    }
  }
  const byDay = { ...a.byDay };
  for (const [d, n] of Object.entries(b.byDay || {})) byDay[d] = Math.max(byDay[d] || 0, Number(n) || 0);
  const seen = /* @__PURE__ */ new Map();
  for (const row of [...a.revlog || [], ...b.revlog || []]) {
    if (Array.isArray(row) && row.length >= 4) seen.set(`${row[0]}:${row[1]}`, row);
  }
  const revlog = [...seen.values()].sort((x, y) => x[0] - y[0]).slice(-FSRS_REVLOG_CAP);
  return { v: 1, updatedAt: Math.max(a.updatedAt || 0, b.updatedAt || 0), cards, byDay, revlog };
}
var LocalScheduler = class {
  constructor(plugin) {
    this.plugin = plugin;
    this.enabled = true;
    this.canAnswer = true;
    this.canSuspendCard = true;
    this.state = emptyState();
    this.loaded = false;
    this.saveTimer = null;
    this.pacingCache = null;
    this._keyCache = /* @__PURE__ */ new WeakMap();
  }
  statePath() {
    const dir = trimSlash(this.plugin.manifest?.dir || "");
    return dir ? `${dir}/${FSRS_STATE_FILE}` : FSRS_STATE_FILE;
  }
  async init() {
    if (this.loaded) return;
    this.loaded = true;
    const ad = this.plugin.app?.vault?.adapter, p = this.statePath();
    if (!ad?.exists || !ad?.read) return;
    try {
      if (await ad.exists(p)) {
        const disk = JSON.parse(await ad.read(p));
        this.state = mergeState(disk, this.state);
      }
    } catch (e) {
      console.warn("[card-walk] 读取本地 FSRS 状态失败", e);
    }
  }
  scheduleSave() {
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.flush().catch((e) => console.warn("[card-walk] 保存 FSRS 状态", e)), FSRS_SAVE_DEBOUNCE_MS);
  }
  async flush() {
    clearTimeout(this.saveTimer);
    this.saveTimer = null;
    const ad = this.plugin.app?.vault?.adapter, p = this.statePath();
    if (!ad?.write) return;
    const dir = p.includes("/") ? p.split("/").slice(0, -1).join("/") : "";
    if (dir && ad.exists && !await ad.exists(dir)) await ad.mkdir?.(dir);
    if (ad.exists && ad.read && await ad.exists(p)) {
      try {
        this.state = mergeState(JSON.parse(await ad.read(p)), this.state);
      } catch {
      }
    }
    this.state.updatedAt = Date.now();
    await ad.write(p, JSON.stringify(this.state));
  }
  resolveWeights(subject = "") {
    const s = this.plugin.settings;
    if (subject) {
      const bySubj = parseSubjectWeights(s.fsrsSubjectWeights);
      if (bySubj.has(subject)) return bySubj.get(subject);
    }
    return normalizeWeights(s.fsrsWeights);
  }
  buildDayCost(todayBiz, day0, activeCardId) {
    const s = this.plugin.settings;
    const counts = /* @__PURE__ */ new Map();
    for (const [cid, rec] of Object.entries(this.state.cards)) {
      if (cid === activeCardId || rec?.q !== 2 || rec.buriedDay === todayBiz) continue;
      const off = Math.round((rec.due - day0) / DAY_MS);
      counts.set(off, (counts.get(off) || 0) + 1);
    }
    const todayNum = isoDayNum(todayBiz);
    const easyDays = parseEasyDays(s.fsrsEasyDays);
    return (d) => {
      const dow = new Date((todayNum + d) * DAY_MS).getUTCDay();
      return ((counts.get(d) || 0) + 1) / (easyDays.has(dow) ? 0.5 : 1);
    };
  }
  fsrsOpts(nowMs2 = Date.now(), cardId = "", reps = 0, withFuzz = false, subject = "") {
    const s = this.plugin.settings, tr = this.plugin.tracker;
    const biz = tr.businessDay(nowMs2);
    const day0 = tr.businessMoment(nowMs2).valueOf();
    const useFuzz = !!(withFuzz && s.fsrsFuzz !== false);
    return {
      w: this.resolveWeights(subject),
      retention: s.fsrsRetention ?? 0.9,
      maxInterval: s.fsrsMaxInterval ?? 36500,
      learnSteps: parseSteps(s.fsrsLearnSteps, [6e4, 6e5]),
      relearnSteps: parseSteps(s.fsrsRelearnSteps, [6e5]),
      nextDayDueMs: (days) => day0 + days * DAY_MS,
      dayDiff: (fromMs, toMs) => Math.max(0, isoDayNum(tr.businessDay(toMs)) - isoDayNum(tr.businessDay(fromMs))),
      fuzzRand: useFuzz ? rng(`${cardId}#${reps}#${biz}`) : null,
      dayCost: useFuzz ? this.buildDayCost(biz, day0, cardId) : null
    };
  }
  noteKey(it) {
    const c = this.plugin.app?.metadataCache?.getFileCache(it.file) || null;
    const hit = this._keyCache.get(it);
    if (hit && hit.c === c) return hit.key;
    const end = it.end ?? it.line, cand = [];
    it.text.split("\n").forEach((l, i) => {
      const id = extractBlockId(l);
      if (id) cand.push({ id, line: it.line + i });
    });
    for (const [id, b] of Object.entries(c?.blocks || {})) {
      if (b.position.start.line >= it.line && b.position.start.line <= end + 1) cand.push({ id, line: b.position.start.line });
    }
    const rank = (x) => x.line === it.line ? 0 : x.line === end + 1 ? 1 : 2;
    cand.sort((a, b) => rank(a) - rank(b) || a.line - b.line);
    const key = cand[0]?.id ? `b:${it.file.path}#${cand[0].id.toLowerCase()}` : `h:${it.file.path}#${fnv(cardText(it.text))}`;
    this._keyCache.set(it, { c, key });
    return key;
  }
  subCardsOf(it) {
    const nk = this.noteKey(it);
    if (it.kind === "cloze") {
      const nums = clozeNumbers(it.text);
      return (nums.length ? nums : [1]).map((n) => ({ cardId: `${nk}:${n - 1}`, ord: n - 1, _clozeNum: n, _reverse: false }));
    }
    return isReversedCard(it.text) ? [0, 1].map((ord) => ({ cardId: `${nk}:${ord}`, ord, _clozeNum: null, _reverse: ord === 1 })) : [{ cardId: `${nk}:0`, ord: 0, _clozeNum: null, _reverse: false }];
  }
  isDue(rec, nowMs2, todayEndMs, todayBiz) {
    if (!rec || rec.q === -1 || rec.buriedDay === todayBiz || rec.q === 0) return false;
    return rec.q === 2 ? rec.due < todayEndMs : rec.due <= nowMs2;
  }
  async openNotes(pool) {
    if (!pool) return null;
    const now = Date.now(), tr = this.plugin.tracker, biz = tr.businessDay(now);
    const day0 = tr.businessMoment(now).valueOf(), todayEnd = day0 + DAY_MS;
    const due = /* @__PURE__ */ new Set(), open = /* @__PURE__ */ new Set(), late = /* @__PURE__ */ new Map();
    for (const it of allCards(pool)) {
      const nk = this.noteKey(it);
      for (const sc of this.subCardsOf(it)) {
        const rec = this.state.cards[sc.cardId];
        if (rec?.q === -1 || rec?.buriedDay === biz) continue;
        if (!rec || rec.q === 0) {
          open.add(nk);
          continue;
        }
        if (this.isDue(rec, now, todayEnd, biz)) {
          due.add(nk);
          open.add(nk);
          if (rec.q === 2) {
            const ov = Math.floor((day0 - rec.due) / DAY_MS);
            const tier = ov >= 30 ? 3 : ov >= 7 ? 2 : ov >= 1 ? 1 : 0;
            if (tier > (late.get(nk) || 0)) late.set(nk, tier);
          }
        }
      }
    }
    return { due, open, late };
  }
  async inspectItem(it, { again } = {}) {
    const now = Date.now(), tr = this.plugin.tracker, biz = tr.businessDay(now);
    const day0 = tr.businessMoment(now).valueOf(), todayEnd = day0 + DAY_MS;
    const subs = this.subCardsOf(it);
    const cards = subs.map((sc) => {
      const rec = this.state.cards[sc.cardId] || createNewCard(now, biz);
      const queue = rec.buriedDay === biz ? -2 : rec.q;
      const _due = this.isDue(rec, now, todayEnd, biz);
      return { ...rec, ...sc, queue, interval: rec.ivl, _due };
    });
    const live = cards.filter((x) => x.queue >= 0);
    const card = live.find((x) => x._due) || live.find((x) => x.queue === 0) || [...live].sort((a, b) => a.due - b.due)[0] || cards[0];
    const statusText = card.queue === -1 ? t("suspended") : card.queue < -1 ? t("buried") : card.queue === 0 ? t("isNew") : card._due ? card.queue === 2 ? t("dueToday") : t("learning") : card.queue !== 2 ? t("learning") : card.due > day0 ? t("inDays", { n: Math.max(1, Math.round((card.due - day0) / DAY_MS)) }) : t("interval", { n: card.interval });
    const reviewable = card.queue === 0 || card.queue > 0 && card._due || !!again && (card.queue === 1 || card.queue === 3);
    const subject = !it.lang && this.plugin.subjects?.list?.().length ? this.plugin.subjects.of(it) : "";
    const opts = this.fsrsOpts(now, card.cardId, card.reps, false, subject);
    const _preview = reviewable ? previewRatings(card, now, opts, lang() === "zh") : null;
    const _siblings = subs.map((sc) => sc.cardId).filter((id) => id !== card.cardId);
    return {
      ok: true,
      statusText,
      card: { ...card, _preview, _subject: subject, _siblings },
      reviewable,
      targetCloze: cards.length > 1 && it.kind === "cloze" ? card._clozeNum : null,
      reverse: !!card._reverse,
      off: !reviewable
    };
  }
  async answer(card, ease, durSec) {
    var _a;
    const now = Date.now(), biz = this.plugin.tracker.businessDay(now);
    const prev = this.state.cards[card.cardId] || createNewCard(now, biz);
    const clean = { s: prev.s, d: prev.d, q: prev.q, due: prev.due, ivl: prev.ivl, step: prev.step, reps: prev.reps, lapses: prev.lapses, last: prev.last, added: prev.added || biz };
    const res = reviewCard(clean, ease, now, this.fsrsOpts(now, card.cardId, clean.reps, true, card._subject || ""));
    this.state.cards[card.cardId] = res.card;
    if (this.plugin.settings.fsrsBurySiblings && card._siblings?.length) {
      for (const sid of card._siblings) {
        const sib = (_a = this.state.cards)[sid] || (_a[sid] = createNewCard(now, biz));
        if (sib.q !== -1) sib.buriedDay = biz;
      }
    }
    this.state.byDay[biz] = (this.state.byDay[biz] || 0) + 1;
    this.state.revlog.push([now, card.cardId, ease, Math.round(durSec * 1e3), res.ivlDays, clean.q === 0 ? 1 : clamp(clean.q, 1, 3)]);
    this.scheduleSave();
    return { label: res.isReview ? t("nextDays", { n: res.ivlDays }) : t("soon"), prevIvl: clean.ivl, nextIvl: res.isReview ? res.ivlDays : 0, prevLast: clean.last, prevQueue: clean.q };
  }
  async suspendNote(it) {
    var _a, _b;
    const subs = this.subCardsOf(it), biz = this.plugin.tracker.businessDay(), prevs = [];
    for (const sc of subs) {
      const rec = (_a = this.state.cards)[_b = sc.cardId] || (_a[_b] = createNewCard(Date.now(), biz));
      if (rec.q !== -1) {
        prevs.push([sc.cardId, rec.q]);
        rec.pq = rec.q;
        rec.q = -1;
        rec.last = Date.now();
      }
    }
    if (prevs.length) this.scheduleSave();
    return {
      suspendedIds: prevs.map((x) => x[0]),
      undo: async () => {
        for (const [cid, pq] of prevs) {
          const rec = this.state.cards[cid];
          if (rec && rec.q === -1) {
            rec.q = rec.pq ?? pq;
            delete rec.pq;
            rec.last = Date.now();
          }
        }
        if (prevs.length) this.scheduleSave();
        return true;
      }
    };
  }
  async suspendCard(cardId) {
    var _a;
    const biz = this.plugin.tracker.businessDay(), rec = (_a = this.state.cards)[cardId] || (_a[cardId] = createNewCard(Date.now(), biz));
    const pq = rec.q === -1 ? rec.pq ?? 0 : rec.q;
    rec.pq = pq;
    rec.q = -1;
    rec.last = Date.now();
    this.scheduleSave();
    return {
      undo: async () => {
        const cur = this.state.cards[cardId];
        if (cur && cur.q === -1) {
          cur.q = cur.pq ?? pq;
          delete cur.pq;
          cur.last = Date.now();
          this.scheduleSave();
        }
        return true;
      }
    };
  }
  async buryCard(cardId) {
    var _a;
    const biz = this.plugin.tracker.businessDay(), rec = (_a = this.state.cards)[cardId] || (_a[cardId] = createNewCard(Date.now(), biz));
    const prev = rec.buriedDay || "";
    rec.buriedDay = biz;
    this.scheduleSave();
    return {
      undo: async () => {
        const cur = this.state.cards[cardId];
        if (cur) {
          if (prev) cur.buriedDay = prev;
          else delete cur.buriedDay;
          this.scheduleSave();
        }
        return true;
      }
    };
  }
  async nudgeNoteDue(it) {
    const now = Date.now(), tr = this.plugin.tracker, biz = tr.businessDay(now);
    const day0 = tr.businessMoment(now).valueOf(), todayEnd = day0 + DAY_MS, snaps = [];
    for (const sc of this.subCardsOf(it)) {
      const rec = this.state.cards[sc.cardId];
      if (!rec || rec.q === -1 || rec.q === 0) continue;
      if (this.isDue(rec, now, todayEnd, biz) && rec.buriedDay !== biz) continue;
      snaps.push([sc.cardId, rec.due, rec.buriedDay || "", rec.last || 0]);
      rec.due = rec.q === 2 ? day0 : now;
      delete rec.buriedDay;
      rec.last = now;
    }
    if (!snaps.length) return { ok: false, count: 0, undo: async () => true };
    this.scheduleSave();
    return {
      ok: true,
      count: snaps.length,
      undo: async () => {
        for (const [id, due, bDay, last] of snaps) {
          const cur = this.state.cards[id];
          if (!cur) continue;
          cur.due = due;
          cur.last = last;
          if (bDay) cur.buriedDay = bDay;
          else delete cur.buriedDay;
        }
        this.scheduleSave();
        return true;
      }
    };
  }
  async reviewDays() {
    return true;
  }
  getReviewDaysMap() {
    return this.state.byDay;
  }
  hasFreshPacingCache() {
    return !!(this.pacingCache && Date.now() - this.pacingCache.at < PACING_TTL_MS);
  }
  async recentAddedCount(pool) {
    if (this.hasFreshPacingCache()) return this.pacingCache.count;
    const now = Date.now(), cutMs = now - 14 * DAY_MS, cutIso = this.plugin.tracker.businessDay(cutMs);
    let count = 0;
    for (const it of allCards(pool)) {
      const subs = this.subCardsOf(it);
      const recs = subs.map((sc) => this.state.cards[sc.cardId]).filter(Boolean);
      const addedDates = recs.map((r) => r.added).filter(Boolean);
      if (addedDates.length ? addedDates.some((d) => d >= cutIso) : it.at >= cutMs) count++;
    }
    this.pacingCache = { at: now, count };
    return count;
  }
  revlogCsvPath() {
    const dir = trimSlash(this.plugin.manifest?.dir || "");
    return dir ? `${dir}/${FSRS_REVLOG_FILE}` : FSRS_REVLOG_FILE;
  }
  async exportRevlogCsv() {
    await this.init();
    const rows = (this.state.revlog || []).filter((r) => Array.isArray(r) && r.length >= 4);
    const path = this.revlogCsvPath();
    if (!rows.length) return { csv: "", count: 0, path };
    const csv = formatRevlogCsv(rows);
    const ad = this.plugin.app?.vault?.adapter;
    if (ad?.write) {
      const dir = path.includes("/") ? path.split("/").slice(0, -1).join("/") : "";
      if (dir && ad.exists && !await ad.exists(dir)) await ad.mkdir?.(dir);
      await ad.write(path, csv);
    }
    return { csv, count: rows.length, path };
  }
  async resolveAnkiTodayDue(ac, infos, dueSet) {
    try {
      const infoMap = new Map(infos.map((c) => [c.cardId, c]));
      const zero = await ac.anki("findCards", { query: "is:review -is:suspended prop:due=0" });
      if (zero?.length) {
        const hit = infoMap.get(zero[0]) || (await ac.anki("cardsInfo", { cards: [zero[0]] }))?.[0];
        if (hit && Number(hit.queue) === 2 && hit.due != null && Number.isFinite(Number(hit.due))) return Number(hit.due);
      }
      const anchor = infos.find((c) => Number(c.queue) === 2 && c.due != null && Number.isFinite(Number(c.due)));
      if (!anchor) return null;
      const hasProp = async (expr) => !!(await ac.anki("findCards", { query: `cid:${anchor.cardId} ${expr}` }))?.length;
      if (dueSet.has(anchor.cardId)) {
        let lo2 = 0, hi2 = 0;
        if (!await hasProp("prop:due>=0")) {
          lo2 = -1;
          while (!await hasProp(`prop:due>=${lo2}`)) {
            if (lo2 <= -36500) return null;
            hi2 = lo2;
            lo2 = Math.max(-36500, lo2 * 2);
          }
          hi2 = hi2 || -1;
          while (lo2 < hi2) {
            const mid = Math.ceil((lo2 + hi2) / 2);
            if (await hasProp(`prop:due>=${mid}`)) lo2 = mid;
            else hi2 = mid - 1;
          }
        }
        return Number(anchor.due) - lo2;
      }
      let lo = 1, hi = Math.max(2, Number(anchor.interval) || 2);
      while (!await hasProp(`prop:due<=${hi}`)) {
        if (hi >= 36500) return null;
        lo = hi + 1;
        hi = Math.min(36500, hi * 2);
      }
      while (lo < hi) {
        const mid = Math.floor((lo + hi) / 2);
        if (await hasProp(`prop:due<=${mid}`)) hi = mid;
        else lo = mid + 1;
      }
      return Number(anchor.due) - lo;
    } catch {
      return null;
    }
  }
  async importFromAnki(pool) {
    const p = this.plugin, ac = p.ankiClient;
    if (p.mobile) throw new Error("AnkiConnect is desktop only");
    if (!pool) pool = await p.poolService.walk();
    const byNid = /* @__PURE__ */ new Map();
    for (const it of allCards(pool)) {
      const nid = ac.nidOf(it);
      if (nid && !byNid.has(nid)) byNid.set(nid, it);
    }
    const nids = [...byNid.keys()], cardIds = [], now = Date.now(), tr = p.tracker, day0 = tr.businessMoment(now).valueOf();
    for (let i = 0; i < nids.length; i += 200) {
      const notes = await ac.anki("notesInfo", { notes: nids.slice(i, i + 200) });
      for (const x of notes || []) for (const cid of x?.cards || []) cardIds.push(cid);
    }
    const infos = [];
    for (let i = 0; i < cardIds.length; i += 200) infos.push(...await ac.anki("cardsInfo", { cards: cardIds.slice(i, i + 200) }) || []);
    const revIds = infos.filter((c) => c.queue === 2).map((c) => c.cardId);
    const dueSet = /* @__PURE__ */ new Set();
    if (revIds.length) {
      const dues = await ac.anki("areDue", { cards: revIds });
      revIds.forEach((cid, i) => {
        if (dues?.[i]) dueSet.add(cid);
      });
    }
    const todayAnkiDue = await this.resolveAnkiTodayDue(ac, infos, dueSet);
    let imported = 0, skipped = 0;
    for (const c of infos) {
      const it = byNid.get(Number(c.note ?? c.noteId));
      if (!it) {
        skipped++;
        continue;
      }
      const cid = `${this.noteKey(it)}:${Number(c.ord) || 0}`;
      const cur = this.state.cards[cid];
      const added = c.note ? tr.businessDay(Number(c.note)) : tr.businessDay(it.at);
      const q = Number(c.queue), ivl = Math.max(0, Number(c.interval) || 0);
      const due = q === 2 ? todayAnkiDue != null && c.due != null && Number.isFinite(Number(c.due)) ? day0 + (Number(c.due) - todayAnkiDue) * DAY_MS : dueSet.has(c.cardId) ? day0 : day0 + Math.max(1, ivl) * DAY_MS : (q === 1 || q === 3) && c.due ? Number(c.due) < 1e11 ? Number(c.due) * 1e3 : Number(c.due) : now;
      const importedLast = c.reps ? q === 2 ? Math.min(now, due - Math.max(1, ivl) * DAY_MS + 12 * 36e5) : now : 0;
      if (cur && cur.reps && cur.last >= importedLast && cur.reps >= (c.reps || 0)) {
        skipped++;
        continue;
      }
      const ms = c.memory_state || {};
      const subj = !it.lang && p.subjects?.list?.().length ? p.subjects.of(it) : "";
      const sm2 = memoryStateFromSm2((Number(c.factor) || 2500) / 1e3, ivl || 0.4, p.settings.fsrsRetention ?? 0.9, this.resolveWeights(subj));
      this.state.cards[cid] = {
        s: Number(ms.stability) || sm2.s,
        d: Number(ms.difficulty) || sm2.d,
        q: q < -1 ? 2 : q,
        due,
        ivl,
        step: 0,
        reps: Number(c.reps) || 0,
        lapses: Number(c.lapses) || 0,
        last: importedLast,
        added
      };
      imported++;
    }
    try {
      const byDay = await ac.anki("getNumCardsReviewedByDay");
      for (const [day, cnt] of byDay || []) this.state.byDay[day] = Math.max(this.state.byDay[day] || 0, Number(cnt) || 0);
    } catch {
    }
    await this.flush();
    return { imported, skipped };
  }
};

// src/scheduler.js
var AnkiScheduler = class {
  constructor(plugin) {
    this.plugin = plugin;
  }
  get enabled() {
    return !!this.plugin.settings.ankiReview;
  }
  get canAnswer() {
    return !this.plugin.mobile || !!this.plugin.sync.relay.on;
  }
  get canSuspendCard() {
    return !this.plugin.mobile;
  }
  async init() {
  }
  async flush() {
  }
  noteKey(it) {
    return this.plugin.ankiClient.nidOf(it);
  }
  openNotes(_pool) {
    return this.plugin.ankiClient.openNotes();
  }
  leechNoteKeys(lt, allowRpc = false) {
    return this.plugin.ankiClient.leechNoteKeys(lt, allowRpc);
  }
  hasFreshPacingCache() {
    return this.plugin.ankiClient.hasFreshPacingCache();
  }
  recentAddedCount(pool) {
    if (this.plugin.mobile) return Promise.resolve(null);
    const nids = this.hasFreshPacingCache() ? null : new Set(allCards(pool).map((it) => this.plugin.ankiClient.nidOf(it)).filter(Boolean));
    return this.plugin.ankiClient.recentAddedCount(nids);
  }
  reviewDays() {
    return this.plugin.ankiClient.reviewDays();
  }
  getReviewDaysMap() {
    return this.plugin.ankiClient.reviewDaysCache?.map || null;
  }
  async inspectItem(it, { again, wasReviewable } = {}) {
    const p = this.plugin, nid = p.ankiClient.nidOf(it);
    if (!nid) return { ok: true, statusText: t("notInAnki"), reviewable: false, off: true };
    if (p.mobile) {
      const snap = p.sync.snap;
      if (!p.sync.relay.on) return { ok: true, statusText: t("noRelay"), reviewable: false, off: true };
      if (!snap) return { ok: true, statusText: t("noSnap"), reviewable: false, off: true };
      const cids = snap.notes[String(nid)];
      if (!cids?.length) return { ok: true, statusText: t("noAnkiCard"), reviewable: false, off: true };
      const due = cids.find((c) => snap.due.has(c)), nw = cids.find((c) => snap.new.has(c)), lr = cids.find((c) => snap.learn.has(c));
      const cid = due || nw || lr || cids[0];
      const card2 = { cardId: cid, lapses: Number(snap.lapses?.[String(cid)] || 0) };
      const by = !again && p.sync.answeredSince(cids);
      const ok = !by && (!!(due || nw) || !!again && !!lr);
      const statusText2 = by ? by === p.local.dev ? t("answeredHere") : t("answeredOn", { dev: p.sync.devName(by) }) : wasReviewable && !ok ? t("changedElsewhere") : due ? t("dueToday") : nw ? t("isNew") : lr ? t("learning") : t("notDue");
      return { ok: true, statusText: statusText2, card: card2, reviewable: ok, targetCloze: null, reverse: false, off: !ok };
    }
    let cards;
    try {
      const ids = await p.ankiClient.anki("findCards", { query: `nid:${nid}` });
      if (!ids.length) return { ok: true, statusText: t("noAnkiCard"), reviewable: false, off: true };
      cards = await p.ankiClient.anki("cardsInfo", { cards: ids });
      const due = await p.ankiClient.anki("areDue", { cards: ids });
      cards.forEach((x, i) => x._due = due[i]);
    } catch {
      return { ok: false, retryable: true, statusText: t("ankiDown"), reviewable: false, off: false };
    }
    const live = cards.filter((x) => x.queue >= 0);
    const card = live.find((x) => x._due) || live.find((x) => x.queue === 0) || live.sort((a, b) => a.due - b.due)[0] || cards[0];
    const queued = !again && p.sync.pendingFor(cards.map((x) => x.cardId));
    if (queued) return { ok: true, statusText: t("queuedPhone", { dev: p.sync.devName(queued.dev) }), card, reviewable: false, off: true };
    const statusText = await p.ankiClient.cardState(card);
    const reviewable = card.queue === 0 || card.queue > 0 && card._due || !!again && (card.queue === 1 || card.queue === 3);
    return {
      ok: true,
      statusText,
      card,
      reviewable,
      targetCloze: cards.length > 1 && it.kind === "cloze" ? card.ord + 1 : null,
      reverse: false,
      off: !reviewable
    };
  }
  async answer(card, ease, dur) {
    const p = this.plugin;
    if (p.mobile) {
      return { label: await p.sync.recordAnswer(card.cardId, ease, dur) ? t("savedUp") : t("savedLocal"), prevIvl: null, nextIvl: null, prevLast: null, prevQueue: null };
    }
    if (!await p.ankiClient.answerCard(card.cardId, ease, dur)) throw new Error(t("rejected"));
    const [after] = await p.ankiClient.anki("cardsInfo", { cards: [card.cardId] });
    p.ankiClient.invalidateDue();
    p.ankiClient.scheduleSync();
    p.sync.snapSoon();
    return {
      label: after.queue === 2 ? t("nextDays", { n: after.interval }) : t("soon"),
      prevIvl: Number(card.interval) || 0,
      nextIvl: after?.queue === 2 ? Number(after.interval) || 0 : 0,
      prevLast: null,
      prevQueue: Number(card.queue) || 0,
      checkDuration: p.settings.durationCheck ? async () => {
        try {
          const rv = (await p.ankiClient.anki("getReviewsOfCards", { cards: [card.cardId] }))?.[String(card.cardId)] || [];
          const last = rv.reduce((m, x) => !m || x.id > m.id ? x : m, null);
          return !!(last && last.time < 1e3);
        } catch {
          return false;
        }
      } : null
    };
  }
  async suspendNote(it) {
    if (this.plugin.mobile || !this.plugin.settings.ankiReview) return null;
    const nid = this.plugin.ankiClient.nidOf(it);
    return nid ? this.plugin.ankiClient.suspendNote(nid) : null;
  }
  suspendCard(cardId) {
    return this.plugin.ankiClient.suspendCard(cardId);
  }
};
var SchedulerRouter = class {
  constructor(plugin) {
    this.plugin = plugin;
    this.anki = new AnkiScheduler(plugin);
    this.local = new LocalScheduler(plugin);
  }
  isLocal() {
    return this.plugin.settings.schedulerMode !== "anki";
  }
  active() {
    return this.isLocal() ? this.local : this.anki;
  }
  get enabled() {
    return this.active().enabled;
  }
  get canAnswer() {
    return this.active().canAnswer;
  }
  get canSuspendCard() {
    return this.active().canSuspendCard;
  }
  init() {
    return this.isLocal() ? this.local.init() : Promise.resolve();
  }
  flush() {
    return this.local.loaded ? this.local.flush() : Promise.resolve();
  }
  noteKey(it) {
    return this.active().noteKey(it);
  }
  openNotes(pool) {
    return this.active().openNotes(pool);
  }
  hasFreshPacingCache() {
    return this.active().hasFreshPacingCache();
  }
  recentAddedCount(pool) {
    return this.active().recentAddedCount(pool);
  }
  reviewDays() {
    return this.active().reviewDays();
  }
  getReviewDaysMap() {
    return this.active().getReviewDaysMap();
  }
  inspectItem(it, opts) {
    return this.active().inspectItem(it, opts);
  }
  answer(card, ease, dur) {
    return this.active().answer(card, ease, dur);
  }
  suspendNote(it) {
    return this.active().suspendNote(it);
  }
  suspendCard(cardId) {
    return this.active().suspendCard(cardId);
  }
  buryCard(cardId) {
    return this.active().buryCard?.(cardId) || null;
  }
  nudgeNoteDue(it) {
    return this.isLocal() ? this.local.nudgeNoteDue(it) : Promise.resolve({ ok: false, count: 0, undo: async () => true });
  }
  async leechNoteKeys(lt, allowRpc = false) {
    if (!lt || lt <= 0) return /* @__PURE__ */ new Set();
    if (this.isLocal()) {
      const out = /* @__PURE__ */ new Set();
      for (const [cid, rec] of Object.entries(this.local.state.cards || {})) {
        if (rec?.q !== -1 && Number(rec?.lapses) >= lt) {
          const idx = cid.lastIndexOf(":");
          if (idx > 0) out.add(cid.slice(0, idx));
        }
      }
      return out;
    }
    return this.anki.leechNoteKeys(lt, allowRpc);
  }
  ghostOf(card) {
    if (!this.isLocal() || !card?.cardId || !(Number(card.reps) > 0)) return null;
    return ghostProgress(this.local.state.revlog, card.cardId, 3);
  }
  upcomingDue(days = 7) {
    if (!this.isLocal()) return null;
    const now = Date.now(), tr = this.plugin.tracker;
    return computeUpcomingDue(this.local.state.cards, tr.businessMoment(now).valueOf(), tr.businessDay(now), days);
  }
};

// src/relay.js
var import_obsidian4 = require("obsidian");
var Relay = class {
  constructor(plugin) {
    this.plugin = plugin;
  }
  get on() {
    const s = this.plugin.settings;
    return !!(String(s.relayUrl).trim() && String(s.relayToken).trim());
  }
  async run(cmds) {
    const s = this.plugin.settings;
    const r = await withTimeout(
      (0, import_obsidian4.requestUrl)({
        url: trimSlash(String(s.relayUrl).trim()) + "/pipeline",
        method: "POST",
        contentType: "application/json",
        headers: { Authorization: "Bearer " + String(s.relayToken).trim() },
        body: JSON.stringify(cmds),
        throw: false
      }),
      RELAY_TIMEOUT_MS,
      "timeout"
    );
    let out = null;
    try {
      out = r.json;
    } catch {
    }
    if (r.status !== 200) throw new Error(out?.error || `HTTP ${r.status}`);
    const bad = Array.isArray(out) && out.find((x) => x && x.error);
    if (bad) throw new Error(bad.error);
    return (out || []).map((x) => x?.result);
  }
};
var SyncManager = class {
  constructor(plugin) {
    this.plugin = plugin;
    this.relay = new Relay(plugin);
    this.devices = {};
    this.ans = {};
    this.goalAll = {};
    this.snap = null;
    this.snapV = null;
    this.syncState = this.relay.on ? { connecting: true } : { off: true };
    this.ankiUp = false;
    this.polling = false;
    this.snapping = false;
    this.lastPollAt = 0;
    this.snapCheckedAt = 0;
    this.snapSig = null;
    this.goalPushed = null;
    this.snapTimer = null;
    this.noteCards = null;
  }
  initMobileSnap() {
    const c = this.plugin.lsGet("snap");
    if (c?.v && c.snap) this.setSnap(c.snap, c.v);
  }
  stop() {
    clearTimeout(this.snapTimer);
    this.snapTimer = null;
  }
  loopTick() {
    if (this.plugin.scheduler?.isLocal()) return;
    if (!this.relay.on || this.polling) return;
    const since = Date.now() - (this.lastPollAt || 0);
    if (this.plugin.mobile) {
      if (typeof document !== "undefined" && document.hidden) return;
      if ((this.plugin.views().length || this.outbox().length) && since >= 4800) this.poll();
      return;
    }
    if (since >= (this.phoneActive() ? 4800 : this.phoneActive(30 * 60 * 1e3) ? 29800 : 59800)) this.poll();
  }
  phoneActive(within = PHONE_ACTIVE_MS) {
    const now = Date.now();
    return Object.values(this.devices).some((d) => d.kind === "mobile" && now - d.at < within);
  }
  devName(id) {
    return id === this.plugin.local.dev ? this.plugin.local.name : this.devices[id]?.name || id;
  }
  async poll(loud) {
    if (this.plugin.scheduler?.isLocal()) return;
    const p = this.plugin;
    if (!this.relay.on) {
      this.syncState = { off: true };
      this.refreshUI();
      return;
    }
    if (this.polling) return;
    this.polling = true;
    let changed = false, err = null;
    try {
      const now = Date.now(), dev = p.local.dev;
      if (!p.mobile) this.ankiUp = await p.ankiClient.anki("version").then(() => true, () => false);
      const hb = { name: p.local.name, kind: p.mobile ? "mobile" : "desktop", at: now, v: p.manifest.version };
      if (!p.mobile) {
        hb.anki = this.ankiUp;
        hb.checked = this.snapCheckedAt || 0;
      }
      const cmds = [["HSET", RELAY_KEYS.hb, dev, JSON.stringify(hb)]];
      const goal = JSON.stringify(p.local.goalHist || {});
      if (goal !== this.goalPushed) cmds.push(["HSET", RELAY_KEYS.goal, dev, goal]);
      const out = p.mobile ? this.outbox() : [];
      for (const x of out) {
        cmds.push(["HSETNX", RELAY_KEYS.ans, x.id, JSON.stringify({ cid: x.cid, ease: x.ease, dur: x.dur, at: x.at, dev, state: "queued" })]);
      }
      const iHb = cmds.push(["HGETALL", RELAY_KEYS.hb]) - 1;
      const iV = cmds.push(["GET", RELAY_KEYS.snapv]) - 1;
      const iAns = cmds.push(["HGETALL", RELAY_KEYS.ans]) - 1;
      const iGoal = cmds.push(["HGETALL", RELAY_KEYS.goal]) - 1;
      const r = await this.relay.run(cmds);
      this.goalPushed = goal;
      if (out.length) this.markUploaded(out.map((x) => x.id));
      this.devices = parseHash(r[iHb]);
      this.ans = parseHash(r[iAns]);
      this.goalAll = parseHash(r[iGoal]);
      if (p.mobile) {
        const v = r[iV];
        if (v && v !== this.snapV) {
          const [raw] = await this.relay.run([["GET", RELAY_KEYS.snap]]);
          if (raw) {
            const parsed = JSON.parse(raw);
            this.setSnap(parsed, v);
            p.lsSet("snap", { v, snap: parsed });
            changed = true;
          }
        }
        this.pruneMine();
      } else if (this.ankiUp) {
        if (await this.applyQueued()) changed = true;
      }
      this.syncState = { ok: true, at: Date.now() };
    } catch (e) {
      err = e;
      this.syncState = { ok: false, err: shortErr(e), at: Date.now() };
      if (loud) new import_obsidian4.Notice(t("err", { e: this.syncState.err }));
    } finally {
      this.polling = false;
      this.lastPollAt = Date.now();
    }
    if (!err && !p.mobile && this.ankiUp) await this.maybeSnapshot().catch((e) => console.warn("[card-walk] 推快照", e));
    if (changed) {
      p.ankiClient.invalidateDue();
      p.views().forEach((v) => v.recheck());
    }
    this.refreshUI();
  }
  refreshUI() {
    for (const v of this.plugin.views()) {
      v.renderSync();
      v.updateGoal();
    }
  }
  outbox() {
    return (this.plugin.local.mine || []).filter((x) => !x.up);
  }
  markUploaded(ids) {
    const s = new Set(ids);
    for (const x of this.plugin.local.mine || []) if (s.has(x.id)) x.up = true;
    this.plugin.saveLocal();
  }
  pruneMine() {
    const cut = Date.now() - MINE_TTL_MS, mine = this.plugin.local.mine || [];
    const before = mine.length;
    this.plugin.local.mine = mine.filter((x) => !x.up || x.at > cut || this.ans[x.id] && !isTerminalAnswer(this.ans[x.id]));
    if (this.plugin.local.mine.length !== before) this.plugin.saveLocal();
  }
  async recordAnswer(cid, ease, dur) {
    var _a;
    const p = this.plugin;
    const x = { id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`, cid, ease, dur, at: Date.now(), up: false };
    ((_a = p.local).mine || (_a.mine = [])).push(x);
    p.saveLocal();
    try {
      const body = { cid, ease, dur, at: x.at, dev: p.local.dev, state: "queued" };
      await this.relay.run([["HSETNX", RELAY_KEYS.ans, x.id, JSON.stringify(body)]]);
      this.markUploaded([x.id]);
      this.ans[x.id] = body;
      this.syncState = { ok: true, at: Date.now() };
    } catch (e) {
      this.syncState = { ok: false, err: shortErr(e), at: Date.now() };
    }
    this.refreshUI();
    return x.up;
  }
  answeredSince(cids) {
    const p = this.plugin, at = this.snap?.at || 0;
    if ((p.local.mine || []).some((x) => x.at > at && cids.includes(x.cid))) return p.local.dev;
    const hit = Object.values(this.ans).find((x) => x.at > at && x.state !== "rejected" && cids.includes(x.cid));
    return hit ? hit.dev : null;
  }
  pendingFor(cids) {
    return Object.values(this.ans).find((x) => (x.state === "queued" || x.state === "applying") && cids.includes(x.cid)) || null;
  }
  setSnap(raw, v) {
    this.snap = { ...raw, due: new Set(raw.due || []), new: new Set(raw.new || []), learn: new Set(raw.learn || []), notes: raw.notes || {}, subj: raw.subj || {}, lapses: raw.lapses || {} };
    this.snapV = v;
    this.plugin.ankiClient.invalidateReviewDays();
  }
  recentAnswers() {
    const p = this.plugin, day = dayStartMs(), out = /* @__PURE__ */ new Map();
    for (const [id, x] of Object.entries(this.ans)) {
      if (x.at >= day || !isTerminalAnswer(x)) out.set(id, { id, ...x });
    }
    for (const x of p.local.mine || []) {
      if (!out.has(x.id) && (x.at >= day || !x.up)) {
        out.set(x.id, { id: x.id, cid: x.cid, ease: x.ease, at: x.at, dev: p.local.dev, state: x.up ? "queued" : "local" });
      }
    }
    return [...out.values()].sort((a, b) => b.at - a.at);
  }
  async applyQueued() {
    const p = this.plugin, now = Date.now(), dev = p.local.dev;
    const list = Object.entries(this.ans).map(([id, x]) => ({ id, ...x }));
    const results = [], todo = list.filter((x) => x.state === "queued");
    for (const x of list.filter((x2) => x2.state === "applying" && now - (x2.claimAt || 0) > CLAIM_STALE_MS)) {
      const rv = (await p.ankiClient.anki("getReviewsOfCards", { cards: [x.cid] }))?.[String(x.cid)] || [];
      if (rv.some((r) => r.id >= x.claimAt)) results.push({ ...x, state: "applied", doneAt: now });
      else todo.push(x);
    }
    const old = list.filter((x) => isTerminalAnswer(x) && now - (x.doneAt || x.at) > ANSWER_TTL_MS).map((x) => x.id);
    if (!todo.length && !results.length && !old.length) return false;
    todo.sort((a, b) => a.at - b.at);
    const enc = (x) => JSON.stringify(omitId(x));
    if (todo.length) await this.relay.run(todo.map((x) => ["HSET", RELAY_KEYS.ans, x.id, enc({ ...x, state: "applying", by: dev, claimAt: now })]));
    for (const x of todo) {
      try {
        if (!await p.ankiClient.answerCard(x.cid, x.ease, x.dur || 0)) {
          results.push({ ...x, state: "rejected", err: t("cardDeleted"), doneAt: Date.now() });
          continue;
        }
        let ivl = 0;
        try {
          const [info] = await p.ankiClient.anki("cardsInfo", { cards: [x.cid] });
          if (info?.queue === 2) ivl = info.interval;
        } catch {
        }
        results.push({ ...x, state: "applied", ivl, doneAt: Date.now() });
      } catch {
        results.push({ ...x, state: "queued", claimAt: void 0 });
        break;
      }
    }
    for (const x of todo) if (!results.some((r) => r.id === x.id)) results.push({ ...x, state: "queued", claimAt: void 0 });
    const cmds = results.map((x) => ["HSET", RELAY_KEYS.ans, x.id, enc(x)]);
    if (old.length) cmds.push(["HDEL", RELAY_KEYS.ans, ...old]);
    await this.relay.run(cmds);
    for (const x of results) this.ans[x.id] = omitId(x);
    for (const id of old) delete this.ans[id];
    if (results.some((x) => x.state === "applied")) {
      p.ankiClient.scheduleSync();
      this.snapCheckedAt = 0;
      p.ankiClient.invalidateReviewDays();
    }
    return results.length > 0;
  }
  snapSoon() {
    if (this.plugin.scheduler?.isLocal()) return;
    if (this.plugin.mobile || !this.relay.on) return;
    clearTimeout(this.snapTimer);
    this.snapTimer = setTimeout(() => {
      this.snapCheckedAt = 0;
      this.maybeSnapshot().then(() => this.refreshUI(), () => {
      });
    }, SNAP_SOON_MS);
  }
  async maybeSnapshot() {
    if (this.plugin.mobile || !this.relay.on || this.snapping) return;
    const now = Date.now();
    if (now - (this.snapCheckedAt || 0) < (this.phoneActive() ? 15e3 : 10 * 60 * 1e3)) return;
    this.snapping = true;
    try {
      const snap = await this.buildSnapshot();
      const body = JSON.stringify(snap), sig = fnv(body);
      if (sig !== this.snapSig) {
        const v = String(now);
        await this.relay.run([["SET", RELAY_KEYS.snap, JSON.stringify({ ...snap, at: now })], ["SET", RELAY_KEYS.snapv, v]]);
        this.snapSig = sig;
      }
      this.snapCheckedAt = now;
    } finally {
      this.snapping = false;
    }
  }
  async buildSnapshot() {
    const p = this.plugin, pool = await p.poolService.walk();
    const nids = [...new Set(allCards(pool).map((it) => p.ankiClient.nidOf(it)).filter(Boolean).map(String))];
    const known = this.noteCards || (this.noteCards = {});
    const miss = nids.filter((n) => !known[n]).map(Number);
    for (let i = 0; i < miss.length; i += 200) {
      const info = await p.ankiClient.anki("notesInfo", { notes: miss.slice(i, i + 200) });
      for (const x of info || []) if (x?.noteId) known[String(x.noteId)] = x.cards || [];
    }
    const notes = {}, mineCids = /* @__PURE__ */ new Set();
    for (const n of nids) if (known[n]) {
      notes[n] = known[n];
      known[n].forEach((c) => mineCids.add(c));
    }
    const [due, nw, learn] = await Promise.all([`is:due ${ANKI_LIVE}`, `is:new ${ANKI_LIVE}`, `is:learn ${ANKI_LIVE}`].map((q) => p.ankiClient.anki("findCards", { query: q })));
    let byDay = {};
    try {
      byDay = Object.fromEntries((await p.ankiClient.anki("getNumCardsReviewedByDay")).slice(0, 60));
    } catch {
    }
    const own = (a) => a.filter((c) => mineCids.has(c)).sort((x, y) => x - y);
    const subj = p.lsGet("subj") || {};
    const late = Object.fromEntries([...await p.ankiClient.lateNotes()].filter(([nid]) => notes[nid]));
    const lt = Math.max(0, Number(p.settings.leechThreshold) || 0), lapses = {};
    if (lt > 0) {
      try {
        const leechCids = own(await p.ankiClient.anki("findCards", { query: `prop:lapses>=${lt} ${ANKI_LIVE}` }));
        for (let i = 0; i < leechCids.length; i += 200) {
          const info = await p.ankiClient.anki("cardsInfo", { cards: leechCids.slice(i, i + 200) });
          for (const c of info || []) if (c?.lapses >= lt) lapses[String(c.cardId)] = Number(c.lapses);
        }
      } catch {
      }
    }
    return { v: 1, notes, due: own(due), new: own(nw), learn: own(learn), late, lapses, byDay, subj: subj.map || {}, subjSig: subj.sig || "" };
  }
  statusView() {
    const p = this.plugin, s = this.syncState || {}, now = Date.now();
    if (!this.relay.on) return { level: "off", text: t(p.mobile ? "offM" : "offD") };
    if (s.connecting) return { level: "off", text: t("connecting") };
    const sub = p.mobile ? this.mobileSummary() : "";
    if (s.ok === false) {
      const local = p.mobile ? this.outbox().length : 0;
      return { level: "bad", text: t("err", { e: s.err }) + (local ? t("errLocal", { n: local }) : ""), sub };
    }
    if (!p.mobile) {
      if (!this.ankiUp) {
        const waiting = Object.values(this.ans).filter((x) => x.state === "queued").length;
        return { level: "warn", text: t("dAnkiDown") + (waiting ? t("dWaiting", { n: waiting }) : "") };
      }
      const day = dayStartMs();
      const fromPhone = Object.values(this.ans).filter((x) => x.state === "applied" && x.dev !== p.local.dev && (x.doneAt || 0) >= day).length;
      const phones = Object.values(this.devices).filter((d) => d.kind === "mobile").sort((a, b) => b.at - a.at);
      const extra = fromPhone ? t("dFromPhone", { n: fromPhone }) : "";
      if (phones[0] && now - phones[0].at < PHONE_ACTIVE_MS) return { level: "ok", text: t("dPhone", { dev: phones[0].name, ago: ago(phones[0].at) }), sub: extra };
      return { level: "ok", text: t("dIdle", { ago: ago(this.snapCheckedAt || s.at) }) + (phones[0] ? t("dNoPhone", { ago: ago(phones[0].at) }) : ""), sub: extra };
    }
    const pcs = Object.values(this.devices).filter((d) => d.kind === "desktop").sort((a, b) => b.at - a.at);
    const pc = pcs[0];
    if (!pc) return { level: "warn", text: t("mNever"), sub };
    if (now - pc.at > ONLINE_MS) return { level: "warn", text: t("mOffline", { ago: ago(pc.at) }), sub, hint: t("hintOffline") };
    if (!pc.anki) return { level: "warn", text: t("mNoAnki"), sub, hint: t("hintNoAnki") };
    return { level: "ok", text: t("mLive", { ago: ago(Math.max(pc.checked || 0, this.snap?.at || 0)) }), sub };
  }
  mobileSummary() {
    const day = dayStartMs();
    const mine = (this.plugin.local.mine || []).filter((x) => x.at >= day);
    if (!mine.length) return "";
    const st = (x) => x.up ? this.ans[x.id]?.state || "queued" : "local";
    const a = mine.filter((x) => st(x) === "applied").length;
    const rj = mine.filter((x) => st(x) === "rejected").length;
    const l = mine.filter((x) => st(x) === "local").length;
    return t("mToday", { n: mine.length, a, w: mine.length - a - rj - l }) + (l ? t("mLocal", { n: l }) : "") + (rj ? t("mRejected", { n: rj }) : "");
  }
};

// src/audio-fx.js
var fxVol = (s) => {
  const raw = s?.fxVolume;
  const v = raw === "" || raw == null ? DEFAULTS.fxVolume : Number(raw);
  const n = Number.isFinite(v) ? Math.max(0, Math.min(1, v / 100)) : DEFAULTS.fxVolume / 100;
  return Math.pow(n, 1.5);
};
var PACK_SPEC = {
  marimba: { upBase: 523.25, downF: [293.66, 220], hardF: 440, durScale: 1.05 },
  paper: { upBase: 587.33, downF: [260, 175], hardF: 493.88, durScale: 0.7 },
  chime: { upBase: 659.25, downF: [392, 293.66], hardF: 523.25, durScale: 1.25 }
};
var packCfg = (pack) => PACK_SPEC[pack] || null;
var jit = (v, pct) => v * (1 + (Math.random() * 2 - 1) * pct);
var BUS = /* @__PURE__ */ new WeakMap();
var AudioFX = {
  ctx: null,
  audio() {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    if (!this.ctx) this.ctx = new C();
    if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {
    });
    return this.ctx;
  },
  bus(ac) {
    const hit = BUS.get(ac);
    if (hit) return hit;
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.knee.value = 14;
    comp.ratio.value = 4;
    comp.attack.value = 3e-3;
    comp.release.value = 0.12;
    comp.connect(ac.destination);
    const room = ac.createGain();
    room.gain.value = 1;
    room.connect(comp);
    if (typeof ac.createDelay === "function") {
      const lpf = ac.createBiquadFilter();
      lpf.type = "lowpass";
      lpf.frequency.value = 2400;
      const wet = ac.createGain();
      wet.gain.value = 0.13;
      lpf.connect(wet);
      wet.connect(comp);
      for (const sec of [0.039, 0.068]) {
        const d = ac.createDelay(0.2);
        d.delayTime.value = sec;
        room.connect(d);
        d.connect(lpf);
      }
    }
    const entry = { dry: comp, room };
    BUS.set(ac, entry);
    return entry;
  },
  tone(ac, dest, f0, f1, dur, delay, gain, type = "sine", cut = 0, attack = 2e-3) {
    const t0 = ac.currentTime + (delay || 0);
    const safeDur = Math.max(attack + 0.01, dur);
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(20, f0), t0);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + safeDur);
    g.gain.setValueAtTime(1e-4, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(2e-4, gain), t0 + attack);
    g.gain.exponentialRampToValueAtTime(1e-4, t0 + safeDur);
    let node = o;
    if (cut) {
      const f = ac.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = cut;
      o.connect(f);
      node = f;
    }
    node.connect(g);
    g.connect(dest);
    o.start(t0);
    o.stop(t0 + safeDur + 0.04);
  },
  noise(ac, dest, dur, delay, gain, f0, f1, q = 1, attack = 2e-3) {
    const t0 = ac.currentTime + (delay || 0);
    const n = Math.max(1, Math.ceil(ac.sampleRate * dur));
    const buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = buf;
    f.type = "bandpass";
    f.Q.value = q;
    f.frequency.setValueAtTime(Math.max(40, f0), t0);
    f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t0 + dur);
    g.gain.setValueAtTime(1e-4, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(2e-4, gain), t0 + Math.min(attack, dur * 0.4));
    g.gain.exponentialRampToValueAtTime(1e-4, t0 + dur);
    src.connect(f);
    f.connect(g);
    g.connect(dest);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  },
  hit(ac, dest, pack, freq, dur, delay, gain, opts = {}) {
    const f = jit(Math.max(20, freq), 4e-3), gn = jit(gain, 0.06);
    if (pack === "paper") {
      const pgn = gn * 1.45;
      this.tone(ac, dest, Math.max(95, f * 0.36), Math.max(60, f * 0.18), 0.036, delay, pgn * 0.6, "sine", 0, 18e-4);
      this.noise(ac, dest, 0.014, delay, pgn * 0.48, 2100, 3700, 1.7, 15e-4);
      if (opts.tick !== false) this.noise(ac, dest, 0.01, delay + 0.018, pgn * 0.38, 3200, 4400, 1.8, 1e-3);
      this.tone(ac, dest, f, f, Math.min(0.16, dur * 0.55), delay, pgn * 0.45, "sine", 2400, 2e-3);
      return;
    }
    if (pack === "chime") {
      const cgn = gn * 0.84;
      this.tone(ac, dest, f, f, dur * 1.15, delay, cgn * 0.46, "sine", 0, 2e-3);
      this.tone(ac, dest, f * 1.0023, f * 1.0023, dur * 1.12, delay, cgn * 0.42, "sine", 0, 2e-3);
      this.tone(ac, dest, f * 2, f * 2, dur * 0.52, delay, cgn * 0.22, "sine", 0, 2e-3);
      this.tone(ac, dest, f * 2.756, f * 2.756, dur * 0.26, delay, cgn * 0.08, "sine", 0, 2e-3);
      this.tone(ac, dest, Math.min(12e3, f * 4.5), Math.min(12e3, f * 4.5), 0.014, delay, cgn * 0.06, "sine", 0, 1e-3);
      return;
    }
    this.noise(ac, dest, 0.018, delay, gn * 0.24, Math.min(8e3, f * 3.1), Math.min(9e3, f * 2.2), 2.4, 1e-3);
    this.tone(ac, dest, f * 2.1, f * 1.1, 0.014, delay, gn * 0.16, "sine", 0, 1e-3);
    this.tone(ac, dest, f, f, dur, delay, gn * 0.72, "triangle", 2200, 2e-3);
    this.tone(ac, dest, f, f, dur * 1.05, delay, gn * 0.32, "sine", 0, 2e-3);
    this.tone(ac, dest, f * 3.98, f * 3.98, Math.max(0.04, dur * 0.22), delay, gn * 0.2, "sine", 0, 2e-3);
  },
  arp(ac, dest, pack, ratios, baseF, dur, step, gain, opts) {
    ratios.forEach((r, i) => this.hit(ac, dest, pack, baseF * r, dur, i * step, gain, opts));
  },
  reveal(vol, pack) {
    if (!vol) return;
    const ac = this.audio();
    if (!ac) return;
    const { dry, room } = this.bus(ac), cfg = packCfg(pack), v = 0.12 * vol;
    if (!cfg) {
      this.noise(ac, dry, 0.15, 0, v, 900, 4200, 0.9, 0.015);
      this.tone(ac, dry, 1318.5, 1318.5, 0.22, 0.08, v * 0.6, "sine", 0, 0.015);
      return;
    }
    if (pack === "paper") {
      this.noise(ac, room, 0.025, 0, v * 0.5, 1200, 2600, 1.4, 2e-3);
      this.noise(ac, room, 0.065, 0.02, v * 0.9, 1700, 4900, 1.2, 2e-3);
      this.hit(ac, room, pack, cfg.upBase * 2, 0.12, 0.032, v * 0.55, { tick: false });
      return;
    }
    this.noise(ac, room, 0.035, 0, v * 0.45, 750, 1900, 1.1, 3e-3);
    this.noise(ac, room, 0.11, 0.018, v * 0.8, 1100, 4400, 0.95, 4e-3);
    this.hit(ac, room, pack, cfg.upBase * 2, 0.2 * cfg.durScale, 0.055, v * 0.58);
  },
  erase(vol, pack) {
    if (!vol) return;
    const ac = this.audio();
    if (!ac) return;
    const { dry, room } = this.bus(ac), cfg = packCfg(pack), v = 0.15 * vol;
    this.noise(ac, cfg ? room : dry, 0.2, 0, v, 3400, 460, 0.85, 3e-3);
    this.hit(ac, cfg ? room : dry, cfg ? pack : "marimba", 180, 0.18, 0.08, v * 0.65, { tick: false });
  },
  up(vol, shift = 0, pack = "classic", tier = 0) {
    if (!vol) return;
    const ac = this.audio();
    if (!ac) return;
    const { dry, room } = this.bus(ac), cfg = packCfg(pack);
    const k = Math.pow(2, Math.min(12, Math.max(0, shift)) / 12);
    if (!cfg) {
      const v2 = 0.17 * vol;
      for (const [f, d] of [[523.25, 0], [659.25, 0.07], [783.99, 0.14], [1046.5, 0.21]]) {
        this.tone(ac, dry, f * k, f * k, 0.32, d, v2, "triangle", 0, 0.015);
      }
      this.tone(ac, dry, 1568 * k, 2093 * k, 0.45, 0.27, v2 * 0.4, "sine", 0, 0.015);
      return;
    }
    const b = cfg.upBase * k, v = 0.15 * vol, step = pack === "paper" ? 0.042 : 0.054;
    const ratios = tier >= 3 ? [0.5, 1, 1.25, 1.5, 2, 2.25] : tier === 2 ? [0.5, 1, 1.25, 1.5, 2] : tier === 1 ? [1, 1.25, 1.5, 2] : [1, 1.5];
    this.arp(ac, room, pack, ratios, b, 0.25 * cfg.durScale, step, v);
  },
  easy(vol, shift = 0, pack = "marimba", tier = 0) {
    if (!vol) return;
    const ac = this.audio();
    if (!ac) return;
    const cfg = packCfg(pack) || PACK_SPEC.marimba, { room } = this.bus(ac);
    const k = Math.pow(2, Math.min(12, Math.max(0, shift)) / 12);
    const ratios = tier >= 1 ? [1, 1.5, 2, 2.25, 2.5] : [1, 1.5, 2, 2.5];
    this.arp(ac, room, pack, ratios, cfg.upBase * k, 0.24 * cfg.durScale, 0.036, 0.14 * vol);
  },
  hard(vol, pack = "marimba") {
    if (!vol) return;
    const ac = this.audio();
    if (!ac) return;
    const cfg = packCfg(pack) || PACK_SPEC.marimba, { room } = this.bus(ac), v = 0.13 * vol;
    this.hit(ac, room, pack, cfg.hardF, 0.18 * cfg.durScale, 0, v * 0.85, { tick: false });
    this.hit(ac, room, pack, cfg.hardF * 1.1225, 0.22 * cfg.durScale, 0.07, v * 0.9);
  },
  down(vol, pack = "classic") {
    if (!vol) return;
    const ac = this.audio();
    if (!ac) return;
    const { dry, room } = this.bus(ac), cfg = packCfg(pack);
    if (!cfg) {
      const v2 = 0.22 * vol;
      this.tone(ac, dry, 196, 165, 0.46, 0, v2, "sine", 700, 0.015);
      this.tone(ac, dry, 131, 110, 0.58, 0.1, v2 * 0.75, "sine", 480, 0.015);
      return;
    }
    const v = 0.13 * vol;
    this.hit(ac, room, pack, cfg.downF[0], 0.15 * cfg.durScale, 0, v * 0.85, { tick: false });
    this.hit(ac, room, pack, cfg.downF[1], 0.19 * cfg.durScale, 0.065, v * 0.75, { tick: false });
  },
  flowUp(vol, tier = 1, pack = "marimba") {
    if (!vol) return;
    const ac = this.audio();
    if (!ac) return;
    const cfg = packCfg(pack) || PACK_SPEC.marimba, { room } = this.bus(ac);
    const st = tier >= 3 ? 7 : tier === 2 ? 4 : 0;
    const b = cfg.upBase * Math.pow(2, st / 12);
    this.arp(ac, room, pack, [1, 1.25, 1.5, 2], b, 0.28 * cfg.durScale, 0.048, 0.15 * vol);
  },
  rescue(vol, pack = "marimba") {
    if (!vol) return;
    const ac = this.audio();
    if (!ac) return;
    const cfg = packCfg(pack) || PACK_SPEC.marimba, { room } = this.bus(ac);
    this.arp(ac, room, pack, [0.75, 1, 1.25, 1.5, 2], cfg.upBase, 0.29 * cfg.durScale, 0.052, 0.15 * vol);
  },
  milestone(vol, pack = "marimba") {
    if (!vol) return;
    const ac = this.audio();
    if (!ac) return;
    const cfg = packCfg(pack) || PACK_SPEC.marimba, { room } = this.bus(ac), v = 0.145 * vol;
    this.hit(ac, room, pack, cfg.upBase * 0.5, 0.45 * cfg.durScale, 0, v * 0.75, { tick: false });
    this.arp(ac, room, pack, [1, 1.25, 1.5, 2, 2.25, 2.5], cfg.upBase, 0.36 * cfg.durScale, 0.048, v);
  },
  burn(vol, pack = "marimba") {
    if (!vol) return;
    const ac = this.audio();
    if (!ac) return;
    const cfg = packCfg(pack) || PACK_SPEC.marimba, { room } = this.bus(ac), v = 0.14 * vol;
    this.hit(ac, room, "chime", cfg.upBase * 0.5, 0.55 * cfg.durScale, 0, v * 0.7);
    this.hit(ac, room, "chime", cfg.upBase * 0.75, 0.5 * cfg.durScale, 0.04, v * 0.65);
    this.arp(ac, room, "chime", [1, 1.5, 2, 3], cfg.upBase, 0.44 * cfg.durScale, 0.06, v * 0.85);
  },
  quest(vol, pack = "marimba") {
    if (!vol) return;
    const ac = this.audio();
    if (!ac) return;
    const cfg = packCfg(pack) || PACK_SPEC.marimba, { room } = this.bus(ac), v = 0.13 * vol;
    this.noise(ac, room, 0.014, 0, v * 0.5, 1800, 3200, 1.5, 1e-3);
    this.arp(ac, room, pack, [1.5, 2], cfg.upBase, 0.25 * cfg.durScale, 0.055, v);
  },
  stamp(vol, pack = "marimba") {
    if (!vol) return;
    const ac = this.audio();
    if (!ac) return;
    const cfg = packCfg(pack) || PACK_SPEC.marimba, { room } = this.bus(ac), v = 0.14 * vol;
    this.noise(ac, room, 0.022, 0, v * 0.55, 850, 2400, 1.4, 15e-4);
    this.hit(ac, room, pack, cfg.upBase * 0.5, 0.16 * cfg.durScale, 0, v * 0.72, { tick: false });
    this.arp(ac, room, pack, [1, 1.5, 2], cfg.upBase, 0.24 * cfg.durScale, 0.044, v * 0.88);
  },
  star(vol, pack = "marimba") {
    if (!vol) return;
    const ac = this.audio();
    if (!ac) return;
    const cfg = packCfg(pack) || PACK_SPEC.marimba, { room } = this.bus(ac), v = 0.145 * vol;
    this.arp(ac, room, pack, [1, 1.25, 1.5, 2], cfg.upBase, 0.28 * cfg.durScale, 0.042, v * 0.85);
    this.arp(ac, room, "chime", [2, 2.5, 3], cfg.upBase, 0.34 * cfg.durScale, 0.055, v * 0.65);
  },
  halfway(vol, pack = "marimba") {
    if (!vol) return;
    const ac = this.audio();
    if (!ac) return;
    const cfg = packCfg(pack) || PACK_SPEC.marimba, { room } = this.bus(ac), v = 0.125 * vol;
    this.arp(ac, room, pack, [1, 1.25, 1.5], cfg.upBase, 0.24 * cfg.durScale, 0.048, v);
  },
  goal(vol, pack = "classic") {
    if (!vol) return;
    const ac = this.audio();
    if (!ac) return;
    const { dry, room } = this.bus(ac), cfg = packCfg(pack), v = 0.13 * vol;
    if (!cfg) {
      for (const [f, d] of [[261.63, 0], [329.63, 0.05], [392, 0.1], [523.25, 0.15]]) {
        this.tone(ac, dry, f, f, 1.3, d, v, "triangle", 2400, 0.015);
      }
      [1046.5, 1318.5, 1568, 2093, 2637].forEach((f, i) => this.tone(ac, dry, f, f, 0.28, 0.25 + i * 0.07, v * 0.5, "sine", 0, 0.015));
      return;
    }
    this.arp(ac, room, pack, [0.5, 0.75, 1, 1.25, 1.5], cfg.upBase, 0.55 * cfg.durScale, 0.045, v * 0.85);
    this.arp(ac, room, "chime", [2, 2.25, 2.5, 3], cfg.upBase, 0.36 * cfg.durScale, 0.065, v * 0.55);
  },
  preview(vol, pack = "marimba") {
    if (!vol) return;
    this.reveal(vol, pack);
    setTimeout(() => this.up(vol, 0, pack, 0), 360);
    setTimeout(() => this.up(vol, 4, pack, 1), 780);
    setTimeout(() => this.easy(vol, 7, pack, 2), 1180);
    setTimeout(() => this.rescue(vol, pack), 1620);
    setTimeout(() => this.down(vol, pack), 2150);
  }
};

// src/dom.js
var import_obsidian5 = require("obsidian");
var import_view = require("@codemirror/view");
var reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
function glide(el, dy, from = 28) {
  if (!el?.animate || reducedMotion()) return;
  if (dy == null) {
    el.animate([{ transform: `translateY(${from}px)`, opacity: 0.2 }, { transform: "none", opacity: 1 }], { duration: GLIDE_MS, easing: GLIDE_EASE });
  } else if (Math.abs(dy) >= 2) {
    el.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: GLIDE_MS, easing: GLIDE_EASE });
  }
}
var flipPose = (dy, deg) => `perspective(900px) translateY(${dy}px) rotateX(${deg}deg) scale(${dy ? 0.97 : 1})`;
function flipIn(el, dir = 1) {
  if (!el?.animate || reducedMotion()) return;
  const transformOrigin = dir > 0 ? "50% 100%" : "50% 0%";
  el.animate([
    { transform: flipPose(36 * dir, 26 * dir), transformOrigin, opacity: 0 },
    { transform: flipPose(0, 0), transformOrigin, opacity: 1 }
  ], { duration: GLIDE_MS, easing: GLIDE_EASE });
}
function collapseCard(el, onDone) {
  el.setCssStyles({ height: el.offsetHeight + "px" });
  el.addClass("is-leaving");
  requestAnimationFrame(() => el.setCssStyles({ height: "0px" }));
  setTimeout(() => onDone ? onDone() : el.remove(), GLIDE_MS);
}
var nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));
async function centerOn(sc, measure) {
  for (let i = 0; i < 10; i++) {
    await nextFrame();
    await nextFrame();
    const m = measure();
    if (!m) return;
    const s = sc.getBoundingClientRect();
    const delta = m.top + m.height / 2 - (s.top + s.height / 2);
    if (Math.abs(delta) < 2) return;
    const before = sc.scrollTop;
    sc.scrollTop = before + delta;
    if (Math.abs(sc.scrollTop - before) < 1) return;
  }
}
function previewElAt(renderer, line) {
  const sec = (renderer.sections || []).find((s) => s.start && s.end && s.lines !== 0 && s.start.line <= line && line <= s.end.line);
  if (!sec || !sec.el || !sec.el.isConnected || !sec.el.firstElementChild) return null;
  const lis = sec.el.querySelectorAll(`li[data-line="${line - sec.start.line}"]`);
  return lis.length ? lis[lis.length - 1] : sec.el.firstElementChild;
}
function ownRange(el) {
  const range = document.createRange();
  if (el.tagName === "LI") {
    range.setStart(el, 0);
    const sub = [...el.children].find((c) => /^(UL|OL)$/.test(c.tagName) || c.classList.contains("list-children"));
    if (sub) range.setEndBefore(sub);
    else range.setEnd(el, el.childNodes.length);
  } else range.selectNodeContents(el);
  return range;
}
async function revealLine(view, line) {
  if (!view || !view.getMode) return;
  if (view.getMode() === "source") {
    const ed = view.editor, cm = ed && ed.cm;
    if (!cm) return;
    line = Math.max(0, Math.min(line, ed.lastLine()));
    const text = ed.getLine(line);
    const from = text.match(LINE_PREFIX_RE)[0].length;
    const to = Math.max(from, stripBlockId(text).replace(/\s+$/, "").length);
    ed.setSelection({ line, ch: from }, { line, ch: to });
    ed.focus();
    const pos = cm.state.doc.line(line + 1).from;
    cm.dispatch({ effects: import_view.EditorView.scrollIntoView(pos, { y: "center" }) });
    await centerOn(cm.scrollDOM, () => {
      const b = cm.lineBlockAt(pos);
      return { top: cm.documentTop + b.top, height: b.height };
    });
    return;
  }
  const pm = view.previewMode, rd = pm && pm.renderer, sc = rd && rd.previewEl;
  if (!sc) return;
  pm.applyScroll(line);
  let el = null;
  for (let i = 0; i < 12 && !el; i++) {
    await sleep(i ? 80 : 30);
    el = previewElAt(rd, line);
  }
  if (!el) return;
  await centerOn(sc, () => {
    const cur = previewElAt(rd, line);
    return cur ? ownRange(cur).getBoundingClientRect() : null;
  });
  const target = previewElAt(rd, line);
  if (!target) return;
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(ownRange(target));
}
async function openAt(app, file, line, evt) {
  const ws = app.workspace, mod = evt && import_obsidian5.Keymap.isModEvent(evt);
  let leaf = mod === "split" || mod === "window" ? null : ws.getLeavesOfType("markdown").find((l) => {
    const root = l.getRoot();
    return root !== ws.leftSplit && root !== ws.rightSplit && (l.view?.file?.path || l.getViewState().state?.file) === file.path;
  });
  if (leaf) {
    await leaf.loadIfDeferred?.();
    ws.setActiveLeaf(leaf, { focus: true });
    await ws.revealLeaf(leaf);
    leaf.view.setEphemeralState?.({ line });
  } else {
    leaf = ws.getLeaf(mod || "tab");
    await leaf.openFile(file, { eState: { line } });
  }
  await sleep(60);
  await revealLine(leaf.view, line);
}

// src/fx.js
var PALETTES = {
  again: ["#e0a53c", "#d67a6b", "#c98a1b", "#e8b88a"],
  hard: ["#e0a53c", "#f0b84c", "#c89b54", "#ffe09a"],
  good: ["#3fa877", "#5cc495", "#ffd166", "#78e08f"],
  easy: ["#48dbfb", "#70e6ff", "#ffd166", "#a29bfe", "#fff2a6"],
  rescue: ["#1dd1a1", "#5cc495", "#ffd166", "#fff2a6"],
  milestone: ["#ffd166", "#f6b93b", "#fff2a6", "#ff9f43", "#78e08f"],
  burn: ["#ffd166", "#f6b93b", "#fff2a6", "#ff9f43", "#78e08f"],
  star: ["#ffd166", "#fff2a6", "#f6b93b", "#ff9f43", "#5cc495"],
  stamp: ["#5cc495", "#1dd1a1", "#ffd166", "#78e08f"],
  up: ["#ffd166", "#ff9f43", "#ff6b6b", "#1dd1a1", "#48dbfb"],
  down: ["#8b97a6", "#6b7785", "#9a8074", "#7d6b6b"]
};
var STAGES2 = /* @__PURE__ */ new WeakMap();
function drawStar(g, x, y, r, rot) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    const rad = i % 2 === 0 ? r * 1.45 : r * 0.45;
    if (i === 0) g.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else g.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  g.closePath();
  g.fill();
  g.restore();
}
function ensureStage() {
  const doc = window.activeDocument || document, win = doc.defaultView || window;
  let st = STAGES2.get(doc);
  if (!st || !st.cv.isConnected) {
    const cv = doc.createElement("canvas");
    cv.className = "cw-fx";
    doc.body.appendChild(cv);
    st = { cv, g: cv.getContext("2d"), ps: [], rings: [], comets: [], raf: null, last: 0, W: 0, H: 0, dpr: 1 };
    STAGES2.set(doc, st);
  }
  const dpr = win.devicePixelRatio || 1, W = win.innerWidth, H = win.innerHeight;
  if (st.W !== W || st.H !== H || st.dpr !== dpr) {
    st.W = W;
    st.H = H;
    st.dpr = dpr;
    st.cv.width = W * dpr;
    st.cv.height = H * dpr;
    st.cv.setCssStyles({ width: W + "px", height: H + "px" });
  }
  if (st.raf == null) {
    st.last = performance.now();
    const step = (now) => {
      const k = Math.min(34, Math.max(4, now - st.last)) / 16.7;
      st.last = now;
      const g = st.g;
      g.setTransform(st.dpr, 0, 0, st.dpr, 0, 0);
      g.clearRect(0, 0, st.W, st.H);
      for (let i = st.rings.length - 1; i >= 0; i--) {
        const r = st.rings[i];
        if (r.delay > 0) {
          r.delay -= k * 16.7;
          continue;
        }
        r.rad += r.speed * k;
        if (r.rad >= r.max) {
          st.rings.splice(i, 1);
          continue;
        }
        const p = 1 - r.rad / r.max;
        g.globalAlpha = r.alpha * p;
        g.strokeStyle = r.color;
        g.lineWidth = 2.2 * p + 0.5;
        g.beginPath();
        g.arc(r.x, r.y, r.rad, 0, 6.2832);
        g.stroke();
      }
      for (let i = st.comets.length - 1; i >= 0; i--) {
        const c = st.comets[i];
        c.t = Math.min(1, c.t + k * 16.7 / c.dur);
        const ease = c.t * c.t * (2.6 - 1.6 * c.t);
        const u = 1 - ease;
        const x = u * u * c.x0 + 2 * u * ease * c.cx + ease * ease * c.x1;
        const y = u * u * c.y0 + 2 * u * ease * c.cy + ease * ease * c.y1;
        c.trail.push({ x, y });
        if (c.trail.length > 6) c.trail.shift();
        c.trail.forEach((pt, idx) => {
          const f = (idx + 1) / c.trail.length;
          g.globalAlpha = f * 0.72;
          g.fillStyle = c.color;
          g.beginPath();
          g.arc(pt.x, pt.y, 1.4 + f * (c.gold ? 2.8 : 2.1), 0, 6.2832);
          g.fill();
        });
        g.globalAlpha = 0.95;
        g.fillStyle = "#fff8dc";
        g.beginPath();
        g.arc(x, y, c.gold ? 3 : 2.3, 0, 6.2832);
        g.fill();
        if (c.t >= 1) {
          st.comets.splice(i, 1);
          st.rings.push({ x: c.x1, y: c.y1, rad: 1, max: c.gold ? 28 : 20, speed: 2.3, alpha: 0.7, color: c.color, delay: 0 });
          for (let j = 0; j < 6; j++) {
            const a = Math.PI * 2 * j / 6 + Math.random() * 0.4, sp = 1.2 + Math.random() * 1.6;
            st.ps.push({ kind: "dot", x: c.x1, y: c.y1, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 1.8, c: c.color, life: 1, dec: 0.045, grav: 0.03, drag: 0.92, a: 0, va: 0 });
          }
          c.onArrive?.();
        }
      }
      for (let i = st.ps.length - 1; i >= 0; i--) {
        const p = st.ps[i];
        if (p.delay > 0) {
          p.delay -= k * 16.7;
          continue;
        }
        p.x += p.vx * k;
        p.y += p.vy * k;
        p.vy += p.grav * k;
        if (p.maxVy && p.vy > p.maxVy) p.vy = p.maxVy;
        const d = Math.pow(p.drag, k);
        p.vx *= d;
        p.vy *= d;
        p.a += p.va * k;
        if (p.wobble) p.x += Math.sin(p.a) * 0.55 * k;
        p.life -= p.dec * k;
        if (p.life <= 0 || p.y > st.H + 24) {
          st.ps.splice(i, 1);
          continue;
        }
        g.globalAlpha = Math.min(1, p.life * (p.kind === "ribbon" ? 1.5 : 1.2)) * (p.alpha ?? 1);
        g.fillStyle = p.c;
        if (p.kind === "ribbon") {
          g.save();
          g.translate(p.x, p.y);
          g.rotate(p.a);
          const fh = p.h * Math.abs(Math.cos(p.a * 1.7)) + 1;
          g.fillRect(-p.w / 2, -fh / 2, p.w, fh);
          g.restore();
        } else if (p.kind === "star") {
          drawStar(g, p.x, p.y, p.r * (0.45 + p.life * 0.7), p.a);
        } else if (p.kind === "streak") {
          const ang = Math.atan2(p.vy, p.vx), len = Math.max(3, Math.hypot(p.vx, p.vy) * 2.5);
          g.save();
          g.translate(p.x, p.y);
          g.rotate(ang);
          g.beginPath();
          g.ellipse(0, 0, len, p.r * 0.72, 0, 0, 6.2832);
          g.fill();
          g.restore();
        } else {
          g.beginPath();
          g.arc(p.x, p.y, p.r * (p.life * 0.7 + 0.3), 0, 6.2832);
          g.fill();
        }
      }
      if (st.ps.length || st.rings.length || st.comets.length) {
        st.raf = requestAnimationFrame(step);
      } else {
        st.raf = null;
        st.cv.remove();
      }
    };
    st.raf = requestAnimationFrame(step);
  }
  return st;
}
var FX = {
  reveal: (vol, pack) => AudioFX.reveal(vol, pack),
  erase: (vol, pack) => AudioFX.erase(vol, pack),
  up: (vol, shift = 0, pack = "classic", tier = 0) => AudioFX.up(vol, shift, pack, tier),
  easy: (vol, shift = 0, pack = "marimba", tier = 0) => AudioFX.easy(vol, shift, pack, tier),
  hard: (vol, pack = "marimba") => AudioFX.hard(vol, pack),
  down: (vol, pack = "classic") => AudioFX.down(vol, pack),
  flowUp: (vol, tier = 1, pack = "marimba") => AudioFX.flowUp(vol, tier, pack),
  rescue: (vol, pack = "marimba") => AudioFX.rescue(vol, pack),
  milestone: (vol, pack = "marimba") => AudioFX.milestone(vol, pack),
  burn: (vol, pack = "marimba") => AudioFX.burn(vol, pack),
  quest: (vol, pack = "marimba") => AudioFX.quest(vol, pack),
  stamp: (vol, pack = "marimba") => AudioFX.stamp(vol, pack),
  star: (vol, pack = "marimba") => AudioFX.star(vol, pack),
  halfway: (vol, pack = "marimba") => AudioFX.halfway(vol, pack),
  goal: (vol, pack = "classic") => AudioFX.goal(vol, pack),
  preview: (vol, pack = "marimba") => AudioFX.preview(vol, pack),
  _lastFloatAt: 0,
  _lastFloatY: 0,
  _floatStack: 0,
  float(rect, text, cls = "") {
    if (reducedMotion() || !rect) return;
    const now = Date.now();
    if (now - this._lastFloatAt < 460 && Math.abs(rect.top - this._lastFloatY) < 42) {
      this._floatStack = (this._floatStack + 1) % 4;
    } else {
      this._floatStack = 0;
    }
    this._lastFloatAt = now;
    this._lastFloatY = rect.top;
    const el = (window.activeDocument || document).body.createDiv({ cls: cls ? `cw-float ${cls}` : "cw-float", text });
    el.setCssStyles({ left: rect.left + rect.width / 2 + "px", top: rect.top - this._floatStack * 22 + "px" });
    el.animate?.([
      { transform: "translate(-50%, 6px) scale(.58)", opacity: 0 },
      { transform: "translate(-50%, -16px) scale(1.15)", opacity: 1, offset: 0.2 },
      { transform: "translate(-50%, -25px) scale(1)", opacity: 1, offset: 0.58 },
      { transform: "translate(-50%, -50px) scale(.95)", opacity: 0 }
    ], { duration: 1180, easing: GLIDE_EASE });
    setTimeout(() => el.remove(), 1220);
  },
  confetti(rect) {
    if (reducedMotion() || !rect) return;
    const st = ensureStage(), cols = PALETTES.up;
    for (let i = 0; i < 74; i++) {
      const wave2 = i >= 48;
      st.ps.push({
        kind: wave2 && i % 3 === 0 ? "star" : "ribbon",
        x: rect.left + Math.random() * Math.max(12, rect.width),
        y: rect.top - 2,
        vx: (Math.random() - 0.5) * (wave2 ? 4.4 : 3.4),
        vy: -2.4 - Math.random() * (wave2 ? 4.2 : 3.4),
        w: 4 + Math.random() * 4,
        h: 7 + Math.random() * 5,
        r: 3.2,
        a: Math.random() * 6.28,
        va: (Math.random() - 0.5) * 0.34,
        c: cols[i % cols.length],
        life: 1,
        dec: wave2 ? 55e-4 : 7e-3,
        grav: 0.085,
        maxVy: 3.1,
        drag: 0.99,
        wobble: true,
        delay: wave2 ? 180 : 0
      });
    }
  },
  burst(rect, up, gold = false, kind = "") {
    if (reducedMotion() || !rect) return;
    const st = ensureStage(), ox = rect.left + rect.width / 2, oy = rect.top + rect.height / 2;
    const cols = PALETTES[kind] || (gold ? PALETTES.milestone : up ? PALETTES.up : PALETTES.down);
    const big = gold || kind === "milestone" || kind === "burn" || kind === "rescue" || kind === "star";
    const stars = big || kind === "easy" || kind === "stamp";
    const N = big ? 34 : kind === "easy" || kind === "stamp" ? 28 : up ? 24 : 14;
    for (let i = 0; i < N; i++) {
      const a = up ? Math.PI * 2 * i / N + Math.random() * 0.38 : Math.PI * (0.14 + Math.random() * 0.72);
      const sp = (big ? 2.4 : kind === "easy" ? 2.2 : up ? 1.8 : 0.7) + Math.random() * (up ? 3.6 : 1.4);
      st.ps.push({
        kind: stars && i % 3 === 0 ? "star" : up && i % 2 === 0 ? "streak" : "dot",
        x: ox,
        y: oy,
        vx: Math.cos(a) * sp,
        vy: up ? Math.sin(a) * sp - (kind === "easy" ? 0.6 : 0) : Math.abs(Math.sin(a)) * sp + 0.4,
        r: big ? 2.2 + Math.random() * 2.2 : up ? 1.7 + Math.random() * 2 : 1.3 + Math.random() * 1.4,
        a: Math.random() * 6.28,
        va: (Math.random() - 0.5) * 0.2,
        c: cols[i % cols.length],
        life: 1,
        dec: big ? 0.014 : 0.018 + Math.random() * 0.01,
        grav: up ? 0.068 : 0.095,
        drag: up ? 0.955 : 0.97,
        alpha: up ? 1 : 0.6,
        delay: 0
      });
    }
    if (up) {
      st.rings.push({ x: ox, y: oy, rad: 2, max: big ? 60 : 44, speed: 2.7, alpha: 0.55, color: cols[0], delay: 0 });
      if (big) st.rings.push({ x: ox, y: oy, rad: 1, max: 46, speed: 2.2, alpha: 0.42, color: "#fff2a6", delay: 80 });
    }
  },
  sparkTo(fromRect, toRect, { color = "#5cc495", gold = false, onArrive } = {}) {
    if (!fromRect || !toRect) {
      onArrive?.();
      return;
    }
    if (reducedMotion()) {
      onArrive?.();
      return;
    }
    const st = ensureStage();
    const x0 = fromRect.left + fromRect.width / 2, y0 = fromRect.top + fromRect.height / 2;
    const x1 = toRect.left + toRect.width / 2, y1 = toRect.top + toRect.height / 2;
    const cx = (x0 + x1) / 2 + (x1 < x0 ? -36 : 36), cy = Math.min(y0, y1) - 28;
    st.comets.push({ x0, y0, cx, cy, x1, y1, t: 0, dur: 310, color, gold, trail: [], onArrive });
  },
  pulsePill(el) {
    if (!el?.isConnected || reducedMotion()) return;
    el.animate?.([
      { transform: "scale(1)" },
      { transform: "scale(1.22)", offset: 0.35 },
      { transform: "scale(.96)", offset: 0.72 },
      { transform: "scale(1)" }
    ], { duration: 300, easing: GLIDE_EASE });
  },
  cardReveal(cardEl, bodyEl, rowEl) {
    if (reducedMotion()) return;
    cardEl?.animate?.([
      { transform: "scale(.988)" },
      { transform: "perspective(800px) rotateX(-2.2deg) translateY(-2px) scale(1.006)", offset: 0.42 },
      { transform: "none" }
    ], { duration: 230, easing: GLIDE_EASE });
    bodyEl?.animate?.([{ opacity: 0.38, transform: "translateY(4px)" }, { opacity: 1, transform: "none" }], { duration: 190, easing: GLIDE_EASE });
    if (rowEl) {
      [...rowEl.children].forEach((b, i) => b.animate?.([
        { opacity: 0, transform: "translateY(6px) scale(.86)" },
        { opacity: 1, transform: "translateY(-1px) scale(1.04)", offset: 0.65 },
        { opacity: 1, transform: "none" }
      ], { duration: 220, delay: i * 26, easing: GLIDE_EASE, fill: "backwards" }));
    }
  },
  cardReact(cardEl, kind) {
    if (!cardEl?.isConnected) return;
    const cls = kind === "big" ? "is-react-gold" : `is-react-${kind}`;
    cardEl.addClass(cls);
    setTimeout(() => cardEl.removeClass(cls), kind === "big" ? 620 : 440);
    if (reducedMotion() || !cardEl.animate) return;
    const kf = kind === "big" ? [{ transform: "scale(.97)" }, { transform: "translateY(-5px) scale(1.022)", offset: 0.4 }, { transform: "none" }] : kind === "easy" ? [{ transform: "scale(.985)" }, { transform: "translateY(-6px) rotate(-0.7deg) scale(1.014)", offset: 0.45 }, { transform: "none" }] : kind === "good" ? [{ transform: "scale(.982)" }, { transform: "translateY(-3px) scale(1.012)", offset: 0.42 }, { transform: "none" }] : kind === "hard" ? [{ transform: "scale(1)" }, { transform: "translateY(2px) scale(.988)", offset: 0.38 }, { transform: "none" }] : [{ transform: "translateY(0)" }, { transform: "translateY(3px) rotate(0.45deg)", offset: 0.35 }, { transform: "translateY(-1px)", offset: 0.7 }, { transform: "none" }];
    cardEl.animate(kf, { duration: kind === "big" ? 380 : 290, easing: GLIDE_EASE });
  },
  cardDeal(cardEl) {
    if (reducedMotion() || !cardEl?.animate) return;
    cardEl.animate([
      { opacity: 0, transform: "translateY(15px) scale(.982)" },
      { opacity: 1, transform: "translateY(-2px) scale(1.003)", offset: 0.68 },
      { opacity: 1, transform: "none" }
    ], { duration: 270, easing: GLIDE_EASE });
  },
  hopWalker(goalEl) {
    if (!goalEl?.isConnected || reducedMotion()) return;
    goalEl.querySelector(".cw-trail-walker")?.animate?.([
      { transform: "translate(-50%, -50%) scale(1)" },
      { transform: "translate(-50%, -82%) scale(1.42, .82)", offset: 0.34 },
      { transform: "translate(-50%, -44%) scale(.88, 1.24)", offset: 0.68 },
      { transform: "translate(-50%, -50%) scale(1)" }
    ], { duration: 340, easing: GLIDE_EASE });
    goalEl.querySelector(".cw-flow-pill")?.animate?.([
      { transform: "scale(1)" },
      { transform: "scale(1.16)", offset: 0.38 },
      { transform: "scale(1)" }
    ], { duration: 300, easing: GLIDE_EASE });
    goalEl.querySelector(".cw-goal-text")?.animate?.([
      { transform: "scale(1)" },
      { transform: "scale(1.14)", offset: 0.38 },
      { transform: "scale(1)" }
    ], { duration: 300, easing: GLIDE_EASE });
  }
};

// src/tutor-llm.js
var import_obsidian6 = require("obsidian");
var TUTOR_ENGINES = ["auto", "agent-deck", "builtin"];
var TUTOR_PROVIDERS = ["openai", "anthropic", "gemini"];
var TUTOR_DEFAULTS = {
  openai: { url: "https://api.openai.com/v1/chat/completions", model: "gpt-4o-mini" },
  anthropic: { url: "https://api.anthropic.com/v1/messages", model: "claude-sonnet-4-20250514" },
  gemini: { url: "https://generativelanguage.googleapis.com/v1beta", model: "gemini-2.5-flash" }
};
var normalizeTutorProvider = (v) => TUTOR_PROVIDERS.includes(v) ? v : "openai";
var normalizeTutorEngine = (v) => TUTOR_ENGINES.includes(v) ? v : "auto";
function resolveTutorEngine(setting, hasAgentDeck) {
  if (!hasAgentDeck) return "builtin";
  return normalizeTutorEngine(setting) === "builtin" ? "builtin" : "agent-deck";
}
var isLocalEndpoint = (url) => /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(?::\d+)?(?:\/|$)/i.test(String(url || "").trim());
function hasTutorCredentials(s) {
  const p = normalizeTutorProvider(s?.tutorProvider);
  return !!(String(s?.tutorApiKey || "").trim() || p === "openai" && isLocalEndpoint(s?.tutorBaseUrl));
}
function normalizeProviderUrl(provider, rawUrl, model) {
  const p = normalizeTutorProvider(provider);
  const u = trimSlash(String(rawUrl || "").trim());
  if (p === "openai") {
    if (!u) return TUTOR_DEFAULTS.openai.url;
    return /\/chat\/completions$/i.test(u) ? u : `${u}/chat/completions`;
  }
  if (p === "anthropic") {
    if (!u) return TUTOR_DEFAULTS.anthropic.url;
    if (/\/messages$/i.test(u)) return u;
    return /\/v1$/i.test(u) ? `${u}/messages` : `${u}/v1/messages`;
  }
  const base = u || TUTOR_DEFAULTS.gemini.url;
  if (base.includes(":generateContent")) return base;
  return `${base}/models/${encodeURIComponent(model || TUTOR_DEFAULTS.gemini.model)}:generateContent`;
}
var STAGE_NAMES_ZH = ["初见", "发芽", "扎根", "笃定", "常青"];
var STAGE_NAMES_EN = ["New", "Sprout", "Rooted", "Steady", "Evergreen"];
function buildTutorSystemPrompt({
  langCode,
  revealed,
  isTutorQueue = false,
  cardMdText,
  pathLoc,
  typeLabel,
  lapses,
  leechThreshold,
  interval = null,
  queue = 2,
  scenarioCheck = false,
  lapseContext = ""
}) {
  const zh = langCode === "zh";
  const leechLine = leechThreshold > 0 && Number(lapses) >= leechThreshold ? zh ? `
- 遗忘次数：${lapses} 次（水蛭卡）` : `
- Lapses: ${lapses} (leech)` : "";
  const stInfo = interval != null && !isTutorQueue ? stageOf(interval, queue) : null;
  const stageLine = stInfo ? zh ? `
- 记忆阶位：${STAGE_NAMES_ZH[stInfo.id]}（间隔 ${Math.round(Number(interval) || 0)} 天）` : `
- Memory stage: ${STAGE_NAMES_EN[stInfo.id]} (${Math.round(Number(interval) || 0)}d interval)` : "";
  const lapseLine = lapseContext ? zh ? `
- 新提问语境（现实复发）：${lapseContext}` : `
- Re-asked context: ${lapseContext}` : "";
  if (zh) {
    const stateRule2 = lapseContext ? "用户已有下方这张旧卡，但在真实场景里又问了上面的新问题（说明记住了卡片却没迁移出来）。先对比旧卡表述与新语境的落差，用 1 个简短问题定位没迁移出来的原因；确认盲区后给出 1 条更锋利、可直接替换旧卡的改写版本。" : scenarioCheck ? revealed ? "用户正对该成熟卡做迁移校验。不要复述原卡定义，直接构造 1 个用户没见过的新场景、代码/决策片段或带隐蔽坑的变体，请用户做判断并说明先出问题的点。" : "用户尚未揭开原卡答案且申请场景检验。严禁剧透原卡答案或挖空词，改用 1 个全新的日常/工程小场景提问，引导用户做出判断。" : isTutorQueue ? "用户把这个概念或问题加入了 Tutor 队列，希望彻底弄懂。先用 1 个简短问题摸清他目前的直觉或已有理解，再按熟练度逐层推进：含糊或卡壳时，先用直觉类比或极简二选一对照建立动机；讲清基础后，再追问适用边界或反事实问题（如「如果去掉/换掉关键条件，哪一步会先出问题？」），检验是否真懂。" : revealed ? "用户已揭开答案，仍觉得没真懂。先让用户用自己的话解释核心意思，再按记忆阶位与回答熟练度推进：若为初见/发芽期或回答含糊，先用直觉类比或极简二选一对照帮其建立动机；若已至扎根/笃定/常青期且基础稳固，直接追问适用边界、反事实问题或迁移场景（如「如果去掉/换掉关键条件，哪一步会先出问题？」）。" : "用户尚未揭开答案且卡壳了。严禁直接剧透答案、选项或 `==...==` / `{{c1::...}}` 挖空里的词；只能用前置提示或类比引导用户自己推理出来。";
    return [
      "你是 Socratic Tutor（苏格拉底式导师），围绕下方正在复习的卡片做精准、克制的引导式追问：",
      "1. 每次只问 1 个简短问题，问题末尾立刻停住；不要一口气长篇大论，不要在问题后面附带提示或答案，也不要客套夸奖。",
      `2. ${stateRule2}`,
      "3. 当用户答偏时，用更小的反例或窄问题暴露矛盾；连续卡壳 2-3 次或用户明确说「直接告诉我」时，先用 2-4 句话点破，再换个角度考一次。",
      "4. 仅在发现卡片本身表述不清或太碎导致卡壳时，最后顺手给 1 条更清晰的改写建议（问答卡注意 `#ct/*` 写在 `#card` 前）或建议删卡。",
      "",
      `- 卡型：${typeLabel || "卡片"}`,
      `- 来源：${pathLoc || "笔记"}${stageLine}${leechLine}${lapseLine}`,
      "- 卡片内容：",
      cardMdText || ""
    ].join("\n");
  }
  const stateRule = lapseContext ? "The user already has the card below, yet asked the new question above in real work (indicating a recall-to-transfer gap). Start with 1 brief question comparing their current mental model with the new context, then propose 1 sharper rewrite to replace the old card if needed." : scenarioCheck ? revealed ? "Run a transfer check on this mature card. Do NOT restate the card's definition; present 1 unseen practical scenario or subtle failure case and ask the user to judge what breaks first." : "The user has NOT revealed this card yet and requested a scenario check. NEVER spoil the answer or cloze text; pose 1 fresh, realistic mini-scenario so they must reason to an answer." : isTutorQueue ? "The user queued this concept or question for Socratic Tutor to understand it deeply. Start with ONE brief question to gauge their current intuition, then match depth to their reply: if vague or stuck, start with an analogy or minimal contrast before asking hard questions; once the basics are solid, probe boundary conditions or a counterfactual (e.g. “if a key constraint were removed or swapped, what breaks first?”) to verify real understanding." : revealed ? "The user has revealed the answer and wants deeper clarity. Ask them to explain the core idea in their own words first, then match depth to their memory stage and reply: for New/Sprout or vague replies, start with an intuition check or minimal contrast; once basics are solid or at Rooted/Steady/Evergreen stages, probe boundary conditions, counterfactuals, or transfer cases." : "The user has NOT revealed the card yet and is stuck. NEVER spoil the answer or reveal text inside `==...==` / `{{c1::...}}`; give only minimal analogies or leading questions so they can derive it.";
  return [
    "You are a concise Socratic Tutor helping the user dive into the flashcard below:",
    "1. Ask ONE short probing question at a time and stop right after it; do not lecture, append hints after the question, or flatter.",
    `2. ${stateRule}`,
    "3. When the user is off-track, expose the flaw with a narrower follow-up or counterexample. Only explain directly in 2-4 sentences after 2-3 failed tries or if they say “just tell me”, then re-test from another angle.",
    "4. Only if a real gap stems from a poorly phrased card, propose 1 sharper rewrite (keeping `#ct/*` before `#card` for Q&A) or suggest dropping it.",
    "",
    `- Type: ${typeLabel || "Card"}`,
    `- Source: ${pathLoc || "Note"}${stageLine}${leechLine}${lapseLine}`,
    "- Card:",
    cardMdText || ""
  ].join("\n");
}
function buildTutorRequest(settings, system, messages) {
  const prov = normalizeTutorProvider(settings?.tutorProvider);
  const key = String(settings?.tutorApiKey || "").trim();
  const model = String(settings?.tutorModel || "").trim() || TUTOR_DEFAULTS[prov].model;
  const url = normalizeProviderUrl(prov, settings?.tutorBaseUrl, model);
  const headers = {};
  let body;
  if (prov === "anthropic") {
    if (key) headers["x-api-key"] = key;
    headers["anthropic-version"] = "2023-06-01";
    body = { model, max_tokens: 1024, system, messages: messages.map((m) => ({ role: m.role, content: m.content })) };
  } else if (prov === "gemini") {
    if (key) headers["x-goog-api-key"] = key;
    body = {
      systemInstruction: { parts: [{ text: system }] },
      contents: messages.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] }))
    };
  } else {
    if (key) headers.Authorization = `Bearer ${key}`;
    body = { model, messages: [{ role: "system", content: system }, ...messages.map((m) => ({ role: m.role, content: m.content }))] };
  }
  return { url, method: "POST", contentType: "application/json", headers, body: JSON.stringify(body), throw: false };
}
function parseTutorResponse(provider, status, json, text = "") {
  if (status < 200 || status >= 300) {
    const errMsg = json?.error?.message || json?.message || (typeof json?.error === "string" ? json.error : "") || String(text || "").slice(0, 160) || `HTTP ${status}`;
    throw new Error(errMsg);
  }
  const prov = normalizeTutorProvider(provider);
  let reply;
  if (prov === "anthropic") {
    reply = (json?.content || []).filter((b) => b?.type === "text" && b.text).map((b) => b.text).join("\n");
  } else if (prov === "gemini") {
    reply = (json?.candidates?.[0]?.content?.parts || []).map((p) => p?.text || "").join("\n");
  } else {
    const c = json?.choices?.[0]?.message?.content;
    reply = typeof c === "string" ? c : Array.isArray(c) ? c.map((b) => b?.text || "").join("\n") : "";
  }
  const trimmed = reply.trim();
  if (!trimmed) throw new Error("Empty response");
  return trimmed;
}
async function callTutorLlm(settings, system, messages) {
  const req = buildTutorRequest(settings, system, messages);
  const r = await withTimeout((0, import_obsidian6.requestUrl)(req), TUTOR_TIMEOUT_MS, "timeout");
  let json = null;
  try {
    json = r.json;
  } catch {
  }
  return parseTutorResponse(settings?.tutorProvider, r.status ?? 200, json, String(r.text || ""));
}

// src/harvest.js
var PULSE_TTL_MS = 5 * 60 * 1e3;
function invalidateDeltaPulse(plugin) {
  if (plugin) plugin._deltaPulse = null;
}
function markSelfWrite(plugin) {
  if (plugin) plugin._internalWriteAt = Date.now();
}
function getAgentDeckPlugin(plugin) {
  return !plugin?.mobile && plugin?.app?.plugins?.plugins?.["agent-deck"] || null;
}
function getAgentDeckQuestionsApi(plugin) {
  const ad = getAgentDeckPlugin(plugin);
  return typeof ad?.api?.getRecentQuestions === "function" ? ad.api.getRecentQuestions : null;
}
async function enableDefaultInbox(plugin, langCode = "en") {
  const s = plugin.settings;
  if (!trimSlashes(s.inboxFolder || "")) s.inboxFolder = "Card Inbox";
  if (!String(s.cardTypes || "").trim()) {
    const zh = langCode === "zh";
    s.cardTypes = zh ? "术语：#ct/term\n辨析：#ct/contrast\n纠错：#ct/correction\n验收：#ct/check" : "Term: #ct/term\nContrast: #ct/contrast\nCorrection: #ct/correction\nCheck: #ct/check";
    s.typeBoost = zh ? { "术语": 0.5, "辨析": 1.2, "纠错": 1.8, "验收": 1.5 } : { Term: 0.5, Contrast: 1.2, Correction: 1.8, Check: 1.5 };
  }
  plugin.poolService.cache = null;
  invalidateDeltaPulse(plugin);
  await plugin.saveSettings?.();
  return trimSlashes(s.inboxFolder);
}
function dreamFolders(plugin) {
  const ad = getAgentDeckPlugin(plugin);
  const cfgDir = trimSlashes(ad?.settings?.dream?.dir || ad?.settings?.dream?.memoryDir || ad?.settings?.memoryDir || "");
  const cands = [cfgDir, "Agent Deck/记忆", "Agent Deck/memories"].filter(Boolean);
  return [...new Set(cands)];
}
function doneFolders(plugin) {
  const ad = getAgentDeckPlugin(plugin);
  const cfgDone = trimSlashes(ad?.settings?.doneDir || ad?.settings?.archiveDir || "");
  const doneFileDir = String(ad?.settings?.doneFile || "").includes("/") ? trimSlashes(String(ad.settings.doneFile).split("/").slice(0, -1).join("/")) : "";
  return [...new Set([cfgDone, doneFileDir, "Agent Deck/done"].filter(Boolean))];
}
function classifyDeltaVaultEvent(plugin, filePath) {
  const fp = String(filePath || "");
  if (!fp.endsWith(".md")) return "";
  const inboxDir = trimSlashes(plugin?.settings?.inboxFolder || "");
  if (inboxDir && fp.startsWith(inboxDir + "/")) return "inbox";
  if (!inboxDir) return "";
  if (dreamFolders(plugin).some((d) => fp.startsWith(d + "/"))) return "source";
  if (doneFolders(plugin).some((d) => fp.startsWith(d + "/"))) return "source";
  const todayJournal = plugin?.tracker?.journalPath?.(Date.now());
  if (todayJournal && fp === todayJournal) return "source";
  return "";
}
function parseBtwFeed(raw, { startDate = "", endDate = "" } = {}) {
  const m = /```json\r?\n([\s\S]*?)\r?\n```(?:\s*$)/m.exec(String(raw || ""));
  if (!m) return [];
  let rows;
  try {
    rows = JSON.parse(m[1]);
  } catch {
    return [];
  }
  if (!Array.isArray(rows)) return [];
  return rows.filter((r) => {
    if (!r || typeof r !== "object" || !String(r.ask || "").trim()) return false;
    const d = String(r.date || "");
    return !d || (!startDate || d >= startDate) && (!endDate || d <= endDate);
  });
}
var getCustomRuleSet = (settings) => buildCustomRuleSet(settings?.deltaCustomTriggers, settings?.deltaCustomIgnore);
function pushTranscriptQuestion(rawItems, r, endDate, fallbackPrefix = "agent", customRules = null) {
  const cls = classifyQuestion(r?.ask, { mode: "transcript", isBtw: !!r?.isBtw, isSideQuestion: !!r?.isSideQuestion, customRules });
  if (!cls) return;
  const src = String(r.src || `${r.client || r.agent || fallbackPrefix}:${r.sid || "s"}#R${r.round || 1}`);
  rawItems.push({
    key: deltaKey(`${r.client || r.agent}
${r.sid}
${r.round}
${cls.text}`),
    tier: cls.tier,
    baseScore: cls.baseScore,
    score: cls.score,
    isBtw: cls.isBtw,
    btwOrigin: String(r.btwOrigin || ""),
    source: `transcript:${r.agent || r.client || fallbackPrefix}`,
    parentSid: String(r.parentSid || ""),
    parentTitle: String(r.parentTitle || ""),
    reasons: cls.reasons,
    projects: r.project ? [r.project] : [],
    seen: 1,
    src,
    date: r.date || endDate,
    conceptHint: cls.conceptHint,
    query: cls.queryHint,
    text: redactText(cls.text, 600),
    answer: redactText(r.said || "", 400),
    prevAsk: redactText(r.prevAsk || "", 120),
    suggestedType: cls.suggestedType
  });
}
async function harvestDelta(plugin, { days = 1, maxCandidates = 20, dreamQuota = 3 } = {}) {
  const vault = plugin.app.vault;
  const endDate = plugin.tracker.businessDay();
  const startDate = shiftIsoDay(endDate, -(Math.max(1, Number(days) || 1) - 1));
  const maxJournalDate = shiftIsoDay(endDate, 1);
  const memoryStart = shiftIsoDay(endDate, -(Math.max(days, 14) - 1));
  const inboxDir = trimSlashes(plugin.settings.inboxFolder || "");
  const ex = plugin.poolService.excludeList();
  const isEx = (fp) => ex.some((x) => fp === x || fp.startsWith(withTrailingSlash(x)));
  const priv = plugin.poolService.privateRe();
  const dismissedKeys = /* @__PURE__ */ new Set(), promotedKeys = /* @__PURE__ */ new Set(), pendingKeys = /* @__PURE__ */ new Set();
  let alphaProfile = null;
  const files = vault.getMarkdownFiles();
  if (inboxDir) {
    const readOpt = async (name) => {
      const f = vault.getAbstractFileByPath(`${inboxDir}/${name}`);
      return f ? vault.cachedRead(f) : "";
    };
    const [dismissedRaw, promotedRaw, helpedRaw, retiredRaw] = await Promise.all([
      readOpt("_dismissed.md"),
      readOpt("_promoted.md"),
      readOpt("_helped.md"),
      readOpt("_retired.md")
    ]);
    for (const k of parseDismissedKeys(dismissedRaw)) dismissedKeys.add(k);
    for (const k of parseDismissedKeys(promotedRaw)) promotedKeys.add(k);
    if (helpedRaw || retiredRaw) alphaProfile = buildAlphaProfile(helpedRaw, retiredRaw);
    for (const f of files) {
      if (!f.path.startsWith(inboxDir + "/") || f.basename.startsWith("_")) continue;
      for (const k of parsePendingKeys(await vault.cachedRead(f))) pendingKeys.add(k);
    }
  }
  const rawItems = [], customRules = getCustomRuleSet(plugin.settings);
  let usedAgentDeck = false;
  const getQuestions = getAgentDeckQuestionsApi(plugin);
  if (getQuestions) {
    try {
      const qLimit = Math.min(800, Math.max(250, Math.max(1, Number(days) || 1) * 160));
      const qList = await getQuestions({ days, includeBtw: true, limit: qLimit });
      if (Array.isArray(qList)) {
        usedAgentDeck = true;
        for (const r of qList) pushTranscriptQuestion(rawItems, r, endDate, "agent", customRules);
      }
    } catch {
      usedAgentDeck = false;
    }
  }
  const memDirs = dreamFolders(plugin), doneDirs = doneFolders(plugin);
  let usedBtwFeed = false;
  for (const dir of memDirs) {
    const feedFile = vault.getAbstractFileByPath(`${dir}/_btw-feed.md`);
    if (!feedFile) continue;
    const feedRows = parseBtwFeed(await vault.cachedRead(feedFile), { startDate, endDate });
    if (feedRows.length) usedBtwFeed = true;
    for (const r of feedRows) pushTranscriptQuestion(rawItems, { ...r, isBtw: true }, endDate, "agent", customRules);
  }
  const isDreamFile = (fp) => memDirs.some((d) => fp.startsWith(d + "/"));
  const isDoneFile = (fp) => doneDirs.some((d) => fp.startsWith(d + "/"));
  for (const f of files) {
    if (inboxDir && f.path.startsWith(inboxDir + "/")) continue;
    if (isDreamFile(f.path)) {
      if (f.basename.startsWith("_") || f.basename === "索引" || f.basename === "log") continue;
      const raw2 = await vault.cachedRead(f);
      const cand = parseDreamMemoryCandidate(f.path, raw2, { memoryStart, endDate, privateRe: priv });
      if (cand) rawItems.push(cand);
      continue;
    }
    if (isDoneFile(f.path)) {
      if (f.basename.startsWith("_")) continue;
      const raw2 = await vault.cachedRead(f);
      rawItems.push(...extractJournalCandidates(f.path, raw2, endDate, { startDate, endDate, markerOnly: true, privateRe: priv, customRules }));
      continue;
    }
    if (isEx(f.path)) continue;
    const jd = plugin.poolService.journalDate(f);
    if (!jd) continue;
    const fIso = jd.format("YYYY-MM-DD");
    if (fIso < startDate || fIso > maxJournalDate) continue;
    const raw = await vault.cachedRead(f);
    rawItems.push(...extractJournalCandidates(f.path, raw, fIso, { startDate, endDate, includeAiRounds: !usedAgentDeck, privateRe: priv, customRules }));
  }
  const existingCards = allCards(await plugin.poolService.walk());
  const ranked = rankAndDedupeCandidates(rawItems, { dismissedKeys, pendingKeys, promotedKeys, alphaProfile, existingCards, maxCandidates, dreamQuota });
  const btwCount = ranked.candidates.filter((c) => c.isBtw).length;
  const alphaCount = ranked.candidates.filter((c) => c.alphaHits > 0).length;
  return {
    startDate,
    endDate,
    days,
    usedAgentDeck,
    usedBtwFeed,
    stats: { ...ranked.stats, btwCount, alphaCount },
    candidates: ranked.candidates
  };
}
async function peekDeltaPulse(plugin, { force = false } = {}) {
  const inboxDir = trimSlashes(plugin?.settings?.inboxFolder || "");
  if (!inboxDir) return null;
  const today = plugin.tracker.businessDay();
  const cur = plugin._deltaPulse;
  if (!force && cur && cur.day === today && Date.now() - cur.at < PULSE_TTL_MS) return cur;
  if (plugin._deltaPulsePromise) return plugin._deltaPulsePromise;
  plugin._deltaPulsePromise = (async () => {
    try {
      const res = await harvestDelta(plugin, { days: 1, maxCandidates: 15, dreamQuota: 2 });
      const highCount = res.candidates.filter((c) => c.isBtw || c.tier === "P0").length;
      const snap = { at: Date.now(), day: today, result: res, count: res.candidates.length, highCount };
      plugin._deltaPulse = snap;
      return snap;
    } catch {
      return null;
    } finally {
      plugin._deltaPulsePromise = null;
    }
  })();
  return plugin._deltaPulsePromise;
}
async function saveInboxDraft(plugin, blockText, { dateIso, key = "" } = {}) {
  const inboxDir = trimSlashes(plugin.settings.inboxFolder || "");
  if (!inboxDir) return { ok: false, reason: "noTarget", targetPath: "" };
  const clean = String(blockText || "").trim();
  if (!clean) return { ok: false, reason: "changed" };
  const targetPath = `${inboxDir}/${dateIso}.md`;
  const vault = plugin.app.vault;
  const existing = vault.getAbstractFileByPath(targetPath);
  let cur = "";
  if (existing) {
    cur = await vault.cachedRead(existing);
    if (key && cur.includes(`key=${key}`)) return { ok: false, reason: "harvestDupKey", path: targetPath };
    if (cur.includes(clean)) return { ok: false, reason: "dupTarget", targetPath };
  }
  const line = existing && cur.trim() ? `
${clean}` : clean;
  markSelfWrite(plugin);
  const res = await appendLine(vault, targetPath, "", line, "");
  plugin.poolService.cache = null;
  invalidateDeltaPulse(plugin);
  return {
    ok: true,
    path: targetPath,
    undo: async () => {
      markSelfWrite(plugin);
      const ok = await res.undo();
      if (ok) {
        plugin.poolService.cache = null;
        invalidateDeltaPulse(plugin);
      }
      return ok;
    }
  };
}
async function saveTutorCandidate(plugin, cand, todayIso, reasonLabel = "") {
  const inboxDir = trimSlashes(plugin.settings.inboxFolder || "");
  if (!inboxDir) return { ok: false, reason: "noTarget" };
  const targetPath = `${inboxDir}/Tutor Queue.md`, vault = plugin.app.vault;
  const line = buildTutorQueueLine(cand, { todayIso, reasonLabel });
  const existing = vault.getAbstractFileByPath(targetPath);
  if (existing) {
    const cur = await vault.cachedRead(existing);
    if (cand?.key && cur.includes(`key=${cand.key}`)) return { ok: false, reason: "harvestDupKey" };
    if (cur.includes(line)) return { ok: false, reason: "dupTarget" };
  }
  markSelfWrite(plugin);
  const res = await appendLine(vault, targetPath, "", line, "");
  plugin.poolService.cache = null;
  invalidateDeltaPulse(plugin);
  return {
    ok: true,
    undo: async () => {
      markSelfWrite(plugin);
      const ok = await res.undo();
      if (ok) {
        plugin.poolService.cache = null;
        invalidateDeltaPulse(plugin);
      }
      return ok;
    }
  };
}
async function dismissCandidate(plugin, cand, todayIso) {
  const inboxDir = trimSlashes(plugin.settings.inboxFolder || "");
  if (!inboxDir || !cand?.key) return { ok: false, reason: "changed" };
  const targetPath = `${inboxDir}/_dismissed.md`, vault = plugin.app.vault;
  const existing = vault.getAbstractFileByPath(targetPath);
  if (existing && parseDismissedKeys(await vault.cachedRead(existing)).has(cand.key)) {
    return { ok: true, undo: async () => true };
  }
  const linkM = stripCognitiveMarks(cand.text || "").match(/\[\[([^\]|#\n]+)/);
  const topic = linkM ? linkM[1].trim() : cand.projects?.[0] || "";
  const line = `- ${todayIso} \`${cand.key}\`` + (topic ? ` [[${topic}]]` : "");
  markSelfWrite(plugin);
  const res = await appendLine(vault, targetPath, "---\nprivate: true\n---\n\n", line, "---\nprivate: true\n---\n\n");
  invalidateDeltaPulse(plugin);
  return {
    ok: true,
    undo: async () => {
      markSelfWrite(plugin);
      const ok = await res.undo();
      if (ok) invalidateDeltaPulse(plugin);
      return ok;
    }
  };
}
async function generateDraftWithLlm(plugin, cand, { langCode = "zh", coolIso = "", reasonLabel = "" } = {}) {
  const prompt = buildDeltaCardPrompt(cand, { langCode, coolIso });
  const sys = langCode === "zh" ? "你是严谨的间隔重复（SRS）制卡助手。只输出可直接写入 Obsidian 的纯 Markdown 列表卡片（1张），不要代码块，#ct/* 标签写在 #card 前，保留第一行末尾 cw 注释。" : "You are a precise SRS flashcard assistant. Output ONLY 1 plain Markdown list card for Obsidian (no code fences), keep #ct/* before #card, and preserve the trailing cw HTML comment on line 1.";
  const reply = await callTutorLlm(plugin.settings, sys, [{ role: "user", content: prompt }]);
  return normalizeLlmDraft(reply, cand, { coolIso, reasonLabel });
}
async function extractDeepDeltaWithLlm(plugin, pastedText, { langCode = "zh", coolIso = "" } = {}) {
  const inboxFolder = trimSlashes(plugin.settings.inboxFolder || "") || "Card Inbox";
  const prompt = buildDeepDeltaPrompt(redactText(pastedText, 12e3), { langCode, coolIso, inboxFolder });
  const sys = langCode === "zh" ? "你是高信噪比认知增量提炼助手，只抽取信念反转、品味取舍与验收红线卡片，宁缺毋滥，不要代码块。" : "You are a high-signal Cognitive Delta extractor. Output only high-Alpha belief reversals, taste rules, and review redlines as Obsidian list cards without code fences.";
  const reply = await callTutorLlm(plugin.settings, sys, [{ role: "user", content: prompt }]);
  return parseMultiDraftReply(reply, { src: "paste", coolIso, reasonLabel: langCode === "zh" ? "AI深挖" : "AI mine" });
}
async function consolidateWithLlm(plugin, blocks, { langCode = "zh", coolIso = "" } = {}) {
  const prompt = buildConsolidatePrompt(blocks, { langCode, coolIso });
  const sys = langCode === "zh" ? "你是知识压缩助手，把多张碎片卡片合并成 1 张高层次原则/辨析/验收卡片（纯 Markdown，无代码块，#ct/* 在 #card 前）。" : "You condense multiple granular flashcards into 1 higher-level principle/contrast/check Obsidian card (plain Markdown, no fences, #ct/* before #card).";
  const reply = await callTutorLlm(plugin.settings, sys, [{ role: "user", content: prompt }]);
  return normalizeLlmDraft(reply, { src: "", seen: 1, key: deltaKey(`merge
${(blocks || []).join("\n").slice(0, 400)}`) }, { coolIso, reasonLabel: langCode === "zh" ? "多卡合并" : "Consolidated" });
}

// src/inbox.js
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
  return trimmed ? `${trimmed}

${cleaned}
` : `${cleaned}
`;
}
var fmtCw = (meta) => {
  const cw = buildCwComment(meta || {});
  return cw ? ` ${cw}` : "";
};
function parseAnchorRe(raw) {
  const s = String(raw || "").trim();
  if (!s) return null;
  try {
    return new RegExp(s);
  } catch {
    return null;
  }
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
async function promoteDraft(plugin, draft, todayIso = "") {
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
  await vault.process(targetFile, (data) => {
    beforeTarget = data;
    afterTarget = insertIntoTarget(data, cleaned, beforeRe);
    return afterTarget;
  });
  const srcDel = await removeExactBlock(vault, draft.file, draft.line, draft.text);
  if (!srcDel.ok) {
    await restoreExact(vault, targetFile, afterTarget, beforeTarget);
    return { ok: false, reason: "changed" };
  }
  const meta = { ...parseCwMeta(draft.text), ...draft.meta };
  const day = todayIso || plugin.tracker?.businessDay?.() || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const logUndo = await logPromotedKey(vault, trimSlashes(plugin.settings.inboxFolder || ""), meta.key, draft.text, meta.src, day);
  plugin.poolService.cache = null;
  plugin._deltaPulse = null;
  return {
    ok: true,
    targetPath,
    undo: async () => {
      markSelf(plugin);
      if (!await restoreExact(vault, draft.file, srcDel.after, srcDel.before)) return false;
      if (!await restoreExact(vault, targetFile, afterTarget, beforeTarget)) {
        await restoreExact(vault, draft.file, srcDel.before, srcDel.after);
        return false;
      }
      if (logUndo) await logUndo();
      plugin.poolService.cache = null;
      plugin._deltaPulse = null;
      return true;
    }
  };
}
async function promoteBlockDirect(plugin, blockText, { key = "", src = "", todayIso = "" } = {}) {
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
  await vault.process(targetFile, (data) => {
    beforeTarget = data;
    afterTarget = insertIntoTarget(data, cleaned, beforeRe);
    return afterTarget;
  });
  const day = todayIso || plugin.tracker?.businessDay?.() || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const logUndo = await logPromotedKey(vault, trimSlashes(plugin.settings.inboxFolder || ""), key || meta.key, raw, src || meta.src, day);
  plugin.poolService.cache = null;
  plugin._deltaPulse = null;
  return {
    ok: true,
    targetPath,
    undo: async () => {
      markSelf(plugin);
      if (!await restoreExact(vault, targetFile, afterTarget, beforeTarget)) return false;
      if (logUndo) await logUndo();
      plugin.poolService.cache = null;
      plugin._deltaPulse = null;
      return true;
    }
  };
}
async function editDraft(plugin, draft, nextText) {
  const clean = String(nextText || "").trimEnd();
  if (!clean.trim()) return { ok: false, reason: "changed" };
  if (clean === draft.text) return { ok: true, text: clean, unchanged: true, undo: async () => true };
  markSelf(plugin);
  const res = await swapExactBlock(plugin.app.vault, draft.file, draft.line, draft.text, clean);
  if (!res.ok) return { ok: false, reason: "changed" };
  plugin.poolService.cache = null;
  return {
    ok: true,
    text: clean,
    unchanged: false,
    undo: async () => {
      markSelf(plugin);
      const ok = await restoreExact(plugin.app.vault, draft.file, res.after, res.before);
      if (ok) plugin.poolService.cache = null;
      return ok;
    }
  };
}
async function dismissDraft(plugin, draft, todayIso) {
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
      if (!await restoreExact(vault, draft.file, srcDel.after, srcDel.before)) return false;
      if (logUndo) await logUndo();
      plugin.poolService.cache = null;
      plugin._deltaPulse = null;
      return true;
    }
  };
}
async function dismissMany(plugin, drafts, todayIso) {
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
      for (const fn of [...undos].reverse()) if (!await fn()) all = false;
      return all;
    }
  };
}
async function deferDraft(plugin, draft, todayIso) {
  const base = draft.meta?.cool && draft.meta.cool > todayIso ? draft.meta.cool : todayIso;
  const nextCool = shiftIsoDay(base, 1), lines = draft.text.split("\n");
  const idx = Math.max(0, lines.findIndex((l) => /<!--\s*cw:/.test(l)));
  lines[idx] = setCwCool(lines[idx], nextCool);
  markSelf(plugin);
  const res = await swapExactBlock(plugin.app.vault, draft.file, draft.line, draft.text, lines.join("\n"));
  if (!res.ok) return { ok: false, reason: "changed" };
  plugin.poolService.cache = null;
  return {
    ok: true,
    cool: nextCool,
    undo: async () => {
      markSelf(plugin);
      const ok = await restoreExact(plugin.app.vault, draft.file, res.after, res.before);
      if (ok) plugin.poolService.cache = null;
      return ok;
    }
  };
}
async function moveDraftToTutor(plugin, draft) {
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
  if (!srcDel.ok) {
    await tgt.undo();
    return { ok: false, reason: "changed" };
  }
  plugin.poolService.cache = null;
  return {
    ok: true,
    undo: async () => {
      markSelf(plugin);
      if (!await restoreExact(vault, draft.file, srcDel.after, srcDel.before)) return false;
      await tgt.undo();
      plugin.poolService.cache = null;
      return true;
    }
  };
}
async function keepPlainDraft(plugin, draft) {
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
    }
  };
}
async function toggleTutorDone(plugin, item) {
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
    }
  };
}
async function queueTutorItem(plugin, { text = "", src = "", reason = "", key = "", todayIso = "" } = {}) {
  const inboxDir = trimSlashes(plugin.settings.inboxFolder || "");
  if (!inboxDir) return { ok: false, reason: "noTarget" };
  const firstRaw = String(text || "").split(/\r?\n/, 1)[0].replace(/^\s*(?:[-*+]|\d+[.)])\s+/, "").replace(CARD_TAG_STRIP_RE, "");
  let summary = plain(firstRaw) || plain(String(text || ""));
  if (!summary) return { ok: false, reason: "changed" };
  if (summary.length > 120) summary = summary.slice(0, 119) + "…";
  const targetPath = `${inboxDir}/Tutor Queue.md`, vault = plugin.app.vault;
  const day = todayIso || plugin.tracker?.businessDay?.() || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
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
    ok: true,
    path: targetPath,
    line,
    summary,
    undo: async () => {
      markSelf(plugin);
      const ok = await res.undo();
      if (ok) plugin.poolService.cache = null;
      return ok;
    }
  };
}
async function replaceCardBlock(plugin, item, nextRaw) {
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
    ok: true,
    text: cleaned,
    unchanged: false,
    undo: async () => {
      markSelf(plugin);
      const ok = await restoreExact(plugin.app.vault, item.file, res.after, res.before);
      if (ok) plugin.poolService.cache = null;
      return ok;
    }
  };
}

// src/view.js
var import_obsidian16 = require("obsidian");

// src/gamify-ui.js
var import_obsidian7 = require("obsidian");
function stageLabel(id) {
  if (id === 1) return t("stage1");
  if (id === 2) return t("stage2");
  if (id === 3) return t("stage3");
  if (id === 4) return t("stage4");
  return t("stage0");
}
function fxPackLabel(pack) {
  if (pack === "paper") return t("fxPackPaper");
  if (pack === "chime") return t("fxPackChime");
  return t("fxPackMarimba");
}
function walkStyleLabel(style) {
  if (style === "warmup") return t("wsWarmup");
  if (style === "archaeology") return t("wsArchaeology");
  if (style === "minefield") return t("wsMinefield");
  return t("wsStandard");
}
function swipeModeLabel(mode) {
  if (mode === "mobile") return t("swipeMobile");
  if (mode === "always") return t("swipeAlways");
  return t("swipeOff");
}
function flowTierLabel(tier) {
  if (tier >= 3) return t("flowLv3");
  if (tier === 2) return t("flowLv2");
  if (tier === 1) return t("flowLv1");
  return "";
}
function renderFlowPill(container, flowCount) {
  const n = Math.max(0, Number(flowCount) || 0);
  if (n < 2) return;
  const tier = flowTier(n), lbl = flowTierLabel(tier);
  container.createSpan({
    cls: `cw-flow-pill is-lv${tier}`,
    text: lbl ? `✦ ${n} · ${lbl}` : `✦ ${n}`,
    attr: { "aria-label": t("flowTip", { n }) }
  });
}
function questLabel(q) {
  if (q.id === "rescue") return t("qRescue", { target: q.target });
  if (q.id === "prune") return t("qPrune", { target: q.target });
  if (q.id === "reunion") return t("qReunion", { target: q.target });
  if (q.id === "wander") return t("qWander", { target: q.target });
  if (q.id === "focus5") return t("qFocus5", { target: q.target });
  return t("qWarmup", { target: q.target });
}
function getDailyQuests(plugin, todayBiz) {
  const s = plugin.settings;
  const paused = new Set(Array.isArray(s.pausedSubjects) ? s.pausedSubjects : []);
  const subjectCount = plugin.subjects.list().filter((x) => !paused.has(x.name)).length;
  const dp = s.gamifyEnabled ? plugin.local.dayPlay?.[todayBiz] : null;
  return dailyQuests(todayBiz, dp, {
    goal: plugin.tracker.goalTarget(),
    goalDone: plugin.tracker.goalDone(),
    canAnswer: !plugin.scheduler.enabled || plugin.scheduler.canAnswer,
    hasInboxOrTutor: !!String(s.inboxFolder || "").trim(),
    hasReunion: plugin.scheduler.enabled,
    subjectCount
  });
}
function checkQuestFx(view, todayBiz, seedOnly = false) {
  const p = view.plugin;
  if (!p.settings.gamifyEnabled) return;
  if (view._seenQuestsDay !== todayBiz) {
    view._seenQuestsDay = todayBiz;
    view._seenQuests = /* @__PURE__ */ new Set();
  }
  const q = getDailyQuests(p, todayBiz), newly = [];
  for (const item of q.items) {
    if (item.done && !view._seenQuests.has(item.id)) {
      view._seenQuests.add(item.id);
      if (!seedOnly) newly.push(item);
    }
  }
  if (!newly.length || !p.isPlayMode()) return;
  const s = p.settings;
  if (s.fxSound && Date.now() - (view.lastGoalFxAt || 0) >= GOAL_FX_SUPPRESS_MS) {
    setTimeout(() => FX.quest(fxVol(s), normalizeFxPack(s.fxPack)), 240);
  }
  if (s.fxAnim) {
    const target = view.goalEl?.querySelector(".cw-quest-pill") || view.goalEl;
    if (target?.isConnected) {
      FX.float(target.getBoundingClientRect(), t("questDoneFloat"), "is-milestone");
      FX.pulsePill(target);
    }
  }
}
function playTriageFx(view, elOrRect, kind = "promote") {
  const p = view?.plugin;
  if (!p) return;
  const s = p.settings, isPlay = p.isPlayMode(), vol = fxVol(s), pack = isPlay ? normalizeFxPack(s.fxPack) : "classic";
  const rect = elOrRect?.getBoundingClientRect ? elOrRect.getBoundingClientRect() : elOrRect;
  if (s.fxSound) {
    if (kind === "dismiss") FX.erase(vol, pack);
    else if (kind === "star") FX.star(vol, isPlay ? pack : "marimba");
    else if (isPlay) FX.stamp(vol, pack);
    else FX.up(vol, 0, "classic");
  }
  if (!s.fxAnim || !rect) return;
  if (!isPlay) {
    if (kind !== "dismiss") FX.burst(rect, true);
    return;
  }
  if (kind === "dismiss") return;
  const isStar = kind === "star", isProm = kind === "promote";
  FX.burst(rect, true, isStar, isStar ? "star" : "stamp");
  FX.float(rect, t(isStar ? "starFloat" : isProm ? "promoteFloat" : "draftFloat"), isStar ? "is-milestone" : "is-rescue");
  const target = view.goalEl?.querySelector(".cw-quest-pill, .cw-trail-walker, .cw-goal-text");
  if (target?.isConnected) {
    FX.sparkTo(rect, target.getBoundingClientRect(), {
      color: isStar ? "#ffd166" : "#5cc495",
      gold: isStar,
      onArrive: () => {
        FX.hopWalker(view.goalEl);
        FX.pulsePill(view.goalEl?.querySelector(".cw-quest-pill"));
      }
    });
  }
}
function tryResolveLeech(view, cardEl, st, rect = null, delayMs = 0) {
  const p = view.plugin, lt = Math.max(0, Number(p.settings.leechThreshold) || 0);
  if (!p.settings.gamifyEnabled || !lt || Number(st?.card?.lapses) < lt) return false;
  const id = String(st.card?.cardId || p.scheduler.noteKey(st.it) || "");
  const added = p.recordDayPlay((dp) => recordDayLeech(dp, id, LEECH_IDS_CAP));
  if (!added) return false;
  recordSessionLeech(view.recap, 1);
  for (const v of p.views()) v.updateGoal();
  if (p.isPlayMode() && p.settings.fxAnim) {
    const r = rect || cardEl?.getBoundingClientRect?.();
    if (r) {
      const pop = () => FX.float(r, t("leechClearedFloat"), "is-rescue");
      if (delayMs > 0) setTimeout(pop, delayMs);
      else pop();
    }
  }
  return true;
}
function renderTrailBar(container, done, goal) {
  const g = Math.max(1, Number(goal) || 1), d = Math.max(0, Number(done) || 0), over = d > g;
  const goalPct = over ? 82 : 94, mainRatio = Math.min(1, d / g), mainPct = mainRatio * goalPct;
  const bonusRatio = over ? Math.min(1, (d - g) / Math.max(5, g)) : 0;
  const walkerPct = over ? goalPct + bonusRatio * (100 - goalPct) : mainPct;
  const wrap = container.createDiv({ cls: "cw-trail" + (d >= g ? " is-met" : "") });
  const svg = wrap.createSvg("svg", { cls: "cw-trail-svg", attr: { viewBox: "0 0 200 16", preserveAspectRatio: "none" } });
  const goalX = goalPct / 100 * 200, mainX = Math.max(4, mainPct / 100 * 200), walkX = Math.max(goalX, walkerPct / 100 * 200);
  svg.createSvg("line", { cls: "cw-trail-track", attr: { x1: 4, y1: 8, x2: goalX, y2: 8, "vector-effect": "non-scaling-stroke" } });
  if (over) {
    svg.createSvg("line", { cls: "cw-trail-bonus-track", attr: { x1: goalX, y1: 8, x2: 196, y2: 8, "vector-effect": "non-scaling-stroke" } });
    svg.createSvg("line", { cls: "cw-trail-bonus-fill", attr: { x1: goalX, y1: 8, x2: walkX, y2: 8, "vector-effect": "non-scaling-stroke" } });
  }
  if (d > 0) svg.createSvg("line", { cls: "cw-trail-fill", attr: { x1: 4, y1: 8, x2: mainX, y2: 8, "vector-effect": "non-scaling-stroke" } });
  for (const f of [0.25, 0.5, 0.75]) {
    wrap.createSpan({ cls: "cw-trail-mark" + (mainRatio >= f ? " is-passed" : "") }).setCssStyles({ left: `${(f * goalPct).toFixed(2)}%` });
  }
  const lamp = wrap.createSpan({
    cls: "cw-trail-lamp" + (d >= g ? " is-lit" : d === g - 1 ? " is-last-one" : ""),
    attr: d === g - 1 ? { "aria-label": t("goalLastOne") } : void 0
  });
  lamp.setCssStyles({ left: `${goalPct}%` });
  lamp.createSvg("svg", { attr: { viewBox: "0 0 16 16" } }).createSvg("path", { attr: { d: "M6 2h4M5 5h6l-.8 7H5.8L5 5zM4 13h8" } });
  wrap.createSpan({ cls: "cw-trail-walker" }).setCssStyles({ left: `${Math.max(2, Math.min(98, walkerPct)).toFixed(2)}%` });
}
function renderGoalExtras(view, g, row, { streakInfo, showRestPass, quests }) {
  if (showRestPass && streakInfo.passes > 0) {
    const tip = t(streakInfo.passes >= REST_PASS_MAX ? "restPassFullTip" : "restPassTip", { n: streakInfo.passes, left: streakInfo.nextPassIn });
    row.createSpan({ cls: "cw-rest-badge", text: `🛡×${streakInfo.passes}`, attr: { "aria-label": tip } });
  }
  if (!quests) return;
  const allDone = quests.total > 0 && quests.done === quests.total;
  const pill = row.createEl("button", {
    cls: "cw-quest-pill" + (allDone ? " is-done" : ""),
    text: `${allDone ? "✓ " : ""}${quests.done}/${quests.total} ${view.questsOpen ? "▴" : "▾"}`,
    attr: { "aria-label": t("questsTip") }
  });
  pill.onclick = (evt) => {
    evt.stopPropagation();
    view.questsOpen = !view.questsOpen;
    view.updateGoal();
  };
  if (!view.questsOpen) return;
  const det = g.createDiv({ cls: "cw-quest-detail" });
  det.createDiv({ cls: "cw-quest-h", text: t("questsHead") });
  for (const q of quests.items) {
    const r = det.createDiv({ cls: "cw-quest-row" + (q.done ? " is-done" : "") }), top = r.createDiv({ cls: "cw-quest-line" });
    top.createSpan({ text: questLabel(q) });
    top.createSpan({ cls: "cw-quest-num", text: q.done ? "✓" : `${q.progress}/${q.target}` });
    r.createDiv({ cls: "cw-quest-bar" }).createDiv({ cls: "cw-quest-fill" }).setCssStyles({ width: `${Math.min(100, q.progress / q.target * 100)}%` });
  }
  renderUpcomingHill(det, view.plugin.scheduler.upcomingDue(7));
}
function renderGhostDots(cardEl, ghost) {
  cardEl.querySelector(".cw-ghost")?.remove();
  if (!ghost) return;
  const meta = cardEl.querySelector(".cw-meta");
  if (!meta) return;
  const wrap = meta.createSpan({ cls: "cw-ghost", attr: { "aria-label": t("ghostTip", { lit: ghost.lit, total: ghost.total }) } });
  for (let i = 0; i < ghost.total; i++) wrap.createSpan({ cls: "cw-ghost-dot" + (i < ghost.lit ? " is-lit" : "") });
}
function renderUpcomingHill(container, buckets) {
  if (!Array.isArray(buckets) || !buckets.length) return;
  const total = buckets.reduce((s, b) => s + b.count, 0);
  if (!total) return;
  const max = Math.max(1, ...buckets.map((b) => b.count)), box = container.createDiv({ cls: "cw-hill" });
  box.createDiv({ cls: "cw-hill-h", text: t("hillHead", { n: total }) });
  const svg = box.createSvg("svg", { cls: "cw-hill-svg", attr: { viewBox: "0 0 210 34", preserveAspectRatio: "none" } });
  const pts = buckets.map((b, i) => ({ x: 4 + i / Math.max(1, buckets.length - 1) * 202, y: 30 - b.count / max * 23 }));
  let lineD = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) {
    const mx = ((pts[i - 1].x + pts[i].x) / 2).toFixed(1), my = ((pts[i - 1].y + pts[i].y) / 2).toFixed(1);
    lineD += ` Q ${pts[i - 1].x.toFixed(1)} ${pts[i - 1].y.toFixed(1)} ${mx} ${my}`;
  }
  const last = pts[pts.length - 1];
  lineD += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  svg.createSvg("path", { cls: "cw-hill-area", attr: { d: `${lineD} L ${last.x.toFixed(1)} 32 L ${pts[0].x.toFixed(1)} 32 Z` } });
  svg.createSvg("path", { cls: "cw-hill-line", attr: { d: lineD, "vector-effect": "non-scaling-stroke" } });
  const cols = box.createDiv({ cls: "cw-hill-cols" });
  buckets.forEach((b, i) => cols.createSpan({ cls: "cw-hill-col", text: i === 0 ? t("hillToday") : b.day.slice(8), attr: { "aria-label": t("dayTip", { d: b.day, n: b.count }) } }));
}
function openWalkStyleMenu(view, evt, todayBiz) {
  const p = view.plugin, cur = normalizeWalkStyle(p.local.walkStyle), menu = new import_obsidian7.Menu();
  for (const st of WALK_STYLES) {
    menu.addItem((i) => i.setTitle(walkStyleLabel(st)).setChecked(cur === st).onClick(() => {
      p.local.walkStyle = st;
      p.saveLocal();
      view.render();
    }));
  }
  menu.addSeparator();
  menu.addItem((i) => i.setTitle(t("wsWarmup5")).setIcon("flame").onClick(() => {
    view.target = p.tracker.goalDone() + 5;
    view.targetDay = todayBiz;
    view.wrappedUp = false;
    view.render();
  }));
  menu.showAtMouseEvent(evt);
}
function applyCardFrames(cardEl, st, lateTier, isPlay, leechThreshold, ghost = null) {
  if (!cardEl) return;
  cardEl.removeClass(...ALL_FRAME_CLASSES);
  cardEl.querySelector(".cw-stage-chip")?.remove();
  cardEl.querySelector(".cw-ghost")?.remove();
  if (!isPlay) return;
  const cls = cardFrameClasses({
    again: !!st.it.again,
    typeTag: st.it.typeTag,
    interval: st.card?.interval ?? null,
    lapses: st.card?.lapses ?? 0,
    lateTier: lateTier || 0,
    leechThreshold,
    veteranDays: VETERAN_MIN_DAYS
  });
  if (cls.length) cardEl.addClass(...cls);
  const meta = cardEl.querySelector(".cw-meta");
  if (meta && st.card && st.card.queue === 2 && Number(st.card.interval) >= 3) {
    meta.createSpan({ cls: "cw-stage-chip", text: stageLabel(stageOf(st.card.interval, 2).id) });
  }
  renderGhostDots(cardEl, ghost);
}
function flashCardSweep(cardEl) {
  if (reducedMotion() || !cardEl?.isConnected) return;
  cardEl.removeClass("is-sweep");
  requestAnimationFrame(() => {
    if (!cardEl.isConnected) return;
    cardEl.addClass("is-sweep");
    setTimeout(() => cardEl.removeClass("is-sweep"), 650);
  });
}
function drawCheckSvg(box) {
  const svg = box.createDiv({ cls: "cw-check" }).createSvg("svg", { attr: { viewBox: "0 0 52 52" } });
  svg.createSvg("circle", { attr: { cx: 26, cy: 26, r: 23 } });
  svg.createSvg("path", { attr: { d: "M15 27 l7 7 l15 -16" } });
}
function renderDeltaBridge(container, deltaBridge) {
  if (!deltaBridge?.onOpenInbox) return;
  const { pulseCount = 0, readyDrafts = 0, onOpenInbox } = deltaBridge;
  if (!pulseCount && !readyDrafts) return;
  const label = pulseCount > 0 ? t("finishDeltaPulse", { n: pulseCount }) : t("finishInboxBridge", { n: readyDrafts });
  const btn = container.createEl("button", { cls: "cw-delta-bridge", text: label });
  btn.onclick = () => onOpenInbox(pulseCount > 0);
}
function renderFinishCard(view, box, { done, goal, wrappedUp, isPlay, recap, dayPlay, quests, today, deltaBridge, onMore, onResumeGoal }) {
  const met = done >= goal;
  box.empty();
  box.className = "cw-finish" + (met ? " is-met" : "") + (isPlay ? " is-recap" : "");
  if (met || isPlay && wrappedUp) drawCheckSvg(box);
  const title = met ? t("finishMet", { goal }) : wrappedUp ? t("finishWrap") : t("finish");
  const hint = met ? t("finishMetHint") : wrappedUp ? t("finishWrapHint") : t("finishHint");
  box.createDiv({ cls: "cw-finish-t", text: title });
  box.createDiv({ cls: "cw-hint", text: hint });
  if (!isPlay) {
    renderDeltaBridge(box, deltaBridge);
    const btns2 = box.createDiv({ cls: "cw-finish-btns" });
    btns2.createEl("button", { text: t("more10") }).onclick = () => onMore(10);
    if (wrappedUp && !met && onResumeGoal) btns2.createEl("button", { text: t("resumeGoal") }).onclick = onResumeGoal;
    return;
  }
  const fallback = dayPlayToRecap(dayPlay);
  const hasSession = recap && (recap.answered || recap.burned || recap.helped || recap.leeches);
  const r = hasSession ? recap : fallback || recap || { answered: 0, ms: 0, rescued: 0, milestones: 0, burned: 0, helped: 0, leeches: 0, subjects: {}, oldest: null };
  const card = box.createDiv({ cls: "cw-recap" + (met ? " is-met" : "") });
  const head = card.createDiv({ cls: "cw-recap-head" });
  head.createSpan({ cls: "cw-recap-stamp", text: `Card Walk · ${today}` });
  const steps = r.answered || done, mins = r.ms > 0 ? Math.max(1, Math.round(r.ms / 6e4)) : 0;
  const statsText = mins ? t("recapStats", { n: steps, m: mins }) : t("recapStepsOnly", { n: steps });
  head.createSpan({ cls: "cw-recap-stats", text: statsText });
  const hiTexts = [];
  if (r.rescued) hiTexts.push(t("recapRescued", { n: r.rescued }));
  if (r.milestones) hiTexts.push(t("recapMilestones", { n: r.milestones }));
  if (r.helped) hiTexts.push(t("recapHelped", { n: r.helped }));
  if (r.burned) hiTexts.push(t("recapBurned", { n: r.burned }));
  if (r.leeches) hiTexts.push(t("recapLeeches", { n: r.leeches }));
  if (quests?.done > 0) hiTexts.push(t("recapQuests", { d: quests.done, total: quests.total }));
  if (hiTexts.length) {
    const chips = card.createDiv({ cls: "cw-recap-chips" });
    hiTexts.forEach((tx, i) => chips.createSpan({ cls: "cw-recap-chip", text: tx }).setCssStyles({ animationDelay: `${120 + i * 60}ms` }));
  }
  let oldestText = "";
  if (r.oldest) {
    const prefix = r.oldest.prevIvl != null && r.oldest.prevIvl >= 14 ? t("recapOldestDays", { d: Math.round(r.oldest.prevIvl) }) : t("recapOldestLate");
    oldestText = r.oldest.title ? `${prefix} · ${r.oldest.title}` : prefix;
    card.createEl("button", { cls: "cw-recap-oldest", text: oldestText }).onclick = (evt) => {
      const f = view.app.vault.getAbstractFileByPath(r.oldest.path);
      if (f) openAt(view.app, f, r.oldest.line || 0, evt);
    };
  }
  const subjEntries = Object.entries(r.subjects || {}).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  if (subjEntries.length >= 2) {
    const total = subjEntries.reduce((s, [, n]) => s + n, 0), hues = [228, 152, 34, 275, 195, 12];
    const bar = card.createDiv({ cls: "cw-recap-bar", attr: { "aria-label": subjEntries.map(([k, n]) => `${k} ${n}`).join(" · ") } });
    subjEntries.forEach(([name, count], i) => {
      bar.createSpan({ cls: "cw-recap-seg", attr: { "aria-label": `${name}: ${count}` } }).setCssStyles({ width: `${count / total * 100}%`, backgroundColor: `hsl(${hues[i % hues.length]}, 55%, 64%)` });
    });
  }
  renderUpcomingHill(card, view.plugin.scheduler.upcomingDue(7));
  renderDeltaBridge(card, deltaBridge);
  const btns = card.createDiv({ cls: "cw-finish-btns" });
  btns.createEl("button", { text: t("more5") }).onclick = () => onMore(5);
  btns.createEl("button", { text: t("more10") }).onclick = () => onMore(10);
  if (wrappedUp && !met && onResumeGoal) btns.createEl("button", { text: t("resumeGoal") }).onclick = onResumeGoal;
  btns.createEl("button", { text: t("recapCopy"), cls: "cw-btn-quiet" }).onclick = async () => {
    const text = formatRecapCopy({ header: `Card Walk · ${today} (${title})`, stats: statsText, highlights: hiTexts, oldest: oldestText });
    try {
      await window.navigator?.clipboard?.writeText(text);
      new import_obsidian7.Notice(t("recapCopied"));
    } catch (e) {
      new import_obsidian7.Notice(t("tutorCopyFail", { e: e?.message || e }));
    }
  };
}

// src/focus.js
var import_obsidian8 = require("obsidian");
var FocusController = class {
  constructor(view) {
    this.view = view;
    this.focused = false;
    this.handlers = [];
    this.ro = new ResizeObserver(() => this.recenter());
  }
  dispose() {
    this.ro.disconnect();
    this.unbindKeys();
  }
  unbindKeys() {
    const scope = this.view.scope;
    for (const h of this.handlers) scope?.unregister(h);
    this.handlers = [];
  }
  bindKeys() {
    this.unbindKeys();
    const v = this.view, hm = v.app.hotkeyManager;
    const keysOf = (id, fallback) => hm?.getHotkeys?.(id) || hm?.getDefaultHotkeys?.(id) || fallback;
    const bind = (keys, fn) => (keys || []).map((h) => v.scope.register(h.modifiers || [], h.key, () => {
      fn();
      return false;
    }));
    this.handlers = [
      ...bind(keysOf("bullet:zoom-in", [{ modifiers: ["Alt", "Mod"], key: "ArrowRight" }]), () => this.enter()),
      ...bind(keysOf("bullet:zoom-out", [{ modifiers: ["Alt", "Mod"], key: "ArrowLeft" }]), () => this.exit())
    ];
  }
  onEscape(evt, viewType) {
    if (!this.focused || evt.key !== "Escape" || evt.metaKey || evt.ctrlKey || evt.altKey || evt.shiftKey || evt.isComposing) return;
    if (typeof evt.target?.closest === "function" && evt.target.closest(".cw-tutor-drawer, .cw-draft-ed, .cw-tutor-save")) return;
    if (this.view.app.workspace.getActiveViewOfType(viewType) !== this.view) return;
    this.exit();
    evt.preventDefault();
    evt.stopPropagation();
  }
  enter() {
    const v = this.view;
    const sel = v.selected?.isConnected && v.selected.matches(LIVE_SEL) ? v.selected : null;
    const c = sel || v.contentEl.querySelector(LIVE_SEL);
    if (!c) {
      new import_obsidian8.Notice(t("noFocus"));
      return;
    }
    if (this.focused && c.hasClass("is-focus")) return;
    const before = c.getBoundingClientRect().top;
    this.focused = true;
    v.contentEl.addClass("cw-focus-mode");
    this.focusOn(c, before);
  }
  focusOn(c, before, dir = 1) {
    const v = this.view, el = v.contentEl;
    el.querySelectorAll(".cw-walk.is-focus").forEach((x) => {
      if (x !== c) {
        x.removeClass("is-focus", "has-more");
        x.setCssStyles({ marginTop: "" });
      }
    });
    c.addClass("is-focus");
    c.toggleClass("has-more", el.querySelectorAll(LIVE_SEL).length > 1 || !!v.walkQueue?.length);
    v.select(c);
    el.scrollTop = 0;
    this.place(c);
    if (before == null) flipIn(c, dir);
    else glide(c, before - c.getBoundingClientRect().top);
    this.ro.disconnect();
    this.ro.observe(el);
    this.ro.observe(c);
  }
  place(c) {
    c.setCssStyles({ marginTop: "" });
    const el = this.view.contentEl;
    const topOf = () => {
      let y2 = 0, n = c;
      for (; n && n !== el; n = n.offsetParent) y2 += n.offsetTop;
      return n === el ? y2 : null;
    };
    const y = topOf();
    if (y == null) return;
    const want = el.scrollTop + (el.clientHeight - c.offsetHeight) / 2;
    if (want <= y) return;
    const base = parseFloat(getComputedStyle(c).marginTop) || 0;
    let push = base + want - y;
    c.setCssStyles({ marginTop: Math.round(push) + "px" });
    push += want - topOf();
    c.setCssStyles({ marginTop: Math.round(Math.max(0, push)) + "px" });
  }
  recenter() {
    const c = this.focused && this.view.contentEl.querySelector(".cw-walk.is-focus:not(.is-exiting)");
    if (!c) return;
    const before = c.offsetTop;
    this.place(c);
    if (!c.getAnimations?.().length) glide(c, before - c.offsetTop);
  }
  flipOut(c, dir = 1) {
    if (!c?.isConnected || !c.animate || reducedMotion()) return;
    const el = this.view.contentEl, box = el.getBoundingClientRect(), r = c.getBoundingClientRect();
    const ghost = c.cloneNode(true);
    ghost.className = "cw-card cw-flip-ghost";
    ghost.setCssStyles({
      top: `${r.top - box.top - el.clientTop + el.scrollTop}px`,
      left: `${r.left - box.left - el.clientLeft}px`,
      width: `${r.width}px`,
      height: `${r.height}px`,
      marginTop: "0"
    });
    el.appendChild(ghost);
    const origin = dir > 0 ? "50% 0%" : "50% 100%";
    ghost.animate([
      { transform: flipPose(0, 0), transformOrigin: origin, opacity: 1 },
      { transform: flipPose(-32 * dir, -34 * dir), transformOrigin: origin, opacity: 0 }
    ], { duration: GLIDE_MS, easing: GLIDE_EASE, fill: "forwards" }).finished.catch(() => {
    }).then(() => ghost.remove());
  }
  exit() {
    if (!this.focused) return;
    const v = this.view, el = v.contentEl;
    const c = el.querySelector(".cw-walk.is-focus");
    const before = c?.getBoundingClientRect().top;
    this.focused = false;
    this.ro.disconnect();
    el.removeClass("cw-focus-mode");
    if (!c) return;
    c.removeClass("is-focus", "has-more");
    c.setCssStyles({ marginTop: "" });
    c.scrollIntoView({ block: "nearest" });
    glide(c, before - c.getBoundingClientRect().top);
    if (!reducedMotion()) {
      for (const x of el.querySelectorAll(".cw-sec, .cw-walk")) {
        if (x !== c && x !== c.parentElement) x.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: GLIDE_MS, easing: "ease" });
      }
    }
  }
};

// src/gamepad.js
var GamepadController = class {
  constructor(view, viewType) {
    this.view = view;
    this.viewType = viewType;
    this.raf = null;
    this.prev = /* @__PURE__ */ new Map();
    this.lastStickDir = 0;
    this.lastActAt = 0;
    this.bound = false;
  }
  bind() {
    if (this.bound) return;
    this.bound = true;
    this.view.registerDomEvent(window, "gamepadconnected", () => this.sync());
    this.view.registerDomEvent(window, "gamepaddisconnected", () => this.sync());
  }
  pads() {
    try {
      const list = window.navigator?.getGamepads?.();
      return list ? [...list].filter((g) => g && g.connected) : [];
    } catch {
      return [];
    }
  }
  sync() {
    this.bind();
    if (!this.view.plugin.settings.gamepadEnabled || !this.pads().length) {
      this.stop();
      return;
    }
    if (this.raf == null) this.raf = requestAnimationFrame(() => this.tick());
  }
  stop() {
    if (this.raf != null) {
      cancelAnimationFrame(this.raf);
      this.raf = null;
    }
    this.prev.clear();
    this.lastStickDir = 0;
  }
  dispose() {
    this.stop();
  }
  activeCard() {
    const v = this.view;
    const cur = v.selected?.isConnected && v.selected.matches(LIVE_SEL) ? v.selected : null;
    if (cur) return cur;
    const first = v.contentEl.querySelector(LIVE_SEL);
    if (first) v.select(first, true);
    return first;
  }
  fire(action) {
    if (!action) return;
    const now = performance.now();
    if (now - this.lastActAt < 140) return;
    this.lastActAt = now;
    const v = this.view;
    if (action.type === "nav") {
      v.stepCard(action.dir);
      return;
    }
    if (action.type === "back") {
      v.back();
      return;
    }
    if (action.type === "focus") {
      if (v.focus.focused) v.focus.exit();
      else v.focus.enter();
      return;
    }
    const c = this.activeCard();
    if (!c) return;
    const btn = action.type === "reveal" ? c.querySelector(".cw-reveal") : c.querySelector(`.cw-ease.is-${action.ease}`);
    if (btn && !btn.disabled) btn.click();
  }
  tick() {
    this.raf = null;
    const v = this.view, p = v.plugin;
    if (!p.settings.gamepadEnabled) {
      this.stop();
      return;
    }
    const pads = this.pads();
    if (!pads.length) {
      this.stop();
      return;
    }
    const ae = v.contentEl?.ownerDocument?.activeElement;
    const canAct = !document.hidden && v.activeMode !== "inbox" && v.activeMode !== "tutor" && v.app.workspace.getActiveViewOfType(this.viewType) === v && !(typeof ae?.closest === "function" && ae.closest("input, textarea, select, [contenteditable='true']"));
    const activeIndices = /* @__PURE__ */ new Set();
    for (const pad of pads) {
      activeIndices.add(pad.index);
      const prevBtns = this.prev.get(pad.index) || [];
      const curBtns = pad.buttons.map((b) => !!b?.pressed);
      if (canAct) {
        const c = this.activeCard();
        const opts = { revealed: !!c?.cwState?.st?.revealed, simpleRating: !!p.settings.simpleRating };
        for (let i = 0; i < curBtns.length; i++) {
          if (curBtns[i] && !prevBtns[i]) {
            this.fire(mapGamepadAction(i, opts));
          }
        }
      }
      this.prev.set(pad.index, curBtns);
      const ay = Number(pad.axes?.[1]) || 0;
      const dir = ay < -0.6 ? -1 : ay > 0.6 ? 1 : 0;
      if (Math.abs(ay) < 0.35) this.lastStickDir = 0;
      else if (canAct && dir && dir !== this.lastStickDir) {
        this.lastStickDir = dir;
        this.fire({ type: "nav", dir });
      }
    }
    for (const k of this.prev.keys()) if (!activeIndices.has(k)) this.prev.delete(k);
    this.raf = requestAnimationFrame(() => this.tick());
  }
};

// src/sync-panel.js
var import_obsidian9 = require("obsidian");
function renderSync(view) {
  const el = view.syncEl;
  if (!el?.isConnected) return;
  const p = view.plugin;
  if (p.scheduler?.isLocal()) {
    el.empty();
    el.className = "cw-sync is-ok is-off";
    const line2 = el.createDiv({ cls: "cw-sync-line" });
    line2.createSpan({ cls: "cw-dot" });
    line2.createSpan({ cls: "cw-sync-text", text: t("localModeStatus") });
    if (p.ankiOffer) {
      const box = el.createDiv({ cls: "cw-anki-offer" });
      box.createDiv({ cls: "cw-anki-offer-text", text: t(p.ankiOffer === "live" ? "ankiOfferLive" : "ankiOfferVault") });
      const btns = box.createDiv({ cls: "cw-anki-offer-btns" });
      btns.createEl("button", { cls: "cw-btn mod-cta", text: t("ankiOfferYes") }).addEventListener("click", () => p.setSchedulerMode("anki"));
      btns.createEl("button", { cls: "cw-btn", text: t("ankiOfferNo") }).addEventListener("click", () => p.dismissAnkiOffer());
    }
    return;
  }
  const v = p.sync.statusView();
  el.empty();
  el.className = `cw-sync is-${v.level}`;
  const line = el.createDiv({ cls: "cw-sync-line" });
  line.createSpan({ cls: "cw-dot" });
  line.createSpan({ cls: "cw-sync-text", text: v.text });
  if (p.sync.relay.on) line.createSpan({ cls: "cw-sync-caret", text: view.syncOpen ? "▾" : "▸" });
  if (v.sub) el.createDiv({ cls: "cw-sync-sub", text: v.sub });
  if (v.hint) el.createDiv({ cls: "cw-sync-hint", text: v.hint });
  line.onclick = () => {
    if (!p.sync.relay.on) return;
    view.syncOpen = !view.syncOpen;
    if (view.syncOpen) p.sync.poll();
    renderSync(view);
  };
  if (view.syncOpen && p.sync.relay.on) renderSyncDetail(view, el.createDiv({ cls: "cw-sync-detail" }));
}
function renderSyncDetail(view, box) {
  const p = view.plugin, now = Date.now();
  box.createDiv({ cls: "cw-sync-h", text: t("devices") });
  for (const [id, d] of Object.entries(p.sync.devices || {}).sort((a, b) => b[1].at - a[1].at)) {
    const row = box.createDiv({ cls: "cw-dev" + (now - d.at < (d.kind === "mobile" ? PHONE_ACTIVE_MS : ONLINE_MS) ? " is-on" : "") });
    row.createSpan({ text: (d.kind === "mobile" ? "📱 " : "💻 ") + (d.name || id) + (id === p.local.dev ? t("thisDev") : "") });
    row.createSpan({ cls: "cw-dev-at", text: ago(d.at) + (d.kind === "desktop" ? ` · ${d.anki ? t("ankiOn") : t("ankiOff")}` : "") });
  }
  box.createDiv({ cls: "cw-sync-h", text: t("recent") });
  const list = p.sync.recentAnswers();
  if (!list.length) {
    box.createDiv({ cls: "cw-hint", text: t("none") });
    return;
  }
  const step = (st, label, done, warn) => st.createSpan({ cls: "cw-stage" + (done ? " is-done" : "") + (warn ? " is-bad" : ""), text: label });
  for (const x of list.slice(0, 30)) {
    const row = box.createDiv({ cls: "cw-ans" }), stage = x.state;
    row.createSpan({ cls: "cw-ans-at", text: (0, import_obsidian9.moment)(x.at).format("HH:mm") });
    row.createSpan({ cls: `cw-ans-ease is-${x.ease}`, text: t("ease" + x.ease) });
    row.createSpan({ cls: "cw-ans-dev", text: p.sync.devName(x.dev) });
    const st = row.createSpan({ cls: "cw-stages" });
    step(st, t("stSaved"), true);
    st.createSpan({ cls: "cw-stage-sep", text: "→" });
    step(st, t("stUp"), stage !== "local");
    st.createSpan({ cls: "cw-stage-sep", text: "→" });
    step(
      st,
      stage === "rejected" ? t("rejectedAs", { e: x.err || "" }) : stage === "applied" ? `${t("stAnki")} · ${x.ivl ? t("ivl", { n: x.ivl }) : t("ivl0")}` : t("stAnki"),
      stage === "applied",
      stage === "rejected"
    );
  }
}

// src/harvest-view.js
var import_obsidian13 = require("obsidian");

// src/inbox-tools.js
var import_obsidian11 = require("obsidian");

// src/ui-shared.js
var import_obsidian10 = require("obsidian");
var UNDO_TTL_MS = 30 * 1e3;
var UNDO_STACK_MAX = 10;
var undoStack = [];
function pruneUndoStack(now = Date.now()) {
  for (let i = undoStack.length - 1; i >= 0; i--) {
    if (now - undoStack[i].at > UNDO_TTL_MS) undoStack.splice(i, 1);
  }
}
async function triggerLastUndo() {
  pruneUndoStack();
  const entry = undoStack.pop();
  return entry ? entry.run() : false;
}
function undoNotice(msg, undoFn) {
  if (!undoFn) {
    new import_obsidian10.Notice(msg);
    return;
  }
  let used = false;
  const entry = {
    at: Date.now(),
    run: async () => {
      if (used) return false;
      used = true;
      const idx = undoStack.indexOf(entry);
      if (idx >= 0) undoStack.splice(idx, 1);
      const ok = await undoFn();
      new import_obsidian10.Notice(t(ok ? "undone" : "cantUndo"));
      return !!ok;
    }
  };
  pruneUndoStack(entry.at);
  if (undoStack.length >= UNDO_STACK_MAX) undoStack.shift();
  undoStack.push(entry);
  new import_obsidian10.Notice(createFragment((f) => {
    f.appendText(msg);
    f.createEl("button", { text: t("undo") }).onclick = () => entry.run();
  }), 1e4);
}
function exitTriageRow(view, rowEl, selector = ".cw-harvest-item, .cw-triage-card") {
  if (!rowEl?.isConnected) {
    view.render();
    return;
  }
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
function restoreTriageSelection(view, scopeEl, selector) {
  const items = [...scopeEl.querySelectorAll(selector)].filter((el) => !el.hasClass("is-leaving"));
  if (!items.length || view.selected?.isConnected) return;
  const hasIdx = Number.isInteger(view._wantSelectIdx);
  const idx = hasIdx ? Math.min(Math.max(0, view._wantSelectIdx), items.length - 1) : 0;
  view._wantSelectIdx = null;
  view.select(items[idx], hasIdx && idx > 0);
}
function bindDraftKeys(ta, { onSubmit, onCancel } = {}) {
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
      { transform: "none" }
    ], { duration: 150, easing: GLIDE_EASE });
  }
  btn.click();
  return true;
}
function handleViewKey(view, evt, ViewClass) {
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
    const btn2 = cur.querySelector(`button[data-action="${act.type}"]`);
    if (btn2 && !btn2.disabled) {
      evt.preventDefault();
      view.select(cur, true);
      springClick(btn2);
    }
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
    const btn2 = act.type === "promoteNow" ? cur.querySelector('button[data-action="promoteNow"]') || cur.querySelector('button[data-action="promote"]') : cur.querySelector(`button[data-action="${act.type}"]`);
    if (btn2 && !btn2.disabled) {
      evt.preventDefault();
      view.select(cur, true);
      springClick(btn2);
    }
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
async function copyTutorPrompt(text) {
  try {
    if (!window.navigator?.clipboard?.writeText) throw new Error("clipboard unavailable");
    await window.navigator.clipboard.writeText(text);
    new import_obsidian10.Notice(t("tutorCopied"));
    return true;
  } catch (e) {
    new import_obsidian10.Notice(t("tutorCopyFail", { e: e?.message || e }));
    return false;
  }
}
function getTutorDelegator(plugin) {
  const ad = !plugin.mobile && plugin.app.plugins?.plugins?.["agent-deck"];
  return typeof ad?.api?.delegate === "function" ? ad.api.delegate : null;
}
async function dispatchToTutor(view, item, promptText) {
  const delegate = getTutorDelegator(view.plugin);
  if (!delegate) return copyTutorPrompt(promptText);
  try {
    await delegate({ file: item.file, line: item.line, newSession: true, promptSuffix: promptText, explicitVault: true });
    new import_obsidian10.Notice(t("tutorDispatched"));
    return true;
  } catch (e) {
    let copied = false;
    try {
      if (window.navigator?.clipboard?.writeText) {
        await window.navigator.clipboard.writeText(promptText);
        copied = true;
      }
    } catch {
    }
    new import_obsidian10.Notice(t("tutorDispatchFallback", { e: e?.message || e }));
    return copied;
  }
}
function buildCardTutorPrompt(it, reason) {
  const ctx = (it.ctx || []).map((x) => x.text).join(" › ");
  const pathLoc = `${it.file.path}#L${it.line + 1}`;
  return formatTutorPrompt(t("tutorPrompt"), {
    typeOrTutor: it.type || (it.kind === "card" ? t("kCard") : t("kCloze")),
    contextOrSrc: ctx ? `${pathLoc} (${ctx})` : pathLoc,
    text: cardMd(it.text),
    reason: reason || t("tutorManual")
  });
}
function bindInternalLinks(app, el, sourcePath) {
  el.addEventListener("click", (evt) => {
    const a = evt.target.closest("a.internal-link");
    if (!a) {
      if (evt.target.closest("a, img")) evt.stopPropagation();
      return;
    }
    evt.preventDefault();
    evt.stopPropagation();
    app.workspace.openLinkText(a.getAttribute("data-href") || a.getAttribute("href"), sourcePath, import_obsidian10.Keymap.isModEvent(evt));
  });
}
function formatSrcLabel(src) {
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
async function openMetaSrc(app, src, fallbackFile, fallbackLine = 0, evt = null) {
  const ref = parseSrcRef(src);
  if (!ref) {
    if (fallbackFile) await openAt(app, fallbackFile, fallbackLine, evt);
    return;
  }
  if (ref.kind === "session") {
    const ad = typeof window !== "undefined" ? app?.plugins?.plugins?.["agent-deck"] : null;
    if (ad?.api?.openSession && ref.sid && ref.sid !== "history" && ref.sid !== "side") {
      const agent = ref.client === "agy" ? "antigravity" : ref.client;
      try {
        await ad.api.openSession(agent, ref.sid);
      } catch {
      }
    }
    try {
      await window.navigator?.clipboard?.writeText(ref.raw);
    } catch {
    }
    new import_obsidian10.Notice(t("srcCopied", { s: ref.raw }));
    return;
  }
  const f = app.vault.getAbstractFileByPath(ref.path);
  if (!f) {
    new import_obsidian10.Notice(t("srcMissing", { s: ref.path }));
    return;
  }
  let line = ref.line ?? 0;
  if (ref.blockId) {
    const hit = app.metadataCache.getFileCache(f)?.blocks?.[ref.blockId]?.position?.start?.line;
    if (hit != null) line = hit;
    else new import_obsidian10.Notice(t("srcFallback"));
  }
  await openAt(app, f, line, evt);
}
function renderSrcLink(view, wrap, item) {
  const src = item.meta?.src;
  if (!src) return;
  const a = wrap.createEl("button", { cls: "cw-src-link", text: formatSrcLabel(src), attr: { "aria-label": src, title: src } });
  a.onclick = (evt) => {
    evt.stopPropagation();
    openMetaSrc(view.app, src, item.file, item.line, evt);
  };
}
function renderChipRow(parent, cls, chips, onSelect) {
  const row = parent.createDiv({ cls });
  for (const ch of chips) {
    const b = row.createEl("button", { cls: "cw-subject" + (ch.active ? " is-active" : "") + (ch.paused ? " is-paused" : "") });
    b.createSpan({ text: ch.paused ? `⏸ ${ch.label}` : ch.label });
    b.createSpan({ cls: "cw-subject-n", text: String(ch.count) });
    b.onclick = () => onSelect(ch.val);
  }
  return row;
}
function renderPacingSlot(view, sec, pool, stale) {
  const p = view.plugin, slot = sec.createDiv();
  p.scheduler.recentAddedCount(pool).then((cnt) => {
    if (stale() || !slot.isConnected || cnt == null) return;
    const goal = p.tracker.goalTarget();
    if (cnt / 14 * 8 > goal) slot.createDiv({ cls: "cw-pacing-hint", text: t("pacingHint", { c: cnt, g: goal }) });
  });
}
function renderSubjectChips(view, sec, { subs, mode, paused, pool, since, canDraw }) {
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
  renderChipRow(sec, "cw-subjects", chips, (m) => {
    p.local.walkMode = m;
    p.saveLocal();
    view.render();
  });
}
function renderTypeChips(view, sec, { typeRules, typeFilter, pool, since, subj, canDraw }) {
  if (!typeRules.length) return;
  const p = view.plugin, list = allCards(pool).filter((it) => !it.lang && it.at >= since && (!subj || p.subjects.of(it) === subj) && canDraw(it));
  const counts = {};
  for (const it of list) if (it.type) counts[it.type] = (counts[it.type] || 0) + 1;
  const chips = [{ val: "", label: t("all"), count: list.length, active: typeFilter === "", paused: false }];
  for (const r of typeRules) {
    const k = counts[r.name] || 0;
    if (k || typeFilter === r.name) chips.push({ val: r.name, label: r.name, count: k, active: typeFilter === r.name, paused: false });
  }
  renderChipRow(sec, "cw-subjects cw-types", chips, (val) => {
    p.local.walkType = val;
    p.saveLocal();
    view.render();
  });
}

// src/inbox-tools.js
async function queueWalkCard(view, it, reason) {
  const p = view.plugin;
  const res = await queueTutorItem(p, { text: it.text, src: `${it.file.path}#L${it.line + 1}`, reason, todayIso: p.tracker.businessDay() });
  if (!res.ok) {
    new import_obsidian11.Notice(t(res.reason, { p: res.targetPath || "" }));
    return false;
  }
  p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", 1));
  for (const v of p.views()) v.updateGoal();
  undoNotice(t("queuedTutorMsg"), async () => {
    const ok = await res.undo();
    if (ok) {
      p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", -1));
      for (const v of p.views()) v.updateGoal();
    }
    return ok;
  });
  return true;
}
async function triggerMarkHelped(view, it, cardEl, anchorEl, { badgeEl = null, onChanged = null } = {}) {
  const p = view.plugin;
  const res = await logHelpedCard(p, it, p.tracker.businessDay());
  if (!res.ok) return false;
  await onChanged?.();
  recordSessionHelped(view.recap, 1);
  p.recordDayPlay((dp) => recordDayCount(dp, "helped", 1));
  for (const v of p.views()) v.updateGoal();
  playTriageFx(view, anchorEl || cardEl, "star");
  if (p.isPlayMode()) {
    if (cardEl) flashCardSweep(cardEl);
    if (badgeEl) FX.pulsePill(badgeEl);
  }
  undoNotice(t("markedHelpedMsg"), async () => {
    const ok = await res.undo();
    if (ok) {
      await onChanged?.();
      recordSessionHelped(view.recap, -1);
      p.recordDayPlay((dp) => recordDayCount(dp, "helped", -1));
      for (const v of p.views()) v.updateGoal();
    }
    return ok;
  });
  return true;
}
function renderLeechBar(view, cardEl, st, onUncard) {
  cardEl.querySelector(".cw-leech")?.remove();
  const p = view.plugin, lt = Math.max(0, Number(p.settings.leechThreshold) || 0), lapses = Number(st.card?.lapses) || 0;
  if (!st.revealed || st.answered || !lt || lapses < lt) return;
  const bar = cardEl.createDiv({ cls: "cw-leech" });
  bar.createSpan({ cls: "cw-leech-msg", text: t(p.isPlayMode() ? "leechPlayMsg" : "leechMsg", { n: lapses }) });
  const btns = bar.createSpan({ cls: "cw-leech-btns" });
  btns.createEl("button", { text: t("copyTutor") }).onclick = async (evt) => {
    evt.stopPropagation();
    const r = evt.currentTarget.getBoundingClientRect();
    if (await copyTutorPrompt(buildCardTutorPrompt(st.it, t("leechMsg", { n: lapses })))) tryResolveLeech(view, cardEl, st, r);
  };
  if (getTutorDelegator(p)) {
    btns.createEl("button", { text: t("dispatchTutor") }).onclick = async (evt) => {
      evt.stopPropagation();
      const r = evt.currentTarget.getBoundingClientRect();
      if (await dispatchToTutor(view, st.it, buildCardTutorPrompt(st.it, t("leechMsg", { n: lapses })))) tryResolveLeech(view, cardEl, st, r);
    };
  }
  if (trimSlashes(p.settings.inboxFolder || "")) {
    btns.createEl("button", { text: t("queueTutorShort") }).onclick = async (evt) => {
      evt.stopPropagation();
      const r = evt.currentTarget.getBoundingClientRect();
      if (await queueWalkCard(view, st.it, t("leechMsg", { n: lapses }))) tryResolveLeech(view, cardEl, st, r);
    };
  }
  if (p.scheduler.canSuspendCard && st.card?.cardId) {
    btns.createEl("button", { text: t("suspendOne") }).onclick = async (evt) => {
      evt.stopPropagation();
      const r = evt.currentTarget.getBoundingClientRect();
      try {
        const res = await p.scheduler.suspendCard(st.card.cardId);
        if (!p.scheduler.isLocal()) p.sync.snapSoon();
        p.recordDayPlay((dp) => recordDayCount(dp, "pruned", 1));
        tryResolveLeech(view, cardEl, st, r);
        for (const v of p.views()) v.updateGoal();
        undoNotice(t("suspendedOne"), async () => {
          const ok = await res.undo();
          if (ok) {
            p.recordDayPlay((dp) => recordDayCount(dp, "pruned", -1));
            for (const v of p.views()) v.updateGoal();
          }
          return ok;
        });
        st.done?.();
      } catch (e) {
        new import_obsidian11.Notice(t("notRecorded", { e: e.message || e }));
      }
    };
  }
  btns.createEl("button", { text: t("uncardShort") }).onclick = (evt) => {
    evt.stopPropagation();
    onUncard();
  };
}
function addToMergeBasket(view, it) {
  if (!it) return;
  const basket = view._mergeCards || (view._mergeCards = []);
  const uid = `${it.file.path}#L${it.line}`;
  if (basket.some((x) => `${x.file.path}#L${x.line}` === uid)) {
    new import_obsidian11.Notice(t("mergeBasketDup"));
    return;
  }
  if (basket.length >= MERGE_BASKET_MAX) {
    new import_obsidian11.Notice(t("mergeBasketFull"));
    return;
  }
  basket.push(it);
  view._mergeMode = true;
  new import_obsidian11.Notice(t("mergeAddedMsg"));
}
function renderInboxQuickAdd(view, sec, todayIso) {
  const p = view.plugin, wrap = sec.createDiv({ cls: "cw-inbox-add" });
  const row = wrap.createDiv({ cls: "cw-tutor-add" });
  let beliefMode = !!view._inboxBeliefMode;
  const singleInp = row.createEl("input", { attr: { type: "text", placeholder: t("inboxAddPlaceholder") } });
  const pairBox = row.createDiv({ cls: "cw-belief-pair" });
  const beforeInp = pairBox.createEl("input", { attr: { type: "text", placeholder: t("inboxBeliefBefore") } });
  const afterInp = pairBox.createEl("input", { attr: { type: "text", placeholder: t("inboxBeliefAfter") } });
  const modeBtn = row.createEl("button", { text: t("inboxBeliefToggle"), cls: "cw-btn-quiet" });
  const addBtn = row.createEl("button", { text: t("tutorAddBtn"), cls: "mod-cta" });
  const syncMode = () => {
    modeBtn.toggleClass("is-active", beliefMode);
    singleInp.setCssStyles({ display: beliefMode ? "none" : "" });
    pairBox.setCssStyles({ display: beliefMode ? "" : "none" });
  };
  syncMode();
  modeBtn.onclick = () => {
    beliefMode = view._inboxBeliefMode = !beliefMode;
    syncMode();
    (beliefMode ? beforeInp : singleInp).focus();
  };
  const submit = async () => {
    if (addBtn.disabled) return;
    const today = todayIso || p.tracker.businessDay(), lc = lang(), reasonLabel = t("manualCapture");
    let draft, key;
    if (beliefMode) {
      const b = beforeInp.value.trim(), a = afterInp.value.trim();
      if (!b || !a) return;
      key = deltaKey(`manual
belief
${b}
${a}`);
      draft = buildBeliefTemplate(b, a, { coolIso: today, key, reasonLabel, langCode: lc });
    } else {
      const raw = singleInp.value.trim();
      if (!raw) return;
      key = deltaKey(`manual
${today}
${raw}`);
      const arrow = splitBeliefArrow(raw);
      if (arrow) {
        draft = buildBeliefTemplate(arrow.before, arrow.after, { coolIso: today, key, reasonLabel, langCode: lc });
      } else {
        const isCard = /(?:^|\s)#(?:card|flashcard|reversed)\b|==[^=\n]+==/i.test(raw);
        const cls = classifyQuestion(raw, { mode: "journal", customRules: getCustomRuleSet(p.settings) });
        draft = isCard ? normalizeLlmDraft(raw, { src: "", key, seen: 1 }, { coolIso: today, reasonLabel }) : buildTemplateDraft({ text: raw, src: "", key, seen: 1, conceptHint: cls?.conceptHint || "", query: cls?.queryHint || "", suggestedType: cls?.suggestedType || "#ct/term" }, { coolIso: today, style: "card", reasonLabel });
      }
    }
    addBtn.disabled = true;
    const rect = addBtn.getBoundingClientRect();
    try {
      const res = await saveInboxDraft(p, draft, { dateIso: today, key });
      if (!res.ok) {
        new import_obsidian11.Notice(t(res.reason, { p: res.targetPath || "" }));
        return;
      }
      beforeInp.value = "";
      afterInp.value = "";
      singleInp.value = "";
      p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", 1));
      for (const v of p.views()) v.updateGoal();
      playTriageFx(view, rect, "draft");
      undoNotice(t("harvestSaved", { p: res.path }), async () => {
        const ok = await res.undo();
        if (ok) {
          p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", -1));
          for (const v of p.views()) v.updateGoal();
        }
        view.render();
        return ok;
      });
      view.render();
    } finally {
      if (addBtn.isConnected) addBtn.disabled = false;
    }
  };
  addBtn.onclick = submit;
  for (const el of [singleInp, beforeInp, afterInp]) {
    el.addEventListener("keydown", (evt) => {
      if (evt.key === "Enter" && !evt.isComposing) {
        evt.preventDefault();
        submit();
      }
    });
  }
}
function renderInboxBudgetBar(view, sec, todayIso, hasItems = false) {
  const p = view.plugin, bar = sec.createDiv({ cls: "cw-budget-bar" });
  const info = bar.createSpan({ cls: "cw-budget-info" });
  const budget = Math.max(0, Number(p.settings.inboxWeeklyBudget) || 0);
  readAlphaSummary(p, todayIso).then(({ weeklyPromoted, totalHelped }) => {
    if (!info.isConnected) return;
    info.empty();
    if (budget > 0) {
      const chip = info.createSpan({ cls: "cw-hint" + (weeklyPromoted >= budget ? " is-over" : ""), text: t("budgetLabel", { n: weeklyPromoted, max: budget }) });
      if (weeklyPromoted >= budget) chip.createSpan({ cls: "cw-budget-warn", text: " " + t("budgetFull") });
    }
    if (totalHelped > 0) {
      info.createSpan({ cls: "cw-alpha-chip cw-alpha-total", text: t("alphaHitChip", { n: totalHelped }) });
    }
  });
  const right = bar.createSpan({ cls: "cw-budget-acts" });
  if (hasItems && !p.mobile) right.createSpan({ cls: "cw-hint cw-inbox-keys", text: t("inboxKeysHint") });
  const basketCount = view._mergeCards?.length || 0;
  const mLabel = t(view._mergeMode ? "mergeCancelBtn" : "mergeToggleBtn") + (!view._mergeMode && basketCount ? ` (${basketCount})` : "");
  right.createEl("button", { text: mLabel, cls: "cw-btn-quiet" + (view._mergeMode ? " is-active" : "") }).onclick = () => {
    view._mergeMode = !view._mergeMode;
    if (!view._mergeMode) {
      view._mergeDraftIds?.clear();
      view._mergePreview = "";
    }
    view.render();
  };
}
function renderPasteExtractBox(view, box, todayIso) {
  const p = view.plugin, wrap = box.createDiv({ cls: "cw-paste-box" });
  const ta = wrap.createEl("textarea", { attr: { rows: 4, placeholder: t("pasteChatPh") } });
  ta.value = view._pasteDraft || "";
  ta.addEventListener("input", () => {
    view._pasteDraft = ta.value;
  });
  const acts = wrap.createDiv({ cls: "cw-actions" });
  const coolIso = shiftIsoDay(todayIso, 1), inboxFolder = trimSlashes(p.settings.inboxFolder || "") || "Card Inbox";
  const lc = lang();
  let primaryBtn = null;
  if (hasTutorCredentials(p.settings)) {
    const aiBtn = acts.createEl("button", { text: t("pasteDeepAiBtn"), cls: "mod-cta" });
    primaryBtn = aiBtn;
    aiBtn.onclick = async () => {
      const raw = ta.value.trim();
      if (!raw) {
        new import_obsidian11.Notice(t("pasteEmpty"));
        return;
      }
      aiBtn.disabled = true;
      aiBtn.setText(t("harvestAiBusy"));
      try {
        const cards = await extractDeepDeltaWithLlm(p, raw, { langCode: lc, coolIso });
        if (!cards.length) {
          new import_obsidian11.Notice(t("pasteNoHits"));
          return;
        }
        view._pasteAiCards = cards;
        view.render();
      } catch (e) {
        new import_obsidian11.Notice(t("tutorErr", { e: e?.message || e }));
      } finally {
        if (aiBtn.isConnected) {
          aiBtn.disabled = false;
          aiBtn.setText(t("pasteDeepAiBtn"));
        }
      }
    };
  }
  const locBtn = acts.createEl("button", { text: t("pasteLocalBtn"), cls: hasTutorCredentials(p.settings) ? "" : "mod-cta" });
  if (!primaryBtn) primaryBtn = locBtn;
  locBtn.onclick = async () => {
    const raw = ta.value.trim();
    if (!raw) {
      new import_obsidian11.Notice(t("pasteEmpty"));
      return;
    }
    const cands = extractPastedChatCandidates(raw, {
      todayIso,
      classifyFn: classifyQuestion,
      deltaKeyFn: deltaKey,
      redactFn: redactText,
      customRules: getCustomRuleSet(p.settings)
    });
    if (!cands.length) {
      new import_obsidian11.Notice(t("pasteNoHits"));
      return;
    }
    const existingCards = allCards(await p.poolService.walk());
    const ranked = rankAndDedupeCandidates(cands, { existingCards, maxCandidates: 20, dreamQuota: 0 });
    const cur = view.harvestState?.candidates || [];
    const seen = new Set(cur.map((c) => c.key));
    const merged = [...ranked.candidates.filter((c) => !seen.has(c.key)), ...cur];
    view.harvestState = { ...view.harvestState || { startDate: todayIso, endDate: todayIso, days: 1, usedAgentDeck: false, usedBtwFeed: false, stats: {} }, candidates: merged };
    view.harvestOpen = true;
    new import_obsidian11.Notice(t("pasteFound", { n: ranked.candidates.length }));
    view.render();
  };
  acts.createEl("button", { text: t("pasteCopyPromptBtn"), cls: "cw-btn-quiet" }).onclick = () => {
    const raw = ta.value.trim();
    if (!raw) {
      new import_obsidian11.Notice(t("pasteEmpty"));
      return;
    }
    copyTutorPrompt(buildDeepDeltaPrompt(redactText(raw, 12e3), { langCode: lc, coolIso, inboxFolder }));
  };
  bindDraftKeys(ta, { onSubmit: () => primaryBtn?.click(), onCancel: () => {
    view._pasteOpen = false;
    view.render();
  } });
  const aiCards = view._pasteAiCards || [];
  if (!aiCards.length) return;
  const out = wrap.createDiv({ cls: "cw-paste-ai-out" });
  out.createDiv({ cls: "cw-hint", text: t("pasteAiSaved", { n: aiCards.length }) });
  const tas = aiCards.map((md, idx) => {
    const area = out.createEl("textarea", { attr: { rows: 3 } });
    area.value = md;
    area.addEventListener("input", () => {
      aiCards[idx] = area.value;
    });
    return area;
  });
  const saveAll = out.createEl("button", { text: t("pasteSaveAll"), cls: "mod-cta" });
  saveAll.onclick = async () => {
    saveAll.disabled = true;
    const rect = saveAll.getBoundingClientRect();
    const undos = [];
    let targetPath = "", lastErr = "", lastPath = "";
    try {
      for (const area of tas) {
        const key = parseCwMeta(area.value).key || deltaKey(`paste-ai
${area.value}`);
        const res = await saveInboxDraft(p, area.value, { dateIso: todayIso, key });
        if (res.ok) {
          undos.push(res.undo);
          targetPath = res.path;
        } else if (res.reason) {
          lastErr = res.reason;
          lastPath = res.targetPath || "";
        }
      }
      if (!undos.length) {
        if (lastErr) new import_obsidian11.Notice(t(lastErr, { p: lastPath }));
        return;
      }
      p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", undos.length));
      for (const v of p.views()) v.updateGoal();
      playTriageFx(view, rect, "draft");
      view._pasteAiCards = [];
      undoNotice(t("harvestSaved", { p: targetPath }), async () => {
        let ok = true;
        for (const fn of [...undos].reverse()) if (!await fn()) ok = false;
        if (ok) {
          p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", -undos.length));
          for (const v of p.views()) v.updateGoal();
        }
        view.render();
        return ok;
      });
      view.render();
    } finally {
      if (saveAll.isConnected) saveAll.disabled = false;
    }
  };
}
function renderMergePanel(view, sec, drafts, todayIso) {
  const basket = view._mergeCards || (view._mergeCards = []), ids = view._mergeDraftIds || (view._mergeDraftIds = /* @__PURE__ */ new Set());
  if (!view._mergeMode && !basket.length && !ids.size) return;
  const selDrafts = (drafts || []).filter((d) => ids.has(`${d.file.path}#L${d.line}`));
  const selBlocks = [...selDrafts.map((d) => d.text), ...basket.map((c) => c.text)];
  const box = sec.createDiv({ cls: "cw-card cw-merge-panel" });
  const head = box.createDiv({ cls: "cw-draft-bar" });
  head.createSpan({ cls: "cw-hint", text: basket.length ? t("mergeBasketLabel", { n: basket.length }) : t("mergeToggleBtn") });
  if (basket.length) {
    head.createEl("button", { text: t("mergeClearBasket"), cls: "cw-btn-quiet" }).onclick = () => {
      view._mergeCards = [];
      view.render();
    };
  }
  if (selBlocks.length < 2) {
    box.createDiv({ cls: "cw-hint", text: t("mergeNeedTwo") });
    return;
  }
  const p = view.plugin, coolIso = shiftIsoDay(todayIso, 1), lc = lang();
  const ta = box.createEl("textarea", { attr: { rows: 4 } });
  ta.value = view._mergePreview || buildConsolidateTemplate(selBlocks, { coolIso, langCode: lc });
  ta.addEventListener("input", () => {
    view._mergePreview = ta.value;
  });
  const genRow = box.createDiv({ cls: "cw-actions" });
  if (hasTutorCredentials(p.settings)) {
    const aiBtn = genRow.createEl("button", { text: t("mergeAiBtn"), cls: "mod-cta" });
    aiBtn.onclick = async () => {
      aiBtn.disabled = true;
      aiBtn.setText(t("harvestAiBusy"));
      try {
        ta.value = view._mergePreview = await consolidateWithLlm(p, selBlocks, { langCode: lc, coolIso });
      } catch (e) {
        new import_obsidian11.Notice(t("tutorErr", { e: e?.message || e }));
      } finally {
        if (aiBtn.isConnected) {
          aiBtn.disabled = false;
          aiBtn.setText(t("mergeAiBtn"));
        }
      }
    };
  }
  genRow.createEl("button", { text: t("mergeTplBtn"), cls: "cw-btn-quiet" }).onclick = () => {
    ta.value = view._mergePreview = buildConsolidateTemplate(selBlocks, { coolIso, langCode: lc });
  };
  genRow.createEl("button", { text: t("mergeCopyBtn"), cls: "cw-btn-quiet" }).onclick = () => copyTutorPrompt(buildConsolidatePrompt(selBlocks, { langCode: lc, coolIso }));
  const optsRow = box.createDiv({ cls: "cw-merge-opts" });
  let clearSrc = true, retireCards = false;
  if (selDrafts.length) {
    const lbl = optsRow.createEl("label");
    const chk = lbl.createEl("input", { attr: { type: "checkbox" } });
    chk.checked = true;
    chk.onchange = () => {
      clearSrc = chk.checked;
    };
    lbl.appendText(" " + t("mergeClearSrc"));
  }
  if (basket.length) {
    const lbl = optsRow.createEl("label");
    const chk = lbl.createEl("input", { attr: { type: "checkbox" } });
    chk.onchange = () => {
      retireCards = chk.checked;
    };
    lbl.appendText(" " + t("mergeRetireCards"));
  }
  const commitRow = box.createDiv({ cls: "cw-actions" });
  const saveBtn = commitRow.createEl("button", { text: t("harvestSave") });
  const promBtn = commitRow.createEl("button", { text: t("harvestPromoteNow"), cls: "mod-cta" });
  const runCommit = async (direct, btn) => {
    if (saveBtn.disabled || promBtn.disabled) return;
    saveBtn.disabled = true;
    promBtn.disabled = true;
    const rect = btn.getBoundingClientRect();
    try {
      const undos = [], key = parseCwMeta(ta.value).key || deltaKey(`merge
${ta.value}`);
      const res = direct ? await promoteBlockDirect(p, ta.value, { key, todayIso }) : await saveInboxDraft(p, ta.value, { dateIso: todayIso, key });
      if (!res.ok) {
        new import_obsidian11.Notice(t(res.reason, { p: res.targetPath || "" }));
        return;
      }
      undos.push(res.undo);
      if (clearSrc && selDrafts.length) {
        const dr = await dismissMany(p, selDrafts, todayIso);
        if (dr.ok && dr.undo) undos.push(dr.undo);
      }
      if (retireCards && basket.length) {
        const sorted = [...basket].sort((a, b) => a.file.path.localeCompare(b.file.path) || b.line - a.line);
        for (const c of sorted) {
          const ur = await p.poolService.uncard(c);
          if (ur.ok) {
            undos.push(ur.undo);
            const rr = await logRetiredCard(p, c, { tag: "merged", todayIso });
            if (rr.undo) undos.push(rr.undo);
          }
        }
      }
      p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", 1));
      for (const v of p.views()) v.updateGoal();
      playTriageFx(view, rect, direct ? "promote" : "draft");
      view._mergeCards = [];
      view._mergeDraftIds?.clear();
      view._mergePreview = "";
      view._mergeMode = false;
      undoNotice(t("mergeDoneMsg"), async () => {
        let ok = true;
        for (const fn of [...undos].reverse()) if (!await fn()) ok = false;
        if (ok) {
          p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", -undos.length));
          for (const v of p.views()) v.updateGoal();
        }
        view.render();
        return ok;
      });
      view.render();
    } finally {
      if (saveBtn.isConnected) saveBtn.disabled = false;
      if (promBtn.isConnected) promBtn.disabled = false;
    }
  };
  saveBtn.onclick = () => runCommit(false, saveBtn);
  promBtn.onclick = () => runCommit(true, promBtn);
  bindDraftKeys(ta, {
    onSubmit: () => promBtn.click(),
    onCancel: () => {
      view._mergeMode = false;
      view._mergeDraftIds?.clear();
      view._mergePreview = "";
      view.render();
    }
  });
}

// src/tutor-chat.js
var import_obsidian12 = require("obsidian");
function tutorEngineLabel(v) {
  const k = normalizeTutorEngine(v);
  if (k === "agent-deck") return t("tutorEngDeck");
  if (k === "builtin") return t("tutorEngBuiltin");
  return t("tutorEngAuto");
}
function tutorProviderLabel(v) {
  const k = normalizeTutorProvider(v);
  if (k === "anthropic") return t("sTutorProvAnthropic");
  if (k === "gemini") return t("sTutorProvGemini");
  return t("sTutorProvOpenai");
}
function tutorReason(st, lt) {
  const lapses = Number(st.card?.lapses) || 0;
  if (!st.revealed) return t("tutorBeforeReveal");
  if (lt > 0 && lapses >= lt) return t("leechMsg", { n: lapses });
  return t("tutorAfterReveal");
}
async function openCardTutor(view, cardEl, st, btn, { scenarioCheck = false } = {}) {
  const p = view.plugin;
  const hasDeck = !!getTutorDelegator(p);
  const engine = scenarioCheck && hasTutorCredentials(p.settings) ? "builtin" : resolveTutorEngine(p.settings.tutorEngine, hasDeck);
  const lt = Math.max(0, Number(p.settings.leechThreshold) || 0);
  const reason = scenarioCheck ? t("tutorScenarioReason") : tutorReason(st, lt);
  if (engine === "agent-deck") {
    if (btn) btn.disabled = true;
    try {
      if (await dispatchToTutor(view, st.it, buildCardTutorPrompt(st.it, reason))) {
        tryResolveLeech(view, cardEl, st, btn?.getBoundingClientRect?.());
      }
    } finally {
      if (btn?.isConnected) btn.disabled = false;
    }
    return;
  }
  const wasScenario = !!st.scenarioCheck;
  if (scenarioCheck) st.scenarioCheck = true;
  toggleInlineTutor(view, cardEl, st, reason, scenarioCheck ? t("scenarioKickoff") : "", { autoSendIfOpen: scenarioCheck && !wasScenario });
}
function extractCardFromReply(md) {
  for (const seg of splitFenceSegments(md)) {
    if (seg.fenced) continue;
    for (let i = 0; i < seg.lines.length; i++) {
      const l = seg.lines[i];
      if (/^\s*(?:[-*+]|\d+[.)])\s+/.test(l) && (/#(?:card|flashcard|reversed)\b/i.test(l) || /==[^=\n]+==/.test(l))) {
        const base = l.match(/^\s*/)[0].length, out = [l.trimStart()];
        for (let j = i + 1; j < seg.lines.length; j++) {
          const nl = seg.lines[j];
          if (!nl.trim() || nl.match(/^\s*/)[0].length <= base) break;
          out.push(nl.slice(base));
        }
        return out.join("\n");
      }
    }
  }
  return "";
}
function openTutorQueueChat(view, rowEl, item) {
  const st = rowEl._tutorSt || (rowEl._tutorSt = {
    it: { file: item.file, line: item.line, text: item.summary, kind: "card", type: t("tutorLabel"), ctx: [] },
    revealed: true,
    isTutorQueue: true,
    queueItem: item,
    rowEl,
    card: null,
    metaSrc: item.meta?.src || `${item.file.path}#L${item.line + 1}`,
    metaKey: item.meta?.key || ""
  });
  st.queueItem = item;
  st.rowEl = rowEl;
  toggleInlineTutor(view, rowEl, st, item.meta?.reason || t("tutorLabel"));
}
function openWildLapseTutor(view, rowEl, cand, matchedItem) {
  if (!matchedItem) new import_obsidian12.Notice(t("lapseCardMissing"));
  const it = matchedItem || { file: { path: cand.src || "Card Inbox" }, line: 0, text: cand.existingCardText || cand.text, kind: "card", type: t("tutorLabel"), ctx: [] };
  const st = rowEl._lapseTutorSt || (rowEl._lapseTutorSt = {
    it,
    revealed: true,
    isTutorQueue: !matchedItem,
    card: null,
    lapseContext: cand.text,
    metaSrc: cand.existingCardRef || cand.src || "",
    metaKey: cand.key || "",
    onReplace: matchedItem ? (nextText) => {
      matchedItem.text = nextText;
      matchedItem.end = matchedItem.line + nextText.split("\n").length - 1;
      cand.existingCardText = nextText;
    } : null
  });
  toggleInlineTutor(view, rowEl, st, t("wildLapseReason"), t("wildLapseKickoff"), { autoSendIfOpen: false });
}
function buildSystem(view, st) {
  const p = view.plugin, it = st.it;
  const ctx = (it.ctx || []).map((x) => x.text).join(" › ");
  const baseLoc = st.metaSrc || `${it.file.path}#L${it.line + 1}`;
  const pathLoc = baseLoc + (ctx ? ` (${ctx})` : "");
  return buildTutorSystemPrompt({
    langCode: lang(),
    revealed: !!st.revealed,
    isTutorQueue: !!st.isTutorQueue,
    cardMdText: cardMd(it.text),
    pathLoc,
    typeLabel: it.type || (it.kind === "card" ? t("kCard") : t("kCloze")),
    lapses: Number(st.card?.lapses) || 0,
    leechThreshold: Math.max(0, Number(p.settings.leechThreshold) || 0),
    interval: st.card?.interval ?? null,
    queue: st.card?.queue ?? 2,
    scenarioCheck: !!st.scenarioCheck,
    lapseContext: st.lapseContext || ""
  });
}
function toggleInlineTutor(view, cardEl, st, reason, promptOverride = "", { autoSendIfOpen = false } = {}) {
  const p = view.plugin;
  if (st.tutorEl?.isConnected) {
    if (autoSendIfOpen && promptOverride && hasTutorCredentials(p.settings) && !st.tutorSession?.busy && st.tutorSession?.messages?.length > 0) {
      st.tutorEl.removeClass("is-hidden");
      st.tutorSend?.(promptOverride);
      return;
    }
    const hide = !st.tutorEl.hasClass("is-hidden");
    st.tutorEl.toggleClass("is-hidden", hide);
    if (!hide) st.tutorEl.querySelector("textarea")?.focus();
    return;
  }
  const hasDeck = !!getTutorDelegator(p);
  const sess = st.tutorSession || (st.tutorSession = { messages: [], busy: false, error: "" });
  const drawer = cardEl.createDiv({ cls: "cw-tutor-drawer" });
  st.tutorEl = drawer;
  drawer.addEventListener("click", (evt) => evt.stopPropagation());
  drawer.addEventListener("mousedown", (evt) => evt.stopPropagation());
  drawer.addEventListener("keydown", (evt) => {
    if (evt.key === "Escape") {
      evt.preventDefault();
      evt.stopPropagation();
      drawer.addClass("is-hidden");
    }
  });
  const head = drawer.createDiv({ cls: "cw-tutor-head" });
  head.createSpan({ cls: "cw-tutor-title", text: "Socratic Tutor" });
  const hbtns = head.createSpan({ cls: "cw-tutor-head-btns" });
  const contentBox = drawer.createDiv({ cls: "cw-tutor-body" });
  const finishTutorAction = async (btnEl, fxKind, mainUndo, msgText, finishQueue = false) => {
    const rect = btnEl.getBoundingClientRect();
    let qDone = null;
    if (finishQueue && st.isTutorQueue && st.queueItem && !st.queueCompleted) {
      const dr = await toggleTutorDone(p, st.queueItem);
      if (dr.ok) {
        qDone = dr;
        st.queueCompleted = true;
      }
    }
    p.recordDayPlay((dp) => recordDayCount(dp, "tutorActed", 1));
    for (const v of p.views()) v.updateGoal();
    playTriageFx(view, rect, fxKind);
    undoNotice(msgText, async () => {
      let ok = await mainUndo();
      if (qDone?.undo) {
        if (await qDone.undo()) st.queueCompleted = false;
        else ok = false;
      }
      if (ok) {
        p.recordDayPlay((dp) => recordDayCount(dp, "tutorActed", -1));
        for (const v of p.views()) v.updateGoal();
      }
      if (qDone) view.render();
      return ok;
    });
    if (qDone && st.rowEl?.isConnected) exitTriageRow(view, st.rowEl, ".cw-tutor-row");
  };
  const renderBody = () => {
    contentBox.empty();
    hbtns.empty();
    const ready = hasTutorCredentials(p.settings);
    if (ready) {
      const jt = hbtns.createEl("button", { text: t("tutorJustTell"), cls: "cw-btn-quiet" });
      jt.onclick = () => sendMessage(t("tutorJustTellPrompt"));
    }
    if (hasDeck) {
      const dk = hbtns.createEl("button", { text: t("tutorToDeck"), cls: "cw-btn-quiet" });
      dk.onclick = async () => {
        if (await dispatchToTutor(view, st.it, buildCardTutorPrompt(st.it, reason))) {
          tryResolveLeech(view, cardEl, st, dk.getBoundingClientRect());
        }
      };
    }
    const cp = hbtns.createEl("button", { text: t("tutorCopyShort"), cls: "cw-btn-quiet" });
    cp.onclick = async () => {
      if (await copyTutorPrompt(buildCardTutorPrompt(st.it, reason))) {
        tryResolveLeech(view, cardEl, st, cp.getBoundingClientRect());
      }
    };
    if (ready) {
      const rs = hbtns.createEl("button", { text: "↻", cls: "cw-btn-quiet", attr: { "aria-label": t("tutorResetTip") } });
      rs.onclick = () => {
        if (!sess.busy) {
          sess.messages = [];
          sess.error = "";
          renderBody();
          startIfEmpty();
        }
      };
    }
    const cl = hbtns.createEl("button", { text: "×", cls: "cw-btn-quiet", attr: { "aria-label": t("tutorCloseTip") } });
    cl.onclick = () => {
      drawer.addClass("is-hidden");
      if (st.answered && st.deferredDone) {
        st.deferredDone = false;
        st.done?.();
      }
    };
    if (!ready) {
      const box = contentBox.createDiv({ cls: "cw-tutor-setup" });
      box.createDiv({ cls: "cw-hint", text: t("tutorNoKey") });
      const acts = box.createDiv({ cls: "cw-actions" });
      acts.createEl("button", { text: t("tutorOpenSettings"), cls: "mod-cta" }).onclick = () => {
        view.app.setting?.open?.();
        view.app.setting?.openTabById?.(p.manifest.id);
      };
      const cb = acts.createEl("button", { text: t("copyTutor") });
      cb.onclick = async () => {
        if (await copyTutorPrompt(buildCardTutorPrompt(st.it, reason))) {
          tryResolveLeech(view, cardEl, st, cb.getBoundingClientRect());
        }
      };
      if (hasDeck) {
        const db = acts.createEl("button", { text: t("dispatchTutor") });
        db.onclick = async () => {
          if (await dispatchToTutor(view, st.it, buildCardTutorPrompt(st.it, reason))) {
            tryResolveLeech(view, cardEl, st, db.getBoundingClientRect());
          }
        };
      }
      return;
    }
    const msgsEl = contentBox.createDiv({ cls: "cw-tutor-msgs" });
    const hasInbox = !!trimSlashes(p.settings.inboxFolder || "");
    for (const m of sess.messages) {
      if (m.hidden) continue;
      const bubble = msgsEl.createDiv({ cls: `cw-tutor-msg cw-md markdown-rendered is-${m.role}` });
      if (m.role === "assistant") {
        bindInternalLinks(view.app, bubble, st.it.file.path);
        import_obsidian12.MarkdownRenderer.render(view.app, m.content, bubble, st.it.file.path, view);
        if (hasInbox || !st.isTutorQueue) {
          const detected = extractCardFromReply(m.content);
          const saveBtn = bubble.createEl("button", {
            text: detected ? `✦ ${t("tutorSaveDraft")}` : t("tutorSaveDraft"),
            cls: "cw-btn-quiet cw-tutor-save-btn" + (detected ? " is-detected" : "")
          });
          saveBtn.onclick = () => {
            const old = bubble.querySelector(".cw-tutor-save");
            if (old) {
              old.remove();
              return;
            }
            const box = bubble.createDiv({ cls: "cw-tutor-save" });
            const ta2 = box.createEl("textarea", { attr: { rows: 3 } });
            const today = p.tracker.businessDay();
            const src = st.metaSrc || `${st.it.file.path}#L${st.it.line + 1}`;
            const cleanStem = stripBlockId(stripCognitiveMarks(cardText(st.it.text.split("\n")[0] || "")).replace(LIST_PREFIX_RE, "")).trim();
            const snippet = m.content.split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 2).join(" ").slice(0, 140);
            const baseMd = detected || `- ${cleanStem} #ct/correction #card
  - ${snippet}`;
            const draftKey = st.metaKey || deltaKey(`tutor
${src}
${baseMd}`);
            ta2.value = normalizeLlmDraft(baseMd, { src, key: draftKey }, { coolIso: today, reasonLabel: "Tutor" });
            ta2.focus();
            const sActs = box.createDiv({ cls: "cw-actions" });
            const setBusy = (busy) => sActs.querySelectorAll("button").forEach((b) => {
              if (b.isConnected) b.disabled = busy;
            });
            let primaryBtn = null;
            if (hasInbox) {
              const commitBtn = sActs.createEl("button", { text: t("harvestSave") });
              commitBtn.onclick = async () => {
                setBusy(true);
                try {
                  const res = await saveInboxDraft(p, ta2.value, { dateIso: today, key: draftKey });
                  if (!res.ok) {
                    new import_obsidian12.Notice(t(res.reason, { p: res.targetPath || "" }));
                    return;
                  }
                  box.remove();
                  await finishTutorAction(commitBtn, "draft", res.undo, t("harvestSaved", { p: res.path }), true);
                } finally {
                  setBusy(false);
                }
              };
              const promBtn = sActs.createEl("button", {
                text: t(st.isTutorQueue ? "tutorPromoteDone" : "harvestPromoteNow"),
                cls: st.isTutorQueue ? "mod-cta" : ""
              });
              if (st.isTutorQueue) primaryBtn = promBtn;
              promBtn.onclick = async () => {
                setBusy(true);
                try {
                  const res = await promoteBlockDirect(p, ta2.value, { key: draftKey, src, todayIso: today });
                  if (!res.ok) {
                    new import_obsidian12.Notice(t(res.reason, { p: res.targetPath || "" }));
                    return;
                  }
                  box.remove();
                  await finishTutorAction(promBtn, "promote", res.undo, t("promotedTo", { p: res.targetPath }), true);
                } finally {
                  setBusy(false);
                }
              };
            }
            if (!st.isTutorQueue) {
              const repBtn = sActs.createEl("button", { text: t("replaceCardBtn"), cls: "mod-cta" });
              primaryBtn = repBtn;
              repBtn.onclick = async () => {
                setBusy(true);
                try {
                  const prevText = st.it.text;
                  const res = await replaceCardBlock(p, st.it, ta2.value);
                  if (!res.ok) {
                    new import_obsidian12.Notice(t(res.reason, { p: res.targetPath || "" }));
                    return;
                  }
                  st.onReplace?.(res.text);
                  box.remove();
                  await finishTutorAction(repBtn, "promote", async () => {
                    const ok = await res.undo();
                    if (ok) st.onReplace?.(prevText);
                    return ok;
                  }, t("cardReplaced"), false);
                } finally {
                  setBusy(false);
                }
              };
            }
            bindDraftKeys(ta2, { onSubmit: () => primaryBtn?.click(), onCancel: () => box.remove() });
          };
        }
      } else {
        bubble.setText(m.content);
      }
    }
    if (sess.busy) msgsEl.createDiv({ cls: "cw-tutor-msg is-status", text: t("tutorThinking") });
    if (sess.error) {
      const errEl = msgsEl.createDiv({ cls: "cw-tutor-msg is-err" });
      errEl.createSpan({ text: t("tutorErr", { e: sess.error }) });
      errEl.createEl("button", { text: t("retry") }).onclick = () => retryLast();
    }
    msgsEl.scrollTop = msgsEl.scrollHeight;
    const form = contentBox.createDiv({ cls: "cw-tutor-form" });
    const ta = form.createEl("textarea", { attr: { rows: 2, placeholder: t("tutorPlaceholder") } });
    ta.disabled = sess.busy;
    const sendBtn = form.createEl("button", { text: t("tutorSend"), cls: "mod-cta" });
    sendBtn.disabled = sess.busy;
    const submit = () => {
      const text = ta.value.trim();
      if (!text || sess.busy) return;
      ta.value = "";
      sendMessage(text);
    };
    ta.addEventListener("keydown", (evt) => {
      if (evt.key === "Enter" && !evt.shiftKey && !evt.isComposing) {
        evt.preventDefault();
        submit();
      }
    });
    sendBtn.onclick = submit;
    if (!sess.busy && sess.messages.some((m) => !m.hidden)) ta.focus();
  };
  const runTurn = async () => {
    if (sess.busy) return;
    sess.busy = true;
    sess.error = "";
    renderBody();
    try {
      const apiMsgs = sess.messages.map((m) => ({ role: m.role, content: m.content }));
      const reply = await callTutorLlm(p.settings, buildSystem(view, st), apiMsgs);
      sess.messages.push({ role: "assistant", content: reply });
      tryResolveLeech(view, cardEl, st, drawer.getBoundingClientRect());
    } catch (e) {
      sess.error = e?.message || String(e);
      new import_obsidian12.Notice(t("tutorErr", { e: sess.error }));
    } finally {
      sess.busy = false;
      if (drawer.isConnected) renderBody();
    }
  };
  const sendMessage = (text) => {
    if (sess.busy) return;
    sess.messages.push({ role: "user", content: text });
    runTurn();
  };
  st.tutorSend = sendMessage;
  const retryLast = () => {
    if (sess.busy) return;
    if (!sess.messages.length) sess.messages.push({ role: "user", content: promptOverride || t("tutorKickoff"), hidden: true });
    runTurn();
  };
  const startIfEmpty = () => {
    if (!hasTutorCredentials(p.settings) || sess.messages.length || sess.busy) return;
    sess.messages.push({ role: "user", content: promptOverride || t("tutorKickoff"), hidden: true });
    runTurn();
  };
  renderBody();
  startIfEmpty();
}

// src/harvest-view.js
var REASON_KEY = {
  btw: "reasonBtw",
  alpha: "reasonAlpha",
  concept: "reasonConcept",
  confuse: "reasonConfuse",
  contrast: "reasonContrast",
  hypothesis: "reasonHypothesis",
  belief: "reasonBelief",
  taste: "reasonTaste",
  custom: "reasonCustom",
  digest: "reasonDigest",
  termFix: "reasonTermFix",
  verify: "reasonVerify",
  qMark: "reasonQMark",
  userAns: "reasonUserAns",
  refuted: "reasonRefuted",
  dream: "reasonDream"
};
var reasonText = (r) => REASON_KEY[r] ? t(REASON_KEY[r]) : r;
var CT_OPTS = ["#ct/term", "#ct/contrast", "#ct/correction", "#ct/check"];
function renderInboxSetupCard(view, sec) {
  const p = view.plugin, box = sec.createDiv({ cls: "cw-card cw-harvest" });
  box.createDiv({ cls: "cw-text", text: t("inboxSetupMsg") });
  const acts = box.createDiv({ cls: "cw-actions" });
  acts.createEl("button", { text: t("inboxSetupBtn"), cls: "mod-cta" }).onclick = async () => {
    await enableDefaultInbox(p, lang());
    view.showInboxSetup = false;
    p.local.walkMode = "inbox";
    p.saveLocal();
    new import_obsidian13.Notice(t("inboxSetupDone"));
    await runHarvestNow(view, view.harvestDays || 1);
  };
}
async function runHarvestNow(view, days = view.harvestDays || 1) {
  const p = view.plugin, seq = view._harvestSeq = (view._harvestSeq || 0) + 1;
  view.harvestDays = days;
  view.harvestBusy = true;
  view.harvestOpen = true;
  view.render();
  try {
    const res = await harvestDelta(p, { days });
    if (seq !== view._harvestSeq) return;
    view.harvestState = res;
  } catch (e) {
    if (seq === view._harvestSeq) new import_obsidian13.Notice(t("notRecorded", { e: e?.message || e }));
  } finally {
    if (seq === view._harvestSeq) {
      view.harvestBusy = false;
      if (view.contentEl?.isConnected) view.render();
    }
  }
}
function renderDraftEditor(view, row, cand, todayIso, onSaved) {
  row.querySelector(".cw-draft-ed")?.remove();
  const p = view.plugin, ed = row.createDiv({ cls: "cw-draft-ed" });
  let style = "card", typeTag = cand.suggestedType || "#ct/term", coolIso = todayIso, pendingResetStyle = "";
  const reasonLabel = (cand.reasons || []).slice(0, 2).map(reasonText).join(" · ");
  const makeDraft = () => buildTemplateDraft(cand, { coolIso, style, typeTag, reasonLabel });
  const top = ed.createDiv({ cls: "cw-draft-bar" });
  const mkSeg = (parent) => parent.createSpan({ cls: "cw-harvest-days cw-seg" });
  const mkBtn = (seg, label, active, onClick) => {
    const b = seg.createEl("button", { text: label, cls: active ? "is-active" : "" });
    b.onclick = onClick;
    return b;
  };
  const ta = ed.createEl("textarea", { attr: { rows: 4 } });
  let lastAuto = makeDraft();
  ta.value = lastAuto;
  const patchLine1 = (fn) => {
    const lines = ta.value.split(/\r?\n/);
    lines[0] = fn(lines[0] || "");
    ta.value = lines.join("\n");
  };
  const applyCool = (nextCool) => {
    coolIso = nextCool;
    pendingResetStyle = "";
    if (ta.value === lastAuto) ta.value = lastAuto = makeDraft();
    else patchLine1((l) => setCwCool(l, nextCool));
    refreshControls();
  };
  const applyType = (nextType) => {
    typeTag = nextType;
    pendingResetStyle = "";
    if (ta.value === lastAuto) {
      ta.value = lastAuto = makeDraft();
      return;
    }
    patchLine1((l) => /(^|\s)#ct\/[a-z0-9-]+/i.test(l) ? l.replace(/((?:^|\s))#ct\/[a-z0-9-]+/i, `$1${nextType}`) : l.replace(/(\s+(?:#card\b|<!--\s*cw:|\^[\w-]+)|$)/i, ` ${nextType}$1`));
  };
  const switchStyle = (nextStyle) => {
    if (nextStyle === style) return;
    if (ta.value === lastAuto || pendingResetStyle === nextStyle) {
      style = nextStyle;
      pendingResetStyle = "";
      ta.value = lastAuto = makeDraft();
      refreshControls();
      return;
    }
    pendingResetStyle = nextStyle;
    new import_obsidian13.Notice(t("harvestConfirmReset"));
  };
  const refreshControls = () => {
    top.empty();
    const styleSeg = mkSeg(top);
    mkBtn(styleSeg, t("harvestStyleQa"), style === "card", () => switchStyle("card"));
    mkBtn(styleSeg, t("harvestStyleCloze"), style === "cloze", () => switchStyle("cloze"));
    const sel = top.createEl("select", { cls: "cw-ct-sel" });
    for (const ct of CT_OPTS) {
      const opt = sel.createEl("option", { text: ct, attr: { value: ct } });
      if (ct === typeTag) opt.selected = true;
    }
    sel.onchange = () => applyType(sel.value);
    const coolSeg = mkSeg(top);
    mkBtn(coolSeg, t("harvestCoolNow"), coolIso === todayIso, () => applyCool(todayIso));
    mkBtn(coolSeg, t("harvestCool1d"), coolIso !== todayIso, () => applyCool(shiftIsoDay(todayIso, 1)));
  };
  refreshControls();
  const acts = ed.createDiv({ cls: "cw-actions" });
  if (hasTutorCredentials(p.settings)) {
    const aiBtn = acts.createEl("button", { text: t("harvestAiGen"), cls: "cw-btn-quiet" });
    aiBtn.onclick = async () => {
      aiBtn.disabled = true;
      aiBtn.setText(t("harvestAiBusy"));
      try {
        ta.value = await generateDraftWithLlm(p, cand, { langCode: lang(), coolIso, reasonLabel });
        pendingResetStyle = "";
      } catch (e) {
        new import_obsidian13.Notice(t("tutorErr", { e: e?.message || e }));
      } finally {
        if (aiBtn.isConnected) {
          aiBtn.disabled = false;
          aiBtn.setText(t("harvestAiGen"));
        }
      }
    };
  }
  const saveBtn = acts.createEl("button", { text: t("harvestSave"), cls: "mod-cta" });
  const promBtn = acts.createEl("button", { text: t("harvestPromoteNow") });
  const setBusy = (busy) => {
    if (saveBtn.isConnected) saveBtn.disabled = busy;
    if (promBtn.isConnected) promBtn.disabled = busy;
  };
  const commit = async (btnEl, fxKind, fn, fmtMsg) => {
    setBusy(true);
    const rect = btnEl.getBoundingClientRect();
    try {
      const res = await fn();
      if (!res.ok) {
        new import_obsidian13.Notice(t(res.reason, { p: res.targetPath || "" }));
        return;
      }
      p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", 1));
      for (const v of p.views()) v.updateGoal();
      playTriageFx(view, rect, fxKind);
      onSaved();
      undoNotice(fmtMsg(res), async () => {
        const ok = await res.undo();
        if (ok) {
          p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", -1));
          for (const v of p.views()) v.updateGoal();
          if (view.harvestState?.candidates && !view.harvestState.candidates.includes(cand)) view.harvestState.candidates.unshift(cand);
        }
        view.render();
        return ok;
      });
      exitTriageRow(view, row);
    } finally {
      setBusy(false);
    }
  };
  saveBtn.onclick = () => commit(saveBtn, "draft", () => saveInboxDraft(p, ta.value, { dateIso: todayIso, key: cand.key }), (r) => t("harvestSaved", { p: r.path }));
  promBtn.onclick = () => commit(promBtn, "promote", () => promoteBlockDirect(p, ta.value, { key: cand.key, src: cand.src, todayIso }), (r) => t("promotedTo", { p: r.targetPath }));
  bindDraftKeys(ta, { onSubmit: () => saveBtn.click(), onCancel: () => {
    ed.remove();
    view.select(row);
  } });
  ta.focus();
}
function renderCandidateRow(view, wrap, cand, todayIso) {
  const p = view.plugin, row = wrap.createDiv({ cls: "cw-harvest-item" + (cand.isBtw ? " is-btw" : "") });
  row.addEventListener("mousedown", () => view.select(row));
  const meta = row.createDiv({ cls: "cw-triage-meta" });
  if (cand.isBtw) meta.createSpan({ cls: "cw-btw-badge", text: "BTW" });
  if (cand.alphaHits > 0) meta.createSpan({ cls: "cw-alpha-chip", text: t("reasonAlpha") });
  meta.createSpan({ cls: "cw-score-chip", text: `${cand.tier} · ${cand.score}` });
  if (cand.suggestedType) meta.createSpan({ cls: "cw-type-badge", text: cand.suggestedType });
  const srcName = cand.source.replace(/^transcript:/, "");
  const reasonParts = (cand.reasons || []).filter((x) => x !== "btw" && x !== "alpha").slice(0, 2).map(reasonText);
  meta.createSpan({ cls: "cw-meta-sep", text: [srcName, ...reasonParts].filter(Boolean).join(" · ") });
  if (cand.hasCard && cand.existingCardRef) {
    const refBtn = meta.createEl("button", {
      cls: "cw-src-link is-dup is-lapse",
      text: t("harvestHasCard", { r: formatSrcLabel(cand.existingCardRef) }),
      attr: { "aria-label": cand.existingCardRef, title: cand.existingCardRef }
    });
    refBtn.onclick = (evt) => {
      evt.stopPropagation();
      openMetaSrc(view.app, cand.existingCardRef, null, 0, evt);
    };
  }
  row.createDiv({ cls: "cw-text", text: cand.text });
  if (cand.parentTitle || cand.isBtw && cand.parentSid) {
    const label = t("harvestParentTask", { t: cand.parentTitle || cand.parentSid.slice(0, 8) });
    if (cand.parentSid) {
      const client = String(cand.src || "").split(":")[0] || cand.source.replace(/^transcript:/, "").replace(/^antigravity$/, "agy");
      const parentSrc = `${client}:${cand.parentSid}`;
      const pBtn = row.createEl("button", { cls: "cw-harvest-parent", text: label, attr: { title: parentSrc } });
      pBtn.onclick = (evt) => {
        evt.stopPropagation();
        openMetaSrc(view.app, parentSrc, null, 0, evt);
      };
    } else {
      row.createDiv({ cls: "cw-hint", text: label });
    }
  }
  if (cand.prevAsk) row.createDiv({ cls: "cw-hint", text: t("harvestPrevQ", { q: cand.prevAsk }) });
  if (cand.answer) {
    const det = row.createEl("details", { cls: "cw-harvest-ans" });
    det.createEl("summary", { text: t("harvestAnsPreview") });
    det.createDiv({ cls: "cw-harvest-ans-body", text: cand.answer });
  } else if (cand.isBtw && cand.btwOrigin === "claude-history") {
    row.createDiv({ cls: "cw-hint", text: t("harvestNoBtwAns") });
  }
  const dropCand = () => {
    if (!view.harvestState?.candidates) return -1;
    const idx = view.harvestState.candidates.indexOf(cand);
    if (idx >= 0) view.harvestState.candidates.splice(idx, 1);
    return idx;
  };
  const restoreCand = (idx) => {
    if (!view.harvestState?.candidates || view.harvestState.candidates.includes(cand)) return;
    view.harvestState.candidates.splice(Math.max(0, idx), 0, cand);
  };
  const exitRow = () => exitTriageRow(view, row);
  const acts = row.createDiv({ cls: "cw-actions" });
  const reasonLabel = (cand.reasons || []).slice(0, 2).map(reasonText).join(" · ");
  const findHit = async () => allCards(await p.poolService.walk()).find((x) => `${x.file.path}#L${x.line + 1}` === cand.existingCardRef) || null;
  const runQuickCommit = async (btn, fxKind, fn, fmtMsg) => {
    if (btn.disabled) return;
    btn.disabled = true;
    const rect = btn.getBoundingClientRect();
    try {
      const draft = buildTemplateDraft(cand, { coolIso: todayIso, style: "card", typeTag: cand.suggestedType, reasonLabel });
      const res = await fn(draft);
      if (!res.ok) {
        new import_obsidian13.Notice(t(res.reason, { p: res.targetPath || "" }));
        return;
      }
      const idx = dropCand();
      p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", 1));
      for (const v of p.views()) v.updateGoal();
      playTriageFx(view, rect, fxKind);
      undoNotice(fmtMsg(res), async () => {
        const ok = await res.undo();
        if (ok) {
          p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", -1));
          for (const v of p.views()) v.updateGoal();
          restoreCand(idx);
        }
        view.render();
        return ok;
      });
      exitRow();
    } finally {
      if (btn.isConnected) btn.disabled = false;
    }
  };
  if (cand.hasCard && cand.existingCardRef) {
    const revBtn = acts.createEl("button", { text: t("harvestRevisitTutor"), cls: "mod-cta", attr: { "data-action": "promote" } });
    revBtn.onclick = async () => openWildLapseTutor(view, row, cand, await findHit());
    if (p.scheduler.isLocal()) {
      const nb = acts.createEl("button", { text: t("nudgeDueBtn"), attr: { "data-action": "defer" } });
      nb.onclick = async () => {
        const hit = await findHit();
        if (!hit) {
          new import_obsidian13.Notice(t("lapseCardMissing"));
          return;
        }
        const res = await p.scheduler.nudgeNoteDue(hit);
        if (!res.ok) {
          new import_obsidian13.Notice(t("nudgeAlreadyDue"));
          return;
        }
        undoNotice(t("nudgedDueMsg"), async () => {
          const ok = await res.undo();
          view.render();
          return ok;
        });
      };
    }
  } else {
    const qBtn = acts.createEl("button", { text: t("harvestQuickInbox"), cls: "mod-cta", attr: { "data-action": "promote" } });
    qBtn.onclick = () => runQuickCommit(qBtn, "draft", (d) => saveInboxDraft(p, d, { dateIso: todayIso, key: cand.key }), (r) => t("harvestSaved", { p: r.path }));
    if (cand.answer) {
      const pBtn = acts.createEl("button", { text: t("harvestPromoteNow"), attr: { "data-action": "promoteNow" } });
      pBtn.onclick = () => runQuickCommit(pBtn, "promote", (d) => promoteBlockDirect(p, d, { key: cand.key, src: cand.src, todayIso }), (r) => t("promotedTo", { p: r.targetPath }));
    }
  }
  acts.createEl("button", { text: t("harvestDraft"), cls: "cw-btn-quiet", attr: { "data-action": "edit" } }).onclick = () => {
    if (row.querySelector(".cw-draft-ed")) {
      row.querySelector(".cw-draft-ed").remove();
      return;
    }
    renderDraftEditor(view, row, cand, todayIso, () => dropCand());
  };
  const tutorBtn = acts.createEl("button", { text: t("toTutor"), attr: { "data-action": "tutor" } });
  tutorBtn.onclick = async () => {
    tutorBtn.disabled = true;
    const rect = tutorBtn.getBoundingClientRect();
    try {
      const rLabel = cand.hasCard ? [t("wildLapseReason"), reasonLabel].filter(Boolean).join(" · ") : reasonLabel;
      const cSend = cand.hasCard && cand.existingCardRef ? { ...cand, src: cand.existingCardRef } : cand;
      const res = await saveTutorCandidate(p, cSend, todayIso, rLabel);
      if (!res.ok) {
        new import_obsidian13.Notice(t(res.reason));
        return;
      }
      const idx = dropCand();
      p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", 1));
      for (const v of p.views()) v.updateGoal();
      playTriageFx(view, rect, "draft");
      undoNotice(t("movedTutorMsg"), async () => {
        const ok = await res.undo();
        if (ok) {
          p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", -1));
          for (const v of p.views()) v.updateGoal();
          restoreCand(idx);
        }
        view.render();
        return ok;
      });
      exitRow();
    } finally {
      if (tutorBtn.isConnected) tutorBtn.disabled = false;
    }
  };
  const disBtn = acts.createEl("button", { text: t("dismiss"), cls: "cw-btn-quiet", attr: { "data-action": "dismiss" } });
  disBtn.onclick = async () => {
    disBtn.disabled = true;
    const rect = disBtn.getBoundingClientRect();
    try {
      const res = await dismissCandidate(p, cand, todayIso);
      if (!res.ok) {
        new import_obsidian13.Notice(t(res.reason));
        return;
      }
      const idx = dropCand();
      p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", 1));
      for (const v of p.views()) v.updateGoal();
      playTriageFx(view, rect, "dismiss");
      undoNotice(t("harvestDismissed"), async () => {
        const ok = await res.undo();
        if (ok) {
          p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", -1));
          for (const v of p.views()) v.updateGoal();
          restoreCand(idx);
        }
        view.render();
        return ok;
      });
      exitRow();
    } finally {
      if (disBtn.isConnected) disBtn.disabled = false;
    }
  };
  if (cand.src) {
    const srcBtn = acts.createEl("button", {
      cls: "cw-src-link cw-src-tail",
      text: formatSrcLabel(cand.src),
      attr: { "aria-label": cand.src, title: cand.src }
    });
    srcBtn.onclick = (evt) => {
      evt.stopPropagation();
      openMetaSrc(view.app, cand.src, null, 0, evt);
    };
  }
}
async function findDelegateAnchor(view, inboxDir, todayIso) {
  const p = view.plugin, vault = view.app.vault, files = vault.getMarkdownFiles();
  const jp = p.tracker?.journalPath?.(Date.now());
  const todayJournal = jp && vault.getAbstractFileByPath(jp) || files.find((f) => p.poolService.journalDate(f)?.format("YYYY-MM-DD") === todayIso);
  const inboxFiles = inboxDir ? files.filter((f) => f.path.startsWith(inboxDir + "/") && !f.basename.startsWith("_")).sort((a, b) => b.path.localeCompare(a.path)) : [];
  for (const f of [todayJournal, ...inboxFiles].filter(Boolean)) {
    const lines = (await vault.cachedRead(f)).split(/\r?\n/);
    const line = lines.findIndex((l) => /^\s*(?:[-*+]|\d+[.)])\s+/.test(l));
    if (line >= 0) return { file: f, line };
  }
  return null;
}
function renderHarvestPanel(view, sec, todayIso) {
  const p = view.plugin, days = view.harvestDays || 1, box = sec.createDiv({ cls: "cw-card cw-harvest" });
  const bar = box.createDiv({ cls: "cw-harvest-bar" });
  bar.createSpan({ cls: "cw-harvest-title", text: t("harvestTitle") });
  const dGroup = bar.createSpan({ cls: "cw-harvest-days" });
  for (const d of [1, 3, 7]) {
    const b = dGroup.createEl("button", { text: `${d}d`, cls: "cw-btn-quiet" + (days === d ? " is-active" : "") });
    b.onclick = () => {
      view.harvestDays = d;
      runHarvestNow(view, d);
    };
  }
  const scanBtn = bar.createEl("button", { text: view.harvestBusy ? t("harvestScanning") : t("harvestScan"), cls: "mod-cta" });
  scanBtn.disabled = !!view.harvestBusy;
  scanBtn.onclick = () => runHarvestNow(view, view.harvestDays || 1);
  const pasteBtn = bar.createEl("button", { text: t("pasteChatBtn"), cls: "cw-btn-quiet" + (view._pasteOpen ? " is-active" : "") });
  pasteBtn.onclick = () => {
    view._pasteOpen = !view._pasteOpen;
    view.render();
  };
  const st = view.harvestState;
  if (st && st.candidates?.length) {
    const open = view.harvestOpen !== false;
    bar.createEl("button", { text: open ? t("harvestHide") : t("harvestExpand"), cls: "cw-btn-quiet" }).onclick = () => {
      view.harvestOpen = !open;
      view.render();
    };
  }
  if (view._pasteOpen) renderPasteExtractBox(view, box, todayIso);
  if (!st) return;
  const cands = st.candidates || [];
  const srcLabel = st.usedAgentDeck ? t("harvestSrcDeck") : st.usedBtwFeed ? t("harvestSrcFeed") : t("harvestSrcLocal");
  const btwCount = cands.filter((c) => c.isBtw).length;
  const sub = box.createDiv({ cls: "cw-harvest-sub" });
  sub.createSpan({ cls: "cw-hint", text: cands.length ? t("harvestStats", { n: cands.length, b: btwCount, src: srcLabel }) : t("harvestEmpty") });
  if (!cands.length || view.harvestOpen === false) return;
  const batchBar = sub.createSpan({ cls: "cw-harvest-batch" });
  const inboxDir = trimSlashes(p.settings.inboxFolder || "") || "Card Inbox";
  const batchPrompt = buildBatchDeltaPrompt(cands, { langCode: lang(), todayIso, coolIso: shiftIsoDay(todayIso, 1), inboxFolder: inboxDir });
  batchBar.createEl("button", { text: t("harvestBatchPrompt"), cls: "cw-btn-quiet" }).onclick = () => copyTutorPrompt(batchPrompt);
  const delegate = getTutorDelegator(p);
  if (delegate) {
    const delBtn = batchBar.createEl("button", { text: t("harvestBatchDelegate"), cls: "cw-btn-quiet" });
    delBtn.onclick = async () => {
      delBtn.disabled = true;
      try {
        const anchor = await findDelegateAnchor(view, inboxDir, todayIso);
        if (!anchor) {
          await copyTutorPrompt(batchPrompt);
          return;
        }
        const out = await delegate({ file: anchor.file, line: anchor.line, newSession: true, promptSuffix: batchPrompt, explicitVault: true });
        if (out === false) throw new Error("dispatch cancelled");
        new import_obsidian13.Notice(t("tutorDispatched"));
      } catch (e) {
        await copyTutorPrompt(batchPrompt);
        new import_obsidian13.Notice(t("tutorDispatchFallback", { e: e?.message || e }));
      } finally {
        if (delBtn.isConnected) delBtn.disabled = false;
      }
    };
  }
  const list = box.createDiv({ cls: "cw-harvest-list" });
  for (const cand of cands) renderCandidateRow(view, list, cand, todayIso);
}

// src/triage-view.js
var import_obsidian14 = require("obsidian");
var BTW_REASON_RE = /\bbtw\b|\/btw/i;
var INBOX_LIVE_SEL = ".cw-harvest-item, .cw-triage-card";
var withBusy = (btn, fn) => async (evt) => {
  if (btn.disabled) return;
  btn.disabled = true;
  try {
    await fn(evt);
  } finally {
    if (btn.isConnected) btn.disabled = false;
  }
};
function renderInboxCard(view, box, d, todayIso, opts = {}) {
  const p = view.plugin, card = box.createDiv({ cls: "cw-card cw-triage-card" });
  card.addEventListener("mousedown", () => view.select(card));
  const meta = card.createDiv({ cls: "cw-triage-meta" });
  if (view._mergeMode) {
    const ids = view._mergeDraftIds || (view._mergeDraftIds = /* @__PURE__ */ new Set()), uid = `${d.file.path}#L${d.line}`;
    const chk = meta.createEl("input", { cls: "cw-merge-chk", attr: { type: "checkbox" } });
    chk.checked = ids.has(uid);
    chk.onclick = (e) => e.stopPropagation();
    chk.onchange = () => {
      if (chk.checked) ids.add(uid);
      else ids.delete(uid);
      view.render();
    };
  }
  meta.createSpan({ text: `${d.file.basename} · ${t("draftStats", { c: d.cardCount, b: d.blankCount })}` });
  if (BTW_REASON_RE.test(String(d.meta?.reason || ""))) meta.createSpan({ cls: "cw-btw-badge", text: "BTW" });
  if (opts.coolBadge) meta.createSpan({ cls: "cw-muted-tag", text: t("coolUntil", { d: opts.coolBadge }) });
  if (d.type) meta.createSpan({ cls: "cw-type-badge", text: d.type });
  if (!d.hasLink) meta.createSpan({ cls: "cw-muted-tag", text: t("noLinkTag") });
  if (d.meta?.reason) meta.createSpan({ cls: "cw-muted-tag", text: d.meta.reason });
  const body = card.createDiv({ cls: "cw-text cw-md markdown-rendered" });
  bindInternalLinks(view.app, body, d.file.path);
  import_obsidian14.MarkdownRenderer.render(view.app, cardMd(d.text), body, d.file.path, view);
  renderSrcLink(view, card, d);
  const wrapUndo = (res, msg, field = "inboxActed", delta = 1) => undoNotice(msg, async () => {
    const ok = await res.undo();
    if (ok && field) {
      p.recordDayPlay((dp) => recordDayCount(dp, field, -delta));
      for (const v of p.views()) v.updateGoal();
    }
    view.render();
    return ok;
  });
  const exitCard = () => exitTriageRow(view, card, INBOX_LIVE_SEL);
  const actions = card.createDiv({ cls: "cw-actions cw-triage-actions" });
  const bProm = actions.createEl("button", { text: t("promote"), cls: "mod-cta", attr: { "data-action": "promote" } });
  bProm.onclick = withBusy(bProm, async () => {
    const rect = bProm.getBoundingClientRect();
    const res = await promoteDraft(p, d, todayIso);
    if (!res.ok) {
      new import_obsidian14.Notice(t(res.reason, { p: res.targetPath || "" }));
      return;
    }
    p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", 1));
    for (const v of p.views()) v.updateGoal();
    playTriageFx(view, rect, "promote");
    wrapUndo(res, t("promotedTo", { p: res.targetPath }));
    exitCard();
  });
  const bDis = actions.createEl("button", { text: t("dismiss"), attr: { "data-action": "dismiss" } });
  bDis.onclick = withBusy(bDis, async () => {
    const rect = bDis.getBoundingClientRect();
    const res = await dismissDraft(p, d, todayIso);
    if (!res.ok) {
      new import_obsidian14.Notice(t(res.reason));
      return;
    }
    p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", 1));
    for (const v of p.views()) v.updateGoal();
    playTriageFx(view, rect, "dismiss");
    wrapUndo(res, t("dismissedMsg"));
    exitCard();
  });
  const bTut = actions.createEl("button", { text: t("toTutor"), attr: { "data-action": "tutor" } });
  bTut.onclick = withBusy(bTut, async () => {
    const rect = bTut.getBoundingClientRect();
    const res = await moveDraftToTutor(p, d);
    if (!res.ok) {
      new import_obsidian14.Notice(t(res.reason));
      return;
    }
    p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", 1));
    for (const v of p.views()) v.updateGoal();
    playTriageFx(view, rect, "draft");
    wrapUndo(res, t("movedTutorMsg"));
    exitCard();
  });
  const bDef = actions.createEl("button", { text: t("defer1d"), cls: "cw-btn-quiet", attr: { "data-action": "defer" } });
  bDef.onclick = withBusy(bDef, async () => {
    const res = await deferDraft(p, d, todayIso);
    if (!res.ok) {
      new import_obsidian14.Notice(t(res.reason));
      return;
    }
    p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", 1));
    for (const v of p.views()) v.updateGoal();
    wrapUndo(res, t("deferredTo", { d: res.cool }));
    exitCard();
  });
  actions.createEl("button", { text: t("editDraftBtn"), cls: "cw-btn-quiet", attr: { "data-action": "edit" } }).onclick = () => {
    const old = card.querySelector(".cw-draft-ed");
    if (old) {
      old.remove();
      return;
    }
    const ed = card.createDiv({ cls: "cw-draft-ed" });
    const ta = ed.createEl("textarea", { attr: { rows: 4 } });
    ta.value = d.text;
    ta.focus();
    const eActs = ed.createDiv({ cls: "cw-actions" });
    const bSave = eActs.createEl("button", { text: t("saveDraftBtn") });
    const bSaveProm = eActs.createEl("button", { text: t("saveAndPromote"), cls: "mod-cta" });
    const setBusy = (busy) => {
      bSave.disabled = busy;
      bSaveProm.disabled = busy;
    };
    bSave.onclick = async () => {
      setBusy(true);
      try {
        const res = await editDraft(p, d, ta.value);
        if (!res.ok) {
          new import_obsidian14.Notice(t(res.reason));
          return;
        }
        if (res.unchanged) {
          ed.remove();
          return;
        }
        wrapUndo(res, t("draftUpdated"), "", 0);
        view.render();
      } finally {
        if (ed.isConnected) setBusy(false);
      }
    };
    bSaveProm.onclick = async () => {
      setBusy(true);
      const rect = bSaveProm.getBoundingClientRect();
      try {
        const edRes = await editDraft(p, d, ta.value);
        if (!edRes.ok) {
          new import_obsidian14.Notice(t(edRes.reason));
          return;
        }
        const updated = { ...d, text: edRes.text, end: d.line + edRes.text.split("\n").length - 1 };
        const promRes = await promoteDraft(p, updated, todayIso);
        if (!promRes.ok) {
          if (!edRes.unchanged) await edRes.undo();
          new import_obsidian14.Notice(t(promRes.reason, { p: promRes.targetPath || "" }));
          return;
        }
        p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", 1));
        for (const v of p.views()) v.updateGoal();
        playTriageFx(view, rect, "promote");
        wrapUndo({
          undo: async () => {
            if (!await promRes.undo()) return false;
            return edRes.unchanged ? true : edRes.undo();
          }
        }, t("promotedTo", { p: promRes.targetPath }));
        exitCard();
      } finally {
        if (ed.isConnected) setBusy(false);
      }
    };
    bindDraftKeys(ta, { onSubmit: () => bSaveProm.click(), onCancel: () => {
      ed.remove();
      view.select(card);
    } });
  };
  card.addEventListener("contextmenu", (evt) => {
    evt.preventDefault();
    evt.stopPropagation();
    const menu = new import_obsidian14.Menu();
    menu.addItem((i) => i.setTitle(t("keepPlain")).setIcon("eraser").onClick(async () => {
      const res = await keepPlainDraft(p, d);
      if (!res.ok) {
        new import_obsidian14.Notice(t(res.reason));
        return;
      }
      p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", 1));
      for (const v of p.views()) v.updateGoal();
      wrapUndo(res, t("keptPlainMsg"));
      view.render();
    }));
    menu.addItem((i) => i.setTitle(t("openSrc")).setIcon("file-text").onClick(() => openMetaSrc(view.app, d.meta?.src, d.file, d.line)));
    menu.showAtMouseEvent(evt);
  });
}
function renderInboxTab(view, sec, pool, todayIso) {
  const p = view.plugin;
  if (!view.harvestState && !view.harvestBusy && view._autoHarvestDay !== todayIso) {
    view._autoHarvestDay = todayIso;
    if (p._deltaPulse?.day === todayIso && p._deltaPulse.result) {
      view.harvestState = p._deltaPulse.result;
      view.harvestOpen = p._deltaPulse.count > 0;
    } else {
      setTimeout(() => {
        if (view.activeMode === "inbox" && !view.harvestState && !view.harvestBusy) runHarvestNow(view, 1);
      }, 0);
    }
  }
  renderHarvestPanel(view, sec, todayIso);
  renderInboxQuickAdd(view, sec, todayIso);
  const drafts = pool.inbox || [];
  const hasHarvestItems = !!(view.harvestOpen !== false && view.harvestState?.candidates?.length);
  renderInboxBudgetBar(view, sec, todayIso, drafts.length > 0 || hasHarvestItems);
  renderMergePanel(view, sec, drafts, todayIso);
  if (!drafts.length) {
    sec.createDiv({ cls: "cw-hint", text: t("inboxEmpty") });
    restoreTriageSelection(view, sec, INBOX_LIVE_SEL);
    return;
  }
  const ready = [], cooling = [], stale = [];
  for (const d of drafts) {
    const cool = d.meta?.cool || "", age = diffIsoDays(d.dateIso, todayIso);
    if (cool && cool > todayIso) cooling.push(d);
    else if (age > INBOX_STALE_DAYS) stale.push(d);
    else ready.push(d);
  }
  const isBtwDraft = (d) => BTW_REASON_RE.test(String(d.meta?.reason || "")) ? 1 : 0;
  ready.sort((a, b) => String(b.dateIso || "").localeCompare(String(a.dateIso || "")) || isBtwDraft(b) - isBtwDraft(a));
  for (const d of ready) renderInboxCard(view, sec, d, todayIso);
  restoreTriageSelection(view, sec, INBOX_LIVE_SEL);
  if (cooling.length) {
    const det = sec.createEl("details", { cls: "cw-triage-details" });
    det.createEl("summary", { text: t("coolingH", { n: cooling.length }) });
    for (const d of cooling) renderInboxCard(view, det, d, todayIso, { coolBadge: d.meta.cool });
  }
  if (stale.length) {
    const det = sec.createEl("details", { cls: "cw-triage-details" }), sum = det.createEl("summary");
    sum.createSpan({ text: t("staleH", { n: stale.length }) });
    const disAll = sum.createEl("button", { text: t("dismissAllStale"), cls: "cw-btn-quiet" });
    disAll.onclick = withBusy(disAll, async (evt) => {
      evt.preventDefault();
      evt.stopPropagation();
      const res = await dismissMany(p, stale, todayIso);
      if (!res.ok) return;
      p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", res.count || 0));
      for (const v of p.views()) v.updateGoal();
      playTriageFx(view, disAll, "dismiss");
      undoNotice(t("dismissedManyMsg", { n: res.count }), async () => {
        const ok = await res.undo();
        if (ok) {
          p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", -(res.count || 0)));
          for (const v of p.views()) v.updateGoal();
        }
        view.render();
        return ok;
      });
      view.render();
    });
    for (const d of stale) renderInboxCard(view, det, d, todayIso);
  }
}
function renderTutorTab(view, sec, pool, todayIso) {
  const p = view.plugin, addBar = sec.createDiv({ cls: "cw-tutor-add" });
  const inp = addBar.createEl("input", { attr: { type: "text", placeholder: t("tutorAddPlaceholder") } });
  const addBtn = addBar.createEl("button", { text: t("tutorAddBtn"), cls: "mod-cta" });
  const submitAdd = async () => {
    const val = inp.value.trim();
    if (!val || addBtn.disabled) return;
    addBtn.disabled = true;
    inp.disabled = true;
    try {
      const res = await queueTutorItem(p, { text: val, todayIso: todayIso || p.tracker.businessDay(), reason: t("tutorManualAdd") });
      if (!res.ok) {
        if ((res.reason === "dupTarget" || res.reason === "harvestDupKey") && res.summary) {
          p._pendingTutorSummary = res.summary;
          new import_obsidian14.Notice(t(res.reason, { p: res.targetPath || "" }));
          view.render();
          return;
        }
        new import_obsidian14.Notice(t(res.reason, { p: res.targetPath || "" }));
        return;
      }
      p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", 1));
      for (const v of p.views()) v.updateGoal();
      p._pendingTutorSummary = res.summary;
      undoNotice(t("queuedTutorMsg"), async () => {
        const ok = await res.undo();
        if (ok) {
          p.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", -1));
          for (const v of p.views()) v.updateGoal();
        }
        view.render();
        return ok;
      });
      view.render();
    } finally {
      if (addBtn.isConnected) {
        addBtn.disabled = false;
        inp.disabled = false;
      }
    }
  };
  addBtn.onclick = submitAdd;
  inp.addEventListener("keydown", (evt) => {
    if (evt.key === "Enter" && !evt.isComposing) {
      evt.preventDefault();
      submitAdd();
    }
  });
  const items = pool.tutor || [];
  if (!items.length) {
    sec.createDiv({ cls: "cw-hint", text: t("tutorEmpty") });
    return;
  }
  if (!p.mobile) sec.createDiv({ cls: "cw-hint cw-inbox-keys cw-tutor-keys", text: t("tutorKeysHint") });
  const wantOpen = p._pendingTutorSummary;
  for (const it of items) {
    const row = sec.createDiv({ cls: "cw-card cw-tutor-row" });
    row.addEventListener("mousedown", () => view.select(row));
    row.createDiv({ cls: "cw-text", text: it.summary });
    const meta = row.createDiv({ cls: "cw-triage-meta" });
    meta.createSpan({ text: it.file.basename });
    if (it.meta?.reason) meta.createSpan({ cls: "cw-muted-tag", text: it.meta.reason });
    renderSrcLink(view, row, it);
    const actions = row.createDiv({ cls: "cw-actions" });
    const prompt = formatTutorPrompt(t("tutorPrompt"), {
      typeOrTutor: t("tutorLabel"),
      contextOrSrc: it.meta?.src || `${it.file.path}#L${it.line + 1}`,
      text: it.summary,
      reason: it.meta?.reason || t("tutorLabel")
    });
    actions.createEl("button", { text: t("tutorChat"), cls: "mod-cta", attr: { "data-action": "chat" } }).onclick = () => openTutorQueueChat(view, row, it);
    actions.createEl("button", { text: t("copyTutor") }).onclick = () => copyTutorPrompt(prompt);
    if (getTutorDelegator(p)) actions.createEl("button", { text: t("dispatchTutor") }).onclick = () => dispatchToTutor(view, it, prompt);
    const bDone = actions.createEl("button", { text: t("tutorDone"), attr: { "data-action": "done" } });
    bDone.onclick = withBusy(bDone, async () => {
      const rect = bDone.getBoundingClientRect();
      const res = await toggleTutorDone(p, it);
      if (!res.ok) {
        new import_obsidian14.Notice(t(res.reason));
        return;
      }
      p.recordDayPlay((dp) => recordDayCount(dp, "tutorActed", 1));
      for (const v of p.views()) v.updateGoal();
      playTriageFx(view, rect, "promote");
      undoNotice(t("tutorDoneMsg"), async () => {
        const ok = await res.undo();
        if (ok) {
          p.recordDayPlay((dp) => recordDayCount(dp, "tutorActed", -1));
          for (const v of p.views()) v.updateGoal();
        }
        view.render();
        return ok;
      });
      exitTriageRow(view, row, ".cw-tutor-row");
    });
    if (wantOpen && it.summary === wantOpen) {
      p._pendingTutorSummary = "";
      view.select(row);
      openTutorQueueChat(view, row, it);
    }
  }
  restoreTriageSelection(view, sec, ".cw-tutor-row");
}
function renderWalkTabs(view, title, { mode, subj, hasLang, inboxOn, pool, todayBiz, beforeEl = null }) {
  if (!hasLang && !inboxOn) return;
  const p = view.plugin, tabs = title.createSpan({ cls: "cw-tabs cw-mode-tabs" });
  if (beforeEl?.parentElement === title) title.insertBefore(tabs, beforeEl);
  const readyCount = (pool.inbox || []).filter((d) => (!d.meta?.cool || d.meta.cool <= todayBiz) && diffIsoDays(d.dateIso, todayBiz) <= INBOX_STALE_DAYS).length;
  const tutorCount = (pool.tutor || []).length;
  const pulse = p._deltaPulse?.day === todayBiz ? p._deltaPulse : null;
  const fmtInboxBadge = (pl) => {
    const base = readyCount ? readyCount > INBOX_BADGE_CAP ? `${INBOX_BADGE_CAP}+` : String(readyCount) : "";
    return pl?.highCount > 0 ? base ? `${base}✦` : `✦${pl.highCount}` : base;
  };
  const mk = (label, active, m, badge, isPulse = false) => {
    const b = tabs.createEl("button", { text: label, cls: active ? "is-active" : "" });
    if (badge) b.createSpan({ cls: "cw-badge-cap" + (isPulse ? " is-pulse" : ""), text: badge });
    b.onclick = () => {
      view._wantSelectIdx = null;
      p.local.walkMode = m;
      p.saveLocal();
      view.render();
    };
    return b;
  };
  mk(t("tabMain"), mode === "main" || !!subj, "main");
  if (hasLang) mk(t("tabLang"), mode === "lang", "lang");
  if (inboxOn) {
    const inbBtn = mk(t("tabInbox"), mode === "inbox", "inbox", fmtInboxBadge(pulse), !!(pulse?.highCount > 0));
    if (!pulse && !p._deltaPulsePromise) {
      peekDeltaPulse(p).then((pl) => {
        if (!inbBtn.isConnected || !pl?.highCount) return;
        inbBtn.querySelector(".cw-badge-cap")?.remove();
        inbBtn.createSpan({ cls: "cw-badge-cap is-pulse", text: fmtInboxBadge(pl) });
      });
    }
    mk(t("tabTutor"), mode === "tutor", "tutor", tutorCount ? String(tutorCount) : "");
  }
}
function showWalkCardMenu(view, evt, it, st, onUncard, cardEl, opts = {}) {
  evt.preventDefault();
  evt.stopPropagation();
  const p = view.plugin, menu = new import_obsidian14.Menu(), hasInbox = !!trimSlashes(p.settings.inboxFolder || "");
  if (typeof onUncard === "function") {
    menu.addItem((i) => i.setTitle(it.kind === "card" ? t("uncardCard") : t("uncardCloze")).setIcon("eraser").onClick(onUncard));
  }
  if (hasInbox && typeof opts.onRetireObsolete === "function") {
    menu.addItem((i) => i.setTitle(t("retireObsolete")).setIcon("archive").onClick(opts.onRetireObsolete));
  }
  if (st?.card?.cardId && p.scheduler.isLocal()) {
    menu.addItem((i) => i.setTitle(t("buryCard")).setIcon("clock").onClick(async () => {
      const res = await p.scheduler.buryCard(st.card.cardId);
      if (res?.undo) undoNotice(t("buriedOne"), res.undo);
      st.done?.();
    }));
  }
  if (hasInbox) {
    menu.addItem((i) => i.setTitle(t("markHelped")).setIcon("sparkles").onClick(() => {
      triggerMarkHelped(view, it, cardEl, cardEl, { badgeEl: opts.helpedBadge, onChanged: opts.onHelped });
    }));
    menu.addItem((i) => i.setTitle(t("mergeAddCard")).setIcon("layers").onClick(() => addToMergeBasket(view, it)));
    menu.addItem((i) => i.setTitle(t("queueTutor")).setIcon("list-plus").onClick(() => queueWalkCard(view, it, t("tutorManual"))));
  }
  menu.addItem((i) => i.setTitle(t("copyTutor")).setIcon("message-circle").onClick(async () => {
    if (await copyTutorPrompt(buildCardTutorPrompt(it, t("tutorManual")))) tryResolveLeech(view, cardEl, st);
  }));
  if (getTutorDelegator(p)) {
    menu.addItem((i) => i.setTitle(t("dispatchTutor")).setIcon("send").onClick(async () => {
      if (await dispatchToTutor(view, it, buildCardTutorPrompt(it, t("tutorManual")))) tryResolveLeech(view, cardEl, st);
    }));
  }
  menu.addItem((i) => i.setTitle(t("openSrc")).setIcon("file-text").onClick(() => openAt(view.app, it.file, it.line)));
  menu.showAtMouseEvent(evt);
}

// src/walk-card.js
var import_obsidian15 = require("obsidian");

// src/interlude.js
var IMG_EXTS = /* @__PURE__ */ new Set(["png", "jpg", "jpeg", "webp", "gif", "avif", "bmp"]);
var cache = null;
async function loadInterludes(plugin) {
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
function clearInterlude(view) {
  for (const el of view.contentEl.querySelectorAll(".cw-interlude")) collapseCard(el);
}
async function maybeShowInterlude(view) {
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
  src.onclick = (evt) => {
    evt.stopPropagation();
    openAt(view.app, pick.file, pick.line, evt);
  };
  if (pick.kind === "img") {
    card.createEl("img", {
      cls: "cw-interlude-img",
      attr: { src: view.app.vault.getResourcePath(pick.file), alt: pick.file.basename, loading: "lazy" }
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

// src/swipe.js
var IGNORE_SEL = "button, a, img, input, textarea, select, .cw-crumb, .cw-tutor-drawer, .cw-leech";
function attachFocusSwipe(view, cardEl, st) {
  let tr = null, badge = null;
  const clearBadge = () => {
    if (badge) {
      badge.remove();
      badge = null;
    }
  };
  const snapBack = () => {
    clearBadge();
    cardEl.removeClass("is-swiping");
    cardEl.setCssStyles({
      transition: reducedMotion() ? "none" : "transform .18s cubic-bezier(.2,.8,.2,1)",
      transform: "",
      opacity: ""
    });
    setTimeout(() => {
      if (cardEl.isConnected && !st._swipeExit) cardEl.setCssStyles({ transition: "" });
    }, 190);
  };
  const easeFor = (cur) => cur.axis === "x" ? cur.dx < 0 ? 1 : 3 : cur.dy < 0 ? 4 : 2;
  const updateBadge = (ease, ready, simple) => {
    if (!badge) badge = cardEl.createDiv({ cls: "cw-swipe-badge" });
    badge.className = `cw-swipe-badge is-${ease}` + (ready ? " is-ready" : "");
    badge.setText(simple ? t(ease === 1 ? "simpleAgain" : "simpleGood") : t("ease" + ease));
  };
  cardEl.addEventListener("pointerdown", (evt) => {
    const p = view.plugin;
    if (!cardEl.hasClass("is-focus") || st.answered || !isSwipeEnabled(p.settings.swipeGesture, p.mobile)) return;
    if (evt.pointerType === "mouse" && evt.button !== 0 || evt.shiftKey) return;
    if (typeof evt.target?.closest === "function" && evt.target.closest(IGNORE_SEL)) return;
    tr = { id: evt.pointerId, x0: evt.clientX, y0: evt.clientY, dx: 0, dy: 0, axis: "", moved: false, locked: false, ready: false, type: evt.pointerType };
  });
  cardEl.addEventListener("pointermove", (evt) => {
    if (!tr || evt.pointerId !== tr.id || st.answered || !cardEl.hasClass("is-focus")) return;
    const p = view.plugin, dx = evt.clientX - tr.x0, dy = evt.clientY - tr.y0;
    if (!tr.moved) {
      if (Math.hypot(dx, dy) < 8) return;
      tr.moved = true;
      if (!st.revealed || !st.reviewable) {
        tr = null;
        return;
      }
      const mdEl = cardEl.querySelector(".cw-md");
      const canScrollY = !!(mdEl && mdEl.scrollHeight > mdEl.clientHeight + 4);
      const allowY = !canScrollY && !p.settings.simpleRating;
      const axis = Math.abs(dx) >= Math.abs(dy) ? "x" : "y";
      if (axis === "y" && !allowY) {
        tr = null;
        return;
      }
      if (tr.type === "mouse" && window.getSelection()?.isCollapsed === false) {
        tr = null;
        return;
      }
      tr.axis = axis;
      tr.locked = true;
      cardEl.addClass("is-swiping");
      cardEl.setCssStyles({ transition: "none" });
      try {
        cardEl.setPointerCapture?.(tr.id);
      } catch {
      }
    }
    if (!tr.locked) return;
    tr.dx = dx;
    tr.dy = dy;
    const ease = easeFor(tr);
    const offset = tr.axis === "x" ? Math.abs(dx) : Math.abs(dy);
    const thresh = tr.axis === "x" ? Math.min(96, Math.max(58, (cardEl.offsetWidth || 260) * 0.28)) : 64;
    const ready = offset >= thresh;
    if (ready && !tr.ready) window.navigator?.vibrate?.(10);
    tr.ready = ready;
    const rot = tr.axis === "x" ? Math.max(-8, Math.min(8, dx / 24)) : 0;
    const ty = tr.axis === "y" ? dy : dy * 0.18;
    cardEl.setCssStyles({ transform: `translate(${Math.round(dx)}px, ${Math.round(ty)}px) rotate(${rot.toFixed(2)}deg)` });
    if (offset >= 24) updateBadge(ease, ready, !!p.settings.simpleRating);
    else clearBadge();
  });
  cardEl.addEventListener("pointerup", (evt) => {
    if (!tr || evt.pointerId !== tr.id) return;
    const cur = tr;
    tr = null;
    if (!cur.moved) {
      if (!st.revealed && !st.answered && window.getSelection()?.isCollapsed !== false) {
        cardEl.querySelector(".cw-reveal")?.click();
      }
      return;
    }
    if (!cur.locked) return;
    try {
      if (cardEl.hasPointerCapture?.(cur.id)) cardEl.releasePointerCapture(cur.id);
    } catch {
    }
    if (cur.ready) {
      const btn = cardEl.querySelector(`.cw-ease.is-${easeFor(cur)}`);
      if (btn && !btn.disabled) {
        clearBadge();
        cardEl.removeClass("is-swiping");
        st._swipeExit = true;
        cardEl.addClass("is-swipe-fly");
        if (!reducedMotion()) {
          const tx = cur.axis === "x" ? cur.dx < 0 ? -260 : 260 : 0;
          const ty = cur.axis === "y" ? cur.dy < 0 ? -220 : 220 : 0;
          cardEl.setCssStyles({ transition: "transform .12s ease-out, opacity .12s ease-out", transform: `translate(${tx}px, ${ty}px)`, opacity: "0" });
        }
        btn.click();
        return;
      }
    }
    snapBack();
  });
  cardEl.addEventListener("pointercancel", (evt) => {
    if (!tr || evt.pointerId !== tr.id) return;
    const locked = tr.locked;
    tr = null;
    if (locked) snapBack();
  });
}

// src/walk-card.js
function createCardState(it, prev, full, hidden, done) {
  return { revealed: !!prev || hidden === full, answered: !!prev, level: null, card: null, reviewable: false, reverse: false, it, goal: !!it.again, done };
}
function renderWalkCard(view, parent, it, depth) {
  const prev = depth ? it : null;
  if (prev) it = prev.it;
  const p = view.plugin, c = parent.createDiv({ cls: `cw-card cw-walk is-${it.kind}` + (prev ? " is-prev" : "") });
  const jd = p.poolService.journalDate(it.file), where = jd ? jd.format("YYYY-MM-DD") : it.file.basename;
  const subj = !it.lang && p.subjects.list().length ? ` · ${p.subjects.of(it)}` : "";
  const metaEl = c.createDiv({ cls: "cw-meta" });
  metaEl.createEl("span", { text: `${it.kind === "card" ? t("kCard") : t("kCloze")} · ${where}${subj}` + (it.again ? t("again") : "") + (prev ? t("prevTag", { n: depth }) : "") });
  if (it.type) metaEl.createSpan({ cls: "cw-type-badge", text: it.type });
  const helpedBadge = metaEl.createSpan({ cls: "cw-helped-badge" });
  helpedBadge.setCssStyles({ display: "none" });
  let helpedCnt = 0;
  const paintStarBtns = () => {
    for (const sb of c.querySelectorAll(".cw-star-btn")) {
      sb.setText(helpedCnt > 0 ? `★ ${helpedCnt}` : "★");
      sb.toggleClass("is-lit", helpedCnt > 0);
    }
  };
  const refreshHelped = () => readHelpedCount(p, it).then((cnt) => {
    helpedCnt = cnt;
    if (!helpedBadge.isConnected) return;
    helpedBadge.setCssStyles({ display: cnt > 0 ? "" : "none" });
    if (cnt > 0) {
      helpedBadge.setText(`★ ${cnt}`);
      helpedBadge.setAttr("aria-label", t("helpedBadgeTip", { n: cnt }));
    }
    paintStarBtns();
  });
  refreshHelped();
  const bc = it.ctx?.length ? c.createDiv({ cls: "cw-crumbs" }) : null, body = c.createDiv({ cls: "cw-text cw-md markdown-rendered" });
  bindInternalLinks(view.app, body, it.file.path);
  let md = cardMd(it.text), lines = md.split("\n"), full = clozeReveal(md);
  const hiddenOf = (target, rev) => {
    if (it.kind === "card") {
      if (rev && lines.length > 1) return cardMd(lines.slice(1).join("\n")) + "\n\n…";
      return lines[0] + (lines.length > 1 ? "\n\n…" : "");
    }
    return clozeMask(md, target);
  };
  const st = createCardState(it, prev, full, hiddenOf(null, false), (opts) => view.dismissWalk(c, opts));
  const makeTutorBtn = (target) => {
    const eng = resolveTutorEngine(p.settings.tutorEngine, !!getTutorDelegator(p));
    const tb = target.createEl("button", {
      text: t("tutorBtn"),
      cls: "cw-tutor-btn",
      attr: { "aria-label": t(eng === "agent-deck" ? "tutorBtnDeckTip" : "tutorBtnChatTip") }
    });
    tb.onclick = (evt) => {
      evt.stopPropagation();
      openCardTutor(view, c, st, tb);
    };
  };
  const makeStarBtn = (target) => {
    if (!trimSlashes(p.settings.inboxFolder || "")) return;
    const sb = target.createEl("button", {
      text: helpedCnt > 0 ? `★ ${helpedCnt}` : "★",
      cls: "cw-star-btn cw-btn-quiet" + (helpedCnt > 0 ? " is-lit" : ""),
      attr: { "aria-label": t("starShortTip") }
    });
    sb.onclick = async (evt) => {
      evt.stopPropagation();
      if (sb.disabled) return;
      sb.disabled = true;
      try {
        await triggerMarkHelped(view, it, c, sb, { badgeEl: helpedBadge, onChanged: refreshHelped });
      } finally {
        if (sb.isConnected) sb.disabled = false;
      }
    };
  };
  const lateOf = () => view.lastLate?.get(p.scheduler.noteKey(it)) || 0;
  const leechLimit = () => Math.max(0, Number(p.settings.leechThreshold) || 0);
  const refreshFrames = () => applyCardFrames(c, st, lateOf(), p.isPlayMode(), leechLimit(), p.isPlayMode() ? p.scheduler.ghostOf(st.card) : null);
  const paint = async () => {
    const seq = st.paintSeq = (st.paintSeq || 0) + 1, m = st.revealed ? full : hiddenOf(st.target ?? null, st.reverse), x = st.level != null && it.ctx[st.level];
    let out = m;
    if (x) {
      const L = (await view.app.vault.cachedRead(it.file)).split("\n"), items = view.app.metadataCache.getFileCache(it.file)?.listItems || [], end = listEnds(items).get(x.line);
      if (seq !== st.paintSeq) return;
      if (end == null || L.slice(it.line, it.end + 1).join("\n") !== it.text) {
        new import_obsidian15.Notice(t("ctxStale"));
        st.level = null;
        crumbs();
      } else out = ctxMd(L, x.line, end, it, !st.revealed && it.kind === "card" ? lines[0] + (lines.length > 1 ? "\n	- …" : "") : m);
    }
    body.empty();
    await import_obsidian15.MarkdownRenderer.render(view.app, out, body, it.file.path, view);
    if (seq !== st.paintSeq || out === m) return;
    const tw = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = tw.nextNode()) && !n.data.includes(SELF_MARK)) ;
    const li = n && (n.data = n.data.replace(SELF_MARK, ""), n.parentElement.closest("li"));
    if (!li) return;
    li.addClass("cw-ctx-self");
    body.scrollTop += li.getBoundingClientRect().top - body.getBoundingClientRect().top - 24;
  };
  const crumbs = () => {
    if (!bc) return;
    bc.empty();
    it.ctx.slice(0, st.level ?? it.ctx.length).forEach((x, i) => {
      if (i) bc.createSpan({ cls: "cw-crumb-sep", text: " › " });
      const tx = plain(x.text), a = bc.createSpan({ cls: "cw-crumb", text: tx.length > 40 ? tx.slice(0, 39) + "…" : tx, attr: { "aria-label": (tx.length > 40 ? tx + "\n" : "") + t("crumbTip") } });
      a.onclick = (evt) => {
        evt.stopPropagation();
        if (import_obsidian15.Keymap.isModEvent(evt)) openAt(view.app, it.file, x.line, evt);
        else {
          st.level = i;
          p.recordDayPlay((dp) => recordDayCount(dp, "ctxExpanded", 1));
          crumbs();
          paint();
        }
      };
    });
    if (st.level == null) return;
    bc.createSpan({ cls: "cw-crumb cw-crumb-fold", text: t("fold") }).onclick = (evt) => {
      evt.stopPropagation();
      st.level = null;
      crumbs();
      paint();
    };
  };
  const cycleCrumb = () => {
    if (!it.ctx?.length) return false;
    st.level = st.level == null ? it.ctx.length - 1 : st.level > 0 ? st.level - 1 : null;
    if (st.level != null) p.recordDayPlay((dp) => recordDayCount(dp, "ctxExpanded", 1));
    crumbs();
    paint();
    return true;
  };
  crumbs();
  paint();
  st.onReplace = (nextText) => {
    it.text = nextText;
    it.end = it.line + nextText.split("\n").length - 1;
    md = cardMd(nextText);
    lines = md.split("\n");
    full = clozeReveal(md);
    paint();
  };
  if (prev) {
    c.cwState = { st, refill: () => {
    }, refreshMode: refreshFrames, cycleCrumb };
    refreshFrames();
    const foot = c.createDiv({ cls: "cw-prev-foot" });
    foot.createDiv({ cls: "cw-anki is-done", text: `${t("ease" + prev.ease)} · ${prev.label}` });
    const fBtns = foot.createSpan({ cls: "cw-prev-btns" });
    makeStarBtn(fBtns);
    makeTutorBtn(fBtns);
    c.addEventListener("mousedown", () => view.select(c));
    c.onclick = (evt) => {
      if (import_obsidian15.Keymap.isModEvent(evt)) openAt(view.app, it.file, it.line, evt);
    };
    c.addEventListener("contextmenu", (evt) => showWalkCardMenu(view, evt, it, st, null, c, { onHelped: refreshHelped, helpedBadge }));
    return c;
  }
  const packNow = () => p.isPlayMode() ? normalizeFxPack(p.settings.fxPack) : "classic";
  const retireCard = async (mode = "uncard") => {
    const res = await p.poolService.uncard(it);
    if (!res.ok) {
      new import_obsidian15.Notice(t(res.reason));
      return;
    }
    const ret = mode === "obsolete" ? await logRetiredCard(p, it, { tag: "obsolete" }) : null;
    p.recordDayPlay((dp) => recordDayCount(dp, "pruned", 1));
    tryResolveLeech(view, c, st);
    for (const v of p.views()) v.updateGoal();
    undoNotice(mode === "obsolete" ? t("retiredObsoleteMsg") : t("uncarded", { f: it.file.basename }), async () => {
      const ok = await res.undo();
      if (ok) {
        if (ret?.undo) await ret.undo();
        p.recordDayPlay((dp) => recordDayCount(dp, "pruned", -1));
        for (const v of p.views()) v.updateGoal();
      }
      return ok;
    });
    if (p.settings.fxSound) FX.erase(fxVol(p.settings), packNow());
    view.dismissWalk(c);
  };
  const doUncard = () => retireCard("uncard");
  const doRetireObsolete = () => retireCard("obsolete");
  const row = c.createDiv({ cls: "cw-actions" }), statusEl = p.scheduler.enabled ? c.createDiv({ cls: "cw-anki", text: "…" }) : null;
  const doBurn = async (bb) => {
    const rect = bb.getBoundingClientRect();
    row.querySelectorAll("button").forEach((x) => x.disabled = true);
    p.tracker.spend(st);
    try {
      const res = await p.scheduler.suspendCard(st.card.cardId);
      if (!p.scheduler.isLocal()) p.sync.snapSoon();
      st.answered = true;
      if (!st.goal) p.tracker.tick(st, "look");
      row.empty();
      c.querySelector(".cw-leech")?.remove();
      if (statusEl) {
        statusEl.removeClass("is-off");
        statusEl.addClass("is-done");
        statusEl.setText(t("burnFloat"));
      }
      recordSessionBurn(view.recap, 1);
      p.recordDayPlay((dp) => recordDayCount(dp, "burned", 1));
      const pack = normalizeFxPack(p.settings.fxPack), vol = fxVol(p.settings);
      if (p.settings.fxSound) FX.burn(vol, pack);
      if (p.settings.fxAnim) {
        FX.burst(rect, true, true, "burn");
        FX.float(rect, t("burnFloat"), "is-burn");
        FX.cardReact(c, "big");
      }
      tryResolveLeech(view, c, st, rect, 260);
      for (const v of p.views()) v.updateGoal();
      if (p.settings.fxAnim) {
        const target = view.goalEl?.querySelector(".cw-trail-walker, .cw-trail-lamp, .cw-goal-text");
        if (target?.isConnected) FX.sparkTo(rect, target.getBoundingClientRect(), { color: "#e5a93c", gold: true, onArrive: () => FX.hopWalker(view.goalEl) });
      }
      flashCardSweep(c);
      undoNotice(t("burnedOne"), async () => {
        const ok = await res.undo();
        if (ok) {
          recordSessionBurn(view.recap, -1);
          p.recordDayPlay((dp) => recordDayCount(dp, "burned", -1));
          for (const v of p.views()) v.updateGoal();
        }
        return ok;
      });
      setTimeout(() => st.done?.(), 650);
    } catch (e) {
      row.querySelectorAll("button").forEach((x) => x.disabled = false);
      new import_obsidian15.Notice(t("notRecorded", { e: e.message || e }));
    }
  };
  const syncScenarioBtn = () => {
    if (st.answered || !st.card || stageOf(st.card.interval, st.card.queue ?? 2).id < 2 || Number(st.card.interval) < MATURE_SCENARIO_MIN_DAYS || row.querySelector(".cw-scenario-btn")) return;
    const sb = row.createEl("button", { text: t("scenarioBtn"), cls: "cw-scenario-btn cw-btn-quiet", attr: { "aria-label": t("scenarioTip") } });
    sb.onclick = (evt) => {
      evt.stopPropagation();
      openCardTutor(view, c, st, sb, { scenarioCheck: true });
    };
  };
  const syncButtons = () => {
    if (!st.revealed || st.answered) return;
    row.empty();
    if (st.reviewable) answerButtons(view, row, statusEl, st, c);
    if (p.isPlayMode() && canBurnCard({
      revealed: st.revealed,
      answered: st.answered,
      canSuspendCard: p.scheduler.canSuspendCard,
      cardId: st.card?.cardId,
      interval: st.card?.interval,
      minDays: BURN_MIN_DAYS
    })) {
      const bb = row.createEl("button", { text: t("burnBtn"), cls: "cw-burn-btn", attr: { "aria-label": t("burnTip") } });
      bb.onclick = (evt) => {
        evt.stopPropagation();
        doBurn(bb);
      };
    }
    makeTutorBtn(row);
    syncScenarioBtn();
    makeStarBtn(row);
    const ub = row.createEl("button", { text: "⌫", cls: "cw-uncard-btn", attr: { "aria-label": t("uncardShort") } });
    ub.onclick = (evt) => {
      evt.stopPropagation();
      doUncard();
    };
    renderLeechBar(view, c, st, doUncard);
  };
  const reveal = () => {
    if (st.revealed) return;
    st.revealed = true;
    paint();
    if (p.settings.fxSound) FX.reveal(fxVol(p.settings), packNow());
    p.tracker.spend(st);
    p.tracker.tick(st, "look");
    syncButtons();
    if (p.isPlayMode() && p.settings.fxAnim) FX.cardReveal(c, body, row);
  };
  if (hiddenOf(null, false) !== full) {
    const rb = row.createEl("button", { cls: "cw-reveal" });
    rb.createSpan({ text: t("reveal") });
    if (!p.mobile) rb.createEl("kbd", { cls: "cw-kbd", text: "␣" });
    rb.onclick = (evt) => {
      evt.stopPropagation();
      reveal();
    };
    makeTutorBtn(row);
  } else syncButtons();
  const refill = async () => {
    if (!statusEl || st.answered) return;
    statusEl.empty();
    statusEl.removeClass("is-off");
    const res = await p.scheduler.inspectItem(it, { again: !!it.again, wasReviewable: st.reviewable });
    if (!c.isConnected) return;
    if (!res.ok) {
      statusEl.setText(res.statusText);
      if (res.retryable) statusEl.createEl("button", { text: t("retry") }).onclick = (evt) => {
        evt.stopPropagation();
        refill();
      };
      st.reviewable = false;
      statusEl.toggleClass("is-off", !!res.off);
      refreshFrames();
      syncButtons();
      return;
    }
    st.card = res.card || null;
    const needRepaint = !st.revealed && res.targetCloze && st.target !== res.targetCloze || !st.revealed && !!res.reverse !== st.reverse;
    if (res.targetCloze) st.target = res.targetCloze;
    st.reverse = !!res.reverse;
    if (needRepaint) paint();
    st.reviewable = !!res.reviewable;
    statusEl.setText(res.statusText);
    statusEl.toggleClass("is-off", !!res.off);
    refreshFrames();
    syncButtons();
    syncScenarioBtn();
  };
  c.cwState = { st, refill, refreshMode: () => {
    refreshFrames();
    syncButtons();
  }, cycleCrumb };
  refreshFrames();
  if (statusEl) refill();
  attachFocusSwipe(view, c, st);
  let downPt = null;
  c.addEventListener("mousedown", (evt) => {
    downPt = { x: evt.clientX, y: evt.clientY };
    view.select(c);
  });
  c.onclick = (evt) => {
    if (import_obsidian15.Keymap.isModEvent(evt)) {
      openAt(view.app, it.file, it.line, evt);
      return;
    }
    if (st.revealed || st.answered || view.focus.focused && c.hasClass("is-swiping")) return;
    if (typeof evt.target?.closest === "function" && evt.target.closest("a, button, input, textarea, select, .cw-crumbs, .cw-tutor-drawer")) return;
    const moved = downPt ? Math.hypot(evt.clientX - downPt.x, evt.clientY - downPt.y) : 0;
    if (moved < 6 && window.getSelection?.()?.isCollapsed !== false) reveal();
  };
  c.addEventListener("contextmenu", (evt) => showWalkCardMenu(view, evt, it, st, doUncard, c, { onRetireObsolete: doRetireObsolete, onHelped: refreshHelped, helpedBadge }));
  return c;
}
function answerButtons(view, row, el, st, cardEl) {
  const p = view.plugin, eases = p.settings.simpleRating ? [1, 3] : [1, 2, 3, 4];
  for (const ease of eases) {
    const b = row.createEl("button", { cls: `cw-ease is-${ease}` });
    const top = b.createSpan({ cls: "cw-ease-top" });
    top.createSpan({ text: p.settings.simpleRating ? t(ease === 1 ? "simpleAgain" : "simpleGood") : t("ease" + ease) });
    if (!p.mobile) top.createEl("kbd", { cls: "cw-kbd", text: ease === 3 && p.settings.simpleRating ? "␣" : String(ease) });
    const ivlHint = st.card?._preview?.[ease];
    if (ivlHint) b.createSpan({ cls: "cw-ease-ivl", text: ivlHint });
    b.onclick = async (evt) => {
      evt.stopPropagation();
      const rect = b.getBoundingClientRect();
      row.querySelectorAll("button").forEach((x) => x.disabled = true);
      p.tracker.spend(st);
      const dur = Math.max(1, Math.round(st.ms / 1e3)), prevIvl = st.card?.interval ?? null, prevQ = st.card?.queue ?? 2;
      const swiped = !!st._swipeExit;
      st._swipeExit = false;
      const prevGhost = p.isPlayMode() ? p.scheduler.ghostOf(st.card) : null;
      clearInterlude(view);
      try {
        const res = await p.scheduler.answer(st.card, ease, dur);
        st.answered = true;
        st.ease = ease;
        st.label = res.label;
        p.tracker.tick(st, "answer", ease);
        let againOffset = 0;
        if (ease === 1 && st.it && !st.it.again && view.walkQueue) {
          againOffset = Math.min(3, view.walkQueue.length);
          view.walkQueue.splice(againOffset, 0, { ...st.it, again: true });
          view.updateLeft();
        }
        row.empty();
        cardEl.querySelector(".cw-leech")?.remove();
        el.removeClass("is-off");
        el.addClass("is-done");
        const isPlay = p.isPlayMode(), trackPlay = !!p.settings.gamifyEnabled, effPrev = res.prevIvl ?? prevIvl;
        const stageHit = trackPlay ? crossedStage(effPrev, res.nextIvl, ease, res.prevQueue ?? prevQ) : null;
        const rescued = !!(trackPlay && st.it.again && ease >= 3);
        const ghostCleared = !!(prevGhost && ease >= 3 && prevGhost.lit + 1 >= prevGhost.total);
        el.setText(
          isPlay && ease === 1 && againOffset > 0 ? t("againTuck", { n: againOffset }) : res.label + (isPlay && res.nextIvl >= 3 && stageHit && !stageHit.major ? ` · ${stageLabel(stageHit.to.id)}` : "")
        );
        const lateTier = view.lastLate?.get(p.scheduler.noteKey(st.it)) || 0;
        if (trackPlay) {
          const subj = !st.it.lang && p.subjects.list().length ? p.subjects.of(st.it) : "";
          const title = plain(cardMd(st.it.text).split("\n")[0]);
          const ansInfo = { rescued, majorMilestone: !!stageHit?.major, subject: subj, prevIvl: effPrev, at: st.it.at || 0, lateTier, title, path: st.it.file.path, line: st.it.line };
          recordSessionAnswer(view.recap, { ms: st.ms || 0, ...ansInfo });
          p.recordDayPlay((dp) => recordDayAnswer(dp, { ...ansInfo, focused: !!view.focus.focused, reunion: effPrev != null && Number(effPrev) >= 30 || lateTier >= 2 }));
        }
        const vol = fxVol(p.settings), good = ease >= 3;
        let hasAnswerFloat = false;
        const isBig = !!(isPlay && (stageHit?.major || rescued || ghostCleared));
        if (isPlay) {
          const pack = normalizeFxPack(p.settings.fxPack), flowRes = view.advanceFlow();
          const goalRecent = Date.now() - (view.lastGoalFxAt || 0) < GOAL_FX_SUPPRESS_MS;
          const fx = pickAnswerFx({ goalRecent, stageHit, rescued, ghostCleared, tieredUp: flowRes.tieredUp, ease });
          if (p.settings.fxSound && fx.sound !== "none") {
            if (fx.sound === "milestone") FX.milestone(vol, pack);
            else if (fx.sound === "rescue") FX.rescue(vol, pack);
            else if (fx.sound === "flowUp") FX.flowUp(vol, flowRes.tier, pack);
            else if (fx.sound === "easy") FX.easy(vol, flowPitchStep(flowRes.count), pack, flowRes.tier);
            else if (fx.sound === "up") FX.up(vol, flowPitchStep(flowRes.count), pack, flowRes.tier);
            else if (fx.sound === "hard") FX.hard(vol, pack);
            else FX.down(vol, pack);
          }
          if (p.settings.fxAnim) {
            const burstKind = stageHit?.major ? "milestone" : rescued || ghostCleared ? "rescue" : ease === 4 ? "easy" : ease === 3 ? "good" : ease === 2 ? "hard" : "again";
            FX.burst(rect, ease >= 2, isBig, burstKind);
            FX.cardReact(cardEl, isBig ? "big" : burstKind);
            if (stageHit?.major) {
              FX.float(rect, `${stageLabel(stageHit.from.id)} → ${stageLabel(stageHit.to.id)}`, "is-milestone");
              hasAnswerFloat = true;
            } else if (rescued) {
              FX.float(rect, t("rescuedFloat"), "is-rescue");
              hasAnswerFloat = true;
            } else if (flowRes.tieredUp) {
              FX.float(rect, t("flowUp", { n: flowRes.count }), "is-flow");
              hasAnswerFloat = true;
            } else if (ease === 4) {
              FX.float(rect, t("easyFloat"), "is-flow");
              hasAnswerFloat = true;
            }
          }
          if (stageHit?.major) flashCardSweep(cardEl);
        } else {
          if (p.settings.fxAnim) FX.burst(rect, good);
          if (p.settings.fxSound) {
            if (good) FX.up(vol, 0, "classic");
            else FX.down(vol, "classic");
          }
        }
        if (ghostCleared) {
          cardEl.querySelectorAll(".cw-ghost-dot").forEach((d) => d.addClass("is-lit"));
          if (isPlay && p.settings.fxAnim) {
            const popGhost = () => FX.float(rect, t("ghostClearedFloat"), "is-rescue");
            if (hasAnswerFloat) setTimeout(popGhost, 260);
            else popGhost();
            hasAnswerFloat = true;
          }
        }
        if (ease >= 3) tryResolveLeech(view, cardEl, st, rect, hasAnswerFloat ? 260 : 0);
        if (trackPlay) for (const v of p.views()) v.updateGoal();
        if (isPlay) {
          FX.pulsePill(view.goalEl?.querySelector(".cw-flow-pill"));
          const doneNow = p.tracker.goalDone(), goalNow = p.tracker.goalTarget();
          const gm = goalMilestone(doneNow, goalNow);
          if (gm && view._lastMilestoneDone !== doneNow) {
            view._lastMilestoneDone = doneNow;
            const anchor = view.goalEl?.querySelector(".cw-trail-walker, .cw-trail-lamp, .cw-goal-text");
            if (p.settings.fxSound && gm === "halfway" && Date.now() - (view.lastGoalFxAt || 0) >= GOAL_FX_SUPPRESS_MS) {
              setTimeout(() => FX.halfway(vol, normalizeFxPack(p.settings.fxPack)), 160);
            }
            if (p.settings.fxAnim && anchor?.isConnected) {
              FX.float(anchor.getBoundingClientRect(), t(gm === "lastOne" ? "lastOneFloat" : "halfwayFloat"), gm === "lastOne" ? "is-milestone" : "is-flow");
            }
          }
          if (p.settings.fxAnim && !swiped) {
            const target = view.goalEl?.querySelector(doneNow >= goalNow ? ".cw-trail-lamp" : ".cw-trail-walker") || view.goalEl?.querySelector(".cw-goal-text");
            if (target?.isConnected) {
              const color = ease === 1 ? "#e0a53c" : ease === 4 ? "#48dbfb" : isBig ? "#ffd166" : "#5cc495";
              FX.sparkTo(rect, target.getBoundingClientRect(), { color, gold: isBig, onArrive: () => FX.hopWalker(view.goalEl) });
            }
          }
        }
        maybeShowInterlude(view);
        const delay = swiped ? 120 : !isPlay ? 900 : isBig ? 880 : ease === 1 ? 640 : 520;
        setTimeout(() => {
          if (st.tutorEl?.isConnected && !st.tutorEl.hasClass("is-hidden")) {
            st.deferredDone = true;
            return;
          }
          st.done?.(swiped ? { skipFlipOut: true } : void 0);
        }, delay);
        if (res.checkDuration && await res.checkDuration()) el.setText(el.getText() + t("durWarn"));
      } catch (e) {
        if (swiped) {
          cardEl.removeClass("is-swiping", "is-swipe-fly");
          cardEl.setCssStyles({ transform: "", opacity: "", transition: "" });
        }
        row.querySelectorAll("button").forEach((x) => x.disabled = false);
        new import_obsidian15.Notice(t("notRecorded", { e: e.message || e }));
      }
    };
  }
}

// src/view.js
var CardView = class _CardView extends import_obsidian16.ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.shift = 0;
    this.focus = new FocusController(this);
    this.flow = { count: 0, lastAt: 0 };
    this.recap = createSessionRecap();
    this.recapDay = "";
    this.wrappedUp = false;
    this.lastGoalFxAt = 0;
    this.lastLate = null;
    this.finishBox = null;
    this.wrapBtn = null;
    this.playBtn = null;
    this.styleBtn = null;
    this.tabsTitleEl = null;
    this._tabsMeta = null;
    this.questsOpen = false;
    this._seenQuestsDay = "";
    this._seenQuests = /* @__PURE__ */ new Set();
    this.gamepad = new GamepadController(this, _CardView);
    this.interludeCount = 0;
    this.lastInterludeKey = "";
    this.harvestState = null;
    this.harvestDays = 1;
    this.showInboxSetup = false;
  }
  getViewType() {
    return VIEW;
  }
  getDisplayText() {
    return t("viewTitle");
  }
  getIcon() {
    return "layers";
  }
  async onClose() {
    this.plugin.viewClosed();
  }
  async onOpen() {
    this.registerDomEvent(document, "keydown", (evt) => this.onKey(evt));
    this.registerDomEvent(document, "keydown", (evt) => this.focus.onEscape(evt, _CardView), true);
    this.scope = new import_obsidian16.Scope(this.app.scope);
    this.register(() => this.focus.dispose());
    this.register(() => this.gamepad.dispose());
    this.plugin.tracker.mark = Date.now();
    await this.render();
    if (!this.plugin.scheduler.isLocal()) this.plugin.sync.poll();
    this.gamepad.sync();
  }
  stepCard(dir) {
    const cards = [...this.contentEl.querySelectorAll(LIVE_SEL)], c = this.selected?.isConnected && this.selected.matches(LIVE_SEL) ? this.selected : null;
    if (!cards.length) return;
    if (dir < 0 && c && cards[0] === c && this.history?.length > this.backEls.length) {
      this.back();
      return;
    }
    const i = c ? cards.indexOf(c) + (dir > 0 ? 1 : -1) : 0, to = cards[Math.max(0, Math.min(cards.length - 1, i))];
    if (this.focus.focused) {
      if (to !== c) {
        this.focus.flipOut(c, dir);
        this.focus.focusOn(to, null, dir);
      }
    } else this.select(to, true);
  }
  onKey(evt) {
    handleViewKey(this, evt, _CardView);
  }
  isEditingInline() {
    const el = this.contentEl;
    if (!el?.isConnected) return false;
    if (el.querySelector(".cw-draft-ed, .cw-tutor-save, .cw-paste-box, .cw-merge-panel, .cw-tutor-drawer:not(.is-hidden), .is-leaving")) return true;
    const ae = el.ownerDocument?.activeElement;
    if (typeof ae?.matches === "function" && el.contains(ae) && ae.matches("input, textarea, select, [contenteditable='true']")) return true;
    return [...el.querySelectorAll(".cw-inbox-add input, .cw-tutor-add input")].some((i) => i.value?.trim());
  }
  async refreshTabBadges() {
    const title = this.tabsTitleEl;
    if (!title?.isConnected || !this._tabsMeta) return;
    const prevPulse = title.querySelector(".cw-mode-tabs .cw-badge-cap.is-pulse")?.textContent || "";
    const pool = await this.plugin.poolService.walk();
    if (!title.isConnected || !this._tabsMeta) return;
    const rangeEl = title.querySelector(".cw-range");
    title.querySelector(".cw-mode-tabs")?.remove();
    renderWalkTabs(this, title, { ...this._tabsMeta, pool, todayBiz: this.plugin.tracker.businessDay(), beforeEl: rangeEl });
    const nextBadge = title.querySelector(".cw-mode-tabs .cw-badge-cap.is-pulse");
    if (nextBadge && nextBadge.textContent !== prevPulse && this.plugin.isPlayMode() && this.plugin.settings.fxAnim) {
      FX.pulsePill(nextBadge);
    }
    if (this.finishBox?.isConnected) this.paintFinish();
  }
  select(c, scroll) {
    if (this.selected && this.selected !== c) this.selected.removeClass("is-selected");
    this.selected = c || null;
    if (c) {
      c.addClass("is-selected");
      if (scroll) c.scrollIntoView({ block: "nearest" });
    }
  }
  async render() {
    const seq = this.renderSeq = (this.renderSeq || 0) + 1, stale = () => seq !== this.renderSeq;
    const el = this.contentEl, p = this.plugin, today = p.tracker.businessDay();
    if (this.recapDay !== today) {
      this.recap = createSessionRecap();
      this.recapDay = today;
    }
    this.finishBox = null;
    this.wrapBtn = null;
    this.styleBtn = null;
    this.tabsTitleEl = null;
    this._tabsMeta = null;
    el.empty();
    el.addClass("cw-view");
    el.toggleClass("cw-swipe-on", isSwipeEnabled(p.settings.swipeGesture, p.mobile));
    this.selected = null;
    this.focus.bindKeys();
    if (p.settings.gamifyEnabled) checkQuestFx(this, today, true);
    const top = el.createDiv({ cls: "cw-top" }), head = top.createDiv({ cls: "cw-head" }), btns = (head.createEl("b", { text: t("head", { date: today }) }), head.createSpan({ cls: "cw-head-btns" }));
    this.backEls = [];
    this.backBtn = btns.createEl("button", { text: "↶", attr: { "aria-label": t("backTip") } });
    this.backBtn.onclick = () => this.back();
    this.backBtn.disabled = !this.history?.length;
    this.focusBtn = btns.createEl("button", { text: "◎", cls: "cw-focus-btn", attr: { "aria-label": t("focusTip") } });
    this.focusBtn.onclick = () => {
      if (this.focusBtn.disabled) return;
      if (this.focus.focused) this.focus.exit();
      else this.focus.enter();
    };
    btns.createEl("button", { text: "↻", attr: { "aria-label": t("againTip") } }).onclick = () => {
      if (this.activeMode === "inbox" || this.activeMode === "tutor") p.poolService.cache = null;
      else this.shift++;
      this.wrappedUp = false;
      this.render();
    };
    this.playBtn = p.settings.gamifyEnabled ? btns.createEl("button", { text: "✦", cls: "cw-play-btn" }) : null;
    if (this.playBtn) this.playBtn.onclick = () => p.setPlayMode(!p.isPlayMode());
    this.pauseBtn = p.settings.reviewLog ? btns.createEl("button", { cls: "cw-pause-btn" }) : null;
    if (this.pauseBtn) this.pauseBtn.onclick = () => p.tracker.setPaused(!p.tracker.paused);
    this.updatePause();
    this.applyPlayMode();
    this.syncEl = top.createDiv({ cls: "cw-sync" });
    renderSync(this);
    this.goalEl = top.createDiv({ cls: "cw-goal" });
    this.updateGoal();
    await this.renderWalk(el, today, stale);
    if (!stale()) {
      if (this.focus.focused) {
        const f = el.querySelector(LIVE_SEL);
        if (f) this.focus.focusOn(f, null);
      } else if (!this.selected?.isConnected) {
        const f = el.querySelector(LIVE_SEL);
        if (f) this.select(f);
      }
    }
  }
  applyPlayMode() {
    const on = this.plugin.isPlayMode();
    this.contentEl.toggleClass("cw-play-mode", on);
    this.contentEl.setAttr("data-flow", on ? String(flowTier(this.flow.count)) : "0");
    if (this.playBtn) this.playBtn.setAttr("aria-label", t(on ? "playTipOff" : "playTipOn"));
    for (const c of this.contentEl.querySelectorAll(".cw-walk")) c.cwState?.refreshMode?.();
    if (this.goalEl?.isConnected) this.updateGoal();
    if (this.finishBox?.isConnected) this.paintFinish();
  }
  advanceFlow() {
    this.flow = advanceFlow(this.flow, Date.now(), { paused: this.plugin.tracker.paused, idleMs: SESSION_IDLE_MS });
    if (this.plugin.isPlayMode()) this.contentEl.setAttr("data-flow", String(this.flow.tier));
    return this.flow;
  }
  updatePause() {
    const on = !!this.plugin.tracker.paused;
    this.contentEl.toggleClass("is-paused", on);
    if (!this.pauseBtn) return;
    this.pauseBtn.setText(on ? "▶︎" : "‖");
    this.pauseBtn.setAttr("aria-label", t(on ? "resumeTip" : "pauseTip"));
  }
  renderSync() {
    renderSync(this);
  }
  updateGoal() {
    const g = this.goalEl;
    if (!g?.isConnected) return;
    const p = this.plugin, isPlay = p.isPlayMode(), done = p.tracker.goalDone(), goal = p.tracker.goalTarget(), today = p.tracker.businessDay();
    g.empty();
    g.toggleClass("is-met", done >= goal);
    if (isPlay) renderTrailBar(g, done, goal);
    else g.createDiv({ cls: "cw-goal-bar" }).createDiv({ cls: "cw-goal-fill" }).setCssStyles({ width: Math.min(100, done / goal * 100) + "%" });
    if (isPlay) renderFlowPill(g, this.flow.count);
    g.createSpan({ cls: "cw-goal-text", text: t(done >= goal ? "goalMet" : "goal", { done, goal }) });
    const days = p.scheduler.getReviewDaysMap(), quests = isPlay ? getDailyQuests(p, today) : null;
    if (days) {
      const row = g.createDiv({ cls: "cw-streak" });
      const n = (d) => Math.max(days[d] || 0, p.tracker.dayCount(d));
      const showRestPass = isPlay && !!p.settings.gamifyRestPass;
      const info = isPlay ? computeStreak(n, goal, today, { restPass: showRestPass, passEvery: REST_PASS_EVERY, maxPasses: REST_PASS_MAX }) : null;
      for (let i = 13; i >= 0; i--) {
        const d = shiftIsoDay(today, -i), k = n(d), isRest = !!(info && k === 0 && info.restDays.has(d));
        row.createSpan({
          cls: "cw-day" + (k >= goal ? " is-met" : k ? " is-some" : isRest ? " is-rest" : ""),
          attr: { "aria-label": isRest ? t("dayRestTip", { d }) : t("dayTip", { d, n: k }) }
        });
      }
      let streak = 0;
      if (info) streak = info.streak;
      else for (let i = n(today) ? 0 : 1; n(shiftIsoDay(today, -i)); i++) streak++;
      row.createSpan({ cls: "cw-streak-text", text: streak ? t("streak", { n: streak }) : t("streak0") });
      if (isPlay) renderGoalExtras(this, g, row, { streakInfo: info, showRestPass, quests });
    } else {
      if (isPlay) {
        const row = g.createDiv({ cls: "cw-streak" });
        renderGoalExtras(this, g, row, { streakInfo: { passes: 0, nextPassIn: 0 }, showRestPass: false, quests });
      }
      p.scheduler.reviewDays().then((ok) => {
        if (ok) this.updateGoal();
      });
    }
    if (isPlay) checkQuestFx(this, today, false);
    this.updateLeft();
  }
  bumpGoal() {
    const g = this.goalEl;
    if (!g?.isConnected || reducedMotion()) return;
    g.querySelector(".cw-goal-fill")?.animate?.([{ filter: "brightness(1.35)", transform: "scaleY(1.6)" }, { filter: "none", transform: "none" }], { duration: 420, easing: GLIDE_EASE });
    g.querySelector(".cw-trail-walker")?.animate?.([{ transform: "translate(-50%, -50%) scale(1.5)" }, { transform: "translate(-50%, -50%) scale(1)" }], { duration: 420, easing: GLIDE_EASE });
    g.querySelector(".cw-goal-text")?.animate?.([{ transform: "scale(1.18)" }, { transform: "none" }], { duration: 320, easing: GLIDE_EASE });
  }
  updateLeft() {
    const el = this.leftEl;
    if (!el?.isConnected) return;
    const k = this.activeMode === "inbox" || this.activeMode === "tutor" ? 0 : this.contentEl.querySelectorAll(LIVE_SEL + ":not(.is-prev)").length + (this.walkQueue?.length || 0);
    el.setText(k ? t(this.wrappedUp ? "leftWrap" : "left", { n: k }) : "");
    if (this.wrapBtn) this.wrapBtn.setCssStyles({ display: k > 2 && !this.wrappedUp ? "" : "none" });
  }
  doWrapUp() {
    if (!this.walkBox?.isConnected || this.wrappedUp || this.activeMode === "inbox" || this.activeMode === "tutor") return;
    const vis = [...this.walkBox.querySelectorAll(LIVE_SEL + ":not(.is-prev)")].map((el) => ({
      id: el,
      again: !!el.cwState?.st?.it?.again,
      revealed: !!el.cwState?.st?.revealed,
      priority: el === this.selected || el.hasClass("is-focus")
    }));
    const q = (this.walkQueue || []).map((it, idx) => ({ id: idx, again: !!it.again }));
    const plan = planWrapUp(vis, q, 2);
    this.walkQueue = (this.walkQueue || []).filter((_, idx) => plan.keepQueueIds.has(idx));
    this.wrappedUp = true;
    let droppedSelected = false;
    for (const v of vis) {
      if (!plan.dropVisibleIds.has(v.id)) continue;
      if (this.selected === v.id) {
        this.select(null);
        droppedSelected = true;
      }
      collapseCard(v.id, () => this.updateLeft());
    }
    if (droppedSelected) {
      const first = this.walkBox.querySelector(LIVE_SEL + ":not(.is-prev)");
      if (first) this.select(first, true);
    }
    this.updateLeft();
  }
  paintFinish() {
    if (!this.finishBox?.isConnected) return;
    const p = this.plugin, done = p.tracker.goalDone(), goal = p.tracker.goalTarget(), today = p.tracker.businessDay();
    const inboxOn = !!String(p.settings.inboxFolder || "").trim();
    const readyDrafts = inboxOn ? (p.poolService.cache?.inbox || []).filter((d) => (!d.meta?.cool || d.meta.cool <= today) && diffIsoDays(d.dateIso, today) <= INBOX_STALE_DAYS).length : 0;
    const pulse = inboxOn && p._deltaPulse?.day === today ? p._deltaPulse : null;
    if (inboxOn && !pulse && !p._deltaPulsePromise) {
      peekDeltaPulse(p).then((pl) => {
        if (pl?.count && this.finishBox?.isConnected) this.paintFinish();
      });
    }
    renderFinishCard(this, this.finishBox, {
      done,
      goal,
      wrappedUp: this.wrappedUp,
      isPlay: p.isPlayMode(),
      recap: this.recap,
      dayPlay: p.settings.gamifyEnabled ? p.local.dayPlay?.[today] : null,
      quests: p.isPlayMode() ? getDailyQuests(p, today) : null,
      today,
      deltaBridge: inboxOn ? {
        pulseCount: pulse?.count || 0,
        readyDrafts,
        onOpenInbox: async (scan) => {
          this._wantSelectIdx = null;
          p.local.walkMode = "inbox";
          p.saveLocal();
          if (scan && pulse?.result) {
            this.harvestState = pulse.result;
            this.harvestOpen = true;
            await this.render();
          } else if (scan) await runHarvestNow(this, 1);
          else await this.render();
        }
      } : null,
      onMore: (n) => {
        this.target = this.wrappedUp && done < goal ? done + n : Math.max(goal, done) + n;
        this.wrappedUp = false;
        this.targetDay = today;
        this.render();
      },
      onResumeGoal: () => {
        this.target = 0;
        this.wrappedUp = false;
        this.render();
      }
    });
  }
  walkFinished(box) {
    this.finishBox = box.createDiv({ cls: "cw-finish" });
    this.paintFinish();
    this.updateLeft();
  }
  async renderWalk(el, today, stale = () => false) {
    const p = this.plugin, n = p.settings.reviewCount, subs = p.subjects.list(), hasLang = p.poolService.langOn();
    const inboxOn = !!String(p.settings.inboxFolder || "").trim(), want = p.local.walkMode;
    const setupInbox = !inboxOn && want === "inbox" && this.showInboxSetup;
    const typeRules = parseCardTypes(p.settings.cardTypes);
    const typeFilter = typeRules.some((r) => r.name === p.local.walkType) ? p.local.walkType : "";
    const mode = want === "main" || want === "lang" && hasLang || (want === "inbox" || want === "tutor") && inboxOn || setupInbox || want?.startsWith("s:") && (subs.some((x) => "s:" + x.name === want) || want === "s:" + t("other")) ? want : "main";
    this.activeMode = mode;
    const triage = mode === "inbox" || mode === "tutor";
    if (triage && this.focus.focused) this.focus.exit();
    if (this.focusBtn) this.focusBtn.disabled = triage;
    if (this.backBtn) this.backBtn.disabled = triage || !this.history?.length;
    const subj = mode.startsWith("s:") ? mode.slice(2) : null;
    const range = WALK_RANGES.some((r) => r[0] === p.local.walkRange) ? p.local.walkRange : "all";
    const days = WALK_RANGES.find((r) => r[0] === range)[2];
    const since = days ? (0, import_obsidian16.moment)(today, "YYYY-MM-DD").subtract(days - 1, "days").valueOf() : -Infinity;
    const pool = await p.poolService.walk();
    if (stale()) return;
    const todayBiz = p.tracker.businessDay(), s = el.createDiv({ cls: "cw-sec cw-walk-sec" }), h = s.createDiv({ cls: "cw-sec-h" }), title = h.createEl("span", { text: t("walk") });
    this.tabsTitleEl = title;
    this._tabsMeta = { mode, subj, hasLang, inboxOn };
    renderWalkTabs(this, title, { mode, subj, hasLang, inboxOn, pool, todayBiz });
    if (mode === "inbox") {
      if (setupInbox) renderInboxSetupCard(this, s);
      else renderInboxTab(this, s, pool, todayBiz);
      return;
    }
    if (mode === "tutor") {
      renderTutorTab(this, s, pool, todayBiz);
      return;
    }
    const lang2 = mode === "lang", paused = new Set(Array.isArray(p.settings.pausedSubjects) ? p.settings.pausedSubjects : []);
    let notes = null;
    if (p.scheduler.enabled) {
      try {
        notes = await p.scheduler.openNotes(pool);
      } catch {
      }
    }
    if (stale()) return;
    this.lastLate = notes?.late || null;
    const inScope = (it) => !!it.lang === lang2 && it.at >= since && (!subj || p.subjects.of(it) === subj) && (lang2 || subj || !paused.has(p.subjects.of(it))) && (lang2 || !typeFilter || it.type === typeFilter);
    const canDraw = (it) => {
      if (!notes) return true;
      const k = p.scheduler.noteKey(it);
      return !k || notes.open.has(k);
    };
    const pick = (arr) => arr.filter((it) => inScope(it) && canDraw(it));
    const src = { card: pick(pool.card), cloze: pick(pool.cloze) }, dueN = notes?.due || /* @__PURE__ */ new Set();
    const rand = rng(today + "#" + this.shift + "#" + mode + "#" + range + "#" + typeFilter), weigh = p.poolService.drawWeigher(notes), shuffle = (arr, r) => weightedShuffle(arr, r, weigh);
    const due = dueN.size ? shuffle([...src.card, ...src.cloze].filter((it) => dueN.has(p.scheduler.noteKey(it))), rand) : [];
    h.createEl("span", { cls: "cw-hint", text: t("counts", { c: src.card.length, z: src.cloze.length }) + (due.length ? t("dueN", { n: due.length }) : "") });
    this.leftEl = h.createSpan({ cls: "cw-hint cw-left" });
    this.styleBtn = h.createEl("button", { text: `${walkStyleLabel(normalizeWalkStyle(p.local.walkStyle))} ▾`, cls: "cw-style-btn", attr: { "aria-label": t("walkStyleTip") } });
    this.styleBtn.onclick = (evt) => openWalkStyleMenu(this, evt, today);
    this.wrapBtn = h.createEl("button", { text: t("wrapUp"), cls: "cw-wrap-btn", attr: { "aria-label": t("wrapUpTip") } });
    this.wrapBtn.setCssStyles({ display: "none" });
    this.wrapBtn.onclick = () => this.doWrapUp();
    const rtabs = title.createSpan({ cls: "cw-tabs cw-range" });
    for (const [r, key] of WALK_RANGES) rtabs.createEl("button", { text: t(key), cls: r === range ? "is-active" : "" }).onclick = async () => {
      p.local.walkRange = r;
      p.saveLocal();
      this.render();
    };
    if (p.scheduler.enabled && !lang2) renderPacingSlot(this, s, pool, stale);
    if (subs.length && (mode === "main" || subj)) renderSubjectChips(this, s, { subs, mode, paused, pool, since, canDraw });
    if (!lang2) renderTypeChips(this, s, { typeRules, typeFilter, pool, since, subj, canDraw });
    const order = [...due], taken = new Set(due);
    const lists = weightedShuffle(Object.keys(src), rand, () => 1).map((k) => shuffle(src[k], rand).filter((x) => !taken.has(x)));
    for (let i = 0; lists.some((l) => i < l.length); i++) for (const l of lists) if (i < l.length) order.push(l[i]);
    const walkStyle = normalizeWalkStyle(p.local.walkStyle);
    if (p.isPlayMode() && walkStyle !== "standard") {
      const lt = Math.max(0, Number(p.settings.leechThreshold) || 0);
      const leeches = lt > 0 && (walkStyle === "minefield" || walkStyle === "warmup") ? await p.scheduler.leechNoteKeys(lt, walkStyle === "minefield") : /* @__PURE__ */ new Set();
      if (stale()) return;
      const can = (it) => !notes || notes.open.has(p.scheduler.noteKey(it));
      const openOrder = order.filter(can), heldOrder = order.filter((it) => !can(it));
      const sortedOpen = sortByWalkStyle(openOrder, walkStyle, (it) => {
        const nk = p.scheduler.noteKey(it);
        return { len: plain(cardMd(it.text)).length, at: it.at || 0, isDue: dueN.has(nk), lateTier: notes?.late?.get(nk) || 0, typeTag: it.typeTag || "", isLeech: !!(nk && leeches.has(nk)) };
      });
      order.splice(0, order.length, ...sortedOpen, ...heldOrder);
    } else if (notes) {
      const can = (it) => notes.open.has(p.scheduler.noteKey(it));
      order.splice(0, order.length, ...order.filter(can), ...order.filter((it) => !can(it)));
    }
    if (!order.length) {
      const held = allCards(pool).some(inScope);
      s.createDiv({ cls: "cw-hint", text: held ? t("emptyDue") : lang2 ? t("emptyLang") : typeFilter ? t("emptyType") : subj ? t("emptySubj", { s: subj }) : days ? t("emptyRange", { n: days }) : t("emptyAll") });
      return;
    }
    this.walkBox = s;
    if (this.targetDay !== today) {
      this.target = 0;
      this.wrappedUp = false;
      this.targetDay = today;
    }
    const wantTarget = this.target > 0 ? this.target : p.tracker.goalTarget();
    const left = Math.max(0, wantTarget - p.tracker.goalDone());
    if (!left) {
      this.walkQueue = [];
      this.walkFinished(s);
      return;
    }
    const batch = order.slice(0, left);
    this.walkQueue = batch.slice(n);
    for (const it of batch.slice(0, n)) this.walkCard(s, it);
    this.updateLeft();
  }
  dismissWalk(c, { skipFlipOut = false } = {}) {
    if (!c.matches(LIVE_SEL)) return;
    const st = c.cwState?.st;
    if (st?.answered) {
      this.dropBack();
      (this.history || (this.history = [])).push({ it: st.it, ease: st.ease, label: st.label });
      if (this.backBtn) this.backBtn.disabled = false;
    }
    const inFocus = this.focus.focused && c.hasClass("is-focus");
    const finish = () => {
      const box = c.parentElement, wasSel = this.selected === c, at = box ? [...box.querySelectorAll(".cw-walk:not(.is-prev)")].indexOf(c) : -1;
      c.remove();
      const next = box === this.walkBox ? this.walkQueue?.shift() : null;
      if (next) {
        const nc = this.walkCard(box, next);
        if (this.plugin.isPlayMode() && this.plugin.settings.fxAnim && !inFocus) FX.cardDeal(nc);
      } else if (box && !box.querySelector(".cw-walk:not(.is-prev)") && box === this.walkBox) this.walkFinished(box);
      this.updateLeft();
      if (wasSel || inFocus) {
        const rest = box ? [...box.querySelectorAll(LIVE_SEL + ":not(.is-prev)")] : [];
        const to = rest[Math.min(at, rest.length - 1)];
        if (inFocus && this.focus.focused && to) this.focus.focusOn(to, null);
        else this.select(to, true);
      }
    };
    if (inFocus) {
      c.addClass("is-exiting");
      if (!skipFlipOut) this.focus.flipOut(c, 1);
      finish();
    } else collapseCard(c, finish);
  }
  back() {
    const box = this.walkBox, cur = this.focus.focused ? this.contentEl.querySelector(".cw-walk.is-focus:not(.is-exiting)") : this.selected;
    const depth = this.backEls.indexOf(cur) + 1 + 1;
    let c = this.backEls[depth - 1];
    if (!c?.isConnected) {
      const h = this.history || [];
      if (depth > h.length || !box?.isConnected) {
        new import_obsidian16.Notice(t("noPrev"));
        return;
      }
      c = this.walkCard(box, h[h.length - depth], depth);
      const top = [...box.children].find((x) => x !== c && (x.hasClass("cw-walk") || x.hasClass("cw-finish")));
      if (top) box.insertBefore(c, top);
      this.backEls[depth - 1] = c;
      if (!this.focus.focused) glide(c, null, -28);
    }
    if (this.focus.focused) {
      if (c !== cur) {
        this.focus.flipOut(cur, -1);
        this.focus.focusOn(c, null, -1);
      }
    } else this.select(c, true);
  }
  dropBack() {
    for (const e of this.backEls || []) if (e.isConnected) collapseCard(e);
    this.backEls = [];
  }
  walkCard(parent, it, depth) {
    return renderWalkCard(this, parent, it, depth);
  }
  recheck() {
    for (const c of this.contentEl.querySelectorAll(LIVE_SEL)) c.cwState?.refill();
  }
};

// src/settings.js
var import_obsidian17 = require("obsidian");
var CWSettings = class extends import_obsidian17.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
    this._openGroups = /* @__PURE__ */ new Set(["core", "delta"]);
  }
  display() {
    const c = this.containerEl;
    c.empty();
    const p = this.plugin, s = p.settings;
    const save = () => p.saveSettings();
    const group = (id, title, defOpen = false) => {
      const det = c.createEl("details", { cls: "cw-set-group" });
      det.open = this._openGroups ? this._openGroups.has(id) : defOpen;
      det.createEl("summary", { cls: "cw-set-sum", text: title });
      det.addEventListener("toggle", () => {
        if (det.open) this._openGroups.add(id);
        else this._openGroups.delete(id);
      });
      return det.createDiv({ cls: "cw-set-body" });
    };
    const text = (host, name, desc, key) => new import_obsidian17.Setting(host).setName(name).setDesc(desc || "").addText((x) => x.setValue(String(s[key] ?? "")).onChange(async (v) => {
      s[key] = v;
      await save();
    }));
    const num = (host, name, desc, key, min = 1, float = false) => new import_obsidian17.Setting(host).setName(name).setDesc(desc || "").addText((x) => x.setValue(String(s[key])).onChange(async (v) => {
      const n = float ? parseFloat(v) : parseInt(v);
      if (n >= min) {
        s[key] = n;
        await save();
      }
    }));
    const tog = (host, name, desc, key) => new import_obsidian17.Setting(host).setName(name).setDesc(desc || "").addToggle((x) => x.setValue(!!s[key]).onChange(async (v) => {
      s[key] = v;
      await save();
    }));
    const area = (host, name, desc, key, rows) => {
      let ta;
      new import_obsidian17.Setting(host).setName(name).setDesc(desc).addTextArea((x) => {
        ta = x;
        x.setValue(String(s[key] ?? "")).onChange(async (v) => {
          s[key] = v;
          await save();
        });
        x.inputEl.rows = rows;
        x.inputEl.addClass("cw-wide");
      });
      return ta;
    };
    const isAnki = s.schedulerMode === "anki";
    const gCore = group("core", t("sGrpCore"), true);
    new import_obsidian17.Setting(gCore).setName(t("sSchedMode")).setDesc(t("sSchedModeD")).addDropdown((dd) => {
      dd.addOption("local", t("sSchedLocal")).addOption("anki", t("sSchedAnki")).setValue(isAnki ? "anki" : "local").onChange(async (v) => {
        await p.setSchedulerMode(v);
        this.display();
      });
    });
    text(gCore, t("sJournal"), t("sJournalD"), "journalFolder");
    text(gCore, t("sExclude"), t("sExcludeD"), "excludeFolders");
    text(gCore, t("sPrivate"), t("sPrivateD"), "privateLinks");
    num(gCore, t("sCount"), "", "reviewCount");
    num(gCore, t("sGoal"), "", "reviewGoal");
    new import_obsidian17.Setting(gCore).setName(t("sSimpleRating")).setDesc(t("sSimpleRatingD")).addToggle((x) => x.setValue(!!s.simpleRating).onChange(async (v) => {
      s.simpleRating = v;
      await save();
      p.views().forEach((vw) => vw.render());
    }));
    new import_obsidian17.Setting(gCore).setName(t("sSwipe")).setDesc(t("sSwipeD")).addDropdown((dd) => {
      for (const m of SWIPE_MODES) dd.addOption(m, swipeModeLabel(m));
      dd.setValue(normalizeSwipeMode(s.swipeGesture)).onChange(async (v) => {
        s.swipeGesture = normalizeSwipeMode(v);
        await save();
        p.views().forEach((vw) => vw.contentEl.toggleClass("cw-swipe-on", isSwipeEnabled(s.swipeGesture, p.mobile)));
      });
    });
    new import_obsidian17.Setting(gCore).setName(t("sGamepad")).setDesc(t("sGamepadD")).addToggle((x) => x.setValue(!!s.gamepadEnabled).onChange(async (v) => {
      s.gamepadEnabled = v;
      await save();
      p.views().forEach((vw) => vw.gamepad?.sync());
    }));
    tog(gCore, t("sAutoOpen"), t("sAutoOpenD"), "autoOpen");
    const subjArea = area(gCore, t("sSubjects"), t("sSubjectsD"), "subjects", 6);
    let fillSubjBoost = () => {
    };
    subjArea.inputEl.addEventListener("blur", () => fillSubjBoost());
    new import_obsidian17.Setting(gCore).setName(t("sSuggest")).setDesc(t("sSuggestD")).addButton((b) => b.setButtonText(t("sSuggestB")).onClick(async () => {
      b.setDisabled(true);
      try {
        const lines = await p.subjects.suggest();
        if (!lines.length) {
          new import_obsidian17.Notice(t("suggestNone"));
          return;
        }
        s.subjects = [String(s.subjects || "").trim(), ...lines].filter(Boolean).join("\n");
        subjArea.setValue(s.subjects);
        await save();
        fillSubjBoost();
        new import_obsidian17.Notice(t("suggestAdded", { n: lines.length }));
      } finally {
        b.setDisabled(false);
      }
    }));
    const gDelta = group("delta", t("sGrpDelta"), true);
    if (!trimSlashes(s.inboxFolder) || !String(s.cardTypes || "").trim()) {
      new import_obsidian17.Setting(gDelta).setName(t("sCogPreset")).setDesc(t("sCogPresetD")).addButton((b) => b.setButtonText(t("sCogPresetBtn")).setCta().onClick(async () => {
        await enableDefaultInbox(p, lang());
        p.views().forEach((vw) => vw.render());
        new import_obsidian17.Notice(t("inboxSetupDone"));
        this.display();
      }));
    }
    new import_obsidian17.Setting(gDelta).setName(t("sInbox")).setDesc(t("sInboxD")).addText((x) => {
      x.setValue(String(s.inboxFolder ?? "")).onChange(async (v) => {
        s.inboxFolder = v;
        p.poolService.cache = null;
        await save();
      });
      x.inputEl.addEventListener("blur", () => p.views().forEach((vw) => vw.render()));
    });
    const bwSet = num(gDelta, t("sWeeklyBudget"), t("sWeeklyBudgetD"), "inboxWeeklyBudget", 0);
    bwSet.settingEl.querySelector("input")?.addEventListener("blur", () => p.views().forEach((vw) => vw.render()));
    const typeArea = area(gDelta, t("sCardTypes"), t("sCardTypesD"), "cardTypes", 4);
    typeArea.inputEl.addEventListener("change", () => {
      p.poolService.cache = null;
      p.views().forEach((vw) => vw.render());
    });
    const typeBox = gDelta.createDiv();
    const fillTypeBoost = () => {
      typeBox.empty();
      const rules = parseCardTypes(s.cardTypes);
      if (!rules.length) return;
      new import_obsidian17.Setting(typeBox).setName(t("sTypeBoost")).setDesc(t("sTypeBoostD"));
      for (const r of rules) {
        new import_obsidian17.Setting(typeBox).setName(`${r.name} (${r.tag})`).addText((x) => x.setValue(String(s.typeBoost?.[r.name] ?? 1)).onChange(async (v) => {
          const n = parseFloat(v);
          if (n >= 0.1) {
            (s.typeBoost || (s.typeBoost = {}))[r.name] = n;
            await save();
          }
        }));
      }
    };
    typeArea.inputEl.addEventListener("blur", fillTypeBoost);
    fillTypeBoost();
    const trigArea = area(gDelta, t("sDeltaTriggers"), t("sDeltaTriggersD"), "deltaCustomTriggers", 3);
    trigArea.inputEl.addEventListener("blur", () => {
      const { invalid } = parseCustomRules(trigArea.getValue(), { allowTag: true });
      if (invalid.length) new import_obsidian17.Notice(t("sDeltaRuleBad", { r: invalid[0] }));
    });
    const igArea = area(gDelta, t("sDeltaIgnore"), t("sDeltaIgnoreD"), "deltaCustomIgnore", 3);
    igArea.inputEl.addEventListener("blur", () => {
      const { invalid } = parseCustomRules(igArea.getValue(), { allowTag: false });
      if (invalid.length) new import_obsidian17.Notice(t("sDeltaRuleBad", { r: invalid[0] }));
    });
    text(gDelta, t("sPromoteTarget"), t("sPromoteTargetD"), "inboxPromoteTarget");
    text(gDelta, t("sInsertBefore"), t("sInsertBeforeD"), "inboxInsertBefore");
    num(gDelta, t("sLeech"), t("sLeechD"), "leechThreshold", 0);
    const gTutor = group("tutor", t("sGrpTutor"));
    const hasDeck = !!getTutorDelegator(p);
    if (hasDeck) {
      new import_obsidian17.Setting(gTutor).setName(t("sTutorEngine")).setDesc(t("sTutorEngineD")).addDropdown((dd) => {
        for (const eng of TUTOR_ENGINES) dd.addOption(eng, tutorEngineLabel(eng));
        dd.setValue(normalizeTutorEngine(s.tutorEngine)).onChange(async (v) => {
          s.tutorEngine = normalizeTutorEngine(v);
          await save();
          this.display();
          p.views().forEach((vw) => vw.render());
        });
      });
    } else {
      new import_obsidian17.Setting(gTutor).setName(t("sTutorEngine")).setDesc(t("sTutorNoDeckD"));
    }
    if (!hasDeck || normalizeTutorEngine(s.tutorEngine) !== "agent-deck") {
      const prov = normalizeTutorProvider(s.tutorProvider);
      new import_obsidian17.Setting(gTutor).setName(t("sTutorProvider")).addDropdown((dd) => {
        for (const pr of TUTOR_PROVIDERS) dd.addOption(pr, tutorProviderLabel(pr));
        dd.setValue(prov).onChange(async (v) => {
          s.tutorProvider = normalizeTutorProvider(v);
          await save();
          this.display();
        });
      });
      new import_obsidian17.Setting(gTutor).setName(t("sTutorBaseUrl")).setDesc(t("sTutorBaseUrlD")).addText((x) => {
        x.setPlaceholder(TUTOR_DEFAULTS[prov].url).setValue(String(s.tutorBaseUrl || "")).onChange(async (v) => {
          s.tutorBaseUrl = v;
          await save();
        });
      });
      new import_obsidian17.Setting(gTutor).setName(t("sTutorModel")).setDesc(t("sTutorModelD")).addText((x) => {
        x.setPlaceholder(TUTOR_DEFAULTS[prov].model).setValue(String(s.tutorModel || "")).onChange(async (v) => {
          s.tutorModel = v;
          await save();
        });
      });
      new import_obsidian17.Setting(gTutor).setName(t("sTutorApiKey")).setDesc(t("sTutorApiKeyD")).addText((x) => {
        x.inputEl.type = "password";
        x.setValue(String(s.tutorApiKey || "")).onChange(async (v) => {
          s.tutorApiKey = v;
          await save();
        });
      });
    }
    const gPlay = group("play", t("sGrpPlay"));
    tog(gPlay, t("sSound"), t("sSoundD"), "fxSound");
    tog(gPlay, t("sAnim"), t("sAnimD"), "fxAnim");
    new import_obsidian17.Setting(gPlay).setName(t("sVol")).setDesc(t("sVolD")).addSlider((sl) => sl.setLimits(0, 100, 5).setValue(Number(s.fxVolume) || 0).setDynamicTooltip().onChange(async (v) => {
      s.fxVolume = v;
      await save();
    })).addButton((b) => b.setButtonText(t("sTry")).onClick(() => {
      const pack = s.gamifyEnabled ? normalizeFxPack(s.fxPack) : "classic", v = fxVol(s);
      if (s.gamifyEnabled) {
        FX.preview(v, pack);
        if (s.fxAnim) FX.burst(b.buttonEl.getBoundingClientRect(), true, false, "good");
        return;
      }
      FX.reveal(v, pack);
      setTimeout(() => FX.up(v, 0, pack), 600);
      setTimeout(() => FX.down(v, pack), 1500);
      setTimeout(() => FX.erase(v, pack), 2400);
    }));
    new import_obsidian17.Setting(gPlay).setName(t("sGamify")).setDesc(t("sGamifyD")).addToggle((x) => x.setValue(!!s.gamifyEnabled).onChange(async (v) => {
      s.gamifyEnabled = v;
      await save();
      p.views().forEach((vw) => vw.render());
      this.display();
    }));
    if (s.gamifyEnabled) {
      new import_obsidian17.Setting(gPlay).setName(t("sFxPack")).setDesc(t("sFxPackD")).addDropdown((dd) => {
        for (const pk of FX_PACKS) dd.addOption(pk, fxPackLabel(pk));
        dd.setValue(normalizeFxPack(s.fxPack)).onChange(async (v) => {
          s.fxPack = normalizeFxPack(v);
          await save();
        });
      });
      new import_obsidian17.Setting(gPlay).setName(t("sRestPass")).setDesc(t("sRestPassD")).addToggle((x) => x.setValue(!!s.gamifyRestPass).onChange(async (v) => {
        s.gamifyRestPass = v;
        await save();
        p.views().forEach((vw) => vw.updateGoal());
      }));
      text(gPlay, t("sInterludeFolder"), t("sInterludeFolderD"), "interludeFolder");
      num(gPlay, t("sInterludeEvery"), t("sInterludeEveryD"), "interludeEvery", 1);
    }
    const gAdv = group("adv", t("sGrpAdv"));
    new import_obsidian17.Setting(gAdv).setName(t("sWeight")).setHeading();
    num(gAdv, t("sRecent"), t("sRecentD"), "recentBoost", 1, true);
    num(gAdv, t("sDue"), t("sDueD"), "dueBoost", 1, true);
    area(gAdv, t("sBoost"), t("sBoostD"), "boostLinks", 3);
    num(gAdv, t("sBoostN"), t("sBoostND"), "linkBoost", 1, true);
    const subjBox = gAdv.createDiv();
    fillSubjBoost = () => {
      subjBox.empty();
      const subs = p.subjects.list();
      if (!subs.length) return;
      const paused = new Set(Array.isArray(s.pausedSubjects) ? s.pausedSubjects : []);
      new import_obsidian17.Setting(subjBox).setName(t("sSubjB")).setDesc(t("sSubjBD"));
      for (const name of [...subs.map((x) => x.name), t("other")]) {
        new import_obsidian17.Setting(subjBox).setName(name).addText((x) => x.setValue(String(s.subjectBoost?.[name] ?? 1)).onChange(async (v) => {
          const n = parseFloat(v);
          if (n >= 1) {
            (s.subjectBoost || (s.subjectBoost = {}))[name] = n;
            await save();
          }
        })).addToggle((tg) => tg.setTooltip(t("sSubjPauseTip")).setValue(paused.has(name)).onChange(async (on) => {
          if (on) paused.add(name);
          else paused.delete(name);
          s.pausedSubjects = [...paused];
          await save();
        }));
      }
    };
    fillSubjBoost();
    new import_obsidian17.Setting(gAdv).setName(t("sLang")).setHeading();
    text(gAdv, t("sLangP"), t("sLangPD"), "langPattern");
    text(gAdv, t("sLangE"), t("sLangED"), "langExcept");
    tog(gAdv, t("sLangG"), t("sLangGD"), "langGuess");
    text(gAdv, t("sKnow"), t("sKnowD"), "knowledgeFolders");
    if (!isAnki) {
      new import_obsidian17.Setting(gAdv).setName(t("sSched")).setHeading();
      new import_obsidian17.Setting(gAdv).setName(t("sFsrsRet")).setDesc(t("sFsrsRetD")).addText((x) => x.setValue(String(s.fsrsRetention ?? 0.9)).onChange(async (v) => {
        const n = parseFloat(v);
        if (n >= 0.7 && n <= 0.97) {
          s.fsrsRetention = n;
          await save();
        }
      }));
      num(gAdv, t("sFsrsMax"), "", "fsrsMaxInterval", 1);
      text(gAdv, t("sFsrsLearn"), t("sFsrsLearnD"), "fsrsLearnSteps");
      text(gAdv, t("sFsrsRelearn"), t("sFsrsLearnD"), "fsrsRelearnSteps");
      tog(gAdv, t("sFsrsFuzz"), t("sFsrsFuzzD"), "fsrsFuzz");
      tog(gAdv, t("sFsrsBury"), t("sFsrsBuryD"), "fsrsBurySiblings");
      text(gAdv, t("sFsrsEasyDays"), t("sFsrsEasyDaysD"), "fsrsEasyDays");
      const wArea = area(gAdv, t("sFsrsWeights"), t("sFsrsWeightsD"), "fsrsWeights", 3);
      wArea.inputEl.addEventListener("blur", () => {
        if (!isValidWeightsInput(wArea.getValue())) new import_obsidian17.Notice(t("sFsrsWeightsBad"));
      });
      const swArea = area(gAdv, t("sFsrsSubjWeights"), t("sFsrsSubjWeightsD"), "fsrsSubjectWeights", 3);
      swArea.inputEl.addEventListener("blur", () => {
        if (!isValidSubjectWeightsInput(swArea.getValue())) new import_obsidian17.Notice(t("sFsrsSubjWeightsBad"));
      });
      new import_obsidian17.Setting(gAdv).setName(t("sExportRevlog")).setDesc(t("sExportRevlogD")).addButton((b) => b.setButtonText(t("sExportRevlogB")).onClick(async () => {
        b.setDisabled(true);
        try {
          const res = await p.scheduler.local.exportRevlogCsv();
          if (!res.count) {
            new import_obsidian17.Notice(t("exportRevlogEmpty"));
            return;
          }
          if (!p.mobile && typeof URL?.createObjectURL === "function") {
            const url = URL.createObjectURL(new Blob([res.csv], { type: "text/csv;charset=utf-8" }));
            const a = document.body.createEl("a", { attr: { href: url, download: `card-walk-revlog-${p.tracker.businessDay()}.csv` } });
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1e3);
          }
          new import_obsidian17.Notice(t("exportRevlogOk", res));
        } catch (e) {
          new import_obsidian17.Notice(t("exportRevlogFail", { e: e?.message || e }));
        } finally {
          b.setDisabled(false);
        }
      }));
      if (!p.mobile) {
        new import_obsidian17.Setting(gAdv).setName(t("sImportAnki")).setDesc(t("sImportAnkiD")).addButton((b) => b.setButtonText(t("sImportAnkiB")).onClick(async () => {
          b.setDisabled(true);
          try {
            const res = await p.scheduler.local.importFromAnki();
            new import_obsidian17.Notice(t("importAnkiOk", res));
            p.views().forEach((vw) => vw.render());
          } catch (e) {
            new import_obsidian17.Notice(t("importAnkiFail", { e: e?.message || e }));
          } finally {
            b.setDisabled(false);
          }
        }));
      }
    } else {
      new import_obsidian17.Setting(gAdv).setName(t("sAnki")).setHeading();
      tog(gAdv, t("sAnkiR"), t("sAnkiRD"), "ankiReview");
      text(gAdv, t("sAnkiUrl"), "", "ankiUrl");
      tog(gAdv, t("sDurChk"), t("sDurChkD"), "durationCheck");
      tog(gAdv, t("sAutoSync"), t("sAutoSyncD"), "ankiAutoSync");
      new import_obsidian17.Setting(gAdv).setName(t("sSync")).setDesc(t("sSyncD")).setHeading();
      text(gAdv, t("sRelayUrl"), t("sRelayUrlD"), "relayUrl");
      new import_obsidian17.Setting(gAdv).setName(t("sRelayTok")).setDesc(t("sRelayTokD")).addText((x) => {
        x.inputEl.type = "password";
        x.setValue(String(s.relayToken || "")).onChange(async (v) => {
          s.relayToken = v;
          await save();
        });
      });
      new import_obsidian17.Setting(gAdv).setName(t("sDevName")).setDesc(t("sDevNameD")).addText((x) => x.setValue(p.local.name).onChange((v) => {
        p.local.name = v.trim() || p.local.name;
        p.saveLocal();
      }));
      const testBtn = new import_obsidian17.Setting(gAdv).setName(t("sTest"));
      testBtn.addButton((b) => b.setButtonText(t("sTest")).onClick(async () => {
        const t0 = Date.now();
        try {
          await p.sync.relay.run([["PING"]]);
          testBtn.setDesc(t("sTestOk", { ms: Date.now() - t0 }));
          p.sync.syncState = { connecting: true };
          p.sync.poll();
        } catch (e) {
          testBtn.setDesc(t("sTestFail", { e: e.message || e }));
        }
      }));
    }
    tog(gAdv, t("sLog"), t("sLogD"), "reviewLog");
    text(gAdv, t("sLogTpl"), t("sLogTplD", { tpl: t("logTpl") }), "reviewLogTemplate");
  }
};

// src/main.js
var CardWalk = class extends import_obsidian18.Plugin {
  async onload() {
    this.mobile = !!import_obsidian18.Platform?.isMobile;
    initI18n(() => obsidian.getLanguage?.() || import_obsidian18.moment.locale() || "en");
    this.settings = Object.assign({}, DEFAULTS, await this.loadData());
    this.local = this.loadLocal();
    this.ankiClient = new AnkiClient(this);
    this.subjects = new SubjectIndex(this);
    this.poolService = new CardPool(this);
    this.tracker = new ReviewTracker(this);
    this.sync = new SyncManager(this);
    this.scheduler = new SchedulerRouter(this);
    this._syncCleanups = [];
    this.ankiOffer = null;
    this.ankiProbed = false;
    this._unloaded = false;
    this._inboxWatchTimer = null;
    this._pulseWatchTimer = null;
    await this.scheduler.init();
    if (this.mobile && !this.scheduler.isLocal()) this.sync.initMobileSnap();
    this.registerView(VIEW, (leaf) => new CardView(leaf, this));
    this.registerHoverLinkSource(VIEW, { display: t("viewTitle"), defaultMod: true });
    this.addSettingTab(new CWSettings(this.app, this));
    this.addRibbonIcon("layers", t("open"), () => this.openView(true));
    this.addCommand({ id: "open", name: t("open"), callback: () => this.openView(true) });
    this.addCommand({
      id: "sync-now",
      name: t("syncNow"),
      callback: async () => {
        if (this.scheduler.isLocal()) {
          await this.scheduler.flush();
          new import_obsidian18.Notice(t("localSaved"));
        } else this.sync.poll(true);
      }
    });
    this.addCommand({
      id: "toggle-play-mode",
      name: t("togglePlayMode"),
      callback: () => {
        if (!this.settings.gamifyEnabled) {
          new import_obsidian18.Notice(t("playModeDisabled"));
          return;
        }
        this.setPlayMode(!this.isPlayMode());
      }
    });
    this.addCommand({
      id: "harvest-delta",
      name: t("harvestCmd"),
      callback: async () => {
        this.local.walkMode = "inbox";
        this.saveLocal();
        await this.openView(true);
        const vw = this.views()[0];
        if (!vw) return;
        if (!String(this.settings.inboxFolder || "").trim()) {
          vw.showInboxSetup = true;
          await vw.render();
          return;
        }
        await runHarvestNow(vw);
      }
    });
    const captureEditor = (editor, ctx) => {
      const raw = (editor.getSelection() || "").trim() || editor.getLine(editor.getCursor().line).trim();
      if (!raw) {
        new import_obsidian18.Notice(t("cmdEmptyLine"));
        return null;
      }
      const lineNo = editor.getCursor().line + 1, file = ctx?.file || this.app.workspace.getActiveFile();
      return { raw, src: file ? `${file.path}#L${lineNo}` : "" };
    };
    this.addCommand({
      id: "send-to-tutor",
      name: t("cmdSendTutor"),
      editorCallback: async (editor, ctx) => {
        const cap = captureEditor(editor, ctx);
        if (!cap) return;
        await this.ensureInboxReady();
        const res = await queueTutorItem(this, { text: cap.raw, src: cap.src, reason: t("tutorManualAdd"), todayIso: this.tracker.businessDay() });
        if (res.ok) {
          this.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", 1));
          this._pendingTutorSummary = res.summary;
          undoNotice(t("queuedTutorMsg"), async () => {
            const ok = await res.undo();
            if (ok) this.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", -1));
            this.views().forEach((vw) => vw.render());
            return ok;
          });
        } else if ((res.reason === "dupTarget" || res.reason === "harvestDupKey") && res.summary) {
          new import_obsidian18.Notice(t(res.reason, { p: res.targetPath || "" }));
          this._pendingTutorSummary = res.summary;
        } else {
          new import_obsidian18.Notice(t(res.reason, { p: res.targetPath || "" }));
          return;
        }
        this.local.walkMode = "tutor";
        this.saveLocal();
        await this.openView(true);
      }
    });
    this.addCommand({
      id: "send-to-inbox",
      name: t("cmdSendInbox"),
      editorCallback: async (editor, ctx) => {
        const cap = captureEditor(editor, ctx);
        if (!cap) return;
        await this.ensureInboxReady();
        const today = this.tracker.businessDay(), key = deltaKey(`manual
${cap.src}
${cap.raw}`);
        const reasonLabel = t("manualCapture"), isCard = /(?:^|\s)#(?:card|flashcard|reversed)\b|==[^=\n]+==/i.test(cap.raw);
        const arrow = !isCard ? splitBeliefArrow(cap.raw) : null;
        const cls = !isCard && !arrow ? classifyQuestion(cap.raw, { mode: "journal", customRules: getCustomRuleSet(this.settings) }) : null;
        const draft = isCard ? normalizeLlmDraft(cap.raw, { src: cap.src, key, seen: 1 }, { coolIso: today, reasonLabel }) : arrow ? buildBeliefTemplate(arrow.before, arrow.after, { coolIso: today, src: cap.src, key, reasonLabel, langCode: lang() }) : buildTemplateDraft({ text: cap.raw, src: cap.src, key, seen: 1, conceptHint: cls?.conceptHint || "", query: cls?.queryHint || "", suggestedType: cls?.suggestedType || "#ct/term" }, { coolIso: today, style: "card", reasonLabel });
        const res = await saveInboxDraft(this, draft, { dateIso: today, key });
        if (!res.ok) {
          new import_obsidian18.Notice(t(res.reason, { p: res.targetPath || "" }));
          return;
        }
        this.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", 1));
        undoNotice(t("harvestSaved", { p: res.path }), async () => {
          const ok = await res.undo();
          if (ok) this.recordDayPlay((dp) => recordDayCount(dp, "inboxActed", -1));
          this.views().forEach((vw) => vw.render());
          return ok;
        });
        this.local.walkMode = "inbox";
        this.saveLocal();
        await this.openView(true);
      }
    });
    this.app.workspace.onLayoutReady(async () => {
      if (this._unloaded) return;
      this.registerEvent(this.app.vault.on("modify", (f) => this.onVaultDeltaFile(f)));
      this.registerEvent(this.app.vault.on("create", (f) => this.onVaultDeltaFile(f)));
      this.registerEvent(this.app.vault.on("delete", (f) => this.onVaultDeltaFile(f)));
      this.registerEvent(this.app.vault.on("rename", (f, oldPath) => this.onVaultDeltaFile(f, oldPath)));
      const today = todayKey();
      if (this.settings.autoOpen && this.local.lastAutoOpen !== today) {
        this.local.lastAutoOpen = today;
        this.saveLocal();
        await this.openView(false);
      }
      this.startSync();
      this.checkAnkiOffer().catch((e) => console.warn("[card-walk] Anki 探测", e));
      if (!this.mobile) {
        this.classifyTimer = setTimeout(() => this.subjects.classify().catch((e) => console.warn("[card-walk] 归学科", e)), 3e4);
        this.registerInterval(window.setInterval(() => this.subjects.classify().catch((e) => console.warn("[card-walk] 归学科", e)), 30 * 60 * 1e3));
      }
    });
  }
  onVaultDeltaFile(file, oldPath = "") {
    if (this._unloaded) return;
    const kind = classifyDeltaVaultEvent(this, file?.path) || classifyDeltaVaultEvent(this, oldPath);
    if (!kind) return;
    const external = Date.now() - (this._internalWriteAt || 0) > 800;
    if (kind === "inbox") {
      this.poolService.cache = null;
      invalidateAlphaCache(this.app.vault);
      invalidateDeltaPulse(this);
      if (!external || !this.views().length) return;
      clearTimeout(this._inboxWatchTimer);
      this._inboxWatchTimer = setTimeout(() => {
        this._inboxWatchTimer = null;
        if (this._unloaded) return;
        for (const vw of this.views()) {
          if (vw.activeMode === "inbox" || vw.activeMode === "tutor") {
            if (!vw.isEditingInline()) vw.render();
          } else {
            vw.refreshTabBadges();
          }
        }
      }, 450);
      return;
    }
    invalidateDeltaPulse(this);
    if (!external || !this.views().length) return;
    clearTimeout(this._pulseWatchTimer);
    this._pulseWatchTimer = setTimeout(async () => {
      this._pulseWatchTimer = null;
      if (this._unloaded || !this.views().length) return;
      const pl = await peekDeltaPulse(this, { force: true });
      if (this._unloaded) return;
      for (const vw of this.views()) {
        if (vw.activeMode === "inbox") {
          if (!vw.isEditingInline() && !vw.harvestBusy && (vw.harvestDays || 1) === 1 && pl?.result) {
            vw.harvestState = pl.result;
            vw.render();
          }
        } else {
          vw.refreshTabBadges();
        }
      }
    }, 1200);
  }
  async ensureInboxReady() {
    if (String(this.settings.inboxFolder || "").trim()) return;
    await enableDefaultInbox(this, lang());
    new import_obsidian18.Notice(t("inboxSetupDone"));
  }
  onunload() {
    this._unloaded = true;
    clearTimeout(this.classifyTimer);
    clearTimeout(this._inboxWatchTimer);
    clearTimeout(this._pulseWatchTimer);
    this.classifyTimer = null;
    this._inboxWatchTimer = null;
    this._pulseWatchTimer = null;
    this.stopSync();
    this.sync?.stop();
    this.flushPending();
  }
  flushPending() {
    this.ankiClient?.flushPending();
    this.scheduler?.flush().catch((e) => console.warn("[card-walk] flush scheduler", e));
    this.tracker?.flush();
  }
  viewClosed() {
    this.flushPending();
    if (!this.scheduler?.isLocal()) this.sync?.poll();
  }
  startSync() {
    if (this.scheduler?.isLocal() || this._syncCleanups.length) return;
    const tick = () => this.sync.loopTick();
    try {
      const url = URL.createObjectURL(new Blob(["setInterval(() => postMessage(0), 2500)"], { type: "text/javascript" }));
      const w = new Worker(url);
      w.onmessage = tick;
      this._syncCleanups.push(() => {
        w.terminate();
        URL.revokeObjectURL(url);
      });
    } catch (e) {
      console.warn("[card-walk] Worker 定时器起不来，只用普通定时器", e);
    }
    const iv = window.setInterval(tick, 5e3);
    this._syncCleanups.push(() => window.clearInterval(iv));
    const onVis = () => {
      if (!document.hidden) this.sync.poll();
    };
    document.addEventListener("visibilitychange", onVis);
    this._syncCleanups.push(() => document.removeEventListener("visibilitychange", onVis));
    this.sync.poll();
  }
  stopSync() {
    for (const fn of this._syncCleanups.splice(0)) fn();
  }
  async setSchedulerMode(mode) {
    const next = mode === "anki" ? "anki" : "local";
    if (next === "anki") {
      if (this.scheduler.local.saveTimer) await this.scheduler.flush();
      this.settings.schedulerMode = "anki";
      this.settings.ankiPrompt = "accepted";
      this.ankiOffer = null;
      await this.saveData(this.settings);
      if (this.mobile) this.sync.initMobileSnap();
      this.startSync();
    } else {
      this.stopSync();
      this.sync.stop();
      this.settings.schedulerMode = "local";
      if (!this.settings.ankiPrompt) this.settings.ankiPrompt = "dismissed";
      this.ankiOffer = null;
      await this.scheduler.init();
      await this.saveData(this.settings);
    }
    this.views().forEach((vw) => vw.render());
  }
  async dismissAnkiOffer() {
    this.ankiOffer = null;
    this.settings.ankiPrompt = "dismissed";
    await this.saveData(this.settings);
    this.views().forEach((vw) => vw.syncEl && renderSync(vw));
  }
  async checkAnkiOffer() {
    if (this.ankiProbed || !shouldProbeAnki({ mobile: this.mobile, schedulerMode: this.settings.schedulerMode, ankiPrompt: this.settings.ankiPrompt })) return;
    this.ankiProbed = true;
    const live = await this.ankiClient.probeVersion();
    if (this._unloaded || this.settings.schedulerMode === "anki" || this.settings.ankiPrompt) return;
    if (live) {
      this.ankiOffer = "live";
      this.views().forEach((vw) => vw.syncEl && renderSync(vw));
      return;
    }
    const vaultHit = hasAnkiVaultHint({
      manifests: this.app.plugins?.manifests,
      files: this.app.vault.getMarkdownFiles(),
      getCache: (f) => this.app.metadataCache.getFileCache(f),
      relayUrl: this.settings.relayUrl
    });
    if (vaultHit) {
      this.ankiOffer = "vault";
      this.views().forEach((vw) => vw.syncEl && renderSync(vw));
      return;
    }
    this.settings.ankiPrompt = "dismissed";
    await this.saveData(this.settings);
  }
  onGoalMet(goal, views) {
    const now = Date.now();
    for (const v of views) v.lastGoalFxAt = now;
    const bar = views.map((v) => v.goalEl).find((g) => g?.isConnected);
    const pack = this.isPlayMode() ? normalizeFxPack(this.settings.fxPack) : "classic";
    if (this.settings.fxAnim && bar) {
      const lamp = bar.querySelector(".cw-trail-lamp");
      const anchor = lamp || bar;
      setTimeout(() => {
        FX.confetti(anchor.getBoundingClientRect());
        lamp?.animate?.([{ transform: "translate(-50%, -50%) scale(1)" }, { transform: "translate(-50%, -50%) scale(1.85)", offset: 0.35 }, { transform: "translate(-50%, -50%) scale(1)" }], { duration: 420 });
      }, 250);
    }
    if (this.settings.fxSound) setTimeout(() => FX.goal(fxVol(this.settings), pack), 250);
    new import_obsidian18.Notice(t("goalDone", { goal }));
  }
  isPlayMode() {
    return resolvePlayMode(this.settings.gamifyEnabled, this.local.playMode);
  }
  setPlayMode(on) {
    this.local.playMode = !!on;
    this.saveLocal();
    for (const v of this.views()) v.applyPlayMode();
  }
  recordDayPlay(fn) {
    var _a;
    if (!this.settings.gamifyEnabled) return null;
    const day = this.tracker.businessDay();
    const map = (_a = this.local).dayPlay || (_a.dayPlay = {});
    const entry = ensureDayPlay(map, day, DAY_PLAY_DAYS);
    const res = fn(entry, day);
    this.saveLocal();
    return res;
  }
  async saveSettings() {
    await this.saveData(this.settings);
  }
  lsGet(k) {
    try {
      return this.app.loadLocalStorage ? this.app.loadLocalStorage("card-walk-" + k) : JSON.parse(window.localStorage.getItem("card-walk-" + k) || "null");
    } catch {
      return null;
    }
  }
  lsSet(k, v) {
    try {
      if (this.app.saveLocalStorage) this.app.saveLocalStorage("card-walk-" + k, v);
      else window.localStorage.setItem("card-walk-" + k, JSON.stringify(v));
    } catch (e) {
      console.warn("[card-walk] 本机存储", e);
    }
  }
  loadLocal() {
    const m = this.mobile;
    const l = Object.assign({ goalHist: {}, walkMode: "main", walkRange: "all", walkStyle: "standard", lastAutoOpen: "", mine: [], playMode: null }, this.lsGet("local") || {});
    if (!l.dev) l.dev = (m ? "m-" : "d-") + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    if (!l.name) l.name = m ? import_obsidian18.Platform.isIosApp ? import_obsidian18.Platform.isTablet ? "iPad" : "iPhone" : "Android" : import_obsidian18.Platform.isMacOS ? "Mac" : import_obsidian18.Platform.isWin ? "Windows" : "Linux";
    this.lsSet("local", l);
    return l;
  }
  saveLocal() {
    this.lsSet("local", this.local);
  }
  async openView(reveal) {
    let leaf = this.app.workspace.getLeavesOfType(VIEW)[0];
    if (!leaf) {
      leaf = this.mobile ? this.app.workspace.getLeaf("tab") : this.app.workspace.getRightLeaf(false);
      await leaf.setViewState({ type: VIEW, active: reveal });
    } else {
      await leaf.loadIfDeferred?.();
      if (leaf.view?.render) await leaf.view.render();
    }
    if (reveal) this.app.workspace.revealLeaf(leaf);
  }
  views() {
    return this.app.workspace.getLeavesOfType(VIEW).map((l) => l.view).filter((v) => v instanceof CardView);
  }
  // 外部插件兼容门面：nautilus-notify 调 anki()，vault-flashcard/verify.sh 读/清 pool 并调 walkPool()
  anki(action, params) {
    return this.ankiClient.anki(action, params);
  }
  get pool() {
    return this.poolService.cache;
  }
  set pool(v) {
    this.poolService.cache = v;
  }
  walkPool() {
    return this.poolService.walk();
  }
};
module.exports = module.exports.default;
