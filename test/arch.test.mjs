import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { STR } from "../src/i18n.js";

const SRC_DIR = path.resolve("src");
const LAYERS = {
    "constants.js": 0,
    "utils.js": 0,
    "card-meta.js": 0,
    "card-text.js": 0,
    "delta.js": 0,
    "delta-draft.js": 0,
    "delta-rules.js": 0,
    "fsrs.js": 0,
    "gamify.js": 0,
    "i18n.js": 0,
    "subjects.js": 0,
    "alpha-log.js": 1,
    "anki.js": 1,
    "harvest.js": 1,
    "inbox.js": 1,
    "local-scheduler.js": 1,
    "pool.js": 1,
    "relay.js": 1,
    "scheduler.js": 1,
    "tracker.js": 1,
    "tutor-llm.js": 1,
    "vault-edit.js": 1,
    "dom.js": 2,
    "audio-fx.js": 2,
    "focus.js": 2,
    "fx.js": 2,
    "gamepad.js": 2,
    "gamify-ui.js": 2,
    "harvest-view.js": 2,
    "inbox-tools.js": 2,
    "interlude.js": 2,
    "settings.js": 2,
    "swipe.js": 2,
    "sync-panel.js": 2,
    "triage-view.js": 2,
    "tutor-chat.js": 2,
    "ui-shared.js": 2,
    "view.js": 2,
    "walk-card.js": 2,
    "main.js": 3,
};

const NODE_BUILTINS = new Set([
    "assert", "buffer", "child_process", "crypto", "events", "fs", "http", "https",
    "net", "os", "path", "process", "stream", "timers", "url", "util", "vm", "zlib",
    "electron",
]);

function readSrcFiles() {
    return fs.readdirSync(SRC_DIR).filter((f) => f.endsWith(".js")).sort();
}

function parseImports(code) {
    const specs = [];
    for (const m of code.matchAll(/(?:import|export)\s+(?:[\s\S]*?\s+from\s+)?["']([^"']+)["']/g)) {
        specs.push(m[1]);
    }
    return specs;
}

test("all src/*.js files are declared in LAYERS and stay <= 450 lines", () => {
    const files = readSrcFiles();
    assert.deepEqual(files, Object.keys(LAYERS).sort());
    for (const f of files) {
        const lines = fs.readFileSync(path.join(SRC_DIR, f), "utf8").split("\n").length;
        assert.ok(lines <= 450, `${f} has ${lines} lines (limit 450)`);
    }
});

test("strict acyclic layer hierarchy and zero Node/Electron imports", () => {
    const graph = new Map();
    for (const f of readSrcFiles()) {
        const layer = LAYERS[f];
        const code = fs.readFileSync(path.join(SRC_DIR, f), "utf8");
        const deps = [];
        for (const spec of parseImports(code)) {
            if (spec.startsWith("node:") || NODE_BUILTINS.has(spec)) {
                assert.fail(`${f} imports forbidden Node/Electron module: ${spec}`);
            }
            if (layer === 0 && (spec === "obsidian" || spec.startsWith("@codemirror/"))) {
                assert.fail(`L0 module ${f} cannot import ${spec}`);
            }
            if (layer === 1 && spec.startsWith("@codemirror/")) {
                assert.fail(`L1 module ${f} cannot import ${spec}`);
            }
            if (spec.startsWith("./")) {
                const target = spec.slice(2);
                assert.ok(target in LAYERS, `${f} imports unknown module ${target}`);
                assert.notEqual(target, "main.js", `${f} cannot import entry main.js`);
                assert.ok(LAYERS[target] <= layer, `Layer violation: ${f} (L${layer}) imports ${target} (L${LAYERS[target]})`);
                deps.push(target);
            }
        }
        graph.set(f, deps);
    }

    // Cycle check via DFS
    const state = new Map();
    const visit = (node, trail = []) => {
        if (state.get(node) === 1) assert.fail(`Circular dependency: ${[...trail, node].join(" -> ")}`);
        if (state.get(node) === 2) return;
        state.set(node, 1);
        for (const next of graph.get(node) || []) visit(next, [...trail, node]);
        state.set(node, 2);
    };
    for (const f of graph.keys()) visit(f);
});

test("STR.zh and STR.en have identical keys and zero unused i18n keys", () => {
    const zhKeys = new Set(Object.keys(STR.zh));
    const enKeys = new Set(Object.keys(STR.en));
    assert.deepEqual([...zhKeys].filter((k) => !enKeys.has(k)), []);
    assert.deepEqual([...enKeys].filter((k) => !zhKeys.has(k)), []);

    const i18nBody = fs.readFileSync(path.join(SRC_DIR, "i18n.js"), "utf8").split("export function initI18n")[1] || "";
    const corpus = [
        i18nBody,
        ...readSrcFiles()
            .filter((f) => f !== "i18n.js")
            .map((f) => fs.readFileSync(path.join(SRC_DIR, f), "utf8")),
    ].join("\n");
    const dynamic = new Set(["ease1", "ease2", "ease3", "ease4", "r7", "r30", "rAll"]);
    const unused = [...zhKeys].filter((k) => !dynamic.has(k) && !corpus.includes(`"${k}"`));
    assert.deepEqual(unused, []);
});

test("styles.css declares all referenced --cw-* custom properties and preserves Obsidian button overrides", () => {
    const css = fs.readFileSync(path.resolve("styles.css"), "utf8");
    const declared = new Set([...css.matchAll(/(--cw-[a-z0-9-]+)\s*:/gi)].map((m) => m[1]));
    const referenced = [...css.matchAll(/var\(\s*(--cw-[a-z0-9-]+)/gi)].map((m) => m[1]);
    const undef = [...new Set(referenced.filter((v) => !declared.has(v)))];
    assert.deepEqual(undef, [], `Undefined --cw-* CSS variables: ${undef.join(", ")}`);

    for (const sel of [".cw-view .cw-actions button.mod-cta", ".cw-view button.cw-src-link", ".cw-view button.cw-harvest-parent"]) {
        assert.ok(css.includes(sel), `styles.css must keep explicit override for ${sel}`);
    }
});

test("manifest.json, package.json, and versions.json stay version-synced", () => {
    const manifest = JSON.parse(fs.readFileSync(path.resolve("manifest.json"), "utf8"));
    const pkg = JSON.parse(fs.readFileSync(path.resolve("package.json"), "utf8"));
    const versions = JSON.parse(fs.readFileSync(path.resolve("versions.json"), "utf8"));
    assert.equal(manifest.version, pkg.version);
    assert.equal(versions[manifest.version], manifest.minAppVersion);
});
