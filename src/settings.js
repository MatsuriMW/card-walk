import { Notice, PluginSettingTab, Setting } from "obsidian";
import { parseCardTypes } from "./card-meta.js";
import { parseCustomRules } from "./delta.js";
import { isValidSubjectWeightsInput, isValidWeightsInput } from "./fsrs.js";
import { FX_PACKS, SWIPE_MODES, isSwipeEnabled, normalizeFxPack, normalizeSwipeMode } from "./gamify.js";
import { fxPackLabel, swipeModeLabel } from "./gamify-ui.js";
import { enableDefaultInbox } from "./harvest.js";
import { lang, t } from "./i18n.js";
import { tutorEngineLabel, tutorProviderLabel } from "./tutor-chat.js";
import { TUTOR_DEFAULTS, TUTOR_ENGINES, TUTOR_PROVIDERS, normalizeTutorEngine, normalizeTutorProvider } from "./tutor-llm.js";
import { getTutorDelegator } from "./ui-shared.js";
import { trimSlashes } from "./utils.js";
import { FX, fxVol } from "./fx.js";

export class CWSettings extends PluginSettingTab {
    constructor(app, plugin) { super(app, plugin); this.plugin = plugin; this._openGroups = new Set(["core", "delta"]); }

    display() {
        const c = this.containerEl; c.empty();
        const p = this.plugin, s = p.settings;
        const save = () => p.saveSettings();
        const group = (id, title, defOpen = false) => {
            const det = c.createEl("details", { cls: "cw-set-group" });
            det.open = this._openGroups ? this._openGroups.has(id) : defOpen;
            det.createEl("summary", { cls: "cw-set-sum", text: title });
            det.addEventListener("toggle", () => {
                if (det.open) this._openGroups.add(id);
                else this._openGroups.delete(id);
            });
            return det.createDiv({ cls: "cw-set-body" });
        };
        const text = (host, name, desc, key) => new Setting(host).setName(name).setDesc(desc || "").addText((x) => x.setValue(String(s[key] ?? "")).onChange(async (v) => { s[key] = v; await save(); }));
        const num = (host, name, desc, key, min = 1, float = false) => new Setting(host).setName(name).setDesc(desc || "").addText((x) => x.setValue(String(s[key])).onChange(async (v) => { const n = float ? parseFloat(v) : parseInt(v); if (n >= min) { s[key] = n; await save(); } }));
        const tog = (host, name, desc, key) => new Setting(host).setName(name).setDesc(desc || "").addToggle((x) => x.setValue(!!s[key]).onChange(async (v) => { s[key] = v; await save(); }));
        const area = (host, name, desc, key, rows) => {
            let ta;
            new Setting(host).setName(name).setDesc(desc).addTextArea((x) => {
                ta = x;
                x.setValue(String(s[key] ?? "")).onChange(async (v) => { s[key] = v; await save(); });
                x.inputEl.rows = rows;
                x.inputEl.addClass("cw-wide");
            });
            return ta;
        };

        const isAnki = s.schedulerMode === "anki";
        const gCore = group("core", t("sGrpCore"), true);
        new Setting(gCore).setName(t("sSchedMode")).setDesc(t("sSchedModeD")).addDropdown((dd) => {
            dd.addOption("local", t("sSchedLocal")).addOption("anki", t("sSchedAnki")).setValue(isAnki ? "anki" : "local").onChange(async (v) => {
                await p.setSchedulerMode(v);
                this.display();
            });
        });

        text(gCore, t("sJournal"), t("sJournalD"), "journalFolder");
        text(gCore, t("sExclude"), t("sExcludeD"), "excludeFolders");
        text(gCore, t("sPrivate"), t("sPrivateD"), "privateLinks");
        num(gCore, t("sCount"), "", "reviewCount");
        num(gCore, t("sGoal"), "", "reviewGoal");
        new Setting(gCore).setName(t("sSimpleRating")).setDesc(t("sSimpleRatingD")).addToggle((x) => x.setValue(!!s.simpleRating).onChange(async (v) => {
            s.simpleRating = v; await save(); p.views().forEach((vw) => vw.render());
        }));
        new Setting(gCore).setName(t("sSwipe")).setDesc(t("sSwipeD")).addDropdown((dd) => {
            for (const m of SWIPE_MODES) dd.addOption(m, swipeModeLabel(m));
            dd.setValue(normalizeSwipeMode(s.swipeGesture)).onChange(async (v) => {
                s.swipeGesture = normalizeSwipeMode(v);
                await save();
                p.views().forEach((vw) => vw.contentEl.toggleClass("cw-swipe-on", isSwipeEnabled(s.swipeGesture, p.mobile)));
            });
        });
        new Setting(gCore).setName(t("sGamepad")).setDesc(t("sGamepadD")).addToggle((x) => x.setValue(!!s.gamepadEnabled).onChange(async (v) => {
            s.gamepadEnabled = v; await save(); p.views().forEach((vw) => vw.gamepad?.sync());
        }));
        tog(gCore, t("sAutoOpen"), t("sAutoOpenD"), "autoOpen");
        const subjArea = area(gCore, t("sSubjects"), t("sSubjectsD"), "subjects", 6);
        let fillSubjBoost = () => {};
        subjArea.inputEl.addEventListener("blur", () => fillSubjBoost());
        new Setting(gCore).setName(t("sSuggest")).setDesc(t("sSuggestD")).addButton((b) => b.setButtonText(t("sSuggestB")).onClick(async () => {
            b.setDisabled(true);
            try {
                const lines = await p.subjects.suggest();
                if (!lines.length) { new Notice(t("suggestNone")); return; }
                s.subjects = [String(s.subjects || "").trim(), ...lines].filter(Boolean).join("\n");
                subjArea.setValue(s.subjects);
                await save();
                fillSubjBoost();
                new Notice(t("suggestAdded", { n: lines.length }));
            } finally { b.setDisabled(false); }
        }));

        const gDelta = group("delta", t("sGrpDelta"), true);
        if (!trimSlashes(s.inboxFolder) || !String(s.cardTypes || "").trim()) {
            new Setting(gDelta).setName(t("sCogPreset")).setDesc(t("sCogPresetD")).addButton((b) => b.setButtonText(t("sCogPresetBtn")).setCta().onClick(async () => {
                await enableDefaultInbox(p, lang());
                p.views().forEach((vw) => vw.render());
                new Notice(t("inboxSetupDone"));
                this.display();
            }));
        }
        new Setting(gDelta).setName(t("sInbox")).setDesc(t("sInboxD")).addText((x) => {
            x.setValue(String(s.inboxFolder ?? "")).onChange(async (v) => {
                s.inboxFolder = v;
                p.poolService.cache = null;
                await save();
            });
            x.inputEl.addEventListener("blur", () => p.views().forEach((vw) => vw.render()));
        });
        const bwSet = num(gDelta, t("sWeeklyBudget"), t("sWeeklyBudgetD"), "inboxWeeklyBudget", 0);
        bwSet.settingEl.querySelector("input")?.addEventListener("blur", () => p.views().forEach((vw) => vw.render()));
        const typeArea = area(gDelta, t("sCardTypes"), t("sCardTypesD"), "cardTypes", 4);
        typeArea.inputEl.addEventListener("change", () => { p.poolService.cache = null; p.views().forEach((vw) => vw.render()); });
        const typeBox = gDelta.createDiv();
        const fillTypeBoost = () => {
            typeBox.empty();
            const rules = parseCardTypes(s.cardTypes);
            if (!rules.length) return;
            new Setting(typeBox).setName(t("sTypeBoost")).setDesc(t("sTypeBoostD"));
            for (const r of rules) {
                new Setting(typeBox).setName(`${r.name} (${r.tag})`).addText((x) => x.setValue(String(s.typeBoost?.[r.name] ?? 1)).onChange(async (v) => {
                    const n = parseFloat(v);
                    if (n >= 0.1) { (s.typeBoost ||= {})[r.name] = n; await save(); }
                }));
            }
        };
        typeArea.inputEl.addEventListener("blur", fillTypeBoost);
        fillTypeBoost();
        const trigArea = area(gDelta, t("sDeltaTriggers"), t("sDeltaTriggersD"), "deltaCustomTriggers", 3);
        trigArea.inputEl.addEventListener("blur", () => {
            const { invalid } = parseCustomRules(trigArea.getValue(), { allowTag: true });
            if (invalid.length) new Notice(t("sDeltaRuleBad", { r: invalid[0] }));
        });
        const igArea = area(gDelta, t("sDeltaIgnore"), t("sDeltaIgnoreD"), "deltaCustomIgnore", 3);
        igArea.inputEl.addEventListener("blur", () => {
            const { invalid } = parseCustomRules(igArea.getValue(), { allowTag: false });
            if (invalid.length) new Notice(t("sDeltaRuleBad", { r: invalid[0] }));
        });
        text(gDelta, t("sPromoteTarget"), t("sPromoteTargetD"), "inboxPromoteTarget");
        text(gDelta, t("sInsertBefore"), t("sInsertBeforeD"), "inboxInsertBefore");
        num(gDelta, t("sLeech"), t("sLeechD"), "leechThreshold", 0);

        const gTutor = group("tutor", t("sGrpTutor"));
        const hasDeck = !!getTutorDelegator(p);
        if (hasDeck) {
            new Setting(gTutor).setName(t("sTutorEngine")).setDesc(t("sTutorEngineD")).addDropdown((dd) => {
                for (const eng of TUTOR_ENGINES) dd.addOption(eng, tutorEngineLabel(eng));
                dd.setValue(normalizeTutorEngine(s.tutorEngine)).onChange(async (v) => {
                    s.tutorEngine = normalizeTutorEngine(v); await save(); this.display(); p.views().forEach((vw) => vw.render());
                });
            });
        } else {
            new Setting(gTutor).setName(t("sTutorEngine")).setDesc(t("sTutorNoDeckD"));
        }
        if (!hasDeck || normalizeTutorEngine(s.tutorEngine) !== "agent-deck") {
            const prov = normalizeTutorProvider(s.tutorProvider);
            new Setting(gTutor).setName(t("sTutorProvider")).addDropdown((dd) => {
                for (const pr of TUTOR_PROVIDERS) dd.addOption(pr, tutorProviderLabel(pr));
                dd.setValue(prov).onChange(async (v) => { s.tutorProvider = normalizeTutorProvider(v); await save(); this.display(); });
            });
            new Setting(gTutor).setName(t("sTutorBaseUrl")).setDesc(t("sTutorBaseUrlD")).addText((x) => {
                x.setPlaceholder(TUTOR_DEFAULTS[prov].url).setValue(String(s.tutorBaseUrl || "")).onChange(async (v) => { s.tutorBaseUrl = v; await save(); });
            });
            new Setting(gTutor).setName(t("sTutorModel")).setDesc(t("sTutorModelD")).addText((x) => {
                x.setPlaceholder(TUTOR_DEFAULTS[prov].model).setValue(String(s.tutorModel || "")).onChange(async (v) => { s.tutorModel = v; await save(); });
            });
            new Setting(gTutor).setName(t("sTutorApiKey")).setDesc(t("sTutorApiKeyD")).addText((x) => {
                x.inputEl.type = "password";
                x.setValue(String(s.tutorApiKey || "")).onChange(async (v) => { s.tutorApiKey = v; await save(); });
            });
        }

        const gPlay = group("play", t("sGrpPlay"));
        tog(gPlay, t("sSound"), t("sSoundD"), "fxSound");
        tog(gPlay, t("sAnim"), t("sAnimD"), "fxAnim");
        new Setting(gPlay).setName(t("sVol")).setDesc(t("sVolD"))
            .addSlider((sl) => sl.setLimits(0, 100, 5).setValue(Number(s.fxVolume) || 0).setDynamicTooltip().onChange(async (v) => { s.fxVolume = v; await save(); }))
            .addButton((b) => b.setButtonText(t("sTry")).onClick(() => {
                const pack = s.gamifyEnabled ? normalizeFxPack(s.fxPack) : "classic", v = fxVol(s);
                if (s.gamifyEnabled) {
                    FX.preview(v, pack);
                    if (s.fxAnim) FX.burst(b.buttonEl.getBoundingClientRect(), true, false, "good");
                    return;
                }
                FX.reveal(v, pack);
                setTimeout(() => FX.up(v, 0, pack), 600);
                setTimeout(() => FX.down(v, pack), 1500);
                setTimeout(() => FX.erase(v, pack), 2400);
            }));
        new Setting(gPlay).setName(t("sGamify")).setDesc(t("sGamifyD")).addToggle((x) => x.setValue(!!s.gamifyEnabled).onChange(async (v) => {
            s.gamifyEnabled = v; await save(); p.views().forEach((vw) => vw.render()); this.display();
        }));
        if (s.gamifyEnabled) {
            new Setting(gPlay).setName(t("sFxPack")).setDesc(t("sFxPackD")).addDropdown((dd) => {
                for (const pk of FX_PACKS) dd.addOption(pk, fxPackLabel(pk));
                dd.setValue(normalizeFxPack(s.fxPack)).onChange(async (v) => { s.fxPack = normalizeFxPack(v); await save(); });
            });
            new Setting(gPlay).setName(t("sRestPass")).setDesc(t("sRestPassD")).addToggle((x) => x.setValue(!!s.gamifyRestPass).onChange(async (v) => {
                s.gamifyRestPass = v; await save(); p.views().forEach((vw) => vw.updateGoal());
            }));
            text(gPlay, t("sInterludeFolder"), t("sInterludeFolderD"), "interludeFolder");
            num(gPlay, t("sInterludeEvery"), t("sInterludeEveryD"), "interludeEvery", 1);
        }

        const gAdv = group("adv", t("sGrpAdv"));
        new Setting(gAdv).setName(t("sWeight")).setHeading();
        num(gAdv, t("sRecent"), t("sRecentD"), "recentBoost", 1, true);
        num(gAdv, t("sDue"), t("sDueD"), "dueBoost", 1, true);
        area(gAdv, t("sBoost"), t("sBoostD"), "boostLinks", 3);
        num(gAdv, t("sBoostN"), t("sBoostND"), "linkBoost", 1, true);
        const subjBox = gAdv.createDiv();
        fillSubjBoost = () => {
            subjBox.empty();
            const subs = p.subjects.list();
            if (!subs.length) return;
            const paused = new Set(Array.isArray(s.pausedSubjects) ? s.pausedSubjects : []);
            new Setting(subjBox).setName(t("sSubjB")).setDesc(t("sSubjBD"));
            for (const name of [...subs.map((x) => x.name), t("other")]) {
                new Setting(subjBox).setName(name)
                    .addText((x) => x.setValue(String(s.subjectBoost?.[name] ?? 1)).onChange(async (v) => {
                        const n = parseFloat(v);
                        if (n >= 1) { (s.subjectBoost ||= {})[name] = n; await save(); }
                    }))
                    .addToggle((tg) => tg.setTooltip(t("sSubjPauseTip")).setValue(paused.has(name)).onChange(async (on) => {
                        if (on) paused.add(name);
                        else paused.delete(name);
                        s.pausedSubjects = [...paused];
                        await save();
                    }));
            }
        };
        fillSubjBoost();

        new Setting(gAdv).setName(t("sLang")).setHeading();
        text(gAdv, t("sLangP"), t("sLangPD"), "langPattern");
        text(gAdv, t("sLangE"), t("sLangED"), "langExcept");
        tog(gAdv, t("sLangG"), t("sLangGD"), "langGuess");
        text(gAdv, t("sKnow"), t("sKnowD"), "knowledgeFolders");

        if (!isAnki) {
            new Setting(gAdv).setName(t("sSched")).setHeading();
            new Setting(gAdv).setName(t("sFsrsRet")).setDesc(t("sFsrsRetD")).addText((x) => x.setValue(String(s.fsrsRetention ?? 0.9)).onChange(async (v) => {
                const n = parseFloat(v);
                if (n >= 0.7 && n <= 0.97) { s.fsrsRetention = n; await save(); }
            }));
            num(gAdv, t("sFsrsMax"), "", "fsrsMaxInterval", 1);
            text(gAdv, t("sFsrsLearn"), t("sFsrsLearnD"), "fsrsLearnSteps");
            text(gAdv, t("sFsrsRelearn"), t("sFsrsLearnD"), "fsrsRelearnSteps");
            tog(gAdv, t("sFsrsFuzz"), t("sFsrsFuzzD"), "fsrsFuzz");
            tog(gAdv, t("sFsrsBury"), t("sFsrsBuryD"), "fsrsBurySiblings");
            text(gAdv, t("sFsrsEasyDays"), t("sFsrsEasyDaysD"), "fsrsEasyDays");
            const wArea = area(gAdv, t("sFsrsWeights"), t("sFsrsWeightsD"), "fsrsWeights", 3);
            wArea.inputEl.addEventListener("blur", () => { if (!isValidWeightsInput(wArea.getValue())) new Notice(t("sFsrsWeightsBad")); });
            const swArea = area(gAdv, t("sFsrsSubjWeights"), t("sFsrsSubjWeightsD"), "fsrsSubjectWeights", 3);
            swArea.inputEl.addEventListener("blur", () => { if (!isValidSubjectWeightsInput(swArea.getValue())) new Notice(t("sFsrsSubjWeightsBad")); });
            new Setting(gAdv).setName(t("sExportRevlog")).setDesc(t("sExportRevlogD")).addButton((b) => b.setButtonText(t("sExportRevlogB")).onClick(async () => {
                b.setDisabled(true);
                try {
                    const res = await p.scheduler.local.exportRevlogCsv();
                    if (!res.count) { new Notice(t("exportRevlogEmpty")); return; }
                    if (!p.mobile && typeof URL?.createObjectURL === "function") {
                        const url = URL.createObjectURL(new Blob([res.csv], { type: "text/csv;charset=utf-8" }));
                        const a = document.body.createEl("a", { attr: { href: url, download: `card-walk-revlog-${p.tracker.businessDay()}.csv` } });
                        a.click(); a.remove();
                        setTimeout(() => URL.revokeObjectURL(url), 1000);
                    }
                    new Notice(t("exportRevlogOk", res));
                } catch (e) { new Notice(t("exportRevlogFail", { e: e?.message || e })); }
                finally { b.setDisabled(false); }
            }));
            if (!p.mobile) {
                new Setting(gAdv).setName(t("sImportAnki")).setDesc(t("sImportAnkiD")).addButton((b) => b.setButtonText(t("sImportAnkiB")).onClick(async () => {
                    b.setDisabled(true);
                    try {
                        const res = await p.scheduler.local.importFromAnki();
                        new Notice(t("importAnkiOk", res));
                        p.views().forEach((vw) => vw.render());
                    } catch (e) { new Notice(t("importAnkiFail", { e: e?.message || e })); }
                    finally { b.setDisabled(false); }
                }));
            }
        } else {
            new Setting(gAdv).setName(t("sAnki")).setHeading();
            tog(gAdv, t("sAnkiR"), t("sAnkiRD"), "ankiReview");
            text(gAdv, t("sAnkiUrl"), "", "ankiUrl");
            tog(gAdv, t("sDurChk"), t("sDurChkD"), "durationCheck");
            tog(gAdv, t("sAutoSync"), t("sAutoSyncD"), "ankiAutoSync");

            new Setting(gAdv).setName(t("sSync")).setDesc(t("sSyncD")).setHeading();
            text(gAdv, t("sRelayUrl"), t("sRelayUrlD"), "relayUrl");
            new Setting(gAdv).setName(t("sRelayTok")).setDesc(t("sRelayTokD")).addText((x) => {
                x.inputEl.type = "password";
                x.setValue(String(s.relayToken || "")).onChange(async (v) => { s.relayToken = v; await save(); });
            });
            new Setting(gAdv).setName(t("sDevName")).setDesc(t("sDevNameD")).addText((x) => x.setValue(p.local.name).onChange((v) => { p.local.name = v.trim() || p.local.name; p.saveLocal(); }));
            const testBtn = new Setting(gAdv).setName(t("sTest"));
            testBtn.addButton((b) => b.setButtonText(t("sTest")).onClick(async () => {
                const t0 = Date.now();
                try {
                    await p.sync.relay.run([["PING"]]);
                    testBtn.setDesc(t("sTestOk", { ms: Date.now() - t0 }));
                    p.sync.syncState = { connecting: true };
                    p.sync.poll();
                } catch (e) { testBtn.setDesc(t("sTestFail", { e: e.message || e })); }
            }));
        }
        tog(gAdv, t("sLog"), t("sLogD"), "reviewLog");
        text(gAdv, t("sLogTpl"), t("sLogTplD", { tpl: t("logTpl") }), "reviewLogTemplate");
    }
}
