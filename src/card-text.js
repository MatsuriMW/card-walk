import { stripCognitiveMarks } from "./card-meta.js";

export const BLOCK_ID_LINE_RE = /^\s*\^[\w-]+\s*$/;
export const BLOCK_ID_END_RE = /(?:^|\s+)\^[\w-]+\s*$/;
export const BLOCK_ID_CAPTURE_RE = /(?:^|\s)\^([\w-]+)\s*$/;

export const CARD_TAG_DETECT_RE = /#(card|flashcard|reversed)\b/i;
export const CARD_TAG_FULL_RE = /#(card|flashcard|reversed)(-reminder|-reverse|\/reverse)?(?![\w-])/i;
export const REVERSED_CARD_RE = /#(reversed|(?:card|flashcard)(?:-reverse|\/reverse))(?![\w-])/i;
export const CARD_TAG_STRIP_RE = /\s*#(card|flashcard|reversed)(-reminder|-reverse|\/reverse)?(?![\w-])/gi;
export const isReversedCard = (text) => REVERSED_CARD_RE.test(String(text || ""));

export const CLOZE_DETECT_RE = /==[^=\s][^=\n]*==|\{\{c\d+::/;
export const CLOZE_SPAN_RE = /\{\{c(\d+)::((?:(?!::|\}\})[\s\S])*?)(?:::[^}]*)?\}\}|\{(\d+):([^{}\n]*?)\}|==([^=\n]+)==/g;

export const LIST_PREFIX_RE = /^\s*(?:[-*+]|\d+[.)])\s+(?:\[.\]\s+)?/;
export const LINE_PREFIX_RE = /^\s*(?:>\s*)*(?:(?:[-*+]|\d+[.)])\s+)?(?:\[.\]\s+)?(?:#{1,6}\s+)?/;
export const SELF_MARK = "\uE000";

export const isBlockIdLine = (l) => BLOCK_ID_LINE_RE.test(l);
export const stripBlockId = (l) => String(l).replace(BLOCK_ID_END_RE, "");
export const extractBlockId = (l) => String(l).match(BLOCK_ID_CAPTURE_RE)?.[1] || null;

export const cardText = (s) => stripCognitiveMarks(String(s).replace(CARD_TAG_STRIP_RE, ""));

// 显示用：去掉列表前缀、块 ID、双链语法
export function plain(s) {
    return stripCognitiveMarks(s)
        .replace(/^\s*(?:[-*+]|\d+[.)])\s+/gm, "")
        .replace(/\s\^[\w-]+\s*$/gm, "")
        .replace(/\[\[([^\]|]*\|)?([^\]]*)\]\]/g, "$2")
        .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
        .replace(/==|\*\*|__/g, "")
        .replace(/\s+/g, " ")
        .trim();
}

// 挖空：和 Flashcards 一样编号（{{c2::…}}、{2:…} 用自己的号，==…== 按出现顺序 1、2、3…）；target = 要遮的那个号，null = 全遮
export function clozeMask(text, target) {
    let auto = 0;
    return String(text).replace(CLOZE_SPAN_RE, (m, n1, b1, n2, b2, b3) => {
        const num = n1 ? +n1 : n2 ? +n2 : ++auto;
        const body = b1 ?? b2 ?? b3;
        return target === null || num === target ? "［⋯］" : body;
    });
}

// 揭开后的挖空：{{c1::x}}、{1:x} 都显示成高亮
export const clozeReveal = (s) =>
    String(s).replace(CLOZE_SPAN_RE, (m, n1, b1, n2, b2, b3) => `==${b1 ?? b2 ?? b3}==`);

export const unCloze = (s) =>
    String(s).replace(CLOZE_SPAN_RE, (m, n1, b1, n2, b2, b3) => b1 ?? b2 ?? b3);

export const extractClozeBlanks = (text) =>
    [...String(text).matchAll(CLOZE_SPAN_RE)].map((m) => (m[2] ?? m[4] ?? m[5] ?? "").trim());

export function clozeNumbers(text) {
    let auto = 0;
    const nums = new Set();
    for (const m of String(text).matchAll(CLOZE_SPAN_RE)) {
        nums.add(m[1] ? +m[1] : m[3] ? +m[3] : ++auto);
    }
    return [...nums].sort((a, b) => a - b);
}

export function isForeignText(text, hasLinks) {
    const blanks = extractClozeBlanks(text);
    const foreign = (x) =>
        /^[A-Za-z぀-ヿ][A-Za-z぀-ヿ\s'’.,!?-]*$/.test(x) ||
        (/[぀-ヿ]/.test(x) && /^[぀-ヿ一-鿿\s]+$/.test(x));
    if (!blanks.length || !blanks.every(foreign)) return false;
    const first = plain(String(text).split("\n")[0]);
    const latin = (first.match(/[A-Za-z]/g) || []).length;
    const cjk = (first.match(/[一-鿿]/g) || []).length;
    const sentence = (first.match(/[A-Za-z]+ +[A-Za-z]+/g) || []).length >= 2;
    return !hasLinks || (latin > cjk && sentence);
}

// 渲染用的 Markdown：去掉制卡标签、块 id、单独一行的 ^q-xxxx，整体去掉公共缩进（嵌套的卡不会被当成代码块）
export function cardMd(text) {
    const L = cardText(text).split("\n").filter((l) => !isBlockIdLine(l)).map(stripBlockId);
    const ind = Math.min(...L.filter((l) => l.trim()).map((l) => (l.match(/^[\t ]*/) || [""])[0].replace(/ {4}/g, "\t").length));
    return L.map((l) => l.replace(/ {4}/g, "\t").replace(new RegExp(`^\\t{0,${Number.isFinite(ind) ? ind : 0}}`), "")).join("\n").trim();
}

// 每个列表项连同子项到哪一行：起始行 → 子树最后一行
export function listEnds(items) {
    const endOf = new Map();
    // 「- 2. 正文」这种写法在同一行起两个列表项（外层无序、里层有序），取更大的结束行，免得里层把外层下面的表格截掉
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

// 展开到某一层母块（和 Roam 反链一样）：从第 s 行到第 e 行这一整块，卡片本身那几行换成 own（现在该显示的样子），去掉公共缩进
export function ctxMd(L, s, e, it, own) {
    const indent = (l) => (l.match(/^[\t ]*/) || [""])[0];
    const base = indent(L[s]), out = [];
    for (let k = s; k <= e; k++) {
        if (k === it.line) {
            const ind = indent(L[k]).slice(base.length);
            own.split("\n").forEach((l, i) => out.push(l && ind + l + (i ? "" : SELF_MARK)));
            k = it.end;
            continue;
        }
        if (isBlockIdLine(L[k])) continue;
        const l = L[k].startsWith(base) ? L[k].slice(base.length) : L[k].trimStart();
        out.push(stripBlockId(clozeReveal(cardText(l))));
    }
    return out.join("\n");
}

// 剥离 #card 或挖空标记（文字原样留着）
export function stripCardMarks(text, kind) {
    const L = String(text).split("\n");
    if (kind === "card") {
        const k = L.findIndex((l) => CARD_TAG_FULL_RE.test(l));
        if (k < 0) return null;
        L[k] = L[k].replace(CARD_TAG_STRIP_RE, "");
        // 答案里的 ==高亮== 原来被这张卡包着，去掉 #card 后会被 Flashcards 当成新的挖空卡，一起去掉
        return stripCognitiveMarks(unCloze(L.join("\n")));
    }
    const out = unCloze(text);
    return out === text ? null : stripCognitiveMarks(out);
}
