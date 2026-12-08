import * as obsidian from "obsidian";
import { Notice, Platform, Plugin, moment } from "obsidian";
import { DEFAULTS, VIEW } from "./constants.js";
import { initI18n, t } from "./i18n.js";
import { AnkiClient } from "./anki.js";
import { SubjectIndex } from "./subjects.js";
import { CardPool } from "./pool.js";
import { ReviewTracker, todayKey } from "./tracker.js";
import { SchedulerRouter } from "./scheduler.js";
import { SyncManager } from "./relay.js";
import { FX, fxVol } from "./fx.js";
import { CardView } from "./view.js";
import { CWSettings } from "./settings.js";

export default class CardWalk extends Plugin {
    async onload() {
        this.mobile = !!Platform?.isMobile;
        initI18n(() => obsidian.getLanguage?.() || moment.locale() || "en");
        this.settings = Object.assign({}, DEFAULTS, await this.loadData());
        this.local = this.loadLocal();
        this.ankiClient = new AnkiClient(this);
        this.subjects = new SubjectIndex(this);
        this.poolService = new CardPool(this);
        this.tracker = new ReviewTracker(this);
        this.sync = new SyncManager(this);
        this.scheduler = new SchedulerRouter(this);
        await this.scheduler.init();
        if (this.mobile && !this.scheduler.isLocal()) this.sync.initMobileSnap();

        this.registerView(VIEW, (leaf) => new CardView(leaf, this));
        this.registerHoverLinkSource(VIEW, { display: t("viewTitle"), defaultMod: true });
        this.addSettingTab(new CWSettings(this.app, this));
        this.addRibbonIcon("layers", t("open"), () => this.openView(true));
        this.addCommand({ id: "open", name: t("open"), callback: () => this.openView(true) });
        this.addCommand({
            id: "sync-now", name: t("syncNow"),
            callback: async () => {
                if (this.scheduler.isLocal()) { await this.scheduler.flush(); new Notice(t("localSaved")); }
                else this.sync.poll(true);
            },
        });

        this.app.workspace.onLayoutReady(async () => {
            const today = todayKey();
            if (this.settings.autoOpen && this.local.lastAutoOpen !== today) {
                this.local.lastAutoOpen = today;
                this.saveLocal();
                await this.openView(false);
            }
            this.startSync();
            if (!this.mobile) {
                this.classifyTimer = setTimeout(() => this.subjects.classify().catch((e) => console.warn("[card-walk] 归学科", e)), 30000);
                this.registerInterval(window.setInterval(() => this.subjects.classify().catch((e) => console.warn("[card-walk] 归学科", e)), 30 * 60 * 1000));
            }
        });
    }

    onunload() {
        clearTimeout(this.classifyTimer);
        this.classifyTimer = null;
        this.sync?.stop();
        this.flushPending();
    }

    flushPending() {
        this.ankiClient?.flushPending();
        this.scheduler?.flush().catch((e) => console.warn("[card-walk] flush scheduler", e));
        this.tracker?.flush();
    }

    viewClosed() {
        this.flushPending();
        if (!this.scheduler?.isLocal()) this.sync?.poll();
    }

    startSync() {
        if (this.scheduler?.isLocal()) return;
        const tick = () => this.sync.loopTick();
        try {
            const url = URL.createObjectURL(new Blob(["setInterval(() => postMessage(0), 2500)"], { type: "text/javascript" }));
            const w = new Worker(url);
            w.onmessage = tick;
            this.register(() => { w.terminate(); URL.revokeObjectURL(url); });
        } catch (e) { console.warn("[card-walk] Worker 定时器起不来，只用普通定时器", e); }
        this.registerInterval(window.setInterval(tick, 5000));
        this.registerDomEvent(document, "visibilitychange", () => { if (!document.hidden) this.sync.poll(); });
        this.sync.poll();
    }

    onGoalMet(goal, views) {
        const bar = views.map((v) => v.goalEl).find((g) => g?.isConnected);
        if (this.settings.fxAnim && bar) setTimeout(() => FX.confetti(bar.getBoundingClientRect()), 250);
        if (this.settings.fxSound) setTimeout(() => FX.goal(fxVol(this.settings)), 250);
        new Notice(t("goalDone", { goal }));
    }

    async saveSettings() { await this.saveData(this.settings); }

    lsGet(k) {
        try {
            return this.app.loadLocalStorage ? this.app.loadLocalStorage("card-walk-" + k) : JSON.parse(window.localStorage.getItem("card-walk-" + k) || "null");
        } catch { return null; }
    }

    lsSet(k, v) {
        try {
            if (this.app.saveLocalStorage) this.app.saveLocalStorage("card-walk-" + k, v);
            else window.localStorage.setItem("card-walk-" + k, JSON.stringify(v));
        } catch (e) { console.warn("[card-walk] 本机存储", e); }
    }

    loadLocal() {
        const m = this.mobile;
        const l = Object.assign({ goalHist: {}, walkMode: "main", walkRange: "all", lastAutoOpen: "", mine: [] }, this.lsGet("local") || {});
        if (!l.dev) l.dev = (m ? "m-" : "d-") + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        if (!l.name) l.name = m ? (Platform.isIosApp ? (Platform.isTablet ? "iPad" : "iPhone") : "Android") : Platform.isMacOS ? "Mac" : Platform.isWin ? "Windows" : "Linux";
        this.lsSet("local", l);
        return l;
    }

    saveLocal() { this.lsSet("local", this.local); }

    async openView(reveal) {
        let leaf = this.app.workspace.getLeavesOfType(VIEW)[0];
        if (!leaf) {
            leaf = this.mobile ? this.app.workspace.getLeaf("tab") : this.app.workspace.getRightLeaf(false);
            await leaf.setViewState({ type: VIEW, active: reveal });
        } else {
            await leaf.loadIfDeferred?.();
            if (leaf.view?.render) await leaf.view.render();
        }
        if (reveal) this.app.workspace.revealLeaf(leaf);
    }

    views() { return this.app.workspace.getLeavesOfType(VIEW).map((l) => l.view).filter((v) => v instanceof CardView); }

    // 外部插件兼容门面：nautilus-notify 调 anki()，vault-flashcard/verify.sh 读/清 pool 并调 walkPool()
    anki(action, params) { return this.ankiClient.anki(action, params); }
    get pool() { return this.poolService.cache; }
    set pool(v) { this.poolService.cache = v; }
    walkPool() { return this.poolService.walk(); }
}
