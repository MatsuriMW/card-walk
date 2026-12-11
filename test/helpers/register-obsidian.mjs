import { register, registerHooks } from "node:module";

const STUB_URL = new URL("./obsidian-stub.mjs", import.meta.url).href;
const STUBBED = new Set(["obsidian", "@codemirror/view"]);

if (typeof registerHooks === "function") {
    registerHooks({
        resolve(specifier, context, nextResolve) {
            if (STUBBED.has(specifier)) {
                return { url: STUB_URL, shortCircuit: true };
            }
            return nextResolve(specifier, context);
        },
    });
} else {
    const loaderSrc = `export async function resolve(s, c, n) {
        if (s === "obsidian" || s === "@codemirror/view") return { url: ${JSON.stringify(STUB_URL)}, shortCircuit: true };
        return n(s, c);
    }`;
    register(`data:text/javascript;base64,${Buffer.from(loaderSrc).toString("base64")}`);
}
