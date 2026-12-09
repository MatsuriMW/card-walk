export const VIEW = "card-walk";
export const SB_ID = "second-brain-local";

export const WALK_RANGES = [
    ["7d", "r7", 7],
    ["30d", "r30", 30],
    ["all", "rAll", 0],
];

export const RELAY_KEYS = {
    hb: "cw:hb",
    snap: "cw:snap",
    snapv: "cw:snapv",
    ans: "cw:ans",
    goal: "cw:goal",
};

export const ANKI_LIVE = "-is:suspended -is:buried";

export const CARD_MAX_MS = 60 * 1000;
export const PHONE_ACTIVE_MS = 3 * 60 * 1000;
export const ONLINE_MS = 150 * 1000;
export const POOL_TTL_MS = 10 * 60 * 1000;
export const DUE_TTL_MS = 2 * 60 * 1000;
export const PACING_TTL_MS = 10 * 60 * 1000;
export const FSRS_SAVE_DEBOUNCE_MS = 1500;
export const FSRS_REVLOG_CAP = 50000;
export const FSRS_STATE_FILE = "fsrs-state.json";
export const FSRS_REVLOG_FILE = "fsrs-revlog.csv";
export const INBOX_STALE_DAYS = 14;
export const INBOX_BADGE_CAP = 10;
export const REVIEW_DAYS_TTL_MS = 5 * 60 * 1000;
export const SESSION_IDLE_MS = 3 * 60 * 1000;
export const SESSION_MERGE_MS = 10 * 60 * 1000;
export const SYNC_DEBOUNCE_MS = 3 * 60 * 1000;
export const CLAIM_STALE_MS = 5 * 60 * 1000;
export const ANSWER_TTL_MS = 7 * 864e5;
export const MINE_TTL_MS = 3 * 864e5;
export const RECENT_HALF_LIFE_MS = 90 * 864e5;
export const SNAP_SOON_MS = 2000;
export const ANKI_TIMEOUT_MS = 4000;
export const ANKI_PROBE_TIMEOUT_MS = 1200;
export const ANKI_SYNC_TIMEOUT_MS = 120 * 1000;
export const RELAY_TIMEOUT_MS = 12000;
export const TUTOR_TIMEOUT_MS = 45000;
export const GOAL_FX_SUPPRESS_MS = 1500;
export const VETERAN_MIN_DAYS = 90;
export const BURN_MIN_DAYS = 180;
export const DAY_PLAY_DAYS = 7;
export const LEECH_IDS_CAP = 100;
export const REST_PASS_EVERY = 5;
export const REST_PASS_MAX = 2;
export const MATURE_SCENARIO_MIN_DAYS = 14;
export const MERGE_BASKET_MAX = 5;

export const GLIDE_MS = 260;
export const GLIDE_EASE = "cubic-bezier(.2,.8,.2,1)";
export const LIVE_SEL = ".cw-walk:not(.is-leaving):not(.is-exiting)";

export const DEFAULTS = {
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
    fxVolume: 40,
    autoOpen: false,
    relayUrl: "",
    relayToken: "",
    cardTypes: "",
    typeBoost: {},
    inboxFolder: "",
    inboxPromoteTarget: "",
    inboxInsertBefore: "",
    inboxWeeklyBudget: 7,
    deltaCustomTriggers: "",
    deltaCustomIgnore: "",
    leechThreshold: 4,
    pausedSubjects: [],
    schedulerMode: "local",
    ankiPrompt: "",
    fsrsRetention: 0.9,
    fsrsMaxInterval: 36500,
    fsrsLearnSteps: "1m, 10m",
    fsrsRelearnSteps: "10m",
    fsrsWeights: "",
    fsrsSubjectWeights: "",
    fsrsEasyDays: "",
    fsrsBurySiblings: false,
    fsrsFuzz: true,
    gamifyEnabled: true,
    fxPack: "marimba",
    simpleRating: false,
    gamifyRestPass: true,
    swipeGesture: "off",
    gamepadEnabled: false,
    interludeFolder: "",
    interludeEvery: 10,
    tutorEngine: "auto",
    tutorProvider: "openai",
    tutorBaseUrl: "",
    tutorModel: "",
    tutorApiKey: "",
};
