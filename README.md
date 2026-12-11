# Card Walk

**English** · [简体中文](./README.zh-CN.md)

> **Vision**: Build a **Cognitive Delta Loop** that turns the information *delta* from human–AI conversations into durable, human-owned *alpha*.

Review `#card` flashcards and `==cloze==` blocks from your Obsidian notes in a calm sidebar panel: read the prompt, reveal, and rate **Again / Hard / Good / Easy**. Runs completely offline out of the box with a built-in **FSRS-6 / FSRS-5** scheduler (no Anki required), or switches cleanly to **AnkiConnect** mode with optional **Upstash Redis** phone ⇄ computer real-time sync. Includes **Play / Classic** gamification, a built-in **Socratic Tutor**, and **Cognitive Delta** question harvesting.

![Card Walk on a phone: the sync status at the top shows the computer is online with Anki running; each recent answer shows Saved → Uploaded → Anki; below are the cards to review.](https://raw.githubusercontent.com/MatsuriMW/card-walk/main/docs/screenshot.png)

The interface follows Obsidian's language (`English` or `简体中文`). See [DESIGN.md](./DESIGN.md), [docs/cognitive-delta-spec.md](./docs/cognitive-delta-spec.md), and [docs/card-architecture-visualization-spec.md](./docs/card-architecture-visualization-spec.md) for architecture and specs.

**Contents**

- [Scheduling modes](#scheduling-modes)
- [Reviewing & controls](#reviewing--controls)
- [Play mode gamification](#play-mode-gamification)
- [2.5D Cognitive Map Sandbox & FSRS-6 DSR Geometry](#25d-cognitive-map-sandbox--fsrs-6-dsr-geometry)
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
- **Expand parent context**: Click any breadcrumb ancestor (or press **`C`** to cycle parent levels and fold back) to zoom out and inspect that subtree with your active card highlighted and its answer still masked.
- **Look back & daily draw**: Press ↶ (or ↑ at the top card) to revisit answered cards read-only (with **Tutor** and queue actions still available). Due cards come first (sorted by overdue tier, recency, linked pages, subject boost, and `#ct/*` priority), alternating Q&A and cloze, excluding `pausedSubjects` from the main "All" queue while keeping their chips browsable. Filter by window (`7d` / `30d` / `all`), Subject, or Language tab; use **Suggest** to propose subjects from links/folders (or reuse `second-brain-local` embeddings when installed).
- **Daily goal & review timer**: Tracks cards revealed or answered toward your daily bar and 14-day heatmap, caps active card time at 60s per action with a topbar pause toggle (`⏸`), and optionally logs a summary line (`DONE HH:MM-HH:MM …`) in today's journal.
- **Stop using as a card**: Right-click → removes `#card` or cloze syntax without deleting text (undoable, and selectively suspends only previously active Anki cards).
- **Low-friction controls & controller**: Tap or click an unrevealed card body directly to reveal · one-handed `Space` / `Enter` flow (`Space` reveals; once revealed, `Space` or `Enter` confirms **Good**) · `1–4` rate (with compact desktop keycap hints, or optional 2-button simple rating) · `S` or the inline `★` button to log **Helped in real work** · `C` expand parent context · `Z` multi-step instant undo · `↑`/`↓` move · `⌥⌘→` focus card / `⌥⌘←` or `Esc` back · `⌘`-click source note · `T` ask Socratic Tutor · optional Bluetooth gamepad support (`A` reveal/Good · `B` Again · `X` Hard · `Y` Easy · D-pad navigate).

## Play mode gamification

- Toggle **Play** vs. **Classic** per device from the topbar `✦` button.
- Honest **flow aura** with elastic flow-pill pulses (rewards streaks and reclaims without harshly resetting on Again), 3 procedural Web Audio sound packs (including tactile **stamp** chords for Inbox triage and dual-overtone **star** chimes for real-world `★` hits), comet sparks, mid-walk **Halfway / Last one** milestones, 5 qualitative memory tiers with cross-tier surges, **Reclaim** follow-ups on lapses, non-destructive **Burn** graduation visuals, and an end-of-session **Wrap-up** postcard with a one-click bridge to today's unharvested Cognitive Delta or pending Inbox drafts.

## 2.5D Cognitive Map Sandbox & FSRS-6 DSR Geometry

Alongside the sidebar card stream, Card Walk specifies a restrained cool-blue & carbon-black **2.5D Architectural Cognitive Map Sandbox** (full spec in [docs/card-architecture-visualization-spec.md](./docs/card-architecture-visualization-spec.md); standalone showcase sample files in [examples/cognitive-map-showcase/](./examples/cognitive-map-showcase/)).

Instead of a flat, undifferentiated height grid, the sandbox organizes your vault through **secondary concept courtyards & street alleys, directional axonometric sunlit/shaded facades with ground contact shadows, structural cross-bracing, forgetting weathering, and a dual-rail elevation datum ruler**:

![Architectural Cognitive Space Comparison](./docs/cognitive-map-architecture-en.svg)

On this sandbox, **the ground plane $(X, Y)$ encodes the semantic topology of your knowledge (`[[wikilink]]` + non-date topic path clustering across Districts → Secondary Concept Courtyards → Street Alleys), while each pillar's vertical elevation, solid-vs-wireframe split, and structural bracing map 1-to-1 onto FSRS-6's DSR triad ($S$ Stability, $R$ Retrievability, $D$ Difficulty)**:

![2.5D Memory Pillar Anatomy & FSRS-6 DSR Geometric Mapping](./docs/cognitive-map-dsr-anatomy-en.svg)

| Architectural Dimension | Bound FSRS Variable | Cognitive Meaning | Mathematical Mapping |
| :--- | :--- | :--- | :--- |
| **Total Crown Height $Z$** | **Stability $S$** + `reps` | Days memory lasts at $R=90\%$ ("highest floor ever poured") | `3.4 px` dormant stake when unreviewed; log-compressed once active: $Z = \min\!\left(74,\; 5.4 + \min(12, 1.85\cdot\text{reps}) + 52\cdot\frac{\log_2(1+S)}{\log_2(366)}\right)$ |
| **Solid Core vs. Dashed Ghost Top** | **Retrievability $R(\Delta t, S)$** | Recall probability **right now** after $\Delta t$ elapsed days | FSRS-6 power-law decay $R = \left(1 + F\cdot\frac{\Delta t}{S}\right)^{-0.1542}$: below $R < 88\%$, splits into lower $Z\cdot R$ **solid core** and upper $Z\cdot(1-R)$ **weathered wireframe scaffolding** |
| **Cross-Braced Facade + Stepped Base** | **Difficulty $D \in [1, 10]$** + `lapses` | Inherent cognitive friction and review collapse count (rated `1 Again`) | When $D \ge 7.1$ or `lapses >= 1`, adds a widened carbon-black stepped footing and **seismic X-bracing** across visible facades |
| **Cool-Blue Value Tier** | **Maturity Tier** ($S$ & rule source) | Distinguishes dormant stakes, fresh sprouts, and consolidated towers | Carbon/graphite/steel rimmed flat stakes ($S=0$) → **glacier cyan** ($0 < S < 3\text{d}$) → **Prussian cobalt** ($S \ge 3\text{d}$) |
| **Footprint $(W \times H)$ & $(X, Y)$** | **Decoupled from DSR** | Enforces strict `1 card = 1 equal lot` quantity conservation | Placed by `[[wikilink]]` + non-date path sub-courtyards; footprint adapts uniformly to courtyard density |

Logarithmic $\log_2(1 + S)$ damping prevents single-review skyscrapers (`74 px` ceiling) while stratifying pillars across cool-monochrome maturity tiers:

![Log-Compressed Pillar Elevation Tiers & Cool-Monochrome Maturity Scale](./docs/cognitive-map-pillar-tiers-en.svg)

- **Dynamic DSR Coupling & Dual-Rail `1/2/3/4` Post-Rating Elevation Gauge**:

![FSRS-6 DSR Pillar Lifecycle & 1/2/3/4 Post-Rating Elevation Prediction Gauge](./docs/cognitive-map-pillar-dynamics-en.svg)

  1. **Elapsed Time Without Review ($\Delta t \uparrow \rightarrow R \downarrow$, $S$ constant)**: Total crown height $Z$ stays fixed, while the solid blue waterline recedes downward and exposes upper-floor dashed scaffolding — shorter young pillars ($S$ small) weather rapidly, whereas tall mature towers ($S = 180\text{d}$) barely erode over 30 days.
  2. **Edge-of-Forgetting Restoration Bonus**: Because FSRS-6 `nextRecallStability` scales growth by $\exp(w_{10}\cdot(1 - R)) - 1$, immediately re-reviewing a fresh tower ($R \approx 100\%$) yields near-zero extra height, whereas successfully reviewing a **weathered tower** ($R \approx 75\%\text{–}85\%$) re-pours the hollow top solid *and* earns a much larger stability surge $\Delta S$ — previewed live on the left **1/2/3/4 elevation prediction rail** and 3D **pre-pour target wireframe ring**.
  3. **Difficulty Damper & Lapse Bracing**: The $(11 - D)$ factor damps per-review height gain on high-friction cards; rating **`1 Again`** drops $S$ via `nextForgetStability` ($-\Delta Z$), immediately mounts **carbon-black seismic cross-bracing**, and boosts restoration priority on your walk.
- **Free-Movable 3D Rotation Pivot, Skybridges & Persistent Promenade**: Sits on a true `33°` tilted perspective ground plane with directional sunlit/shaded facades, ground contact shadows, a dual-rail `1/2/3/4` elevation prediction ruler, upright district landmark spires (`◇`), parabolic cross-district `[[wikilink]]` skybridges, persistent numbered walk footprints, and a **user-movable vertical rotation axis** (drag the ground pivot ring directly, double-click, `Alt/Option + click`, or snap the pivot onto the active block with zero camera jump).

## Built-in Socratic Tutor

- Press `T` or click **Tutor** on any card (before or after reveal; includes strict anti-spoiler prompting before reveal) to clarify edge cases and build mental models. The built-in Tutor adapts to each card's memory stage (New → Evergreen), adds a **Test transfer** prompt button on mature cards (`>= 14d` interval) to test unseen scenarios without spoiling hidden answers, and supports **Revisit in Tutor** with live context when an existing card resurfaces in daily work.
- Supports two configurable engines:
  - **Built-in BYOK drawer**: Talks directly via Obsidian `requestUrl` to OpenAI-compatible APIs, keyless local **Ollama**, **Anthropic Claude**, or **Google Gemini**.
  - **Agent Deck delegation**: Dispatches the card + context straight to [Agent Deck](https://github.com/MatsuriMW/obsidian-agent-deck) when installed on desktop (or falls back cleanly to clipboard prompts when unconfigured).
- Replies containing an extracted card highlight **`✦ Save draft`** (`⌘/Ctrl+Enter` submits, `Esc` closes): **Promote & complete** graduates a Tutor Queue item straight into your active notes while marking the queue item done in one undoable step, and **Replace card** upgrades an active flashcard in place (preserving scheduling progress). Answering while the Tutor drawer is open defers card exit until you close the drawer.
- **Quick Tutor capture & keyboard flow**: Add any concept or question from the top of the **Tutor** tab (`Enter` queues and opens chat immediately), and navigate the queue hands-free with `↑/↓` or `j/k`, `Enter`/`Space`/`T` to chat, `X`/`D`/`Backspace` to mark done, and `Z` to undo.

## Cognitive Delta: Question harvesting & Inbox

Configure an **Inbox folder** in Settings (organized into collapsible sections, with a one-click **Cognitive Delta preset** for `Card Inbox` + default `#ct/*` types and **custom trigger / ignore rules** supporting `#ct/*: word` and `/regex/iu`). Every item goes through **manual review** — nothing scans automatically in the background, original journals are never edited, and drafts never enter your active deck silently.

- **How scanning runs & sources**: Opening the **Inbox** tab automatically runs a lightweight zero-write daily scan on first visit (and lights a subtle `N✦` pulse badge on the tab when high-signal questions are waiting). You can also pick a window (`1d / 3d / 7d`) and click **Scan questions**, click **Paste AI chat** to extract locally or run BYOK **AI deep extract (1–3)** directly from any ChatGPT / Claude / Gemini conversation, or run `Harvest recent questions to drafts`. Journals automatically skip excluded folders, `private: true` notes, and any list block containing a configured private link.
  - **4-source [Agent Deck](https://github.com/MatsuriMW/obsidian-agent-deck) integration**: When Agent Deck is installed on desktop, Card Walk combines `api.getRecentQuestions` **in parallel with** the cross-device synced `Agent Deck/记忆/_btw-feed.md` (so mobile `/btw` side-questions are never missed), extracts multi-line body notes from `Agent Deck/记忆/*.md` Dream memories (`verdict: refuted` and `lesson`/`pattern`) as draft answers, and scans explicit hand-markers (`Pin:`, `📌`, `❓`, `术语更正：`, `验收通过：`) inside `Agent Deck/done/*.md` completed task logs. On mobile or offline, `_btw-feed.md`, Dream files, `done` markers, and journal fallbacks continue working seamlessly.
- **What gets picked up from journals** (**list items only**; code blocks and lines that already contain `#card` or `==cloze==` are skipped):
  - **Questions, belief reversals & taste redlines**: Conceptual questions, confusion points, comparisons / "why" questions, hypothesis checks (*"what is…"*, *"why…"*, *"difference between…"*, *"trade-off"*, plus inline `/btw`), **belief updates and taste rules without question marks** (*"turns out…"*, *"I used to think…"*, *"never use…"*, *"instead of…"*), while filtering out draft reviews and temporary project chatter.
  - **Explicit markers & custom triggers (captured directly)**: List items starting with `❓`, `📌`, `Pin:` (or Chinese markers `✍️ 答：`, `术语更正：X = Y`, `验收通过：…`) as well as lines matching your custom trigger rules bypass regular filtering.
  - **Digests & fallback logs**: Picks up daily question-digest blocks (`昨天的问题`, including indented answers) and, when Agent Deck isn't active, falls back to AI round summaries recorded inside journals.
  - *Writing tip*: Keep handwritten questions as short, single-line list items. Indented notes beneath handwritten questions or explicit markers are pulled in as answer snippets and can be edited while drafting.
- **Closed-loop Alpha ranking, deduplication & wild lapses**: Similar questions asked across multiple days are merged and ranked higher; topics previously marked **Helped in real work ★** (`_helped.md`) receive an automatic **High-utility (`+12..+18`)** ranking boost, while items retired as `[obsolete]` (`_retired.md`) are filtered out and low-yield obsolete topics are gently deprioritized. If an existing vault card matches via word-boundary or token overlap, a clickable **Re-asked card** badge appears with one-click **Revisit in Tutor** and Local FSRS **Review sooner**.
- **1-click harvest, keyboard Inbox triage & consolidation** (all actions are undoable):
  1. **1-click or custom candidate capture**: Each harvested item previews its inferred `#ct/*` type and offers 1-click **`⚡ Inbox`** (instant template draft) and 1-click **`Promote now`** when answer context exists, alongside **Draft** (custom Q&A or Cloze editor, **Ready now** or **Cool 1d**, optional **AI Draft**), **To Tutor**, **Dismiss**, or **Copy Batch Prompt** / **Delegate Batch**.
  2. **Unified Harvest + Inbox keyboard flow, live file sync & consolidation**: Harvest candidates and Inbox drafts share one cursor (`↑/↓` or `j/k` to move, `Space`/`Enter` for quick inbox / promote, `p` **Promote now**, `Backspace`/`x` **Dismiss**, `d` **Defer 1d**, `t` **To Tutor**, `e` **Edit**, `z` **Multi-step undo**), while external Agent Deck writes refresh badges and drafts live without interrupting inline edits. Add quick notes or `thought X -> actually Y` reversals alongside a **7-day promote budget** and cumulative **`★ N real hits`** badge, or consolidate multiple items into 1 principle card.
  3. **Leeches, obsolescence & helpful hits**: Cards reaching your lapse threshold surface one-click Tutor, pause, or drop actions; press `S` or click the inline **`★`** button during review (or use the card menu) to log **Helped in real work ★** (`_helped.md`) or retire as **Obsolete / AI handles now** (`_retired.md`), feeding directly back into future harvest ranking.

## Phone ⇄ computer sync

- **In Local FSRS mode**: `fsrs-state.json` syncs natively alongside your vault (iCloud / Obsidian Sync / Git) and merges deterministically without conflicts.
- **In AnkiConnect mode**: Uses your own [Upstash](https://upstash.com) Redis REST endpoint as a lightweight relay (free tier is plenty):
  1. Answer on mobile → pushed immediately → desktop polls (5s while active, 30–60s idle) and applies to Anki → live 3-step indicator updates (**Saved → Uploaded → In Anki**).
  2. Offline mobile answers queue locally via atomic `HSETNX` and never double-apply; stale cards answered elsewhere grey out on arrival.
  3. Only card IDs, ratings, timestamps, device names, and progress snapshots cross Redis — card prose never leaves your vault.
  4. **Setup**: Create a Redis database at [console.upstash.com](https://console.upstash.com), paste REST URL + read-write Token into Settings → Phone sync, and press **Test connection**.

## Commands & requirements

- **Commands**: `Open Card Walk` · `Sync / save progress now` · `Toggle Play / Classic mode` · `Harvest recent questions to drafts` · `Send line / selection to Socratic Tutor` · `Save line / selection to Inbox draft`
- **Requirements**: Obsidian **1.5.0+** (Desktop & Mobile). **No Anki required** in default Local FSRS mode. Anki + AnkiConnect + Flashcards plugin only needed for Anki mode; Upstash Redis only for Anki mobile relay; [Agent Deck](https://github.com/MatsuriMW/obsidian-agent-deck) is optional.

## Network use & privacy

Card Walk has zero telemetry and only makes network requests you explicitly configure: local AnkiConnect (`http://127.0.0.1:8765`, optional), your Upstash Redis REST URL (optional), or your own BYOK LLM / local Ollama endpoint (optional).

## Install & development

Search **Card Walk** in Settings → Community plugins, use BRAT (`MatsuriMW/card-walk`), or download `main.js`, `manifest.json`, and `styles.css` from [Releases](https://github.com/MatsuriMW/card-walk/releases) into `<vault>/.obsidian/plugins/card-walk/`.

```bash
npm install
npm run check        # eslint + node:test (138 tests) + esbuild + node --check
npm run build:sync   # build and hot-reload into a local vault
```

## Feedback & license

Follow updates or share feedback via [@Matsurimywaifu](https://x.com/Matsurimywaifu) or [GitHub Issues](https://github.com/MatsuriMW/card-walk/issues).

[MIT](./LICENSE)
