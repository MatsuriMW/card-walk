# Card Walk（刷卡）设计文档

Obsidian 侧栏刷卡与温和认知维护台，按社区公开插件标准设计：零 Node / Electron 依赖、中英双语（`zh` / `en`）、个人配置默认留空、`Markdown-first`。Card Walk 是独立插件——与 Agent Deck 等外部工具仅保持可选数据/派发互通，不继承其约束；核心刷卡与排程完全离线运行，同时原生支持可选 BYOK 内置 AI 能力（如 Socratic Tutor 原地追问）。

## 核心能力

-   **抽卡与 Anki 排程**：扫描库内 `#card` 卡片与 `==挖空==` 列表块（读取 Flashcards 插件写在 frontmatter `flashcards` 中的「块 ID → `nid`」），在侧栏按「重来 / 困难 / 良好 / 简单」作答并经 AnkiConnect 写回真实复习耗时。
-   **可选手机实时同步**：直连用户自建的 Upstash Redis REST `/pipeline`（零自建后端），手机端可看卡作答并在电脑在线后自动补进 Anki；未填同步配置时电脑端照常使用。
-   **可选语义归学科**：按双链与目录规则归类；若安装 `second-brain-local` 则可复用其 `embedCached` 做兜底语义归类。
-   **认知增量闭环（Cognitive Delta v1）**：支持插件内一键扫描提问（`agent-deck.api.getRecentQuestions`、离线 `Agent Deck/记忆/_btw-feed.md` 与日记/Dream 兜底）、`/btw` 旁问 `+15` 提权、任务从句剥离与工程细节过滤、主会话关联跳转、候诊室「待审」模板/BYOK 制卡、14 天「放凉了」折叠预览、`#ct/*` 卡型分层加权、`Tutor` 队列内联追问与断点存草稿回流、水蛭卡 `lapses` 提醒与选择性暂停（完整规格见 [docs/cognitive-delta-spec.md](./docs/cognitive-delta-spec.md)）。
-   **双模式游戏化刷卡（Play 默认开启 / Classic 无损切换）**：顶栏 `✦`（按设备独立记忆）随时切换 Play 与 Classic；Play 提供不因「重来」清零的诚实心流光晕、3 套 Web Audio 合成音色包、`重来 → 拾回`、定性 5 档记忆阶位与跨阶暴击、非破坏性 `Burn` 毕业、`Wrap-up` 优雅收尾、可选二键极简评分、微光边框与收工明信片（完整规格见 [docs/gamification-spec.md](./docs/gamification-spec.md)）。
-   **刷卡一键 Socratic Tutor（A / B 双引擎）**：每张卡揭开前后均可点击「追问 / `T`」深入提问——未装 `agent-deck` 时自动开启卡片内联 BYOK 对话抽屉（经 Obsidian `requestUrl` 直连 OpenAI 兼容 / 本机免 Key Ollama / Claude / Gemini，揭开前严禁剧透）；已装 `agent-deck` 时可在设置里选择派发 `agent-deck`（A）或内置对话（B），未填 Key 时降级剪贴板 Prompt。
-   **分层架构（**`src/*.js`**，36 模块）**：
    
    -   **L0 纯逻辑**（零 `obsidian` / `@codemirror/*` / DOM 依赖）：`constants.js`、`utils.js`、`card-meta.js`、`card-text.js`、`delta.js`、`fsrs.js`（FSRS-6 / FSRS-5 零依赖算法）、`gamify.js`、`i18n.js`、`subjects.js`。
    -   **L1 服务层**：`anki.js`、`harvest.js`、`inbox.js`、`local-scheduler.js`、`pool.js`、`relay.js`、`scheduler.js`（统一 `Scheduler` 抽象与路由）、`tracker.js`、`tutor-llm.js`、`vault-edit.js`（共享原子 Markdown 块编辑/撤销）。
    -   **L2 视图与交互**：`dom.js`、`focus.js`、`fx.js`、`gamify-ui.js`、`harvest-view.js`、`settings.js`、`sync-panel.js`、`triage-view.js`、`tutor-chat.js`、`ui-shared.js`、`view.js`、`walk-card.js`。
    -   **L3 入口**：`main.js`（含 `harvest-delta` 命令）。
    -   **硬约束**：`test/arch.test.mjs` 强制所有模块声明于 `LAYERS`、严格无环、单文件 `<= 450` 行、双语键完全对称且无未使用键。

## 排程与同步：Anki / 独立 FSRS 双模式等价

-   **统一排程接口（**`SchedulerRouter`**）**：通过 `schedulerMode` 在 **AnkiConnect 模式**与 **内置 FSRS 模式**间无缝切换，抽卡权重（逾期分级 `late` \+ 卡型 `typeBoost` \+ 学科休眠）、水蛭卡 `lapses`、选卡（多挖空独立排程 / `#card-reverse` 正反双卡）、退卡暂停、`added:14` 稳态估算、每日热力图完全等价。
-   **内置 FSRS-6 / FSRS-5（**`src/fsrs.js` **+** `src/local-scheduler.js`**）**：彻底脱离 Anki 在电脑/手机独立运行，核心公式精确对齐 **Anki 26.9.4 /** `fsrs-rs v6.6.2`（21 默认权重 + 19 权重 FSRS-5 兼容、换日线整数 `dayDiff`、遗忘上限 `s / exp(w[17] * w[18])`、单学习步直接毕业）；支持负载均衡 Fuzz + Easy Days、自动掩埋兄弟卡、按学科独立权重、精确 Anki 导入（`prop:due=0` / 二分锚点 + `memoryStateFromSm2` 反算）与标准 `fsrs-optimizer` `revlog.csv` 导出（不内嵌优化器/模拟器）；状态存插件目录 `fsrs-state.json`（LWW 合并 + `byDay` 取大 + `revlog` 去重），`anki` 模式零写入。
-   **Upstash 实时同步（Anki 模式手机端）**：直连自建 Redis REST `/pipeline`（不传卡片正文，仅 `cw:hb` / `cw:snap` / `cw:snapv` / `cw:ans` / `cw:goal`），手机 `HSETNX` 防覆写、5 分钟 `applying` 崩溃对账、电脑按手机活跃度自适应 5s / 30s / 60s 轮询。

## 认知增量工作流（V1a++ & V1b & V2 核心已落地）

-   **目录与标签契约**：`inboxFolder`（默认空，关闭该功能）与主卡池/Anki/快照彻底隔离，跳过 `_*.md`；支持 4 类 `#ct/*` 标签（问答卡中置于 `#card` 之前）及单行 `<!-- cw:src=...;cool=...;seen=...;reason=...;key=... -->` 元数据，收进正式笔记时整段剥离（保留前后 `^block-id`）。
-   **候诊室「待审」与** `Tutor` **队列**：展示顶格块摘要与原出处跳转（库内块号优先、会话 ID 复制剪贴板），提供「收进 / 放过 / 转 Tutor / 延后 1 天」与 14 天折叠「放凉了」，双文件校验且不静默新建缺失日记；两页签均禁用聚焦与刷卡快捷键，不计入当日目标与计时。
-   **温和退场、水蛭回炉与学科休眠**：揭开后提供 `uncard()`（仅对原未暂停卡片调 `suspend`，撤销仅恢复该批 ID）；`lapses >= leechThreshold`（含手机端 via `cw:snap.lapses`）提示「派发 Tutor（探测 `agent-deck.api.delegate`，失败自动复制）/ 复制给 Tutor / 先暂停单卡 / 不再制卡」；`pausedSubjects` 跳过「全部」队列但保留芯片可单独查看；每 10 分钟异步估算 `added:14` 稳态趋势。
-   **性能与质量门禁**：`walkPool()` ~70ms（8.4×，5,824 文件 / 3,810 卡）、`local.openNotes()` ~13ms、`WeakMap` \+ `sig()` 缓存热点查询；`npm run check`（ESLint + 120/120 单测含 `--cw-*` CSS/版本/按钮权重护栏 + `main.js`）、`oxlint` 0 告警（57 文件）、`redact.py --check` 0 报错、单文件 `<= 450` 行。
-   **文档状态**：中英双语公开文档（`README.md` / `README.zh-CN.md`）与设计规格已同步最新能力。
