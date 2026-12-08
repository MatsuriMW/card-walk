# Card Walk × Cognitive Delta：认知增量工作流与卡片分类 Spec

- **状态**：V1a++、V1b 与 V2 核心能力已实现并实库验证（2026-12-08）
- **与 `DESIGN.md` 的关系**：[DESIGN.md](../DESIGN.md) 记录刷卡与 Upstash 同步设计；本文定义面向认知债务治理的分类契约、跨插件联动、候诊室分诊、Tutor 队列与演进规划。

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
1. **Provider-agnostic**：Card Walk 不硬依赖 Agent Deck，只消费原生 Markdown 契约。
2. **Zero-LLM**：Card Walk 不内置聊天壳、不接第三方 LLM API、不新增外部网络请求。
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
    SrcRaw["原始会话知识型追问\n(Antigravity · Claude · Codex USER_INPUT + AI回答)"] --> Delta["daily-delta Skill\n(Node ESM 预筛 + LLM 路由)"]
    SrcDigest["日记知识提问\n(昨天的问题 · 手写问句 · 显式手标)"] --> Delta
    SrcMem["Dream 成品记忆\n(activeMemories 过滤后 lesson · pattern · refuted)"] --> Delta
    VaultRef["库内参照\n(Concepts · 术语表 · 已有卡 · _dismissed.md)"] --> Delta
    Delta -->|"临时细节 / 派活伪提问"| Drop["丢弃出学习流"]
    Delta -->|"单项目术语"| Gloss["Projects/project/术语表.md\n(reviseGlossary)"]
    Delta -->|"原子知识 (每日 1-2 张)"| Inbox["Card Inbox/YYYY-MM-DD.md"]
    Delta -->|"心智模型 / 高风险决策"| TutorQ["Card Inbox/Tutor Queue.md"]
    Inbox -->|"冷静期后 Card Walk 审批"| Active["正式日记 / 笔记 → Flashcards → Anki"]
    Inbox -->|"放过且含 key"| DismissLog["Card Inbox/_dismissed.md\n(private: true)"]
    DismissLog --> VaultRef
    Active -->|"水蛭卡 / 难懂"| TutorQ
    TutorQ -->|"复制 Prompt"| Tutor["socratic-tutor Skill"]
    Tutor -->|"仅答错断点回流"| Inbox
```

---

## 四、`Cognitive Delta v1` 纯 Markdown 开放契约

### 4.1 目录隔离与标准格式
- 将 `Card Inbox` 加入 Flashcards `syncScope.excludedFolders`（建议同步加入 Agent Deck `delegate.excludedDirs`；**不要**加到 Card Walk `excludeFolders`）。
- 每日候选：`Card Inbox/YYYY-MM-DD.md`；Tutor 队列：扫描 `inboxFolder` 下非 `_` 开头 `.md` 中所有未勾选 `- [ ] ... #ct/tutor`（推荐 `Card Inbox/Tutor Queue.md`）；拒绝日志：`Card Inbox/_dismissed.md`。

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

### 4.3 Tutor 剪贴板 Prompt 模板（Zero-LLM）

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

### 5.3 两阶段流程与跨进程状态
- **状态分离**：`daily-delta` 扫描游标存库外 `$XDG_STATE_HOME/daily-delta/watermark.json`（回退 `~/.local/state/daily-delta/watermark.json`，支持 `--state`）；人机共享拒绝集写 `Card Inbox/_dismissed.md`（`- YYYY-MM-DD \`<key>\` [[主题]]`，超 90 天自动修剪）。
- **第一步（Pure-Node 预筛 + `--dry-run`）**：跳过 `private: true`、脱敏密钥，截断至 **Top 25 条且 `<= 24,000` 字符**，并采用**分桶配额**（`P0` + `P1` 占最多 `25 - dreamQuota` 席，`P2` Dream 保底 `3` 席、独立回溯 `>= 14` 天避免被饿死）：
  - `P0`：概念提问（`是什么` / `什么意思` / `解释一下`）、困惑追问（`没看懂` / `换个说法`）、`昨天的问题` 块、显式手标（`术语更正` / `验收通过` / `Pin` / `❓`）、`verdict === "refuted"` 记忆。
  - `P1`：辨析追问（`为什么` / `有什么区别` / `改之前和改之后`）、假设校验（`还有人用吗` / `原以为`）、`✍️ 答：`；显式过滤派活/状态确认伪提问（如 `装好了吗` / `怎么改呢` / `有改动吗`）。
  - `P2`：活跃 Dream `lesson` / `pattern`。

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
    "vaultCheck": { "inConcepts": false, "inGlossary": false, "hasCard": false, "orphan": true }
  }]
}
```

- **第二步（LLM 路由约束）**：严格 4 桶分流；命中 `hasCard` 跳过造新卡；**SRS 每日硬上限 1–2 张/天（每周 `<= 10` 张）**（对齐 `reviewGoal = 20` 与 90% 留存率稳态 `7N–10N`）；Tutor 队列达 **7 条软上限**先替换旧项；对比表拆成 1–2 个核心差异小卡；写入后跑 `verify.sh`。

---

## 六、下游规格：`Card Walk` 插件改造（`src/` → 打包 `main.js`、`styles.css`）

全部新增项默认空/关闭，文案进 `STR.zh` / `STR.en`，无 Node API 依赖。内置默认值：`24h` 冷静期、`14d` 候诊室自然折叠、`10+` 待审角标封顶。

### 6.1 新增 `DEFAULTS` 设置（7 项）

| 设置键 | 类型 | 默认值 | 说明 |
|---|---|---|---|
| `cardTypes` | `string` | `""` | 卡片类型映射，沿用 `subjects` 写法：`显示名：#标签` |
| `typeBoost` | `object` | `{}` | 复用 `subjectBoost` 存储与设置样式 `{ "术语": 0.5, "纠错": 1.8 }`，下限 `0.1` |
| `inboxFolder` | `string` | `""` | 候诊室目录（如 `Card Inbox`）；空 = 关闭候诊室与 Tutor 队列 |
| `inboxPromoteTarget` | `string` | `""` | 「收进」目标笔记路径；空 = 当天业务日日记（复用 `reviewJournalPath()` 日界） |
| `inboxInsertBefore` | `string` | `""` | 可选插入锚点正则（插在首个匹配行正上方）；空 = 属性区后或文件末尾 |
| `leechThreshold` | `number` | `4` | 水蛭卡触发阈值（`lapses >= N`）；`0` = 关闭 |
| `pausedSubjects` | `string[]` | `[]` | 休眠学科列表（主抽卡队列跳过） |

### 6.2 五个改造模块（对应 `src/card-text.js`、`src/pool.js`、`src/anki.js`、`src/view.js`、`src/settings.js`）
1. **卡型识别、清洗与不越界加权**：在 `src/card-text.js` 的 `cardText()`、`plain()` 与 `src/pool.js` 的 `ctxOf()` 统一剥离 `#ct/*` 与 `<!-- cw:... -->`（避免英文标签拉高 `isLang()` `latin > cjk` 误判，保住 `ctxMd()` 与 `SubjectIndex` 历史哈希不变）。`walkPool()` 沿 `chain()` 继承母块标签（自身优先、同行按 `cardTypes` 取首项），`src/view.js` 正文渲染隐去标签并展示角标。`renderWalk()` 增补卡型筛选 chip；`drawWeigher()` 对 `typeBoost` 放开下限至 `0.1`；`due` 始终排在 `new` 前，仅调各自内部顺序（队列切片至 `reviewGoal`，故 `due >= reviewGoal` 时天然不混新卡）。
2. **候诊室（`pool.inbox`）**：`walkPool()` **先判 `isInbox()` 再判 `excludeFolders`**，跳过 `_*.md`。UI 按**顶格块**预览搬移（标 `含 N 张卡 · M 个空`），同时保留单卡切片 `cards` 供 `verify.sh` 逐卡检漏，防止子项互报露题；`buildSnapshot()` 不含 `pool.inbox`。共用 `businessDay(ts)` 判定 `cool=` 与日记目标；停放超 `14` 天折叠进「放凉了（N）」支持一键「全部放过」；无双链淡标 `无双链关联`。**3 个主动作 + 延后 + 兜底**：**收进**（校验双文件未改 → 先写目标笔记，缺日记不空建、精确去重、剥 `<!-- cw:... -->` → 成功再删源块，10s 撤销）、**放过**（删草稿并写 `Card Inbox/_dismissed.md`，10s 撤销）、**转 Tutor**（写入队列并移出 SRS）、**延后 1 天**（`cool=` +1 天）及右键**保留纯文字**。溯源优先匹配 `^block-id`，其次行号，失配则打开文件顶部轻提示。
3. **Tutor 队列与交互隔离**：扫描 `inboxFolder` 非 `_` 开头文件未勾选 `- [ ] ... #ct/tutor`，支持「复制给 Tutor」（4.3 模板）与勾选 `[x]`。`待审` / `Tutor` 内不触发 `goalTick()` 与 `reviewLog`，禁用聚焦 `◎` 与 `1–4` 快捷键（`onKey()`）；重载时若目标 tab 为空或未开启则回退 `main`。
4. **温和退卡 & 水蛭卡回炉**：揭开后操作行放低存在感退卡图标。`uncard()` 同步剥离 `#ct/*`；桌面端先查 `cardsInfo` 记录**原本未暂停的 `previouslyActiveIds`（`queue !== -1`）**后调 `suspend`，撤销时只对这批 ID `unsuspend`；Anki 未开或移动端仅轻提示。复用 `fillAnki()` / `answerButtons()` 已拉取的 `cardsInfo.lapses`（零额外 RPC）：达 `leechThreshold` 时提示 `已忘 N 次`，提供「复制给 Tutor」、「先暂停」（**仅暂停当前 `st.card.cardId`**）与「不再制卡」。
5. **学科休眠与无偏稳态估算**：`pausedSubjects` 支持休眠/唤醒学科（桌面端可选批量 `suspend`/`unsuspend`）。桌面端每 10 分钟缓存查询 `findCards("added:14")` → `cardsInfo` 与本库 `nidOf()` 求交集（不依赖 `maybeSnapshot()`，未开 Upstash 同样可用），仅 `(count / 14) * 8 > reviewGoal` 时轻提示。

### 6.3 手机端与 Upstash 兼容
- V1 保持 `cw:snap` 协议不变；手机端经同步盘照常操作候诊室、`_dismissed.md` 与 Markdown 退卡，手机端 `lapses` 同步与远程 `suspend` 留作 V2。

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
| **V1b（插件侧 V1b-1 + 轻量 V1b-2）** | 已实现并验证：`card-walk` 完整 SRS + 候诊室审批 + 水蛭/Tutor 联动 | `src/card-meta.js`、`src/inbox.js`、`src/sync-panel.js`、`src/triage-view.js` 与 `pool/anki/view/settings/i18n` 升级（`#ct/*` & `cw:` 清洗、`pool.inbox` 隔离、卡型加权、水蛭提示、选择性暂停、稳态估算、待审与 Tutor 队列交互隔离） | `npm run check`（50/50 通过）、`oxlint` 0 报错、`redact.py --check` 通过、实库 E2E 零泄露零报错 |
| **V2（双向闭环 + 独立运行）** | 已实现核心闭环：免复制派发 Tutor、旧卡定位引用、跨端水蛭同步、学科休眠与统一排程层（内置 FSRS-6/5 可脱离 Anki 独立运行） | `card-walk` 统一 `SchedulerRouter` + `fsrs.js`/`local-scheduler.js`（多挖空/正反双卡/水蛭/`added:14`/Anki 导入）、`agent-deck.api.delegate` 派发、`cw:snap.lapses`、`pausedSubjects`；`daily-delta` `vaultCheck.existingCardRef` | 单测全绿，实库 E2E 零报错 |
| **V3（公开生态）** | 脱离个人库的社区标准工具链 | 通用接入文档与模板；温和认知体检 | 不装 Agent Deck 也可 5 分钟上手 |

- **已知上游限制**：
  - `agent-deck/src/dream-evidence.js` 的 `projectFromLine()` 先剥时间戳再剥 `🤖`，会漏提 `🤖 04:16-08:08 **[[proj]] ->**`（V1 不改 `agent-deck/src/`，后续修该文件时一并处理）。
- **第一阶段交付文件（零改 `agent-deck/src/` 与 `flashcards-obsidian/main.js`）**：
  - V1a / V1a+：`flashcards-obsidian/data.json` & `agent-deck/data.json`（排除目录）、`skills/vault/daily-delta/{SKILL.md,scripts/prefilter.mjs}`、`skills/vault/vault-flashcard/{SKILL.md,scripts/place.py,scripts/verify.sh}`。
  - V1b-1 / V1b-2：`card-walk/{src/*.js,styles.css}`（正本修改后 `npm run build:sync` / `./sync.sh` 同步）、`skills/learn/socratic-tutor/SKILL.md`。
- **长期非目标**：Card Walk 永不内置聊天/LLM、永不静默直入 Anki、不自造语法、不回标存量旧卡、不做焦虑评分。
- **V1b 验证要点**：`obsidian plugin:reload` + `dev:errors` 零报错；`verify.sh` 校验列表/表格/`#ct/* #card` 露题与短中文 `isLang()` 准确性；候诊室跨午夜冷静期、14 天折叠与双文件写失败不删源；`uncard()` 不误解封原已暂停卡；双语、`inboxFolder` 关闭、移动端无 Node 报错与 `redact.py --check`。
