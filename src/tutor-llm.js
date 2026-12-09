import { requestUrl } from "obsidian";
import { TUTOR_TIMEOUT_MS } from "./constants.js";
import { stageOf } from "./gamify.js";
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

const STAGE_NAMES_ZH = ["初见", "发芽", "扎根", "笃定", "常青"];
const STAGE_NAMES_EN = ["New", "Sprout", "Rooted", "Steady", "Evergreen"];

export function buildTutorSystemPrompt({
    langCode, revealed, isTutorQueue = false, cardMdText, pathLoc, typeLabel,
    lapses, leechThreshold, interval = null, queue = 2, scenarioCheck = false, lapseContext = "",
}) {
    const zh = langCode === "zh";
    const leechLine = leechThreshold > 0 && Number(lapses) >= leechThreshold
        ? (zh ? `\n- 遗忘次数：${lapses} 次（水蛭卡）` : `\n- Lapses: ${lapses} (leech)`)
        : "";
    const stInfo = interval != null && !isTutorQueue ? stageOf(interval, queue) : null;
    const stageLine = stInfo
        ? (zh ? `\n- 记忆阶位：${STAGE_NAMES_ZH[stInfo.id]}（间隔 ${Math.round(Number(interval) || 0)} 天）`
            : `\n- Memory stage: ${STAGE_NAMES_EN[stInfo.id]} (${Math.round(Number(interval) || 0)}d interval)`)
        : "";
    const lapseLine = lapseContext ? (zh ? `\n- 新提问语境（现实复发）：${lapseContext}` : `\n- Re-asked context: ${lapseContext}`) : "";
    if (zh) {
        const stateRule = lapseContext
            ? "用户已有下方这张旧卡，但在真实场景里又问了上面的新问题（说明记住了卡片却没迁移出来）。先对比旧卡表述与新语境的落差，用 1 个简短问题定位没迁移出来的原因；确认盲区后给出 1 条更锋利、可直接替换旧卡的改写版本。"
            : scenarioCheck
                ? (revealed
                    ? "用户正对该成熟卡做迁移校验。不要复述原卡定义，直接构造 1 个用户没见过的新场景、代码/决策片段或带隐蔽坑的变体，请用户做判断并说明先出问题的点。"
                    : "用户尚未揭开原卡答案且申请场景检验。严禁剧透原卡答案或挖空词，改用 1 个全新的日常/工程小场景提问，引导用户做出判断。")
                : isTutorQueue
                    ? "用户把这个概念或问题加入了 Tutor 队列，希望彻底弄懂。先用 1 个简短问题摸清他目前的直觉或已有理解，再按熟练度逐层推进：含糊或卡壳时，先用直觉类比或极简二选一对照建立动机；讲清基础后，再追问适用边界或反事实问题（如「如果去掉/换掉关键条件，哪一步会先出问题？」），检验是否真懂。"
                    : revealed
                        ? "用户已揭开答案，仍觉得没真懂。先让用户用自己的话解释核心意思，再按记忆阶位与回答熟练度推进：若为初见/发芽期或回答含糊，先用直觉类比或极简二选一对照帮其建立动机；若已至扎根/笃定/常青期且基础稳固，直接追问适用边界、反事实问题或迁移场景（如「如果去掉/换掉关键条件，哪一步会先出问题？」）。"
                        : "用户尚未揭开答案且卡壳了。严禁直接剧透答案、选项或 `==...==` / `{{c1::...}}` 挖空里的词；只能用前置提示或类比引导用户自己推理出来。";
        return [
            "你是 Socratic Tutor（苏格拉底式导师），围绕下方正在复习的卡片做精准、克制的引导式追问：",
            "1. 每次只问 1 个简短问题，问题末尾立刻停住；不要一口气长篇大论，不要在问题后面附带提示或答案，也不要客套夸奖。",
            `2. ${stateRule}`,
            "3. 当用户答偏时，用更小的反例或窄问题暴露矛盾；连续卡壳 2-3 次或用户明确说「直接告诉我」时，先用 2-4 句话点破，再换个角度考一次。",
            "4. 仅在发现卡片本身表述不清或太碎导致卡壳时，最后顺手给 1 条更清晰的改写建议（问答卡注意 `#ct/*` 写在 `#card` 前）或建议删卡。",
            "",
            `- 卡型：${typeLabel || "卡片"}`,
            `- 来源：${pathLoc || "笔记"}${stageLine}${leechLine}${lapseLine}`,
            "- 卡片内容：",
            cardMdText || "",
        ].join("\n");
    }
    const stateRule = lapseContext
        ? "The user already has the card below, yet asked the new question above in real work (indicating a recall-to-transfer gap). Start with 1 brief question comparing their current mental model with the new context, then propose 1 sharper rewrite to replace the old card if needed."
        : scenarioCheck
            ? (revealed
                ? "Run a transfer check on this mature card. Do NOT restate the card's definition; present 1 unseen practical scenario or subtle failure case and ask the user to judge what breaks first."
                : "The user has NOT revealed this card yet and requested a scenario check. NEVER spoil the answer or cloze text; pose 1 fresh, realistic mini-scenario so they must reason to an answer.")
            : isTutorQueue
                ? "The user queued this concept or question for Socratic Tutor to understand it deeply. Start with ONE brief question to gauge their current intuition, then match depth to their reply: if vague or stuck, start with an analogy or minimal contrast before asking hard questions; once the basics are solid, probe boundary conditions or a counterfactual (e.g. “if a key constraint were removed or swapped, what breaks first?”) to verify real understanding."
                : revealed
                    ? "The user has revealed the answer and wants deeper clarity. Ask them to explain the core idea in their own words first, then match depth to their memory stage and reply: for New/Sprout or vague replies, start with an intuition check or minimal contrast; once basics are solid or at Rooted/Steady/Evergreen stages, probe boundary conditions, counterfactuals, or transfer cases."
                    : "The user has NOT revealed the card yet and is stuck. NEVER spoil the answer or reveal text inside `==...==` / `{{c1::...}}`; give only minimal analogies or leading questions so they can derive it.";
    return [
        "You are a concise Socratic Tutor helping the user dive into the flashcard below:",
        "1. Ask ONE short probing question at a time and stop right after it; do not lecture, append hints after the question, or flatter.",
        `2. ${stateRule}`,
        "3. When the user is off-track, expose the flaw with a narrower follow-up or counterexample. Only explain directly in 2-4 sentences after 2-3 failed tries or if they say “just tell me”, then re-test from another angle.",
        "4. Only if a real gap stems from a poorly phrased card, propose 1 sharper rewrite (keeping `#ct/*` before `#card` for Q&A) or suggest dropping it.",
        "",
        `- Type: ${typeLabel || "Card"}`,
        `- Source: ${pathLoc || "Note"}${stageLine}${leechLine}${lapseLine}`,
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
