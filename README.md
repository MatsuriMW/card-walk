# Card Walk

**English** · [简体中文](./README.zh-CN.md)

Review `#card` flashcards and `==cloze==` blocks from your Obsidian notes in a calm sidebar panel: read the prompt, reveal, and rate **Again / Hard / Good / Easy**. Runs completely offline out of the box with a built-in **FSRS-6 / FSRS-5** scheduler (no Anki required), or switches cleanly to **AnkiConnect** mode with optional **Upstash Redis** phone ⇄ computer real-time sync. Includes **Play / Classic** gamification, a built-in **Socratic Tutor**, and **Cognitive Delta** question harvesting.

![Card Walk on a phone: the sync status at the top shows the computer is online with Anki running; each recent answer shows Saved → Uploaded → Anki; below are the cards to review.](https://raw.githubusercontent.com/MatsuriMW/card-walk/main/docs/screenshot.png)

The interface follows Obsidian's language (`English` or `简体中文`). See [DESIGN.md](./DESIGN.md) and [docs/cognitive-delta-spec.md](./docs/cognitive-delta-spec.md) for architecture and specs.

**Contents**

- [Scheduling modes](#scheduling-modes)
- [Reviewing & controls](#reviewing--controls)
- [Play mode gamification](#play-mode-gamification)
- [Built-in Socratic Tutor](#built-in-socratic-tutor)
- [Cognitive Delta: Question harvesting & Inbox](#cognitive-delta-question-harvesting--inbox)
- [Phone ⇄ computer sync](#phone--computer-sync)
- [Commands & requirements](#commands--requirements)
- [Network use & privacy](#network-use--privacy)
- [Install & development](#install--development)
- [Feedback & license](#feedback--license)

## Scheduling modes

Switch seamlessly in Settings between two scheduling backends with identical card drawing, weighting, and heatmap charts:

- **Local FSRS (default)**: Zero-dependency FSRS-6 (21 default weights) and FSRS-5 (19 weights) engine aligned with Anki 26.9.4 / `fsrs-rs v6.6.2`.
  - Computes integer rollover-aware `dayDiff` across your daily cutoff, forget-stability caps, load-balanced fuzz, Easy Days, optional sibling burying, and per-subject weight overrides.
  - Persists state in `<plugin-dir>/fsrs-state.json` and merges cleanly across devices (LWW card records, max `byDay` counters, unioned `revlog`).
  - Supports exact interval/stability/difficulty import from Anki (`prop:due=0` / binary-search due anchor + SM-2 fallback) and standard `revlog.csv` export for `fsrs-optimizer`.
- **AnkiConnect mode (optional)**: Connects to local Anki via [AnkiConnect](https://ankiweb.net/shared/info/2055492159) and maps block IDs via [Flashcards](https://github.com/reuseman/flashcards-obsidian)' `flashcards` frontmatter property. Writes real per-card review time (`/api/v1` `predict` + `answer`, with v6 fallback) and tracks leech lapses.

## Reviewing & controls

- **Cards & Clozes**: List items with `#card` (or `#card-reverse` for front/back bidirectional review) form the question with children as the answer. Clozes (`==…==`, `{{c1::…}}`, `{1:…}`) mask only the active target blank per card as `［⋯］`, rendered as full Markdown with parent block breadcrumbs above.
- **Expand parent context**: Click any breadcrumb ancestor to zoom out and inspect that subtree (siblings included) with your active card highlighted and its answer still masked; **Collapse** returns to the single card.
- **Look back & daily draw**: Press ↶ (or ↑ at the top card) to revisit answered cards read-only. Due cards come first (sorted by overdue tier, recency, linked pages, subject boost, and `#ct/*` priority), alternating Q&A and cloze, excluding `pausedSubjects` from the main "All" queue while keeping their chips browsable. Filter by window (`7d` / `30d` / `all`), Subject, or Language tab; use **Suggest** to propose subjects from links/folders (or reuse `second-brain-local` embeddings when installed).
- **Daily goal & review timer**: Tracks cards revealed or answered toward your daily bar and 14-day heatmap, caps active card time at 60s per action with a topbar pause toggle (`⏸`), and optionally logs a summary line (`DONE HH:MM-HH:MM …`) in today's journal.
- **Stop using as a card**: Right-click → removes `#card` or cloze syntax without deleting text (undoable, and selectively suspends only previously active Anki cards).
- **Keyboard & controller**: `Space` reveal · `1–4` rate (or optional 2-button simple rating) · `↑`/`↓` move · `⌥⌘→` focus card / `⌥⌘←` or `Esc` back · `⌘`-click source note · `T` ask Socratic Tutor · optional Bluetooth gamepad support (`A` reveal/Good · `B` Again · `X` Hard · `Y` Easy · D-pad navigate).

## Play mode gamification

- Toggle **Play** vs. **Classic** per device from the topbar `✦` button.
- Honest **flow aura** (rewards streaks and reclaims without harshly resetting on Again), 3 procedural Web Audio sound packs, particle sparks, 5 qualitative memory tiers with cross-tier surges, **Reclaim** follow-ups on lapses, non-destructive **Burn** graduation visuals, and an end-of-session **Wrap-up** postcard.

## Built-in Socratic Tutor

- Press `T` or click **Tutor** on any card (before or after reveal; includes strict anti-spoiler prompting before reveal) to clarify edge cases and build mental models.
- Supports two configurable engines:
  - **Built-in BYOK drawer**: Talks directly via Obsidian `requestUrl` to OpenAI-compatible APIs, keyless local **Ollama**, **Anthropic Claude**, or **Google Gemini**.
  - **Agent Deck delegation**: Dispatches the card + context straight to [Agent Deck](https://github.com/MatsuriMW/obsidian-agent-deck) when installed on desktop (or falls back cleanly to clipboard prompts when unconfigured).
- Click **Save to Inbox** inside the Tutor chat to turn clarification breakpoints into new `#ct/*` card drafts.

## Cognitive Delta: Question harvesting & Inbox

Configure an **Inbox folder** (e.g. `Card Inbox/`, strictly excluded from active flashcard pools and Anki sync) to turn real questions from daily AI sessions into low-noise atomic cards:

- **Harvest sources (`1d / 3d / 7d`)**:
  - **Desktop**: Reads normalized recent user turns & `/btw` side-questions from [Agent Deck](https://github.com/MatsuriMW/obsidian-agent-deck) (`api.getRecentQuestions()`) with a `+15` ranking boost and reserved quota for `/btw`, clickable `Parent: <task>` links back to the parent session, preserved multiline prompts/snippets, plus local journal notes and Dream memories.
  - **Mobile / offline fallback**: Reads Agent Deck's redacted `private: true` vault feed (`Agent Deck/记忆/_btw-feed.md`) alongside journals and memories so desktop/mobile dismissal & pending keys match identically.
- **Smart task stripping & cognitive filter**: Automatically rejects pasted-article/draft reviews, link summaries, unclosed pasted quotes, codebase identifiers/filenames/logs, and repo status recaps; splits mixed prompts cleanly to keep only the conceptual question (and surfaces an honest muted note when Claude Code's `history.jsonl` recorded only the `/btw` question without a saved reply).
- **Inbox triage & Tutor queue**: Edit inline drafts (Q&A or Cloze, `#ct/term` · `#ct/contrast` · `#ct/correction` · `#ct/check`, optional AI drafting, 14-day cooldown preview), promote drafts losslessly into your journal (stripping `<!-- cw:... -->` comments while preserving `^block-id`), defer 1 day, dismiss to `Card Inbox/_dismissed.md`, or route conceptual gaps to `Tutor Queue`.
- **Leech rescue**: Cards hitting `lapses >= threshold` surface one-click actions to dispatch to Tutor, pause, or retire.

## Phone ⇄ computer sync

- **In Local FSRS mode**: `fsrs-state.json` syncs natively alongside your vault (iCloud / Obsidian Sync / Git) and merges deterministically without conflicts.
- **In AnkiConnect mode**: Uses your own [Upstash](https://upstash.com) Redis REST endpoint as a lightweight relay (free tier is plenty):
  1. Answer on mobile → pushed immediately → desktop polls (5s while active, 30–60s idle) and applies to Anki → live 3-step indicator updates (**Saved → Uploaded → In Anki**).
  2. Offline mobile answers queue locally via atomic `HSETNX` and never double-apply; stale cards answered elsewhere grey out on arrival.
  3. Only card IDs, ratings, timestamps, device names, and progress snapshots cross Redis — card prose never leaves your vault.
  4. **Setup**: Create a Redis database at [console.upstash.com](https://console.upstash.com), paste REST URL + read-write Token into Settings → Phone sync, and press **Test connection**.

## Commands & requirements

- **Commands**: `Open Card Walk` · `Sync / save progress now` · `Toggle Play / Classic mode` · `Harvest recent questions to drafts`
- **Requirements**: Obsidian **1.5.0+** (Desktop & Mobile). **No Anki required** in default Local FSRS mode. Anki + AnkiConnect + Flashcards plugin only needed for Anki mode; Upstash Redis only for Anki mobile relay; [Agent Deck](https://github.com/MatsuriMW/obsidian-agent-deck) is optional.

## Network use & privacy

Card Walk has zero telemetry and only makes network requests you explicitly configure: local AnkiConnect (`http://127.0.0.1:8765`, optional), your Upstash Redis REST URL (optional), or your own BYOK LLM / local Ollama endpoint (optional).

## Install & development

Search **Card Walk** in Settings → Community plugins, use BRAT (`MatsuriMW/card-walk`), or download `main.js`, `manifest.json`, and `styles.css` from [Releases](https://github.com/MatsuriMW/card-walk/releases) into `<vault>/.obsidian/plugins/card-walk/`.

```bash
npm install
npm run check        # eslint + node:test (120 tests) + esbuild + node --check
npm run build:sync   # build and hot-reload into a local vault
```

## Feedback & license

Follow updates or share feedback via [@Matsurimywaifu](https://x.com/Matsurimywaifu) or [GitHub Issues](https://github.com/MatsuriMW/card-walk/issues).

[MIT](./LICENSE)
