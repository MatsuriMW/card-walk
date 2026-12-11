import { reducedMotion } from "./dom.js";
import { isSwipeEnabled } from "./gamify.js";
import { t } from "./i18n.js";

const IGNORE_SEL = "button, a, img, input, textarea, select, .cw-crumb, .cw-tutor-drawer, .cw-leech";

export function attachFocusSwipe(view, cardEl, st) {
    let tr = null, badge = null;

    const clearBadge = () => {
        if (badge) { badge.remove(); badge = null; }
    };

    const snapBack = () => {
        clearBadge();
        cardEl.removeClass("is-swiping");
        cardEl.setCssStyles({
            transition: reducedMotion() ? "none" : "transform .18s cubic-bezier(.2,.8,.2,1)",
            transform: "",
            opacity: "",
        });
        setTimeout(() => {
            if (cardEl.isConnected && !st._swipeExit) cardEl.setCssStyles({ transition: "" });
        }, 190);
    };

    const easeFor = (cur) => (cur.axis === "x" ? (cur.dx < 0 ? 1 : 3) : (cur.dy < 0 ? 4 : 2));

    const updateBadge = (ease, ready, simple) => {
        if (!badge) badge = cardEl.createDiv({ cls: "cw-swipe-badge" });
        badge.className = `cw-swipe-badge is-${ease}` + (ready ? " is-ready" : "");
        badge.setText(simple ? t(ease === 1 ? "simpleAgain" : "simpleGood") : t("ease" + ease));
    };

    cardEl.addEventListener("pointerdown", (evt) => {
        const p = view.plugin;
        if (!cardEl.hasClass("is-focus") || st.answered || !isSwipeEnabled(p.settings.swipeGesture, p.mobile)) return;
        if ((evt.pointerType === "mouse" && evt.button !== 0) || evt.shiftKey) return;
        if (typeof evt.target?.closest === "function" && evt.target.closest(IGNORE_SEL)) return;
        tr = { id: evt.pointerId, x0: evt.clientX, y0: evt.clientY, dx: 0, dy: 0, axis: "", moved: false, locked: false, ready: false, type: evt.pointerType };
    });

    cardEl.addEventListener("pointermove", (evt) => {
        if (!tr || evt.pointerId !== tr.id || st.answered || !cardEl.hasClass("is-focus")) return;
        const p = view.plugin, dx = evt.clientX - tr.x0, dy = evt.clientY - tr.y0;
        if (!tr.moved) {
            if (Math.hypot(dx, dy) < 8) return;
            tr.moved = true;
            if (!st.revealed || !st.reviewable) { tr = null; return; }
            const mdEl = cardEl.querySelector(".cw-md");
            const canScrollY = !!(mdEl && mdEl.scrollHeight > mdEl.clientHeight + 4);
            const allowY = !canScrollY && !p.settings.simpleRating;
            const axis = Math.abs(dx) >= Math.abs(dy) ? "x" : "y";
            if (axis === "y" && !allowY) { tr = null; return; }
            if (tr.type === "mouse" && window.getSelection()?.isCollapsed === false) { tr = null; return; }
            tr.axis = axis;
            tr.locked = true;
            cardEl.addClass("is-swiping");
            cardEl.setCssStyles({ transition: "none" });
            try { cardEl.setPointerCapture?.(tr.id); } catch { /* ignore unsupported capture */ }
        }
        if (!tr.locked) return;
        tr.dx = dx;
        tr.dy = dy;
        const ease = easeFor(tr);
        const offset = tr.axis === "x" ? Math.abs(dx) : Math.abs(dy);
        const thresh = tr.axis === "x" ? Math.min(96, Math.max(58, (cardEl.offsetWidth || 260) * 0.28)) : 64;
        const ready = offset >= thresh;
        if (ready && !tr.ready) window.navigator?.vibrate?.(10);
        tr.ready = ready;
        const rot = tr.axis === "x" ? Math.max(-8, Math.min(8, dx / 24)) : 0;
        const ty = tr.axis === "y" ? dy : dy * 0.18;
        cardEl.setCssStyles({ transform: `translate(${Math.round(dx)}px, ${Math.round(ty)}px) rotate(${rot.toFixed(2)}deg)` });
        if (offset >= 24) updateBadge(ease, ready, !!p.settings.simpleRating);
        else clearBadge();
    });

    cardEl.addEventListener("pointerup", (evt) => {
        if (!tr || evt.pointerId !== tr.id) return;
        const cur = tr;
        tr = null;
        if (!cur.moved) {
            if (!st.revealed && !st.answered && window.getSelection()?.isCollapsed !== false) {
                cardEl.querySelector(".cw-reveal")?.click();
            }
            return;
        }
        if (!cur.locked) return;
        try { if (cardEl.hasPointerCapture?.(cur.id)) cardEl.releasePointerCapture(cur.id); } catch { /* ignore */ }
        if (cur.ready) {
            const btn = cardEl.querySelector(`.cw-ease.is-${easeFor(cur)}`);
            if (btn && !btn.disabled) {
                clearBadge();
                cardEl.removeClass("is-swiping");
                st._swipeExit = true;
                cardEl.addClass("is-swipe-fly");
                if (!reducedMotion()) {
                    const tx = cur.axis === "x" ? (cur.dx < 0 ? -260 : 260) : 0;
                    const ty = cur.axis === "y" ? (cur.dy < 0 ? -220 : 220) : 0;
                    cardEl.setCssStyles({ transition: "transform .12s ease-out, opacity .12s ease-out", transform: `translate(${tx}px, ${ty}px)`, opacity: "0" });
                }
                btn.click();
                return;
            }
        }
        snapBack();
    });

    cardEl.addEventListener("pointercancel", (evt) => {
        if (!tr || evt.pointerId !== tr.id) return;
        const locked = tr.locked;
        tr = null;
        if (locked) snapBack();
    });
}
