# Card Walk（刷卡）设计文档

Obsidian 侧栏刷卡与温和认知维护台，按社区公开插件标准设计：零 Node / Electron 依赖、中英双语（`zh` / `en`）、个人配置默认留空、`Markdown-first`。Card Walk 是独立插件——与 Agent Deck 等外部工具仅保持可选数据/派发互通，不继承其约束；核心刷卡与排程完全离线运行，同时原生支持可选 BYOK 内置 AI 能力（如 Socratic Tutor 原地追问）。

## 核心能力

-   **抽卡与 Anki 排程**：扫描库内 `#card` 卡片与 `==挖空==` 列表块（读取 Flashcards 插件写在 frontmatter `flashcards` 中的「块 ID → `nid`」），在侧栏按「重来 / 困难 / 良好 / 简单」作答并经 AnkiConnect 写回真实复习耗时。
-   **可选手机实时同步**：直连用户自建的 Upstash Redis REST `/pipeline`（零自建后端），手机端可看卡作答并在电脑在线后自动补进 Anki；未填同步配置时电脑端照常使用。
-   **可选语义归学科**：按双链与目录规则归类；若安装 `second-brain-local` 则可复用其 `embedCached` 做兜底语义归类。
-   **认知增量闭环（Cognitive Delta Loop）**：支持插件内一键扫描提问（`agent-deck.api.getRecentQuestions`、离线 `Agent Deck/记忆/_btw-feed.md` 与日记/Dream 兜底；日记自动跳过 `💡 旁问：` / `💡 Side Q:` 归档行同时保留手写 `💡`，采集手写问句/显式手标下的缩进回答，并对 `privateLinks` 做块级过滤而非整篇跳过）、`/btw` 旁问 `+15` 提权、**信念更新与品味红线**抓取、**用户自定义触发/忽略规则**（`#ct/*: 词` / `/regex/iu`）、收割面板独立 **「粘贴 AI 对话」**（本地规则提取 / BYOK AI 深度挖掘 1–3 条）、**「旧卡复发（野生遗忘）」**词边界+重叠识别及一键 **回炉追问 / FSRS 提前复习（`nudgeNoteDue`）**、主会话关联跳转、编辑器随时抓取（`send-to-inbox` / `send-to-tutor`，含 `原以为 → 实际是` 反转模板）、Inbox 顶部快捷新增/7 天周预算（`inboxWeeklyBudget`）/多卡合并（草稿+合并篮 → 1 张原则卡）、待审原地编辑与「保存并收进」（`editDraft`）、一步直进正式笔记（`promoteBlockDirect`）、14 天「放凉了」折叠预览、`Card Inbox/_promoted.md` · `_helped.md` · `_retired.md`（均 `private: true`）、设置页 5 组折叠+一键预设（`enableDefaultInbox`）、`#ct/*` 卡型分层加权、`Tutor` 队列内联追问/顶部快捷新增/入队与断点存草稿回流、水蛭卡提醒与过时/现实用上标注；`daily-delta/scripts/prefilter.mjs` 通过 `--card-walk` 共享 `src/delta.js`（`delta-rules.js`），配套离线反事实规则对比回放脚本 `scripts/replay-delta.mjs`（完整规格见 [docs/cognitive-delta-spec.md](./docs/cognitive-delta-spec.md)）。
-   **双模式游戏化刷卡（Play 默认开启 / Classic 无损切换）**：顶栏 `✦`（按设备独立记忆）随时切换 Play 与 Classic；Play 提供不因「重来」清零的诚实心流光晕、3 套 Web Audio 合成音色包、`重来 → 拾回`、定性 5 档记忆阶位与跨阶暴击、非破坏性 `Burn` 毕业、`Wrap-up` 优雅收尾、可选二键极简评分、微光边框与收工明信片（完整规格见 [docs/gamification-spec.md](./docs/gamification-spec.md)）。
-   **刷卡一键 Socratic Tutor（A / B 双引擎）**：每张卡（含回看 `prev` 卡）揭开前后均可点击「追问 / `T`」深入提问——未装 `agent-deck` 时自动开启卡片内联 BYOK 对话抽屉（经 Obsidian `requestUrl` 直连 OpenAI 兼容 / 本机免 Key Ollama / Claude / Gemini；揭开前严禁剧透，揭开后感知记忆阶位 `stageOf` 并从直觉对比递进到边界与反事实推演；成熟卡 `interval >= 14` 天额外提供「场景考我」迁移校验，旧卡复发提供 `lapseContext` 回炉；Tutor 队列项走独立 `isTutorQueue` 提示分支并保留原始 `metaSrc` 路径）；内联抽屉开启时作答采用延迟退场（`deferredDone`）避免打断追问；正式卡回复支持一键「替换原卡」（`replaceCardBlock`，剥离 `<!-- cw:... -->` 同时保留行首/末行 `^block-id`，保护 Anki `nid` 与本地 FSRS `noteKey`，实时刷新 DOM 并提供 10 秒撤销）；已装 `agent-deck` 时可在设置里选择派发 `agent-deck`（A）或内置对话（B），未填 Key 时降级剪贴板 Prompt。
-   **分层架构（**`src/*.js`**，40 模块）**：
    
    -   **L0 纯逻辑**（零 `obsidian` / `@codemirror/*` / DOM 依赖，11 模块）：`constants.js`、`utils.js`、`card-meta.js`、`card-text.js`、`delta.js`、`delta-draft.js`、`delta-rules.js`、`fsrs.js`（FSRS-6 / FSRS-5 零依赖算法）、`gamify.js`、`i18n.js`、`subjects.js`。
    -   **L1 服务层**（11 模块）：`alpha-log.js`、`anki.js`、`harvest.js`、`inbox.js`、`local-scheduler.js`、`pool.js`、`relay.js`、`scheduler.js`（统一 `Scheduler` 抽象与路由）、`tracker.js`、`tutor-llm.js`、`vault-edit.js`（共享原子 Markdown 块编辑/撤销）。
    -   **L2 视图与交互**（17 模块）：`audio-fx.js`、`dom.js`、`focus.js`、`fx.js`、`gamepad.js`、`gamify-ui.js`、`harvest-view.js`、`inbox-tools.js`、`interlude.js`、`settings.js`、`swipe.js`、`sync-panel.js`、`triage-view.js`、`tutor-chat.js`、`ui-shared.js`、`view.js`、`walk-card.js`。
    -   **L3 入口**（1 模块）：`main.js`（注册 `open`、`sync-now`、`toggle-play-mode`、`harvest-delta`、`send-to-tutor`、`send-to-inbox` 6 条命令）。
    -   **硬约束**：`test/arch.test.mjs` 强制所有模块声明于 `LAYERS`、严格无环、单文件 `<= 450` 行、双语键完全对称且无未使用键。

## 排程与同步：Anki / 独立 FSRS 双模式等价

-   **统一排程接口（**`SchedulerRouter`**）**：通过 `schedulerMode` 在 **AnkiConnect 模式**与 **内置 FSRS 模式**间无缝切换，抽卡权重（逾期分级 `late` \+ 卡型 `typeBoost` \+ 学科休眠）、水蛭卡 `lapses`、选卡（多挖空独立排程 / `#card-reverse` 正反双卡）、退卡暂停、`added:14` 稳态估算、每日热力图完全等价。
-   **内置 FSRS-6 / FSRS-5（**`src/fsrs.js` **+** `src/local-scheduler.js`**）**：彻底脱离 Anki 在电脑/手机独立运行，核心公式精确对齐 **Anki 26.9.4 /** `fsrs-rs v6.6.2`（21 默认权重 + 19 权重 FSRS-5 兼容、换日线整数 `dayDiff`、遗忘上限 `s / exp(w[17] * w[18])`、单学习步直接毕业）；支持负载均衡 Fuzz + Easy Days、自动掩埋兄弟卡、按学科独立权重、精确 Anki 导入（`prop:due=0` / 二分锚点 + `memoryStateFromSm2` 反算）与标准 `fsrs-optimizer` `revlog.csv` 导出（不内嵌优化器/模拟器）；状态存插件目录 `fsrs-state.json`（LWW 合并 + `byDay` 取大 + `revlog` 去重），`anki` 模式零写入。
-   **Upstash 实时同步（Anki 模式手机端）**：直连自建 Redis REST `/pipeline`（不传卡片正文，仅 `cw:hb` / `cw:snap` / `cw:snapv` / `cw:ans` / `cw:goal`），手机 `HSETNX` 防覆写、5 分钟 `applying` 崩溃对账、电脑按手机活跃度自适应 5s / 30s / 60s 轮询。

## 认知增量工作流（完整端到端闭环已落地）

-   **目录与标签契约**：`inboxFolder`（默认空，关闭该功能）与主卡池/Anki/快照彻底隔离，跳过 `_*.md`（`_dismissed.md`、`_promoted.md`、`_helped.md`、`_retired.md` 均设 `private: true`）；支持 4 类 `#ct/*` 标签（问答卡中置于 `#card` 之前）及单行 `<!-- cw:src=...;cool=...;seen=...;reason=...;key=... -->` 元数据，收进正式笔记或原位替换卡片时整段剥离（保留行首/末行 `^block-id`）。
-   **候诊室「待审」与** `Tutor` **队列**：展示顶格块摘要与原出处跳转（库内块号优先、会话 ID 复制剪贴板），待审区提供顶部快捷新增（含反转切换）、7 天周预算条、多卡合并面板与「收进 / 编辑 / 保存并收进（原子回滚 + 合并撤销）/ 放过 / 转 Tutor / 延后 1 天」及 14 天折叠「放凉了」，收割区提供「粘贴 AI 对话」「回炉追问 / 提前复习」「直接收进」，Tutor 页签顶部支持快捷新增并自动展开内联追问、保留原出处 `metaSrc` 路径，双文件校验且不静默新建缺失日记；两页签均禁用聚焦与刷卡快捷键，不计入当日目标与计时。
-   **温和退场、水蛭回炉与学科休眠**：揭开后提供 `uncard()`（仅对原未暂停卡片调 `suspend`，撤销仅恢复该批 ID）；`lapses >= leechThreshold`（含手机端 via `cw:snap.lapses`）及刷卡菜单 / 回看卡提供「加入 Tutor 队列 / 派发或内置追问 / 现实用上了 ★ / 已过时退卡 / 加入合并篮 / 先暂停单卡 / 不再制卡」，成熟卡支持「场景考我」，Tutor 回复支持一键「替换原卡」原位改写；`pausedSubjects` 跳过「全部」队列但保留芯片可单独查看；每 10 分钟异步估算 `added:14` 稳态趋势。
-   **性能与质量门禁**：`walkPool()` ~70ms（8.4×，5,824 文件 / 3,810 卡）、`local.openNotes()` ~13ms、`WeakMap` \+ `sig()` 缓存热点查询；`npm run check`（ESLint + 132/132 单测共 21 套件，含 `--cw-*` CSS/版本/按钮权重护栏与 `e2e-delta-loop.test.mjs` + `main.js` `482.6kb`）、`oxlint` 0 告警（66 文件，含 `scripts/`）、`redact.py --check` 0 报错、单文件 `<= 450` 行。
-   **文档状态**：中英双语公开文档（`README.md` / `README.zh-CN.md`）与设计规格已同步最新能力。
