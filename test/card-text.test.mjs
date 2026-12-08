import test from "node:test";
import assert from "node:assert/strict";
import {
    SELF_MARK,
    cardMd,
    cardText,
    clozeMask,
    clozeReveal,
    ctxMd,
    extractBlockId,
    extractClozeBlanks,
    isBlockIdLine,
    isForeignText,
    isReversedCard,
    listEnds,
    plain,
    stripBlockId,
    stripCardMarks,
    unCloze,
    clozeNumbers,
} from "../src/card-text.js";

test("block id helpers strip, detect, and extract cleanly", () => {
    assert.equal(isBlockIdLine("  ^q-abc123  "), true);
    assert.equal(isBlockIdLine("text ^q-abc123"), false);
    assert.equal(stripBlockId("- hello ^q-123"), "- hello");
    assert.equal(stripBlockId("^q-123"), "");
    assert.equal(extractBlockId("- item ^my-id-1"), "my-id-1");
    assert.equal(extractBlockId("^standalone"), "standalone");
    assert.equal(extractBlockId("no id here"), null);
});

test("cardText strips #card variants while preserving text", () => {
    assert.equal(cardText("- 什么是幂等 #card"), "- 什么是幂等");
    assert.equal(cardText("- 什么是幂等 #card-reverse"), "- 什么是幂等");
    assert.equal(cardText("- 什么是幂等 #card/reverse"), "- 什么是幂等");
    assert.equal(cardText("- 什么是幂等 #flashcard-reminder"), "- 什么是幂等");
});

test("plain strips markdown lists, block ids, links, and formatting", () => {
    assert.equal(plain("  - [[Concepts/HTTP|HTTP]] **幂等** ==语义== ^q-9"), "HTTP 幂等 语义");
    assert.equal(plain("1. [link](https://example.com) __bold__"), "link bold");
});

test("clozeMask, clozeReveal, unCloze, and extractClozeBlanks handle multi-cloze and hints", () => {
    const src = "{{c1::alpha::first}} :: {{c2::beta}} and {3:gamma}";
    assert.equal(clozeMask(src, null), "［⋯］ :: ［⋯］ and ［⋯］");
    assert.equal(clozeMask(src, 1), "［⋯］ :: beta and gamma");
    assert.equal(clozeMask(src, 2), "alpha :: ［⋯］ and gamma");
    assert.equal(clozeMask(src, 3), "alpha :: beta and ［⋯］");
    assert.equal(clozeMask("==one== and ==two==", 2), "one and ［⋯］");
    assert.equal(clozeReveal(`${src} plus ==delta==`), "==alpha== :: ==beta== and ==gamma== plus ==delta==");
    assert.equal(unCloze(`${src} plus ==delta==`), "alpha :: beta and gamma plus delta");
    assert.deepEqual(extractClozeBlanks(`${src} plus ==delta==`), ["alpha", "beta", "gamma", "delta"]);
});

test("isForeignText detects foreign clozes and respects link heuristics", () => {
    assert.equal(isForeignText("- ==ephemeral== 瞬时的", false), true);
    assert.equal(isForeignText("- 苹果的英文是 ==apple==", true), false);
    assert.equal(isForeignText("- An ==ephemeral== state disappears quickly", true), true);
    assert.equal(isForeignText("- 中文解释 ==中文词汇==", false), false);
});

test("stripCardMarks handles card and cloze blocks cleanly", () => {
    assert.equal(stripCardMarks("- 问题 #card\n  - ==答案==", "card"), "- 问题\n  - 答案");
    assert.equal(stripCardMarks("- 问题 #card/reverse\n  - 答案", "card"), "- 问题\n  - 答案");
    assert.equal(stripCardMarks("- 只是一句话 ==重点==", "cloze"), "- 只是一句话 重点");
    assert.equal(stripCardMarks("- 普通列表项", "card"), null);
    assert.equal(stripCardMarks("- 普通列表项", "cloze"), null);
});

test("listEnds keeps larger end line when unordered and ordered items share a start line", () => {
    const items = [
        { position: { start: { line: 0 }, end: { line: 6 } }, parent: -1 },
        { position: { start: { line: 0 }, end: { line: 2 } }, parent: -1 },
        { position: { start: { line: 3 }, end: { line: 6 } }, parent: 0 },
    ];
    const ends = listEnds(items);
    assert.equal(ends.get(0), 6);
    assert.equal(ends.get(3), 6);
});

test("cardMd and ctxMd normalize indentation and inject SELF_MARK", () => {
    assert.equal(cardMd("- 问题 #card\n  - 答案\n  ^q-1"), "- 问题\n  - 答案");
    assert.equal(cardMd("    - 问题 #card\n        - 答案\n        ^q-1"), "- 问题\n\t- 答案");
    const lines = ["- 父项", "  - 卡片 #card", "    - 答案", "  - 兄弟 ==高亮== ^q-2"];
    const out = ctxMd(lines, 0, 3, { line: 1, end: 2 }, "- 卡片\n\t- …");
    assert.equal(out, `- 父项\n  - 卡片${SELF_MARK}\n  \t- …\n  - 兄弟 ==高亮==`);
});

test("clozeNumbers and isReversedCard parse multi-cloze numbers and reverse card tags", () => {
    assert.deepEqual(clozeNumbers("==a== and {{c3::b}} and {2:c} and ==d=="), [1, 2, 3]);
    assert.equal(isReversedCard("- prompt #card-reverse"), true);
    assert.equal(isReversedCard("- prompt #card/reverse"), true);
    assert.equal(isReversedCard("- prompt #reversed"), true);
    assert.equal(isReversedCard("- prompt #card"), false);
});
