import { Notice, moment } from "obsidian";
import { CARD_MAX_MS, SESSION_IDLE_MS, SESSION_MERGE_MS } from "./constants.js";
import { t } from "./i18n.js";

export const todayKey = () => moment().format("YYYY-MM-DD");
export const dayStartMs = () => moment().startOf("day").valueOf();

export class ReviewTracker {
    constructor(plugin) {
        this.plugin = plugin;
        this.paused = false;
        this.mark = Date.now();
        this.reviewSession = null;
        this.reviewTimer = null;
        this.lastReview = null;
    }

    goalTarget() { return Math.max(1, Number(this.plugin.settings.reviewGoal) || 20); }

    // 某天刷了几张：这台设备的 + 中转站上别的设备的
    dayCount(d) {
        const p = this.plugin;
        let n = p.local.goalHist?.[d] || 0;
        for (const [dev, h] of Object.entries(p.sync.goalAll || {})) {
            if (dev !== p.local.dev) n += h?.[d] || 0;
        }
        return n;
    }

    goalDone(ts = Date.now()) { return this.dayCount(this.businessDay(ts)); }

    goalTick(ts = Date.now()) {
        const p = this.plugin, day = this.businessDay(ts), goal = this.goalTarget(), before = this.goalDone(ts);
        const h = (p.local.goalHist ||= {});
        h[day] = (h[day] || 0) + 1;
        const cut = this.businessMoment(ts).subtract(60, "days").format("YYYY-MM-DD");
        for (const d of Object.keys(h)) if (d < cut) delete h[d];
        p.saveLocal();
        const views = p.views();
        for (const v of views) { v.updateGoal(); v.bumpGoal(); }
        if (before < goal && before + 1 >= goal) {
            p.onGoalMet(goal, views);
        }
    }

    // 这张卡又花了多少时间：从上一次操作（或继续计时、打开面板）算到现在，暂停的不算；一张最多 60 秒
    spend(st) {
        if (this.paused) this.setPaused(false);   // 暂停着又揭开 / 作答了：就是回来了
        const now = Date.now();
        st.ms = (st.ms || 0) + Math.max(0, Math.min(now - this.mark, CARD_MAX_MS - (st.ms || 0)));
        this.mark = now;
    }

    tick(st, kind, ease) {
        if (!st.goal) { st.goal = true; this.goalTick(); }
        if (!this.plugin.settings.reviewLog) return;
        const s = (this.reviewSession ||= { start: Date.now(), end: Date.now(), answer: 0, again: 0, look: 0, ms: 0 });
        s.ms += (st.ms || 0) - (st.logged || 0);
        st.logged = st.ms;
        if (kind === "look" && !st.counted) { s.look++; st.counted = "look"; }
        if (kind === "answer" && st.counted !== "answer") {
            if (st.counted === "look") s.look--;
            s.answer++;
            if (ease === 1) s.again++;
            st.counted = "answer";
        }
        s.end = Date.now();
        clearTimeout(this.reviewTimer);
        this.reviewTimer = setTimeout(() => this.flush(), SESSION_IDLE_MS);
    }

    // 暂停：这一轮当场记进日记，回来另起一行（不和暂停前那行合并）
    async setPaused(on) {
        this.paused = on;
        if (!on) this.mark = Date.now();
        for (const v of this.plugin.views()) v.updatePause();
        if (on) { await this.flush(); this.lastReview = null; }
    }

    // 日记路径和「今天」：装了螺旋日程（nautilus-spiral）就跟它一致（凌晨分界前算前一天），否则按核心「日记」插件的设置
    businessMoment(ts = Date.now()) {
        const ns = this.plugin.app.plugins?.plugins?.["nautilus-spiral"];
        const m = moment(ts);
        if (ns?.settings?.dayCutoff != null || (ns?.today && ns?.journalPath)) {
            const cut = ns.settings?.dayCutoff ?? 0;
            if (m.hours() * 60 + m.minutes() < cut * 60) m.subtract(1, "day");
        }
        return m.startOf("day");
    }

    businessDay(ts = Date.now()) {
        return this.businessMoment(ts).format("YYYY-MM-DD");
    }

    journalPath(ts) {
        const ns = this.plugin.app.plugins?.plugins?.["nautilus-spiral"];
        const m = this.businessMoment(ts);
        if (ns?.today && ns?.journalPath) return ns.journalPath(m);
        const { folder, format } = this.plugin.poolService.dailyCfg();
        return (folder ? folder + "/" : "") + m.format(format) + ".md";
    }

    async flush() {
        clearTimeout(this.reviewTimer);
        this.reviewTimer = null;
        const s = this.reviewSession;
        this.reviewSession = null;
        if (!s || !(s.answer + s.look)) return;
        const path = this.journalPath(s.start);
        const last = this.lastReview;
        const merge = last && last.path === path && s.start - last.end < SESSION_MERGE_MS;
        const hm = (ts) => moment(ts).format("HH:mm");
        const tpl = String(this.plugin.settings.reviewLogTemplate || "").trim() || t("logTpl");
        const lineOf = (x) => {
            const mins = Math.max(1, Math.round((x.ms || 0) / 60000));   // 至少一分钟，按时间画图的插件才画得出来
            const parts = [
                x.answer ? t("logAns", { n: x.answer }) : "",
                x.again ? t("logAgain", { n: x.again }) : "",
                x.look ? t("logLook", { n: x.look }) : "",
            ].filter(Boolean);
            const dp = this.plugin.settings.gamifyEnabled ? this.plugin.local?.dayPlay?.[this.businessDay(x.start)] : null;
            const recapParts = dp ? [
                dp.rescued ? t("recapRescued", { n: dp.rescued }) : "",
                dp.milestones ? t("recapMilestones", { n: dp.milestones }) : "",
                dp.burned ? t("recapBurned", { n: dp.burned }) : "",
                dp.leechIds?.length ? t("recapLeeches", { n: dp.leechIds.length }) : "",
            ].filter(Boolean) : [];
            return "- " + tpl
                .replace(/\{start\}/g, hm(x.end - mins * 60 * 1000))
                .replace(/\{end\}/g, hm(x.end))
                .replace(/\{n\}/g, String(x.answer + x.look))
                .replace(/\{detail\}/g, parts.join(" · "))
                .replace(/\{recap\}/g, recapParts.join(" · "));
        };
        const tot = merge ? {
            start: last.start, end: s.end,
            answer: last.answer + s.answer, again: last.again + s.again,
            look: last.look + s.look, ms: (last.ms || 0) + s.ms,
        } : null;
        let wrote = { ...s, line: lineOf(s) };
        try {
            const vault = this.plugin.app.vault;
            let f = vault.getAbstractFileByPath(path);
            if (!f) f = await vault.create(path, wrote.line + "\n");
            else await vault.process(f, (data) => {
                const L = data.split("\n");
                const at = merge ? L.indexOf(last.line) : -1;
                if (at >= 0) { wrote = { ...tot, line: lineOf(tot) }; L[at] = wrote.line; return L.join("\n"); }
                let i = 0;   // 属性区后面的第一行
                if (L[0] === "---") { const e = L.indexOf("---", 1); if (e > 0) i = e + 1; }
                L.splice(i, 0, wrote.line);
                return L.join("\n");
            });
            this.lastReview = { ...wrote, path };
        } catch (e) {
            console.warn("[card-walk] 复习计时", e);
            new Notice(t("logFail", { e: e.message || e }));
        }
    }
}
