#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { shiftIsoDay } from "../src/card-meta.js";
import {
    buildAlphaProfile,
    buildCustomRuleSet,
    classifyQuestion,
    deltaKey,
    extractJournalCandidates,
    parseDeltaLogEntries,
    parseDismissedKeys,
    parseDreamMemoryCandidate,
    parsePendingKeys,
    rankAndDedupeCandidates,
    redactText,
} from "../src/delta.js";
import { escapeRe, trimSlashes } from "../src/utils.js";

const EMPTY_LABELS = () => ({ promoted: 0, dismissed: 0, pending: 0, unlabeled: 0 });
const EMPTY_OUTCOMES = () => ({ helped: 0, retired: 0 });

function buildPrivateRe(privateLinks) {
    const names = String(privateLinks || "").split(/[,，]/).map((s) => s.trim()).filter(Boolean);
    return names.length ? new RegExp(`\\[\\[(?:[^\\]|]*/)?(?:${names.map(escapeRe).join("|")})(?:[|#\\]])`) : null;
}

function walkMarkdown(rootDir, skipTop = "") {
    const out = [];
    if (!rootDir || !fs.existsSync(rootDir)) return out;
    const visit = (dir, relBase) => {
        for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
            if (ent.name.startsWith(".") || ent.name === "node_modules") continue;
            const rel = relBase ? `${relBase}/${ent.name}` : ent.name;
            if (skipTop && (rel === skipTop || rel.startsWith(skipTop + "/"))) continue;
            const full = path.join(dir, ent.name);
            if (ent.isDirectory()) visit(full, rel);
            else if (ent.isFile() && ent.name.endsWith(".md")) out.push({ full, rel, base: ent.name.slice(0, -3) });
        }
    };
    visit(rootDir, "");
    return out.sort((a, b) => a.rel.localeCompare(b.rel));
}

function loadInboxLabels(vaultDir, inboxDir) {
    const promotedKeys = new Set(), dismissedKeys = new Set(), pendingKeys = new Set();
    const helpedKeys = new Set(), helpedSrcs = new Set(), retiredKeys = new Set(), retiredSrcs = new Set();
    let helpedLogTotal = 0, retiredLogTotal = 0, alphaProfile = null;
    const dir = inboxDir ? path.join(vaultDir, inboxDir) : "";
    if (!dir || !fs.existsSync(dir)) return { promotedKeys, dismissedKeys, pendingKeys, helpedKeys, helpedSrcs, retiredKeys, retiredSrcs, helpedLogTotal, retiredLogTotal, alphaProfile };
    const readIf = (p) => (fs.existsSync(p) ? fs.readFileSync(p, "utf8") : "");
    for (const k of parseDismissedKeys(readIf(path.join(dir, "_promoted.md")))) promotedKeys.add(k);
    for (const k of parseDismissedKeys(readIf(path.join(dir, "_dismissed.md")))) dismissedKeys.add(k);
    const helpedRaw = readIf(path.join(dir, "_helped.md")), retiredRaw = readIf(path.join(dir, "_retired.md"));
    if (helpedRaw || retiredRaw) alphaProfile = buildAlphaProfile(helpedRaw, retiredRaw);
    for (const e of parseDeltaLogEntries(helpedRaw)) {
        helpedLogTotal++;
        helpedKeys.add(e.key);
        if (e.src) helpedSrcs.add(e.src);
    }
    for (const e of parseDeltaLogEntries(retiredRaw)) {
        retiredLogTotal++;
        retiredKeys.add(e.key);
        if (e.src) retiredSrcs.add(e.src);
    }
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
        if (!ent.isFile() || !ent.name.endsWith(".md") || ent.name.startsWith("_")) continue;
        for (const k of parsePendingKeys(fs.readFileSync(path.join(dir, ent.name), "utf8"))) pendingKeys.add(k);
    }
    return { promotedKeys, dismissedKeys, pendingKeys, helpedKeys, helpedSrcs, retiredKeys, retiredSrcs, helpedLogTotal, retiredLogTotal, alphaProfile };
}

function parseBtwFeedJson(raw, startDate, endDate) {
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

export function collectReplay({
    vaultDir,
    journalDir = "",
    inboxDir = "Card Inbox",
    days = 30,
    endDate = "",
    privateLinks = "",
    includeAiRounds = false,
    btwFeed = "",
    dreamQuota = 3,
    maxCandidates = 0,
    triggers = "",
    ignore = "",
} = {}) {
    const root = path.resolve(vaultDir || ".");
    const jRel = trimSlashes(journalDir), inbRel = trimSlashes(inboxDir);
    const end = endDate || new Date().toISOString().slice(0, 10);
    const start = shiftIsoDay(end, -(Math.max(1, Number(days) || 30) - 1));
    const maxJournal = shiftIsoDay(end, 1);
    const memoryStart = shiftIsoDay(end, -(Math.max(Number(days) || 30, 14) - 1));
    const privateRe = buildPrivateRe(privateLinks);
    const customRules = buildCustomRuleSet(triggers, ignore);
    const { promotedKeys, dismissedKeys, pendingKeys, helpedKeys, helpedSrcs, retiredKeys, retiredSrcs, helpedLogTotal, retiredLogTotal, alphaProfile } = loadInboxLabels(root, inbRel);

    const scanRoot = jRel ? path.join(root, jRel) : root;
    const rawItems = [];
    let journalFiles = 0;
    const deckDirs = ["Agent Deck/记忆", "Agent Deck/memories", "Agent Deck/done"];
    for (const f of walkMarkdown(scanRoot, jRel ? "" : inbRel)) {
        const relPath = jRel ? `${jRel}/${f.rel}` : f.rel;
        if (deckDirs.some((d) => relPath.startsWith(d + "/"))) continue;
        const dm = /^(\d{4})[-_](\d{2})[-_](\d{2})$/.exec(f.base);
        if (!dm) continue;
        const fIso = `${dm[1]}-${dm[2]}-${dm[3]}`;
        if (fIso < start || fIso > maxJournal) continue;
        journalFiles++;
        const raw = fs.readFileSync(f.full, "utf8");
        rawItems.push(...extractJournalCandidates(relPath, raw, fIso, { startDate: start, endDate: end, includeAiRounds, privateRe, customRules }));
    }

    const pushFeedPath = (fp) => {
        if (!fp || !fs.existsSync(fp)) return;
        for (const r of parseBtwFeedJson(fs.readFileSync(fp, "utf8"), start, end)) {
            const cls = classifyQuestion(r.ask, { mode: "transcript", isBtw: true, isSideQuestion: true, customRules });
            if (!cls) continue;
            rawItems.push({
                key: deltaKey(`${r.client || r.agent}\n${r.sid}\n${r.round}\n${cls.text}`),
                tier: cls.tier, baseScore: cls.baseScore, score: cls.score, isBtw: true,
                source: `transcript:${r.agent || r.client || "agent"}`,
                reasons: cls.reasons, projects: r.project ? [r.project] : [], seen: 1,
                src: String(r.src || `${r.client || r.agent || "agent"}:${r.sid || "s"}#R${r.round || 1}`),
                date: r.date || end, conceptHint: cls.conceptHint, query: cls.queryHint,
                text: redactText(cls.text, 600), answer: redactText(r.said || "", 400),
                prevAsk: redactText(r.prevAsk || "", 120), suggestedType: cls.suggestedType,
            });
        }
    };

    if (btwFeed) {
        pushFeedPath(path.isAbsolute(btwFeed) ? btwFeed : path.join(root, btwFeed));
    } else {
        for (const rel of ["Agent Deck/记忆/_btw-feed.md", "Agent Deck/memories/_btw-feed.md"]) pushFeedPath(path.join(root, rel));
    }

    for (const memRel of ["Agent Deck/记忆", "Agent Deck/memories"]) {
        for (const f of walkMarkdown(path.join(root, memRel))) {
            if (f.base.startsWith("_") || f.base === "索引" || f.base === "log") continue;
            const cand = parseDreamMemoryCandidate(`${memRel}/${f.rel}`, fs.readFileSync(f.full, "utf8"), { memoryStart, endDate: end, privateRe });
            if (cand) rawItems.push(cand);
        }
    }

    for (const f of walkMarkdown(path.join(root, "Agent Deck/done"))) {
        if (f.base.startsWith("_")) continue;
        rawItems.push(...extractJournalCandidates(`Agent Deck/done/${f.rel}`, fs.readFileSync(f.full, "utf8"), end, { startDate: start, endDate: end, markerOnly: true, privateRe, customRules }));
    }

    const cap = maxCandidates > 0 ? maxCandidates : Math.max(1, rawItems.length);
    const effDreamQuota = maxCandidates > 0 ? dreamQuota : Math.max(dreamQuota, rawItems.length);
    const ranked = rankAndDedupeCandidates(rawItems, { alphaProfile: alphaProfile ? { ...alphaProfile, obsoleteKeys: new Set() } : null, maxCandidates: cap, dreamQuota: effDreamQuota });
    const labelTotals = EMPTY_LABELS(), outcomeTotals = EMPTY_OUTCOMES();
    const candidates = ranked.candidates.map((c) => {
        const label = promotedKeys.has(c.key) ? "promoted"
            : dismissedKeys.has(c.key) ? "dismissed"
            : pendingKeys.has(c.key) ? "pending" : "unlabeled";
        const helped = helpedKeys.has(c.key) || !!(c.src && helpedSrcs.has(c.src));
        const retired = retiredKeys.has(c.key) || !!(c.src && retiredSrcs.has(c.src));
        labelTotals[label]++;
        if (helped) outcomeTotals.helped++;
        if (retired) outcomeTotals.retired++;
        return { ...c, label, helped, retired };
    });

    return { startDate: start, endDate: end, days, journalFiles, totalRaw: rawItems.length, labelTotals, outcomeTotals, outcomeLogTotals: { helped: helpedLogTotal, retired: retiredLogTotal }, candidates };
}

export function diffReplay(beforeCandidates = [], afterCandidates = []) {
    const bMap = new Map(beforeCandidates.map((c) => [c.key, c]));
    const aMap = new Map(afterCandidates.map((c) => [c.key, c]));
    const added = [], removed = [], changed = [];
    const addedLabels = EMPTY_LABELS(), removedLabels = EMPTY_LABELS();
    const addedOutcomes = EMPTY_OUTCOMES(), removedOutcomes = EMPTY_OUTCOMES();

    for (const a of afterCandidates) {
        const b = bMap.get(a.key);
        if (!b) {
            added.push(a);
            addedLabels[a.label || "unlabeled"]++;
            if (a.helped) addedOutcomes.helped++;
            if (a.retired) addedOutcomes.retired++;
        } else if (b.score !== a.score || b.tier !== a.tier || b.text !== a.text || (b.answer || "") !== (a.answer || "")) {
            changed.push({ key: a.key, before: b, after: a });
        }
    }
    for (const b of beforeCandidates) {
        if (!aMap.has(b.key)) {
            removed.push(b);
            removedLabels[b.label || "unlabeled"]++;
            if (b.helped) removedOutcomes.helped++;
            if (b.retired) removedOutcomes.retired++;
        }
    }
    return { added, removed, changed, addedLabels, removedLabels, addedOutcomes, removedOutcomes };
}

function parseCli(argv) {
    const opts = { vaultDir: "", journalDir: "", inboxDir: "Card Inbox", days: 30, endDate: "", privateLinks: "", includeAiRounds: false, btwFeed: "", dreamQuota: 3, maxCandidates: 0, triggers: "", ignore: "", out: "", compare: "", json: false };
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i], next = () => { if (i + 1 >= argv.length) throw new Error(`Missing value for ${a}`); return argv[++i]; };
        if (a === "--help" || a === "-h") {
            console.log("Usage: replay-delta.mjs --vault <dir> [--journal-dir <rel>] [--inbox <rel>] [--days <n>] [--end <YYYY-MM-DD>] [--private-links <csv>] [--triggers <str>] [--ignore <str>] [--include-ai-rounds] [--btw-feed <rel>] [--dream-quota <n>] [--max <n>] [--out <file>] [--compare <baseline.json>] [--json]");
            process.exit(0);
        }
        else if (a === "--vault") opts.vaultDir = next();
        else if (a === "--journal-dir") opts.journalDir = next();
        else if (a === "--inbox") opts.inboxDir = next();
        else if (a === "--days") opts.days = Number.parseInt(next(), 10);
        else if (a === "--end") opts.endDate = next();
        else if (a === "--private-links") opts.privateLinks = next();
        else if (a === "--triggers") opts.triggers = next();
        else if (a === "--ignore") opts.ignore = next();
        else if (a === "--include-ai-rounds") opts.includeAiRounds = true;
        else if (a === "--btw-feed") opts.btwFeed = next();
        else if (a === "--dream-quota") opts.dreamQuota = Number.parseInt(next(), 10);
        else if (a === "--max") opts.maxCandidates = Number.parseInt(next(), 10);
        else if (a === "--out") opts.out = next();
        else if (a === "--compare") opts.compare = next();
        else if (a === "--json") opts.json = true;
        else throw new Error(`Unknown option: ${a}`);
    }
    if (!opts.vaultDir) throw new Error("--vault <dir> is required");
    return opts;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
    const opts = parseCli(process.argv.slice(2));
    const snap = collectReplay(opts);
    if (opts.out) fs.writeFileSync(opts.out, JSON.stringify(snap, null, 2) + "\n", "utf8");
    const base = opts.compare ? JSON.parse(fs.readFileSync(opts.compare, "utf8")) : null;
    const diff = base ? diffReplay(base.candidates || [], snap.candidates) : null;
    if (opts.json) {
        process.stdout.write(JSON.stringify(diff ? { snapshot: snap, diff } : snap, null, 2) + "\n");
    } else {
        console.log(`[replay] ${snap.startDate}..${snap.endDate} | files=${snap.journalFiles} raw=${snap.totalRaw} kept=${snap.candidates.length} | labels=${JSON.stringify(snap.labelTotals)} | outcomes=${JSON.stringify(snap.outcomeTotals)}`);
        if (diff) {
            console.log(`[diff] ${(base.candidates || []).length} -> ${snap.candidates.length} (+${diff.added.length} / -${diff.removed.length} / ~${diff.changed.length})`);
            if (diff.removedLabels.promoted > 0 || diff.addedLabels.dismissed > 0 || diff.removedOutcomes.helped > 0) {
                console.log(`[warn] regression signals: removedPromoted=${diff.removedLabels.promoted}, removedHelped=${diff.removedOutcomes.helped}, addedDismissed=${diff.addedLabels.dismissed}`);
            }
            for (const x of diff.added.slice(0, 50)) console.log(`  + [${x.label}] ${x.key} (${x.src}) ${x.text}`);
            for (const x of diff.removed.slice(0, 50)) console.log(`  - [${x.label}] ${x.key} (${x.src}) ${x.text}`);
            for (const x of diff.changed.slice(0, 50)) console.log(`  ~ ${x.key} (${x.after.src}) score ${x.before.score}->${x.after.score} | ${x.after.text}`);
        }
    }
}
