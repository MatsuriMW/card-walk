import { Notice, PluginSettingTab, Setting } from "obsidian";
import { parseCardTypes } from "./card-meta.js";
import { isValidSubjectWeightsInput, isValidWeightsInput } from "./fsrs.js";
import { t } from "./i18n.js";
import { FX, fxVol } from "./fx.js";

export class CWSettings extends PluginSettingTab {
    constructor(app, plugin) { super(app, plugin); this.plugin = plugin; }

    display() {
        const c = this.containerEl; c.empty();
        const p = this.plugin, s = p.settings;
        const save = () => p.saveSettings();
        const text = (name, desc, key) => new Setting(c).setName(name).setDesc(desc || "").addText((x) => x.setValue(String(s[key] ?? "")).onChange(async (v) => { s[key] = v; await save(); }));
        const num = (name, desc, key, min = 1, float = false) => new Setting(c).setName(name).setDesc(desc || "").addText((x) => x.setValue(String(s[key])).onChange(async (v) => { const n = float ? parseFloat(v) : parseInt(v); if (n >= min) { s[key] = n; await save(); } }));
        const tog = (name, desc, key) => new Setting(c).setName(name).setDesc(desc || "").addToggle((x) => x.setValue(!!s[key]).onChange(async (v) => { s[key] = v; await save(); }));
        const area = (name, desc, key, rows) => {
            let ta;
            new Setting(c).setName(name).setDesc(desc).addTextArea((x) => {
                ta = x;
                x.setValue(String(s[key] ?? "")).onChange(async (v) => { s[key] = v; await save(); });
                x.inputEl.rows = rows;
                x.inputEl.addClass("cw-wide");
            });
            return ta;
        };

        new Setting(c).setName(t("sSync")).setDesc(t("sSyncD")).setHeading();
        text(t("sRelayUrl"), t("sRelayUrlD"), "relayUrl");
        new Setting(c).setName(t("sRelayTok")).setDesc(t("sRelayTokD")).addText((x) => {
            x.inputEl.type = "password";
            x.setValue(String(s.relayToken || "")).onChange(async (v) => { s.relayToken = v; await save(); });
        });
        new Setting(c).setName(t("sDevName")).setDesc(t("sDevNameD")).addText((x) => x.setValue(p.local.name).onChange((v) => { p.local.name = v.trim() || p.local.name; p.saveLocal(); }));
        const test = new Setting(c).setName(t("sTest"));
        test.addButton((b) => b.setButtonText(t("sTest")).onClick(async () => {
            const t0 = Date.now();
            try {
                await p.sync.relay.run([["PING"]]);
                test.setDesc(t("sTestOk", { ms: Date.now() - t0 }));
                p.sync.syncState = { connecting: true };
                p.sync.poll();
            } catch (e) { test.setDesc(t("sTestFail", { e: e.message || e })); }
        }));

        new Setting(c).setName(t("sCards")).setHeading();
        text(t("sJournal"), t("sJournalD"), "journalFolder");
        text(t("sExclude"), t("sExcludeD"), "excludeFolders");
        text(t("sPrivate"), t("sPrivateD"), "privateLinks");
        num(t("sCount"), "", "reviewCount");
        num(t("sGoal"), "", "reviewGoal");
        tog(t("sAutoOpen"), t("sAutoOpenD"), "autoOpen");
        const subjArea = area(t("sSubjects"), t("sSubjectsD"), "subjects", 6);
        let fillSubjBoost = () => {};
        subjArea.inputEl.addEventListener("blur", () => fillSubjBoost());
        new Setting(c).setName(t("sSuggest")).setDesc(t("sSuggestD")).addButton((b) => b.setButtonText(t("sSuggestB")).onClick(async () => {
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

        new Setting(c).setName(t("sWeight")).setHeading();
        num(t("sRecent"), t("sRecentD"), "recentBoost", 1, true);
        num(t("sDue"), t("sDueD"), "dueBoost", 1, true);
        area(t("sBoost"), t("sBoostD"), "boostLinks", 3);
        num(t("sBoostN"), t("sBoostND"), "linkBoost", 1, true);
        const subjBox = c.createDiv();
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

        new Setting(c).setName(t("sLang")).setHeading();
        text(t("sLangP"), t("sLangPD"), "langPattern");
        text(t("sLangE"), t("sLangED"), "langExcept");
        tog(t("sLangG"), t("sLangGD"), "langGuess");
        text(t("sKnow"), t("sKnowD"), "knowledgeFolders");

        new Setting(c).setName(t("sSched")).setHeading();
        new Setting(c).setName(t("sSchedMode")).setDesc(t("sSchedModeD")).addDropdown((dd) => {
            dd.addOption("anki", t("sSchedAnki")).addOption("local", t("sSchedLocal")).setValue(s.schedulerMode || "anki").onChange(async (v) => {
                s.schedulerMode = v;
                if (v === "local") await p.scheduler.init();
                await save();
                p.views().forEach((vw) => vw.render());
                this.display();
            });
        });

        if (s.schedulerMode === "local") {
            new Setting(c).setName(t("sFsrsRet")).setDesc(t("sFsrsRetD")).addText((x) => x.setValue(String(s.fsrsRetention ?? 0.9)).onChange(async (v) => {
                const n = parseFloat(v);
                if (n >= 0.7 && n <= 0.97) { s.fsrsRetention = n; await save(); }
            }));
            num(t("sFsrsMax"), "", "fsrsMaxInterval", 1);
            text(t("sFsrsLearn"), t("sFsrsLearnD"), "fsrsLearnSteps");
            text(t("sFsrsRelearn"), t("sFsrsLearnD"), "fsrsRelearnSteps");
            tog(t("sFsrsFuzz"), t("sFsrsFuzzD"), "fsrsFuzz");
            tog(t("sFsrsBury"), t("sFsrsBuryD"), "fsrsBurySiblings");
            text(t("sFsrsEasyDays"), t("sFsrsEasyDaysD"), "fsrsEasyDays");
            const wArea = area(t("sFsrsWeights"), t("sFsrsWeightsD"), "fsrsWeights", 3);
            wArea.inputEl.addEventListener("blur", () => { if (!isValidWeightsInput(wArea.getValue())) new Notice(t("sFsrsWeightsBad")); });
            const swArea = area(t("sFsrsSubjWeights"), t("sFsrsSubjWeightsD"), "fsrsSubjectWeights", 3);
            swArea.inputEl.addEventListener("blur", () => { if (!isValidSubjectWeightsInput(swArea.getValue())) new Notice(t("sFsrsSubjWeightsBad")); });
            new Setting(c).setName(t("sExportRevlog")).setDesc(t("sExportRevlogD")).addButton((b) => b.setButtonText(t("sExportRevlogB")).onClick(async () => {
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
                new Setting(c).setName(t("sImportAnki")).setDesc(t("sImportAnkiD")).addButton((b) => b.setButtonText(t("sImportAnkiB")).onClick(async () => {
                    b.setDisabled(true);
                    try {
                        const res = await p.scheduler.local.importFromAnki();
                        new Notice(t("importAnkiOk", res));
                        p.views().forEach((vw) => vw.render());
                    } catch (e) { new Notice(t("importAnkiFail", { e: e?.message || e })); }
                    finally { b.setDisabled(false); }
                }));
            }
            tog(t("sLog"), t("sLogD"), "reviewLog");
            text(t("sLogTpl"), t("sLogTplD", { tpl: t("logTpl") }), "reviewLogTemplate");
        } else {
            new Setting(c).setName(t("sAnki")).setHeading();
            tog(t("sAnkiR"), t("sAnkiRD"), "ankiReview");
            text(t("sAnkiUrl"), "", "ankiUrl");
            tog(t("sDurChk"), t("sDurChkD"), "durationCheck");
            tog(t("sAutoSync"), t("sAutoSyncD"), "ankiAutoSync");
            tog(t("sLog"), t("sLogD"), "reviewLog");
            text(t("sLogTpl"), t("sLogTplD", { tpl: t("logTpl") }), "reviewLogTemplate");
        }

        new Setting(c).setName(t("sFx")).setHeading();
        tog(t("sSound"), t("sSoundD"), "fxSound");
        tog(t("sAnim"), t("sAnimD"), "fxAnim");
        new Setting(c).setName(t("sVol")).setDesc(t("sVolD"))
            .addSlider((sl) => sl.setLimits(0, 100, 5).setValue(Number(s.fxVolume) || 0).setDynamicTooltip().onChange(async (v) => { s.fxVolume = v; await save(); }))
            .addButton((b) => b.setButtonText(t("sTry")).onClick(() => {
                FX.reveal(fxVol(s));
                setTimeout(() => FX.up(fxVol(s)), 600);
                setTimeout(() => FX.down(fxVol(s)), 1500);
                setTimeout(() => FX.erase(fxVol(s)), 2400);
            }));

        new Setting(c).setName(t("sCog")).setHeading();
        const typeArea = area(t("sCardTypes"), t("sCardTypesD"), "cardTypes", 4);
        typeArea.inputEl.addEventListener("change", () => { p.poolService.cache = null; });
        const typeBox = c.createDiv();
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
        new Setting(c).setName(t("sInbox")).setDesc(t("sInboxD")).addText((x) => x.setValue(String(s.inboxFolder ?? "")).onChange(async (v) => {
            s.inboxFolder = v;
            p.poolService.cache = null;
            await save();
        }));
        text(t("sPromoteTarget"), t("sPromoteTargetD"), "inboxPromoteTarget");
        text(t("sInsertBefore"), t("sInsertBeforeD"), "inboxInsertBefore");
        num(t("sLeech"), t("sLeechD"), "leechThreshold", 0);
    }
}
