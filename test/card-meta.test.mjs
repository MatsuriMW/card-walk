import test from "node:test";
import assert from "node:assert/strict";
import {
    detectCardType,
    diffIsoDays,
    formatTutorPrompt,
    isTutorQueueLine,
    parseCardTypes,
    parseCwMeta,
    parseSrcRef,
    setCwCool,
    shiftIsoDay,
    stripCognitiveMarks,
    stripCtTags,
    stripCwMeta,
} from "../src/card-meta.js";
import { isForeignText } from "../src/card-text.js";

test("parseCardTypes parses Chinese/ASCII colons and normalizes tags", () => {
    const rules = parseCardTypes("术语：#ct/term\n\n辨析: ct/Contrast\n纠错：#ct/correction\nbadline");
    assert.deepEqual(rules, [
        { name: "术语", tag: "#ct/term" },
        { name: "辨析", tag: "#ct/contrast" },
        { name: "纠错", tag: "#ct/correction" },
    ]);
});

test("detectCardType prioritizes own line over parent chain and follows rule order", () => {
    const rules = parseCardTypes("术语：#ct/term\n辨析：#ct/contrast\n纠错：#ct/correction");
    const lines = [
        "- 父块 #ct/term",
        "  - 子块 #ct/correction #ct/contrast #card",
        "  - 继承父块的子块 #card",
        "  - 普通子块",
    ];
    assert.deepEqual(detectCardType(lines, [1, 0], rules), { name: "辨析", tag: "#ct/contrast" });
    assert.deepEqual(detectCardType(lines, [2, 0], rules), { name: "术语", tag: "#ct/term" });
    assert.equal(detectCardType(lines, [3], rules), null);
});

test("parseCwMeta skips fenced code blocks, unescapes %3B, splits on first =, drops unknown keys", () => {
    const raw = [
        "```md",
        "<!-- cw:src=ignored.md#L1;key=fake -->",
        "```",
        "- 卡片 ==重点== #ct/correction <!-- cw:src=日记/2026_12_07.md#L5;cool=2026-12-08;reason=a=b%3Bc;extra=nope;key=k1 -->",
    ].join("\n");
    assert.deepEqual(parseCwMeta(raw), {
        src: "日记/2026_12_07.md#L5",
        cool: "2026-12-08",
        reason: "a=b;c",
        key: "k1",
    });
});

test("stripCwMeta, stripCtTags, stripCognitiveMarks preserve block IDs and fenced code", () => {
    const s1 = "- 问题 #ct/correction #card <!-- cw:src=a.md#L1;key=1 --> ^q-1";
    assert.equal(stripCwMeta(s1), "- 问题 #ct/correction #card ^q-1");
    assert.equal(stripCognitiveMarks(s1), "- 问题 #card ^q-1");

    const s2 = "- 问题 #card ^q-2 <!-- cw:cool=2026-12-09 -->";
    assert.equal(stripCwMeta(s2), "- 问题 #card ^q-2");
    assert.equal(stripCtTags("- 词 #ct/term\n```\n#ct/term <!-- cw:key=x -->\n```"), "- 词\n```\n#ct/term <!-- cw:key=x -->\n```");
});

test("isForeignText returns false for short Chinese card with #ct/* and long ASCII cw meta", () => {
    const text = "- [[JS]] 测试 ==closure== 词法作用域 #ct/correction <!-- cw:src=very long ascii english filename.md#L12;reason=long english explanation words here;key=abc -->";
    assert.equal(isForeignText(text, true), false);
});

test("isTutorQueueLine, parseSrcRef, date helpers, setCwCool, and formatTutorPrompt work cleanly", () => {
    assert.equal(isTutorQueueLine("  - [ ] 追问原型链 #ct/tutor <!-- cw:key=1 -->"), true);
    assert.equal(isTutorQueueLine("  - [x] 已完成 #ct/tutor"), false);

    assert.deepEqual(parseSrcRef("agy:sess-1#S12"), { kind: "session", client: "agy", sid: "sess-1", loc: "S12", raw: "agy:sess-1#S12" });
    assert.deepEqual(parseSrcRef("日记/2026_12_07.md#^b-1"), { kind: "vault", path: "日记/2026_12_07.md", blockId: "b-1", line: null, raw: "日记/2026_12_07.md#^b-1" });
    assert.deepEqual(parseSrcRef("日记/2026_12_07.md#L15"), { kind: "vault", path: "日记/2026_12_07.md", blockId: null, line: 14, raw: "日记/2026_12_07.md#L15" });

    assert.equal(shiftIsoDay("2026-12-31", 1), "2027-01-01");
    assert.equal(diffIsoDays("2026-11-23", "2026-12-08"), 15);
    assert.equal(setCwCool("- test ^b1", "2026-12-09"), "- test <!-- cw:cool=2026-12-09 --> ^b1");
    assert.equal(setCwCool("- test <!-- cw:src=a.md;cool=2026-12-08 -->", "2026-12-09"), "- test <!-- cw:src=a.md;cool=2026-12-09 -->");

    assert.equal(
        formatTutorPrompt("T:{typeOrTutor}|C:{contextOrSrc}|B:{text}|R:{reason}", { typeOrTutor: "纠错", contextOrSrc: "", text: "内容", reason: "触发" }),
        "T:纠错|C:-|B:内容|R:触发",
    );
});

test("card-meta fast paths return plain legacy strings verbatim", () => {
    const plainLine = "- 普通卡片 #card";
    assert.deepEqual(parseCwMeta(plainLine), {});
    assert.equal(stripCwMeta(plainLine), plainLine);
    assert.equal(stripCtTags(plainLine), plainLine);
});
