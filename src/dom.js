import { Keymap } from "obsidian";
import { EditorView } from "@codemirror/view";
import { GLIDE_EASE, GLIDE_MS } from "./constants.js";
import { LINE_PREFIX_RE, stripBlockId } from "./card-text.js";
import { sleep } from "./utils.js";

export const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

export function glide(el, dy, from = 28) {
    if (!el?.animate || reducedMotion()) return;
    if (dy == null) {
        el.animate([{ transform: `translateY(${from}px)`, opacity: 0.2 }, { transform: "none", opacity: 1 }], { duration: GLIDE_MS, easing: GLIDE_EASE });
    } else if (Math.abs(dy) >= 2) {
        el.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: GLIDE_MS, easing: GLIDE_EASE });
    }
}

export const flipPose = (dy, deg) => `perspective(900px) translateY(${dy}px) rotateX(${deg}deg) scale(${dy ? 0.97 : 1})`;

export function flipIn(el, dir = 1) {
    if (!el?.animate || reducedMotion()) return;
    const transformOrigin = dir > 0 ? "50% 100%" : "50% 0%";
    el.animate([
        { transform: flipPose(36 * dir, 26 * dir), transformOrigin, opacity: 0 },
        { transform: flipPose(0, 0), transformOrigin, opacity: 1 },
    ], { duration: GLIDE_MS, easing: GLIDE_EASE });
}

export function collapseCard(el, onDone) {
    el.setCssStyles({ height: el.offsetHeight + "px" });
    el.addClass("is-leaving");
    requestAnimationFrame(() => el.setCssStyles({ height: "0px" }));
    setTimeout(() => (onDone ? onDone() : el.remove()), GLIDE_MS);
}

const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

export async function centerOn(sc, measure) {
    for (let i = 0; i < 10; i++) {
        await nextFrame();
        await nextFrame();
        const m = measure();
        if (!m) return;
        const s = sc.getBoundingClientRect();
        const delta = m.top + m.height / 2 - (s.top + s.height / 2);
        if (Math.abs(delta) < 2) return;
        const before = sc.scrollTop;
        sc.scrollTop = before + delta;
        if (Math.abs(sc.scrollTop - before) < 1) return;
    }
}

export function previewElAt(renderer, line) {
    const sec = (renderer.sections || []).find((s) => s.start && s.end && s.lines !== 0 && s.start.line <= line && line <= s.end.line);
    if (!sec || !sec.el || !sec.el.isConnected || !sec.el.firstElementChild) return null;
    const lis = sec.el.querySelectorAll(`li[data-line="${line - sec.start.line}"]`);
    return lis.length ? lis[lis.length - 1] : sec.el.firstElementChild;
}

export function ownRange(el) {
    const range = document.createRange();
    if (el.tagName === "LI") {
        range.setStart(el, 0);
        const sub = [...el.children].find((c) => /^(UL|OL)$/.test(c.tagName) || c.classList.contains("list-children"));
        if (sub) range.setEndBefore(sub);
        else range.setEnd(el, el.childNodes.length);
    } else range.selectNodeContents(el);
    return range;
}

export async function revealLine(view, line) {
    if (!view || !view.getMode) return;
    if (view.getMode() === "source") {
        const ed = view.editor, cm = ed && ed.cm;
        if (!cm) return;
        line = Math.max(0, Math.min(line, ed.lastLine()));
        const text = ed.getLine(line);
        const from = text.match(LINE_PREFIX_RE)[0].length;
        const to = Math.max(from, stripBlockId(text).replace(/\s+$/, "").length);
        ed.setSelection({ line, ch: from }, { line, ch: to });
        ed.focus();
        const pos = cm.state.doc.line(line + 1).from;
        cm.dispatch({ effects: EditorView.scrollIntoView(pos, { y: "center" }) });
        await centerOn(cm.scrollDOM, () => { const b = cm.lineBlockAt(pos); return { top: cm.documentTop + b.top, height: b.height }; });
        return;
    }
    const pm = view.previewMode, rd = pm && pm.renderer, sc = rd && rd.previewEl;
    if (!sc) return;
    pm.applyScroll(line);
    let el = null;
    for (let i = 0; i < 12 && !el; i++) { await sleep(i ? 80 : 30); el = previewElAt(rd, line); }
    if (!el) return;
    await centerOn(sc, () => { const cur = previewElAt(rd, line); return cur ? ownRange(cur).getBoundingClientRect() : null; });
    const target = previewElAt(rd, line);
    if (!target) return;
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(ownRange(target));
}

export async function openAt(app, file, line, evt) {
    const ws = app.workspace, mod = evt && Keymap.isModEvent(evt);
    let leaf = mod === "split" || mod === "window" ? null : ws.getLeavesOfType("markdown").find((l) => {
        const root = l.getRoot();
        return root !== ws.leftSplit && root !== ws.rightSplit && (l.view?.file?.path || l.getViewState().state?.file) === file.path;
    });
    if (leaf) {
        await leaf.loadIfDeferred?.();
        ws.setActiveLeaf(leaf, { focus: true });
        await ws.revealLeaf(leaf);
        leaf.view.setEphemeralState?.({ line });
    } else {
        leaf = ws.getLeaf(mod || "tab");
        await leaf.openFile(file, { eState: { line } });
    }
    await sleep(60);
    await revealLine(leaf.view, line);
}
