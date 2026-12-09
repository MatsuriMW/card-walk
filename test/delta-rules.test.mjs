import test from "node:test";
import assert from "node:assert/strict";
import {
    BELIEF_UPDATE_RE,
    TASTE_CHECK_RE,
    buildBeliefTemplate,
    buildConsolidatePrompt,
    buildConsolidateTemplate,
    buildCustomRuleSet,
    classifyQuestion,
    countRecentEntries,
    deltaKey,
    extractJournalCandidates,
    extractPastedChatCandidates,
    findExistingCardMatch,
    indexExistingCards,
    parseCustomRules,
    parseMultiDraftReply,
    rankAndDedupeCandidates,
    redactText,
    splitBeliefArrow,
} from "../src/delta.js";

test("parseCustomRules parses literals, CJK/emoji, #ct/* tags, safe /regex/iu, and flags invalid patterns", () => {
    const raw = [
        "// comment line",
        "# hash comment",
        "#ct/check: 验收红线, 不要静默吞错",
        "⚡",
        "a", // single ASCII ignored
        "/\\bcache\\s+stampede\\b/ig", // g stripped safely
        "/[unclosed/", // invalid regex reported
        `/${"x".repeat(205)}/`, // >200 reported
    ].join("\n");
    const { rules, invalid } = parseCustomRules(raw, { allowTag: true });
    assert.equal(rules.length, 4);
    assert.equal(rules[0].typeTag, "#ct/check");
    assert.equal(rules[1].typeTag, "#ct/check");
    assert.equal(rules[2].lit, "⚡");
    assert.equal(rules[3].re.flags, "i");
    assert.equal(invalid.length, 2);
});

test("BELIEF_UPDATE_RE, TASTE_CHECK_RE, and custom triggers/ignore priority in classifyQuestion", () => {
    const customRules = buildCustomRuleSet("#ct/check: 竞态边界\n#ct/correction: /\\bstale\\s+closure\\b/i", "别存了\n/temp_debug/i");

    // Journal belief update without '?' up to 140 chars passes
    const b1 = classifyQuestion("原以为 HSETNX 和 SET 差不多，其实 HSETNX 只在不存在时写入，避免重发覆写。", { mode: "journal", customRules });
    assert.ok(b1);
    assert.equal(b1.tier, "P0");
    assert.equal(b1.suggestedType, "#ct/correction");
    assert.ok(b1.reasons.includes("belief"));
    assert.ok(BELIEF_UPDATE_RE.test(b1.text));

    // Taste check without '?' passes even with dev identifiers like innerHTML / createEl / useEffect
    const t1 = classifyQuestion("不要用 innerHTML 直接拼 DOM，以后一律用 createEl，避免 XSS。", { mode: "journal", customRules });
    assert.ok(t1);
    assert.equal(t1.suggestedType, "#ct/check");
    assert.ok(t1.reasons.includes("taste"));
    assert.ok(TASTE_CHECK_RE.test(t1.text));

    const b2 = classifyQuestion("原以为 useEffect cleanup 只在卸载时跑，实际每次重渲染前都会跑。", { mode: "journal", customRules });
    assert.ok(b2);
    assert.equal(b2.suggestedType, "#ct/correction");

    // Custom trigger overrides task/period guards and assigns #ct/* tag
    const c1 = classifyQuestion("把这里的竞态边界再补一条检查说明。", { mode: "journal", customRules });
    assert.ok(c1);
    assert.equal(c1.tier, "P0");
    assert.equal(c1.suggestedType, "#ct/check");
    assert.ok(c1.reasons.includes("custom"));

    // Custom ignore overrides triggers and /btw
    assert.equal(classifyQuestion("/btw 竞态边界 temp_debug 先看看", { mode: "transcript", isBtw: true, customRules }), null);
    assert.equal(classifyQuestion("别存了 竞态边界是什么？", { mode: "journal", customRules }), null);

    // Journal extraction forwards customRules to nested items
    const jCands = extractJournalCandidates("日记/2026_12_09.md", [
        "- React hooks 里经常踩 stale closure。",
        "- 别存了：什么是背压？",
    ].join("\n"), "2026-12-09", { startDate: "2026-12-01", endDate: "2026-12-09", customRules });
    assert.equal(jCands.length, 1);
    assert.equal(jCands[0].suggestedType, "#ct/correction");
});

test("findExistingCardMatch avoids short ASCII false positives and catches token overlap", () => {
    const indexed = indexExistingCards([
        { file: { path: "CSS.md" }, line: 4, text: "- Flex child `width` collapses without `min-width: 0`" },
        { file: { path: "FSRS.md" }, line: 9, text: "- FSRS short-term stability decay clamp prevents drop on Hard/Good" },
    ]);
    // "id" must NOT falsely match "width"
    assert.equal(findExistingCardMatch({ query: "id", text: "What is id?" }, null, indexed), null);
    // Word-boundary ASCII "width" DOES match
    const wHit = findExistingCardMatch({ query: "width", text: "CSS width behavior" }, null, indexed);
    assert.equal(wHit.ref, "CSS.md#L5");
    assert.equal(wHit.matchKind, "query");
    // Generic CJK query skipped, token overlap still finds phrasing variant
    const { candidates } = rankAndDedupeCandidates([
        { key: "k1", tier: "P0", baseScore: 80, score: 80, isBtw: false, source: "paste", reasons: ["concept"], query: "原理", text: "为什么 FSRS short-term stability clamp 会限制 decay？" },
    ], { existingCards: indexed.map((x) => x.card) });
    assert.equal(candidates[0].hasCard, true);
    assert.equal(candidates[0].existingCardRef, "FSRS.md#L10");
    assert.equal(candidates[0].existingCardMatch, "overlap");
});

test("extractPastedChatCandidates, belief templates, multi-draft parser, consolidation, and weekly counter", () => {
    const chat = [
        "User: 为什么 HSETNX 比 SET 安全？",
        "Assistant: 因为 HSETNX 只在字段缺失时写入。",
        "User: 好了吗？",
        "AI: 好了。",
    ].join("\n");
    const cands = extractPastedChatCandidates(chat, {
        todayIso: "2026-12-09", classifyFn: classifyQuestion, deltaKeyFn: deltaKey, redactFn: redactText,
    });
    assert.equal(cands.length, 1);
    assert.equal(cands[0].source, "paste");
    assert.equal(cands[0].src, "paste#T1");
    assert.match(cands[0].answer, /HSETNX 只在字段缺失时写入/);

    const arrow = splitBeliefArrow("SET 会保留新值 -> 实际可能把电脑已改状态覆盖回旧态");
    assert.ok(arrow);
    const bDraft = buildBeliefTemplate(arrow.before, arrow.after, { coolIso: "2026-12-09", langCode: "zh" });
    assert.match(bDraft, /#ct\/correction #card/);
    assert.match(bDraft, /实际：/);

    const multi = parseMultiDraftReply([
        "```markdown",
        "- 第一条反转 #card #ct/correction",
        "  - 结论",
        "- 第二条验收 ==关键边界== #ct/check",
        "```",
    ].join("\n"), { coolIso: "2026-12-09" });
    assert.equal(multi.length, 2);
    assert.match(multi[0], /#ct\/correction #card/);

    const cp = buildConsolidatePrompt(["- A #card", "- B #card"], { langCode: "zh", coolIso: "2026-12-10" });
    assert.match(cp, /2 张/);
    const ct = buildConsolidateTemplate(["- A #card", "- B #card"], { langCode: "zh" });
    assert.match(ct, /#ct\/check #card/);

    const promoRaw = "---\nprivate: true\n---\n- 2026-12-01 `k1`\n- 2026-12-04 `k2`\n- 2026-12-09 `k3`\n";
    assert.equal(countRecentEntries(promoRaw, "2026-12-03", "2026-12-09"), 2);
});
