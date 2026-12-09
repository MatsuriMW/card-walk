# Card Walk × Play Mode：双模式游戏化刷卡设计 Spec（v3 定稿）

- **状态**：v3.2（2026-12-09）；**P0 + P1 + P2 游戏化完整闭环 + 双引擎 Socratic Tutor（掌握阶段反事实追问 / 队列独立分支 / 延迟退场 / 原位改卡 / 随时捕获）**已全部落地，37 模块（单文件 `<= 450` 行），通过 `npm run check`（125/125）与实库热重载校验
- **关联文档**：[DESIGN.md](../DESIGN.md)（刷卡核心、Anki / 内置 FSRS 双排程与 Upstash 实时同步）、[cognitive-delta-spec.md](./cognitive-delta-spec.md)（认知增量工作流与防焦虑原则）
- **定位**：面向 Obsidian 窄侧栏（280–360px）与移动端标签页的 **Classic（正常模式）/ Play（游戏模式）双模式**刷卡体验；Play 主题为 **手感牌桌（Tactile Deck）× 散步手账（Walk Journal）**，零新增磁盘文件、零外部资源、低长期维护成本。

---

## 一、Obsidian 插件视角的产品定调与核心原则

### 1.1 为什么 Obsidian 插件的游戏化不能照搬独立消费级 App
和 Duolingo、WaniKani、Ankimon 这类独立大屏应用不同，`card-walk` 活在非常具体的生态约束里：
- **窄侧栏寸土寸金**：桌面端常驻 280–360px 右侧栏且顶部吸顶（`.cw-top`），移动端挤在竖屏 Tab 里，没有空间摆经验条、养成岛屿、宠物屋或连串弹窗。
- **本地优先 + 多端异构同步**：笔记库通过 iCloud / Obsidian Sync / Syncthing 漫游，排程引擎支持 **AnkiConnect** 与 **内置 FSRS-6** 双模式；新增磁盘 JSON 文件会带来跨端合并不一致与额外 I/O 负担。
- **深度思考卡为主**：除语言卡片外，库内大量是带多行列表、Markdown 表格、母块面包屑的 `#ct/contrast`、`#ct/correction`、`#ct/check` 卡片，需要从容阅读，任何倒计时扣血都会破坏慢思考。
- **社区开源可维护性**：遵循 [`test/arch.test.mjs`](../test/arch.test.mjs) 的扁平 `src/*.js`、单文件 `<= 450` 行、严格分层与中英双语完全对称约束。

因此，**Play 默认开启 + Classic 一键兜底**是既能开箱享受体验、又绝不互相掣肘的路径：Play 在不增加磁盘文件与侧栏高度压力的前提下，提供即时的音画手感、阶段成就感与温和习惯牵引；Classic 随时一键切回低刺激、纯工具的安静模式。

### 1.2 五条硬原则
1. **诚实度第一（禁罚「重来 / 困难」）**：
   - 现状 [`src/walk-card.js`](../src/walk-card.js#L147) 中 `view.combo` 会在 `ease === 1` 时清零。这种做法会把正反馈绑在「答对」上，诱发用户为了保连击而虚报 `3 良好`，直接破坏 Anki / FSRS 间隔算法。
   - 本 Spec 废除惩罚式连击：Play 模式的所有反馈一律**奖励诚实作答、回炉拾回、清理/毕业卡片与健康复习习惯**；按 `1 重来` 或 `2 困难` 永不扣分、不退级、不中断心流。
2. **温和无焦虑**：
   - 绝不做断签一夜归零恐吓、巨额逾期红点、全局掌握度百分比、HP 扣血、单卡倒计时、XP 或排行榜。
3. **底层 100% 共享、零开销隔离**：
   - Classic 与 Play 共用同一套卡池（`pool.js`）、排程（`scheduler.js`）、目标统计（`tracker.js`）、同步（`relay.js`）、回看历史与撤卡逻辑。
   - 当 `gamifyEnabled === false` 时，顶栏不渲染切换按钮，零额外 DOM、零弹窗、零写入 `local.dayPlay`。
4. **独立产品边界 & 公开插件硬约束**：
   - **Card Walk 与 Agent Deck 仅保持可选数据/派发互通**：Card Walk 是完全独立的产品，**绝不把 Agent Deck 的红线（如包体上限、禁内置对话等）当成 Card Walk 的约束**。
   - **核心离线、AI 可选**：所有音效由 Web Audio 现场合成，所有图形由 Obsidian 原生 `createSvg()` / Canvas / CSS 渲染；零 Node / Electron API；严禁 `innerHTML` / `outerHTML` / `insertAdjacentHTML`（见 [`eslint.config.mjs`](../eslint.config.mjs#L3-L11)）；严禁硬编码 `.obsidian` 路径（见 [`eslint.config.mjs`](../eslint.config.mjs#L13-L19)）；`STR.zh` 与 `STR.en` 严格对称。Socratic Tutor 原地追问等 AI 能力是 Card Walk 自身的一等可选能力，未填 Key 时完全零外网请求。
5. **候诊室与 Tutor 隔离**：
   - `inbox`（待审）与 `tutor` 页签继续不触发 `goalTick()` 与 `reviewLog` 计时，禁用聚焦与 `1–4` 快捷键（[`src/view.js`](../src/view.js#L150-L153)），仅在 `gamifyEnabled === true` 时允许把审批/完成动作静默记入当日委托进度。

---

## 二、已定案的产品决策表（含市面 SRS 机制取舍）

### 2.1 核心交互决策（全部拍板）

| 决策项 | 定案方案 | 定案理由 |
|---|---|---|
| **顶栏切换按钮** | 单字符 `✦`，放在 `↶ ◎ ↻` 之后、`‖` 之前；激活态复用 `.cw-view.cw-focus-mode .cw-focus-btn` 的 `--interactive-accent` 高亮规律（[`styles.css`](../styles.css#L60)） | 与现有符号按钮风格一致，**顶栏按钮总数严格控制在 `<= 5` 个**，280px 窄侧栏不折行 |
| **默认模式开关** | `settings.gamifyEnabled`（默认 `true`）+ 本机记忆 `plugin.local.playMode`（`null` 时默认进 Play，点 `✦` 即切回 Classic 并记住本机） | 开箱即享 Play 手感，同时随时一键无损切回安静 Classic；不想要该按钮仍可在设置里关闭总开关 |
| **`fxSound` / `fxAnim` 分流** | **Classic**：保留独立 `fxSound`/`fxAnim`/`fxVolume`，但固定基础音色、`shift = 0`，**强制关闭**飘字与光晕升温；**Play**：启用完整主题音色与视觉反馈，仍受 `fxSound`/`fxAnim`/`reducedMotion()` 约束 | 老用户无感升级，喜欢轻提示音的 Classic 用户不受影响，同时彻底隔离开游戏化包装 |
| **`swipeGesture` 默认值** | `"off"`（支持 `"off" \| "mobile" \| "always"`，Classic / Play 通用） | 零破坏默认值；仅在聚焦模式 `◎` 内生效，避免和列表模式纵向滚动及选字冲突 |
| **休整券（Rest Pass）规则** | 每满 **5 个完整达标日**（`count >= goal`）攒 1 张，上限 **2 张**；`0 < count < goal` 为**保活日（不攒券、不耗券）**；仅 `count === 0` 时自动消耗 1 张 | 100% 向后兼容 [`src/view.js`](../src/view.js#L109) 现有 `n(day) > 0` 即续连签的语义，零焦虑缓冲 |
| **收工明信片导出** | P1 提供可选日记 `{recap}` 占位符，同时明信片直接内置「复制今日小结」按钮（`window.navigator?.clipboard?.writeText`） | 不强制改动用户原有 `logTpl` 格式，同时支持一键贴入手账 |
| **持久化策略** | **P0 & P1 全程零新增磁盘 JSON 文件**；当轮指标驻留内存，当日轻委托计数滚动存 `plugin.local.dayPlay`（`localStorage`，保留 7 天，`< 3 KB`） | 零磁盘 I/O 与跨端文件合并冲突，模块数量与总代码量大幅收敛 |

### 2.2 市面 SRS 机制取舍矩阵

| 市面机制（来源参考） | 归属阶段 | 在 `card-walk` 中的落地方式 |
|---|---|---|
| **优雅收尾（Wrap-up）**（WaniKani） | **P0（双模式通用）** | 截断本轮队列：保留全部待拾回 `again` 卡 + 最多 2 张普通卡，体面收工 |
| **光荣毕业（Burn）**（WaniKani） | **P0（Play 视觉强化）** | 面向 `interval >= 180d` 卡片的**非破坏性** `suspendCard` 毕业封存 + 10s 撤销（不删笔记标记） |
| **定性 5 档记忆阶位 + 跨阶暴击**（WaniKani / MaruMori） | **P0（Play）** | `初见 → 发芽 → 扎根 → 笃定 → 常青` 统一阶梯，升入 `扎根` 以上触发金边扫光与跨阶音 |
| **二键极简评分（`simpleRating`）**（Mochi Cards） | **P0（双模式通用）** | 仅显示 `忘了 (1)` / `记得 (3)`，底层仍写标准 `ease = 1 / 3`，降低疲惫时决策疲劳 |
| **步道进度条 + 休整券连签** | **P1（Play）** | 16px 高内联 SVG 步道 + 60 天窗口派生休整券，替代单调条 |
| **折叠式每日轻委托 + 起手抽卡模式** | **P1（Play）** | 默认折叠的单行 `X/Y ▾` 胶囊；`↻` 菜单切换标准 / 低阻 / 考古 / 排雷 |
| **聚焦模式手势滑卡** | **P1（通用开关）** | 仅在聚焦模式 `◎` 生效，长卡滚动保护与选字防误触 |
| **蓝牙小手柄（Gamepad API）**（Contanki + 8BitDo） | **P2（独立可选模块）** | `window.navigator?.getGamepads()` 原生轮询映射 `揭开 / 1–4 / 上下张`，约 80 行纯 JS |
| **幽灵 3 格点灯**（Bunpro） | **P2（仅 Local FSRS）** | 从 `state.revlog` 纯派生近期连对次数，不增加 Anki RPC |
| **本地图库/语录夹页**（Puppy Reinforcement） | **P2（可选）** | 读库内指定目录图片或语录（严格遵守 `excludeFolders`/`privateLinks`），零外链 |
| **未来 7 天到期山丘图**（Review Heatmap） | **P2（仅 Local FSRS）** | 从本地 `state.cards` 聚合未来 7 天到期量，不新增 Anki 全量扫描 |
| **Ankimon 宠物 / Killstreaks / Life Drain / 榜单 / XP** | **永久拒绝** | 诱发评分通胀、制造时间/断签焦虑、资产过重、违背本地极简定位 |

---

## 三、双模式切换、热切换语义与像素预算

### 3.1 入口与多视图同步
- **设置总开关**：`settings.gamifyEnabled`（默认 `true`）。若用户手动关闭为 `false`，`.cw-head-btns` 不渲染 `✦`，命令面板触发 `toggle-play-mode` 仅弹 `Notice` 提示先到设置开启，绝不静默修改用户配置。
- **本机独立态**：`plugin.local.playMode`（`null | boolean`，默认 `null`）。计算公式：`isPlay = !!(settings.gamifyEnabled && plugin.local.playMode !== false)`。未单独改过的设备默认打开 Play；一旦在某台设备上点击 `✦` 切换为 Classic（存入 `false`），即记住本机偏好，互不覆写。
- **多视图一致**：切换操作统一走 `plugin.setPlayMode(on)`，同步刷新所有已打开的 `plugin.views()`（例如左右分栏或双面板），避免同一设备上视图状态撕裂。

### 3.2 无损热切换（Lossless Switch）
切换 Classic ↔ Play **严禁**调用全量 `view.render()` 重建卡池：
- **不重抽**：保留当前 `walkQueue`、已挂载卡片 DOM、已揭开状态、母块展开层级 `st.level`、单卡计时 `st.ms`、回看栈 `history` 与 `wrappedUp` 状态；
- **正在收走的卡不受伤**：已点击作答、正处于 `setTimeout(..., 900)` 收尾阶段的卡片继续按原计划退场；
- **就地刷新 4 处表现层**：
  1. `.cw-view` 增删 `.cw-play-mode` 与 `data-flow="0..3"`，更新顶栏 `✦` 按钮激活态；
  2. 重绘 `goalEl`（线性条 ↔ 16px SVG 步道 + 休整券/轻委托胶囊）；
  3. 遍历当前卡片调用幂等函数 `applyCardFrames()` 增删微光边框与水蛭提示语；
  4. 若当前正处于收工画面（`.cw-finish`），原地切换为简洁打勾页或收工明信片。

### 3.3 `fxSound` / `fxAnim` 在双模式下的表现矩阵

| 能力项 | Classic（正常模式） | Play（游戏模式） | `reducedMotion()` 为真时 |
|---|---|---|---|
| **基础提示音**（揭开 / 作答 / 退卡 / 达标） | 受 `fxSound` 控制，固定基础音，`shift = 0` | 受 `fxSound` 控制，走当前 `fxPack` 音色包 | 同左侧（声音不受动效减弱影响） |
| **重来 / 拾回 / 跨阶 / 毕业 / 委托音效** | 禁用（`ease === 1` 走基础 `FX.down`） | 受 `fxSound` 控制，启用温和落子音与专属音效 | 同左侧 |
| **基础粒子与达标彩纸**（`FX.burst` / `FX.confetti`） | 受 `fxAnim` 控制（原有逻辑） | 受 `fxAnim` 控制（`milestone`/`burn` 附带增强金环） | 跳过 `confetti` 与扫光动画 |
| **飘字反馈**（升档 / 拾回 / 跨阶 / 毕业） | **强制关闭** | 受 `fxAnim` 控制，仅关键节点触发 | 跳过动画飘字 |
| **背景心流光晕升温**（`data-flow`） | **强制关闭**（始终 `Lv0` 静态光晕） | 开启（颜色随心流等级平缓过渡） | 保留静态底色，禁用过渡动画 |
| **微光边框、阶位角标与收工明信片** | **强制关闭** | 开启（属结构视觉，与 `fxAnim` 解耦） | 保留静态边框与明信片 |

### 3.4 窄侧栏像素预算（硬约束）
- **`.cw-top` 吸顶区总高度增量严格 `<= +18px`**：
  - 步道 SVG 高度 **`16px`**，原地替换 `6px` 的 `.cw-goal-bar`（净增 `+10px`）；
  - 休整券标识（`🛡×1`）与轻委托胶囊（`1/3 ▾`）直接并入 `.cw-streak` 行尾，**默认折叠不占额外行（`+0px`）**；点击胶囊后如 [`src/sync-panel.js`](../src/sync-panel.js#L26-L32) 的 `.cw-sync-detail` 一样在流内展开明细，再点收起；
  - 顶栏按钮硬上限 **`<= 5` 个**（`↶ ◎ ↻ ✦ ‖`）；
  - `Wrap-up 收尾` 按钮与 `起手抽卡模式` 菜单放在 `.cw-sec-h` 小节栏，进入 `inbox` / `tutor` 页签时自动隐藏。

```mermaid
flowchart LR
    Core["共享核心层\n(pool · scheduler · tracker · relay)"] --> Events["CardView & walk-card 语义事件\n(reveal · answer · rescue · burn · uncard · ctxExpand · inboxAct · tutorAct · finish)"]
    Events -->|"isPlay = false (Classic)"| ClassicUI["正常模式渲染\n(基础进度条 · 纯净卡片 · 基础 FX · 打勾收工)"]
    Events -->|"isPlay = true (无损切换)"| PlayUI["游戏模式渲染\n(L0 gamify.js + L2 gamify-ui.js + local.dayPlay)"]
    PlayUI --> Visuals["手感牌桌 × 散步手账\n(心流光晕 · 3套音色 · 拾回/跨阶/毕业 · 步道 · 休整券 · 折叠委托 · 明信片)"]
    Core -.->|"gamifyEnabled = false\n零额外 DOM 与 dayPlay 写盘"| ClassicUI
```

---

## 四、核心机制详细规格（P0 + P1）

### 4.1 诚实心流（Flow Rhythm）与氛围光晕升温（P0）
- **会话态 `flowCount`**（驻留 `CardView` 内存，不写盘）：
  - 每次有效作答 `ease ∈ {1, 2, 3, 4}` 均执行 `flowCount + 1`；
  - 顶栏暂停 `‖` 期间冻结时间计数，不衰减；
  - 两次作答间隔 `> SESSION_IDLE_MS`（3 分钟，[`src/constants.js`](../src/constants.js#L33)）时，不归零，温和减半 `Math.floor(flowCount / 2)`。
- **4 档光晕**：
  - `Lv0`（`0–2`）：默认冷调微灰光晕（与 Classic 完全一致）；
  - `Lv1`（`3–6`）：光晕轻度偏暖，暗示进入节奏；
  - `Lv2`（`7–12`）：对角光晕（[`styles.css`](../styles.css#L3-L5)）平滑升温至温润琥珀与柔紫；
  - `Lv3`（`13+`）：稳定沉浸态，焦点卡片外圈微亮高光框（静谧稳态，不闪烁）。
  - 通过 `.cw-view.cw-play-mode[data-flow="0..3"]` 与 `transition: background 1.2s ease` 驱动（`reducedMotion()` 下禁用过渡）。
- **克制飘字**：仅在**心流首次升档（第 3 / 7 / 13 张）**、**拾回**、**跨阶（`>= 扎根`）**、**光荣毕业**、**化解顽固卡**时触发一条短飘字，彻底杜绝每张都飘 `×4 ×5 ×6` 的视觉噪声。

### 4.2 Web Audio 3 套参数表驱动音色包与精确去重（P0）
扩展 [`src/fx.js`](../src/fx.js)，全部音色由参数表驱动共用合成管线（控制文件增幅在 ~70 行内）：

| `fxPack` | 适用场景 | `1 重来`（温和落子） | `2 困难` | `3 良好 / 4 简单` |
|---|---|---|---|---|
| **`marimba`**（默认） | 温润木琴 | 柔和低音木块轻叩（`220→180Hz`） | 单音中音木琴 | 五声音阶 `[0, 2, 4, 7, 9, 12]` 半音缓升（封顶 1 个八度） |
| **`paper`** | 翻纸/机械轴（适合静音办公） | 短促低频白噪微顿 + 轻嗒 | 纸张摩擦轻扫 | 清脆双段嗒声 + 轻盈高频余韵 |
| **`chime`** | 玻璃风铃 | 柔和低泛音共鸣 | 单个清亮泛音 | 三度/五度正弦泛音叠加（低增益柔尾） |

- 新增 3 个合成接口：`FX.rescue(vol, pack)`、`FX.milestone(vol, pack)`、`FX.quest(vol, pack)`；同步让 `FX.goal(vol, pack)` 支持音色参数（[`src/main.js`](../src/main.js#L93)）。
- 设置页试听按钮 `sTry`（[`src/settings.js`](../src/settings.js#L172-L177)）在 `gamifyEnabled === true` 时按当前 `fxPack` 试奏。
- **精确音效去重时序（关键修复）**：
  - [`src/walk-card.js`](../src/walk-card.js#L94) 在卡片 `reveal()` 时就会调用 `tracker.tick(st, "look")`，因此 [`src/main.js`](../src/main.js#L90-L95) 的 `onGoalMet()` 绝大多数时候是在**揭开瞬间（延迟 250ms）**触发，而非作答瞬间（仅免揭开卡 `hidden === full` 例外）。
  - 在 `CardView` 记录 `lastGoalFxAt`：若距离 `onGoalMet` 音效触发不足 `1500ms`，作答时跳过重叠的 `milestone` / `rescue` / `up` 音效；同一次 `answer()` 内部严格按 **`goal > milestone > rescue > up`** 取唯一主音效，飘字最多 1 条或垂直错开 `260ms`。

### 4.3 「重来 → 拾回（Rescued）」（P0）
- 复用 [`src/walk-card.js`](../src/walk-card.js#L143) 现有的「首次按 `1 重来` 后，隔 3 张插回队列并置 `it.again = true`」逻辑（同一轮仍只插回一次）。
- 当 `st.it.again === true` 的卡片本轮再次出现并答出 `ease >= 3` 时，判定为**拾回**：播放 `FX.rescue()`、飘字 `拾回 ✓ / Rescued ✓`、触发局部粒子、累加会话与当日 `dayPlay.rescued`。

### 4.4 定性 5 档记忆阶位 & 跨阶暴击（P0）
以统一常量表 `STAGES` 融合阶位感与跨阶暴击：

| 阶位 | 中文 / 英文 | 判定条件（天） | 作答表现 |
|---|---|---|---|
| `0` | `初见 / New` | `queue ∈ {0, 1, 3}` 或 `ivl < 3` | 基础展示 |
| `1` | `发芽 / Sprout` | `3 <= ivl < 14` | 状态栏展示 `发芽 · N 天后`，**不播金边大暴击**（防新卡点「简单」高频刷屏） |
| `2` | `扎根 / Rooted` | `14 <= ivl < 60` | 跨入此阶触发 **600ms 金边扫光 + `FX.milestone()` + 飘字 `发芽 → 扎根`** |
| `3` | `笃定 / Steady` | `60 <= ivl < 180` | 同上，飘字 `扎根 → 笃定` |
| `4` | `常青 / Evergreen` | `ivl >= 180` | 同上，飘字 `笃定 → 常青` |

- **零额外 RPC 数据契约**：`LocalScheduler.answer()` 与桌面端 `AnkiScheduler.answer()` 在返回值中透传 `{ prevIvl, nextIvl, prevLast, prevQueue }`（手机端 Anki 返回 `prevIvl: null, nextIvl: null`，自动跳过跨阶暴击）。仅当 `prevIvl != null && nextIvl != null && ease >= 3` 且 `stageOf(nextIvl) > stageOf(prevIvl)` 且目标阶位 `>= 2` 时计入 `dayPlay.milestones`。

### 4.5 光荣毕业（Burn，非破坏性）（P0，Play 模式）
- **触发条件**：`st.revealed && !st.answered && p.scheduler.canSuspendCard && st.card?.cardId && Number(st.card.interval) >= 180`（桌面 Anki 与桌面/手机内置 FSRS 均可用；手机 Anki 因 `canSuspendCard === false` 自动隐藏）。
- **非破坏性执行**：调用 `p.scheduler.suspendCard(st.card.cardId)`（[`src/local-scheduler.js`](../src/local-scheduler.js#L247-L259) / [`src/anki.js`](../src/anki.js#L233-L243)），**绝不修改 Markdown 正文，不剥离 `#card` 或 `==挖空==`**；若为 Anki 桌面模式同步调 `p.sync.snapSoon()`。
- **撤销联动**：使用 `undoNotice`（10 秒，[`src/ui-shared.js`](../src/ui-shared.js#L7-L13)），点击撤销时不仅恢复卡片，同时把当日与会话 `burned` 计数减 1（`Math.max(0, n - 1)`）。

### 4.6 优雅收尾（Wrap-up）（P0，双模式通用）
- **位置与显隐**：位于 `.cw-sec-h` 剩余张数旁；在 `inbox`/`tutor` 页签或当前剩余总张数 `<= 2` 时隐藏。
- **精确截断逻辑**（对齐 [`src/view.js`](../src/view.js#L196-L224) 的 DOM + `walkQueue` 结构）：
  1. 收集当前 DOM 中存活卡片（`.cw-walk:not(.is-prev)`）与 `this.walkQueue`；
  2. 保留规则：**全部 `it.again` 回炉卡 + 最多 2 张普通卡**（优先保留当前聚焦/选中或已揭开的卡）；
  3. 清空多余的 `this.walkQueue`，对超出保留名单且尚未揭开的 DOM 卡片执行 `collapseCard()`；
  4. 置位 `this.wrappedUp = true`，更新 `leftEl` 文案为 `收尾中 · 还剩 N 张`。待保留卡片答完，[`src/view.js`](../src/view.js#L214) 的 `dismissWalk()` 自然进入 `walkFinished(box)`。

### 4.7 二键极简评分（`simpleRating`）（P0，双模式通用）
- `settings.simpleRating === true` 时，作答区仅渲染 `忘了 / Again`（`ease = 1`, `.is-1`）与 `记得 / Good`（`ease = 3`, `.is-3`），写回标准 `1` / `3` 评分，排程算法零改动。
- **键盘映射**（[`src/view.js`](../src/view.js#L45)）：`Space` 保持**仅揭开**（防止连按两下空格误判）；`1` 触发 `.is-1`（重来）；**`2` 或 `3` 均触发 `.is-3`（记得）**，同时兼容 Anki `1/3` 肌肉记忆与二键 `1/2` 直觉。

### 4.8 闪卡微光边框 & 水蛭「顽固记忆」三解法（P0/P1）
- **语言无关的卡型标识**：在 [`src/pool.js`](../src/pool.js#L152) 为条目补一个字段 `typeTag: ct?.tag || null`（保留原有 `type: ct?.name || null`）。微光边框严格匹配 `#ct/correction`、`#ct/check`、`#ct/contrast`，不依赖用户自定义的中文显示名。
- **缓存逾期字典**：在 `CardView.renderWalk()` 中把 `notes?.late || null` 存到 `this.lastLate`。
- **3 个幂等刷新时机**：封装 `applyCardFrames(cardEl, st, lateTier, isPlay, leechThreshold)`，分别在（1）卡片初次创建、（2）异步 `refill()` 完成后（[`src/walk-card.js`](../src/walk-card.js#L98-L119)）、（3）`setPlayMode()` 切换时调用。
- **样式优先级**（作用域 `.cw-view.cw-play-mode`）：`.is-frame-leech`（`lapses >= leechThreshold > 0`）> `.is-frame-again`（`it.again`）> `.is-frame-veteran`（`card.interval >= 90` 或手机 Anki `late === 3`）；左侧 2.5px 细色条 `.is-frame-ct-correction` / `.is-frame-ct-check` / `.is-frame-ct-contrast` 可与边框叠加。
- **水蛭卡三解法 + 当日去重**：在 P1 中，Play 模式把水蛭条文案润色为 `顽固记忆 · 第 N 次交手`，并认定三种操作均为有效通关：（a）正面答出 `ease >= 3`；（b）异步 `copyTutorPrompt` / `dispatchToTutor` **成功执行后**（含 `renderLeechBar` 与 `showWalkCardMenu` 两处入口）；（c）`suspendCard` 或 `uncard`。通过 `dayPlay.leechIds`（存 `String(cardId || noteKey)`，上限 100）去重，确保同一张卡重复点「复制给 Tutor」每天只计 1 次。

### 4.9 收工明信片（Session Recap）（P0）
Play 模式下升级 [`src/view.js`](../src/view.js#L129-L141) 的 `walkFinished(box)`，明确区分 **3 种收工状态**：
1. `done >= goal`（今日散步达标）；
2. `this.wrappedUp`（优雅收尾 · 体面收工，底部除 `再来 5 张` / `再来 10 张` 外提供 `恢复今日目标`）；
3. 卡池抽空（当前范围已刷完）。

明信片内容严格只渲染非零真实数据：
- **邮戳头**：`Card Walk · YYYY-MM-DD` + 本轮步数与真实专注分钟数；
- **高光徽标行**：`拾回 N` · `跨阶 N` · `毕业 N` · `化解顽固 N`（P1 补充 `轻委托 X/Y`）；
- **最久重逢卡**：本轮 `prevIvl` 最大（或无间隔数据时 `at` 最早 / `late` 最高）的一张卡，摘录首行标题，**点击直接 `openAt()` 跳回原文**；
- **学科分布色带**：仅本轮跨越 `>= 2` 个学科时展示；
- **动作按钮**：`再来 5 张`、`再来 10 张`、`复制今日小结`（P1 同步为 `reviewLogTemplate` 增加可选 `{recap}` 占位符，默认 `logTpl` 保持不变）。

### 4.10 步道 SVG 进度条 + 休整券温和连签（P1）
1. **统一跨午夜日界口径（双模式共享修复）**：
   - 将 `tracker.goalDone()`、`tracker.goalTick()`（[`src/tracker.js`](../src/tracker.js#L30-L33)）以及 `view.js` 的 14 天方阵/连签（[`src/view.js`](../src/view.js#L102-L109)）统一对齐至 `tracker.businessDay()`（未装 `nautilus-spiral` 时与 `todayKey()` 完全等价）。
   - **明确边界**：[`src/relay.js`](../src/relay.js#L203) 手机中转明细的 `dayStartMs()` 维持原样以降低同步回归风险；Anki 自身的日界仍由 Anki `getNumCardsReviewedByDay`（[`src/anki.js`](../src/anki.js#L202)）决定。
2. **16px 内联 SVG 步道**：
   - 严格用 Obsidian `createSvg()` 构建（参考 [`src/view.js`](../src/view.js#L133-L135)，零 `innerHTML`），25%/50%/75% 路标 + 终点露营灯 + 平滑步行圆点 + 超额加练时的延长虚线脚印。
3. **休整券纯派生算法 `computeStreak(dayCounts, goal, todayBiz, opts)`**：
   - 放在 L0 `src/gamify.js`，使用**纯 ISO 日历整数算法**（复用 `isoDayNum` 逻辑，**禁止在 L0 引入 `moment`**）。
   - **60 天显式正序遍历**：对齐 `goalHist` 60 天清理窗（[`src/tracker.js`](../src/tracker.js#L36)）与快照 `byDay.slice(0, 60)`（[`src/relay.js`](../src/relay.js#L298)），按连续升序枚举 `[todayBiz - 59 .. todayBiz]` 60 个日期（不依赖对象键序）：
     - `count >= goal`：连续计数 +1，每满 5 个完整达标日攒 1 张券（`passes = Math.min(2, passes + 1)`）；
     - `0 < count < goal`：**保活日**，连签续上、不攒券、不耗券；
     - `count === 0`（且非「尚未开始」的 `todayBiz`）：若有券则自动消耗 1 张（`passes--`），连签续上并标记该日为 `rest`（`.cw-day.is-rest`）；无券则连签归 0，券清零重算。
   - **窗界说明**：连续纪录严格派生自最近 60 天可见窗口（已覆盖绝大多数场景且零跨端同步冲突）。

### 4.11 折叠式每日轻委托 + 起手抽卡模式（P1）
- **每日轻委托**：使用 `rng(todayBiz + "#quests")` 从当前环境真正可用的任务池中确定性抽取 2–3 条（`rescue` 拾回、`prune` 整理/候诊/退卡、`reunion` 老友重逢 `ivl >= 30 || late >= 2`、`wander` 跨 2 学科各 2 张、`focus5` 聚焦 5 张、`warmup` 前 5 张兜底），隔日静默刷新，零失败提示。
- **起手抽卡模式**（挂在 `.cw-sec-h` `↻` 旁 `Menu`，存 `local.walkStyle`）：
  - `standard`（默认）、`warmup`（前 3 张优先短卡 `plain(text).length <= 120`、非水蛭、低逾期）、`archaeology`（`due` 中最老逾期/最早笔记优先）、`minefield`（优先 `#ct/correction`、`#ct/check`、高 `late`；对 `lapses` **严禁 N+1 `cardsInfo` RPC**，仅从内存读取 Local FSRS `state.cards` / 手机 `snap.lapses`，Anki 桌面端仅在选中 `minefield` 时惰性缓存一次 `findNotes("prop:lapses>=" + lt)`）。
  - 菜单附带快捷项「5 张热身」（把本批 `target` 设为 `done + 5`）。

### 4.12 聚焦模式手势滑卡（`src/swipe.js`）（P1，通用开关 `swipeGesture`）
- **仅在聚焦模式（`◎`）激活**，与 [`src/focus.js`](../src/focus.js#L74-L87) 配合遵守以下规则：
  1. **只操作 `transform`**，绝不修改 `marginTop`（`marginTop` 专属于 `FocusController.place()` 垂直居中）。
  2. **防选字与防误触**：指针位移 `< 8px` 且 `window.getSelection()?.isCollapsed !== false` 才触发轻点揭开；内部链接、图片、母块面包屑照常优先响应。
  3. **长卡滚动保护与二键模式适配**：当 `.cw-md` 存在垂直溢出（`scrollHeight > clientHeight + 4`）或 `settings.simpleRating === true` 时，禁用上下滑手势，仅保留左滑 `1 重来` / 右滑 `3 良好`，底部按钮保持可点击。
  4. **无重影退场**：滑动松手达标后沿手势方向飞出，并向 `dismissWalk(card, { skipFlipOut: true })` 传参跳过 `focus.flipOut()` 克隆重影，采用 `120ms` 短延迟替代原本 `900ms` 等待（[`src/walk-card.js`](../src/walk-card.js#L151)）。
  5. **触觉合规**：移动端过阈值时调用 `window.navigator?.vibrate?.(10)`（严禁裸写 `navigator`，对齐 [`eslint.config.mjs`](../eslint.config.mjs#L22-L39)）。

### 4.13 刷卡一键 Socratic Tutor（A / B 双引擎，独立内置 + 可选互通）
当用户在刷卡、回看或编辑笔记时碰到不理解的内容（无论揭开答案前卡壳，还是揭开后想深挖机制/边界），均可随时切入 Socratic Tutor（Classic 与 Play 通用）：
- **随时捕获入口**：
  - 当前刷卡卡片与**回看（`prev`）卡片**均提供「追问 / Tutor」按钮、快捷键 **`T`** 与右键菜单项；
  - 刷卡右键菜单、水蛭条与回看卡片提供「加入 Tutor 队列」（`queueTutorItem`），Tutor 页签顶部提供快捷新增栏（提交即入队并自动展开内联对话），编辑器命令面板提供 `send-to-tutor`；
- **双引擎自动路由（`tutorEngine: "auto" | "agent-deck" | "builtin"`）**：
  - **未安装 `agent-deck`（手机端 / 独立用户）**：自动走 **引擎 B（内置原地 BYOK 对话抽屉）**，无需任何外部插件。
  - **已安装 `agent-deck`（桌面端）**：用户可在设置中自由选择 **引擎 A（派发给 `agent-deck.api.delegate`）**、**引擎 B（内置原地对话抽屉）** 或 **`auto`**（优先 A）；即使使用 B 抽屉，顶栏也保留「转 Agent Deck」一键交棒按钮。
- **不剧透、按掌握阶段递进与队列分支**：
  - 揭开前发起追问：系统提示词严禁剧透答案或 `==...==` / `{{c1::...}}` 挖空词，只给最小类比或反问引导推理；卡片本身仍保持遮罩状态。
  - 揭开后发起（或对话中途揭开卡片）：每次发消息时动态按当前 `st.revealed` 重新构造系统提示词，**按掌握阶段递进**（先直觉机制与最小对比，待基本判断站住后再自然引入边界条件与反事实推演）；默认 1 次只问 1 个短问题，不客套不长篇说教。
  - **Tutor 队列项独立分支（`isTutorQueue`）**：队列对话使用专有系统提示词，传递原始出处 `metaSrc`（`<!-- cw:src=... -->` 解析结果）而非队列文件路径，专注暴露概念盲区。
- **内置 BYOK 接口兼容（经 Obsidian `requestUrl` 绕过移动端 CORS）**：
  - 支持 `openai`（OpenAI / DeepSeek / OpenRouter 及免密钥本机 Ollama `127.0.0.1` / `localhost`）、`anthropic`（Claude）、`gemini`（Google Gemini，密钥走 `x-goog-api-key` 请求头，不进 URL）。
  - 未填密钥时在抽屉内友好引导「去设置填写」，同时保留「复制给外部 AI」与可选「派发 Agent Deck」出口。
- **抽屉交互保护、延迟退场与原位改卡 / 回流**：
  - 内联磨砂抽屉（`.cw-tutor-drawer`，消息区 `max-height: 36vh`），`×` 收起时保留当前会话历史，提供「直接告诉我」快捷按钮与 `↻` 重置；
  - **延迟退场（`deferredDone`）**：内联抽屉展开期间对当前卡作答时，不立即把卡片抽离 DOM，而是保持在场继续追问直至收起或处理完再完成退场；
  - **一键原位改卡（`replaceCardBlock`）**：正式卡的助手回复提供「替换原卡」按钮，写入前自动剥离 `<!-- cw:... -->` 同时保留原块行首或末行的 `^block-id`（保护 Anki `nid` 与本地 FSRS `noteKey` 不变），实时调用 `st.onReplace` 刷新卡片 DOM 并提供 10 秒撤销；
  - **队列断点回流**：Tutor 队列对话的助手回复保留一键「存草稿」按钮，将提炼卡片写入 `Card Inbox/YYYY-MM-DD.md`；
  - 输入框支持 `Enter` 发送、`Shift+Enter` 换行，自动跳过输入法 `isComposing` 合成键；
  - 在 [`src/focus.js`](../src/focus.js#L38) 捕获阶段放行抽屉内 `Escape`，确保聚焦模式下按 `Escape` 先收起追问抽屉而不是意外退出聚焦。

---

## 五、双排程器 × 移动端等价与降级矩阵

| 特性 / 数据源 | 本地 FSRS（桌面端） | 本地 FSRS（移动端） | AnkiConnect（桌面端） | AnkiConnect（移动端经 Upstash） |
|---|---|---|---|---|
| **前/后间隔与定性跨阶** | 精确（`clean.ivl` / `res.ivlDays`） | 精确 | 精确（`card.interval` / `after.interval`，零额外 RPC） | **优雅降级**：跳过精确跨阶数字暴击 |
| **「重来 → 拾回」** | 精确 | 精确 | 精确 | 精确 |
| **光荣毕业（Burn，>=180d）** | 精确 | 精确 | 精确 | **优雅降级**：`canSuspendCard === false`，隐藏毕业按钮 |
| **老友闪卡边框（>=90d）** | 精确 | 精确 | 精确 | **优雅降级**：回退为 `late === 3`（逾期 >= 30d） |
| **水蛭 `lapses`（Boss 判定）** | 精确 | 精确 | 精确 | 精确（[`src/relay.js`](../src/relay.js#L302-L312) `cw:snap.lapses`） |
| **14 天方阵 & 休整券连签** | 精确（60 天同步窗） | 精确 | 精确 | 精确（`cw:snap.byDay ∪ goalAll ∪ goalHist`） |
| **Wrap-up / 二键 / 音色 / 手势** | 完整支持 | 完整支持 | 完整支持 | 完整支持 |

- **`cw:snap` v1 零膨胀契约**：保持 [`src/relay.js`](../src/relay.js#L312) 的 `{ v: 1, notes, due, new, learn, late, lapses, byDay, subj, subjSig }` 不变。
- **跨端数据边界**：每日步数、14 天方阵、休整券连签、FSRS/Anki 排程均为 100% 全端同步数据；`local.dayPlay` 内的轻委托高光计数仅在本机展示，不引入额外同步协议。

---

## 六、数据模型、模块分层与 ESLint / 架构契约

### 6.1 设置项与本机状态增量
[`src/constants.js`](../src/constants.js#L58-L117) `DEFAULTS` 共 **58 项**（含基础/同步/排程 45 项，以及游戏化 + 双引擎 Tutor **13 项**；P0 8 项 / P1 2 项 / P2 3 项已全部落地）：

| 设置键 | 类型 | 默认值 | 阶段 | 说明 |
|---|---|---|---|---|
| `gamifyEnabled` | `boolean` | `true` | P0 | Play 模式功能总开关（默认开启；关闭时隐藏顶栏入口，子设置折叠隐藏） |
| `fxPack` | `string` | `"marimba"` | P0 | Play 音色包（`"marimba" \| "paper" \| "chime"`） |
| `simpleRating` | `boolean` | `false` | P0 | 二键极简评分（`忘了 1 / 记得 3`，双模式通用） |
| `tutorEngine` | `string` | `"auto"` | P0 | Socratic Tutor 引擎（`"auto" \| "agent-deck" \| "builtin"`，无 `agent-deck` 时自动 `"builtin"`） |
| `tutorProvider` | `string` | `"openai"` | P0 | 内置 Tutor 接口格式（`"openai" \| "anthropic" \| "gemini"`） |
| `tutorBaseUrl` | `string` | `""` | P0 | 可选接口地址（留空用默认；本机 Ollama 等支持免密钥） |
| `tutorModel` | `string` | `""` | P0 | 可选模型名称（留空用各接口推荐默认模型） |
| `tutorApiKey` | `string` | `""` | P0 | API 密钥（仅存插件 `data.json`） |
| `gamifyRestPass` | `boolean` | `true` | P1 | Play 连签休整券 |
| `swipeGesture` | `string` | `"off"` | P1 | 聚焦模式手势滑卡（`"off" \| "mobile" \| "always"`，双模式通用） |
| `gamepadEnabled` | `boolean` | `false` | P2 | 蓝牙小手柄（Gamepad API）轮询开关 |
| `interludeFolder` | `string` | `""` | P2 | 可选本地图库/语录夹页目录（空 = 关闭，严格遵守排除/隐私过滤） |
| `interludeEvery` | `number` | `10` | P2 | 每刷满 N 张插入一次夹页 |

`plugin.local`（[`src/main.js`](../src/main.js#L112-L119)）新增 3 项本机状态：
- `playMode`: `null | boolean`（默认 `null`，即默认进 Play；点击 `✦` 后存 `false` / `true`）
- `walkStyle`: `"standard" | "warmup" | "archaeology" | "minefield"`（默认 `"standard"`）
- `dayPlay`: 仅当 `settings.gamifyEnabled === true` 时更新（即使临时切回 Classic 也静默记账），按业务日滚动保留 7 天：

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

### 6.2 模块分层与 `<= 450` 行预算（全库 37 模块，游戏化与 Tutor 相关模块现状）

| 模块文件 | 层级 | 职责 | 现状行数 |
|---|---|---|---|
| `src/gamify.js` | **L0** | 纯规则：`resolvePlayMode`、`flowTier`、`STAGES` 与 `crossedStage`、`cardFrameClasses`、`canBurnCard`、`planWrapUp`、会话明信片、`computeStreak`、`dailyQuests`、`sortByWalkStyle`、`ghostProgress`、`computeUpcomingDue` | `438` 行 |
| `src/gamify-ui.js` | **L2** | 微光边框 `applyCardFrames`、跨阶扫光、3 态收工明信片、SVG 步道、折叠委托胶囊、起手菜单与 7 天到期山丘图 | `379` 行 |
| `src/audio-fx.js` | **L2** | 独立 Web Audio 合成器 `AudioFX`（3 套参数表音色包 + `rescue`/`milestone`/`quest`/`goal`）与 `fxVol` | `264` 行 |
| `src/fx.js` | **L2** | 视觉粒子 / 彩纸 / 飘字 / 滑入动画，并包装 `AudioFX` 统一导出 `FX` | `301` 行 |
| `src/swipe.js` | **L2** | 聚焦模式手势滑卡（只改 `transform`、长卡滚动保护、防选字） | `115` 行 |
| `src/gamepad.js` | **L2** | P2 蓝牙小手柄（Gamepad API）轮询映射 | `124` 行 |
| `src/interlude.js` | **L2** | P2 本地图库 / 语录夹页渲染 | `83` 行 |
| `src/tutor-llm.js` | **L1** | Tutor 引擎路由、`OpenAI`/`Claude`/`Gemini`/本机 Ollama 请求适配与防剧透/分阶段反事实/`isTutorQueue` 提示词 | `140` 行 |
| `src/tutor-chat.js` | **L2** | 刷卡/队列内联 Socratic Tutor 抽屉、`deferredDone`、断点存草稿与一键原位替换原卡（`replaceCardBlock`） | `319` 行 |
| `src/walk-card.js` | **L2** | `applyCardFrames()`、`simpleRating`、`Burn` 按钮、双引擎「追问」/回看卡 Tutor、延迟退场、`onReplace` 与 `skipFlipOut` | `363` 行 |
| `src/view.js` | **L2** | `✦` 无损热切换、`Wrap-up` 截断、`T` 快捷键、多页签调度与连接 `gamify-ui.js` | `431` 行 |
| `src/triage-view.js` | **L2** | 候诊室待审 / Tutor 队列渲染、原地编辑、Tutor 顶部快捷新增与 `queueTutorItem` 入口 | `409` 行 |
| `src/harvest-view.js` | **L2** | 多源提问收割面板、草稿编辑器与一步直进正式笔记 | `353` 行 |
| `src/settings.js` | **L2** | `simpleRating`、Play/P2 设置分组与 Socratic Tutor 双引擎/BYOK 设置 | `276` 行 |
| `src/i18n.js` | **L0** | 双语增量词条（显式静态映射，不扩 `dynamic` 白名单） | `358` 行 |
| **`src/local-scheduler.js`** | **L1** | **重点红线**：仅在 `answer()` 返回补充 `prevIvl/nextIvl/prevLast`，严禁混入任何游戏化逻辑 | **`410` 行** |
| `src/main.js` | **L3** | `setPlayMode()`、多视图同步与 6 条命令注册（含 `send-to-tutor` / `send-to-inbox`） | `329` 行 |
| 其余核心 / 认知增量模块（20 个） | L0–L2 | `constants` (117)、`utils` (70)、`card-meta` (186)、`card-text` (132)、`delta` (421)、`delta-draft` (67)、`fsrs` (297)、`subjects` (167)、`anki` (345)、`harvest` (239)、`inbox` (299)、`pool` (239)、`relay` (358)、`scheduler` (154)、`tracker` (160)、`vault-edit` (94)、`dom` (118)、`focus` (137)、`sync-panel` (74)、`ui-shared` (121) | 均 `<= 421` 行（全库 37 模块合计 8,887 行） |
| `styles.css` | CSS | 所有 Play 视觉挂载 `.cw-view.cw-play-mode` + 内联 Tutor 抽屉/快捷录入样式，适配深浅色与移动端 | `604` 行 |

### 6.3 构建、Lint 与测试登记清单（必检）
1. **扁平注册**：新模块必须放一级 `src/*.js` 并登记进 [`test/arch.test.mjs`](../test/arch.test.mjs#L8-L34) 的 `LAYERS`；
2. **L0 全局禁用白名单**：把 `"src/gamify.js"` 加入 [`eslint.config.mjs`](../eslint.config.mjs#L82-L90) 的 `no-restricted-globals` 数组；
3. **浏览器全局规范**：使用 `window.navigator?.clipboard`、`window.navigator?.vibrate`、`window.navigator?.getGamepads`，禁止裸写 `navigator`；
4. **安全 DOM**：全部 SVG 与明细 DOM 使用 Obsidian `createSvg()` / `createDiv()` / `createSpan()`，禁止 `innerHTML`；
5. **i18n 零漏键**：通过显式映射表引用静态 key（如 `{ marimba: t("fxPackMarimba"), ... }`），保持 [`test/arch.test.mjs`](../test/arch.test.mjs#L115) `dynamic` 白名单干净；
6. **保留外部兼容门面**：[`src/main.js`](../src/main.js#L137-L141) 的 `anki()`、`pool`、`walkPool()` 门面签名与行为一字不动（供 `nautilus-notify` 与 `vault-flashcard/verify.sh` 调用）。

---

## 七、分阶段实施路线（含晋级信号）与验证清单

| 阶段 | 核心交付 | 晋级 / 止损信号 |
|---|---|---|
| **P0｜双模式骨架 + 手感桌牌最小闭环**（代码已写完并过检查） | `gamifyEnabled` / `fxPack` / `simpleRating`、`✦` 广播无损切换、Classic/Play FX 严格分流、`src/gamify.js`、`src/gamify-ui.js`、3 套音色包、拾回 + 5 档阶位跨阶暴击、Burn 毕业、Wrap-up 收尾、心流光晕、微光边框、会话级收工明信片 | **`npm run check`（87/87）与 `eslint` 已全绿**；待同步实库连续使用 1–2 周调优体感后再决定进 P1 |
| **P1｜步道手账 + 轻委托 + 聚焦手势**（已全部落地） | 统一 `businessDay()` 日界、16px SVG 步道 + 60 天派生休整券、折叠式 `local.dayPlay` 轻委托、水蛭三解法去重、`walkStyle` 起手模式、`src/swipe.js` 聚焦滑卡、可选 `{recap}` 占位符 | **单测与双端验证通过** |
| **P2｜可选独立扩展**（已全部落地） | `src/gamepad.js`（蓝牙手柄 `gamepadEnabled`）、Local FSRS 幽灵 3 格点灯（`ghostProgress`）、`src/interlude.js` 本地图库/语录夹页（`interludeFolder` / `interludeEvery`）与未来 7 天到期山丘图（`computeUpcomingDue`） | 保持单文件 `<= 450` 行（37 模块）与 `npm run check`（125/125，18 套件）、`oxlint` 0 告警（60 文件）全绿 |

- 补充交付（已全部落地）：**刷卡/回看/队列全域双引擎 Socratic Tutor**（`src/tutor-llm.js` + `src/tutor-chat.js`），支持揭开前防剧透追问、揭开后按掌握阶段递进到边界与反事实推演、队列独立 `isTutorQueue` 提示分支与原出处 `metaSrc` 保留、抽屉展开期 `deferredDone` 延迟退场、一键保留 `^block-id` 原位替换原卡（`replaceCardBlock` + 10 秒撤销）、以及 `send-to-tutor` / 顶部快捷新增 / 卡片菜单入队等随时捕获入口；未装 `agent-deck` 自动走内置 BYOK 抽屉，已装 `agent-deck` 支持 `auto` / `agent-deck` / `builtin`。

### 自动化与实库验证清单
1. **单测（`node --test`）**：
   - 新增 `test/gamify.test.mjs`：覆盖 `flow` 在 `ease === 1` 不清零且超时减半、`STAGES` 与 `crossedStage`（含升至 `发芽` 不触发大暴击）、`computeStreak` 60 天正序（含 5 天攒 1 券/上限 2/保活日不耗券/漏刷耗券）、`dailyQuests` 能力过滤与确定性、`sortByWalkStyle` 保全无丢卡、`wrapUpPlan` 保留全部 `again` + 最多 2 张普通卡、`leechIds` 去重。
   - 补强 [`test/tracker.test.mjs`](../test/tracker.test.mjs)：补充模拟 `nautilus-spiral` `dayCutoff: 4` 下凌晨 03:30 刷卡时 `goalTick()` 与 `businessDay()` 一致性测试。
2. **全量检查**：`npm run check`（`eslint` + `test` + `build` + `node --check main.js`）全绿。
3. **热重载与真库实测**：`npm run build:sync` 后执行 `obsidian vault=<vault> dev:errors` 零报错；验证：
   - `gamifyEnabled = false` 零按钮/零 `dayPlay` 写入；
   - 运行中 `✦` 无损切换 Classic ↔ Play（双分屏视图同步、保留队列与已揭开卡片）；
   - `Burn` 毕业与 10s 撤销计数回滚；
   - 手机模拟器（`MOBILE = true`）下 Anki 快照 `late === 3` 老友边框降级与聚焦滑卡滚动保护；
   - 系统 `prefers-reduced-motion: reduce` 动效降级。

---

## 八、长期非目标
- 不做 XP、等级头衔、排行榜或社交对比；
- 不做断签归零惩罚、连击清零、体力值扣血或倒计时催促；
- 不外接网络音画资源（音效与游戏化图形保持本地合成）；
- 不扩充 `cw:snap` v1 协议字段，不向 Markdown 笔记正文回写任何游戏化元数据。

---

## 九、迭代审计记录（v1 → v3.2）

### 第 1 轮（v1 → v2｜对照实际源码实现的 9 处精确修正）
1. **ESLint 全局与 DOM 安全补齐**：[`eslint.config.mjs`](../eslint.config.mjs#L3-L40) 未放行裸 `navigator` 且禁止 `innerHTML`；统一规定 `window.navigator?.…`、SVG 走 `createSvg()`、`src/gamify.js` 进 L0 `no-restricted-globals`。
2. **日界范围精确化**：将 `tracker.goalDone()` / `goalTick()` / `view.js` 14 天方阵对齐至 `tracker.businessDay()`；保留 `relay.js` `dayStartMs()` 不动，并注明 Anki 自身 `getNumCardsReviewedByDay` 日界边界。
3. **`computeStreak` 60 天正序与 L0 零依赖**：L0 禁用 `moment`，改为纯 ISO 日历算术；显式按升序枚举 60 天窗口；同时将 `0 < count < goal` 定义为保活日，兼容 [`src/view.js`](../src/view.js#L109) 现有逻辑。
4. **修复 `onGoalMet` 触发时机假设**：[`src/walk-card.js`](../src/walk-card.js#L94) 在 `reveal()` 调 `tick(st, "look")` 使 `onGoalMet` 在揭开时触发而非作答时；补充 `lastGoalFxAt` 1500ms 去重窗。
5. **明确卡片微光边框 3 个刷新时机与 `lastLate` 缓存**：补齐初始渲染、异步 `refill()` 完成、以及 `setPlayMode()` 切换时重算，并缓存 `notes?.late`。
6. **水蛭三解法当日幂等去重**：增加 `dayPlay.leechIds`，修复「Copy for Tutor」重复点击刷次数，并覆盖 `showWalkCardMenu` 与异步剪贴板失败分支。
7. **明确 `Burn` 非破坏性语义**：绑定 `canSuspendCard && interval >= 180` 调 `suspendCard()` 而非 `uncard()`，同步触发 `snapSoon()`，撤销时回扣 `burned`。
8. **语言无关 `typeTag` 与 `minefield` 零 N+1 RPC**：[`src/pool.js`](../src/pool.js#L152) 增补 `typeTag`；`minefield` 严禁逐卡 `cardsInfo`，仅用内存状态或按需缓存单次 `findNotes`。
9. **`Wrap-up` DOM 截断、`swipe.js` 防冲突与多视图同步**：明确 `Wrap-up` 同时处理 DOM 与 `walkQueue`；`swipe.js` 只改 `transform`（不碰 `marginTop`）并传 `skipFlipOut: true` 与 `120ms` 延迟；`setPlayMode()` 广播全部视图。

### 第 2 轮（v2 → v3｜面向长期维护与 Obsidian 插件生态的 7 项收敛）
1. **砍掉 `gamify-state.json` 与 `src/gamify-store.js`**：P0/P1 全程零新增磁盘文件，用 `local.dayPlay`（7 天滚动，`< 3 KB`）替代，消除跨端 JSON 合并与 I/O 复杂度。
2. **配置面极简瘦身**：砍掉 `gamifyDefault` 与 `gamifyQuests`，新增 `DEFAULTS` 仅 5 项；设置页未开启 `gamifyEnabled` 时隐藏子项。
3. **音色包精简为 3 套参数表驱动**：保留 `marimba` / `paper` / `chime`（砍掉 `lofi`），避免 [`src/fx.js`](../src/fx.js) 代码膨胀。
4. **合并「定性 5 档阶位」与「跨阶暴击」**：且升至 1 阶 `发芽` 不播金光暴击，防新卡高频审美疲劳。
5. **确立窄侧栏硬像素预算**：`.cw-top` 净增 `<= +18px`、顶栏 `<= 5` 按钮、委托默认折叠 `0px` 占位，适配 280px 侧栏与移动端。
6. **i18n 静态映射表**：避免扩张 [`test/arch.test.mjs`](../test/arch.test.mjs#L115) 动态键白名单。
7. **市面机制分级落地与门面保护**：把 `Wrap-up` / `Burn` / `simpleRating` 吸收进 P0，蓝牙手柄 / 幽灵点灯 / 图库夹页 / 7 天山丘后置 P2，并显式保护 [`src/main.js`](../src/main.js#L137-L141) 外部兼容门面。

### 第 3 轮（v3 → v3.1｜独立产品边界、默认 Play 与内置 Socratic Tutor）
1. **剥离旧的 `Zero-LLM` 与 Agent Deck 红线捆绑**：明确 Card Walk 是独立插件，与 Agent Deck 只有可选的数据与派发互通，不继承其约束。
2. **默认打开游戏化（`gamifyEnabled: true`，`local.playMode !== false`）**：开箱默认进 Play，顶栏 `✦` 随时无损切回 Classic 并独立记忆在本机。
3. **新增刷卡一键双引擎 Socratic Tutor（§4.13）**：`src/tutor-llm.js`（L1，136 行）+ `src/tutor-chat.js`（L2，202 行），揭开前后均可直接追问（快捷键 `T`），未装 `agent-deck` 自动走内置 BYOK 抽屉，已装 `agent-deck` 支持 `auto` / `agent-deck` / `builtin` 自选。
4. **已修复**：[`src/utils.js`](../src/utils.js#L3-L9) 的 `withTimeout()` 已在 settle 时 `clearTimeout` 清理定时器，消除 `test/tutor-llm.test.mjs` 的 45s 拖尾。

### 第 4 轮（v3.1 → v3.2｜2026-12-09 掌握阶段追问与 Tutor 原位改卡闭环）
1. **掌握阶段递进与队列分支（`src/tutor-llm.js`）**：揭开后提示词从直觉与最小对比递进到边界条件与反事实推演；新增 `isTutorQueue` 独立提示分支并传递原始 `metaSrc` 路径。
2. **随时捕获与延迟退场（`src/main.js` / `src/triage-view.js` / `src/walk-card.js`）**：补齐 `send-to-tutor` 命令、Tutor 顶部快捷新增（自动展开内联抽屉）、刷卡菜单/水蛭条/回看（`prev`）卡「加入 Tutor 队列」与追问入口，以及抽屉打开时作答 `deferredDone` 延迟退场。
3. **保留 `^block-id` 原位改卡（`src/inbox.js` / `src/tutor-chat.js`）**：正式卡回复新增一键 `replaceCardBlock`（「替换原卡」），剥离 `<!-- cw:... -->` 同时保留行首/末行 `^block-id` 保护 `nid` / `noteKey`，实时刷新 DOM（`st.onReplace`）并支持 10 秒撤销。
4. **规格基线同步与脱敏**：补齐 P2 设置 3 项（`DEFAULTS` 合计 58 项）、拆出 `src/audio-fx.js` 后的 37 模块真实行数与 `125/125` 单测基线，并将 §7 真库命令中的个人库名脱敏为 `vault=<vault>`。
