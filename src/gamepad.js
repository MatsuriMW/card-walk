import { LIVE_SEL } from "./constants.js";
import { mapGamepadAction } from "./gamify.js";

export class GamepadController {
    constructor(view, viewType) {
        this.view = view;
        this.viewType = viewType;
        this.raf = null;
        this.prev = new Map();
        this.lastStickDir = 0;
        this.lastActAt = 0;
        this.bound = false;
    }

    bind() {
        if (this.bound) return;
        this.bound = true;
        this.view.registerDomEvent(window, "gamepadconnected", () => this.sync());
        this.view.registerDomEvent(window, "gamepaddisconnected", () => this.sync());
    }

    pads() {
        try {
            const list = window.navigator?.getGamepads?.();
            return list ? [...list].filter((g) => g && g.connected) : [];
        } catch {
            return [];
        }
    }

    sync() {
        this.bind();
        if (!this.view.plugin.settings.gamepadEnabled || !this.pads().length) {
            this.stop();
            return;
        }
        if (this.raf == null) this.raf = requestAnimationFrame(() => this.tick());
    }

    stop() {
        if (this.raf != null) {
            cancelAnimationFrame(this.raf);
            this.raf = null;
        }
        this.prev.clear();
        this.lastStickDir = 0;
    }

    dispose() {
        this.stop();
    }

    activeCard() {
        const v = this.view;
        const cur = v.selected?.isConnected && v.selected.matches(LIVE_SEL) ? v.selected : null;
        if (cur) return cur;
        const first = v.contentEl.querySelector(LIVE_SEL);
        if (first) v.select(first, true);
        return first;
    }

    fire(action) {
        if (!action) return;
        const now = performance.now();
        if (now - this.lastActAt < 140) return;
        this.lastActAt = now;
        const v = this.view;
        if (action.type === "nav") { v.stepCard(action.dir); return; }
        if (action.type === "back") { v.back(); return; }
        if (action.type === "focus") {
            if (v.focus.focused) v.focus.exit();
            else v.focus.enter();
            return;
        }
        const c = this.activeCard();
        if (!c) return;
        const btn = action.type === "reveal"
            ? c.querySelector(".cw-reveal")
            : c.querySelector(`.cw-ease.is-${action.ease}`);
        if (btn && !btn.disabled) btn.click();
    }

    tick() {
        this.raf = null;
        const v = this.view, p = v.plugin;
        if (!p.settings.gamepadEnabled) { this.stop(); return; }
        const pads = this.pads();
        if (!pads.length) { this.stop(); return; }

        const ae = v.contentEl?.ownerDocument?.activeElement;
        const canAct = !document.hidden
            && v.activeMode !== "inbox"
            && v.activeMode !== "tutor"
            && v.app.workspace.getActiveViewOfType(this.viewType) === v
            && !(typeof ae?.closest === "function"
                && ae.closest("input, textarea, select, [contenteditable='true']"));

        const activeIndices = new Set();
        for (const pad of pads) {
            activeIndices.add(pad.index);
            const prevBtns = this.prev.get(pad.index) || [];
            const curBtns = pad.buttons.map((b) => !!b?.pressed);
            if (canAct) {
                const c = this.activeCard();
                const opts = { revealed: !!c?.cwState?.st?.revealed, simpleRating: !!p.settings.simpleRating };
                for (let i = 0; i < curBtns.length; i++) {
                    if (curBtns[i] && !prevBtns[i]) {
                        this.fire(mapGamepadAction(i, opts));
                    }
                }
            }
            this.prev.set(pad.index, curBtns);

            const ay = Number(pad.axes?.[1]) || 0;
            const dir = ay < -0.6 ? -1 : ay > 0.6 ? 1 : 0;
            if (Math.abs(ay) < 0.35) this.lastStickDir = 0;
            else if (canAct && dir && dir !== this.lastStickDir) {
                this.lastStickDir = dir;
                this.fire({ type: "nav", dir });
            }
        }
        for (const k of this.prev.keys()) if (!activeIndices.has(k)) this.prev.delete(k);
        this.raf = requestAnimationFrame(() => this.tick());
    }
}
