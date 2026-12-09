export const CT_TAG_STRIP_RE = /[ \t]*#ct\/[a-z0-9-]+(?![\w-])/gi;
export const CW_COMMENT_STRIP_RE = /[ \t]*<!--\s*cw:[\s\S]*?-->/gi;
export const CW_ALLOWED_KEYS = new Set(["src", "cool", "seen", "reason", "key"]);

const CT_TAG_FIND_RE = /(?:^|[\s(（「"'\x5b])(#ct\/[a-z0-9-]+)(?![\w-])/gi;
const CW_COMMENT_FIND_RE = /<!--\s*cw:([\s\S]*?)-->/g;
const FENCE_RE = /^\s*(`{3,}|~{3,})/;

export function splitFenceSegments(text) {
    const lines = String(text ?? "").split("\n");
    const segs = [];
    let buf = [], inFence = false, fenceChar = "", fenceLen = 0;
    const flush = (fenced) => {
        if (buf.length) { segs.push({ fenced, lines: buf }); buf = []; }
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

export function forEachNonFencedLine(text, fn) {
    for (const seg of splitFenceSegments(text)) {
        if (seg.fenced) continue;
        for (const line of seg.lines) fn(line);
    }
}

function mapNonFenced(text, fn) {
    return splitFenceSegments(text)
        .map((seg) => (seg.fenced ? seg.lines.join("\n") : fn(seg.lines.join("\n"))))
        .join("\n");
}

export function parseCardTypes(raw) {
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

export function detectCardType(lines, chainLines, rules) {
    if (!rules?.length || !chainLines?.length) return null;
    for (const idx of chainLines) {
        const text = lines[idx];
        if (!text) continue;
        const tags = new Set();
        for (const m of text.matchAll(CT_TAG_FIND_RE)) tags.add(m[1].toLowerCase());
        if (!tags.size) continue;
        const hit = rules.find((r) => tags.has(r.tag));
        if (hit) return hit;
    }
    return null;
}

export function parseCwMeta(text) {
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

const tidyStrippedLines = (s) => s.split("\n").map((l) => l.replace(/[ \t]+$/, "")).join("\n");

export function stripCwMeta(text) {
    const s = String(text ?? "");
    return s.includes("<!--") ? mapNonFenced(s, (chunk) => tidyStrippedLines(chunk.replace(CW_COMMENT_STRIP_RE, ""))) : s;
}

export function stripCtTags(text) {
    const s = String(text ?? "");
    return /#ct\//i.test(s) ? mapNonFenced(s, (chunk) => tidyStrippedLines(chunk.replace(CT_TAG_STRIP_RE, ""))) : s;
}

export function stripCognitiveMarks(text) {
    return stripCtTags(stripCwMeta(text));
}

export const isTutorQueueLine = (line) => /^\s*-\s+\[\s\]\s+.*(?:^|\s)#ct\/tutor(?![\w-])/i.test(String(line || ""));

const SESSION_SRC_RE = /^(agy|antigravity|claude|codex|dsh|workbuddy|opencode|qoder|hermes|minimax|qwenwork|teleagent|cursor|trae|grokbot|t3code|cindy|orca|muse|kimicode|doubaowork|gemini|chatcut):([^#]+)(?:#(.+))?$/i;

export function parseSrcRef(src) {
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

export function shiftIsoDay(iso, deltaDays) {
    const ms = parseIsoUtc(iso);
    if (!Number.isFinite(ms)) return "";
    const d = new Date(ms + Number(deltaDays || 0) * 86400000);
    return [
        String(d.getUTCFullYear()).padStart(4, "0"),
        String(d.getUTCMonth() + 1).padStart(2, "0"),
        String(d.getUTCDate()).padStart(2, "0"),
    ].join("-");
}

export function diffIsoDays(fromIso, toIso) {
    const a = parseIsoUtc(fromIso), b = parseIsoUtc(toIso);
    if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
    return Math.round((b - a) / 86400000);
}

export function setCwCool(line, nextIso) {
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

export function formatTutorPrompt(template, { typeOrTutor, contextOrSrc, text, reason }) {
    const map = {
        typeOrTutor: String(typeOrTutor || "").trim() || "-",
        contextOrSrc: String(contextOrSrc || "").trim() || "-",
        text: String(text || "").trim() || "-",
        reason: String(reason || "").trim() || "-",
    };
    return String(template || "").replace(/\{(typeOrTutor|contextOrSrc|text|reason)\}/g, (_, k) => map[k]);
}
