var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.js
var main_exports = {};
__export(main_exports, {
  default: () => CardWalk
});
module.exports = __toCommonJS(main_exports);
var obsidian = __toESM(require("obsidian"), 1);
var import_obsidian13 = require("obsidian");

// src/constants.js
var VIEW = "card-walk";
var SB_ID = "second-brain-local";
var WALK_RANGES = [
  ["7d", "r7", 7],
  ["30d", "r30", 30],
  ["all", "rAll", 0]
];
var RELAY_KEYS = {
  hb: "cw:hb",
  snap: "cw:snap",
  snapv: "cw:snapv",
  ans: "cw:ans",
  goal: "cw:goal"
};
var ANKI_LIVE = "-is:suspended -is:buried";
var CARD_MAX_MS = 60 * 1e3;
var PHONE_ACTIVE_MS = 3 * 60 * 1e3;
var ONLINE_MS = 150 * 1e3;
var POOL_TTL_MS = 10 * 60 * 1e3;
var DUE_TTL_MS = 2 * 60 * 1e3;
var PACING_TTL_MS = 10 * 60 * 1e3;
var FSRS_SAVE_DEBOUNCE_MS = 1500;
var FSRS_REVLOG_CAP = 5e4;
var FSRS_STATE_FILE = "fsrs-state.json";
var FSRS_REVLOG_FILE = "fsrs-revlog.csv";
var INBOX_STALE_DAYS = 14;
var INBOX_BADGE_CAP = 10;
var REVIEW_DAYS_TTL_MS = 5 * 60 * 1e3;
var SESSION_IDLE_MS = 3 * 60 * 1e3;
var SESSION_MERGE_MS = 10 * 60 * 1e3;
var SYNC_DEBOUNCE_MS = 3 * 60 * 1e3;
var CLAIM_STALE_MS = 5 * 60 * 1e3;
var ANSWER_TTL_MS = 7 * 864e5;
var MINE_TTL_MS = 3 * 864e5;
var RECENT_HALF_LIFE_MS = 90 * 864e5;
var SNAP_SOON_MS = 2e3;
var ANKI_TIMEOUT_MS = 4e3;
var ANKI_SYNC_TIMEOUT_MS = 120 * 1e3;
var RELAY_TIMEOUT_MS = 12e3;
var GLIDE_MS = 260;
var GLIDE_EASE = "cubic-bezier(.2,.8,.2,1)";
var LIVE_SEL = ".cw-walk:not(.is-leaving):not(.is-exiting)";
var DEFAULTS = {
  journalFolder: "",
  excludeFolders: "",
  privateLinks: "",
  reviewCount: 5,
  reviewGoal: 20,
  recentBoost: 1,
  dueBoost: 1,
  subjectBoost: {},
  boostLinks: "",
  linkBoost: 3,
  subjects: "",
  langPattern: "",
  langExcept: "",
  langGuess: false,
  knowledgeFolders: "",
  ankiReview: true,
  ankiUrl: "http://127.0.0.1:8765",
  durationCheck: false,
  ankiAutoSync: false,
  reviewLog: false,
  reviewLogTemplate: "",
  fxSound: true,
  fxAnim: true,
  fxVolume: 55,
  autoOpen: false,
  relayUrl: "",
  relayToken: "",
  cardTypes: "",
  typeBoost: {},
  inboxFolder: "",
  inboxPromoteTarget: "",
  inboxInsertBefore: "",
  leechThreshold: 4,
  pausedSubjects: [],
  schedulerMode: "anki",
  fsrsRetention: 0.9,
  fsrsMaxInterval: 36500,
  fsrsLearnSteps: "1m, 10m",
  fsrsRelearnSteps: "10m",
  fsrsWeights: "",
  fsrsSubjectWeights: "",
  fsrsEasyDays: "",
  fsrsBurySiblings: false,
  fsrsFuzz: true
};

// src/i18n.js
var STR = {
  zh: {
    viewTitle: "刷卡",
    open: "打开刷卡",
    syncNow: "立刻同步",
    head: "🃏 刷卡 · {date}",
    focusTip: "聚焦：只看一张（⌥⌘→ 进，⌥⌘← 或 Esc 出）",
    againTip: "重新抽",
    noFocus: "没有可以聚焦的卡片",
    backTip: "往回看答过的卡，可以一直往回（在最上面一张按 ↑ 也行）",
    noPrev: "没有更早答过的卡了",
    prevTag: " · ↶ 倒数第 {n} 张",
    crumbTip: "点一下展开到这一层，⌘ 点打开原文",
    fold: "收起",
    ctxStale: "原文改过了，展开不了：点 ↻ 重新抽",
    pauseTip: "暂停计时：这一轮先记进日记，回来另起一行",
    resumeTip: "继续计时",
    goal: "今天 {done} / {goal} 张",
    goalMet: "✓ 今天 {done} / {goal} 张",
    dayTip: "{d} · {n} 张",
    streak: "连续 {n} 天",
    streak0: "今天开个头",
    left: "这一批还剩 {n} 张",
    finishMet: "今天的 {goal} 张刷完了",
    finish: "这一批刷完了",
    finishMetHint: "可以收工了。点「重来」的卡 Anki 会在之后再排给你",
    finishHint: "符合当前范围的卡抽完了，换个范围或类别试试",
    more10: "再来 10 张",
    walk: "🎲 随机漫步",
    counts: "卡片 {c} · 挖空 {z}",
    dueN: " · 今天到期 {n}",
    tabMain: "知识",
    tabLang: "语言",
    tabInbox: "待审",
    tabTutor: "Tutor",
    all: "全部",
    other: "其他",
    r7: "7 天",
    r30: "1 个月",
    rAll: "全部",
    emptyDue: "这个范围里今天没有到期的卡或新卡了，换个范围试试",
    emptyAll: "没有可抽的卡片或挖空",
    emptyRange: "最近 {n} 天没有新增的卡片或挖空",
    emptyLang: "没有语言类的卡片或挖空",
    emptySubj: "「{s}」下没有卡片或挖空",
    emptyType: "这个卡型下没有卡片或挖空",
    kCard: "🃏 卡片",
    kCloze: "✂️ 挖空",
    again: " · 🔁 再想一次",
    reveal: "👁 揭开",
    uncardCard: "不再作为卡片（去掉 #card）",
    uncardCloze: "不再作为卡片（去掉挖空）",
    uncardShort: "不再制卡",
    openSrc: "打开原文",
    leechMsg: "已忘 {n} 次",
    copyTutor: "复制给 Tutor",
    dispatchTutor: "派发 Tutor",
    suspendOne: "先暂停",
    suspendedOne: "已暂停这张卡 ",
    buryCard: "今天先搁置",
    buriedOne: "今天已搁置 ",
    localModeStatus: "本地 FSRS 排程 · 无需 Anki",
    localSaved: "已保存本地 FSRS 进度",
    tutorDispatched: "已派发到 Agent Deck",
    tutorDispatchFallback: "派发失败，已改复制到剪贴板：{e}",
    tutorCopied: "已复制给 socratic-tutor",
    tutorCopyFail: "复制失败：{e}",
    tutorManual: "手动触发复核",
    tutorLabel: "Tutor 追问",
    tutorPrompt: "请用 socratic-tutor 模式对我做 2～3 轮针对性追问，不要直接讲解或剧透挖空答案：\n- 主题/卡型：{typeOrTutor}\n- 路径：{contextOrSrc}\n- 内容：\n{text}\n- 触发：{reason}\n先让我用自己的话解释机制或边界；只在暴露答错或卡壳断点时给 1 张改写草稿或建议删卡。",
    pacingHint: "近 14 天新增 {c} 张，按当前日目标 {g} 张预计很快排满",
    inboxEmpty: "候诊室是空的",
    draftStats: "含 {c} 张卡 · {b} 个空",
    noLinkTag: "无双链关联",
    promote: "收进",
    dismiss: "放过",
    toTutor: "转 Tutor",
    defer1d: "延后 1 天",
    keepPlain: "保留纯文字",
    promotedTo: "已收进「{p}」 ",
    noTarget: "找不到目标笔记「{p}」（未自动新建）",
    dupTarget: "目标笔记「{p}」里已有相同内容",
    dismissedMsg: "已放过这条草稿 ",
    dismissedManyMsg: "已放过 {n} 条过期草稿 ",
    movedTutorMsg: "已移到 Tutor 队列 ",
    keptPlainMsg: "已保留纯文字 ",
    deferredTo: "已延后到 {d}",
    coolingH: "冷静中 ({n})",
    coolUntil: "冷静至 {d}",
    staleH: "放凉了 ({n})",
    dismissAllStale: "全部放过",
    srcCopied: "已复制会话出处：{s}",
    srcMissing: "找不到出处笔记：{s}",
    srcFallback: "没找到原文块号，已打开笔记",
    tutorEmpty: "Tutor 队列是空的",
    tutorDone: "完成",
    tutorDoneMsg: "已标记完成 ",
    notInAnki: "没同步到 Anki",
    noAnkiCard: "Anki 里没这张卡",
    ankiDown: "Anki 没开 ",
    retry: "重试",
    suspended: "已暂停",
    buried: "已搁置",
    isNew: "新卡",
    dueToday: "今天到期",
    learning: "学习中",
    inDays: "{n} 天后",
    interval: "间隔 {n} 天",
    noSnap: "还没收到电脑上的 Anki 进度",
    noRelay: "没开同步，手机上只能看，不能作答",
    answeredHere: "✓ 这台设备上答过了",
    answeredOn: "已在 {dev} 上答过",
    queuedPhone: "{dev} 上答过了，等着补进 Anki",
    notDue: "还没到期",
    changedElsewhere: "进度刚更新：已经在别处答过",
    ease1: "重来",
    ease2: "困难",
    ease3: "良好",
    ease4: "简单",
    nextDays: "✓ {n} 天后",
    soon: "✓ 一会儿再来",
    savedUp: "✓ 已到中转站 · 电脑会写进 Anki",
    savedLocal: "✓ 存在本机 · 联网后上传",
    durWarn: " · ⚠️ 用时没记进 Anki",
    notRecorded: "没记进 Anki：{e}",
    rejected: "Anki 没接受这次作答",
    goalDone: "今天的 {goal} 张刷完了 🎉",
    noMark: "这一块里没找到 #card 或挖空标记",
    changed: "原文已经改过了，没动。刷新一下再试",
    uncarded: "「{f}」这一块已不再是卡片 ",
    undo: "撤销",
    undone: "已撤销",
    cantUndo: "原文又改过了，没法撤销",
    logFail: "复习计时没记进日记：{e}",
    logTpl: "DONE {start}-{end} 复习卡片 {n} 张（{detail}）",
    logAns: "作答 {n}",
    logAgain: "重来 {n}",
    logLook: "只看 {n}",
    ankiSyncFail: "Anki 同步没成功：{e}。复习记录已经在本机 Anki 里了，下次同步会带上",
    justNow: "刚刚",
    sAgo: "{n} 秒前",
    mAgo: "{n} 分钟前",
    hAgo: "{n} 小时前",
    dAgo: "{n} 天前",
    offD: "手机同步没开 · 设置里填上 Upstash 就能在手机上刷",
    offM: "没开同步 · 在设置里填上和电脑一样的 Upstash 地址和 token 才能作答",
    err: "连不上中转站：{e}",
    errLocal: " · {n} 张存在本机，联网后自动传",
    connecting: "正在连中转站…",
    dPhone: "📱 {dev} {ago}在刷",
    dFromPhone: "今天从手机补进 Anki {n} 张",
    dIdle: "中转站正常 · 进度 {ago}核对过",
    dNoPhone: " · 手机 {ago}来过",
    dAnkiDown: "Anki 没开 · 手机上的作答等 Anki 开了再补",
    dWaiting: " · {n} 张等着补",
    mLive: "电脑在线 · Anki 开着 · 进度 {ago}对齐",
    mNoAnki: "电脑在线，但 Anki 没开 · 作答先排队",
    mOffline: "电脑 {ago}下线 · 用的是那时的进度",
    mNever: "还没有电脑连上中转站",
    mToday: "今天在这台设备上答 {n} 张：已进 Anki {a} · 等电脑 {w}",
    mLocal: " · 没上传 {n}",
    mRejected: " · Anki 不收 {n}",
    hintOffline: "电脑关着就没人改 Anki，进度仍然准；这里答的先排队，电脑上线后补进去",
    hintNoAnki: "Anki 一开，排队的作答会自动补进去",
    devices: "设备",
    recent: "最近的作答",
    none: "今天还没有",
    stSaved: "已记",
    stUp: "中转",
    stAnki: "Anki",
    thisDev: "（这台）",
    rejectedAs: "Anki 不收：{e}",
    ivl: "{n} 天后",
    ivl0: "一会儿再来",
    ankiOn: "Anki 开着",
    ankiOff: "Anki 没开",
    cardDeleted: "Anki 没接受（卡可能删了）",
    sCards: "抽卡",
    sJournal: "日记文件夹",
    sJournalD: "留空 = 跟着核心插件「日记」的文件夹和日期格式。日记里的卡按日记日期算新增时间，别的笔记按文件建立时间",
    sExclude: "不参与的文件夹 / 文件",
    sExcludeD: "逗号分隔",
    sPrivate: "私密链接",
    sPrivateD: "带这些双链的块不抽（逗号分隔）",
    sCount: "同时摆几张",
    sGoal: "每天的目标（张）",
    sAutoOpen: "每天自动放一个刷卡标签",
    sAutoOpenD: "每天第一次打开 Obsidian 时在右侧栏加一个标签（不抢焦点）",
    sWeight: "抽卡权重",
    sRecent: "越新的卡越容易抽到",
    sRecentD: "最新的卡被抽到的权重是很久以前那些的几倍，中间按时间慢慢降，约 3 个月减半；1 = 不偏向",
    sDue: "到期的卡里，逾期越久越靠前",
    sDueD: "到期的卡总排在最前，这一项只决定它们之间的先后：逾期超过 1 / 7 / 30 天，每多一档权重再乘一次这个数；1 = 不偏向",
    sSubjB: "按学科调权重",
    sSubjBD: "这门的卡被抽到的权重乘几；1 = 不偏向。几项权重相乘",
    sSubjPauseTip: "休眠该学科（在「全部」抽卡队列中暂不出现，仍可点芯片单独看）",
    sBoost: "这些双链的卡更容易抽到",
    sBoostD: "卡片本身或上层母块链到这些页（逗号分隔，不分大小写），权重乘下面的倍数",
    sBoostN: "上面这些双链的倍数",
    sBoostND: "1 = 不偏向",
    sSubjects: "学科",
    sSubjectsD: "一行一门：「名称：双链, 双链 | 文件夹, 文件夹」。卡片本身或上层母块链到这些页、或在这些文件夹里，就归这门（从上往下第一个对上的）。都没对上的：装了第二大脑就按意思归到最像的一门，否则算「其他」",
    sSuggest: "从卡片里推荐学科",
    sSuggestD: "看卡片本身和母块里链到的页、卡片所在的文件夹，挑出能把卡分得最开的几个，加到上面的学科里（已经归了类的卡不再算）。加完可以改名、合并或删掉",
    sSuggestB: "推荐",
    suggestNone: "没找到够多卡片共用的双链或文件夹",
    suggestAdded: "加了 {n} 门学科，在设置里可以改名、合并或删掉",
    sLang: "语言类",
    sLangP: "语言类双链（正则）",
    sLangPD: "卡片本身、上层或下层链到名字符合它的页就算语言类，单独一个「语言」分类。留空 = 不分语言类。例：^.{1,4}[语文](记录|表达)$",
    sLangE: "不算语言类的页",
    sLangED: "逗号分隔",
    sLangG: "没挂双链的外文挖空也算语言类",
    sLangGD: "挖掉的全是英文生词 / 日文、或整句是英文句子的挖空",
    sKnow: "知识概念文件夹",
    sKnowD: "链到这些文件夹里的页的挖空，不按外文猜成语言类（逗号分隔）",
    sAnki: "Anki",
    sAnkiR: "作答写进 Anki",
    sAnkiRD: "揭开后可以按「重来 / 困难 / 良好 / 简单」作答，直接写进 Anki 的复习记录（电脑上要 Anki 开着、装了 AnkiConnect）。只抽今天到期的卡和新卡，没到期的不抽。每张的用时按真实时间记：从上一次操作算到这次，暂停的不算，一张最多 60 秒（新版 AnkiConnect 直接认；老版不认，要打补丁）",
    sSched: "排程引擎",
    sSchedMode: "排程方式",
    sSchedModeD: "选 AnkiConnect 沿用 Anki 同步；选内置 FSRS 可彻底脱离 Anki 在电脑/手机独立运行（状态存插件目录 fsrs-state.json，可随同步盘漫游）",
    sSchedAnki: "AnkiConnect（同步 Anki）",
    sSchedLocal: "内置 FSRS-6（独立运行，无需 Anki）",
    sFsrsRet: "目标记忆保留率",
    sFsrsRetD: "建议 0.85–0.92，默认 0.90；越高复习越密",
    sFsrsMax: "最大复习间隔（天）",
    sFsrsLearn: "新卡学习步长",
    sFsrsLearnD: "支持 s/m/h/d，逗号分隔；留空 = 首轮直接毕业",
    sFsrsRelearn: "遗忘重学步长",
    sFsrsFuzz: "间隔加随机扰动（Fuzz）",
    sFsrsFuzzD: "避免同一天批量制卡总在同一天到期扎堆；开启后会自动向较空闲的日子分散",
    sFsrsBury: "自动掩埋同笔记兄弟卡",
    sFsrsBuryD: "答完同一条笔记里的某张卡（如 {{c1}}）后，其余挖空或正反卡顺延到明天（模拟 Anki 兄弟卡掩埋）",
    sFsrsEasyDays: "轻松日（Easy Days）",
    sFsrsEasyDaysD: "少排复习的星期（如：周六, 周日 或 Sat, Sun；逗号分隔）",
    sFsrsWeights: "FSRS 权重（可选，19 个 FSRS-5 或 21 个 FSRS-6）",
    sFsrsWeightsD: "留空用默认参数；可直接粘贴 Anki 优化器算出的逗号分隔权重",
    sFsrsWeightsBad: "权重格式不对：需留空或填满 19 / 21 个有效数字",
    sFsrsSubjWeights: "按学科单独指定 FSRS 权重（可选）",
    sFsrsSubjWeightsD: "一行一门：「学科名：19 或 21 个逗号分隔权重」，未列出的学科回落到全局权重",
    sFsrsSubjWeightsBad: "学科权重格式不对：每行需为「学科名：19 或 21 个数字」",
    sExportRevlog: "导出复习记录（revlog.csv）",
    sExportRevlogD: "生成符合 fsrs-optimizer 标准的 CSV（同时写入插件目录 fsrs-revlog.csv），用于训练个性化 21 权重",
    sExportRevlogB: "导出 CSV",
    exportRevlogOk: "已导出 {count} 条记录到 {path}",
    exportRevlogEmpty: "还没有可导出的本地复习记录",
    exportRevlogFail: "导出 CSV 失败：{e}",
    sImportAnki: "从 Anki 迁移现有进度",
    sImportAnkiD: "一次性读取当前本机 Anki 卡片的稳定性、难度、间隔与复习次数到内置 FSRS",
    sImportAnkiB: "立刻导入",
    importAnkiOk: "已导入 {imported} 张卡片进度（跳过 {skipped} 张）",
    importAnkiFail: "从 Anki 导入失败：{e}",
    sAnkiUrl: "AnkiConnect 地址",
    sDurChk: "核对用时有没有记上",
    sDurChkD: "作答后查一下这次的用时进没进 Anki，没进就在卡片上提示。新版 AnkiConnect（有 /api/v1 接口）直接认用时；老版要打补丁（answerCards 里 card.timer_started -= duration），自动更新后补丁会丢",
    sAutoSync: "答完同步 AnkiWeb",
    sAutoSyncD: "最后一次作答 3 分钟后（或关掉刷卡面板时）让 Anki 同步一次。要在 Anki 里登录过 AnkiWeb",
    sLog: "复习计时记进日记",
    sLogD: "一轮复习（最后一次操作 3 分钟后，或关掉面板时算结束）在今天日记属性区后面插一行；10 分钟内接着复习就延长那一行。用时是这一轮每张卡的真实用时加起来。中途要走开就点面板顶上的 ⏸：表停，这一轮当场记一行，回来另起一行",
    sLogTpl: "那一行的格式",
    sLogTplD: "可用 {start} {end} {n} {detail}。留空 = 「{tpl}」",
    sSync: "手机同步（Upstash）",
    sSyncD: "手机上答的卡经 Upstash Redis 中转，电脑几秒内写进 Anki。每台设备都填同一个库。上传的只有卡号、作答等级、时间、设备名和 Anki 进度快照（卡号列表），不传卡片内容。",
    sRelayUrl: "REST 地址",
    sRelayUrlD: "Upstash 控制台里 REST API 一栏的 URL（https://…upstash.io）",
    sRelayTok: "REST token",
    sRelayTokD: "同一栏的 token（不是只读的那个）",
    sDevName: "这台设备的名字",
    sDevNameD: "同步状态里显示，只存在这台设备上",
    sTest: "测试连接",
    sTestOk: "连上了（{ms} 毫秒）",
    sTestFail: "连不上：{e}",
    sFx: "作答反馈",
    sSound: "提示音",
    sSoundD: "答对一小段往上走的音，答错往下走；揭开、去掉卡片也各有一声。Web Audio 现场合成",
    sAnim: "小烟花",
    sAnimD: "在作答按钮那儿炸一小簇：答对往上散，答错往下落",
    sVol: "音量",
    sVolD: "0 = 静音",
    sTry: "试听",
    sCog: "认知增量（Cognitive Delta）",
    sCardTypes: "卡片类型",
    sCardTypesD: "一行一类：「显示名：#ct/标签」。卡片本身或上层母块带该标签时归这一类",
    sTypeBoost: "按卡型调权重",
    sTypeBoostD: "这类卡被抽到的权重乘几（最低 0.1，1 = 不偏向）",
    sInbox: "候诊室文件夹",
    sInboxD: "放每日草稿的目录（留空 = 关闭「待审」和「Tutor」标签页）",
    sPromoteTarget: "「收进」目标笔记",
    sPromoteTargetD: "留空 = 今天业务日日记（按日界）",
    sInsertBefore: "插入到目标行之前（正则）",
    sInsertBeforeD: "在目标笔记里匹配第一行并插在它前面；留空 = 追加到末尾",
    sLeech: "水蛭卡提醒阈值（遗忘次数）",
    sLeechD: "卡片遗忘次数达到这个数时提示复制给 Socratic Tutor；0 = 关闭"
  },
  en: {
    viewTitle: "Card Walk",
    open: "Open Card Walk",
    syncNow: "Sync now",
    head: "🃏 Card Walk · {date}",
    focusTip: "Focus on one card (⌥⌘→ in, ⌥⌘← or Esc out)",
    againTip: "Draw again",
    noFocus: "No card to focus",
    backTip: "Look back at answered cards, one by one (or ↑ on the top card)",
    noPrev: "No earlier answered cards",
    prevTag: " · ↶ {n} back",
    crumbTip: "Click to expand to this level, ⌘-click to open the note",
    fold: "Collapse",
    ctxStale: "The note has changed and can't be expanded: press ↻ to draw again",
    pauseTip: "Pause the timer: log this session now, start a new one when you're back",
    resumeTip: "Resume the timer",
    goal: "Today {done} / {goal}",
    goalMet: "✓ Today {done} / {goal}",
    dayTip: "{d} · {n} cards",
    streak: "{n}-day streak",
    streak0: "Start your streak today",
    left: "{n} left in this batch",
    finishMet: "Today's {goal} cards are done",
    finish: "This batch is done",
    finishMetHint: "You can stop here. Anki will bring back the cards you marked Again.",
    finishHint: "No more cards in this range. Try another range or category.",
    more10: "10 more",
    walk: "🎲 Random walk",
    counts: "Cards {c} · Clozes {z}",
    dueN: " · {n} due today",
    tabMain: "Knowledge",
    tabLang: "Language",
    tabInbox: "Inbox",
    tabTutor: "Tutor",
    all: "All",
    other: "Other",
    r7: "7 days",
    r30: "1 month",
    rAll: "All",
    emptyDue: "Nothing due or new in this range today. Try another range.",
    emptyAll: "No cards or clozes to draw",
    emptyRange: "No cards or clozes added in the last {n} days",
    emptyLang: "No language cards or clozes",
    emptySubj: "No cards or clozes in “{s}”",
    emptyType: "No cards or clozes for this card type",
    kCard: "🃏 Card",
    kCloze: "✂️ Cloze",
    again: " · 🔁 One more time",
    reveal: "👁 Reveal",
    uncardCard: "Stop using as a card (remove #card)",
    uncardCloze: "Stop using as a card (remove cloze marks)",
    uncardShort: "Drop card",
    openSrc: "Open source note",
    leechMsg: "{n} lapses",
    copyTutor: "Copy for Tutor",
    dispatchTutor: "Send to Tutor",
    suspendOne: "Suspend card",
    suspendedOne: "Suspended this card ",
    buryCard: "Bury until tomorrow",
    buriedOne: "Buried until tomorrow ",
    localModeStatus: "Built-in FSRS · No Anki required",
    localSaved: "Saved local FSRS progress",
    tutorDispatched: "Dispatched to Agent Deck",
    tutorDispatchFallback: "Dispatch failed, copied to clipboard instead: {e}",
    tutorCopied: "Copied for socratic-tutor",
    tutorCopyFail: "Copy failed: {e}",
    tutorManual: "Manual review check",
    tutorLabel: "Tutor check",
    tutorPrompt: "Run a targeted 2-3 turn socratic-tutor check below. Do NOT lecture or reveal cloze answers upfront:\n- Topic/Type: {typeOrTutor}\n- Context: {contextOrSrc}\n- Content:\n{text}\n- Trigger: {reason}\nAsk me to explain the mechanism or boundary first. Only on a real gap, propose 1 sharper rewrite draft or suggest dropping the card.",
    pacingHint: "{c} notes added in 14d; at {g}/day your queue will fill soon",
    inboxEmpty: "Inbox is empty",
    draftStats: "{c} cards · {b} clozes",
    noLinkTag: "Unlinked",
    promote: "Promote",
    dismiss: "Dismiss",
    toTutor: "To Tutor",
    defer1d: "Defer 1d",
    keepPlain: "Keep plain text",
    promotedTo: "Promoted to “{p}” ",
    noTarget: "Target note “{p}” not found (not created)",
    dupTarget: "Target note “{p}” already has this block",
    dismissedMsg: "Dismissed draft ",
    dismissedManyMsg: "Dismissed {n} stale drafts ",
    movedTutorMsg: "Moved to Tutor queue ",
    keptPlainMsg: "Kept plain text ",
    deferredTo: "Deferred until {d}",
    coolingH: "Cooling ({n})",
    coolUntil: "Until {d}",
    staleH: "Stale ({n})",
    dismissAllStale: "Dismiss all",
    srcCopied: "Copied session source: {s}",
    srcMissing: "Source note not found: {s}",
    srcFallback: "Block ID not found; opened note",
    tutorEmpty: "Tutor queue is empty",
    tutorDone: "Done",
    tutorDoneMsg: "Marked done ",
    notInAnki: "Not in Anki yet",
    noAnkiCard: "Not found in Anki",
    ankiDown: "Anki is not running ",
    retry: "Retry",
    suspended: "Suspended",
    buried: "Buried",
    isNew: "New",
    dueToday: "Due today",
    learning: "Learning",
    inDays: "Due in {n} days",
    interval: "Interval {n} days",
    noSnap: "No Anki progress from a computer yet",
    noRelay: "Sync is off: you can read cards here but not answer them",
    answeredHere: "✓ Answered on this device",
    answeredOn: "Already answered on {dev}",
    queuedPhone: "Answered on {dev}, waiting to go into Anki",
    notDue: "Not due yet",
    changedElsewhere: "Progress just updated: already answered elsewhere",
    ease1: "Again",
    ease2: "Hard",
    ease3: "Good",
    ease4: "Easy",
    nextDays: "✓ Next in {n} days",
    soon: "✓ Back soon",
    savedUp: "✓ Uploaded · your computer will add it to Anki",
    savedLocal: "✓ Saved here · will upload when online",
    durWarn: " · ⚠️ Review time not recorded in Anki",
    notRecorded: "Not recorded in Anki: {e}",
    rejected: "Anki did not accept the answer",
    goalDone: "Today's {goal} cards are done 🎉",
    noMark: "No #card or cloze marks in this block",
    changed: "The note has changed since it was loaded. Refresh and try again.",
    uncarded: "This block in “{f}” is no longer a card ",
    undo: "Undo",
    undone: "Undone",
    cantUndo: "The note changed again, can't undo",
    logFail: "Couldn't log the review session: {e}",
    logTpl: "DONE {start}-{end} Reviewed {n} cards ({detail})",
    logAns: "answered {n}",
    logAgain: "again {n}",
    logLook: "viewed {n}",
    ankiSyncFail: "Anki sync failed: {e}. Your reviews are saved in Anki and will go up with the next sync.",
    justNow: "just now",
    sAgo: "{n}s ago",
    mAgo: "{n} min ago",
    hAgo: "{n} h ago",
    dAgo: "{n} d ago",
    offD: "Phone sync is off · add an Upstash database in settings to review on your phone",
    offM: "Sync is off · enter the same Upstash URL and token as on your computer to answer cards",
    err: "Can't reach the sync server: {e}",
    errLocal: " · {n} answers saved here, they'll upload when online",
    connecting: "Connecting…",
    dPhone: "📱 {dev} active {ago}",
    dFromPhone: "{n} phone answers added to Anki today",
    dIdle: "Sync OK · progress checked {ago}",
    dNoPhone: " · phone seen {ago}",
    dAnkiDown: "Anki isn't running · phone answers will be added when it starts",
    dWaiting: " · {n} waiting",
    mLive: "Computer online · Anki running · progress synced {ago}",
    mNoAnki: "Computer online, Anki not running · answers are queued",
    mOffline: "Computer offline since {ago} · using its last progress",
    mNever: "No computer has connected yet",
    mToday: "Answered here today: {n} · in Anki {a} · waiting {w}",
    mLocal: " · not uploaded {n}",
    mRejected: " · rejected {n}",
    hintOffline: "Nobody changes Anki while the computer is off, so this progress is still current. Answers here wait until it's back.",
    hintNoAnki: "Queued answers go into Anki as soon as it starts.",
    devices: "Devices",
    recent: "Recent answers",
    none: "None today",
    stSaved: "Saved",
    stUp: "Uploaded",
    stAnki: "Anki",
    thisDev: " (this one)",
    rejectedAs: "Rejected by Anki: {e}",
    ivl: "in {n} d",
    ivl0: "back soon",
    ankiOn: "Anki running",
    ankiOff: "Anki not running",
    cardDeleted: "Anki did not accept it (card deleted?)",
    sCards: "Drawing cards",
    sJournal: "Journal folder",
    sJournalD: "Leave empty to follow the core Daily notes folder and date format. Cards in journals are dated by the journal date, others by file creation time.",
    sExclude: "Excluded folders / files",
    sExcludeD: "Comma separated",
    sPrivate: "Private links",
    sPrivateD: "Blocks containing these links are never drawn (comma separated)",
    sCount: "Cards shown at once",
    sGoal: "Daily goal (cards)",
    sAutoOpen: "Open a Card Walk tab every day",
    sAutoOpenD: "The first time you open Obsidian each day, add a tab to the right sidebar without taking focus",
    sWeight: "Weighting",
    sRecent: "Favor newer cards",
    sRecentD: "The newest cards are this many times more likely to be drawn than very old ones, fading with age (halves about every 3 months); 1 = no preference",
    sDue: "Among due cards, favor the most overdue",
    sDueD: "Due cards always come first; this only sets their order. Each step overdue (more than 1 / 7 / 30 days) multiplies the weight by this number; 1 = no preference",
    sSubjB: "Weight by subject",
    sSubjBD: "Multiply how likely this subject's cards are to be drawn; 1 = no preference. All weights multiply together",
    sSubjPauseTip: "Pause subject (skip in All deck while keeping its chip browsable)",
    sBoost: "Favor cards linking to",
    sBoostD: "Cards whose block or parent blocks link to these pages (comma separated, case-insensitive) get the multiplier below",
    sBoostN: "Multiplier for those links",
    sBoostND: "1 = no preference",
    sSubjects: "Subjects",
    sSubjectsD: "One per line: “Name: link, link | folder, folder”. A card belongs to the first subject whose links appear in it or its parent blocks, or whose folders contain it. Others go to “Other”, or, if Second Brain is installed, to the most similar subject by meaning.",
    sSuggest: "Suggest subjects from your cards",
    sSuggestD: "Looks at the pages your cards and their parent blocks link to and the folders they're in, and picks the few that split your cards best (cards already in a subject don't count). They're added above; rename, merge or delete them as you like.",
    sSuggestB: "Suggest",
    suggestNone: "No links or folders are shared by enough cards",
    suggestAdded: "Added {n} subjects; rename, merge or delete them in settings",
    sLang: "Language cards",
    sLangP: "Language link pattern (regex)",
    sLangPD: "Cards linking (in the block or its parents/children) to a page whose name matches go to a separate “Language” tab. Leave empty to turn this off.",
    sLangE: "Pages that don't count",
    sLangED: "Comma separated",
    sLangG: "Guess foreign-word clozes",
    sLangGD: "Clozes that hide only English or Japanese words, or whole English sentences, count as language cards even without links",
    sKnow: "Concept folders",
    sKnowD: "Clozes linking to pages in these folders are never guessed as language cards (comma separated)",
    sAnki: "Anki",
    sAnkiR: "Answer into Anki",
    sAnkiRD: "After revealing, answer Again / Hard / Good / Easy and the review goes straight into Anki (on a computer, Anki must be running with AnkiConnect). Only cards that are due or new are drawn. Each review records the real time spent, from the previous action to this one, excluding pauses, at most 60 seconds per card (newer AnkiConnect takes it directly; older versions ignore it unless patched).",
    sSched: "Scheduler",
    sSchedMode: "Scheduling mode",
    sSchedModeD: "Keep AnkiConnect for Anki sync, or switch to built-in FSRS to run standalone without Anki (progress stored in fsrs-state.json alongside your synced vault)",
    sSchedAnki: "AnkiConnect (sync with Anki)",
    sSchedLocal: "Built-in FSRS-6 (standalone)",
    sFsrsRet: "Desired retention",
    sFsrsRetD: "Recommended 0.85–0.92 (default 0.90); higher means shorter intervals",
    sFsrsMax: "Maximum interval (days)",
    sFsrsLearn: "Learning steps",
    sFsrsLearnD: "Comma-separated s/m/h/d; empty = graduate on first pass",
    sFsrsRelearn: "Relearning steps",
    sFsrsFuzz: "Interval fuzz (load-balanced)",
    sFsrsFuzzD: "Spread intervals toward lighter days so cards don't pile up on one date",
    sFsrsBury: "Bury sibling cards on answer",
    sFsrsBuryD: "After answering one cloze/reversed card of a note, defer its siblings until tomorrow",
    sFsrsEasyDays: "Easy days",
    sFsrsEasyDaysD: "Weekdays to lighten review load (e.g. Sat, Sun or 周六, 周日; comma-separated)",
    sFsrsWeights: "FSRS weights (optional: 19 for FSRS-5 or 21 for FSRS-6)",
    sFsrsWeightsD: "Leave empty for defaults, or paste comma-separated weights from the Anki FSRS optimizer",
    sFsrsWeightsBad: "Invalid weights: leave empty or provide 19 or 21 numbers",
    sFsrsSubjWeights: "Per-subject FSRS weights (optional)",
    sFsrsSubjWeightsD: "One per line: “Subject: 19 or 21 comma-separated weights”. Unlisted subjects use global weights.",
    sFsrsSubjWeightsBad: "Invalid subject weights: each line must be “Subject: 19 or 21 numbers”",
    sExportRevlog: "Export revlog CSV",
    sExportRevlogD: "Export standard fsrs-optimizer CSV (also saved as fsrs-revlog.csv in the plugin folder)",
    sExportRevlogB: "Export CSV",
    exportRevlogOk: "Exported {count} review rows to {path}",
    exportRevlogEmpty: "No local review logs to export yet",
    exportRevlogFail: "Export failed: {e}",
    sImportAnki: "Import progress from Anki",
    sImportAnkiD: "One-time migration of stability, difficulty, interval, and reps from local Anki into built-in FSRS",
    sImportAnkiB: "Import now",
    importAnkiOk: "Imported {imported} cards (skipped {skipped})",
    importAnkiFail: "Anki import failed: {e}",
    sAnkiUrl: "AnkiConnect URL",
    sDurChk: "Check the review time",
    sDurChkD: "After answering, check that the review time reached Anki and warn on the card if it didn't. Newer AnkiConnect (with the /api/v1 interface) takes the time directly; older versions need a patch (card.timer_started -= duration in answerCards), which updates remove",
    sAutoSync: "Sync AnkiWeb after answering",
    sAutoSyncD: "Ask Anki to sync 3 minutes after the last answer (or when the panel is closed). Requires an AnkiWeb login in Anki.",
    sLog: "Log review sessions in the journal",
    sLogD: "Each session (ends 3 minutes after the last action or when the panel closes) adds a line after today's properties; reviewing again within 10 minutes extends it. The time is the real time spent on each card, added up. Stepping away? Press ⏸ at the top of the panel: the timer stops, the session is logged now and a new line starts when you're back.",
    sLogTpl: "Log line format",
    sLogTplD: "Use {start} {end} {n} {detail}. Empty = “{tpl}”",
    sSync: "Phone sync (Upstash)",
    sSyncD: "Answers made on your phone go through an Upstash Redis database and reach Anki on your computer within seconds. Use the same database on every device. Only card IDs, ratings, times, device names and an Anki progress snapshot (card IDs) are uploaded, never card content.",
    sRelayUrl: "REST URL",
    sRelayUrlD: "The REST API URL from the Upstash console (https://…upstash.io)",
    sRelayTok: "REST token",
    sRelayTokD: "The token from the same section (not the read-only one)",
    sDevName: "This device's name",
    sDevNameD: "Shown in the sync status; stored on this device only",
    sTest: "Test connection",
    sTestOk: "Connected ({ms} ms)",
    sTestFail: "Failed: {e}",
    sFx: "Feedback",
    sSound: "Sounds",
    sSoundD: "A rising chime for Good / Easy, a falling one for Again / Hard, plus small sounds for reveal and remove. Synthesized with Web Audio.",
    sAnim: "Sparks",
    sAnimD: "A small burst at the answer button: up for right, down for wrong",
    sVol: "Volume",
    sVolD: "0 = mute",
    sTry: "Preview",
    sCog: "Cognitive Delta",
    sCardTypes: "Card types",
    sCardTypesD: "One per line: “Name: #ct/tag”. Matches on the card line or its parent chain.",
    sTypeBoost: "Weight by card type",
    sTypeBoostD: "Multiplier for each card type (min 0.1, 1 = neutral)",
    sInbox: "Inbox folder",
    sInboxD: "Folder for daily card drafts (leave empty to hide Inbox & Tutor tabs)",
    sPromoteTarget: "Promote target note",
    sPromoteTargetD: "Leave empty for today's business-day journal",
    sInsertBefore: "Insert before matching line (regex)",
    sInsertBeforeD: "Insert before the first line matching this regex; leave empty to append",
    sLeech: "Leech threshold (lapses)",
    sLeechD: "Prompt Socratic Tutor help once Anki lapses reach this number; 0 = off"
  }
};
var getLang = () => "en";
function initI18n(langFn) {
  getLang = typeof langFn === "function" ? langFn : () => "en";
}
var lang = () => String(getLang() || "en").startsWith("zh") ? "zh" : "en";
var t = (k, vars) => {
  const s = STR[lang()][k] ?? STR.en[k] ?? k;
  return vars ? s.replace(/\{(\w+)\}/g, (m, n) => vars[n] ?? m) : s;
};
function ago(ts) {
  const s = Math.max(0, Math.round((Date.now() - ts) / 1e3));
  if (s < 5) return t("justNow");
  if (s < 60) return t("sAgo", { n: s });
  if (s < 3600) return t("mAgo", { n: Math.round(s / 60) });
  if (s < 86400) return t("hAgo", { n: Math.round(s / 3600) });
  return t("dAgo", { n: Math.round(s / 86400) });
}

// src/anki.js
var import_obsidian = require("obsidian");

// src/card-meta.js
var CT_TAG_STRIP_RE = /[ \t]*#ct\/[a-z0-9-]+(?![\w-])/gi;
var CW_COMMENT_STRIP_RE = /[ \t]*<!--\s*cw:[\s\S]*?-->/gi;
var CW_ALLOWED_KEYS = /* @__PURE__ */ new Set(["src", "cool", "seen", "reason", "key"]);
var CT_TAG_FIND_RE = /(?:^|[\s(（「"'\x5b])(#ct\/[a-z0-9-]+)(?![\w-])/gi;
var CW_COMMENT_FIND_RE = /<!--\s*cw:([\s\S]*?)-->/g;
var FENCE_RE = /^\s*(`{3,}|~{3,})/;
function splitFenceSegments(text) {
  const lines = String(text ?? "").split("\n");
  const segs = [];
  let buf = [], inFence = false, fenceChar = "", fenceLen = 0;
  const flush = (fenced) => {
    if (buf.length) {
      segs.push({ fenced, lines: buf });
      buf = [];
    }
  };
  for (const line of lines) {
    const m = line.match(FENCE_RE);
    if (!inFence && m) {
      flush(false);
      inFence = true;
      fenceChar = m[1][0];
      fenceLen = m[1].length;
      buf.push(line);
    } else if (inFence && m && m[1][0] === fenceChar && m[1].length >= fenceLen && /^\s*$/.test(line.slice(m[0].length))) {
      buf.push(line);
      flush(true);
      inFence = false;
    } else {
      buf.push(line);
    }
  }
  flush(inFence);
  return segs;
}
function mapNonFenced(text, fn) {
  return splitFenceSegments(text).map((seg) => seg.fenced ? seg.lines.join("\n") : fn(seg.lines.join("\n"))).join("\n");
}
function parseCardTypes(raw) {
  const out = [];
  for (const row of String(raw || "").split(/\r?\n/)) {
    const line = row.trim();
    if (!line) continue;
    const m = line.match(/^([^:：]+)[:：]\s*(.+)$/);
    if (!m) continue;
    const name = m[1].trim();
    let tag = m[2].trim().toLowerCase();
    if (tag.startsWith("ct/")) tag = "#" + tag;
    if (!name || !/^#ct\/[a-z0-9-]+$/.test(tag)) continue;
    out.push({ name, tag });
  }
  return out;
}
function detectCardType(lines, chainLines, rules) {
  if (!rules?.length || !chainLines?.length) return null;
  for (const idx of chainLines) {
    const text = lines[idx];
    if (!text) continue;
    const tags = /* @__PURE__ */ new Set();
    for (const m of text.matchAll(CT_TAG_FIND_RE)) tags.add(m[1].toLowerCase());
    if (!tags.size) continue;
    const hit = rules.find((r) => tags.has(r.tag));
    if (hit) return hit;
  }
  return null;
}
function parseCwMeta(text) {
  const s = String(text ?? "");
  if (!s.includes("<!--")) return {};
  const meta = {};
  const nonFenced = splitFenceSegments(s).filter((x) => !x.fenced).map((x) => x.lines.join("\n")).join("\n");
  for (const m of nonFenced.matchAll(CW_COMMENT_FIND_RE)) {
    for (const part of m[1].split(";")) {
      const eq = part.indexOf("=");
      if (eq <= 0) continue;
      const k = part.slice(0, eq).trim();
      if (!CW_ALLOWED_KEYS.has(k) || k in meta) continue;
      meta[k] = part.slice(eq + 1).trim().replace(/%3B/gi, ";");
    }
  }
  return meta;
}
var tidyStrippedLines = (s) => s.split("\n").map((l) => l.replace(/[ \t]+$/, "")).join("\n");
function stripCwMeta(text) {
  const s = String(text ?? "");
  return s.includes("<!--") ? mapNonFenced(s, (chunk) => tidyStrippedLines(chunk.replace(CW_COMMENT_STRIP_RE, ""))) : s;
}
function stripCtTags(text) {
  const s = String(text ?? "");
  return /#ct\//i.test(s) ? mapNonFenced(s, (chunk) => tidyStrippedLines(chunk.replace(CT_TAG_STRIP_RE, ""))) : s;
}
function stripCognitiveMarks(text) {
  return stripCtTags(stripCwMeta(text));
}
var isTutorQueueLine = (line) => /^\s*-\s+\[\s\]\s+.*(?:^|\s)#ct\/tutor(?![\w-])/i.test(String(line || ""));
function parseSrcRef(src) {
  const s = String(src || "").trim();
  if (!s) return null;
  if (/^(agy|claude|codex|cursor|gemini):([^#]+)(?:#(.+))?$/i.test(s)) {
    return { kind: "session", raw: s };
  }
  const blockMatch = s.match(/^(.+?)#\^([\w-]+)$/);
  if (blockMatch) {
    return { kind: "vault", path: blockMatch[1].trim(), blockId: blockMatch[2], line: null, raw: s };
  }
  const lineMatch = s.match(/^(.+?)#L(\d+)$/i);
  if (lineMatch) {
    return { kind: "vault", path: lineMatch[1].trim(), blockId: null, line: Math.max(0, Number(lineMatch[2]) - 1), raw: s };
  }
  return { kind: "vault", path: s, blockId: null, line: null, raw: s };
}
function parseIsoUtc(iso) {
  const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return NaN;
  const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(ms);
  if (d.getUTCFullYear() !== Number(m[1]) || d.getUTCMonth() !== Number(m[2]) - 1 || d.getUTCDate() !== Number(m[3])) return NaN;
  return ms;
}
function shiftIsoDay(iso, deltaDays) {
  const ms = parseIsoUtc(iso);
  if (!Number.isFinite(ms)) return "";
  const d = new Date(ms + Number(deltaDays || 0) * 864e5);
  return [
    String(d.getUTCFullYear()).padStart(4, "0"),
    String(d.getUTCMonth() + 1).padStart(2, "0"),
    String(d.getUTCDate()).padStart(2, "0")
  ].join("-");
}
function diffIsoDays(fromIso, toIso) {
  const a = parseIsoUtc(fromIso), b = parseIsoUtc(toIso);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.round((b - a) / 864e5);
}
function setCwCool(line, nextIso) {
  const s = String(line || "");
  if (/<!--\s*cw:[\s\S]*?-->/.test(s)) {
    return s.replace(/<!--\s*cw:([\s\S]*?)-->/, (_, body) => {
      const parts = body.split(";").map((x) => x.trim()).filter(Boolean);
      const idx = parts.findIndex((x) => x.slice(0, x.indexOf("=")).trim() === "cool");
      if (idx >= 0) parts[idx] = `cool=${nextIso}`;
      else parts.push(`cool=${nextIso}`);
      return `<!-- cw:${parts.join(";")} -->`;
    });
  }
  const idMatch = s.match(/(\s+\^[\w-]+\s*)$/);
  if (idMatch) {
    return s.slice(0, idMatch.index) + ` <!-- cw:cool=${nextIso} -->` + idMatch[1];
  }
  return s.replace(/[ \t]+$/, "") + ` <!-- cw:cool=${nextIso} -->`;
}
function formatTutorPrompt(template, { typeOrTutor, contextOrSrc, text, reason }) {
  const map = {
    typeOrTutor: String(typeOrTutor || "").trim() || "-",
    contextOrSrc: String(contextOrSrc || "").trim() || "-",
    text: String(text || "").trim() || "-",
    reason: String(reason || "").trim() || "-"
  };
  return String(template || "").replace(/\{(typeOrTutor|contextOrSrc|text|reason)\}/g, (_, k) => map[k]);
}

// src/card-text.js
var BLOCK_ID_LINE_RE = /^\s*\^[\w-]+\s*$/;
var BLOCK_ID_END_RE = /(?:^|\s+)\^[\w-]+\s*$/;
var BLOCK_ID_CAPTURE_RE = /(?:^|\s)\^([\w-]+)\s*$/;
var CARD_TAG_DETECT_RE = /#(card|flashcard|reversed)\b/i;
var CARD_TAG_FULL_RE = /#(card|flashcard|reversed)(-reminder|-reverse|\/reverse)?(?![\w-])/i;
var REVERSED_CARD_RE = /#(reversed|(?:card|flashcard)(?:-reverse|\/reverse))(?![\w-])/i;
var CARD_TAG_STRIP_RE = /\s*#(card|flashcard|reversed)(-reminder|-reverse|\/reverse)?(?![\w-])/gi;
var isReversedCard = (text) => REVERSED_CARD_RE.test(String(text || ""));
var CLOZE_DETECT_RE = /==[^=\s][^=\n]*==|\{\{c\d+::/;
var CLOZE_SPAN_RE = /\{\{c(\d+)::((?:(?!::|\}\})[\s\S])*?)(?:::[^}]*)?\}\}|\{(\d+):([^{}\n]*?)\}|==([^=\n]+)==/g;
var LIST_PREFIX_RE = /^\s*(?:[-*+]|\d+[.)])\s+(?:\[.\]\s+)?/;
var LINE_PREFIX_RE = /^\s*(?:>\s*)*(?:(?:[-*+]|\d+[.)])\s+)?(?:\[.\]\s+)?(?:#{1,6}\s+)?/;
var SELF_MARK = "";
var isBlockIdLine = (l) => BLOCK_ID_LINE_RE.test(l);
var stripBlockId = (l) => String(l).replace(BLOCK_ID_END_RE, "");
var extractBlockId = (l) => String(l).match(BLOCK_ID_CAPTURE_RE)?.[1] || null;
var cardText = (s) => stripCognitiveMarks(String(s).replace(CARD_TAG_STRIP_RE, ""));
function plain(s) {
  return stripCognitiveMarks(s).replace(/^\s*(?:[-*+]|\d+[.)])\s+/gm, "").replace(/\s\^[\w-]+\s*$/gm, "").replace(/\[\[([^\]|]*\|)?([^\]]*)\]\]/g, "$2").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/==|\*\*|__/g, "").replace(/\s+/g, " ").trim();
}
function clozeMask(text, target) {
  let auto = 0;
  return String(text).replace(CLOZE_SPAN_RE, (m, n1, b1, n2, b2, b3) => {
    const num = n1 ? +n1 : n2 ? +n2 : ++auto;
    const body = b1 ?? b2 ?? b3;
    return target === null || num === target ? "［⋯］" : body;
  });
}
var clozeReveal = (s) => String(s).replace(CLOZE_SPAN_RE, (m, n1, b1, n2, b2, b3) => `==${b1 ?? b2 ?? b3}==`);
var unCloze = (s) => String(s).replace(CLOZE_SPAN_RE, (m, n1, b1, n2, b2, b3) => b1 ?? b2 ?? b3);
var extractClozeBlanks = (text) => [...String(text).matchAll(CLOZE_SPAN_RE)].map((m) => (m[2] ?? m[4] ?? m[5] ?? "").trim());
function clozeNumbers(text) {
  let auto = 0;
  const nums = /* @__PURE__ */ new Set();
  for (const m of String(text).matchAll(CLOZE_SPAN_RE)) {
    nums.add(m[1] ? +m[1] : m[3] ? +m[3] : ++auto);
  }
  return [...nums].sort((a, b) => a - b);
}
function isForeignText(text, hasLinks) {
  const blanks = extractClozeBlanks(text);
  const foreign = (x) => /^[A-Za-z぀-ヿ][A-Za-z぀-ヿ\s'’.,!?-]*$/.test(x) || /[぀-ヿ]/.test(x) && /^[぀-ヿ一-鿿\s]+$/.test(x);
  if (!blanks.length || !blanks.every(foreign)) return false;
  const first = plain(String(text).split("\n")[0]);
  const latin = (first.match(/[A-Za-z]/g) || []).length;
  const cjk = (first.match(/[一-鿿]/g) || []).length;
  const sentence = (first.match(/[A-Za-z]+ +[A-Za-z]+/g) || []).length >= 2;
  return !hasLinks || latin > cjk && sentence;
}
function cardMd(text) {
  const L = cardText(text).split("\n").filter((l) => !isBlockIdLine(l)).map(stripBlockId);
  const ind = Math.min(...L.filter((l) => l.trim()).map((l) => (l.match(/^[\t ]*/) || [""])[0].replace(/ {4}/g, "	").length));
  return L.map((l) => l.replace(/ {4}/g, "	").replace(new RegExp(`^\\t{0,${Number.isFinite(ind) ? ind : 0}}`), "")).join("\n").trim();
}
function listEnds(items) {
  const endOf = /* @__PURE__ */ new Map();
  for (const it of items) {
    const s = it.position.start.line;
    endOf.set(s, Math.max(endOf.get(s) ?? -1, it.position.end.line));
  }
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i], p = it.parent;
    if (p >= 0 && endOf.has(p)) endOf.set(p, Math.max(endOf.get(p), endOf.get(it.position.start.line)));
  }
  return endOf;
}
function ctxMd(L, s, e, it, own) {
  const indent = (l) => (l.match(/^[\t ]*/) || [""])[0];
  const base = indent(L[s]), out = [];
  for (let k = s; k <= e; k++) {
    if (k === it.line) {
      const ind = indent(L[k]).slice(base.length);
      own.split("\n").forEach((l2, i) => out.push(l2 && ind + l2 + (i ? "" : SELF_MARK)));
      k = it.end;
      continue;
    }
    if (isBlockIdLine(L[k])) continue;
    const l = L[k].startsWith(base) ? L[k].slice(base.length) : L[k].trimStart();
    out.push(stripBlockId(clozeReveal(cardText(l))));
  }
  return out.join("\n");
}
function stripCardMarks(text, kind) {
  const L = String(text).split("\n");
  if (kind === "card") {
    const k = L.findIndex((l) => CARD_TAG_FULL_RE.test(l));
    if (k < 0) return null;
    L[k] = L[k].replace(CARD_TAG_STRIP_RE, "");
    return stripCognitiveMarks(unCloze(L.join("\n")));
  }
  const out = unCloze(text);
  return out === text ? null : stripCognitiveMarks(out);
}

// src/utils.js
var sleep = (ms) => new Promise((r) => setTimeout(r, ms));
var withTimeout = (promise, ms, msg = "timeout") => Promise.race([promise, sleep(ms).then(() => {
  throw new Error(msg);
})]);
function fnv(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}
var split = (v) => String(v || "").split(/[,，\n]/).map((x) => x.trim()).filter(Boolean);
var escapeRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
var trimSlash = (s) => String(s || "").replace(/\/+$/, "");
var trimSlashes = (s) => String(s || "").replace(/^\/+|\/+$/g, "");
var withTrailingSlash = (s) => String(s || "").replace(/\/?$/, "/");
var posNum = (v, min = 1, fallback = min) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= min ? n : fallback;
};
var shortErr = (e, max = 80) => String(e?.message || e || "").slice(0, max);
var omitId = ({ id: _id, ...rest }) => rest;
var isTerminalAnswer = (x) => x?.state === "applied" || x?.state === "rejected";
function parseHash(arr) {
  const o = {};
  for (let i = 0; arr && i + 1 < arr.length; i += 2) {
    try {
      o[arr[i]] = JSON.parse(arr[i + 1]);
    } catch {
    }
  }
  return o;
}
function rng(seedStr) {
  let h = 1779033703 ^ seedStr.length;
  for (let i = 0; i < seedStr.length; i++) {
    h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353);
    h = h << 13 | h >>> 19;
  }
  return () => {
    h = Math.imul(h ^ h >>> 16, 2246822507);
    h = Math.imul(h ^ h >>> 13, 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}
function weightedShuffle(arr, rand, weight) {
  return arr.map((x) => [Math.pow(rand(), 1 / Math.max(weight(x), 1e-6)), x]).sort((a, b) => b[0] - a[0]).map((x) => x[1]);
}

// src/anki.js
var AnkiClient = class {
  constructor(plugin) {
    this.plugin = plugin;
    this.rpcOn = void 0;
    this.dueCache = null;
    this.reviewDaysCache = null;
    this.reviewDaysLoading = false;
    this.pacingCache = null;
    this.pacingLoading = false;
    this._nidCache = /* @__PURE__ */ new WeakMap();
    this.syncTimer = null;
  }
  invalidateDue() {
    this.dueCache = null;
  }
  invalidateReviewDays() {
    this.reviewDaysCache = null;
  }
  flushPending() {
    if (this.syncTimer) this.sync();
  }
  scheduleSync() {
    const p = this.plugin;
    if (p.mobile || !p.settings.ankiAutoSync) return;
    clearTimeout(this.syncTimer);
    this.syncTimer = setTimeout(() => this.sync(), SYNC_DEBOUNCE_MS);
  }
  async sync() {
    clearTimeout(this.syncTimer);
    this.syncTimer = null;
    try {
      const r = await withTimeout(
        (0, import_obsidian.requestUrl)({
          url: this.plugin.settings.ankiUrl,
          method: "POST",
          contentType: "application/json",
          body: JSON.stringify({ action: "sync", version: 6 })
        }),
        ANKI_SYNC_TIMEOUT_MS,
        "timeout"
      );
      if (r.json?.error) throw new Error(r.json.error);
    } catch (e) {
      new import_obsidian.Notice(t("ankiSyncFail", { e: e.message || e }), 8e3);
    }
  }
  // 作答写进 Anki，带上用时（秒）；false = Anki 里没这张卡。新版 AnkiConnect（有 /api/v1）的老接口 answerCards 不转用时，
  // 所以先走新接口（scheduling.predict 拿状态令牌，scheduling.answer 带 elapsedMs）；没有新接口的老版用 answerCards 的 duration（要打补丁才认）
  async answerCard(cid, ease, dur) {
    if (this.rpcOn !== false) {
      try {
        const { stateToken } = await this.rpc("scheduling.predict", { cardId: String(cid) });
        await this.rpc("scheduling.answer", {
          cardId: String(cid),
          rating: ["again", "hard", "good", "easy"][ease - 1],
          stateToken,
          elapsedMs: Math.round(dur * 1e3)
        });
        this.rpcOn = true;
        return true;
      } catch (e) {
        if (e.type === "notFound") return false;
        if (!e.noRpc) throw e;
        this.rpcOn = false;
      }
    }
    const ok = await this.anki("answerCards", { answers: [{ cardId: cid, ease, duration: dur }] });
    return !!ok?.[0];
  }
  async rpc(method, params) {
    const r = await withTimeout(
      (0, import_obsidian.requestUrl)({
        url: trimSlash(this.plugin.settings.ankiUrl) + "/api/v1",
        method: "POST",
        contentType: "application/json",
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
        throw: false
      }),
      ANKI_TIMEOUT_MS,
      "Anki timeout"
    );
    let j = null;
    try {
      j = r.json;
    } catch {
    }
    if (j?.jsonrpc !== "2.0") throw Object.assign(new Error("AnkiConnect has no /api/v1"), { noRpc: true });
    if (j.error) throw Object.assign(new Error(j.error.message), { type: j.error.data?.type });
    return j.result;
  }
  async anki(action, params = {}) {
    if (this.plugin.mobile) throw new Error("AnkiConnect is desktop only");
    const r = await withTimeout(
      (0, import_obsidian.requestUrl)({
        url: this.plugin.settings.ankiUrl,
        method: "POST",
        contentType: "application/json",
        body: JSON.stringify({ action, version: 6, params })
      }),
      ANKI_TIMEOUT_MS,
      "Anki timeout"
    );
    if (r.json?.error) throw new Error(r.json.error);
    return r.json?.result;
  }
  // 块对应的 Anki 笔记：Flashcards 把「块 id → nid」记在笔记属性 flashcards 里；块 id 在块首行末尾，或紧跟在块后面单独一行（^q-xxxx）
  nidOf(it) {
    const c = this.plugin.app.metadataCache.getFileCache(it.file) || null;
    const hit = this._nidCache.get(it);
    if (hit && hit.c === c) return hit.nid;
    const fc = c?.frontmatter?.flashcards;
    let nid = null;
    if (fc && typeof fc === "object") {
      const end = it.end ?? it.line;
      const cand = [];
      it.text.split("\n").forEach((l, i) => {
        const id = extractBlockId(l);
        if (id) cand.push({ id, line: it.line + i });
      });
      for (const [id, b] of Object.entries(c.blocks || {})) {
        if (b.position.start.line >= it.line && b.position.start.line <= end + 1) cand.push({ id, line: b.position.start.line });
      }
      const rank = (x) => x.line === it.line ? 0 : x.line === end + 1 ? 1 : 2;
      cand.sort((a, b) => rank(a) - rank(b) || a.line - b.line);
      for (const x of cand) {
        const e = fc[x.id] || fc[x.id.toLowerCase()];
        if (e?.nid) {
          nid = Number(e.nid);
          break;
        }
      }
    }
    this._nidCache.set(it, { c, nid });
    return nid;
  }
  // 逾期分档：到期超过 1 / 7 / 30 天的笔记记 1 / 2 / 3 档（AnkiConnect 不直接给逾期天数）
  async lateNotes() {
    const late = /* @__PURE__ */ new Map();
    const sets = await Promise.all([1, 7, 30].map((d) => this.anki("findNotes", { query: `is:due ${ANKI_LIVE} prop:due<=-${d}` })));
    sets.forEach((ids, i) => ids.forEach((x) => late.set(x, i + 1)));
    return late;
  }
  // 现在能答的卡所属的笔记：due 今天到期的，open 到期的加新卡，late 逾期分档（两分钟内复用）；手机上按快照，去掉快照之后已经在哪台设备上答过的，没有快照返回 null
  async openNotes() {
    const p = this.plugin;
    if (p.mobile) {
      const snap = p.sync.snap;
      if (!snap) return null;
      const due2 = /* @__PURE__ */ new Set(), open = /* @__PURE__ */ new Set();
      for (const [nid, cids] of Object.entries(snap.notes)) {
        if (p.sync.answeredSince(cids)) continue;
        if (cids.some((c) => snap.due.has(c))) due2.add(Number(nid));
        if (cids.some((c) => snap.due.has(c) || snap.new.has(c))) open.add(Number(nid));
      }
      return { due: due2, open, late: new Map(Object.entries(snap.late || {}).map(([nid, x]) => [Number(nid), x])) };
    }
    if (this.dueCache && Date.now() - this.dueCache.at < DUE_TTL_MS) return this.dueCache.notes;
    const [due, nw] = await Promise.all([`is:due ${ANKI_LIVE}`, `is:new ${ANKI_LIVE}`].map((query) => this.anki("findNotes", { query })));
    this.dueCache = { at: Date.now(), notes: { due: new Set(due), open: /* @__PURE__ */ new Set([...due, ...nw]), late: await this.lateNotes() } };
    return this.dueCache.notes;
  }
  // 卡片状态的说法；复习卡的「还有几天」用 Anki 搜索 prop:due<=k 二分出来（AnkiConnect 不直接给日期）
  async cardState(card) {
    if (card.queue === -1) return t("suspended");
    if (card.queue < -1) return t("buried");
    if (card.queue === 0) return t("isNew");
    if (card._due) return card.queue === 2 ? t("dueToday") : t("learning");
    if (card.queue !== 2) return t("learning");
    let lo = 1, hi = Math.max(2, card.interval * 2 + 30), left = null;
    try {
      if ((await this.anki("findCards", { query: `cid:${card.cardId} prop:due<=${hi}` })).length) {
        while (lo < hi) {
          const mid = lo + hi >> 1;
          if ((await this.anki("findCards", { query: `cid:${card.cardId} prop:due<=${mid}` })).length) hi = mid;
          else lo = mid + 1;
        }
        left = lo;
      }
    } catch {
    }
    return left != null ? t("inDays", { n: left }) : t("interval", { n: card.interval });
  }
  // 最近 14 天每天在 Anki 里复习了几张（5 分钟内复用）：电脑上问 Anki，手机上看快照
  async reviewDays() {
    const c = this.reviewDaysCache;
    if (c && Date.now() - c.at < REVIEW_DAYS_TTL_MS) return !!c.map;
    if (this.reviewDaysLoading) return false;
    this.reviewDaysLoading = true;
    try {
      if (this.plugin.mobile) {
        this.reviewDaysCache = { at: Date.now(), map: this.plugin.sync.snap?.byDay || null };
        return !!this.plugin.sync.snap;
      }
      this.reviewDaysCache = { at: Date.now(), map: Object.fromEntries(await this.anki("getNumCardsReviewedByDay")) };
      return true;
    } catch {
      this.reviewDaysCache = { at: Date.now() - (REVIEW_DAYS_TTL_MS - 30 * 1e3), map: null };
      return false;
    } finally {
      this.reviewDaysLoading = false;
    }
  }
  async suspendNote(nid) {
    const ids = await this.anki("findCards", { query: `nid:${nid}` });
    if (!ids?.length) return { suspendedIds: [], undo: async () => true };
    const info = await this.anki("cardsInfo", { cards: ids });
    const activeIds = (info || []).filter((x) => x.queue !== -1).map((x) => x.cardId);
    if (activeIds.length) {
      await this.anki("suspend", { cards: activeIds });
      this.invalidateDue();
    }
    return {
      suspendedIds: activeIds,
      undo: async () => {
        if (activeIds.length) {
          await this.anki("unsuspend", { cards: activeIds });
          this.invalidateDue();
        }
        return true;
      }
    };
  }
  async suspendCard(cardId) {
    await this.anki("suspend", { cards: [cardId] });
    this.invalidateDue();
    return {
      undo: async () => {
        await this.anki("unsuspend", { cards: [cardId] });
        this.invalidateDue();
        return true;
      }
    };
  }
  hasFreshPacingCache() {
    return !!(this.pacingCache && Date.now() - this.pacingCache.at < PACING_TTL_MS);
  }
  async recentAddedCount(vaultNids) {
    if (this.plugin.mobile) return null;
    if (this.hasFreshPacingCache()) return this.pacingCache.count;
    const c = this.pacingCache;
    if (this.pacingLoading) return c?.count ?? null;
    this.pacingLoading = true;
    try {
      const ids = await this.anki("findCards", { query: "added:14" });
      if (!ids?.length) {
        this.pacingCache = { at: Date.now(), count: 0 };
        return 0;
      }
      const info = await this.anki("cardsInfo", { cards: ids });
      const nids = /* @__PURE__ */ new Set();
      for (const card of info || []) {
        const nid = Number(card.note);
        if (nid && (!vaultNids || vaultNids.has(nid))) nids.add(nid);
      }
      this.pacingCache = { at: Date.now(), count: nids.size };
      return nids.size;
    } catch {
      this.pacingCache = { at: Date.now() - (PACING_TTL_MS - 60 * 1e3), count: null };
      return null;
    } finally {
      this.pacingLoading = false;
    }
  }
};

// src/subjects.js
function parseSubjects(text) {
  return String(text || "").split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
    const m = l.match(/^([^：:]+)[：:](.*)$/);
    if (!m) return null;
    const [links, folders] = m[2].split("|");
    return {
      name: m[1].trim(),
      links: new Set(split(links).map((x) => x.toLowerCase())),
      folders: split(folders).map(trimSlash)
    };
  }).filter(Boolean);
}
var SubjectIndex = class {
  constructor(plugin) {
    this.plugin = plugin;
    this._subsText = null;
    this._subsSig = "";
    this._subs = [];
    this._subjMap = null;
    this._cache = /* @__PURE__ */ new WeakMap();
  }
  list() {
    const raw = this.plugin.settings.subjects;
    if (this._subsText !== raw) {
      this._subsText = raw;
      this._subsSig = fnv(raw);
      this._subs = parseSubjects(raw);
    }
    return this._subs;
  }
  sig() {
    this.list();
    return this._subsSig;
  }
  ruleSubject(it) {
    for (const x of this.list()) {
      if (it.links?.some((n) => x.links.has(n))) return x.name;
      if (x.folders.some((d) => it.file.path.startsWith(d + "/"))) return x.name;
    }
    return null;
  }
  subjectKey(it) {
    return fnv(cardText(it.text));
  }
  of(it) {
    const p = this.plugin;
    const sig = this.sig();
    const snap = p.sync.snap;
    const hit = this._cache.get(it);
    if (hit && hit.sig === sig && hit.snap === snap) return hit.val;
    let s = this.ruleSubject(it);
    if (!s) {
      const saved = p.mobile ? snap?.subjSig === sig ? snap.subj : null : (this._subjMap || (this._subjMap = p.lsGet("subj")))?.sig === sig ? this._subjMap.map : null;
      s = saved?.[this.subjectKey(it)] || null;
    }
    const val = s || t("other");
    this._cache.set(it, { sig, snap, val });
    return val;
  }
  // 从卡片里推荐学科：候选是卡片本身或母块链到的页、卡片所在的顶层文件夹；每轮挑覆盖「还没归类」的卡最多的那个，覆盖太少就停，最多 8 门
  async suggest() {
    const p = this.plugin, mc = p.app.metadataCache, used = this.list();
    const items = (await p.poolService.allKnowledge()).filter((it) => !it.lang);
    const covered = new Set(items.filter((it) => this.ruleSubject(it)));
    const daily = p.poolService.dailyCfg().folder.split("/")[0];
    const caseOf = /* @__PURE__ */ new Map();
    for (const m of Object.values(mc.unresolvedLinks || {})) {
      for (const k of Object.keys(m)) {
        const n = k.split("/").pop();
        caseOf.set(n.toLowerCase(), n);
      }
    }
    const cand = /* @__PURE__ */ new Map();
    const add = (key, name, line, it) => {
      if (/[:：|,，]/.test(name)) return;
      let c = cand.get(key);
      if (!c) cand.set(key, c = { line, cards: /* @__PURE__ */ new Set() });
      c.cards.add(it);
    };
    for (const it of items) {
      for (const l of it.links || []) {
        if (used.some((x) => x.links.has(l))) continue;
        const f = mc.getFirstLinkpathDest(l, it.file.path);
        if (f && p.poolService.journalDate(f)) continue;
        const name = f?.basename || caseOf.get(l) || l;
        add("l:" + l, name, `${name}：${name}`, it);
      }
      const top = it.file.path.includes("/") ? it.file.path.split("/")[0] : "";
      if (top && top !== daily && !used.some((x) => x.folders.includes(top))) {
        add("f:" + top, top, `${top}：| ${top}`, it);
      }
    }
    const out = [], min = Math.max(3, Math.ceil(items.length * 0.02));
    while (out.length < 8) {
      let best = null, gain = 0;
      for (const [k, c2] of cand) {
        let g = 0;
        for (const it of c2.cards) if (!covered.has(it)) g++;
        if (g > gain) {
          gain = g;
          best = k;
        }
      }
      if (!best || gain < min) break;
      const c = cand.get(best);
      out.push(c.line);
      for (const it of c.cards) covered.add(it);
      cand.delete(best);
    }
    return out;
  }
  // 没挂上学科双链、也不在学科文件夹里的卡：找 7 张最像的已归类的卡投票，最像的那张不够像（余弦 < 0.62）就算「其他」
  // 向量借第二大脑的（任何提供 embedCached(texts) 的插件都行）；没装就只按规则归
  async classify() {
    const p = this.plugin;
    if (p.mobile || !this.list().length) return;
    const sb = p.app.plugins.plugins[SB_ID] || Object.values(p.app.plugins.plugins).find((x) => typeof x?.embedCached === "function");
    if (typeof sb?.embedCached !== "function") return;
    const sig = this.sig();
    let saved = p.lsGet("subj");
    if (!saved || saved.sig !== sig) saved = { sig, map: {} };
    const items = (await p.poolService.allKnowledge()).filter((it) => !it.lang);
    const labeled = items.filter((it) => this.ruleSubject(it));
    const todo = items.filter((it) => !this.ruleSubject(it) && !(this.subjectKey(it) in saved.map));
    if (!todo.length || !labeled.length) return;
    const textOf = (it) => (it.ctx.map((c) => c.text).join(" › ") + "\n" + plain(cardText(it.text))).slice(0, 1200);
    const L = await sb.embedCached(labeled.map(textOf)), U = await sb.embedCached(todo.map(textOf));
    if (!L || !U) return;
    const lab = labeled.map((it) => this.ruleSubject(it));
    U.forEach((u, i) => {
      const key = this.subjectKey(todo[i]);
      if (!u) return;
      const top = [];
      for (let j = 0; j < L.length; j++) {
        const v = L[j];
        if (!v) continue;
        let d = 0;
        for (let k = 0; k < u.length; k++) d += u[k] * v[k];
        if (top.length < 7 || d > top[top.length - 1][0]) {
          top.push([d, lab[j]]);
          top.sort((a, b) => b[0] - a[0]);
          if (top.length > 7) top.pop();
        }
      }
      if (!top.length || top[0][0] < 0.62) {
        saved.map[key] = "";
        return;
      }
      const vote = {};
      for (const [d, name] of top) vote[name] = (vote[name] || 0) + d;
      saved.map[key] = Object.entries(vote).sort((a, b) => b[1] - a[1])[0][0];
    });
    p.lsSet("subj", saved);
    this._subjMap = saved;
    p.sync.snapSoon();
  }
};

// src/pool.js
var import_obsidian2 = require("obsidian");

// src/vault-edit.js
function removeExactBlockText(data, line, expectedText) {
  const L = data.split("\n"), n = expectedText.split("\n").length;
  if (L.slice(line, line + n).join("\n") !== expectedText) return null;
  let delCount = n;
  if (line + n < L.length && L[line + n].trim() === "") delCount++;
  else if (line > 0 && L[line - 1].trim() === "" && line + n === L.length) {
    L.splice(line - 1, n + 1);
    return L.join("\n");
  }
  L.splice(line, delCount);
  return L.join("\n");
}
async function swapExactBlock(vault, file, line, fromText, toText) {
  let before = "", after = "", ok = false;
  await vault.process(file, (data) => {
    before = data;
    const L = data.split("\n"), n = fromText.split("\n").length;
    if (L.slice(line, line + n).join("\n") !== fromText) return data;
    L.splice(line, n, ...toText.split("\n"));
    ok = true;
    after = L.join("\n");
    return after;
  });
  return { ok, before, after };
}
async function removeExactBlock(vault, file, line, expectedText) {
  let before = "", after = "", ok = false;
  await vault.process(file, (data) => {
    before = data;
    const next = removeExactBlockText(data, line, expectedText);
    if (next == null) return data;
    ok = true;
    after = next;
    return next;
  });
  return { ok, before, after };
}
async function restoreExact(vault, file, expectedCurrent, original) {
  let ok = false;
  await vault.process(file, (data) => {
    if (data !== expectedCurrent) return data;
    ok = true;
    return original;
  });
  return ok;
}
async function ensureFolder(vault, folder) {
  const clean = trimSlashes(folder);
  if (!clean || vault.getAbstractFileByPath(clean)) return;
  try {
    await vault.createFolder(clean);
  } catch {
  }
}
async function appendLine(vault, filePath, headerIfCreate, line, emptyOnUndo = "") {
  let f = vault.getAbstractFileByPath(filePath), created = false, before = "", after = "";
  if (!f) {
    const dir = filePath.split("/").slice(0, -1).join("/");
    if (dir) await ensureFolder(vault, dir);
    after = (headerIfCreate || "") + line + "\n";
    f = await vault.create(filePath, after);
    created = true;
  } else {
    await vault.process(f, (data) => {
      before = data;
      const trimmed = data.replace(/\n+$/, "");
      after = (trimmed ? trimmed + "\n" : "") + line + "\n";
      return after;
    });
  }
  return {
    file: f,
    created,
    before,
    after,
    undo: async () => created ? vault.process(f, () => emptyOnUndo) : restoreExact(vault, f, after, before)
  };
}

// src/pool.js
var nowMs = () => typeof performance !== "undefined" ? performance.now() : Date.now();
var allCards = (pool) => [...pool?.card || [], ...pool?.cloze || []];
var CardPool = class {
  constructor(plugin) {
    this.plugin = plugin;
    this.cache = null;
  }
  excludeList() {
    return split(this.plugin.settings.excludeFolders);
  }
  privateRe() {
    const names = split(this.plugin.settings.privateLinks);
    return names.length ? new RegExp(`\\[\\[(?:[^\\]|]*/)?(?:${names.map(escapeRe).join("|")})(?:[|#\\]])`) : null;
  }
  langOn() {
    return !!(String(this.plugin.settings.langPattern).trim() || this.plugin.settings.langGuess);
  }
  // 日记：文件夹和日期格式跟核心「日记」插件（设置里填了文件夹就用填的）
  dailyCfg() {
    const o = this.plugin.app.internalPlugins?.getPluginById?.("daily-notes")?.instance?.options || {};
    return {
      folder: trimSlashes(this.plugin.settings.journalFolder || o.folder || ""),
      format: o.format || "YYYY-MM-DD"
    };
  }
  journalDate(file) {
    const { folder, format } = this.dailyCfg();
    if (folder && !file.path.startsWith(folder + "/")) return null;
    const d = (0, import_obsidian2.moment)(file.basename, format, true);
    return d.isValid() ? d : null;
  }
  async allKnowledge() {
    return allCards(await this.walk());
  }
  // 卡池：#card 卡片、==挖空== 所在的列表项（连同子项）。全库扫一遍要读文件，结果留 10 分钟
  async walk() {
    if (this.cache && Date.now() - this.cache.at < POOL_TTL_MS) return this.cache;
    const p = this.plugin, mc = p.app.metadataCache;
    const ex = this.excludeList(), priv = this.privateRe();
    const inboxDir = trimSlashes(p.settings.inboxFolder || "");
    const isInbox = (fp) => !!inboxDir && (fp === inboxDir || fp.startsWith(inboxDir + "/"));
    const isEx = (fp) => ex.some((x) => fp === x || fp.startsWith(withTrailingSlash(x)));
    const typeRules = parseCardTypes(p.settings.cardTypes);
    const pool = { card: [], cloze: [], inbox: [], tutor: [], at: Date.now() };
    let langRe = null;
    try {
      langRe = String(p.settings.langPattern).trim() ? new RegExp(p.settings.langPattern) : null;
    } catch (e) {
      console.warn("[card-walk] 语言类规则写错了", e);
    }
    const langExcept = new Set(split(p.settings.langExcept));
    const langName = (n2) => !!langRe && langRe.test(n2) && !langExcept.has(n2);
    const knowledge = split(p.settings.knowledgeFolders).map(withTrailingSlash);
    let n = 0, lastYield = nowMs();
    for (const f of p.app.vault.getMarkdownFiles()) {
      const inInbox = isInbox(f.path);
      if (!inInbox && isEx(f.path)) continue;
      if (inInbox && f.basename.startsWith("_")) continue;
      if (++n % 64 === 0 && nowMs() - lastYield >= 16) {
        await sleep(0);
        lastYield = nowMs();
      }
      const raw = await p.app.vault.cachedRead(f);
      if (!CARD_TAG_DETECT_RE.test(raw) && !CLOZE_DETECT_RE.test(raw) && !(inInbox && /#ct\/tutor(?![\w-])/i.test(raw))) continue;
      const L = raw.split("\n");
      const c = mc.getFileCache(f) || {};
      const items = c.listItems || [];
      const jd = this.journalDate(f), born = jd ? jd.valueOf() : f.stat.ctime;
      const dIso = inInbox ? (0, import_obsidian2.moment)(f.basename, "YYYY-MM-DD", true) : null;
      const draftDateIso = inInbox ? dIso.isValid() ? f.basename : (0, import_obsidian2.moment)(f.stat.ctime).format("YYYY-MM-DD") : "";
      const draftAt = inInbox ? dIso.isValid() ? dIso.valueOf() : f.stat.ctime : born;
      const skip = /* @__PURE__ */ new Set();
      for (const sec of c.sections || []) {
        if (sec.type === "code" || sec.type === "yaml") {
          for (let i = sec.position.start.line; i <= sec.position.end.line; i++) skip.add(i);
        }
      }
      const owner = Array.from({ length: L.length }, () => null), endOf = listEnds(items);
      for (const sec of c.sections || []) {
        for (let i = sec.position.start.line; i <= sec.position.end.line && i < L.length; i++) {
          owner[i] = { s: sec.position.start.line, e: sec.position.end.line };
        }
      }
      for (const it of items) {
        const st = it.position.start.line;
        for (let i = st; i <= it.position.end.line && i < L.length; i++) owner[i] = st;
      }
      const blockAt = (k) => {
        const o = owner[k];
        if (o == null) return { s: k, e: k };
        return typeof o === "number" ? { s: o, e: endOf.get(o) } : o;
      };
      const linksAt = /* @__PURE__ */ new Map();
      for (const l of c.links || []) {
        const k = l.position.start.line;
        if (!linksAt.has(k)) linksAt.set(k, []);
        linksAt.get(k).push(l.link.split("|")[0].split("#")[0].trim());
      }
      const lineItem = new Map(items.map((x) => [x.position.start.line, x]));
      const chain = (s0) => {
        const out = [s0];
        let x = lineItem.get(s0), d = 0;
        while (x && x.parent >= 0 && x.parent !== x.position.start.line && d++ < 30) {
          out.push(x.parent);
          x = lineItem.get(x.parent);
        }
        return out;
      };
      const collectBlockLinks = (s0, e0) => {
        const lines = [...chain(s0)];
        for (let k2 = s0 + 1; k2 <= e0; k2++) lines.push(k2);
        return lines.flatMap((k2) => linksAt.get(k2) || []);
      };
      const isLang = (kind, s0, e0, text) => {
        const names = collectBlockLinks(s0, e0);
        if (names.some(langName)) return true;
        if (!p.settings.langGuess || kind !== "cloze") return false;
        if (knowledge.length && names.some((x) => {
          const dest = mc.getFirstLinkpathDest(x, f.path)?.path;
          return dest && knowledge.some((k) => dest.startsWith(k));
        })) return false;
        return isForeignText(text, names.length > 0);
      };
      const ctxOf = (s0) => chain(s0).slice(1).reverse().map((k) => ({
        line: k,
        text: stripBlockId(cardText(L[k] || "").replace(LIST_PREFIX_RE, "")).trim()
      })).filter((x) => x.text);
      const seen = /* @__PURE__ */ new Set(), taken = [], inboxCards = [];
      const targetBucket = (kind) => inInbox ? inboxCards : pool[kind];
      const add = (kind, k) => {
        const b = blockAt(k);
        if (seen.has(b.s) || taken.some((r) => b.s > r.s && b.s <= r.e)) return;
        seen.add(b.s);
        taken.push(b);
        const text = L.slice(b.s, b.e + 1).join("\n");
        if (plain(text).length < 6 || priv && priv.test(text)) return;
        const ch = chain(b.s);
        const links = [...new Set(collectBlockLinks(b.s, b.e).map((x) => x.split("/").pop().toLowerCase()))];
        targetBucket(kind).push({
          kind,
          file: f,
          line: b.s,
          end: b.e,
          text,
          lang: isLang(kind, b.s, b.e, text),
          ctx: ctxOf(b.s),
          at: inInbox ? draftAt : born,
          links,
          type: detectCardType(L, ch, typeRules)?.name || null
        });
      };
      if (inInbox) {
        L.forEach((line, k) => {
          if (skip.has(k) || !isTutorQueueLine(line)) return;
          pool.tutor.push({
            file: f,
            line: k,
            text: line,
            summary: plain(stripCognitiveMarks(line.replace(/^\s*-\s+\[\s\]\s+/, ""))),
            meta: parseCwMeta(line),
            at: draftAt
          });
        });
      }
      L.forEach((line, k) => {
        if (!skip.has(k) && !(inInbox && isTutorQueueLine(line)) && CARD_TAG_DETECT_RE.test(line)) add("card", k);
      });
      L.forEach((line, k) => {
        if (!skip.has(k) && !(inInbox && isTutorQueueLine(line)) && CLOZE_DETECT_RE.test(line) && !CARD_TAG_DETECT_RE.test(line)) add("cloze", k);
      });
      if (inInbox && inboxCards.length) {
        const groups = /* @__PURE__ */ new Map();
        for (const card of inboxCards) {
          const root = chain(card.line).at(-1);
          if (!groups.has(root)) groups.set(root, []);
          groups.get(root).push(card);
        }
        for (const [rootLine, cards] of groups) {
          const o = owner[rootLine];
          const baseEnd = typeof o === "number" ? endOf.get(rootLine) : o ? o.e : rootLine;
          const rootEnd = Math.max(baseEnd, ...cards.map((g) => g.end));
          const rootText = L.slice(rootLine, rootEnd + 1).join("\n");
          const blankCount = cards.reduce((sum, g) => sum + (g.kind === "cloze" ? extractClozeBlanks(g.text).length : 0), 0);
          const hasLink = collectBlockLinks(rootLine, rootEnd).length > 0 || /\[\[[^\]]+\]\]/.test(stripCognitiveMarks(rootText));
          const type = cards.find((g) => g.type)?.type || detectCardType(L, [rootLine], typeRules)?.name || null;
          pool.inbox.push({
            file: f,
            line: rootLine,
            end: rootEnd,
            text: rootText,
            meta: parseCwMeta(rootText),
            cardCount: cards.length,
            blankCount,
            hasLink,
            type,
            cards,
            at: draftAt,
            dateIso: draftDateIso
          });
        }
      }
    }
    this.cache = pool;
    return pool;
  }
  // 抽卡权重：几项相乘，全是 1 就是纯随机
  drawWeigher(notes) {
    const p = this.plugin, s = p.settings;
    const recent = posNum(s.recentBoost), link = posNum(s.linkBoost), late = posNum(s.dueBoost), now = Date.now();
    const hot = new Set(split(s.boostLinks).map((x) => x.toLowerCase()));
    const keyOf = (it) => p.scheduler ? p.scheduler.noteKey(it) : p.ankiClient.nidOf(it);
    return (it) => (1 + (recent - 1) * Math.pow(0.5, Math.max(0, now - it.at) / RECENT_HALF_LIFE_MS)) * (it.links?.some((x) => hot.has(x)) ? link : 1) * posNum(s.subjectBoost?.[p.subjects.of(it)]) * (it.type ? posNum(s.typeBoost?.[it.type], 0.1, 1) : 1) * (late > 1 ? Math.pow(late, notes?.late.get(keyOf(it)) || 0) : 1);
  }
  // 把一张卡变回普通文字：改之前核对原文没变；返回撤销回调交由视图展示通知
  async uncard(it) {
    const next = stripCardMarks(it.text, it.kind);
    if (next == null) return { ok: false, reason: "noMark" };
    const vault = this.plugin.app.vault;
    const res = await swapExactBlock(vault, it.file, it.line, it.text, next);
    if (!res.ok) return { ok: false, reason: "changed" };
    this.cache = null;
    let schedRes = null;
    if (this.plugin.scheduler) {
      try {
        schedRes = await this.plugin.scheduler.suspendNote(it);
      } catch {
      }
    } else {
      const canSuspend = !this.plugin.mobile && this.plugin.settings.ankiReview && typeof this.plugin.ankiClient?.suspendNote === "function";
      const nid = canSuspend ? this.plugin.ankiClient.nidOf(it) : null;
      if (nid) {
        try {
          schedRes = await this.plugin.ankiClient.suspendNote(nid);
        } catch {
        }
      }
    }
    return {
      ok: true,
      undo: async () => {
        if (!await restoreExact(vault, it.file, res.after, res.before)) return false;
        if (schedRes?.undo) {
          try {
            await schedRes.undo();
          } catch {
          }
        }
        this.cache = null;
        return true;
      }
    };
  }
};

// src/tracker.js
var import_obsidian3 = require("obsidian");
var todayKey = () => (0, import_obsidian3.moment)().format("YYYY-MM-DD");
var dayStartMs = () => (0, import_obsidian3.moment)().startOf("day").valueOf();
var ReviewTracker = class {
  constructor(plugin) {
    this.plugin = plugin;
    this.paused = false;
    this.mark = Date.now();
    this.reviewSession = null;
    this.reviewTimer = null;
    this.lastReview = null;
  }
  goalTarget() {
    return Math.max(1, Number(this.plugin.settings.reviewGoal) || 20);
  }
  // 某天刷了几张：这台设备的 + 中转站上别的设备的
  dayCount(d) {
    const p = this.plugin;
    let n = p.local.goalHist?.[d] || 0;
    for (const [dev, h] of Object.entries(p.sync.goalAll || {})) {
      if (dev !== p.local.dev) n += h?.[d] || 0;
    }
    return n;
  }
  goalDone() {
    return this.dayCount(todayKey());
  }
  goalTick() {
    var _a;
    const p = this.plugin, day = todayKey(), goal = this.goalTarget(), before = this.goalDone();
    const h = (_a = p.local).goalHist || (_a.goalHist = {});
    h[day] = (h[day] || 0) + 1;
    const cut = (0, import_obsidian3.moment)().subtract(60, "days").format("YYYY-MM-DD");
    for (const d of Object.keys(h)) if (d < cut) delete h[d];
    p.saveLocal();
    const views = p.views();
    for (const v of views) {
      v.updateGoal();
      v.bumpGoal();
    }
    if (before < goal && before + 1 >= goal) {
      p.onGoalMet(goal, views);
    }
  }
  // 这张卡又花了多少时间：从上一次操作（或继续计时、打开面板）算到现在，暂停的不算；一张最多 60 秒
  spend(st) {
    if (this.paused) this.setPaused(false);
    const now = Date.now();
    st.ms = (st.ms || 0) + Math.max(0, Math.min(now - this.mark, CARD_MAX_MS - (st.ms || 0)));
    this.mark = now;
  }
  tick(st, kind, ease) {
    if (!st.goal) {
      st.goal = true;
      this.goalTick();
    }
    if (!this.plugin.settings.reviewLog) return;
    const s = this.reviewSession || (this.reviewSession = { start: Date.now(), end: Date.now(), answer: 0, again: 0, look: 0, ms: 0 });
    s.ms += (st.ms || 0) - (st.logged || 0);
    st.logged = st.ms;
    if (kind === "look" && !st.counted) {
      s.look++;
      st.counted = "look";
    }
    if (kind === "answer" && st.counted !== "answer") {
      if (st.counted === "look") s.look--;
      s.answer++;
      if (ease === 1) s.again++;
      st.counted = "answer";
    }
    s.end = Date.now();
    clearTimeout(this.reviewTimer);
    this.reviewTimer = setTimeout(() => this.flush(), SESSION_IDLE_MS);
  }
  // 暂停：这一轮当场记进日记，回来另起一行（不和暂停前那行合并）
  async setPaused(on) {
    this.paused = on;
    if (!on) this.mark = Date.now();
    for (const v of this.plugin.views()) v.updatePause();
    if (on) {
      await this.flush();
      this.lastReview = null;
    }
  }
  // 日记路径和「今天」：装了螺旋日程（nautilus-spiral）就跟它一致（凌晨分界前算前一天），否则按核心「日记」插件的设置
  businessMoment(ts = Date.now()) {
    const ns = this.plugin.app.plugins?.plugins?.["nautilus-spiral"];
    const m = (0, import_obsidian3.moment)(ts);
    if (ns?.settings?.dayCutoff != null || ns?.today && ns?.journalPath) {
      const cut = ns.settings?.dayCutoff ?? 0;
      if (m.hours() * 60 + m.minutes() < cut * 60) m.subtract(1, "day");
    }
    return m.startOf("day");
  }
  businessDay(ts = Date.now()) {
    return this.businessMoment(ts).format("YYYY-MM-DD");
  }
  journalPath(ts) {
    const ns = this.plugin.app.plugins?.plugins?.["nautilus-spiral"];
    const m = this.businessMoment(ts);
    if (ns?.today && ns?.journalPath) return ns.journalPath(m);
    const { folder, format } = this.plugin.poolService.dailyCfg();
    return (folder ? folder + "/" : "") + m.format(format) + ".md";
  }
  async flush() {
    clearTimeout(this.reviewTimer);
    this.reviewTimer = null;
    const s = this.reviewSession;
    this.reviewSession = null;
    if (!s || !(s.answer + s.look)) return;
    const path = this.journalPath(s.start);
    const last = this.lastReview;
    const merge = last && last.path === path && s.start - last.end < SESSION_MERGE_MS;
    const hm = (ts) => (0, import_obsidian3.moment)(ts).format("HH:mm");
    const tpl = String(this.plugin.settings.reviewLogTemplate || "").trim() || t("logTpl");
    const lineOf = (x) => {
      const mins = Math.max(1, Math.round((x.ms || 0) / 6e4));
      const parts = [
        x.answer ? t("logAns", { n: x.answer }) : "",
        x.again ? t("logAgain", { n: x.again }) : "",
        x.look ? t("logLook", { n: x.look }) : ""
      ].filter(Boolean);
      return "- " + tpl.replace(/\{start\}/g, hm(x.end - mins * 60 * 1e3)).replace(/\{end\}/g, hm(x.end)).replace(/\{n\}/g, String(x.answer + x.look)).replace(/\{detail\}/g, parts.join(" · "));
    };
    const tot = merge ? {
      start: last.start,
      end: s.end,
      answer: last.answer + s.answer,
      again: last.again + s.again,
      look: last.look + s.look,
      ms: (last.ms || 0) + s.ms
    } : null;
    let wrote = { ...s, line: lineOf(s) };
    try {
      const vault = this.plugin.app.vault;
      let f = vault.getAbstractFileByPath(path);
      if (!f) f = await vault.create(path, wrote.line + "\n");
      else await vault.process(f, (data) => {
        const L = data.split("\n");
        const at = merge ? L.indexOf(last.line) : -1;
        if (at >= 0) {
          wrote = { ...tot, line: lineOf(tot) };
          L[at] = wrote.line;
          return L.join("\n");
        }
        let i = 0;
        if (L[0] === "---") {
          const e = L.indexOf("---", 1);
          if (e > 0) i = e + 1;
        }
        L.splice(i, 0, wrote.line);
        return L.join("\n");
      });
      this.lastReview = { ...wrote, path };
    } catch (e) {
      console.warn("[card-walk] 复习计时", e);
      new import_obsidian3.Notice(t("logFail", { e: e.message || e }));
    }
  }
};

// src/fsrs.js
var DAY_MS = 864e5;
var MIN_S = 1e-3;
var MAX_S = 36500;
var FSRS6_DEFAULTS = [
  0.212,
  1.2931,
  2.3065,
  8.2956,
  6.4133,
  0.8334,
  3.0194,
  1e-3,
  1.8722,
  0.1666,
  0.796,
  1.4835,
  0.0614,
  0.2629,
  1.6483,
  0.6014,
  1.8729,
  0.5425,
  0.0912,
  0.0658,
  0.1542
];
var clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
function parseNumList(raw) {
  if (Array.isArray(raw)) return raw.map(Number).filter(Number.isFinite);
  const s = String(raw ?? "").trim();
  return s ? s.split(/[,，\s]+/).map(Number).filter(Number.isFinite) : [];
}
function normalizeWeights(raw) {
  const nums = parseNumList(raw);
  if (nums.length === 21) return [...nums];
  if (nums.length === 19) return [...nums, 0, 0.5];
  return [...FSRS6_DEFAULTS];
}
function isValidWeightsInput(raw) {
  if (Array.isArray(raw)) return (raw.length === 19 || raw.length === 21) && raw.every(Number.isFinite);
  const s = String(raw ?? "").trim();
  if (!s) return true;
  const parts = s.split(/[,，\s]+/).filter(Boolean);
  const nums = parts.map(Number);
  if (nums.length !== 19 && nums.length !== 21 || nums.some((n) => !Number.isFinite(n))) return false;
  return nums.length === 19 || nums[20] > 0;
}
function parseSteps(raw, fallback = [6e4, 6e5]) {
  if (raw == null) return [...fallback];
  const s = String(raw).trim();
  if (!s) return [];
  const mul = { s: 1e3, m: 6e4, h: 36e5, d: DAY_MS };
  return s.split(/[,，\s]+/).map((p) => {
    const m = p.match(/^(\d+(?:\.\d+)?)([smhd])?$/i);
    return m ? Math.max(1e3, Math.round(Number(m[1]) * mul[(m[2] || "m").toLowerCase()])) : 0;
  }).filter((x) => x > 0);
}
function decayFactor(w) {
  const decay = Math.max(0.01, Number(w?.[20]) || 0.5);
  return { decay, factor: Math.pow(0.9, -1 / decay) - 1 };
}
function forgettingCurve(elapsedDays, stability, w = FSRS6_DEFAULTS) {
  if (stability <= 0) return 0;
  const { decay, factor } = decayFactor(w);
  return Math.pow(1 + factor * Math.max(0, elapsedDays) / stability, -decay);
}
var initStability = (g, w = FSRS6_DEFAULTS) => clamp(w[clamp(g, 1, 4) - 1], MIN_S, MAX_S);
var rawInitDifficulty = (g, w = FSRS6_DEFAULTS) => w[4] - Math.exp(w[5] * (clamp(g, 1, 4) - 1)) + 1;
var initDifficulty = (g, w = FSRS6_DEFAULTS) => clamp(rawInitDifficulty(g, w), 1, 10);
function nextDifficulty(d, g, w = FSRS6_DEFAULTS) {
  const delta = -w[6] * (g - 3);
  const damped = d + delta * (10 - d) / 9;
  return clamp(w[7] * (rawInitDifficulty(4, w) - damped) + damped, 1, 10);
}
function shortTermStability(s, g, w = FSRS6_DEFAULTS) {
  let inc = Math.exp(w[17] * (g - 3 + w[18])) * Math.pow(Math.max(MIN_S, s), -w[19]);
  if (g >= 2) inc = Math.max(1, inc);
  return clamp(s * inc, MIN_S, MAX_S);
}
function nextRecallStability(d, s, r, g, w = FSRS6_DEFAULTS) {
  const hardPen = g === 2 ? w[15] : 1, easyBon = g === 4 ? w[16] : 1;
  return clamp(s * (1 + Math.exp(w[8]) * (11 - d) * Math.pow(s, -w[9]) * (Math.exp(w[10] * (1 - r)) - 1) * hardPen * easyBon), MIN_S, MAX_S);
}
function nextForgetStability(d, s, r, w = FSRS6_DEFAULTS) {
  const sf = w[11] * Math.pow(d, -w[12]) * (Math.pow(s + 1, w[13]) - 1) * Math.exp(w[14] * (1 - r));
  const sMin = s / Math.exp(w[17] * w[18]);
  return clamp(Math.min(sf, sMin), MIN_S, MAX_S);
}
function applyFuzz(ivl, minIvl, maxIvl, fuzzRand, dayCost = null) {
  if (!fuzzRand || ivl < 2.5) return clamp(Math.round(ivl), minIvl, maxIvl);
  const d = 1 + 0.15 * Math.max(0, Math.min(ivl, 7) - 2.5) + 0.1 * Math.max(0, Math.min(ivl, 20) - 7) + 0.05 * Math.max(0, ivl - 20);
  let lo = Math.max(minIvl, Math.round(ivl - d));
  const hi = Math.min(maxIvl, Math.round(ivl + d));
  if (ivl > minIvl && lo <= minIvl) lo = Math.min(hi, minIvl + 1);
  if (dayCost) {
    let bestCost = Infinity, bestDays = [];
    for (let day = lo; day <= hi; day++) {
      const cost = dayCost(day);
      if (cost < bestCost - 1e-9) {
        bestCost = cost;
        bestDays = [day];
      } else if (Math.abs(cost - bestCost) <= 1e-9) bestDays.push(day);
    }
    return bestDays[Math.floor(clamp(fuzzRand(), 0, 0.999999) * bestDays.length)];
  }
  return lo + Math.floor(clamp(fuzzRand(), 0, 0.999999) * (hi - lo + 1));
}
function nextInterval(s, retention = 0.9, w = FSRS6_DEFAULTS, maxInterval = 36500, fuzzRand = null, minIvl = 1, dayCost = null) {
  const r = clamp(Number(retention) || 0.9, 0.7, 0.97);
  const maxI = Math.max(1, Math.round(Number(maxInterval) || 36500));
  const { decay, factor } = decayFactor(w);
  const raw = Math.max(MIN_S, s) / factor * (Math.pow(r, -1 / decay) - 1);
  return applyFuzz(raw, Math.min(minIvl, maxI), maxI, fuzzRand, dayCost);
}
function createNewCard(nowMs2 = Date.now(), addedDay = "") {
  return { s: 0, d: 0, q: 0, due: nowMs2, ivl: 0, step: 0, reps: 0, lapses: 0, last: 0, added: addedDay };
}
var hardDelay = (steps, step) => {
  if (!steps.length) return 0;
  if (step === 0) return steps.length >= 2 ? Math.round((steps[0] + steps[1]) / 2) : Math.round(steps[0] * 1.5);
  return steps[Math.min(step, steps.length - 1)];
};
function reviewCard(card, rating, nowMs2, opts = {}) {
  const g = clamp(Number(rating) || 3, 1, 4);
  const w = normalizeWeights(opts.w);
  const ret = clamp(Number(opts.retention) || 0.9, 0.7, 0.97);
  const maxI = Math.max(1, Math.round(Number(opts.maxInterval) || 36500));
  const learn = opts.learnSteps ?? [6e4, 6e5];
  const relearn = opts.relearnSteps ?? [6e5];
  const fuzz = opts.fuzzRand || null;
  const dayCost = fuzz ? opts.dayCost || null : null;
  const dueFor = opts.nextDayDueMs || ((d2) => nowMs2 + d2 * DAY_MS);
  const q = card.q ?? 0, lapsed = q === 2 && g === 1 ? 1 : 0;
  const toRev = (s, d2, ivl) => ({
    card: { ...card, s, d: d2, q: 2, step: 0, ivl, due: dueFor(ivl), reps: (card.reps || 0) + 1, lapses: (card.lapses || 0) + lapsed, last: nowMs2 },
    stepMs: 0,
    ivlDays: ivl,
    isReview: true
  });
  const toStep = (s, d2, nq, step, stepMs) => ({
    card: { ...card, s, d: d2, q: nq, step, ivl: 0, due: nowMs2 + stepMs, reps: (card.reps || 0) + 1, lapses: (card.lapses || 0) + lapsed, last: nowMs2 },
    stepMs,
    ivlDays: 0,
    isReview: false
  });
  if (q === 0) {
    const s = initStability(g, w), d2 = initDifficulty(g, w);
    if (!learn.length) {
      const againI = nextInterval(initStability(1, w), ret, w, maxI, g === 1 ? fuzz : null, 1, g === 1 ? dayCost : null);
      const hardI2 = nextInterval(initStability(2, w), ret, w, maxI, g === 2 ? fuzz : null, againI, g === 2 ? dayCost : null);
      const goodI2 = nextInterval(initStability(3, w), ret, w, maxI, g === 3 ? fuzz : null, hardI2, g === 3 ? dayCost : null);
      const easyI2 = nextInterval(initStability(4, w), ret, w, maxI, g === 4 ? fuzz : null, Math.min(maxI, goodI2 + 1), g === 4 ? dayCost : null);
      return toRev(s, d2, g === 1 ? againI : g === 2 ? hardI2 : g === 3 ? goodI2 : easyI2);
    }
    if (g === 4) {
      const goodI2 = nextInterval(initStability(3, w), ret, w, maxI, null, 1);
      return toRev(s, d2, nextInterval(s, ret, w, maxI, fuzz, Math.min(maxI, goodI2 + 1), dayCost));
    }
    if (g === 1) return toStep(s, d2, 1, 0, learn[0]);
    if (g === 2) return toStep(s, d2, 1, 0, hardDelay(learn, 0));
    if (learn.length === 1) return toRev(s, d2, nextInterval(s, ret, w, maxI, fuzz, 1, dayCost));
    return toStep(s, d2, 1, 1, learn[1]);
  }
  const elapsed = card.last ? opts.dayDiff ? Math.max(0, Math.round(opts.dayDiff(card.last, nowMs2))) : Math.max(0, Math.floor((nowMs2 - card.last) / DAY_MS)) : Math.max(0, Math.round(card.ivl || 0));
  const sCur = clamp(card.s || MIN_S, MIN_S, MAX_S), dCur = clamp(card.d || initDifficulty(3, w), 1, 10);
  if (q === 1 || q === 3) {
    const steps = q === 3 ? relearn : learn;
    const r2 = forgettingCurve(elapsed, sCur, w);
    const upd = (x) => elapsed === 0 ? shortTermStability(sCur, x, w) : x === 1 ? nextForgetStability(dCur, sCur, r2, w) : nextRecallStability(dCur, sCur, r2, x, w);
    const s = upd(g), d2 = nextDifficulty(dCur, g, w);
    if (!steps.length || g === 4) {
      const goodI2 = nextInterval(upd(3), ret, w, maxI, null, 1);
      const minI = g === 4 ? Math.min(maxI, goodI2 + 1) : 1;
      return toRev(s, d2, nextInterval(s, ret, w, maxI, fuzz, minI, dayCost));
    }
    const curStep = card.step || 0;
    if (g === 1) return toStep(s, d2, q, 0, steps[0]);
    if (g === 2) return toStep(s, d2, q, curStep, hardDelay(steps, curStep));
    const nextStep = curStep + 1;
    return nextStep >= steps.length ? toRev(s, d2, nextInterval(s, ret, w, maxI, fuzz, 1, dayCost)) : toStep(s, d2, q, nextStep, steps[nextStep]);
  }
  const r = forgettingCurve(elapsed, sCur, w), d = nextDifficulty(dCur, g, w);
  if (g === 1) {
    const s = elapsed === 0 ? shortTermStability(sCur, 1, w) : nextForgetStability(dCur, sCur, r, w);
    return !relearn.length ? toRev(s, d, nextInterval(s, ret, w, maxI, fuzz, 1, dayCost)) : toStep(s, d, 3, 0, relearn[0]);
  }
  const updRev = (x) => elapsed === 0 ? shortTermStability(sCur, x, w) : nextRecallStability(dCur, sCur, r, x, w);
  const hardS = updRev(2), goodS = updRev(3), easyS = updRev(4);
  const hardI = nextInterval(hardS, ret, w, maxI, g === 2 ? fuzz : null, 1, g === 2 ? dayCost : null);
  const goodI = nextInterval(goodS, ret, w, maxI, g === 3 ? fuzz : null, hardI, g === 3 ? dayCost : null);
  const easyI = nextInterval(easyS, ret, w, maxI, g === 4 ? fuzz : null, Math.min(maxI, goodI + 1), g === 4 ? dayCost : null);
  return toRev(g === 2 ? hardS : g === 3 ? goodS : easyS, d, g === 2 ? hardI : g === 3 ? goodI : easyI);
}
function formatShortDuration(res, isZh) {
  if (res.isReview) {
    const d = res.ivlDays;
    if (d >= 365) return `${(d / 365).toFixed(1)}${isZh ? "年" : "y"}`;
    if (d >= 30) return `${(d / 30).toFixed(1)}${isZh ? "月" : "mo"}`;
    return `${d}${isZh ? "天" : "d"}`;
  }
  const s = Math.max(1, Math.round((res.stepMs || 6e4) / 1e3));
  if (s < 60) return `${s}s`;
  const m = Math.round(s / 60);
  return m < 60 ? `${m}m` : `${Math.round(m / 60)}h`;
}
function previewRatings(card, nowMs2, opts, isZh) {
  const out = {}, noFuzz = { ...opts, fuzzRand: null };
  for (const g of [1, 2, 3, 4]) out[g] = formatShortDuration(reviewCard(card, g, nowMs2, noFuzz), isZh);
  return out;
}
function isoDayNum(iso) {
  const [y, m, d] = String(iso || "").split("-").map(Number);
  return y ? Math.floor(Date.UTC(y, (m || 1) - 1, d || 1) / DAY_MS) : 0;
}
function memoryStateFromSm2(easeFactor, interval, sm2Retention = 0.9, w = FSRS6_DEFAULTS) {
  const weights = normalizeWeights(w);
  const { decay, factor } = decayFactor(weights);
  const ret = clamp(Number(sm2Retention) || 0.9, 0.7, 0.97);
  const ivl = Math.max(MIN_S, Number(interval) || MIN_S);
  const s = clamp(ivl * factor / (Math.pow(ret, -1 / decay) - 1), MIN_S, MAX_S);
  const ef = Math.max(1.3, Number(easeFactor) || 2.5);
  const denom = Math.exp(weights[8]) * Math.pow(s, -weights[9]) * Math.expm1((1 - ret) * weights[10]);
  const rawD = denom > 0 ? 11 - (ef - 1) / denom : NaN;
  const d = Number.isFinite(rawD) ? clamp(rawD, 1, 10) : clamp(10 - (ef * 1e3 - 1300) / 150, 1, 10);
  return { s, d };
}
function parseSubjectWeights(raw) {
  const map = /* @__PURE__ */ new Map();
  for (const line of String(raw ?? "").split("\n")) {
    const s = line.trim();
    if (!s || s.startsWith("#")) continue;
    const idx = s.search(/[:：]/);
    if (idx <= 0) continue;
    const name = s.slice(0, idx).trim(), rest = s.slice(idx + 1).trim();
    if (name && rest && isValidWeightsInput(rest)) map.set(name, normalizeWeights(rest));
  }
  return map;
}
function isValidSubjectWeightsInput(raw) {
  const lines = String(raw ?? "").split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
  return lines.every((line) => {
    const idx = line.search(/[:：]/);
    return idx > 0 && !!line.slice(0, idx).trim() && !!line.slice(idx + 1).trim() && isValidWeightsInput(line.slice(idx + 1));
  });
}
var DAY_ALIASES = {
  "0": 0,
  "7": 0,
  sun: 0,
  sunday: 0,
  "周日": 0,
  "周天": 0,
  "星期日": 0,
  "星期天": 0,
  "日": 0,
  "天": 0,
  "1": 1,
  mon: 1,
  monday: 1,
  "周一": 1,
  "星期一": 1,
  "一": 1,
  "2": 2,
  tue: 2,
  tues: 2,
  tuesday: 2,
  "周二": 2,
  "星期二": 2,
  "二": 2,
  "3": 3,
  wed: 3,
  wednesday: 3,
  "周三": 3,
  "星期三": 3,
  "三": 3,
  "4": 4,
  thu: 4,
  thur: 4,
  thursday: 4,
  "周四": 4,
  "星期四": 4,
  "四": 4,
  "5": 5,
  fri: 5,
  friday: 5,
  "周五": 5,
  "星期五": 5,
  "五": 5,
  "6": 6,
  sat: 6,
  saturday: 6,
  "周六": 6,
  "星期六": 6,
  "六": 6
};
function parseEasyDays(raw) {
  const out = /* @__PURE__ */ new Set();
  for (const tok of String(raw ?? "").trim().toLowerCase().split(/[,，、\s]+/).filter(Boolean)) {
    if (tok in DAY_ALIASES) out.add(DAY_ALIASES[tok]);
  }
  return out;
}
var csvCell = (v) => {
  const s = String(v ?? "");
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
function formatRevlogCsv(revlog) {
  const rows = [...revlog || []].filter((r) => Array.isArray(r) && r.length >= 4).sort((a, b) => a[0] - b[0]);
  const seen = /* @__PURE__ */ new Set(), lines = ["card_id,review_time,review_rating,review_state,review_duration"];
  for (const r of rows) {
    const cid = String(r[1]), hasState = r.length >= 6 && r[5] != null;
    const st = hasState ? clamp(Number(r[5]) || 1, 1, 3) : seen.has(cid) ? 2 : 1;
    seen.add(cid);
    lines.push(`${csvCell(cid)},${Math.round(Number(r[0]) || 0)},${clamp(Number(r[2]) || 3, 1, 4)},${st},${Math.max(0, Math.round(Number(r[3]) || 0))}`);
  }
  return lines.join("\n") + "\n";
}

// src/local-scheduler.js
var emptyState = () => ({ v: 1, updatedAt: 0, cards: {}, byDay: {}, revlog: [] });
function mergeState(disk, local) {
  const a = disk || emptyState(), b = local || emptyState();
  const cards = { ...a.cards };
  for (const [k, rv] of Object.entries(b.cards || {})) {
    const dv = cards[k];
    if (!dv || (rv.last || 0) > (dv.last || 0) || (rv.last || 0) === (dv.last || 0) && (rv.reps || 0) >= (dv.reps || 0)) {
      cards[k] = rv;
    }
  }
  const byDay = { ...a.byDay };
  for (const [d, n] of Object.entries(b.byDay || {})) byDay[d] = Math.max(byDay[d] || 0, Number(n) || 0);
  const seen = /* @__PURE__ */ new Map();
  for (const row of [...a.revlog || [], ...b.revlog || []]) {
    if (Array.isArray(row) && row.length >= 4) seen.set(`${row[0]}:${row[1]}`, row);
  }
  const revlog = [...seen.values()].sort((x, y) => x[0] - y[0]).slice(-FSRS_REVLOG_CAP);
  return { v: 1, updatedAt: Math.max(a.updatedAt || 0, b.updatedAt || 0), cards, byDay, revlog };
}
var LocalScheduler = class {
  constructor(plugin) {
    this.plugin = plugin;
    this.enabled = true;
    this.canAnswer = true;
    this.canSuspendCard = true;
    this.state = emptyState();
    this.loaded = false;
    this.saveTimer = null;
    this.pacingCache = null;
    this._keyCache = /* @__PURE__ */ new WeakMap();
  }
  statePath() {
    const dir = trimSlash(this.plugin.manifest?.dir || "");
    return dir ? `${dir}/${FSRS_STATE_FILE}` : FSRS_STATE_FILE;
  }
  async init() {
    if (this.loaded) return;
    this.loaded = true;
    const ad = this.plugin.app?.vault?.adapter, p = this.statePath();
    if (!ad?.exists || !ad?.read) return;
    try {
      if (await ad.exists(p)) {
        const disk = JSON.parse(await ad.read(p));
        this.state = mergeState(disk, this.state);
      }
    } catch (e) {
      console.warn("[card-walk] 读取本地 FSRS 状态失败", e);
    }
  }
  scheduleSave() {
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.flush().catch((e) => console.warn("[card-walk] 保存 FSRS 状态", e)), FSRS_SAVE_DEBOUNCE_MS);
  }
  async flush() {
    clearTimeout(this.saveTimer);
    this.saveTimer = null;
    const ad = this.plugin.app?.vault?.adapter, p = this.statePath();
    if (!ad?.write) return;
    const dir = p.includes("/") ? p.split("/").slice(0, -1).join("/") : "";
    if (dir && ad.exists && !await ad.exists(dir)) await ad.mkdir?.(dir);
    if (ad.exists && ad.read && await ad.exists(p)) {
      try {
        this.state = mergeState(JSON.parse(await ad.read(p)), this.state);
      } catch {
      }
    }
    this.state.updatedAt = Date.now();
    await ad.write(p, JSON.stringify(this.state));
  }
  resolveWeights(subject = "") {
    const s = this.plugin.settings;
    if (subject) {
      const bySubj = parseSubjectWeights(s.fsrsSubjectWeights);
      if (bySubj.has(subject)) return bySubj.get(subject);
    }
    return normalizeWeights(s.fsrsWeights);
  }
  buildDayCost(todayBiz, day0, activeCardId) {
    const s = this.plugin.settings;
    const counts = /* @__PURE__ */ new Map();
    for (const [cid, rec] of Object.entries(this.state.cards)) {
      if (cid === activeCardId || rec?.q !== 2 || rec.buriedDay === todayBiz) continue;
      const off = Math.round((rec.due - day0) / DAY_MS);
      counts.set(off, (counts.get(off) || 0) + 1);
    }
    const todayNum = isoDayNum(todayBiz);
    const easyDays = parseEasyDays(s.fsrsEasyDays);
    return (d) => {
      const dow = new Date((todayNum + d) * DAY_MS).getUTCDay();
      return ((counts.get(d) || 0) + 1) / (easyDays.has(dow) ? 0.5 : 1);
    };
  }
  fsrsOpts(nowMs2 = Date.now(), cardId = "", reps = 0, withFuzz = false, subject = "") {
    const s = this.plugin.settings, tr = this.plugin.tracker;
    const biz = tr.businessDay(nowMs2);
    const day0 = tr.businessMoment(nowMs2).valueOf();
    const useFuzz = !!(withFuzz && s.fsrsFuzz !== false);
    return {
      w: this.resolveWeights(subject),
      retention: s.fsrsRetention ?? 0.9,
      maxInterval: s.fsrsMaxInterval ?? 36500,
      learnSteps: parseSteps(s.fsrsLearnSteps, [6e4, 6e5]),
      relearnSteps: parseSteps(s.fsrsRelearnSteps, [6e5]),
      nextDayDueMs: (days) => day0 + days * DAY_MS,
      dayDiff: (fromMs, toMs) => Math.max(0, isoDayNum(tr.businessDay(toMs)) - isoDayNum(tr.businessDay(fromMs))),
      fuzzRand: useFuzz ? rng(`${cardId}#${reps}#${biz}`) : null,
      dayCost: useFuzz ? this.buildDayCost(biz, day0, cardId) : null
    };
  }
  noteKey(it) {
    const c = this.plugin.app?.metadataCache?.getFileCache(it.file) || null;
    const hit = this._keyCache.get(it);
    if (hit && hit.c === c) return hit.key;
    const end = it.end ?? it.line, cand = [];
    it.text.split("\n").forEach((l, i) => {
      const id = extractBlockId(l);
      if (id) cand.push({ id, line: it.line + i });
    });
    for (const [id, b] of Object.entries(c?.blocks || {})) {
      if (b.position.start.line >= it.line && b.position.start.line <= end + 1) cand.push({ id, line: b.position.start.line });
    }
    const rank = (x) => x.line === it.line ? 0 : x.line === end + 1 ? 1 : 2;
    cand.sort((a, b) => rank(a) - rank(b) || a.line - b.line);
    const key = cand[0]?.id ? `b:${it.file.path}#${cand[0].id.toLowerCase()}` : `h:${it.file.path}#${fnv(cardText(it.text))}`;
    this._keyCache.set(it, { c, key });
    return key;
  }
  subCardsOf(it) {
    const nk = this.noteKey(it);
    if (it.kind === "cloze") {
      const nums = clozeNumbers(it.text);
      return (nums.length ? nums : [1]).map((n) => ({ cardId: `${nk}:${n - 1}`, ord: n - 1, _clozeNum: n, _reverse: false }));
    }
    return isReversedCard(it.text) ? [0, 1].map((ord) => ({ cardId: `${nk}:${ord}`, ord, _clozeNum: null, _reverse: ord === 1 })) : [{ cardId: `${nk}:0`, ord: 0, _clozeNum: null, _reverse: false }];
  }
  isDue(rec, nowMs2, todayEndMs, todayBiz) {
    if (!rec || rec.q === -1 || rec.buriedDay === todayBiz || rec.q === 0) return false;
    return rec.q === 2 ? rec.due < todayEndMs : rec.due <= nowMs2;
  }
  async openNotes(pool) {
    if (!pool) return null;
    const now = Date.now(), tr = this.plugin.tracker, biz = tr.businessDay(now);
    const day0 = tr.businessMoment(now).valueOf(), todayEnd = day0 + DAY_MS;
    const due = /* @__PURE__ */ new Set(), open = /* @__PURE__ */ new Set(), late = /* @__PURE__ */ new Map();
    for (const it of allCards(pool)) {
      const nk = this.noteKey(it);
      for (const sc of this.subCardsOf(it)) {
        const rec = this.state.cards[sc.cardId];
        if (rec?.q === -1 || rec?.buriedDay === biz) continue;
        if (!rec || rec.q === 0) {
          open.add(nk);
          continue;
        }
        if (this.isDue(rec, now, todayEnd, biz)) {
          due.add(nk);
          open.add(nk);
          if (rec.q === 2) {
            const ov = Math.floor((day0 - rec.due) / DAY_MS);
            const tier = ov >= 30 ? 3 : ov >= 7 ? 2 : ov >= 1 ? 1 : 0;
            if (tier > (late.get(nk) || 0)) late.set(nk, tier);
          }
        }
      }
    }
    return { due, open, late };
  }
  async inspectItem(it, { again } = {}) {
    const now = Date.now(), tr = this.plugin.tracker, biz = tr.businessDay(now);
    const day0 = tr.businessMoment(now).valueOf(), todayEnd = day0 + DAY_MS;
    const subs = this.subCardsOf(it);
    const cards = subs.map((sc) => {
      const rec = this.state.cards[sc.cardId] || createNewCard(now, biz);
      const queue = rec.buriedDay === biz ? -2 : rec.q;
      const _due = this.isDue(rec, now, todayEnd, biz);
      return { ...rec, ...sc, queue, interval: rec.ivl, _due };
    });
    const live = cards.filter((x) => x.queue >= 0);
    const card = live.find((x) => x._due) || live.find((x) => x.queue === 0) || [...live].sort((a, b) => a.due - b.due)[0] || cards[0];
    const statusText = card.queue === -1 ? t("suspended") : card.queue < -1 ? t("buried") : card.queue === 0 ? t("isNew") : card._due ? card.queue === 2 ? t("dueToday") : t("learning") : card.queue !== 2 ? t("learning") : card.due > day0 ? t("inDays", { n: Math.max(1, Math.round((card.due - day0) / DAY_MS)) }) : t("interval", { n: card.interval });
    const reviewable = card.queue === 0 || card.queue > 0 && card._due || !!again && (card.queue === 1 || card.queue === 3);
    const subject = !it.lang && this.plugin.subjects?.list?.().length ? this.plugin.subjects.of(it) : "";
    const opts = this.fsrsOpts(now, card.cardId, card.reps, false, subject);
    const _preview = reviewable ? previewRatings(card, now, opts, lang() === "zh") : null;
    const _siblings = subs.map((sc) => sc.cardId).filter((id) => id !== card.cardId);
    return {
      ok: true,
      statusText,
      card: { ...card, _preview, _subject: subject, _siblings },
      reviewable,
      targetCloze: cards.length > 1 && it.kind === "cloze" ? card._clozeNum : null,
      reverse: !!card._reverse,
      off: !reviewable
    };
  }
  async answer(card, ease, durSec) {
    var _a;
    const now = Date.now(), biz = this.plugin.tracker.businessDay(now);
    const prev = this.state.cards[card.cardId] || createNewCard(now, biz);
    const clean = { s: prev.s, d: prev.d, q: prev.q, due: prev.due, ivl: prev.ivl, step: prev.step, reps: prev.reps, lapses: prev.lapses, last: prev.last, added: prev.added || biz };
    const res = reviewCard(clean, ease, now, this.fsrsOpts(now, card.cardId, clean.reps, true, card._subject || ""));
    this.state.cards[card.cardId] = res.card;
    if (this.plugin.settings.fsrsBurySiblings && card._siblings?.length) {
      for (const sid of card._siblings) {
        const sib = (_a = this.state.cards)[sid] || (_a[sid] = createNewCard(now, biz));
        if (sib.q !== -1) sib.buriedDay = biz;
      }
    }
    this.state.byDay[biz] = (this.state.byDay[biz] || 0) + 1;
    this.state.revlog.push([now, card.cardId, ease, Math.round(durSec * 1e3), res.ivlDays, clean.q === 0 ? 1 : clamp(clean.q, 1, 3)]);
    this.scheduleSave();
    return { label: res.isReview ? t("nextDays", { n: res.ivlDays }) : t("soon") };
  }
  async suspendNote(it) {
    var _a, _b;
    const subs = this.subCardsOf(it), biz = this.plugin.tracker.businessDay(), prevs = [];
    for (const sc of subs) {
      const rec = (_a = this.state.cards)[_b = sc.cardId] || (_a[_b] = createNewCard(Date.now(), biz));
      if (rec.q !== -1) {
        prevs.push([sc.cardId, rec.q]);
        rec.pq = rec.q;
        rec.q = -1;
        rec.last = Date.now();
      }
    }
    if (prevs.length) this.scheduleSave();
    return {
      suspendedIds: prevs.map((x) => x[0]),
      undo: async () => {
        for (const [cid, pq] of prevs) {
          const rec = this.state.cards[cid];
          if (rec && rec.q === -1) {
            rec.q = rec.pq ?? pq;
            delete rec.pq;
            rec.last = Date.now();
          }
        }
        if (prevs.length) this.scheduleSave();
        return true;
      }
    };
  }
  async suspendCard(cardId) {
    var _a;
    const biz = this.plugin.tracker.businessDay(), rec = (_a = this.state.cards)[cardId] || (_a[cardId] = createNewCard(Date.now(), biz));
    const pq = rec.q === -1 ? rec.pq ?? 0 : rec.q;
    rec.pq = pq;
    rec.q = -1;
    rec.last = Date.now();
    this.scheduleSave();
    return {
      undo: async () => {
        const cur = this.state.cards[cardId];
        if (cur && cur.q === -1) {
          cur.q = cur.pq ?? pq;
          delete cur.pq;
          cur.last = Date.now();
          this.scheduleSave();
        }
        return true;
      }
    };
  }
  async buryCard(cardId) {
    var _a;
    const biz = this.plugin.tracker.businessDay(), rec = (_a = this.state.cards)[cardId] || (_a[cardId] = createNewCard(Date.now(), biz));
    const prev = rec.buriedDay || "";
    rec.buriedDay = biz;
    this.scheduleSave();
    return {
      undo: async () => {
        const cur = this.state.cards[cardId];
        if (cur) {
          if (prev) cur.buriedDay = prev;
          else delete cur.buriedDay;
          this.scheduleSave();
        }
        return true;
      }
    };
  }
  async reviewDays() {
    return true;
  }
  getReviewDaysMap() {
    return this.state.byDay;
  }
  hasFreshPacingCache() {
    return !!(this.pacingCache && Date.now() - this.pacingCache.at < PACING_TTL_MS);
  }
  async recentAddedCount(pool) {
    if (this.hasFreshPacingCache()) return this.pacingCache.count;
    const now = Date.now(), cutMs = now - 14 * DAY_MS, cutIso = this.plugin.tracker.businessDay(cutMs);
    let count = 0;
    for (const it of allCards(pool)) {
      const subs = this.subCardsOf(it);
      const recs = subs.map((sc) => this.state.cards[sc.cardId]).filter(Boolean);
      const addedDates = recs.map((r) => r.added).filter(Boolean);
      if (addedDates.length ? addedDates.some((d) => d >= cutIso) : it.at >= cutMs) count++;
    }
    this.pacingCache = { at: now, count };
    return count;
  }
  revlogCsvPath() {
    const dir = trimSlash(this.plugin.manifest?.dir || "");
    return dir ? `${dir}/${FSRS_REVLOG_FILE}` : FSRS_REVLOG_FILE;
  }
  async exportRevlogCsv() {
    await this.init();
    const rows = (this.state.revlog || []).filter((r) => Array.isArray(r) && r.length >= 4);
    const path = this.revlogCsvPath();
    if (!rows.length) return { csv: "", count: 0, path };
    const csv = formatRevlogCsv(rows);
    const ad = this.plugin.app?.vault?.adapter;
    if (ad?.write) {
      const dir = path.includes("/") ? path.split("/").slice(0, -1).join("/") : "";
      if (dir && ad.exists && !await ad.exists(dir)) await ad.mkdir?.(dir);
      await ad.write(path, csv);
    }
    return { csv, count: rows.length, path };
  }
  async resolveAnkiTodayDue(ac, infos, dueSet) {
    try {
      const infoMap = new Map(infos.map((c) => [c.cardId, c]));
      const zero = await ac.anki("findCards", { query: "is:review -is:suspended prop:due=0" });
      if (zero?.length) {
        const hit = infoMap.get(zero[0]) || (await ac.anki("cardsInfo", { cards: [zero[0]] }))?.[0];
        if (hit && Number(hit.queue) === 2 && hit.due != null && Number.isFinite(Number(hit.due))) return Number(hit.due);
      }
      const anchor = infos.find((c) => Number(c.queue) === 2 && c.due != null && Number.isFinite(Number(c.due)));
      if (!anchor) return null;
      const hasProp = async (expr) => !!(await ac.anki("findCards", { query: `cid:${anchor.cardId} ${expr}` }))?.length;
      if (dueSet.has(anchor.cardId)) {
        let lo2 = 0, hi2 = 0;
        if (!await hasProp("prop:due>=0")) {
          lo2 = -1;
          while (!await hasProp(`prop:due>=${lo2}`)) {
            if (lo2 <= -36500) return null;
            hi2 = lo2;
            lo2 = Math.max(-36500, lo2 * 2);
          }
          hi2 = hi2 || -1;
          while (lo2 < hi2) {
            const mid = Math.ceil((lo2 + hi2) / 2);
            if (await hasProp(`prop:due>=${mid}`)) lo2 = mid;
            else hi2 = mid - 1;
          }
        }
        return Number(anchor.due) - lo2;
      }
      let lo = 1, hi = Math.max(2, Number(anchor.interval) || 2);
      while (!await hasProp(`prop:due<=${hi}`)) {
        if (hi >= 36500) return null;
        lo = hi + 1;
        hi = Math.min(36500, hi * 2);
      }
      while (lo < hi) {
        const mid = Math.floor((lo + hi) / 2);
        if (await hasProp(`prop:due<=${mid}`)) hi = mid;
        else lo = mid + 1;
      }
      return Number(anchor.due) - lo;
    } catch {
      return null;
    }
  }
  async importFromAnki(pool) {
    const p = this.plugin, ac = p.ankiClient;
    if (p.mobile) throw new Error("AnkiConnect is desktop only");
    if (!pool) pool = await p.poolService.walk();
    const byNid = /* @__PURE__ */ new Map();
    for (const it of allCards(pool)) {
      const nid = ac.nidOf(it);
      if (nid && !byNid.has(nid)) byNid.set(nid, it);
    }
    const nids = [...byNid.keys()], cardIds = [], now = Date.now(), tr = p.tracker, day0 = tr.businessMoment(now).valueOf();
    for (let i = 0; i < nids.length; i += 200) {
      const notes = await ac.anki("notesInfo", { notes: nids.slice(i, i + 200) });
      for (const x of notes || []) for (const cid of x?.cards || []) cardIds.push(cid);
    }
    const infos = [];
    for (let i = 0; i < cardIds.length; i += 200) infos.push(...await ac.anki("cardsInfo", { cards: cardIds.slice(i, i + 200) }) || []);
    const revIds = infos.filter((c) => c.queue === 2).map((c) => c.cardId);
    const dueSet = /* @__PURE__ */ new Set();
    if (revIds.length) {
      const dues = await ac.anki("areDue", { cards: revIds });
      revIds.forEach((cid, i) => {
        if (dues?.[i]) dueSet.add(cid);
      });
    }
    const todayAnkiDue = await this.resolveAnkiTodayDue(ac, infos, dueSet);
    let imported = 0, skipped = 0;
    for (const c of infos) {
      const it = byNid.get(Number(c.note ?? c.noteId));
      if (!it) {
        skipped++;
        continue;
      }
      const cid = `${this.noteKey(it)}:${Number(c.ord) || 0}`;
      const cur = this.state.cards[cid];
      const added = c.note ? tr.businessDay(Number(c.note)) : tr.businessDay(it.at);
      const q = Number(c.queue), ivl = Math.max(0, Number(c.interval) || 0);
      const due = q === 2 ? todayAnkiDue != null && c.due != null && Number.isFinite(Number(c.due)) ? day0 + (Number(c.due) - todayAnkiDue) * DAY_MS : dueSet.has(c.cardId) ? day0 : day0 + Math.max(1, ivl) * DAY_MS : (q === 1 || q === 3) && c.due ? Number(c.due) < 1e11 ? Number(c.due) * 1e3 : Number(c.due) : now;
      const importedLast = c.reps ? q === 2 ? Math.min(now, due - Math.max(1, ivl) * DAY_MS + 12 * 36e5) : now : 0;
      if (cur && cur.reps && cur.last >= importedLast && cur.reps >= (c.reps || 0)) {
        skipped++;
        continue;
      }
      const ms = c.memory_state || {};
      const subj = !it.lang && p.subjects?.list?.().length ? p.subjects.of(it) : "";
      const sm2 = memoryStateFromSm2((Number(c.factor) || 2500) / 1e3, ivl || 0.4, p.settings.fsrsRetention ?? 0.9, this.resolveWeights(subj));
      this.state.cards[cid] = {
        s: Number(ms.stability) || sm2.s,
        d: Number(ms.difficulty) || sm2.d,
        q: q < -1 ? 2 : q,
        due,
        ivl,
        step: 0,
        reps: Number(c.reps) || 0,
        lapses: Number(c.lapses) || 0,
        last: importedLast,
        added
      };
      imported++;
    }
    try {
      const byDay = await ac.anki("getNumCardsReviewedByDay");
      for (const [day, cnt] of byDay || []) this.state.byDay[day] = Math.max(this.state.byDay[day] || 0, Number(cnt) || 0);
    } catch {
    }
    await this.flush();
    return { imported, skipped };
  }
};

// src/scheduler.js
var AnkiScheduler = class {
  constructor(plugin) {
    this.plugin = plugin;
  }
  get enabled() {
    return !!this.plugin.settings.ankiReview;
  }
  get canAnswer() {
    return !this.plugin.mobile || !!this.plugin.sync.relay.on;
  }
  get canSuspendCard() {
    return !this.plugin.mobile;
  }
  async init() {
  }
  async flush() {
  }
  noteKey(it) {
    return this.plugin.ankiClient.nidOf(it);
  }
  openNotes(_pool) {
    return this.plugin.ankiClient.openNotes();
  }
  hasFreshPacingCache() {
    return this.plugin.ankiClient.hasFreshPacingCache();
  }
  recentAddedCount(pool) {
    if (this.plugin.mobile) return Promise.resolve(null);
    const nids = this.hasFreshPacingCache() ? null : new Set(allCards(pool).map((it) => this.plugin.ankiClient.nidOf(it)).filter(Boolean));
    return this.plugin.ankiClient.recentAddedCount(nids);
  }
  reviewDays() {
    return this.plugin.ankiClient.reviewDays();
  }
  getReviewDaysMap() {
    return this.plugin.ankiClient.reviewDaysCache?.map || null;
  }
  async inspectItem(it, { again, wasReviewable } = {}) {
    const p = this.plugin, nid = p.ankiClient.nidOf(it);
    if (!nid) return { ok: true, statusText: t("notInAnki"), reviewable: false, off: true };
    if (p.mobile) {
      const snap = p.sync.snap;
      if (!p.sync.relay.on) return { ok: true, statusText: t("noRelay"), reviewable: false, off: true };
      if (!snap) return { ok: true, statusText: t("noSnap"), reviewable: false, off: true };
      const cids = snap.notes[String(nid)];
      if (!cids?.length) return { ok: true, statusText: t("noAnkiCard"), reviewable: false, off: true };
      const due = cids.find((c) => snap.due.has(c)), nw = cids.find((c) => snap.new.has(c)), lr = cids.find((c) => snap.learn.has(c));
      const cid = due || nw || lr || cids[0];
      const card2 = { cardId: cid, lapses: Number(snap.lapses?.[String(cid)] || 0) };
      const by = !again && p.sync.answeredSince(cids);
      const ok = !by && (!!(due || nw) || !!again && !!lr);
      const statusText2 = by ? by === p.local.dev ? t("answeredHere") : t("answeredOn", { dev: p.sync.devName(by) }) : wasReviewable && !ok ? t("changedElsewhere") : due ? t("dueToday") : nw ? t("isNew") : lr ? t("learning") : t("notDue");
      return { ok: true, statusText: statusText2, card: card2, reviewable: ok, targetCloze: null, reverse: false, off: !ok };
    }
    let cards;
    try {
      const ids = await p.ankiClient.anki("findCards", { query: `nid:${nid}` });
      if (!ids.length) return { ok: true, statusText: t("noAnkiCard"), reviewable: false, off: true };
      cards = await p.ankiClient.anki("cardsInfo", { cards: ids });
      const due = await p.ankiClient.anki("areDue", { cards: ids });
      cards.forEach((x, i) => x._due = due[i]);
    } catch {
      return { ok: false, retryable: true, statusText: t("ankiDown"), reviewable: false, off: false };
    }
    const live = cards.filter((x) => x.queue >= 0);
    const card = live.find((x) => x._due) || live.find((x) => x.queue === 0) || live.sort((a, b) => a.due - b.due)[0] || cards[0];
    const queued = !again && p.sync.pendingFor(cards.map((x) => x.cardId));
    if (queued) return { ok: true, statusText: t("queuedPhone", { dev: p.sync.devName(queued.dev) }), card, reviewable: false, off: true };
    const statusText = await p.ankiClient.cardState(card);
    const reviewable = card.queue === 0 || card.queue > 0 && card._due || !!again && (card.queue === 1 || card.queue === 3);
    return {
      ok: true,
      statusText,
      card,
      reviewable,
      targetCloze: cards.length > 1 && it.kind === "cloze" ? card.ord + 1 : null,
      reverse: false,
      off: !reviewable
    };
  }
  async answer(card, ease, dur) {
    const p = this.plugin;
    if (p.mobile) {
      return { label: await p.sync.recordAnswer(card.cardId, ease, dur) ? t("savedUp") : t("savedLocal") };
    }
    if (!await p.ankiClient.answerCard(card.cardId, ease, dur)) throw new Error(t("rejected"));
    const [after] = await p.ankiClient.anki("cardsInfo", { cards: [card.cardId] });
    p.ankiClient.invalidateDue();
    p.ankiClient.scheduleSync();
    p.sync.snapSoon();
    return {
      label: after.queue === 2 ? t("nextDays", { n: after.interval }) : t("soon"),
      checkDuration: p.settings.durationCheck ? async () => {
        try {
          const rv = (await p.ankiClient.anki("getReviewsOfCards", { cards: [card.cardId] }))?.[String(card.cardId)] || [];
          const last = rv.reduce((m, x) => !m || x.id > m.id ? x : m, null);
          return !!(last && last.time < 1e3);
        } catch {
          return false;
        }
      } : null
    };
  }
  async suspendNote(it) {
    if (this.plugin.mobile || !this.plugin.settings.ankiReview) return null;
    const nid = this.plugin.ankiClient.nidOf(it);
    return nid ? this.plugin.ankiClient.suspendNote(nid) : null;
  }
  suspendCard(cardId) {
    return this.plugin.ankiClient.suspendCard(cardId);
  }
};
var SchedulerRouter = class {
  constructor(plugin) {
    this.plugin = plugin;
    this.anki = new AnkiScheduler(plugin);
    this.local = new LocalScheduler(plugin);
  }
  isLocal() {
    return this.plugin.settings.schedulerMode === "local";
  }
  active() {
    return this.isLocal() ? this.local : this.anki;
  }
  get enabled() {
    return this.active().enabled;
  }
  get canAnswer() {
    return this.active().canAnswer;
  }
  get canSuspendCard() {
    return this.active().canSuspendCard;
  }
  init() {
    return this.isLocal() ? this.local.init() : Promise.resolve();
  }
  flush() {
    return this.local.loaded ? this.local.flush() : Promise.resolve();
  }
  noteKey(it) {
    return this.active().noteKey(it);
  }
  openNotes(pool) {
    return this.active().openNotes(pool);
  }
  hasFreshPacingCache() {
    return this.active().hasFreshPacingCache();
  }
  recentAddedCount(pool) {
    return this.active().recentAddedCount(pool);
  }
  reviewDays() {
    return this.active().reviewDays();
  }
  getReviewDaysMap() {
    return this.active().getReviewDaysMap();
  }
  inspectItem(it, opts) {
    return this.active().inspectItem(it, opts);
  }
  answer(card, ease, dur) {
    return this.active().answer(card, ease, dur);
  }
  suspendNote(it) {
    return this.active().suspendNote(it);
  }
  suspendCard(cardId) {
    return this.active().suspendCard(cardId);
  }
  buryCard(cardId) {
    return this.active().buryCard?.(cardId) || null;
  }
};

// src/relay.js
var import_obsidian4 = require("obsidian");
var Relay = class {
  constructor(plugin) {
    this.plugin = plugin;
  }
  get on() {
    const s = this.plugin.settings;
    return !!(String(s.relayUrl).trim() && String(s.relayToken).trim());
  }
  async run(cmds) {
    const s = this.plugin.settings;
    const r = await withTimeout(
      (0, import_obsidian4.requestUrl)({
        url: trimSlash(String(s.relayUrl).trim()) + "/pipeline",
        method: "POST",
        contentType: "application/json",
        headers: { Authorization: "Bearer " + String(s.relayToken).trim() },
        body: JSON.stringify(cmds),
        throw: false
      }),
      RELAY_TIMEOUT_MS,
      "timeout"
    );
    if (r.status !== 200) throw new Error(r.json?.error || `HTTP ${r.status}`);
    const out = r.json;
    const bad = Array.isArray(out) && out.find((x) => x && x.error);
    if (bad) throw new Error(bad.error);
    return (out || []).map((x) => x?.result);
  }
};
var SyncManager = class {
  constructor(plugin) {
    this.plugin = plugin;
    this.relay = new Relay(plugin);
    this.devices = {};
    this.ans = {};
    this.goalAll = {};
    this.snap = null;
    this.snapV = null;
    this.syncState = this.relay.on ? { connecting: true } : { off: true };
    this.ankiUp = false;
    this.polling = false;
    this.snapping = false;
    this.lastPollAt = 0;
    this.snapCheckedAt = 0;
    this.snapSig = null;
    this.goalPushed = null;
    this.snapTimer = null;
    this.noteCards = null;
  }
  initMobileSnap() {
    const c = this.plugin.lsGet("snap");
    if (c?.v && c.snap) this.setSnap(c.snap, c.v);
  }
  stop() {
    clearTimeout(this.snapTimer);
    this.snapTimer = null;
  }
  loopTick() {
    if (!this.relay.on || this.polling) return;
    const since = Date.now() - (this.lastPollAt || 0);
    if (this.plugin.mobile) {
      if (typeof document !== "undefined" && document.hidden) return;
      if ((this.plugin.views().length || this.outbox().length) && since >= 4800) this.poll();
      return;
    }
    if (since >= (this.phoneActive() ? 4800 : this.phoneActive(30 * 60 * 1e3) ? 29800 : 59800)) this.poll();
  }
  phoneActive(within = PHONE_ACTIVE_MS) {
    const now = Date.now();
    return Object.values(this.devices).some((d) => d.kind === "mobile" && now - d.at < within);
  }
  devName(id) {
    return id === this.plugin.local.dev ? this.plugin.local.name : this.devices[id]?.name || id;
  }
  async poll(loud) {
    const p = this.plugin;
    if (!this.relay.on) {
      this.syncState = { off: true };
      this.refreshUI();
      return;
    }
    if (this.polling) return;
    this.polling = true;
    let changed = false, err = null;
    try {
      const now = Date.now(), dev = p.local.dev;
      if (!p.mobile) this.ankiUp = await p.ankiClient.anki("version").then(() => true, () => false);
      const hb = { name: p.local.name, kind: p.mobile ? "mobile" : "desktop", at: now, v: p.manifest.version };
      if (!p.mobile) {
        hb.anki = this.ankiUp;
        hb.checked = this.snapCheckedAt || 0;
      }
      const cmds = [["HSET", RELAY_KEYS.hb, dev, JSON.stringify(hb)]];
      const goal = JSON.stringify(p.local.goalHist || {});
      if (goal !== this.goalPushed) cmds.push(["HSET", RELAY_KEYS.goal, dev, goal]);
      const out = p.mobile ? this.outbox() : [];
      for (const x of out) {
        cmds.push(["HSETNX", RELAY_KEYS.ans, x.id, JSON.stringify({ cid: x.cid, ease: x.ease, dur: x.dur, at: x.at, dev, state: "queued" })]);
      }
      const iHb = cmds.push(["HGETALL", RELAY_KEYS.hb]) - 1;
      const iV = cmds.push(["GET", RELAY_KEYS.snapv]) - 1;
      const iAns = cmds.push(["HGETALL", RELAY_KEYS.ans]) - 1;
      const iGoal = cmds.push(["HGETALL", RELAY_KEYS.goal]) - 1;
      const r = await this.relay.run(cmds);
      this.goalPushed = goal;
      if (out.length) this.markUploaded(out.map((x) => x.id));
      this.devices = parseHash(r[iHb]);
      this.ans = parseHash(r[iAns]);
      this.goalAll = parseHash(r[iGoal]);
      if (p.mobile) {
        const v = r[iV];
        if (v && v !== this.snapV) {
          const [raw] = await this.relay.run([["GET", RELAY_KEYS.snap]]);
          if (raw) {
            const parsed = JSON.parse(raw);
            this.setSnap(parsed, v);
            p.lsSet("snap", { v, snap: parsed });
            changed = true;
          }
        }
        this.pruneMine();
      } else if (this.ankiUp) {
        if (await this.applyQueued()) changed = true;
      }
      this.syncState = { ok: true, at: Date.now() };
    } catch (e) {
      err = e;
      this.syncState = { ok: false, err: shortErr(e), at: Date.now() };
      if (loud) new import_obsidian4.Notice(t("err", { e: this.syncState.err }));
    } finally {
      this.polling = false;
      this.lastPollAt = Date.now();
    }
    if (!err && !p.mobile && this.ankiUp) await this.maybeSnapshot().catch((e) => console.warn("[card-walk] 推快照", e));
    if (changed) {
      p.ankiClient.invalidateDue();
      p.views().forEach((v) => v.recheck());
    }
    this.refreshUI();
  }
  refreshUI() {
    for (const v of this.plugin.views()) {
      v.renderSync();
      v.updateGoal();
    }
  }
  outbox() {
    return (this.plugin.local.mine || []).filter((x) => !x.up);
  }
  markUploaded(ids) {
    const s = new Set(ids);
    for (const x of this.plugin.local.mine || []) if (s.has(x.id)) x.up = true;
    this.plugin.saveLocal();
  }
  pruneMine() {
    const cut = Date.now() - MINE_TTL_MS, mine = this.plugin.local.mine || [];
    const before = mine.length;
    this.plugin.local.mine = mine.filter((x) => !x.up || x.at > cut || this.ans[x.id] && !isTerminalAnswer(this.ans[x.id]));
    if (this.plugin.local.mine.length !== before) this.plugin.saveLocal();
  }
  async recordAnswer(cid, ease, dur) {
    var _a;
    const p = this.plugin;
    const x = { id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`, cid, ease, dur, at: Date.now(), up: false };
    ((_a = p.local).mine || (_a.mine = [])).push(x);
    p.saveLocal();
    try {
      const body = { cid, ease, dur, at: x.at, dev: p.local.dev, state: "queued" };
      await this.relay.run([["HSETNX", RELAY_KEYS.ans, x.id, JSON.stringify(body)]]);
      this.markUploaded([x.id]);
      this.ans[x.id] = body;
      this.syncState = { ok: true, at: Date.now() };
    } catch (e) {
      this.syncState = { ok: false, err: shortErr(e), at: Date.now() };
    }
    this.refreshUI();
    return x.up;
  }
  answeredSince(cids) {
    const p = this.plugin, at = this.snap?.at || 0;
    if ((p.local.mine || []).some((x) => x.at > at && cids.includes(x.cid))) return p.local.dev;
    const hit = Object.values(this.ans).find((x) => x.at > at && x.state !== "rejected" && cids.includes(x.cid));
    return hit ? hit.dev : null;
  }
  pendingFor(cids) {
    return Object.values(this.ans).find((x) => (x.state === "queued" || x.state === "applying") && cids.includes(x.cid)) || null;
  }
  setSnap(raw, v) {
    this.snap = { ...raw, due: new Set(raw.due || []), new: new Set(raw.new || []), learn: new Set(raw.learn || []), notes: raw.notes || {}, subj: raw.subj || {}, lapses: raw.lapses || {} };
    this.snapV = v;
    this.plugin.ankiClient.invalidateReviewDays();
  }
  recentAnswers() {
    const p = this.plugin, day = dayStartMs(), out = /* @__PURE__ */ new Map();
    for (const [id, x] of Object.entries(this.ans)) {
      if (x.at >= day || !isTerminalAnswer(x)) out.set(id, { id, ...x });
    }
    for (const x of p.local.mine || []) {
      if (!out.has(x.id) && (x.at >= day || !x.up)) {
        out.set(x.id, { id: x.id, cid: x.cid, ease: x.ease, at: x.at, dev: p.local.dev, state: x.up ? "queued" : "local" });
      }
    }
    return [...out.values()].sort((a, b) => b.at - a.at);
  }
  async applyQueued() {
    const p = this.plugin, now = Date.now(), dev = p.local.dev;
    const list = Object.entries(this.ans).map(([id, x]) => ({ id, ...x }));
    const results = [], todo = list.filter((x) => x.state === "queued");
    for (const x of list.filter((x2) => x2.state === "applying" && now - (x2.claimAt || 0) > CLAIM_STALE_MS)) {
      const rv = (await p.ankiClient.anki("getReviewsOfCards", { cards: [x.cid] }))?.[String(x.cid)] || [];
      if (rv.some((r) => r.id >= x.claimAt)) results.push({ ...x, state: "applied", doneAt: now });
      else todo.push(x);
    }
    const old = list.filter((x) => isTerminalAnswer(x) && now - (x.doneAt || x.at) > ANSWER_TTL_MS).map((x) => x.id);
    if (!todo.length && !results.length && !old.length) return false;
    todo.sort((a, b) => a.at - b.at);
    const enc = (x) => JSON.stringify(omitId(x));
    if (todo.length) await this.relay.run(todo.map((x) => ["HSET", RELAY_KEYS.ans, x.id, enc({ ...x, state: "applying", by: dev, claimAt: now })]));
    for (const x of todo) {
      try {
        if (!await p.ankiClient.answerCard(x.cid, x.ease, x.dur || 0)) {
          results.push({ ...x, state: "rejected", err: t("cardDeleted"), doneAt: Date.now() });
          continue;
        }
        let ivl = 0;
        try {
          const [info] = await p.ankiClient.anki("cardsInfo", { cards: [x.cid] });
          if (info?.queue === 2) ivl = info.interval;
        } catch {
        }
        results.push({ ...x, state: "applied", ivl, doneAt: Date.now() });
      } catch {
        results.push({ ...x, state: "queued", claimAt: void 0 });
        break;
      }
    }
    for (const x of todo) if (!results.some((r) => r.id === x.id)) results.push({ ...x, state: "queued", claimAt: void 0 });
    const cmds = results.map((x) => ["HSET", RELAY_KEYS.ans, x.id, enc(x)]);
    if (old.length) cmds.push(["HDEL", RELAY_KEYS.ans, ...old]);
    await this.relay.run(cmds);
    for (const x of results) this.ans[x.id] = omitId(x);
    for (const id of old) delete this.ans[id];
    if (results.some((x) => x.state === "applied")) {
      p.ankiClient.scheduleSync();
      this.snapCheckedAt = 0;
      p.ankiClient.invalidateReviewDays();
    }
    return results.length > 0;
  }
  snapSoon() {
    if (this.plugin.mobile || !this.relay.on) return;
    clearTimeout(this.snapTimer);
    this.snapTimer = setTimeout(() => {
      this.snapCheckedAt = 0;
      this.maybeSnapshot().then(() => this.refreshUI(), () => {
      });
    }, SNAP_SOON_MS);
  }
  async maybeSnapshot() {
    if (this.plugin.mobile || !this.relay.on || this.snapping) return;
    const now = Date.now();
    if (now - (this.snapCheckedAt || 0) < (this.phoneActive() ? 15e3 : 10 * 60 * 1e3)) return;
    this.snapping = true;
    try {
      const snap = await this.buildSnapshot();
      const body = JSON.stringify(snap), sig = fnv(body);
      if (sig !== this.snapSig) {
        const v = String(now);
        await this.relay.run([["SET", RELAY_KEYS.snap, JSON.stringify({ ...snap, at: now })], ["SET", RELAY_KEYS.snapv, v]]);
        this.snapSig = sig;
      }
      this.snapCheckedAt = now;
    } finally {
      this.snapping = false;
    }
  }
  async buildSnapshot() {
    const p = this.plugin, pool = await p.poolService.walk();
    const nids = [...new Set(allCards(pool).map((it) => p.ankiClient.nidOf(it)).filter(Boolean).map(String))];
    const known = this.noteCards || (this.noteCards = {});
    const miss = nids.filter((n) => !known[n]).map(Number);
    for (let i = 0; i < miss.length; i += 200) {
      const info = await p.ankiClient.anki("notesInfo", { notes: miss.slice(i, i + 200) });
      for (const x of info || []) if (x?.noteId) known[String(x.noteId)] = x.cards || [];
    }
    const notes = {}, mineCids = /* @__PURE__ */ new Set();
    for (const n of nids) if (known[n]) {
      notes[n] = known[n];
      known[n].forEach((c) => mineCids.add(c));
    }
    const [due, nw, learn] = await Promise.all([`is:due ${ANKI_LIVE}`, `is:new ${ANKI_LIVE}`, `is:learn ${ANKI_LIVE}`].map((q) => p.ankiClient.anki("findCards", { query: q })));
    let byDay = {};
    try {
      byDay = Object.fromEntries((await p.ankiClient.anki("getNumCardsReviewedByDay")).slice(0, 60));
    } catch {
    }
    const own = (a) => a.filter((c) => mineCids.has(c)).sort((x, y) => x - y);
    const subj = p.lsGet("subj") || {};
    const late = Object.fromEntries([...await p.ankiClient.lateNotes()].filter(([nid]) => notes[nid]));
    const lt = Math.max(0, Number(p.settings.leechThreshold) || 0), lapses = {};
    if (lt > 0) {
      try {
        const leechCids = own(await p.ankiClient.anki("findCards", { query: `prop:lapses>=${lt} ${ANKI_LIVE}` }));
        for (let i = 0; i < leechCids.length; i += 200) {
          const info = await p.ankiClient.anki("cardsInfo", { cards: leechCids.slice(i, i + 200) });
          for (const c of info || []) if (c?.lapses >= lt) lapses[String(c.cardId)] = Number(c.lapses);
        }
      } catch {
      }
    }
    return { v: 1, notes, due: own(due), new: own(nw), learn: own(learn), late, lapses, byDay, subj: subj.map || {}, subjSig: subj.sig || "" };
  }
  statusView() {
    const p = this.plugin, s = this.syncState || {}, now = Date.now();
    if (!this.relay.on) return { level: "off", text: t(p.mobile ? "offM" : "offD") };
    if (s.connecting) return { level: "off", text: t("connecting") };
    const sub = p.mobile ? this.mobileSummary() : "";
    if (s.ok === false) {
      const local = p.mobile ? this.outbox().length : 0;
      return { level: "bad", text: t("err", { e: s.err }) + (local ? t("errLocal", { n: local }) : ""), sub };
    }
    if (!p.mobile) {
      if (!this.ankiUp) {
        const waiting = Object.values(this.ans).filter((x) => x.state === "queued").length;
        return { level: "warn", text: t("dAnkiDown") + (waiting ? t("dWaiting", { n: waiting }) : "") };
      }
      const day = dayStartMs();
      const fromPhone = Object.values(this.ans).filter((x) => x.state === "applied" && x.dev !== p.local.dev && (x.doneAt || 0) >= day).length;
      const phones = Object.values(this.devices).filter((d) => d.kind === "mobile").sort((a, b) => b.at - a.at);
      const extra = fromPhone ? t("dFromPhone", { n: fromPhone }) : "";
      if (phones[0] && now - phones[0].at < PHONE_ACTIVE_MS) return { level: "ok", text: t("dPhone", { dev: phones[0].name, ago: ago(phones[0].at) }), sub: extra };
      return { level: "ok", text: t("dIdle", { ago: ago(this.snapCheckedAt || s.at) }) + (phones[0] ? t("dNoPhone", { ago: ago(phones[0].at) }) : ""), sub: extra };
    }
    const pcs = Object.values(this.devices).filter((d) => d.kind === "desktop").sort((a, b) => b.at - a.at);
    const pc = pcs[0];
    if (!pc) return { level: "warn", text: t("mNever"), sub };
    if (now - pc.at > ONLINE_MS) return { level: "warn", text: t("mOffline", { ago: ago(pc.at) }), sub, hint: t("hintOffline") };
    if (!pc.anki) return { level: "warn", text: t("mNoAnki"), sub, hint: t("hintNoAnki") };
    return { level: "ok", text: t("mLive", { ago: ago(Math.max(pc.checked || 0, this.snap?.at || 0)) }), sub };
  }
  mobileSummary() {
    const day = dayStartMs();
    const mine = (this.plugin.local.mine || []).filter((x) => x.at >= day);
    if (!mine.length) return "";
    const st = (x) => x.up ? this.ans[x.id]?.state || "queued" : "local";
    const a = mine.filter((x) => st(x) === "applied").length;
    const rj = mine.filter((x) => st(x) === "rejected").length;
    const l = mine.filter((x) => st(x) === "local").length;
    return t("mToday", { n: mine.length, a, w: mine.length - a - rj - l }) + (l ? t("mLocal", { n: l }) : "") + (rj ? t("mRejected", { n: rj }) : "");
  }
};

// src/dom.js
var import_obsidian5 = require("obsidian");
var import_view = require("@codemirror/view");
var reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
function glide(el, dy, from = 28) {
  if (!el?.animate || reducedMotion()) return;
  if (dy == null) {
    el.animate([{ transform: `translateY(${from}px)`, opacity: 0.2 }, { transform: "none", opacity: 1 }], { duration: GLIDE_MS, easing: GLIDE_EASE });
  } else if (Math.abs(dy) >= 2) {
    el.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: GLIDE_MS, easing: GLIDE_EASE });
  }
}
var flipPose = (dy, deg) => `perspective(900px) translateY(${dy}px) rotateX(${deg}deg) scale(${dy ? 0.97 : 1})`;
function flipIn(el, dir = 1) {
  if (!el?.animate || reducedMotion()) return;
  const transformOrigin = dir > 0 ? "50% 100%" : "50% 0%";
  el.animate([
    { transform: flipPose(36 * dir, 26 * dir), transformOrigin, opacity: 0 },
    { transform: flipPose(0, 0), transformOrigin, opacity: 1 }
  ], { duration: GLIDE_MS, easing: GLIDE_EASE });
}
function collapseCard(el, onDone) {
  el.setCssStyles({ height: el.offsetHeight + "px" });
  el.addClass("is-leaving");
  requestAnimationFrame(() => el.setCssStyles({ height: "0px" }));
  setTimeout(() => onDone ? onDone() : el.remove(), GLIDE_MS);
}
var nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));
async function centerOn(sc, measure) {
  for (let i = 0; i < 10; i++) {
    await nextFrame();
    await nextFrame();
    const m = measure();
    if (!m) return;
    const s = sc.getBoundingClientRect();
    const delta = m.top + m.height / 2 - (s.top + s.height / 2);
    if (Math.abs(delta) < 2) return;
    const before = sc.scrollTop;
    sc.scrollTop = before + delta;
    if (Math.abs(sc.scrollTop - before) < 1) return;
  }
}
function previewElAt(renderer, line) {
  const sec = (renderer.sections || []).find((s) => s.start && s.end && s.lines !== 0 && s.start.line <= line && line <= s.end.line);
  if (!sec || !sec.el || !sec.el.isConnected || !sec.el.firstElementChild) return null;
  const lis = sec.el.querySelectorAll(`li[data-line="${line - sec.start.line}"]`);
  return lis.length ? lis[lis.length - 1] : sec.el.firstElementChild;
}
function ownRange(el) {
  const range = document.createRange();
  if (el.tagName === "LI") {
    range.setStart(el, 0);
    const sub = [...el.children].find((c) => /^(UL|OL)$/.test(c.tagName) || c.classList.contains("list-children"));
    if (sub) range.setEndBefore(sub);
    else range.setEnd(el, el.childNodes.length);
  } else range.selectNodeContents(el);
  return range;
}
async function revealLine(view, line) {
  if (!view || !view.getMode) return;
  if (view.getMode() === "source") {
    const ed = view.editor, cm = ed && ed.cm;
    if (!cm) return;
    line = Math.max(0, Math.min(line, ed.lastLine()));
    const text = ed.getLine(line);
    const from = text.match(LINE_PREFIX_RE)[0].length;
    const to = Math.max(from, stripBlockId(text).replace(/\s+$/, "").length);
    ed.setSelection({ line, ch: from }, { line, ch: to });
    ed.focus();
    const pos = cm.state.doc.line(line + 1).from;
    cm.dispatch({ effects: import_view.EditorView.scrollIntoView(pos, { y: "center" }) });
    await centerOn(cm.scrollDOM, () => {
      const b = cm.lineBlockAt(pos);
      return { top: cm.documentTop + b.top, height: b.height };
    });
    return;
  }
  const pm = view.previewMode, rd = pm && pm.renderer, sc = rd && rd.previewEl;
  if (!sc) return;
  pm.applyScroll(line);
  let el = null;
  for (let i = 0; i < 12 && !el; i++) {
    await sleep(i ? 80 : 30);
    el = previewElAt(rd, line);
  }
  if (!el) return;
  await centerOn(sc, () => {
    const cur = previewElAt(rd, line);
    return cur ? ownRange(cur).getBoundingClientRect() : null;
  });
  const target = previewElAt(rd, line);
  if (!target) return;
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(ownRange(target));
}
async function openAt(app, file, line, evt) {
  const ws = app.workspace, mod = evt && import_obsidian5.Keymap.isModEvent(evt);
  let leaf = mod === "split" || mod === "window" ? null : ws.getLeavesOfType("markdown").find((l) => {
    const root = l.getRoot();
    return root !== ws.leftSplit && root !== ws.rightSplit && (l.view?.file?.path || l.getViewState().state?.file) === file.path;
  });
  if (leaf) {
    await leaf.loadIfDeferred?.();
    ws.setActiveLeaf(leaf, { focus: true });
    await ws.revealLeaf(leaf);
    leaf.view.setEphemeralState?.({ line });
  } else {
    leaf = ws.getLeaf(mod || "tab");
    await leaf.openFile(file, { eState: { line } });
  }
  await sleep(60);
  await revealLine(leaf.view, line);
}

// src/fx.js
var fxVol = (s) => {
  const v = Number(s?.fxVolume);
  return Number.isFinite(v) ? Math.max(0, Math.min(1, v / 100)) : 0.55;
};
var FX = {
  ctx: null,
  audio() {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    if (!this.ctx) this.ctx = new C();
    if (this.ctx.state === "suspended") this.ctx.resume();
    return this.ctx;
  },
  note(ac, f0, f1, dur, delay, gain, type, cut) {
    const t0 = ac.currentTime + (delay || 0);
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type || "sine";
    o.frequency.setValueAtTime(f0, t0);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    g.gain.setValueAtTime(1e-4, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(2e-4, gain), t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(1e-4, t0 + dur);
    let node = o;
    if (cut) {
      const f = ac.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = cut;
      o.connect(f);
      node = f;
    }
    node.connect(g);
    g.connect(ac.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  },
  noise(ac, dur, delay, gain, f0, f1, q) {
    const t0 = ac.currentTime + (delay || 0);
    const n = Math.ceil(ac.sampleRate * dur), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = buf;
    f.type = "bandpass";
    f.Q.value = q || 1;
    f.frequency.setValueAtTime(f0, t0);
    f.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    g.gain.setValueAtTime(1e-4, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(2e-4, gain), t0 + dur * 0.25);
    g.gain.exponentialRampToValueAtTime(1e-4, t0 + dur);
    src.connect(f);
    f.connect(g);
    g.connect(ac.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  },
  reveal(vol) {
    if (!vol) return;
    const ac = this.audio();
    if (!ac) return;
    const v = 0.12 * vol;
    this.noise(ac, 0.15, 0, v, 900, 4200, 0.9);
    this.note(ac, 1318.5, 1318.5, 0.22, 0.08, v * 0.6, "sine");
  },
  erase(vol) {
    if (!vol) return;
    const ac = this.audio();
    if (!ac) return;
    const v = 0.16 * vol;
    this.noise(ac, 0.24, 0, v, 3800, 450, 0.8);
    this.note(ac, 180, 90, 0.18, 0.13, v * 0.8, "sine", 500);
  },
  up(vol, shift = 0) {
    if (!vol) return;
    const ac = this.audio();
    if (!ac) return;
    const v = 0.17 * vol, k = Math.pow(2, Math.min(12, shift) / 12);
    for (const [f, d] of [[523.25, 0], [659.25, 0.07], [783.99, 0.14], [1046.5, 0.21]]) {
      this.note(ac, f * k, f * k, 0.32, d, v, "triangle");
    }
    this.note(ac, 1568 * k, 2093 * k, 0.45, 0.27, v * 0.4, "sine");
  },
  goal(vol) {
    if (!vol) return;
    const ac = this.audio();
    if (!ac) return;
    const v = 0.13 * vol;
    for (const [f, d] of [[261.63, 0], [329.63, 0.05], [392, 0.1], [523.25, 0.15]]) {
      this.note(ac, f, f, 1.3, d, v, "triangle", 2400);
    }
    [1046.5, 1318.5, 1568, 2093, 2637].forEach((f, i) => this.note(ac, f, f, 0.28, 0.25 + i * 0.07, v * 0.5, "sine"));
  },
  down(vol) {
    if (!vol) return;
    const ac = this.audio();
    if (!ac) return;
    const v = 0.22 * vol;
    this.note(ac, 196, 165, 0.46, 0, v, "sine", 700);
    this.note(ac, 131, 110, 0.58, 0.1, v * 0.75, "sine", 480);
  },
  float(rect, text) {
    const el = (window.activeDocument || document).body.createDiv({ cls: "cw-float", text });
    el.setCssStyles({ left: rect.left + rect.width / 2 + "px", top: rect.top + "px" });
    el.animate?.([
      { transform: "translate(-50%, 0) scale(.8)", opacity: 0 },
      { transform: "translate(-50%, -18px) scale(1.05)", opacity: 1, offset: 0.25 },
      { transform: "translate(-50%, -46px) scale(1)", opacity: 0 }
    ], { duration: 1100, easing: "cubic-bezier(.2,.8,.2,1)" });
    setTimeout(() => el.remove(), 1150);
  },
  canvas() {
    const doc = window.activeDocument || document, win = doc.defaultView || window;
    const cv = doc.createElement("canvas");
    cv.className = "cw-fx";
    const dpr = win.devicePixelRatio || 1, W = win.innerWidth, H = win.innerHeight;
    cv.width = W * dpr;
    cv.height = H * dpr;
    cv.setCssStyles({ width: W + "px", height: H + "px" });
    doc.body.appendChild(cv);
    const g = cv.getContext("2d");
    g.scale(dpr, dpr);
    return { cv, g, W, H };
  },
  confetti(rect) {
    if (reducedMotion()) return;
    const { cv, g, W, H } = this.canvas();
    const cols = ["#ffd166", "#ff9f43", "#ff6b6b", "#1dd1a1", "#48dbfb", "#a29bfe", "#3fa877"];
    const ps = Array.from({ length: 70 }, (_, i) => ({
      x: rect.left + Math.random() * rect.width,
      y: rect.top - 4,
      vx: (Math.random() - 0.5) * 3.2,
      vy: -2.5 - Math.random() * 3.5,
      w: 4 + Math.random() * 4,
      h: 7 + Math.random() * 5,
      a: Math.random() * 6.28,
      va: (Math.random() - 0.5) * 0.35,
      c: cols[i % cols.length],
      life: 1,
      dec: 6e-3 + Math.random() * 5e-3
    }));
    let last = performance.now();
    const step = (now) => {
      const k = Math.min(34, now - last) / 16.7;
      last = now;
      g.clearRect(0, 0, W, H);
      let alive = false;
      for (const p of ps) {
        if (p.life <= 0 || p.y > H + 20) continue;
        p.vy += 0.09 * k;
        p.vx *= 0.99;
        p.vy = Math.min(p.vy, 3.2);
        p.x += (p.vx + Math.sin(p.a) * 0.6) * k;
        p.y += p.vy * k;
        p.a += p.va * k;
        p.life -= p.dec * k;
        alive = true;
        g.save();
        g.globalAlpha = Math.min(1, p.life * 1.6);
        g.translate(p.x, p.y);
        g.rotate(p.a);
        g.fillStyle = p.c;
        g.fillRect(-p.w / 2, -p.h / 2 * Math.abs(Math.cos(p.a * 1.7)), p.w, p.h * Math.abs(Math.cos(p.a * 1.7)) + 1);
        g.restore();
      }
      if (alive) requestAnimationFrame(step);
      else cv.remove();
    };
    requestAnimationFrame(step);
    setTimeout(() => cv.remove(), 4500);
  },
  burst(rect, up) {
    const { cv, g, W, H } = this.canvas();
    const ox = rect.left + rect.width / 2, oy = rect.top + rect.height / 2;
    const cols = up ? ["#ffd166", "#ff9f43", "#ff6b6b", "#1dd1a1", "#48dbfb"] : ["#8b97a6", "#6b7785", "#9a8074", "#7d6b6b"];
    const N = up ? 26 : 13, ps = [];
    for (let i = 0; i < N; i++) {
      const a = up ? Math.PI * 2 * i / N + Math.random() * 0.4 : Math.PI * (0.12 + Math.random() * 0.76);
      const sp = up ? 1.8 + Math.random() * 3.4 : 0.6 + Math.random() * 1.5;
      ps.push({
        x: ox,
        y: oy,
        vx: Math.cos(a) * sp,
        vy: up ? Math.sin(a) * sp : Math.abs(Math.sin(a)) * sp + 0.5,
        r: up ? 1.6 + Math.random() * 2.2 : 1.2 + Math.random() * 1.5,
        c: cols[i % cols.length],
        life: 1,
        dec: 0.016 + Math.random() * 0.012
      });
    }
    let ring = up ? 0 : -1, last = performance.now();
    const step = (now) => {
      const k = Math.min(34, now - last) / 16.7;
      last = now;
      g.clearRect(0, 0, W, H);
      if (ring >= 0) {
        ring += 2.6 * k;
        if (ring < 42) {
          g.globalAlpha = 0.5 * (1 - ring / 42);
          g.strokeStyle = "#ffd166";
          g.lineWidth = 2 * (1 - ring / 42) + 0.5;
          g.beginPath();
          g.arc(ox, oy, ring, 0, 6.2832);
          g.stroke();
        } else ring = -1;
      }
      let alive = false;
      for (const p of ps) {
        if (p.life <= 0) continue;
        p.x += p.vx * k;
        p.y += p.vy * k;
        p.vy += (up ? 0.075 : 0.1) * k;
        p.vx *= up ? 0.985 : 0.995;
        p.vy *= 0.985;
        p.life -= p.dec * k;
        if (p.life <= 0) continue;
        alive = true;
        g.globalAlpha = Math.min(1, p.life) * (up ? 1 : 0.5);
        g.fillStyle = p.c;
        g.beginPath();
        g.arc(p.x, p.y, p.r * (up ? p.life + 0.3 : 1), 0, 6.2832);
        g.fill();
      }
      if (alive || ring >= 0) requestAnimationFrame(step);
      else cv.remove();
    };
    requestAnimationFrame(step);
    setTimeout(() => cv.remove(), 2e3);
  }
};

// src/view.js
var import_obsidian11 = require("obsidian");

// src/focus.js
var import_obsidian6 = require("obsidian");
var FocusController = class {
  constructor(view) {
    this.view = view;
    this.focused = false;
    this.handlers = [];
    this.ro = new ResizeObserver(() => this.recenter());
  }
  dispose() {
    this.ro.disconnect();
    this.unbindKeys();
  }
  unbindKeys() {
    const scope = this.view.scope;
    for (const h of this.handlers) scope?.unregister(h);
    this.handlers = [];
  }
  bindKeys() {
    this.unbindKeys();
    const v = this.view, hm = v.app.hotkeyManager;
    const keysOf = (id, fallback) => hm?.getHotkeys?.(id) || hm?.getDefaultHotkeys?.(id) || fallback;
    const bind = (keys, fn) => (keys || []).map((h) => v.scope.register(h.modifiers || [], h.key, () => {
      fn();
      return false;
    }));
    this.handlers = [
      ...bind(keysOf("bullet:zoom-in", [{ modifiers: ["Alt", "Mod"], key: "ArrowRight" }]), () => this.enter()),
      ...bind(keysOf("bullet:zoom-out", [{ modifiers: ["Alt", "Mod"], key: "ArrowLeft" }]), () => this.exit())
    ];
  }
  onEscape(evt, viewType) {
    if (!this.focused || evt.key !== "Escape" || evt.metaKey || evt.ctrlKey || evt.altKey || evt.shiftKey || evt.isComposing) return;
    if (this.view.app.workspace.getActiveViewOfType(viewType) !== this.view) return;
    this.exit();
    evt.preventDefault();
    evt.stopPropagation();
  }
  enter() {
    const v = this.view;
    const sel = v.selected?.isConnected && v.selected.matches(LIVE_SEL) ? v.selected : null;
    const c = sel || v.contentEl.querySelector(LIVE_SEL);
    if (!c) {
      new import_obsidian6.Notice(t("noFocus"));
      return;
    }
    if (this.focused && c.hasClass("is-focus")) return;
    const before = c.getBoundingClientRect().top;
    this.focused = true;
    v.contentEl.addClass("cw-focus-mode");
    this.focusOn(c, before);
  }
  focusOn(c, before, dir = 1) {
    const v = this.view, el = v.contentEl;
    el.querySelectorAll(".cw-walk.is-focus").forEach((x) => {
      if (x !== c) {
        x.removeClass("is-focus", "has-more");
        x.setCssStyles({ marginTop: "" });
      }
    });
    c.addClass("is-focus");
    c.toggleClass("has-more", el.querySelectorAll(LIVE_SEL).length > 1 || !!v.walkQueue?.length);
    v.select(c);
    el.scrollTop = 0;
    this.place(c);
    if (before == null) flipIn(c, dir);
    else glide(c, before - c.getBoundingClientRect().top);
    this.ro.disconnect();
    this.ro.observe(el);
    this.ro.observe(c);
  }
  place(c) {
    c.setCssStyles({ marginTop: "" });
    const el = this.view.contentEl;
    const topOf = () => {
      let y2 = 0, n = c;
      for (; n && n !== el; n = n.offsetParent) y2 += n.offsetTop;
      return n === el ? y2 : null;
    };
    const y = topOf();
    if (y == null) return;
    const want = el.scrollTop + (el.clientHeight - c.offsetHeight) / 2;
    if (want <= y) return;
    const base = parseFloat(getComputedStyle(c).marginTop) || 0;
    let push = base + want - y;
    c.setCssStyles({ marginTop: Math.round(push) + "px" });
    push += want - topOf();
    c.setCssStyles({ marginTop: Math.round(Math.max(0, push)) + "px" });
  }
  recenter() {
    const c = this.focused && this.view.contentEl.querySelector(".cw-walk.is-focus:not(.is-exiting)");
    if (!c) return;
    const before = c.offsetTop;
    this.place(c);
    if (!c.getAnimations?.().length) glide(c, before - c.offsetTop);
  }
  flipOut(c, dir = 1) {
    if (!c?.isConnected || !c.animate || reducedMotion()) return;
    const el = this.view.contentEl, box = el.getBoundingClientRect(), r = c.getBoundingClientRect();
    const ghost = c.cloneNode(true);
    ghost.className = "cw-card cw-flip-ghost";
    ghost.setCssStyles({
      top: `${r.top - box.top - el.clientTop + el.scrollTop}px`,
      left: `${r.left - box.left - el.clientLeft}px`,
      width: `${r.width}px`,
      height: `${r.height}px`,
      marginTop: "0"
    });
    el.appendChild(ghost);
    const origin = dir > 0 ? "50% 0%" : "50% 100%";
    ghost.animate([
      { transform: flipPose(0, 0), transformOrigin: origin, opacity: 1 },
      { transform: flipPose(-32 * dir, -34 * dir), transformOrigin: origin, opacity: 0 }
    ], { duration: GLIDE_MS, easing: GLIDE_EASE, fill: "forwards" }).finished.catch(() => {
    }).then(() => ghost.remove());
  }
  exit() {
    if (!this.focused) return;
    const v = this.view, el = v.contentEl;
    const c = el.querySelector(".cw-walk.is-focus");
    const before = c?.getBoundingClientRect().top;
    this.focused = false;
    this.ro.disconnect();
    el.removeClass("cw-focus-mode");
    if (!c) return;
    c.removeClass("is-focus", "has-more");
    c.setCssStyles({ marginTop: "" });
    c.scrollIntoView({ block: "nearest" });
    glide(c, before - c.getBoundingClientRect().top);
    if (!reducedMotion()) {
      for (const x of el.querySelectorAll(".cw-sec, .cw-walk")) {
        if (x !== c && x !== c.parentElement) x.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: GLIDE_MS, easing: "ease" });
      }
    }
  }
};

// src/sync-panel.js
var import_obsidian7 = require("obsidian");
function renderSync(view) {
  const el = view.syncEl;
  if (!el?.isConnected) return;
  const p = view.plugin;
  if (p.scheduler?.isLocal()) {
    el.empty();
    el.className = "cw-sync is-ok is-off";
    const line2 = el.createDiv({ cls: "cw-sync-line" });
    line2.createSpan({ cls: "cw-dot" });
    line2.createSpan({ cls: "cw-sync-text", text: t("localModeStatus") });
    return;
  }
  const v = p.sync.statusView();
  el.empty();
  el.className = `cw-sync is-${v.level}`;
  const line = el.createDiv({ cls: "cw-sync-line" });
  line.createSpan({ cls: "cw-dot" });
  line.createSpan({ cls: "cw-sync-text", text: v.text });
  if (p.sync.relay.on) line.createSpan({ cls: "cw-sync-caret", text: view.syncOpen ? "▾" : "▸" });
  if (v.sub) el.createDiv({ cls: "cw-sync-sub", text: v.sub });
  if (v.hint) el.createDiv({ cls: "cw-sync-hint", text: v.hint });
  line.onclick = () => {
    if (!p.sync.relay.on) return;
    view.syncOpen = !view.syncOpen;
    if (view.syncOpen) p.sync.poll();
    renderSync(view);
  };
  if (view.syncOpen && p.sync.relay.on) renderSyncDetail(view, el.createDiv({ cls: "cw-sync-detail" }));
}
function renderSyncDetail(view, box) {
  const p = view.plugin, now = Date.now();
  box.createDiv({ cls: "cw-sync-h", text: t("devices") });
  for (const [id, d] of Object.entries(p.sync.devices || {}).sort((a, b) => b[1].at - a[1].at)) {
    const row = box.createDiv({ cls: "cw-dev" + (now - d.at < (d.kind === "mobile" ? PHONE_ACTIVE_MS : ONLINE_MS) ? " is-on" : "") });
    row.createSpan({ text: (d.kind === "mobile" ? "📱 " : "💻 ") + (d.name || id) + (id === p.local.dev ? t("thisDev") : "") });
    row.createSpan({ cls: "cw-dev-at", text: ago(d.at) + (d.kind === "desktop" ? ` · ${d.anki ? t("ankiOn") : t("ankiOff")}` : "") });
  }
  box.createDiv({ cls: "cw-sync-h", text: t("recent") });
  const list = p.sync.recentAnswers();
  if (!list.length) {
    box.createDiv({ cls: "cw-hint", text: t("none") });
    return;
  }
  const step = (st, label, done, warn) => st.createSpan({ cls: "cw-stage" + (done ? " is-done" : "") + (warn ? " is-bad" : ""), text: label });
  for (const x of list.slice(0, 30)) {
    const row = box.createDiv({ cls: "cw-ans" }), stage = x.state;
    row.createSpan({ cls: "cw-ans-at", text: (0, import_obsidian7.moment)(x.at).format("HH:mm") });
    row.createSpan({ cls: `cw-ans-ease is-${x.ease}`, text: t("ease" + x.ease) });
    row.createSpan({ cls: "cw-ans-dev", text: p.sync.devName(x.dev) });
    const st = row.createSpan({ cls: "cw-stages" });
    step(st, t("stSaved"), true);
    st.createSpan({ cls: "cw-stage-sep", text: "→" });
    step(st, t("stUp"), stage !== "local");
    st.createSpan({ cls: "cw-stage-sep", text: "→" });
    step(
      st,
      stage === "rejected" ? t("rejectedAs", { e: x.err || "" }) : stage === "applied" ? `${t("stAnki")} · ${x.ivl ? t("ivl", { n: x.ivl }) : t("ivl0")}` : t("stAnki"),
      stage === "applied",
      stage === "rejected"
    );
  }
}

// src/triage-view.js
var import_obsidian9 = require("obsidian");

// src/inbox.js
function insertIntoTarget(data, cleaned, beforeRe) {
  const L = data.split("\n");
  if (beforeRe) {
    const idx = L.findIndex((l) => beforeRe.test(l));
    if (idx >= 0) {
      const ins = cleaned.split("\n");
      if (idx > 0 && L[idx - 1].trim() !== "") ins.unshift("");
      ins.push("");
      L.splice(idx, 0, ...ins);
      return L.join("\n");
    }
  }
  const trimmed = data.replace(/\n+$/, "");
  return trimmed ? `${trimmed}

${cleaned}
` : `${cleaned}
`;
}
function serializeCwMeta(meta) {
  const entries = Object.entries(meta || {}).filter(([, v]) => String(v || "").trim());
  return entries.length ? " <!-- cw:" + entries.map(([k, v]) => `${k}=${String(v).replace(/;/g, "%3B")}`).join(";") + " -->" : "";
}
async function promoteDraft(plugin, draft) {
  const vault = plugin.app.vault;
  const targetPath = trimSlashes(plugin.settings.inboxPromoteTarget) || plugin.tracker.journalPath(Date.now());
  const targetFile = vault.getAbstractFileByPath(targetPath);
  if (!targetFile) return { ok: false, reason: "noTarget", targetPath };
  const srcCur = await vault.cachedRead(draft.file);
  if (removeExactBlockText(srcCur, draft.line, draft.text) == null) return { ok: false, reason: "changed" };
  const cleaned = stripCwMeta(draft.text).trimEnd();
  if ((await vault.cachedRead(targetFile)).includes(cleaned.trim())) return { ok: false, reason: "dupTarget", targetPath };
  let beforeRe = null;
  const rawAnchor = String(plugin.settings.inboxInsertBefore || "").trim();
  if (rawAnchor) {
    try {
      beforeRe = new RegExp(rawAnchor);
    } catch {
    }
  }
  let beforeTarget = "", afterTarget = "";
  await vault.process(targetFile, (data) => {
    beforeTarget = data;
    afterTarget = insertIntoTarget(data, cleaned, beforeRe);
    return afterTarget;
  });
  const srcDel = await removeExactBlock(vault, draft.file, draft.line, draft.text);
  if (!srcDel.ok) {
    await restoreExact(vault, targetFile, afterTarget, beforeTarget);
    return { ok: false, reason: "changed" };
  }
  plugin.poolService.cache = null;
  return {
    ok: true,
    targetPath,
    undo: async () => {
      if (!await restoreExact(vault, draft.file, srcDel.after, srcDel.before)) return false;
      if (!await restoreExact(vault, targetFile, afterTarget, beforeTarget)) {
        await restoreExact(vault, draft.file, srcDel.before, srcDel.after);
        return false;
      }
      plugin.poolService.cache = null;
      return true;
    }
  };
}
async function dismissDraft(plugin, draft, todayIso) {
  const vault = plugin.app.vault;
  const srcDel = await removeExactBlock(vault, draft.file, draft.line, draft.text);
  if (!srcDel.ok) return { ok: false, reason: "changed" };
  let logUndo = null;
  const key = draft.meta?.key, inboxDir = trimSlashes(plugin.settings.inboxFolder || "");
  if (key && inboxDir) {
    const linkM = stripCognitiveMarks(draft.text).match(/\[\[([^\]|#\n]+)/);
    const line = `- ${todayIso} \`${key}\`` + (linkM ? ` [[${linkM[1].trim()}]]` : "");
    logUndo = (await appendLine(vault, `${inboxDir}/_dismissed.md`, "---\nprivate: true\n---\n\n", line, "---\nprivate: true\n---\n\n")).undo;
  }
  plugin.poolService.cache = null;
  return {
    ok: true,
    undo: async () => {
      if (!await restoreExact(vault, draft.file, srcDel.after, srcDel.before)) return false;
      if (logUndo) await logUndo();
      plugin.poolService.cache = null;
      return true;
    }
  };
}
async function dismissMany(plugin, drafts, todayIso) {
  const sorted = [...drafts].sort((a, b) => a.file.path.localeCompare(b.file.path) || b.line - a.line);
  const undos = [];
  for (const d of sorted) {
    const res = await dismissDraft(plugin, d, todayIso);
    if (res.ok && res.undo) undos.push(res.undo);
  }
  return {
    ok: undos.length > 0,
    count: undos.length,
    undo: async () => {
      let all = true;
      for (const fn of [...undos].reverse()) if (!await fn()) all = false;
      return all;
    }
  };
}
async function deferDraft(plugin, draft, todayIso) {
  const base = draft.meta?.cool && draft.meta.cool > todayIso ? draft.meta.cool : todayIso;
  const nextCool = shiftIsoDay(base, 1), lines = draft.text.split("\n");
  const idx = Math.max(0, lines.findIndex((l) => /<!--\s*cw:/.test(l)));
  lines[idx] = setCwCool(lines[idx], nextCool);
  const res = await swapExactBlock(plugin.app.vault, draft.file, draft.line, draft.text, lines.join("\n"));
  if (!res.ok) return { ok: false, reason: "changed" };
  plugin.poolService.cache = null;
  return { ok: true, cool: nextCool };
}
async function moveDraftToTutor(plugin, draft) {
  const vault = plugin.app.vault, inboxDir = trimSlashes(plugin.settings.inboxFolder || "");
  if (!inboxDir) return { ok: false, reason: "changed" };
  if (removeExactBlockText(await vault.cachedRead(draft.file), draft.line, draft.text) == null) return { ok: false, reason: "changed" };
  const firstRaw = draft.text.split("\n")[0] || "";
  let summary = plain(firstRaw.replace(CARD_TAG_STRIP_RE, "")) || plain(draft.text);
  if (summary.length > 120) summary = summary.slice(0, 119) + "…";
  const meta = Object.keys(draft.meta || {}).length ? draft.meta : parseCwMeta(draft.text);
  const tgt = await appendLine(vault, `${inboxDir}/Tutor Queue.md`, "", `- [ ] ${summary} #ct/tutor${serializeCwMeta(meta)}`);
  const srcDel = await removeExactBlock(vault, draft.file, draft.line, draft.text);
  if (!srcDel.ok) {
    await tgt.undo();
    return { ok: false, reason: "changed" };
  }
  plugin.poolService.cache = null;
  return {
    ok: true,
    undo: async () => {
      if (!await restoreExact(vault, draft.file, srcDel.after, srcDel.before)) return false;
      await tgt.undo();
      plugin.poolService.cache = null;
      return true;
    }
  };
}
async function keepPlainDraft(plugin, draft) {
  const next = stripCognitiveMarks(unCloze(draft.text.replace(CARD_TAG_STRIP_RE, "")));
  const res = await swapExactBlock(plugin.app.vault, draft.file, draft.line, draft.text, next);
  if (!res.ok) return { ok: false, reason: "changed" };
  plugin.poolService.cache = null;
  return {
    ok: true,
    undo: async () => {
      const ok = await restoreExact(plugin.app.vault, draft.file, res.after, res.before);
      if (ok) plugin.poolService.cache = null;
      return ok;
    }
  };
}
async function toggleTutorDone(plugin, item) {
  const next = item.text.replace(/^(\s*-\s+\[)\s(\])/, "$1x$2");
  if (next === item.text) return { ok: false, reason: "changed" };
  const res = await swapExactBlock(plugin.app.vault, item.file, item.line, item.text, next);
  if (!res.ok) return { ok: false, reason: "changed" };
  plugin.poolService.cache = null;
  return {
    ok: true,
    undo: async () => {
      const ok = await restoreExact(plugin.app.vault, item.file, res.after, res.before);
      if (ok) plugin.poolService.cache = null;
      return ok;
    }
  };
}

// src/ui-shared.js
var import_obsidian8 = require("obsidian");
function undoNotice(msg, undoFn) {
  if (!undoFn) {
    new import_obsidian8.Notice(msg);
    return;
  }
  new import_obsidian8.Notice(createFragment((f) => {
    f.appendText(msg);
    f.createEl("button", { text: t("undo") }).onclick = async () => new import_obsidian8.Notice(t(await undoFn() ? "undone" : "cantUndo"));
  }), 1e4);
}
async function copyTutorPrompt(text) {
  try {
    await window.navigator?.clipboard?.writeText(text);
    new import_obsidian8.Notice(t("tutorCopied"));
  } catch (e) {
    new import_obsidian8.Notice(t("tutorCopyFail", { e: e?.message || e }));
  }
}
function getTutorDelegator(plugin) {
  const ad = !plugin.mobile && plugin.app.plugins?.plugins?.["agent-deck"];
  return typeof ad?.api?.delegate === "function" ? ad.api.delegate : null;
}
async function dispatchToTutor(view, item, promptText) {
  const delegate = getTutorDelegator(view.plugin);
  if (!delegate) {
    await copyTutorPrompt(promptText);
    return;
  }
  try {
    await delegate({ file: item.file, line: item.line, newSession: true, promptSuffix: promptText, explicitVault: true });
    new import_obsidian8.Notice(t("tutorDispatched"));
  } catch (e) {
    try {
      await window.navigator?.clipboard?.writeText(promptText);
    } catch {
    }
    new import_obsidian8.Notice(t("tutorDispatchFallback", { e: e?.message || e }));
  }
}
function buildCardTutorPrompt(it, reason) {
  const ctx = (it.ctx || []).map((x) => x.text).join(" › ");
  const pathLoc = `${it.file.path}#L${it.line + 1}`;
  return formatTutorPrompt(t("tutorPrompt"), {
    typeOrTutor: it.type || (it.kind === "card" ? t("kCard") : t("kCloze")),
    contextOrSrc: ctx ? `${pathLoc} (${ctx})` : pathLoc,
    text: cardMd(it.text),
    reason: reason || t("tutorManual")
  });
}
async function openMetaSrc(app, src, fallbackFile, fallbackLine = 0, evt = null) {
  const ref = parseSrcRef(src);
  if (!ref) {
    if (fallbackFile) await openAt(app, fallbackFile, fallbackLine, evt);
    return;
  }
  if (ref.kind === "session") {
    try {
      await window.navigator?.clipboard?.writeText(ref.raw);
    } catch {
    }
    new import_obsidian8.Notice(t("srcCopied", { s: ref.raw }));
    return;
  }
  const f = app.vault.getAbstractFileByPath(ref.path);
  if (!f) {
    new import_obsidian8.Notice(t("srcMissing", { s: ref.path }));
    return;
  }
  let line = ref.line ?? 0;
  if (ref.blockId) {
    const hit = app.metadataCache.getFileCache(f)?.blocks?.[ref.blockId]?.position?.start?.line;
    if (hit != null) line = hit;
    else new import_obsidian8.Notice(t("srcFallback"));
  }
  await openAt(app, f, line, evt);
}
function renderChipRow(parent, cls, chips, onSelect) {
  const row = parent.createDiv({ cls });
  for (const ch of chips) {
    const b = row.createEl("button", { cls: "cw-subject" + (ch.active ? " is-active" : "") + (ch.paused ? " is-paused" : "") });
    b.createSpan({ text: ch.paused ? `⏸ ${ch.label}` : ch.label });
    b.createSpan({ cls: "cw-subject-n", text: String(ch.count) });
    b.onclick = () => onSelect(ch.val);
  }
  return row;
}

// src/triage-view.js
function renderLeechBar(view, cardEl, st, onUncard) {
  cardEl.querySelector(".cw-leech")?.remove();
  const p = view.plugin, lt = Math.max(0, Number(p.settings.leechThreshold) || 0);
  const lapses = Number(st.card?.lapses) || 0;
  if (!st.revealed || st.answered || !lt || lapses < lt) return;
  const bar = cardEl.createDiv({ cls: "cw-leech" });
  bar.createSpan({ cls: "cw-leech-msg", text: t("leechMsg", { n: lapses }) });
  const btns = bar.createSpan({ cls: "cw-leech-btns" });
  btns.createEl("button", { text: t("copyTutor") }).onclick = (evt) => {
    evt.stopPropagation();
    copyTutorPrompt(buildCardTutorPrompt(st.it, t("leechMsg", { n: lapses })));
  };
  if (getTutorDelegator(p)) {
    btns.createEl("button", { text: t("dispatchTutor") }).onclick = (evt) => {
      evt.stopPropagation();
      dispatchToTutor(view, st.it, buildCardTutorPrompt(st.it, t("leechMsg", { n: lapses })));
    };
  }
  if (p.scheduler.canSuspendCard && st.card?.cardId) {
    btns.createEl("button", { text: t("suspendOne") }).onclick = async (evt) => {
      evt.stopPropagation();
      try {
        const res = await p.scheduler.suspendCard(st.card.cardId);
        if (!p.scheduler.isLocal()) p.sync.snapSoon();
        undoNotice(t("suspendedOne"), res.undo);
        st.done?.();
      } catch (e) {
        new import_obsidian9.Notice(t("notRecorded", { e: e.message || e }));
      }
    };
  }
  btns.createEl("button", { text: t("uncardShort") }).onclick = (evt) => {
    evt.stopPropagation();
    onUncard();
  };
}
function renderSrcLink(view, wrap, item) {
  const src = item.meta?.src;
  if (!src) return;
  const a = wrap.createEl("button", { cls: "cw-src-link", text: src });
  a.onclick = (evt) => {
    evt.stopPropagation();
    openMetaSrc(view.app, src, item.file, item.line, evt);
  };
}
function renderInboxCard(view, box, d, todayIso) {
  const p = view.plugin, card = box.createDiv({ cls: "cw-card cw-triage-card" });
  const meta = card.createDiv({ cls: "cw-triage-meta" });
  meta.createSpan({ text: `${d.file.basename} · ${t("draftStats", { c: d.cardCount, b: d.blankCount })}` });
  if (d.type) meta.createSpan({ cls: "cw-type-badge", text: d.type });
  if (!d.hasLink) meta.createSpan({ cls: "cw-muted-tag", text: t("noLinkTag") });
  if (d.meta?.reason) meta.createSpan({ cls: "cw-muted-tag", text: d.meta.reason });
  const body = card.createDiv({ cls: "cw-text cw-md markdown-rendered" });
  import_obsidian9.MarkdownRenderer.render(view.app, cardMd(d.text), body, d.file.path, view);
  renderSrcLink(view, card, d);
  const wrapUndo = (res, msg) => undoNotice(msg, async () => {
    const ok = await res.undo();
    view.render();
    return ok;
  });
  const actions = card.createDiv({ cls: "cw-actions cw-triage-actions" });
  actions.createEl("button", { text: t("promote"), cls: "mod-cta" }).onclick = async () => {
    const res = await promoteDraft(p, d);
    if (!res.ok) {
      new import_obsidian9.Notice(t(res.reason, { p: res.targetPath || "" }));
      return;
    }
    wrapUndo(res, t("promotedTo", { p: res.targetPath }));
    view.render();
  };
  actions.createEl("button", { text: t("dismiss") }).onclick = async () => {
    const res = await dismissDraft(p, d, todayIso);
    if (!res.ok) {
      new import_obsidian9.Notice(t(res.reason));
      return;
    }
    wrapUndo(res, t("dismissedMsg"));
    view.render();
  };
  actions.createEl("button", { text: t("toTutor") }).onclick = async () => {
    const res = await moveDraftToTutor(p, d);
    if (!res.ok) {
      new import_obsidian9.Notice(t(res.reason));
      return;
    }
    wrapUndo(res, t("movedTutorMsg"));
    view.render();
  };
  actions.createEl("button", { text: t("defer1d"), cls: "cw-btn-quiet" }).onclick = async () => {
    const res = await deferDraft(p, d, todayIso);
    if (!res.ok) {
      new import_obsidian9.Notice(t(res.reason));
      return;
    }
    new import_obsidian9.Notice(t("deferredTo", { d: res.cool }));
    view.render();
  };
  card.addEventListener("contextmenu", (evt) => {
    evt.preventDefault();
    evt.stopPropagation();
    const menu = new import_obsidian9.Menu();
    menu.addItem((i) => i.setTitle(t("keepPlain")).setIcon("eraser").onClick(async () => {
      const res = await keepPlainDraft(p, d);
      if (!res.ok) {
        new import_obsidian9.Notice(t(res.reason));
        return;
      }
      wrapUndo(res, t("keptPlainMsg"));
      view.render();
    }));
    menu.addItem((i) => i.setTitle(t("openSrc")).setIcon("file-text").onClick(() => openMetaSrc(view.app, d.meta?.src, d.file, d.line)));
    menu.showAtMouseEvent(evt);
  });
}
function renderInboxTab(view, sec, pool, todayIso) {
  const drafts = pool.inbox || [];
  if (!drafts.length) {
    sec.createDiv({ cls: "cw-hint", text: t("inboxEmpty") });
    return;
  }
  const ready = [], cooling = [], stale = [];
  for (const d of drafts) {
    const cool = d.meta?.cool || "", age = diffIsoDays(d.dateIso, todayIso);
    if (cool && cool > todayIso) cooling.push(d);
    else if (age > INBOX_STALE_DAYS) stale.push(d);
    else ready.push(d);
  }
  for (const d of ready) renderInboxCard(view, sec, d, todayIso);
  if (cooling.length) {
    const det = sec.createEl("details", { cls: "cw-triage-details" });
    det.createEl("summary", { text: t("coolingH", { n: cooling.length }) });
    for (const d of cooling) {
      const row = det.createDiv({ cls: "cw-tutor-row" });
      row.createSpan({ text: `${d.file.basename} · ${t("coolUntil", { d: d.meta.cool })}` });
      row.createSpan({ cls: "cw-hint", text: cardMd(d.text).split("\n")[0].slice(0, 60) });
    }
  }
  if (stale.length) {
    const det = sec.createEl("details", { cls: "cw-triage-details" }), sum = det.createEl("summary");
    sum.createSpan({ text: t("staleH", { n: stale.length }) });
    sum.createEl("button", { text: t("dismissAllStale"), cls: "cw-btn-quiet" }).onclick = async (evt) => {
      evt.preventDefault();
      evt.stopPropagation();
      const res = await dismissMany(view.plugin, stale, todayIso);
      if (!res.ok) return;
      undoNotice(t("dismissedManyMsg", { n: res.count }), async () => {
        const ok = await res.undo();
        view.render();
        return ok;
      });
      view.render();
    };
    for (const d of stale) renderInboxCard(view, det, d, todayIso);
  }
}
function renderTutorTab(view, sec, pool) {
  const items = pool.tutor || [];
  if (!items.length) {
    sec.createDiv({ cls: "cw-hint", text: t("tutorEmpty") });
    return;
  }
  for (const it of items) {
    const row = sec.createDiv({ cls: "cw-card cw-tutor-row" });
    row.createDiv({ cls: "cw-text", text: it.summary });
    const meta = row.createDiv({ cls: "cw-triage-meta" });
    meta.createSpan({ text: it.file.basename });
    if (it.meta?.reason) meta.createSpan({ cls: "cw-muted-tag", text: it.meta.reason });
    renderSrcLink(view, row, it);
    const actions = row.createDiv({ cls: "cw-actions" });
    const prompt = formatTutorPrompt(t("tutorPrompt"), {
      typeOrTutor: t("tutorLabel"),
      contextOrSrc: it.meta?.src || `${it.file.path}#L${it.line + 1}`,
      text: it.summary,
      reason: it.meta?.reason || t("tutorLabel")
    });
    actions.createEl("button", { text: t("copyTutor") }).onclick = () => copyTutorPrompt(prompt);
    if (getTutorDelegator(view.plugin)) {
      actions.createEl("button", { text: t("dispatchTutor") }).onclick = () => dispatchToTutor(view, it, prompt);
    }
    actions.createEl("button", { text: t("tutorDone") }).onclick = async () => {
      const res = await toggleTutorDone(view.plugin, it);
      if (!res.ok) {
        new import_obsidian9.Notice(t(res.reason));
        return;
      }
      undoNotice(t("tutorDoneMsg"), async () => {
        const ok = await res.undo();
        view.render();
        return ok;
      });
      view.render();
    };
  }
}
function renderWalkTabs(view, title, { mode, subj, hasLang, inboxOn, pool, todayBiz }) {
  if (!hasLang && !inboxOn) return;
  const p = view.plugin, tabs = title.createSpan({ cls: "cw-tabs" });
  const readyCount = (pool.inbox || []).filter((d) => (!d.meta?.cool || d.meta.cool <= todayBiz) && diffIsoDays(d.dateIso, todayBiz) <= INBOX_STALE_DAYS).length;
  const tutorCount = (pool.tutor || []).length;
  const mk = (label, active, m, badge) => {
    const b = tabs.createEl("button", { text: label, cls: active ? "is-active" : "" });
    if (badge) b.createSpan({ cls: "cw-badge-cap", text: badge });
    b.onclick = () => {
      p.local.walkMode = m;
      p.saveLocal();
      view.render();
    };
  };
  mk(t("tabMain"), mode === "main" || !!subj, "main");
  if (hasLang) mk(t("tabLang"), mode === "lang", "lang");
  if (inboxOn) {
    mk(t("tabInbox"), mode === "inbox", "inbox", readyCount ? readyCount > INBOX_BADGE_CAP ? `${INBOX_BADGE_CAP}+` : String(readyCount) : "");
    mk(t("tabTutor"), mode === "tutor", "tutor", tutorCount ? String(tutorCount) : "");
  }
}
function renderPacingSlot(view, sec, pool, stale) {
  const p = view.plugin, slot = sec.createDiv();
  p.scheduler.recentAddedCount(pool).then((cnt) => {
    if (stale() || !slot.isConnected || cnt == null) return;
    const goal = p.tracker.goalTarget();
    if (cnt / 14 * 8 > goal) slot.createDiv({ cls: "cw-pacing-hint", text: t("pacingHint", { c: cnt, g: goal }) });
  });
}
function renderSubjectChips(view, sec, { subs, mode, paused, pool, since, canDraw }) {
  const p = view.plugin, inRange = allCards(pool).filter((it) => !it.lang && it.at >= since && canDraw(it));
  const count = {};
  let activeTotal = 0;
  for (const it of inRange) {
    const k = p.subjects.of(it);
    count[k] = (count[k] || 0) + 1;
    if (!paused.has(k)) activeTotal++;
  }
  const chips = [{ val: "main", label: t("all"), count: activeTotal, active: mode === "main", paused: false }];
  for (const name of [...subs.map((x) => x.name), t("other")]) {
    const m = "s:" + name, k = count[name] || 0;
    if (k || m === mode) chips.push({ val: m, label: name, count: k, active: m === mode, paused: paused.has(name) });
  }
  renderChipRow(sec, "cw-subjects", chips, (m) => {
    p.local.walkMode = m;
    p.saveLocal();
    view.render();
  });
}
function renderTypeChips(view, sec, { typeRules, typeFilter, pool, since, subj, canDraw }) {
  if (!typeRules.length) return;
  const p = view.plugin, list = allCards(pool).filter((it) => !it.lang && it.at >= since && (!subj || p.subjects.of(it) === subj) && canDraw(it));
  const counts = {};
  for (const it of list) if (it.type) counts[it.type] = (counts[it.type] || 0) + 1;
  const chips = [{ val: "", label: t("all"), count: list.length, active: typeFilter === "", paused: false }];
  for (const r of typeRules) {
    const k = counts[r.name] || 0;
    if (k || typeFilter === r.name) chips.push({ val: r.name, label: r.name, count: k, active: typeFilter === r.name, paused: false });
  }
  renderChipRow(sec, "cw-subjects cw-types", chips, (val) => {
    p.local.walkType = val;
    p.saveLocal();
    view.render();
  });
}
function showWalkCardMenu(view, evt, it, st, onUncard) {
  evt.preventDefault();
  evt.stopPropagation();
  const p = view.plugin, menu = new import_obsidian9.Menu();
  menu.addItem((i) => i.setTitle(it.kind === "card" ? t("uncardCard") : t("uncardCloze")).setIcon("eraser").onClick(onUncard));
  if (st?.card?.cardId && p.scheduler.isLocal()) {
    menu.addItem((i) => i.setTitle(t("buryCard")).setIcon("clock").onClick(async () => {
      const res = await p.scheduler.buryCard(st.card.cardId);
      if (res?.undo) undoNotice(t("buriedOne"), res.undo);
      st.done?.();
    }));
  }
  menu.addItem((i) => i.setTitle(t("copyTutor")).setIcon("message-circle").onClick(() => copyTutorPrompt(buildCardTutorPrompt(it, t("tutorManual")))));
  if (getTutorDelegator(p)) {
    menu.addItem((i) => i.setTitle(t("dispatchTutor")).setIcon("send").onClick(() => dispatchToTutor(view, it, buildCardTutorPrompt(it, t("tutorManual")))));
  }
  menu.addItem((i) => i.setTitle(t("openSrc")).setIcon("file-text").onClick(() => openAt(view.app, it.file, it.line)));
  menu.showAtMouseEvent(evt);
}

// src/walk-card.js
var import_obsidian10 = require("obsidian");
function createCardState(it, prev, full, hidden, done) {
  return { revealed: !!prev || hidden === full, answered: !!prev, level: null, card: null, reviewable: false, reverse: false, it, goal: !!it.again, done };
}
function renderWalkCard(view, parent, it, depth) {
  const prev = depth ? it : null;
  if (prev) it = prev.it;
  const p = view.plugin, c = parent.createDiv({ cls: `cw-card cw-walk is-${it.kind}` + (prev ? " is-prev" : "") });
  const jd = p.poolService.journalDate(it.file), where = jd ? jd.format("YYYY-MM-DD") : it.file.basename;
  const subj = !it.lang && p.subjects.list().length ? ` · ${p.subjects.of(it)}` : "";
  const metaEl = c.createDiv({ cls: "cw-meta" });
  metaEl.createEl("span", { text: `${it.kind === "card" ? t("kCard") : t("kCloze")} · ${where}${subj}` + (it.again ? t("again") : "") + (prev ? t("prevTag", { n: depth }) : "") });
  if (it.type) metaEl.createSpan({ cls: "cw-type-badge", text: it.type });
  const bc = it.ctx?.length ? c.createDiv({ cls: "cw-crumbs" }) : null, body = c.createDiv({ cls: "cw-text cw-md markdown-rendered" });
  body.addEventListener("click", (evt) => {
    const a = evt.target.closest("a.internal-link");
    if (!a) {
      if (evt.target.closest("a, img")) evt.stopPropagation();
      return;
    }
    evt.preventDefault();
    evt.stopPropagation();
    view.app.workspace.openLinkText(a.getAttribute("data-href") || a.getAttribute("href"), it.file.path, import_obsidian10.Keymap.isModEvent(evt));
  });
  const md = cardMd(it.text), lines = md.split("\n"), full = clozeReveal(md);
  const hiddenOf = (target, rev) => {
    if (it.kind === "card") {
      if (rev && lines.length > 1) return cardMd(lines.slice(1).join("\n")) + "\n\n…";
      return lines[0] + (lines.length > 1 ? "\n\n…" : "");
    }
    return clozeMask(md, target);
  };
  const st = createCardState(it, prev, full, hiddenOf(null, false), () => view.dismissWalk(c));
  const paint = async () => {
    const seq = st.paintSeq = (st.paintSeq || 0) + 1, m = st.revealed ? full : hiddenOf(st.target ?? null, st.reverse), x = st.level != null && it.ctx[st.level];
    let out = m;
    if (x) {
      const L = (await view.app.vault.cachedRead(it.file)).split("\n"), items = view.app.metadataCache.getFileCache(it.file)?.listItems || [], end = listEnds(items).get(x.line);
      if (seq !== st.paintSeq) return;
      if (end == null || L.slice(it.line, it.end + 1).join("\n") !== it.text) {
        new import_obsidian10.Notice(t("ctxStale"));
        st.level = null;
        crumbs();
      } else out = ctxMd(L, x.line, end, it, !st.revealed && it.kind === "card" ? lines[0] + (lines.length > 1 ? "\n	- …" : "") : m);
    }
    body.empty();
    await import_obsidian10.MarkdownRenderer.render(view.app, out, body, it.file.path, view);
    if (seq !== st.paintSeq || out === m) return;
    const tw = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = tw.nextNode()) && !n.data.includes(SELF_MARK)) ;
    const li = n && (n.data = n.data.replace(SELF_MARK, ""), n.parentElement.closest("li"));
    if (!li) return;
    li.addClass("cw-ctx-self");
    body.scrollTop += li.getBoundingClientRect().top - body.getBoundingClientRect().top - 24;
  };
  const crumbs = () => {
    if (!bc) return;
    bc.empty();
    it.ctx.slice(0, st.level ?? it.ctx.length).forEach((x, i) => {
      if (i) bc.createSpan({ cls: "cw-crumb-sep", text: " › " });
      const tx = plain(x.text), a = bc.createSpan({ cls: "cw-crumb", text: tx.length > 40 ? tx.slice(0, 39) + "…" : tx, attr: { "aria-label": (tx.length > 40 ? tx + "\n" : "") + t("crumbTip") } });
      a.onclick = (evt) => {
        evt.stopPropagation();
        if (import_obsidian10.Keymap.isModEvent(evt)) openAt(view.app, it.file, x.line, evt);
        else {
          st.level = i;
          crumbs();
          paint();
        }
      };
    });
    if (st.level == null) return;
    bc.createSpan({ cls: "cw-crumb cw-crumb-fold", text: t("fold") }).onclick = (evt) => {
      evt.stopPropagation();
      st.level = null;
      crumbs();
      paint();
    };
  };
  crumbs();
  paint();
  if (prev) {
    c.cwState = { st, refill: () => {
    } };
    c.createDiv({ cls: "cw-anki is-done", text: `${t("ease" + prev.ease)} · ${prev.label}` });
    c.addEventListener("mousedown", () => view.select(c));
    c.onclick = (evt) => {
      if (import_obsidian10.Keymap.isModEvent(evt)) openAt(view.app, it.file, it.line, evt);
    };
    return c;
  }
  const doUncard = async () => {
    const res = await p.poolService.uncard(it);
    if (!res.ok) {
      new import_obsidian10.Notice(t(res.reason));
      return;
    }
    undoNotice(t("uncarded", { f: it.file.basename }), res.undo);
    if (p.settings.fxSound) FX.erase(fxVol(p.settings));
    view.dismissWalk(c);
  };
  const row = c.createDiv({ cls: "cw-actions" }), statusEl = p.scheduler.enabled ? c.createDiv({ cls: "cw-anki", text: "…" }) : null;
  const syncButtons = () => {
    if (!st.revealed || st.answered) return;
    row.empty();
    if (st.reviewable) answerButtons(view, row, statusEl, st);
    const ub = row.createEl("button", { text: "⌫", cls: "cw-uncard-btn", attr: { "aria-label": t("uncardShort") } });
    ub.onclick = (evt) => {
      evt.stopPropagation();
      doUncard();
    };
    renderLeechBar(view, c, st, doUncard);
  };
  const reveal = () => {
    st.revealed = true;
    paint();
    if (p.settings.fxSound) FX.reveal(fxVol(p.settings));
    p.tracker.spend(st);
    p.tracker.tick(st, "look");
    syncButtons();
  };
  if (hiddenOf(null, false) !== full) row.createEl("button", { text: t("reveal"), cls: "cw-reveal" }).onclick = (evt) => {
    evt.stopPropagation();
    reveal();
  };
  else syncButtons();
  const refill = async () => {
    if (!statusEl || st.answered) return;
    statusEl.empty();
    statusEl.removeClass("is-off");
    const res = await p.scheduler.inspectItem(it, { again: !!it.again, wasReviewable: st.reviewable });
    if (!c.isConnected) return;
    if (!res.ok) {
      statusEl.setText(res.statusText);
      if (res.retryable) statusEl.createEl("button", { text: t("retry") }).onclick = (evt) => {
        evt.stopPropagation();
        refill();
      };
      st.reviewable = false;
      statusEl.toggleClass("is-off", !!res.off);
      syncButtons();
      return;
    }
    st.card = res.card || null;
    const needRepaint = !st.revealed && res.targetCloze && st.target !== res.targetCloze || !st.revealed && !!res.reverse !== st.reverse;
    if (res.targetCloze) st.target = res.targetCloze;
    st.reverse = !!res.reverse;
    if (needRepaint) paint();
    st.reviewable = !!res.reviewable;
    statusEl.setText(res.statusText);
    statusEl.toggleClass("is-off", !!res.off);
    syncButtons();
  };
  c.cwState = { st, refill };
  if (statusEl) refill();
  c.addEventListener("mousedown", () => view.select(c));
  c.onclick = (evt) => {
    if (import_obsidian10.Keymap.isModEvent(evt)) openAt(view.app, it.file, it.line, evt);
  };
  c.addEventListener("contextmenu", (evt) => showWalkCardMenu(view, evt, it, st, doUncard));
  return c;
}
function answerButtons(view, row, el, st) {
  const p = view.plugin;
  for (const ease of [1, 2, 3, 4]) {
    const b = row.createEl("button", { cls: `cw-ease is-${ease}` });
    b.createSpan({ text: t("ease" + ease) });
    const ivlHint = st.card?._preview?.[ease];
    if (ivlHint) b.createSpan({ cls: "cw-ease-ivl", text: ivlHint });
    b.onclick = async (evt) => {
      evt.stopPropagation();
      const rect = b.getBoundingClientRect();
      row.querySelectorAll("button").forEach((x) => x.disabled = true);
      p.tracker.spend(st);
      const dur = Math.max(1, Math.round(st.ms / 1e3));
      try {
        const res = await p.scheduler.answer(st.card, ease, dur);
        st.answered = true;
        st.ease = ease;
        st.label = res.label;
        p.tracker.tick(st, "answer", ease);
        if (ease === 1 && st.it && !st.it.again && view.walkQueue) {
          view.walkQueue.splice(Math.min(3, view.walkQueue.length), 0, { ...st.it, again: true });
          view.updateLeft();
        }
        row.empty();
        row.closest(".cw-card")?.querySelector(".cw-leech")?.remove();
        el.removeClass("is-off");
        el.addClass("is-done");
        el.setText(res.label);
        const good = ease >= 3;
        view.combo = good ? (view.combo || 0) + 1 : ease === 1 ? 0 : view.combo || 0;
        if (p.settings.fxAnim) FX.burst(rect, good);
        if (p.settings.fxSound) {
          if (good) FX.up(fxVol(p.settings), (view.combo - 1) * 2);
          else FX.down(fxVol(p.settings));
        }
        if (good && view.combo >= 3 && p.settings.fxAnim) FX.float(rect, `×${view.combo}`);
        setTimeout(() => st.done?.(), 900);
        if (res.checkDuration && await res.checkDuration()) el.setText(el.getText() + t("durWarn"));
      } catch (e) {
        row.querySelectorAll("button").forEach((x) => x.disabled = false);
        new import_obsidian10.Notice(t("notRecorded", { e: e.message || e }));
      }
    };
  }
}

// src/view.js
var CardView = class _CardView extends import_obsidian11.ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.shift = 0;
    this.focus = new FocusController(this);
  }
  getViewType() {
    return VIEW;
  }
  getDisplayText() {
    return t("viewTitle");
  }
  getIcon() {
    return "layers";
  }
  async onClose() {
    this.plugin.viewClosed();
  }
  async onOpen() {
    this.registerDomEvent(document, "keydown", (evt) => this.onKey(evt));
    this.registerDomEvent(document, "keydown", (evt) => this.focus.onEscape(evt, _CardView), true);
    this.scope = new import_obsidian11.Scope(this.app.scope);
    this.register(() => this.focus.dispose());
    this.plugin.tracker.mark = Date.now();
    await this.render();
    this.plugin.sync.poll();
  }
  onKey(evt) {
    if (this.activeMode === "inbox" || this.activeMode === "tutor") return;
    if (this.app.workspace.getActiveViewOfType(_CardView) !== this || evt.metaKey || evt.ctrlKey || evt.altKey || evt.isComposing) return;
    if (evt.target instanceof HTMLElement && evt.target.closest("input, textarea, select, [contenteditable='true']")) return;
    const cards = [...this.contentEl.querySelectorAll(LIVE_SEL)], c = this.selected?.isConnected && this.selected.matches(LIVE_SEL) ? this.selected : null;
    if (evt.key === "ArrowDown" || evt.key === "ArrowUp") {
      if (!cards.length) return;
      evt.preventDefault();
      if (evt.key === "ArrowUp" && c && cards[0] === c && this.history?.length > this.backEls.length) {
        this.back();
        return;
      }
      const i = c ? cards.indexOf(c) + (evt.key === "ArrowDown" ? 1 : -1) : 0, to = cards[Math.max(0, Math.min(cards.length - 1, i))];
      if (this.focus.focused) {
        if (to !== c) {
          const dir = evt.key === "ArrowDown" ? 1 : -1;
          this.focus.flipOut(c, dir);
          this.focus.focusOn(to, null, dir);
        }
      } else this.select(to, true);
      return;
    }
    if (!c) return;
    const btn = evt.key === " " ? c.querySelector(".cw-reveal") : /^[1-4]$/.test(evt.key) ? c.querySelector(`.cw-ease.is-${evt.key}`) : null;
    if (evt.key === " " || btn) evt.preventDefault();
    if (btn && !btn.disabled) btn.click();
  }
  select(c, scroll) {
    if (this.selected && this.selected !== c) this.selected.removeClass("is-selected");
    this.selected = c || null;
    if (c) {
      c.addClass("is-selected");
      if (scroll) c.scrollIntoView({ block: "nearest" });
    }
  }
  async render() {
    const seq = this.renderSeq = (this.renderSeq || 0) + 1, stale = () => seq !== this.renderSeq;
    const el = this.contentEl, p = this.plugin, today = todayKey();
    el.empty();
    el.addClass("cw-view");
    this.selected = null;
    this.focus.bindKeys();
    const top = el.createDiv({ cls: "cw-top" }), head = top.createDiv({ cls: "cw-head" }), btns = (head.createEl("b", { text: t("head", { date: today }) }), head.createSpan({ cls: "cw-head-btns" }));
    this.backEls = [];
    this.backBtn = btns.createEl("button", { text: "↶", attr: { "aria-label": t("backTip") } });
    this.backBtn.onclick = () => this.back();
    this.backBtn.disabled = !this.history?.length;
    this.focusBtn = btns.createEl("button", { text: "◎", cls: "cw-focus-btn", attr: { "aria-label": t("focusTip") } });
    this.focusBtn.onclick = () => {
      if (this.focusBtn.disabled) return;
      if (this.focus.focused) this.focus.exit();
      else this.focus.enter();
    };
    btns.createEl("button", { text: "↻", attr: { "aria-label": t("againTip") } }).onclick = () => {
      if (this.activeMode === "inbox" || this.activeMode === "tutor") p.poolService.cache = null;
      else this.shift++;
      this.render();
    };
    this.pauseBtn = p.settings.reviewLog ? btns.createEl("button", { cls: "cw-pause-btn" }) : null;
    if (this.pauseBtn) this.pauseBtn.onclick = () => p.tracker.setPaused(!p.tracker.paused);
    this.updatePause();
    this.syncEl = top.createDiv({ cls: "cw-sync" });
    renderSync(this);
    this.goalEl = top.createDiv({ cls: "cw-goal" });
    this.updateGoal();
    await this.renderWalk(el, today, stale);
    if (!stale() && this.focus.focused) {
      const f = el.querySelector(LIVE_SEL);
      if (f) this.focus.focusOn(f, null);
    }
  }
  updatePause() {
    const on = !!this.plugin.tracker.paused;
    this.contentEl.toggleClass("is-paused", on);
    if (!this.pauseBtn) return;
    this.pauseBtn.setText(on ? "▶︎" : "‖");
    this.pauseBtn.setAttr("aria-label", t(on ? "resumeTip" : "pauseTip"));
  }
  renderSync() {
    renderSync(this);
  }
  updateGoal() {
    const g = this.goalEl;
    if (!g?.isConnected) return;
    const p = this.plugin, done = p.tracker.goalDone(), goal = p.tracker.goalTarget();
    g.empty();
    g.toggleClass("is-met", done >= goal);
    g.createDiv({ cls: "cw-goal-bar" }).createDiv({ cls: "cw-goal-fill" }).setCssStyles({ width: Math.min(100, done / goal * 100) + "%" });
    g.createSpan({ cls: "cw-goal-text", text: t(done >= goal ? "goalMet" : "goal", { done, goal }) });
    const days = p.scheduler.getReviewDaysMap();
    if (days) {
      const row = g.createDiv({ cls: "cw-streak" }), today = todayKey();
      const n = (d) => Math.max(days[d] || 0, p.tracker.dayCount(d));
      for (let i = 13; i >= 0; i--) {
        const d = (0, import_obsidian11.moment)().subtract(i, "days").format("YYYY-MM-DD"), k = n(d);
        row.createSpan({ cls: "cw-day" + (k >= goal ? " is-met" : k ? " is-some" : ""), attr: { "aria-label": t("dayTip", { d, n: k }) } });
      }
      let streak = 0;
      for (let i = n(today) ? 0 : 1; n((0, import_obsidian11.moment)().subtract(i, "days").format("YYYY-MM-DD")); i++) streak++;
      row.createSpan({ cls: "cw-streak-text", text: streak ? t("streak", { n: streak }) : t("streak0") });
    } else p.scheduler.reviewDays().then((ok) => {
      if (ok) this.updateGoal();
    });
    this.updateLeft();
  }
  bumpGoal() {
    const g = this.goalEl;
    if (!g?.isConnected || reducedMotion()) return;
    g.querySelector(".cw-goal-fill")?.animate?.([{ filter: "brightness(1.35)", transform: "scaleY(1.6)" }, { filter: "none", transform: "none" }], { duration: 420, easing: GLIDE_EASE });
    g.querySelector(".cw-goal-text")?.animate?.([{ transform: "scale(1.18)" }, { transform: "none" }], { duration: 320, easing: GLIDE_EASE });
  }
  updateLeft() {
    const el = this.leftEl;
    if (!el?.isConnected) return;
    const k = this.activeMode === "inbox" || this.activeMode === "tutor" ? 0 : this.contentEl.querySelectorAll(LIVE_SEL + ":not(.is-prev)").length + (this.walkQueue?.length || 0);
    el.setText(k ? t("left", { n: k }) : "");
  }
  walkFinished(box) {
    const p = this.plugin, done = p.tracker.goalDone(), goal = p.tracker.goalTarget();
    const f = box.createDiv({ cls: "cw-finish" + (done >= goal ? " is-met" : "") });
    if (done >= goal) {
      const svg = f.createDiv({ cls: "cw-check" }).createSvg("svg", { attr: { viewBox: "0 0 52 52" } });
      svg.createSvg("circle", { attr: { cx: 26, cy: 26, r: 23 } });
      svg.createSvg("path", { attr: { d: "M15 27 l7 7 l15 -16" } });
    }
    f.createDiv({ cls: "cw-finish-t", text: done >= goal ? t("finishMet", { goal }) : t("finish") });
    f.createDiv({ cls: "cw-hint", text: done >= goal ? t("finishMetHint") : t("finishHint") });
    f.createEl("button", { text: t("more10") }).onclick = () => {
      this.target = Math.max(goal, done) + 10;
      this.targetDay = todayKey();
      this.render();
    };
    this.updateLeft();
  }
  async renderWalk(el, today, stale = () => false) {
    const p = this.plugin, n = p.settings.reviewCount, subs = p.subjects.list(), hasLang = p.poolService.langOn();
    const inboxOn = !!String(p.settings.inboxFolder || "").trim(), want = p.local.walkMode;
    const typeRules = parseCardTypes(p.settings.cardTypes);
    const typeFilter = typeRules.some((r) => r.name === p.local.walkType) ? p.local.walkType : "";
    const mode = want === "main" || want === "lang" && hasLang || (want === "inbox" || want === "tutor") && inboxOn || want?.startsWith("s:") && (subs.some((x) => "s:" + x.name === want) || want === "s:" + t("other")) ? want : "main";
    this.activeMode = mode;
    const triage = mode === "inbox" || mode === "tutor";
    if (triage && this.focus.focused) this.focus.exit();
    if (this.focusBtn) this.focusBtn.disabled = triage;
    if (this.backBtn) this.backBtn.disabled = triage || !this.history?.length;
    const subj = mode.startsWith("s:") ? mode.slice(2) : null;
    const range = WALK_RANGES.some((r) => r[0] === p.local.walkRange) ? p.local.walkRange : "all";
    const days = WALK_RANGES.find((r) => r[0] === range)[2];
    const since = days ? (0, import_obsidian11.moment)(today, "YYYY-MM-DD").subtract(days - 1, "days").valueOf() : -Infinity;
    const pool = await p.poolService.walk();
    if (stale()) return;
    const todayBiz = p.tracker.businessDay(), s = el.createDiv({ cls: "cw-sec cw-walk-sec" }), h = s.createDiv({ cls: "cw-sec-h" }), title = h.createEl("span", { text: t("walk") });
    renderWalkTabs(this, title, { mode, subj, hasLang, inboxOn, pool, todayBiz });
    if (mode === "inbox") {
      renderInboxTab(this, s, pool, todayBiz);
      return;
    }
    if (mode === "tutor") {
      renderTutorTab(this, s, pool);
      return;
    }
    const lang2 = mode === "lang", paused = new Set(Array.isArray(p.settings.pausedSubjects) ? p.settings.pausedSubjects : []);
    let notes = null;
    if (p.scheduler.enabled) {
      try {
        notes = await p.scheduler.openNotes(pool);
      } catch {
      }
    }
    if (stale()) return;
    const inScope = (it) => !!it.lang === lang2 && it.at >= since && (!subj || p.subjects.of(it) === subj) && (lang2 || subj || !paused.has(p.subjects.of(it))) && (lang2 || !typeFilter || it.type === typeFilter);
    const canDraw = (it) => {
      if (!notes) return true;
      const k = p.scheduler.noteKey(it);
      return !k || notes.open.has(k);
    };
    const pick = (arr) => arr.filter((it) => inScope(it) && canDraw(it));
    const src = { card: pick(pool.card), cloze: pick(pool.cloze) }, dueN = notes?.due || /* @__PURE__ */ new Set();
    const rand = rng(today + "#" + this.shift + "#" + mode + "#" + range + "#" + typeFilter), weigh = p.poolService.drawWeigher(notes), shuffle = (arr, r) => weightedShuffle(arr, r, weigh);
    const due = dueN.size ? shuffle([...src.card, ...src.cloze].filter((it) => dueN.has(p.scheduler.noteKey(it))), rand) : [];
    h.createEl("span", { cls: "cw-hint", text: t("counts", { c: src.card.length, z: src.cloze.length }) + (due.length ? t("dueN", { n: due.length }) : "") });
    this.leftEl = h.createSpan({ cls: "cw-hint cw-left" });
    const rtabs = title.createSpan({ cls: "cw-tabs cw-range" });
    for (const [r, key] of WALK_RANGES) rtabs.createEl("button", { text: t(key), cls: r === range ? "is-active" : "" }).onclick = async () => {
      p.local.walkRange = r;
      p.saveLocal();
      this.render();
    };
    if (p.scheduler.enabled && !lang2) renderPacingSlot(this, s, pool, stale);
    if (subs.length && (mode === "main" || subj)) renderSubjectChips(this, s, { subs, mode, paused, pool, since, canDraw });
    if (!lang2) renderTypeChips(this, s, { typeRules, typeFilter, pool, since, subj, canDraw });
    const order = [...due], taken = new Set(due);
    const lists = weightedShuffle(Object.keys(src), rand, () => 1).map((k) => shuffle(src[k], rand).filter((x) => !taken.has(x)));
    for (let i = 0; lists.some((l) => i < l.length); i++) for (const l of lists) if (i < l.length) order.push(l[i]);
    if (notes) {
      const can = (it) => notes.open.has(p.scheduler.noteKey(it));
      order.splice(0, order.length, ...order.filter(can), ...order.filter((it) => !can(it)));
    }
    if (!order.length) {
      const held = allCards(pool).some(inScope);
      s.createDiv({ cls: "cw-hint", text: held ? t("emptyDue") : lang2 ? t("emptyLang") : typeFilter ? t("emptyType") : subj ? t("emptySubj", { s: subj }) : days ? t("emptyRange", { n: days }) : t("emptyAll") });
      return;
    }
    this.walkBox = s;
    if (this.targetDay !== today) {
      this.target = 0;
      this.targetDay = today;
    }
    const left = Math.max(0, Math.max(p.tracker.goalTarget(), this.target || 0) - p.tracker.goalDone());
    if (!left) {
      this.walkQueue = [];
      this.walkFinished(s);
      return;
    }
    const batch = order.slice(0, left);
    this.walkQueue = batch.slice(n);
    for (const it of batch.slice(0, n)) this.walkCard(s, it);
    this.updateLeft();
  }
  dismissWalk(c) {
    if (!c.matches(LIVE_SEL)) return;
    const st = c.cwState?.st;
    if (st?.answered) {
      this.dropBack();
      (this.history || (this.history = [])).push({ it: st.it, ease: st.ease, label: st.label });
      if (this.backBtn) this.backBtn.disabled = false;
    }
    const inFocus = this.focus.focused && c.hasClass("is-focus");
    const finish = () => {
      const box = c.parentElement, wasSel = this.selected === c, at = box ? [...box.querySelectorAll(".cw-walk:not(.is-prev)")].indexOf(c) : -1;
      c.remove();
      const next = box === this.walkBox ? this.walkQueue?.shift() : null;
      if (next) this.walkCard(box, next);
      else if (box && !box.querySelector(".cw-walk:not(.is-prev)") && box === this.walkBox) this.walkFinished(box);
      this.updateLeft();
      if (wasSel || inFocus) {
        const rest = box ? [...box.querySelectorAll(LIVE_SEL + ":not(.is-prev)")] : [];
        const to = rest[Math.min(at, rest.length - 1)];
        if (inFocus && this.focus.focused && to) this.focus.focusOn(to, null);
        else this.select(to, true);
      }
    };
    if (inFocus) {
      c.addClass("is-exiting");
      this.focus.flipOut(c, 1);
      finish();
    } else collapseCard(c, finish);
  }
  back() {
    const box = this.walkBox, cur = this.focus.focused ? this.contentEl.querySelector(".cw-walk.is-focus:not(.is-exiting)") : this.selected;
    const depth = this.backEls.indexOf(cur) + 1 + 1;
    let c = this.backEls[depth - 1];
    if (!c?.isConnected) {
      const h = this.history || [];
      if (depth > h.length || !box?.isConnected) {
        new import_obsidian11.Notice(t("noPrev"));
        return;
      }
      c = this.walkCard(box, h[h.length - depth], depth);
      const top = [...box.children].find((x) => x !== c && (x.hasClass("cw-walk") || x.hasClass("cw-finish")));
      if (top) box.insertBefore(c, top);
      this.backEls[depth - 1] = c;
      if (!this.focus.focused) glide(c, null, -28);
    }
    if (this.focus.focused) {
      if (c !== cur) {
        this.focus.flipOut(cur, -1);
        this.focus.focusOn(c, null, -1);
      }
    } else this.select(c, true);
  }
  dropBack() {
    for (const e of this.backEls || []) if (e.isConnected) collapseCard(e);
    this.backEls = [];
  }
  walkCard(parent, it, depth) {
    return renderWalkCard(this, parent, it, depth);
  }
  recheck() {
    for (const c of this.contentEl.querySelectorAll(LIVE_SEL)) c.cwState?.refill();
  }
};

// src/settings.js
var import_obsidian12 = require("obsidian");
var CWSettings = class extends import_obsidian12.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  display() {
    const c = this.containerEl;
    c.empty();
    const p = this.plugin, s = p.settings;
    const save = () => p.saveSettings();
    const text = (name, desc, key) => new import_obsidian12.Setting(c).setName(name).setDesc(desc || "").addText((x) => x.setValue(String(s[key] ?? "")).onChange(async (v) => {
      s[key] = v;
      await save();
    }));
    const num = (name, desc, key, min = 1, float = false) => new import_obsidian12.Setting(c).setName(name).setDesc(desc || "").addText((x) => x.setValue(String(s[key])).onChange(async (v) => {
      const n = float ? parseFloat(v) : parseInt(v);
      if (n >= min) {
        s[key] = n;
        await save();
      }
    }));
    const tog = (name, desc, key) => new import_obsidian12.Setting(c).setName(name).setDesc(desc || "").addToggle((x) => x.setValue(!!s[key]).onChange(async (v) => {
      s[key] = v;
      await save();
    }));
    const area = (name, desc, key, rows) => {
      let ta;
      new import_obsidian12.Setting(c).setName(name).setDesc(desc).addTextArea((x) => {
        ta = x;
        x.setValue(String(s[key] ?? "")).onChange(async (v) => {
          s[key] = v;
          await save();
        });
        x.inputEl.rows = rows;
        x.inputEl.addClass("cw-wide");
      });
      return ta;
    };
    new import_obsidian12.Setting(c).setName(t("sSync")).setDesc(t("sSyncD")).setHeading();
    text(t("sRelayUrl"), t("sRelayUrlD"), "relayUrl");
    new import_obsidian12.Setting(c).setName(t("sRelayTok")).setDesc(t("sRelayTokD")).addText((x) => {
      x.inputEl.type = "password";
      x.setValue(String(s.relayToken || "")).onChange(async (v) => {
        s.relayToken = v;
        await save();
      });
    });
    new import_obsidian12.Setting(c).setName(t("sDevName")).setDesc(t("sDevNameD")).addText((x) => x.setValue(p.local.name).onChange((v) => {
      p.local.name = v.trim() || p.local.name;
      p.saveLocal();
    }));
    const test = new import_obsidian12.Setting(c).setName(t("sTest"));
    test.addButton((b) => b.setButtonText(t("sTest")).onClick(async () => {
      const t0 = Date.now();
      try {
        await p.sync.relay.run([["PING"]]);
        test.setDesc(t("sTestOk", { ms: Date.now() - t0 }));
        p.sync.syncState = { connecting: true };
        p.sync.poll();
      } catch (e) {
        test.setDesc(t("sTestFail", { e: e.message || e }));
      }
    }));
    new import_obsidian12.Setting(c).setName(t("sCards")).setHeading();
    text(t("sJournal"), t("sJournalD"), "journalFolder");
    text(t("sExclude"), t("sExcludeD"), "excludeFolders");
    text(t("sPrivate"), t("sPrivateD"), "privateLinks");
    num(t("sCount"), "", "reviewCount");
    num(t("sGoal"), "", "reviewGoal");
    tog(t("sAutoOpen"), t("sAutoOpenD"), "autoOpen");
    const subjArea = area(t("sSubjects"), t("sSubjectsD"), "subjects", 6);
    let fillSubjBoost = () => {
    };
    subjArea.inputEl.addEventListener("blur", () => fillSubjBoost());
    new import_obsidian12.Setting(c).setName(t("sSuggest")).setDesc(t("sSuggestD")).addButton((b) => b.setButtonText(t("sSuggestB")).onClick(async () => {
      b.setDisabled(true);
      try {
        const lines = await p.subjects.suggest();
        if (!lines.length) {
          new import_obsidian12.Notice(t("suggestNone"));
          return;
        }
        s.subjects = [String(s.subjects || "").trim(), ...lines].filter(Boolean).join("\n");
        subjArea.setValue(s.subjects);
        await save();
        fillSubjBoost();
        new import_obsidian12.Notice(t("suggestAdded", { n: lines.length }));
      } finally {
        b.setDisabled(false);
      }
    }));
    new import_obsidian12.Setting(c).setName(t("sWeight")).setHeading();
    num(t("sRecent"), t("sRecentD"), "recentBoost", 1, true);
    num(t("sDue"), t("sDueD"), "dueBoost", 1, true);
    area(t("sBoost"), t("sBoostD"), "boostLinks", 3);
    num(t("sBoostN"), t("sBoostND"), "linkBoost", 1, true);
    const subjBox = c.createDiv();
    fillSubjBoost = () => {
      subjBox.empty();
      const subs = p.subjects.list();
      if (!subs.length) return;
      const paused = new Set(Array.isArray(s.pausedSubjects) ? s.pausedSubjects : []);
      new import_obsidian12.Setting(subjBox).setName(t("sSubjB")).setDesc(t("sSubjBD"));
      for (const name of [...subs.map((x) => x.name), t("other")]) {
        new import_obsidian12.Setting(subjBox).setName(name).addText((x) => x.setValue(String(s.subjectBoost?.[name] ?? 1)).onChange(async (v) => {
          const n = parseFloat(v);
          if (n >= 1) {
            (s.subjectBoost || (s.subjectBoost = {}))[name] = n;
            await save();
          }
        })).addToggle((tg) => tg.setTooltip(t("sSubjPauseTip")).setValue(paused.has(name)).onChange(async (on) => {
          if (on) paused.add(name);
          else paused.delete(name);
          s.pausedSubjects = [...paused];
          await save();
        }));
      }
    };
    fillSubjBoost();
    new import_obsidian12.Setting(c).setName(t("sLang")).setHeading();
    text(t("sLangP"), t("sLangPD"), "langPattern");
    text(t("sLangE"), t("sLangED"), "langExcept");
    tog(t("sLangG"), t("sLangGD"), "langGuess");
    text(t("sKnow"), t("sKnowD"), "knowledgeFolders");
    new import_obsidian12.Setting(c).setName(t("sSched")).setHeading();
    new import_obsidian12.Setting(c).setName(t("sSchedMode")).setDesc(t("sSchedModeD")).addDropdown((dd) => {
      dd.addOption("anki", t("sSchedAnki")).addOption("local", t("sSchedLocal")).setValue(s.schedulerMode || "anki").onChange(async (v) => {
        s.schedulerMode = v;
        if (v === "local") await p.scheduler.init();
        await save();
        p.views().forEach((vw) => vw.render());
        this.display();
      });
    });
    if (s.schedulerMode === "local") {
      new import_obsidian12.Setting(c).setName(t("sFsrsRet")).setDesc(t("sFsrsRetD")).addText((x) => x.setValue(String(s.fsrsRetention ?? 0.9)).onChange(async (v) => {
        const n = parseFloat(v);
        if (n >= 0.7 && n <= 0.97) {
          s.fsrsRetention = n;
          await save();
        }
      }));
      num(t("sFsrsMax"), "", "fsrsMaxInterval", 1);
      text(t("sFsrsLearn"), t("sFsrsLearnD"), "fsrsLearnSteps");
      text(t("sFsrsRelearn"), t("sFsrsLearnD"), "fsrsRelearnSteps");
      tog(t("sFsrsFuzz"), t("sFsrsFuzzD"), "fsrsFuzz");
      tog(t("sFsrsBury"), t("sFsrsBuryD"), "fsrsBurySiblings");
      text(t("sFsrsEasyDays"), t("sFsrsEasyDaysD"), "fsrsEasyDays");
      const wArea = area(t("sFsrsWeights"), t("sFsrsWeightsD"), "fsrsWeights", 3);
      wArea.inputEl.addEventListener("blur", () => {
        if (!isValidWeightsInput(wArea.getValue())) new import_obsidian12.Notice(t("sFsrsWeightsBad"));
      });
      const swArea = area(t("sFsrsSubjWeights"), t("sFsrsSubjWeightsD"), "fsrsSubjectWeights", 3);
      swArea.inputEl.addEventListener("blur", () => {
        if (!isValidSubjectWeightsInput(swArea.getValue())) new import_obsidian12.Notice(t("sFsrsSubjWeightsBad"));
      });
      new import_obsidian12.Setting(c).setName(t("sExportRevlog")).setDesc(t("sExportRevlogD")).addButton((b) => b.setButtonText(t("sExportRevlogB")).onClick(async () => {
        b.setDisabled(true);
        try {
          const res = await p.scheduler.local.exportRevlogCsv();
          if (!res.count) {
            new import_obsidian12.Notice(t("exportRevlogEmpty"));
            return;
          }
          if (!p.mobile && typeof URL?.createObjectURL === "function") {
            const url = URL.createObjectURL(new Blob([res.csv], { type: "text/csv;charset=utf-8" }));
            const a = document.body.createEl("a", { attr: { href: url, download: `card-walk-revlog-${p.tracker.businessDay()}.csv` } });
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1e3);
          }
          new import_obsidian12.Notice(t("exportRevlogOk", res));
        } catch (e) {
          new import_obsidian12.Notice(t("exportRevlogFail", { e: e?.message || e }));
        } finally {
          b.setDisabled(false);
        }
      }));
      if (!p.mobile) {
        new import_obsidian12.Setting(c).setName(t("sImportAnki")).setDesc(t("sImportAnkiD")).addButton((b) => b.setButtonText(t("sImportAnkiB")).onClick(async () => {
          b.setDisabled(true);
          try {
            const res = await p.scheduler.local.importFromAnki();
            new import_obsidian12.Notice(t("importAnkiOk", res));
            p.views().forEach((vw) => vw.render());
          } catch (e) {
            new import_obsidian12.Notice(t("importAnkiFail", { e: e?.message || e }));
          } finally {
            b.setDisabled(false);
          }
        }));
      }
      tog(t("sLog"), t("sLogD"), "reviewLog");
      text(t("sLogTpl"), t("sLogTplD", { tpl: t("logTpl") }), "reviewLogTemplate");
    } else {
      new import_obsidian12.Setting(c).setName(t("sAnki")).setHeading();
      tog(t("sAnkiR"), t("sAnkiRD"), "ankiReview");
      text(t("sAnkiUrl"), "", "ankiUrl");
      tog(t("sDurChk"), t("sDurChkD"), "durationCheck");
      tog(t("sAutoSync"), t("sAutoSyncD"), "ankiAutoSync");
      tog(t("sLog"), t("sLogD"), "reviewLog");
      text(t("sLogTpl"), t("sLogTplD", { tpl: t("logTpl") }), "reviewLogTemplate");
    }
    new import_obsidian12.Setting(c).setName(t("sFx")).setHeading();
    tog(t("sSound"), t("sSoundD"), "fxSound");
    tog(t("sAnim"), t("sAnimD"), "fxAnim");
    new import_obsidian12.Setting(c).setName(t("sVol")).setDesc(t("sVolD")).addSlider((sl) => sl.setLimits(0, 100, 5).setValue(Number(s.fxVolume) || 0).setDynamicTooltip().onChange(async (v) => {
      s.fxVolume = v;
      await save();
    })).addButton((b) => b.setButtonText(t("sTry")).onClick(() => {
      FX.reveal(fxVol(s));
      setTimeout(() => FX.up(fxVol(s)), 600);
      setTimeout(() => FX.down(fxVol(s)), 1500);
      setTimeout(() => FX.erase(fxVol(s)), 2400);
    }));
    new import_obsidian12.Setting(c).setName(t("sCog")).setHeading();
    const typeArea = area(t("sCardTypes"), t("sCardTypesD"), "cardTypes", 4);
    typeArea.inputEl.addEventListener("change", () => {
      p.poolService.cache = null;
    });
    const typeBox = c.createDiv();
    const fillTypeBoost = () => {
      typeBox.empty();
      const rules = parseCardTypes(s.cardTypes);
      if (!rules.length) return;
      new import_obsidian12.Setting(typeBox).setName(t("sTypeBoost")).setDesc(t("sTypeBoostD"));
      for (const r of rules) {
        new import_obsidian12.Setting(typeBox).setName(`${r.name} (${r.tag})`).addText((x) => x.setValue(String(s.typeBoost?.[r.name] ?? 1)).onChange(async (v) => {
          const n = parseFloat(v);
          if (n >= 0.1) {
            (s.typeBoost || (s.typeBoost = {}))[r.name] = n;
            await save();
          }
        }));
      }
    };
    typeArea.inputEl.addEventListener("blur", fillTypeBoost);
    fillTypeBoost();
    new import_obsidian12.Setting(c).setName(t("sInbox")).setDesc(t("sInboxD")).addText((x) => x.setValue(String(s.inboxFolder ?? "")).onChange(async (v) => {
      s.inboxFolder = v;
      p.poolService.cache = null;
      await save();
    }));
    text(t("sPromoteTarget"), t("sPromoteTargetD"), "inboxPromoteTarget");
    text(t("sInsertBefore"), t("sInsertBeforeD"), "inboxInsertBefore");
    num(t("sLeech"), t("sLeechD"), "leechThreshold", 0);
  }
};

// src/main.js
var CardWalk = class extends import_obsidian13.Plugin {
  async onload() {
    this.mobile = !!import_obsidian13.Platform?.isMobile;
    initI18n(() => obsidian.getLanguage?.() || import_obsidian13.moment.locale() || "en");
    this.settings = Object.assign({}, DEFAULTS, await this.loadData());
    this.local = this.loadLocal();
    this.ankiClient = new AnkiClient(this);
    this.subjects = new SubjectIndex(this);
    this.poolService = new CardPool(this);
    this.tracker = new ReviewTracker(this);
    this.sync = new SyncManager(this);
    this.scheduler = new SchedulerRouter(this);
    await this.scheduler.init();
    if (this.mobile && !this.scheduler.isLocal()) this.sync.initMobileSnap();
    this.registerView(VIEW, (leaf) => new CardView(leaf, this));
    this.registerHoverLinkSource(VIEW, { display: t("viewTitle"), defaultMod: true });
    this.addSettingTab(new CWSettings(this.app, this));
    this.addRibbonIcon("layers", t("open"), () => this.openView(true));
    this.addCommand({ id: "open", name: t("open"), callback: () => this.openView(true) });
    this.addCommand({
      id: "sync-now",
      name: t("syncNow"),
      callback: async () => {
        if (this.scheduler.isLocal()) {
          await this.scheduler.flush();
          new import_obsidian13.Notice(t("localSaved"));
        } else this.sync.poll(true);
      }
    });
    this.app.workspace.onLayoutReady(async () => {
      const today = todayKey();
      if (this.settings.autoOpen && this.local.lastAutoOpen !== today) {
        this.local.lastAutoOpen = today;
        this.saveLocal();
        await this.openView(false);
      }
      this.startSync();
      if (!this.mobile) {
        this.classifyTimer = setTimeout(() => this.subjects.classify().catch((e) => console.warn("[card-walk] 归学科", e)), 3e4);
        this.registerInterval(window.setInterval(() => this.subjects.classify().catch((e) => console.warn("[card-walk] 归学科", e)), 30 * 60 * 1e3));
      }
    });
  }
  onunload() {
    clearTimeout(this.classifyTimer);
    this.classifyTimer = null;
    this.sync?.stop();
    this.flushPending();
  }
  flushPending() {
    this.ankiClient?.flushPending();
    this.scheduler?.flush().catch((e) => console.warn("[card-walk] flush scheduler", e));
    this.tracker?.flush();
  }
  viewClosed() {
    this.flushPending();
    if (!this.scheduler?.isLocal()) this.sync?.poll();
  }
  startSync() {
    if (this.scheduler?.isLocal()) return;
    const tick = () => this.sync.loopTick();
    try {
      const url = URL.createObjectURL(new Blob(["setInterval(() => postMessage(0), 2500)"], { type: "text/javascript" }));
      const w = new Worker(url);
      w.onmessage = tick;
      this.register(() => {
        w.terminate();
        URL.revokeObjectURL(url);
      });
    } catch (e) {
      console.warn("[card-walk] Worker 定时器起不来，只用普通定时器", e);
    }
    this.registerInterval(window.setInterval(tick, 5e3));
    this.registerDomEvent(document, "visibilitychange", () => {
      if (!document.hidden) this.sync.poll();
    });
    this.sync.poll();
  }
  onGoalMet(goal, views) {
    const bar = views.map((v) => v.goalEl).find((g) => g?.isConnected);
    if (this.settings.fxAnim && bar) setTimeout(() => FX.confetti(bar.getBoundingClientRect()), 250);
    if (this.settings.fxSound) setTimeout(() => FX.goal(fxVol(this.settings)), 250);
    new import_obsidian13.Notice(t("goalDone", { goal }));
  }
  async saveSettings() {
    await this.saveData(this.settings);
  }
  lsGet(k) {
    try {
      return this.app.loadLocalStorage ? this.app.loadLocalStorage("card-walk-" + k) : JSON.parse(window.localStorage.getItem("card-walk-" + k) || "null");
    } catch {
      return null;
    }
  }
  lsSet(k, v) {
    try {
      if (this.app.saveLocalStorage) this.app.saveLocalStorage("card-walk-" + k, v);
      else window.localStorage.setItem("card-walk-" + k, JSON.stringify(v));
    } catch (e) {
      console.warn("[card-walk] 本机存储", e);
    }
  }
  loadLocal() {
    const m = this.mobile;
    const l = Object.assign({ goalHist: {}, walkMode: "main", walkRange: "all", lastAutoOpen: "", mine: [] }, this.lsGet("local") || {});
    if (!l.dev) l.dev = (m ? "m-" : "d-") + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    if (!l.name) l.name = m ? import_obsidian13.Platform.isIosApp ? import_obsidian13.Platform.isTablet ? "iPad" : "iPhone" : "Android" : import_obsidian13.Platform.isMacOS ? "Mac" : import_obsidian13.Platform.isWin ? "Windows" : "Linux";
    this.lsSet("local", l);
    return l;
  }
  saveLocal() {
    this.lsSet("local", this.local);
  }
  async openView(reveal) {
    let leaf = this.app.workspace.getLeavesOfType(VIEW)[0];
    if (!leaf) {
      leaf = this.mobile ? this.app.workspace.getLeaf("tab") : this.app.workspace.getRightLeaf(false);
      await leaf.setViewState({ type: VIEW, active: reveal });
    } else {
      await leaf.loadIfDeferred?.();
      if (leaf.view?.render) await leaf.view.render();
    }
    if (reveal) this.app.workspace.revealLeaf(leaf);
  }
  views() {
    return this.app.workspace.getLeavesOfType(VIEW).map((l) => l.view).filter((v) => v instanceof CardView);
  }
  // 外部插件兼容门面：nautilus-notify 调 anki()，vault-flashcard/verify.sh 读/清 pool 并调 walkPool()
  anki(action, params) {
    return this.ankiClient.anki(action, params);
  }
  get pool() {
    return this.poolService.cache;
  }
  set pool(v) {
    this.poolService.cache = v;
  }
  walkPool() {
    return this.poolService.walk();
  }
};
module.exports = module.exports.default;
