import { Keymap, MarkdownRenderer, Notice } from "obsidian";
import { SELF_MARK, cardMd, clozeMask, clozeReveal, ctxMd, listEnds, plain } from "./card-text.js";
import { openAt } from "./dom.js";
import { FX, fxVol } from "./fx.js";
import { t } from "./i18n.js";
import { renderLeechBar, showWalkCardMenu } from "./triage-view.js";
import { undoNotice } from "./ui-shared.js";

function createCardState(it, prev, full, hidden, done) {
    return { revealed: !!prev || hidden === full, answered: !!prev, level: null, card: null, reviewable: false, reverse: false, it, goal: !!it.again, done };
}

export function renderWalkCard(view, parent, it, depth) {
    const prev = depth ? it : null;
    if (prev) it = prev.it;
    const p = view.plugin, c = parent.createDiv({ cls: `cw-card cw-walk is-${it.kind}` + (prev ? " is-prev" : "") });
    const jd = p.poolService.journalDate(it.file), where = jd ? jd.format("YYYY-MM-DD") : it.file.basename;
    const subj = !it.lang && p.subjects.list().length ? ` · ${p.subjects.of(it)}` : "";
    const metaEl = c.createDiv({ cls: "cw-meta" });
    metaEl.createEl("span", { text: `${it.kind === "card" ? t("kCard") : t("kCloze")} · ${where}${subj}` + (it.again ? t("again") : "") + (prev ? t("prevTag", { n: depth }) : "") });
    if (it.type) metaEl.createSpan({ cls: "cw-type-badge", text: it.type });
    const bc = it.ctx?.length ? c.createDiv({ cls: "cw-crumbs" }) : null, body = c.createDiv({ cls: "cw-text cw-md markdown-rendered" });
    body.addEventListener("click", (evt) => {
        const a = evt.target.closest("a.internal-link");
        if (!a) { if (evt.target.closest("a, img")) evt.stopPropagation(); return; }
        evt.preventDefault(); evt.stopPropagation();
        view.app.workspace.openLinkText(a.getAttribute("data-href") || a.getAttribute("href"), it.file.path, Keymap.isModEvent(evt));
    });

    const md = cardMd(it.text), lines = md.split("\n"), full = clozeReveal(md);
    const hiddenOf = (target, rev) => {
        if (it.kind === "card") {
            if (rev && lines.length > 1) return cardMd(lines.slice(1).join("\n")) + "\n\n…";
            return lines[0] + (lines.length > 1 ? "\n\n…" : "");
        }
        return clozeMask(md, target);
    };
    const st = createCardState(it, prev, full, hiddenOf(null, false), () => view.dismissWalk(c));
    const paint = async () => {
        const seq = (st.paintSeq = (st.paintSeq || 0) + 1), m = st.revealed ? full : hiddenOf(st.target ?? null, st.reverse), x = st.level != null && it.ctx[st.level];
        let out = m;
        if (x) {
            const L = (await view.app.vault.cachedRead(it.file)).split("\n"), items = view.app.metadataCache.getFileCache(it.file)?.listItems || [], end = listEnds(items).get(x.line);
            if (seq !== st.paintSeq) return;
            if (end == null || L.slice(it.line, it.end + 1).join("\n") !== it.text) { new Notice(t("ctxStale")); st.level = null; crumbs(); }
            else out = ctxMd(L, x.line, end, it, !st.revealed && it.kind === "card" ? lines[0] + (lines.length > 1 ? "\n\t- …" : "") : m);
        }
        body.empty();
        await MarkdownRenderer.render(view.app, out, body, it.file.path, view);
        if (seq !== st.paintSeq || out === m) return;
        const tw = document.createTreeWalker(body, NodeFilter.SHOW_TEXT); let n;
        while ((n = tw.nextNode()) && !n.data.includes(SELF_MARK));
        const li = n && (n.data = n.data.replace(SELF_MARK, ""), n.parentElement.closest("li"));
        if (!li) return;
        li.addClass("cw-ctx-self");
        body.scrollTop += li.getBoundingClientRect().top - body.getBoundingClientRect().top - 24;
    };
    const crumbs = () => {
        if (!bc) return;
        bc.empty();
        it.ctx.slice(0, st.level ?? it.ctx.length).forEach((x, i) => {
            if (i) bc.createSpan({ cls: "cw-crumb-sep", text: " › " });
            const tx = plain(x.text), a = bc.createSpan({ cls: "cw-crumb", text: tx.length > 40 ? tx.slice(0, 39) + "…" : tx, attr: { "aria-label": (tx.length > 40 ? tx + "\n" : "") + t("crumbTip") } });
            a.onclick = (evt) => { evt.stopPropagation(); if (Keymap.isModEvent(evt)) openAt(view.app, it.file, x.line, evt); else { st.level = i; crumbs(); paint(); } };
        });
        if (st.level == null) return;
        bc.createSpan({ cls: "cw-crumb cw-crumb-fold", text: t("fold") }).onclick = (evt) => { evt.stopPropagation(); st.level = null; crumbs(); paint(); };
    };
    crumbs(); paint();
    if (prev) {
        c.cwState = { st, refill: () => {} };
        c.createDiv({ cls: "cw-anki is-done", text: `${t("ease" + prev.ease)} · ${prev.label}` });
        c.addEventListener("mousedown", () => view.select(c));
        c.onclick = (evt) => { if (Keymap.isModEvent(evt)) openAt(view.app, it.file, it.line, evt); };
        return c;
    }

    const doUncard = async () => {
        const res = await p.poolService.uncard(it);
        if (!res.ok) { new Notice(t(res.reason)); return; }
        undoNotice(t("uncarded", { f: it.file.basename }), res.undo);
        if (p.settings.fxSound) FX.erase(fxVol(p.settings));
        view.dismissWalk(c);
    };
    const row = c.createDiv({ cls: "cw-actions" }), statusEl = p.scheduler.enabled ? c.createDiv({ cls: "cw-anki", text: "…" }) : null;
    const syncButtons = () => {
        if (!st.revealed || st.answered) return;
        row.empty();
        if (st.reviewable) answerButtons(view, row, statusEl, st);
        const ub = row.createEl("button", { text: "⌫", cls: "cw-uncard-btn", attr: { "aria-label": t("uncardShort") } });
        ub.onclick = (evt) => { evt.stopPropagation(); doUncard(); };
        renderLeechBar(view, c, st, doUncard);
    };
    const reveal = () => { st.revealed = true; paint(); if (p.settings.fxSound) FX.reveal(fxVol(p.settings)); p.tracker.spend(st); p.tracker.tick(st, "look"); syncButtons(); };
    if (hiddenOf(null, false) !== full) row.createEl("button", { text: t("reveal"), cls: "cw-reveal" }).onclick = (evt) => { evt.stopPropagation(); reveal(); };
    else syncButtons();

    const refill = async () => {
        if (!statusEl || st.answered) return;
        statusEl.empty(); statusEl.removeClass("is-off");
        const res = await p.scheduler.inspectItem(it, { again: !!it.again, wasReviewable: st.reviewable });
        if (!c.isConnected) return;
        if (!res.ok) {
            statusEl.setText(res.statusText);
            if (res.retryable) statusEl.createEl("button", { text: t("retry") }).onclick = (evt) => { evt.stopPropagation(); refill(); };
            st.reviewable = false; statusEl.toggleClass("is-off", !!res.off); syncButtons(); return;
        }
        st.card = res.card || null;
        const needRepaint = (!st.revealed && res.targetCloze && st.target !== res.targetCloze) || (!st.revealed && !!res.reverse !== st.reverse);
        if (res.targetCloze) st.target = res.targetCloze;
        st.reverse = !!res.reverse;
        if (needRepaint) paint();
        st.reviewable = !!res.reviewable;
        statusEl.setText(res.statusText);
        statusEl.toggleClass("is-off", !!res.off);
        syncButtons();
    };
    c.cwState = { st, refill };
    if (statusEl) refill();
    c.addEventListener("mousedown", () => view.select(c));
    c.onclick = (evt) => { if (Keymap.isModEvent(evt)) openAt(view.app, it.file, it.line, evt); };
    c.addEventListener("contextmenu", (evt) => showWalkCardMenu(view, evt, it, st, doUncard));
    return c;
}

function answerButtons(view, row, el, st) {
    const p = view.plugin;
    for (const ease of [1, 2, 3, 4]) {
        const b = row.createEl("button", { cls: `cw-ease is-${ease}` });
        b.createSpan({ text: t("ease" + ease) });
        const ivlHint = st.card?._preview?.[ease];
        if (ivlHint) b.createSpan({ cls: "cw-ease-ivl", text: ivlHint });
        b.onclick = async (evt) => {
            evt.stopPropagation();
            const rect = b.getBoundingClientRect();
            row.querySelectorAll("button").forEach((x) => (x.disabled = true));
            p.tracker.spend(st);
            const dur = Math.max(1, Math.round(st.ms / 1000));
            try {
                const res = await p.scheduler.answer(st.card, ease, dur);
                st.answered = true; st.ease = ease; st.label = res.label;
                p.tracker.tick(st, "answer", ease);
                if (ease === 1 && st.it && !st.it.again && view.walkQueue) { view.walkQueue.splice(Math.min(3, view.walkQueue.length), 0, { ...st.it, again: true }); view.updateLeft(); }
                row.empty(); row.closest(".cw-card")?.querySelector(".cw-leech")?.remove();
                el.removeClass("is-off"); el.addClass("is-done"); el.setText(res.label);
                const good = ease >= 3;
                view.combo = good ? (view.combo || 0) + 1 : ease === 1 ? 0 : view.combo || 0;
                if (p.settings.fxAnim) FX.burst(rect, good);
                if (p.settings.fxSound) { if (good) FX.up(fxVol(p.settings), (view.combo - 1) * 2); else FX.down(fxVol(p.settings)); }
                if (good && view.combo >= 3 && p.settings.fxAnim) FX.float(rect, `×${view.combo}`);
                setTimeout(() => st.done?.(), 900);
                if (res.checkDuration && (await res.checkDuration())) el.setText(el.getText() + t("durWarn"));
            } catch (e) { row.querySelectorAll("button").forEach((x) => (x.disabled = false)); new Notice(t("notRecorded", { e: e.message || e })); }
        };
    }
}
