import { requestUrl } from "obsidian";
import { TUTOR_TIMEOUT_MS } from "./constants.js";
import { trimSlash, withTimeout } from "./utils.js";

export const TUTOR_ENGINES = ["auto", "agent-deck", "builtin"];
export const TUTOR_PROVIDERS = ["openai", "anthropic", "gemini"];

export const TUTOR_DEFAULTS = {
    openai: { url: "https://api.openai.com/v1/chat/completions", model: "gpt-4o-mini" },
    anthropic: { url: "https://api.anthropic.com/v1/messages", model: "claude-sonnet-4-20250514" },
    gemini: { url: "https://generativelanguage.googleapis.com/v1beta", model: "gemini-2.5-flash" },
};

export const normalizeTutorProvider = (v) => (TUTOR_PROVIDERS.includes(v) ? v : "openai");
export const normalizeTutorEngine = (v) => (TUTOR_ENGINES.includes(v) ? v : "auto");

export function resolveTutorEngine(setting, hasAgentDeck) {
    if (!hasAgentDeck) return "builtin";
    return normalizeTutorEngine(setting) === "builtin" ? "builtin" : "agent-deck";
}

export const isLocalEndpoint = (url) =>
    /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(?::\d+)?(?:\/|$)/i.test(String(url || "").trim());

export function hasTutorCredentials(s) {
    const p = normalizeTutorProvider(s?.tutorProvider);
    return !!(String(s?.tutorApiKey || "").trim() || (p === "openai" && isLocalEndpoint(s?.tutorBaseUrl)));
}

export function normalizeProviderUrl(provider, rawUrl, model) {
    const p = normalizeTutorProvider(provider);
    const u = trimSlash(String(rawUrl || "").trim());
    if (p === "openai") {
        if (!u) return TUTOR_DEFAULTS.openai.url;
        return /\/chat\/completions$/i.test(u) ? u : `${u}/chat/completions`;
    }
    if (p === "anthropic") {
        if (!u) return TUTOR_DEFAULTS.anthropic.url;
        if (/\/messages$/i.test(u)) return u;
        return /\/v1$/i.test(u) ? `${u}/messages` : `${u}/v1/messages`;
    }
    const base = u || TUTOR_DEFAULTS.gemini.url;
    if (base.includes(":generateContent")) return base;
    return `${base}/models/${encodeURIComponent(model || TUTOR_DEFAULTS.gemini.model)}:generateContent`;
}

export function buildTutorSystemPrompt({ langCode, revealed, cardMdText, pathLoc, typeLabel, lapses, leechThreshold }) {
    const zh = langCode === "zh";
    const leechLine = leechThreshold > 0 && Number(lapses) >= leechThreshold
        ? (zh ? `\n- 遗忘次数：${lapses} 次（水蛭卡）` : `\n- Lapses: ${lapses} (leech)`)
        : "";
    if (zh) {
        const stateRule = revealed
            ? "用户已揭开答案，仍觉得没真懂。请针对核心机制、适用边界或反直觉坑点，先让用户用自己的话解释一遍，再逐层追问薄弱处。"
            : "用户尚未揭开答案且卡壳了。严禁直接剧透答案、选项或 `==...==` / `{{c1::...}}` 挖空里的词；只能用前置提示或类比引导用户自己推理出来。";
        return [
            "你是 Socratic Tutor（苏格拉底式导师），围绕下方正在复习的卡片做精准、克制的引导式追问：",
            "1. 每次只问 1 个简短问题，问题末尾立刻停住；不要一口气长篇大论，不要在问题后面附带提示或答案，也不要客套夸奖。",
            `2. ${stateRule}`,
            "3. 当用户答偏时，用更小的反例或窄问题暴露矛盾；连续卡壳 2-3 次或用户明确说「直接告诉我」时，先用 2-4 句话点破，再换个角度考一次。",
            "4. 仅在发现卡片本身表述不清或太碎导致卡壳时，最后顺手给 1 条更清晰的改写建议（问答卡注意 `#ct/*` 写在 `#card` 前）或建议删卡。",
            "",
            `- 卡型：${typeLabel || "卡片"}`,
            `- 来源：${pathLoc || "笔记"}${leechLine}`,
            "- 卡片内容：",
            cardMdText || "",
        ].join("\n");
    }
    const stateRule = revealed
        ? "The user has revealed the answer and wants deeper clarity. Probe the underlying mechanism, boundary conditions, or edge cases by asking them to explain it in their own words first."
        : "The user has NOT revealed the card yet and is stuck. NEVER spoil the answer or reveal text inside `==...==` / `{{c1::...}}`; give only minimal analogies or leading questions so they can derive it.";
    return [
        "You are a concise Socratic Tutor helping the user dive into the flashcard below:",
        "1. Ask ONE short probing question at a time and stop right after it; do not lecture, append hints after the question, or flatter.",
        `2. ${stateRule}`,
        "3. When the user is off-track, expose the flaw with a narrower follow-up or counterexample. Only explain directly in 2-4 sentences after 2-3 failed tries or if they say “just tell me”, then re-test from another angle.",
        "4. Only if a real gap stems from a poorly phrased card, propose 1 sharper rewrite (keeping `#ct/*` before `#card` for Q&A) or suggest dropping it.",
        "",
        `- Type: ${typeLabel || "Card"}`,
        `- Source: ${pathLoc || "Note"}${leechLine}`,
        "- Card:",
        cardMdText || "",
    ].join("\n");
}

export function buildTutorRequest(settings, system, messages) {
    const prov = normalizeTutorProvider(settings?.tutorProvider);
    const key = String(settings?.tutorApiKey || "").trim();
    const model = String(settings?.tutorModel || "").trim() || TUTOR_DEFAULTS[prov].model;
    const url = normalizeProviderUrl(prov, settings?.tutorBaseUrl, model);
    const headers = {};
    let body;
    if (prov === "anthropic") {
        if (key) headers["x-api-key"] = key;
        headers["anthropic-version"] = "2023-06-01";
        body = { model, max_tokens: 1024, system, messages: messages.map((m) => ({ role: m.role, content: m.content })) };
    } else if (prov === "gemini") {
        if (key) headers["x-goog-api-key"] = key;
        body = {
            systemInstruction: { parts: [{ text: system }] },
            contents: messages.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })),
        };
    } else {
        if (key) headers.Authorization = `Bearer ${key}`;
        body = { model, messages: [{ role: "system", content: system }, ...messages.map((m) => ({ role: m.role, content: m.content }))] };
    }
    return { url, method: "POST", contentType: "application/json", headers, body: JSON.stringify(body), throw: false };
}

export function parseTutorResponse(provider, status, json, text = "") {
    if (status < 200 || status >= 300) {
        const errMsg = json?.error?.message || json?.message || (typeof json?.error === "string" ? json.error : "") || String(text || "").slice(0, 160) || `HTTP ${status}`;
        throw new Error(errMsg);
    }
    const prov = normalizeTutorProvider(provider);
    let reply;
    if (prov === "anthropic") {
        reply = (json?.content || []).filter((b) => b?.type === "text" && b.text).map((b) => b.text).join("\n");
    } else if (prov === "gemini") {
        reply = (json?.candidates?.[0]?.content?.parts || []).map((p) => p?.text || "").join("\n");
    } else {
        const c = json?.choices?.[0]?.message?.content;
        reply = typeof c === "string" ? c : Array.isArray(c) ? c.map((b) => b?.text || "").join("\n") : "";
    }
    const trimmed = reply.trim();
    if (!trimmed) throw new Error("Empty response");
    return trimmed;
}

export async function callTutorLlm(settings, system, messages) {
    const req = buildTutorRequest(settings, system, messages);
    const r = await withTimeout(requestUrl(req), TUTOR_TIMEOUT_MS, "timeout");
    let json = null;
    try { json = r.json; } catch { /* 非 JSON 错误响应 */ }
    return parseTutorResponse(settings?.tutorProvider, r.status ?? 200, json, String(r.text || ""));
}
