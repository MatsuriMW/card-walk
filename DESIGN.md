# Card Walk（刷卡）设计文档

Obsidian 侧栏刷卡与温和认知维护台，按社区公开插件标准设计：零 Node / Electron 依赖、中英双语（`zh` / `en`）、个人配置默认留空、`Provider-agnostic`、`Zero-LLM`、`Markdown-first`。

## 核心能力

- **抽卡与 Anki 排程**：扫描库内 `#card` 卡片与 `==挖空==` 列表块（读取 Flashcards 插件写在 frontmatter `flashcards` 中的「块 ID → `nid`」），在侧栏按「重来 / 困难 / 良好 / 简单」作答并经 AnkiConnect 写回真实复习耗时。
- **可选手机实时同步**：直连用户自建的 Upstash Redis REST `/pipeline`（零自建后端），手机端可看卡作答并在电脑在线后自动补进 Anki；未填同步配置时电脑端照常使用。
- **可选语义归学科**：按双链与目录规则归类；若安装 `second-brain-local` 则可复用其 `embedCached` 做兜底语义归类。
- **认知增量闭环（Cognitive Delta v1）**：支持 `#ct/*` 卡型分层加权、候诊室「待审」审批、`Tutor` 队列、水蛭卡 `lapses` 提醒与选择性暂停（完整规格见 [docs/cognitive-delta-spec.md](./docs/cognitive-delta-spec.md)）。

## 分层架构（`src/*.js`）

- **L0 纯逻辑**（零 `obsidian` / `@codemirror/*` / DOM 依赖）：`constants.js`、`utils.js`、`card-meta.js`、`card-text.js`、`i18n.js`、`subjects.js`。
- **L1 服务层**：`anki.js`、`inbox.js`、`pool.js`、`tracker.js`、`relay.js`。
- **L2 视图与交互**：`fx.js`、`dom.js`、`focus.js`、`sync-panel.js`、`triage-view.js`、`view.js`、`settings.js`。
- **L3 入口**：`main.js`。
- **硬约束**：`test/arch.test.mjs` 强制所有模块声明于 `LAYERS`、严格无环、单文件 `<= 450` 行、双语键完全对称且无未使用键。

## Upstash 实时同步协议

仅上传卡号、作答等级、时间戳、设备名与 Anki 进度快照（卡号集合），**绝不上传卡片正文**。

| 键（前缀 `cw:`） | 类型 | 写入方 | 用途 |
|---|---|---|---|
| `cw:hb` | hash (`devId -> JSON`) | 各端 | 设备心跳（`{ name, kind, at, anki }`） |
| `cw:snap` / `cw:snapv` | string | 电脑端 | Anki 到期/新卡/学习中/水蛭 `lapses`/每日复习快照及版本号 |
| `cw:ans` | hash (`ansId -> JSON`) | 手机建 / 电脑改 | 作答状态队列 `{ cid, ease, at, dev, state, ivl, err, doneAt }` |
| `cw:goal` | hash (`devId -> JSON`) | 各端 | 各设备每日刷卡计数 |

- **状态流转**：`queued` → `applying` → `applied` / `rejected`。
- **核心不变量**：手机重发使用 `HSETNX`，绝不覆写电脑已标 `applied` 的记录；超过 5 分钟滞留在 `applying` 的条目通过 `getReviewsOfCards` 对账后补写或确认；同一张卡按作答时间顺序回放；`applied` / `rejected` 保留 7 天后清理。

## 轮询节奏与状态可见性

- **手机端**：前台打开面板每 5 秒轮询；作答立即上传，断网暂存 `localStorage`（不写库）待联网自动补传。
- **电脑端**：按手机心跳活跃度自适应 5s / 30s / 60s 轮询（Web Worker 驱动防止后台定时节流）；Anki 变更 2 秒后触发快照增量检查，另每 10 分钟对账，版本号一致时不重复下载。
- **顶部状态条**：三态圆点（绿正常 / 黄排队或离线 / 红异常）+ 展开可见设备在线情况与每条作答三步胶囊（**已记 → 中转 → Anki**）。

## 认知增量工作流（V1a++ & V1b & V2 核心已落地）

- **目录与标签契约**：`inboxFolder`（默认空，关闭该功能）与主卡池/Anki/快照彻底隔离，跳过 `_*.md`；支持 4 类 `#ct/*` 标签（问答卡中置于 `#card` 之前）及单行 `<!-- cw:src=...;cool=...;seen=...;reason=...;key=... -->` 元数据，收进正式笔记时整段剥离（保留前后 `^block-id`）。
- **候诊室「待审」与 `Tutor` 队列**：展示顶格块摘要与原出处跳转（库内块号优先、会话 ID 复制剪贴板），提供「收进 / 放过 / 转 Tutor / 延后 1 天」与 14 天折叠「放凉了」，双文件校验且不静默新建缺失日记；两页签均禁用聚焦与刷卡快捷键，不计入当日目标与计时。
- **温和退场、水蛭回炉与学科休眠**：揭开后提供 `uncard()`（仅对原未暂停卡片调 Anki `suspend`，撤销仅恢复该批 ID）；`cardsInfo.lapses >= leechThreshold`（含手机端 via `cw:snap.lapses`）提示「复制给 Tutor / 派发 Tutor（探测 `agent-deck.api.delegate`，失败退回剪贴板）/ 先暂停单卡 / 不再制卡」；`pausedSubjects` 跳过「全部」队列但保留芯片可单独查看；桌面端每 10 分钟采样 `added:14` 估算稳态趋势。
- **后续演进（V3）**：脱离个人库的公开社区模板与温和认知体检。
