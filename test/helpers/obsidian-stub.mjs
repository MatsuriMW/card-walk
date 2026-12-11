export const notices = [];

export function clearNotices() {
    notices.length = 0;
}

export class Notice {
    constructor(msg, timeout) {
        this.msg = msg;
        this.timeout = timeout;
        notices.push({ msg, timeout });
    }
}

export const Keymap = {
    isModEvent: (evt) => !!(evt?.metaKey || evt?.ctrlKey),
};

export const EditorView = {
    scrollIntoView: () => ({}),
};

let reqHandler = async () => {
    throw new Error("requestUrl mock not set");
};

export function setRequestUrl(fn) {
    reqHandler = fn || (async () => {
        throw new Error("requestUrl mock not set");
    });
}

export async function requestUrl(opts) {
    return reqHandler(opts);
}

export function createFetchRequestUrl() {
    return async (opts) => {
        const res = await fetch(opts.url, {
            method: opts.method || "GET",
            headers: {
                ...(opts.contentType && { "Content-Type": opts.contentType }),
                ...opts.headers,
            },
            body: opts.body,
        });
        const text = await res.text();
        if (res.status >= 400 && opts.throw !== false) {
            throw new Error(`Request failed, status ${res.status}`);
        }
        return {
            status: res.status,
            text,
            get json() {
                return JSON.parse(text);
            },
        };
    };
}

function pad2(n) {
    return String(n).padStart(2, "0");
}

function parseStrictDate(str, fmt) {
    const patterns = {
        "YYYY-MM-DD": /^(\d{4})-(\d{2})-(\d{2})$/,
        "YYYY/MM/DD": /^(\d{4})\/(\d{2})\/(\d{2})$/,
        "YYYYMMDD": /^(\d{4})(\d{2})(\d{2})$/,
    };
    const re = patterns[fmt];
    if (!re) return new Date(NaN);
    const m = String(str).match(re);
    if (!m) return new Date(NaN);
    const y = Number(m[1]), mo = Number(m[2]) - 1, d = Number(m[3]);
    const dt = new Date(y, mo, d, 0, 0, 0, 0);
    if (dt.getFullYear() !== y || dt.getMonth() !== mo || dt.getDate() !== d) {
        return new Date(NaN);
    }
    return dt;
}

class MomentStub {
    constructor(date) {
        this._d = date;
    }

    isValid() {
        return !Number.isNaN(this._d.getTime());
    }

    valueOf() {
        return this._d.getTime();
    }

    hours() {
        return this._d.getHours();
    }

    minutes() {
        return this._d.getMinutes();
    }

    startOf(unit) {
        if (unit === "day") this._d.setHours(0, 0, 0, 0);
        return this;
    }

    subtract(n, unit) {
        if (unit === "day" || unit === "days") {
            this._d.setDate(this._d.getDate() - Number(n));
        }
        return this;
    }

    format(fmt = "YYYY-MM-DD") {
        if (!this.isValid()) return "Invalid date";
        return fmt
            .replace(/YYYY/g, String(this._d.getFullYear()))
            .replace(/MM/g, pad2(this._d.getMonth() + 1))
            .replace(/DD/g, pad2(this._d.getDate()))
            .replace(/HH/g, pad2(this._d.getHours()))
            .replace(/mm/g, pad2(this._d.getMinutes()));
    }
}

export function moment(input, format, strict) {
    if (input == null) return new MomentStub(new Date());
    if (input instanceof MomentStub) return new MomentStub(new Date(input.valueOf()));
    if (typeof input === "number" || input instanceof Date) return new MomentStub(new Date(input));
    if (typeof format === "string") {
        if (strict || format === "YYYY-MM-DD" || format === "YYYY/MM/DD" || format === "YYYYMMDD") {
            return new MomentStub(parseStrictDate(input, format));
        }
    }
    return new MomentStub(new Date(input));
}
