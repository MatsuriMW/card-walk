import js from "@eslint/js";

const RESTRICTED_SYNTAX = [
    {
        selector: "AssignmentExpression[left.type='MemberExpression'][left.property.name=/^(innerHTML|outerHTML)$/]",
        message: "Avoid raw innerHTML/outerHTML assignment; use Obsidian DOM helpers instead.",
    },
    {
        selector: "CallExpression[callee.property.name='insertAdjacentHTML']",
        message: "Avoid raw insertAdjacentHTML(); use Obsidian DOM helpers instead.",
    },
    {
        selector: "Literal[value=/(^|[\\\\/])\\.obsidian([\\\\/]|$)/]",
        message: "Never hardcode '.obsidian' paths; use vault configDir or manifest.dir.",
    },
    {
        selector: "TemplateElement[value.raw=/(^|[\\\\/])\\.obsidian([\\\\/]|$)/]",
        message: "Never hardcode '.obsidian' in template literals; use vault configDir or manifest.dir.",
    },
];

const BROWSER_OBSIDIAN_GLOBALS = {
    window: "readonly",
    document: "readonly",
    HTMLElement: "readonly",
    NodeFilter: "readonly",
    ResizeObserver: "readonly",
    Blob: "readonly",
    URL: "readonly",
    Worker: "readonly",
    requestAnimationFrame: "readonly",
    cancelAnimationFrame: "readonly",
    getComputedStyle: "readonly",
    performance: "readonly",
    setTimeout: "readonly",
    clearTimeout: "readonly",
    console: "readonly",
    createFragment: "readonly",
};

const NODE_GLOBALS = {
    process: "readonly",
    console: "readonly",
    Buffer: "readonly",
    URL: "readonly",
    URLSearchParams: "readonly",
    setTimeout: "readonly",
    clearTimeout: "readonly",
    fetch: "readonly",
    globalThis: "readonly",
    Intl: "readonly",
};

export default [
    {
        ignores: ["node_modules/**", "main.js", "styles.css", "docs/**"],
    },
    js.configs.recommended,
    {
        files: ["src/**/*.js"],
        languageOptions: {
            ecmaVersion: "latest",
            sourceType: "module",
            globals: BROWSER_OBSIDIAN_GLOBALS,
        },
        rules: {
            "no-undef": "error",
            "no-unused-vars": ["error", {
                argsIgnorePattern: "^_",
                varsIgnorePattern: "^_",
                caughtErrorsIgnorePattern: "^_",
            }],
            "no-var": "error",
            "prefer-const": ["error", { destructuring: "all" }],
            "eqeqeq": ["error", "always", { null: "ignore" }],
            "no-empty": ["error", { allowEmptyCatch: true }],
            "no-unused-expressions": "error",
            "no-restricted-syntax": ["error", ...RESTRICTED_SYNTAX],
        },
    },
    {
        files: [
            "src/constants.js",
            "src/utils.js",
            "src/card-meta.js",
            "src/card-text.js",
            "src/delta.js",
            "src/delta-draft.js",
            "src/delta-rules.js",
            "src/fsrs.js",
            "src/gamify.js",
            "src/i18n.js",
            "src/subjects.js",
        ],
        rules: {
            "no-restricted-globals": [
                "error",
                "window",
                "document",
                "HTMLElement",
                "NodeFilter",
                "ResizeObserver",
                "Worker",
                "requestAnimationFrame",
                "getComputedStyle",
                "createFragment",
            ],
        },
    },
    {
        files: ["test/**/*.mjs", "scripts/**/*.mjs", "esbuild.config.mjs", "eslint.config.mjs"],
        languageOptions: {
            ecmaVersion: "latest",
            sourceType: "module",
            globals: NODE_GLOBALS,
        },
        rules: {
            "no-undef": "error",
            "no-unused-vars": ["error", {
                argsIgnorePattern: "^_",
                varsIgnorePattern: "^_",
                caughtErrorsIgnorePattern: "^_",
            }],
            "no-var": "error",
            "prefer-const": ["error", { destructuring: "all" }],
        },
    },
];
