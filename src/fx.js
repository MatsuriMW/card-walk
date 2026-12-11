import { AudioFX, fxVol } from "./audio-fx.js";
import { GLIDE_EASE } from "./constants.js";
import { reducedMotion } from "./dom.js";

export { fxVol };

const PALETTES = {
    again: ["#e0a53c", "#d67a6b", "#c98a1b", "#e8b88a"],
    hard: ["#e0a53c", "#f0b84c", "#c89b54", "#ffe09a"],
    good: ["#3fa877", "#5cc495", "#ffd166", "#78e08f"],
    easy: ["#48dbfb", "#70e6ff", "#ffd166", "#a29bfe", "#fff2a6"],
    rescue: ["#1dd1a1", "#5cc495", "#ffd166", "#fff2a6"],
    milestone: ["#ffd166", "#f6b93b", "#fff2a6", "#ff9f43", "#78e08f"],
    burn: ["#ffd166", "#f6b93b", "#fff2a6", "#ff9f43", "#78e08f"],
    star: ["#ffd166", "#fff2a6", "#f6b93b", "#ff9f43", "#5cc495"],
    stamp: ["#5cc495", "#1dd1a1", "#ffd166", "#78e08f"],
    up: ["#ffd166", "#ff9f43", "#ff6b6b", "#1dd1a1", "#48dbfb"],
    down: ["#8b97a6", "#6b7785", "#9a8074", "#7d6b6b"],
};

const STAGES = new WeakMap();

function drawStar(g, x, y, r, rot) {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.beginPath();
    for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const rad = i % 2 === 0 ? r * 1.45 : r * 0.45;
        if (i === 0) g.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else g.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    g.closePath();
    g.fill();
    g.restore();
}

function ensureStage() {
    const doc = window.activeDocument || document, win = doc.defaultView || window;
    let st = STAGES.get(doc);
    if (!st || !st.cv.isConnected) {
        const cv = doc.createElement("canvas");
        cv.className = "cw-fx";
        doc.body.appendChild(cv);
        st = { cv, g: cv.getContext("2d"), ps: [], rings: [], comets: [], raf: null, last: 0, W: 0, H: 0, dpr: 1 };
        STAGES.set(doc, st);
    }
    const dpr = win.devicePixelRatio || 1, W = win.innerWidth, H = win.innerHeight;
    if (st.W !== W || st.H !== H || st.dpr !== dpr) {
        st.W = W; st.H = H; st.dpr = dpr;
        st.cv.width = W * dpr;
        st.cv.height = H * dpr;
        st.cv.setCssStyles({ width: W + "px", height: H + "px" });
    }
    if (st.raf == null) {
        st.last = performance.now();
        const step = (now) => {
            const k = Math.min(34, Math.max(4, now - st.last)) / 16.7;
            st.last = now;
            const g = st.g;
            g.setTransform(st.dpr, 0, 0, st.dpr, 0, 0);
            g.clearRect(0, 0, st.W, st.H);

            for (let i = st.rings.length - 1; i >= 0; i--) {
                const r = st.rings[i];
                if (r.delay > 0) { r.delay -= k * 16.7; continue; }
                r.rad += r.speed * k;
                if (r.rad >= r.max) { st.rings.splice(i, 1); continue; }
                const p = 1 - r.rad / r.max;
                g.globalAlpha = r.alpha * p;
                g.strokeStyle = r.color;
                g.lineWidth = 2.2 * p + 0.5;
                g.beginPath();
                g.arc(r.x, r.y, r.rad, 0, 6.2832);
                g.stroke();
            }

            for (let i = st.comets.length - 1; i >= 0; i--) {
                const c = st.comets[i];
                c.t = Math.min(1, c.t + (k * 16.7) / c.dur);
                const ease = c.t * c.t * (2.6 - 1.6 * c.t);
                const u = 1 - ease;
                const x = u * u * c.x0 + 2 * u * ease * c.cx + ease * ease * c.x1;
                const y = u * u * c.y0 + 2 * u * ease * c.cy + ease * ease * c.y1;
                c.trail.push({ x, y });
                if (c.trail.length > 6) c.trail.shift();
                c.trail.forEach((pt, idx) => {
                    const f = (idx + 1) / c.trail.length;
                    g.globalAlpha = f * 0.72;
                    g.fillStyle = c.color;
                    g.beginPath();
                    g.arc(pt.x, pt.y, 1.4 + f * (c.gold ? 2.8 : 2.1), 0, 6.2832);
                    g.fill();
                });
                g.globalAlpha = 0.95;
                g.fillStyle = "#fff8dc";
                g.beginPath();
                g.arc(x, y, c.gold ? 3 : 2.3, 0, 6.2832);
                g.fill();
                if (c.t >= 1) {
                    st.comets.splice(i, 1);
                    st.rings.push({ x: c.x1, y: c.y1, rad: 1, max: c.gold ? 28 : 20, speed: 2.3, alpha: 0.7, color: c.color, delay: 0 });
                    for (let j = 0; j < 6; j++) {
                        const a = (Math.PI * 2 * j) / 6 + Math.random() * 0.4, sp = 1.2 + Math.random() * 1.6;
                        st.ps.push({ kind: "dot", x: c.x1, y: c.y1, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 1.8, c: c.color, life: 1, dec: 0.045, grav: 0.03, drag: 0.92, a: 0, va: 0 });
                    }
                    c.onArrive?.();
                }
            }

            for (let i = st.ps.length - 1; i >= 0; i--) {
                const p = st.ps[i];
                if (p.delay > 0) { p.delay -= k * 16.7; continue; }
                p.x += p.vx * k;
                p.y += p.vy * k;
                p.vy += p.grav * k;
                if (p.maxVy && p.vy > p.maxVy) p.vy = p.maxVy;
                const d = Math.pow(p.drag, k);
                p.vx *= d;
                p.vy *= d;
                p.a += p.va * k;
                if (p.wobble) p.x += Math.sin(p.a) * 0.55 * k;
                p.life -= p.dec * k;
                if (p.life <= 0 || p.y > st.H + 24) { st.ps.splice(i, 1); continue; }
                g.globalAlpha = Math.min(1, p.life * (p.kind === "ribbon" ? 1.5 : 1.2)) * (p.alpha ?? 1);
                g.fillStyle = p.c;
                if (p.kind === "ribbon") {
                    g.save();
                    g.translate(p.x, p.y);
                    g.rotate(p.a);
                    const fh = p.h * Math.abs(Math.cos(p.a * 1.7)) + 1;
                    g.fillRect(-p.w / 2, -fh / 2, p.w, fh);
                    g.restore();
                } else if (p.kind === "star") {
                    drawStar(g, p.x, p.y, p.r * (0.45 + p.life * 0.7), p.a);
                } else if (p.kind === "streak") {
                    const ang = Math.atan2(p.vy, p.vx), len = Math.max(3, Math.hypot(p.vx, p.vy) * 2.5);
                    g.save();
                    g.translate(p.x, p.y);
                    g.rotate(ang);
                    g.beginPath();
                    g.ellipse(0, 0, len, p.r * 0.72, 0, 0, 6.2832);
                    g.fill();
                    g.restore();
                } else {
                    g.beginPath();
                    g.arc(p.x, p.y, p.r * (p.life * 0.7 + 0.3), 0, 6.2832);
                    g.fill();
                }
            }

            if (st.ps.length || st.rings.length || st.comets.length) {
                st.raf = requestAnimationFrame(step);
            } else {
                st.raf = null;
                st.cv.remove();
            }
        };
        st.raf = requestAnimationFrame(step);
    }
    return st;
}

export const FX = {
    reveal: (vol, pack) => AudioFX.reveal(vol, pack),
    erase: (vol, pack) => AudioFX.erase(vol, pack),
    up: (vol, shift = 0, pack = "classic", tier = 0) => AudioFX.up(vol, shift, pack, tier),
    easy: (vol, shift = 0, pack = "marimba", tier = 0) => AudioFX.easy(vol, shift, pack, tier),
    hard: (vol, pack = "marimba") => AudioFX.hard(vol, pack),
    down: (vol, pack = "classic") => AudioFX.down(vol, pack),
    flowUp: (vol, tier = 1, pack = "marimba") => AudioFX.flowUp(vol, tier, pack),
    rescue: (vol, pack = "marimba") => AudioFX.rescue(vol, pack),
    milestone: (vol, pack = "marimba") => AudioFX.milestone(vol, pack),
    burn: (vol, pack = "marimba") => AudioFX.burn(vol, pack),
    quest: (vol, pack = "marimba") => AudioFX.quest(vol, pack),
    stamp: (vol, pack = "marimba") => AudioFX.stamp(vol, pack),
    star: (vol, pack = "marimba") => AudioFX.star(vol, pack),
    halfway: (vol, pack = "marimba") => AudioFX.halfway(vol, pack),
    goal: (vol, pack = "classic") => AudioFX.goal(vol, pack),
    preview: (vol, pack = "marimba") => AudioFX.preview(vol, pack),

    _lastFloatAt: 0,
    _lastFloatY: 0,
    _floatStack: 0,
    float(rect, text, cls = "") {
        if (reducedMotion() || !rect) return;
        const now = Date.now();
        if (now - this._lastFloatAt < 460 && Math.abs(rect.top - this._lastFloatY) < 42) {
            this._floatStack = (this._floatStack + 1) % 4;
        } else {
            this._floatStack = 0;
        }
        this._lastFloatAt = now;
        this._lastFloatY = rect.top;
        const el = (window.activeDocument || document).body.createDiv({ cls: cls ? `cw-float ${cls}` : "cw-float", text });
        el.setCssStyles({ left: rect.left + rect.width / 2 + "px", top: rect.top - this._floatStack * 22 + "px" });
        el.animate?.([
            { transform: "translate(-50%, 6px) scale(.58)", opacity: 0 },
            { transform: "translate(-50%, -16px) scale(1.15)", opacity: 1, offset: 0.2 },
            { transform: "translate(-50%, -25px) scale(1)", opacity: 1, offset: 0.58 },
            { transform: "translate(-50%, -50px) scale(.95)", opacity: 0 },
        ], { duration: 1180, easing: GLIDE_EASE });
        setTimeout(() => el.remove(), 1220);
    },

    confetti(rect) {
        if (reducedMotion() || !rect) return;
        const st = ensureStage(), cols = PALETTES.up;
        for (let i = 0; i < 74; i++) {
            const wave2 = i >= 48;
            st.ps.push({
                kind: wave2 && i % 3 === 0 ? "star" : "ribbon",
                x: rect.left + Math.random() * Math.max(12, rect.width), y: rect.top - 2,
                vx: (Math.random() - 0.5) * (wave2 ? 4.4 : 3.4), vy: -2.4 - Math.random() * (wave2 ? 4.2 : 3.4),
                w: 4 + Math.random() * 4, h: 7 + Math.random() * 5, r: 3.2, a: Math.random() * 6.28, va: (Math.random() - 0.5) * 0.34,
                c: cols[i % cols.length], life: 1, dec: wave2 ? 0.0055 : 0.007, grav: 0.085, maxVy: 3.1, drag: 0.99, wobble: true,
                delay: wave2 ? 180 : 0,
            });
        }
    },

    burst(rect, up, gold = false, kind = "") {
        if (reducedMotion() || !rect) return;
        const st = ensureStage(), ox = rect.left + rect.width / 2, oy = rect.top + rect.height / 2;
        const cols = PALETTES[kind] || (gold ? PALETTES.milestone : up ? PALETTES.up : PALETTES.down);
        const big = gold || kind === "milestone" || kind === "burn" || kind === "rescue" || kind === "star";
        const stars = big || kind === "easy" || kind === "stamp";
        const N = big ? 34 : kind === "easy" || kind === "stamp" ? 28 : up ? 24 : 14;
        for (let i = 0; i < N; i++) {
            const a = up ? (Math.PI * 2 * i) / N + Math.random() * 0.38 : Math.PI * (0.14 + Math.random() * 0.72);
            const sp = (big ? 2.4 : kind === "easy" ? 2.2 : up ? 1.8 : 0.7) + Math.random() * (up ? 3.6 : 1.4);
            st.ps.push({
                kind: stars && i % 3 === 0 ? "star" : up && i % 2 === 0 ? "streak" : "dot",
                x: ox, y: oy, vx: Math.cos(a) * sp, vy: up ? Math.sin(a) * sp - (kind === "easy" ? 0.6 : 0) : Math.abs(Math.sin(a)) * sp + 0.4,
                r: big ? 2.2 + Math.random() * 2.2 : up ? 1.7 + Math.random() * 2 : 1.3 + Math.random() * 1.4,
                a: Math.random() * 6.28, va: (Math.random() - 0.5) * 0.2,
                c: cols[i % cols.length], life: 1, dec: big ? 0.014 : 0.018 + Math.random() * 0.01,
                grav: up ? 0.068 : 0.095, drag: up ? 0.955 : 0.97, alpha: up ? 1 : 0.6, delay: 0,
            });
        }
        if (up) {
            st.rings.push({ x: ox, y: oy, rad: 2, max: big ? 60 : 44, speed: 2.7, alpha: 0.55, color: cols[0], delay: 0 });
            if (big) st.rings.push({ x: ox, y: oy, rad: 1, max: 46, speed: 2.2, alpha: 0.42, color: "#fff2a6", delay: 80 });
        }
    },

    sparkTo(fromRect, toRect, { color = "#5cc495", gold = false, onArrive } = {}) {
        if (!fromRect || !toRect) { onArrive?.(); return; }
        if (reducedMotion()) { onArrive?.(); return; }
        const st = ensureStage();
        const x0 = fromRect.left + fromRect.width / 2, y0 = fromRect.top + fromRect.height / 2;
        const x1 = toRect.left + toRect.width / 2, y1 = toRect.top + toRect.height / 2;
        const cx = (x0 + x1) / 2 + (x1 < x0 ? -36 : 36), cy = Math.min(y0, y1) - 28;
        st.comets.push({ x0, y0, cx, cy, x1, y1, t: 0, dur: 310, color, gold, trail: [], onArrive });
    },

    pulsePill(el) {
        if (!el?.isConnected || reducedMotion()) return;
        el.animate?.([
            { transform: "scale(1)" },
            { transform: "scale(1.22)", offset: 0.35 },
            { transform: "scale(.96)", offset: 0.72 },
            { transform: "scale(1)" },
        ], { duration: 300, easing: GLIDE_EASE });
    },

    cardReveal(cardEl, bodyEl, rowEl) {
        if (reducedMotion()) return;
        cardEl?.animate?.([
            { transform: "scale(.988)" },
            { transform: "perspective(800px) rotateX(-2.2deg) translateY(-2px) scale(1.006)", offset: 0.42 },
            { transform: "none" },
        ], { duration: 230, easing: GLIDE_EASE });
        bodyEl?.animate?.([{ opacity: 0.38, transform: "translateY(4px)" }, { opacity: 1, transform: "none" }], { duration: 190, easing: GLIDE_EASE });
        if (rowEl) {
            [...rowEl.children].forEach((b, i) => b.animate?.([
                { opacity: 0, transform: "translateY(6px) scale(.86)" },
                { opacity: 1, transform: "translateY(-1px) scale(1.04)", offset: 0.65 },
                { opacity: 1, transform: "none" },
            ], { duration: 220, delay: i * 26, easing: GLIDE_EASE, fill: "backwards" }));
        }
    },

    cardReact(cardEl, kind) {
        if (!cardEl?.isConnected) return;
        const cls = kind === "big" ? "is-react-gold" : `is-react-${kind}`;
        cardEl.addClass(cls);
        setTimeout(() => cardEl.removeClass(cls), kind === "big" ? 620 : 440);
        if (reducedMotion() || !cardEl.animate) return;
        const kf = kind === "big"
            ? [{ transform: "scale(.97)" }, { transform: "translateY(-5px) scale(1.022)", offset: 0.4 }, { transform: "none" }]
            : kind === "easy"
                ? [{ transform: "scale(.985)" }, { transform: "translateY(-6px) rotate(-0.7deg) scale(1.014)", offset: 0.45 }, { transform: "none" }]
                : kind === "good"
                    ? [{ transform: "scale(.982)" }, { transform: "translateY(-3px) scale(1.012)", offset: 0.42 }, { transform: "none" }]
                    : kind === "hard"
                        ? [{ transform: "scale(1)" }, { transform: "translateY(2px) scale(.988)", offset: 0.38 }, { transform: "none" }]
                        : [{ transform: "translateY(0)" }, { transform: "translateY(3px) rotate(0.45deg)", offset: 0.35 }, { transform: "translateY(-1px)", offset: 0.7 }, { transform: "none" }];
        cardEl.animate(kf, { duration: kind === "big" ? 380 : 290, easing: GLIDE_EASE });
    },

    cardDeal(cardEl) {
        if (reducedMotion() || !cardEl?.animate) return;
        cardEl.animate([
            { opacity: 0, transform: "translateY(15px) scale(.982)" },
            { opacity: 1, transform: "translateY(-2px) scale(1.003)", offset: 0.68 },
            { opacity: 1, transform: "none" },
        ], { duration: 270, easing: GLIDE_EASE });
    },

    hopWalker(goalEl) {
        if (!goalEl?.isConnected || reducedMotion()) return;
        goalEl.querySelector(".cw-trail-walker")?.animate?.([
            { transform: "translate(-50%, -50%) scale(1)" },
            { transform: "translate(-50%, -82%) scale(1.42, .82)", offset: 0.34 },
            { transform: "translate(-50%, -44%) scale(.88, 1.24)", offset: 0.68 },
            { transform: "translate(-50%, -50%) scale(1)" },
        ], { duration: 340, easing: GLIDE_EASE });
        goalEl.querySelector(".cw-flow-pill")?.animate?.([
            { transform: "scale(1)" }, { transform: "scale(1.16)", offset: 0.38 }, { transform: "scale(1)" },
        ], { duration: 300, easing: GLIDE_EASE });
        goalEl.querySelector(".cw-goal-text")?.animate?.([
            { transform: "scale(1)" }, { transform: "scale(1.14)", offset: 0.38 }, { transform: "scale(1)" },
        ], { duration: 300, easing: GLIDE_EASE });
    },
};
