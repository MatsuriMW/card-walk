import { DEFAULTS } from "./constants.js";

export const fxVol = (s) => {
    const raw = s?.fxVolume;
    const v = raw === "" || raw == null ? DEFAULTS.fxVolume : Number(raw);
    const n = Number.isFinite(v) ? Math.max(0, Math.min(1, v / 100)) : DEFAULTS.fxVolume / 100;
    return Math.pow(n, 1.5);
};

const PACK_SPEC = {
    marimba: { upBase: 523.25, downF: [293.66, 220], hardF: 440, durScale: 1.05 },
    paper: { upBase: 587.33, downF: [260, 175], hardF: 493.88, durScale: 0.7 },
    chime: { upBase: 659.25, downF: [392, 293.66], hardF: 523.25, durScale: 1.25 },
};

const packCfg = (pack) => PACK_SPEC[pack] || null;
const jit = (v, pct) => v * (1 + (Math.random() * 2 - 1) * pct);
const BUS = new WeakMap();

export const AudioFX = {
    ctx: null,
    audio() {
        const C = window.AudioContext || window.webkitAudioContext;
        if (!C) return null;
        if (!this.ctx) this.ctx = new C();
        if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
        return this.ctx;
    },
    bus(ac) {
        const hit = BUS.get(ac);
        if (hit) return hit;
        const comp = ac.createDynamicsCompressor();
        comp.threshold.value = -12;
        comp.knee.value = 14;
        comp.ratio.value = 4;
        comp.attack.value = 0.003;
        comp.release.value = 0.12;
        comp.connect(ac.destination);

        const room = ac.createGain();
        room.gain.value = 1;
        room.connect(comp);
        if (typeof ac.createDelay === "function") {
            const lpf = ac.createBiquadFilter();
            lpf.type = "lowpass";
            lpf.frequency.value = 2400;
            const wet = ac.createGain();
            wet.gain.value = 0.13;
            lpf.connect(wet);
            wet.connect(comp);
            for (const sec of [0.039, 0.068]) {
                const d = ac.createDelay(0.2);
                d.delayTime.value = sec;
                room.connect(d);
                d.connect(lpf);
            }
        }
        const entry = { dry: comp, room };
        BUS.set(ac, entry);
        return entry;
    },
    tone(ac, dest, f0, f1, dur, delay, gain, type = "sine", cut = 0, attack = 0.002) {
        const t0 = ac.currentTime + (delay || 0);
        const safeDur = Math.max(attack + 0.01, dur);
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = type;
        o.frequency.setValueAtTime(Math.max(20, f0), t0);
        if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + safeDur);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + attack);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + safeDur);
        let node = o;
        if (cut) {
            const f = ac.createBiquadFilter();
            f.type = "lowpass";
            f.frequency.value = cut;
            o.connect(f);
            node = f;
        }
        node.connect(g);
        g.connect(dest);
        o.start(t0);
        o.stop(t0 + safeDur + 0.04);
    },
    noise(ac, dest, dur, delay, gain, f0, f1, q = 1, attack = 0.002) {
        const t0 = ac.currentTime + (delay || 0);
        const n = Math.max(1, Math.ceil(ac.sampleRate * dur));
        const buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
        const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
        src.buffer = buf;
        f.type = "bandpass";
        f.Q.value = q;
        f.frequency.setValueAtTime(Math.max(40, f0), t0);
        f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t0 + dur);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + Math.min(attack, dur * 0.4));
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        src.connect(f);
        f.connect(g);
        g.connect(dest);
        src.start(t0);
        src.stop(t0 + dur + 0.02);
    },
    hit(ac, dest, pack, freq, dur, delay, gain, opts = {}) {
        const f = jit(Math.max(20, freq), 0.004), gn = jit(gain, 0.06);
        if (pack === "paper") {
            const pgn = gn * 1.45;
            this.tone(ac, dest, Math.max(95, f * 0.36), Math.max(60, f * 0.18), 0.036, delay, pgn * 0.6, "sine", 0, 0.0018);
            this.noise(ac, dest, 0.014, delay, pgn * 0.48, 2100, 3700, 1.7, 0.0015);
            if (opts.tick !== false) this.noise(ac, dest, 0.01, delay + 0.018, pgn * 0.38, 3200, 4400, 1.8, 0.001);
            this.tone(ac, dest, f, f, Math.min(0.16, dur * 0.55), delay, pgn * 0.45, "sine", 2400, 0.002);
            return;
        }
        if (pack === "chime") {
            const cgn = gn * 0.84;
            this.tone(ac, dest, f, f, dur * 1.15, delay, cgn * 0.46, "sine", 0, 0.002);
            this.tone(ac, dest, f * 1.0023, f * 1.0023, dur * 1.12, delay, cgn * 0.42, "sine", 0, 0.002);
            this.tone(ac, dest, f * 2, f * 2, dur * 0.52, delay, cgn * 0.22, "sine", 0, 0.002);
            this.tone(ac, dest, f * 2.756, f * 2.756, dur * 0.26, delay, cgn * 0.08, "sine", 0, 0.002);
            this.tone(ac, dest, Math.min(12000, f * 4.5), Math.min(12000, f * 4.5), 0.014, delay, cgn * 0.06, "sine", 0, 0.001);
            return;
        }
        this.noise(ac, dest, 0.018, delay, gn * 0.24, Math.min(8000, f * 3.1), Math.min(9000, f * 2.2), 2.4, 0.001);
        this.tone(ac, dest, f * 2.1, f * 1.1, 0.014, delay, gn * 0.16, "sine", 0, 0.001);
        this.tone(ac, dest, f, f, dur, delay, gn * 0.72, "triangle", 2200, 0.002);
        this.tone(ac, dest, f, f, dur * 1.05, delay, gn * 0.32, "sine", 0, 0.002);
        this.tone(ac, dest, f * 3.98, f * 3.98, Math.max(0.04, dur * 0.22), delay, gn * 0.2, "sine", 0, 0.002);
    },
    arp(ac, dest, pack, ratios, baseF, dur, step, gain, opts) {
        ratios.forEach((r, i) => this.hit(ac, dest, pack, baseF * r, dur, i * step, gain, opts));
    },
    reveal(vol, pack) {
        if (!vol) return;
        const ac = this.audio(); if (!ac) return;
        const { dry, room } = this.bus(ac), cfg = packCfg(pack), v = 0.12 * vol;
        if (!cfg) {
            this.noise(ac, dry, 0.15, 0, v, 900, 4200, 0.9, 0.015);
            this.tone(ac, dry, 1318.5, 1318.5, 0.22, 0.08, v * 0.6, "sine", 0, 0.015);
            return;
        }
        if (pack === "paper") {
            this.noise(ac, room, 0.025, 0, v * 0.5, 1200, 2600, 1.4, 0.002);
            this.noise(ac, room, 0.065, 0.02, v * 0.9, 1700, 4900, 1.2, 0.002);
            this.hit(ac, room, pack, cfg.upBase * 2, 0.12, 0.032, v * 0.55, { tick: false });
            return;
        }
        this.noise(ac, room, 0.035, 0, v * 0.45, 750, 1900, 1.1, 0.003);
        this.noise(ac, room, 0.11, 0.018, v * 0.8, 1100, 4400, 0.95, 0.004);
        this.hit(ac, room, pack, cfg.upBase * 2, 0.2 * cfg.durScale, 0.055, v * 0.58);
    },
    erase(vol, pack) {
        if (!vol) return;
        const ac = this.audio(); if (!ac) return;
        const { dry, room } = this.bus(ac), cfg = packCfg(pack), v = 0.15 * vol;
        this.noise(ac, cfg ? room : dry, 0.2, 0, v, 3400, 460, 0.85, 0.003);
        this.hit(ac, cfg ? room : dry, cfg ? pack : "marimba", 180, 0.18, 0.08, v * 0.65, { tick: false });
    },
    up(vol, shift = 0, pack = "classic", tier = 0) {
        if (!vol) return;
        const ac = this.audio(); if (!ac) return;
        const { dry, room } = this.bus(ac), cfg = packCfg(pack);
        const k = Math.pow(2, Math.min(12, Math.max(0, shift)) / 12);
        if (!cfg) {
            const v = 0.17 * vol;
            for (const [f, d] of [[523.25, 0], [659.25, 0.07], [783.99, 0.14], [1046.5, 0.21]]) {
                this.tone(ac, dry, f * k, f * k, 0.32, d, v, "triangle", 0, 0.015);
            }
            this.tone(ac, dry, 1568 * k, 2093 * k, 0.45, 0.27, v * 0.4, "sine", 0, 0.015);
            return;
        }
        const b = cfg.upBase * k, v = 0.15 * vol, step = pack === "paper" ? 0.042 : 0.054;
        const ratios = tier >= 3 ? [0.5, 1, 1.25, 1.5, 2, 2.25] : tier === 2 ? [0.5, 1, 1.25, 1.5, 2] : tier === 1 ? [1, 1.25, 1.5, 2] : [1, 1.5];
        this.arp(ac, room, pack, ratios, b, 0.25 * cfg.durScale, step, v);
    },
    easy(vol, shift = 0, pack = "marimba", tier = 0) {
        if (!vol) return;
        const ac = this.audio(); if (!ac) return;
        const cfg = packCfg(pack) || PACK_SPEC.marimba, { room } = this.bus(ac);
        const k = Math.pow(2, Math.min(12, Math.max(0, shift)) / 12);
        const ratios = tier >= 1 ? [1, 1.5, 2, 2.25, 2.5] : [1, 1.5, 2, 2.5];
        this.arp(ac, room, pack, ratios, cfg.upBase * k, 0.24 * cfg.durScale, 0.036, 0.14 * vol);
    },
    hard(vol, pack = "marimba") {
        if (!vol) return;
        const ac = this.audio(); if (!ac) return;
        const cfg = packCfg(pack) || PACK_SPEC.marimba, { room } = this.bus(ac), v = 0.13 * vol;
        this.hit(ac, room, pack, cfg.hardF, 0.18 * cfg.durScale, 0, v * 0.85, { tick: false });
        this.hit(ac, room, pack, cfg.hardF * 1.1225, 0.22 * cfg.durScale, 0.07, v * 0.9);
    },
    down(vol, pack = "classic") {
        if (!vol) return;
        const ac = this.audio(); if (!ac) return;
        const { dry, room } = this.bus(ac), cfg = packCfg(pack);
        if (!cfg) {
            const v = 0.22 * vol;
            this.tone(ac, dry, 196, 165, 0.46, 0, v, "sine", 700, 0.015);
            this.tone(ac, dry, 131, 110, 0.58, 0.1, v * 0.75, "sine", 480, 0.015);
            return;
        }
        const v = 0.13 * vol;
        this.hit(ac, room, pack, cfg.downF[0], 0.15 * cfg.durScale, 0, v * 0.85, { tick: false });
        this.hit(ac, room, pack, cfg.downF[1], 0.19 * cfg.durScale, 0.065, v * 0.75, { tick: false });
    },
    flowUp(vol, tier = 1, pack = "marimba") {
        if (!vol) return;
        const ac = this.audio(); if (!ac) return;
        const cfg = packCfg(pack) || PACK_SPEC.marimba, { room } = this.bus(ac);
        const st = tier >= 3 ? 7 : tier === 2 ? 4 : 0;
        const b = cfg.upBase * Math.pow(2, st / 12);
        this.arp(ac, room, pack, [1, 1.25, 1.5, 2], b, 0.28 * cfg.durScale, 0.048, 0.15 * vol);
    },
    rescue(vol, pack = "marimba") {
        if (!vol) return;
        const ac = this.audio(); if (!ac) return;
        const cfg = packCfg(pack) || PACK_SPEC.marimba, { room } = this.bus(ac);
        this.arp(ac, room, pack, [0.75, 1, 1.25, 1.5, 2], cfg.upBase, 0.29 * cfg.durScale, 0.052, 0.15 * vol);
    },
    milestone(vol, pack = "marimba") {
        if (!vol) return;
        const ac = this.audio(); if (!ac) return;
        const cfg = packCfg(pack) || PACK_SPEC.marimba, { room } = this.bus(ac), v = 0.145 * vol;
        this.hit(ac, room, pack, cfg.upBase * 0.5, 0.45 * cfg.durScale, 0, v * 0.75, { tick: false });
        this.arp(ac, room, pack, [1, 1.25, 1.5, 2, 2.25, 2.5], cfg.upBase, 0.36 * cfg.durScale, 0.048, v);
    },
    burn(vol, pack = "marimba") {
        if (!vol) return;
        const ac = this.audio(); if (!ac) return;
        const cfg = packCfg(pack) || PACK_SPEC.marimba, { room } = this.bus(ac), v = 0.14 * vol;
        this.hit(ac, room, "chime", cfg.upBase * 0.5, 0.55 * cfg.durScale, 0, v * 0.7);
        this.hit(ac, room, "chime", cfg.upBase * 0.75, 0.5 * cfg.durScale, 0.04, v * 0.65);
        this.arp(ac, room, "chime", [1, 1.5, 2, 3], cfg.upBase, 0.44 * cfg.durScale, 0.06, v * 0.85);
    },
    quest(vol, pack = "marimba") {
        if (!vol) return;
        const ac = this.audio(); if (!ac) return;
        const cfg = packCfg(pack) || PACK_SPEC.marimba, { room } = this.bus(ac), v = 0.13 * vol;
        this.noise(ac, room, 0.014, 0, v * 0.5, 1800, 3200, 1.5, 0.001);
        this.arp(ac, room, pack, [1.5, 2], cfg.upBase, 0.25 * cfg.durScale, 0.055, v);
    },
    stamp(vol, pack = "marimba") {
        if (!vol) return;
        const ac = this.audio(); if (!ac) return;
        const cfg = packCfg(pack) || PACK_SPEC.marimba, { room } = this.bus(ac), v = 0.14 * vol;
        this.noise(ac, room, 0.022, 0, v * 0.55, 850, 2400, 1.4, 0.0015);
        this.hit(ac, room, pack, cfg.upBase * 0.5, 0.16 * cfg.durScale, 0, v * 0.72, { tick: false });
        this.arp(ac, room, pack, [1, 1.5, 2], cfg.upBase, 0.24 * cfg.durScale, 0.044, v * 0.88);
    },
    star(vol, pack = "marimba") {
        if (!vol) return;
        const ac = this.audio(); if (!ac) return;
        const cfg = packCfg(pack) || PACK_SPEC.marimba, { room } = this.bus(ac), v = 0.145 * vol;
        this.arp(ac, room, pack, [1, 1.25, 1.5, 2], cfg.upBase, 0.28 * cfg.durScale, 0.042, v * 0.85);
        this.arp(ac, room, "chime", [2, 2.5, 3], cfg.upBase, 0.34 * cfg.durScale, 0.055, v * 0.65);
    },
    halfway(vol, pack = "marimba") {
        if (!vol) return;
        const ac = this.audio(); if (!ac) return;
        const cfg = packCfg(pack) || PACK_SPEC.marimba, { room } = this.bus(ac), v = 0.125 * vol;
        this.arp(ac, room, pack, [1, 1.25, 1.5], cfg.upBase, 0.24 * cfg.durScale, 0.048, v);
    },
    goal(vol, pack = "classic") {
        if (!vol) return;
        const ac = this.audio(); if (!ac) return;
        const { dry, room } = this.bus(ac), cfg = packCfg(pack), v = 0.13 * vol;
        if (!cfg) {
            for (const [f, d] of [[261.63, 0], [329.63, 0.05], [392, 0.1], [523.25, 0.15]]) {
                this.tone(ac, dry, f, f, 1.3, d, v, "triangle", 2400, 0.015);
            }
            [1046.5, 1318.5, 1568, 2093, 2637].forEach((f, i) => this.tone(ac, dry, f, f, 0.28, 0.25 + i * 0.07, v * 0.5, "sine", 0, 0.015));
            return;
        }
        this.arp(ac, room, pack, [0.5, 0.75, 1, 1.25, 1.5], cfg.upBase, 0.55 * cfg.durScale, 0.045, v * 0.85);
        this.arp(ac, room, "chime", [2, 2.25, 2.5, 3], cfg.upBase, 0.36 * cfg.durScale, 0.065, v * 0.55);
    },
    preview(vol, pack = "marimba") {
        if (!vol) return;
        this.reveal(vol, pack);
        setTimeout(() => this.up(vol, 0, pack, 0), 360);
        setTimeout(() => this.up(vol, 4, pack, 1), 780);
        setTimeout(() => this.easy(vol, 7, pack, 2), 1180);
        setTimeout(() => this.rescue(vol, pack), 1620);
        setTimeout(() => this.down(vol, pack), 2150);
    },
};
