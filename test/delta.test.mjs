import test from "node:test";
import assert from "node:assert/strict";
import { parseSrcRef } from "../src/card-meta.js";
import {
    BTW_WEIGHT_BONUS,
    buildTemplateDraft,
    classifyQuestion,
    extractJournalCandidates,
    normalizeLlmDraft,
    parseBtwInput,
    parseDreamMemoryCandidate,
    rankAndDedupeCandidates,
    redactText,
} from "../src/delta.js";

test("parseBtwInput recognizes literal /btw, Claude XML command, and DSH btw prefixes", () => {
    assert.deepEqual(parseBtwInput("/btw 什么是幂等性？"), { isBtw: true, text: "什么是幂等性？", origin: "slash-btw" });
    assert.deepEqual(parseBtwInput("/btw：为什么需要 HSETNX"), { isBtw: true, text: "为什么需要 HSETNX", origin: "slash-btw" });
    assert.equal(parseBtwInput("/btwsomething").isBtw, false);

    const xml = "<command-name>/btw</command-name>\n<command-args>WeakMap 怎么用？</command-args>";
    assert.deepEqual(parseBtwInput(xml), { isBtw: true, text: "WeakMap 怎么用？", origin: "slash-btw" });

    const dshZh = "你是专注解答旁问的独立专家。以下是用户针对当前上下文提出的问题，请直接给出专注、准确的回答；先前回话历史（包括任何工具调用及其结果）仅作为只读理解背景的参考，当前没有任何可用工具，严禁尝试发起工具调用或输出 <tool_call> 等调用标记，请直接使用纯文本或 Markdown 给出最终回答。不要在回答中重复无关的主会话内容。\n\n为什么要用 WeakMap？";
    assert.deepEqual(parseBtwInput(dshZh), { isBtw: true, text: "为什么要用 WeakMap？", origin: "dsh-btw" });

    const dshEn = "You are a focused side-question expert. Answer the following question directly and specifically based on the context. Prior conversation history (including tool calls and results) is strictly read-only background context. You have no tools available. Do not attempt to invoke tools or output tool-call tags/blocks like <tool_call>. Answer directly in plain text or Markdown. Do not include unrelated main-session content.\n\nWhat is FSRS?";
    assert.deepEqual(parseBtwInput(dshEn), { isBtw: true, text: "What is FSRS?", origin: "dsh-btw" });
});

test("redactText scrubs API keys, Bearer tokens, and generic secrets", () => {
    const raw = `Bearer abcdefgh12345678 ${["sk", "proj", "abcdef1234567890"].join("-")} api_key=supersecretvalue123456`;
    const out = redactText(raw);
    assert.equal(out.includes("sk-"), false);
    assert.equal(out.includes("supersecret"), false);
    assert.equal(out.includes("[REDACTED]"), true);
});

test("classifyQuestion applies +15 /btw boost, captures hypothesis/plain /btw, and drops trivial acks", () => {
    const normConcept = classifyQuestion("高信号问题是什么？");
    const btwConcept = classifyQuestion("/btw 高信号问题是什么？");
    assert.equal(normConcept.tier, "P0");
    assert.equal(normConcept.score, 80);
    assert.equal(btwConcept.isBtw, true);
    assert.equal(btwConcept.score, 80 + BTW_WEIGHT_BONUS);

    const btwHypo = classifyQuestion("用 SRS 和 Socratic Tutor，就相当于是把知识写进大脑的权重里，对吧？", { isBtw: true });
    assert.ok(btwHypo);
    assert.equal(btwHypo.tier, "P1");
    assert.equal(btwHypo.score, 60 + BTW_WEIGHT_BONUS);
    assert.ok(btwHypo.reasons.includes("hypothesis"));

    const btwPlain = classifyQuestion("/btw 记忆衰退曲线和复利正好反过来？");
    assert.ok(btwPlain);
    assert.equal(btwPlain.score, 45 + BTW_WEIGHT_BONUS);

    assert.equal(classifyQuestion("/btw 这两个文件在哪同步？"), null);
    assert.equal(classifyQuestion("/btw 为什么报错 502？"), null);
    assert.equal(classifyQuestion("/btw 帮我把按钮改蓝"), null);
    assert.equal(classifyQuestion("这两个文件在哪同步？"), null);
    assert.equal(classifyQuestion("/btw ok"), null);
    assert.equal(classifyQuestion("/btw 谢谢"), null);

    const lead = classifyQuestion("什么是幂等性？");
    assert.equal(lead.queryHint, "幂等性");
    const jOrdered = extractJournalCandidates("日记/2026-12-08.md", "11. narrow pr是什么意思？\n", "2026-12-08", {
        startDate: "2026-12-08", endDate: "2026-12-08",
    });
    assert.equal(jOrdered.length, 1);
    assert.equal(jOrdered[0].text, "narrow pr是什么意思？");
});

test("extractJournalCandidates extracts digest, markers, inline /btw, fallback AI rounds, and skips private/internal IDs", () => {
    const md = [
        "- 昨天的问题｜[[等待尝试]] · 来自 [[2026_12_07]]",
        "  - 为什么 HSETNX 不会覆写状态？ ^ad-internal-1",
        "    - 因为仅在字段不存在时写入",
        "- 术语更正：GainNode = 控制 Web Audio 增益衰减的节点",
        "- /btw 为什么要用 WeakMap 缓存元数据？ ^user-blk-9",
        "<!-- agent-deck:layout:start -->",
        "### 今日 AI 记录",
        "- 10:06 测试：layout 里的普通流水账为什么不该进？",
        "- DONE 🤖 10:00-10:05 **card-walk -> 修 bug** ^agy-123",
        "  - 第1轮：**任务**：FSRS-6 的短期稳定性是什么意思？；**结论**：用于同日短期复习稳定性更新。",
        "<!-- agent-deck:layout:end -->",
        "- 普通日志已经 ==挖空== 了",
    ].join("\n");

    const cands = extractJournalCandidates("日记/2026_12_08.md", md, "2026-12-08", {
        startDate: "2026-12-07",
        endDate: "2026-12-08",
        includeAiRounds: true,
    });
    assert.equal(cands.length, 4);
    assert.equal(cands[0].source, "journal:digest");
    assert.equal(cands[0].src, "日记/2026_12_08.md#L2", "internal ^ad-* block id stripped from src");
    assert.equal(cands[1].source, "journal:marker");
    assert.equal(cands[1].suggestedType, "#ct/correction");
    assert.equal(cands[2].isBtw, true);
    assert.equal(cands[2].src, "日记/2026_12_08.md#^user-blk-9");
    assert.equal(cands[3].source, "journal:ai-round");

    const noFallback = extractJournalCandidates("日记/2026_12_08.md", md, "2026-12-08", {
        startDate: "2026-12-07",
        endDate: "2026-12-08",
        includeAiRounds: false,
    });
    assert.equal(noFallback.length, 3);
    assert.equal(noFallback.some((c) => c.source === "journal:ai-round"), false);

    const priv = extractJournalCandidates("日记/2026_12_08.md", "---\nprivate: true\n---\n- 为什么？", "2026-12-08", {});
    assert.deepEqual(priv, []);
});

test("parseDreamMemoryCandidate respects private/rejected and scores refuted higher than lesson", () => {
    const refuted = parseDreamMemoryCandidate("Agent Deck/记忆/x.md", "---\nid: m1\nkind: lesson\nverdict: refuted\ncreatedAt: 2026-12-08\n---\n原以为 X", { memoryStart: "2026-11-25", endDate: "2026-12-08" });
    assert.equal(refuted.tier, "P0");
    assert.equal(refuted.score, 100);

    const rejected = parseDreamMemoryCandidate("Agent Deck/记忆/r.md", "---\nstatus: rejected\nkind: lesson\n---\nno", {});
    assert.equal(rejected, null);

    const lesson = parseDreamMemoryCandidate("Agent Deck/记忆/l.md", "---\nid: m2\nkind: lesson\nproject: card-walk\ncreatedAt: 2026-12-08\n---\n分层清晰", { memoryStart: "2026-11-25", endDate: "2026-12-08" });
    assert.equal(lesson.tier, "P2");
    assert.equal(lesson.score, 35);

    for (const opsText of ["避免硬编码路径", "插件发版前的六步检查清单", "窗口不可共享的绕法"]) {
        const dropped = parseDreamMemoryCandidate("Agent Deck/记忆/ops.md", `---\nid: m3\nkind: lesson\ncreatedAt: 2026-12-08\n---\n${opsText}`, { memoryStart: "2026-11-25", endDate: "2026-12-08" });
        assert.equal(dropped, null, opsText);
    }
    const refutedTech = parseDreamMemoryCandidate("Agent Deck/记忆/r2.md", "---\nid: m4\nkind: lesson\nverdict: refuted\ncreatedAt: 2026-12-08\n---\n原以为 foo.js 有硬编码路径", { memoryStart: "2026-11-25", endDate: "2026-12-08" });
    assert.equal(refutedTech.tier, "P0");
    assert.equal(refutedTech.score, 100);
});

test("classifyQuestion strips task clauses and extracts only the cognitive question", () => {
    const q1 = classifyQuestion("防饥饿是什么意思？另外界面太丑了，优化一下");
    assert.equal(q1.text, "防饥饿是什么意思？");
    assert.equal(q1.queryHint, "防饥饿");

    for (const mode of ["transcript", "journal"]) {
        const q2 = classifyQuestion("narrow pr是什么意思？审查一下", { mode });
        assert.equal(q2.text, "narrow pr是什么意思？");
        assert.equal(q2.queryHint, "narrow pr");
    }

    const q3 = classifyQuestion("好，就按照你说得来改。另外教我一下什么叫作「古德哈特定律」（这一条触发某个 skill 了吗）");
    assert.equal(q3.text, "什么叫作「古德哈特定律」");
    assert.equal(q3.queryHint, "古德哈特定律");

    const q4 = classifyQuestion("好的，部署上线吧。你说的这个限流是什么？");
    assert.equal(q4.text, "你说的这个限流是什么？");
    assert.equal(q4.queryHint, "限流");

    const q5 = classifyQuestion("好的，先把改动合并了，另外写时复制是什么？");
    assert.equal(q5.text, "写时复制是什么？");

    const q6 = classifyQuestion("「按条共享记忆」是什么");
    assert.equal(q6.queryHint, "按条共享记忆");

    const q7 = classifyQuestion("「把知识写进大脑的权重」这算是预训练？", { isBtw: true });
    assert.equal(q7.score, 60 + BTW_WEIGHT_BONUS);
    assert.ok(q7.reasons.includes("hypothesis"));

    const multilineMixed = classifyQuestion("先把样式修一下\n\n顺便问下，什么是背压？");
    assert.equal(multilineMixed.text, "什么是背压？");
    assert.equal(multilineMixed.queryHint, "背压");

    const multi = classifyQuestion("什么是幂等性？它和重试机制有什么区别？");
    assert.equal(multi.text, "什么是幂等性？它和重试机制有什么区别？");

    for (const termQ of ["zero-copy是什么？", "trade-off怎么理解？", "WeakMap是什么？", "macOS的沙盒机制是什么？", "原型链是什么"]) {
        assert.ok(classifyQuestion(termQ), termQ);
    }
});

test("classifyQuestion rejects article/draft review tasks, pasted quotes, and engineering-detail Q&A", () => {
    const cases = [
        ["你来看下以下这篇文章，是一个用来发视频的稿子，给出你的看法。然后走review-skill给出看法 - 讲的对于AI输出怎么处理。 - 1. 碎片回收：比如对于这项目而言最重要的五个概念是什么，有哪些术语。", {}],
        ["这样吧，这个话题太大了，做口播视频的话撑不住。\n1. 它的作用域是什么？\n2. 前置条件是什么？", {}],
        ["不如我们从更底层的角度来说一下：为什么需要精准表达？我来跟你讲一讲。", { mode: "journal" }],
        ["把design.md里无关的细节删了。另外\n「顺手观察到的小细节：lint-arch是什么 因 CONCEPT_HINT_RE 限制...", {}],
        ["为什么是CLAUDE.md？不应该是AGENTS.md么", {}],
        ["「某客户端仍未开启 continueInApp」是什么意思，不支持吗？", {}],
        ["「因系统 hook 误报 Plan mode 被拦截」是什么？", {}],
        ["lint-arch、pitfall-to-lint是什么", {}],
        ["经过这一大轮改动和审查之后，这个项目变得怎么样了呢？因为我不知道它到底干了些什么", {}],
        ["做到一半想换工具接着做，具体要怎么交接？结合现在的实现讲讲，哪些已经能用，最少还要补什么。", {}],
        ["我没看 https://example.com/spec，给我讲讲", {}],
        ["这人想要的是不是就是重新委派还是什么意思", {}],
        ["这个表情包是什么意思", {}],
        ["我电脑上这个插件是什么项目提供的？", {}],
        ["你来看下以下这篇文章：\n\n- 讲AI输出怎么处理\n- 比如最重要的五个概念是什么，有哪些术语？", {}],
        ["「精准表达在以前作用很大。\n\n以前大是什么时候呢？就是 23 年那会儿。」这段话有事实错误吗", {}],
        ["更新一下文档：https\\://example.com/spec 为什么用 Markdown", {}],
        ["所以我的电脑里现在有这个软件了对吧？", {}],
        ["quick-panel-modal 这是什么功能，在哪里", {}],
    ];
    for (const [prompt, opts] of cases) {
        assert.equal(classifyQuestion(prompt, opts), null, prompt);
    }
});

test("rankAndDedupeCandidates enforces ordering, merges duplicates preserving isBtw, filters dismissed/pending, and detects existing cards", () => {
    const raw = [
        { key: "dream1", tier: "P2", baseScore: 35, score: 35, isBtw: false, source: "dream", reasons: ["dream"], projects: [], date: "2026-12-08", query: "A", text: "Dream 规律" },
        { key: "norm1", tier: "P0", baseScore: 80, score: 80, isBtw: false, source: "transcript:claude", reasons: ["concept"], projects: [], date: "2026-12-08", query: "幂等性", text: "幂等性是什么概念？" },
        { key: "btw1", tier: "P0", baseScore: 80, score: 95, isBtw: true, source: "transcript:antigravity", reasons: ["btw", "concept"], projects: [], date: "2026-12-08", query: "WeakMap", text: "WeakMap 是什么机制？" },
        { key: "btwDup", tier: "P0", baseScore: 80, score: 80, isBtw: false, source: "journal:question", reasons: ["concept"], projects: ["card-walk"], date: "2026-12-07", query: "WeakMap", text: "WeakMap 是什么机制" },
        { key: "dis1", tier: "P0", baseScore: 80, score: 95, isBtw: true, source: "transcript:codex", reasons: ["btw"], projects: [], date: "2026-12-08", query: "X", text: "已经放过的" },
        { key: "pen1", tier: "P0", baseScore: 80, score: 95, isBtw: true, source: "transcript:codex", reasons: ["btw"], projects: [], date: "2026-12-08", query: "Y", text: "已经在候诊室的" },
    ];
    const res = rankAndDedupeCandidates(raw, {
        dismissedKeys: new Set(["dis1"]),
        pendingKeys: new Set(["pen1"]),
        existingCards: [{ file: { path: "Concepts/幂等.md" }, line: 3, text: "- 幂等性是指..." }],
    });
    assert.equal(res.stats.skippedDismissed, 1);
    assert.equal(res.stats.skippedPending, 1);
    assert.equal(res.candidates.length, 3);
    assert.equal(res.candidates[0].key, "btw1");
    assert.equal(res.candidates[0].isBtw, true);
    assert.equal(res.candidates[0].seen, 2);
    assert.equal(res.candidates[1].key, "norm1");
    assert.equal(res.candidates[1].hasCard, true);
    assert.equal(res.candidates[1].existingCardRef, "Concepts/幂等.md#L4");
});

test("buildTemplateDraft, normalizeLlmDraft, and parseSrcRef maintain Cognitive Delta markdown contract", () => {
    const cand = {
        key: "k1", src: "dsh:sess-1#R2", seen: 1, isBtw: true, projects: ["card-walk"],
        query: "GainNode", text: "为什么不能绕过 GainNode？", answer: "会直接以 0 dBFS 输出导致爆音。",
        suggestedType: "#ct/correction",
    };
    const qa = buildTemplateDraft(cand, { coolIso: "2026-12-09", style: "card", reasonLabel: "/btw 旁问" });
    assert.ok(qa.includes("#ct/correction #card <!-- cw:src=dsh:sess-1#R2;cool=2026-12-09;reason=/btw 旁问;key=k1 -->"));
    assert.ok(qa.indexOf("#ct/correction") < qa.indexOf("#card"));

    const fixed = normalizeLlmDraft("```markdown\n- [[WebAudio]] 问题 #card #ct/contrast\n  - 答案\n```", cand, { coolIso: "2026-12-09" });
    assert.ok(fixed.startsWith("- [[WebAudio]] 问题 #ct/contrast #card <!-- cw:"));

    const bare = normalizeLlmDraft("无列表前缀 #card #ct/term ^blk1\n  - 解释", cand, { coolIso: "2026-12-09" });
    assert.ok(bare.startsWith("- 无列表前缀 #ct/term #card <!-- cw:"));
    assert.ok(bare.split("\n")[0].endsWith(" ^blk1"));

    const ref = parseSrcRef("dsh:sess-1#R2");
    assert.deepEqual(ref, { kind: "session", client: "dsh", sid: "sess-1", loc: "R2", raw: "dsh:sess-1#R2" });

    // Wikilink hygiene: preserve existing [[link]], promote clean conceptHint, avoid phantom sentence links
    const hasLinkDraft = buildTemplateDraft({
        key: "k2", src: "日记/2026-12-09.md#L1", text: "[[Redis]] 为什么用 HSETNX 而不是 SETNX？",
        query: "Redis 为什么用 HSETNX", answer: "原子防覆写", suggestedType: "#ct/contrast",
    });
    assert.match(hasLinkDraft, /^- \[\[Redis\]\] 为什么用 HSETNX/);
    assert.equal((hasLinkDraft.match(/\[\[/g) || []).length, 1);

    const hintDraft = buildTemplateDraft({
        key: "k3", src: "日记/2026-12-09.md#L2", text: "什么是幂等性？",
        conceptHint: "幂等性", query: "幂等性", answer: "多次执行与单次一致", suggestedType: "#ct/term",
    });
    assert.match(hintDraft, /^- \[\[幂等性\]\] 什么是幂等性？/);

    const clauseDraft = buildTemplateDraft({
        key: "k4", src: "日记/2026-12-09.md#L3", text: "为什么重试机制在大流量下会引发雪崩效应？",
        conceptHint: "", query: "为什么重试机制在大流量下会引发雪崩效应", answer: "放大上游请求负载", suggestedType: "#ct/contrast",
    });
    assert.match(clauseDraft, /^- 为什么重试机制在大流量下会引发雪崩效应？ #ct\/contrast #card/);
});

test("extractJournalCandidates skips agent-deck 💡 旁问 lines while preserving handwritten 💡 ideas", () => {
    const md = [
        "- DOING 手动绑定任务",
        "\t- 🔗 [Claude：主会话](claude://resume?session=s1)",
        "\t- 💡 旁问：什么是幂等性？ → 多次执行结果一致 <!-- ad-btw:abc1234567:deadbeef -->",
        "\t- 💡 Side Q: What is zero-copy?",
        "- 💡 什么是幂等性？",
    ].join("\n");
    const cands = extractJournalCandidates("日记/2026_12_09.md", md, "2026-12-09", {
        startDate: "2026-12-09",
        endDate: "2026-12-09",
    });
    assert.equal(cands.length, 1);
    assert.equal(cands[0].text, "💡 什么是幂等性？");
    assert.equal(cands[0].src, "日记/2026_12_09.md#L5");
});

test("extractJournalCandidates captures indented answers, enforces block-level privateRe, and supports promotedKeys & conceptHint", () => {
    const md = [
        "- 什么是幂等性？",
        "  - 多次执行与单次效果一致",
        "  - 💡 旁问：流水账不该混进来",
        "  - ❓ 子项显式标记应单独切分",
        "    - ✍️ 答：由下一题自己吸收",
        "- [[私密日记]] 为什么会焦虑？",
        "",
        "  - 这是私密子项，跨空行也要跳过",
        "- 为什么要用 WeakMap？",
        "  - 提到 [[私密日记]] 的回答整块跳过",
        "- 什么是写时复制？",
        "  - 只有需要写入时才真正复制内存页",
    ].join("\n");
    const cands = extractJournalCandidates("日记/2026_12_09.md", md, "2026-12-09", {
        startDate: "2026-12-09",
        endDate: "2026-12-09",
        privateRe: /\[\[(?:[^\]|]*\/)?(?:私密日记)(?:[|#\]])/,
    });
    assert.equal(cands.length, 3);
    assert.equal(cands[0].source, "journal:question");
    assert.equal(cands[0].answer, "多次执行与单次效果一致");
    assert.equal(cands[1].source, "journal:marker");
    assert.equal(cands[1].answer, "✍️ 答：由下一题自己吸收");
    assert.equal(cands[2].text, "什么是写时复制？");
    assert.equal(cands[2].answer, "只有需要写入时才真正复制内存页");

    assert.equal(classifyQuestion("什么是幂等性？").conceptHint, "幂等性");
    assert.equal(classifyQuestion("为什么需要重试？").conceptHint, "");

    const dedup = rankAndDedupeCandidates(cands, { promotedKeys: new Set([cands[0].key]) });
    assert.equal(dedup.stats.skippedPromoted, 1);
    assert.equal(dedup.candidates.some((c) => c.key === cands[0].key), false);
});

test("parseDreamMemoryCandidate extracts multi-line answer body and extractJournalCandidates markerOnly harvests Agent Deck done markers", () => {
    const dream = parseDreamMemoryCandidate(
        "Agent Deck/记忆/refuted-put.md",
        [
            "---",
            "id: mem-put",
            "kind: lesson",
            "verdict: refuted",
            "project: api-core",
            "createdAt: 2026-12-08",
            "---",
            "原以为 PUT 支持缺省字段局部更新",
            "## 证据",
            "- 实际 RFC 规定 PUT 是目标资源完整替换，漏传字段会被置空",
            "- 局部更新应使用 PATCH 并明确 null 语义",
        ].join("\n"),
        { memoryStart: "2026-11-25", endDate: "2026-12-08" },
    );
    assert.ok(dream);
    assert.equal(dream.tier, "P0");
    assert.equal(dream.text, "原以为 PUT 支持缺省字段局部更新");
    assert.match(dream.answer, /PUT 是目标资源完整替换/);
    assert.match(dream.answer, /局部更新应使用 PATCH/);
    assert.doesNotMatch(dream.answer, /## 证据/);

    const privDream = parseDreamMemoryCandidate(
        "Agent Deck/记忆/priv.md",
        "---\nid: m-p\nkind: lesson\nverdict: refuted\ncreatedAt: 2026-12-08\n---\n原以为 [[私密日记]] 不会同步\n- 实际会",
        { memoryStart: "2026-11-25", endDate: "2026-12-08", privateRe: /\[\[私密日记\]\]/ },
    );
    assert.equal(privDream, null);

    const doneMd = [
        "# 已完成任务",
        "## 2026-12-01",
        "- Pin: 过期窗口手标不应在 1d 扫入",
        "## 2026-12-08",
        "- DONE 🤖 10:00-10:20 **card-walk -> 普通任务为什么不该在 markerOnly 被扫入？**",
        "- 📌 Web Audio GainNode 必须先 setValueAtTime 再 exponentialRamp",
        "  - 否则从 0 指数爬升会抛异常或爆音",
        "- 术语更正：HSETNX = 仅在哈希字段不存在时写入",
    ].join("\n");
    const doneCands = extractJournalCandidates("Agent Deck/done/已完成任务.md", doneMd, "2026-12-08", {
        startDate: "2026-12-08",
        endDate: "2026-12-08",
        markerOnly: true,
    });
    assert.equal(doneCands.length, 2);
    assert.equal(doneCands[0].source, "deck:done");
    assert.equal(doneCands[0].suggestedType, "#ct/check");
    assert.match(doneCands[0].text, /Web Audio GainNode/);
    assert.match(doneCands[0].answer, /从 0 指数爬升/);
    assert.equal(doneCands[1].source, "deck:done");
    assert.equal(doneCands[1].suggestedType, "#ct/correction");
});
