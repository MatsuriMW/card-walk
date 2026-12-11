import { deltaKey } from "./delta-rules.js";

export const sanitizeCwVal = (s) => String(s || "").replace(/-->/g, "->").replace(/[\r\n]+/g, " ").trim().replace(/;/g, "%3B");

export function buildCwComment({ src = "", cool = "", seen = 1, reason = "", key = "" } = {}) {
    const parts = [src && `src=${sanitizeCwVal(src)}`, seen > 1 && `seen=${seen}`, cool && `cool=${sanitizeCwVal(cool)}`, reason && `reason=${sanitizeCwVal(reason)}`, key && `key=${sanitizeCwVal(key)}`].filter(Boolean);
    return parts.length ? `<!-- cw:${parts.join(";")} -->` : "";
}

const QUESTION_CLAUSE_LEAD_RE = /^(?:为什么|为啥|为何|怎么|如何|原以为|我以为|误以为|是不是|能不能|要不要|有没有|\bwhy\b|\bhow\b|\bwhat\b)/i;

export function buildTemplateDraft(cand, { coolIso = "", style = "card", typeTag = "", reasonLabel = "" } = {}) {
    const tag = /^#ct\/[a-z0-9-]+$/i.test(typeTag) ? typeTag.toLowerCase() : (cand.suggestedType || "#ct/term");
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
    return `- ${linkPrefix}${q} ${tag} #card${cw ? " " + cw : ""}\n  - ${bodyLine}`;
}

export function buildTutorQueueLine(cand, { todayIso = "", reasonLabel = "" } = {}) {
    const cw = buildCwComment({ src: cand.src, cool: todayIso, seen: cand.seen, reason: reasonLabel || (cand.isBtw ? "/btw" : ""), key: cand.key });
    const summary = String(cand.text || "").replace(/\s+/g, " ").trim().slice(0, 110);
    return `- [ ] ${cand.projects?.[0] ? `[[${cand.projects[0]}]] ` : ""}${summary} #ct/tutor${cw ? " " + cw : ""}`;
}

export function buildDeltaCardPrompt(cand, { langCode = "zh", coolIso = "" } = {}) {
    const cw = buildCwComment({ src: cand.src, cool: coolIso, seen: cand.seen, reason: cand.isBtw ? "/btw" : "", key: cand.key });
    const zh = langCode === "zh";
    return [
        zh ? "请把下面的提问与回答改写成 1 张原子化 Obsidian 闪卡（纯 Markdown 列表，不要代码块包裹）："
            : "Rewrite the Q&A below into 1 atomic Obsidian flashcard (plain Markdown list, no code fence):",
        zh ? "- 问答卡格式：`- 题目 #ct/term #card` 换行 `  - 答案`（`#ct/*` 必须在 `#card` 之前，可选 `#ct/term | #ct/contrast | #ct/correction | #ct/check`）"
            : "- Q&A: `- Question #ct/term #card` then `  - Answer` (`#ct/*` MUST precede `#card`)",
        zh ? "- 或挖空卡格式：`- 命题里挖出 1-2 个 ==关键概念== #ct/term`" : "- Or cloze: `- Statement with ==key concept== #ct/term`",
        zh ? `- 保留真实概念双链 \`[[概念]]\`，并在第一行末尾附上：\`${cw}\`` : `- Keep relevant \`[[Concept]]\` wikilinks and append on line 1: \`${cw}\``,
        `${zh ? "提问" : "Question"}：${cand.text}`,
        cand.prevAsk ? `${zh ? "前文追问" : "Prior turn"}：${cand.prevAsk}` : "",
        cand.answer ? `${zh ? "参考回答" : "Answer context"}：${cand.answer}` : "",
    ].filter(Boolean).join("\n");
}

export function buildBatchDeltaPrompt(cands, { langCode = "zh", todayIso = "", coolIso = "", inboxFolder = "Card Inbox" } = {}) {
    const list = (cands || []).slice(0, 8).map((c, idx) =>
        `${idx + 1}. [${c.isBtw ? "/btw · " : ""}${c.tier}] (${c.src}) ${c.text}${c.answer ? `\n   Ans: ${c.answer.slice(0, 180)}` : ""}`).join("\n");
    return langCode === "zh"
        ? `请按 Cognitive Delta 4 桶规则分流以下近期提问（重点关注 \`/btw\` 旁问），严格控制在 1-2 张 SRS 草稿并写入 \`${inboxFolder}/${todayIso}.md\`（#ct/* 在 #card 前，附 \`<!-- cw:src=...;cool=${coolIso};key=... -->\`），概念心智模型写入 \`${inboxFolder}/Tutor Queue.md\`：\n${list}`
        : `Triage the recent questions below into Cognitive Delta buckets (prioritizing \`/btw\` side-questions). Keep SRS drafts to 1-2 cards in \`${inboxFolder}/${todayIso}.md\` (#ct/* before #card, with \`<!-- cw:src=...;cool=${coolIso};key=... -->\`) and route mental models to \`${inboxFolder}/Tutor Queue.md\`:\n${list}`;
}

export function normalizeLlmDraft(rawReply, cand, { coolIso = "", reasonLabel = "" } = {}) {
    const text = String(rawReply || "").trim().replace(/^```(?:markdown|md)?\s*\r?\n/i, "").replace(/\r?\n```\s*$/, "").trim();
    if (!text) return buildTemplateDraft(cand, { coolIso, reasonLabel });
    const lines = text.split(/\r?\n/);
    if (!/^\s*(?:[-*+]|\d+[.)])\s+/.test(lines[0])) lines[0] = `- ${lines[0].trimStart()}`;
    // Ensure #ct/* precedes #card on line 1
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

export function splitBeliefArrow(raw) {
    const m = /^([\s\S]+?)\s*(?:->|→)\s*([\s\S]+)$/.exec(String(raw || "").trim());
    if (!m) return null;
    const before = m[1].trim(), after = m[2].trim();
    return before && after ? { before, after } : null;
}

export function buildBeliefTemplate(before, after, { coolIso = "", src = "", key = "", reasonLabel = "", langCode = "zh" } = {}) {
    const b = String(before || "").trim(), a = String(after || "").trim();
    if (!b || !a) return "";
    const cw = buildCwComment({ src, cool: coolIso, seen: 1, reason: reasonLabel, key });
    const stem = langCode === "zh" ? `原以为${b.replace(/^原以为\s*/, "")}，实际是？` : `I thought ${b} — what actually happens?`;
    const ans = langCode === "zh" ? `实际：${a.replace(/^实际[：:]?\s*/, "")}` : `Turns out: ${a}`;
    return `- ${stem} #ct/correction #card${cw ? " " + cw : ""}\n  - ${ans}`;
}

export function buildDeepDeltaPrompt(transcriptText, { langCode = "zh", coolIso = "", inboxFolder = "Card Inbox" } = {}) {
    const zh = langCode === "zh";
    const body = String(transcriptText || "").trim().slice(0, 12000);
    return zh
        ? `请从下面这段人机对话中**仅提炼 1–3 条高 Alpha 的非显性认知增量**（只留：1. 信念反转「原以为 X，实际 Y」；2. 你或用户在方案权衡/审稿时体现的品味与取舍边界；3. 隐蔽坑点与验收红线；**严禁收录**随手可查的 API 语法或一次性调试噪音）。直接输出纯 Markdown 列表卡片（不要代码块，\`#ct/correction\` / \`#ct/check\` / \`#ct/contrast\` 放在 \`#card\` 之前，第一行末尾带 \`<!-- cw:src=paste;cool=${coolIso};reason=深度挖掘 -->\`；写入目标：\`${inboxFolder}\`）：\n\n${body}`
        : `Extract ONLY 1–3 high-Alpha implicit Cognitive Deltas from the human–AI dialogue below (focus purely on: 1. belief reversals "thought X, actually Y"; 2. taste/tradeoff rules from rejected options; 3. subtle edge cases & review redlines; SKIP trivial syntax lookups and one-off debug noise). Output ONLY plain Markdown list cards (no code fences, put \`#ct/correction\` / \`#ct/check\` / \`#ct/contrast\` before \`#card\`, append \`<!-- cw:src=paste;cool=${coolIso};reason=DeepMine -->\` on line 1; target: \`${inboxFolder}\`):\n\n${body}`;
}

export function parseMultiDraftReply(rawReply, { src = "paste", coolIso = "", reasonLabel = "AI" } = {}) {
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
    return blocks
        .map((b) => b.trim())
        .filter((b) => b && (/#(?:card|flashcard|reversed)\b/i.test(b) || /==[^=\n]+==/.test(b) || /#ct\//i.test(b)))
        .slice(0, 5)
        .map((b) => normalizeLlmDraft(b, { src, seen: 1, key: deltaKey(`paste-ai\n${b}`) }, { coolIso, reasonLabel }));
}

export function buildConsolidatePrompt(blocks, { langCode = "zh", coolIso = "" } = {}) {
    const zh = langCode === "zh";
    const list = (blocks || []).slice(0, 5).map((b, i) => `### ${i + 1}\n${String(b || "").trim()}`).join("\n\n");
    return zh
        ? `请将下面 ${Math.min(5, (blocks || []).length)} 张零散认知卡压缩合并为 **1 张**更高层的心智模型、对比辨析或验收清单卡（纯 Markdown 列表，不要代码块；保留核心 \`[[双链]]\`，\`#ct/check\` / \`#ct/contrast\` / \`#ct/correction\` 写在 \`#card\` 之前，第一行末尾保留或附上 \`<!-- cw:cool=${coolIso};reason=多卡合并 -->\`）：\n\n${list}`
        : `Consolidate the ${Math.min(5, (blocks || []).length)} granular cards below into **1** higher-level mental model, contrast, or check card (plain Markdown list, no code fence; preserve key \`[[wikilinks]]\`, put \`#ct/check\` / \`#ct/contrast\` / \`#ct/correction\` before \`#card\`, and keep \`<!-- cw:cool=${coolIso};reason=Consolidated -->\` on line 1):\n\n${list}`;
}

export function buildConsolidateTemplate(blocks, { coolIso = "", langCode = "zh" } = {}) {
    const zh = langCode === "zh";
    const items = (blocks || []).slice(0, 5).map((b) => String(b || "").split(/\r?\n/)[0]?.replace(/^\s*(?:[-*+]|\d+[.)])\s+/, "").replace(/\s*<!--\s*cw:[\s\S]*?-->/g, "").trim()).filter(Boolean);
    if (!items.length) return "";
    const cw = buildCwComment({ cool: coolIso, reason: zh ? "多卡合并" : "Consolidated", key: deltaKey(`merge\n${items.join("\n")}`) });
    const head = zh ? `- [[认知合并]] 以下 ${items.length} 条经验背后的共同验收原则是什么？ #ct/check #card` : `- [[Consolidated]] What shared check principle unifies these ${items.length} notes? #ct/check #card`;
    return `${head}${cw ? " " + cw : ""}\n${items.map((x) => `  - ${x}`).join("\n")}`;
}
