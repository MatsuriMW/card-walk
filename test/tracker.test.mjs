import test from "node:test";
import assert from "node:assert/strict";
import { ReviewTracker, todayKey } from "../src/tracker.js";
import { CARD_MAX_MS, DEFAULTS, SESSION_MERGE_MS } from "../src/constants.js";
import { initI18n } from "../src/i18n.js";

function makePlugin() {
    const files = new Map();
    const views = [{
        goalUpdates: 0,
        goalBumps: 0,
        pauseUpdates: 0,
        updateGoal() { this.goalUpdates++; },
        bumpGoal() { this.goalBumps++; },
        updatePause() { this.pauseUpdates++; },
    }];
    let goalMetCalls = 0;
    let saved = 0;

    const plugin = {
        settings: { ...DEFAULTS, reviewGoal: 3, reviewLog: true },
        local: { dev: "dev-a", goalHist: {} },
        sync: { goalAll: {} },
        app: {
            plugins: { plugins: {} },
            vault: {
                getAbstractFileByPath: (p) => files.get(p)?.file || null,
                create: async (p, content) => {
                    const f = { path: p };
                    files.set(p, { file: f, content });
                    return f;
                },
                process: async (f, fn) => {
                    const entry = files.get(f.path);
                    entry.content = fn(entry.content);
                },
            },
        },
        poolService: { dailyCfg: () => ({ folder: "Daily", format: "YYYY-MM-DD" }) },
        views: () => views,
        saveLocal: () => saved++,
        onGoalMet: () => goalMetCalls++,
        _files: files,
        _views: views,
        _getGoalMetCalls: () => goalMetCalls,
        _getSaved: () => saved,
    };
    return plugin;
}

test.beforeEach(() => initI18n(() => "en"));

test("ReviewTracker goalTarget, dayCount, and goalTick 60-day pruning", () => {
    const p = makePlugin();
    const today = todayKey();
    p.local.goalHist = {
        "2020-01-01": 9,
        [today]: 2,
    };
    p.sync.goalAll = {
        "dev-a": { [today]: 99 },
        "dev-b": { [today]: 0 },
    };

    const tr = new ReviewTracker(p);
    assert.equal(tr.goalTarget(), 3);
    p.settings.reviewGoal = 0;
    assert.equal(tr.goalTarget(), 20);
    p.settings.reviewGoal = -5;
    assert.equal(tr.goalTarget(), 1);
    p.settings.reviewGoal = 3;

    assert.equal(tr.dayCount(today), 2);
    p.sync.goalAll["dev-b"][today] = 1;
    assert.equal(tr.dayCount(today), 3);

    p.sync.goalAll["dev-b"][today] = 0;
    tr.goalTick();
    assert.equal(p.local.goalHist["2020-01-01"], undefined);
    assert.equal(p._getGoalMetCalls(), 1);
    assert.equal(p._views[0].goalUpdates, 1);

    tr.goalTick();
    assert.equal(p._getGoalMetCalls(), 1);
});

test("ReviewTracker.spend excludes paused time, unpauses on interaction, and caps active time at 60s", () => {
    const p = makePlugin();
    const tr = new ReviewTracker(p);
    tr.paused = true;
    tr.mark = Date.now() - 120_000;
    const st = { ms: 0 };

    tr.spend(st);
    assert.equal(tr.paused, false);
    assert.equal(st.ms, 0);

    tr.mark = Date.now() - 120_000;
    tr.spend(st);
    assert.equal(st.ms, CARD_MAX_MS);

    tr.mark = Date.now() - 10_000;
    tr.spend(st);
    assert.equal(st.ms, CARD_MAX_MS);
});

test("ReviewTracker.tick transitions look -> answer and logs single goal count", () => {
    const p = makePlugin();
    const tr = new ReviewTracker(p);
    try {
        const st = { ms: 5000 };
        tr.tick(st, "look");
        assert.equal(p.local.goalHist[todayKey()], 1);
        assert.equal(tr.reviewSession.look, 1);
        assert.equal(tr.reviewSession.answer, 0);

        st.ms = 12_000;
        tr.tick(st, "answer", 1);
        assert.equal(p.local.goalHist[todayKey()], 1);
        assert.equal(tr.reviewSession.look, 0);
        assert.equal(tr.reviewSession.answer, 1);
        assert.equal(tr.reviewSession.again, 1);
        assert.equal(tr.reviewSession.ms, 12_000);
    } finally {
        clearTimeout(tr.reviewTimer);
    }
});

test("ReviewTracker.journalPath follows nautilus-spiral dayCutoff when installed", () => {
    const p = makePlugin();
    const tr = new ReviewTracker(p);
    assert.equal(tr.journalPath(new Date(2026, 11, 7, 10, 0).getTime()), "Daily/2026-12-07.md");

    p.app.plugins.plugins["nautilus-spiral"] = {
        today: () => "2026-12-07",
        settings: { dayCutoff: 4 },
        journalPath: (m) => `NS/${m.format("YYYY-MM-DD")}.md`,
    };
    assert.equal(tr.journalPath(new Date(2026, 11, 7, 3, 30).getTime()), "NS/2026-12-06.md");
    assert.equal(tr.journalPath(new Date(2026, 11, 7, 5, 0).getTime()), "NS/2026-12-07.md");
});

test("ReviewTracker.flush creates file, inserts after frontmatter, merges within 10 min, and splits on pause", async () => {
    const p = makePlugin();
    const tr = new ReviewTracker(p);
    const todayPath = `Daily/${todayKey()}.md`;

    tr.tick({ ms: 60_000 }, "answer", 3);
    await tr.flush();
    const created = p._files.get(todayPath).content;
    assert.match(created, /^- DONE .* Reviewed 1 cards \(answered 1\)\n$/);

    // Prepend YAML frontmatter to verify flush inserts after closing ---
    const f = p._files.get(todayPath);
    f.content = "---\ntags: [daily]\n---\n\n# Notes\n";
    tr.lastReview = null;
    tr.tick({ ms: 60_000 }, "answer", 3);
    await tr.flush();
    const afterFm = p._files.get(todayPath).content.split("\n");
    assert.equal(afterFm[2], "---");
    assert.match(afterFm[3], /^- DONE .* Reviewed 1 cards/);

    // Subsequent review merges into the same line if within SESSION_MERGE_MS
    assert.ok(SESSION_MERGE_MS > 0);
    tr.tick({ ms: 60_000 }, "answer", 1);
    await tr.flush();
    assert.match(p._files.get(todayPath).content, /Reviewed 2 cards \(answered 2 · again 1\)/);

    // Pause clears lastReview so next session adds a separate line
    await tr.setPaused(true);
    assert.equal(tr.lastReview, null);
    tr.paused = false;
    tr.tick({ ms: 60_000 }, "look");
    await tr.flush();
    const logLines = p._files.get(todayPath).content.split("\n").filter((l) => l.startsWith("- DONE "));
    assert.equal(logLines.length, 2);
});

test("ReviewTracker.goalTick and goalDone follow nautilus-spiral businessDay cutoff", () => {
    const p = makePlugin();
    p.app.plugins.plugins["nautilus-spiral"] = {
        today: () => "2026-12-06",
        settings: { dayCutoff: 4 },
        journalPath: (m) => `NS/${m.format("YYYY-MM-DD")}.md`,
    };
    const tr = new ReviewTracker(p);
    const earlyTs = new Date(2026, 11, 7, 3, 30).getTime();
    const afterTs = new Date(2026, 11, 7, 5, 0).getTime();

    tr.goalTick(earlyTs);
    assert.equal(p.local.goalHist["2026-12-06"], 1);
    assert.equal(tr.goalDone(earlyTs), 1);
    assert.equal(tr.goalDone(afterTs), 0);

    tr.goalTick(afterTs);
    assert.equal(p.local.goalHist["2026-12-07"], 1);
    assert.equal(tr.goalDone(afterTs), 1);
});

test("ReviewTracker.flush supports optional {recap} placeholder in reviewLogTemplate", async () => {
    const p = makePlugin();
    p.settings.reviewLogTemplate = "DONE {start}-{end} {n} ({detail}) {recap}";
    const tr = new ReviewTracker(p);
    const biz = tr.businessDay();
    p.local.dayPlay = {
        [biz]: { rescued: 2, milestones: 1, burned: 0, leechIds: ["c1"] },
    };
    const todayPath = `Daily/${biz}.md`;

    tr.tick({ ms: 60_000 }, "answer", 3);
    await tr.flush();
    assert.match(p._files.get(todayPath).content, /Rescued 2 · Leveled 1 · Tamed 1/);

    p.settings.gamifyEnabled = false;
    tr.lastReview = null;
    tr.tick({ ms: 60_000 }, "answer", 3);
    await tr.flush();
    const lines = p._files.get(todayPath).content.trim().split("\n");
    assert.equal(lines.length, 2);
    assert.doesNotMatch(lines[0], /Rescued 2/);
    assert.match(lines[1], /Rescued 2/);
});
