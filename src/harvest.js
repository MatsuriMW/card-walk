import { shiftIsoDay, stripCognitiveMarks } from "./card-meta.js";
import {
    buildAlphaProfile,
    buildConsolidatePrompt,
    buildCustomRuleSet,
    buildDeepDeltaPrompt,
    buildDeltaCardPrompt,
    buildTutorQueueLine,
    classifyQuestion,
    deltaKey,
    extractJournalCandidates,
    normalizeLlmDraft,
    parseDismissedKeys,
    parseDreamMemoryCandidate,
    parseMultiDraftReply,
    parsePendingKeys,
    rankAndDedupeCandidates,
    redactText,
} from "./delta.js";
import { allCards } from "./pool.js";
import { callTutorLlm } from "./tutor-llm.js";
import { trimSlashes, withTrailingSlash } from "./utils.js";
import { appendLine } from "./vault-edit.js";

const PULSE_TTL_MS = 5 * 60 * 1000;

export function invalidateDeltaPulse(plugin) {
    if (plugin) plugin._deltaPulse = null;
}

function markSelfWrite(plugin) {
    if (plugin) plugin._internalWriteAt = Date.now();
}

export function getAgentDeckPlugin(plugin) {
    return (!plugin?.mobile && plugin?.app?.plugins?.plugins?.["agent-deck"]) || null;
}

export function getAgentDeckQuestionsApi(plugin) {
    const ad = getAgentDeckPlugin(plugin);
    return typeof ad?.api?.getRecentQuestions === "function" ? ad.api.getRecentQuestions : null;
}

export async function enableDefaultInbox(plugin, langCode = "en") {
    const s = plugin.settings;
    if (!trimSlashes(s.inboxFolder || "")) s.inboxFolder = "Card Inbox";
    if (!String(s.cardTypes || "").trim()) {
        const zh = langCode === "zh";
        s.cardTypes = zh
            ? "术语：#ct/term\n辨析：#ct/contrast\n纠错：#ct/correction\n验收：#ct/check"
            : "Term: #ct/term\nContrast: #ct/contrast\nCorrection: #ct/correction\nCheck: #ct/check";
        s.typeBoost = zh
            ? { "术语": 0.5, "辨析": 1.2, "纠错": 1.8, "验收": 1.5 }
            : { Term: 0.5, Contrast: 1.2, Correction: 1.8, Check: 1.5 };
    }
    plugin.poolService.cache = null;
    invalidateDeltaPulse(plugin);
    await plugin.saveSettings?.();
    return trimSlashes(s.inboxFolder);
}

function dreamFolders(plugin) {
    const ad = getAgentDeckPlugin(plugin);
    const cfgDir = trimSlashes(ad?.settings?.dream?.dir || ad?.settings?.dream?.memoryDir || ad?.settings?.memoryDir || "");
    const cands = [cfgDir, "Agent Deck/记忆", "Agent Deck/memories"].filter(Boolean);
    return [...new Set(cands)];
}

function doneFolders(plugin) {
    const ad = getAgentDeckPlugin(plugin);
    const cfgDone = trimSlashes(ad?.settings?.doneDir || ad?.settings?.archiveDir || "");
    const doneFileDir = String(ad?.settings?.doneFile || "").includes("/")
        ? trimSlashes(String(ad.settings.doneFile).split("/").slice(0, -1).join("/"))
        : "";
    return [...new Set([cfgDone, doneFileDir, "Agent Deck/done"].filter(Boolean))];
}

export function classifyDeltaVaultEvent(plugin, filePath) {
    const fp = String(filePath || "");
    if (!fp.endsWith(".md")) return "";
    const inboxDir = trimSlashes(plugin?.settings?.inboxFolder || "");
    if (inboxDir && fp.startsWith(inboxDir + "/")) return "inbox";
    if (!inboxDir) return "";
    if (dreamFolders(plugin).some((d) => fp.startsWith(d + "/"))) return "source";
    if (doneFolders(plugin).some((d) => fp.startsWith(d + "/"))) return "source";
    const todayJournal = plugin?.tracker?.journalPath?.(Date.now());
    if (todayJournal && fp === todayJournal) return "source";
    return "";
}

export function parseBtwFeed(raw, { startDate = "", endDate = "" } = {}) {
    const m = /```json\r?\n([\s\S]*?)\r?\n```(?:\s*$)/m.exec(String(raw || ""));
    if (!m) return [];
    let rows;
    try { rows = JSON.parse(m[1]); } catch { return []; }
    if (!Array.isArray(rows)) return [];
    return rows.filter((r) => {
        if (!r || typeof r !== "object" || !String(r.ask || "").trim()) return false;
        const d = String(r.date || "");
        return !d || ((!startDate || d >= startDate) && (!endDate || d <= endDate));
    });
}

export const getCustomRuleSet = (settings) => buildCustomRuleSet(settings?.deltaCustomTriggers, settings?.deltaCustomIgnore);

function pushTranscriptQuestion(rawItems, r, endDate, fallbackPrefix = "agent", customRules = null) {
    const cls = classifyQuestion(r?.ask, { mode: "transcript", isBtw: !!r?.isBtw, isSideQuestion: !!r?.isSideQuestion, customRules });
    if (!cls) return;
    const src = String(r.src || `${r.client || r.agent || fallbackPrefix}:${r.sid || "s"}#R${r.round || 1}`);
    rawItems.push({
        key: deltaKey(`${r.client || r.agent}\n${r.sid}\n${r.round}\n${cls.text}`),
        tier: cls.tier, baseScore: cls.baseScore, score: cls.score, isBtw: cls.isBtw,
        btwOrigin: String(r.btwOrigin || ""), source: `transcript:${r.agent || r.client || fallbackPrefix}`,
        parentSid: String(r.parentSid || ""), parentTitle: String(r.parentTitle || ""),
        reasons: cls.reasons, projects: r.project ? [r.project] : [], seen: 1,
        src, date: r.date || endDate, conceptHint: cls.conceptHint, query: cls.queryHint,
        text: redactText(cls.text, 600), answer: redactText(r.said || "", 400),
        prevAsk: redactText(r.prevAsk || "", 120), suggestedType: cls.suggestedType,
    });
}

export async function harvestDelta(plugin, { days = 1, maxCandidates = 20, dreamQuota = 3 } = {}) {
    const vault = plugin.app.vault;
    const endDate = plugin.tracker.businessDay();
    const startDate = shiftIsoDay(endDate, -(Math.max(1, Number(days) || 1) - 1));
    const maxJournalDate = shiftIsoDay(endDate, 1);
    const memoryStart = shiftIsoDay(endDate, -(Math.max(days, 14) - 1));
    const inboxDir = trimSlashes(plugin.settings.inboxFolder || "");
    const ex = plugin.poolService.excludeList();
    const isEx = (fp) => ex.some((x) => fp === x || fp.startsWith(withTrailingSlash(x)));
    const priv = plugin.poolService.privateRe();

    const dismissedKeys = new Set(), promotedKeys = new Set(), pendingKeys = new Set();
    let alphaProfile = null;
    const files = vault.getMarkdownFiles();
    if (inboxDir) {
        const readOpt = async (name) => {
            const f = vault.getAbstractFileByPath(`${inboxDir}/${name}`);
            return f ? vault.cachedRead(f) : "";
        };
        const [dismissedRaw, promotedRaw, helpedRaw, retiredRaw] = await Promise.all([
            readOpt("_dismissed.md"), readOpt("_promoted.md"), readOpt("_helped.md"), readOpt("_retired.md"),
        ]);
        for (const k of parseDismissedKeys(dismissedRaw)) dismissedKeys.add(k);
        for (const k of parseDismissedKeys(promotedRaw)) promotedKeys.add(k);
        if (helpedRaw || retiredRaw) alphaProfile = buildAlphaProfile(helpedRaw, retiredRaw);
        for (const f of files) {
            if (!f.path.startsWith(inboxDir + "/") || f.basename.startsWith("_")) continue;
            for (const k of parsePendingKeys(await vault.cachedRead(f))) pendingKeys.add(k);
        }
    }

    const rawItems = [], customRules = getCustomRuleSet(plugin.settings);
    let usedAgentDeck = false;
    const getQuestions = getAgentDeckQuestionsApi(plugin);
    if (getQuestions) {
        try {
            const qLimit = Math.min(800, Math.max(250, Math.max(1, Number(days) || 1) * 160));
            const qList = await getQuestions({ days, includeBtw: true, limit: qLimit });
            if (Array.isArray(qList)) {
                usedAgentDeck = true;
                for (const r of qList) pushTranscriptQuestion(rawItems, r, endDate, "agent", customRules);
            }
        } catch { usedAgentDeck = false; }
    }

    const memDirs = dreamFolders(plugin), doneDirs = doneFolders(plugin);
    let usedBtwFeed = false;
    for (const dir of memDirs) {
        const feedFile = vault.getAbstractFileByPath(`${dir}/_btw-feed.md`);
        if (!feedFile) continue;
        const feedRows = parseBtwFeed(await vault.cachedRead(feedFile), { startDate, endDate });
        if (feedRows.length) usedBtwFeed = true;
        for (const r of feedRows) pushTranscriptQuestion(rawItems, { ...r, isBtw: true }, endDate, "agent", customRules);
    }
    const isDreamFile = (fp) => memDirs.some((d) => fp.startsWith(d + "/"));
    const isDoneFile = (fp) => doneDirs.some((d) => fp.startsWith(d + "/"));
    for (const f of files) {
        if (inboxDir && f.path.startsWith(inboxDir + "/")) continue;
        if (isDreamFile(f.path)) {
            if (f.basename.startsWith("_") || f.basename === "索引" || f.basename === "log") continue;
            const raw = await vault.cachedRead(f);
            const cand = parseDreamMemoryCandidate(f.path, raw, { memoryStart, endDate, privateRe: priv });
            if (cand) rawItems.push(cand);
            continue;
        }
        if (isDoneFile(f.path)) {
            if (f.basename.startsWith("_")) continue;
            const raw = await vault.cachedRead(f);
            rawItems.push(...extractJournalCandidates(f.path, raw, endDate, { startDate, endDate, markerOnly: true, privateRe: priv, customRules }));
            continue;
        }
        if (isEx(f.path)) continue;
        const jd = plugin.poolService.journalDate(f);
        if (!jd) continue;
        const fIso = jd.format("YYYY-MM-DD");
        if (fIso < startDate || fIso > maxJournalDate) continue;
        const raw = await vault.cachedRead(f);
        rawItems.push(...extractJournalCandidates(f.path, raw, fIso, { startDate, endDate, includeAiRounds: !usedAgentDeck, privateRe: priv, customRules }));
    }

    const existingCards = allCards(await plugin.poolService.walk());
    const ranked = rankAndDedupeCandidates(rawItems, { dismissedKeys, pendingKeys, promotedKeys, alphaProfile, existingCards, maxCandidates, dreamQuota });
    const btwCount = ranked.candidates.filter((c) => c.isBtw).length;
    const alphaCount = ranked.candidates.filter((c) => c.alphaHits > 0).length;
    return {
        startDate, endDate, days, usedAgentDeck, usedBtwFeed,
        stats: { ...ranked.stats, btwCount, alphaCount },
        candidates: ranked.candidates,
    };
}

export async function peekDeltaPulse(plugin, { force = false } = {}) {
    const inboxDir = trimSlashes(plugin?.settings?.inboxFolder || "");
    if (!inboxDir) return null;
    const today = plugin.tracker.businessDay();
    const cur = plugin._deltaPulse;
    if (!force && cur && cur.day === today && Date.now() - cur.at < PULSE_TTL_MS) return cur;
    if (plugin._deltaPulsePromise) return plugin._deltaPulsePromise;
    plugin._deltaPulsePromise = (async () => {
        try {
            const res = await harvestDelta(plugin, { days: 1, maxCandidates: 15, dreamQuota: 2 });
            const highCount = res.candidates.filter((c) => c.isBtw || c.tier === "P0").length;
            const snap = { at: Date.now(), day: today, result: res, count: res.candidates.length, highCount };
            plugin._deltaPulse = snap;
            return snap;
        } catch { return null; }
        finally { plugin._deltaPulsePromise = null; }
    })();
    return plugin._deltaPulsePromise;
}

export async function saveInboxDraft(plugin, blockText, { dateIso, key = "" } = {}) {
    const inboxDir = trimSlashes(plugin.settings.inboxFolder || "");
    if (!inboxDir) return { ok: false, reason: "noTarget", targetPath: "" };
    const clean = String(blockText || "").trim();
    if (!clean) return { ok: false, reason: "changed" };
    const targetPath = `${inboxDir}/${dateIso}.md`;
    const vault = plugin.app.vault;
    const existing = vault.getAbstractFileByPath(targetPath);
    let cur = "";
    if (existing) {
        cur = await vault.cachedRead(existing);
        if (key && cur.includes(`key=${key}`)) return { ok: false, reason: "harvestDupKey", path: targetPath };
        if (cur.includes(clean)) return { ok: false, reason: "dupTarget", targetPath };
    }
    const line = existing && cur.trim() ? `\n${clean}` : clean;
    markSelfWrite(plugin);
    const res = await appendLine(vault, targetPath, "", line, "");
    plugin.poolService.cache = null;
    invalidateDeltaPulse(plugin);
    return {
        ok: true, path: targetPath,
        undo: async () => {
            markSelfWrite(plugin);
            const ok = await res.undo();
            if (ok) { plugin.poolService.cache = null; invalidateDeltaPulse(plugin); }
            return ok;
        },
    };
}

export async function saveTutorCandidate(plugin, cand, todayIso, reasonLabel = "") {
    const inboxDir = trimSlashes(plugin.settings.inboxFolder || "");
    if (!inboxDir) return { ok: false, reason: "noTarget" };
    const targetPath = `${inboxDir}/Tutor Queue.md`, vault = plugin.app.vault;
    const line = buildTutorQueueLine(cand, { todayIso, reasonLabel });
    const existing = vault.getAbstractFileByPath(targetPath);
    if (existing) {
        const cur = await vault.cachedRead(existing);
        if (cand?.key && cur.includes(`key=${cand.key}`)) return { ok: false, reason: "harvestDupKey" };
        if (cur.includes(line)) return { ok: false, reason: "dupTarget" };
    }
    markSelfWrite(plugin);
    const res = await appendLine(vault, targetPath, "", line, "");
    plugin.poolService.cache = null;
    invalidateDeltaPulse(plugin);
    return {
        ok: true,
        undo: async () => {
            markSelfWrite(plugin);
            const ok = await res.undo();
            if (ok) { plugin.poolService.cache = null; invalidateDeltaPulse(plugin); }
            return ok;
        },
    };
}

export async function dismissCandidate(plugin, cand, todayIso) {
    const inboxDir = trimSlashes(plugin.settings.inboxFolder || "");
    if (!inboxDir || !cand?.key) return { ok: false, reason: "changed" };
    const targetPath = `${inboxDir}/_dismissed.md`, vault = plugin.app.vault;
    const existing = vault.getAbstractFileByPath(targetPath);
    if (existing && parseDismissedKeys(await vault.cachedRead(existing)).has(cand.key)) {
        return { ok: true, undo: async () => true };
    }
    const linkM = stripCognitiveMarks(cand.text || "").match(/\[\[([^\]|#\n]+)/);
    const topic = linkM ? linkM[1].trim() : (cand.projects?.[0] || "");
    const line = `- ${todayIso} \`${cand.key}\`` + (topic ? ` [[${topic}]]` : "");
    markSelfWrite(plugin);
    const res = await appendLine(vault, targetPath, "---\nprivate: true\n---\n\n", line, "---\nprivate: true\n---\n\n");
    invalidateDeltaPulse(plugin);
    return {
        ok: true,
        undo: async () => {
            markSelfWrite(plugin);
            const ok = await res.undo();
            if (ok) invalidateDeltaPulse(plugin);
            return ok;
        },
    };
}

export async function generateDraftWithLlm(plugin, cand, { langCode = "zh", coolIso = "", reasonLabel = "" } = {}) {
    const prompt = buildDeltaCardPrompt(cand, { langCode, coolIso });
    const sys = langCode === "zh"
        ? "你是严谨的间隔重复（SRS）制卡助手。只输出可直接写入 Obsidian 的纯 Markdown 列表卡片（1张），不要代码块，#ct/* 标签写在 #card 前，保留第一行末尾 cw 注释。"
        : "You are a precise SRS flashcard assistant. Output ONLY 1 plain Markdown list card for Obsidian (no code fences), keep #ct/* before #card, and preserve the trailing cw HTML comment on line 1.";
    const reply = await callTutorLlm(plugin.settings, sys, [{ role: "user", content: prompt }]);
    return normalizeLlmDraft(reply, cand, { coolIso, reasonLabel });
}

export async function extractDeepDeltaWithLlm(plugin, pastedText, { langCode = "zh", coolIso = "" } = {}) {
    const inboxFolder = trimSlashes(plugin.settings.inboxFolder || "") || "Card Inbox";
    const prompt = buildDeepDeltaPrompt(redactText(pastedText, 12000), { langCode, coolIso, inboxFolder });
    const sys = langCode === "zh"
        ? "你是高信噪比认知增量提炼助手，只抽取信念反转、品味取舍与验收红线卡片，宁缺毋滥，不要代码块。"
        : "You are a high-signal Cognitive Delta extractor. Output only high-Alpha belief reversals, taste rules, and review redlines as Obsidian list cards without code fences.";
    const reply = await callTutorLlm(plugin.settings, sys, [{ role: "user", content: prompt }]);
    return parseMultiDraftReply(reply, { src: "paste", coolIso, reasonLabel: langCode === "zh" ? "AI深挖" : "AI mine" });
}

export async function consolidateWithLlm(plugin, blocks, { langCode = "zh", coolIso = "" } = {}) {
    const prompt = buildConsolidatePrompt(blocks, { langCode, coolIso });
    const sys = langCode === "zh"
        ? "你是知识压缩助手，把多张碎片卡片合并成 1 张高层次原则/辨析/验收卡片（纯 Markdown，无代码块，#ct/* 在 #card 前）。"
        : "You condense multiple granular flashcards into 1 higher-level principle/contrast/check Obsidian card (plain Markdown, no fences, #ct/* before #card).";
    const reply = await callTutorLlm(plugin.settings, sys, [{ role: "user", content: prompt }]);
    return normalizeLlmDraft(reply, { src: "", seen: 1, key: deltaKey(`merge\n${(blocks || []).join("\n").slice(0, 400)}`) }, { coolIso, reasonLabel: langCode === "zh" ? "多卡合并" : "Consolidated" });
}
