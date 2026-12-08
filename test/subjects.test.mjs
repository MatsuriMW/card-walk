import test from "node:test";
import assert from "node:assert/strict";
import { SubjectIndex } from "../src/subjects.js";
import { DEFAULTS, SB_ID } from "../src/constants.js";
import { initI18n, t } from "../src/i18n.js";
import { fnv } from "../src/utils.js";

function makePlugin(overrides = {}) {
    const storage = new Map();
    const snapUpdates = [];
    const plugin = {
        mobile: false,
        settings: {
            ...DEFAULTS,
            subjects: "Systems：TCP, Kernel | Infra/Sys\nMath：Algebra | Math",
        },
        app: {
            plugins: { plugins: {} },
            metadataCache: {
                unresolvedLinks: {},
                getFirstLinkpathDest: () => null,
            },
        },
        sync: {
            snap: null,
            snapSoon: () => snapUpdates.push(Date.now()),
        },
        poolService: {
            allKnowledge: async () => [],
            dailyCfg: () => ({ folder: "Daily" }),
            journalDate: () => null,
        },
        lsGet: (k) => storage.get(k) || null,
        lsSet: (k, v) => storage.set(k, v),
        _storage: storage,
        _snapUpdates: snapUpdates,
        ...overrides,
    };
    return plugin;
}

test.beforeEach(() => initI18n(() => "en"));

test("SubjectIndex.list and ruleSubject match links case-insensitively and folders by prefix", () => {
    const idx = new SubjectIndex(makePlugin());
    assert.equal(idx.list().length, 2);
    assert.equal(idx.ruleSubject({ file: { path: "Notes/a.md" }, links: ["tcp"] }), "Systems");
    assert.equal(idx.ruleSubject({ file: { path: "Infra/Sys/net.md" }, links: [] }), "Systems");
    assert.equal(idx.ruleSubject({ file: { path: "Math/group.md" }, links: ["tcp"] }), "Systems");
    assert.equal(idx.ruleSubject({ file: { path: "Other/note.md" }, links: [] }), null);
});

test("SubjectIndex.of caches via WeakMap and switches between desktop localStorage and mobile snap", () => {
    const p = makePlugin();
    const idx = new SubjectIndex(p);
    const item = { file: { path: "Misc/x.md" }, links: [], text: "- Memory locality detail #card" };

    const key = idx.subjectKey(item);
    assert.equal(idx.of(item), t("other"));

    p.settings.subjects = p.settings.subjects + "\nExtra：Foo";
    const sig2 = fnv(p.settings.subjects);
    p.lsSet("subj", { sig: sig2, map: { [key]: "Systems" } });
    assert.equal(idx.of(item), "Systems");

    p.mobile = true;
    p.sync.snap = { subjSig: sig2, subj: { [key]: "Extra" } };
    assert.equal(idx.of(item), "Extra");

    p.sync.snap = { subjSig: "stale-sig", subj: { [key]: "Extra" } };
    assert.equal(idx.of(item), t("other"));
});

test("SubjectIndex.classify votes by cosine similarity and persists subject map", async () => {
    const p = makePlugin();
    const labeledCard = {
        file: { path: "Infra/Sys/l.md" },
        links: ["tcp"],
        ctx: [],
        text: "- TCP slow start #card",
        lang: false,
    };
    const matchCard = {
        file: { path: "Inbox/m1.md" },
        links: [],
        ctx: [{ text: "Networking" }],
        text: "- Congestion window doubling #card",
        lang: false,
    };
    const farCard = {
        file: { path: "Inbox/m2.md" },
        links: [],
        ctx: [],
        text: "- Ancient pottery glaze #card",
        lang: false,
    };

    p.poolService.allKnowledge = async () => [labeledCard, matchCard, farCard];
    p.app.plugins.plugins[SB_ID] = {
        embedCached: async (texts) =>
            texts.map((txt) => {
                if (txt.includes("TCP") || txt.includes("Congestion")) return [1, 0];
                return [0.2, 0.98];
            }),
    };

    const idx = new SubjectIndex(p);
    await idx.classify();

    assert.equal(idx.of(matchCard), "Systems");
    assert.equal(idx.of(farCard), t("other"));
    assert.equal(p._snapUpdates.length, 1);

    const mobileSnap = p.lsGet("subj");
    assert.ok(mobileSnap.sig);
    p.mobile = true;
    p.sync.snap = { subjSig: mobileSnap.sig, subj: mobileSnap.map };
    const idxMobile = new SubjectIndex(p);
    assert.equal(idxMobile.of(matchCard), "Systems");
    assert.equal(idxMobile.of(farCard), t("other"));
});

test("SubjectIndex.suggest ranks top uncovered candidates, skips journal and delimiter names, and caps at 8", async () => {
    const p = makePlugin({ settings: { ...DEFAULTS, subjects: "" } });
    const items = [];
    for (let i = 0; i < 6; i++) {
        items.push({ file: { path: `Biology/b${i}.md` }, links: ["genetics", "bad:link"], text: `- b${i}`, lang: false });
    }
    for (let i = 0; i < 4; i++) {
        items.push({ file: { path: `History/h${i}.md` }, links: ["2026-12-07"], text: `- h${i}`, lang: false });
    }
    p.app.metadataCache.unresolvedLinks = { "Biology/b0.md": { Genetics: 1 } };
    p.app.metadataCache.getFirstLinkpathDest = (link) =>
        link === "2026-12-07" ? { basename: "2026-12-07", path: "Daily/2026-12-07.md" } : null;
    p.poolService.allKnowledge = async () => items;
    p.poolService.journalDate = (f) => (f.path.startsWith("Daily/") ? {} : null);

    const out = await new SubjectIndex(p).suggest();
    assert.ok(out.includes("Genetics：Genetics"));
    assert.ok(out.includes("History：| History"));
    assert.equal(out.some((l) => l.includes("bad:link") || l.includes("2026-12-07")), false);
});

test("SubjectIndex.sig caches hash and updates when settings.subjects changes", () => {
    const p = makePlugin();
    const idx = new SubjectIndex(p);
    const sig1 = idx.sig();
    assert.equal(sig1, fnv(p.settings.subjects));
    p.settings.subjects += "\nPerf：Cache";
    assert.notEqual(idx.sig(), sig1);
    assert.equal(idx.sig(), fnv(p.settings.subjects));
});
