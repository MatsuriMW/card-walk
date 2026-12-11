import { MarkdownRenderer, Notice } from "obsidian";
import { splitFenceSegments, stripCognitiveMarks } from "./card-meta.js";
import { LIST_PREFIX_RE, cardMd, cardText, stripBlockId } from "./card-text.js";
import { deltaKey, normalizeLlmDraft } from "./delta.js";
import { recordDayCount } from "./gamify.js";
import { playTriageFx, tryResolveLeech } from "./gamify-ui.js";
import { saveInboxDraft } from "./harvest.js";
import { promoteBlockDirect, replaceCardBlock, toggleTutorDone } from "./inbox.js";
import { lang, t } from "./i18n.js";
import {
    buildTutorSystemPrompt,
    callTutorLlm,
    hasTutorCredentials,
    normalizeTutorEngine,
    normalizeTutorProvider,
    resolveTutorEngine,
} from "./tutor-llm.js";
import { bindDraftKeys, bindInternalLinks, buildCardTutorPrompt, copyTutorPrompt, dispatchToTutor, exitTriageRow, getTutorDelegator, undoNotice } from "./ui-shared.js";
import { trimSlashes } from "./utils.js";

export function tutorEngineLabel(v) {
    const k = normalizeTutorEngine(v);
    if (k === "agent-deck") return t("tutorEngDeck");
    if (k === "builtin") return t("tutorEngBuiltin");
    return t("tutorEngAuto");
}

export function tutorProviderLabel(v) {
    const k = normalizeTutorProvider(v);
    if (k === "anthropic") return t("sTutorProvAnthropic");
    if (k === "gemini") return t("sTutorProvGemini");
    return t("sTutorProvOpenai");
}

function tutorReason(st, lt) {
    const lapses = Number(st.card?.lapses) || 0;
    if (!st.revealed) return t("tutorBeforeReveal");
    if (lt > 0 && lapses >= lt) return t("leechMsg", { n: lapses });
    return t("tutorAfterReveal");
}

export async function openCardTutor(view, cardEl, st, btn, { scenarioCheck = false } = {}) {
    const p = view.plugin;
    const hasDeck = !!getTutorDelegator(p);
    const engine = scenarioCheck && hasTutorCredentials(p.settings) ? "builtin" : resolveTutorEngine(p.settings.tutorEngine, hasDeck);
    const lt = Math.max(0, Number(p.settings.leechThreshold) || 0);
    const reason = scenarioCheck ? t("tutorScenarioReason") : tutorReason(st, lt);
    if (engine === "agent-deck") {
        if (btn) btn.disabled = true;
        try {
            if (await dispatchToTutor(view, st.it, buildCardTutorPrompt(st.it, reason))) {
                tryResolveLeech(view, cardEl, st, btn?.getBoundingClientRect?.());
            }
        } finally {
            if (btn?.isConnected) btn.disabled = false;
        }
        return;
    }
    const wasScenario = !!st.scenarioCheck;
    if (scenarioCheck) st.scenarioCheck = true;
    toggleInlineTutor(view, cardEl, st, reason, scenarioCheck ? t("scenarioKickoff") : "", { autoSendIfOpen: scenarioCheck && !wasScenario });
}

function extractCardFromReply(md) {
    for (const seg of splitFenceSegments(md)) {
        if (seg.fenced) continue;
        for (let i = 0; i < seg.lines.length; i++) {
            const l = seg.lines[i];
            if (/^\s*(?:[-*+]|\d+[.)])\s+/.test(l) && (/#(?:card|flashcard|reversed)\b/i.test(l) || /==[^=\n]+==/.test(l))) {
                const base = l.match(/^\s*/)[0].length, out = [l.trimStart()];
                for (let j = i + 1; j < seg.lines.length; j++) {
                    const nl = seg.lines[j];
                    if (!nl.trim() || nl.match(/^\s*/)[0].length <= base) break;
                    out.push(nl.slice(base));
                }
                return out.join("\n");
            }
        }
    }
    return "";
}

export function openTutorQueueChat(view, rowEl, item) {
    const st = (rowEl._tutorSt ||= {
        it: { file: item.file, line: item.line, text: item.summary, kind: "card", type: t("tutorLabel"), ctx: [] },
        revealed: true,
        isTutorQueue: true,
        queueItem: item,
        rowEl,
        card: null,
        metaSrc: item.meta?.src || `${item.file.path}#L${item.line + 1}`,
        metaKey: item.meta?.key || "",
    });
    st.queueItem = item;
    st.rowEl = rowEl;
    toggleInlineTutor(view, rowEl, st, item.meta?.reason || t("tutorLabel"));
}

export function openWildLapseTutor(view, rowEl, cand, matchedItem) {
    if (!matchedItem) new Notice(t("lapseCardMissing"));
    const it = matchedItem || { file: { path: cand.src || "Card Inbox" }, line: 0, text: cand.existingCardText || cand.text, kind: "card", type: t("tutorLabel"), ctx: [] };
    const st = (rowEl._lapseTutorSt ||= {
        it,
        revealed: true,
        isTutorQueue: !matchedItem,
        card: null,
        lapseContext: cand.text,
        metaSrc: cand.existingCardRef || cand.src || "",
        metaKey: cand.key || "",
        onReplace: matchedItem
            ? (nextText) => {
                matchedItem.text = nextText;
                matchedItem.end = matchedItem.line + nextText.split("\n").length - 1;
                cand.existingCardText = nextText;
            }
            : null,
    });
    toggleInlineTutor(view, rowEl, st, t("wildLapseReason"), t("wildLapseKickoff"), { autoSendIfOpen: false });
}

function buildSystem(view, st) {
    const p = view.plugin, it = st.it;
    const ctx = (it.ctx || []).map((x) => x.text).join(" › ");
    const baseLoc = st.metaSrc || `${it.file.path}#L${it.line + 1}`;
    const pathLoc = baseLoc + (ctx ? ` (${ctx})` : "");
    return buildTutorSystemPrompt({
        langCode: lang(),
        revealed: !!st.revealed,
        isTutorQueue: !!st.isTutorQueue,
        cardMdText: cardMd(it.text),
        pathLoc,
        typeLabel: it.type || (it.kind === "card" ? t("kCard") : t("kCloze")),
        lapses: Number(st.card?.lapses) || 0,
        leechThreshold: Math.max(0, Number(p.settings.leechThreshold) || 0),
        interval: st.card?.interval ?? null,
        queue: st.card?.queue ?? 2,
        scenarioCheck: !!st.scenarioCheck,
        lapseContext: st.lapseContext || "",
    });
}

function toggleInlineTutor(view, cardEl, st, reason, promptOverride = "", { autoSendIfOpen = false } = {}) {
    const p = view.plugin;
    if (st.tutorEl?.isConnected) {
        if (autoSendIfOpen && promptOverride && hasTutorCredentials(p.settings) && !st.tutorSession?.busy && st.tutorSession?.messages?.length > 0) {
            st.tutorEl.removeClass("is-hidden");
            st.tutorSend?.(promptOverride);
            return;
        }
        const hide = !st.tutorEl.hasClass("is-hidden");
        st.tutorEl.toggleClass("is-hidden", hide);
        if (!hide) st.tutorEl.querySelector("textarea")?.focus();
        return;
    }
    const hasDeck = !!getTutorDelegator(p);
    const sess = (st.tutorSession ||= { messages: [], busy: false, error: "" });
    const drawer = cardEl.createDiv({ cls: "cw-tutor-drawer" });
    st.tutorEl = drawer;
    drawer.addEventListener("click", (evt) => evt.stopPropagation());
    drawer.addEventListener("mousedown", (evt) => evt.stopPropagation());
    drawer.addEventListener("keydown", (evt) => {
        if (evt.key === "Escape") {
            evt.preventDefault(); evt.stopPropagation();
            drawer.addClass("is-hidden");
        }
    });

    const head = drawer.createDiv({ cls: "cw-tutor-head" });
    head.createSpan({ cls: "cw-tutor-title", text: "Socratic Tutor" });
    const hbtns = head.createSpan({ cls: "cw-tutor-head-btns" });
    const contentBox = drawer.createDiv({ cls: "cw-tutor-body" });

    const finishTutorAction = async (btnEl, fxKind, mainUndo, msgText, finishQueue = false) => {
        const rect = btnEl.getBoundingClientRect();
        let qDone = null;
        if (finishQueue && st.isTutorQueue && st.queueItem && !st.queueCompleted) {
            const dr = await toggleTutorDone(p, st.queueItem);
            if (dr.ok) { qDone = dr; st.queueCompleted = true; }
        }
        p.recordDayPlay((dp) => recordDayCount(dp, "tutorActed", 1));
        for (const v of p.views()) v.updateGoal();
        playTriageFx(view, rect, fxKind);
        undoNotice(msgText, async () => {
            let ok = await mainUndo();
            if (qDone?.undo) {
                if (await qDone.undo()) st.queueCompleted = false;
                else ok = false;
            }
            if (ok) {
                p.recordDayPlay((dp) => recordDayCount(dp, "tutorActed", -1));
                for (const v of p.views()) v.updateGoal();
            }
            if (qDone) view.render();
            return ok;
        });
        if (qDone && st.rowEl?.isConnected) exitTriageRow(view, st.rowEl, ".cw-tutor-row");
    };

    const renderBody = () => {
        contentBox.empty();
        hbtns.empty();
        const ready = hasTutorCredentials(p.settings);
        if (ready) {
            const jt = hbtns.createEl("button", { text: t("tutorJustTell"), cls: "cw-btn-quiet" });
            jt.onclick = () => sendMessage(t("tutorJustTellPrompt"));
        }
        if (hasDeck) {
            const dk = hbtns.createEl("button", { text: t("tutorToDeck"), cls: "cw-btn-quiet" });
            dk.onclick = async () => {
                if (await dispatchToTutor(view, st.it, buildCardTutorPrompt(st.it, reason))) {
                    tryResolveLeech(view, cardEl, st, dk.getBoundingClientRect());
                }
            };
        }
        const cp = hbtns.createEl("button", { text: t("tutorCopyShort"), cls: "cw-btn-quiet" });
        cp.onclick = async () => {
            if (await copyTutorPrompt(buildCardTutorPrompt(st.it, reason))) {
                tryResolveLeech(view, cardEl, st, cp.getBoundingClientRect());
            }
        };
        if (ready) {
            const rs = hbtns.createEl("button", { text: "↻", cls: "cw-btn-quiet", attr: { "aria-label": t("tutorResetTip") } });
            rs.onclick = () => { if (!sess.busy) { sess.messages = []; sess.error = ""; renderBody(); startIfEmpty(); } };
        }
        const cl = hbtns.createEl("button", { text: "×", cls: "cw-btn-quiet", attr: { "aria-label": t("tutorCloseTip") } });
        cl.onclick = () => {
            drawer.addClass("is-hidden");
            if (st.answered && st.deferredDone) { st.deferredDone = false; st.done?.(); }
        };

        if (!ready) {
            const box = contentBox.createDiv({ cls: "cw-tutor-setup" });
            box.createDiv({ cls: "cw-hint", text: t("tutorNoKey") });
            const acts = box.createDiv({ cls: "cw-actions" });
            acts.createEl("button", { text: t("tutorOpenSettings"), cls: "mod-cta" }).onclick = () => {
                view.app.setting?.open?.();
                view.app.setting?.openTabById?.(p.manifest.id);
            };
            const cb = acts.createEl("button", { text: t("copyTutor") });
            cb.onclick = async () => {
                if (await copyTutorPrompt(buildCardTutorPrompt(st.it, reason))) {
                    tryResolveLeech(view, cardEl, st, cb.getBoundingClientRect());
                }
            };
            if (hasDeck) {
                const db = acts.createEl("button", { text: t("dispatchTutor") });
                db.onclick = async () => {
                    if (await dispatchToTutor(view, st.it, buildCardTutorPrompt(st.it, reason))) {
                        tryResolveLeech(view, cardEl, st, db.getBoundingClientRect());
                    }
                };
            }
            return;
        }

        const msgsEl = contentBox.createDiv({ cls: "cw-tutor-msgs" });
        const hasInbox = !!trimSlashes(p.settings.inboxFolder || "");
        for (const m of sess.messages) {
            if (m.hidden) continue;
            const bubble = msgsEl.createDiv({ cls: `cw-tutor-msg cw-md markdown-rendered is-${m.role}` });
            if (m.role === "assistant") {
                bindInternalLinks(view.app, bubble, st.it.file.path);
                MarkdownRenderer.render(view.app, m.content, bubble, st.it.file.path, view);
                if (hasInbox || !st.isTutorQueue) {
                    const detected = extractCardFromReply(m.content);
                    const saveBtn = bubble.createEl("button", {
                        text: detected ? `✦ ${t("tutorSaveDraft")}` : t("tutorSaveDraft"),
                        cls: "cw-btn-quiet cw-tutor-save-btn" + (detected ? " is-detected" : ""),
                    });
                    saveBtn.onclick = () => {
                        const old = bubble.querySelector(".cw-tutor-save");
                        if (old) { old.remove(); return; }
                        const box = bubble.createDiv({ cls: "cw-tutor-save" });
                        const ta = box.createEl("textarea", { attr: { rows: 3 } });
                        const today = p.tracker.businessDay();
                        const src = st.metaSrc || `${st.it.file.path}#L${st.it.line + 1}`;
                        const cleanStem = stripBlockId(stripCognitiveMarks(cardText(st.it.text.split("\n")[0] || "")).replace(LIST_PREFIX_RE, "")).trim();
                        const snippet = m.content.split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 2).join(" ").slice(0, 140);
                        const baseMd = detected || `- ${cleanStem} #ct/correction #card\n  - ${snippet}`;
                        const draftKey = st.metaKey || deltaKey(`tutor\n${src}\n${baseMd}`);
                        ta.value = normalizeLlmDraft(baseMd, { src, key: draftKey }, { coolIso: today, reasonLabel: "Tutor" });
                        ta.focus();
                        const sActs = box.createDiv({ cls: "cw-actions" });
                        const setBusy = (busy) => sActs.querySelectorAll("button").forEach((b) => { if (b.isConnected) b.disabled = busy; });
                        let primaryBtn = null;
                        if (hasInbox) {
                            const commitBtn = sActs.createEl("button", { text: t("harvestSave") });
                            commitBtn.onclick = async () => {
                                setBusy(true);
                                try {
                                    const res = await saveInboxDraft(p, ta.value, { dateIso: today, key: draftKey });
                                    if (!res.ok) { new Notice(t(res.reason, { p: res.targetPath || "" })); return; }
                                    box.remove();
                                    await finishTutorAction(commitBtn, "draft", res.undo, t("harvestSaved", { p: res.path }), true);
                                } finally { setBusy(false); }
                            };
                            const promBtn = sActs.createEl("button", {
                                text: t(st.isTutorQueue ? "tutorPromoteDone" : "harvestPromoteNow"),
                                cls: st.isTutorQueue ? "mod-cta" : "",
                            });
                            if (st.isTutorQueue) primaryBtn = promBtn;
                            promBtn.onclick = async () => {
                                setBusy(true);
                                try {
                                    const res = await promoteBlockDirect(p, ta.value, { key: draftKey, src, todayIso: today });
                                    if (!res.ok) { new Notice(t(res.reason, { p: res.targetPath || "" })); return; }
                                    box.remove();
                                    await finishTutorAction(promBtn, "promote", res.undo, t("promotedTo", { p: res.targetPath }), true);
                                } finally { setBusy(false); }
                            };
                        }
                        if (!st.isTutorQueue) {
                            const repBtn = sActs.createEl("button", { text: t("replaceCardBtn"), cls: "mod-cta" });
                            primaryBtn = repBtn;
                            repBtn.onclick = async () => {
                                setBusy(true);
                                try {
                                    const prevText = st.it.text;
                                    const res = await replaceCardBlock(p, st.it, ta.value);
                                    if (!res.ok) { new Notice(t(res.reason, { p: res.targetPath || "" })); return; }
                                    st.onReplace?.(res.text);
                                    box.remove();
                                    await finishTutorAction(repBtn, "promote", async () => {
                                        const ok = await res.undo();
                                        if (ok) st.onReplace?.(prevText);
                                        return ok;
                                    }, t("cardReplaced"), false);
                                } finally { setBusy(false); }
                            };
                        }
                        bindDraftKeys(ta, { onSubmit: () => primaryBtn?.click(), onCancel: () => box.remove() });
                    };
                }
            } else {
                bubble.setText(m.content);
            }
        }
        if (sess.busy) msgsEl.createDiv({ cls: "cw-tutor-msg is-status", text: t("tutorThinking") });
        if (sess.error) {
            const errEl = msgsEl.createDiv({ cls: "cw-tutor-msg is-err" });
            errEl.createSpan({ text: t("tutorErr", { e: sess.error }) });
            errEl.createEl("button", { text: t("retry") }).onclick = () => retryLast();
        }
        msgsEl.scrollTop = msgsEl.scrollHeight;

        const form = contentBox.createDiv({ cls: "cw-tutor-form" });
        const ta = form.createEl("textarea", { attr: { rows: 2, placeholder: t("tutorPlaceholder") } });
        ta.disabled = sess.busy;
        const sendBtn = form.createEl("button", { text: t("tutorSend"), cls: "mod-cta" });
        sendBtn.disabled = sess.busy;
        const submit = () => {
            const text = ta.value.trim();
            if (!text || sess.busy) return;
            ta.value = "";
            sendMessage(text);
        };
        ta.addEventListener("keydown", (evt) => {
            if (evt.key === "Enter" && !evt.shiftKey && !evt.isComposing) {
                evt.preventDefault();
                submit();
            }
        });
        sendBtn.onclick = submit;
        if (!sess.busy && sess.messages.some((m) => !m.hidden)) ta.focus();
    };

    const runTurn = async () => {
        if (sess.busy) return;
        sess.busy = true;
        sess.error = "";
        renderBody();
        try {
            const apiMsgs = sess.messages.map((m) => ({ role: m.role, content: m.content }));
            const reply = await callTutorLlm(p.settings, buildSystem(view, st), apiMsgs);
            sess.messages.push({ role: "assistant", content: reply });
            tryResolveLeech(view, cardEl, st, drawer.getBoundingClientRect());
        } catch (e) {
            sess.error = e?.message || String(e);
            new Notice(t("tutorErr", { e: sess.error }));
        } finally {
            sess.busy = false;
            if (drawer.isConnected) renderBody();
        }
    };

    const sendMessage = (text) => {
        if (sess.busy) return;
        sess.messages.push({ role: "user", content: text });
        runTurn();
    };
    st.tutorSend = sendMessage;

    const retryLast = () => {
        if (sess.busy) return;
        if (!sess.messages.length) sess.messages.push({ role: "user", content: promptOverride || t("tutorKickoff"), hidden: true });
        runTurn();
    };

    const startIfEmpty = () => {
        if (!hasTutorCredentials(p.settings) || sess.messages.length || sess.busy) return;
        sess.messages.push({ role: "user", content: promptOverride || t("tutorKickoff"), hidden: true });
        runTurn();
    };

    renderBody();
    startIfEmpty();
}
