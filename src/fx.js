import { reducedMotion } from "./dom.js";

export const fxVol = (s) => {
    const v = Number(s?.fxVolume);
    return Number.isFinite(v) ? Math.max(0, Math.min(1, v / 100)) : 0.55;
};

// 提示音用 Web Audio 现场合成，不带音频文件；小烟花是一块铺满窗口的 canvas，pointer-events 关掉，点完就删
export const FX = {
    ctx: null,
    audio() {
        const C = window.AudioContext || window.webkitAudioContext;
        if (!C) return null;
        if (!this.ctx) this.ctx = new C();
        if (this.ctx.state === "suspended") this.ctx.resume();
        return this.ctx;
    },
    note(ac, f0, f1, dur, delay, gain, type, cut) {
        const t0 = ac.currentTime + (delay || 0);
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = type || "sine";
        o.frequency.setValueAtTime(f0, t0);
        if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        let node = o;
        if (cut) {
            const f = ac.createBiquadFilter();
            f.type = "lowpass";
            f.frequency.value = cut;
            o.connect(f);
            node = f;
        }
        node.connect(g);
        g.connect(ac.destination);
        o.start(t0);
        o.stop(t0 + dur + 0.05);
    },
    noise(ac, dur, delay, gain, f0, f1, q) {
        const t0 = ac.currentTime + (delay || 0);
        const n = Math.ceil(ac.sampleRate * dur), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
        const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
        src.buffer = buf;
        f.type = "bandpass";
        f.Q.value = q || 1;
        f.frequency.setValueAtTime(f0, t0);
        f.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + dur * 0.25);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        src.connect(f);
        f.connect(g);
        g.connect(ac.destination);
        src.start(t0);
        src.stop(t0 + dur + 0.02);
    },
    reveal(vol) {
        if (!vol) return;
        const ac = this.audio(); if (!ac) return;
        const v = 0.12 * vol;
        this.noise(ac, 0.15, 0, v, 900, 4200, 0.9);
        this.note(ac, 1318.5, 1318.5, 0.22, 0.08, v * 0.6, "sine");
    },
    erase(vol) {
        if (!vol) return;
        const ac = this.audio(); if (!ac) return;
        const v = 0.16 * vol;
        this.noise(ac, 0.24, 0, v, 3800, 450, 0.8);
        this.note(ac, 180, 90, 0.18, 0.13, v * 0.8, "sine", 500);
    },
    up(vol, shift = 0) {
        if (!vol) return;
        const ac = this.audio(); if (!ac) return;
        const v = 0.17 * vol, k = Math.pow(2, Math.min(12, shift) / 12);
        for (const [f, d] of [[523.25, 0], [659.25, 0.07], [783.99, 0.14], [1046.5, 0.21]]) {
            this.note(ac, f * k, f * k, 0.32, d, v, "triangle");
        }
        this.note(ac, 1568 * k, 2093 * k, 0.45, 0.27, v * 0.4, "sine");
    },
    goal(vol) {
        if (!vol) return;
        const ac = this.audio(); if (!ac) return;
        const v = 0.13 * vol;
        for (const [f, d] of [[261.63, 0], [329.63, 0.05], [392, 0.1], [523.25, 0.15]]) {
            this.note(ac, f, f, 1.3, d, v, "triangle", 2400);
        }
        [1046.5, 1318.5, 1568, 2093, 2637].forEach((f, i) => this.note(ac, f, f, 0.28, 0.25 + i * 0.07, v * 0.5, "sine"));
    },
    down(vol) {
        if (!vol) return;
        const ac = this.audio(); if (!ac) return;
        const v = 0.22 * vol;
        this.note(ac, 196, 165, 0.46, 0, v, "sine", 700);
        this.note(ac, 131, 110, 0.58, 0.1, v * 0.75, "sine", 480);
    },
    float(rect, text) {
        const el = (window.activeDocument || document).body.createDiv({ cls: "cw-float", text });
        el.setCssStyles({ left: rect.left + rect.width / 2 + "px", top: rect.top + "px" });
        el.animate?.([
            { transform: "translate(-50%, 0) scale(.8)", opacity: 0 },
            { transform: "translate(-50%, -18px) scale(1.05)", opacity: 1, offset: 0.25 },
            { transform: "translate(-50%, -46px) scale(1)", opacity: 0 },
        ], { duration: 1100, easing: "cubic-bezier(.2,.8,.2,1)" });
        setTimeout(() => el.remove(), 1150);
    },
    canvas() {
        const doc = window.activeDocument || document, win = doc.defaultView || window;
        const cv = doc.createElement("canvas");
        cv.className = "cw-fx";
        const dpr = win.devicePixelRatio || 1, W = win.innerWidth, H = win.innerHeight;
        cv.width = W * dpr;
        cv.height = H * dpr;
        cv.setCssStyles({ width: W + "px", height: H + "px" });
        doc.body.appendChild(cv);
        const g = cv.getContext("2d");
        g.scale(dpr, dpr);
        return { cv, g, W, H };
    },
    confetti(rect) {
        if (reducedMotion()) return;
        const { cv, g, W, H } = this.canvas();
        const cols = ["#ffd166", "#ff9f43", "#ff6b6b", "#1dd1a1", "#48dbfb", "#a29bfe", "#3fa877"];
        const ps = Array.from({ length: 70 }, (_, i) => ({
            x: rect.left + Math.random() * rect.width, y: rect.top - 4,
            vx: (Math.random() - 0.5) * 3.2, vy: -2.5 - Math.random() * 3.5,
            w: 4 + Math.random() * 4, h: 7 + Math.random() * 5, a: Math.random() * 6.28, va: (Math.random() - 0.5) * 0.35,
            c: cols[i % cols.length], life: 1, dec: 0.006 + Math.random() * 0.005,
        }));
        let last = performance.now();
        const step = (now) => {
            const k = Math.min(34, now - last) / 16.7; last = now;
            g.clearRect(0, 0, W, H);
            let alive = false;
            for (const p of ps) {
                if (p.life <= 0 || p.y > H + 20) continue;
                p.vy += 0.09 * k; p.vx *= 0.99; p.vy = Math.min(p.vy, 3.2);
                p.x += (p.vx + Math.sin(p.a) * 0.6) * k; p.y += p.vy * k; p.a += p.va * k; p.life -= p.dec * k;
                alive = true;
                g.save(); g.globalAlpha = Math.min(1, p.life * 1.6); g.translate(p.x, p.y); g.rotate(p.a);
                g.fillStyle = p.c;
                g.fillRect(-p.w / 2, -p.h / 2 * Math.abs(Math.cos(p.a * 1.7)), p.w, p.h * Math.abs(Math.cos(p.a * 1.7)) + 1);
                g.restore();
            }
            if (alive) requestAnimationFrame(step); else cv.remove();
        };
        requestAnimationFrame(step);
        setTimeout(() => cv.remove(), 4500);
    },
    burst(rect, up) {
        const { cv, g, W, H } = this.canvas();
        const ox = rect.left + rect.width / 2, oy = rect.top + rect.height / 2;
        const cols = up ? ["#ffd166", "#ff9f43", "#ff6b6b", "#1dd1a1", "#48dbfb"] : ["#8b97a6", "#6b7785", "#9a8074", "#7d6b6b"];
        const N = up ? 26 : 13, ps = [];
        for (let i = 0; i < N; i++) {
            const a = up ? (Math.PI * 2 * i) / N + Math.random() * 0.4 : Math.PI * (0.12 + Math.random() * 0.76);
            const sp = up ? 1.8 + Math.random() * 3.4 : 0.6 + Math.random() * 1.5;
            ps.push({
                x: ox, y: oy, vx: Math.cos(a) * sp, vy: up ? Math.sin(a) * sp : Math.abs(Math.sin(a)) * sp + 0.5,
                r: up ? 1.6 + Math.random() * 2.2 : 1.2 + Math.random() * 1.5, c: cols[i % cols.length], life: 1, dec: 0.016 + Math.random() * 0.012,
            });
        }
        let ring = up ? 0 : -1, last = performance.now();
        const step = (now) => {
            const k = Math.min(34, now - last) / 16.7; last = now;
            g.clearRect(0, 0, W, H);
            if (ring >= 0) {
                ring += 2.6 * k;
                if (ring < 42) {
                    g.globalAlpha = 0.5 * (1 - ring / 42);
                    g.strokeStyle = "#ffd166"; g.lineWidth = 2 * (1 - ring / 42) + 0.5;
                    g.beginPath(); g.arc(ox, oy, ring, 0, 6.2832); g.stroke();
                } else ring = -1;
            }
            let alive = false;
            for (const p of ps) {
                if (p.life <= 0) continue;
                p.x += p.vx * k; p.y += p.vy * k;
                p.vy += (up ? 0.075 : 0.1) * k;
                p.vx *= up ? 0.985 : 0.995; p.vy *= 0.985;
                p.life -= p.dec * k;
                if (p.life <= 0) continue;
                alive = true;
                g.globalAlpha = Math.min(1, p.life) * (up ? 1 : 0.5);
                g.fillStyle = p.c;
                g.beginPath(); g.arc(p.x, p.y, p.r * (up ? p.life + 0.3 : 1), 0, 6.2832); g.fill();
            }
            if (alive || ring >= 0) requestAnimationFrame(step); else cv.remove();
        };
        requestAnimationFrame(step);
        setTimeout(() => cv.remove(), 2000);
    },
};
