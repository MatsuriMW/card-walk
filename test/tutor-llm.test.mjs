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
    assert.match(pre, /5 次（水蛭卡）/);

    const post = buildTutorSystemPrompt({
        langCode: "en",
        revealed: true,
        cardMdText: "- Why HSETNX?",
        pathLoc: "Redis.md#L2",
        typeLabel: "Correction",
        lapses: 1,
        leechThreshold: 4,
    });
    assert.match(post, /has revealed the answer/);
    assert.doesNotMatch(post, /leech/);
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
