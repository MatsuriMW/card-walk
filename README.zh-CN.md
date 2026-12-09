# Card Walk（刷卡）

[English](./README.md) · **简体中文**

在 Obsidian 侧栏一张张温和复习笔记里的 `#card` 卡片与 `==挖空==`：先看问题，揭开后按「重来 / 困难 / 良好 / 简单」作答。默认自带独立 **FSRS-6 / FSRS-5** 排程（不装 Anki、手机电脑都能直接离线刷）；也可随时切回 **AnkiConnect** 模式并配合可选的 **Upstash Redis** 实现手机实时进电脑 Anki。内置 **Play / Classic 双模式游戏化**、**Socratic Tutor 追问** 与 **Cognitive Delta 提问收割 / 候诊室工作流**。

![手机上的刷卡面板：顶上的同步状态写着电脑在线、Anki 开着；最近每次作答都有「已记 → 中转 → Anki」三格；下面是要刷的卡。](https://raw.githubusercontent.com/MatsuriMW/card-walk/main/docs/screenshot-zh.png)

界面随 Obsidian 语言自动切换（`简体中文` / `English`），详细设计与规范见 [DESIGN.md](./DESIGN.md) 与 [docs/cognitive-delta-spec.md](./docs/cognitive-delta-spec.md)。

**目录**

- [双模式排程：本地 FSRS 与 AnkiConnect](#双模式排程本地-fsrs-与-ankiconnect)
- [刷卡、展开与快捷键](#刷卡展开与快捷键)
- [Play 模式游戏化](#play-模式游戏化)
- [内置 Socratic Tutor 追问](#内置-socratic-tutor-追问)
- [Cognitive Delta：提问收割与候诊室](#cognitive-delta提问收割与候诊室)
- [手机和电脑之间的同步](#手机和电脑之间的同步)
- [命令、依赖与网络](#命令依赖与网络)
- [安装与本地开发](#安装与本地开发)
- [反馈与协议](#反馈与协议)

## 双模式排程：本地 FSRS 与 AnkiConnect

在设置里可随时切换两种排程后端，抽卡权重、水蛭提醒与 14 天复习热力图完全一致：

- **本地 FSRS（默认推荐）**：零外部依赖的 FSRS-6（21 权重）与 FSRS-5（19 权重）算法，精确对齐 Anki 26.9.4 / `fsrs-rs v6.6.2`。
  - 支持换日线整数 `dayDiff`、遗忘上限、负载均衡 Fuzz、Easy Days、可选掩埋同卡姐妹项、以及按学科覆盖 FSRS 权重。
  - 状态存在插件目录 `fsrs-state.json`，多端随库同步后自动按 LWW + 取最大 `byDay` + `revlog` 并集无损合并。
  - 支持从 Anki 精确导入卡片记忆状态（`prop:due=0` / 二分锚点 + SM-2 反算）以及导出标准 `revlog.csv` 喂给 `fsrs-optimizer`。
- **AnkiConnect 模式（可选）**：连接电脑端 [AnkiConnect](https://ankiweb.net/shared/info/2055492159)，通过 [Flashcards](https://github.com/reuseman/flashcards-obsidian) 写入 `flashcards` 属性的块 ID 映射回写进度、真实复习耗时（`/api/v1` + v6 回退）与水蛭次数。

## 刷卡、展开与快捷键

- **卡片与挖空**：带 `#card`（或 `#card-reverse` 正反双卡）的列表项第一行为题面、子项为答案；`==…==`、`{{c1::…}}`、`{1:…}` 每次只把当前卡片对应的目标空遮成 `［⋯］`，按完整 Markdown 渲染并显示上方母块面包屑。
- **展开母块上下文**：点面包屑里任意一层母块，展开该子树（包含同级兄弟内容）对照理解，当前卡高亮且未揭开前答案仍保持遮盖；点「收起」退回单卡。
- **往回看与抽卡**：按 ↶（或在第一张按 ↑）只读回看刚答过的卡；抽卡按逾期阶位、新增时间、页面双链、学科加成与 `#ct/*` 卡型加权计算，当日抽牌顺序稳定（↻ 换一批）。支持 `7 天 / 1 个月 / 全部`、按学科与独立「语言」分类筛选、以及休眠学科 `pausedSubjects`（跳过「全部」队列但保留单独芯片）。设学科时点「推荐」可按双链和目录自动提名，装了 `second-brain-local` 时还能复用本机向量做语义归类。
- **每日目标与计时**：首次揭开或作答记入进度条与近 14 天热力图，单卡有效作答上限 60 秒（按 `⏸` 暂停），可选将本轮耗时与张数写回今日日记（`DONE HH:MM-HH:MM …`）。
- **不再作为卡片**：右键移除 `#card` 或挖空标记并保留原文（可撤销；Anki 模式下仅选择性暂停该卡原本未暂停的子卡）。
- **快捷键与手柄**：`Space` 揭开 · `1–4` 评分（也可选二键极简评分）· `↑`/`↓` 切卡 · `⌥⌘→` 聚焦单卡 / `⌥⌘←` 或 `Esc` 退出 · `⌘` 点击打开原文定位 · `T` 唤起 Socratic Tutor · 可选蓝牙手柄（`A` 揭开/良好 · `B` 重来 · `X` 困难 · `Y` 简单 · 十字键导航）。

## Play 模式游戏化

- 顶栏 `✦` 按钮按设备独立记忆，可无损切换 **Play** 与 **Classic** 模式。
- Play 模式提供不因「重来」苛刻清零的诚实心流光晕、3 套 Web Audio 合成音色包、火花粒子、5 档记忆阶位与跨阶暴击、错卡 `重来 → 拾回` 追击、非破坏性 `Burn` 毕业动效，以及收工时的 `Wrap-up` 明信片。

## 内置 Socratic Tutor 追问

- 每张卡揭开前后都可按 `T` 或点 **Tutor** 原地追问概念边界与直觉误区（未揭开前自动严禁剧透答案）。
- 支持双引擎：
  - **内置 BYOK 抽屉**：经 Obsidian `requestUrl` 直连 OpenAI 兼容接口、本机免 Key Ollama、Anthropic Claude 或 Google Gemini。
  - **Agent Deck 委派**：桌面端检测到 [Agent Deck](https://github.com/MatsuriMW/obsidian-agent-deck) 时可直接派发到后台 Agent；未配 Key 或离线时降级为复制结构化 Prompt。
- 对话中点击「存为候诊室草稿」，直接把本次卡壳断点落回待审草稿。

## Cognitive Delta：提问收割与候诊室

在设置里启用**候诊室目录**（例如 `Card Inbox/`，与主卡池和 Anki 彻底隔离、自动跳过 `_*.md`）后，即可从日常 AI 协作里低噪回收知识卡：

- **多端收割源（`1d / 3d / 7d`）**：
  - **桌面端**：优先调用 [Agent Deck](https://github.com/MatsuriMW/obsidian-agent-deck) 的 `api.getRecentQuestions()`（`/btw` 旁问享 `+15` 提权与专属名额预留，保留多行结构并带可跳转的 `主任务：…` 链接），叠加本库日记提问与 Dream 记忆。
  - **移动端 / 离线兜底**：未加载 `agent-deck` 时自动读取其脱敏且带 `private: true` 标记的 `Agent Deck/记忆/_btw-feed.md` 同步文件，并对齐两端去重 `key`（桌面「放过」过的问题手机不会再重复推）。
- **任务与工程细节剥离**：自动剔除贴文章看稿、链结总结、多行引用正文、代码文件名/标识符/hook 报错排查与单项目状态盘点；对混合句（如「防饥饿是什么意思？另外界面太丑了，优化一下」）自动剥离任务从句，只留下核心认知提问。若遇 Claude Code 仅在 `history.jsonl` 留下一行提问而未落盘回答的 `/btw`，界面会给出诚实提示。
- **候诊室分流**：内联草稿编辑器支持切换「问答 / 挖空」、选择 `#ct/term | #ct/contrast | #ct/correction | #ct/check`（写入在 `#card` 之前）、设冷静期或用 AI 辅助改写；支持一键「收进」今日日记（无损剥离 `<!-- cw:... -->` 注释并保留 `^block-id`）、「放过」（记入私有 `_dismissed.md`）、「延后 1 天」（14 天「放凉了」折叠预览）与「转 Tutor」；所有操作均支持撤销。
- **水蛭卡回炉**：遗忘次数达到阈值时提示一键派发 Tutor、复制 Prompt、暂休单卡或退卡。

## 手机和电脑之间的同步

- **本地 FSRS 模式**：`fsrs-state.json` 随你的库（iCloud / Obsidian Sync / Git 等）跨端同步，打开自动合并，不丢失任意一端进度。
- **AnkiConnect 模式（Upstash Redis 中继）**：
  1. 手机作答 → 当场写入自建 Redis → 电脑端按手机活跃度轮询（活跃每 5 秒、空闲 30–60 秒）写回 Anki → 顶部三格进度条实时更新（**已记 → 中转 → Anki**）。
  2. 手机离线时先存本机并走原子 `HSETNX` 防并发覆写，联网后自动补传不重答；另一端新进度到达后旧卡当场变灰拦截防重刷。
  3. 上传内容仅含卡号、评分、时间、设备名与进度快照，**卡片正文永不出库**。
  4. **开启步骤**：在 [console.upstash.com](https://console.upstash.com) 建库，复制 REST URL 和读写 Token 填入「设置 → 手机同步」，点「测试连接」即可。

## 命令、依赖与网络

- **常用命令**：`打开刷卡` · `立即保存 / 同步` · `切换 Play / Classic 模式` · `扫描近期提问并制卡`
- **依赖要求**：Obsidian **1.5.0+**（桌面端 / 移动端通用）。默认本地 FSRS 模式**无需任何外部软件**；仅 Anki 模式需要 Anki + AnkiConnect + Flashcards 插件，Anki 手机同步需要自建 Upstash Redis，提问增强推荐配合 [Agent Deck](https://github.com/MatsuriMW/obsidian-agent-deck)。
- **网络与隐私**：零遥测。插件仅按你的显式配置请求本机 AnkiConnect（默认 `http://127.0.0.1:8765`）、你自己填的 Upstash Redis REST 地址，或你配置的 BYOK 模型 / 本机 Ollama 接口。

## 安装与本地开发

在 Obsidian「设置 → 第三方插件」搜索 **Card Walk**，使用 BRAT（`MatsuriMW/card-walk`），或从 [Releases](https://github.com/MatsuriMW/card-walk/releases) 下载 `main.js`、`manifest.json`、`styles.css` 放进 `<你的库>/.obsidian/plugins/card-walk/`。

```bash
npm install
npm run check        # eslint + node:test（120 项单测）+ esbuild + node --check
npm run build:sync   # 构建并热重载进本机主库
```

## 反馈与协议

欢迎通过 Twitter [@Matsurimywaifu](https://x.com/Matsurimywaifu) 或 [GitHub Issues](https://github.com/MatsuriMW/card-walk/issues) 交流反馈。

[MIT](./LICENSE)
