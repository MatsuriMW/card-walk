# Card Walk × Play Mode & Socratic Tutor 设计 Spec

- **版本与状态**：`Card Walk v1.6.1`（40 个 `src/*.js` 模块、`138/138` 单测、`main.js` `521.7kb`），**双模式游戏化刷卡（Play 默认开启 / Classic 无损切换）+ 极低摩擦全键盘交互（单手 Space 连刷 / `C` 展开母块 / `Z` 多步即时撤销 / 轻点揭开 / 外置 `★` 金星暴击 / 收割+候诊+Tutor 全页签键盘贯通）+ 双引擎 Socratic Tutor** 完整落地运行。
- **关联文档**：[DESIGN.md](../DESIGN.md)（插件总览、Anki / 内置 FSRS-6 双排程与 Upstash 实时同步）、[cognitive-delta-spec.md](./cognitive-delta-spec.md)（Cognitive Delta Loop 工作流、四源融合、Alpha 反哺排序与质量门禁）。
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
   - 惩罚式连击会把正反馈绑在「答对」上，诱发用户为保连击而虚报 `3 良好`、破坏 Anki / FSRS 间隔算法。Play 模式的所有反馈一律**奖励诚实作答、回炉拾回、现实命中、清理/毕业卡片与健康复习习惯**；按 `1 重来` 或 `2 困难` 永不扣分、不退级、不中断心流。
2. **温和无焦虑**：
   - 不做断签一夜归零恐吓、巨额逾期红点、全局掌握度百分比、HP 扣血、单卡倒计时、XP 或排行榜。
3. **底层 100% 共享、零开销隔离**：
   - Classic 与 Play 共用同一套卡池（`pool.js`）、排程（`scheduler.js`）、目标统计（`tracker.js`）、同步（`relay.js`）、回看历史与撤卡逻辑。
   - 当 `gamifyEnabled === false` 时，顶栏不渲染切换按钮，零额外 DOM、零弹窗、零写入 `local.dayPlay`。
4. **独立产品边界 & 公开插件硬约束**：
   - Card Walk 是完全独立的产品，与 Agent Deck 等外部插件仅保持可选数据与派发互通，不继承其约束。
   - 所有音效由 Web Audio 现场合成，所有图形由 Obsidian 原生 `createSvg()` / Canvas / CSS 渲染；零 Node / Electron API；严禁 `innerHTML` / `outerHTML` / `insertAdjacentHTML` 或硬编码 `.obsidian` 路径（见 [eslint.config.mjs](../eslint.config.mjs)）；`STR.zh` 与 `STR.en` 严格对称。Socratic Tutor 为一等内置能力，未配置密钥时零外网请求。
5. **候诊室与 Tutor 隔离**：
   - `inbox`（待审）与 `tutor` 页签不触发 `goalTick()` 与 `reviewLog` 计时，禁用聚焦与刷卡 `1–4` 评分快捷键（`inbox` 页签拥有独立的 `mapInboxKey` 全键盘分诊热键，见 [src/view.js](../src/view.js)），在 Play 模式下为收割/收进动作提供专属盖章音画反馈并将动作记入当日轻委托进度。

---

## 二、产品交互决策与 SRS 机制取舍

### 2.1 核心交互决策

| 决策项 | 定案方案 | 定案理由 |
|---|---|---|
| **顶栏切换按钮** | 单字符 `✦`，位于 `↶ ◎ ↻` 之后、`‖` 之前；激活态复用 `--interactive-accent` 高亮规律（见 [styles.css](../styles.css)） | 与现有符号按钮风格一致，**顶栏按钮总数严格控制 `<= 5` 个**，280px 窄侧栏不折行 |
| **默认模式开关** | `settings.gamifyEnabled`（默认 `true`）+ 本机记忆 `plugin.local.playMode`（`null` 时默认进 Play，点 `✦` 切回 Classic 并记住本机） | 开箱即享 Play 手感，同时随时一键无损切回安静 Classic；也可在设置关闭总开关 |
| **`fxSound` / `fxAnim` 分流** | **Classic**：保留独立 `fxSound`/`fxAnim`/`fxVolume`，固定基础音色、`shift = 0`，**强制关闭**飘字与光晕升温；**Play**：启用完整主题音色与视觉反馈，受 `fxSound`/`fxAnim`/`reducedMotion()` 约束 | 老用户无感兼容，同时彻底隔离游戏化视觉噪音 |
| **单手刷卡与轻点揭开** | 未揭开牌面轻点（位移 `< 6px`、无选字、非链接/按钮/面包屑）直接揭开；键盘未揭开按 `Space` 揭开，已揭开按 `Space` 或 `Enter` 直接评为 `3 良好`，桌面按钮附带微键帽提示 `<kbd>` | 砍掉鼠标瞄准小按钮与双手跨区按键的高频摩擦，单手拇指即可顺畅刷完整轮 |
| **外置 `★` 现实命中 & 全键盘分诊** | 开启 `inboxFolder` 时，已揭开卡片与 `prev` 回看卡底部直接提供 `.cw-star-btn`（快捷键 `S`）；`inbox` 页签支持 `j/k`/`Space`/`Enter`/`Backspace`/`x`/`d`/`t`/`e` 全键盘分诊 + 盖章音画反馈 | 让「卡片在现实派上用场」的正反馈与「候诊室收割审批」都变成 1 键高爽感动作 |
| **`swipeGesture` 默认值** | `"off"`（支持 `"off" \| "mobile" \| "always"`，双模式通用） | 零破坏默认值；仅在聚焦模式 `◎` 生效，避免与列表模式滚动及选字冲突 |
| **休整券（Rest Pass）规则** | 每满 **5 个完整达标日**（`count >= goal`）攒 1 张，上限 **2 张**；`0 < count < goal` 为**保活日（不攒券、不耗券）**；仅 `count === 0` 时自动消耗 1 张 | 向后兼容 [src/view.js](../src/view.js) 连续打卡判定，提供温和缓冲 |
| **收工明信片导出与顺手收割桥** | 明信片内建「复制今日小结」（支持 `{recap}`），并在底部根据 `peekDeltaPulse` 或待审数渲染一键收割/分诊桥按钮（`.cw-delta-bridge`） | 趁刷完卡的正反馈余温顺手用 10 秒消化今日高信号认知增量，打通刷卡与捕获闭环 |
| **持久化策略** | **零新增磁盘 JSON 文件**；当轮心流状态驻留内存，当日轻委托计数滚动存 `plugin.local.dayPlay`（`localStorage`，保留 7 天，`< 3 KB`） | 零磁盘 I/O 与跨端文件合并冲突 |

### 2.2 SRS 机制取舍矩阵

| 机制（来源参考） | 归属模式 | 在 `card-walk` 中的实现方式 |
|---|---|---|
| **优雅收尾（Wrap-up）**（WaniKani） | 双模式通用 | 截断本轮队列：保留全部待拾回 `again` 卡 + 最多 2 张普通卡，体面收工 |
| **光荣毕业（Burn）**（WaniKani） | Play 视觉强化 | 面向 `interval >= 180d` 卡片的**非破坏性** `suspendCard` 毕业封存 + 10s 撤销（不删笔记标记） |
| **现实命中金星（Real-World Hit `★`）** | Play 强化 / 双模式可用 | 揭开后点 `★` 或按 `S`：双泛音 `AudioFX.star` + 金星爆发 + 彗星飞入顶栏 + 反哺未来收割排序 |
| **定性 5 档记忆阶位 + 跨阶暴击**（WaniKani / MaruMori） | Play | `初见 → 发芽 → 扎根 → 笃定 → 常青` 统一阶梯，升入 `扎根` 以上触发金边扫光与跨阶音 |
| **半程 / 最后一张目标里程碑** | Play | `goalMilestone(done, goal)` 在过半（`goal >= 6`）与差 1 张达标（`goal >= 4`）时触发轻快提醒 |
| **候诊室盖章分诊 & 一键入候诊** | Play 强化 / 双模式可用 | 收割行一键 `⚡ 入候诊` / `直接收进`，候诊室全键盘审批触发 `AudioFX.stamp` 与彗星火花 |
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
| **重来 / 拾回 / 跨阶 / 毕业 / 委托 / 盖章 / 金星音效** | 禁用（`ease === 1` 走基础 `FX.down`） | 受 `fxSound` 控制，启用温和落子音与专属合成音效 | 同左侧 |
| **基础粒子与达标彩纸**（`FX.burst` / `FX.confetti`） | 受 `fxAnim` 控制 | 受 `fxAnim` 控制（`milestone`/`burn`/`star`/`stamp` 附带专属色板与金环） | 跳过 `confetti`、彗星与扫光动画 |
| **飘字反馈**（升档 / 拾回 / 轻松 / 半程 / 跨阶 / 毕业 / 金星 / 收进） | **强制关闭** | 受 `fxAnim` 控制，关键节点触发并自动垂直错位防叠 | 跳过动画飘字 |
| **背景心流光晕升温**（`data-flow`） | **强制关闭**（始终 `Lv0` 静态光晕） | 开启（颜色随心流等级平缓过渡 + 连击胶囊弹性脉动） | 保留静态底色，禁用过渡动画 |
| **微光边框、阶位角标与收工明信片** | **强制关闭** | 开启（属结构视觉，与 `fxAnim` 解耦） | 保留静态边框与明信片 |

### 3.4 窄侧栏像素预算（硬约束）
- **`.cw-top` 吸顶区总高度增量严格 `<= +18px`**：
  - 步道 SVG 高度 **`16px`**，原地替换 `6px` 的 `.cw-goal-bar`（净增 `+10px`）；
  - 休整券标识（`🛡×1`）与轻委托胶囊（`1/3 ▾`）并入 `.cw-streak` 行尾，**默认折叠不占额外行（`+0px`）**；点击后在流内展开明细（同 [src/sync-panel.js](../src/sync-panel.js) 展开交互），再点收起；
  - 顶栏按钮硬上限 **`<= 5` 个**（`↶ ◎ ↻ ✦ ‖`）；
  - `Wrap-up 收尾` 按钮与 `起手抽卡模式` 菜单置于 `.cw-sec-h` 小节栏，进入 `inbox` / `tutor` 页签时自动隐藏。

```mermaid
flowchart LR
    Core["共享核心层 (pool · scheduler · tracker · relay)"] --> Events["CardView · walk-card · triage 语义事件 (reveal · answer · rescue · star · stamp · burn · finish)"]
    Events -->|"isPlay = false (Classic)"| ClassicUI["正常模式渲染 (基础进度条 · 纯净卡片 · 基础 FX · 打勾收工)"]
    Events -->|"isPlay = true (无损切换)"| PlayUI["游戏模式渲染 (gamify.js + gamify-ui.js + local.dayPlay)"]
    PlayUI --> Visuals["手感牌桌与散步手账 (心流光晕 · 3套音色 · 金星/盖章/跨阶/毕业 · 步道 · 休整券 · 明信片与收割桥)"]
    Core -.->|"gamifyEnabled = false (零额外 DOM 与写入)"| ClassicUI
```

---

## 四、核心机制详细规格

### 4.1 诚实心流（Flow Rhythm）、胶囊脉动与目标里程碑
- **会话态 `flowCount`**（驻留 `CardView` 内存，不写盘）：
  - 每次有效作答 `ease ∈ {1, 2, 3, 4}` 均执行 `flowCount + 1`，并对 `.cw-flow-pill` 触发一次 `FX.pulsePill` 弹性缩放；
  - 顶栏暂停 `‖` 期间冻结时间计数，不衰减；
  - 两次作答间隔 `> SESSION_IDLE_MS`（3 分钟，见 [src/constants.js](../src/constants.js)）时，不归零，温和减半 `Math.floor(flowCount / 2)`。
- **4 档光晕**（见 [styles.css](../styles.css)）：
  - `Lv0`（`0–2`）：默认冷调微灰光晕（与 Classic 一致）；
  - `Lv1`（`3–6`）：光晕轻度偏暖，暗示进入节奏；
  - `Lv2`（`7–12`）：对角光晕平滑升温至温润琥珀与柔紫；
  - `Lv3`（`13+`）：稳定沉浸态，焦点卡片外圈微亮高光框（静谧稳态，不闪烁）。
- **节拍飘字与目标里程碑（`goalMilestone(done, goal)`）**：
  - 除心流首次升档（第 3 / 7 / 13 张）、拾回、跨阶、毕业、顽固化解外，`ease === 4` 触发轻盈飘字（`轻松 ✦ / Breezy ✦`），`goal >= 6` 刷到半程触发 `AudioFX.halfway` + `半程达成 ✦`，`goal >= 4` 差最后 1 张达标时触发 `还差 1 张！`。

### 4.2 Web Audio 3 套参数表驱动音色包与专属动作合成器
音频合成引擎位于 [src/audio-fx.js](../src/audio-fx.js)，由 [src/fx.js](../src/fx.js) 结合视觉动效统一导出 `FX`，全部音色由参数表驱动并经动态压缩器 + 早期反射混响总线（`AudioFX.bus`）输出：

| `fxPack` | 适用场景 | `1 重来`（温和落子） | `2 困难` | `3 良好 / 4 简单` |
|---|---|---|---|---|
| **`marimba`**（默认） | 温润木琴 | 柔和低音木块轻叩（`220→180Hz`） | 单音中音木琴 | 五声音阶 `[0, 2, 4, 7, 9, 12]` 半音缓升（封顶 1 个八度） |
| **`paper`** | 翻纸/机械轴（适合静音办公） | 短促低频白噪微顿 + 轻嗒 | 纸张摩擦轻扫 | 清脆双段嗒声 + 轻盈高频余韵 |
| **`chime`** | 玻璃风铃 | 柔和低泛音共鸣 | 单个清亮泛音 | 三度/五度正弦泛音叠加（低增益柔尾） |

- **扩展场景合成器**：除 `rescue`、`milestone`、`burn`、`quest`、`goal` 外，提供 `AudioFX.stamp(vol, pack)`（纸张瞬态擦音 + 低音落章 + 三度上行和弦，用于候诊室收进/一键入候诊）、`AudioFX.star(vol, pack)`（当前音色琶音叠高八度 `chime` 泛音，用于现实命中 `★`）与 `AudioFX.halfway(vol, pack)`（轻快三音半程提示）。
- **精确音效去重时序**：
  - [src/walk-card.js](../src/walk-card.js) 在卡片 `reveal()` 时即调用 `tracker.tick(st, "look")`，使 `onGoalMet()` 通常在揭开瞬间（延迟 250ms）触发。
  - `CardView` 记录 `lastGoalFxAt`：若距离 `onGoalMet` 音效触发不足 `GOAL_FX_SUPPRESS_MS`（`1500ms`），作答时跳过重叠的 `milestone` / `rescue` / `up` / `halfway` 音效；同一次 `answer()` 内部严格按 **`goal > milestone > rescue > flowUp > easy/up`** 取唯一主音效，多条飘字自动按 `220ms` 垂直错开。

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
- **非破坏性执行**：调用 `p.scheduler.suspendCard(st.card.cardId)`，绝不修改 Markdown 正文或剥离 `#card` / `==挖空==`；Anki 桌面模式同步调 `p.sync.snapSoon()`。
- **撤销联动**：使用 `undoNotice`（10 秒），点击撤销时恢复卡片，并把当日与会话 `burned` 计数减 1（`Math.max(0, n - 1)`）。

### 4.6 优雅收尾（Wrap-up）
- **位置与显隐**：位于 `.cw-sec-h` 剩余张数旁；在 `inbox`/`tutor` 页签或当前剩余总张数 `<= 2` 时隐藏。
- **精确截断逻辑**（见 [src/view.js](../src/view.js)）：保留全部 `it.again` 回炉卡 + 最多 2 张普通卡（优先聚焦/已揭开卡），清空多余 `walkQueue`，折叠超出保留名单的未揭开 DOM 卡片，置位 `wrappedUp = true`。

### 4.7 单手键盘流、轻点揭开与二键极简评分（`simpleRating`）
- **未揭开轻点揭开**：点击未揭开 `.cw-walk` 牌面空白/正文（指针移动 `< 6px`、选区折叠、非链接/按钮/面包屑/抽屉且未按修饰键）直接调用 `reveal()`。
- **单手 `Space / Enter` 连刷**（[src/view.js](../src/view.js)）：未揭开时按 `Space` 揭开；揭开后再次按 `Space` 或 `Enter` 直接触发 `.is-3`（`3 良好 / 记得`），无需右手移向数字排。
- **二键极简评分**：`settings.simpleRating === true` 时仅渲染 `忘了 / Again`（`1`）与 `记得 / Good`（`3`）；键盘 `1` 触发 `.is-1`，`2`、`3`、`Space`、`Enter` 均触发 `.is-3`；桌面端按钮内嵌紧凑 `<kbd class="cw-kbd">` 键帽提示（移动端自动隐藏）。

### 4.8 闪卡微光边框、外置 `★` 金星暴击、水蛭多解法与候诊室盖章分诊
- **微光边框优先级**（作用域 `.cw-view.cw-play-mode`）：`.is-frame-leech`（`lapses >= leechThreshold > 0`）> `.is-frame-again`（`it.again`）> `.is-frame-veteran`（`card.interval >= 90` 天或手机 Anki `late === 3`）；左侧 2.5px 细色条 `.is-frame-ct-correction` / `.is-frame-ct-check` / `.is-frame-ct-contrast` 可叠加。
- **外置 `★` 现实命中暴击**：开启 `inboxFolder` 时，已揭开卡与 `prev` 回看卡直接渲染 `.cw-star-btn`（快捷键 `S`）；点击触发 `FX.star`、`FX.burst(..., "star")`、`★ 现实命中！` 金色飘字、牌面 `flashCardSweep`、彗星飞向顶栏，实时更新 `.cw-helped-badge`（`★ N`），累加 `recap.helped` 与 `dayPlay.helped`（计入每日 `prune` 轻委托与明信片 `现实命中 N` 徽标），并支持 10 秒撤销回滚计数。
- **候诊室全键盘与盖章分诊**：`inbox` 页签通过 `mapInboxKey` 支持 `↑/↓` 或 `j/k` 移动 `.is-kb-focus` 选中框、`Space / Enter` 收进、`Backspace / x` 放过、`d` 延后 1 天、`t` 转 Tutor、`e` 编辑；收进与一键入候诊在 Play 模式下触发 `FX.stamp`、`FX.burst(..., "stamp")`、飘字、彗星飞向顶栏委托条，以及 `collapseCard()` 丝滑退场。

### 4.9 收工明信片（Session Recap）与顺手收割桥
Play 模式下 `walkFinished(box)` 区分 **3 种收工状态**（今日达标 / 优雅收尾 / 卡池抽空），仅渲染非零真实数据：
- **邮戳头**：`Card Walk · YYYY-MM-DD` + 本轮步数与专注分钟数；
- **高光徽标行**：`拾回 N` · `跨阶 N` · `毕业 N` · `现实命中 N` · `化解顽固 N` · `轻委托 X/Y`；
- **最久重逢卡**与**学科分布色带**（跨 `>= 2` 学科时展示）；
- **认知增量直达桥（`.cw-delta-bridge`）**：当 `peekDeltaPulse` 检测到今日未收割高信号提问（`✦ 今日有 N 条高信号提问待收割 →`）或候诊室有待审草稿时，渲染一键直达按钮切入 `inbox` 页签；
- **动作按钮**：`再来 5 张`、`再来 10 张`、`复制今日小结`。

### 4.10 步道 SVG 进度条 + 休整券温和连签
1. **统一跨午夜日界口径**：`tracker.goalDone()`、`tracker.goalTick()` 与 14 天方阵/连签统一对齐 `tracker.businessDay()`。
2. **16px 内联 SVG 步道**：使用 Obsidian `createSvg()` 构建（零 `innerHTML`），渲染 25%/50%/75% 路标、终点露营灯、步行圆点与超额加练虚线脚印。
3. **休整券纯派生算法 `computeStreak(dayCounts, goal, todayBiz, opts)`**：位于 L0 [src/gamify.js](../src/gamify.js)，60 天窗口内每满 5 个达标日攒 1 张券（上限 2 张），`0 < count < goal` 保活不耗券，`count === 0` 自动消耗 1 张并标为 `.cw-day.is-rest`。

### 4.11 折叠式每日轻委托 + 起手抽卡模式
- **每日轻委托**：确定性伪随机 `rng(todayBiz + "#quests")` 抽取 2–3 条（`rescue`、`prune` 含候诊/Tutor/退卡/毕业/现实命中 `helped`、`reunion`、`wander`、`focus5`、`warmup`），隔日刷新。
- **起手抽卡模式**（`.cw-sec-h` `↻` 旁 `Menu`）：`standard`、`warmup`、`archaeology`、`minefield` 及「5 张热身」。

### 4.12 聚焦模式手势滑卡（`src/swipe.js`）
仅在聚焦模式（`◎`）激活：只改 `transform` 不碰 `FocusController` 的 `marginTop`；具备位移/选字防误触、长卡垂直溢出保护、无重影飞出（`skipFlipOut: true`）与 `window.navigator?.vibrate?.(10)` 轻量触觉。

### 4.13 刷卡一键 Socratic Tutor（A / B 双引擎，阶段感知与场景校验）
- **全域捕获入口**：当前刷卡与回看卡「追问 / `T`」、成熟卡（`>= 14d`）**「场景考我」**、收割「旧卡复发」回炉追问、Tutor 页签顶部快捷新增与编辑器 `send-to-tutor`。
- **双引擎与自适应提示分支**：支持内置 BYOK 抽屉（OpenAI 兼容 / 本机免 Key Ollama / Claude / Gemini）与可选 `agent-deck.api.delegate`；覆盖揭开前防剧透、揭开后按记忆阶位递进、成熟卡 `scenarioCheck`、`lapseContext` 与 `isTutorQueue`；抽屉打开时作答采用 `deferredDone` 延迟退场，支持一键 **「替换原卡」**（`replaceCardBlock` 保留 `^block-id` 并可撤销）。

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
| **外置现实命中 `★` & 过时退卡** | 精确 | 精确 | 精确 | **优雅降级**：有 `inboxFolder` 时可记 `_helped.md`，不执行远程 `suspend` |
| **轻点揭开 / Wrap-up / 二键 / 音色 / 手势** | 完整支持 | 完整支持 | 完整支持 | 完整支持 |

---

## 六、数据模型、模块分层与架构契约

### 6.1 设置项与本机状态
[src/constants.js](../src/constants.js) `DEFAULTS` 总计 **61 项**（Play Mode 与 Socratic Tutor 占 **13 项**，保持零破坏向后兼容）。`plugin.local.dayPlay` 按业务日滚动记录 7 天（含 `rescued`、`milestones`、`burned`、`pruned`、`helped`、`leechIds`、`ctxExpanded`、`inboxActed`、`tutorActed`、`focusAnswered`、`reunionHit`、`subjects`、`oldest`）。

### 6.2 模块分层与 `<= 450` 行预算（全库 40 模块，合计 10,494 行）

| 模块文件 | 层级 | 职责 | 行数 |
|---|---|---|---|
| `src/gamify.js` | **L0** | 纯规则：`resolvePlayMode`、`flowTier`、`goalMilestone`、`mapInboxKey`、`mapTutorKey`、`STAGES`/`stageOf`/`crossedStage`、`cardFrameClasses`、`canBurnCard`、`planWrapUp`、会话明信片、`computeStreak`、`dailyQuests`、`sortByWalkStyle`、`ghostProgress`、`computeUpcomingDue` | `375` |
| `src/gamify-ui.js` | **L2** | 微光边框 `applyCardFrames`、跨阶/金星扫光、3 态收工明信片与顺手收割桥、SVG 步道、折叠委托胶囊、起手菜单与 7 天到期山丘图 | `383` |
| `src/audio-fx.js` | **L2** | 独立 Web Audio 合成器 `AudioFX`（3 套参数表音色包 + `rescue`/`milestone`/`burn`/`quest`/`stamp`/`star`/`halfway`/`goal`）与 `fxVol` | `286` |
| `src/fx.js` | **L2** | 视觉粒子（含 `star`/`stamp` 色板）/ 彗星 `sparkTo` / 胶囊 `pulsePill` / 彩纸 / 自动错位飘字 / 滑入动画，统一导出 `FX` | `322` |
| `src/swipe.js` | **L2** | 聚焦模式手势滑卡（只改 `transform`、跨窗口安全、长卡滚动保护、防选字） | `115` |
| `src/gamepad.js` | **L2** | 蓝牙小手柄（Gamepad API）轮询映射（跨窗口焦点安全） | `126` |
| `src/interlude.js` | **L2** | 本地图库 / 语录夹页渲染 | `83` |
| `src/tutor-llm.js` | **L1** | Tutor 引擎路由、`OpenAI`/`Claude`/`Gemini`/本机 Ollama 请求适配，以及 4 分支自适应提示词构建 | `165` |
| `src/tutor-chat.js` | **L2** | 刷卡 / 成熟卡场景 / 旧卡复发 / 队列内联 Socratic Tutor 抽屉、自动识卡 `✦ 存草稿`、一键「收进并完成」自动毕业与原位替换原卡 | `408` |
| `src/walk-card.js` | **L2** | 轻点揭开、`C` 键母块循环展开、微键帽提示、外置 `.cw-star-btn`（`S` 键）金星暴击、`applyCardFrames()`、`simpleRating`、`Burn`、成熟卡「场景考我」 | `431` |
| `src/view.js` | **L2** | 统一 `handleViewKey` 路由、增量脉搏徽标 `✦N` 局部刷新、`isEditingInline` 编辑保护、`✦` 无损热切换、`Wrap-up` 截断 | `439` |
| `src/triage-view.js` | **L2** | 候诊室自动首扫、收割+待审+Tutor 全页签焦点接力、原地编辑与保存收进、14 天放凉折叠、Tutor 顶部快捷新增 | `377` |
| `src/harvest-view.js` | **L2** | 四源提问收割面板、`#ct/*` 与 `★ 高效用域` 标签、一键 `⚡ 入候诊` / `直接收进`（`P` 键）、旧卡复发回炉 / 提前复习 | `412` |
| `src/inbox-tools.js` | **L2** | 水蛭提醒栏、现实命中共享触发、Inbox 快捷新增、7 天周预算+`★ 累计命中 N`、粘贴 AI 对话深挖、多卡合并 | `422` |
| `src/ui-shared.js` | **L2** | 统一键盘路由 `handleViewKey`、`springClick` 微弹回馈、30s/10 步 LIFO `Z` 撤销栈、焦点接力 `exitTriageRow`、`⌘/Ctrl+Enter` 绑定与芯片栏 | `268` |
| `src/settings.js` | **L2** | 5 组可折叠 `<details>` 设置面板、一键开启默认 Cognitive Delta 预设（`enableDefaultInbox`）、Play 与 Tutor BYOK 配置 | `308` |
| `src/i18n.js` | **L0** | 中英双语静态词条映射（保持无未用键与双语 100% 对称） | `427` |
| `src/local-scheduler.js` | **L1** | 独立 FSRS-6 排程与 `nudgeNoteDue()` | `440` |
| `src/main.js` | **L3** | `setPlayMode()`、实时 Vault 增量监听与防抖刷新、多视图同步与 6 条命令注册 | `391` |
| 其余核心与认知增量模块（21 个） | L0–L1/L2 | L0：`constants` (122)、`utils` (70)、`card-meta` (186)、`card-text` (132)、`delta` (433)、`delta-draft` (141)、`delta-rules` (243)、`fsrs` (297)、`subjects` (167)；L1：`alpha-log` (104)、`anki` (346)、`harvest` (341)、`inbox` (315)、`pool` (240)、`relay` (359)、`scheduler` (155)、`tracker` (160)、`vault-edit` (110)；L2：`dom` (118)、`focus` (138)、`sync-panel` (74) | 均 `<= 433` 行 |
| `styles.css` | CSS | Play 视觉（`.cw-view.cw-play-mode`）、微键帽、金星按钮、三页签键盘聚焦框、脉搏徽标、收割桥、Tutor 识卡高亮 | `687` |

### 6.3 构建、Lint 与架构契约
1. **扁平注册**：全部模块位于一级 `src/*.js` 并声明于 [test/arch.test.mjs](../test/arch.test.mjs) 的 `LAYERS`，严格有向无环且单文件 `<= 450` 行。
2. **L0 纯净度禁令**：所有 11 个 L0 模块均列入 [eslint.config.mjs](../eslint.config.mjs) 的 `no-restricted-globals`，禁止触碰任何浏览器/DOM 全局对象。
3. **浏览器全局与 DOM 安全**：仅通过 `window.navigator?.clipboard` / `vibrate` / `getGamepads` 访问浏览器能力；全部 SVG 与节点用 `createSvg()` / `createDiv()` / `createSpan()` 构建，禁止 `innerHTML` 与硬编码 `.obsidian`。
4. **i18n 零漏键**：通过显式静态映射表引用词条，保证 `STR.zh` 与 `STR.en` 键完全对称且零死键。
5. **外部兼容门面**：[src/main.js](../src/main.js) 的 `anki()`、`pool`、`walkPool()` 保持签名与行为稳定，供外部插件与校验脚本调用。

---

## 七、质量门禁与验证清单

1. **自动化全量门禁（`v1.6.1`）**：
   - `npm run check`：ESLint + **138/138** Node 单测（**21** 套件，覆盖 `gamify`、`audio-fx`、`tutor-llm`、`delta-rules`、`delta`、`harvest`、`alpha-log`、`e2e-delta-loop`、`local-scheduler`、`tracker`、`arch` 等）+ `esbuild` 打包 `main.js`（`521.7kb`）+ `node --check main.js`。
   - `/opt/homebrew/bin/oxlint src test scripts esbuild.config.mjs eslint.config.mjs`：**66** 文件 0 告警、0 报错。
   - `python3 ~/claude/obsidian-plugins/redact.py . --check`：0 隐私泄露。
2. **实库运行态核查**：
   - `npm run build:sync` 后运行 `obsidian vault=<vault> dev:errors` 确认零报错；
   - 核对 `gamifyEnabled = false` 零入口零写入、`✦` 双分屏无损热切换、单手 `Space/Enter` 连刷与轻点揭开、外置 `★`（`S` 键）与 10 秒撤销回滚、候诊室全键盘盖章分诊、成熟卡「场景考我」防剧透与干净开关、Tutor「替换原卡」保留 `^block-id`、`swipeGesture` 长卡滚动保护及 `prefers-reduced-motion: reduce` 动效降级。

---

## 八、长期非目标
- 不做 XP、等级头衔、排行榜或社交对比；
- 不做断签归零惩罚、连击清零、体力值扣血或倒计时催促；
- 不外接网络音画资源（音效与游戏化图形保持本地合成）；
- 不扩充 `cw:snap` v1 协议字段，不向 Markdown 笔记正文回写任何游戏化元数据。
