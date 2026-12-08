import { moment } from "obsidian";
import { ONLINE_MS, PHONE_ACTIVE_MS } from "./constants.js";
import { ago, t } from "./i18n.js";

export function renderSync(view) {
    const el = view.syncEl;
    if (!el?.isConnected) return;
    const p = view.plugin;
    if (p.scheduler?.isLocal()) {
        el.empty();
        el.className = "cw-sync is-ok is-off";
        const line = el.createDiv({ cls: "cw-sync-line" });
        line.createSpan({ cls: "cw-dot" });
        line.createSpan({ cls: "cw-sync-text", text: t("localModeStatus") });
        if (p.ankiOffer) {
            const box = el.createDiv({ cls: "cw-anki-offer" });
            box.createDiv({ cls: "cw-anki-offer-text", text: t(p.ankiOffer === "live" ? "ankiOfferLive" : "ankiOfferVault") });
            const btns = box.createDiv({ cls: "cw-anki-offer-btns" });
            btns.createEl("button", { cls: "cw-btn mod-cta", text: t("ankiOfferYes") }).addEventListener("click", () => p.setSchedulerMode("anki"));
            btns.createEl("button", { cls: "cw-btn", text: t("ankiOfferNo") }).addEventListener("click", () => p.dismissAnkiOffer());
        }
        return;
    }
    const v = p.sync.statusView();
    el.empty();
    el.className = `cw-sync is-${v.level}`;
    const line = el.createDiv({ cls: "cw-sync-line" });
    line.createSpan({ cls: "cw-dot" });
    line.createSpan({ cls: "cw-sync-text", text: v.text });
    if (p.sync.relay.on) line.createSpan({ cls: "cw-sync-caret", text: view.syncOpen ? "▾" : "▸" });
    if (v.sub) el.createDiv({ cls: "cw-sync-sub", text: v.sub });
    if (v.hint) el.createDiv({ cls: "cw-sync-hint", text: v.hint });
    line.onclick = () => {
        if (!p.sync.relay.on) return;
        view.syncOpen = !view.syncOpen;
        if (view.syncOpen) p.sync.poll();
        renderSync(view);
    };
    if (view.syncOpen && p.sync.relay.on) renderSyncDetail(view, el.createDiv({ cls: "cw-sync-detail" }));
}

export function renderSyncDetail(view, box) {
    const p = view.plugin, now = Date.now();
    box.createDiv({ cls: "cw-sync-h", text: t("devices") });
    for (const [id, d] of Object.entries(p.sync.devices || {}).sort((a, b) => b[1].at - a[1].at)) {
        const row = box.createDiv({ cls: "cw-dev" + (now - d.at < (d.kind === "mobile" ? PHONE_ACTIVE_MS : ONLINE_MS) ? " is-on" : "") });
        row.createSpan({ text: (d.kind === "mobile" ? "📱 " : "💻 ") + (d.name || id) + (id === p.local.dev ? t("thisDev") : "") });
        row.createSpan({ cls: "cw-dev-at", text: ago(d.at) + (d.kind === "desktop" ? ` · ${d.anki ? t("ankiOn") : t("ankiOff")}` : "") });
    }
    box.createDiv({ cls: "cw-sync-h", text: t("recent") });
    const list = p.sync.recentAnswers();
    if (!list.length) {
        box.createDiv({ cls: "cw-hint", text: t("none") });
        return;
    }
    const step = (st, label, done, warn) => st.createSpan({ cls: "cw-stage" + (done ? " is-done" : "") + (warn ? " is-bad" : ""), text: label });
    for (const x of list.slice(0, 30)) {
        const row = box.createDiv({ cls: "cw-ans" }), stage = x.state;
        row.createSpan({ cls: "cw-ans-at", text: moment(x.at).format("HH:mm") });
        row.createSpan({ cls: `cw-ans-ease is-${x.ease}`, text: t("ease" + x.ease) });
        row.createSpan({ cls: "cw-ans-dev", text: p.sync.devName(x.dev) });
        const st = row.createSpan({ cls: "cw-stages" });
        step(st, t("stSaved"), true);
        st.createSpan({ cls: "cw-stage-sep", text: "→" });
        step(st, t("stUp"), stage !== "local");
        st.createSpan({ cls: "cw-stage-sep", text: "→" });
        step(
            st,
            stage === "rejected" ? t("rejectedAs", { e: x.err || "" }) : stage === "applied" ? `${t("stAnki")} · ${x.ivl ? t("ivl", { n: x.ivl }) : t("ivl0")}` : t("stAnki"),
            stage === "applied",
            stage === "rejected",
        );
    }
}
