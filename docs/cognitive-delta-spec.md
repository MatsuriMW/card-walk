# Card Walk × Cognitive Delta：认知增量工作流与卡片分类 Spec

- **状态**：V1a++、V1b、V2 核心闭环与独立 FSRS-6 排程（对齐 `fsrs-rs v6.6.2`）已实现；**完整端到端提问回收与内化闭环**（`agent-deck.api.getRecentQuestions` `/btw` 旁问隔离与 `+15` 加权 → `src/delta-draft.js` 拆分与 `prefilter.mjs` 统一复用 `src/delta.js` → `scripts/replay-delta.mjs` 离线反事实规则回放 → 缩进回答/块级 `privateLinks`/`_promoted.md` 防重扫 → 编辑器 `send-to-inbox`/`send-to-tutor` 与 Tutor 快捷录入 → 原地编辑/一步直进 → 按掌握阶段递进的 Socratic Tutor 与延迟退场、`^block-id` 保留式原位改卡）已于 2026-12-09 全部落地。
- **与 `DESIGN.md` 的关系**：[DESIGN.md](../DESIGN.md) 记录双模式排程（AnkiConnect + 内置 FSRS-6）与 Upstash 同步设计；本文定义面向认知债务治理的分类契约、跨插件联动、候诊室分诊、独立排程规格、性能基线与演进规划。

---

## 一、定位与核心原则

### 1.1 问题与对策
- **执行失摩**：高频用 AI 干活时，`learn by doing` 退化为监工式学习（`learn by supervising`）——AI 抽干自然阻力，流畅解释制造“以为懂了”的错觉，项目细节持续黑盒化，最终失去验收判断力。
- **双端重构**：提问端零阻力（旁路提问、外部记录）；内化端人工补回两种良性阻力——**SRS（时间阻力，防真懂但忘）**与 **Socratic Tutor（思考阻力，防没真懂）**。

| 维度 | AI 侧记忆（如 Agent Deck Dreaming） | 人脑侧认知增量（Cognitive Delta） |
|---|---|---|
| **服务对象** | 下一次派活的 AI Agent | 负责验收与决策的人 |
| **保留重点** | 偏好、路径约束、项目踩坑规律 | 跨项目概念、概念辨析、认知纠错、验收红线 |
| **丢弃内容** | 通用概念、用户科普追问过程 | 一次性调试噪音、琐碎静态配置 |

### 1.2 五条硬原则
1. **独立产品、仅数据互通**：Card Walk 是独立插件，不继承 Agent Deck 的自身红线或架构约束；与 Agent Deck 之间只存在可选的数据与派发互通（消费标准 Markdown 契约、可选调用 `api.delegate`）。
2. **核心离线 + 可选 BYOK 内置 AI**：核心抽卡、排程与候诊室分诊完全离线、零强制外连；同时针对「卡壳追问」等交互场景，Card Walk 原生支持可选自填 Key（BYOK）的内联 Socratic Tutor 对话抽屉，未配 Key 时可退回剪贴板 Prompt 或外部派发。
3. **Markdown-first**：只用 Obsidian 原生列表、表格、双链、标签与 HTML 注释。
4. **人工审批不可绕过**：AI 只写候选草稿，绝不静默直入 Anki 主牌组。
5. **温和无焦虑**：不展示巨额欠账红点或掌握度百分比，提供低阻力退卡与项目休眠出口。

---

## 二、两层正交分类体系

### 2.1 上游知识路由（4 条去向）

| 知识层级 | 判断信号 | 去向 | 进 Anki |
|---|---|---|---|
| **临时项目细节** | 单项目一次性修 bug、临时脚本参数、局部样式微调 | 丢弃出学习流（留在 Agent Deck 记录） | 否 |
| **项目专有术语** | 仅单项目内部高频、不跨项目复用的模块/业务词 | `reviseGlossary()` 追加至 `Projects/<project>/术语表.md` | 否 |
| **原子可复习知识** | 跨 `>= 2` 项目概念、反直觉坑点、认知纠错、验收红线 | `Card Inbox/YYYY-MM-DD.md`（SRS 候选池） | 审批后入库 |
| **结构 / 全局知识** | 系统心智模型、架构全貌、工程权衡、高风险架构决策 | `Card Inbox/Tutor Queue.md`（Tutor 队列） | 仅断点回流 |

> 对项目实施细节不搞一刀切：临时噪音留给 AI；**高风险决策与脆弱假设**必须推给 Socratic Tutor 做一次性验收拷打，或写成带 `[[Project]]` 双链、项目结束即可休眠的短期验收卡。

### 2.2 下游 SRS 卡型标签（4 类 + Tutor 标签）

统一使用 **`#ct/`** 前缀（禁用 `#card/`：因 `/` 是词边界，会被 Card Walk `CARD` 正则与 Flashcards `basicTag: "card"` 误劫持为问答卡）。

| 标签 | 中文 / 英文 | 适用场景 | 推荐权重 | 准入条件 |
|---|---|---|---|---|
| `#ct/term` | 术语 / Term | 每次查都会打断思考流的高频底层词 | `0.5` | 14 天复现 `>= 2` 或跨 `>= 2` 项目 |
| `#ct/contrast` | 辨析 / Contrast | 易混概念的本质差异与边界（禁整表硬挖） | `1.2` | 拆成 1–2 个核心差异点 |
| `#ct/correction` | 纠错 / Correction | “原以为 X，实际 Y”、反直觉坑点 | `1.8` | 明确认知落差信号 |
| `#ct/check` | 验收 / Check | Review AI 产出或代码改动必查红线 | `1.5` | 附带 `[[Project]]` 双链便于休眠 |
| `#ct/tutor` | 追问 / Tutor | 仅用于 `inboxFolder` 内 `- [ ]` 队列项 | 不进 SRS | 仅在答错/卡壳断点回流抽卡 |

- **原生 Anki 表现**：Flashcards 同步只剥离 `#card`，不剥 `#ct/*`；Card Walk 内渲染为角标，原生 Anki 内保留 `#ct/*` 文本。
- **冲突优先级与存量策略**：自身块标签优先于母块继承标签，同行多标签按 `cardTypes` 顺序取首项；**不回标历史存量旧卡**（无标签默认 `1.0`）。

---

## 三、数据流总览

```mermaid
flowchart LR
    SrcRaw["原始会话知识型追问\n(Antigravity · Claude · Codex USER_INPUT + AI回答)"] --> Delta["daily-delta / Card Walk 收割\n(共享 src/delta.js 预筛与分类)"]
    SrcDigest["日记知识提问\n(昨天的问题 · 手写问句+缩进答 · 显式手标)"] --> Delta
    SrcMem["Dream 成品记忆\n(activeMemories 过滤后 lesson · pattern · refuted)"] --> Delta
    VaultRef["库内参照\n(Concepts · 术语表 · 已有卡 · _dismissed · _promoted)"] --> Delta
    Delta -->|"临时细节 / 派活伪提问 / 块级私密"| Drop["丢弃出学习流"]
    Delta -->|"单项目术语"| Gloss["Projects/project/术语表.md\n(reviseGlossary)"]
    Delta -->|"模板 / BYOK 制卡草稿"| Inbox["Card Inbox/YYYY-MM-DD.md"]
    Delta -->|"一步直进 (promoteBlockDirect)"| Active["正式日记 / 笔记 → Anki 或内置 FSRS-6"]
    Editor["编辑器选区 / 光标上下文\n(send-to-inbox · send-to-tutor)"] -->|"送入待审"| Inbox
    Editor -->|"送入 Tutor + 顶部快捷新增"| TutorQ["Card Inbox/Tutor Queue.md"]
    Delta -->|"心智模型 / 高风险决策"| TutorQ
    Inbox -->|"冷静期后审批 / 原地编辑并收进"| Active
    Inbox -->|"收进成功写 key"| PromotedLog["Card Inbox/_promoted.md\n(private: true)"]
    Inbox -->|"放过且含 key"| DismissLog["Card Inbox/_dismissed.md\n(private: true)"]
    PromotedLog --> VaultRef
    DismissLog --> VaultRef
    Active -->|"水蛭卡 / 回看卡 / 菜单入队"| TutorQ
    Active -->|"刷卡 / 回看直接追问 (延迟退场)"| Tutor["Socratic Tutor\n(内置分阶段反事实 / Agent Deck)"]
    TutorQ -->|"内联队列对话 (isTutorQueue) / 派发"| Tutor
    Tutor -->|"答错断点存草稿回流"| Inbox
    Tutor -->|"一键替换原卡 (replaceCardBlock)"| Active
```

---

## 四、`Cognitive Delta v1` 纯 Markdown 开放契约

### 4.1 目录隔离与标准格式
- 将 `Card Inbox` 加入 Flashcards `syncScope.excludedFolders`（建议同步加入 Agent Deck `delegate.excludedDirs`；**不要**加到 Card Walk `excludeFolders`）。
- 每日候选：`Card Inbox/YYYY-MM-DD.md`；Tutor 队列：扫描 `inboxFolder` 下非 `_` 开头 `.md` 中所有未勾选 `- [ ] ... #ct/tutor`（推荐 `Card Inbox/Tutor Queue.md`）；拒绝日志：`Card Inbox/_dismissed.md`；**已收进日志**：`Card Inbox/_promoted.md`（frontmatter `private: true`，行格式 `- YYYY-MM-DD \`<key>\` [[主题]] · <src>`，无双链/出处时省略对应段；因 `_` 前缀被 `pool.inbox` 跳过，并在 `harvest.js`、`prefilter.mjs` 与 `replay-delta.mjs` 中阻止刚收进的问题在同一时间窗内被重复扫回）。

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

> **问答卡标签顺序**：`flashcards-obsidian` 列表正则 `TR` 匹配行内 `#card`，但上级标题清洗函数 `kx()` 仅在文本以 `#card` 结尾时才剥离（`r.endsWith(tag)`）。因此 `#ct/*` 必须写在 `#card` **之前**。

### 4.2 `<!-- cw:... -->` 元数据规范
- **可选 5 键**：`src`（库内 `<relpath>#^<id>` / `<relpath>#L<line>`，或本地会话 `<client>:<sessionId>#<loc>` 如 `agy:<convId>#S<step>` / `claude:<sessionId>#L<line>` / `codex:<sessionId>#L<line>`；严禁引用会被清理的 `^ad-*` / `^agy-*` / `^codex-*` / `^claude-*` 内部任务块号）、`cool`（`YYYY-MM-DD`）、`seen`（复现次数）、`reason`（短文本）、`key`（上游块去重哈希）。
- **解析与剥离**：仅解析 fenced code block 之外的行；`;` 分隔，每段按首个 `=`（`indexOf("=")`）切分，忽略未知键；字面 `;` 转义为 `%3B`，禁含 `-->`；**「收进」正式笔记时整段剥离**（兼容前后 `^block-id`）。

### 4.3 Tutor 剪贴板 Prompt 模板（兜底 / 外部派发）

- **中文（`STR.zh`）**：`请用 socratic-tutor 模式对我做 2～3 轮针对性追问，不要直接讲解或剧透挖空答案：\n- 主题/卡型：{typeOrTutor}\n- 路径：{contextOrSrc}\n- 内容：\n{text}\n- 触发：{reason}\n先让我用自己的话解释机制或边界；只在暴露答错或卡壳断点时给 1 张改写草稿或建议删卡。`
- **英文（`STR.en`）**：`Run a targeted 2-3 turn socratic-tutor check below. Do NOT lecture or reveal cloze answers upfront:\n- Topic/Type: {typeOrTutor}\n- Context: {contextOrSrc}\n- Content:\n{text}\n- Trigger: {reason}\nAsk me to explain the mechanism or boundary first. Only on a real gap, propose 1 sharper rewrite draft or suggest dropping the card.`

---

## 五、上游规格：`Agent Deck` 接口与 `daily-delta` Skill

### 5.1 Pure-Node ESM 结构化导入
V1 不改 `Agent Deck` 源码（守住 `<= 3.8 MiB` 主包红线）。因 `scripts/memory-query.mjs` 仅 `hook` 支持 `--json`，`daily-delta` 预筛脚本直接导入以下模块：

```js
import { collectDreamEvidence, evidenceBlocks } from "<agent-deck>/src/dream-evidence.js";
import { readPluginConfig, excludedDirsOf, memoryDirOf } from "<agent-deck>/src/context-core/config.js";
import { loadMemories, activeMemories, recentMemories } from "<agent-deck>/src/context-core/memory-ops.js";
import { vaultFind } from "<agent-deck>/src/context-core/vault-ops.js";
import { defaultProjectGlossaryPath, loadProjectGlossary, reviseGlossary } from "<agent-deck>/src/context-core/project-glossary.js";
import { INTERNAL_BLOCK_ID_RE } from "<agent-deck>/src/context-core/note-hygiene.js";
```

- `excludedDirsOf(vault)` 与 `memoryDirOf(vault)` 第一参均为 **vault 路径字符串**（传配置对象会报错）。
- `loadMemories(vault)` 返回 `{ dir, entries }`；`recentMemories()` 不会过滤 `status: "rejected"`，**必须先调 `activeMemories(entries)` 再筛 `lesson` / `pattern`**；`verdict === "refuted"` 仅作纠错线索。
- `vaultFind(vault, q, { fulltext: false })` 返回 `{ query, engine, totalMatches, omittedCount, items }`，预筛查重关闭 `fulltext` 避免冷建索引开销。
- 项目术语追加调 `reviseGlossary(raw, { term, before: "", definition, source })`，天然跳过 `private: true` 且永不覆盖人工定义。
- 识别 `src/dream-entries.js` `collectLearningProposals()` 约定的前缀：`术语更正：X = Y`、`验收通过 / 验证通过 / 已实测：...`。
- **共享 `card-walk/src/delta.js`（消除双份正则/哈希漂移）**：`daily-delta/scripts/prefilter.mjs` 通过 `--card-walk <path>`（默认 `$CARD_WALK_DIR` 或 `~/claude/card-walk`）动态导入 `<card-walk>/src/delta.js`，与 Card Walk 插件共用 `deltaKey`、`classifyQuestion`、`extractJournalCandidates`、`parseBtwInput`、`stripPrefixes`、`parseDismissedKeys` 及核心正则，保证两端生成的去重 `key` 逐字节一致。

### 5.2 多源发现与四方隔离矩阵
实测显示日记里 `🤖 第N轮` 主要记录派活流水账，真正体现盲区的「XX 是什么 / 改前改后有什么变化 / 我没看懂」多留在原始会话与 `daily-question-digest` 生成的「昨天的问题」块中。因此上游主输入聚焦**用户知识型提问**，不再让普通 `🤖 第N轮` 靠工具词共现触发刷屏；同时需兼容 `daily-question-digest`（每晚 `23:50` 挪走当天单行问句、次日顶部生成 `- 昨天的问题｜[[等待尝试]] · 来自 [[YYYY_MM_DD]]`）。

| 库内 / 本地源 | Flashcards | Agent Deck | Card Walk | `daily-delta` |
|---|---|---|---|---|
| 本地会话 Transcript (`agy`/`claude`/`codex`) | 不扫描 | 生成摘要 | 不扫描 | **主输入源**（`USER_INPUT` 知识型追问 + AI 回答前 400 字；过滤派活/状态伪提问） |
| `日记/YYYY_MM_DD.md`（正文 + `昨天的问题`） | 扫描制卡 | 写入 `🤖`，Dream 采样 | 抽正式卡，晋升默认目标 | **主输入源**（`昨天的问题` 块、用户手写问句、显式手标） |
| `Agent Deck/done/已完成任务.md` | 忽略或按 Scope | 归档完成 AI 块 | 不抽（除非含制卡标记） | **仅扫显式手标**（`术语更正`/`验收通过`/`Pin`/`❓`/`✍️`） |
| `Agent Deck/记忆/*.md` | 不扫描 | Dream 正本 | 不扫描 | **副输入源**（`refuted` `P0` + `activeMemories` `lesson`/`pattern` 保底 3 席） |
| `Agent Deck/工作日志/` | 不扫描 | 手动汇总 | 不扫描 | **显式跳过** |
| `Projects/<p>/术语表.md` | 不扫描 | 注入派活上下文 | 不扫描 | 查重 + `reviseGlossary()` |
| `Card Inbox/*.md` | **`excludedFolders` 排除** | 建议 `delegate.excludedDirs` | **扫入 `pool.inbox` / Tutor** | 写草稿 + 读现存 `key=` 去重 |
| `Card Inbox/_dismissed.md` | 随目录排除 | **`private: true` 硬隔离** | 点「放过」时追加 `key` | 读入并跳过已拒绝 `key` |
| `Card Inbox/_promoted.md` | 随目录排除 | **`private: true` 硬隔离** | 收进/直进时追加 `key`，扫描跳过 | 读入并跳过已收进 `key`（`skippedPromoted`） |

### 5.3 两阶段流程与跨进程状态
- **状态分离**：`daily-delta` 扫描游标存库外 `$XDG_STATE_HOME/daily-delta/watermark.json`（回退 `~/.local/state/daily-delta/watermark.json`，支持 `--state`）；人机共享去重集写 `Card Inbox/_dismissed.md`（`- YYYY-MM-DD \`<key>\` [[主题]]`，超 90 天自动修剪）与 `Card Inbox/_promoted.md`（均设 `private: true`，`prefilter.mjs` 分别计数并跳过，防止刚收进或已放过的内容在同窗重复扫出）。
- **第一步（Pure-Node 预筛 + `--dry-run`）**：跳过 `private: true`、脱敏密钥，直接复用 `src/delta.js` 的规则与 `deltaKey`，采用 `buildFastNoteFinder` 单次建索引 + JSONL 关键词预筛后 `JSON.parse`（`--days 1` 约 `0.43s`、`--days 7` 约 `0.73s`，较初版提速 6×–7×），截断至 **Top 25 条且 `<= 24,000` 字符**，并采用**分桶配额**（`P0` + `P1` 占最多 `25 - dreamQuota` 席，`P2` `--dream-quota` 默认 `3` 席、独立回溯 `>= 14` 天避免被饿死）：
  - `P0`：概念提问（`是什么` / `什么意思` / `解释一下`）、困惑追问（`没看懂` / `换个说法`）、`昨天的问题` 块、显式手标（`术语更正` / `验收通过` / `Pin` / `❓`）、`verdict === "refuted"` 记忆。
  - `P1`：辨析追问（`为什么` / `有什么区别` / `改之前和改之后`）、假设校验（`还有人用吗` / `原以为`）、`✍️ 答：`；显式过滤派活/状态确认伪提问（如 `装好了吗` / `怎么改呢` / `有改动吗`）、日记引用草稿里的反问句，以及 `TRANSCRIPT_CRITIQUE_RE` 命中的长篇审稿/改稿提示（超 80 字符且前 60 字符无概念追问）。
  - `P2` & 分侧机制：`classifyDreamSide()` 严格分离 AI 侧规则与人脑侧 `lesson` / `pattern` 候选；`CONCEPT_HINT_RE` 放宽至问号前最多 40 字符，避免长词/连字符概念被截断。

```json
{
  "generatedAt": "2026-12-08T07:45:00+08:00",
  "windowDays": 1, "tutorOpenCount": 0, "tutorSoftCap": 7,
  "pendingKeys": ["a1b2c3"],
  "candidates": [{
    "key": "f8e9d0", "tier": "P0", "source": "transcript:antigravity",
    "reasons": ["概念提问"], "projects": [], "seen14d": 1,
    "src": "agy:50ebac7a-...#S273", "query": "原型链",
    "text": "原型链是什么", "answer": "原型链（Prototype Chain）是 JavaScript 里...",
    "vaultCheck": { "inConcepts": false, "inGlossary": false, "hasCard": false, "existingCardRef": "", "orphan": true }
  }]
}
```

- **第二步（LLM 路由约束）**：严格 4 桶分流；命中 `hasCard` 时附带 `existingCardRef`（`<relpath>#L<line>`，覆盖主库与 `Card Inbox`）并跳过重复造卡；**SRS 每日硬上限 1–2 张/天（每周 `<= 10` 张）**（对齐 `reviewGoal = 20` 与 90% 留存率稳态 `7N–10N`）；Tutor 队列达 **7 条软上限**先替换旧项；对比表拆成 1–2 个核心差异小卡；写入后跑 `verify.sh`。
- **离线反事实规则对比回放（`scripts/replay-delta.mjs`）**：导出 `collectReplay()` 与 `diffReplay()`，离线读取历史日记、`btwFeed` 与 `Card Inbox` 现存标签（`promoted` / `dismissed` / `pending` / `unlabeled`），支持 `--vault`、`--journal-dir`、`--inbox`、`--days`、`--end`、`--private-links`、`--include-ai-rounds`、`--btw-feed`、`--max`、`--out`、`--compare`、`--json`；在调整预筛正则或分数阈值前后对比生成 `+added / -removed / ~changed` 差异与回归告警（`removedPromoted` / `addedDismissed`），不触发任何写入或 LLM 调用。

---

## 六、下游规格：`Card Walk` 插件改造（`src/` → 打包 `main.js`、`styles.css`）

全部新增项默认空/关闭，文案进 `STR.zh` / `STR.en`，无 Node API 依赖。内置默认值：`24h` 冷静期、`14d` 候诊室自然折叠、`10+` 待审角标封顶。

### 6.1 新增 `DEFAULTS` 设置（`src/constants.js`，全量 opt-in）

#### 6.1a 认知增量设置（7 项）

| 设置键 | 类型 | 默认值 | 说明 |
|---|---|---|---|
| `cardTypes` | `string` | `""` | 卡片类型映射，沿用 `subjects` 写法：`显示名：#标签` |
| `typeBoost` | `object` | `{}` | 复用 `subjectBoost` 存储与设置样式 `{ "术语": 0.5, "纠错": 1.8 }`，下限 `0.1` |
| `inboxFolder` | `string` | `""` | 候诊室目录（如 `Card Inbox`）；空 = 关闭候诊室与 Tutor 队列 |
| `inboxPromoteTarget` | `string` | `""` | 「收进」目标笔记路径；空 = 当天业务日日记（复用 `tracker.journalPath()` 日界） |
| `inboxInsertBefore` | `string` | `""` | 可选插入锚点正则（插在首个匹配行正上方）；空 = 属性区后或文件末尾 |
| `leechThreshold` | `number` | `4` | 水蛭卡触发阈值（`lapses >= N`）；`0` = 关闭 |
| `pausedSubjects` | `string[]` | `[]` | 休眠学科列表（主抽卡队列跳过，仍可点芯片单独查看） |

#### 6.1b 排程与独立 FSRS-6 设置（11 项）

| 设置键 | 类型 | 默认值 | 说明 |
|---|---|---|---|
| `schedulerMode` | `string` | `"local"` | 排程方式：`"local"`（内置 FSRS-6 独立运行，开箱默认）或 `"anki"`（AnkiConnect） |
| `ankiPrompt` | `string` | `""` | 首次切换或探测 AnkiConnect / 本地模式引导提示状态 |
| `fsrsRetention` | `number` | `0.9` | 目标记忆保留率（限定 `[0.7, 0.97]`） |
| `fsrsMaxInterval` | `number` | `36500` | 最大复习间隔（天） |
| `fsrsLearnSteps` | `string` | `"1m, 10m"` | 新卡学习步长（支持 `s/m/h/d`；留空或单步时 Good 直接毕业） |
| `fsrsRelearnSteps` | `string` | `"10m"` | 遗忘重学步长 |
| `fsrsWeights` | `string` | `""` | 可选 19（FSRS-5）或 21（FSRS-6）个逗号/空格分隔权重；空 = `FSRS6_DEFAULTS` |
| `fsrsSubjectWeights` | `string` | `""` | 可选按学科权重，每行 `学科名：19或21个权重`，未匹配回落全局权重 |
| `fsrsEasyDays` | `string` | `""` | 轻松日（如 `周六, 周日` / `Sat, Sun`），开启 Fuzz 时少排复习 |
| `fsrsBurySiblings` | `boolean` | `false` | 作答同笔记某张子卡后，自动将未暂停兄弟卡搁置到明天 |
| `fsrsFuzz` | `boolean` | `true` | 开启负载均衡随机扰动（Fuzz） |

### 6.2 分层架构（37 个 `src/*.js` 模块，全部 `<= 450` 行）与核心能力
- **严格分层（`test/arch.test.mjs` 强制校验无环、零 Node/Electron API、双语对称且无未用键）**：
  - **L0 纯逻辑**（10）：`constants.js`、`utils.js`、`card-meta.js`、`card-text.js`、`delta.js`、`delta-draft.js`、`fsrs.js`、`gamify.js`、`i18n.js`、`subjects.js`。
  - **L1 服务层**（10）：`anki.js`、`harvest.js`、`inbox.js`、`local-scheduler.js`、`pool.js`、`relay.js`、`scheduler.js`、`tracker.js`、`tutor-llm.js`、`vault-edit.js`。
  - **L2 视图与交互**（16）：`audio-fx.js`、`dom.js`、`focus.js`、`fx.js`、`gamepad.js`、`gamify-ui.js`、`harvest-view.js`、`interlude.js`、`settings.js`、`swipe.js`、`sync-panel.js`、`triage-view.js`、`tutor-chat.js`、`ui-shared.js`、`view.js`、`walk-card.js`。
  - **L3 入口**（1）：`main.js`。
1. **卡型识别、清洗与不越界加权**：在 `src/card-text.js` 的 `cardText()`、`plain()` 与 `src/pool.js` 的 `ctxOf()` 统一剥离 `#ct/*` 与 `<!-- cw:... -->`（避免英文标签拉高 `isLang()` `latin > cjk` 误判，保住 `ctxMd()` 与 `SubjectIndex` 历史哈希不变）。`walkPool()` 沿 `chain()` 继承母块标签（自身优先、同行按 `cardTypes` 取首项），`walk-card.js` 正文渲染隐去标签并展示角标。`triage-view.js` 增补卡型筛选 chip；`drawWeigher()` 对 `typeBoost` 放开下限至 `0.1`；`due` 始终排在 `new` 前，仅调各自内部顺序（队列切片至 `reviewGoal`，故 `due >= reviewGoal` 时天然不混新卡）。
2. **多源提问收割、`/btw` 加权与随时录入（`delta.js` + `delta-draft.js` + `harvest.js` + `harvest-view.js`）**：待审页签顶部提供 `1d/3d/7d` 扫描与 `harvest-delta` 命令，同时在编辑器提供 `send-to-inbox`（将选区/当前行含缩进子块直接送入候诊室）与 `send-to-tutor`（送入 Tutor 队列并自动打开追问）；优先调用 `agent-deck.api.getRecentQuestions({ days, includeBtw: true })`（识别 Antigravity 旁问 fork、Claude `<command-name>/btw</command-name>` / `history.jsonl`、DSH `dsh-btw` 及行内 `/btw`，且单开 `/btw` 设 `isSideQuestion: true` 不混入常规会话），未装 Agent Deck 时回退解析日记摘要、手写问句、`🤖` 轮次与 Dream 记忆。日记提取通过 `BTW_LOG_RE` 自动跳过 `💡 旁问：` / `💡 Side Q:` 归档行（保留用户手写 `💡`），采集手写问句与显式手标下的缩进回答作为上下文，对日记内 `privateLinks` 改为块级过滤，并读取 `_promoted.md` 与 `_dismissed.md` 避免同窗重复扫回。`/btw` 享 `BTW_WEIGHT_BONUS = 15` 提权（`95`/`75`/`60` 对应概念/辨析假设/非寒暄纯 `/btw`），`delta-draft.js` 负责模板/BYOK 制卡草稿构造与归一化，收割编辑器支持一步 **「直接收进」**（`promoteBlockDirect`）、进候诊室、转 Tutor 队列、一键「放过」或批量复制 Prompt，离线策略调整可用 `scripts/replay-delta.mjs` 复现对照。
3. **候诊室（`pool.inbox`）**：`walkPool()` **先判 `isInbox()` 再判 `excludeFolders`**，跳过 `_*.md`。UI 按**顶格块**预览搬移（标 `含 N 张卡 · M 个空`），同时保留单卡切片 `cards` 供 `verify.sh` 逐卡检漏，防止子项互报露题；`buildSnapshot()` 不含 `pool.inbox`。共用 `vault-edit.js` 原子块读写/撤销与 `businessDay(ts)` 判定；停放超 `14` 天折叠进「放凉了（N）」可展开预览与逐卡处置，或一键「全部放过」；无双链淡标 `无双链关联`。提供**收进（同步写入 `_promoted.md`）/ 原地编辑与「保存并收进」（`editDraft`，原子回滚 + 合并撤销）/ 放过 / 转 Tutor / 延后 1 天**与右键**保留纯文字**；溯源支持 `<client>:<sid>#<loc>`（调 `agent-deck.api.openSession`）与块号/行号（失配则打开文件顶部轻提示）。
4. **Tutor 队列、内联追问与交互隔离**：扫描 `inboxFolder` 非 `_` 开头文件未勾选 `- [ ] ... #ct/tutor`，Tutor 页签顶部提供快捷新增栏（提交即入队并自动展开内联追问），刷卡右键菜单、水蛭条与回看（`prev`）卡片均支持「加入 Tutor 队列」（`queueTutorItem`）。支持「派发 Tutor」（探测 `agent-deck.api.delegate({ file, line, newSession: true, promptSuffix, explicitVault: true })`，未装或失败自动降级复制 Prompt 到剪贴板）与内置 Socratic Tutor 对话（`tutor-llm.js` + `tutor-chat.js`）：队列项启用独立 `isTutorQueue` 系统提示词分支并保留原始 `metaSrc` 路径，正式卡揭开后按**掌握阶段递进**（先直觉/最小对比 → 基础稳固后再给边界与反事实推演）；内联抽屉开启期间作答触发 `deferredDone` 延迟退场不打断对话；正式卡回复支持一键 **「替换原卡」**（`replaceCardBlock`，剥离 `<!-- cw:... -->` 同时保留行首/末行 `^block-id`，保护 Anki `nid` 与本地 FSRS `noteKey`，实时刷新 DOM 并支持 10 秒撤销），队列回复保留一键「存草稿」写回 `Card Inbox/YYYY-MM-DD.md` 及勾选 `[x]`。`待审` / `Tutor` 内不触发 `goalTick()` 与 `reviewLog`，禁用聚焦 `◎` 与 `1–4` 快捷键（`onKey()`）；重载时若目标 tab 为空或未开启则回退 `main`。
5. **温和退卡 & 水蛭卡回炉**：揭开后操作行放低存在感退卡图标。`uncard()` 同步剥离 `#ct/*`，桌面 Anki 模式先查原本 `queue !== -1` 的卡片再调 `suspend`，撤销仅恢复该批 ID；内置 FSRS 模式同享选择性暂停，并支持 `buryCard()`「今天先搁置」。`walk-card.js` `refill()` 复用 `scheduler.inspectItem()` 拉取的 `lapses`：达 `leechThreshold` 时提示 `已忘 N 次`，提供「派发/复制给 Tutor」、「先暂停」（仅暂停当前 `st.card.cardId`）与「不再制卡」。
6. **学科休眠与无偏稳态估算**：`pausedSubjects` 在设置中按学科开关；主抽卡「全部」队列跳过休眠学科，同时保留学科芯片（带 `⏸` 标记）可单独浏览；不改动 Anki 自身暂停状态。`recentAddedCount` 双模式等价（Anki 模式每 10 分钟缓存 `findCards("added:14")` ∩ `nidOf()`；本地 FSRS 模式按 `added` ISO 日期 / `it.at` 统计），`renderPacingSlot()` 异步惰性渲染不阻塞主面板，仅 `(count / 14) * 8 > reviewGoal` 时轻提示。

### 6.3 独立 FSRS-6 排程与 `fsrs-rs v6.6.2` 对齐规格
- **统一排程与零干扰切换（`SchedulerRouter`）**：在 `AnkiScheduler` 与 `LocalScheduler` 间热切换；处于 `"anki"` 模式时 `flush()` 为空操作（`local.loaded === false`），绝不误建 `fsrs-state.json` 或 `fsrs-revlog.csv`。
- **持久化与多端同步合并**：状态存入 `${manifest.dir}/fsrs-state.json`（不硬编码 `.obsidian`），1.5s 防抖 read-merge-write：`mergeState()` 对卡片按 `last` / `reps` 做 LWW 合并、`byDay` 取较大值、`revlog` 去重并上限保留 50,000 条。
- **独立卡槽与 UI 等价**：`noteKey()` 稳定优先级 `b:<path>#<blockId>` > `h:<path>#<fnv>`；独立展开多挖空（`==...==`、`{{cN::...}}`、`{N:...}`）与 `#card-reverse`/`#reversed` 正反双卡；按钮直接展示 4 档预测间隔（`_preview`），按 1 / 7 / 30 天划分逾期 `late` 档位。
- **核心算法严格对齐 Anki `26.9.4`（`fsrs-rs v6.6.2`）**：
  - 21 权重 `FSRS6_DEFAULTS` + 19 权重 FSRS-5 兼容（自动补 `[0, 0.5]`）。
  - `MIN_S = 0.001` / `MAX_S = 36500`；`nextDifficulty()` 均值回归使用未 clamp 的 `rawInitDifficulty(4, w)`；`shortTermStability()` 对 `Hard/Good/Easy`（`g >= 2`）保底 `inc >= 1`；`nextForgetStability()` 受 `s / Math.exp(w[17] * w[18])` 上限约束。
  - 已通过 `fsrs-rs v6.6.2` 官方黄金测试向量（标准 `[1,3,3,3,3,3] @ [0,0,1,3,8,21]` 得 `53.62691 / 6.3574867`，冻结短期参数得 `53.335106 / 6.3574867`，误差 `< 1e-4`）。
  - 业务日换日线判同日：`dayDiff` 按 `isoDayNum(businessDay(toMs)) - isoDayNum(businessDay(fromMs))`（无夏令时偏移且遵循 `nautilus-spiral` `dayCutoff`）；计算未来 `due` 天数差统一使用 `Math.round((rec.due - day0) / DAY_MS)`，禁止将午夜 `rec.due` 传入 `businessDay()`。
  - 单学习步（`learnSteps.length === 1`）新卡按 Good 直接毕业；空 `learnSteps` 强制四键间隔单调 `Again <= Hard <= Good < Easy`。
- **外围能力与有意边界**：
  - **负载均衡 Fuzz + Easy Days**：按 `(count + 1) / (easy ? 0.5 : 1)` 择优分散，同分用确定性 `fuzzRand` 决胜。
  - **精确 `importFromAnki()`**：先查 `is:review -is:suspended prop:due=0`（无则单卡一次二分查找）定 `todayAnkiDue` 基准；缺失 `memory_state` 时用 `memoryStateFromSm2()` 反算 `(s, d)`；回写中午 12:00 锚定的 `last` 避免 `dayCutoff` 漂移与 `elapsed=0`。
  - **`revlog.csv` 导出**：6 元组记录含 `review_state`（兼容旧 5 元组按首见推断 `1`/`2`），RFC-4180 转义生成 `fsrs-optimizer` 标准 CSV（写入 `${manifest.dir}/fsrs-revlog.csv` 并触发桌面下载，空记录跳过写入）。
  - **刻意边界**：不内嵌 Rust/WASM 梯度下降优化器或模拟器，通过 `revlog.csv` 导出 + 粘贴训练后 19/21 权重闭环；暂不支持尚在实验阶段、未合入 Anki 正式版的 34 参数 FSRS-7。

### 6.4 手机端与 Upstash 兼容
- `cw:snap` 已向后兼容增加 `lapses`（桌面端筛选 `prop:lapses>=${leechThreshold} -is:suspended -is:buried`）与 `changedElsewhere` 互斥恢复状态（`wasReviewable`）；Anki 模式下的手机端远程 `suspend` 留待后续按需补充，而内置 `local` 模式通过随同步盘漫游 `fsrs-state.json` 已在手机端原生支持暂停、搁置与离线作答。

### 6.5 性能基线（5,824 文件 / 8.45 MB / 3,810 卡实测）
- `walkPool()`：`586ms → 70–72ms`（~8.4×，批量分片减少 `setTimeout(0)` 调度抖动）；`local.openNotes()`：`~13ms`。
- `nidOf()`：`17ms → 1ms`（`WeakMap` 复用 `metadataCache` 对象引用）；`subjects.of()`：`36ms → 0ms`（`WeakMap` + `sig()` 哈希缓存）。
- `daily-delta/scripts/prefilter.mjs`：`--days 1` `2.94s → 0.43s`、`--days 7` `4.42s → 0.73s`（6×–7×）。

---

## 七、配套 Skill 桥接（个人侧）

1. **`vault-flashcard`**：`place.py` 加 `--draft` 写 `Card Inbox/YYYY-MM-DD.md`；`verify.sh` 改为读取 `[...r.cloze, ...r.card, ...(r.inbox || []).flatMap(x => x.cards || [x])]`；文档补准入/拒收名单、`#ct/*` 在 `#card` 前顺序与每日 1–2 张（每周 `<= 10` 张）上限。
2. **`socratic-tutor`**：会话结束或 `save state` 时仅针对答错/降级/卡壳的 1–2 个断点询问是否调 `vault-flashcard --draft`；识别水蛭卡 Prompt（不剧透），追问 2–3 轮后给出改写草稿或删卡建议。
3. **全局规则写薄**：常驻规则只留 2 行触发入口（`当要求「每日信息增量复盘」时调用 daily-delta；结果写入 Card Inbox，绝不直入正式牌组`）。

---

## 八、路线图、第一阶段清单与非目标

| 阶段 | 目标 | 核心交付 | 晋级信号 |
|---|---|---|---|
| **V1a / V1a++（上游）** | 已落地并验证：人脑侧认知提问与 Dream AI 侧记忆（`ai-memory-review`）彻底分离 | `Cognitive Delta v1` 契约；`Card Inbox` 目录隔离；`daily-delta` Skill（三端原始会话追问 + `昨天的问题` + 显式手标 + Dream 3 席保底 + `classifyDreamSide` AI/人脑分侧）；`vault-flashcard` `--draft` 与 `verify.sh` | 试跑 7 天：噪音可控、日均 `<= 1–2` 张（每周 `<= 10` 张） |
| **V1b（插件侧 V1b-1 + 轻量 V1b-2）** | 已实现并验证：`card-walk` 完整 SRS + 候诊室审批 + 水蛭/Tutor 联动（commit `6f6bc83`） | `src/card-meta.js`、`src/inbox.js`、`src/sync-panel.js`、`src/triage-view.js` 与 `pool/anki/view/settings/i18n` 升级（`#ct/*` & `cw:` 清洗、`pool.inbox` 隔离、卡型加权、水蛭提示、选择性暂停、稳态估算、待审与 Tutor 队列交互隔离） | `npm run check`（50/50 通过）、`oxlint` 0 报错、`redact.py --check` 通过、实库 E2E 零泄露零报错 |
| **V2（双向闭环 + 独立 FSRS-6 + 深度优化）** | 已实现并对齐 Anki `26.9.4`（commits `6e09ba0`、`476f913`）：免复制派发 Tutor、旧卡定位、跨端水蛭同步、统一排程层与完整 FSRS-6 Parity | `SchedulerRouter`、`fsrs.js`、`local-scheduler.js`、`vault-edit.js`、`ui-shared.js`、`walk-card.js`（`fsrs-rs v6.6.2` 公式对齐、换日线 `dayDiff`、负载均衡 Fuzz/Easy Days、兄弟卡掩埋、学科权重、精确 Anki 导入、`revlog.csv` 导出）、`agent-deck.api.delegate` 派发、`cw:snap.lapses`、`pausedSubjects` | `npm run check`（**74/74** 通过）、`oxlint` 0 告警（41 文件）、`redact.py --check` 0 报错、`main.js` `219.6kb`、双模式实库验证零报错 |
| **V3（公开生态 + 端到端闭环，已落地）** | 脱离个人库的社区文档与完整「提问捕捉 → 候诊分流 → SRS ↔ 分阶段 Tutor → 原位改卡/回流」闭环 | 同步 `README.md` / `README.zh-CN.md` 展示独立 FSRS-6 与认知增量；统一 `src/delta.js` + `src/delta-draft.js` 与 `prefilter.mjs`；`scripts/replay-delta.mjs` 离线规则对比回放；`_promoted.md`、块级 `privateLinks`、缩进回答、`send-to-inbox`/`send-to-tutor`、原地编辑与一步直进、分阶段反事实 Tutor 与 `replaceCardBlock` | `npm run check`（**125/125**，18 套件）、`oxlint` 0 告警（60 文件）、`redact.py --check` 0 报错、`main.js` `429.8kb`，不装 Agent Deck 或 Anki 也可独立闭环 |

- **已知上游限制**：
  - `agent-deck/src/dream-evidence.js` 的 `projectFromLine()` 先剥时间戳再剥 `🤖`，会漏提 `🤖 04:16-08:08 **[[proj]] ->**`（V1 不改 `agent-deck/src/`，后续修该文件时一并处理）。
- **交付与模块边界（零改 `agent-deck/src/` 与 `flashcards-obsidian/main.js`）**：
  - V1a / V1a+：`flashcards-obsidian/data.json` & `agent-deck/data.json`（排除目录）、`skills/vault/daily-delta/{SKILL.md,scripts/prefilter.mjs}`（已统一导入 `card-walk/src/delta.js`）、`skills/vault/vault-flashcard/{SKILL.md,scripts/place.py,scripts/verify.sh}`。
  - V1b–V3：`card-walk/{src/*.js,styles.css,scripts/replay-delta.mjs,test/*.test.mjs}`（正本修改后 `npm run check` & `npm run build:sync` / `./sync.sh` 同步）、`skills/learn/socratic-tutor/SKILL.md`。
- **长期非目标**：Card Walk 不内嵌梯度下降训练器、永不静默直入主牌组、不自造语法、不回标存量旧卡、不做焦虑评分。
- **标准验证门禁**：`npm run check`（ESLint + Node 单测 125/125 + `esbuild` + `node --check main.js`）→ `/opt/homebrew/bin/oxlint src test scripts esbuild.config.mjs eslint.config.mjs`（60 文件 0 告警）→ `python3 ~/claude/obsidian-plugins/redact.py . --check` → `npm run build:sync` + `obsidian vault=<vault> dev:errors`。
