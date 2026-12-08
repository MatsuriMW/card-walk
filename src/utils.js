export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const withTimeout = (promise, ms, msg = "timeout") => {
    let timer;
    const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(msg)), ms);
    });
    return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
};

// 不依赖 Node 的短哈希（FNV-1a），手机和电脑算出来一样
export function fnv(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 0x01000193);
    }
    return (h >>> 0).toString(36);
}

export const split = (v) => String(v || "").split(/[,，\n]/).map((x) => x.trim()).filter(Boolean);

export const escapeRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const trimSlash = (s) => String(s || "").replace(/\/+$/, "");
export const trimSlashes = (s) => String(s || "").replace(/^\/+|\/+$/g, "");
export const withTrailingSlash = (s) => String(s || "").replace(/\/?$/, "/");

export const posNum = (v, min = 1, fallback = min) => {
    const n = Number(v);
    return Number.isFinite(n) && n >= min ? n : fallback;
};

export const shortErr = (e, max = 80) => String(e?.message || e || "").slice(0, max);

export const omitId = ({ id: _id, ...rest }) => rest;

export const isTerminalAnswer = (x) => x?.state === "applied" || x?.state === "rejected";

// HGETALL 的结果是 [键, 值, 键, 值…]，值是 JSON
export function parseHash(arr) {
    const o = {};
    for (let i = 0; arr && i + 1 < arr.length; i += 2) {
        try { o[arr[i]] = JSON.parse(arr[i + 1]); } catch { /* 坏的一条跳过 */ }
    }
    return o;
}

// 可复现的随机数：同一天同一个种子，抽到的东西一样（刷新不变，点「重新抽」才变）
export function rng(seedStr) {
    let h = 1779033703 ^ seedStr.length;
    for (let i = 0; i < seedStr.length; i++) {
        h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353);
        h = (h << 13) | (h >>> 19);
    }
    return () => {
        h = Math.imul(h ^ (h >>> 16), 2246822507);
        h = Math.imul(h ^ (h >>> 13), 3266489909);
        h ^= h >>> 16;
        return (h >>> 0) / 4294967296;
    };
}

// 加权打乱：权重大的更容易排到前面（每项取 rand^(1/w) 从大到小排，等于按权重不放回地抽）
export function weightedShuffle(arr, rand, weight) {
    return arr
        .map((x) => [Math.pow(rand(), 1 / Math.max(weight(x), 1e-6)), x])
        .sort((a, b) => b[0] - a[0])
        .map((x) => x[1]);
}
