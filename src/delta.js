import { parseCwMeta, splitFenceSegments } from "./card-meta.js";
import {
    BELIEF_UPDATE_RE,
    STOP_WORDS,
    TASTE_CHECK_RE,
    deltaKey,
    findExistingCardMatch,
    indexExistingCards,
    matchCustomRule,
    redactText,
    scoreAlphaSignal,
    tokenize,
} from "./delta-rules.js";

export const BTW_WEIGHT_BONUS = 15;

const SYSTEM_PREFIX_RE = /^(?:\[E2E-TEST-TMP\]|<SYSTEM_MESSAGE>|\[plan review\]|<task-notification>|<command-|<local-command|<system-reminder|# AGENTS\.md\b|<environment_context>|<INSTRUCTIONS>|<permissions|<user_instructions>)/i;
const DSH_BTW_ZH_RE = /^你是专注解答旁问的独立专家。[\s\S]*?不要在回答中重复无关的主会话内容。\s*([\s\S]*)$/;
const DSH_BTW_EN_RE = /^You are a focused side-question expert\.[\s\S]*?Do not include unrelated main-session content\.\s*([\s\S]*)$/;
const CLAUDE_CMD_BTW_RE = /<command-name>\s*\/?btw\s*<\/command-name>/i;
const CLAUDE_CMD_ARGS_RE = /<command-args>([\s\S]*?)<\/command-args>/i;
const LITERAL_BTW_RE = /^\s*\/btw(?=$|[\s:：])(?:[:：\s]+([\s\S]*))?$/i;

const CONCEPT_Q_RE = /(?:是什么(?:意思|东西|概念|原理|机制|作用)?|什么是|啥意思|什么叫|什么意思|帮我解释|解释一下|科普一下|讲讲|介绍一下|怎么理解|如何理解|\bwhat\s+(?:is|are|does)\b|\bexplain\b|\bhow\s+does\b)/i;
const CONCEPT_HINT_RE = /(?:^|[\n，。！？：:；;「」"'])([^\n，。！？：:；;「」"']{1,40}?)\s*(?:是什么(?:意思|东西|概念|原理|机制|作用)?|啥意思|什么意思)/;
const CONCEPT_LEAD_HINT_RE = /(?:什么是|什么叫(?:做|作)?|帮我解释(?:一下)?|解释一下|科普一下|讲讲|介绍一下)\s*[「“『"'`]?([^\n，。！？?：:；;「」“”『』"'`]{2,36})/;
const QUOTED_CONCEPT_RE = /[「“『"']([^「」“”『』"'\n]{2,32})[」”』"']\s*(?:是什么(?:意思|东西|概念|原理|机制|作用)?|啥意思|什么意思)/;
const CONFUSE_Q_RE = /(?:没看懂|看不懂|不太懂|不懂|没理解|没明白|不太明白|不清楚|不知道它?(?:到底)?(?:干了|做了|是|怎么)|换个说法|举个例子|通俗(?:点|一点)|展开说说|能具体说)/i;
const CONTRAST_Q_RE = /(?:为什么|为啥|为何|有什么(?:区别|不同|差异|变化|优缺点|好处|坏处|坑|关系|影响)|改之前和改之后|前后有什么变化|和.{1,20}的区别|\bvs\.?\b|底层(?:原理|机制)|trade-?off|\bwhy\s+(?:is|are|does|do|did|not)\b|\bdifference\s+between\b)/i;
const HYPOTHESIS_Q_RE = /(?:还有人用吗|应该不用了|是不是意味着|原以为|我以为|原来不是|不是.{1,16}而是|误以为|难道不是|是这样吗|对不对|对吧|是吧|算是.{1,12}(?:吗|[?？])|\bright\s*\?|\bcorrect\s*\?)/i;
const WORK_STATUS_RE = /(?:装好了(?:吧|吗)|已经安装了|好了吗|好了没|做完了没|完事了吗|快点做完|跑完了吗|弄了吗|有改动吗|发吧|提交发版|推上去|要不要|有没有必要|怎么改呢|怎么修|现在进度|在哪(?:里|儿)?|还有什么(?:需要|可以|没有)?(?:优化|改进|问题|改动|要改|要修|去掉|增加))/i;
const TRIVIAL_ACK_RE = /^(?:ok|okay|yes|no|thx|thanks|got it|continue|go|done|好的|好吧|行|行吧|可以|谢谢|收到|继续|发吧|提交|\d+)$/i;
const QUOTE_STRIP_RE = /“[^”]{0,800}”|「[^」]{0,800}」|『[^』]{0,800}』|"[^"\n]{0,400}"/g;
const JOURNAL_META_RE = /(?:^(?:\d+[.)]\s*)?(?:我今天问出了|card walk[，,]|推翻你原本假设|录制视频|做视频|自动进阶版)|我来跟你讲一讲|我们来聊一聊|不如我们从.{0,12}来说一下|做口播视频|（\*\*.*\*\*）)/i;
const JOURNAL_END_Q_RE = /(?:是什么(?:意思)?|啥意思|什么意思|怎么理解|如何理解)$/;
const DOC_WRAPPER_RE = /(?:(?:看下|看看|读一下|评估一下|审视一下|审查一下|分析一下|改一下|润色一下|总结一下|翻译一下).{0,16}(?:以下|下面|这篇|这段|这个)?(?:文章|稿子|文稿|口播稿|视频稿|文案|脚本|对话|内容|截图|代码|PR|diff)|这篇文章写的怎么样|我又写了一篇稿子|帮我改稿|做口播视频的话|用来发在.{0,16}(?:稿子|文章|文案)|给出(?:你的)?(?:看法|评价|反馈)|给个评价|我来跟你讲一讲|审视一下.*(?:有没有|还有什么).*优化)/i;
const TASK_CLAUSE_RE = /^(?:\/[a-z][\w-]*|帮我(?:把.{1,24}[改删移换加调]|改|写|修|删|查|审|评估|总结|翻译|润色|重排|整理|跑|提交|发版|部署|新建|创建|生成|重构|优化|实现|检查)|把.{1,40}(?:删了|删掉|改了|改掉|改成|移到|替换|去掉|合并|拆开|提交|推上去)|(?:请|麻烦)?(?:给出|给个)(?:你的)?(?:看法|评价|建议|反馈)|(?:继续|直接)?(?:往下做|按照?.*来改|部署上线|提交发版|审查一下|优化一下|改一下|修一下|重构一下|跑一下测试|走\s*[\w-]*skill))|(?:优化一下|审查一下|改一下|修一下|删了|删掉|部署上线|提交发版|来改|给出(?:你的)?看法|给个评价|走\s*[\w-]*skill)[。！!吧啊呀]*$/i;
const META_PAREN_RE = /[（(][^）)\n]{0,60}(?:触发|生效|调用|命中|有没有走|走了|skill|hook|tool|plugin|debug)[^）)\n]{0,40}[）)]/gi;
const LEAD_FILLER_RE = /^(?:(?:(?:另外|顺便|对了|还有|此外|顺带|不过|那么|那|顺手)(?:问一下|问下|请教一下|请教下)?[，,、:\s]*)|(?:(?:also|btw|by the way|side question)[,:\s]+))+/i;
const POLITE_LEAD_RE = /^(?:请问|帮我问下|教我(?:一下)?|教教我)\s*(?=(?:什么|为啥|为什么|为何|怎么|如何|啥))/;
const RHETORICAL_LEAD_RE = /^(?:比如|例如|举例来说|譬如)[，,\s:：]?/;
const BARE_Q_RE = /^(?:什么|啥|为什么|为啥|为何|怎么|如何|是)?(?:意思|概念|原理|东西|呢|呀|啊|吗)?[?？]*$/;
const ENG_CODE_RE = /(?:\b[\w.-]+\.(?:m?js|cjs|tsx?|jsx?|py|go|rs|java|swift|kt|rb|php|css|scss|html?|jsonc?|ya?ml|toml|lock|mdx?|sh|zsh|bash|sql|plist|xml|ini|cfg|conf|env|log|csv|txt|png|jpe?g|webp|gif|svg|pdf|mp4|mov)\b|https?\\?:\/\/|(?:^|[\s「（("'`])(?:~\/|\/(?:Users|home|etc|var|tmp|opt)\/|(?:src|test|scripts|docs|dist|build)\/[\w.-]+)|(?:^|\s)--[a-z][a-z0-9-]+|\b[a-z]{2,}[A-Z][a-z][A-Za-z0-9]*\b|\b[A-Z][A-Z0-9]*_[A-Z0-9_]{2,}\b|\b[a-z][a-z0-9]*_[a-z0-9_]{2,}\b|\b[A-Za-z_]\w*\([^)\n\u4e00-\u9fff]{0,40}\)|(?:^|[^\w-])(?:[\w-]+-(?:lint|arch|check|test|sync|build|deploy|hook|cli|mcp|skill|script|config|plugin|guard|modal|panel)|(?:lint|check|build|deploy|test|sync)-[a-z0-9-]+)\b)/;
const ENG_OPS_RE = /(?:hook\s*误报|被拦截|报错|崩溃|不生效|没生效|不触发|触发.{1,28}了吗|仍未开启|未开启|尚未实现|还没做到|支不支持|不支持吗|兼容吗|在哪(?:里|儿)?同步|什么功能[，,]?在哪里|哪个文件|哪一行|什么项目提供|哪个插件|我(?:的)?电脑[上里]|本地(?:环境|配置|仓库|路径)|(?:改动|修改|重构|审查|提交|升级|合并).{0,12}(?:之后|后|完).{0,16}(?:变得怎么样|怎么样了|有什么变化|干了些什么)|不知道它?(?:到底)?(?:干了|做了)些?什么|结合现在(?:的)?实现|哪些已经能用|最少还要补什么|具体要怎么交接|怎么(?:配置|安装|部署|启动|排查|修|改)|如何修复)/i;
const CONTEXT_Q_RE = /(?:^(?:这人|这个人|他|她|对方|楼主|评论区|上面这(?:句|段)).{0,16}(?:想要|说|指|问|表达|意思)|这(?:个|张|条|段|幅)?(?:表情包|梗图|截图|图片|照片|视频|音频|报错|日志|警告|链接|帖子|评论|消息|邮件|报错信息)是什么(?:意思)?)/;
export const DREAM_AI_CODE_RE = /(?:\b[\w-]+\.(?:js|mjs|ts|py|json|md|css|sh)\b|主包|体积红线|计时漏判|仅约\s*\d+\s*KB|插件配置|环境变量|硬编码路径|发版前|检查清单|版本号|双目标构建|脱敏校验|不可共享|绕法|快捷键|Windows\s*runner|POSIX\s*路径|path\.resolve|默认展开|折叠的空栏|点击.{0,8}按钮|设置\s*[→>])/i;

export const TERM_FIX_RE = /^(?:术语更正|術語更正)[：:]\s*([^=＝]{1,72})[=＝]\s*(.{2,320})$/;
export const VERIFY_OK_RE = /^(?:验收通过|驗收通過|验证通过|驗證通過|已实测|已實測)[：:]\s*(.{4,450})$/;
export const PIN_MARK_RE = /^(?:Pin[：:\s]|📌\s*)(.{4,450})$/i;
const DIGEST_HEAD_RE = /^\s*-\s+昨天的问题[｜|](.*)$/;
export const DISMISSED_RE = /^\s*-\s+(\d{4}-\d{2}-\d{2})\s+`([A-Za-z0-9_-]+)`/;
const INTERNAL_ID_RE = /^(?:ad|agy|claude|codex|dsh|cursor|trae|mem)-/i;

const AI_HEAD_RE = /^\s*(?:[-*+]|\d+[.)])\s+(?:(?:\[[ xX]\]|TODO|DOING|DONE|PAUSED|TOREVIEW|FAILED|CANCELLED|CANCELED|SUSPENDED)\s+)*(?:\*{0,2}\d{1,2}[:：]\d{2}(?:\s*[-–~～到至]\s*\d{1,2}[:：]\d{2})?\*{0,2}\s+)?🤖(?:\s|$)/i;
const AI_ROUND_RE = /^\s*(?:[-*+]|\d+[.)])\s+第\d+轮[：:]\s*\*\*任务\*\*[：:]\s*([\s\S]*?)(?:[；;]\s*\*\*结论\*\*[：:]\s*([\s\S]*?))?(?:\s*<!--[\s\S]*?-->)?\s*$/;
const BTW_LOG_RE = /^\s*(?:[-*+]|\d+[.)])\s+💡\s*(?:旁问|Side Q)[：:]/;
const EXPLICIT_CHILD_RE = /^\s*(?:[-*+]|\d+[.)])\s+(?:❓(?:\s|$)|📌\s*|(?:Pin|术语更正|術語更正|验收通过|驗收通過|验证通过|驗證通過|已实测|已實測)[：:\s])/i;
const CARD_OR_CLOZE_RE = /==[^=\n]+==|(?:^|\s)#card(?:\s|$)/;

export function unwrapPromptWrappers(raw) {
    const s = String(raw || ""), m = s.match(/<(?:user_message|user_query|USER_REQUEST)>\s*([\s\S]*?)\s*<\/(?:user_message|user_query|USER_REQUEST)>/i);
    return (m && m[1].trim() ? m[1] : s)
        .replace(/<system-reminder\b[^>]*>[\s\S]*?<\/system-reminder>/gi, "")
        .replace(/<(?:ADDITIONAL_METADATA|USER_SETTINGS_CHANGE|CONTEXT_SUMMARY|environment_context|user_instructions)\b[^>]*>[\s\S]*?<\/(?:ADDITIONAL_METADATA|USER_SETTINGS_CHANGE|CONTEXT_SUMMARY|environment_context|user_instructions)>/gi, "")
        .trim();
}

export function parseBtwInput(raw) {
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

export function stripPrefixes(line) {
    return String(line || "").split(/\r?\n/, 1)[0].trim()
        .replace(/^(?:[-*+]\s+)?(?:\d+[.)]\s+)?/, "")
        .replace(/^(?:\[[ xX]\]\s+)?(?:(?:TODO|DOING|DONE|PAUSED|TOREVIEW|FAILED|CANCELLED|CANCELED|SUSPENDED)\s+)?/i, "")
        .replace(/^(?:🤖\s*)?(?:\*{0,2}\d{1,2}[:：]\d{2}(?:\s*[-–~～到至]\s*\d{1,2}[:：]\d{2})?\*{0,2}\s+)?(?:🤖\s*|❓\s*|✍️\s*答[：:]\s*)?/, "")
        .replace(/\s+\^[\w-]+$/, "").trim();
}

function extractConceptHint(text, probe, unquoted) {
    const hm = CONCEPT_HINT_RE.exec(probe) || CONCEPT_HINT_RE.exec(unquoted);
    const qm = !hm ? QUOTED_CONCEPT_RE.exec(text) : null;
    const lm = !hm && !qm ? (CONCEPT_LEAD_HINT_RE.exec(text) || CONCEPT_LEAD_HINT_RE.exec(probe) || CONCEPT_LEAD_HINT_RE.exec(unquoted)) : null;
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

const OPEN_TO_CLOSE = { "「": "」", "『": "』", "“": "”", "（": "）", "(": ")", "[": "]" }, CLOSE_CHARS = new Set(Object.values(OPEN_TO_CLOSE));
const stripQuotes = (s) => String(s || "").replace(QUOTE_STRIP_RE, " ").replace(/[「“『][^」”』\n]{24,}$/g, " ").replace(/\s+/g, " ").trim();
const cleanClause = (s) => String(s || "").replace(META_PAREN_RE, "").trim().replace(LEAD_FILLER_RE, "").replace(POLITE_LEAD_RE, "").trim();
const isEngDetail = (s) => ENG_CODE_RE.test(s) || ENG_OPS_RE.test(s) || CONTEXT_Q_RE.test(s);

function splitTopClauses(text) {
    const out = [], stack = [];
    let buf = "", inTick = false;
    const flush = (extra = "") => { if (extra) buf += extra; if (buf.trim()) out.push(buf.trim()); buf = ""; };
    for (let i = 0; i < text.length; i++) {
        const ch = text[i], next = text[i + 1] || "";
        if (ch === "`") { inTick = !inTick; buf += ch; continue; }
        if (!inTick) {
            if (OPEN_TO_CLOSE[ch]) { stack.push(OPEN_TO_CLOSE[ch]); buf += ch; continue; }
            if (CLOSE_CHARS.has(ch) && stack[stack.length - 1] === ch) { stack.pop(); buf += ch; continue; }
            if (!stack.length) {
                if (ch === "\n" || ((ch === "," || ch === "，") && /^\s*(?:另外|顺便|对了|顺带)/.test(text.slice(i + 1)))) { flush(); continue; }
                if ("。！!？?；;".includes(ch) || (ch === "." && /\s/.test(next) && !/(?:\bvs|\d)$/i.test(buf))) { flush(ch); continue; }
            }
        }
        buf += ch;
    }
    flush();
    return out;
}

export function classifyQuestion(rawText, { mode = "transcript", isBtw = false, isSideQuestion = false, customRules = null } = {}) {
    const parsed = parseBtwInput(rawText), effBtw = Boolean(isBtw || isSideQuestion || parsed.isBtw);
    const text = parsed.text.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
    const ig = customRules?.ignore || [], tr = customRules?.triggers || [];
    if (text.replace(/\s+/g, "").length < 4 || SYSTEM_PREFIX_RE.test(text) || (effBtw && TRIVIAL_ACK_RE.test(text))) return null;
    if (ig.length && matchCustomRule(text, ig)) return null;
    const clauses = splitTopClauses(text);
    const wholeCustom = tr.length ? matchCustomRule(text, tr) : null;
    const jLimit = wholeCustom ? 240 : (BELIEF_UPDATE_RE.test(text) || TASTE_CHECK_RE.test(text)) ? 140 : 80;
    if (!effBtw && mode === "journal" && (text.length > jLimit || JOURNAL_META_RE.test(text))) return null;
    if (!effBtw && mode !== "journal") {
        const firstClean = cleanClause(clauses[0] || ""), firstUnq = stripQuotes(firstClean);
        const firstIsQ = (CONCEPT_Q_RE.test(firstUnq) || CONFUSE_Q_RE.test(firstUnq)) && !isEngDetail(firstClean) && !DOC_WRAPPER_RE.test(firstClean);
        const bullets = (text.match(/(?:^|\s)-\s+|\n\s*(?:\*|\+|\d+[.)])\s+/g) || []).length;
        if (!firstIsQ && !wholeCustom && ((text.length > 36 && DOC_WRAPPER_RE.test(text.slice(0, 140))) || text.length > 1200 || (/^[「“]/.test(text) && text.length > 120) || (bullets >= 2 && text.length > 160))) return null;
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
        if ((!effBtw && (clauses.length >= 3 || text.length > 140) && RHETORICAL_LEAD_RE.test(c)) || ((cBelief || cTaste) ? hardEng : isEngDetail(c))) continue;
        const cConcept = CONCEPT_Q_RE.test(unq), cConfuse = CONFUSE_Q_RE.test(unq), cContrast = CONTRAST_Q_RE.test(unq), cHypo = HYPOTHESIS_Q_RE.test(unq);
        if (TASK_CLAUSE_RE.test(unq) && !cConcept && !cConfuse) continue;
        if (WORK_STATUS_RE.test(unq) && !cConcept && !cConfuse && !/改之前和改之后|还有人用吗|有什么(?:区别|变化)/.test(unq)) continue;
        if (cConcept || cConfuse || cContrast || cHypo || cBelief || cTaste) qClauses.push(c);
        else if (effBtw && !TASK_CLAUSE_RE.test(unq)) plainBtwClauses.push(c);
    }
    const kept = qClauses.length ? qClauses : (effBtw ? plainBtwClauses : []);
    if (!kept.length) return null;
    const finalText = kept.reduce((acc, cur) => (acc ? (/[。！？；：]$/.test(acc) ? `${acc}${cur}` : `${acc} ${cur}`) : cur), "");
    const unquoted = stripQuotes(finalText), probe = unquoted.slice(0, 600);
    const hasConcept = CONCEPT_Q_RE.test(unquoted), hasConfuse = CONFUSE_Q_RE.test(unquoted), hasContrast = CONTRAST_Q_RE.test(unquoted), hasHypo = HYPOTHESIS_Q_RE.test(unquoted);
    const hasBelief = BELIEF_UPDATE_RE.test(unquoted), hasTaste = TASTE_CHECK_RE.test(unquoted);
    if (!effBtw && mode === "journal" && /[；;。)）]$/.test(finalText) && !/[?？]/.test(finalText) && !JOURNAL_END_Q_RE.test(unquoted) && !hasBelief && !hasTaste && !hasCustom && !/^(?:为什么|为啥|为何|没看懂|看不懂|不太懂|解释一下|讲讲|介绍一下)/.test(unquoted)) return null;
    const reasons = [effBtw && "btw", hasCustom && "custom", hasConcept && "concept", hasConfuse && "confuse", hasBelief && "belief", hasTaste && "taste", hasContrast && "contrast", hasHypo && "hypothesis"].filter(Boolean);
    const isP0 = hasConcept || hasConfuse || hasBelief || hasCustom;
    const baseScore = hasCustom ? 85 : (hasConcept || hasConfuse) ? 80 : hasBelief ? 75 : hasTaste ? 70 : (hasContrast || hasHypo) ? 60 : 45;
    const suggestedType = customTag || (hasBelief || /(?:原以为|误以为|原来不是|不是.{1,16}而是)/.test(probe) ? "#ct/correction" : hasTaste ? "#ct/check" : hasContrast ? "#ct/contrast" : "#ct/term");
    const conceptHint = hasConcept ? extractConceptHint(finalText, probe, unquoted) : "";
    return { tier: isP0 ? "P0" : "P1", baseScore, score: baseScore + (effBtw ? BTW_WEIGHT_BONUS : 0), isBtw: effBtw, reasons, conceptHint, queryHint: pickQueryHint(finalText, hasConcept, probe, unquoted), suggestedType, text: finalText };
}

function safeLineSrc(relPath, lineStr, lineNo) {
    const bm = /\s\^([\w-]+)\s*$/.exec(lineStr || "");
    return (bm && !INTERNAL_ID_RE.test(bm[1])) ? `${relPath}#^${bm[1]}` : `${relPath}#L${lineNo}`;
}

export function extractJournalCandidates(relPath, raw, fileDate, { startDate = "", endDate = "", includeAiRounds = false, markerOnly = false, privateRe = null, customRules = null } = {}) {
    const content = String(raw || "");
    if (/^---\r?\n[\s\S]*?\bprivate\s*:\s*true\b[\s\S]*?\r?\n---/.test(content)) return [];
    const lines = content.split(/\r?\n/), out = [], ig = customRules?.ignore || [];
    const outOfRange = (d) => (startDate && d < startDate) || (endDate && d > endDate);
    let fence = null, inLayout = false, aiIndent = -1, privIndent = -1, digestMode = false, digestIndent = -1, digestOrigin = "", curDate = fileDate;
    const indentOf = (l) => (l.match(/^\s*/)?.[0] || "").replace(/\t/g, "    ").length;
    const collectAnswer = (startIdx, baseIndent, { stopOnMarkers = false } = {}) => {
        const ans = [];
        let k = startIdx + 1, subFence = null, hasPriv = false;
        while (k < lines.length) {
            const nl = lines[k], nfm = /^\s*(`{3,}|~{3,})/.exec(nl);
            if (nfm) { subFence = subFence === null ? nfm[1][0] : (subFence === nfm[1][0] ? null : subFence); k++; continue; }
            if (!nl.trim()) { k++; continue; }
            if (subFence === null && indentOf(nl) <= baseIndent) break;
            if (subFence === null && (AI_HEAD_RE.test(nl) || (stopOnMarkers && (EXPLICIT_CHILD_RE.test(nl) || CARD_OR_CLOZE_RE.test(nl))))) break;
            if (privateRe && privateRe.test(nl)) hasPriv = true;
            if (subFence === null && BTW_LOG_RE.test(nl)) { k++; continue; }
            ans.push(subFence === null ? nl.replace(/^\s*(?:[-*+]|\d+[.)])\s+/, "").replace(/\s+\^[\w-]+$/, "").trim() : nl.trimEnd());
            k++;
        }
        return { answer: ans.filter(Boolean).join("\n"), hasPriv, endIdx: k - 1 };
    };
    const push = (seed, line, ln, d, obj) => out.push({
        key: deltaKey(seed), projects: [], seen: 1, src: safeLineSrc(relPath, line, ln), date: d, answer: "", prevAsk: "", ...obj,
    });

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i], fm = /^\s*(`{3,}|~{3,})/.exec(line);
        if (fm) { fence = fence === null ? fm[1][0] : (fence === fm[1][0] ? null : fence); continue; }
        if (fence !== null) continue;
        if (markerOnly) {
            const hdm = /^#{1,4}\s*(?:\[\[)?(\d{4})[-_](\d{2})[-_](\d{2})/.exec(line);
            if (hdm) { curDate = `${hdm[1]}-${hdm[2]}-${hdm[3]}`; continue; }
        }
        if (/<!--\s*agent-deck:layout:start\s*-->/i.test(line)) { inLayout = true; continue; }
        if (/<!--\s*agent-deck:layout:end\s*-->/i.test(line)) { inLayout = false; aiIndent = -1; privIndent = -1; continue; }
        if (inLayout && !includeAiRounds && !markerOnly) continue;

        const isList = /^\s*(?:[-*+]|\d+[.)])\s+/.test(line), w = indentOf(line);
        if (privIndent >= 0) { if (!line.trim() || w > privIndent) continue; privIndent = -1; }
        if (privateRe && isList && privateRe.test(line)) { privIndent = w; continue; }
        if (!markerOnly && aiIndent >= 0) {
            if (isList && w > aiIndent) {
                if (includeAiRounds && !outOfRange(curDate)) {
                    const rm = AI_ROUND_RE.exec(line), cls = rm && classifyQuestion(rm[1], { mode: "transcript", customRules });
                    if (cls) push(`ai\n${relPath}\n${cls.text}`, line, i + 1, curDate, {
                        tier: cls.tier, baseScore: cls.baseScore, score: cls.score, isBtw: cls.isBtw,
                        source: "journal:ai-round", reasons: cls.reasons, conceptHint: cls.conceptHint, query: cls.queryHint,
                        text: redactText(cls.text, 600), answer: redactText(rm[2] || "", 400), suggestedType: cls.suggestedType,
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
            if (digestMode && ((isList && w <= digestIndent) || (!isList && /^\S/.test(line)))) digestMode = false;
            const dh = DIGEST_HEAD_RE.exec(line);
            if (dh) {
                digestMode = true; digestIndent = w;
                const om = /\[\[(\d{4})_(\d{2})_(\d{2})\]\]/.exec(dh[1]);
                digestOrigin = om ? `${om[1]}-${om[2]}-${om[3]}` : "";
                continue;
            }
            if (digestMode && isList && w > digestIndent) {
                const wantDate = digestOrigin || curDate;
                if (!outOfRange(wantDate)) {
                    const qText = line.replace(/^\s*(?:[-*+]|\d+[.)])\s+/, "").replace(/\s+\^[\w-]+$/, "").trim();
                    const sub = collectAnswer(i, w);
                    if (!sub.hasPriv && qText.length >= 4 && !(ig.length && matchCustomRule(qText, ig))) push(`digest\n${relPath}\n${qText}`, line, i + 1, wantDate, {
                        tier: "P0", baseScore: 90, score: 90, isBtw: false, source: "journal:digest", reasons: ["digest"],
                        query: pickQueryHint(qText, false, qText, qText), text: redactText(qText, 600), answer: redactText(sub.answer, 400), suggestedType: "#ct/term",
                    });
                    i = sub.endIdx;
                }
                continue;
            }
        }

        if (outOfRange(curDate) || !isList) continue;
        if (AI_HEAD_RE.test(line)) {
            if (markerOnly) { const dm = /(\d{4})[-_](\d{2})[-_](\d{2})/.exec(line); if (dm) curDate = `${dm[1]}-${dm[2]}-${dm[3]}`; }
            else aiIndent = w;
            continue;
        }
        if (CARD_OR_CLOZE_RE.test(line) || BTW_LOG_RE.test(line)) continue;

        const body = stripPrefixes(line), termM = TERM_FIX_RE.exec(body), verifyM = VERIFY_OK_RE.exec(body), pinM = PIN_MARK_RE.exec(body);
        const isQMark = /^\s*(?:[-*+]|\d+[.)])\s+❓(?:\s|$)/.test(line), isAns = /^\s*(?:[-*+]|\d+[.)])\s+✍️\s*答[：:]/.test(line);
        if (termM || verifyM || pinM || isQMark || isAns) {
            if (ig.length && matchCustomRule(body, ig)) continue;
            const baseScore = isAns ? 65 : 100, cleanBody = pinM ? pinM[1].trim() : body;
            const sub = collectAnswer(i, w, { stopOnMarkers: true });
            if (!sub.hasPriv) push(`marker\n${relPath}\n${cleanBody}`, line, i + 1, curDate, {
                tier: isAns ? "P1" : "P0", baseScore, score: baseScore, isBtw: false, source: markerOnly ? "deck:done" : "journal:marker",
                reasons: [termM ? "termFix" : (verifyM || pinM) ? "verify" : isQMark ? "qMark" : "userAns"],
                query: termM ? termM[1].trim() : pickQueryHint(cleanBody, false, cleanBody, cleanBody),
                text: redactText(cleanBody, 600), answer: redactText(sub.answer, 400), suggestedType: termM ? "#ct/correction" : (verifyM || pinM) ? "#ct/check" : "#ct/term",
            });
            i = sub.endIdx;
            continue;
        }
        if (markerOnly) continue;
        const cls = classifyQuestion(body, { mode: "journal", customRules });
        if (cls) {
            const sub = collectAnswer(i, w, { stopOnMarkers: true });
            if (!sub.hasPriv) push(`jq\n${relPath}\n${cls.text}`, line, i + 1, curDate, {
                tier: cls.tier, baseScore: cls.baseScore, score: cls.score, isBtw: cls.isBtw,
                source: "journal:question", reasons: cls.reasons, conceptHint: cls.conceptHint, query: cls.queryHint,
                text: redactText(cls.text, 600), answer: redactText(sub.answer, 400), suggestedType: cls.suggestedType,
            });
            i = sub.endIdx;
        }
    }
    return out;
}

export function parseDreamMemoryCandidate(relPath, raw, { memoryStart = "", endDate = "", privateRe = null } = {}) {
    const fmM = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(String(raw || ""));
    if (!fmM) return null;
    const fm = fmM[1], body = fmM[2].trim();
    if (!body || /^\s*private\s*:\s*true\b/m.test(fm) || (privateRe && privateRe.test(raw))) return null;
    const status = /^\s*status\s*:\s*([^\r\n]+)/m.exec(fm)?.[1]?.trim().toLowerCase() || "";
    if (status === "rejected" || status === "superseded") return null;
    const verdict = /^\s*verdict\s*:\s*([^\r\n]+)/m.exec(fm)?.[1]?.trim().toLowerCase() || "";
    const kind = /^\s*kind\s*:\s*([^\r\n]+)/m.exec(fm)?.[1]?.trim().toLowerCase() || "", isRefuted = verdict === "refuted";
    if (!isRefuted && kind !== "lesson" && kind !== "pattern") return null;
    const d = /^\s*(?:statusAt|updatedAt|createdAt|date)\s*:\s*["']?(\d{4}-\d{2}-\d{2})/m.exec(fm)?.[1] || "";
    if (d && ((memoryStart && d < memoryStart) || (endDate && d > endDate))) return null;
    const proj = /^\s*project\s*:\s*["']?([^"'\r\n]+)["']?/m.exec(fm)?.[1]?.trim() || "";
    const id = /^\s*id\s*:\s*["']?([^"'\r\n]+)["']?/m.exec(fm)?.[1]?.trim() || deltaKey(`dream\n${relPath}`);
    const bodyLines = body.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
    const firstLine = (bodyLines[0] || body).replace(/^(?:[-*+]|\d+[.)])\s+/, "").trim();
    if (!isRefuted && DREAM_AI_CODE_RE.test(firstLine)) return null;
    const restAns = bodyLines.slice(1).map((l) => l.replace(/^(?:[-*+]|\d+[.)])\s+/, "").trim()).filter(Boolean).join("\n");
    const baseScore = isRefuted ? 100 : 35;
    return {
        key: id, tier: isRefuted ? "P0" : "P2", baseScore, score: baseScore, isBtw: false,
        source: "dream", reasons: [isRefuted ? "refuted" : "dream"],
        projects: proj ? [proj] : [], seen: 1, src: `${relPath}#L1`, date: d || endDate,
        query: pickQueryHint(firstLine, false, firstLine, firstLine),
        text: redactText(firstLine, 600), answer: redactText(restAns, 400), prevAsk: "", suggestedType: isRefuted ? "#ct/correction" : "#ct/check",
    };
}

export function parseDismissedKeys(raw) {
    const out = new Set();
    for (const line of String(raw || "").split(/\r?\n/)) { const m = DISMISSED_RE.exec(line); if (m) out.add(m[2]); }
    return out;
}

export function parsePendingKeys(raw) {
    const out = new Set();
    for (const seg of splitFenceSegments(raw)) if (!seg.fenced) for (const line of seg.lines) { const k = parseCwMeta(line).key; if (k) out.add(k); }
    return out;
}

export function rankAndDedupeCandidates(rawItems, { dismissedKeys = new Set(), pendingKeys = new Set(), promotedKeys = new Set(), alphaProfile = null, existingCards = [], maxCandidates = 20, dreamQuota = 3 } = {}) {
    let skippedDismissed = 0, skippedPromoted = 0, skippedPending = 0, skippedRetired = 0;
    const filtered = [];
    for (const it of rawItems || []) {
        if (!it?.key) continue;
        if (dismissedKeys.has(it.key)) { skippedDismissed++; continue; }
        if (promotedKeys.has(it.key)) { skippedPromoted++; continue; }
        if (pendingKeys.has(it.key)) { skippedPending++; continue; }
        if (alphaProfile?.obsoleteKeys?.has(it.key)) { skippedRetired++; continue; }
        filtered.push({ ...it, _tok: tokenize(it.text), _dates: new Set(it.date ? [it.date] : []) });
    }
    const cmp = (a, b) => (b.score - a.score) || ((b.isBtw ? 1 : 0) - (a.isBtw ? 1 : 0)) || String(b.date || "").localeCompare(String(a.date || "")) || String(a.key).localeCompare(String(b.key));
    filtered.sort(cmp);
    const deduped = [];
    for (const it of filtered) {
        const dup = deduped.find((ex) => {
            if (ex.key === it.key) return true;
            if (it._tok.size < 2 || !ex._tok.size) return false;
            let inter = 0;
            for (const t of it._tok) if (ex._tok.has(t)) inter++;
            return inter / (it._tok.size + ex._tok.size - inter) >= 0.65;
        });
        if (!dup) { deduped.push(it); continue; }
        dup.isBtw = Boolean(dup.isBtw || it.isBtw);
        for (const r of it.reasons || []) if (!dup.reasons.includes(r)) dup.reasons.push(r);
        for (const pr of it.projects || []) if (!dup.projects.includes(pr)) dup.projects.push(pr);
        if (it.date) dup._dates.add(it.date);
        dup.seen = Math.max(dup.seen || 1, dup._dates.size);
        dup.baseScore = Math.max(dup.baseScore || 0, it.baseScore || 0);
        dup.score = Math.min(130, dup.baseScore + (dup.isBtw ? BTW_WEIGHT_BONUS : 0) + Math.min(3, Math.max(0, dup.seen - 1)) * 10);
        if (!dup.answer && it.answer) dup.answer = it.answer;
        if (!dup.prevAsk && it.prevAsk) dup.prevAsk = it.prevAsk;
        if (!dup.parentTitle && it.parentTitle) { dup.parentTitle = it.parentTitle; dup.parentSid = it.parentSid || dup.parentSid || ""; }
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

export {
    ALPHA_TOPIC_BONUS, BELIEF_UPDATE_RE, TASTE_CHECK_RE, buildAlphaProfile, buildCustomRuleSet, countRecentEntries,
    deltaKey, extractPastedChatCandidates, findExistingCardMatch, indexExistingCards, matchCustomRule,
    parseCustomRules, parseDeltaLogEntries, redactText, scoreAlphaSignal,
} from "./delta-rules.js";

export {
    buildBatchDeltaPrompt, buildBeliefTemplate, buildConsolidatePrompt, buildConsolidateTemplate,
    buildCwComment, buildDeepDeltaPrompt, buildDeltaCardPrompt, buildTemplateDraft,
    buildTutorQueueLine, normalizeLlmDraft, parseMultiDraftReply, sanitizeCwVal, splitBeliefArrow,
} from "./delta-draft.js";
