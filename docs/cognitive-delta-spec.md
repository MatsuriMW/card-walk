# Card Walk × Cognitive Delta：认知增量工作流与卡片分类 Spec

- **版本与状态**：`Card Walk v1.6.1`（40 个 `src/*.js` 模块、`138/138` 单测、`main.js` `521.7kb`），**Cognitive Delta Loop（认知增量循环）** 全链条已完整落地并可用（独立运行或与 Agent Deck / `daily-delta` 协作）。
- **与 `DESIGN.md` 的关系**：[DESIGN.md](../DESIGN.md) 概括插件整体能力、Anki / 内置 FSRS-6 双排程与 Upstash 实时同步；本文定义面向认知债务治理的分类契约、跨源收集、Alpha 正负效用反哺排序、候诊室极低摩擦分诊、独立排程规格、性能基线与验证门禁。

---

## 一、定位、愿景与核心原则

### 1.1 愿景与问题对策
- **核心愿景（Cognitive Delta Loop）**：把人与 AI 沟通过程中获得的信息增量（`delta`），经过筛选、抗遗忘排程与反事实追问检验，沉淀为人脑自己长期拥有的判断力与认知收益（`alpha`）——并将真实派上用场的正向收益与过时淘汰信号反哺回下一轮捕捉排序，让模型能力的增长持续复利到人自身的长期记忆权重中。
- **双端重构**：提问与捕捉端保持极低阻力（旁路提问、信念更新、粘贴对话、编辑器一键抓取、自动首扫与一键入候诊）；内化端人工补回两种良性阻力——**SRS（时间阻力，防真懂但忘）**与 **Socratic Tutor（思考阻力，防没真懂）**。

| 维度 | AI 侧记忆（如 Agent Deck Dreaming） | 人脑侧认知增量（Cognitive Delta） |
|---|---|---|
| **服务对象** | 下一次派活的 AI Agent | 负责验收、决策与泛化的人 |
| **保留重点** | 偏好、路径约束、项目踩坑规律 | 跨项目概念、概念辨析、信念纠错、品味与验收红线 |
| **丢弃内容** | 通用概念、用户科普追问过程 | 一次性调试噪音、琐碎静态配置 |

### 1.2 五条硬原则
1. **独立产品、仅数据互通**：Card Walk 是独立 Obsidian 插件，不继承任何上游工具的内部限制；与 Agent Deck 等外部插件仅保留可选数据与派发互通（消费标准 Markdown 契约、可选调用 `api.delegate` / `api.getRecentQuestions` / `api.openSession`）。
2. **核心离线 + 可选 BYOK 内置 AI**：收割、规则分类、Alpha 画像排序、候诊室分诊、本地 FSRS-6 排程与抽卡全部完全离线运行；同时针对深挖 AI 对话、多卡合并与原地苏格拉底追问，原生支持自填 Key（BYOK）内联 AI 对话与本机免 Key Ollama，未配置时平滑回退本地模板与剪贴板 Prompt。
3. **Markdown-first**：只使用 Obsidian 原生列表、表格、双链、标签、块 ID 与 HTML 注释。
4. **人工审批不可绕过**：AI 与预筛脚本只生成草稿或待审队列，绝不静默写入正式卡片与主牌组。
5. **温和无焦虑**：以周预算节流代替无限堆积，不渲染威慑性欠账红点或掌握度百分比，支持现实命中标注与正向反哺、多卡合并重构、温和退卡与学科休眠。

---

## 二、两层正交分类体系

### 2.1 上游知识路由（4 条去向）

| 知识层级 | 判断信号 | 去向 | 进 SRS |
|---|---|---|---|
| **临时项目细节** | 单项目一次性修 bug、临时脚本参数、局部样式微调 | 丢弃出学习流（留在会话或工作日志） | 否 |
| **项目专有术语** | 仅单项目内部高频、不跨项目复用的模块/业务词 | 追加至项目术语表（`reviseGlossary()`） | 否 |
| **原子可复习知识** | 跨 `>= 2` 项目概念、反直觉纠错、信念翻转、品味/验收红线 | `Card Inbox/YYYY-MM-DD.md`（SRS 候选池） | 审批后入库 |
| **结构 / 全局知识** | 系统心智模型、架构全貌、工程权衡、高风险假设 | `Card Inbox/Tutor Queue.md`（Tutor 队列） | 仅断点回流 |

> 对项目细节不搞一刀切：临时噪音留在执行记录；**高风险决策与脆弱假设**推给 Socratic Tutor 做推理检验，或写成带 `[[Project]]` 双链、项目结束后即可休眠或退场的短期验收卡。

### 2.2 下游 SRS 卡型标签（4 类 + Tutor 标签）

统一使用 **`#ct/`** 前缀（避免使用 `#card/`：因 `/` 为词边界，会误匹配 `CARD` 正则与 Flashcards 的 `basicTag: "card"`）。

| 标签 | 中文 / 英文 | 适用场景 | 推荐权重 | 自动映射信号（`src/delta-rules.js`） |
|---|---|---|---|---|
| `#ct/term` | 术语 / Term | 反复打断思考流的高频底层词 | `0.5` | 概念提问（`是什么` / `什么意思` / `解释一下`） |
| `#ct/contrast` | 辨析 / Contrast | 易混概念的本质差异与边界 | `1.2` | 辨析与假设追问（`为什么` / `有什么区别`） |
| `#ct/correction` | 纠错 / Correction | 「原以为 X，实际 Y」、认知翻转与坑点 | `1.8` | `BELIEF_UPDATE_RE`（`P0` / `75` 分）与旧卡复发 |
| `#ct/check` | 验收 / Check | Review 代码或 AI 产出必查的品味与工程红线 | `1.5` | `TASTE_CHECK_RE`（`P1` / `70` 分，兼容 `camelCase` 与技术标识符） |
| `#ct/tutor` | 追问 / Tutor | 仅用于 `inboxFolder` 内 `- [ ]` 队列项 | 不进 SRS | 仅在暴露真实认知断点时存草稿回流 |

- **用户自定义规则叠加**：支持通过 `deltaCustomTriggers` 编写 `#ct/<type>: 关键词` 或 `/regex/iu` 正则，匹配时直接定权并赋指定 `#ct/*` 标签；`deltaCustomIgnore` 作为最高优先级熔断规则，命中即整条忽略。
- **原生 Anki 与兼容表现**：Flashcards 同步剥离 `#card` 而保留 `#ct/*`；Card Walk 正文隐藏 `#ct/*` 并展示对应角标；未标注的存量旧卡维持默认权重 `1.0`。

---

## 三、数据流总览

```mermaid
flowchart LR
    SrcRaw["AI 会话与旁问 (Agent Deck API + 始终合并 _btw-feed.md)"] --> Rules["共享规则与 Alpha 引擎 (delta-rules.js + delta.js)"]
    SrcDone["已完成任务手标 (Agent Deck/done/*.md markerOnly)"] --> Rules
    SrcDigest["日记与 Dream (昨天的问题 / 手写问句 / 多行记忆答案)"] --> Rules
    SrcPaste["粘贴 AI 对话 (本地提取 / BYOK 深挖)"] --> Rules
    SrcPaste -->|"BYOK 深挖 1-3 条直写"| Inbox["Card Inbox/YYYY-MM-DD.md (待审)"]
    Editor["编辑器选区或快捷新增 (send-to-inbox / 反转模板)"] --> Inbox
    Editor -->|"send-to-tutor / 顶部快捷新增"| TutorQ["Card Inbox/Tutor Queue.md"]

    Rules -->|"customIgnore / 噪音 / 块级私密"| Drop["丢弃出学习流"]
    Rules -->|"单项目术语"| Gloss["Projects/project/术语表.md"]
    Rules -->|"P0/P1 候选 (⚡ 一键入候诊 / 模板 / BYOK)"| Inbox
    Rules -->|"一键直接收进"| Active["正式笔记 / Anki / 本地 FSRS-6"]
    Rules -->|"心智模型 / 高风险假设"| TutorQ
    Rules -->|"命中已有 SRS 卡 (旧卡复发)"| Lapse["Wild Lapse 回炉 (追问 / FSRS 提前复习)"]

    Inbox -->|"全键盘/一键审批 / 7天周预算 / 合并卡 / 原地编辑收进"| Active
    Inbox -->|"收进记录 key"| PromotedLog["Card Inbox/_promoted.md (private: true)"]
    Inbox -->|"放过记录 key"| DismissLog["Card Inbox/_dismissed.md (private: true)"]
    PromotedLog --> Rules
    DismissLog --> Rules

    Active -->|"刷卡 / 成熟卡场景考我 / 水蛭回炉"| Tutor["Socratic Tutor (分阶段反事实内置 / 派发)"]
    Lapse --> Tutor
    TutorQ -->|"队列内联对话 (isTutorQueue)"| Tutor
    Tutor -->|"断点存草稿"| Inbox
    Tutor -->|"一键替换原卡 (replaceCardBlock)"| Active

    Active -->|"现实用上了 (外置 ★ / S 键)"| HelpedLog["Card Inbox/_helped.md (private: true)"]
    Active -->|"已过时退卡 / 合并退卡"| RetiredLog["Card Inbox/_retired.md (private: true)"]
    HelpedLog -->|"+12..+18 高效用域提权"| Rules
    RetiredLog -->|"[obsolete] 过滤与降权"| Rules
```

---

## 四、`Cognitive Delta v1` 纯 Markdown 开放契约

### 4.1 目录隔离与控制文件
- 将 `inboxFolder`（默认推荐名 `Card Inbox`，配置项默认留空即关闭）加入 Flashcards `syncScope.excludedFolders`（若使用 Agent Deck，建议加入 `delegate.excludedDirs`）；**不要**加入 Card Walk `excludeFolders`。
- `walkPool()` 在 `excludeFolders` 之前优先识别 `isInbox()`，自动跳过 `inboxFolder` 下全部 `_*.md` 文件；主卡池（`all` / `due` / `new`）与手机快照 `buildSnapshot()` 均不含 `inboxFolder` 内容。
- **4 个下划线生命周期日志**（frontmatter 固定包含 `private: true`，行结构为 `- YYYY-MM-DD \`<key>\` [tag] [[主题]] · <src>`，缺省字段自动省略）：
  - `Card Inbox/_dismissed.md`：记录主动「放过」或合并清理源草稿时的去重 `key`（超过 90 天自动修剪）。
  - `Card Inbox/_promoted.md`：记录「收进」「保存并收进」或「直接收进」正式笔记的 `key`，用于 7 天周预算计数并在同时间窗内阻止重复扫回。
  - `Card Inbox/_helped.md`：记录刷卡时按外置 `★` 按钮或 `S` 键标注「现实用上了」的卡片 `key`、`[[主题]]` 与来源路径，既驱动卡片正面 `★ N` 徽章，也通过 `buildAlphaProfile()` 对后续收割中的同主题新候选赋予 `+12..+18` 正向提权（`★ 高效用域`）。
  - `Card Inbox/_retired.md`：记录「已过时退卡（`[obsolete]`）」与多卡合并退卡（`[merged]`）的卡片 `key`、`[[主题]]` 与来源路径；`buildAlphaProfile()` 会跳过 `[obsolete]` 的 `key` 并对非 `P0`/非 `/btw` 的淘汰旧主题温和降权（`-10`），同时豁免 `[merged]` 合并退卡。

```markdown
- [[HTTP]] 幂等与安全的核心区别： #ct/contrast <!-- cw:src=日记/2026_12_07.md#L42;seen=2;cool=2026-12-08;reason=跨项目 · ❓追问;key=a1b2c3 -->
  - 安全要求请求==不改变服务端资源状态==（如 `GET`）。
  - 幂等要求多次重复执行与==单次执行结果一致==（如 `DELETE`、`PUT`）。

- [[HTTP]] `PUT` 与 `PATCH` 的语义差异： #ct/check <!-- cw:src=日记/2026_12_07.md#L60;cool=2026-12-08;reason=Pin -->

  | 方法 | 语义 | 验收红线 |
  |---|---|---|
  | `PUT` | ==整体替换==目标资源 | 客户端漏传字段不得被静默清空 |
  | `PATCH` | ==局部更新==目标资源 | 须明确显式 `null` 与缺省字段的处理 |

- [[Redis]] 为什么手机端重发状态更新要用 `HSETNX` 而不是 `SET`？ #ct/correction #card <!-- cw:src=日记/2026_12_07.md#L88;cool=2026-12-08;reason=反直觉坑点 -->
  - `HSETNX` 仅在字段不存在时写入，避免重发把电脑端已改成的 `applied` 覆写回 `queued`。

- [ ] [[Card Walk/同步状态机]] 端到端离线队列与快照版本号的竞态边界 #ct/tutor <!-- cw:src=日记/2026_12_07.md#L120;cool=2026-12-07;reason=高风险决策 -->
```

> **问答卡标签顺序**：列表卡片扫描正则匹配行内 `#card`，部分解析器仅在行尾以 `#card` 结尾时才清洗主标签，因此 `#ct/*` 必须放在 `#card` **之前**。

### 4.2 `<!-- cw:... -->` 元数据规范
- **可选 5 键**：
  - `src`：库内 `<relpath>#^<id>` / `<relpath>#L<line>`，或本地会话 `<client>:<sessionId>#<loc>`（如 `agy:<convId>#S<step>`、`claude:<sessionId>#L<line>`、`codex:<sessionId>#L<line>`；严禁引用会被清理的 `^ad-*` / `^agy-*` / `^codex-*` / `^claude-*` 临时任务块号）。
  - `cool`：`YYYY-MM-DD` 冷静期日期。
  - `seen`：同概念在时间窗内的累计出现次数。
  - `reason`：触发信号短摘要（如 `跨项目 · 信念纠错`、`★ 高效用域`、`自定义规则`）。
  - `key`：上游块去重哈希（模板草稿、AI 深挖草稿、手动快捷新增与多卡合并草稿统一生成并写入 `key`，保证去重与结果追踪完整）。
- **解析与剥离**：仅解析 fenced code block 之外的行；字段以 `;` 分隔，每段按首个 `=`（`indexOf("=")`）切分，忽略未知键；字面 `;` 转义为 `%3B`，禁含 `-->`。收进正式笔记（`promote` / `promoteBlockDirect`）与原地替换原卡（`replaceCardBlock`）时整段剥离并保留行首或末行 `^block-id`。

### 4.3 Tutor 剪贴板 Prompt 模板（兜底 / 外部派发）
- **中文（`STR.zh`）**：`请用 socratic-tutor 模式对我做 2～3 轮针对性追问，不要直接讲解或剧透挖空答案：\n- 主题/卡型：{typeOrTutor}\n- 路径：{contextOrSrc}\n- 内容：\n{text}\n- 触发：{reason}\n先让我用自己的话解释机制或边界；只在暴露答错或卡壳断点时给 1 张改写草稿或建议删卡。`
- **英文（`STR.en`）**：`Run a targeted 2-3 turn socratic-tutor check below. Do NOT lecture or reveal cloze answers upfront:\n- Topic/Type: {typeOrTutor}\n- Context: {contextOrSrc}\n- Content:\n{text}\n- Trigger: {reason}\nAsk me to explain the mechanism or boundary first. Only on a real gap, propose 1 sharper rewrite draft or suggest dropping the card.`

---

## 五、上游接口、四源深度融合与规则共享

### 5.1 四源发现通道、环境脉搏与共享 Pure-Node 规则
1. **插件内 Agent Deck 四源融合与零写入脉搏（`src/harvest.js`）**：
   - **源 1 — 桌面实时会话接口**：调用可选接口 `agent-deck.api.getRecentQuestions({ days, includeBtw: true })`（读取 Antigravity 旁问 fork、Claude `<command-name>/btw</command-name>` / `history.jsonl`、DSH `dsh-btw` 及行内 `/btw`）；
   - **源 2 — 跨端旁问汇总流（始终并行合并）**：无论桌面 `getRecentQuestions` 是否可用，**始终并行读取** `Agent Deck/记忆/_btw-feed.md` 并经 `rankAndDedupeCandidates` 按 `key` + `Jaccard >= 0.65` 去重，确保手机或异机同步过来的 `/btw` 旁问在桌面端绝不漏抓；
   - **源 3 — Dream 记忆多行答案提取**：扫描 `Agent Deck/记忆/*.md`（尊重 `dream.dir` / `memoryDir` 配置），提取 `verdict === "refuted"`（`P0` / `100` 分）与 `kind: lesson | pattern`（`P2` 配额）的首行结论，并将首行之后的非标题正文行合并脱敏为 `answer`（上限 400 字），使 Dream 候选可直接一键制卡；
   - **源 4 — 已完成任务归档显式手标（`markerOnly`）**：扫描 `Agent Deck/done/*.md`（尊重 `doneDir` / `archiveDir` / `doneFile` 父目录），跟踪 Markdown 日期小节标题，仅抓取 `术语更正：`、`验收通过/已实测：`、`Pin:`、`📌`、`❓`、`✍️ 答：` 及其下方缩进答案（`source: "deck:done"`），自动忽略常规任务流水账；
   - **零写入增量脉搏（`peekDeltaPulse`）与实时 Vault 联动（`classifyDeltaVaultEvent`）**：提供 5 分钟内存 TTL 的 `1d` 轻量探测，并在 `onLayoutReady` 后监听外部对 `inboxFolder`、Dream 目录、`done` 目录及今日日记的变更（内部写通过 `_internalWriteAt` 抑制自触发，行内编辑态通过 `isEditingInline()` 保护草稿输入），防抖自动刷新 `✦N` 脉搏徽标与待审面板。
2. **`daily-delta` 共享导入（Eliminating Rule Drift）**：
   - `daily-delta/scripts/prefilter.mjs` 通过 `--card-walk <path>`（默认 `$CARD_WALK_DIR` 或 `~/claude/card-walk`）导入 `<card-walk>/src/delta.js`（由 [src/delta.js](../src/delta.js) 聚合导出 [src/delta-rules.js](../src/delta-rules.js) 与 [src/delta-draft.js](../src/delta-draft.js)），并自动读取库内 `card-walk/data.json` 的 `deltaCustomTriggers` 与 `deltaCustomIgnore`，共用 `deltaKey`、`classifyQuestion`、`extractJournalCandidates`、`parseBtwInput`、`stripPrefixes`、`parseDismissedKeys`、`parseDeltaLogEntries`、`buildAlphaProfile`、`scoreAlphaSignal` 及核心正则，确保两端生成的去重 `key`、卡型推断与排序语义逐字节一致。
   - 同时复用 Agent Deck Context Core 只读工具（`loadMemories` + `activeMemories` 先滤除 `status: "rejected"` 再提取 `lesson`/`pattern` 与 `verdict === "refuted"`、`vaultFind(vault, q, { fulltext: false })`、`reviseGlossary()`）。
3. **离线反事实规则对比回放（`scripts/replay-delta.mjs`）**：
   - 导出 `collectReplay()` 与 `diffReplay()`，离线读取历史日记、`btwFeed` 与 `Card Inbox` 全量状态（`promoted` / `dismissed` / `pending` / `helped` / `retired` / `unlabeled`，同步构建 `alphaProfile`），支持 `--triggers`、`--ignore`、`--days`、`--end`、`--private-links`、`--include-ai-rounds`、`--btw-feed`、`--max`、`--out`、`--compare`、`--json`。
   - 对结果归因按 `key` 或 `<path>#L<line>`（`src`）同时关联 `_promoted.md`、`_dismissed.md`、`_helped.md`、`_retired.md`，输出 `outcomeTotals`（命中候选结果）与 `outcomeLogTotals`（全库历史 Alpha 日志基数），用于在调整规则或自定义触发词前后量化对比 `+added / -removed / ~changed` 与回归风险（`removedPromoted` / `addedDismissed`），全过程不触发写入或 LLM 调用。

### 5.2 四方隔离矩阵

| 库内 / 本地源 | Flashcards | Agent Deck | Card Walk | `daily-delta` |
|---|---|---|---|---|
| 本地会话 Transcript / `_btw-feed.md` | 不扫描 | 生成摘要 / 旁问记录 | `api.getRecentQuestions` **+** 始终合并 `_btw-feed.md` | **主输入源**（知识型追问与回答前 400 字；过滤派活确认） |
| `日记/YYYY_MM_DD.md` | 扫描正式卡 | 写入 `🤖`，Dream 采样 | 抽正式卡、收割补源、默认晋升目标 | **主输入源**（`昨天的问题`、手写问句+缩进回答、显式手标） |
| `Agent Deck/done/已完成任务.md` | 忽略或按 Scope | 归档完成 AI 块 | **收割仅扫显式手标**（`markerOnly: true`） | **仅扫显式手标**（`术语更正` / `验收通过` / `Pin` / `📌` / `❓` / `✍️`） |
| `Agent Deck/记忆/*.md` | 不扫描 | Dream 正本 | 收割提取首行 + 多行正文 `answer` | **副输入源**（`refuted` `P0` + `activeMemories` `lesson`/`pattern` 保底配额） |
| `Agent Deck/工作日志/` | 不扫描 | 手动汇总 | 不扫描 | **显式跳过** |
| `Projects/<p>/术语表.md` | 不扫描 | 注入派活上下文 | 不扫描 | 查重 + `reviseGlossary()` |
| `Card Inbox/*.md` | **`excludedFolders` 排除** | 建议 `delegate.excludedDirs` | **扫入 `pool.inbox` / Tutor** | 写草稿 + 读现存 `key=` 去重 |
| `Card Inbox/_dismissed.md` | 随目录排除 | **`private: true` 硬隔离** | 「放过」/合并清源时追加 `key` | 读入并跳过已拒绝 `key` |
| `Card Inbox/_promoted.md` | 随目录排除 | **`private: true` 硬隔离** | 收进 / 直进时追加 `key`，扫描跳过 | 读入并跳过已收进 `key`（`skippedPromoted`） |
| `Card Inbox/_helped.md` | 随目录排除 | **`private: true` 硬隔离** | 点 `★` / `S` 键追加 `key` + `[[主题]]` + `src`，反哺收割 `+12..+18` | Alpha 画像提权 + 回放归因统计 |
| `Card Inbox/_retired.md` | 随目录排除 | **`private: true` 硬隔离** | 过时退卡 `[obsolete]` / 合并退卡 `[merged]` | 过滤 `[obsolete]` `key`、降权旧主题 + 回放归因 |

> **日记清洗细则**：日记收割通过 `BTW_LOG_RE` 自动跳过工具归档的 `💡 旁问：` / `💡 Side Q:` 行，同时保留用户手写的独立 `💡`；提取手写问句与显式手标紧邻的缩进回答块作为参考上下文；对命中 `privateLinks` 的双链执行**块级跳过**而非整篇过滤。

### 5.3 预筛评分、Alpha 正负反哺、去重与旧卡复发匹配
1. **游标与跨进程防重**：`daily-delta` 游标存库外 `$XDG_STATE_HOME/daily-delta/watermark.json`（回退 `~/.local/state/daily-delta/watermark.json`，支持 `--state`）；人机共享去重集读取 `Card Inbox/_dismissed.md`、`Card Inbox/_promoted.md`、`_retired.md`（仅 `[obsolete]` `key`）与当前候诊室已存在 `key=`。
2. **规则与 Alpha 闭环优先级（[src/delta-rules.js](../src/delta-rules.js) + [src/delta.js](../src/delta.js)）**：
   - **第一关（忽略优先）**：命中 `deltaCustomIgnore`（支持子串与 `/regex/iu`，长度 `<= 200` 且屏蔽不安全正则标志）立即丢弃，不进入任何后续打分。
   - **第二关（密钥脱敏）**：经 `SECRET_PATTERNS` 清洗 Bearer / `sk-*` / `ghp_*` / `AKIA*` / 常见环境变量 Key 后再截断进入上下文或提示词。
   - **第三关（分类与加权）**：
     - **`P0`**：概念提问（`是什么` / `什么意思` / `解释一下`）、困惑追问（`没看懂` / `换个说法`）、信念纠错 `BELIEF_UPDATE_RE`（`75` 分，`#ct/correction`）、`昨天的问题`、显式手标（`术语更正` / `验收通过` / `Pin` / `📌` / `❓`）、`verdict === "refuted"` 记忆。
     - **`P1`**：品味/验收红线 `TASTE_CHECK_RE`（`70` 分，`#ct/check`，在含技术上下文时兼容 `camelCase` 标识符）、辨析假设追问（`为什么` / `有什么区别` / `原以为`）、`✍️ 答：`；同时按用户自定义规则 `deltaCustomTriggers` 叠加触发与指定 `#ct/*` 标签；`/btw` 旁问固定享 `BTW_WEIGHT_BONUS = 15` 提权；明确过滤派活/状态伪提问与长篇代码审稿指令。
     - **`P2`**：独立 Dream 记忆保底配额（`--dream-quota` 默认 `3` 席）并通过 `DREAM_AI_CODE_RE` 分离 AI 侧工程琐事与人脑侧候选。
   - **第四关（Alpha 正负效用反哺，`scoreAlphaSignal`）**：
     - 匹配候选的 `projects`、正文 `[[主题]]` 或 `query`：若命中 `_helped.md` 高效用主题，赋予 `ALPHA_TOPIC_BONUS = 12`（多次命中最高 `+18`，封顶 `145` 分）并附加 `"alpha"` 原因与 `alphaHits` 计数；若仅命中 `_retired.md` 中的 `[obsolete]` 主题且非 `P0`、非 `/btw`，则温和扣减 `10` 分（下限 `5` 分）。
3. **旧卡复发（Wild Lapse）识别**：
   - `indexExistingCards()` 对正式卡建立小写正文与词元集合（英文 `2–24` 字符词元过滤停用词 + 中文连续 2 字切分）；
   - `findExistingCardMatch()` 优先按词边界匹配非泛化查询词（ASCII `>= 3` 词边界，CJK `>= 2` 非泛型词），未命中时按 `Jaccard >= 0.28` 或 `覆盖率 >= 0.50`（至少 3 个重叠词元）关联正式卡，输出 `existingCardMatch`（`ref` 与匹配类型）驱动回炉追问与 FSRS 提前复习。

---

## 六、下游规格：`Card Walk` 插件实现

### 6.1 `DEFAULTS` 设置（`src/constants.js`，全量 `61` 项中的认知增量与排程部分）

#### 6.1a 认知增量与工作流设置（10 项）

| 设置键 | 类型 | 默认值 | 说明 |
|---|---|---|---|
| `cardTypes` | `string` | `""` | 卡片类型映射，沿用 `subjects` 写法：`显示名：#标签` |
| `typeBoost` | `object` | `{}` | 复现权重映射 `{ "术语": 0.5, "纠错": 1.8 }`，下限 `0.1` |
| `inboxFolder` | `string` | `""` | 候诊室目录（如 `Card Inbox`）；空 = 关闭候诊室、收割与 Tutor 队列 |
| `inboxPromoteTarget` | `string` | `""` | 「收进」目标笔记路径；空 = 当天业务日日记（按日界切换） |
| `inboxInsertBefore` | `string` | `""` | 可选插入锚点正则（插在首个匹配行正上方）；空 = 属性区后或文件末尾 |
| `inboxWeeklyBudget` | `number` | `7` | 7 天滚动「收进」软预算提示阈值（`0` = 关闭预算提示） |
| `deltaCustomTriggers` | `string` | `""` | 自定义触发规则，每行可选 `#ct/<type>: 关键词` 或 `/regex/iu` |
| `deltaCustomIgnore` | `string` | `""` | 自定义忽略规则，最高优先级直接屏蔽噪音块 |
| `leechThreshold` | `number` | `4` | 水蛭卡触发阈值（`lapses >= N`）；`0` = 关闭 |
| `pausedSubjects` | `string[]` | `[]` | 休眠学科列表（主抽卡「全部」队列跳过，保留芯片单独查看） |

#### 6.1b 排程与独立 FSRS-6 设置（11 项）

| 设置键 | 类型 | 默认值 | 说明 |
|---|---|---|---|
| `schedulerMode` | `string` | `"local"` | 排程方式：`"local"`（内置 FSRS-6 独立运行，默认）或 `"anki"`（AnkiConnect） |
| `ankiPrompt` | `string` | `""` | AnkiConnect 探测 / 切换引导状态 |
| `fsrsRetention` | `number` | `0.9` | 目标记忆保留率（限定 `[0.7, 0.97]`） |
| `fsrsMaxInterval` | `number` | `36500` | 最大复习间隔（天） |
| `fsrsLearnSteps` | `string` | `"1m, 10m"` | 新卡学习步长（支持 `s/m/h/d`；留空或单步时 Good 直接毕业） |
| `fsrsRelearnSteps` | `string` | `"10m"` | 遗忘重学步长 |
| `fsrsWeights` | `string` | `""` | 可选 19（FSRS-5）或 21（FSRS-6）权重；空 = `FSRS6_DEFAULTS` |
| `fsrsSubjectWeights` | `string` | `""` | 按学科覆盖权重（`学科名：19或21个权重`），未匹配回落全局权重 |
| `fsrsEasyDays` | `string` | `""` | 轻松日（如 `周六, 周日` / `Sat, Sun`），开启 Fuzz 时减少到期堆积 |
| `fsrsBurySiblings` | `boolean` | `false` | 作答同笔记某张子卡后，自动将未暂停兄弟卡搁置到明天 |
| `fsrsFuzz` | `boolean` | `true` | 开启负载均衡随机扰动（Fuzz） |

### 6.2 分层架构（40 个 `src/*.js` 模块，全部 `<= 450` 行）与核心能力
- **严格四层架构（[test/arch.test.mjs](../test/arch.test.mjs) 强制校验模块清单、有向无环、零 Node/Electron API、双语键完全对称且无未用键）**：
  - **L0 纯逻辑（11）**：`constants.js`、`utils.js`、`card-meta.js`、`card-text.js`、`delta.js`、`delta-draft.js`、`delta-rules.js`、`fsrs.js`、`gamify.js`、`i18n.js`、`subjects.js`。
  - **L1 服务层（11）**：`alpha-log.js`、`anki.js`、`harvest.js`、`inbox.js`、`local-scheduler.js`、`pool.js`、`relay.js`、`scheduler.js`、`tracker.js`、`tutor-llm.js`、`vault-edit.js`。
  - **L2 视图与交互（17）**：`audio-fx.js`、`dom.js`、`focus.js`、`fx.js`、`gamepad.js`、`gamify-ui.js`、`harvest-view.js`、`inbox-tools.js`、`interlude.js`、`settings.js`、`swipe.js`、`sync-panel.js`、`triage-view.js`、`tutor-chat.js`、`ui-shared.js`、`view.js`、`walk-card.js`。
  - **L3 入口（1）**：`main.js`（注册 `open`、`sync-now`、`toggle-play-mode`、`harvest-delta`、`send-to-tutor`、`send-to-inbox` 6 条命令）。

1. **卡型识别、清洗与不越界加权**：[src/card-text.js](../src/card-text.js) 与 [src/pool.js](../src/pool.js) 统一剥离 `#ct/*` 与 `<!-- cw:... -->`，避免英文标签拉高语言判定误伤并保持 `ctxMd()` 与学科索引兼容。`walkPool()` 沿缩进父链继承 `#ct/*`（自身优先、同行按 `cardTypes` 取首项）；`drawWeigher()` 对 `typeBoost` 放开至 `0.1`，`due` 始终优先于 `new`。
2. **四源提问收割、一键入候诊与「粘贴 AI 对话」（`delta*` + `harvest.js` + `harvest-view.js` + `inbox-tools.js`）**：
   - 待审页签每日首次访问自动静默首扫（复用 `peekDeltaPulse` 内存快照），顶部提供 `1d / 3d / 7d` 扫描及独立折叠 **「粘贴 AI 对话」** 面板（本地规则解析 / BYOK **AI 深度挖掘 1–3 条** / 复制深挖 Prompt）。
   - 收割候选行直接展示推断 `#ct/*` 徽章与 `★ 高效用域` 标签：具备答案上下文时提供一键 **`⚡ 入候诊`**（零弹窗直接按模板生成草稿）与一键 **`直接收进`**（`promoteBlockDirect`），同时保留 **制卡**（精细编辑问答/挖空/BYOK AI 生成）、**转 Tutor** 与 **放过**，配合 Play 模式盖章音效、彗星火花与平滑折叠退场。
3. **「旧卡复发（野生遗忘）」闭环**：
   - 候选问题命中库内已有 SRS 卡时，不生成重复新卡，改为提示已有卡引用，提供 **「回炉追问」**（`openWildLapseTutor`，带上本次真实新场景 `lapseContext` 跳转至卡片开启内联 Socratic Tutor，支持原地改写升级原卡）与 **「提前复习」**（在本地 FSRS 模式调用 `nudgeNoteDue()` 将对应笔记拉回今日待复习）。
4. **收割区+候诊室（`pool.inbox`）全键盘贯通、行偏移容错、周预算与多卡合并（`inbox.js` + `triage-view.js` + `inbox-tools.js` + `vault-edit.js`）**：
   - **全键盘贯通（`mapInboxKey` + `handleViewKey`）与多步 `Z` 撤销栈**：收割候选（`.cw-harvest-item`）与待审草稿（`.cw-triage-card`）共享稳定游标（连续极速分诊时通过 `locateBlockLine` 容错行偏移并通过 `exitTriageRow` 保持原位焦点接力），支持 `↑/↓` 或 `j/k` 选卡、`Space / Enter` 入候诊或收进、`P` 直接收进、`Backspace / x` 放过、`d` 延后 1 天、`t` 转 Tutor、`e` 原地编辑、`Z` 按 LIFO 逐步撤销（30s / 10 步栈）。
   - 顶部 **快捷新增栏**支持普通笔记条目与 **`原以为 → 实际是` 反转双栏模式**；**7 天滚动周预算条**同时经 `readAlphaSummary` 展示周预算与 **`★ 累计命中 N`** 转化徽章；
   - **多卡合并面板**支持勾选多条草稿并配合刷卡菜单 **「加入合并篮」**（上限 `5` 张），一键用模板或 BYOK AI 提炼成 1 张高层次原则卡，所有内联文本框统一支持 `⌘/Ctrl+Enter` 提交与 `Esc` 收起。
5. **Tutor 队列全键盘、断点一键毕业与原位改卡（`tutor-llm.js` + `tutor-chat.js` + `vault-edit.js`）**：
   - 扫描 `inboxFolder` 非 `_` 开头文件未勾选 `- [ ] ... #ct/tutor`，支持 `j/k`、`Enter/Space/T` 对话、`X/D/Backspace` 完成；当回复含卡片列表块时高亮 **`✦ 存草稿`**，并提供一键 **「收进并完成」**（直写正式笔记并自动勾选完结当前队列项，合并支持 `Z` 撤销）。
   - 正式卡按 `stageOf(interval, queue)` 感知记忆阶段，成熟卡（`interval >= 14` 天且非重学）提供 **「场景考我」**；作答期间抽屉打开触发 `deferredDone` 延迟退场；Tutor 回复支持一键 **「替换原卡」**（`replaceCardBlock`，保留 `^block-id`、Anki `nid` 与 FSRS `noteKey`）。
6. **外置 `★` 现实复用、水蛭回炉与设置体验（`alpha-log.js` + `walk-card.js` + `settings.js`）**：
   - 刷卡揭开后的底部操作栏与 `prev` 回看卡直接外置 **`★` 按钮（快捷键 `S`）**：一键记录至 `_helped.md`（携带卡片主题双链），触发双泛音金星音效、金星粒子、牌面金光扫掠并实时刷新正面 `★ N` 徽章，同时计入收工明信片与每日轻委托，并反哺未来收割排序；菜单保留 **「已过时退卡」**（`uncard()` + 写入 `_retired.md [obsolete]`）。
   - 设置页重组为 **5 个可折叠 `<details>` 分组**，当 `inboxFolder` 为空时提供 **一键开启 `Card Inbox` + 推荐 `#ct/*` 4 分类 + 默认权重** 按钮（`enableDefaultInbox`）。

### 6.3 独立 FSRS-6 排程与 `fsrs-rs v6.6.2` 对齐规格
- **统一排程与零干扰切换（`SchedulerRouter`）**：在 `AnkiScheduler` 与 `LocalScheduler` 间无缝切换；处于 `"anki"` 模式时 `flush()` 为空操作，绝不误建 `fsrs-state.json` 或 `fsrs-revlog.csv`。
- **持久化与多端同步合并**：状态存 `${manifest.dir}/fsrs-state.json`（不硬编码 `.obsidian`），1.5s 防抖 read-merge-write；`mergeState()` 对卡片按 `last` / `reps` 做 LWW 合并、`byDay` 取较大值、`revlog` 去重并上限保留 50,000 条。
- **卡槽与算法精度**：
  - `noteKey()` 优先级 `b:<path>#<blockId>` > `h:<path>#<fnv>`；独立展开多挖空与 `#card-reverse` / `#reversed`；提供 `nudgeNoteDue()` 支持「旧卡复发」一键提前到期；
  - 21 权重 `FSRS6_DEFAULTS` + 19 权重 FSRS-5 兼容；`MIN_S = 0.001` / `MAX_S = 36500`；精确对齐 Anki `26.9.4` / `fsrs-rs v6.6.2` 黄金测试向量（误差 `< 1e-4`）；
  - 业务日换日线 `dayDiff` 严格基于 `isoDayNum(businessDay(toMs)) - isoDayNum(businessDay(fromMs))`；未来 `due` 天数差按 `Math.round((rec.due - day0) / DAY_MS)` 计算；
  - 单学习步 Good 直接毕业；空 `learnSteps` 强制间隔单调 `Again <= Hard <= Good < Easy`；负载均衡 Fuzz + Easy Days、`importFromAnki()` 与标准 `revlog.csv` 导出完整支持。

### 6.4 手机端与 Upstash 兼容
- `cw:snap` 携带 `lapses` 与 `changedElsewhere` 互斥恢复状态（`wasReviewable`）；内置 `local` 模式通过同步盘漫游 `fsrs-state.json` 在桌面端与移动端原生支持作答、暂停、搁置、提前到期与现实命中记录。

### 6.5 性能基线（5,824 文件 / 8.45 MB / 3,810 卡实测）
- `walkPool()`：`~70ms`（批量分片减少调度抖动）；`local.openNotes()`：`~13ms`。
- `nidOf()`：`~1ms`（`WeakMap` 复用 `metadataCache` 对象引用）；`subjects.of()`：`< 1ms`（`WeakMap` + `sig()` 哈希缓存）。
- `daily-delta/scripts/prefilter.mjs`：`--days 1` 约 `0.43s`、`--days 7` 约 `0.73s`（`buildFastNoteFinder` 单次建索引 + JSONL 关键词预筛）。

---

## 七、配套 Skill 桥接（个人侧）

1. **`daily-delta`**：调用 `prefilter.mjs --card-walk <path>` 复用 `src/delta.js`（含 `delta-rules.js`）执行统一预筛、Alpha 效用加权与 4 桶路由，候选写入 `Card Inbox/YYYY-MM-DD.md` 绝不直入正式牌组。
2. **`vault-flashcard`**：`place.py --draft` 写草稿至 `Card Inbox/`；`verify.sh` 校验块格式与 `#ct/*` 在 `#card` 前顺序，遵循每日 `1–2` 张（每周 `<= 10` 张）上限。
3. **`socratic-tutor`**：会话暴露卡壳断点时询问是否转存 `Card Inbox` 草稿，或结合水蛭 / 旧卡复发上下文给出原卡改写建议。

---

## 八、架构边界、非目标与验证门禁

### 8.1 架构边界与已知限制
- **插件隔离边界**：Card Walk 所有运行时代码位于 `src/*.js`（零 Node/Electron API）；与外部插件之间仅通过公开配置排除目录与运行期可选 API 交互。
- **上游限制**：`agent-deck` 若未带项目前缀而直接输出纯时间戳 `🤖 HH:MM-HH:MM [[proj]] ->` 摘要行时，上游行解析可能漏提项目名；Card Walk 侧通过四源扫描与会话原文兜底缓解该问题。

### 8.2 长期非目标
- 不在插件内嵌 Rust/WASM FSRS 梯度下降训练器或模拟器（通过导出 `revlog.csv` + 粘贴权重闭环）；
- 暂不合入未进入 Anki 正式版的实验性 FSRS-7；
- 永不静默写卡直入正式牌组、不自造非 Markdown 私有语法、不批量回标历史存量旧卡、不引入焦虑向惩罚指标。

### 8.3 质量门禁（v1.6.1）
- **构建与单测**：`npm run check`（ESLint + **138/138** Node 单测，共 **21** 套件，含 `delta-rules`、`delta`、`harvest`、`gamify`、`audio-fx`、`alpha-log`、`e2e-delta-loop`、`arch`、`fsrs` 等 + `esbuild` 产出 `main.js` `521.7kb` + `node --check main.js`）。
- **静态扫描**：`/opt/homebrew/bin/oxlint src test scripts esbuild.config.mjs eslint.config.mjs`（**66** 文件 0 告警、0 报错）。
- **脱敏检查**：`python3 ~/claude/obsidian-plugins/redact.py . --check`（0 隐私词或路径泄露）。
- **体积约束**：全部 40 个 `src/*.js` 模块单文件严格 `<= 450` 行。
- **实库与脚本冒烟**：`npm run build:sync` 后在运行态执行 `obsidian vault=<vault> dev:errors`（零 `card-walk` 报错），以及 `node scripts/replay-delta.mjs --days 7 --json` 离线回放零报错。
