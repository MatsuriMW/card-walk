import test from "node:test";
import assert from "node:assert/strict";
import { setRequestUrl } from "./helpers/obsidian-stub.mjs";
import {
    buildTutorRequest,
    buildTutorSystemPrompt,
    callTutorLlm,
    hasTutorCredentials,
    isLocalEndpoint,
    normalizeProviderUrl,
    parseTutorResponse,
    resolveTutorEngine,
} from "../src/tutor-llm.js";

test("resolveTutorEngine falls back to builtin without agent-deck and respects choice when present", () => {
    assert.equal(resolveTutorEngine("auto", false), "builtin");
    assert.equal(resolveTutorEngine("agent-deck", false), "builtin");
    assert.equal(resolveTutorEngine("builtin", false), "builtin");

    assert.equal(resolveTutorEngine("auto", true), "agent-deck");
    assert.equal(resolveTutorEngine("agent-deck", true), "agent-deck");
    assert.equal(resolveTutorEngine("builtin", true), "builtin");
    assert.equal(resolveTutorEngine("unknown", true), "agent-deck");
});

test("isLocalEndpoint and hasTutorCredentials support BYOK and keyless local Ollama", () => {
    assert.equal(isLocalEndpoint("http://127.0.0.1:11434/v1"), true);
    assert.equal(isLocalEndpoint("http://localhost:1234/v1"), true);
    assert.equal(isLocalEndpoint("https://api.openai.com/v1"), false);

    assert.equal(hasTutorCredentials({ tutorProvider: "openai", tutorApiKey: "", tutorBaseUrl: "" }), false);
    assert.equal(hasTutorCredentials({ tutorProvider: "openai", tutorApiKey: "sk-123", tutorBaseUrl: "" }), true);
    assert.equal(hasTutorCredentials({ tutorProvider: "openai", tutorApiKey: "", tutorBaseUrl: "http://127.0.0.1:11434/v1" }), true);
    assert.equal(hasTutorCredentials({ tutorProvider: "anthropic", tutorApiKey: "", tutorBaseUrl: "http://127.0.0.1:8080" }), false);
});

test("normalizeProviderUrl handles defaults and custom endpoints", () => {
    assert.equal(normalizeProviderUrl("openai", "", "gpt-4o-mini"), "https://api.openai.com/v1/chat/completions");
    assert.equal(normalizeProviderUrl("openai", "https://api.deepseek.com/v1/", ""), "https://api.deepseek.com/v1/chat/completions");
    assert.equal(normalizeProviderUrl("openai", "https://example.com/v1/chat/completions", ""), "https://example.com/v1/chat/completions");

    assert.equal(normalizeProviderUrl("anthropic", "", ""), "https://api.anthropic.com/v1/messages");
    assert.equal(normalizeProviderUrl("anthropic", "https://proxy.example/v1", ""), "https://proxy.example/v1/messages");
    assert.equal(normalizeProviderUrl("anthropic", "https://proxy.example", ""), "https://proxy.example/v1/messages");

    assert.equal(
        normalizeProviderUrl("gemini", "", "gemini-2.5-flash"),
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
    );
    assert.equal(
        normalizeProviderUrl("gemini", "https://gem.proxy/v1beta", "gemini-2.5-pro"),
        "https://gem.proxy/v1beta/models/gemini-2.5-pro:generateContent",
    );
});

test("buildTutorSystemPrompt switches spoiler guard by revealed state and locale", () => {
    const pre = buildTutorSystemPrompt({
        langCode: "zh",
        revealed: false,
        cardMdText: "- 什么是 ==幂等==？",
        pathLoc: "HTTP.md#L10",
        typeLabel: "辨析",
        lapses: 5,
        leechThreshold: 4,
    });
    assert.match(pre, /严禁直接剧透答案/);
    assert.doesNotMatch(pre, /反事实/);
    assert.match(pre, /5 次（水蛭卡）/);

    const postZh = buildTutorSystemPrompt({
        langCode: "zh",
        revealed: true,
        cardMdText: "- 为什么用 HSETNX？",
        pathLoc: "Redis.md#L2",
        typeLabel: "纠错",
        lapses: 1,
        leechThreshold: 4,
    });
    assert.match(postZh, /直觉类比/);
    assert.match(postZh, /反事实/);

    const post = buildTutorSystemPrompt({
        langCode: "en",
        revealed: true,
        cardMdText: "- Why HSETNX?",
        pathLoc: "Redis.md#L2",
        typeLabel: "Correction",
        lapses: 1,
        leechThreshold: 4,
    });
    assert.match(post, /minimal contrast/);
    assert.match(post, /counterfactual/);
    assert.doesNotMatch(post, /leech/);

    const qZh = buildTutorSystemPrompt({
        langCode: "zh",
        revealed: true,
        isTutorQueue: true,
        cardMdText: "为什么需要背压？",
        pathLoc: "日记/2026_12_08.md#L5",
        typeLabel: "Tutor 追问",
    });
    assert.match(qZh, /Tutor 队列/);
    assert.doesNotMatch(qZh, /已揭开答案/);

    const qEn = buildTutorSystemPrompt({
        langCode: "en",
        revealed: true,
        isTutorQueue: true,
        cardMdText: "Why backpressure?",
        pathLoc: "Journal.md#L5",
        typeLabel: "Tutor check",
    });
    assert.match(qEn, /queued this concept/);
    assert.doesNotMatch(qEn, /has revealed the answer/);

    // Stage-aware prompt + scenarioCheck (never leaks when hidden) + wild lapse
    const scPre = buildTutorSystemPrompt({
        langCode: "zh", revealed: false, interval: 45, scenarioCheck: true,
        cardMdText: "- ==幂等==的定义", pathLoc: "HTTP.md#L1",
    });
    assert.match(scPre, /扎根（间隔 45 天）/);
    assert.match(scPre, /严禁剧透原卡答案/);

    const scPost = buildTutorSystemPrompt({
        langCode: "en", revealed: true, interval: 200, scenarioCheck: true,
        cardMdText: "- Idempotent PUT vs PATCH", pathLoc: "HTTP.md#L1",
    });
    assert.match(scPost, /Evergreen \(200d interval\)/);
    assert.match(scPost, /unseen practical scenario/);

    const lapseP = buildTutorSystemPrompt({
        langCode: "zh", revealed: true, interval: 30, lapseContext: "生产里 PUT 漏传字段被清空了为什么？",
        cardMdText: "- PUT 是整体替换", pathLoc: "HTTP.md#L1",
    });
    assert.match(lapseP, /新提问语境（现实复发）/);
    assert.match(lapseP, /可直接替换旧卡/);
});

test("buildTutorRequest and parseTutorResponse support openai, anthropic, and gemini", async () => {
    const msgs = [{ role: "user", content: "hi" }, { role: "assistant", content: "why?" }];

    const oa = buildTutorRequest({ tutorProvider: "openai", tutorBaseUrl: "http://localhost:11434/v1", tutorModel: "llama3" }, "sys", msgs);
    assert.equal(oa.headers.Authorization, undefined);
    assert.equal(JSON.parse(oa.body).messages[0].role, "system");

    const an = buildTutorRequest({ tutorProvider: "anthropic", tutorApiKey: "ak-1" }, "sys", msgs);
    assert.equal(an.headers["x-api-key"], "ak-1");
    assert.equal(JSON.parse(an.body).system, "sys");

    const gm = buildTutorRequest({ tutorProvider: "gemini", tutorApiKey: "gk-1" }, "sys", msgs);
    assert.equal(gm.headers["x-goog-api-key"], "gk-1");
    assert.doesNotMatch(gm.url, /gk-1/);
    assert.equal(JSON.parse(gm.body).contents[1].role, "model");

    assert.equal(parseTutorResponse("openai", 200, { choices: [{ message: { content: " Q1? " } }] }), "Q1?");
    assert.equal(parseTutorResponse("anthropic", 200, { content: [{ type: "text", text: "A" }, { type: "text", text: "B" }] }), "A\nB");
    assert.equal(parseTutorResponse("gemini", 200, { candidates: [{ content: { parts: [{ text: "G1" }] } }] }), "G1");
    assert.throws(() => parseTutorResponse("openai", 401, { error: { message: "bad key" } }), /bad key/);

    setRequestUrl(async (req) => {
        assert.equal(req.method, "POST");
        return { status: 200, json: { choices: [{ message: { content: "What happens if PUT omits a field?" } }] }, text: "" };
    });
    const reply = await callTutorLlm({ tutorProvider: "openai", tutorApiKey: "sk-test" }, "sys", [{ role: "user", content: "start" }]);
    assert.equal(reply, "What happens if PUT omits a field?");
    setRequestUrl(null);
});
