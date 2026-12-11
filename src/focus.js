import { Notice } from "obsidian";
import { GLIDE_EASE, GLIDE_MS, LIVE_SEL } from "./constants.js";
import { t } from "./i18n.js";
import { flipIn, flipPose, glide, reducedMotion } from "./dom.js";

// 聚焦：那张卡用 transform 从原来的位置滑到可视区正中；换一张时旧的往上翻走、新的从下面翻上来
export class FocusController {
    constructor(view) {
        this.view = view;
        this.focused = false;
        this.handlers = [];
        this.ro = new ResizeObserver(() => this.recenter());
    }

    dispose() {
        this.ro.disconnect();
        this.unbindKeys();
    }

    unbindKeys() {
        const scope = this.view.scope;
        for (const h of this.handlers) scope?.unregister(h);
        this.handlers = [];
    }

    bindKeys() {
        this.unbindKeys();
        const v = this.view, hm = v.app.hotkeyManager;
        const keysOf = (id, fallback) => hm?.getHotkeys?.(id) || hm?.getDefaultHotkeys?.(id) || fallback;
        const bind = (keys, fn) => (keys || []).map((h) => v.scope.register(h.modifiers || [], h.key, () => { fn(); return false; }));
        this.handlers = [
            ...bind(keysOf("bullet:zoom-in", [{ modifiers: ["Alt", "Mod"], key: "ArrowRight" }]), () => this.enter()),
            ...bind(keysOf("bullet:zoom-out", [{ modifiers: ["Alt", "Mod"], key: "ArrowLeft" }]), () => this.exit()),
        ];
    }

    onEscape(evt, viewType) {
        if (!this.focused || evt.key !== "Escape" || evt.metaKey || evt.ctrlKey || evt.altKey || evt.shiftKey || evt.isComposing) return;
        if (typeof evt.target?.closest === "function" && evt.target.closest(".cw-tutor-drawer, .cw-draft-ed, .cw-tutor-save")) return;
        if (this.view.app.workspace.getActiveViewOfType(viewType) !== this.view) return;
        this.exit();
        evt.preventDefault();
        evt.stopPropagation();
    }

    enter() {
        const v = this.view;
        const sel = v.selected?.isConnected && v.selected.matches(LIVE_SEL) ? v.selected : null;
        const c = sel || v.contentEl.querySelector(LIVE_SEL);
        if (!c) { new Notice(t("noFocus")); return; }
        if (this.focused && c.hasClass("is-focus")) return;
        const before = c.getBoundingClientRect().top;
        this.focused = true;
        v.contentEl.addClass("cw-focus-mode");
        this.focusOn(c, before);
    }

    focusOn(c, before, dir = 1) {
        const v = this.view, el = v.contentEl;
        el.querySelectorAll(".cw-walk.is-focus").forEach((x) => {
            if (x !== c) { x.removeClass("is-focus", "has-more"); x.setCssStyles({ marginTop: "" }); }
        });
        c.addClass("is-focus");
        c.toggleClass("has-more", el.querySelectorAll(LIVE_SEL).length > 1 || !!v.walkQueue?.length);
        v.select(c);
        el.scrollTop = 0;
        this.place(c);
        if (before == null) flipIn(c, dir);
        else glide(c, before - c.getBoundingClientRect().top);
        this.ro.disconnect();
        this.ro.observe(el);
        this.ro.observe(c);
    }

    place(c) {
        c.setCssStyles({ marginTop: "" });
        const el = this.view.contentEl;
        const topOf = () => { let y = 0, n = c; for (; n && n !== el; n = n.offsetParent) y += n.offsetTop; return n === el ? y : null; };
        const y = topOf();
        if (y == null) return;
        const want = el.scrollTop + (el.clientHeight - c.offsetHeight) / 2;
        if (want <= y) return;
        const base = parseFloat(getComputedStyle(c).marginTop) || 0;
        let push = base + want - y;
        c.setCssStyles({ marginTop: Math.round(push) + "px" });
        push += want - topOf();
        c.setCssStyles({ marginTop: Math.round(Math.max(0, push)) + "px" });
    }

    recenter() {
        const c = this.focused && this.view.contentEl.querySelector(".cw-walk.is-focus:not(.is-exiting)");
        if (!c) return;
        const before = c.offsetTop;
        this.place(c);
        if (!c.getAnimations?.().length) glide(c, before - c.offsetTop);
    }

    flipOut(c, dir = 1) {
        if (!c?.isConnected || !c.animate || reducedMotion()) return;
        const el = this.view.contentEl, box = el.getBoundingClientRect(), r = c.getBoundingClientRect();
        const ghost = c.cloneNode(true);
        ghost.className = "cw-card cw-flip-ghost";
        ghost.setCssStyles({
            top: `${r.top - box.top - el.clientTop + el.scrollTop}px`,
            left: `${r.left - box.left - el.clientLeft}px`,
            width: `${r.width}px`,
            height: `${r.height}px`,
            marginTop: "0",
        });
        el.appendChild(ghost);
        const origin = dir > 0 ? "50% 0%" : "50% 100%";
        ghost.animate([
            { transform: flipPose(0, 0), transformOrigin: origin, opacity: 1 },
            { transform: flipPose(-32 * dir, -34 * dir), transformOrigin: origin, opacity: 0 },
        ], { duration: GLIDE_MS, easing: GLIDE_EASE, fill: "forwards" }).finished.catch(() => {}).then(() => ghost.remove());
    }

    exit() {
        if (!this.focused) return;
        const v = this.view, el = v.contentEl;
        const c = el.querySelector(".cw-walk.is-focus");
        const before = c?.getBoundingClientRect().top;
        this.focused = false;
        this.ro.disconnect();
        el.removeClass("cw-focus-mode");
        if (!c) return;
        c.removeClass("is-focus", "has-more");
        c.setCssStyles({ marginTop: "" });
        c.scrollIntoView({ block: "nearest" });
        glide(c, before - c.getBoundingClientRect().top);
        if (!reducedMotion()) {
            for (const x of el.querySelectorAll(".cw-sec, .cw-walk")) {
                if (x !== c && x !== c.parentElement) x.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: GLIDE_MS, easing: "ease" });
            }
        }
    }
}
