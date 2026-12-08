import test from "node:test";
import assert from "node:assert/strict";
import {
    escapeRe,
    fnv,
    isTerminalAnswer,
    omitId,
    parseHash,
    posNum,
    rng,
    shortErr,
    split,
    trimSlash,
    trimSlashes,
    weightedShuffle,
    withTimeout,
    withTrailingSlash,
} from "../src/utils.js";
import { parseSubjects } from "../src/subjects.js";
import { ago, initI18n, lang, t } from "../src/i18n.js";

test("string, slash, number, and object helpers behave deterministically", () => {
    assert.equal(fnv("card-walk"), fnv("card-walk"));
    assert.notEqual(fnv("a"), fnv("b"));
    assert.deepEqual(split("a, b，c\nd"), ["a", "b", "c", "d"]);
    assert.equal(escapeRe("a+b[0]?"), "a\\+b\\[0\\]\\?");
    assert.equal(trimSlash("foo/bar///"), "foo/bar");
    assert.equal(trimSlashes("/foo/bar/"), "foo/bar");
    assert.equal(withTrailingSlash("foo/bar"), "foo/bar/");
    assert.equal(withTrailingSlash("foo/bar/"), "foo/bar/");
    assert.equal(posNum("0.5", 0.1, 1), 0.5);
    assert.equal(posNum("0", 1, 1), 1);
    assert.equal(posNum("bad", 1, 2), 2);
    assert.equal(shortErr(new Error("x".repeat(120)), 20).length, 20);
    assert.deepEqual(omitId({ id: "1", cid: 2, ease: 3 }), { cid: 2, ease: 3 });
    assert.equal(isTerminalAnswer({ state: "applied" }), true);
    assert.equal(isTerminalAnswer({ state: "rejected" }), true);
    assert.equal(isTerminalAnswer({ state: "queued" }), false);
});

test("parseHash skips invalid JSON entries", () => {
    const out = parseHash(["a", "{\"x\":1}", "b", "{bad", "c", "{\"y\":2}"]);
    assert.deepEqual(out, { a: { x: 1 }, c: { y: 2 } });
});

test("rng and weightedShuffle are reproducible for a given seed", () => {
    const items = ["a", "b", "c", "d"];
    const r1 = weightedShuffle(items, rng("2026-12-07#0"), (x) => (x === "d" ? 5 : 1));
    const r2 = weightedShuffle(items, rng("2026-12-07#0"), (x) => (x === "d" ? 5 : 1));
    assert.deepEqual(r1, r2);
    assert.equal(new Set(r1).size, 4);
});

test("parseSubjects parses links and folders", () => {
    const subs = parseSubjects("工程：API, HTTP | Projects/API, Notes/\n无文件夹：Concept");
    assert.equal(subs.length, 2);
    assert.equal(subs[0].name, "工程");
    assert.equal(subs[0].links.has("api"), true);
    assert.equal(subs[0].links.has("http"), true);
    assert.deepEqual(subs[0].folders, ["Projects/API", "Notes"]);
    assert.deepEqual(subs[1].folders, []);
});

test("i18n interpolation and relative time buckets", () => {
    initI18n(() => "zh-CN");
    assert.equal(lang(), "zh");
    assert.equal(t("goal", { done: 3, goal: 20 }), "今天 3 / 20 张");
    assert.equal(ago(Date.now() - 2000), "刚刚");
    assert.equal(ago(Date.now() - 20_000), "20 秒前");
    initI18n(() => "en");
    assert.equal(lang(), "en");
    assert.equal(t("goal", { done: 3, goal: 20 }), "Today 3 / 20");
    assert.equal(ago(Date.now() - 2 * 3600_000), "2 h ago");
});

test("withTimeout resolves cleanly and rejects with custom message on timeout", async () => {
    const fast = await withTimeout(Promise.resolve("ok"), 10000, "too slow");
    assert.equal(fast, "ok");
    await assert.rejects(
        withTimeout(new Promise(() => {}), 15, "custom timeout"),
        /custom timeout/,
    );
});
