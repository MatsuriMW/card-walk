# Card Walk × Play Mode & Socratic Tutor 设计 Spec

- **版本与状态**：`Card Walk v1.6.0`（40 个 `src/*.js` 模块、`132/132` 单测、`main.js` `482.6kb`），**双模式游戏化刷卡（Play 默认开启 / Classic 无损切换）+ 双引擎 Socratic Tutor（按记忆阶位递进、成熟卡迁移检验、旧卡复发回炉与原位改卡）** 完整落地运行。
- **关联文档**：[DESIGN.md](../DESIGN.md)（插件总览、Anki / 内置 FSRS-6 双排程与 Upstash 实时同步）、[cognitive-delta-spec.md](./cognitive-delta-spec.md)（Cognitive Delta Loop 工作流、候诊室、规则引擎与质量门禁）。
- **定位**：面向 Obsidian 窄侧栏（280–360px）与移动端标签页的 **Classic（正常模式）/ Play（游戏模式）双模式**刷卡体验；Play 主题为 **手感牌桌（Tactile Deck）× 散步手账（Walk Journal）**，零新增磁盘文件、零外部音画资源、低长期维护成本。

---

## 一、Obsidian 插件视角的产品定调与核心原则

### 1.1 为什么 Obsidian 插件的游戏化不能照搬独立消费级 App
和独立大屏应用不同，`card-walk` 运行在具体的 Obsidian 生态约束中：
- **窄侧栏寸土寸金**：桌面端常驻 280–360px 右侧栏且顶部吸顶（`.cw-top`），移动端在竖屏 Tab 内展示，不能堆积经验条、养成岛屿或连串弹窗。
- **本地优先 + 多端异构同步**：笔记库通过 iCloud / Obsidian Sync / Syncthing 漫游，排程引擎支持 **AnkiConnect** 与 **内置 FSRS-6** 双模式；游戏化本机状态不写额外磁盘 JSON，避免跨端合并不一致与额外 I/O。
- **深度思考卡为主**：库内大量卡片是带多行列表、Markdown 表格、母块面包屑的 `#ct/contrast`、`#ct/correction`、`#ct/check` 知识卡，需要从容慢思考，倒计时扣血会破坏推理与验收质量。
- **社区开源可维护性**：遵循 [test/arch.test.mjs](../test/arch.test.mjs) 的扁平 `src/*.js`、单文件 `<= 450` 行、四层无环架构与中英双语完全对称约束。

因此采用 **Play 默认开启 + Classic 一键无损切换**：开箱提供即时的音画手感、阶段成就与温和习惯牵引；随时点 `✦` 切回低刺激、纯工具的安静模式。

### 1.2 五条硬原则
1. **诚实度第一（禁罚「重来 / 困难」）**：
   - 惩罚式连击会把正反馈绑在「答对」上，诱发用户为保连击而虚报 `3 良好`、破坏 Anki / FSRS 间隔算法。Play 模式的所有反馈一律**奖励诚实作答、回炉拾回、清理/毕业卡片与健康复习习惯**；按 `1 重来` 或 `2 困难` 永不扣分、不退级、不中断心流。
2. **温和无焦虑**：
   - 不做断签一夜归零恐吓、巨额逾期红点、全局掌握度百分比、HP 扣血、单卡倒计时、XP 或排行榜。
3. **底层 100% 共享、零开销隔离**：
   - Classic 与 Play 共用同一套卡池（`pool.js`）、排程（`scheduler.js`）、目标统计（`tracker.js`）、同步（`relay.js`）、回看历史与撤卡逻辑。
   - 当 `gamifyEnabled === false` 时，顶栏不渲染切换按钮，零额外 DOM、零弹窗、零写入 `local.dayPlay`。
4. **独立产品边界 & 公开插件硬约束**：
   - Card Walk 是完全独立的产品，与 Agent Deck 等外部插件仅保持可选数据与派发互通，不继承其约束。
   - 所有音效由 Web Audio 现场合成，所有图形由 Obsidian 原生 `createSvg()` / Canvas / CSS 渲染；零 Node / Electron API；严禁 `innerHTML` / `outerHTML` / `insertAdjacentHTML` 或硬编码 `.obsidian` 路径（见 [eslint.config.mjs](../eslint.config.mjs)）；`STR.zh` 与 `STR.en` 严格对称。Socratic Tutor 为一等内置能力，未配置密钥时零外网请求。
5. **候诊室与 Tutor 隔离**：
   - `inbox`（待审）与 `tutor` 页签不触发 `goalTick()` 与 `reviewLog` 计时，禁用聚焦与 `1–4` 快捷键（见 [src/view.js](../src/view.js)），仅在 `gamifyEnabled === true` 时把审批/完成动作静默记入当日委托进度。

---

## 二、产品交互决策与 SRS 机制取舍

### 2.1 核心交互决策

| 决策项 | 定案方案 | 定案理由 |
|---|---|---|
| **顶栏切换按钮** | 单字符 `✦`，位于 `↶ ◎ ↻` 之后、`‖` 之前；激活态复用 `--interactive-accent` 高亮规律（见 [styles.css](../styles.css)） | 与现有符号按钮风格一致，**顶栏按钮总数严格控制 `<= 5` 个**，280px 窄侧栏不折行 |
| **默认模式开关** | `settings.gamifyEnabled`（默认 `true`）+ 本机记忆 `plugin.local.playMode`（`null` 时默认进 Play，点 `✦` 切回 Classic 并记住本机） | 开箱即享 Play 手感，同时随时一键无损切回安静 Classic；也可在设置关闭总开关 |
| **`fxSound` / `fxAnim` 分流** | **Classic**：保留独立 `fxSound`/`fxAnim`/`fxVolume`，固定基础音色、`shift = 0`，**强制关闭**飘字与光晕升温；**Play**：启用完整主题音色与视觉反馈，受 `fxSound`/`fxAnim`/`reducedMotion()` 约束 | 老用户无感兼容，同时彻底隔离游戏化视觉噪音 |
| **`swipeGesture` 默认值** | `"off"`（支持 `"off" \| "mobile" \| "always"`，双模式通用） | 零破坏默认值；仅在聚焦模式 `◎` 生效，避免与列表模式滚动及选字冲突 |
| **休整券（Rest Pass）规则** | 每满 **5 个完整达标日**（`count >= goal`）攒 1 张，上限 **2 张**；`0 < count < goal` 为**保活日（不攒券、不耗券）**；仅 `count === 0` 时自动消耗 1 张 | 向后兼容 [src/view.js](../src/view.js) 连续打卡判定，提供温和缓冲 |
| **收工明信片导出** | `reviewLogTemplate` 支持可选 `{recap}` 占位符，明信片内建「复制今日小结」按钮（`window.navigator?.clipboard?.writeText`） | 不强改现有日志模板，同时支持一键贴入手账 |
| **持久化策略** | **零新增磁盘 JSON 文件**；当轮心流状态驻留内存，当日轻委托计数滚动存 `plugin.local.dayPlay`（`localStorage`，保留 7 天，`< 3 KB`） | 零磁盘 I/O 与跨端文件合并冲突 |

### 2.2 SRS 机制取舍矩阵

| 机制（来源参考） | 归属模式 | 在 `card-walk` 中的实现方式 |
|---|---|---|
| **优雅收尾（Wrap-up）**（WaniKani） | 双模式通用 | 截断本轮队列：保留全部待拾回 `again` 卡 + 最多 2 张普通卡，体面收工 |
| **光荣毕业（Burn）**（WaniKani） | Play 视觉强化 | 面向 `interval >= 180d` 卡片的**非破坏性** `suspendCard` 毕业封存 + 10s 撤销（不删笔记标记） |
| **定性 5 档记忆阶位 + 跨阶暴击**（WaniKani / MaruMori） | Play | `初见 → 发芽 → 扎根 → 笃定 → 常青` 统一阶梯，升入 `扎根` 以上触发金边扫光与跨阶音 |
| **二键极简评分（`simpleRating`）**（Mochi Cards） | 双模式通用 | 仅显示 `忘了 (1)` / `记得 (3)`，底层仍写标准 `ease = 1 / 3`，降低疲惫时决策疲劳 |
| **步道进度条 + 休整券连签** | Play | 16px 高内联 SVG 步道 + 60 天窗口派生休整券，替代单调进度条 |
| **折叠式每日轻委托 + 起手抽卡模式** | Play | 默认折叠的单行 `X/Y ▾` 胶囊；`↻` 菜单切换标准 / 低阻 / 考古 / 排雷 |
| **聚焦模式手势滑卡** | 通用开关 | 仅在聚焦模式 `◎` 生效，具备长卡滚动保护与选字防误触 |
| **蓝牙小手柄（Gamepad API）**（Contanki + 8BitDo） | 可选扩展 | `window.navigator?.getGamepads()` 原生轮询映射 `揭开 / 1–4 / 上下张` |
| **幽灵 3 格点灯**（Bunpro） | 仅 Local FSRS | 从 `state.revlog` 纯派生近期连对次数，不增加 Anki RPC |
| **本地图库 / 语录夹页**（Puppy Reinforcement） | 可选扩展 | 读库内指定目录图片或语录（遵守 `excludeFolders` / `privateLinks`），零外链 |
| **未来 7 天到期山丘图**（Review Heatmap） | 仅 Local FSRS | 从本地 `state.cards` 聚合未来 7 天到期量，不新增 Anki 全量扫描 |
| **Ankimon 宠物 / Killstreaks / Life Drain / 榜单 / XP** | 永久拒绝 | 诱发评分通胀、制造时间/断签焦虑、违背本地极简定位 |

---

## 三、双模式切换、热切换语义与像素预算

### 3.1 入口与多视图同步
- **设置总开关**：`settings.gamifyEnabled`（默认 `true`）。关闭后 `.cw-head-btns` 不渲染 `✦`，命令面板触发 `toggle-play-mode` 时弹 `Notice` 提示先到设置开启，不静默修改用户配置。
- **本机独立态**：`plugin.local.playMode`（`null | boolean`，默认 `null`）。计算公式：`isPlay = !!(settings.gamifyEnabled && plugin.local.playMode !== false)`。每台设备可独立选择 Classic 或 Play，互不覆写。
- **多视图一致**：切换操作统一走 `plugin.setPlayMode(on)`，同步刷新所有已打开的 `plugin.views()`。

### 3.2 无损热切换（Lossless Switch）
切换 Classic ↔ Play 不调用全量 `view.render()` 重建卡池：
- **不重抽**：保留当前 `walkQueue`、已挂载卡片 DOM、已揭开状态、母块展开层级 `st.level`、单卡计时 `st.ms`、回看栈 `history` 与 `wrappedUp` 状态；
- **退场中卡片不受伤**：正处于收尾退场中的卡片继续按原计划完成；
- **就地刷新 4 处表现层**：
  1. `.cw-view` 增删 `.cw-play-mode` 与 `data-flow="0..3"`，更新顶栏 `✦` 按钮激活态；
  2. 重绘 `goalEl`（线性条 ↔ 16px SVG 步道 + 休整券/轻委托胶囊）；
  3. 遍历当前卡片调用幂等函数 `applyCardFrames()` 增删微光边框、阶位与水蛭提示语；
  4. 若当前处于收工画面（`.cw-finish`），原地切换简洁打勾页或收工明信片。

### 3.3 `fxSound` / `fxAnim` 在双模式下的表现矩阵

| 能力项 | Classic（正常模式） | Play（游戏模式） | `reducedMotion()` 为真时 |
|---|---|---|---|
| **基础提示音**（揭开 / 作答 / 退卡 / 达标） | 受 `fxSound` 控制，固定基础音，`shift = 0` | 受 `fxSound` 控制，走当前 `fxPack` 音色包 | 同左侧（声音不受动效减弱影响） |
| **重来 / 拾回 / 跨阶 / 毕业 / 委托音效** | 禁用（`ease === 1` 走基础 `FX.down`） | 受 `fxSound` 控制，启用温和落子音与专属音效 | 同左侧 |
| **基础粒子与达标彩纸**（`FX.burst` / `FX.confetti`） | 受 `fxAnim` 控制 | 受 `fxAnim` 控制（`milestone`/`burn` 附带增强金环） | 跳过 `confetti` 与扫光动画 |
| **飘字反馈**（升档 / 拾回 / 跨阶 / 毕业） | **强制关闭** | 受 `fxAnim` 控制，仅关键节点触发 | 跳过动画飘字 |
| **背景心流光晕升温**（`data-flow`） | **强制关闭**（始终 `Lv0` 静态光晕） | 开启（颜色随心流等级平缓过渡） | 保留静态底色，禁用过渡动画 |
| **微光边框、阶位角标与收工明信片** | **强制关闭** | 开启（属结构视觉，与 `fxAnim` 解耦） | 保留静态边框与明信片 |

### 3.4 窄侧栏像素预算（硬约束）
- **`.cw-top` 吸顶区总高度增量严格 `<= +18px`**：
  - 步道 SVG 高度 **`16px`**，原地替换 `6px` 的 `.cw-goal-bar`（净增 `+10px`）；
  - 休整券标识（`🛡×1`）与轻委托胶囊（`1/3 ▾`）并入 `.cw-streak` 行尾，**默认折叠不占额外行（`+0px`）**；点击后在流内展开明细（同 [src/sync-panel.js](../src/sync-panel.js) 展开交互），再点收起；
  - 顶栏按钮硬上限 **`<= 5` 个**（`↶ ◎ ↻ ✦ ‖`）；
  - `Wrap-up 收尾` 按钮与 `起手抽卡模式` 菜单置于 `.cw-sec-h` 小节栏，进入 `inbox` / `tutor` 页签时自动隐藏。

```mermaid
flowchart LR
    Core["共享核心层 (pool · scheduler · tracker · relay)"] --> Events["CardView 与 walk-card 语义事件 (reveal · answer · rescue · burn · uncard · finish)"]
    Events -->|"isPlay = false (Classic)"| ClassicUI["正常模式渲染 (基础进度条 · 纯净卡片 · 基础 FX · 打勾收工)"]
    Events -->|"isPlay = true (无损切换)"| PlayUI["游戏模式渲染 (gamify.js + gamify-ui.js + local.dayPlay)"]
    PlayUI --> Visuals["手感牌桌与散步手账 (心流光晕 · 3套音色 · 跨阶/毕业 · 步道 · 休整券 · 明信片)"]
    Core -.->|"gamifyEnabled = false (零额外 DOM 与写入)"| ClassicUI
```

---

## 四、核心机制详细规格

### 4.1 诚实心流（Flow Rhythm）与氛围光晕升温
- **会话态 `flowCount`**（驻留 `CardView` 内存，不写盘）：
  - 每次有效作答 `ease ∈ {1, 2, 3, 4}` 均执行 `flowCount + 1`；
  - 顶栏暂停 `‖` 期间冻结时间计数，不衰减；
  - 两次作答间隔 `> SESSION_IDLE_MS`（3 分钟，见 [src/constants.js](../src/constants.js)）时，不归零，温和减半 `Math.floor(flowCount / 2)`。
- **4 档光晕**（见 [styles.css](../styles.css)）：
  - `Lv0`（`0–2`）：默认冷调微灰光晕（与 Classic 一致）；
  - `Lv1`（`3–6`）：光晕轻度偏暖，暗示进入节奏；
  - `Lv2`（`7–12`）：对角光晕平滑升温至温润琥珀与柔紫；
  - `Lv3`（`13+`）：稳定沉浸态，焦点卡片外圈微亮高光框（静谧稳态，不闪烁）。
  - 通过 `.cw-view.cw-play-mode[data-flow="0..3"]` 与 `transition: background 1.2s ease` 驱动（`reducedMotion()` 下禁用过渡）。
- **克制飘字**：仅在**心流首次升档（第 3 / 7 / 13 张）**、**拾回**、**跨阶（`>= 扎根`）**、**光荣毕业**、**化解顽固卡**时触发一条短飘字。

### 4.2 Web Audio 3 套参数表驱动音色包与精确去重
音频合成引擎位于 [src/audio-fx.js](../src/audio-fx.js)，由 [src/fx.js](../src/fx.js) 结合视觉动效统一导出 `FX`，全部音色由参数表驱动：

| `fxPack` | 适用场景 | `1 重来`（温和落子） | `2 困难` | `3 良好 / 4 简单` |
|---|---|---|---|---|
| **`marimba`**（默认） | 温润木琴 | 柔和低音木块轻叩（`220→180Hz`） | 单音中音木琴 | 五声音阶 `[0, 2, 4, 7, 9, 12]` 半音缓升（封顶 1 个八度） |
| **`paper`** | 翻纸/机械轴（适合静音办公） | 短促低频白噪微顿 + 轻嗒 | 纸张摩擦轻扫 | 清脆双段嗒声 + 轻盈高频余韵 |
| **`chime`** | 玻璃风铃 | 柔和低泛音共鸣 | 单个清亮泛音 | 三度/五度正弦泛音叠加（低增益柔尾） |

- 提供 `FX.rescue(vol, pack)`、`FX.milestone(vol, pack)`、`FX.quest(vol, pack)` 与音色感知的 `FX.goal(vol, pack)`；设置页试听按钮（[src/settings.js](../src/settings.js)）在 `gamifyEnabled === true` 时按当前 `fxPack` 试奏。
- **精确音效去重时序**：
  - [src/walk-card.js](../src/walk-card.js) 在卡片 `reveal()` 时即调用 `tracker.tick(st, "look")`，使 [src/main.js](../src/main.js) 的 `onGoalMet()` 通常在揭开瞬间（延迟 250ms）触发，而非作答瞬间。
  - `CardView` 记录 `lastGoalFxAt`：若距离 `onGoalMet` 音效触发不足 `GOAL_FX_SUPPRESS_MS`（`1500ms`），作答时跳过重叠的 `milestone` / `rescue` / `up` 音效；同一次 `answer()` 内部严格按 **`goal > milestone > rescue > up`** 取唯一主音效，飘字最多 1 条或垂直错开 `260ms`。

### 4.3 「重来 → 拾回（Rescued）」
- 沿用 [src/walk-card.js](../src/walk-card.js) 「首次按 `1 重来` 后，隔 3 张插回队列并置 `it.again = true`」逻辑（单轮仅插回一次）。
- 当 `st.it.again === true` 的卡片本轮再次出现并答出 `ease >= 3` 时判定为**拾回**：播放 `FX.rescue()`、飘字 `拾回 ✓ / Rescued ✓`、触发局部粒子、累加会话与当日 `dayPlay.rescued`。

### 4.4 定性 5 档记忆阶位 & 跨阶暴击
以 [src/gamify.js](../src/gamify.js) 统一常量表 `STAGES`（`stageOf(interval, queue)`）驱动记忆阶位与跨阶正反馈：

| 阶位 | 中文 / 英文 | 判定条件（天） | 作答与交互表现 |
|---|---|---|---|
| `0` | `初见 / New` | `queue ∈ {0, 1, 3}` 或 `ivl < 3` | 基础展示；Tutor 先做直觉对比 |
| `1` | `发芽 / Sprout` | `3 <= ivl < 14` | 状态栏展示 `发芽 · N 天后`，不播金边大暴击 |
| `2` | `扎根 / Rooted` | `14 <= ivl < 60` | 跨入此阶触发 **600ms 金边扫光 + `FX.milestone()` + 飘字 `发芽 → 扎根`**；解锁成熟卡「场景考我」 |
| `3` | `笃定 / Steady` | `60 <= ivl < 180` | 跨阶触发同上，飘字 `扎根 → 笃定`；支持「场景考我」 |
| `4` | `常青 / Evergreen` | `ivl >= 180` | 跨阶触发同上，飘字 `笃定 → 常青`；支持「场景考我」与「光荣毕业」 |

- **零额外 RPC 数据契约**：`LocalScheduler.answer()` 与桌面端 `AnkiScheduler.answer()` 透传 `{ prevIvl, nextIvl, prevLast, prevQueue }`（手机端 Anki 返回 `prevIvl: null, nextIvl: null`，自动跳过跨阶暴击）。仅当 `prevIvl != null && nextIvl != null && ease >= 3` 且 `stageOf(nextIvl) > stageOf(prevIvl)` 且目标阶位 `>= 2` 时计入 `dayPlay.milestones`。

### 4.5 光荣毕业（Burn，非破坏性）
- **触发条件**：`st.revealed && !st.answered && p.scheduler.canSuspendCard && st.card?.cardId && Number(st.card.interval) >= BURN_MIN_DAYS`（`180` 天；桌面 Anki 与桌面/手机内置 FSRS 均可用；手机 Anki 因 `canSuspendCard === false` 自动隐藏）。
- **非破坏性执行**：调用 `p.scheduler.suspendCard(st.card.cardId)`（见 [src/local-scheduler.js](../src/local-scheduler.js) / [src/anki.js](../src/anki.js)），绝不修改 Markdown 正文或剥离 `#card` / `==挖空==`；Anki 桌面模式同步调 `p.sync.snapSoon()`。
- **撤销联动**：使用 `undoNotice`（10 秒，见 [src/ui-shared.js](../src/ui-shared.js)），点击撤销时恢复卡片，并把当日与会话 `burned` 计数减 1（`Math.max(0, n - 1)`）。

### 4.6 优雅收尾（Wrap-up）
- **位置与显隐**：位于 `.cw-sec-h` 剩余张数旁；在 `inbox`/`tutor` 页签或当前剩余总张数 `<= 2` 时隐藏。
- **精确截断逻辑**（见 [src/view.js](../src/view.js)）：
  1. 收集当前 DOM 存活卡片（`.cw-walk:not(.is-prev)`）与 `this.walkQueue`；
  2. 保留规则：**全部 `it.again` 回炉卡 + 最多 2 张普通卡**（优先保留聚焦/已揭开卡）；
  3. 清空多余 `this.walkQueue`，对超出保留名单且尚未揭开的 DOM 卡片执行 `collapseCard()`；
  4. 置位 `this.wrappedUp = true`，更新 `leftEl` 为 `收尾中 · 还剩 N 张`；保留卡答完后由 `dismissWalk()` 进入 `walkFinished(box)`。

### 4.7 二键极简评分（`simpleRating`）
- `settings.simpleRating === true` 时，作答区仅渲染 `忘了 / Again`（`ease = 1`, `.is-1`）与 `记得 / Good`（`ease = 3`, `.is-3`），写回标准 `1` / `3` 评分。
- **键盘映射**（[src/view.js](../src/view.js)）：`Space` 仅揭开；`1` 触发 `.is-1`（重来）；**`2` 或 `3` 均触发 `.is-3`（记得）**，兼顾肌肉记忆与二键直觉。

### 4.8 闪卡微光边框、水蛭多解法与 Alpha 正负闭环
- **语言无关的卡型标识**：[src/pool.js](../src/pool.js) 为卡片记录 `typeTag: ct?.tag || null`（保留 `type: ct?.name || null`），边框样式严格匹配 `#ct/correction`、`#ct/check`、`#ct/contrast`。
- **3 个幂等刷新时机**：`applyCardFrames(cardEl, st, lateTier, isPlay, leechThreshold)` 在卡片创建、异步 `refill()` 完成与 `setPlayMode()` 切换时执行（依赖 `CardView.lastLate`）。
- **样式优先级**（作用域 `.cw-view.cw-play-mode`）：`.is-frame-leech`（`lapses >= leechThreshold > 0`）> `.is-frame-again`（`it.again`）> `.is-frame-veteran`（`card.interval >= VETERAN_MIN_DAYS` 即 `90` 天，或手机 Anki `late === 3`）；左侧 2.5px 细色条 `.is-frame-ct-correction` / `.is-frame-ct-check` / `.is-frame-ct-contrast` 可叠加；若该卡命中过 `Card Inbox/_helped.md`（见 [src/alpha-log.js](../src/alpha-log.js)），正面展示 `★ N` 现实复用徽章。
- **水蛭「顽固记忆」与温和处置**：
  - Play 模式将水蛭条展示为 `顽固记忆 · 第 N 次交手`，通过 `dayPlay.leechIds`（上限 `LEECH_IDS_CAP = 100`）按日去重；
  - 有效通关途径覆盖：正面答出 `ease >= 3`、成功触发内置/派发/复制 Tutor、`suspendCard` 或 `uncard`。
  - 刷卡操作与卡片菜单统一提供：**现实用上了 `★`**（写入 `_helped.md`）、**加入合并篮**（`addToMergeBasket`，最多 5 张，去 Inbox 合并成 1 张原则卡）、**已过时退卡**（`uncard()` + 写入 `_retired.md [obsolete]`）、加入 Tutor 队列、暂停单卡与不再制卡。

### 4.9 收工明信片（Session Recap）
Play 模式下 [src/view.js](../src/view.js) 的 `walkFinished(box)` 区分 **3 种收工状态**：
1. `done >= goal`（今日散步达标）；
2. `this.wrappedUp`（优雅收尾 · 体面收工，提供 `恢复今日目标`）；
3. 卡池抽空（当前范围已刷完）。

明信片仅渲染非零真实数据：
- **邮戳头**：`Card Walk · YYYY-MM-DD` + 本轮步数与专注分钟数；
- **高光徽标行**：`拾回 N` · `跨阶 N` · `毕业 N` · `化解顽固 N` · `轻委托 X/Y`；
- **最久重逢卡**：本轮 `prevIvl` 最大（或无间隔数据时 `at` 最早 / `late` 最高）的卡片标题，点击直接 `openAt()` 跳回原文；
- **学科分布色带**：仅本轮跨越 `>= 2` 个学科时展示；
- **动作按钮**：`再来 5 张`、`再来 10 张`、`复制今日小结`（配合 `reviewLogTemplate` 可选 `{recap}` 占位符）。

### 4.10 步道 SVG 进度条 + 休整券温和连签
1. **统一跨午夜日界口径**：`tracker.goalDone()`、`tracker.goalTick()`（[src/tracker.js](../src/tracker.js)）以及 14 天方阵/连签统一对齐 `tracker.businessDay()`（未装 `nautilus-spiral` 时等价 `todayKey()`）；[src/relay.js](../src/relay.js) 的 `dayStartMs()` 维持既有手机对账口径，Anki 原生统计由 `getNumCardsReviewedByDay` 决定。
2. **16px 内联 SVG 步道**：使用 Obsidian `createSvg()` 构建（零 `innerHTML`），渲染 25%/50%/75% 路标、终点露营灯、步行圆点与超额加练虚线脚印。
3. **休整券纯派生算法 `computeStreak(dayCounts, goal, todayBiz, opts)`**：
   - 位于 L0 [src/gamify.js](../src/gamify.js)，纯 ISO 日历整数运算（L0 禁引 `moment`）。
   - 严格按连续升序遍历 60 天窗口 `[todayBiz - 59 .. todayBiz]`：
     - `count >= goal`：连签 +1，每满 `REST_PASS_EVERY`（5）个达标日攒 1 张券（上限 `REST_PASS_MAX = 2`）；
     - `0 < count < goal`：**保活日**，连签续上、不攒券、不耗券；
     - `count === 0`（且非尚未开始的 `todayBiz`）：有券则自动消耗 1 张并标为 `rest`（`.cw-day.is-rest`），无券则连签与券归 0 重算。

### 4.11 折叠式每日轻委托 + 起手抽卡模式
- **每日轻委托**：使用确定性伪随机 `rng(todayBiz + "#quests")` 从当前环境可用任务池抽取 2–3 条（`rescue` 拾回、`prune` 整理/候诊/退卡、`reunion` 老友重逢 `ivl >= 30 || late >= 2`、`wander` 跨 2 学科各 2 张、`focus5` 聚焦 5 张、`warmup` 前 5 张兜底），隔日刷新。
- **起手抽卡模式**（挂在 `.cw-sec-h` `↻` 旁 `Menu`，存 `local.walkStyle`）：
  - `standard`（默认）、`warmup`（前 3 张优先短卡 `plain(text).length <= 120`、非水蛭、低逾期）、`archaeology`（`due` 中最老逾期/最早笔记优先）、`minefield`（优先 `#ct/correction`、`#ct/check`、高 `late` 与水蛭卡；`lapses` 从内存 `state.cards` / `snap.lapses` 获取，Anki 桌面仅惰性缓存一次 `findNotes("prop:lapses>=" + lt)`，禁止 N+1 RPC）；菜单附带「5 张热身」。

### 4.12 聚焦模式手势滑卡（`src/swipe.js`）
仅在聚焦模式（`◎`）激活，与 [src/focus.js](../src/focus.js) 配合遵守以下规则：
1. **只操作 `transform`**，绝不修改属于 `FocusController.place()` 垂直居中的 `marginTop`；
2. **防选字与防误触**：指针位移 `< 8px` 且 `window.getSelection()?.isCollapsed !== false` 才触发轻点揭开；内部链接、图片、母块面包屑优先响应；
3. **长卡滚动保护与二键模式适配**：`.cw-md` 垂直溢出（`scrollHeight > clientHeight + 4`）或 `simpleRating === true` 时禁用上下滑手势，仅保留左滑 `1 重来` / 右滑 `3 良好`；
4. **无重影退场**：滑动达标后沿手势方向飞出，并向 `dismissWalk(card, { skipFlipOut: true })` 传参跳过克隆重影、以 `120ms` 短延迟收尾；
5. **触觉合规**：通过 `window.navigator?.vibrate?.(10)` 触发轻量触觉，严禁裸写 `navigator`。

### 4.13 刷卡一键 Socratic Tutor（A / B 双引擎，阶段感知与场景校验）
在刷卡、回看或编辑笔记时，用户可随时切入 Socratic Tutor（Classic 与 Play 通用）：
- **全域捕获入口**：
  - 当前刷卡与**回看（`prev`）卡片**提供「追问 / `T`」与右键菜单；
  - 成熟卡（`interval >= MATURE_SCENARIO_MIN_DAYS` 即 `14` 天、经 `stageOf(interval, queue)` 判为 `stage >= 2` 且非重学 `queue !== 1 && queue !== 3`）额外呈现 **「场景考我 / Test transfer」**；
  - 收割中命中已有卡的 **「旧卡复发（Wild Lapse）」** 通过 `openWildLapseTutor` 带入真实新提问上下文 `lapseContext`；
  - 刷卡菜单、水蛭条与回看卡片提供「加入 Tutor 队列」，Tutor 页签顶部支持快捷新增并自动展开内联对话，编辑器支持 `send-to-tutor`。
- **双引擎路由（`tutorEngine: "auto" | "agent-deck" | "builtin"`）**：
  - 未装 `agent-deck` 时自动使用 **引擎 B（内置原地 BYOK 对话抽屉）**；已装 `agent-deck` 时支持在 A（`agent-deck.api.delegate`）与 B 之间选择或 `auto`（成熟卡 `场景考我` 在已配置内置凭证时优先打开内置抽屉完成实时场景拷问，无内置凭证时无缝走 `agent-deck` 或剪贴板）。
- **四类自适应提示词分支（[src/tutor-llm.js](../src/tutor-llm.js)）**：
  1. **揭开前卡壳**：严禁剧透答案或 `==...==` / `{{c1::...}}` 挖空词，仅用类比或前置问句引导推理；
  2. **揭开后按记忆阶位递进**：根据 `stageOf(interval, queue)`（初见/发芽 → 先直觉类比与最小对比；扎根/笃定/常青 → 直接拷问边界条件、反事实推演「去掉关键条件哪步先坏」与迁移应用），每次仅问 1 个短问题；
  3. **成熟卡「场景考我」（`scenarioCheck`）**：不复述原卡定义，直接构造用户未见过的新场景或带隐蔽陷阱的决策变体（未揭开前同样严守防剧透红线；再次点击「场景考我」在已打开时干净切换开关，避免重复触发开场白）；
  4. **旧卡复发（`lapseContext`）与队列模式（`isTutorQueue`）**：`lapseContext` 对比原卡表述与本次真实复发语境的落差定位迁移盲区；`isTutorQueue` 使用队列专有提示分支并传递原始出处 `metaSrc`。
- **内置 BYOK 接口兼容（经 Obsidian `requestUrl` 绕过移动端 CORS）**：
  - 支持 `openai`（OpenAI 兼容及免密钥本机 Ollama `127.0.0.1` / `localhost`）、`anthropic`（Claude）、`gemini`（密钥走 `x-goog-api-key` 请求头，不进 URL）；未配密钥时引导去设置并保留剪贴板与可选 `agent-deck` 出口。
- **抽屉保护、延迟退场与原位改卡 / 回流（[src/tutor-chat.js](../src/tutor-chat.js)）**：
  - 内联抽屉 `.cw-tutor-drawer` 支持「直接告诉我」、`↻` 重置、`×` 收起并保留历史、`Enter` 发送（跳过 `isComposing`）；[src/focus.js](../src/focus.js) 捕获阶段放行抽屉内 `Escape` 先收起抽屉不退出聚焦；
  - **延迟退场（`deferredDone`）**：抽屉打开期间对卡片作答不立刻抽离 DOM，待收起抽屉后再完成退场；
  - **一键原位替换原卡（`replaceCardBlock`）**：正式卡与回炉卡支持用助手提炼的新卡原地替换原 Markdown 块，自动剥离 `<!-- cw:... -->` 同时保留行首或末行 `^block-id`（保护 Anki `nid` 与本地 FSRS `noteKey`），实时刷新 DOM 并提供 10 秒撤销；队列项则提供「存草稿」写回 `Card Inbox/YYYY-MM-DD.md`。

---

## 五、双排程器 × 移动端等价与降级矩阵

| 特性 / 数据源 | 本地 FSRS（桌面端） | 本地 FSRS（移动端） | AnkiConnect（桌面端） | AnkiConnect（移动端经 Upstash） |
|---|---|---|---|---|
| **前/后间隔与定性跨阶** | 精确（`clean.ivl` / `res.ivlDays`） | 精确 | 精确（`card.interval` / `after.interval`） | **优雅降级**：跳过精确跨阶暴击 |
| **「重来 → 拾回」** | 精确 | 精确 | 精确 | 精确 |
| **成熟卡「场景考我」（>=14d）** | 精确 | 精确 | 精确（排除重学队列 `1/3`） | **优雅降级**：无实时 `interval` 时回落普通追问 |
| **光荣毕业（Burn，>=180d）** | 精确 | 精确 | 精确 | **优雅降级**：`canSuspendCard === false`，隐藏毕业按钮 |
| **老友闪卡边框（>=90d）** | 精确 | 精确 | 精确 | **优雅降级**：回退为 `late === 3`（逾期 >= 30d） |
| **水蛭 `lapses`** | 精确 | 精确 | 精确 | 精确（`cw:snap.lapses`） |
| **14 天方阵 & 休整券连签** | 精确（60 天同步窗） | 精确 | 精确 | 精确（`cw:snap.byDay ∪ goalAll ∪ goalHist`） |
| **现实命中 `★` & 过时退卡** | 精确 | 精确 | 精确 | **优雅降级**：有 `inboxFolder` 时可记 `_helped.md`，不执行远程 `suspend` |
| **Wrap-up / 二键 / 音色 / 手势** | 完整支持 | 完整支持 | 完整支持 | 完整支持 |

- **`cw:snap` v1 零膨胀契约**：保持 [src/relay.js](../src/relay.js) 的 `{ v: 1, notes, due, new, learn, late, lapses, byDay, subj, subjSig }` 结构稳定。
- **跨端边界**：每日步数、14 天方阵、休整券连签、FSRS/Anki 排程均为全端同步；`local.dayPlay` 轻委托计数仅在本机展示。

---

## 六、数据模型、模块分层与架构契约

### 6.1 设置项与本机状态
[src/constants.js](../src/constants.js) `DEFAULTS` 总计 **61 项**（其中核心与同步 27 项、认知增量 10 项、排程与 FSRS-6 11 项、Play Mode 与 Socratic Tutor **13 项**）：

| 设置键 | 类型 | 默认值 | 说明 |
|---|---|---|---|
| `gamifyEnabled` | `boolean` | `true` | Play 模式功能总开关（关闭时隐藏顶栏入口，子设置折叠隐藏） |
| `fxPack` | `string` | `"marimba"` | Play 音色包（`"marimba" \| "paper" \| "chime"`） |
| `simpleRating` | `boolean` | `false` | 二键极简评分（`忘了 1 / 记得 3`，双模式通用） |
| `gamifyRestPass` | `boolean` | `true` | Play 连签休整券 |
| `swipeGesture` | `string` | `"off"` | 聚焦模式手势滑卡（`"off" \| "mobile" \| "always"`，双模式通用） |
| `gamepadEnabled` | `boolean` | `false` | 蓝牙小手柄（Gamepad API）轮询开关 |
| `interludeFolder` | `string` | `""` | 可选本地图库/语录夹页目录（空 = 关闭，遵守排除与隐私过滤） |
| `interludeEvery` | `number` | `10` | 每刷满 N 张插入一次夹页 |
| `tutorEngine` | `string` | `"auto"` | Socratic Tutor 引擎（`"auto" \| "agent-deck" \| "builtin"`，无 `agent-deck` 时自动 `"builtin"`） |
| `tutorProvider` | `string` | `"openai"` | 内置 Tutor 接口格式（`"openai" \| "anthropic" \| "gemini"`） |
| `tutorBaseUrl` | `string` | `""` | 可选接口地址（留空用默认；本机 Ollama 等支持免密钥） |
| `tutorModel` | `string` | `""` | 可选模型名称（留空用各接口推荐默认模型） |
| `tutorApiKey` | `string` | `""` | API 密钥（仅存插件 `data.json`） |

`plugin.local`（[src/main.js](../src/main.js)）包含 3 项本机游戏化状态：
- `playMode`: `null | boolean`（默认 `null`，即默认进 Play；点击 `✦` 后存 `false` / `true`）
- `walkStyle`: `"standard" | "warmup" | "archaeology" | "minefield"`（默认 `"standard"`）
- `dayPlay`: 仅当 `settings.gamifyEnabled === true` 时按业务日滚动记录 7 天：

```json
{
  "2026-12-08": {
    "rescued": 2,
    "milestones": 1,
    "burned": 1,
    "leechIds": ["b:Note.md#abc:0"],
    "ctxExpanded": 1,
    "inboxActed": 1,
    "tutorActed": 0,
    "focusAnswered": 5,
    "reunionHit": 1,
    "subjects": ["HTTP", "算法"],
    "oldest": { "days": 128, "title": "HTTP 幂等与安全", "path": "Concepts/HTTP.md", "line": 12 }
  }
}
```

### 6.2 模块分层与 `<= 450` 行预算（全库 40 模块，合计 9,829 行）

| 模块文件 | 层级 | 职责 | 行数 |
|---|---|---|---|
| `src/gamify.js` | **L0** | 纯规则：`resolvePlayMode`、`flowTier`、`STAGES`/`stageOf`/`crossedStage`、`cardFrameClasses`、`canBurnCard`、`planWrapUp`、会话明信片、`computeStreak`、`dailyQuests`、`sortByWalkStyle`、`ghostProgress`、`computeUpcomingDue` | `438` |
| `src/gamify-ui.js` | **L2** | 微光边框 `applyCardFrames`、跨阶扫光、3 态收工明信片、SVG 步道、折叠委托胶囊、起手菜单与 7 天到期山丘图 | `379` |
| `src/audio-fx.js` | **L2** | 独立 Web Audio 合成器 `AudioFX`（3 套参数表音色包 + `rescue`/`milestone`/`quest`/`goal`）与 `fxVol` | `264` |
| `src/fx.js` | **L2** | 视觉粒子 / 彩纸 / 飘字 / 滑入动画，并包装 `AudioFX` 统一导出 `FX` | `301` |
| `src/swipe.js` | **L2** | 聚焦模式手势滑卡（只改 `transform`、长卡滚动保护、防选字） | `115` |
| `src/gamepad.js` | **L2** | 蓝牙小手柄（Gamepad API）轮询映射 | `124` |
| `src/interlude.js` | **L2** | 本地图库 / 语录夹页渲染 | `83` |
| `src/tutor-llm.js` | **L1** | Tutor 引擎路由、`OpenAI`/`Claude`/`Gemini`/本机 Ollama 请求适配，以及防剧透 / 阶段递进 / `scenarioCheck` / `lapseContext` / `isTutorQueue` 提示词构建 | `165` |
| `src/tutor-chat.js` | **L2** | 刷卡 / 成熟卡场景 / 旧卡复发 / 队列内联 Socratic Tutor 抽屉、`deferredDone`、断点存草稿与一键原位替换原卡（`replaceCardBlock`） | `353` |
| `src/walk-card.js` | **L2** | `applyCardFrames()`、`simpleRating`、`Burn` 按钮、成熟卡「场景考我」、现实命中 `★` / 已过时退卡 / 合并篮入口、双引擎「追问」、延迟退场、`onReplace` 与 `skipFlipOut` | `390` |
| `src/view.js` | **L2** | `✦` 无损热切换、`Wrap-up` 截断、`T` 快捷键、多页签调度与连接 `gamify-ui.js` | `431` |
| `src/triage-view.js` | **L2** | 候诊室待审 / Tutor 队列渲染、原地编辑与保存收进、14 天放凉折叠、Tutor 顶部快捷新增与内联对话 | `431` |
| `src/harvest-view.js` | **L2** | 多源提问收割面板、粘贴 AI 对话整合、旧卡复发回炉 / 提前复习、草稿编辑器与一步直进正式笔记 | `378` |
| `src/inbox-tools.js` | **L2** | Inbox 顶部快捷新增（含 `原以为 → 实际是` 反转双栏）、7 天周预算条、粘贴 AI 对话深挖面板、多卡合并（草稿 + 合并篮） | `310` |
| `src/settings.js` | **L2** | 5 组可折叠 `<details>` 设置面板、一键开启默认 Cognitive Delta 预设（`enableDefaultInbox`）、Play 与 Tutor BYOK 配置 | `308` |
| `src/i18n.js` | **L0** | 中英双语静态词条映射（完整覆盖 Play、Cognitive Delta Loop 与 Tutor，保持无未用键与双语对称） | `416` |
| `src/local-scheduler.js` | **L1** | 独立 FSRS-6 排程与 `nudgeNoteDue()`（仅在 `answer()` 透传 `prevIvl/nextIvl/prevLast`，不混入游戏化逻辑） | `439` |
| `src/main.js` | **L3** | `setPlayMode()`、多视图同步与 6 条命令注册（`open`、`sync-now`、`toggle-play-mode`、`harvest-delta`、`send-to-tutor`、`send-to-inbox`） | `333` |
| 其余核心与认知增量模块（22 个） | L0–L1/L2 | L0：`constants` (122)、`utils` (70)、`card-meta` (186)、`card-text` (132)、`delta` (411)、`delta-draft` (131)、`delta-rules` (200)、`fsrs` (297)、`subjects` (167)；L1：`alpha-log` (91)、`anki` (345)、`harvest` (264)、`inbox` (299)、`pool` (239)、`relay` (358)、`scheduler` (155)、`tracker` (160)、`vault-edit` (94)；L2：`dom` (118)、`focus` (137)、`sync-panel` (74)、`ui-shared` (121) | 均 `<= 411` 行 |
| `styles.css` | CSS | Play 视觉（`.cw-view.cw-play-mode`）、Tutor 抽屉、Inbox 工具条、合并篮、5 组设置折叠样式 | `637` |

### 6.3 构建、Lint 与架构契约
1. **扁平注册**：全部模块位于一级 `src/*.js` 并声明于 [test/arch.test.mjs](../test/arch.test.mjs) 的 `LAYERS`，严格有向无环且单文件 `<= 450` 行。
2. **L0 纯净度禁令**：所有 11 个 L0 模块均列入 [eslint.config.mjs](../eslint.config.mjs) 的 `no-restricted-globals`，禁止触碰任何浏览器/DOM 全局对象。
3. **浏览器全局与 DOM 安全**：仅通过 `window.navigator?.clipboard` / `vibrate` / `getGamepads` 访问浏览器能力；全部 SVG 与节点用 `createSvg()` / `createDiv()` / `createSpan()` 构建，禁止 `innerHTML` 与硬编码 `.obsidian`。
4. **i18n 零漏键**：通过显式静态映射表引用词条，保证 `STR.zh` 与 `STR.en` 键完全对称且零死键。
5. **外部兼容门面**：[src/main.js](../src/main.js) 的 `anki()`、`pool`、`walkPool()` 保持签名与行为稳定，供外部插件与校验脚本调用。

---

## 七、质量门禁与验证清单

1. **自动化全量门禁（`v1.6.0`）**：
   - `npm run check`：ESLint + **132/132** Node 单测（**21** 套件，覆盖 `gamify`、`tutor-llm`、`delta-rules`、`alpha-log`、`e2e-delta-loop`、`local-scheduler`、`tracker`、`arch` 等）+ `esbuild` 打包 `main.js`（`482.6kb`）+ `node --check main.js`。
   - `/opt/homebrew/bin/oxlint src test scripts esbuild.config.mjs eslint.config.mjs`：**66** 文件 0 告警、0 报错。
   - `python3 ~/claude/obsidian-plugins/redact.py . --check`：0 隐私泄露。
2. **实库运行态核查**：
   - `npm run build:sync` 后运行 `obsidian vault=<vault> dev:errors` 确认零报错；
   - 核对 `gamifyEnabled = false` 零入口零写入、`✦` 双分屏无损热切换、`Burn` 与 10 秒撤销回滚、成熟卡「场景考我」防剧透与干净开关、Tutor「替换原卡」保留 `^block-id`、`swipeGesture` 长卡滚动保护及 `prefers-reduced-motion: reduce` 动效降级。

---

## 八、长期非目标
- 不做 XP、等级头衔、排行榜或社交对比；
- 不做断签归零惩罚、连击清零、体力值扣血或倒计时催促；
- 不外接网络音画资源（音效与游戏化图形保持本地合成）；
- 不扩充 `cw:snap` v1 协议字段，不向 Markdown 笔记正文回写任何游戏化元数据。
