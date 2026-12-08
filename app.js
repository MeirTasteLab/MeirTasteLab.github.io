import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import { initializeFirestore, persistentLocalCache, memoryLocalCache, doc, setDoc, deleteDoc, getDoc, getDocs, collection, onSnapshot } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

async function fetchWithTimeout(url, options = {}, timeoutMs = 7500) {
  const ctrl = new AbortController();
  const externalSignal = options.signal;
  const onExternalAbort = () => ctrl.abort();
  if (externalSignal) {
    if (externalSignal.aborted) ctrl.abort();
    else externalSignal.addEventListener("abort", onExternalAbort, { once: true });
  }
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
    if (externalSignal) externalSignal.removeEventListener("abort", onExternalAbort);
  }
}

// =========================================================================
// ⚙️ הגדרות ברירת מחדל (הדבק כאן את Firebase Config של הפרויקט החדש שלך, או הזן במסך "חשבון")
// =========================================================================
const DEFAULT_FIREBASE_CONFIG = {
  apiKey: "AIzaSyCQqCqZFque9b2L93FRG7S1-tCgBCgNSlI",
  authDomain: "meirtastelab.firebaseapp.com",
  projectId: "meirtastelab",
  storageBucket: "meirtastelab.firebasestorage.app",
  messagingSenderId: "519377064123",
  appId: "1:519377064123:web:ddf19076e589d0ae76199e",
  measurementId: "G-5CTL6XPESP"
};

const ADMIN_EMAILS = ["meirhadad74@gmail.com", "meirhadad75@gmail.com"];
const KEYS = {
  SAVED: "mcc_saved_recipes_v1",
  SHOPPING: "mcc_shopping_v1",
  SETTINGS: "mcc_settings_v1",
  TRANS: "mcc_trans_cache_v1",
  LEGAL: "mcc_legal_ack_v1",
  LOCAL_BYPASS: "mcc_local_bypass_v1",
  SWIPE_MEM: "mcc_swipe_mem_v1",
  SESSION: "mcc_session_state_v1",
  CMS: "mcc_cms_config_v1",
  VID_CACHE: "mcc_vid_verify_v1"
};

const DEFAULT_CMS_CONFIG = {
  brandName: "MEIR TASTE LAB",
  brandLogo: "./icon.png",
  pageTitle: "MEIR TASTE LAB — המטבח החכם",
  videoAdBlockMode: "adfree", // 'adfree' | 'nocookie'
  announcement: { enabled: false, text: "", tone: "gold" },
  navTabs: {
    swipe: { icon: "🔥", label: "גלה", visible: true },
    discover: { icon: "🍽️", label: "מאגר", visible: true },
    ai: { icon: "🤖", label: "שף AI", visible: true },
    upload: { icon: "📸", label: "העלאה", visible: true },
    favorites: { icon: "📖", label: "הבחירות שלי", visible: true }
  },
  visibility: {
    showRandomBtn: true,
    showShoppingBtn: true,
    showSyncBadge: true,
    showSwipeHints: true,
    showSwipeActions: true,
    showScrollDock: true,
    showEnglishSub: true,
    showFooter: true
  },
  swipeActions: {
    nope: { icon: "✕", label: "NOPE" },
    hide: { icon: "🚫", label: "HIDE" },
    cooked: { icon: "👨‍🍳", label: "COOKED" },
    like: { icon: "♥", label: "LIKE" }
  },
  aiQuickChips: [
    { label: "🍲 מרק עדשים וירקות", prompt: "מרק עדשים וירקות עשיר, מחמם ובריא בסיר אחד" },
    { label: "🐟 סלמון ואורז מהיר", prompt: "פילה סלמון עסיסי עם אורז וירקות מוקפצים ב-20 דקות" },
    { label: "⚡ חלבון מהיר לערב", prompt: "ארוחת ערב קלה, משביעה ועשירה בחלבון ב-15 דקות" },
    { label: "🍫 קינוח שוקולד קל", prompt: "קינוח שוקולד ביתי מרשים וקל להכנה בלי מיקסר" }
  ],
  authGate: {
    subtitle: "",
    loginBtn: "",
    localBtn: ""
  },
  layout: {
    cardMinWidth: 260,
    radius: 20,
    fontScale: 100
  },
  theme: {
    bg: "#090d16",
    bgCard: "#111827",
    primary: "#6366f1",
    accent: "#f59e0b",
    text: "#f8fafc",
    success: "#10b981",
    danger: "#f43f5e",
    customCss: ""
  },
  legal: {
    footerText: "© {year} MEIR TASTE LAB — כל הזכויות שמורות למאיר חדד. אין להעתיק או להפיץ ללא אישור.",
    legalLinkText: "תנאי שימוש וזכויות יוצרים ⚖️",
    modalTitle: "⚖️ זכויות יוצרים ותנאי שימוש",
    body1: "כל הזכויות ב-MEIR TASTE LAB, בעיצוב ובקוד שמורות למאיר חדד. אין להעתיק או להפיץ ללא אישור מראש.",
    body2: "המתכונים האישיים, המועדפים ומפתחות ה-API שלך פרטיים ומאובטחים בחשבון ה-Google שלך בלבד.",
    acceptText: "✅ הבנתי ומאשר",
    showPopupToGuests: true
  },
  starterRecipes: null,
  textOverrides: {},
  customCode: { enabled: true, htmlTop: "", htmlBottom: "", js: "" }
};

const IS_SAFE_MODE = new URLSearchParams(location.search).get("safemode") === "1";

function mergeCmsConfig(raw = {}) {
  const base = JSON.parse(JSON.stringify(DEFAULT_CMS_CONFIG));
  const src = (raw && typeof raw === "object") ? raw : {};
  const mergedNav = {};
  Object.keys(base.navTabs).forEach(k => {
    mergedNav[k] = { ...base.navTabs[k], ...(src.navTabs?.[k] || {}) };
  });
  const mergedSwipeActs = {};
  Object.keys(base.swipeActions).forEach(k => {
    mergedSwipeActs[k] = { ...base.swipeActions[k], ...(src.swipeActions?.[k] || {}) };
  });
  return {
    ...base,
    ...src,
    announcement: { ...base.announcement, ...(src.announcement || {}) },
    navTabs: mergedNav,
    visibility: { ...base.visibility, ...(src.visibility || {}) },
    swipeActions: mergedSwipeActs,
    aiQuickChips: Array.isArray(src.aiQuickChips) && src.aiQuickChips.length ? src.aiQuickChips : base.aiQuickChips,
    authGate: { ...base.authGate, ...(src.authGate || {}) },
    layout: { ...base.layout, ...(src.layout || {}) },
    theme: { ...base.theme, ...(src.theme || {}) },
    legal: { ...base.legal, ...(src.legal || {}) },
    textOverrides: { ...base.textOverrides, ...(src.textOverrides || {}) },
    customCode: { ...base.customCode, ...(src.customCode || {}) }
  };
}

function getActiveStarterRecipes() {
  if (Array.isArray(state.cms?.starterRecipes) && state.cms.starterRecipes.length) {
    return state.cms.starterRecipes;
  }
  return STARTER_RECIPES;
}

// =========================================================================
// 🍲 מאגר פתיחה מאומת בעברית (עובד מיד גם באופליין!)
// =========================================================================
const STARTER_RECIPES = [
  {
    id: "starter_salmon_bowl", source: "starter", category: "Seafood", area: "Mediterranean",
    title: "פילה סלמון צרוב בדבש, שום ולימון עם אורז ובטטה",
    originalTitle: "Honey Garlic Lemon Pan-Seared Salmon Bowl",
    description: "מנה ביתית עסיסית, עשירה בחלבון ואומגה 3, שמוכנה במחבת או בתנור בפחות מחצי שעה.",
    image: "https://images.unsplash.com/photo-1467003909585-2f8a72700288?auto=format&fit=crop&w=900&q=80",
    servings: 2, prepTime: 10, cookTime: 18, calories: 540,
    videoUrl: "",
    prepAhead: [
      "לייבש היטב את נתחי הסלמון בנייר סופג כדי לקבל צריבה פריכה.",
      "לקלף ולחתוך בטטה לקוביות של 2 ס״מ (ניתן לאדות 5 דקות במיקרוגל לקיצור זמן).",
      "לכתוש את השום ולערבב בקערית את מרכיבי הזיגוג."
    ],
    ingredients: [
      { amount: 360, unit: "גרם", name: "פילה סלמון טרי (2 נתחים)" },
      { amount: 1, unit: "כוס", name: "אורז בסמטי שטוף" },
      { amount: 1, unit: "יחידה", name: "בטטה בינונית חתוכה לקוביות" },
      { amount: 1.5, unit: "כפות", name: "שמן זית כתית מעולה" },
      { amount: 1, unit: "כף", name: "דבש או סילאן טבעי" },
      { amount: 2, unit: "כפות", name: "רוטב סויה דל נתרן" },
      { amount: 2, unit: "שיניים", name: "שום כתוש" },
      { amount: 0.5, unit: "יחידה", name: "לימון סחוט טרי" },
      { amount: 0.5, unit: "כפית", name: "מלח ופלפל שחור גרוס" }
    ],
    steps: [
      { text: "מבשלים את האורז עם 1.5 כוסות מים רותחים וקורט מלח על אש נמוכה מכוסה למשך 15 דקות, ואז משאירים מכוסה 5 דקות נוספות.", videoUrl: "" },
      { text: "מתבלים את קוביות הבטטה בחצי כף שמן זית ומלח, וצולים 15 דקות בתנור (200 מעלות) או מקפיצים במחבת חמה עד ריכוך והשחמה.", videoUrl: "" },
      { text: "מחממים מחבת רחבה עם כף שמן זית על אש בינונית-גבוהה. צורבים את הסלמון תחילה על צד העור למשך 4 דקות בלי להזיז.", videoUrl: "" },
      { text: "הופכים בעדינות את הדג, יוצקים מעל את תערובת הסויה, הדבש, השום והלימון, ומבשלים עוד 3 דקות תוך הזלפת הרוטב בכף על הנתחים.", videoUrl: "" },
      { text: "מגישים בקערה עמוקה עם האורז, הבטטה והרוטב שנותר במחבת.", videoUrl: "" }
    ],
    tips: "אל תבשלו את הסלמון יתר על המידה — כשהמרכז ורוד בהיר ומתפרק קלות במזלג, הוא מוכן ועסיסי."
  },
  {
    id: "starter_lentil_soup", source: "starter", category: "Soup", area: "Israeli",
    title: "מרק עדשים כתומות וירקות שורש עשיר בסיר אחד",
    originalTitle: "One-Pot Red Lentil & Root Vegetable Soup",
    description: "מרק משביע, מחמם ומזין במיוחד, מלא בחלבון צמחי וסיבים תזונתיים.",
    image: "https://images.unsplash.com/photo-1547592166-23ac45744acd?auto=format&fit=crop&w=900&q=80",
    servings: 4, prepTime: 10, cookTime: 30, calories: 290,
    videoUrl: "",
    prepAhead: [
      "לשטוף היטב את העדשים הכתומות במסננת עד שהמים צלולים.",
      "לקצוץ בצל, גזר, סלרי ובטטה לקוביות אחידות."
    ],
    ingredients: [
      { amount: 1.5, unit: "כוסות", name: "עדשים כתומות שטופות" },
      { amount: 1, unit: "יחידה", name: "בצל גדול קצוץ" },
      { amount: 2, unit: "יחידות", name: "גזרים חתוכים לקוביות" },
      { amount: 1, unit: "יחידה", name: "בטטה בינונית קלופה וקצוצה" },
      { amount: 2, unit: "גבעולים", name: "סלרי קצוץ דק" },
      { amount: 3, unit: "שיניים", name: "שום קצוץ" },
      { amount: 2, unit: "כפות", name: "שמן זית" },
      { amount: 1, unit: "כפית", name: "כמון טחון" },
      { amount: 0.5, unit: "כפית", name: "כורכום" },
      { amount: 1.5, unit: "ליטר", name: "מים רותחים או ציר ירקות" }
    ],
    steps: [
      { text: "מחממים שמן זית בסיר עמוק ומטגנים את הבצל והסלרי 5 דקות עד שקיפות.", videoUrl: "" },
      { text: "מוסיפים שום, גזר, בטטה, כמון וכורכום ומערבבים 2 דקות לפתיחת הטעמים.", videoUrl: "" },
      { text: "מוסיפים את העדשים השטופות והמים הרותחים, מביאים לרתיחה ומסירים קצף במידת הצורך.", videoUrl: "" },
      { text: "מנמיכים לאש קטנה, מכסים חלקית ומבשלים 25 דקות עד שהירקות והעדשים רכים לחלוטין.", videoUrl: "" },
      { text: "מתבלים במלח ופלפל, טוחנים חלקית בבלנדר מוט למרקם קטיפתי ומגישים עם זילוף לימון טרי.", videoUrl: "" }
    ],
    tips: "המרק מסמיך במקרר — בחימום חוזר מוסיפים מעט מים רותחים ומערבבים."
  },
  {
    id: "starter_shakshuka", source: "starter", category: "Breakfast", area: "Israeli",
    title: "שקשוקה עגבניות צלויות, פלפל קלוי ושום",
    originalTitle: "Classic Roasted Tomato & Pepper Shakshuka",
    description: "שקשוקה קלאסית ברוטב סמיך ומרוכז עם חלמונים נוזליים לניגוב מושלם.",
    image: "https://images.unsplash.com/photo-1590412200988-a436970781fa?auto=format&fit=crop&w=900&q=80",
    servings: 2, prepTime: 8, cookTime: 18, calories: 380,
    videoUrl: "",
    prepAhead: ["לחתוך עגבניות בשלות ופלפל אדום לקוביות.", "לפרוס שיני שום דק."],
    ingredients: [
      { amount: 4, unit: "יחידות", name: "ביצים טריות" },
      { amount: 400, unit: "גרם", name: "עגבניות מרוסקות או קצוצות טריות" },
      { amount: 1, unit: "יחידה", name: "פלפל אדום מתוק חתוך לקוביות" },
      { amount: 3, unit: "שיניים", name: "שום פרוס דק" },
      { amount: 2, unit: "כפות", name: "שמן זית" },
      { amount: 1, unit: "כף", name: "רסק עגבניות" },
      { amount: 1, unit: "כפית", name: "פפריקה מתוקה (וקורט חריפה)" },
      { amount: 0.5, unit: "כפית", name: "כמון, מלח ופלפל" }
    ],
    steps: [
      { text: "מחממים שמן זית במחבת רחבה ומטגנים את הפלפל האדום 5 דקות עד ריכוך קל.", videoUrl: "" },
      { text: "מוסיפים שום, פפריקה, כמון ורסק עגבניות ומטגנים דקה תוך ערבוב.", videoUrl: "" },
      { text: "מוסיפים את העגבניות המרוסקות ורבע כוס מים, ומבשלים 10 דקות על אש בינונית עד שהרוטב מסמיך.", videoUrl: "" },
      { text: "יוצרים גומות ברוטב, שוברים פנימה את הביצים, מכסים ומבשלים 5 דקות עד שהחלבון מתייצב והחלמון נשאר רך.", videoUrl: "" }
    ],
    tips: "פזרו פטרוזיליה קצוצה או מעט גבינה בולגרית מפוררת ממש לפני ההגשה."
  },
  {
    id: "starter_chicken_pasta", source: "starter", category: "Pasta", area: "Italian",
    title: "פסטה חזה עוף ופטריות ברוטב שום-שמנת קליל",
    originalTitle: "Creamy Garlic Chicken & Mushroom Pasta",
    description: "מנה מהירה ומשביעה שמשלבת פחמימה איכותית וחזה עוף עסיסי במחבת אחת.",
    image: "https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?auto=format&fit=crop&w=900&q=80",
    servings: 3, prepTime: 10, cookTime: 20, calories: 590,
    videoUrl: "",
    prepAhead: ["לחתוך את חזה העוף לרצועות שוות.", "לפרוס פטריות שמפיניון טריות."],
    ingredients: [
      { amount: 250, unit: "גרם", name: "פסטה פנה או פטוצ׳יני" },
      { amount: 350, unit: "גרם", name: "חזה עוף חתוך לרצועות" },
      { amount: 250, unit: "גרם", name: "פטריות שמפיניון פרוסות" },
      { amount: 200, unit: "מ״ל", name: "שמנת לבישול 15% (או קרם קוקוס)" },
      { amount: 2, unit: "כפות", name: "שמן זית" },
      { amount: 3, unit: "שיניים", name: "שום כתוש" },
      { amount: 0.5, unit: "כפית", name: "אגוז מוסקט, מלח ופלפל" }
    ],
    steps: [
      { text: "מבשלים את הפסטה במים רותחים מומלחים לפי הוראות היצרן (לרוב 9 דקות) ושומרים חצי כוס ממי הבישול.", videoUrl: "" },
      { text: "צורבים את רצועות העוף בשמן זית 4 דקות עד הזהבה ומוציאים לצלחת.", videoUrl: "" },
      { text: "באותה מחבת מקפיצים פטריות 5 דקות עד שכל הנוזלים מתאדים והן משחימות, מוסיפים שום לדקה.", videoUrl: "" },
      { text: "מוסיפים שמנת, מעט ממי הפסטה, תבלינים ואת העוף, מבשלים 4 דקות ומאחדים עם הפסטה המבושלת.", videoUrl: "" }
    ],
    tips: "מי הבישול העמילניים של הפסטה גורמים לרוטב לעטוף כל פסטה בצורה מושלמת."
  }
];

// =========================================================================
// 🧠 State
// =========================================================================
const state = {
  settings: loadSettings(),
  savedRecipes: loadLocal(KEYS.SAVED, {}),
  shoppingList: loadLocal(KEYS.SHOPPING, []),
  discoverList: [...STARTER_RECIPES],
  activeDiscoverCat: "all",
  activeFavCat: "allChoices",
  activeView: "swipe",
  // Tinder-style Swipe Deck State
  deck: [],
  deckCat: "all",
  seenIds: new Set(loadLocal(KEYS.SWIPE_MEM, [])),
  swipeHistory: [],
  isLoadingDeck: false,
  // Active Modal & Scaler
  currentRecipe: null,
  scaleMode: "servings", // 'servings' | 'people'
  scaleServings: 4,
  scalePeople: 2,
  scaleAppetite: 1, // 0.75 | 1 | 1.35
  checkedIngs: new Set(),
  checkedPrep: new Set(),
  checkedSteps: new Set(),
  pendingUploadImage: null,
 // Cooking mode, real-time alarm timer & session resume
  cookStepIdx: 0,
  wakeLock: null,
  timerLeftSec: 0,
  timerEndAt: 0,
  timerLabel: "",
  timerInterval: null,
  timerRingInterval: null,
  timerAudioCtx: null,
  pendingScrollY: 0,
  scrollRestoreGuardUntil: 0,
 // Dietary Filter Runtime Helpers
  customExclusionsEn: [],
  bypassSavedDietary: false,
  // Performance, Cancellation, Prefetch & Full CMS
  discoverAbortCtrl: null,
  discoverReqSeq: 0,
  deckReqSeq: 0,
  modalReqSeq: 0,
  randomQueue: [],
  isRandomLoading: false,
  isPrefetchingRandom: false,
  cms: mergeCmsConfig(loadLocal(KEYS.CMS, {})),
  cmsDraft: null,
  cmsStudioTab: "identity",
  cmsStudioDirty: false,
  unsubCms: null,
  liveEditMode: false,
  clickTextEditEnabled: true,
  liveEditSession: null,
  liveSessionSnapshot: null,
  liveSessionDirty: false,
  lastJsonRollback: null,
  lastCustomHtmlTop: null,
  lastCustomHtmlBottom: null,
  lastCustomJs: "",
  // Firebase
  fbApp: null, auth: null, db: null, user: null, isApproved: false, isAdmin: false,
  unsubUser: null, unsubRecipes: null, unsubAdmin: null, cloudLoaded: false
};

const transCache = loadLocal(KEYS.TRANS, {});
const videoVerifyCache = loadLocal(KEYS.VID_CACHE, {});
let transCacheSaveTimer = null;
let vidCacheSaveTimer = null;

function scheduleTransCacheSave() {
  clearTimeout(transCacheSaveTimer);
  transCacheSaveTimer = setTimeout(() => {
    const ks = Object.keys(transCache);
    if (ks.length > 900) ks.slice(0, 220).forEach(k => delete transCache[k]);
    saveLocal(KEYS.TRANS, transCache);
  }, 400);
}
function scheduleVidCacheSave() {
  clearTimeout(vidCacheSaveTimer);
  vidCacheSaveTimer = setTimeout(() => {
    const ks = Object.keys(videoVerifyCache);
    if (ks.length > 260) ks.slice(0, 80).forEach(k => delete videoVerifyCache[k]);
    saveLocal(KEYS.VID_CACHE, videoVerifyCache);
  }, 400);
}

function loadLocal(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key) || "null") ?? fallback; } catch { return fallback; }
}
function saveLocal(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
}
function loadSettings() {
  const raw = loadLocal(KEYS.SETTINGS, {});
  const validKosher = ["none", "kosher", "kosher_parve", "kosher_dairy", "kosher_meat"];
  return {
    lang: raw.lang === "en" ? "en" : "he",
    aiTranslate: raw.aiTranslate !== false,
    adFreeVideo: raw.adFreeVideo !== false,
    kosherMode: validKosher.includes(raw.kosherMode) ? raw.kosherMode : "none",
    noFishDairy: Boolean(raw.noFishDairy),
    allergies: Array.isArray(raw.allergies) ? raw.allergies : [],
    customExclusions: typeof raw.customExclusions === "string" ? raw.customExclusions : "",
    filterSaved: raw.filterSaved !== false,
    geminiKey: raw.geminiKey || "",
    groqKey: raw.groqKey || "",
    openrouterKey: raw.openrouterKey || "",
    spoonacularKey: raw.spoonacularKey || "",
    youtubeKey: raw.youtubeKey || "",
    firebaseConfig: raw.firebaseConfig || null,
    updatedAt: raw.updatedAt || ""
  };
}

const I18N = {
  he: {
    pageTitle: "MEIR TASTE LAB — המטבח החכם",
    authSubtitle: "מאגר מתכונים עולמי, שף AI חכם, חישוב מנות וכמויות מדויק, סרטונים לפי שלב וסנכרון מלא בענן.",
    loginGoogle: "🔐 התחבר עם Google (שמירה בענן)",
    switchGoogle: "🚪 החלף חשבון Google",
    continueLocal: "המשך במצב מקומי (ללא ענן כרגע)",
    pendingApproval: "⏳ החשבון ממתין לאישור מנהל האתר.",
    syncLocal: "🟠 מצב מקומי", syncSynced: "🟢 מסונכרן לענן", syncPending: "🟡 ממתין לאישור",
    discoverH2: "🍽️ מאגר המתכונים העולמי",
    discoverSub: "אלפי מתכונים מהרשת לפי קטגוריות, מטבחים ורכיבים — עם תרגום חכם ומדויק וסרטונים.",
    surpriseBtn: "🎲 תפתיע אותי", reloadBtn: "🔄 רענן מאגר",
    globalSearchPh: "חפש מתכון או רכיב (למשל: סלמון, פסטה, עדשים, עוף, מרק, שוקולד)...",
    searchWebBtn: "🔍 חפש ברשת",
    allAreas: "🌍 כל המטבחים בעולם",
    sortDefault: "מיון: מומלץ", sortFast: "זמן הכנה (מהיר קודם)", sortTitle: "לפי שם (א-ת)",
    aiH2: "🤖 שף AI אישי",
    aiSub: "כתוב בחופשיות מה בא לך, מה יש לך במקרר, כמה זמן או מגבלות — וה-AI יבנה ויתאים מתכון מושלם.",
    aiPh: "למשל: יש לי פילה סלמון, בטטה ואורז, רוצה ארוחת ערב בריאה ועשירה בחלבון תוך 25 דקות ל-2 אנשים...",
    aiGoBtn: "✨ בחר ובנה לי מתכון",
    aiDietNone: "ללא הגבלה תזונתית",
    uploadH2: "📸 העלאה וסידור מתכון חכם (AI)",
    uploadSub: "העלה תמונה של מנה, צילום מסך של מתכון, או הדבק טקסט מבולגן — ה-AI יסדר הכל בצורה מקצועית וישלים כל פרט שחסר.",
    uploadImgBtn: "📷 העלה תמונה של מנה / מתכון",
    clearImgBtn: "✕ הסר תמונה",
    uploadTextPh: "הדבק כאן טקסט של מתכון מוואטסאפ / אתר / הערות אישיות, או כתוב רק שם מנה וכמה רכיבים...",
    aiStructureBtn: "✨ נתח, סדר והשלם עם AI",
    manualBlankBtn: "✍️ צור מתכון ריק ידנית",
    editorH3: "📝 עריכת מתכון מסודר",
    saveRecipeBtn: "💾 שמור בספר המתכונים ובענן",
    cancelBtn: "ביטול",
    favH2: "📖 הבחירות והספר שלי",
    favSub: "מרכז את כל הבחירות שלך (אהבתי, לא בשבילי, הכנתי, מוסתרים והמתכונים שלי) — מסונכרן לענן וזמין להורדה מלאה.",
    favSearchPh: "חפש בבחירות, רכיבים או מתכונים...",
    favSyncBtn: "☁️ סנכרן לענן",
    favExportTxtBtn: "📄 הורד הכל (TXT מלא)",
    favExportJsonBtn: "⬇️ גיבוי (JSON)",
    downloadSingleTxtBtn: "📄 הורד מתכון (TXT)",
    shopH2: "🛒 רשימת קניות חכמה",
    shopSub: "מתעדכנת ישירות מהמתכונים לפי כמות המנות שבחרת — ומסונכרנת בענן.",
    shareShopBtn: "📤 העתק / שתף לוואטסאפ", clearBoughtBtn: "🧹 נקה שנקנו", clearAllShopBtn: "🗑️ רוקן הכל",
    manualShopPh: "הוסף מצרך ידנית (למשל: 500 גרם פילה סלמון)...", addBtn: "➕ הוסף",
    accH2: "⚙️ חשבון, ענן, מפתחות API וניהול",
    accCloudH3: "☁️ חשבון Google וסנכרון ענן",
    accLangH3: "🌐 שפת האתר ותרגום מתכונים חכם",
    accLangDesc: "מתרגם אוטומטית את כל הממשק, הרכיבים, יחידות המידה ושלבי ההכנה לשפה שבחרת (מסונכרן לענן).",
    accAiTransLbl: "✨ תרגום קולינרי מקצועי עם AI (כשמוזן מפתח AI — מדויק בהרבה מתרגום מילולי)",
    signOutBtn: "🚪 התנתק ונקה מטמון", syncNowBtn: "🔄 סנכרן עכשיו",
    backupH3: "📦 גיבוי ושחזור מלא (כולל מפתחות והגדרות)",
    backupDesc: "מייצא את כל המתכונים, המועדפים, רשימת הקניות, ההגדרות ומפתחות ה-API.",
    exportJsonBtn: "⬇️ גיבוי מלא (JSON)", exportTxtBtn: "📄 ייצוא טקסט (TXT)", importBackupBtn: "⬆️ ייבוא גיבוי",
    apiH3: "🔑 מפתחות API (נשמרים ומסונכרנים אוטומטית בענן שלך)",
    apiDesc: "מאגר TheMealDB והחיפוש החינמי פועלים ללא מפתח. לתרגום AI קולינרי, סריקת תמונות ו-360,000+ מתכונים נוספים — הזן מפתחות חינמיים:",
    saveSettingsBtn: "💾 שמור וסנכרן לענן", testAiBtn: "🧪 בדוק חיבור AI",
    adminH3: "👑 ניהול ואישור משתמשים (אדמין בלבד)",
    adminPh: "אשר מראש כתובת Gmail...", adminAddBtn: "✅ הוסף ואשר",
    navSwipe: "גלה", navDiscover: "מאגר", navAi: "שף AI", navUpload: "העלאה", navFav: "הבחירות שלי", navShop: "קניות", navAcc: "חשבון",
    swipeUndo: "חזור", swipeLoader: "טוען מתכונים מותאמים לטעם שלך...",
    swipeHints: "ימינה: אהבתי • שמאלה: לא בשבילי • למעלה: הכנתי • למטה: הסתר • לחיצה: מתכון מלא",
    tapCardHint: "לחץ על הכרטיס למתכון המלא, כמויות, הכנות וסרטון ▲",
    stampLike: "♥ אהבתי", stampNope: "✕ לא בשבילי", stampCooked: "👨‍🍳 הכנתי", stampHide: "🚫 הסתר",
    matchPct: (p) => `🎯 ${p}% התאמה לטעם שלך`,
    userRatingTitle: "⭐ הדירוג האישי שלך (מלמד את מנוע הטעם)",
    userRatingHint: "בחר 1–10 כדי לדייק את המתכונים שיופיעו בהחלקות",
    userRated: (n) => `דירגת ${n}/10 (לחץ שוב להסרה)`,
    loadingGlobal: "⏳ טוען ומתרגם מתכונים מהמאגר העולמי...",
    showingCount: (n) => `מוצגים ${n} מתכונים מוכנים להכנה`,
    noRecipesFound: "לא נמצאו מתכונים.",
    openRecipe: "📖 פתח מתכון", openShort: "📖 פתח", mins: "דק׳", servingsLbl: "מנות",
    prep: "הכנה", cook: "בישול", kcalPerServing: "קק״ל למנה", videoBadge: "🎥 וידאו",
    tagStarred: "⭐ מועדפים", tagLike: "💚 אהבתי", tagCooked: "👨‍🍳 הכנתי", tagMine: "📝 המתכונים שלי", tagNope: "❌ לא בשבילי", tagHide: "🚫 מוסתר",
    cookModeBtn: "👨‍🍳 מצב בישול (מסך דלוק)", editRecipeBtn: "✏️ ערוך מתכון", retranslateAiBtn: "🌐 תרגם מחדש עם AI",
    scalerTitle: "📐 חישוב כמויות חכם (מנות / מספר אנשים)",
    scalerTotal: (s, f) => `סה״כ כעת: ${s} מנות (${f === 1 ? "מתכון מקורי" : `×${Number(f.toFixed(2))}`})`,
    modeServings: "🍽️ לפי מנות", modePeople: "👥 לפי אנשים", resetScale: "↩️ איפוס למקור",
    appetiteLight: "מנה קלילה (×0.75)", appetiteNormal: "מנה רגילה (×1)", appetiteLarge: "מנה נדיבה/רעבים (×1.35)",
    largeBatchNote: "💡 שים לב: הכפלת משמעותית את הכמות — השתמש בסיר/תבנית גדולים יותר ובדוק את זמן הבישול (לרוב תוספת קלה של 10%–15%).",
    mainVideoH3: "🎥 סרטון הדרכה ראשי", attachVideoBtn: "➕ הוסף/שנה קישור YouTube", searchYtBtn: "🔍 חפש ב-YouTube ↗",
    noVideoYet: "אין עדיין סרטון מוטמע — לחץ 'חפש ב-YouTube' או הדבק קישור סרטון משלך.",
    prepAheadH3: "🔪 הכנות מראש (Mise en Place)",
    ingredientsH3: "🧺 רכיבים (סמן מה שכבר יש בבית)", sendMissingCart: "🛒 שלח חסרים לרשימת הקניות", subBtn: "🔄 תחליף",
    stepsH3: "👨‍🍳 אופן ההכנה שלב אחר שלב",
    startTimerBtn: (m) => `⏱️ הפעל טיימר (${m} דק׳)`, changeStepVid: "שנה סרטון לשלב", addStepVid: "צרף סרטון לשלב זה",
    ytDemoBtn: "🔍 הדגמה ב-YouTube ↗", explainStepBtn: "🤖 הסבר AI לשלב", chefTipLbl: "💡 טיפ של שף:",
    cookPrev: "→ שלב קודם", cookNext: "שלב הבא ←", cookDone: "🎉 סיימתי!",
    cookStepOf: (a, b) => `שלב ${a} מתוך ${b}`,
    emptyFav: "אין עדיין מתכונים בקטגוריה זו — שמור מתכונים מהמאגר או העלה מתכון משלך!",
    emptyShop: "רשימת הקניות ריקה 🛒 — פתח מתכון ולחץ 'שלח חסרים לרשימת הקניות'.",
    fromRecipe: "מתוך:",
    footerText: (y) => `© ${y} MEIR TASTE LAB — כל הזכויות שמורות למאיר חדד. אין להעתיק או להפיץ ללא אישור.`,
    legalLink: "תנאי שימוש וזכויות יוצרים ⚖️",
    legalTitle: "⚖️ זכויות יוצרים ותנאי שימוש",
    legalBody1: "כל הזכויות ב-MEIR TASTE LAB, בעיצוב ובקוד שמורות למאיר חדד. אין להעתיק או להפיץ ללא אישור מראש.",
    legalBody2: "המתכונים האישיים, המועדפים ומפתחות ה-API שלך פרטיים ומאובטחים בחשבון ה-Google שלך בלבד.",
    legalAccept: "✅ הבנתי ומאשר",
    timerTitle: "טיימר בישול", addMin: "+1 דק׳", undo: "↩️ בטל"
  },
  en: {
    pageTitle: "MEIR TASTE LAB — Smart Kitchen",
    authSubtitle: "Global recipe database, smart AI chef, reliable serving scaler, step-by-step videos, and secure cloud sync.",
    loginGoogle: "🔐 Sign in with Google (Cloud Sync)",
    switchGoogle: "🚪 Switch Google Account",
    continueLocal: "Continue Locally (No Cloud Yet)",
    pendingApproval: "⏳ Your account is pending administrator approval.",
    syncLocal: "🟠 Local Mode", syncSynced: "🟢 Cloud Synced", syncPending: "🟡 Pending Approval",
    discoverH2: "🍽️ Global Recipe Explorer",
    discoverSub: "Thousands of online recipes organized by categories, cuisines & ingredients — with smart translation and videos.",
    surpriseBtn: "🎲 Surprise Me", reloadBtn: "🔄 Refresh",
    globalSearchPh: "Search recipe or ingredient (e.g. salmon, pasta, lentils, chicken, soup, chocolate)...",
    searchWebBtn: "🔍 Search Online",
    allAreas: "🌍 All World Cuisines",
    sortDefault: "Sort: Recommended", sortFast: "Prep Time (Fastest)", sortTitle: "Name (A–Z)",
    aiH2: "🤖 Personal AI Chef",
    aiSub: "Describe what you're craving, what's in your fridge, time limit, or diet — and AI will craft the ideal recipe.",
    aiPh: "e.g. I have salmon fillets, sweet potato and rice, want a high-protein healthy dinner in 25 mins for 2 people...",
    aiGoBtn: "✨ Match & Build Recipe",
    aiDietNone: "No dietary restriction",
    uploadH2: "📸 Smart Recipe Upload & Organizer (AI)",
    uploadSub: "Upload a dish photo, recipe screenshot, or messy text — AI formats it professionally and fills in missing details.",
    uploadImgBtn: "📷 Upload Dish / Recipe Photo",
    clearImgBtn: "✕ Remove Photo",
    uploadTextPh: "Paste any recipe text from WhatsApp / web / notes, or just write a dish name and a few ingredients...",
    aiStructureBtn: "✨ Analyze, Organize & Complete with AI",
    manualBlankBtn: "✍️ Create Blank Recipe Manually",
    editorH3: "📝 Structured Recipe Editor",
    saveRecipeBtn: "💾 Save to Cookbook & Cloud",
    cancelBtn: "Cancel",
    favH2: "📖 My Choices & Cookbook",
    favSub: "All your choices in one place (Liked, Nope, Cooked, Hidden & My Recipes) — cloud synced & ready for full download.",
    favSearchPh: "Search choices, ingredients, or recipes...",
    favSyncBtn: "☁️ Sync to Cloud",
    favExportTxtBtn: "📄 Download All (Full TXT)",
    favExportJsonBtn: "⬇️ Backup (JSON)",
    downloadSingleTxtBtn: "📄 Download Recipe (TXT)",
    shopH2: "🛒 Smart Shopping List",
    shopSub: "Updated directly from recipes based on your chosen servings — synced to the cloud.",
    shareShopBtn: "📤 Copy / Share to WhatsApp", clearBoughtBtn: "🧹 Clear Bought", clearAllShopBtn: "🗑️ Clear All",
    manualShopPh: "Add an item manually (e.g. 500g fresh salmon)...", addBtn: "➕ Add",
    accH2: "⚙️ Account, Cloud, API Keys & Admin",
    accCloudH3: "☁️ Google Account & Cloud Sync",
    accLangH3: "🌐 Site Language & Smart Recipe Translation",
    accLangDesc: "Automatically translates the entire interface, ingredients, culinary units, and steps to your chosen language (cloud synced).",
    accAiTransLbl: "✨ Chef-grade AI culinary translation (when an AI key is set — far more accurate than literal translation)",
    signOutBtn: "🚪 Sign Out & Clear Cache", syncNowBtn: "🔄 Sync Now",
    backupH3: "📦 Full Backup & Restore (Includes Keys & Settings)",
    backupDesc: "Exports all saved recipes, favorites, shopping list, preferences, and API keys.",
    exportJsonBtn: "⬇️ Full Backup (JSON)", exportTxtBtn: "📄 Export Text (TXT)", importBackupBtn: "⬆️ Import Backup",
    apiH3: "🔑 API Keys (Saved & Synced to Your Private Cloud)",
    apiDesc: "TheMealDB & free search work with no key. For chef-grade AI translation, photo OCR, and 360,000+ extra recipes, enter free keys:",
    saveSettingsBtn: "💾 Save & Sync to Cloud", testAiBtn: "🧪 Test AI Connection",
    adminH3: "👑 User Management & Approval (Admin Only)",
    adminPh: "Pre-approve Gmail address...", adminAddBtn: "✅ Add & Approve",
    navSwipe: "Swipe", navDiscover: "Catalog", navAi: "AI Chef", navUpload: "Upload", navFav: "My Choices", navShop: "Shopping", navAcc: "Account",
    swipeUndo: "Undo", swipeLoader: "Loading recipes matched to your taste...",
    swipeHints: "Right: LIKE • Left: NOPE • Up: COOKED • Down: HIDE • Tap: Full Recipe",
    tapCardHint: "Tap card for full recipe, scaler, prep & video ▲",
    stampLike: "♥ LIKE", stampNope: "✕ NOPE", stampCooked: "👨‍🍳 COOKED", stampHide: "🚫 HIDE",
    matchPct: (p) => `🎯 ${p}% Taste Match`,
    userRatingTitle: "⭐ Your Personal Rating (Trains Taste Engine)",
    userRatingHint: "Pick 1–10 to personalize your swipe feed",
    userRated: (n) => `Rated ${n}/10 (tap again to clear)`,
    loadingGlobal: "⏳ Loading & translating recipes from global database...",
    showingCount: (n) => `Showing ${n} recipes ready to cook`,
    noRecipesFound: "No recipes found.",
    openRecipe: "📖 Open Recipe", openShort: "📖 Open", mins: "min", servingsLbl: "servings",
    prep: "Prep", cook: "Cook", kcalPerServing: "kcal/serving", videoBadge: "🎥 Video",
    tagStarred: "⭐ Favorites", tagLike: "💚 Liked", tagCooked: "👨‍🍳 Cooked", tagMine: "📝 My Recipes", tagNope: "❌ Nope", tagHide: "🚫 Hidden",
    cookModeBtn: "👨‍🍳 Cooking Mode (Keep Awake)", editRecipeBtn: "✏️ Edit Recipe", retranslateAiBtn: "🌐 Re-translate with AI",
    scalerTitle: "📐 Smart Quantity Scaler (Servings / People)",
    scalerTotal: (s, f) => `Current total: ${s} servings (${f === 1 ? "Original" : `×${Number(f.toFixed(2))}`})`,
    modeServings: "🍽️ By Servings", modePeople: "👥 By People", resetScale: "↩️ Reset",
    appetiteLight: "Light portion (×0.75)", appetiteNormal: "Regular portion (×1)", appetiteLarge: "Generous/Hungry (×1.35)",
    largeBatchNote: "💡 Note: You significantly scaled up this batch — use a larger pot/pan and check cook time (usually +10–15%).",
    mainVideoH3: "🎥 Main Video Guide", attachVideoBtn: "➕ Add/Edit YouTube Link", searchYtBtn: "🔍 Search YouTube ↗",
    noVideoYet: "No embedded video yet — click 'Search YouTube' or paste your own link.",
    prepAheadH3: "🔪 Prep Ahead (Mise en Place)",
    ingredientsH3: "🧺 Ingredients (Check off what you already have)", sendMissingCart: "🛒 Send Missing to Shopping List", subBtn: "🔄 Sub",
    stepsH3: "👨‍🍳 Step-by-Step Instructions",
    startTimerBtn: (m) => `⏱️ Start Timer (${m} min)`, changeStepVid: "Change Step Video", addStepVid: "Attach Step Video",
    ytDemoBtn: "🔍 YouTube Demo ↗", explainStepBtn: "🤖 AI Explain Step", chefTipLbl: "💡 Chef's Tip:",
    cookPrev: "← Previous Step", cookNext: "Next Step →", cookDone: "🎉 Finished!",
    cookStepOf: (a, b) => `Step ${a} of ${b}`,
    emptyFav: "No recipes in this list yet — save recipes from Explore or upload your own!",
    emptyShop: "Your shopping list is empty 🛒 — open a recipe and click 'Send Missing to Shopping List'.",
    fromRecipe: "From:",
    footerText: (y) => `© ${y} MEIR TASTE LAB — All rights reserved to Meir Hadad. Unauthorized copying is prohibited.`,
    legalLink: "Terms & Copyright ⚖️",
    legalTitle: "⚖️ Copyright & Terms of Use",
    legalBody1: "All rights to MEIR TASTE LAB, its design, and code belong exclusively to Meir Hadad. Copying or redistribution without permission is prohibited.",
    legalBody2: "Your personal recipes, favorites, and API keys are strictly private and secured under your Google account.",
    legalAccept: "✅ Understood & Agree",
    timerTitle: "Cooking Timer", addMin: "+1 min", undo: "↩️ Undo"
  }
};

const CAT_LABELS = {
  all: { he: "✨ מומלצים והכל", en: "✨ Featured & All" },
  Seafood: { he: "🐟 דגים וסלמון", en: "🐟 Seafood & Salmon" },
  Chicken: { he: "🍗 עוף", en: "🍗 Chicken" },
  Beef: { he: "🥩 בשר ועיקריות", en: "🥩 Beef & Mains" },
  Pasta: { he: "🍝 פסטות ואורז", en: "🍝 Pasta & Rice" },
  Soup: { he: "🍲 מרקים ותבשילים", en: "🍲 Soups & Stews" },
  Vegetarian: { he: "🥗 צמחוני ובריאות", en: "🥗 Vegetarian & Healthy" },
  Breakfast: { he: "🍳 בוקר ומהיר", en: "🍳 Breakfast & Quick" },
  Dessert: { he: "🍰 קינוחים ומאפים", en: "🍰 Desserts & Baking" }
};

const AREA_LABELS = {
  "": { he: "🌍 כל המטבחים בעולם", en: "🌍 All World Cuisines" },
  Italian: { he: "🇮🇹 איטלקי", en: "🇮🇹 Italian" },
  Japanese: { he: "🇯🇵 יפני", en: "🇯🇵 Japanese" },
  Mexican: { he: "🇲🇽 מקסיקני", en: "🇲🇽 Mexican" },
  Indian: { he: "🇮🇳 הודי", en: "🇮🇳 Indian" },
  American: { he: "🇺🇸 אמריקאי", en: "🇺🇸 American" },
  French: { he: "🇫🇷 צרפתי", en: "🇫🇷 French" },
  Greek: { he: "🇬🇷 יווני", en: "🇬🇷 Greek" },
  Thai: { he: "🇹🇭 תאילנדי", en: "🇹🇭 Thai" },
  Moroccan: { he: "🇲🇦 מרוקאי", en: "🇲🇦 Moroccan" },
  Spanish: { he: "🇪🇸 ספרדי", en: "🇪🇸 Spanish" },
  British: { he: "🇬🇧 בריטי", en: "🇬🇧 British" },
  Canadian: { he: "🇨🇦 קנדי", en: "🇨🇦 Canadian" },
  Chinese: { he: "🇨🇳 סיני", en: "🇨🇳 Chinese" },
  Croatian: { he: "🇭🇷 קרואטי", en: "🇭🇷 Croatian" },
  Dutch: { he: "🇳🇱 הולנדי", en: "🇳🇱 Dutch" },
  Egyptian: { he: "🇪🇬 מצרי", en: "🇪🇬 Egyptian" },
  Filipino: { he: "🇵🇭 פיליפיני", en: "🇵🇭 Filipino" },
  Irish: { he: "🇮🇪 אירי", en: "🇮🇪 Irish" },
  Jamaican: { he: "🇯🇲 ג׳מייקני", en: "🇯🇲 Jamaican" },
  Kenyan: { he: "🇰🇪 קנייתי", en: "🇰🇪 Kenyan" },
  Malaysian: { he: "🇲🇾 מלזי", en: "🇲🇾 Malaysian" },
  Polish: { he: "🇵🇱 פולני", en: "🇵🇱 Polish" },
  Portuguese: { he: "🇵🇹 פורטוגלי", en: "🇵🇹 Portuguese" },
  Russian: { he: "🇷🇺 רוסי", en: "🇷🇺 Russian" },
  Tunisian: { he: "🇹🇳 תוניסאי", en: "🇹🇳 Tunisian" },
  Turkish: { he: "🇹🇷 טורקי", en: "🇹🇷 Turkish" },
  Ukrainian: { he: "🇺🇦 אוקראיני", en: "🇺🇦 Ukrainian" },
  Vietnamese: { he: "🇻🇳 וייטנאמי", en: "🇻🇳 Vietnamese" },
  Mediterranean: { he: "🌊 ים-תיכוני", en: "🌊 Mediterranean" },
  Israeli: { he: "🇮🇱 ישראלי", en: "🇮🇱 Israeli" },
  International: { he: "🌍 בינלאומי", en: "🌍 International" }
};

function getEnglishSubtitle(r) {
  if (state.settings.lang === "en" || !r) return "";
  const candidates = [r.originalTitle, r._origCard?.title, r._orig?.title, r.enTitle];
  const en = candidates.find(s => s && /[A-Za-z]{2,}/.test(s) && !/[\u0590-\u05FF]/.test(s));
  if (!en) return "";
  if (en.trim().toLowerCase() === String(r.title || "").trim().toLowerCase()) return "";
  return en.trim();
}

function t(key, ...args) {
  const dict = I18N[state.settings.lang] || I18N.he;
  const val = dict[key] ?? I18N.he[key] ?? key;
  return typeof val === "function" ? val(...args) : val;
}
function catLabel(cat) {
  return CAT_LABELS[cat]?.[state.settings.lang] || cat || (state.settings.lang === "en" ? "General" : "כללי");
}
function areaLabel(area) {
  if (!area) return "";
  return AREA_LABELS[area]?.[state.settings.lang]?.replace(/^[\p{Emoji}\s]+/u, "") || area;
}

function applyLanguage() {
  const lang = state.settings.lang === "en" ? "en" : "he";
  const isHe = lang === "he";
  document.documentElement.lang = lang;
  document.documentElement.dir = isHe ? "rtl" : "ltr";
  document.title = t("pageTitle");

  const langSel = document.getElementById("settingLang");;
  if (langSel) langSel.value = lang;
  const aiTrCb = document.getElementById("settingAiTranslate");
  if (aiTrCb) aiTrCb.checked = state.settings.aiTranslate !== false;

  const setText = (sel, txt) => { const el = document.querySelector(sel); if (el) el.textContent = txt; };
  const setPh = (sel, txt) => { const el = document.querySelector(sel); if (el) el.placeholder = txt; };

  // Auth Gate
  setText("#authGate .muted-text", t("authSubtitle"));
  setText("#btnGoogleLoginGate", t("loginGoogle"));
  setText("#btnGateSignOut", t("switchGoogle"));
  setText("#btnContinueLocal", t("continueLocal"));

  // Discover
  setText("#view-discover .section-header h2", t("discoverH2"));
  setText("#view-discover .section-header p", t("discoverSub"));
  setText("#btnDiscoverSurprise", t("surpriseBtn"));
  setText("#btnReloadGlobal", t("reloadBtn"));
  setPh("#globalSearchInput", t("globalSearchPh"));
  setText("#btnGlobalSearch", t("searchWebBtn"));
  document.querySelectorAll("#globalAreaSelect option").forEach(o => {
    if (AREA_LABELS[o.value]) o.textContent = AREA_LABELS[o.value][lang];
  });
  const sortOpts = document.querySelectorAll("#globalSortSelect option");
  if (sortOpts[0]) sortOpts[0].textContent = t("sortDefault");
  if (sortOpts[1]) sortOpts[1].textContent = t("sortFast");
  if (sortOpts[2]) sortOpts[2].textContent = t("sortTitle");
  document.querySelectorAll("#discoverCategoryTabs .cat-tab").forEach(b => {
    if (CAT_LABELS[b.dataset.cat]) b.textContent = CAT_LABELS[b.dataset.cat][lang];
  });

  // AI Chef
  setText("#view-ai .section-header h2", t("aiH2"));
  setText("#view-ai .section-header p", t("aiSub"));
  setPh("#aiChefInput", t("aiPh"));
  setText("#btnAiChefGo", t("aiGoBtn"));
  const pOpts = document.querySelectorAll("#aiChefPeople option");
  const peopleTexts = isHe
    ? ["👤 למנה אישית (1)", "👥 ל-2 אנשים", "👨‍👩‍👧‍👦 ל-4 אנשים", "🎉 ל-6 אנשים", "🍽️ לאירוח (8 אנשים)"]
    : ["👤 Solo (1 serving)", "👥 For 2 people", "👨‍👩‍👧‍👦 For 4 people", "🎉 For 6 people", "🍽️ Hosting (8 people)"];
  pOpts.forEach((o, i) => { if (peopleTexts[i]) o.textContent = peopleTexts[i]; });
  const dOpts = document.querySelectorAll("#aiChefDiet option");
  const dietTexts = isHe
    ? ["ללא הגבלה תזונתית", "כשר", "עשיר בחלבון ונקי", "צמחוני", "טבעוני", "דל פחמימות", "מהיר עד 20 דקות"]
    : ["No dietary restriction", "Kosher", "High-Protein & Clean", "Vegetarian", "Vegan", "Low-Carb", "Quick (Under 20 min)"];
  dOpts.forEach((o, i) => { if (dietTexts[i]) o.textContent = dietTexts[i]; });

  const chipPrompts = isHe ? [
    ["🍲 מרק עדשים וירקות", "מרק עדשים וירקות עשיר, מחמם ובריא בסיר אחד"],
    ["🐟 סלמון ואורז מהיר", "פילה סלמון עסיסי עם אורז וירקות מוקפצים ב-20 דקות"],
    ["⚡ חלבון מהיר לערב", "ארוחת ערב קלה, משביעה ועשירה בחלבון ב-15 דקות"],
    ["🍫 קינוח שוקולד קל", "קינוח שוקולד ביתי מרשים וקל להכנה בלי מיקסר"]
  ] : [
    ["🍲 Hearty Lentil Soup", "Rich, healthy one-pot red lentil and root vegetable soup"],
    ["🐟 Quick Salmon & Rice", "Juicy pan-seared salmon fillet with rice and stir-fried veggies in 20 minutes"],
    ["⚡ Fast High-Protein Dinner", "Light, filling high-protein dinner ready in 15 minutes"],
    ["🍫 Easy Chocolate Dessert", "Impressive homemade chocolate dessert with no mixer needed"]
  ];
  document.querySelectorAll("#view-ai .chip-btn").forEach((c, i) => {
    if (chipPrompts[i]) { c.textContent = chipPrompts[i][0]; c.dataset.aiPrompt = chipPrompts[i][1]; }
  });

  // Upload & Editor
  setText("#view-upload .section-header h2", t("uploadH2"));
  setText("#view-upload .section-header p", t("uploadSub"));
  const upLabel = document.querySelector('#view-upload label.btn-primary');
  if (upLabel && upLabel.firstChild) upLabel.firstChild.textContent = t("uploadImgBtn") + " ";
  setText("#btnClearUploadImg", t("clearImgBtn"));
  setPh("#uploadRecipeTextInput", t("uploadTextPh"));
  setText("#btnAiStructureRecipe", t("aiStructureBtn"));
  setText("#btnManualBlankRecipe", t("manualBlankBtn"));
  setText("#editorFormHeading", t("editorH3"));
  setText('#recipeEditorForm button[type="submit"]', t("saveRecipeBtn"));
  setText("#btnCancelEdit", t("cancelBtn"));
  document.querySelectorAll("#edCategory option").forEach(o => {
    if (CAT_LABELS[o.value]) o.textContent = CAT_LABELS[o.value][lang];
  });

 // Swipe Main Page
  setText("#swipeLoaderText", t("swipeLoader"));
  setText("#swipeHints", t("swipeHints"));
  const undoSpan = document.querySelector("#btnUndoSwipe span");
  if (undoSpan) undoSpan.textContent = t("swipeUndo");
  const swipePillLabels = {
    all: isHe ? "✨ הכל" : "✨ All",
    Seafood: isHe ? "🐟 דגים" : "🐟 Seafood",
    Chicken: isHe ? "🍗 עוף" : "🍗 Chicken",
    Beef: isHe ? "🥩 בשר" : "🥩 Beef",
    Pasta: isHe ? "🍝 פסטה" : "🍝 Pasta",
    Soup: isHe ? "🍲 מרקים" : "🍲 Soups",
    Vegetarian: isHe ? "🥗 צמחוני" : "🥗 Veggie",
    Dessert: isHe ? "🍰 קינוחים" : "🍰 Desserts"
  };
  document.querySelectorAll("#swipeCategoryPills .pill").forEach(p => {
    if (swipePillLabels[p.dataset.swipeCat]) p.textContent = swipePillLabels[p.dataset.swipeCat];
  });

  // My Choices & Cookbook
  setText("#view-favorites .section-header h2", t("favH2"));
  setText("#view-favorites .section-header p", t("favSub"));
  setPh("#favSearchInput", t("favSearchPh"));
  setText("#btnFavSyncCloud", t("favSyncBtn"));
  setText("#btnFavExportTxt", t("favExportTxtBtn"));
  setText("#btnFavExportJson", t("favExportJsonBtn"));
  const favSortOpts = document.querySelectorAll("#favSortSelect option");
  if (favSortOpts[0]) favSortOpts[0].textContent = isHe ? "עודכן לאחרונה" : "Recently Updated";
  if (favSortOpts[1]) favSortOpts[1].textContent = isHe ? "הדירוג שלי (גבוה קודם)" : "My Rating (Highest)";
  if (favSortOpts[2]) favSortOpts[2].textContent = isHe ? "זמן הכנה (מהיר קודם)" : "Prep Time (Fastest)";
  if (favSortOpts[3]) favSortOpts[3].textContent = isHe ? "לפי שם (א-ת)" : "Title (A–Z)";

  const favTabs = {
    allChoices: isHe ? "📋 הכל" : "📋 All",
    starred: isHe ? "⭐ מועדפים" : "⭐ Favorites",
    like: isHe ? "💚 אהבתי" : "💚 Liked",
    cooked: isHe ? "👨‍🍳 הכנתי" : "👨‍🍳 Cooked",
    mine: isHe ? "📝 המתכונים שלי" : "📝 My Recipes",
    nope: isHe ? "❌ לא בשבילי" : "❌ Nope",
    hide: isHe ? "🚫 מוסתרים" : "🚫 Hidden"
  };
  document.querySelectorAll("#favFilterTabs .cat-tab").forEach(b => {
    const k = b.dataset.favCat;
    const cnt = document.getElementById(`cnt-fav-${k}`)?.textContent || "0";
    if (favTabs[k]) b.innerHTML = `${favTabs[k]} (<span id="cnt-fav-${k}">${cnt}</span>)`;
  });

  // Shopping
  setText("#view-shopping .section-header h2", t("shopH2"));
  setText("#view-shopping .section-header p", t("shopSub"));
  setText("#btnShareShopping", t("shareShopBtn"));
  setText("#btnClearBought", t("clearBoughtBtn"));
  setText("#btnClearAllShopping", t("clearAllShopBtn"));
  setPh("#manualShopInput", t("manualShopPh"));
  setText('#addShoppingForm button[type="submit"]', t("addBtn"));

  // Account
  setText("#view-account .section-header h2", t("accH2"));
  setText("#accCloudHeading", t("accCloudH3"));
  setText("#accLangHeading", t("accLangH3"));
  setText("#accLangDesc", t("accLangDesc"));
  setText("#accAiTransLabel", t("accAiTransLbl"));
  setText("#btnGoogleSignIn", t("loginGoogle"));
  setText("#btnGoogleSignOut", t("signOutBtn"));
  setText("#btnForceSync", t("syncNowBtn"));
  setText("#btnExportJson", t("exportJsonBtn"));
  setText("#btnExportTxt", t("exportTxtBtn"));
  const impLbl = document.querySelector('#view-account label.btn-primary');
  if (impLbl && impLbl.firstChild) impLbl.firstChild.textContent = t("importBackupBtn") + " ";
  setText("#btnSaveSettings", t("saveSettingsBtn"));
  setText("#btnTestAiKeys", t("testAiBtn"));
  setText("#adminUsersPanel h3", t("adminH3"));
  setPh("#adminAddEmailInput", t("adminPh"));
  setText('#adminAddEmailForm button[type="submit"]', t("adminAddBtn"));

  // Bottom Nav
  const navMap = { swipe: "navSwipe", discover: "navDiscover", ai: "navAi", upload: "navUpload", favorites: "navFav" };
  document.querySelectorAll(".bottom-nav .nav-item").forEach(b => {
    const span = b.querySelector(".nav-text");
    if (span && navMap[b.dataset.view]) span.textContent = t(navMap[b.dataset.view]);
  });

  // Timer, Footer & Legal
  setText("#timerLabel", t("timerTitle"));
  setText("#timerAddMinBtn", t("addMin"));
  const footerSpan = document.querySelector(".site-footer > span");
  if (footerSpan) footerSpan.textContent = t("footerText", new Date().getFullYear());
  setText("#btnOpenLegal", t("legalLink"));
  setText("#legalModalOverlay h3", t("legalTitle"));
  const legalPs = document.querySelectorAll("#legalModalOverlay .sub-card p");
  if (legalPs[0]) legalPs[0].textContent = t("legalBody1");
  if (legalPs[1]) legalPs[1].textContent = t("legalBody2");
  setText("#btnAcceptLegal", t("legalAccept"));

  // Dietary & Kosher Settings Localization
  setText("#accDietaryHeading", isHe ? "✡️ כשרות, אלרגיות ורגישויות (חל על כל האתר)" : "✡️ Kosher, Allergies & Dietary Filters (Site-Wide)");
  setText("#accDietaryDesc", isHe
    ? "סינון גלובלי שמסונכרן לענן וחל אוטומטית על ההחלקות, המאגר העולמי, \"תפתיע אותי\", שף AI, תחליפי רכיבים והבחירות שלי."
    : "Cloud-synced global filter applied across Swipe, Catalog, Surprise Me, AI Chef, ingredient substitutes & My Choices.");
  setText("#lblKosherMode", isHe ? "✡️ רמת כשרות" : "✡️ Kosher Mode");
  setText("#lblCustomExclusions", isHe ? "🚫 רכיבים נוספים להחרגה (מופרדים בפסיק)" : "🚫 Extra Excluded Ingredients (comma-separated)");
  setPh("#settingCustomExclusions", isHe ? "למשל: כוסברה, פטריות, בצל, חריף..." : "e.g. cilantro, mushrooms, onion, spicy...");
  setText("#lblAllergies", isHe ? "⚠️ אלרגיות ורגישויות (לחץ לסימון)" : "⚠️ Allergies & Intolerances (click to toggle)");
  setText("#lblNoFishDairy", isHe
    ? "🐟🥛 הפרד גם דג וחלב (מנהג רוב הספרדים; כבוי = כשרות מקלה ביותר)"
    : "🐟🥛 Also separate fish & dairy (Sephardic custom; off = most lenient kosher)");
  setText("#lblFilterSaved", isHe
    ? "🛡️ החל את הסינון גם על \"הבחירות והספר שלי\" (מסתיר זמנית מתכונים חורגים בלי למחוק אותם)"
    : "🛡️ Also apply filter to \"My Choices\" (temporarily hides conflicting recipes without deleting them)");
  setText("#btnResetDietary", isHe ? "↩️ נקה סינון" : "↩️ Clear Filters");

  const kosherLabels = isHe ? {
    none: "ללא הגבלת כשרות",
    kosher: "✡️ כשר (ללא לא-כשר וללא ערבוב בשר וחלב)",
    kosher_parve: "🌿 כשר פרווה (ללא בשר וללא חלב)",
    kosher_dairy: "🧀 כשר חלבי (ללא בשר וללא לא-כשר)",
    kosher_meat: "🥩 כשר בשרי (ללא חלב וללא לא-כשר)"
  } : {
    none: "No Kosher Restriction",
    kosher: "✡️ Kosher (No non-kosher & no meat+dairy)",
    kosher_parve: "🌿 Kosher Parve (No meat & no dairy)",
    kosher_dairy: "🧀 Kosher Dairy (No meat & no non-kosher)",
    kosher_meat: "🥩 Kosher Meat (No dairy & no non-kosher)"
  };
  document.querySelectorAll("#settingKosherMode option").forEach(o => {
    if (kosherLabels[o.value]) o.textContent = kosherLabels[o.value];
  });
  document.querySelectorAll("#settingAllergiesGrid .allergy-chip").forEach(btn => {
    const meta = ALLERGY_DEFS[btn.dataset.allergy];
    if (meta) btn.textContent = `${meta.icon} ${isHe ? meta.he : meta.en}`;
  });

  renderActiveDietaryBanner();
  renderAccountUI();
  renderShoppingList();
  applyCmsToDom();
}
function esc(s = "") {
  return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function setBusy(on) {
  document.getElementById("globalTopLoader")?.classList.toggle("hidden", !on);
}
function attachSwipeToDismiss(el, onDismiss) {
  if (!el) return;
  let startX = 0, startY = 0, startTs = 0, dx = 0, active = false, captured = false;

  el.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    if (e.target.closest("button, a")) return;
    startX = e.clientX; startY = e.clientY; startTs = Date.now();
    dx = 0; active = true; captured = false;
    el.style.transition = "none";
  });

  el.addEventListener("pointermove", (e) => {
    if (!active) return;
    dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (!captured) {
      if (Math.abs(dx) > 6 && Math.abs(dx) >= Math.abs(dy) * 0.8) {
        captured = true;
        try { el.setPointerCapture(e.pointerId); } catch {}
      } else if (Math.abs(dy) > 18) {
        active = false;
        return;
      } else return;
    }
    el.style.transform = `translate3d(${dx}px, 0, 0)`;
    el.style.opacity = String(Math.max(0.12, 1 - Math.abs(dx) / 160));
  });

  const finish = (e) => {
    if (!active) return;
    active = false;
    try { if (captured && e?.pointerId !== undefined) el.releasePointerCapture(e.pointerId); } catch {}
    if (!captured) { el.style.transition = ""; return; }
    captured = false;
    const velocity = Math.abs(dx) / Math.max(1, Date.now() - startTs);
    if (Math.abs(dx) >= 36 || velocity >= 0.3) {
      const dir = dx >= 0 ? 1 : -1;
      el.style.transition = "transform 0.16s ease-out, opacity 0.14s ease-out";
      el.style.transform = `translate3d(${dir * 135}%, 0, 0)`;
      el.style.opacity = "0";
      setTimeout(onDismiss, 160);
    } else {
      el.style.transition = "transform 0.18s ease, opacity 0.18s ease";
      el.style.transform = ""; el.style.opacity = "";
    }
  };

  el.addEventListener("pointerup", finish);
  el.addEventListener("pointercancel", finish);
}

function showToast(msg, undoFn = null) {
  const host = document.getElementById("toastContainer");
  const el = document.createElement("div");
  el.className = "toast";
  el.innerHTML = `<span style="flex:1;word-break:break-word;">${esc(msg)}</span>`;
  let removed = false;
  const dismiss = () => { if (!removed) { removed = true; el.remove(); } };

  if (undoFn) {
    const b = document.createElement("button");
    b.className = "btn btn-xs btn-accent";
    b.textContent = t("undo");
    b.onclick = () => { undoFn(); dismiss(); };
    el.appendChild(b);
  }
  attachSwipeToDismiss(el, dismiss);
  host.appendChild(el);
  setTimeout(dismiss, undoFn ? 5500 : 3600);
}

// =========================================================================
// 📐 מנוע חישוב והמרת כמויות חכם (מנות / אנשים / גודל מנה + שברים ויחידות)
// =========================================================================
function parseFractionValue(raw) {
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  const s = String(raw || "").trim()
    .replace(/½/g, " 0.5").replace(/¼/g, " 0.25").replace(/¾/g, " 0.75")
    .replace(/⅓/g, " 0.333").replace(/⅔/g, " 0.667").replace(/⅛/g, " 0.125");
  if (!s) return 0;
  // Mixed fraction e.g. "1 1/2"
  const parts = s.split(/\s+/).filter(Boolean);
  let total = 0;
  for (const p of parts) {
    if (p.includes("/")) {
      const [n, d] = p.split("/").map(Number);
      if (Number.isFinite(n) && Number.isFinite(d) && d !== 0) total += n / d;
    } else {
      const v = parseFloat(p.replace(",", "."));
      if (Number.isFinite(v)) total += v;
    }
  }
  return total;
}

function formatCulinaryNumber(val) {
  if (!val || !Number.isFinite(val)) return "";
  if (val >= 20) return String(Math.round(val));
  const whole = Math.floor(val);
  const frac = val - whole;
  const map = [
    [0.125, "⅛"], [0.25, "¼"], [0.333, "⅓"], [0.5, "½"], [0.667, "⅔"], [0.75, "¾"]
  ];
  for (const [target, sym] of map) {
    if (Math.abs(frac - target) < 0.055) return whole > 0 ? `${whole}${sym}` : sym;
  }
  if (frac < 0.05) return String(whole);
  if (frac > 0.94) return String(whole + 1);
  return String(Number(val.toFixed(1)));
}

function smartScaleIngredient(ing, factor) {
  const isHe = state.settings.lang !== "en";
  const baseAmt = parseFractionValue(ing.amount);
  let unit = translateCulinaryUnit(String(ing.unit || "").trim(), state.settings.lang);
  const name = String(ing.name || "").trim();
  if (!baseAmt) return { displayQty: unit, name, scaledAmt: 0, unit };

  let amt = baseAmt * factor;
  const uLow = unit.toLowerCase();

  // המרות יחידות חכמות ואמינות בשתי השפות
  if ((uLow === "גרם" || uLow === "ג׳" || uLow === "g" || uLow === "grams" || uLow === "gram") && amt >= 1000) {
    amt = amt / 1000; unit = isHe ? "ק״ג" : "kg";
  } else if ((uLow === "ק״ג" || uLow === "kg") && amt < 0.5) {
    amt = Math.round(amt * 1000); unit = isHe ? "גרם" : "g";
  } else if ((uLow === "מ״ל" || uLow === "ml") && amt >= 1000) {
    amt = amt / 1000; unit = isHe ? "ליטר" : "L";
  } else if ((uLow === "ליטר" || uLow === "l" || uLow === "liter" || uLow === "liters") && amt < 0.5) {
    amt = Math.round(amt * 1000); unit = isHe ? "מ״ל" : "ml";
  } else if ((uLow === "כפית" || uLow === "כפיות" || uLow === "tsp" || uLow === "teaspoon" || uLow === "teaspoons") && amt >= 3) {
    amt = amt / 3; unit = isHe ? (amt <= 1 ? "כף" : "כפות") : "tbsp";
  } else if ((uLow === "כף" || uLow === "כפות" || uLow === "tbsp" || uLow === "tablespoon" || uLow === "tablespoons") && amt >= 16) {
    amt = amt / 16; unit = isHe ? (amt <= 1 ? "כוס" : "כוסות") : (amt <= 1 ? "cup" : "cups");
  }

  if (isHe) {
    if (unit === "כף" && amt > 1) unit = "כפות";
    if (unit === "כפות" && amt <= 1) unit = "כף";
    if (unit === "כפית" && amt > 1) unit = "כפיות";
    if (unit === "כפיות" && amt <= 1) unit = "כפית";
    if (unit === "כוס" && amt > 1) unit = "כוסות";
    if (unit === "כוסות" && amt <= 1) unit = "כוס";
    if (unit === "יחידה" && amt > 1) unit = "יחידות";
    if (unit === "יחידות" && amt <= 1) unit = "יחידה";
    if (unit === "שן" && amt > 1) unit = "שיניים";
    if (unit === "שיניים" && amt <= 1) unit = "שן";
  } else {
    if (unit === "cup" && amt > 1) unit = "cups";
    if (unit === "cups" && amt <= 1) unit = "cup";
    if (unit === "clove" && amt > 1) unit = "cloves";
    if (unit === "cloves" && amt <= 1) unit = "clove";
    if (unit === "stalk" && amt > 1) unit = "stalks";
    if (unit === "stalks" && amt <= 1) unit = "stalk";
    if (unit === "unit" && amt > 1) unit = "units";
    if (unit === "units" && amt <= 1) unit = "unit";
  }

  const numStr = formatCulinaryNumber(amt);
  return { displayQty: `${numStr}${unit ? " " + unit : ""}`.trim(), name, scaledAmt: amt, unit };
}

function getScaleFactor(recipe) {
  const baseServ = Math.max(1, Number(recipe.servings) || 4);
  if (state.scaleMode === "people") {
    return (Math.max(1, state.scalePeople) * state.scaleAppetite) / baseServ;
  }
  return Math.max(0.5, state.scaleServings) / baseServ;
}

// =========================================================================
// ✡️ מנוע סינון כשרות, אלרגיות ורכיבים מוחרגים (חל על כל האתר במלואו)
// =========================================================================
const ALLERGY_DEFS = {
  gluten: {
    icon: "🌾", he: "גלוטן", en: "Gluten", spoonacular: "gluten",
    strip: /\b(gluten[- ]?free|rice flour|almond flour|coconut flour|chickpea flour|corn ?flour|cornstarch|oat flour|potato flour|buckwheat|tapioca|rice noodles?|glass noodles?)\b|ללא גלוטן|קמח שקדים|קמח תירס|קמח אורז|קמח חומוס|קמח קוקוס|קמח תפוחי אדמה|אטריות אורז|אטריות שעועית/gi,
    rx: /\b(wheat|flour|barley|rye|spelt|semolina|couscous|bulgur|bread|breadcrumbs?|panko|pasta|spaghetti|penne|macaroni|fusilli|fettuccine|linguine|tagliatelle|noodles?|lasagn[ae]|tortilla|pita|brioche|baguette|croissant|pastry|puff pastry|pie crust|biscuit|cracker|soy sauce|seitan|malt|beer|orzo|gnocchi|ramen|udon|dumpling|wonton|noodle)\b|(?:^|[^\u0590-\u05FF])(?:[והבכלמש])?(?:גלוטן|קמח|חיטה|שעורה|שיפון|כוסמין|סולת|קוסקוס|בורגול|לחם|פירורי לחם|פנקו|פסטה|ספגטי|פנה|מקרוני|פטוצ׳יני|אטריות|לזניה|פיתה|לאפה|טורטייה|בצק|עוגיות|רוטב סויה|בירה|ניוקי)(?![\u0590-\u05FF])/i
  },
  dairy: {
    icon: "🥛", he: "חלב / לקטוז", en: "Dairy / Lactose", spoonacular: "dairy",
    strip: /\b(coconut milk|coconut cream|almond milk|oat milk|soy milk|soya milk|rice milk|cashew milk|hemp milk|peanut butter|almond butter|cashew butter|sunflower butter|apple butter|cocoa butter|shea butter|butternut|butter beans?|buttercup|cream of tartar|vegan cheese|vegan butter|vegan cream|dairy[- ]?free|non[- ]?dairy|plant[- ]?based (?:milk|cream|butter|cheese)|margarine)\b|חלב קוקוס|קרם קוקוס|חלב שקדים|חלב שיבולת שועל|חלב סויה|חמאת בוטנים|חמאת שקדים|חמאת קקאו|דלורית|שמנת צמחית|שמנת פרווה|חמאה טבעונית|גבינה טבעונית|מרגרינה|ללא חלב|ללא לקטוז/gi,
    rx: /\b(milk|cream|heavy cream|double cream|single cream|sour cream|whipping cream|cr[eè]me fra[iî]che|butter|ghee|cheese|cheeseburgers?|cheddar|mozzarella|parmesan|parmigiano|feta|ricotta|mascarpone|burrata|brie|camembert|gouda|pecorino|gruy[eè]re|emmental|provolone|manchego|roquefort|gorgonzola|stilton|edam|havarti|halloumi|paneer|yogurt|yoghurt|kefir|buttermilk|whey|casein|ice cream|gelato|custard|b[eé]chamel|mornay|alfredo|tzatziki|raita|condensed milk|evaporated milk|half[- ]and[- ]half|clotted cream|cottage cheese|cream cheese|milk chocolate|white chocolate|dulce de leche)\b|(?:^|[^\u0590-\u05FF])(?:[והבכלמש])?(?:חלב|חלבי|חלבית|שמנת|חמאה|גבינה|גבינות|גבינת|פרמזן|מוצרלה|צ׳דר|פטה|בולגרית|ריקוטה|מסקרפונה|בוראטה|חלומי|יוגורט|קוטג׳|לבנה|גלידה|בשמל|אלפרדו|צזיקי|ריבת חלב|שוקולד חלב|שוקולד לבן|שמנת חמוצה|שמנת מתוקה|שמנת לבישול)(?![\u0590-\u05FF])/i
  },
  eggs: {
    icon: "🥚", he: "ביצים", en: "Eggs", spoonacular: "egg",
    strip: /\b(eggplant|aubergine|egg[- ]?free)\b|חציל|ללא ביצים/gi,
    rx: /\b(eggs?|egg yolks?|egg whites?|mayonnaise|mayo|aioli|meringue|hollandaise|carbonara|omelette|omelet|frittata|shakshuka|quiche)\b|(?:^|[^\u0590-\u05FF])(?:[והבכלמש])?(?:ביצה|ביצים|חלמון|חלבון ביצה|מיונז|איולי|מרנג|חביתה|שקשוקה)(?![\u0590-\u05FF])/i
  },
  peanuts: {
    icon: "🥜", he: "בוטנים", en: "Peanuts", spoonacular: "peanut",
    strip: null,
    rx: /\b(peanuts?|peanut butter|peanut oil|groundnuts?|satay)\b|(?:^|[^\u0590-\u05FF])(?:[והבכלמש])?(?:בוטן|בוטנים|חמאת בוטנים|שמן בוטנים)(?![\u0590-\u05FF])/i
  },
  tree_nuts: {
    icon: "🌰", he: "אגוזים ושקדים", en: "Tree Nuts", spoonacular: "tree nut",
    strip: /\b(nutmeg|coconut|butternut|peanuts?|water chestnut)\b|אגוז מוסקט|קוקוס|דלורית|בוטן|בוטנים|שקדי מרק/gi,
    rx: /\b(almonds?|walnuts?|cashews?|pistachios?|pecans?|hazelnuts?|macadamia|pine nuts?|brazil nuts?|chestnuts?|marzipan|praline|nutella|pesto|mixed nuts)\b|(?:^|[^\u0590-\u05FF])(?:[והבכלמש])?(?:שקד|שקדים|אגוז|אגוזים|אגוזי|קשיו|פיסטוק|פקאן|אגוזי לוז|מקדמיה|צנובר|צנוברים|ערמונים|מרציפן|נוטלה|פסטו)(?![\u0590-\u05FF])/i
  },
  soy: {
    icon: "🫘", he: "סויה", en: "Soy", spoonacular: "soy",
    strip: null,
    rx: /\b(soy|soya|soy sauce|tofu|tempeh|edamame|miso|tamari|teriyaki|hoisin)\b|(?:^|[^\u0590-\u05FF])(?:[והבכלמש])?(?:סויה|טופו|טמפה|אדממה|מיסו|טריאקי)(?![\u0590-\u05FF])/i
  },
  sesame: {
    icon: "🫓", he: "שומשום / טחינה", en: "Sesame / Tahini", spoonacular: "sesame",
    strip: null,
    rx: /\b(sesame|tahini|halva|hummus|za'?atar|gomashio)\b|(?:^|[^\u0590-\u05FF])(?:[והבכלמש])?(?:שומשום|טחינה|חלווה|חומוס|זעתר)(?![\u0590-\u05FF])/i
  },
  fish: {
    icon: "🐟", he: "דגים", en: "Fish", spoonacular: "seafood",
    strip: /\b(shellfish|crawfish|crayfish|starfish|jellyfish|cuttlefish)\b/gi,
    rx: /\b(salmon|tuna|cod|haddock|trout|mackerel|sardines?|anchov(y|ies)|halibut|tilapia|sea bass|bass|herring|pollock|pollack|snapper|sole|plaice|flounder|sea bream|bream|dorade|carp|perch|pike|whitefish|kipper|sprat|mullet|mahi[- ]?mahi|grouper|whiting|hake|coley|pilchard|fish|fish sauce|nam pla|nuoc mam|worcestershire|dashi|bonito|katsuobushi|tarama|bottarga)\b|(?:^|[^\u0590-\u05FF])(?:[והבכלמש])?(?:סלמון|טונה|בקלה|קוד|פורל|מקרל|סרדין|סרדינים|אנשובי|אמנון|מושט|דניס|לברק|קרפיון|הרינג|מליח|בורי|לוקוס|פארידה|סול|דג|דגים|רוטב דגים|ווסטרשייר|דאשי|בוניטו)(?![\u0590-\u05FF])/i
  },
  shellfish: {
    icon: "🦐", he: "פירות ים ורכיכות", en: "Shellfish", spoonacular: "shellfish",
    strip: /\b(oyster mushrooms?|king oyster|vegetarian oyster sauce|vegan oyster sauce|mushroom oyster sauce)\b|פטריות אויסטר|פטריית אויסטר|רוטב צדפות צמחוני|רוטב פטריות/gi,
    rx: /\b(shrimps?|prawns?|king prawns?|tiger prawns?|scampi|crabs?|soft[- ]?shell crab|crab sticks?|surimi|imitation crab|lobsters?|clams?|clam juice|mussels?|oysters?|oyster sauce|scallops?|squids?|calamari|calamar|octopus|cuttlefish|crawfish|crayfish|langoustines?|shellfish|seafood mix|seafood stock|fruits de mer|mariscos|cockles?|whelks?|winkles?|periwinkles?|conch|abalone|sea urchin|uni|barnacles?|sea cucumber|jellyfish|krill|mollus[ck]s?|crustaceans?|bivalves?|cephalopods?|shrimp paste|prawn paste|belacan|terasi|gambas|crevettes?|moules|hu[iî]tres|vongole|cozze|gamberi|gamberetti|polpo|seppia|aragosta|astice|granchio)\b|(?:^|[^\u0590-\u05FF])(?:[והבכלמש])?(?:שרימפ|שרימפס|שרימפסים|חסילון|חסילונים|סרטן|סרטנים|לובסטר|לובסטרים|לנגוסטין|צדפה|צדפות|מולים|אויסטר|אויסטרים|סקאלופ|סקאלופס|קוקי סן ז׳אק|קלמארי|דיונון|תמנון|פירות ים|פרי ים|מאכלי ים|קונכיה|קונכיות|קונכיית ים|קונכיות ים|רכיכה|רכיכות|קיפוד ים|מדוזה|מלפפון ים|סורימי|רוטב צדפות|מחית שרימפס)(?![\u0590-\u05FF])/i
  }
};

// סינון כשרות מלא (מותאם לכשרות בסיסית/מקלה לספרדים: חלב נוכרי מותר, אוסר כל לא-כשר + בשר בחלב + בשר ודגים)
const KOSHER_RX = {
  nonKosherStrip: /\b(oyster mushrooms?|king oyster|vegetarian oyster sauce|vegan oyster sauce|mushroom oyster sauce|turkey bacon|beef bacon|vegan bacon|vegetarian bacon|kosher gelatin|fish gelatin|vegan gelatin|agar[- ]?agar|vegetarian suet|vegetable suet|vegan suet|beef chorizo|kosher salami)\b|פטריות אויסטר|פטריית אויסטר|בייקון טלה|בייקון הודו|בייקון בקר|בייקון טבעוני|ג׳לטין כשר|ג׳לטין דגים|ג׳לטין טבעוני|אגר|רוטב צדפות צמחוני/gi,
  nonKosher: /\b(pork|pork belly|pork chops?|pork loin|pork shoulder|pork tenderloin|pork mince|ground pork|pork sausage|pork rinds?|pulled pork|bacon|ham|gammon|prosciutto|pancetta|guanciale|lardo|lard|salo|porchetta|carnitas|char siu|tonkotsu|tonkatsu|chicharr[oó]n|salami|pepperoni|chorizo|mortadella|jam[oó]n|serrano ham|parma ham|ib[eé]rico|capicola|coppa|soppressata|nduja|speck|spareribs|baby back ribs|kielbasa|bratwurst|andouille|boudin|morcilla|dinuguan|black pudding|blood sausage|haggis|spam|suet|pig|swine|boar|wild boar|hog|trotters?|gelatine?|shrimps?|prawns?|king prawns?|tiger prawns?|scampi|crabs?|soft[- ]?shell crab|crab sticks?|surimi|imitation crab|lobsters?|clams?|clam juice|mussels?|oysters?|oyster sauce|scallops?|squids?|calamari|calamar|octopus|cuttlefish|crawfish|crayfish|langoustines?|shellfish|seafood mix|seafood stock|fruits de mer|mariscos|cockles?|whelks?|winkles?|periwinkles?|conch|abalone|sea urchin|uni|barnacles?|sea cucumber|jellyfish|krill|mollus[ck]s?|crustaceans?|bivalves?|cephalopods?|shrimp paste|prawn paste|belacan|terasi|gambas|crevettes?|moules|hu[iî]tres|vongole|cozze|gamberi|gamberetti|polpo|seppia|aragosta|astice|granchio|escargot|snails?|eel|unagi|anago|catfish|basa|pangasius|swai|shark|dogfish|skate|stingray|monkfish|anglerfish|swordfish|marlin|sturgeon|caviar|beluga|lamprey|turbot|blowfish|fugu|pufferfish|paddlefish|loach|rabbit|hare|horse|camel|donkey|frog|frogs'? legs|alligator|crocodile|turtle|tortoise|snake|kangaroo|ostrich|emu|squirrel|bear|insects?|crickets?|mealworms?|carmine|cochineal)\b|(?:^|[^\u0590-\u05FF])(?:[והבכלמש])?(?:חזיר|חזירי|חזיר בר|בייקון|שינקן|פנצ׳טה|פרושוטו|פפרוני|צ׳וריסו|מורטדלה|גמון|פורצ׳טה|קרניטס|טונקוטסו|שומן חזיר|שרימפ|שרימפס|שרימפסים|חסילון|חסילונים|סרטן|סרטנים|לובסטר|לובסטרים|לנגוסטין|צדפה|צדפות|מולים|אויסטר|אויסטרים|סקאלופ|סקאלופס|קוקי סן ז׳אק|קלמארי|דיונון|תמנון|פירות ים|פרי ים|מאכלי ים|קונכיה|קונכיות|קונכיית ים|קונכיות ים|רכיכה|רכיכות|שבלול|שבלולים|אסקרגו|קיפוד ים|מדוזה|מלפפון ים|סורימי|רוטב צדפות|מחית שרימפס|צלופח|אונאגי|שפמנון|בסה|פנגסיוס|כריש|דג חרב|מרלין|מונקפיש|שד ים|חדקן|קוויאר|חתול ים|טורבוט|פוגו|אבו נפחא|ארנב|ארנבת|ארנבים|צפרדע|רגלי צפרדע|תנין|צב|נחש|סוס|גמל|חמור|קנגורו|יען|דוב|חרקים|תולעים|דם|נקניקיית דם|ג׳לטין|גלטין)(?![\u0590-\u05FF])/i,
  meatStrip: /\b(chickpea|chickpeas|coconut meat|eggplant|beefsteak tomato|vegan beef|vegan chicken|vegan meat|plant[- ]?based meat|meatless|vegetarian|vegetable stock|vegetable broth|mushroom gravy)\b|גרגירי חומוס|ציר ירקות|עגבניית ביףסטייק|טבעוני|צמחוני/gi,
  meat: /\b(beef|steak|veal|lamb|mutton|chicken|turkey|duck|goose|poultry|goat|venison|quail|minced? beef|ground beef|beef stock|chicken stock|beef broth|chicken broth|bone broth|demi[- ]?glace|beef gravy|chicken gravy|brisket|sirloin|ribeye|flank|oxtail|liver|sausages?|meatballs?|meatloaf|burgers?|cheeseburgers?|beefburgers?|bolognese|rag[uù]|pastrami|corned beef|roast beef|schnitzel|shawarma|kebab|kofta|chicken thighs?|chicken breasts?|chicken wings?|drumsticks?|meat)\b|(?:^|[^\u0590-\u05FF])(?:[והבכלמש])?(?:בשר|בשרי|בקר|עגל|כבש|טלה|עוף|עופות|חזה עוף|פרגית|פרגיות|כרעיים|שוקיים|כנפיים|הודו|ברווז|אווז|סטייק|אנטריקוט|אסאדו|צלי|קציצות בשר|ציר בקר|ציר עוף|מרק עוף|נקניק|נקניקיות|קבב|המבורגר|צ׳יזבורגר|בולונז|ראגו|פסטרמה|כבד|שניצל|שווארמה)(?![\u0590-\u05FF])/i
};

function hasActiveDietaryFilters() {
  return (state.settings.kosherMode && state.settings.kosherMode !== "none") ||
    (Array.isArray(state.settings.allergies) && state.settings.allergies.length > 0) ||
    Boolean((state.settings.customExclusions || "").trim());
}

function getRecipeSearchableDietaryText(r) {
  if (!r) return "";
  const parts = [
    r.title || "",
    r.originalTitle || "",
    r._origCard?.title || "",
    r._orig?.title || "",
    r.category || ""
  ];
  const ings = [...(r.ingredients || []), ...(r._orig?.ingredients || [])];
  if (ings.length) {
    ings.forEach(i => parts.push(`${i.unit || ""} ${i.name || ""}`));
  } else {
    parts.push(r.description || "", r._origCard?.description || "");
    if (Array.isArray(r.steps)) r.steps.forEach(s => parts.push(s.text || ""));
  }
  return parts.join(" , ");
}

function testAllergyPattern(text, allergyKey) {
  const def = ALLERGY_DEFS[allergyKey];
  if (!def) return false;
  const cleaned = def.strip ? text.replace(def.strip, " ") : text;
  return def.rx.test(cleaned);
}

function checkRecipeDietaryCompliance(recipe) {
  const reasons = [];
  if (!hasActiveDietaryFilters() || !recipe) return { allowed: true, reasons };

  const isHe = state.settings.lang !== "en";
  const text = getRecipeSearchableDietaryText(recipe);
  const catLow = String(recipe.category || "").toLowerCase();

  // 1) בדיקת כשרות מקיפה (לפי כשרות בסיסית/מקלה לספרדים: חלב נוכרי מותר)
  const kMode = state.settings.kosherMode || "none";
  if (kMode !== "none") {
    const nkClean = text.replace(KOSHER_RX.nonKosherStrip, " ");
    const isNonKosher = catLow === "pork" || KOSHER_RX.nonKosher.test(nkClean);
    const meatClean = text.replace(KOSHER_RX.meatStrip, " ");
    const hasMeat = ["beef", "chicken", "lamb", "goat"].includes(catLow) || KOSHER_RX.meat.test(meatClean);
    const hasDairy = testAllergyPattern(text, "dairy");
    const hasFish = testAllergyPattern(text, "fish");

    if (isNonKosher) reasons.push(isHe ? "רכיב לא כשר (חזיר / פירות ים / דג או חיה לא כשרים / ג׳לטין)" : "Non-kosher ingredient");
    if (hasMeat && hasFish) reasons.push(isHe ? "ערבוב בשר ודגים (אסור בכשרות)" : "Meat & fish mix (not kosher)");
    if (kMode === "kosher" && hasMeat && hasDairy) reasons.push(isHe ? "ערבוב בשר וחלב" : "Meat & dairy mix");
    if (state.settings.noFishDairy && hasFish && hasDairy) reasons.push(isHe ? "ערבוב דג וחלב (מנהג ספרדים)" : "Fish & dairy mix");
    if (kMode === "kosher_parve" && (hasMeat || hasDairy)) reasons.push(isHe ? "לא פרווה (בשרי/חלבי)" : "Not Parve (meat/dairy)");
    if (kMode === "kosher_dairy" && hasMeat) reasons.push(isHe ? "בשרי (הוגדר חלבי)" : "Contains meat (Dairy mode)");
    if (kMode === "kosher_meat" && hasDairy) reasons.push(isHe ? "חלבי (הוגדר בשרי)" : "Contains dairy (Meat mode)");
  }

  // 2) בדיקת אלרגיות ורגישויות
  const allergies = Array.isArray(state.settings.allergies) ? state.settings.allergies : [];
  allergies.forEach(aKey => {
    if (testAllergyPattern(text, aKey)) {
      const def = ALLERGY_DEFS[aKey];
      reasons.push(isHe ? `אלרגן: ${def?.he || aKey}` : `Allergen: ${def?.en || aKey}`);
    }
  });

  // 3) בדיקת רכיבים מוחרגים מותאמים אישית (עברית + תרגום אוטומטי לאנגלית)
  const rawTerms = String(state.settings.customExclusions || "")
    .split(/[,\n;]+/).map(s => s.trim().toLowerCase()).filter(s => s.length >= 2);
  const allTerms = [...new Set([...rawTerms, ...(state.customExclusionsEn || [])])];
  const textLow = text.toLowerCase();
  for (const term of allTerms) {
    if (textLow.includes(term)) {
      reasons.push(isHe ? `מכיל רכיב מוחרג: ${term}` : `Excluded: ${term}`);
      break;
    }
  }

  return { allowed: reasons.length === 0, reasons };
}

function isRecipeAllowedByDietary(recipe) {
  return checkRecipeDietaryCompliance(recipe).allowed;
}

async function refreshCustomExclusionsEn() {
  const raw = String(state.settings.customExclusions || "").trim();
  if (!raw) { state.customExclusionsEn = []; return; }
  const terms = raw.split(/[,\n;]+/).map(s => s.trim()).filter(s => s.length >= 2);
  const out = [];
  await Promise.all(terms.map(async (term) => {
    if (/[\u0590-\u05FF]/.test(term)) {
      const en = await translateTextSmart(term, "en");
      if (en && en.length >= 2) out.push(en.toLowerCase());
    }
  }));
  state.customExclusionsEn = [...new Set(out)];
}

function buildDietarySummaryList() {
  const isHe = state.settings.lang !== "en";
  const parts = [];
  const kMap = {
    kosher: isHe ? "✡️ כשר" : "✡️ Kosher",
    kosher_parve: isHe ? "🌿 כשר פרווה" : "🌿 Kosher Parve",
    kosher_dairy: isHe ? "🧀 כשר חלבי" : "🧀 Kosher Dairy",
    kosher_meat: isHe ? "🥩 כשר בשרי" : "🥩 Kosher Meat"
  };
  if (kMap[state.settings.kosherMode]) parts.push(kMap[state.settings.kosherMode]);
  (state.settings.allergies || []).forEach(k => {
    const def = ALLERGY_DEFS[k];
    if (def) parts.push(`${def.icon} ${isHe ? "ללא " + def.he : "No " + def.en}`);
  });
  const cust = String(state.settings.customExclusions || "").trim();
  if (cust) parts.push(`🚫 ${cust}`);
  return parts;
}

function buildDietaryAiRulesText() {
  if (!hasActiveDietaryFilters()) return "";
  const lines = [];
  const k = state.settings.kosherMode;
  if (k && k !== "none") {
    lines.push("KOSHER (Lenient Sephardic baseline — Chalav Nochri / standard dairy is allowed): Strictly NO pork/bacon/ham/lard, NO shellfish/mollusks/crustaceans (shrimp, crab, lobster, clams, mussels, oysters, squid, octopus, scallops, oyster sauce, shrimp paste), NO non-kosher fish without fins & scales (eel, catfish, shark, swordfish, monkfish, sturgeon, caviar), NO non-kosher animals/insects/blood/pork-gelatin. NEVER mix meat/poultry with dairy, and NEVER mix meat/poultry with fish (including fish sauce/anchovies/Worcestershire with meat).");
    if (k === "kosher_parve") lines.push("KOSHER PARVE: Must contain NO meat/poultry and NO dairy.");
    else if (k === "kosher_dairy") lines.push("KOSHER DAIRY: Must contain NO meat/poultry.");
    else if (k === "kosher_meat") lines.push("KOSHER MEAT: Must contain NO dairy (milk, butter, cheese, cream, yogurt).");
    if (state.settings.noFishDairy) lines.push("SEPHARDIC CUSTOM: Do NOT mix fish with dairy.");
  }

  const allergies = (state.settings.allergies || []).map(k => ALLERGY_DEFS[k]?.en || k);
  if (allergies.length) lines.push(`STRICT ALLERGIES (100% FREE OF): ${allergies.join(", ")}.`);

  const cust = String(state.settings.customExclusions || "").trim();
  if (cust) lines.push(`USER EXCLUDED INGREDIENTS (DO NOT USE): ${cust}.`);

  return `\nMANDATORY DIETARY & SAFETY RESTRICTIONS:\n- ${lines.join("\n- ")}\n`;
}

function renderActiveDietaryBanner() {
  const isHe = state.settings.lang !== "en";
  const parts = buildDietarySummaryList();
  const badge = document.getElementById("dietarySummaryBadge");
  const resetBtn = document.getElementById("btnResetDietary");

  if (badge) {
    badge.className = parts.length ? "badge badge-green" : "badge";
    badge.textContent = parts.length
      ? (isHe ? `🛡️ ${parts.length} מסננים פעילים` : `🛡️ ${parts.length} active filters`)
      : (isHe ? "ללא סינון פעיל" : "No active filters");
  }
  if (resetBtn) resetBtn.classList.toggle("hidden", parts.length === 0);
}
// =========================================================================
// 🌐 מנוע תרגום קולינרי חכם (AI קולינרי + מילון יחידות + Google Translate + מטמון)
// =========================================================================
const CULINARY_UNITS_MAP = [
  { he: "כף", en: "tbsp", rx: /^(tbsp\.?|tbs\.?|tablespoons?|כף|כפות)$/i },
  { he: "כפית", en: "tsp", rx: /^(tsp\.?|teaspoons?|כפית|כפיות)$/i },
  { he: "כוס", en: "cup", rx: /^(cups?|כוס|כוסות)$/i },
  { he: "גרם", en: "g", rx: /^(g\.?|gr\.?|grams?|גרם|ג׳)$/i },
  { he: "ק״ג", en: "kg", rx: /^(kg\.?|kilograms?|ק״ג|קילו)$/i },
  { he: "מ״ל", en: "ml", rx: /^(ml\.?|milliliters?|מ״ל)$/i },
  { he: "ליטר", en: "L", rx: /^(l\.?|liters?|litres?|ליטר)$/i },
  { he: "שיניים", en: "cloves", rx: /^(cloves?|שן|שיניים)$/i },
  { he: "גבעולים", en: "stalks", rx: /^(stalks?|sprigs?|גבעול|גבעולים)$/i },
  { he: "קורט", en: "pinch", rx: /^(pinch|dash|קורט)$/i },
  { he: "פרוסות", en: "slices", rx: /^(slices?|פרוסה|פרוסות)$/i },
  { he: "פחית", en: "can", rx: /^(cans?|tins?|פחית|פחיות)$/i },
  { he: "צרור", en: "bunch", rx: /^(bunch|bunches|צרור)$/i },
  { he: "יחידה", en: "unit", rx: /^(units?|pieces?|pcs\.?|whole|יחידה|יחידות)$/i },
  { he: "לפי הטעם", en: "to taste", rx: /^(to taste|as needed|לפי הטעם)$/i }
];

function translateCulinaryUnit(unit = "", targetLang = "he") {
  const clean = String(unit || "").trim();
  if (!clean) return "";
  for (const row of CULINARY_UNITS_MAP) {
    if (row.rx.test(clean)) return targetLang === "en" ? row.en : row.he;
  }
  return clean;
}

function needsTranslationTo(text = "", targetLang = "he") {
  const s = String(text || "").trim();
  if (s.length < 2) return false;
  const heCount = (s.match(/[\u0590-\u05FF]/g) || []).length;
  const enCount = (s.match(/[A-Za-z]/g) || []).length;
  if (targetLang === "he") {
    return enCount >= 2 && (heCount === 0 || enCount > heCount * 0.35);
  }
  return heCount >= 2 && (enCount === 0 || heCount > enCount * 0.35);
}

function stripHebrewNiqqud(str = "") {
  return String(str || "").replace(/[\u0591-\u05C7]/g, "").replace(/\s{2,}/g, " ").trim();
}

function fixCommonCulinaryHebrew(text = "") {
  return stripHebrewNiqqud(text)
    .replace(/מטיגון אוויר|מטגן אוויר/g, "באייר-פרייר")
    .replace(/ספרדית\b/g, "ספרדי")
    .replace(/איטלקית\b/g, "איטלקי")
    .replace(/צרפתית\b/g, "צרפתי")
    .replace(/יוונית\b/g, "יווני")
    .replace(/יפנית\b/g, "יפני")
    .replace(/סינית\b/g, "סיני")
    .replace(/הודית\b/g, "הודי")
    .replace(/מקסיקנית\b/g, "מקסיקני");
}

async function translateTextSmart(text, targetLang = state.settings.lang) {
  const s = String(text || "").trim();
  if (!s) return "";
  if (!needsTranslationTo(s, targetLang)) return targetLang === "he" ? stripHebrewNiqqud(s) : s;
  const cacheKey = `v2::${targetLang}::${s.slice(0, 140)}::${s.length}`;
  if (transCache[cacheKey]) return transCache[cacheKey];

  try {
    const res = await fetchWithTimeout(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(s.slice(0, 1800))}`, {}, 5500);
    const data = await res.json();
    let out = Array.isArray(data?.[0]) ? data[0].map(x => x?.[0] || "").join("").trim() : "";
    if (out) {
      if (targetLang === "he") out = fixCommonCulinaryHebrew(out);
      transCache[cacheKey] = out;
      scheduleTransCacheSave();
      return out;
    }
  } catch {}
  return s;
}

// תרגום קולינרי חכם ומרוכז לכרטיסים באמצעות AI (מונע תרגומים מילוליים שגויים וניקוד)
async function translateCardsBatchSmart(cards, targetLang = state.settings.lang) {
  if (!cards?.length) return;
  const toTranslate = [];

  for (const c of cards) {
    if (!c._origCard) c._origCard = { title: c.originalTitle || c.title, description: c.description || "", area: c.area || "" };
    if (!c.originalTitle && /[A-Za-z]{2,}/.test(c._origCard.title) && !/[\u0590-\u05FF]/.test(c._origCard.title)) {
      c.originalTitle = c._origCard.title;
    }
    const cacheKey = `v2_card::${c.id}::${targetLang}`;
    if (transCache[cacheKey]) {
      try {
        const hit = JSON.parse(transCache[cacheKey]);
        c.title = hit.title || c.title;
        c.description = hit.description || c.description;
        if (Array.isArray(hit.ingNames) && c.ingredients?.length) {
          hit.ingNames.forEach((nm, idx) => { if (nm && c.ingredients[idx]) c.ingredients[idx].name = nm; });
        }
        continue;
      } catch {}
    }
    const ingSample = (c.ingredients || []).slice(0, 4).map(i => i.name).join(" ");
    if (needsTranslationTo(c._origCard.title, targetLang) || needsTranslationTo(c._origCard.description, targetLang) || needsTranslationTo(ingSample, targetLang)) {
      toTranslate.push(c);
    } else {
      c.title = targetLang === "he" ? stripHebrewNiqqud(c._origCard.title) : c._origCard.title;
      c.description = targetLang === "he" ? stripHebrewNiqqud(c._origCard.description) : c._origCard.description;
    }
  }

  if (!toTranslate.length) return;

  // 1) תרגום קולינרי איכותי בבקשה אחת דרך AI (אם מוגדר מפתח)
  if (state.settings.aiTranslate !== false && hasAnyAiKey()) {
    try {
      const langDesc = targetLang === "en"
        ? "natural culinary English"
        : "natural, appetizing Israeli culinary Hebrew WITHOUT any niqqud (ללא ניקוד בכלל!). Translate dish names idiomatically like an Israeli chef (e.g. 'Air Fryer Patatas Bravas' -> 'פטאטאס בראבס באייר-פרייר', NOT literal word-by-word nonsense)";
      const payload = toTranslate.map(c => ({
        id: c.id,
        title: c._origCard.title,
        description: c._origCard.description,
        ingNames: (c.ingredients || []).slice(0, 4).map(i => i.name || "")
      }));
      const sys = `Translate these recipe cards accurately into ${langDesc}. Return ONLY valid JSON: {"items":[{"id":"","title":"","description":"","ingNames":[""]}]}`;
      const { text } = await runAI(sys, JSON.stringify(payload));
      const parsed = extractJson(text);
      const map = new Map((parsed.items || []).map(x => [x.id, x]));

      for (const c of toTranslate) {
        const tr = map.get(c.id);
        if (!tr) continue;
        c.title = targetLang === "he" ? stripHebrewNiqqud(tr.title || c.title) : (tr.title || c.title);
        c.description = targetLang === "he" ? stripHebrewNiqqud(tr.description || c.description) : (tr.description || c.description);
        if (Array.isArray(tr.ingNames) && c.ingredients?.length) {
          tr.ingNames.forEach((nm, idx) => {
            if (nm && c.ingredients[idx]) c.ingredients[idx].name = targetLang === "he" ? stripHebrewNiqqud(nm) : nm;
          });
        }
        transCache[`v2_card::${c.id}::${targetLang}`] = JSON.stringify({
          title: c.title, description: c.description, ingNames: (c.ingredients || []).slice(0, 4).map(i => i.name)
        });
      }
      saveLocal(KEYS.TRANS, transCache);
      return;
    } catch (err) {
      console.warn("AI batch card translation fallback:", err);
    }
  }

  // 2) גיבוי מהיר בבקשה מרוכזת אחת (מונע חסימת 429 והאטה)
  const sep = "\n§§§\n";
  const chunks = [];
  let curTexts = [], curLen = 0;
  const flatItems = [];
  toTranslate.forEach(c => {
    flatItems.push({ c, field: "title", text: c._origCard.title });
    if (c._origCard.description) flatItems.push({ c, field: "description", text: c._origCard.description });
    (c.ingredients || []).slice(0, 4).forEach((ing, idx) => {
      if (ing?.name) flatItems.push({ c, field: "ing", idx, text: ing.name });
    });
  });

  flatItems.forEach(item => {
    if (!needsTranslationTo(item.text, targetLang)) return;
    if (curLen + item.text.length > 1300 && curTexts.length) {
      chunks.push(curTexts); curTexts = []; curLen = 0;
    }
    curTexts.push(item); curLen += item.text.length + 6;
  });
  if (curTexts.length) chunks.push(curTexts);

  await Promise.all(chunks.map(async (group) => {
    const joined = group.map(g => g.text.replace(/\s+/g, " ").trim()).join(sep);
    try {
      const res = await fetchWithTimeout(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(joined)}`, {}, 6000);
      const data = await res.json();
      const fullOut = Array.isArray(data?.[0]) ? data[0].map(x => x?.[0] || "").join("") : "";
      const parts = fullOut.split(/\s*§§§\s*/);
      if (parts.length === group.length) {
        group.forEach((item, i) => {
          const val = targetLang === "he" ? fixCommonCulinaryHebrew(parts[i]) : parts[i].trim();
          if (!val) return;
          if (item.field === "title") item.c.title = val;
          else if (item.field === "description") item.c.description = val;
          else if (item.field === "ing" && item.c.ingredients?.[item.idx]) item.c.ingredients[item.idx].name = val;
        });
        return;
      }
    } catch {}
    await Promise.all(group.map(async (item) => {
      const val = await translateTextSmart(item.text, targetLang);
      if (item.field === "title") item.c.title = val;
      else if (item.field === "description") item.c.description = val;
      else if (item.field === "ing" && item.c.ingredients?.[item.idx]) item.c.ingredients[item.idx].name = val;
    }));
  }));

  toTranslate.forEach(c => {
    if (!needsTranslationTo(c.title, targetLang)) {
      transCache[`v2_card::${c.id}::${targetLang}`] = JSON.stringify({
        title: c.title, description: c.description, ingNames: (c.ingredients || []).slice(0, 4).map(i => i.name)
      });
    }
  });
  scheduleTransCacheSave();
}

function hasAnyAiKey() {
  return Boolean(state.settings.geminiKey || state.settings.groqKey || state.settings.openrouterKey);
}

async function translateRecipeWithAI(baseRecipe, targetLang) {
  const langFull = targetLang === "en" ? "natural, chef-grade English" : "natural, idiomatic Israeli culinary Hebrew (עברית קולינרית טבעית ומדויקת)";
  const sys = `You are a professional culinary translator. Translate the entire recipe accurately into ${langFull}.
Rules:
1. Keep numeric "amount" values exact (or convert obscure imperial oz/lb into practical grams if translating to Hebrew).
2. Localize "unit" to standard culinary units in the target language (e.g. tbsp/tsp/cup/g/ml in English; כף/כפית/כוס/גרם/מ״ל/שיניים in Hebrew).
3. Keep all step order, cooking times, temperatures, and tips crystal clear and accurate.
4. Return ONLY valid JSON with exact schema:
{"title":"","description":"","area":"","prepAhead":[""],"ingredients":[{"amount":0,"unit":"","name":""}],"steps":[""],"tips":""}`;

  const payload = {
    title: baseRecipe.title || "",
    description: baseRecipe.description || "",
    area: baseRecipe.area || "",
    prepAhead: baseRecipe.prepAhead || [],
    ingredients: (baseRecipe.ingredients || []).map(i => ({ amount: i.amount || 0, unit: i.unit || "", name: i.name || "" })),
    steps: (baseRecipe.steps || []).map(s => s.text || ""),
    tips: baseRecipe.tips || ""
  };
  const { text, engine } = await runAI(sys, JSON.stringify(payload));
  const parsed = extractJson(text);

  const cleanOut = (v) => targetLang === "he" ? stripHebrewNiqqud(v) : String(v || "").trim();
  return {
    ...baseRecipe,
    originalTitle: baseRecipe.originalTitle || (/[A-Za-z]{2,}/.test(baseRecipe.title || "") && !/[\u0590-\u05FF]/.test(baseRecipe.title || "") ? baseRecipe.title : ""),
    title: cleanOut(parsed.title || baseRecipe.title),
    description: cleanOut(parsed.description || baseRecipe.description),
    area: baseRecipe.area || cleanOut(parsed.area || ""),
    prepAhead: Array.isArray(parsed.prepAhead) && parsed.prepAhead.length ? parsed.prepAhead.map(cleanOut) : baseRecipe.prepAhead,
    ingredients: Array.isArray(parsed.ingredients) && parsed.ingredients.length
      ? parsed.ingredients.map((ing, idx) => ({
          amount: parseFractionValue(ing.amount ?? baseRecipe.ingredients?.[idx]?.amount ?? 0),
          unit: translateCulinaryUnit(cleanOut(ing.unit || ""), targetLang),
          name: cleanOut(ing.name || baseRecipe.ingredients?.[idx]?.name || "")
        }))
      : baseRecipe.ingredients,
    steps: Array.isArray(parsed.steps) && parsed.steps.length
      ? parsed.steps.map((txt, idx) => ({
          ...(baseRecipe.steps?.[idx] || {}),
          text: cleanOut(typeof txt === "string" ? txt : (txt?.text || baseRecipe.steps?.[idx]?.text || ""))
        }))
      : baseRecipe.steps,
    tips: cleanOut(parsed.tips ?? baseRecipe.tips),
    _translatedLang: targetLang,
    _translatedBy: engine
  };
}

function parseMealDbRecipe(m) {
  const isHe = state.settings.lang !== "en";
  const ingredients = [];
  for (let i = 1; i <= 20; i++) {
    const ingName = (m[`strIngredient${i}`] || "").trim();
    const measure = (m[`strMeasure${i}`] || "").trim();
    if (!ingName) continue;
    const match = measure.match(/^([\d\s\/.,½¼¾⅓⅔⅛]+)\s*(.*)$/);
    const amount = match ? parseFractionValue(match[1]) : 0;
    const unit = match ? (match[2] || "").trim() : measure;
    ingredients.push({ amount, unit, name: ingName });
  }
  const rawSteps = String(m.strInstructions || "")
    .split(/\r?\n+/)
    .map(s => s.replace(/^(STEP\s*\d+|^\d+[\.\)])\s*/i, "").trim())
    .filter(s => s.length > 8);

  return {
    id: `mdb_${m.idMeal}`,
    source: "themealdb",
    category: m.strCategory || "Beef",
    area: m.strArea || "International",
    title: m.strMeal || "Recipe",
    originalTitle: m.strMeal || "",
    description: isHe
      ? `Classic ${m.strArea || ""} ${m.strCategory || ""} recipe`
      : `Classic ${m.strArea || ""} ${m.strCategory || ""} recipe`,
    image: m.strMealThumb || "",
    servings: 4,
    prepTime: 15,
    cookTime: 30,
    calories: 450,
    videoUrl: m.strYoutube || "",
    prepAhead: ["Prepare and measure all ingredients before heating the stove."],
    ingredients,
    steps: rawSteps.length ? rawSteps.map(t => ({ text: t, videoUrl: "" })) : [{ text: m.strInstructions || "", videoUrl: "" }],
    tips: m.strSource ? `Source: ${m.strSource}` : "",
    _sourceLang: "en"
  };
}

function renderStageLoaderHtml(title, sub = "") {
  return `<div class="stage-loader-box" style="grid-column:1/-1;"><div class="spinner"></div><div class="stage-loader-title">${esc(title)}</div>${sub ? `<div class="stage-loader-sub">${esc(sub)}</div>` : ""}</div>`;
}

async function fetchGlobalRecipes({ query = "", category = "all", area = "" } = {}) {
  state.discoverAbortCtrl?.abort();
  const ctrl = new AbortController();
  state.discoverAbortCtrl = ctrl;
  const reqSeq = ++state.discoverReqSeq;
  const lang = state.settings.lang;
  const isHe = lang !== "en";
  const statusEl = document.getElementById("discoverStatus");
  const grid = document.getElementById("discoverGrid");

  const setStage = (title, sub = "") => {
    if (reqSeq !== state.discoverReqSeq) return;
    if (statusEl) statusEl.textContent = title;
    if (grid) grid.innerHTML = renderStageLoaderHtml(title, sub);
  };

  setBusy(true);
  setStage(isHe ? "🔍 שולף מתכונים בזמן אמת..." : "🔍 Fetching recipes in real time...", isHe ? "התוכן יוצג רק לאחר סינון ותרגום מלאים ומדויקים" : "Recipes will appear once fully filtered and translated");

  try {
    let results = [];
    const qEn = query ? await translateTextSmart(query, "en") : "";
    const qHe = query ? await translateTextSmart(query, "he") : "";
    if (reqSeq !== state.discoverReqSeq) return;

    const localHits = getActiveStarterRecipes().filter(r => {
      const catOk = category === "all" || r.category === category;
      const hay = (r.title + " " + r.description + " " + (r.ingredients || []).map(i => i.name).join(" ")).toLowerCase();
      const qOk = !query || hay.includes(query.toLowerCase()) || (qHe && hay.includes(qHe.toLowerCase()));
      return catOk && qOk && !area;
    }).map(r => ({ ...JSON.parse(JSON.stringify(r)), _sourceLang: "he" }));
    results.push(...localHits);

    const fJson = (url) => fetchWithTimeout(url, { signal: ctrl.signal }, 6500).then(r => r.json()).catch(() => ({}));
    let meals = [];
    if (qEn) {
      const [byName, byIng] = await Promise.all([
        fJson(`https://www.themealdb.com/api/json/v1/1/search.php?s=${encodeURIComponent(qEn)}`),
        fJson(`https://www.themealdb.com/api/json/v1/1/filter.php?i=${encodeURIComponent(qEn)}`)
      ]);
      meals = [...(byName.meals || [])];
      const existingIds = new Set(meals.map(x => x.idMeal));
      (byIng.meals || []).slice(0, 8).forEach(x => { if (!existingIds.has(x.idMeal)) meals.push(x); });
    } else if (area) {
      meals = ((await fJson(`https://www.themealdb.com/api/json/v1/1/filter.php?a=${encodeURIComponent(area)}`)).meals || []).slice(0, 16);
    } else if (category !== "all" && category !== "Soup") {
      meals = ((await fJson(`https://www.themealdb.com/api/json/v1/1/filter.php?c=${encodeURIComponent(category)}`)).meals || []).slice(0, 16);
    } else {
      meals = ((await fJson(`https://www.themealdb.com/api/json/v1/1/search.php?${category === "Soup" ? "s=soup" : "f=c"}`)).meals || []).slice(0, 14);
    }
    if (reqSeq !== state.discoverReqSeq) return;

    const filterActive = hasActiveDietaryFilters();
    const stubsToLookup = filterActive ? meals.filter(m => !m.strInstructions).slice(0, 14) : [];
    const lookedUpMap = new Map();
    if (stubsToLookup.length) {
      setStage(isHe ? "🛡️ בודק רכיבים מול הגדרות הכשרות והאלרגיות..." : "🛡️ Verifying ingredients against dietary filters...");
      const fullMeals = await Promise.all(stubsToLookup.map(m =>
        fJson(`https://www.themealdb.com/api/json/v1/1/lookup.php?i=${encodeURIComponent(m.idMeal)}`).then(j => j.meals?.[0] || null)
      ));
      fullMeals.filter(Boolean).forEach(fm => lookedUpMap.set(fm.idMeal, fm));
    }

    for (const m of meals) {
      const fullM = m.strInstructions ? m : lookedUpMap.get(m.idMeal);
      if (fullM) {
        results.push(parseMealDbRecipe(fullM));
      } else if (!filterActive) {
        results.push({
          id: `mdb_${m.idMeal}`, idMeal: m.idMeal, source: "themealdb_stub",
          category: category !== "all" ? category : "Beef", area: area || "International",
          title: m.strMeal, originalTitle: m.strMeal,
          description: lang === "en" ? "Click to open full recipe + verified video" : "לחץ לפתיחת המתכון המלא עם תרגום מדויק ואימות סרטון",
          image: m.strMealThumb, servings: 4, prepTime: 15, cookTime: 30, calories: 420,
          ingredients: [], steps: [], prepAhead: [], needsFetchFull: true, _sourceLang: "en"
        });
      }
    }

    if (state.settings.spoonacularKey && (qEn || category !== "all")) {
      const intolerances = (state.settings.allergies || []).map(k => ALLERGY_DEFS[k]?.spoonacular).filter(Boolean);
      const excludeList = [];
      if (state.settings.kosherMode && state.settings.kosherMode !== "none") {
        intolerances.push("shellfish");
        excludeList.push("pork", "bacon", "ham", "prosciutto", "pancetta", "pepperoni", "chorizo", "lard", "shrimp", "prawns", "crab", "lobster", "clams", "mussels", "oysters", "scallops", "squid", "calamari", "octopus", "eel", "catfish", "monkfish", "swordfish", "oyster sauce", "gelatin", "rabbit");
        if (state.settings.kosherMode === "kosher_parve" || state.settings.kosherMode === "kosher_meat") intolerances.push("dairy");
        if (state.settings.kosherMode === "kosher_parve" || state.settings.kosherMode === "kosher_dairy") excludeList.push("beef", "chicken", "lamb", "turkey", "duck", "veal");
      }
      if (state.customExclusionsEn?.length) excludeList.push(...state.customExclusionsEn);
      const extraSp = [
        intolerances.length ? `&intolerances=${encodeURIComponent([...new Set(intolerances)].join(","))}` : "",
        excludeList.length ? `&excludeIngredients=${encodeURIComponent([...new Set(excludeList)].join(","))}` : ""
      ].join("");
      const spRes = await fJson(`https://api.spoonacular.com/recipes/complexSearch?apiKey=${encodeURIComponent(state.settings.spoonacularKey)}&query=${encodeURIComponent(qEn || category)}${extraSp}&addRecipeInformation=true&fillIngredients=true&number=8`);
      (spRes.results || []).forEach(r => {
        results.push({
          id: `sp_${r.id}`, source: "spoonacular", category: category !== "all" ? category : "Beef",
          area: (r.cuisines || [])[0] || "International", title: r.title, originalTitle: r.title,
          description: String(r.summary || "").replace(/<[^>]+>/g, "").slice(0, 160),
          image: r.image || "", servings: r.servings || 4,
          prepTime: r.preparationMinutes > 0 ? r.preparationMinutes : 15,
          cookTime: r.readyInMinutes || 30, calories: 450, videoUrl: "",
          prepAhead: ["Prepare all ingredients in order before cooking."],
          ingredients: (r.extendedIngredients || []).map(i => ({ amount: i.amount || 0, unit: i.unit || "", name: i.name || i.original })),
          steps: (r.analyzedInstructions?.[0]?.steps || []).map(s => ({ text: s.step, videoUrl: "" })),
          tips: "", _sourceLang: "en"
        });
      });
    }

    if (filterActive) results = results.filter(isRecipeAllowedByDietary);
    if (reqSeq !== state.discoverReqSeq) return;

    // ממתין לסיום התרגום המלא לפני הצגה כדי לא להציג תוכן חלקי או לא מתורגם
    if (results.some(c => needsTranslationTo(c.title, lang) || needsTranslationTo(c.description, lang))) {
      setStage(isHe ? `🌐 מתרגם ${results.length} מתכונים במדויק לעברית...` : `🌐 Translating ${results.length} recipes accurately...`, isHe ? "ממתין להשלמת התרגום המלא לפני הצגת הכרטיסים" : "Waiting for complete translation before display");
      await translateCardsBatchSmart(results, lang);
    }
    if (reqSeq !== state.discoverReqSeq) return;
    if (filterActive) results = results.filter(isRecipeAllowedByDietary);

    state.discoverList = results;
    renderDiscoverGrid();
    if (statusEl) {
      statusEl.textContent = filterActive
        ? `${t("showingCount", results.length)} • 🛡️ ${lang === "en" ? "Dietary filter active" : "מסונן לפי כשרות/אלרגיות"}`
        : t("showingCount", results.length);
    }
  } finally {
    if (reqSeq === state.discoverReqSeq) setBusy(false);
  }
}

async function ensureFullRecipeLoaded(recipe, { forceAi = false, onProgress = null } = {}) {
  const targetLang = state.settings.lang;
  const isHe = targetLang !== "en";
  let r = JSON.parse(JSON.stringify(recipe));

  if (r.needsFetchFull && r.idMeal) {
    onProgress?.(isHe ? "📥 טוען את מלוא הרכיבים והשלבים..." : "📥 Loading full ingredients & steps...");
    setBusy(true);
    try {
      const data = await fetchWithTimeout(`https://www.themealdb.com/api/json/v1/1/lookup.php?i=${encodeURIComponent(r.idMeal)}`, {}, 6500).then(x => x.json());
      if (data?.meals?.[0]) r = parseMealDbRecipe(data.meals[0]);
    } finally { setBusy(false); }
  }

  const baseSource = r._orig ? { ...r, ...r._orig } : {
    title: r._origCard?.title || r.originalTitle || r.title,
    description: r._origCard?.description || r.description,
    area: r._origCard?.area || r.area,
    prepAhead: r.prepAhead || [],
    ingredients: r.ingredients || [],
    steps: r.steps || [],
    tips: r.tips || ""
  };
  r._orig = JSON.parse(JSON.stringify({
    title: baseSource.title, description: baseSource.description, area: baseSource.area,
    prepAhead: baseSource.prepAhead, ingredients: baseSource.ingredients, steps: baseSource.steps, tips: baseSource.tips
  }));

  const prepSample = (baseSource.prepAhead || []).join(" ");
  const ingsSample = (baseSource.ingredients || []).map(i => `${i.unit || ""} ${i.name || ""}`).join(" ");
  const stepsSample = (baseSource.steps || []).map(s => s.text || "").join(" ");
  const mustTranslate = forceAi ||
    needsTranslationTo(baseSource.title, targetLang) ||
    needsTranslationTo(baseSource.description, targetLang) ||
    needsTranslationTo(baseSource.area, targetLang) ||
    needsTranslationTo(prepSample, targetLang) ||
    needsTranslationTo(ingsSample, targetLang) ||
    needsTranslationTo(stepsSample, targetLang) ||
    needsTranslationTo(baseSource.tips, targetLang);

  if (!mustTranslate) {
    return {
      ...r, ...r._orig,
      ingredients: (r._orig.ingredients || []).map(i => ({ ...i, unit: translateCulinaryUnit(i.unit, targetLang) })),
      _translatedLang: targetLang
    };
  }

  const fullCacheKey = `RECIPE_FULL::${r.id}::${targetLang}`;
  if (!forceAi && transCache[fullCacheKey]) {
    try {
      const cached = JSON.parse(transCache[fullCacheKey]);
      return { ...r, ...cached, _orig: r._orig, _translatedLang: targetLang };
    } catch {}
  }

  setBusy(true);
  try {
    if ((state.settings.aiTranslate !== false && hasAnyAiKey()) || forceAi) {
      onProgress?.(isHe ? "🌐 מתרגם את המתכון במדויק לעברית (תרגום קולינרי חכם)..." : "🌐 Translating recipe accurately with culinary AI...");
      try {
        const aiTranslated = await translateRecipeWithAI({ ...r, ...r._orig }, targetLang);
        transCache[fullCacheKey] = JSON.stringify({
          title: aiTranslated.title, description: aiTranslated.description, area: aiTranslated.area,
          prepAhead: aiTranslated.prepAhead, ingredients: aiTranslated.ingredients,
          steps: aiTranslated.steps, tips: aiTranslated.tips, _translatedBy: aiTranslated._translatedBy
        });
        scheduleTransCacheSave();
        return { ...aiTranslated, _orig: r._orig };
      } catch (err) {
        console.warn("AI culinary translation fallback:", err);
      }
    }

    onProgress?.(isHe ? "🌐 מתרגם רכיבים, יחידות מידה ושלבי הכנה לעברית..." : "🌐 Translating ingredients, units & cooking steps...");
    const src = r._orig;
    const translateListBatched = async (arr = []) => {
      if (!arr.length) return [];
      const joined = arr.map(x => String(x || "").replace(/\s+/g, " ").trim()).join("\n§§§\n");
      if (joined.length <= 1500) {
        try {
          const res = await fetchWithTimeout(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(joined)}`, {}, 6000);
          const data = await res.json();
          const full = Array.isArray(data?.[0]) ? data[0].map(x => x?.[0] || "").join("") : "";
          const parts = full.split(/\s*§§§\s*/);
          if (parts.length === arr.length) return parts.map(p => targetLang === "he" ? fixCommonCulinaryHebrew(p) : p.trim());
        } catch {}
      }
      return Promise.all(arr.map(x => translateTextSmart(x, targetLang)));
    };

    const mappedUnits = (src.ingredients || []).map(i => translateCulinaryUnit(i.unit, targetLang));
    const [trHeader, trPrep, trIngNames, trUnits, trStepsTxt] = await Promise.all([
      translateListBatched([src.title, src.description, src.area, src.tips]),
      translateListBatched(src.prepAhead || []),
      translateListBatched((src.ingredients || []).map(i => i.name || "")),
      translateListBatched(mappedUnits),
      translateListBatched((src.steps || []).map(st => st.text || ""))
    ]);

    const [trTitle, trDesc, trArea, trTips] = trHeader;
    const trIngs = (src.ingredients || []).map((i, idx) => ({
      ...i,
      unit: needsTranslationTo(mappedUnits[idx], targetLang) ? (trUnits[idx] || mappedUnits[idx]) : mappedUnits[idx],
      name: trIngNames[idx] || i.name
    }));
    const trSteps = (src.steps || []).map((st, idx) => ({ ...st, text: trStepsTxt[idx] || st.text }));

    const out = {
      ...r, title: trTitle || src.title, description: trDesc || src.description, area: trArea || src.area,
      prepAhead: trPrep, ingredients: trIngs, steps: trSteps, tips: trTips || src.tips,
      _orig: r._orig, _translatedLang: targetLang, _translatedBy: "Smart Translate"
    };
    if (!needsTranslationTo(out.title, targetLang)) {
      transCache[fullCacheKey] = JSON.stringify({
        title: out.title, description: out.description, area: out.area,
        prepAhead: out.prepAhead, ingredients: out.ingredients, steps: out.steps, tips: out.tips, _translatedBy: "Smart Translate"
      });
      scheduleTransCacheSave();
    }
    return out;
  } finally {
    setBusy(false);
  }
}
// =========================================================================
// 🤖 מנוע AI מאוחד (Gemini + Groq + OpenRouter + חינמי)
// =========================================================================
async function runAI(systemPrompt, userPrompt, { imageBase64 = null, useWebSearch = false } = {}) {
  const s = state.settings;
  const callGemini = async () => {
    for (const model of ["gemini-2.5-flash", "gemini-2.0-flash"]) {
      const modes = (useWebSearch && !imageBase64) ? [true, false] : [false];
      for (const withSearch of modes) {
        const parts = [{ text: `${systemPrompt}\n\n${userPrompt}` }];
        if (imageBase64) {
          const b64 = imageBase64.includes(",") ? imageBase64.split(",")[1] : imageBase64;
          parts.push({ inline_data: { mime_type: "image/jpeg", data: b64 } });
        }
        const body = { contents: [{ parts }], generationConfig: { temperature: 0.3 } };
        if (withSearch) body.tools = [{ google_search: {} }];
        const res = await fetchWithTimeout(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(s.geminiKey)}`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body)
        }, 14000);
        const json = await res.json().catch(() => ({}));
        if (res.ok) {
          const txt = json?.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("").trim();
          if (txt) return { text: txt, engine: `Gemini ${model}${withSearch ? " + חיפוש חי" : ""}` };
        }
      }
    }
    throw new Error("Gemini API error");
  };
  const callCompat = async (url, key, model) => {
    const res = await fetchWithTimeout(url, {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({ model, temperature: 0.3, messages: [{ role: "system", content: systemPrompt }, { role: "user", content: userPrompt }] })
    }, 12000);
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(j?.error?.message || `HTTP ${res.status}`);
    return j?.choices?.[0]?.message?.content?.trim();
  };
  const callFree = async () => {
    const res = await fetchWithTimeout("https://text.pollinations.ai/", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: "openai", private: true, messages: [{ role: "system", content: systemPrompt }, { role: "user", content: userPrompt }] })
    }, 11000);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return { text: (await res.text()).trim(), engine: "AI חינמי" };
  };

  if (imageBase64) {
    if (!s.geminiKey) throw new Error("לסריקת תמונה נדרש מפתח Google Gemini חינמי במסך 'חשבון'.");
    return await callGemini();
  }
  const chain = [
    s.geminiKey ? callGemini : null,
    s.groqKey ? async () => ({ text: await callCompat("https://api.groq.com/openai/v1/chat/completions", s.groqKey, "llama-3.3-70b-versatile"), engine: "Groq" }) : null,
    s.openrouterKey ? async () => ({ text: await callCompat("https://openrouter.ai/api/v1/chat/completions", s.openrouterKey, "openrouter/free"), engine: "OpenRouter" }) : null,
    callFree
  ].filter(Boolean);

  let lastErr = "AI Error";
  for (const fn of chain) {
    try { return await fn(); } catch (e) { lastErr = e.message; }
  }
  throw new Error(lastErr);
}

function extractJson(raw) {
  const clean = String(raw || "").replace(/```json|```/gi, "").trim();
  const s = clean.indexOf("{"), e = clean.lastIndexOf("}");
  if (s === -1 || e === -1) throw new Error("פורמט AI לא תקין");
  return JSON.parse(clean.slice(s, e + 1));
}

function getRecipeJsonSchema(lang = state.settings.lang) {
  if (lang === "en") {
    return `Return ONLY valid JSON (no markdown or extra text) in natural, professional culinary English:
{
  "title": "Clear appetizing recipe title",
  "category": "Seafood|Chicken|Beef|Pasta|Soup|Vegetarian|Breakfast|Dessert",
  "area": "Cuisine style",
  "description": "Short appetizing summary",
  "servings": 4,
  "prepTime": 15,
  "cookTime": 25,
  "calories": 420,
  "prepAhead": ["Prep step 1 (chopping/soaking/preheating)", "Prep step 2"],
  "ingredients": [{"amount": 2, "unit": "tbsp", "name": "olive oil"}],
  "steps": [{"text": "Detailed instruction with times & temperatures", "videoSearchHint": "Short cooking technique query if needed"}],
  "tips": "Chef tip for guaranteed success"
}`;
  }
  return `החזר JSON תקין בלבד (ללא טקסט מסביב) בעברית קולינרית טבעית, מקצועית ומדויקת ללא ניקוד במבנה:
{
  "title": "שם מתכון ברור ומגרה בעברית",
  "originalTitle": "Exact natural English dish name",
  "category": "Seafood|Chicken|Beef|Pasta|Soup|Vegetarian|Breakfast|Dessert",
  "area": "סגנון מטבח",
  "description": "תיאור קצר של המנה",
  "servings": 4,
  "prepTime": 15,
  "cookTime": 25,
  "calories": 420,
  "prepAhead": ["הכנה מראש 1 (קיצוץ/השריה/חימום תנור)", "הכנה מראש 2"],
  "ingredients": [{"amount": 2, "unit": "כפות", "name": "שמן זית"}],
  "steps": [{"text": "הוראה מפורטת עם זמנים וטמפרטורות", "videoSearchHint": "מונח קצר לחיפוש הדגמת טכניקה"}],
  "tips": "טיפ שף להצלחה מובטחת"
}`;
}

async function handleAiChefSubmit(e) {
  e?.preventDefault();
  const isHe = state.settings.lang !== "en";
  const promptText = document.getElementById("aiChefInput").value.trim();
  if (!promptText) return showToast(isHe ? "כתוב מה מתחשק לך או מה יש במקרר" : "Describe what you want to cook or what's in your fridge");
  const people = Number(document.getElementById("aiChefPeople").value || 2);
  const diet = document.getElementById("aiChefDiet").value;
  const statusEl = document.getElementById("aiChefStatus");
  const outEl = document.getElementById("aiChefResults");

  setBusy(true);
  statusEl.textContent = isHe ? "👨‍🍳 שף ה-AI בונה ומתאים לך מתכון מדויק..." : "👨‍🍳 AI Chef is crafting your custom recipe...";
  try {
    const dietaryRules = buildDietaryAiRulesText();
    const sys = isHe
      ? `אתה שף קולינרי מקצועי. התאם מתכון מושלם ומדויק לבקשת המשתמש, כולל כמויות מספריות מדויקות, הכנות מראש, שלבים ברורים וזמנים.${dietaryRules}\n${getRecipeJsonSchema("he")}`
      : `You are a professional culinary chef. Craft an exact, delicious recipe tailored to the user's request with scalable numeric amounts, prep-ahead steps, clear instructions, and timings.${dietaryRules}\n${getRecipeJsonSchema("en")}`;
    const usr = `Request: ${promptText}\nServings/People: ${people}\nDietary preference: ${diet || "None"}${dietaryRules}`;
    const { text, engine } = await runAI(sys, usr);
    const data = extractJson(text);
    const rec = {
      ...data,
      id: `ai_${Date.now()}`,
      source: "ai",
      _sourceLang: state.settings.lang,
      image: "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=900&q=80",
      videoUrl: "",
      steps: (data.steps || []).map(st => typeof st === "string" ? { text: st, videoUrl: "" } : { text: st.text || "", videoUrl: "", videoSearchHint: st.videoSearchHint || "" })
    };
    statusEl.textContent = isHe
      ? `✅ מתכון הותאם ונבנה בהצלחה (${engine})!`
      : `✅ Custom recipe created (${engine})!`;
    outEl.innerHTML = renderRecipeCardHtml(rec);
    bindCardButtons(outEl, [rec]);
    openRecipeModal(rec);
  } catch (err) {
    statusEl.textContent = `❌ ${err.message}`;
  } finally { setBusy(false); }
}

async function handleAiStructureUpload() {
  const isHe = state.settings.lang !== "en";
  const rawText = document.getElementById("uploadRecipeTextInput").value.trim();
  if (!rawText && !state.pendingUploadImage) return showToast(isHe ? "העלה תמונה או הדבק טקסט של מתכון" : "Upload a photo or paste recipe text first");
  const statusEl = document.getElementById("uploadAiStatus");
  setBusy(true);
  statusEl.textContent = isHe ? "✨ ה-AI מנתח, מארגן ומשלים פרטים חסרים בצורה מקצועית..." : "✨ AI is organizing & completing missing details...";
  try {
    const sys = isHe
      ? `אתה עורך מתכונים מקצועי. קבל תמונה ו/או טקסט חופשי, תרגם וסדר הכל בצורה מקצועית בעברית, והשלם במדויק כל פרט חסר (כמויות מספריות, יחידות, הכנות מראש, זמנים, קלוריות וטיפים).\n${getRecipeJsonSchema("he")}`
      : `You are a professional recipe editor. Analyze the photo and/or text, translate and structure everything cleanly in English, and intelligently fill in any missing details (scalable numeric amounts, units, prep-ahead, timings, calories, tips).\n${getRecipeJsonSchema("en")}`;
    const usr = rawText ? `User input:\n${rawText}` : "Identify the dish or recipe from the image and produce a complete, structured recipe.";
    const { text, engine } = await runAI(sys, usr, { imageBase64: state.pendingUploadImage });
    const d = extractJson(text);
    populateEditorForm({
      id: `mine_${Date.now()}`,
      ...d,
      _sourceLang: state.settings.lang,
      image: state.pendingUploadImage || "https://images.unsplash.com/photo-1495521821757-a1efb6729352?auto=format&fit=crop&w=900&q=80"
    });
    statusEl.textContent = isHe
      ? `✅ המתכון סודר והושלם (${engine})! בדוק ושמור.`
      : `✅ Recipe structured & completed (${engine})! Review and save below.`;
  } catch (err) {
    statusEl.textContent = `❌ ${err.message}`;
  } finally { setBusy(false); }
}

function populateEditorForm(rec) {
  const form = document.getElementById("recipeEditorForm");
  form.classList.remove("hidden");
  document.getElementById("edRecipeId").value = rec.id || `mine_${Date.now()}`;
  document.getElementById("edTitle").value = rec.title || "";
  document.getElementById("edCategory").value = rec.category || "Beef";
  document.getElementById("edDesc").value = rec.description || "";
  document.getElementById("edServings").value = rec.servings || 4;
  document.getElementById("edPrepTime").value = rec.prepTime || 15;
  document.getElementById("edCookTime").value = rec.cookTime || 25;
  document.getElementById("edCalories").value = rec.calories || 400;
  document.getElementById("edVideoUrl").value = rec.videoUrl || "";
  document.getElementById("edPrepAhead").value = (rec.prepAhead || []).join("\n");
  document.getElementById("edIngredients").value = (rec.ingredients || []).map(i => `${i.amount || ""} | ${i.unit || ""} | ${i.name || ""}`).join("\n");
  document.getElementById("edSteps").value = (rec.steps || []).map(s => `${s.text || ""}${s.videoUrl ? " | " + s.videoUrl : ""}`).join("\n");
  document.getElementById("edTips").value = rec.tips || "";
  form.scrollIntoView({ behavior: "smooth" });
}

// =========================================================================
// 🎬 מנוע סרטונים מאומת 100% + נגן נקי ללא פרסומות (Ad-Free Direct + No-Cookie)
// =========================================================================
const NO_VIDEO_MSG = "לא נמצא סרטון מתאים למתכון זה";
const ADFREE_PIPED_APIS = ["https://pipedapi.kavin.rocks", "https://api.piped.private.coffee", "https://pipedapi.adminforge.de"];
const ADFREE_INVIDIOUS_APIS = ["https://inv.nadeko.net", "https://invidious.nerdvpn.de", "https://yewtu.be"];
const adFreeStreamMemCache = new Map();
const VIDEO_STOP_WORDS = new Set([
  "the","a","an","and","or","with","in","on","of","for","to","my","our","your","from","by","at","style",
  "recipe","recipes","how","make","making","cook","cooking","easy","best","quick","simple","homemade","classic",
  "traditional","authentic","delicious","perfect","amazing","ultimate","minute","minutes","mins","pot","one","pan",
  "dish","meal","food","video","tutorial","chef","kitchen","dinner","lunch","breakfast","healthy","fresh",
  "מתכון","למתכון","איך","להכין","הכנה","הכנת","קל","קלה","מהיר","מהירה","ביתי","ביתית","מושלם","מושלמת",
  "טעים","טעימה","בסיר","אחד","במחבת","עם","של","על","את","ב","ל","הכי","טוב","קלאסי","קלאסית","בבית"
]);
const VIDEO_REJECT_RX = /\b(top\s*\d+|compilation|mukbang|asmr|tasting|review|reaction|challenge|ranking|vs\.?|tiktoks|shorts compilation|tier list|grocery haul)\b|לקט|טעימות|אתגר|ביקורת|תגובה/i;

function isAdFreeVideoEnabled() {
  return state.settings.adFreeVideo !== false && state.cms?.videoAdBlockMode !== "nocookie";
}

function parseAnyVideoUrl(rawUrl = "") {
  const url = String(rawUrl || "").trim();
  if (!url) return null;

  const yt = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([A-Za-z0-9_-]{6,20})/);
  if (yt) return {
    platform: "YouTube", videoId: yt[1], embedType: "iframe", vertical: url.includes("/shorts/"),
    src: `https://www.youtube-nocookie.com/embed/${yt[1]}?rel=0&modestbranding=1&iv_load_policy=3&playsinline=1&cc_load_policy=0`,
    rawUrl: `https://www.youtube.com/watch?v=${yt[1]}`
  };
  const vm = url.match(/vimeo\.com\/(?:video\/)?(\d{5,15})/);
  if (vm) return { platform: "Vimeo", videoId: vm[1], embedType: "iframe", vertical: false, src: `https://player.vimeo.com/video/${vm[1]}?dnt=1&title=0&byline=0`, rawUrl: url };
  const dm = url.match(/(?:dailymotion\.com\/(?:video|embed\/video)\/|dai\.ly\/)([A-Za-z0-9]+)/);
  if (dm) return { platform: "Dailymotion", videoId: dm[1], embedType: "iframe", vertical: false, src: `https://geo.dailymotion.com/player.html?video=${dm[1]}&ui-start-screen-info=false&sharing-enable=false`, rawUrl: url };
  const tt = url.match(/tiktok\.com\/.*\/video\/(\d+)/);
  if (tt) return { platform: "TikTok", videoId: tt[1], embedType: "iframe", vertical: true, src: `https://www.tiktok.com/embed/v2/${tt[1]}`, rawUrl: url };
  const ig = url.match(/instagram\.com\/(reel|p|tv)\/([A-Za-z0-9_-]+)/);
  if (ig) return { platform: "Instagram", videoId: ig[2], embedType: "iframe", vertical: true, src: `https://www.instagram.com/${ig[1]}/${ig[2]}/embed`, rawUrl: url };
  if (/facebook\.com\/.*\/(videos|reel)|fb\.watch\//i.test(url)) return { platform: "Facebook", embedType: "iframe", vertical: url.includes("/reel"), src: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url)}&show_text=false`, rawUrl: url };
  const ar = url.match(/archive\.org\/(?:details|embed)\/([A-Za-z0-9._-]+)/);
  if (ar) return { platform: "Archive.org", videoId: ar[1], embedType: "iframe", vertical: false, src: `https://archive.org/embed/${ar[1]}`, rawUrl: url };
  if (/\/videos\/embed\//i.test(url)) return { platform: "PeerTube", embedType: "iframe", vertical: false, src: url, rawUrl: url };
  if (/\.(mp4|webm|ogg|mov)(\?|$)/i.test(url)) return { platform: "Video", embedType: "video", vertical: false, src: url, rawUrl: url };
  if (/^https?:\/\//i.test(url)) return { platform: "Web", embedType: "external", vertical: false, src: url, rawUrl: url };
  return null;
}

function extractCoreTokens(text = "") {
  const clean = stripHebrewNiqqud(String(text || "").toLowerCase()).replace(/[^a-z0-9\u0590-\u05FF\s]/g, " ");
  return [...new Set(clean.split(/\s+/).map(w => w.replace(/^[והבכלמש](?=[\u0590-\u05FF]{3,})/, "")).filter(w => w.length >= 2 && !VIDEO_STOP_WORDS.has(w)))];
}

function isExactRecipeVideoMatch(videoTitle = "", recipeTitle = "", originalTitle = "", isStepHint = false) {
  const vRaw = String(videoTitle || "").trim();
  if (!vRaw || VIDEO_REJECT_RX.test(vRaw)) return false;
  const vTokens = extractCoreTokens(vRaw);
  if (!vTokens.length) return false;
  const vSet = new Set(vTokens);

  const checkAgainst = (target) => {
    const tTokens = extractCoreTokens(target);
    if (!tTokens.length) return false;
    const matched = tTokens.filter(tk => vSet.has(tk) || vTokens.some(vt => vt.length >= 4 && tk.length >= 4 && (vt.startsWith(tk) || tk.startsWith(vt))));
    const ratio = matched.length / tTokens.length;
    if (isStepHint) return matched.length >= Math.min(2, tTokens.length) && ratio >= 0.5;
    if (tTokens.length <= 2) return matched.length === tTokens.length;
    return matched.length >= 2 && ratio >= 0.67;
  };
  return checkAgainst(originalTitle) || checkAgainst(recipeTitle);
}

async function verifyVideoAvailabilityAndMatch(rawUrl, recipeTitle = "", originalTitle = "", { isManual = false, isStepHint = false, knownTitle = "" } = {}) {
  const parsed = parseAnyVideoUrl(rawUrl);
  if (!parsed || parsed.embedType === "external") return { valid: false, reason: "unsupported" };

  const cacheKey = `v1::${parsed.platform}::${parsed.videoId || parsed.src}::${(originalTitle || recipeTitle).toLowerCase().slice(0, 60)}::${isManual ? 1 : 0}`;
  const hit = videoVerifyCache[cacheKey];
  if (hit && (Date.now() - hit.ts < 24 * 60 * 60 * 1000)) return hit.result;

  let available = false;
  let metaTitle = knownTitle || "";
  let thumb = "";

  try {
    if (parsed.platform === "YouTube") {
      const r = await fetchWithTimeout(`https://www.youtube.com/oembed?url=${encodeURIComponent(parsed.rawUrl)}&format=json`, {}, 4500);
      if (r.ok) {
        const d = await r.json().catch(() => null);
        if (d?.title) { available = true; metaTitle = d.title; thumb = d.thumbnail_url || ""; }
      }
    } else if (parsed.platform === "Vimeo") {
      const r = await fetchWithTimeout(`https://vimeo.com/api/oembed.json?url=${encodeURIComponent(parsed.rawUrl)}`, {}, 4500);
      if (r.ok) {
        const d = await r.json().catch(() => null);
        if (d?.title) { available = true; metaTitle = d.title; thumb = d.thumbnail_url || ""; }
      }
    } else if (parsed.platform === "Dailymotion") {
      const r = await fetchWithTimeout(`https://www.dailymotion.com/services/oembed?url=${encodeURIComponent(parsed.rawUrl)}&format=json`, {}, 4500);
      if (r.ok) {
        const d = await r.json().catch(() => null);
        if (d?.title) { available = true; metaTitle = d.title; thumb = d.thumbnail_url || ""; }
      }
    } else if (parsed.platform === "PeerTube" || parsed.platform === "Video" || parsed.platform === "Archive.org") {
      available = true;
    } else if (isManual && (parsed.platform === "TikTok" || parsed.platform === "Instagram" || parsed.platform === "Facebook")) {
      available = true;
    }
  } catch { available = false; }

  const matched = available && (isManual || isExactRecipeVideoMatch(metaTitle, recipeTitle, originalTitle, isStepHint));
  const result = matched
    ? { valid: true, url: parsed.rawUrl, platform: parsed.platform, title: metaTitle || recipeTitle, thumb }
    : { valid: false, reason: available ? "mismatch" : "unavailable" };

  videoVerifyCache[cacheKey] = { ts: Date.now(), result };
  scheduleVidCacheSave();
  return result;
}

async function fetchAdFreeYoutubeStream(videoId) {
  if (!videoId) return null;
  if (adFreeStreamMemCache.has(videoId)) return adFreeStreamMemCache.get(videoId);

  const pipedTasks = ADFREE_PIPED_APIS.map(async (base) => {
    const res = await fetchWithTimeout(`${base}/streams/${encodeURIComponent(videoId)}`, {}, 2800);
    if (!res.ok) throw new Error("piped fail");
    const data = await res.json();
    const streams = (data?.videoStreams || []).filter(s => !s.videoOnly && s.url && /mp4|webm/i.test(s.mimeType || ""));
    streams.sort((a, b) => (parseInt(b.quality) || 0) - (parseInt(a.quality) || 0));
    const best = streams.find(s => (parseInt(s.quality) || 0) <= 720) || streams[0];
    if (!best?.url) throw new Error("no stream");
    return { streamUrl: best.url, poster: data?.thumbnailUrl || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` };
  });

  const invidiousTasks = ADFREE_INVIDIOUS_APIS.map(async (base) => {
    const res = await fetchWithTimeout(`${base}/api/v1/videos/${encodeURIComponent(videoId)}?fields=formatStreams,videoThumbnails`, {}, 2800);
    if (!res.ok) throw new Error("inv fail");
    const data = await res.json();
    const streams = (data?.formatStreams || []).filter(s => s.url && /mp4|webm/i.test(s.type || ""));
    streams.sort((a, b) => (parseInt(b.qualityLabel) || 0) - (parseInt(a.qualityLabel) || 0));
    const best = streams.find(s => (parseInt(s.qualityLabel) || 0) <= 720) || streams[0];
    if (!best?.url) throw new Error("no inv stream");
    return { streamUrl: best.url, poster: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` };
  });

  try {
    const winner = await Promise.any([...pipedTasks, ...invidiousTasks]);
    adFreeStreamMemCache.set(videoId, winner);
    return winner;
  } catch {
    return null;
  }
}

function renderUniversalPlayerHtml(rawUrl, isStep = false, meta = {}) {
  const parsed = parseAnyVideoUrl(rawUrl);
  if (!parsed) return "";
  const cls = isStep ? "step-video-frame" : `main-video-wrap ${parsed.vertical ? "is-vertical" : ""}`;
  const isYtAdFree = parsed.platform === "YouTube" && isAdFreeVideoEnabled();

  if (parsed.embedType === "video") {
    return `<div class="${cls}"><video src="${esc(parsed.src)}" controls playsinline preload="metadata"></video></div>`;
  }
  if (parsed.embedType === "iframe") {
    const uid = `vp_${Math.random().toString(36).slice(2, 8)}`;
    const toolbar = !isStep ? `
      <div class="video-player-toolbar">
        <span class="muted-text" id="${uid}_status">${isYtAdFree ? "🛡️ מצב נגן נקי מפרסומות פעיל" : `🎬 ${esc(parsed.platform)} (No-Cookie / נקי)`}</span>
        ${parsed.platform === "YouTube" ? `<button type="button" class="btn btn-xs btn-glass" data-toggle-yt-mode="${uid}" data-yt-id="${esc(parsed.videoId)}" data-yt-embed="${esc(parsed.src)}">🔄 החלף מצב נגן</button>` : ""}
      </div>` : "";
    if (isYtAdFree) {
      return `
        <div class="${cls}" id="${uid}" data-adfree-yt="${esc(parsed.videoId)}" data-yt-embed="${esc(parsed.src)}">
          <div class="stage-loader-box" style="height:100%;padding:16px;"><div class="spinner"></div><div class="stage-loader-sub">🛡️ טוען זרם וידאו נקי ללא פרסומות...</div></div>
        </div>${toolbar}`;
    }
    return `<div class="${cls}" id="${uid}"><iframe src="${esc(parsed.src)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen loading="lazy"></iframe></div>${toolbar}`;
  }
  return "";
}

async function mountAdFreePlayers(rootEl) {
  if (!rootEl) return;
  const loadEmbedFallback = (box, embedSrc, statusEl, note) => {
    box.innerHTML = `<iframe src="${esc(embedSrc)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen loading="lazy"></iframe>`;
    if (statusEl) statusEl.textContent = note;
  };

  rootEl.querySelectorAll("[data-toggle-yt-mode]").forEach(btn => {
    btn.onclick = async () => {
      const box = document.getElementById(btn.dataset.toggleYtMode);
      const st = document.getElementById(`${btn.dataset.toggleYtMode}_status`);
      if (!box) return;
      if (box.querySelector("video")) {
        loadEmbedFallback(box, btn.dataset.ytEmbed, st, "🎬 נגן YouTube No-Cookie מאובטח");
      } else {
        if (st) st.textContent = "🛡️ מנסה זרם ישיר נקי מפרסומות...";
        const stream = await fetchAdFreeYoutubeStream(btn.dataset.ytId);
        if (stream) {
          box.innerHTML = `<video src="${esc(stream.streamUrl)}" poster="${esc(stream.poster)}" controls playsinline preload="metadata"></video>`;
          if (st) st.textContent = "🛡️ זרם וידאו נקי ללא פרסומות פעיל ✓";
        } else {
          loadEmbedFallback(box, btn.dataset.ytEmbed, st, "🛡️ נגן No-Cookie מאובטח (שרת זרם ישיר עמוס כרגע)");
        }
      }
    };
  });

  const slots = Array.from(rootEl.querySelectorAll("[data-adfree-yt]"));
  await Promise.all(slots.map(async (box) => {
    const vidId = box.dataset.adfreeYt;
    const embedSrc = box.dataset.ytEmbed;
    const st = document.getElementById(`${box.id}_status`);
    const stream = await fetchAdFreeYoutubeStream(vidId);
    if (!document.body.contains(box)) return;
    if (stream?.streamUrl) {
      box.innerHTML = `<video src="${esc(stream.streamUrl)}" poster="${esc(stream.poster)}" controls playsinline preload="metadata"></video>`;
      const vEl = box.querySelector("video");
      if (vEl) vEl.onerror = () => loadEmbedFallback(box, embedSrc, st, "🛡️ נגן YouTube No-Cookie מאובטח");
      if (st) st.textContent = "🛡️ זרם וידאו נקי ללא פרסומות פעיל ✓";
    } else {
      loadEmbedFallback(box, embedSrc, st, "🛡️ נגן YouTube No-Cookie מאובטח + חוסם דומייני פרסומות");
    }
  }));
}

async function discoverMultiPlatformVideos(recipeTitle, extraQuery = "", originalTitle = "") {
  const isHe = state.settings.lang !== "en";
  const isStepHint = Boolean(extraQuery);
  const targetOrig = originalTitle || recipeTitle;
  const baseQ = extraQuery || targetOrig;
  const qEn = /[A-Za-z]{3,}/.test(baseQ) && !/[\u0590-\u05FF]/.test(baseQ) ? baseQ : await translateTextSmart(baseQ, "en");
  const searchEn = `${qEn} recipe`.trim();
  const searchLocal = isHe ? `מתכון ${extraQuery || recipeTitle}`.trim() : searchEn;
  const rawCandidates = [];
  const seen = new Set();

  const pushCand = (v) => {
    if (!v || !v.url || seen.has(v.url)) return;
    seen.add(v.url);
    rawCandidates.push(v);
  };

  const reqs = [
    fetchWithTimeout(`https://api.dailymotion.com/videos?search=${encodeURIComponent(searchEn)}&fields=id,title,thumbnail_240_url&limit=6`, {}, 5000)
      .then(r => r.json())
      .then(d => (d.list || []).forEach(v => pushCand({ platform: "Dailymotion", title: v.title || "", thumb: v.thumbnail_240_url || "", url: `https://www.dailymotion.com/video/${v.id}` })))
      .catch(() => {}),
    fetchWithTimeout(`https://sepiasearch.org/api/v1/search/videos?search=${encodeURIComponent(searchEn)}&count=6&nsfw=false`, {}, 5000)
      .then(r => r.json())
      .then(d => (d.data || []).forEach(v => { if (v.embedUrl) pushCand({ platform: "PeerTube", title: v.name || "", thumb: v.thumbnailUrl || "", url: v.embedUrl }); }))
      .catch(() => {})
  ];

  if (state.settings.youtubeKey) {
    reqs.push(
      fetchWithTimeout(`https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoEmbeddable=true&maxResults=6&q=${encodeURIComponent(searchLocal)}&key=${encodeURIComponent(state.settings.youtubeKey)}`, {}, 5000)
        .then(r => r.json())
        .then(d => (d.items || []).forEach(it => {
          const vid = it.id?.videoId;
          if (vid) pushCand({ platform: "YouTube", title: it.snippet?.title || "", thumb: it.snippet?.thumbnails?.medium?.url || "", url: `https://www.youtube.com/watch?v=${vid}` });
        })).catch(() => {})
    );
  }

  if (state.settings.geminiKey) {
    reqs.push((async () => {
      try {
        const sys = `Find ONLY exact-matching cooking tutorial video URLs for the exact dish requested (YouTube, Vimeo, Dailymotion). NEVER return generic or similar dishes. Return ONLY JSON: {"videos":[{"title":"","url":"https://..."}]}`;
        const { text } = await runAI(sys, `Exact dish video for: "${targetOrig}" (${recipeTitle})`, { useWebSearch: true });
        const parsed = extractJson(text);
        (parsed.videos || []).forEach(v => { if (v?.url) pushCand({ platform: "Web", title: v.title || "", thumb: "", url: v.url }); });
      } catch {}
    })());
  }

  await Promise.all(reqs);

  // אימות קפדני: רק סרטונים שזמינים בפלטפורמה ותואמים ב-100% למתכון המדויק
  const preFiltered = rawCandidates.filter(c => !c.title || isExactRecipeVideoMatch(c.title, extraQuery || recipeTitle, extraQuery || targetOrig, isStepHint)).slice(0, 8);
  const verified = (await Promise.all(preFiltered.map(async (c) => {
    const check = await verifyVideoAvailabilityAndMatch(c.url, extraQuery || recipeTitle, extraQuery || targetOrig, { isStepHint, knownTitle: c.title });
    return check.valid ? { ...c, ...check, canEmbed: true } : null;
  }))).filter(Boolean);

  // עדיפות לפלטפורמות ללא פרסומות או YouTube נקי
  const rank = { PeerTube: 1, Vimeo: 2, YouTube: 3, Dailymotion: 4 };
  verified.sort((a, b) => (rank[a.platform] || 9) - (rank[b.platform] || 9));
  return verified;
}

// =========================================================================
// 🔥 מנוע ההחלקות בסגנון טינדר (4 כיוונים) + מנוע למידת טעם חכם למתכונים
// =========================================================================
function buildRecipeTasteProfile() {
  const catScores = {};
  const areaScores = {};
  Object.values(state.savedRecipes).forEach(r => {
    let w = 0;
    const tag = normalizeChoiceTag(r.favTag);
    const ur = Number(r.userRating || 0);
    if (ur >= 1 && ur <= 10) w = ur >= 8 ? 4 : (ur >= 6 ? 1.5 : -3);
    else if (tag === "like") w = 3.2;
    else if (tag === "cooked") w = 3.6;
    else if (tag === "nope") w = -2.8;
    else if (tag === "hide") w = -4.5;
    if (r.isFavorite) w += 2.5;

    if (r.category) catScores[r.category] = (catScores[r.category] || 0) + w;
    if (r.area) areaScores[r.area] = (areaScores[r.area] || 0) + w * 0.7;
  });
  const topCats = Object.entries(catScores).filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1]).map(([c]) => c);
  return { catScores, areaScores, topCats };
}

function scoreRecipeForUser(r, profile) {
  let score = 0;
  if (r.category && profile.catScores[r.category]) score += profile.catScores[r.category] * 2.2;
  if (r.area && profile.areaScores[r.area]) score += profile.areaScores[r.area] * 1.6;
  if (r.videoUrl) score += 1.5;
  score += Math.random() * 2.5;
  const matchScore = Math.max(70, Math.min(99, Math.round(78 + score * 1.4)));
  return { rawScore: score, matchScore };
}

function saveSwipeMemory() {
  const arr = Array.from(state.seenIds).slice(-1200);
  saveLocal(KEYS.SWIPE_MEM, arr);
  saveUserProfileToCloud();
}

async function refillSwipeDeck() {
  if (state.isLoadingDeck || state.deck.length >= 6) return;
  state.isLoadingDeck = true;
  const reqSeq = ++state.deckReqSeq;
  const isHe = state.settings.lang !== "en";
  const loader = document.getElementById("swipeDeckLoader");
  const loaderTxt = document.getElementById("swipeLoaderText");
  if (loader) loader.classList.toggle("hidden", state.deck.length > 0);
  if (loaderTxt) loaderTxt.textContent = isHe ? "🔍 טוען מתכונים מותאמים לטעם שלך..." : t("swipeLoader");

  try {
    const profile = buildRecipeTasteProfile();
    const inDeckIds = new Set(state.deck.map(d => d.id));
    const candidates = [];
    const seenBatch = new Set();

    const addCandidate = (rec) => {
      if (!rec || !rec.id || !rec.image) return;
      if (state.savedRecipes[rec.id] || state.seenIds.has(rec.id) || inDeckIds.has(rec.id) || seenBatch.has(rec.id)) return;
      if (!isRecipeAllowedByDietary(rec)) return;
      seenBatch.add(rec.id);
      const { rawScore, matchScore } = scoreRecipeForUser(rec, profile);
      candidates.push({ ...rec, _rawScore: rawScore, matchScore });
    };

    getActiveStarterRecipes().forEach(r => {
      if (state.deckCat === "all" || r.category === state.deckCat) {
        addCandidate({ ...JSON.parse(JSON.stringify(r)), _sourceLang: "he" });
      }
    });

    const fJson = (url) => fetchWithTimeout(url, {}, 6000).then(r => r.json()).catch(() => ({}));
    const reqs = [];
    const noMeat = state.settings.kosherMode === "kosher_parve" || state.settings.kosherMode === "kosher_dairy";
    const defaultSwipeCats = noMeat ? ["Vegetarian", "Seafood", "Pasta", "Dessert"] : ["Seafood", "Chicken", "Pasta", "Vegetarian"];
    const targetCats = state.deckCat !== "all" ? [state.deckCat] : (profile.topCats.length ? [profile.topCats[0], ...defaultSwipeCats] : defaultSwipeCats);

    if (state.deckCat === "Soup") {
      reqs.push(fJson("https://www.themealdb.com/api/json/v1/1/search.php?s=soup").then(d => d.meals || []));
    } else {
      const pickCat = targetCats[Math.floor(Math.random() * targetCats.length)];
      const stubLimit = hasActiveDietaryFilters() ? 10 : 6;
      reqs.push(
        fJson(`https://www.themealdb.com/api/json/v1/1/filter.php?c=${encodeURIComponent(pickCat)}`).then(async (d) => {
          const stubs = (d.meals || []).sort(() => Math.random() - 0.5).slice(0, stubLimit);
          const fulls = await Promise.all(stubs.map(s => fJson(`https://www.themealdb.com/api/json/v1/1/lookup.php?i=${encodeURIComponent(s.idMeal)}`).then(j => j.meals?.[0] || null)));
          return fulls.filter(Boolean);
        })
      );
    }

    if (state.deckCat === "all") {
      const randCount = hasActiveDietaryFilters() ? 6 : 4;
      for (let i = 0; i < randCount; i++) reqs.push(fJson("https://www.themealdb.com/api/json/v1/1/random.php").then(d => d.meals || []));
    }

    const mealsBatches = (await Promise.all(reqs)).flat();
    if (reqSeq !== state.deckReqSeq) return;
    mealsBatches.forEach(m => { if (m && m.idMeal) addCandidate(parseMealDbRecipe(m)); });

    if (candidates.length === 0 && mealsBatches.length > 0) {
      mealsBatches.forEach(m => {
        const parsed = parseMealDbRecipe(m);
        if (!state.savedRecipes[parsed.id] && !inDeckIds.has(parsed.id) && !seenBatch.has(parsed.id) && isRecipeAllowedByDietary(parsed)) {
          seenBatch.add(parsed.id);
          candidates.push({ ...parsed, _rawScore: Math.random(), matchScore: 84 });
        }
      });
    }

    candidates.sort((a, b) => b._rawScore - a._rawScore);
    const chosen = candidates.slice(0, 7);
    if (loaderTxt && chosen.length) loaderTxt.textContent = isHe ? "🌐 מתרגם מתכונים במדויק לעברית..." : "🌐 Translating recipes accurately...";
    await translateCardsBatchSmart(chosen, state.settings.lang);
    if (reqSeq !== state.deckReqSeq) return;
    state.deck.push(...chosen);
    renderSwipeDeck();
  } catch (err) {
    console.warn("Swipe deck refill error:", err);
  } finally {
    state.isLoadingDeck = false;
    if (loader) loader.classList.toggle("hidden", state.deck.length > 0);
    if (state.deck.length === 0) {
      const stack = document.getElementById("cardStack");
      if (loader) loader.classList.add("hidden");
      if (stack) {
        stack.innerHTML = `
          <div class="stage-loader-box" style="height:100%;">
            <div class="stage-loader-title">${isHe ? "🍽️ לא נמצאו כרגע מתכונים נוספים בסינון זה" : "🍽️ No more recipes matched right now"}</div>
            <div class="stage-loader-sub">${isHe ? "נסה לרענן את החפיסה או לבדוק את הגדרות הכשרות/קטגוריה." : "Try refreshing the deck or adjusting category/dietary filters."}</div>
            <div class="btn-row" style="justify-content:center;">
              <button type="button" id="btnRetrySwipeDeck" class="btn btn-sm btn-accent">🔄 ${isHe ? "רענן מתכונים" : "Reload"}</button>
              <button type="button" id="btnClearSeenSwipe" class="btn btn-sm btn-glass">↩️ ${isHe ? "אפס היסטוריית החלקות" : "Reset Seen"}</button>
            </div>
          </div>`;
        document.getElementById("btnRetrySwipeDeck")?.addEventListener("click", () => refillSwipeDeck());
        document.getElementById("btnClearSeenSwipe")?.addEventListener("click", () => {
          state.seenIds.clear(); saveSwipeMemory(); refillSwipeDeck();
        });
      }
    }
  }
}

function buildSwipeCardHtml(r) {
  const totalMins = (Number(r.prepTime) || 15) + (Number(r.cookTime) || 25);
  const ingPreview = (r.ingredients || []).slice(0, 4).map(i => `<span class="ing-mini-pill">${esc(i.name)}</span>`).join("");
  return `
    <img class="card-poster-bg" src="${esc(r.image || './icon.png')}" alt="${esc(r.title)}" draggable="false" />
    <div class="card-gradient-overlay"></div>

    <div class="swipe-stamp stamp-like">${t("stampLike")}</div>
    <div class="swipe-stamp stamp-nope">${t("stampNope")}</div>
    <div class="swipe-stamp stamp-cooked">${t("stampCooked")}</div>
    <div class="swipe-stamp stamp-hide">${t("stampHide")}</div>

    <div class="card-top-bar">
      <span class="badge badge-gold">${esc(catLabel(r.category))}</span>
      ${r.matchScore ? `<span class="badge badge-match">${t("matchPct", r.matchScore)}</span>` : ""}
      ${r.area ? `<span class="badge badge-blue">🌍 ${esc(areaLabel(r.area))}</span>` : ""}
      ${r.videoUrl ? `<span class="badge">${t("videoBadge")}</span>` : ""}
    </div>

    <div class="card-bottom-info">
      <div class="card-big-title">${esc(r.title)}</div>
      ${getEnglishSubtitle(r) ? `<div class="swipe-en-sub" dir="ltr">${esc(getEnglishSubtitle(r))}</div>` : ""}
      <div class="card-meta-row">
        <span>⏱️ ${totalMins} ${t("mins")}</span>
        <span>🍽️ ${r.servings || 4} ${t("servingsLbl")}</span>
        ${r.calories ? `<span>🔥 ~${r.calories} ${t("kcalPerServing")}</span>` : ""}
        ${(r.ingredients || []).length ? `<span>🧺 ${r.ingredients.length}</span>` : ""}
      </div>
      ${ingPreview ? `<div class="card-ing-pills">${ingPreview}</div>` : ""}
      ${r.description ? `<p class="card-overview">${esc(r.description)}</p>` : ""}
      <div class="card-tap-hint">${t("tapCardHint")}</div>
    </div>
  `;
}

function createSwipeCardEl(r, isTop) {
  const card = document.createElement("div");
  card.className = `tinder-card ${isTop ? "top-card" : "under-card"}`;
  card.dataset.recId = r.id;
  card.innerHTML = buildSwipeCardHtml(r);
  if (isTop) attachRecipeSwipePhysics(card, r);
  return card;
}

function loadSessionState() {
  const raw = loadLocal(KEYS.SESSION, {}) || {};
  const validViews = ["swipe", "discover", "ai", "upload", "favorites", "shopping", "account"];
  return {
    view: validViews.includes(raw.view) ? raw.view : "swipe",
    deckCat: raw.deckCat || "all",
    topSwipeRecipe: raw.topSwipeRecipe || null,
    discoverCat: raw.discoverCat || "all",
    discoverArea: raw.discoverArea || "",
    discoverSort: raw.discoverSort || "default",
    discoverQuery: raw.discoverQuery || "",
    favCat: raw.favCat || "allChoices",
    favSort: raw.favSort || "updated",
    favQuery: raw.favQuery || "",
    scrollY: Math.max(0, Number(raw.scrollY) || 0),
    openRecipeModal: raw.openRecipeModal || null,
    cookingMode: raw.cookingMode || null,
    activeTimer: raw.activeTimer || null
  };
}

function saveSessionState(patch = {}) {
  const next = { ...loadSessionState(), ...patch };
  saveLocal(KEYS.SESSION, next);
}

function saveRecipeModalSession() {
  const r = state.currentRecipe;
  const overlay = document.getElementById("recipeModalOverlay");
  if (!r || !overlay || overlay.classList.contains("hidden")) {
    saveSessionState({ openRecipeModal: null, cookingMode: null });
    return;
  }
  const modalContent = document.getElementById("recipeModalContent");
  // שומר עותק קומפקטי בלי תמונות base64 ענקיות שחורגות ממכסת localStorage
  const compactRec = { ...r };
  if (typeof compactRec.image === "string" && compactRec.image.startsWith("data:") && compactRec.image.length > 120000) {
    compactRec.image = "";
  }
  const cookOpen = !document.getElementById("cookingModeOverlay")?.classList.contains("hidden");
  saveSessionState({
    openRecipeModal: {
      recipe: compactRec,
      scaleMode: state.scaleMode,
      scaleServings: state.scaleServings,
      scalePeople: state.scalePeople,
      scaleAppetite: state.scaleAppetite,
      checkedIngs: Array.from(state.checkedIngs),
      checkedPrep: Array.from(state.checkedPrep),
      checkedSteps: Array.from(state.checkedSteps),
      modalScrollTop: Math.round(modalContent?.scrollTop || 0)
    },
    cookingMode: cookOpen ? { open: true, stepIdx: state.cookStepIdx } : null
  });
}

function tryApplyPendingScroll() {
  if (state.pendingScrollY <= 0) return;
  if (Date.now() > state.scrollRestoreGuardUntil) {
    state.pendingScrollY = 0;
    return;
  }
  const targetY = state.pendingScrollY;
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (state.pendingScrollY <= 0) return;
      window.scrollTo({ top: targetY, behavior: "instant" });
      if (document.documentElement.scrollHeight >= targetY + window.innerHeight * 0.5) {
        state.pendingScrollY = 0;
      }
    });
  });
}

function renderSwipeDeck() {
  const stack = document.getElementById("cardStack");
  if (!stack) return;
  stack.innerHTML = "";
  const visible = state.deck.slice(0, 2);
  document.getElementById("btnUndoSwipe").disabled = state.swipeHistory.length === 0;
  if (!visible.length) { refillSwipeDeck(); return; }

  if (visible[0]) {
    saveSessionState({ topSwipeRecipe: visible[0] });
  }

  // טעינה מוקדמת של תמונות הכרטיסים הבאים
  state.deck.slice(0, 4).forEach(it => { if (it.image) { const im = new Image(); im.src = it.image; } });

  visible.slice().reverse().forEach((r, idx) => {
    const isTop = idx === visible.length - 1;
    stack.appendChild(createSwipeCardEl(r, isTop));
  });
  if (state.liveEditMode) mountLiveEditPencils();
}

function attachRecipeSwipePhysics(card, recipe) {
  let startX = 0, startY = 0, dx = 0, dy = 0, dragging = false, rafId = null, activeStamp = null;
  const sLike = card.querySelector(".stamp-like");
  const sNope = card.querySelector(".stamp-nope");
  const sCooked = card.querySelector(".stamp-cooked");
  const sHide = card.querySelector(".stamp-hide");

  const clearStamps = () => { if (activeStamp) { activeStamp.style.opacity = "0"; activeStamp = null; } };

  const applyFrame = () => {
    rafId = null;
    if (!dragging) return;
    card.style.transform = `translate3d(${dx}px, ${dy}px, 0) rotate(${dx * 0.055}deg)`;
    let next = null, op = 0;
    if (Math.abs(dx) >= Math.abs(dy)) {
      if (dx > 18) { next = sLike; op = Math.min(1, dx / 95); }
      else if (dx < -18) { next = sNope; op = Math.min(1, -dx / 95); }
    } else {
      if (dy < -18) { next = sCooked; op = Math.min(1, -dy / 95); }
      else if (dy > 18) { next = sHide; op = Math.min(1, dy / 95); }
    }
    if (activeStamp && activeStamp !== next) activeStamp.style.opacity = "0";
    if (next) { next.style.opacity = op.toFixed(2); activeStamp = next; } else activeStamp = null;
  };

  card.addEventListener("dragstart", e => e.preventDefault());
  card.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    if (e.target.closest(".live-edit-pencil")) return;
    dragging = true; startX = e.clientX; startY = e.clientY; dx = 0; dy = 0;
    card.classList.add("dragging");
    try { card.setPointerCapture(e.pointerId); } catch {}
  });
  card.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    dx = e.clientX - startX; dy = e.clientY - startY;
    if (!rafId) rafId = requestAnimationFrame(applyFrame);
  });

  const finish = (e) => {
    if (!dragging) return;
    dragging = false;
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    try { if (e?.pointerId !== undefined) card.releasePointerCapture(e.pointerId); } catch {}
    card.classList.remove("dragging");

    if (Math.hypot(dx, dy) < 12) {
      card.style.transform = ""; clearStamps();
      openRecipeModal(recipe);
      return;
    }
    const threshold = 85;
    if (Math.abs(dx) >= Math.abs(dy)) {
      if (dx > threshold) return commitRecipeSwipe("like", card, recipe);
      if (dx < -threshold) return commitRecipeSwipe("nope", card, recipe);
    } else {
      if (dy < -threshold) return commitRecipeSwipe("cooked", card, recipe);
      if (dy > threshold) return commitRecipeSwipe("hide", card, recipe);
    }
    card.style.transform = ""; clearStamps();
  };
  card.addEventListener("pointerup", finish);
  card.addEventListener("pointercancel", finish);
}

async function commitRecipeSwipe(action, cardEl = null, recObj = null) {
  const recipe = recObj || state.deck[0];
  if (!recipe) return;
  const cleanAction = action === "favorite" ? "like" : action;
  if (navigator.vibrate) navigator.vibrate(14);

  const stack = document.getElementById("cardStack");
  const card = cardEl || stack?.querySelector(".tinder-card.top-card");
  if (card) {
    card.classList.remove("top-card", "dragging");
    card.classList.add("exiting-card");
    const stampSel = { like: ".stamp-like", nope: ".stamp-nope", cooked: ".stamp-cooked", hide: ".stamp-hide" }[cleanAction];
    const st = card.querySelector(stampSel);
    if (st) st.style.opacity = "1";
    const vectors = {
      like: "translate3d(520px, -40px, 0) rotate(24deg)",
      nope: "translate3d(-520px, -40px, 0) rotate(-24deg)",
      cooked: "translate3d(0, -620px, 0) scale(0.95)",
      hide: "translate3d(0, 620px, 0) scale(0.92)"
    };
    card.style.transition = "transform 0.3s cubic-bezier(.22,.61,.36,1), opacity 0.26s ease";
    card.style.transform = vectors[cleanAction];
    card.style.opacity = "0";
    setTimeout(() => card.remove(), 320);
  }

  state.deck.shift();
  state.seenIds.add(recipe.id);
  state.swipeHistory.push({ recipe, prevSaved: state.savedRecipes[recipe.id] ? { ...state.savedRecipes[recipe.id] } : null });
  document.getElementById("btnUndoSwipe").disabled = state.swipeHistory.length === 0;

  const promoted = stack?.querySelector(".tinder-card.under-card");
  if (promoted && state.deck[0]) {
    promoted.classList.remove("under-card");
    promoted.classList.add("top-card");
    attachRecipeSwipePhysics(promoted, state.deck[0]);
    if (state.deck[1]) stack.insertBefore(createSwipeCardEl(state.deck[1], false), promoted);
  } else if (state.deck.length > 0) {
    renderSwipeDeck();
  }

  saveSwipeMemory();
  refillSwipeDeck();

  await saveRecipeToLibrary({ ...recipe, favTag: cleanAction, isFavorite: Boolean(state.savedRecipes[recipe.id]?.isFavorite) });
}
async function undoLastSwipe() {
  const last = state.swipeHistory.pop();
  if (!last) return;
  if (last.prevSaved) {
    await saveRecipeToLibrary(last.prevSaved);
  } else {
    delete state.savedRecipes[last.recipe.id];
    saveLocal(KEYS.SAVED, state.savedRecipes);
    if (state.user && state.isApproved && state.db) {
      deleteDoc(doc(state.db, "users", state.user.uid, "recipes", last.recipe.id)).catch(() => {});
    }
  }
  state.seenIds.delete(last.recipe.id);
  state.deck.unshift(last.recipe);
  saveSwipeMemory();
  renderSwipeDeck();
  renderFavoritesGrid();
  showToast(`↩️ ${state.settings.lang === "en" ? "Undone" : "בוטלה החלקה"}: ${last.recipe.title}`);
}

function detectMinutesInStep(text = "") {
  const m = String(text).match(/(\d+)\s*(?:דקות|דק׳|דקה|mins?|minutes?)/i);
  if (m) return Number(m[1]);
  if (/חצי שעה|half an hour/i.test(text)) return 30;
  if (/שעה|1 hour|an hour/i.test(text)) return 60;
  return 0;
}

async function openRecipeModal(rawRecipe, restoreOpts = null) {
  const isHe = state.settings.lang !== "en";
  const reqSeq = ++state.modalReqSeq;
  const overlay = document.getElementById("recipeModalOverlay");
  const content = document.getElementById("recipeModalContent");
  const wasHidden = overlay.classList.contains("hidden");
  overlay.classList.remove("hidden");
  if (wasHidden && !restoreOpts) pushNavHistoryEntry("modal", "recipeModalOverlay");

  const setModalLoader = (title, sub = "") => {
    if (reqSeq === state.modalReqSeq) content.innerHTML = renderStageLoaderHtml(title, sub);
  };
  setModalLoader(isHe ? "⏳ מכין ומתרגם את המתכון במלואו..." : "⏳ Loading & translating full recipe...", isHe ? "המתכון יוצג רק כשהתרגום והרכיבים מוכנים ב-100%" : "Recipe will display once completely translated");

  const saved = state.savedRecipes[rawRecipe.id];
  const base = saved ? { ...saved } : rawRecipe;
  const full = await ensureFullRecipeLoaded(base, {
    onProgress: (msg) => setModalLoader(msg, isHe ? "תרגום מדויק לשפת האתר — אנא המתן רגע..." : "Accurately translating...")
  });
  if (reqSeq !== state.modalReqSeq) return;

  state.currentRecipe = full;
  state.scaleMode = restoreOpts?.scaleMode || "servings";
  state.scaleServings = Number(restoreOpts?.scaleServings) || Number(full.servings) || 4;
  state.scalePeople = Number(restoreOpts?.scalePeople) || Number(full.servings) || 2;
  state.scaleAppetite = Number(restoreOpts?.scaleAppetite) || 1;
  state.checkedIngs = new Set(restoreOpts?.checkedIngs || []);
  state.checkedPrep = new Set(restoreOpts?.checkedPrep || []);
  state.checkedSteps = new Set(restoreOpts?.checkedSteps || []);

  renderRecipeModalContent();
  if (restoreOpts?.modalScrollTop > 0) {
    requestAnimationFrame(() => { content.scrollTop = restoreOpts.modalScrollTop; });
  }
  hydrateVerifiedRecipeVideo(full, reqSeq);
}

async function hydrateVerifiedRecipeVideo(recipe, reqSeq) {
  const slot = document.getElementById("mainVideoPlayerSlot");
  if (!slot || reqSeq !== state.modalReqSeq) return;
  const origTitle = recipe.originalTitle || recipe._orig?.title || recipe.title;
  const isManual = Boolean(recipe._manualVideo || recipe.source === "mine");

  recipe._verifiedVideoState = { status: "loading" };
  slot.innerHTML = renderStageLoaderHtml("🔍 מאמת זמינות והתאמה מדויקת של סרטון למתכון...", "מוצגים אך ורק סרטונים מאומתים של אותו מתכון בדיוק");

  if (recipe.videoUrl) {
    const check = await verifyVideoAvailabilityAndMatch(recipe.videoUrl, recipe.title, origTitle, { isManual });
    if (reqSeq !== state.modalReqSeq) return;
    if (check.valid) {
      recipe._verifiedVideoState = { status: "ready", url: check.url, meta: check };
      slot.innerHTML = renderUniversalPlayerHtml(check.url, false, check);
      mountAdFreePlayers(slot);
      return;
    }
  }

  const matches = await discoverMultiPlatformVideos(recipe.title, "", origTitle);
  if (reqSeq !== state.modalReqSeq) return;

  if (matches.length > 0) {
    recipe._verifiedVideoState = { status: "ready", url: matches[0].url, meta: matches[0] };
    slot.innerHTML = renderUniversalPlayerHtml(matches[0].url, false, matches[0]);
    mountAdFreePlayers(slot);
  } else {
    recipe._verifiedVideoState = { status: "none" };
    slot.innerHTML = `<div class="video-unavailable-box">${NO_VIDEO_MSG}</div>`;
  }
}

function renderRecipeModalContent() {
  const r = state.currentRecipe;
  if (!r) return;
  const isHe = state.settings.lang !== "en";
  const content = document.getElementById("recipeModalContent");
  const saved = state.savedRecipes[r.id];
  const factor = getScaleFactor(r);
  const effectiveServings = formatCulinaryNumber((Number(r.servings) || 4) * factor);
  const vState = r._verifiedVideoState;
  const mainVideoSlotHtml = vState?.status === "ready"
    ? renderUniversalPlayerHtml(vState.url, false, vState.meta)
    : vState?.status === "none"
      ? `<div class="video-unavailable-box">${NO_VIDEO_MSG}</div>`
      : `<div class="video-unavailable-box">🔍 מאמת זמינות והתאמה מדויקת של סרטון למתכון...</div>`;
  const scaledIngredients = (r.ingredients || []).map(i => smartScaleIngredient(i, factor));
  const dietCheck = checkRecipeDietaryCompliance(r);

  content.innerHTML = `
    ${r.image ? `<img class="modal-hero-img" src="${esc(r.image)}" alt="${esc(r.title)}" />` : ""}
    <div class="modal-body">
      ${!dietCheck.allowed ? `
        <div class="dietary-alert-box">
          <span>⚠️ ${isHe ? "שים לב — מתכון זה אינו תואם להגדרות הכשרות/האלרגיות שלך:" : "Warning — Conflicts with your kosher/allergy filters:"}</span>
          <span>${esc(dietCheck.reasons.join(" • "))}</span>
        </div>
      ` : ""}
      <div>
        <div class="btn-row" style="margin-bottom:8px;">
          <span class="badge badge-gold">${esc(catLabel(r.category))}</span>
          ${hasActiveDietaryFilters() && dietCheck.allowed ? `<span class="badge badge-green">🛡️ ${isHe ? "תואם לסינון שלך" : "Matches Your Filters"}</span>` : ""}
          ${r.area ? `<span class="badge badge-blue">🌍 ${esc(areaLabel(r.area))}</span>` : ""}
          <span class="badge">⏱️ ${t("prep")} ${r.prepTime || 15} ${t("mins")} • ${t("cook")} ${r.cookTime || 25} ${t("mins")}</span>
          ${r.calories ? `<span class="badge badge-green">🔥 ~${r.calories} ${t("kcalPerServing")}</span>` : ""}
          ${r._translatedBy ? `<span class="badge">🌐 ${esc(r._translatedBy)}</span>` : ""}
        </div>
        <h2 style="font-size:1.6rem;font-weight:900;word-break:break-word;">${esc(r.title)}</h2>
        ${getEnglishSubtitle(r) ? `<div id="modalEnSub" class="modal-en-sub" dir="ltr" title="לחץ להעתקת השם באנגלית">${esc(getEnglishSubtitle(r))}</div>` : ""}
        ${r.description ? `<p class="muted-text" style="margin-top:4px;">${esc(r.description)}</p>` : ""}
      </div>

      <!-- סרגל שיוך מלא לכל הנושאים (מועדפים מופיע וניתן לסימון אך ורק כאן בתוך הכרטיסייה) -->
      <div class="modal-choice-bar">
        <button id="btnToggleStarred" class="btn btn-sm ${saved?.isFavorite ? 'btn-starred-active' : 'btn-glass'}">${t("tagStarred")}</button>
        <button id="btnToggleLike" class="btn btn-sm ${normalizeChoiceTag(saved?.favTag) === 'like' ? 'btn-success' : 'btn-glass'}">${t("tagLike")}</button>
        <button id="btnTagCooked" class="btn btn-sm ${saved?.favTag === 'cooked' ? 'btn-cooked-active' : 'btn-glass'}">${t("tagCooked")}</button>
        <button id="btnTagMine" class="btn btn-sm ${(saved?.isMine || saved?.source === 'mine' || saved?.source === 'ai') ? 'btn-accent' : 'btn-glass'}">${t("tagMine")}</button>
        <button id="btnTagNope" class="btn btn-sm ${saved?.favTag === 'nope' ? 'btn-danger' : 'btn-glass'}">${t("tagNope")}</button>
        <button id="btnTagHide" class="btn btn-sm ${saved?.favTag === 'hide' ? 'btn-hide-active' : 'btn-glass'}">${t("tagHide")}</button>
      </div>

      <div class="btn-row">
        <button id="btnOpenCookingMode" class="btn btn-sm btn-primary">${t("cookModeBtn")}</button>
        <button id="btnDownloadSingleTxt" class="btn btn-sm btn-glass">${t("downloadSingleTxtBtn")}</button>
        <button id="btnRetranslateAi" class="btn btn-sm btn-glass">${t("retranslateAiBtn")}</button>
        <button id="btnEditRecipeInForm" class="btn btn-sm btn-glass">${t("editRecipeBtn")}</button>
      </div>

      <!-- Personal Rating 1-10 (Trains Taste Engine) -->
      <div class="user-rating-box">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;font-size:0.86rem;">
          <strong>${t("userRatingTitle")}</strong>
          <span class="muted-text">${saved?.userRating ? t("userRated", saved.userRating) : t("userRatingHint")}</span>
        </div>
        <div class="rating-pills">
          ${Array.from({ length: 10 }, (_, i) => i + 1).map(n =>
            `<button type="button" class="rate-pill ${Number(saved?.userRating) === n ? "active" : ""}" data-rec-rate="${n}">${n}</button>`
          ).join("")}
        </div>
      </div>

      <div class="scaler-box">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <strong>${t("scalerTitle")}</strong>
          <span class="badge badge-gold">${t("scalerTotal", effectiveServings, factor)}</span>
        </div>
        <div class="scaler-controls">
          <button id="btnModeServings" class="btn btn-xs ${state.scaleMode === 'servings' ? 'btn-accent' : 'btn-glass'}">${t("modeServings")}</button>
          <button id="btnModePeople" class="btn btn-xs ${state.scaleMode === 'people' ? 'btn-accent' : 'btn-glass'}">${t("modePeople")}</button>
          ${state.scaleMode === "servings" ? `
            <div class="stepper"><button id="btnScaleMinus">−</button><span>${state.scaleServings}</span><button id="btnScalePlus">+</button></div>
          ` : `
            <div class="stepper"><button id="btnPeopleMinus">−</button><span>${state.scalePeople}</span><button id="btnPeoplePlus">+</button></div>
            <select id="selAppetite" class="input-glass" style="width:auto;padding:6px 10px;font-size:0.82rem;">
              <option value="0.75" ${state.scaleAppetite === 0.75 ? "selected" : ""}>${t("appetiteLight")}</option>
              <option value="1" ${state.scaleAppetite === 1 ? "selected" : ""}>${t("appetiteNormal")}</option>
              <option value="1.35" ${state.scaleAppetite === 1.35 ? "selected" : ""}>${t("appetiteLarge")}</option>
            </select>
          `}
          ${factor !== 1 ? `<button id="btnResetScale" class="btn btn-xs btn-glass">${t("resetScale")}</button>` : ""}
        </div>
        ${factor >= 1.8 ? `<div style="font-size:0.78rem;color:#fde68a;">${t("largeBatchNote")}</div>` : ""}
      </div>

      <div class="sub-card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <h3>${t("mainVideoH3")}</h3>
          <div class="btn-row">
            <button id="btnFindAllVideos" class="btn btn-xs btn-accent">🔍 ${isHe ? "אמת/חפש סרטון תואם" : "Verify Matching Video"}</button>
            <button id="btnAttachMainVideo" class="btn btn-xs btn-glass">➕ ${isHe ? "הדבק קישור סרטון" : "Paste Video URL"}</button>
          </div>
        </div>
        <div id="mainVideoPlayerSlot">
          ${mainVideoSlotHtml}
        </div>
        <div id="multiVideoGallerySlot"></div>
      </div>

      ${(r.prepAhead || []).length ? `
      <div class="sub-card">
        <h3>${t("prepAheadH3")}</h3>
        ${r.prepAhead.map((p, i) => `
          <label class="check-item ${state.checkedPrep.has(i) ? 'is-done' : ''}">
            <input type="checkbox" data-prep-idx="${i}" ${state.checkedPrep.has(i) ? 'checked' : ''} />
            <span class="item-txt">${esc(p)}</span>
          </label>
        `).join("")}
      </div>` : ""}

      <div class="sub-card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <h3>${t("ingredientsH3")}</h3>
          <button id="btnSendMissingToCart" class="btn btn-xs btn-success">${t("sendMissingCart")}</button>
        </div>
        ${scaledIngredients.map((ing, i) => `
          <div class="check-item ${state.checkedIngs.has(i) ? 'is-done' : ''}">
            <input type="checkbox" data-ing-idx="${i}" ${state.checkedIngs.has(i) ? 'checked' : ''} />
            <div class="item-txt">
              ${ing.displayQty ? `<span class="qty-pill">${esc(ing.displayQty)}</span>` : ""}
              <span>${esc(ing.name)}</span>
            </div>
            <button class="btn btn-xs btn-glass" data-sub-ing="${esc(ing.name)}">${t("subBtn")}</button>
          </div>
        `).join("")}
      </div>

      <div class="sub-card">
        <h3>${t("stepsH3")}</h3>
        ${(r.steps || []).map((st, idx) => {
          const mins = detectMinutesInStep(st.text);
          const stepPlayerHtml = renderUniversalPlayerHtml(st.videoUrl, true);
          const hintQ = st.videoSearchHint || st.text.slice(0, 48);
          const qText = (isHe ? "איך " : "how to ") + hintQ;
          return `
            <div class="step-card ${state.checkedSteps.has(idx) ? 'is-done' : ''}">
              <div class="step-top">
                <input type="checkbox" data-step-idx="${idx}" ${state.checkedSteps.has(idx) ? 'checked' : ''} style="width:19px;height:19px;margin-top:4px;accent-color:var(--success);" />
                <div class="step-num">${idx + 1}</div>
                <div class="item-txt" style="font-size:0.95rem;line-height:1.6;">${esc(st.text)}</div>
              </div>
              <div class="btn-row" style="padding-inline-start:38px;">
                ${mins > 0 ? `<button class="btn btn-xs btn-accent" data-start-timer="${mins}" data-timer-lbl="${isHe ? 'שלב' : 'Step'} ${idx + 1}: ${esc(r.title.slice(0,22))}">${t("startTimerBtn", mins)}</button>` : ""}
                <button class="btn btn-xs btn-glass" data-find-step-vid="${idx}" data-step-q="${esc(hintQ)}">✨ ${isHe ? "מצא סרטון לשלב" : "Find Step Video"}</button>
                <button class="btn btn-xs btn-glass" data-add-step-vid="${idx}">🎥 ${st.videoUrl ? t("changeStepVid") : t("addStepVid")}</button>
                <a href="https://www.youtube.com/results?search_query=${encodeURIComponent(qText)}" target="_blank" class="btn btn-xs btn-glass">▶️ YouTube ↗</a>
                <a href="https://www.tiktok.com/search?q=${encodeURIComponent(qText)}" target="_blank" class="btn btn-xs btn-glass">🎵 TikTok ↗</a>
                <button class="btn btn-xs btn-glass" data-explain-step="${idx}">${t("explainStepBtn")}</button>
              </div>
              <div id="stepExplain-${idx}" class="hidden muted-text" style="padding:8px 12px;background:rgba(99,102,241,0.14);border-radius:10px;"></div>
              <div id="stepVidSlot-${idx}">${stepPlayerHtml}</div>
            </div>
          `;
        }).join("")}
      </div>

      ${r.tips ? `<div class="sub-card" style="border-inline-start:4px solid var(--accent);"><strong>${t("chefTipLbl")}</strong><p class="muted-text">${esc(r.tips)}</p></div>` : ""}
    </div>
  `;

  document.getElementById("modalEnSub")?.addEventListener("click", () => {
    const en = getEnglishSubtitle(r);
    if (en) navigator.clipboard.writeText(en).then(() => showToast(`📋 הועתק: ${en}`));
  });
  document.getElementById("btnModeServings").onclick = () => { state.scaleMode = "servings"; renderRecipeModalContent(); };
  document.getElementById("btnModePeople").onclick = () => { state.scaleMode = "people"; renderRecipeModalContent(); };
  document.getElementById("btnScaleMinus")?.addEventListener("click", () => { state.scaleServings = Math.max(1, state.scaleServings - 1); renderRecipeModalContent(); });
  document.getElementById("btnScalePlus")?.addEventListener("click", () => { state.scaleServings = Math.min(50, state.scaleServings + 1); renderRecipeModalContent(); });
  document.getElementById("btnPeopleMinus")?.addEventListener("click", () => { state.scalePeople = Math.max(1, state.scalePeople - 1); renderRecipeModalContent(); });
  document.getElementById("btnPeoplePlus")?.addEventListener("click", () => { state.scalePeople = Math.min(50, state.scalePeople + 1); renderRecipeModalContent(); });
  document.getElementById("selAppetite")?.addEventListener("change", (e) => { state.scaleAppetite = Number(e.target.value); renderRecipeModalContent(); });
  document.getElementById("btnResetScale")?.addEventListener("click", () => {
    state.scaleMode = "servings"; state.scaleServings = Number(r.servings) || 4; state.scalePeople = state.scaleServings; state.scaleAppetite = 1;
    renderRecipeModalContent();
  });

  document.getElementById("btnRetranslateAi").onclick = async () => {
    showToast(isHe ? "✨ מתרגם מחדש ברמת שף עם AI..." : "✨ Re-translating with chef-grade AI...");
    state.currentRecipe = await ensureFullRecipeLoaded(state.currentRecipe, { forceAi: true });
    if (state.savedRecipes[state.currentRecipe.id]) await saveRecipeToLibrary(state.currentRecipe);
    renderRecipeModalContent();
    showToast(isHe ? "✅ המתכון תורגם במדויק!" : "✅ Recipe accurately translated!");
  };

  const saveWithTag = async (tag) => {
    const prev = state.savedRecipes[r.id];
    const currentTag = normalizeChoiceTag(prev?.favTag);
    const nextTag = currentTag === tag ? "saved" : tag;
    await saveRecipeToLibrary({
      ...r,
      isFavorite: Boolean(prev?.isFavorite || r.isFavorite),
      isMine: Boolean(prev?.isMine || r.isMine),
      userRating: prev?.userRating || r.userRating || null,
      favTag: nextTag
    });
    if (state.deck[0]?.id === r.id) { state.deck.shift(); state.seenIds.add(r.id); saveSwipeMemory(); renderSwipeDeck(); refillSwipeDeck(); }
    renderRecipeModalContent();
    const labelMeta = getChoiceBadgeMeta(nextTag, isHe);
    showToast(nextTag === "saved" ? (isHe ? "הסטטוס הוסר" : "Status cleared") : `${labelMeta.label} — ${isHe ? "נשמר וסונכרן לענן" : "Saved & synced"}`);
  };
  content.querySelectorAll("[data-rec-rate]").forEach(btn => {
    btn.onclick = async () => {
      const val = Number(btn.dataset.recRate);
      const prev = state.savedRecipes[r.id];
      const nextRate = Number(prev?.userRating) === val ? null : val;
      r.userRating = nextRate;
      const curTag = normalizeChoiceTag(prev?.favTag) !== "saved" ? normalizeChoiceTag(prev?.favTag) : (nextRate && nextRate >= 7 ? "cooked" : "like");
      await saveRecipeToLibrary({ ...r, isFavorite: Boolean(prev?.isFavorite || r.isFavorite), isMine: Boolean(prev?.isMine || r.isMine), favTag: curTag, userRating: nextRate });
      renderRecipeModalContent();
      showToast(nextRate ? `⭐ ${isHe ? `דירגת ${nextRate}/10 — מנוע הטעם עודכן!` : `Rated ${nextRate}/10 — Taste engine updated!`}` : (isHe ? "הדירוג הוסר" : "Rating cleared"));
    };
  });
  document.getElementById("btnToggleStarred").onclick = async () => {
    const prev = state.savedRecipes[r.id];
    const nextStar = !Boolean(prev?.isFavorite);
    r.isFavorite = nextStar;
    await saveRecipeToLibrary({
      ...r,
      isFavorite: nextStar,
      isMine: Boolean(prev?.isMine || r.isMine),
      favTag: prev?.favTag || "saved",
      userRating: prev?.userRating || r.userRating || null
    });
    renderRecipeModalContent();
    showToast(nextStar ? (isHe ? "⭐ נוסף למועדפים!" : "⭐ Added to Favorites!") : (isHe ? "הוסר מהמועדפים" : "Removed from Favorites"));
  };
  document.getElementById("btnToggleLike").onclick = () => saveWithTag("like");
  document.getElementById("btnTagCooked").onclick = () => saveWithTag("cooked");
  document.getElementById("btnTagNope").onclick = () => saveWithTag("nope");
  document.getElementById("btnTagHide").onclick = () => saveWithTag("hide");
  document.getElementById("btnTagMine").onclick = async () => {
    const prev = state.savedRecipes[r.id];
    const currentlyMine = Boolean(prev?.isMine || prev?.source === "mine" || prev?.source === "ai");
    const nextMine = !currentlyMine;
    await saveRecipeToLibrary({
      ...r,
      source: nextMine ? (r.source || "mine") : (r.source === "mine" || r.source === "ai" ? "saved" : r.source),
      isFavorite: Boolean(prev?.isFavorite || r.isFavorite),
      isMine: nextMine,
      favTag: prev?.favTag || "saved",
      userRating: prev?.userRating || r.userRating || null
    });
    renderRecipeModalContent();
    showToast(nextMine ? (isHe ? "📝 נוסף ל'המתכונים שלי'!" : "📝 Added to My Recipes!") : (isHe ? "הוסר מ'המתכונים שלי'" : "Removed from My Recipes"));
  };
  document.getElementById("btnOpenCookingMode").onclick = () => openCookingMode(r);
  document.getElementById("btnDownloadSingleTxt").onclick = () => exportSingleRecipeTxt(r, factor);
  document.getElementById("btnEditRecipeInForm").onclick = () => {
    closeModal("recipeModalOverlay", { skipHistoryBack: true });
    switchView("upload");
    populateEditorForm(r);
  };

  document.getElementById("btnAttachMainVideo").onclick = async () => {
    const url = prompt(isHe ? "הדבק קישור סרטון (YouTube / Vimeo / Dailymotion / PeerTube / MP4):" : "Paste video URL:", r.videoUrl || "");
    if (url === null) return;
    const clean = url.trim();
    if (clean) {
      const check = await verifyVideoAvailabilityAndMatch(clean, r.title, r.originalTitle || r.title, { isManual: true });
      if (!check.valid) return showToast("❌ הסרטון אינו זמין או שאינו ניתן להטמעה");
      r.videoUrl = check.url;
      r._manualVideo = true;
    } else {
      r.videoUrl = "";
      r._manualVideo = false;
    }
    await saveRecipeToLibrary(r);
    renderRecipeModalContent();
    hydrateVerifiedRecipeVideo(r, state.modalReqSeq);
    showToast(clean ? "🎥 סרטון ההדרכה אומת ונשמר!" : "🗑️ הסרטון הוסר");
  };

  document.getElementById("btnFindAllVideos").onclick = async () => {
    const slot = document.getElementById("multiVideoGallerySlot");
    const btn = document.getElementById("btnFindAllVideos");
    btn.disabled = true;
    slot.innerHTML = renderStageLoaderHtml("🔍 מחפש ומאמת סרטונים שתואמים ב-100% למתכון...");
    try {
      const vids = await discoverMultiPlatformVideos(r.title, "", r.originalTitle || r._orig?.title || r.title);
      if (!vids.length) {
        slot.innerHTML = `<div class="video-unavailable-box">${NO_VIDEO_MSG}</div>`;
        return;
      }
      slot.innerHTML = `
        <div class="video-gallery-grid">
          ${vids.map((v, i) => `
            <div class="video-result-card">
              <div class="video-result-thumb" data-play-vid-idx="${i}">
                ${v.thumb ? `<img src="${esc(v.thumb)}" alt="" loading="lazy" />` : `<span style="font-size:2rem;">🎬</span>`}
                <span class="video-plat-badge">${esc(v.platform)} ✓</span>
              </div>
              <div class="video-result-body">
                <div class="video-result-title">${esc(v.title)}</div>
                <div class="btn-row" style="margin-top:auto;">
                  <button type="button" class="btn btn-xs btn-primary" data-play-vid-idx="${i}" style="flex:1;">▶️ ${isHe ? "נגן נקי" : "Play"}</button>
                  <button type="button" class="btn btn-xs btn-glass" data-pin-vid-idx="${i}" title="קבע כסרטון ראשי">📌</button>
                </div>
              </div>
            </div>
          `).join("")}
        </div>`;
      slot.querySelectorAll("[data-play-vid-idx]").forEach(el => {
        el.onclick = () => {
          const v = vids[Number(el.dataset.playVidIdx)];
          if (!v) return;
          const pSlot = document.getElementById("mainVideoPlayerSlot");
          pSlot.innerHTML = renderUniversalPlayerHtml(v.url, false, v);
          mountAdFreePlayers(pSlot);
          pSlot.scrollIntoView({ behavior: "smooth", block: "nearest" });
        };
      });
      slot.querySelectorAll("[data-pin-vid-idx]").forEach(el => {
        el.onclick = async () => {
          const v = vids[Number(el.dataset.pinVidIdx)];
          if (!v) return;
          r.videoUrl = v.url; r._manualVideo = true;
          await saveRecipeToLibrary(r);
          renderRecipeModalContent();
          hydrateVerifiedRecipeVideo(r, state.modalReqSeq);
          showToast(`📌 הסרטון מ-${v.platform} נשמר כסרטון הראשי!`);
        };
      });
    } finally { btn.disabled = false; }
  };

  content.querySelectorAll("[data-find-step-vid]").forEach(b => {
    b.onclick = async () => {
      const idx = Number(b.dataset.findStepVid);
      const q = b.dataset.stepQ || r.steps[idx]?.text || "";
      const slot = document.getElementById(`stepVidSlot-${idx}`);
      b.disabled = true;
      slot.innerHTML = `<div class="muted-text" style="padding:6px;">🔍 מאמת סרטון מדויק לשלב זה...</div>`;
      try {
        const vids = await discoverMultiPlatformVideos(r.title, q, r.originalTitle || r.title);
        if (!vids.length) {
          slot.innerHTML = `<div class="video-unavailable-box">${NO_VIDEO_MSG}</div>`;
          return;
        }
        r.steps[idx].videoUrl = vids[0].url;
        await saveRecipeToLibrary(r);
        slot.innerHTML = renderUniversalPlayerHtml(vids[0].url, true, vids[0]);
        mountAdFreePlayers(slot);
        showToast(`🎥 סרטון מאומת מ-${vids[0].platform} צורף לשלב ${idx + 1}!`);
      } finally { b.disabled = false; }
    };
  });

  document.getElementById("btnSendMissingToCart").onclick = async () => {
    const missing = scaledIngredients.filter((_, idx) => !state.checkedIngs.has(idx));
    if (!missing.length) return showToast(isHe ? "סימנת שכבר יש לך את כל הרכיבים!" : "All ingredients are already checked off!");
    missing.forEach(m => {
      const label = `${m.displayQty ? m.displayQty + " " : ""}${m.name}`.trim();
      state.shoppingList.unshift({ id: `sh_${Date.now()}_${Math.random().toString(36).slice(2,6)}`, text: label, fromRecipe: r.title, done: false });
    });
    saveShoppingAndSync();
    showToast(isHe ? `🛒 נוספו ${missing.length} מצרכים לרשימת הקניות!` : `🛒 Added ${missing.length} items to shopping list!`);
  };

  content.querySelectorAll("[data-prep-idx]").forEach(cb => cb.onchange = () => {
    const i = Number(cb.dataset.prepIdx); cb.checked ? state.checkedPrep.add(i) : state.checkedPrep.delete(i);
    cb.closest(".check-item").classList.toggle("is-done", cb.checked);
    saveRecipeModalSession();
  });
  content.querySelectorAll("[data-ing-idx]").forEach(cb => cb.onchange = () => {
    const i = Number(cb.dataset.ingIdx); cb.checked ? state.checkedIngs.add(i) : state.checkedIngs.delete(i);
    cb.closest(".check-item").classList.toggle("is-done", cb.checked);
    saveRecipeModalSession();
  });
  content.querySelectorAll("[data-step-idx]").forEach(cb => cb.onchange = () => {
    const i = Number(cb.dataset.stepIdx); cb.checked ? state.checkedSteps.add(i) : state.checkedSteps.delete(i);
    cb.closest(".step-card").classList.toggle("is-done", cb.checked);
    saveRecipeModalSession();
  });
  saveRecipeModalSession();

  content.querySelectorAll("[data-start-timer]").forEach(b => b.onclick = () => startTimer(Number(b.dataset.startTimer) * 60, b.dataset.timerLbl));
  mountAdFreePlayers(content);

  content.querySelectorAll("[data-add-step-vid]").forEach(b => b.onclick = async () => {
    const idx = Number(b.dataset.addStepVid);
    const url = prompt(isHe ? `הדבק קישור סרטון לשלב ${idx + 1}:` : `Paste video link for step ${idx + 1}:`, r.steps[idx].videoUrl || "");
    if (url === null) return;
    const clean = url.trim();
    if (clean) {
      const check = await verifyVideoAvailabilityAndMatch(clean, r.title, r.originalTitle || r.title, { isManual: true });
      if (!check.valid) return showToast("❌ הסרטון אינו זמין או שאינו ניתן להטמעה");
      r.steps[idx].videoUrl = check.url;
    } else {
      r.steps[idx].videoUrl = "";
    }
    await saveRecipeToLibrary(r);
    renderRecipeModalContent();
    showToast(clean ? (isHe ? `🎥 סרטון אומת וצורף לשלב ${idx + 1}!` : `🎥 Video verified & attached!`) : "🗑️ הסרטון הוסר");
  });
  content.querySelectorAll("[data-explain-step]").forEach(b => b.onclick = async () => {
    const idx = Number(b.dataset.explainStep);
    const box = document.getElementById(`stepExplain-${idx}`);
    box.classList.remove("hidden");
    box.textContent = isHe ? "🤖 שף AI מסביר את הטכניקה..." : "🤖 AI Chef is explaining this step...";
    try {
      const promptLang = isHe ? "Hebrew" : "English";
      const { text } = await runAI(`You are a cooking instructor. Explain simply in ${promptLang} (max 4 lines) how to execute this step properly and common mistakes to avoid.`, `Recipe: ${r.title}\nStep: ${r.steps[idx].text}`);
      box.textContent = `👨‍🍳 ${text}`;
    } catch (e) { box.textContent = `❌ ${e.message}`; }
  });
  content.querySelectorAll("[data-sub-ing]").forEach(b => b.onclick = async () => {
    const ingName = b.dataset.subIng;
    showToast(isHe ? `🔄 בודק תחליפים ל-${ingName}...` : `🔄 Finding substitutes for ${ingName}...`);
    try {
      const promptLang = isHe ? "Hebrew" : "English";
      const dietRules = buildDietaryAiRulesText();
      const { text } = await runAI(`Suggest 2-3 accurate home cooking substitutes in ${promptLang} (concise, one line).${dietRules}`, `Substitute for "${ingName}" in "${r.title}"`);
      alert(`🔄 ${ingName}:\n\n${text}`);
    } catch (e) { showToast(`❌ ${e.message}`); }
  });
}

async function openCookingMode(r, startIdx = 0, fromRestore = false) {
  state.cookStepIdx = Math.max(0, Math.min(startIdx, (r?.steps?.length || 1) - 1));
  document.getElementById("cookModeTitle").textContent = `👨‍🍳 ${r.title}`;
  const overlay = document.getElementById("cookingModeOverlay");
  const wasHidden = overlay.classList.contains("hidden");
  overlay.classList.remove("hidden");
  if (wasHidden && !fromRestore) pushNavHistoryEntry("modal", "cookingModeOverlay");
  renderCookStep();
  saveRecipeModalSession();
  try { if ("wakeLock" in navigator) state.wakeLock = await navigator.wakeLock.request("screen"); } catch {}
}

function renderCookStep() {
  const r = state.currentRecipe;
  const steps = r?.steps || [];
  if (!steps.length) return;
  const st = steps[state.cookStepIdx];
  document.getElementById("cookModeCounter").textContent = t("cookStepOf", state.cookStepIdx + 1, steps.length);
  document.getElementById("cookModeStepText").textContent = st.text;
  const extra = document.getElementById("cookModeExtra");
  const mins = detectMinutesInStep(st.text);
  extra.innerHTML = mins > 0 ? `<button class="btn btn-accent" id="btnCookStepTimer">${t("startTimerBtn", mins)}</button>` : "";
  document.getElementById("btnCookStepTimer")?.addEventListener("click", () => startTimer(mins * 60, `${state.settings.lang === "en" ? "Step" : "שלב"} ${state.cookStepIdx + 1}`));
  document.getElementById("cookPrevBtn").disabled = state.cookStepIdx === 0;
  document.getElementById("cookPrevBtn").textContent = t("cookPrev");
  document.getElementById("cookNextBtn").textContent = state.cookStepIdx === steps.length - 1 ? t("cookDone") : t("cookNext");
  saveRecipeModalSession();
}

// 🔔 פתיחת ערוץ שמע וצלצול מטבח ברור (עובד גם במובייל)
function unlockTimerAudio() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!state.timerAudioCtx) state.timerAudioCtx = new AudioCtx();
    if (state.timerAudioCtx.state === "suspended") state.timerAudioCtx.resume().catch(() => {});
    return state.timerAudioCtx;
  } catch { return null; }
}

function playKitchenAlarmBurst() {
  try {
    const ctx = unlockTimerAudio();
    if (!ctx) return;
    const notes = [880, 1174.66, 1318.51, 1760]; // A5 -> D6 -> E6 -> A6
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.14);
      const t0 = ctx.currentTime + i * 0.14;
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.exponentialRampToValueAtTime(0.26, t0 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.58);
    });
  } catch {}
}

function stopTimerAlarmAndHide() {
  clearInterval(state.timerInterval);
  clearInterval(state.timerRingInterval);
  state.timerInterval = null;
  state.timerRingInterval = null;
  state.timerEndAt = 0;
  state.timerLeftSec = 0;
  const dock = document.getElementById("timerDock");
  if (dock) {
    dock.classList.add("hidden");
    dock.classList.remove("is-finished");
  }
  const stopBtn = document.getElementById("timerStopBtn");
  if (stopBtn) stopBtn.textContent = "✕";
  saveSessionState({ activeTimer: null });
}

function triggerTimerFinished(label) {
  clearInterval(state.timerInterval);
  clearInterval(state.timerRingInterval);
  state.timerInterval = null;
  state.timerEndAt = 0;
  state.timerLeftSec = 0;
  saveSessionState({ activeTimer: null });

  const isHe = state.settings.lang !== "en";
  const dock = document.getElementById("timerDock");
  const lblEl = document.getElementById("timerLabel");
  const dispEl = document.getElementById("timerDisplay");
  const stopBtn = document.getElementById("timerStopBtn");

  if (dock && lblEl && dispEl) {
    dock.classList.remove("hidden");
    dock.classList.add("is-finished");
    lblEl.textContent = label || t("timerTitle");
    dispEl.textContent = isHe ? "🔔 הזמן הסתיים!" : "🔔 Time's Up!";
    if (stopBtn) stopBtn.textContent = isHe ? "✓ סגור" : "✓ Done";
  }

  // צלצול חוזר 4 פעמים (כל 1.7 שניות) עד לחיצה על סגור
  let rings = 0;
  playKitchenAlarmBurst();
  if (navigator.vibrate) navigator.vibrate([260, 120, 260, 120, 400]);
  state.timerRingInterval = setInterval(() => {
    rings++;
    if (rings >= 4) {
      clearInterval(state.timerRingInterval);
      state.timerRingInterval = null;
      return;
    }
    playKitchenAlarmBurst();
    if (navigator.vibrate) navigator.vibrate([240, 100, 240]);
  }, 1700);

  const msg = isHe ? `🔔 הטיימר הסתיים: ${label}!` : `🔔 Timer finished: ${label}!`;
  showToast(msg);

  // התראת מערכת קטנה אם ניתנה הרשאה
  if ("Notification" in window && Notification.permission === "granted") {
    try {
      new Notification("Meir Taste Lab 🔔", { body: msg, icon: "./icon.png" });
    } catch {}
  }
}

function startTimer(sec, label, existingEndAt = null) {
  clearInterval(state.timerInterval);
  clearInterval(state.timerRingInterval);
  unlockTimerAudio();

  // מבקש הרשאת התראות בצורה עדינה בהפעלת הטיימר הראשונה
  if (!existingEndAt && "Notification" in window && Notification.permission === "default") {
    Notification.requestPermission().catch(() => {});
  }

  const endAt = existingEndAt || (Date.now() + Math.max(1, Number(sec) || 60) * 1000);
  state.timerEndAt = endAt;
  state.timerLabel = label || t("timerTitle");
  saveSessionState({ activeTimer: { endAt: state.timerEndAt, label: state.timerLabel } });

  const dock = document.getElementById("timerDock");
  const stopBtn = document.getElementById("timerStopBtn");
  dock.classList.remove("hidden", "is-finished");
  if (stopBtn) stopBtn.textContent = "✕";
  document.getElementById("timerLabel").textContent = state.timerLabel;

  const paint = () => {
    const remSec = Math.max(0, Math.ceil((state.timerEndAt - Date.now()) / 1000));
    state.timerLeftSec = remSec;
    if (remSec <= 0) {
      triggerTimerFinished(state.timerLabel);
      return;
    }
    const m = String(Math.floor(remSec / 60)).padStart(2, "0");
    const s = String(remSec % 60).padStart(2, "0");
    document.getElementById("timerDisplay").textContent = `${m}:${s}`;
  };

  paint();
  state.timerInterval = setInterval(paint, 500);
}
// =========================================================================
// 🃏 Rendering Cards, Favorites & Shopping List
// =========================================================================
function renderRecipeCardHtml(r) {
  const isLiked = normalizeChoiceTag(state.savedRecipes[r.id]?.favTag) === "like";
  const totalMins = (Number(r.prepTime) || 0) + (Number(r.cookTime) || 0);
  return `
    <article class="recipe-card">
      <div class="recipe-img-wrap" data-open-rec="${esc(r.id)}">
        <img src="${esc(r.image || './icon.png')}" alt="${esc(r.title)}" loading="lazy" />
        <div class="recipe-badges-top">
          <span class="badge badge-gold">${esc(catLabel(r.category))}</span>
          ${r.videoUrl ? `<span class="badge badge-blue">${t("videoBadge")}</span>` : ""}
        </div>
      </div>
      <div class="recipe-body">
        <h3 class="recipe-title" data-open-rec="${esc(r.id)}">${esc(r.title)}</h3>
        ${getEnglishSubtitle(r) ? `<div class="recipe-en-sub" dir="ltr">${esc(getEnglishSubtitle(r))}</div>` : ""}
        ${r.description ? `<p class="recipe-desc">${esc(r.description)}</p>` : ""}
        <div class="recipe-meta-row">
          ${totalMins ? `<span>⏱️ ${totalMins} ${t("mins")}</span>` : ""}
          <span>🍽️ ${r.servings || 4} ${t("servingsLbl")}</span>
          ${r.area ? `<span>🌍 ${esc(areaLabel(r.area))}</span>` : ""}
        </div>
        <div class="recipe-card-actions">
          <button class="btn btn-xs btn-primary" data-open-rec="${esc(r.id)}">${t("openRecipe")}</button>
          <button class="btn btn-xs ${isLiked ? 'btn-success' : 'btn-glass'}" data-quick-like="${esc(r.id)}" title="${t("tagLike")}" style="flex:0 0 auto;">${isLiked ? '💚' : '🤍'}</button>
        </div>
      </div>
    </article>
  `;
}

function bindCardButtons(container, list) {
  const map = new Map(list.map(r => [r.id, r]));
  container.querySelectorAll("[data-open-rec]").forEach(el => {
    el.onclick = () => { const r = map.get(el.dataset.openRec); if (r) openRecipeModal(r); };
  });
  container.querySelectorAll("[data-quick-like]").forEach(btn => {
    btn.onclick = async () => {
      const raw = map.get(btn.dataset.quickLike);
      if (!raw) return;
      const isHe = state.settings.lang !== "en";
      const existing = state.savedRecipes[raw.id];
      if (normalizeChoiceTag(existing?.favTag) === "like") {
        existing.favTag = "saved";
        await saveRecipeToLibrary(existing);
        showToast(isHe ? "הוסר מ'אהבתי'" : "Removed from Liked");
      } else {
        const full = await ensureFullRecipeLoaded(raw);
        await saveRecipeToLibrary({ ...full, isFavorite: Boolean(existing?.isFavorite), favTag: "like" });
        showToast(isHe ? "💚 נשמר ב'אהבתי'!" : "💚 Saved to Liked!");
      }
      renderDiscoverGrid(); renderFavoritesGrid();
    };
  });
}

function renderDiscoverGrid() {
  const sort = document.getElementById("globalSortSelect").value;
  let list = hasActiveDietaryFilters()
    ? state.discoverList.filter(isRecipeAllowedByDietary)
    : [...state.discoverList];
  if (sort === "fast") list.sort((a, b) => ((a.prepTime || 15) + (a.cookTime || 30)) - ((b.prepTime || 15) + (b.cookTime || 30)));
  if (sort === "title") list.sort((a, b) => (a.title || "").localeCompare(b.title || "", state.settings.lang === "en" ? "en" : "he"));
  const grid = document.getElementById("discoverGrid");
  grid.innerHTML = list.length ? list.map(renderRecipeCardHtml).join("") : `<div class="muted-text">${t("noRecipesFound")}</div>`;
  bindCardButtons(grid, list);
  tryApplyPendingScroll();
}

function normalizeChoiceTag(tag) {
  if (tag === "favorite" || tag === "want") return "like";
  return tag || "saved";
}

function getChoiceBadgeMeta(tag, isHe) {
  const clean = normalizeChoiceTag(tag);
  const map = {
    like: { cls: "badge-fav", label: isHe ? "💚 אהבתי" : "💚 Liked" },
    cooked: { cls: "badge-cooked", label: isHe ? "👨‍🍳 הכנתי" : "👨‍🍳 Cooked" },
    nope: { cls: "badge-nope", label: isHe ? "❌ לא בשבילי" : "❌ Nope" },
    hide: { cls: "badge-hide", label: isHe ? "🚫 מוסתר" : "🚫 Hidden" }
  };
  return map[clean] || { cls: "badge", label: isHe ? "📚 שמור" : "📚 Saved" };
}

function renderFavoritesGrid() {
  const isHe = state.settings.lang !== "en";
  const all = Object.values(state.savedRecipes);
  const isMineRec = (r) => Boolean(r.isMine || r.source === "mine" || r.source === "ai");

  const counts = { allChoices: all.length, starred: 0, like: 0, cooked: 0, mine: 0, nope: 0, hide: 0 };
  all.forEach(r => {
    const tag = normalizeChoiceTag(r.favTag);
    if (r.isFavorite) counts.starred++;
    if (tag === "like") counts.like++;
    if (tag === "cooked") counts.cooked++;
    if (tag === "nope") counts.nope++;
    if (tag === "hide") counts.hide++;
    if (isMineRec(r)) counts.mine++;
  });
  Object.entries(counts).forEach(([k, v]) => { const el = document.getElementById(`cnt-fav-${k}`); if (el) el.textContent = v; });

  const statsHost = document.getElementById("choicesStatsPills");
  if (statsHost) {
    statsHost.innerHTML = `
      <span class="badge">📋 ${isHe ? "הכל" : "Total"}: ${counts.allChoices}</span>
      <span class="badge badge-gold">⭐ ${counts.starred}</span>
      <span class="badge badge-fav">💚 ${counts.like}</span>
      <span class="badge badge-cooked">👨‍🍳 ${counts.cooked}</span>
      <span class="badge">📝 ${counts.mine}</span>
      <span class="badge badge-nope">❌ ${counts.nope}</span>
      <span class="badge badge-hide">🚫 ${counts.hide}</span>
    `;
  }

  const q = (document.getElementById("favSearchInput")?.value || "").trim().toLowerCase();
  const sortBy = document.getElementById("favSortSelect")?.value || "updated";

  let baseFiltered = all.filter(r => {
    const tag = normalizeChoiceTag(r.favTag);
    if (state.activeFavCat === "starred" && !r.isFavorite) return false;
    if (state.activeFavCat === "mine" && !isMineRec(r)) return false;
    if (["like", "cooked", "nope", "hide"].includes(state.activeFavCat) && tag !== state.activeFavCat) return false;
    if (!q) return true;
    return (r.title + " " + (r.originalTitle || "") + " " + (r.description || "") + " " + (r.area || "") + " " + (r.ingredients || []).map(i => i.name).join(" ")).toLowerCase().includes(q);
  });

  const enforceSavedDiet = hasActiveDietaryFilters() && state.settings.filterSaved !== false && !state.bypassSavedDietary;
  let hiddenByDiet = 0;
  let filtered = baseFiltered.filter(r => {
    if (!enforceSavedDiet) return true;
    const ok = isRecipeAllowedByDietary(r);
    if (!ok) hiddenByDiet++;
    return ok;
  });

  filtered.sort((a, b) => {
    if (sortBy === "rating") return (Number(b.userRating) || 0) - (Number(a.userRating) || 0);
    if (sortBy === "fast") return ((Number(a.prepTime) || 15) + (Number(a.cookTime) || 25)) - ((Number(b.prepTime) || 15) + (Number(b.cookTime) || 25));
    if (sortBy === "title") return (a.title || "").localeCompare(b.title || "", isHe ? "he" : "en");
    return String(b.updatedAt || "").localeCompare(String(a.updatedAt || ""));
  });

  const grid = document.getElementById("favoritesGrid");
  document.getElementById("favDietNotice")?.remove();
  if (hasActiveDietaryFilters() && state.settings.filterSaved !== false && (hiddenByDiet > 0 || state.bypassSavedDietary)) {
    const notice = document.createElement("div");
    notice.id = "favDietNotice";
    notice.className = "dietary-hidden-notice";
    notice.innerHTML = state.bypassSavedDietary
      ? `<span>👁️ ${isHe ? "מציג זמנית גם מתכונים שאינם תואמים לסינון הכשרות/האלרגיות." : "Temporarily showing recipes outside your kosher/allergy filters."}</span>
         <button type="button" id="btnToggleSavedDietBypass" class="btn btn-xs btn-accent">🛡️ ${isHe ? "החזר סינון" : "Re-enable Filter"}</button>`
      : `<span>🛡️ ${isHe ? `הוסתרו ${hiddenByDiet} מתכונים שלא תואמים לסינון הכשרות/האלרגיות שלך.` : `${hiddenByDiet} saved recipes hidden by your kosher/allergy filters.`}</span>
         <button type="button" id="btnToggleSavedDietBypass" class="btn btn-xs btn-glass">👁️ ${isHe ? "הצג זמנית" : "Show Anyway"}</button>`;
    grid.parentNode.insertBefore(notice, grid);
    document.getElementById("btnToggleSavedDietBypass").onclick = () => {
      state.bypassSavedDietary = !state.bypassSavedDietary;
      renderFavoritesGrid();
    };
  }

  grid.innerHTML = filtered.length ? filtered.map(r => {
    const tag = normalizeChoiceTag(r.favTag);
    const statusBadge = getChoiceBadgeMeta(tag, isHe);
    const totalMins = (Number(r.prepTime) || 0) + (Number(r.cookTime) || 0);
    const dietWarning = hasActiveDietaryFilters() && !isRecipeAllowedByDietary(r);
    return `
    <article class="recipe-card">
      <div class="recipe-img-wrap" data-open-rec="${esc(r.id)}">
        <img src="${esc(r.image || './icon.png')}" alt="${esc(r.title)}" loading="lazy" />
        <div class="recipe-badges-top">
          <div style="display:flex;gap:4px;flex-wrap:wrap;">
            ${r.isFavorite ? `<span class="badge badge-gold">⭐ ${isHe ? "מועדף" : "Fav"}</span>` : ""}
            <span class="badge ${statusBadge.cls}">${statusBadge.label}</span>
            ${dietWarning ? `<span class="badge badge-nope">⚠️ ${isHe ? "חורג מסינון" : "Filter Alert"}</span>` : ""}
          </div>
          ${r.userRating ? `<span class="badge badge-gold">★ ${r.userRating}/10</span>` : `<span class="badge">${esc(catLabel(r.category))}</span>`}
        </div>
      </div>
      <div class="recipe-body">
        <h3 class="recipe-title" data-open-rec="${esc(r.id)}">${esc(r.title)}</h3>
        ${getEnglishSubtitle(r) ? `<div class="recipe-en-sub" dir="ltr">${esc(getEnglishSubtitle(r))}</div>` : ""}
        ${r.description ? `<p class="recipe-desc">${esc(r.description)}</p>` : ""}
        <div class="recipe-meta-row">
          ${totalMins ? `<span>⏱️ ${totalMins} ${t("mins")}</span>` : ""}
          <span>🍽️ ${r.servings || 4} ${t("servingsLbl")}</span>
          ${(r.ingredients || []).length ? `<span>🧺 ${r.ingredients.length}</span>` : ""}
        </div>
        <div class="recipe-card-actions">
          <select class="input-glass" style="padding:4px 6px;font-size:0.75rem;flex:1;" data-move-tag="${esc(r.id)}">
            <option value="like" ${tag === "like" ? "selected" : ""}>💚 ${isHe ? "אהבתי" : "Liked"}</option>
            <option value="cooked" ${tag === "cooked" ? "selected" : ""}>👨‍🍳 ${isHe ? "הכנתי" : "Cooked"}</option>
            <option value="nope" ${tag === "nope" ? "selected" : ""}>❌ ${isHe ? "לא בשבילי" : "Nope"}</option>
            <option value="hide" ${tag === "hide" ? "selected" : ""}>🚫 ${isHe ? "מוסתר" : "Hidden"}</option>
          </select>
          <button class="btn btn-xs btn-glass" data-dl-rec="${esc(r.id)}" title="${t("downloadSingleTxtBtn")}" style="flex:0 0 auto;">📄</button>
          <button class="btn btn-xs btn-primary" data-open-rec="${esc(r.id)}" style="flex:0 0 auto;">${t("openShort")}</button>
          <button class="btn btn-xs btn-danger" data-del-rec="${esc(r.id)}" style="flex:0 0 auto;">🗑️</button>
        </div>
      </div>
    </article>`;
  }).join("") : `<div class="muted-text" style="padding:20px;">${t("emptyFav")}</div>`;

  bindCardButtons(grid, filtered);
  grid.querySelectorAll("[data-dl-rec]").forEach(btn => {
    btn.onclick = () => {
      const rec = state.savedRecipes[btn.dataset.dlRec];
      if (rec) exportSingleRecipeTxt(rec, 1);
    };
  });
  grid.querySelectorAll("[data-move-tag]").forEach(sel => {
    sel.onchange = async () => {
      const rec = state.savedRecipes[sel.dataset.moveTag];
      if (!rec) return;
      rec.favTag = sel.value;
      await saveRecipeToLibrary(rec);
      renderFavoritesGrid();
      showToast(isHe ? "✅ הבחירה עודכנה וסונכרנה לענן" : "✅ Choice updated & synced");
    };
  });
  grid.querySelectorAll("[data-del-rec]").forEach(btn => {
    btn.onclick = async () => {
      const id = btn.dataset.delRec;
      const backup = { ...state.savedRecipes[id] };
      delete state.savedRecipes[id];
      saveLocal(KEYS.SAVED, state.savedRecipes);
      if (state.user && state.isApproved && state.db) deleteDoc(doc(state.db, "users", state.user.uid, "recipes", id)).catch(() => {});
      renderFavoritesGrid();
      showToast(`${isHe ? "נמחק" : "Deleted"}: ${backup.title}`, () => saveRecipeToLibrary(backup));
    };
  });

  // תרגום אוטומטי ברקע לכרטיסים שמורים שמופיעים בשפה אחרת מהשפה הנבחרת
  const targetLang = state.settings.lang;
  const untranslatedFavs = filtered.filter(r => needsTranslationTo(r.title, targetLang) || needsTranslationTo(r.description, targetLang));
  if (untranslatedFavs.length && !renderFavoritesGrid._translating) {
    renderFavoritesGrid._translating = true;
    Promise.all(untranslatedFavs.slice(0, 12).map(async (r) => {
      if (!r._origCard) r._origCard = { title: r.title, description: r.description, area: r.area };
      if (needsTranslationTo(r.title, targetLang)) r.title = await translateTextSmart(r.title, targetLang);
      if (needsTranslationTo(r.description, targetLang)) r.description = await translateTextSmart(r.description, targetLang);
    })).then(() => {
      renderFavoritesGrid._translating = false;
      if (state.activeView === "favorites") renderFavoritesGrid();
    });
  }
  tryApplyPendingScroll();
}

function renderShoppingList() {
  const el = document.getElementById("shoppingListContainer");
  const pendingCount = state.shoppingList.filter(i => !i.done).length;
  const badge = document.getElementById("headerCartBadge");
  badge.textContent = pendingCount;
  badge.classList.toggle("hidden", pendingCount === 0);

  if (!state.shoppingList.length) {
    el.innerHTML = `<p class="muted-text" style="text-align:center;padding:24px;">רשימת הקניות ריקה 🛒 — פתח מתכון ולחץ "שלח חסרים לרשימת הקניות".</p>`;
    return;
  }
  el.innerHTML = state.shoppingList.map((it, idx) => `
    <div class="check-item ${it.done ? 'is-done' : ''}">
      <input type="checkbox" data-shop-toggle="${idx}" ${it.done ? 'checked' : ''} />
      <div class="item-txt">
        <strong>${esc(it.text)}</strong>
        ${it.fromRecipe ? `<div style="font-size:0.74rem;color:var(--text-muted);">מתוך: ${esc(it.fromRecipe)}</div>` : ""}
      </div>
      <button class="btn btn-xs btn-danger" data-shop-del="${idx}">✕</button>
    </div>
  `).join("");

  el.querySelectorAll("[data-shop-toggle]").forEach(cb => cb.onchange = () => {
    state.shoppingList[Number(cb.dataset.shopToggle)].done = cb.checked;
    saveShoppingAndSync();
  });
  el.querySelectorAll("[data-shop-del]").forEach(b => b.onclick = () => {
    state.shoppingList.splice(Number(b.dataset.shopDel), 1);
    saveShoppingAndSync();
  });
}

// =========================================================================
// ☁️ Firebase Cloud Sync (Isolated per UID + API Keys + Admin Panel)
// =========================================================================
function getFbCfg() {
  if (state.settings.firebaseConfig?.apiKey && state.settings.firebaseConfig?.projectId) return state.settings.firebaseConfig;
  if (DEFAULT_FIREBASE_CONFIG.apiKey && DEFAULT_FIREBASE_CONFIG.projectId) return DEFAULT_FIREBASE_CONFIG;
  return null;
}

async function saveRecipeToLibrary(recipe) {
  const clean = JSON.parse(JSON.stringify({ ...recipe, updatedAt: new Date().toISOString() }));
  state.savedRecipes[clean.id] = clean;
  saveLocal(KEYS.SAVED, state.savedRecipes);
  renderFavoritesGrid();
  if (state.user && state.isApproved && state.db) {
    await setDoc(doc(state.db, "users", state.user.uid, "recipes", clean.id), clean, { merge: true }).catch(console.error);
  }
}

function saveShoppingAndSync() {
  saveLocal(KEYS.SHOPPING, state.shoppingList);
  renderShoppingList();
  saveUserProfileToCloud();
}

async function saveUserProfileToCloud(force = false) {
  if (!state.user || !state.isApproved || !state.db) return;
  if (!state.cloudLoaded && !force) return;
  await setDoc(doc(state.db, "users", state.user.uid), {
    settings: state.settings,
    shoppingList: state.shoppingList,
    seenIds: Array.from(state.seenIds).slice(-1200),
    updatedAt: new Date().toISOString()
  }, { merge: true }).catch(console.error);
}

function initFirebase() {
  const cfg = getFbCfg();
  if (!cfg) { renderAccountUI(); return; }
  try {
    state.fbApp = initializeApp(cfg);
    state.auth = getAuth(state.fbApp);
    try { state.db = initializeFirestore(state.fbApp, { localCache: persistentLocalCache() }); }
    catch { state.db = initializeFirestore(state.fbApp, { localCache: memoryLocalCache() }); }

    subscribeCmsFromCloud();
    getRedirectResult(state.auth).then(res => {
      if (res?.user) { localStorage.removeItem(KEYS.LOCAL_BYPASS); showToast("✅ התחברת בהצלחה עם Google!"); }
    }).catch(() => {});

    onAuthStateChanged(state.auth, async (u) => {
      state.user = u;
      state.isApproved = false;
      state.isAdmin = Boolean(u && ADMIN_EMAILS.includes((u.email || "").toLowerCase()));
      state.cloudLoaded = false;
      if (state.unsubUser) { state.unsubUser(); state.unsubUser = null; }
      if (state.unsubRecipes) { state.unsubRecipes(); state.unsubRecipes = null; }
      if (state.unsubAdmin) { state.unsubAdmin(); state.unsubAdmin = null; }

      if (!u) {
        renderAccountUI();
        updateCmsAdminVisibility();
        if (!localStorage.getItem(KEYS.LOCAL_BYPASS)) document.getElementById("authGate").classList.remove("hidden");
        return;
      }

      const email = u.email.toLowerCase();
      const accessRef = doc(state.db, "allowedUsers", email);
      if (state.isAdmin) {
        state.isApproved = true;
        setDoc(accessRef, { email, uid: u.uid, displayName: u.displayName || "", status: "approved", updatedAt: new Date().toISOString() }, { merge: true }).catch(() => {});
        startAdminListener();
      } else {
        const snap = await getDoc(accessRef).catch(() => null);
        if (snap?.exists() && snap.data().status === "approved") {
          state.isApproved = true;
        } else {
          if (!snap?.exists()) {
            await setDoc(accessRef, { email, uid: u.uid, displayName: u.displayName || "", status: "pending", requestedAt: new Date().toISOString() }).catch(() => {});
          }
          document.getElementById("authStatusMsg").textContent = "⏳ החשבון ממתין לאישור מנהל האתר.";
          document.getElementById("authStatusMsg").classList.remove("hidden");
          document.getElementById("btnGateSignOut").classList.remove("hidden");
          document.getElementById("authGate").classList.remove("hidden");
          renderAccountUI();
          return;
        }
      }

      document.getElementById("authGate").classList.add("hidden");
      startCloudListeners(u.uid);
      subscribeCmsFromCloud();
      updateCmsAdminVisibility();
      renderAccountUI();
    });
  } catch (err) { console.error(err); }
}

function startCloudListeners(uid) {
  state.unsubUser = onSnapshot(doc(state.db, "users", uid), (snap) => {
    state.cloudLoaded = true;
    if (snap.exists() && !snap.metadata.hasPendingWrites) {
      const d = snap.data();
      if (d.settings) {
        const prevLang = state.settings.lang;
        const prevDietSig = JSON.stringify([state.settings.kosherMode, state.settings.noFishDairy, state.settings.allergies, state.settings.customExclusions, state.settings.filterSaved]);
        state.settings = {
          lang: d.settings.lang === "en" ? "en" : (d.settings.lang === "he" ? "he" : state.settings.lang),
          aiTranslate: d.settings.aiTranslate !== undefined ? d.settings.aiTranslate : state.settings.aiTranslate,
          adFreeVideo: d.settings.adFreeVideo !== undefined ? Boolean(d.settings.adFreeVideo) : state.settings.adFreeVideo,
          kosherMode: d.settings.kosherMode !== undefined ? d.settings.kosherMode : state.settings.kosherMode,
          noFishDairy: d.settings.noFishDairy !== undefined ? Boolean(d.settings.noFishDairy) : state.settings.noFishDairy,
          allergies: Array.isArray(d.settings.allergies) ? d.settings.allergies : state.settings.allergies,
          customExclusions: d.settings.customExclusions !== undefined ? d.settings.customExclusions : state.settings.customExclusions,
          filterSaved: d.settings.filterSaved !== undefined ? d.settings.filterSaved : state.settings.filterSaved,
          geminiKey: d.settings.geminiKey || state.settings.geminiKey,
          groqKey: d.settings.groqKey || state.settings.groqKey,
          openrouterKey: d.settings.openrouterKey || state.settings.openrouterKey,
          spoonacularKey: d.settings.spoonacularKey || state.settings.spoonacularKey,
          youtubeKey: d.settings.youtubeKey || state.settings.youtubeKey,
          firebaseConfig: state.settings.firebaseConfig || d.settings.firebaseConfig,
          updatedAt: d.settings.updatedAt || new Date().toISOString()
        };
        saveLocal(KEYS.SETTINGS, state.settings);
        populateSettingsUI();
        const nextDietSig = JSON.stringify([state.settings.kosherMode, state.settings.noFishDairy, state.settings.allergies, state.settings.customExclusions, state.settings.filterSaved]);
        if (prevLang !== state.settings.lang || prevDietSig !== nextDietSig) {
          refreshCustomExclusionsEn().then(() => {
            if (prevLang !== state.settings.lang) applyLanguage();
            else renderActiveDietaryBanner();
            state.deck = [];
            refillSwipeDeck();
            fetchGlobalRecipes({ category: state.activeDiscoverCat, area: document.getElementById("globalAreaSelect")?.value || "" });
            renderFavoritesGrid();
          });
        }
      }
      if (Array.isArray(d.shoppingList)) {
        state.shoppingList = d.shoppingList;
        saveLocal(KEYS.SHOPPING, state.shoppingList);
        renderShoppingList();
      }
      if (Array.isArray(d.seenIds)) {
        d.seenIds.forEach(id => state.seenIds.add(id));
        saveLocal(KEYS.SWIPE_MEM, Array.from(state.seenIds).slice(-1200));
      }
    } else if (!snap.exists()) {
      saveUserProfileToCloud(true);
    }
  });

  let initialRecipesPulled = false;
  state.unsubRecipes = onSnapshot(collection(state.db, "users", uid, "recipes"), (snap) => {
    const cloudIds = new Set();
    snap.docs.forEach(d => {
      cloudIds.add(d.id);
      const remote = d.data();
      const local = state.savedRecipes[d.id];
      if (!local || String(remote.updatedAt || "") >= String(local.updatedAt || "")) {
        state.savedRecipes[d.id] = remote;
      }
    });
    if (initialRecipesPulled) {
      snap.docChanges().forEach(ch => {
        if (ch.type === "removed") delete state.savedRecipes[ch.doc.id];
      });
    } else {
      initialRecipesPulled = true;
      // דוחף אוטומטית לענן בחירות שנוצרו מקומית לפני ההתחברות
      Object.values(state.savedRecipes).forEach(rec => {
        if (rec?.id && !cloudIds.has(rec.id)) {
          setDoc(doc(state.db, "users", uid, "recipes", rec.id), JSON.parse(JSON.stringify(rec)), { merge: true }).catch(() => {});
        }
      });
    }
    saveLocal(KEYS.SAVED, state.savedRecipes);
    renderFavoritesGrid();
  });
}

function startAdminListener() {
  document.getElementById("adminUsersPanel").classList.remove("hidden");
  state.unsubAdmin = onSnapshot(collection(state.db, "allowedUsers"), (snap) => {
    const list = snap.docs.map(d => ({ emailId: d.id, ...d.data() }));
    const host = document.getElementById("adminUsersList");
    host.innerHTML = list.map(u => `
      <div class="check-item" style="justify-content:space-between;align-items:center;flex-wrap:wrap;">
        <div><strong>${esc(u.displayName || u.emailId)}</strong> <span class="badge ${u.status === 'approved' ? 'badge-green' : 'badge-gold'}">${esc(u.status)}</span><div class="muted-text" dir="ltr">${esc(u.emailId)}</div></div>
        <div class="btn-row">
          ${u.status !== "approved" ? `<button class="btn btn-xs btn-success" data-adm-ok="${esc(u.emailId)}">✅ אשר</button>` : ""}
          ${!ADMIN_EMAILS.includes(u.emailId) ? `<button class="btn btn-xs btn-danger" data-adm-no="${esc(u.emailId)}">🚫 חסום</button>` : ""}
        </div>
      </div>
    `).join("");
    host.querySelectorAll("[data-adm-ok]").forEach(b => b.onclick = () => setDoc(doc(state.db, "allowedUsers", b.dataset.admOk), { status: "approved", updatedAt: new Date().toISOString() }, { merge: true }));
    host.querySelectorAll("[data-adm-no]").forEach(b => b.onclick = () => setDoc(doc(state.db, "allowedUsers", b.dataset.admNo), { status: "rejected", updatedAt: new Date().toISOString() }, { merge: true }));
  });
}

function renderAccountUI() {
  const isHe = state.settings.lang !== "en";
  const badge = document.getElementById("syncBadge");
  const av = document.getElementById("headerAvatarImg");
  const fb = document.getElementById("headerAvatarFallback");
  if (state.user) {
    badge.className = `sync-badge ${state.isApproved ? 'synced' : 'pending'}`;
    badge.textContent = state.isApproved ? t("syncSynced") : t("syncPending");
    if (state.user.photoURL) { av.src = state.user.photoURL; av.classList.remove("hidden"); fb.classList.add("hidden"); }
    document.getElementById("accountUserBox").innerHTML = isHe
      ? `מחובר כ-<strong>${esc(state.user.displayName || state.user.email)}</strong> (${esc(state.user.email)})${state.isAdmin ? " • 👑 אדמין" : ""}`
      : `Signed in as <strong>${esc(state.user.displayName || state.user.email)}</strong> (${esc(state.user.email)})${state.isAdmin ? " • 👑 Admin" : ""}`;
    document.getElementById("btnGoogleSignIn").classList.add("hidden");
    document.getElementById("btnGoogleSignOut").classList.remove("hidden");
    document.getElementById("btnForceSync").classList.toggle("hidden", !state.isApproved);
  } else {
    badge.className = "sync-badge";
    badge.textContent = t("syncLocal");
    av.classList.add("hidden"); fb.classList.remove("hidden");
    document.getElementById("accountUserBox").textContent = isHe
      ? "התחבר עם Google כדי לסנכרן הכל לענן (מתכונים, קניות, שפה ומפתחות API)."
      : "Sign in with Google to sync everything to the cloud (recipes, shopping list, language & API keys).";
    document.getElementById("btnGoogleSignIn").classList.remove("hidden");
    document.getElementById("btnGoogleSignOut").classList.add("hidden");
    document.getElementById("btnForceSync").classList.add("hidden");
  }
}

function updateApiKeyStatusDots() {
  const isHe = state.settings.lang !== "en";
  const pairs = [
    ["status-gemini", state.settings.geminiKey],
    ["status-groq", state.settings.groqKey],
    ["status-spoonacular", state.settings.spoonacularKey],
    ["status-youtube", state.settings.youtubeKey],
    ["status-openrouter", state.settings.openrouterKey]
  ];
  pairs.forEach(([id, val]) => {
    const el = document.getElementById(id);
    if (!el) return;
    const ok = Boolean((val || "").trim());
    el.className = `api-status-dot ${ok ? "active" : "empty"}`;
    el.textContent = ok ? (isHe ? "● מוזן" : "● Saved") : (isHe ? "○ לא מוזן" : "○ Empty");
  });
}

function populateSettingsUI() {
  if (document.getElementById("settingLang")) document.getElementById("settingLang").value = state.settings.lang || "he";
  if (document.getElementById("settingAiTranslate")) document.getElementById("settingAiTranslate").checked = state.settings.aiTranslate !== false;
  if (document.getElementById("settingKosherMode")) document.getElementById("settingKosherMode").value = state.settings.kosherMode || "none";
  if (document.getElementById("settingCustomExclusions")) document.getElementById("settingCustomExclusions").value = state.settings.customExclusions || "";
  if (document.getElementById("settingNoFishDairy")) document.getElementById("settingNoFishDairy").checked = Boolean(state.settings.noFishDairy);
  if (document.getElementById("settingFilterSaved")) document.getElementById("settingFilterSaved").checked = state.settings.filterSaved !== false;
  if (document.getElementById("settingAdFreeVideo")) document.getElementById("settingAdFreeVideo").checked = state.settings.adFreeVideo !== false;
  const activeAllergies = new Set(state.settings.allergies || []);
  document.querySelectorAll("#settingAllergiesGrid .allergy-chip").forEach(btn => {
    btn.classList.toggle("active", activeAllergies.has(btn.dataset.allergy));
  });
  renderActiveDietaryBanner();
  document.getElementById("inpGeminiKey").value = state.settings.geminiKey || "";
  document.getElementById("inpGroqKey").value = state.settings.groqKey || "";
  document.getElementById("inpOpenRouterKey").value = state.settings.openrouterKey || "";
  document.getElementById("inpSpoonacularKey").value = state.settings.spoonacularKey || "";
  if (document.getElementById("inpYoutubeKey")) document.getElementById("inpYoutubeKey").value = state.settings.youtubeKey || "";
  document.getElementById("inpFirebaseCfg").value = state.settings.firebaseConfig ? JSON.stringify(state.settings.firebaseConfig, null, 2) : "";
  updateApiKeyStatusDots();
}

// =========================================================================
// 🧭 Navigation, Backup, Events & Boot
// =========================================================================
// =========================================================================
// 🔙 מנוע כפתור "חזור" למובייל ולמחשב (חוזר עד "גלה" ← לחיצה כפולה ליציאה)
// =========================================================================
let navViewStack = ["swipe"];
let backExitArmedUntil = 0;
let backRearmTimer = null;
let backNavSeq = 1;
let hasUserActivatedGuard = false;
let suppressNextPopstate = 0;

function ensureBackGuardOnUserGesture() {
  if (Date.now() < backExitArmedUntil) {
    backExitArmedUntil = 0;
    clearTimeout(backRearmTimer);
  }
  if (hasUserActivatedGuard) return;
  hasUserActivatedGuard = true;
  try {
    history.pushState({ mccGuard: true, seq: ++backNavSeq }, "", location.href);
    if (state.activeView !== "swipe") {
      history.pushState({ mccView: state.activeView, seq: ++backNavSeq }, "", location.href);
    }
    if (!document.getElementById("recipeModalOverlay")?.classList.contains("hidden")) {
      history.pushState({ mccModal: "recipeModalOverlay", seq: ++backNavSeq }, "", location.href);
    }
    if (!document.getElementById("cookingModeOverlay")?.classList.contains("hidden")) {
      history.pushState({ mccModal: "cookingModeOverlay", seq: ++backNavSeq }, "", location.href);
    }
  } catch {}
}

function pushNavHistoryEntry(kind, value) {
  if (!hasUserActivatedGuard) ensureBackGuardOnUserGesture();
  try {
    if (kind === "view" && history.state?.mccModal) {
      history.replaceState({ mccView: value, seq: ++backNavSeq }, "", location.href);
      return;
    }
    const payload = kind === "modal"
      ? { mccModal: value, seq: ++backNavSeq }
      : { mccView: value, seq: ++backNavSeq };
    history.pushState(payload, "", location.href);
  } catch {}
}

function popModalHistoryIfTop(modalId) {
  if (history.state?.mccModal === modalId) {
    suppressNextPopstate++;
    try { history.back(); } catch { suppressNextPopstate = Math.max(0, suppressNextPopstate - 1); }
  }
}

function keepBackGuardAliveIfRoot() {
  if (history.state?.mccRoot) {
    hasUserActivatedGuard = false;
    try {
      history.pushState({ mccGuard: true, seq: ++backNavSeq }, "", location.href);
      hasUserActivatedGuard = true;
    } catch {}
  }
}

function initAppBackNavigation() {
  try { history.replaceState({ mccRoot: true }, "", location.href); } catch {}

  window.addEventListener("pointerdown", ensureBackGuardOnUserGesture, { passive: true });
  window.addEventListener("touchend", ensureBackGuardOnUserGesture, { passive: true });
  window.addEventListener("click", ensureBackGuardOnUserGesture, { passive: true });
  window.addEventListener("keydown", ensureBackGuardOnUserGesture, { passive: true });

  window.addEventListener("popstate", () => {
    if (suppressNextPopstate > 0) {
      suppressNextPopstate--;
      return;
    }

    // לחיצה שנייה צמודה על "חזור" מתוך לשונית "גלה" ← יציאה מהאתר/אפליקציה
    if (Date.now() < backExitArmedUntil) {
      clearTimeout(backRearmTimer);
      backExitArmedUntil = 0;
      if (history.state && !history.state.mccRoot) {
        try { history.back(); } catch {}
      }
      return;
    }

    clearTimeout(backRearmTimer);
    backExitArmedUntil = 0;

    // 1) סגירת חלוניות פתוחות לפי סדר שכבות
    const legalEl = document.getElementById("legalModalOverlay");
    if (legalEl && !legalEl.classList.contains("hidden")) {
      if (localStorage.getItem(KEYS.LEGAL) === "1") closeModal("legalModalOverlay", { fromBack: true });
      keepBackGuardAliveIfRoot();
      return;
    }

    const cookEl = document.getElementById("cookingModeOverlay");
    if (cookEl && !cookEl.classList.contains("hidden")) {
      closeModal("cookingModeOverlay", { fromBack: true });
      keepBackGuardAliveIfRoot();
      return;
    }

    const recipeEl = document.getElementById("recipeModalOverlay");
    if (recipeEl && !recipeEl.classList.contains("hidden")) {
      closeModal("recipeModalOverlay", { fromBack: true });
      keepBackGuardAliveIfRoot();
      return;
    }

    // 2) חזרה אחורה בלשוניות שביקרת בהן עד ללשונית הראשית "גלה"
    if (navViewStack.length > 1) {
      navViewStack.pop();
      const prevView = navViewStack[navViewStack.length - 1] || "swipe";
      switchView(prevView, { fromBack: true });
      keepBackGuardAliveIfRoot();
      return;
    }

    if (state.activeView !== "swipe") {
      navViewStack = ["swipe"];
      switchView("swipe", { fromBack: true });
      keepBackGuardAliveIfRoot();
      return;
    }

    // 3) כבר בלשונית "גלה" ← דורש לחיצה שנייה צמודה ליציאה (2.2 שניות)
    hasUserActivatedGuard = false;
    backExitArmedUntil = Date.now() + 2200;
    const isHe = state.settings.lang !== "en";
    showToast(isHe ? "לחץ שוב על 'חזור' כדי לצאת מהאפליקציה" : "Press Back again to exit");
    backRearmTimer = setTimeout(() => {
      backExitArmedUntil = 0;
      if (history.state?.mccRoot) {
        try {
          history.pushState({ mccGuard: true, seq: ++backNavSeq }, "", location.href);
          hasUserActivatedGuard = true;
        } catch {}
      }
    }, 2300);
  });
}

function switchView(name, { preserveScroll = false, skipSave = false, fromBack = false } = {}) {
  const viewChanged = name !== state.activeView;
  if (!fromBack && viewChanged) {
    if (name === "swipe") {
      navViewStack = ["swipe"];
    } else {
      if (navViewStack[navViewStack.length - 1] !== name) {
        navViewStack.push(name);
        if (navViewStack.length > 25) navViewStack.shift();
      }
    }
    if (!skipSave) {
      if (name === "swipe") {
        if (!hasUserActivatedGuard) ensureBackGuardOnUserGesture();
      } else {
        pushNavHistoryEntry("view", name);
      }
    }
  }

  state.activeView = name;
  if (!preserveScroll) {
    state.pendingScrollY = 0;
    state.scrollRestoreGuardUntil = 0;
  }
  if (!skipSave) {
    saveSessionState({ view: name, scrollY: preserveScroll ? Math.round(window.scrollY || 0) : 0 });
  }
  document.body.classList.toggle("is-swipe-view", name === "swipe");
  document.querySelectorAll(".view").forEach(v => v.classList.remove("active"));
  document.getElementById(`view-${name}`)?.classList.add("active");
  document.querySelectorAll(".nav-item").forEach(b => b.classList.toggle("active", b.dataset.view === name));
  document.getElementById("btnQuickShopping")?.classList.toggle("active-nav", name === "shopping");
  document.getElementById("btnHeaderAccount")?.classList.toggle("active-nav", name === "account");
  if (name !== "swipe") {
    if (preserveScroll) tryApplyPendingScroll();
    else window.scrollTo({ top: 0, behavior: "smooth" });
  }
  if (name === "swipe") { renderSwipeDeck(); refillSwipeDeck(); }
  if (name === "favorites") renderFavoritesGrid();
  if (name === "shopping") renderShoppingList();
  if (name === "account") { populateSettingsUI(); renderAccountUI(); }
}

function closeModal(id, { fromBack = false, skipHistoryBack = false } = {}) {
  const el = document.getElementById(id);
  const wasOpen = el && !el.classList.contains("hidden");
  el?.classList.add("hidden");
  if (id === "recipeModalOverlay") {
    document.getElementById("recipeModalContent").innerHTML = "";
    state.currentRecipe = null;
    saveSessionState({ openRecipeModal: null, cookingMode: null });
  }
  if (id === "cookingModeOverlay") {
    if (state.wakeLock) { state.wakeLock.release().catch(() => {}); state.wakeLock = null; }
    saveRecipeModalSession();
  }
  if (wasOpen && !fromBack && !skipHistoryBack) popModalHistoryIfTop(id);
}
function bindEvents() {
  document.getElementById("copyrightYear").textContent = new Date().getFullYear();
  document.getElementById("btnHeaderHome").onclick = () => {
    closeModal("cookingModeOverlay", { skipHistoryBack: true });
    closeModal("recipeModalOverlay", { skipHistoryBack: true });
    switchView("swipe");
  };
  document.getElementById("btnHeaderAccount").onclick = () => switchView("account");
  document.getElementById("btnQuickShopping").onclick = () => switchView("shopping");
  document.querySelectorAll(".nav-item").forEach(b => b.onclick = () => switchView(b.dataset.view));

  // Swipe Category Pills, Action FABs, Undo & Keyboard Shortcuts
  document.querySelectorAll("#swipeCategoryPills .pill").forEach(p => {
    p.onclick = () => {
      document.querySelectorAll("#swipeCategoryPills .pill").forEach(x => x.classList.remove("active"));
      p.classList.add("active");
      state.deckCat = p.dataset.swipeCat;
      saveSessionState({ deckCat: state.deckCat, topSwipeRecipe: null });
      state.deck = [];
      renderSwipeDeck();
      refillSwipeDeck();
    };
  });
  document.querySelectorAll("[data-swipe-action]").forEach(btn => {
    btn.onclick = () => commitRecipeSwipe(btn.dataset.swipeAction);
  });
  document.getElementById("btnUndoSwipe").onclick = undoLastSwipe;

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!document.getElementById("legalModalOverlay")?.classList.contains("hidden")) {
        if (localStorage.getItem(KEYS.LEGAL) === "1") closeModal("legalModalOverlay");
      } else if (!document.getElementById("cookingModeOverlay")?.classList.contains("hidden")) {
        closeModal("cookingModeOverlay");
      } else if (!document.getElementById("recipeModalOverlay")?.classList.contains("hidden")) {
        closeModal("recipeModalOverlay");
      }
      return;
    }
    if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
    if (state.activeView !== "swipe") return;
    if (!document.getElementById("recipeModalOverlay").classList.contains("hidden")) return;
    if (e.key === "ArrowRight") commitRecipeSwipe("like");
    else if (e.key === "ArrowLeft") commitRecipeSwipe("nope");
    else if (e.key === "ArrowUp") { e.preventDefault(); commitRecipeSwipe("cooked"); }
    else if (e.key === "ArrowDown") { e.preventDefault(); commitRecipeSwipe("hide"); }
    else if (e.key === "Enter" && state.deck[0]) openRecipeModal(state.deck[0]);
  });

  // Discover
  document.getElementById("globalSearchForm").onsubmit = (e) => {
    e.preventDefault();
    fetchGlobalRecipes({
      query: document.getElementById("globalSearchInput").value.trim(),
      category: state.activeDiscoverCat,
      area: document.getElementById("globalAreaSelect").value
    });
  };
  document.getElementById("globalAreaSelect").onchange = () => fetchGlobalRecipes({ area: document.getElementById("globalAreaSelect").value, category: state.activeDiscoverCat });
  document.getElementById("globalSortSelect").onchange = renderDiscoverGrid;
  document.getElementById("btnReloadGlobal").onclick = () => fetchGlobalRecipes({ category: state.activeDiscoverCat });
  document.querySelectorAll("#discoverCategoryTabs .cat-tab").forEach(btn => {
    btn.onclick = () => {
      document.querySelectorAll("#discoverCategoryTabs .cat-tab").forEach(x => x.classList.remove("active"));
      btn.classList.add("active");
      state.activeDiscoverCat = btn.dataset.cat;
      saveSessionState({ discoverCat: state.activeDiscoverCat });
      fetchGlobalRecipes({ category: state.activeDiscoverCat, area: document.getElementById("globalAreaSelect")?.value || "" });
    };
  });

  const pickSurprise = async () => {
    if (state.isRandomLoading) return;
    const isHe = state.settings.lang !== "en";

    // שליפה מיידית מהתור המוכן מראש (כבר מסונן ומתורגם!)
    while (state.randomQueue.length) {
      const ready = state.randomQueue.shift();
      if (ready && isRecipeAllowedByDietary(ready) && ready._translatedLang === state.settings.lang) {
        openRecipeModal(ready);
        prefetchRandomRecipes();
        return;
      }
    }

    state.isRandomLoading = true;
    const reqSeq = ++state.modalReqSeq;
    const overlay = document.getElementById("recipeModalOverlay");
    const content = document.getElementById("recipeModalContent");
    if (overlay.classList.contains("hidden")) {
      overlay.classList.remove("hidden");
      pushNavHistoryEntry("modal", "recipeModalOverlay");
    }
    const setDelayMsg = (title, reason) => {
      if (reqSeq === state.modalReqSeq) content.innerHTML = renderStageLoaderHtml(title, reason);
    };

    setBusy(true);
    setDelayMsg(
      isHe ? "🎲 שולף עבורך מתכון אקראי..." : "🎲 Picking a random recipe...",
      hasActiveDietaryFilters()
        ? (isHe ? "עיכוב קל: מסנן מתכונים אקראיים לפי הגדרות הכשרות והאלרגיות שלך" : "Brief delay: filtering random recipes by your dietary rules")
        : (isHe ? "מאתר מתכון איכותי מהמאגר העולמי" : "Fetching a recipe from the global catalog")
    );

    try {
      const tries = hasActiveDietaryFilters() ? 5 : 2;
      const batch = await Promise.all(Array.from({ length: tries }, () =>
        fetchWithTimeout("https://www.themealdb.com/api/json/v1/1/random.php", {}, 5500).then(r => r.json()).then(d => d?.meals?.[0]).catch(() => null)
      ));
      const validOnline = batch.filter(Boolean).map(parseMealDbRecipe).find(isRecipeAllowedByDietary);
      const validStarters = getActiveStarterRecipes().filter(isRecipeAllowedByDietary);
      const picked = validOnline || (validStarters.length ? validStarters[Math.floor(Math.random() * validStarters.length)] : null);

      if (!picked) {
        closeModal("recipeModalOverlay");
        showToast(isHe ? "לא נמצאה הפתעה תואמת לסינון — נסה לבנות אחת ב'שף AI'!" : "No surprise recipe matched your filters!");
        return;
      }
      if (reqSeq !== state.modalReqSeq) return;

      const full = await ensureFullRecipeLoaded(picked, {
        onProgress: (msg) => setDelayMsg(msg, isHe ? "סיבת העיכוב: מתרגם את המתכון במדויק לעברית כדי שלא יוצג תוכן חלקי" : "Delay reason: translating recipe accurately before display")
      });
      if (reqSeq !== state.modalReqSeq) return;

      state.currentRecipe = full;
      state.scaleMode = "servings";
      state.scaleServings = Number(full.servings) || 4;
      state.scalePeople = state.scaleServings;
      state.scaleAppetite = 1;
      state.checkedIngs = new Set(); state.checkedPrep = new Set(); state.checkedSteps = new Set();
      renderRecipeModalContent();
      hydrateVerifiedRecipeVideo(full, reqSeq);
      prefetchRandomRecipes();
    } catch {
      const fb = getActiveStarterRecipes().find(isRecipeAllowedByDietary) || STARTER_RECIPES[0];
      openRecipeModal(fb);
    } finally {
      state.isRandomLoading = false;
      setBusy(false);
    }
  };
  document.getElementById("btnQuickRandom").onclick = pickSurprise;
  document.getElementById("btnDiscoverSurprise").onclick = pickSurprise;

  document.getElementById("settingAdFreeVideo")?.addEventListener("change", (e) => {
    state.settings.adFreeVideo = e.target.checked;
    state.settings.updatedAt = new Date().toISOString();
    saveLocal(KEYS.SETTINGS, state.settings);
    saveUserProfileToCloud(true);
    showToast(e.target.checked ? "🛡️ נגן נקי ללא פרסומות הופעל" : "🎬 עבר לנגן No-Cookie רגיל");
  });

  // AI Chef
  document.getElementById("aiChefForm").onsubmit = handleAiChefSubmit;
  document.querySelectorAll("[data-ai-prompt]").forEach(c => c.onclick = () => {
    document.getElementById("aiChefInput").value = c.dataset.aiPrompt;
    handleAiChefSubmit();
  });

  // Upload & Editor
  document.getElementById("uploadRecipeImgInput").onchange = (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const cv = document.createElement("canvas");
        const sc = Math.min(1, 960 / img.width);
        cv.width = img.width * sc; cv.height = img.height * sc;
        cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
        state.pendingUploadImage = cv.toDataURL("image/jpeg", 0.82);
        document.getElementById("uploadImgPreview").src = state.pendingUploadImage;
        document.getElementById("uploadImgPreviewWrap").classList.remove("hidden");
        document.getElementById("btnClearUploadImg").classList.remove("hidden");
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(f);
  };
  document.getElementById("btnClearUploadImg").onclick = () => {
    state.pendingUploadImage = null;
    document.getElementById("uploadImgPreviewWrap").classList.add("hidden");
    document.getElementById("btnClearUploadImg").classList.add("hidden");
    document.getElementById("uploadRecipeImgInput").value = "";
  };
  document.getElementById("btnAiStructureRecipe").onclick = handleAiStructureUpload;
  document.getElementById("btnManualBlankRecipe").onclick = () => populateEditorForm({ id: `mine_${Date.now()}`, servings: 4, prepTime: 15, cookTime: 25 });
  document.getElementById("btnCancelEdit").onclick = () => document.getElementById("recipeEditorForm").classList.add("hidden");

  document.getElementById("recipeEditorForm").onsubmit = async (e) => {
    e.preventDefault();
    const id = document.getElementById("edRecipeId").value || `mine_${Date.now()}`;
    const existing = state.savedRecipes[id];
    const rec = {
      id, source: existing?.source || "mine", isMine: true,
      isFavorite: Boolean(existing?.isFavorite),
      favTag: existing?.favTag || "like",
      title: document.getElementById("edTitle").value.trim(),
      category: document.getElementById("edCategory").value,
      description: document.getElementById("edDesc").value.trim(),
      servings: Math.max(1, Number(document.getElementById("edServings").value) || 4),
      prepTime: Number(document.getElementById("edPrepTime").value) || 0,
      cookTime: Number(document.getElementById("edCookTime").value) || 0,
      calories: Number(document.getElementById("edCalories").value) || 0,
      videoUrl: document.getElementById("edVideoUrl").value.trim(),
      image: state.pendingUploadImage || existing?.image || "https://images.unsplash.com/photo-1495521821757-a1efb6729352?auto=format&fit=crop&w=900&q=80",
      prepAhead: document.getElementById("edPrepAhead").value.split(/\r?\n/).map(s => s.trim()).filter(Boolean),
      ingredients: document.getElementById("edIngredients").value.split(/\r?\n/).map(line => {
        const parts = line.split("|").map(x => x.trim());
        if (parts.length >= 3) return { amount: parseFractionValue(parts[0]), unit: parts[1], name: parts.slice(2).join(" ") };
        return { amount: 0, unit: "", name: line.trim() };
      }).filter(i => i.name),
      steps: document.getElementById("edSteps").value.split(/\r?\n/).map(line => {
        const parts = line.split("|").map(x => x.trim());
        return { text: parts[0] || "", videoUrl: parts[1] || "" };
      }).filter(s => s.text),
      tips: document.getElementById("edTips").value.trim()
    };
    await saveRecipeToLibrary(rec);
    document.getElementById("recipeEditorForm").classList.add("hidden");
    showToast("✅ המתכון נשמר בספר המתכונים ובענן!");
    switchView("favorites");
    openRecipeModal(rec);
  };

  // Favorites Filter
  document.querySelectorAll("#favFilterTabs .cat-tab").forEach(b => b.onclick = () => {
    document.querySelectorAll("#favFilterTabs .cat-tab").forEach(x => x.classList.remove("active"));
    b.classList.add("active");
    state.activeFavCat = b.dataset.favCat;
    saveSessionState({ favCat: state.activeFavCat });
    renderFavoritesGrid();
  });
  document.getElementById("favSearchInput").oninput = renderFavoritesGrid;
  document.getElementById("favSortSelect")?.addEventListener("change", renderFavoritesGrid);

  // Shopping List
  document.getElementById("addShoppingForm").onsubmit = (e) => {
    e.preventDefault();
    const inp = document.getElementById("manualShopInput");
    state.shoppingList.unshift({ id: `sh_${Date.now()}`, text: inp.value.trim(), done: false });
    inp.value = "";
    saveShoppingAndSync();
  };
  document.getElementById("btnClearBought").onclick = () => { state.shoppingList = state.shoppingList.filter(i => !i.done); saveShoppingAndSync(); };
  document.getElementById("btnClearAllShopping").onclick = () => { if (confirm("לרוקן את רשימת הקניות?")) { state.shoppingList = []; saveShoppingAndSync(); } };
  document.getElementById("btnShareShopping").onclick = () => {
    const txt = "🛒 רשימת קניות — MEIR TASTE LAB:\n" + state.shoppingList.filter(i => !i.done).map(i => `• ${i.text}`).join("\n");
    navigator.clipboard.writeText(txt).then(() => showToast("📋 הרשימה הועתקה לשיתוף בוואטסאפ!"));
  };

  // Modals & Cooking Mode & Timer
  document.getElementById("btnCloseRecipeModal").onclick = () => closeModal("recipeModalOverlay");
  document.getElementById("recipeModalOverlay").onclick = (e) => { if (e.target.id === "recipeModalOverlay") closeModal("recipeModalOverlay"); };
  document.getElementById("btnCloseCookingMode").onclick = () => closeModal("cookingModeOverlay");
  document.getElementById("cookPrevBtn").onclick = () => { if (state.cookStepIdx > 0) { state.cookStepIdx--; renderCookStep(); } };
  document.getElementById("cookNextBtn").onclick = () => {
    if (state.cookStepIdx < (state.currentRecipe?.steps?.length || 1) - 1) { state.cookStepIdx++; renderCookStep(); }
    else { closeModal("cookingModeOverlay"); showToast("🎉 בתיאבון!"); }
  };
  document.getElementById("timerAddMinBtn").onclick = () => {
    if (state.timerEndAt > Date.now()) {
      startTimer(Math.ceil((state.timerEndAt - Date.now()) / 1000) + 60, state.timerLabel);
    } else {
      startTimer(60, state.timerLabel || t("timerTitle"));
    }
  };
  document.getElementById("timerStopBtn").onclick = stopTimerAlarmAndHide;

  // שמירה אוטומטית של גלילה, פילטרים ומיון להמשך מדויק בפתיחה הבאה
  let scrollTimer = null;
  const persistCurrentScroll = () => {
    if (state.pendingScrollY > 0 && Date.now() < state.scrollRestoreGuardUntil) return;
    saveSessionState({ scrollY: Math.max(0, Math.round(window.scrollY || 0)) });
    if (state.currentRecipe) saveRecipeModalSession();
  };
  const cancelPendingScroll = () => { state.pendingScrollY = 0; state.scrollRestoreGuardUntil = 0; };
  window.addEventListener("wheel", cancelPendingScroll, { passive: true });
  window.addEventListener("touchmove", cancelPendingScroll, { passive: true });
  window.addEventListener("scroll", () => { clearTimeout(scrollTimer); scrollTimer = setTimeout(persistCurrentScroll, 150); }, { passive: true });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") persistCurrentScroll(); });
  window.addEventListener("pagehide", persistCurrentScroll);

  document.getElementById("globalSearchInput")?.addEventListener("input", (e) => saveSessionState({ discoverQuery: e.target.value }));
  document.getElementById("globalAreaSelect")?.addEventListener("change", (e) => saveSessionState({ discoverArea: e.target.value }));
  document.getElementById("globalSortSelect")?.addEventListener("change", (e) => saveSessionState({ discoverSort: e.target.value }));
  document.getElementById("favSearchInput")?.addEventListener("input", (e) => saveSessionState({ favQuery: e.target.value }));
  document.getElementById("favSortSelect")?.addEventListener("change", (e) => saveSessionState({ favSort: e.target.value }));

  // Auth & Settings & Backup
  const doLogin = async () => {
    if (!state.auth) { switchView("account"); document.getElementById("authGate").classList.add("hidden"); return showToast("הדבק תחילה Firebase Config במסך חשבון"); }
    const p = new GoogleAuthProvider(); p.setCustomParameters({ prompt: "select_account" });
    try {
      await signInWithPopup(state.auth, p);
      localStorage.removeItem(KEYS.LOCAL_BYPASS);
    } catch (e) {
      if (e.code === "auth/popup-closed-by-user") return;
      if (["auth/popup-blocked", "auth/cancelled-popup-request", "auth/operation-not-supported-in-this-environment"].includes(e.code)) {
        showToast("🔄 מעביר למסך התחברות Google...");
        signInWithRedirect(state.auth, p).catch(err => showToast(`❌ ${err.message}`));
        return;
      }
      showToast(`❌ ${e.message}`);
    }
  };
  document.getElementById("btnGoogleSignIn").onclick = doLogin;
  document.getElementById("btnGoogleLoginGate").onclick = doLogin;
  document.getElementById("btnContinueLocal").onclick = () => { localStorage.setItem(KEYS.LOCAL_BYPASS, "1"); document.getElementById("authGate").classList.add("hidden"); };
  const doLogout = async () => { if (state.auth) await signOut(state.auth); localStorage.removeItem(KEYS.SAVED); localStorage.removeItem(KEYS.SHOPPING); location.reload(); };
  document.getElementById("btnGoogleSignOut").onclick = doLogout;
  document.getElementById("btnGateSignOut").onclick = doLogout;
  document.getElementById("btnForceSync").onclick = async () => { await saveUserProfileToCloud(); showToast("☁️ סונכרן בהצלחה!"); };

  const switchSiteLanguage = async (nextLang) => {
    state.settings.lang = nextLang === "en" ? "en" : "he";
    state.settings.updatedAt = new Date().toISOString();
    saveLocal(KEYS.SETTINGS, state.settings);
    applyLanguage();
    await saveUserProfileToCloud(true);
    state.deck = [];
    state.randomQueue = [];
    refillSwipeDeck();
    prefetchRandomRecipes();
    fetchGlobalRecipes({ category: state.activeDiscoverCat, area: document.getElementById("globalAreaSelect")?.value || "" });
    renderFavoritesGrid();
    if (state.currentRecipe && !document.getElementById("recipeModalOverlay").classList.contains("hidden")) {
      state.currentRecipe = await ensureFullRecipeLoaded(state.currentRecipe);
      renderRecipeModalContent();
    }
    showToast(state.settings.lang === "en" ? "🌐 Language switched to English" : "🌐 השפה הוחלפה לעברית");
  };

  document.getElementById("settingLang")?.addEventListener("change", (e) => {
    switchSiteLanguage(e.target.value);
  });
  document.getElementById("settingAiTranslate")?.addEventListener("change", async (e) => {
    state.settings.aiTranslate = e.target.checked;
    state.settings.updatedAt = new Date().toISOString();
    saveLocal(KEYS.SETTINGS, state.settings);
    await saveUserProfileToCloud(true);
  });

  // ✡️ אירועי סינון כשרות, אלרגיות והחרגות (מתעדכן מיידית בכל האתר + סנכרון לענן)
  let customExclTimer = null;
  const applyDietarySettingsNow = async (silent = false) => {
    state.settings.kosherMode = document.getElementById("settingKosherMode")?.value || "none";
    state.settings.noFishDairy = Boolean(document.getElementById("settingNoFishDairy")?.checked);
    state.settings.customExclusions = (document.getElementById("settingCustomExclusions")?.value || "").trim();
    state.settings.filterSaved = document.getElementById("settingFilterSaved")?.checked !== false;
    state.settings.updatedAt = new Date().toISOString();
    state.bypassSavedDietary = false;
    saveLocal(KEYS.SETTINGS, state.settings);
    await refreshCustomExclusionsEn();
    renderActiveDietaryBanner();
    saveUserProfileToCloud(true);
    state.deck = [];
    state.randomQueue = [];
    saveSessionState({ topSwipeRecipe: null });
    refillSwipeDeck();
    prefetchRandomRecipes();
    fetchGlobalRecipes({
      query: document.getElementById("globalSearchInput")?.value?.trim() || "",
      category: state.activeDiscoverCat,
      area: document.getElementById("globalAreaSelect")?.value || ""
    });
    renderFavoritesGrid();
    if (!silent) {
      showToast(state.settings.lang === "en"
        ? "🛡️ Dietary & kosher filters updated across the entire site!"
        : "🛡️ סינון הכשרות והאלרגיות עודכן בכל האתר וסונכרן לענן!");
    }
  };

  document.getElementById("settingKosherMode")?.addEventListener("change", () => applyDietarySettingsNow());
  document.getElementById("settingNoFishDairy")?.addEventListener("change", () => applyDietarySettingsNow());
  document.getElementById("settingFilterSaved")?.addEventListener("change", () => applyDietarySettingsNow());
  document.getElementById("settingCustomExclusions")?.addEventListener("input", () => {
    clearTimeout(customExclTimer);
    customExclTimer = setTimeout(() => applyDietarySettingsNow(true), 650);
  });
  document.querySelectorAll("#settingAllergiesGrid .allergy-chip").forEach(btn => {
    btn.onclick = () => {
      const key = btn.dataset.allergy;
      const set = new Set(state.settings.allergies || []);
      if (set.has(key)) set.delete(key); else set.add(key);
      state.settings.allergies = Array.from(set);
      btn.classList.toggle("active", set.has(key));
      applyDietarySettingsNow();
    };
  });
  document.getElementById("btnResetDietary")?.addEventListener("click", () => {
    state.settings.kosherMode = "none";
    state.settings.noFishDairy = false;
    state.settings.allergies = [];
    state.settings.customExclusions = "";
    state.settings.filterSaved = true;
    populateSettingsUI();
    applyDietarySettingsNow();
  });

  document.querySelectorAll("[data-toggle-vis]").forEach(btn => {
    btn.onclick = () => {
      const inp = document.getElementById(btn.dataset.toggleVis);
      if (!inp) return;
      inp.type = inp.type === "password" ? "text" : "password";
      btn.textContent = inp.type === "password" ? "👁️" : "🙈";
    };
  });

  document.getElementById("btnSaveSettings").onclick = async () => {
    state.settings.lang = document.getElementById("settingLang")?.value === "en" ? "en" : "he";
    state.settings.aiTranslate = document.getElementById("settingAiTranslate")?.checked !== false;
    state.settings.adFreeVideo = document.getElementById("settingAdFreeVideo")?.checked !== false;
    state.settings.kosherMode = document.getElementById("settingKosherMode")?.value || "none";
    state.settings.noFishDairy = Boolean(document.getElementById("settingNoFishDairy")?.checked);
    state.settings.customExclusions = (document.getElementById("settingCustomExclusions")?.value || "").trim();
    state.settings.filterSaved = document.getElementById("settingFilterSaved")?.checked !== false;
    state.settings.geminiKey = document.getElementById("inpGeminiKey").value.trim();
    state.settings.groqKey = document.getElementById("inpGroqKey").value.trim();
    state.settings.openrouterKey = document.getElementById("inpOpenRouterKey").value.trim();
    state.settings.spoonacularKey = document.getElementById("inpSpoonacularKey").value.trim();
    state.settings.youtubeKey = (document.getElementById("inpYoutubeKey")?.value || "").trim();
    const fbRaw = document.getElementById("inpFirebaseCfg").value.trim();
    if (fbRaw) {
      try { state.settings.firebaseConfig = JSON.parse(fbRaw); } catch { return showToast("❌ Firebase JSON invalid"); }
    }
    state.settings.updatedAt = new Date().toISOString();
    saveLocal(KEYS.SETTINGS, state.settings);
    updateApiKeyStatusDots();
    applyLanguage();
    await saveUserProfileToCloud(true);
    showToast(state.settings.lang === "en" ? "✅ Settings & API keys saved & synced to cloud!" : "✅ כל המפתחות וההגדרות נשמרו וסונכרנו לענן!");
    if (fbRaw && !state.fbApp) setTimeout(() => location.reload(), 600);
  };

  document.getElementById("btnTestAiKeys").onclick = async () => {
    const out = document.getElementById("apiTestOut");
    const isHe = state.settings.lang !== "en";
    const gem = document.getElementById("inpGeminiKey").value.trim();
    const groq = document.getElementById("inpGroqKey").value.trim();
    const sp = document.getElementById("inpSpoonacularKey").value.trim();
    const yt = (document.getElementById("inpYoutubeKey")?.value || "").trim();
    const orKey = document.getElementById("inpOpenRouterKey").value.trim();

    out.textContent = isHe ? "⏳ בודק את כל המפתחות שהוזנו במקביל..." : "⏳ Testing all configured keys...";
    const checks = await Promise.all([
      gem
        ? fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(gem)}`, {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ contents: [{ parts: [{ text: "OK" }] }] })
          }).then(r => r.ok ? "✅ Gemini תקין" : `❌ Gemini (${r.status})`).catch(() => "❌ Gemini שגיאה")
        : Promise.resolve("⚪ Gemini"),
      groq
        ? fetch("https://api.groq.com/openai/v1/models", { headers: { Authorization: `Bearer ${groq}` } })
            .then(r => r.ok ? "✅ Groq תקין" : `❌ Groq (${r.status})`).catch(() => "❌ Groq שגיאה")
        : Promise.resolve("⚪ Groq"),
      sp
        ? fetch(`https://api.spoonacular.com/recipes/complexSearch?query=pasta&number=1&apiKey=${encodeURIComponent(sp)}`)
            .then(r => r.ok ? "✅ Spoonacular תקין" : `❌ Spoonacular (${r.status})`).catch(() => "❌ Spoonacular שגיאה")
        : Promise.resolve("⚪ Spoonacular"),
      yt
        ? fetch(`https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=1&q=recipe&type=video&key=${encodeURIComponent(yt)}`)
            .then(r => r.ok ? "✅ YouTube תקין" : `❌ YouTube (${r.status})`).catch(() => "❌ YouTube שגיאה")
        : Promise.resolve("⚪ YouTube"),
      orKey
        ? fetch("https://openrouter.ai/api/v1/auth/key", { headers: { Authorization: `Bearer ${orKey}` } })
            .then(r => r.ok ? "✅ OpenRouter תקין" : `❌ OpenRouter (${r.status})`).catch(() => "❌ OpenRouter שגיאה")
        : Promise.resolve("⚪ OpenRouter")
    ]);
    out.textContent = checks.join("  |  ");
  };

  document.getElementById("adminAddEmailForm").onsubmit = async (e) => {
    e.preventDefault();
    const inp = document.getElementById("adminAddEmailInput");
    const em = inp.value.trim().toLowerCase();
    if (em && state.db) { await setDoc(doc(state.db, "allowedUsers", em), { email: em, status: "approved", updatedAt: new Date().toISOString() }, { merge: true }); inp.value = ""; showToast(`✅ ${em} אושר!`); }
  };

  // Full Sync + Full Export (JSON & Complete Categorized TXT with Every Recipe Part)
  const formatSingleRecipeText = (r, factor = 1) => {
    const isHe = state.settings.lang !== "en";
    const effServ = formatCulinaryNumber((Number(r.servings) || 4) * factor);
    const ings = (r.ingredients || []).map(i => {
      const sc = smartScaleIngredient(i, factor);
      return `  • ${sc.displayQty ? sc.displayQty + " " : ""}${sc.name}`;
    });
    const prep = (r.prepAhead || []).map((p, idx) => `  ${idx + 1}. ${p}`);
    const steps = (r.steps || []).map((s, idx) =>
      `  ${idx + 1}. ${s.text}${s.videoUrl ? `\n     🎥 ${isHe ? "סרטון לשלב" : "Step video"}: ${s.videoUrl}` : ""}`
    );

    const lines = [
      `🍽️ ${r.title || "מתכון"}`,
      `${isHe ? "קטגוריה" : "Category"}: ${catLabel(r.category)}${r.area ? ` | ${isHe ? "מטבח" : "Cuisine"}: ${areaLabel(r.area)}` : ""} | ${isHe ? "מנות" : "Servings"}: ${effServ}`,
      `${isHe ? "זמנים" : "Time"}: ${t("prep")} ${r.prepTime || 15} ${t("mins")} + ${t("cook")} ${r.cookTime || 25} ${t("mins")}${r.calories ? ` | ~${r.calories} ${t("kcalPerServing")}` : ""}`
    ];
    if (r.userRating) lines.push(`⭐ ${isHe ? "הדירוג האישי שלי" : "My Rating"}: ${r.userRating}/10`);
    if (r.description) lines.push(`${isHe ? "תיאור" : "Description"}: ${r.description}`);
    if (r.videoUrl) lines.push(`🎥 ${isHe ? "סרטון הדרכה ראשי" : "Main Video"}: ${r.videoUrl}`);
    if (prep.length) lines.push(`\n🔪 ${isHe ? "הכנות מראש" : "Prep Ahead"}:\n${prep.join("\n")}`);
    if (ings.length) lines.push(`\n🧺 ${isHe ? "רכיבים" : "Ingredients"}:\n${ings.join("\n")}`);
    if (steps.length) lines.push(`\n👨‍🍳 ${isHe ? "אופן ההכנה" : "Instructions"}:\n${steps.join("\n")}`);
    if (r.tips) lines.push(`\n💡 ${isHe ? "טיפ של שף" : "Chef Tip"}: ${r.tips}`);
    return lines.join("\n");
  };

  window.exportSingleRecipeTxt = (r, factor = 1) => {
    const txt = `==================================================\nMEIR TASTE LAB — FULL RECIPE\n==================================================\n\n${formatSingleRecipeText(r, factor)}\n`;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\uFEFF" + txt], { type: "text/plain;charset=utf-8" }));
    a.download = `${(r.title || "recipe").replace(/[^\w\u0590-\u05FF-]+/g, "_")}.txt`;
    a.click();
    showToast(state.settings.lang === "en" ? "📄 Full recipe downloaded!" : "📄 המתכון המלא ירד למכשיר!");
  };

  const syncAllChoicesToCloud = async () => {
    if (!state.user || !state.isApproved || !state.db) {
      return showToast(state.settings.lang === "en" ? "Sign in with Google first to sync to cloud" : "התחבר עם Google כדי לסנכרן לענן");
    }
    setBusy(true);
    try {
      const allRecs = Object.values(state.savedRecipes);
      await Promise.all(allRecs.map(rec =>
        setDoc(doc(state.db, "users", state.user.uid, "recipes", rec.id), JSON.parse(JSON.stringify(rec)), { merge: true })
      ));
      await saveUserProfileToCloud(true);
      showToast(state.settings.lang === "en"
        ? `☁️ Synced all ${allRecs.length} choices, settings & keys to cloud!`
        : `☁️ סונכרנו לענן כל ${allRecs.length} הבחירות, המתכונים, ההגדרות והמפתחות!`);
    } catch (err) {
      showToast(`❌ ${err.message}`);
    } finally { setBusy(false); }
  };

  const exportFullJsonFile = () => {
    const payload = {
      app: "MEIR TASTE LAB",
      schema: 3,
      exportedAt: new Date().toISOString(),
      savedRecipes: state.savedRecipes,
      shoppingList: state.shoppingList,
      seenIds: Array.from(state.seenIds),
      settings: state.settings,
      cms: state.cms
    };
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" }));
    a.download = `Meir_Chefs_Cut_Full_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    showToast(state.settings.lang === "en" ? "✅ Full JSON backup downloaded!" : "✅ גיבוי JSON מלא (כל הבחירות, המתכונים והמפתחות) ירד!");
  };

  const exportFullTxtFile = () => {
    const isHe = state.settings.lang !== "en";
    const all = Object.values(state.savedRecipes);
    const groups = [
      { key: "starred", title: isHe ? "⭐ מועדפים" : "⭐ FAVORITES", match: (r) => Boolean(r.isFavorite) },
      { key: "like", title: isHe ? "💚 אהבתי" : "💚 LIKED", match: (r) => normalizeChoiceTag(r.favTag) === "like" },
      { key: "cooked", title: isHe ? "👨‍🍳 הכנתי" : "👨‍🍳 COOKED", match: (r) => normalizeChoiceTag(r.favTag) === "cooked" },
      { key: "saved", title: isHe ? "📚 שמורים נוספים" : "📚 OTHER SAVED", match: (r) => normalizeChoiceTag(r.favTag) === "saved" && !r.isFavorite },
      { key: "nope", title: isHe ? "❌ לא בשבילי" : "❌ NOPE", match: (r) => normalizeChoiceTag(r.favTag) === "nope" },
      { key: "hide", title: isHe ? "🚫 מוסתרים" : "🚫 HIDDEN", match: (r) => normalizeChoiceTag(r.favTag) === "hide" }
    ];

    const out = [
      "============================================================",
      "🍳 MEIR TASTE LAB — FULL CHOICES & RECIPES EXPORT",
      "============================================================",
      `${isHe ? "תאריך ייצוא" : "Exported"}: ${new Date().toLocaleString(isHe ? "he-IL" : "en-US")}`,
      `${isHe ? "חשבון" : "Account"}: ${state.user?.email || (isHe ? "מקומי" : "Local")}`,
      `${isHe ? "סה״כ בחירות ומתכונים" : "Total Choices & Recipes"}: ${all.length}`,
      ""
    ];

    groups.forEach(g => {
      const items = all.filter(g.match);
      if (!items.length) return;
      out.push("============================================================");
      out.push(`${g.title} (${items.length})`);
      out.push("============================================================\n");
      items.forEach((r, idx) => {
        out.push(`--- [${idx + 1}] ------------------------------------------------`);
        out.push(formatSingleRecipeText(r, 1));
        out.push("");
      });
    });

    if (state.shoppingList.length) {
      out.push("============================================================");
      out.push(`🛒 ${isHe ? "רשימת קניות" : "SHOPPING LIST"} (${state.shoppingList.length})`);
      out.push("============================================================");
      state.shoppingList.forEach(i => out.push(`- [${i.done ? "V" : " "}] ${i.text}${i.fromRecipe ? ` (${i.fromRecipe})` : ""}`));
      out.push("");
    }

    const fullPayload = {
      savedRecipes: state.savedRecipes,
      shoppingList: state.shoppingList,
      seenIds: Array.from(state.seenIds),
      settings: state.settings,
      cms: state.cms
    };
    out.push("============================================================");
    out.push(`[MCC_FULL_BACKUP_JSON]:${JSON.stringify(fullPayload)}`);

    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\uFEFF" + out.join("\r\n")], { type: "text/plain;charset=utf-8" }));
    a.download = `Meir_Chefs_Cut_All_Choices_${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    showToast(isHe ? "✅ קובץ TXT מלא (כל הבחירות + כל חלקי המתכונים + גיבוי) ירד!" : "✅ Full TXT file (all choices & complete recipes) downloaded!");
  };

  document.getElementById("btnExportJson").onclick = exportFullJsonFile;
  document.getElementById("btnExportTxt").onclick = exportFullTxtFile;
  document.getElementById("btnFavExportJson")?.addEventListener("click", exportFullJsonFile);
  document.getElementById("btnFavExportTxt")?.addEventListener("click", exportFullTxtFile);
  document.getElementById("btnFavSyncCloud")?.addEventListener("click", syncAllChoicesToCloud);
  document.getElementById("btnForceSync").onclick = syncAllChoicesToCloud;

  document.getElementById("inputImportBackup").onchange = async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    try {
      const raw = (await f.text()).replace(/^\uFEFF/, "").trim();
      const match = raw.match(/\[MCC_FULL_BACKUP_JSON\]:(\{[\s\S]*\})$/);
      const parsed = match ? JSON.parse(match[1]) : JSON.parse(raw);
      if (parsed.settings) { state.settings = { ...state.settings, ...parsed.settings }; saveLocal(KEYS.SETTINGS, state.settings); populateSettingsUI(); applyLanguage(); }
      if (Array.isArray(parsed.shoppingList)) { state.shoppingList = parsed.shoppingList; saveShoppingAndSync(); }
      if (Array.isArray(parsed.seenIds)) { parsed.seenIds.forEach(id => state.seenIds.add(id)); saveLocal(KEYS.SWIPE_MEM, Array.from(state.seenIds)); }
      if (parsed.savedRecipes) {
        for (const rec of Object.values(parsed.savedRecipes)) await saveRecipeToLibrary(rec);
      }
      if (parsed.cms && typeof parsed.cms === "object") {
        await saveCmsConfig(parsed.cms, "");
      }
      await saveUserProfileToCloud(true);
      renderFavoritesGrid();
      showToast(state.settings.lang === "en" ? "✅ Full backup restored & synced!" : "✅ הגיבוי (כל הבחירות, המתכונים, הקניות והמפתחות) שוחזר וסונכרן!");
    } catch { showToast("❌ שגיאה בקריאת קובץ הגיבוי"); }
    e.target.value = "";
  };

  // Scroll Dock & Legal
  const dock = document.getElementById("scrollDock"), up = document.getElementById("scrollTopBtn"), down = document.getElementById("scrollBotBtn"), div = document.getElementById("scrollDockDiv");
  const updateDock = () => {
    const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    if (max < 220) { dock.classList.add("is-hidden"); return; }
    const y = window.scrollY, showUp = y > 120, showDown = y < max - 120;
    dock.classList.toggle("is-hidden", !showUp && !showDown);
    up.style.display = showUp ? "grid" : "none"; down.style.display = showDown ? "grid" : "none"; div.style.display = (showUp && showDown) ? "block" : "none";
  };
  up.onclick = () => window.scrollTo({ top: 0, behavior: "smooth" });
  down.onclick = () => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "smooth" });
  window.addEventListener("scroll", updateDock, { passive: true });

  document.getElementById("btnOpenLegal").onclick = () => {
    document.getElementById("btnCloseLegal").classList.remove("hidden");
    const el = document.getElementById("legalModalOverlay");
    const wasHidden = el.classList.contains("hidden");
    el.classList.remove("hidden");
    if (wasHidden) pushNavHistoryEntry("modal", "legalModalOverlay");
  };
  document.getElementById("btnCloseLegal").onclick = () => closeModal("legalModalOverlay");
  document.getElementById("btnAcceptLegal").onclick = () => { localStorage.setItem(KEYS.LEGAL, "1"); closeModal("legalModalOverlay"); };

  // PWA Install
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {});
  let deferredPwa = null;
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferredPwa = e; document.getElementById("btnInstallPwa").classList.remove("hidden"); });
  document.getElementById("btnInstallPwa").onclick = async () => { if (deferredPwa) { deferredPwa.prompt(); await deferredPwa.userChoice; deferredPwa = null; } };
}

// =========================================================================
// ⚡ Prefetch ברקע ל"מתכון אקראי" (המתכון מוכן ומתורגם עוד לפני הלחיצה)
// =========================================================================
async function prefetchRandomRecipes() {
  if (state.isPrefetchingRandom || state.randomQueue.length >= 2) return;
  state.isPrefetchingRandom = true;
  try {
    const tries = hasActiveDietaryFilters() ? 4 : 2;
    const batch = await Promise.all(Array.from({ length: tries }, () =>
      fetchWithTimeout("https://www.themealdb.com/api/json/v1/1/random.php", {}, 5000).then(r => r.json()).then(d => d?.meals?.[0]).catch(() => null)
    ));
    const seen = new Set(state.randomQueue.map(x => x.id));
    for (const m of batch.filter(Boolean)) {
      if (state.randomQueue.length >= 2) break;
      const parsed = parseMealDbRecipe(m);
      if (seen.has(parsed.id) || !isRecipeAllowedByDietary(parsed)) continue;
      const ready = await ensureFullRecipeLoaded(parsed);
      if (isRecipeAllowedByDietary(ready)) { state.randomQueue.push(ready); seen.add(ready.id); }
    }
  } catch {}
  finally { state.isPrefetchingRandom = false; }
}

// =========================================================================
// 🛠️ מערכת עריכה מלאה ללא קוד (Full CMS + Live Edit — ברמה של hadad-360 ומעבר)
// =========================================================================
function canEditCms() {
  return Boolean(state.isAdmin || !state.user);
}

function setCmsSyncStatus(status, label) {
  const dot = document.getElementById("cmsSyncDot");
  const txt = document.getElementById("cmsSyncStatusLabel");
  const accBadge = document.getElementById("accountCmsStatusBadge");
  if (dot) dot.className = `cms-dot ${status === "online" ? "" : status}`.trim();
  if (txt) txt.textContent = label;
  if (accBadge) accBadge.textContent = label;
}

function closeCmsQuickMenu() {
  document.getElementById("cmsQuickMenu")?.classList.add("hidden");
}

function updateCmsAdminVisibility() {
  const allow = canEditCms();
  document.getElementById("btnHeaderCmsMenu")?.classList.toggle("hidden", !allow);
  document.getElementById("accountCmsCard")?.classList.toggle("hidden", !allow);
  if (!allow) {
    closeCmsQuickMenu();
    if (state.liveEditMode) setLiveEditMode(false);
  }
  const lbl = document.getElementById("cmsAdminLabel");
  if (lbl) lbl.textContent = state.isAdmin ? "👑 ניהול האתר (ענן)" : "🛠️ עריכת האתר (מקומי)";
  setCmsSyncStatus("online", state.isAdmin ? "מסונכרן לענן ✓" : "שמירה מקומית ✓");
}

function subscribeCmsFromCloud() {
  if (!state.db) return;
  if (state.unsubCms) { state.unsubCms(); state.unsubCms = null; }
  state.unsubCms = onSnapshot(doc(state.db, "siteConfig", "main"), (snap) => {
    if (!snap.exists() || state.liveEditSession) return;
    state.cms = mergeCmsConfig(snap.data());
    saveLocal(KEYS.CMS, state.cms);
    applyCmsToDom();
    setCmsSyncStatus("online", "מסונכרן לענן ✓");
  }, () => {});
}

async function saveCmsConfig(nextCms = state.cms, msg = "✅ שינויי העריכה נשמרו ופורסמו!") {
  state.cms = mergeCmsConfig(nextCms);
  saveLocal(KEYS.CMS, state.cms);
  applyCmsToDom();
  if (state.db && state.isAdmin) {
    if (new Blob([JSON.stringify(state.cms)]).size > 950000) {
      return showToast("⚠️ משקל הגדרות האתר חורג מ-1MB (הקטן תמונה ונסה שוב)");
    }
    setCmsSyncStatus("saving", "שומר לענן...");
    try {
      await setDoc(doc(state.db, "siteConfig", "main"), state.cms);
      setCmsSyncStatus("online", "מסונכרן לענן ✓");
    } catch (e) {
      setCmsSyncStatus("error", "שגיאת שמירה");
      return showToast(`❌ שמירת CMS לענן נכשלה: ${e.message}`);
    }
  }
  if (msg) showToast(msg);
}

async function compressCmsImage(file, maxW = 900, maxLen = 280000) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const sc = Math.min(1, maxW / img.width);
        const cv = document.createElement("canvas");
        cv.width = Math.round(img.width * sc); cv.height = Math.round(img.height * sc);
        cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
        let q = 0.82, out = cv.toDataURL("image/jpeg", q);
        while (out.length > maxLen && q > 0.35) { q -= 0.1; out = cv.toDataURL("image/jpeg", q); }
        resolve(out);
      };
      img.onerror = reject; img.src = reader.result;
    };
    reader.onerror = reject; reader.readAsDataURL(file);
  });
}

function applyCmsTheme(cms = state.cms) {
  let st = document.getElementById("cmsDynamicThemeStyle");
  if (!st) { st = document.createElement("style"); st.id = "cmsDynamicThemeStyle"; document.head.appendChild(st); }
  const th = cms.theme || {};
  const ly = cms.layout || {};
  const safeCss = IS_SAFE_MODE ? "" : String(th.customCss || "").replace(/<\/style/gi, "");
  st.textContent = `
    html { font-size: ${Math.max(85, Math.min(120, Number(ly.fontScale) || 100))}%; background: ${th.bg || "#090d16"}; }
    :root {
      --bg: ${th.bg || "#090d16"}; --bg-card: ${th.bgCard || "#111827"};
      --primary: ${th.primary || "#6366f1"}; --accent: ${th.accent || "#f59e0b"};
      --text: ${th.text || "#f8fafc"}; --success: ${th.success || "#10b981"};
      --danger: ${th.danger || "#f43f5e"}; --radius: ${Math.max(8, Math.min(32, Number(ly.radius) || 20))}px;
    }
    body { background: radial-gradient(circle at top right, color-mix(in srgb, var(--primary) 20%, var(--bg)) 0%, var(--bg) 56%, #05070d 100%); }
    .recipe-grid { grid-template-columns: repeat(auto-fill, minmax(${Math.max(190, Math.min(420, Number(ly.cardMinWidth) || 260))}px, 1fr)); }
    .recipe-card, .panel-box { border-radius: var(--radius); }
    ${safeCss}
  `;
}

function registerInlineCmsTargets() {
  const skipInside = "#cmsStudioModal, #liveEditDrawer, #cmsQuickMenu, #cmsCtxBackdrop, #floatingEditDock, #cardStack, #discoverGrid, #favoritesGrid, #aiChefResults, #shoppingListContainer, #recipeModalContent, #adminUsersList, #choicesStatsPills";
  const skipIds = new Set(["syncBadge", "headerCartBadge", "discoverStatus", "aiChefStatus", "uploadAiStatus", "apiTestOut", "timerDisplay", "copyrightYear", "dietarySummaryBadge"]);
  let idx = 0;

  document.querySelectorAll("main h1, main h2, main h3, main p, main label, main button, main .item-txt, #swipeHints, .site-footer > span, #btnOpenLegal").forEach(el => {
    if (el.dataset.cmsText || el.closest(skipInside)) return;
    if (el.id && skipIds.has(el.id)) return;
    if (el.querySelector("input, select, textarea, span[id^='cnt-'], .fab-icon")) return;
    if (el.children.length > 0 && !el.matches("button, .cat-tab, .pill, .chip-btn")) return;
    const txt = el.textContent.trim();
    if (txt.length < 2) return;
    el.dataset.cmsText = el.id ? `id:${el.id}` : `auto:${el.tagName}:${idx++}`;
  });

  document.querySelectorAll("main input[placeholder], main textarea[placeholder]").forEach(inp => {
    if (!inp.id || inp.dataset.cmsPhKey || inp.closest("#cmsStudioModal, #liveEditDrawer")) return;
    inp.dataset.cmsPhKey = `ph:${inp.id}`;
    inp.dataset.cmsDefaultPh = inp.placeholder || "";
  });
}

function applyCmsCustomCode(forceRun = false) {
  const cc = state.cms?.customCode || {};
  const on = cc.enabled !== false && !IS_SAFE_MODE;
  let topHost = document.getElementById("cmsCustomHtmlTop");
  if (!topHost) {
    topHost = document.createElement("div"); topHost.id = "cmsCustomHtmlTop"; topHost.hidden = true;
    document.querySelector("header.top-header")?.insertAdjacentElement("afterend", topHost);
  }
  const topHtml = on ? String(cc.htmlTop || "").trim() : "";
  topHost.hidden = !topHtml;
  if (state.lastCustomHtmlTop !== topHtml) { topHost.innerHTML = topHtml; state.lastCustomHtmlTop = topHtml; }

  const botHost = document.getElementById("cmsCustomHtmlBottom");
  if (botHost) {
    const botHtml = on ? String(cc.htmlBottom || "").trim() : "";
    botHost.hidden = !botHtml;
    if (state.lastCustomHtmlBottom !== botHtml) { botHost.innerHTML = botHtml; state.lastCustomHtmlBottom = botHtml; }
  }

  window.TASTELAB_API = { state, applyCmsToDom, showToast, openCmsStudio, setLiveEditMode };
  const jsCode = on ? String(cc.js || "").trim() : "";
  if (jsCode && (forceRun || jsCode !== state.lastCustomJs)) {
    state.lastCustomJs = jsCode;
    try { new Function("api", jsCode)(window.TASTELAB_API); }
    catch (err) { showToast(`⚠️ שגיאת JS מותאם: ${err.message}`); }
  } else if (!jsCode) state.lastCustomJs = "";
}

function applyCmsToDom() {
  const cms = state.cms || DEFAULT_CMS_CONFIG;
  registerInlineCmsTargets();
  applyCmsTheme(cms);

  if (cms.pageTitle) document.title = cms.pageTitle;
  document.querySelectorAll(".brand-cut-pill").forEach(el => { if (cms.brandName) el.textContent = cms.brandName; });
  const logoSrc = cms.brandLogo || "./icon.png";
  document.querySelectorAll(".header-logo, .auth-logo").forEach(im => { im.src = logoSrc; im.style.display = ""; });
  document.querySelector('link[rel="icon"]')?.setAttribute("href", logoSrc);

  const ann = document.getElementById("siteAnnouncementBar");
  if (ann) {
    const showAnn = Boolean(cms.announcement?.enabled && String(cms.announcement?.text || "").trim());
    ann.hidden = !showAnn;
    ann.className = `site-announcement-bar tone-${cms.announcement?.tone || "gold"}`;
    const aTxt = document.getElementById("siteAnnouncementText");
    if (aTxt) aTxt.textContent = cms.announcement?.text || "";
  }

  let visibleTabs = 0;
  document.querySelectorAll(".bottom-nav .nav-item").forEach(btn => {
    const cfg = cms.navTabs?.[btn.dataset.view];
    if (!cfg) return;
    btn.hidden = cfg.visible === false;
    if (cfg.visible !== false) visibleTabs++;
    const ic = btn.querySelector(".nav-icon"), tx = btn.querySelector(".nav-text");
    if (ic && cfg.icon) ic.textContent = cfg.icon;
    if (tx && cfg.label) tx.textContent = cfg.label;
  });
  const navBar = document.querySelector(".bottom-nav");
  if (navBar && visibleTabs > 0) navBar.style.gridTemplateColumns = `repeat(${visibleTabs}, 1fr)`;

  const v = cms.visibility || {};
  document.getElementById("btnQuickRandom")?.classList.toggle("hidden", v.showRandomBtn === false);
  document.getElementById("btnQuickShopping")?.classList.toggle("hidden", v.showShoppingBtn === false);
  document.getElementById("syncBadge")?.classList.toggle("hidden", v.showSyncBadge === false);
  document.getElementById("swipeHints")?.classList.toggle("hidden", v.showSwipeHints === false);
  document.querySelector(".swipe-actions")?.classList.toggle("hidden", v.showSwipeActions === false);
  document.getElementById("scrollDock")?.classList.toggle("hidden", v.showScrollDock === false);
  document.querySelector(".site-footer")?.classList.toggle("hidden", v.showFooter === false);
  document.querySelectorAll(".recipe-en-sub, .swipe-en-sub, .modal-en-sub").forEach(el => el.classList.toggle("hidden", v.showEnglishSub === false));

  // כפתורי ההחלקה (LIKE / COOKED / HIDE / NOPE)
  if (cms.swipeActions) {
    document.querySelectorAll("[data-swipe-action]").forEach(btn => {
      const cfg = cms.swipeActions[btn.dataset.swipeAction];
      if (!cfg) return;
      const ic = btn.querySelector(".fab-icon"), lb = btn.querySelector(".fab-label");
      if (ic && cfg.icon) ic.textContent = cfg.icon;
      if (lb && cfg.label) lb.textContent = cfg.label;
    });
  }

  // צ׳יפים מהירים של שף AI (דינמיים לחלוטין)
  const chipsWrap = document.querySelector("#view-ai .ai-chips");
  if (chipsWrap && Array.isArray(cms.aiQuickChips) && cms.aiQuickChips.length) {
    chipsWrap.innerHTML = cms.aiQuickChips.map(c =>
      `<button type="button" class="chip-btn" data-ai-prompt="${esc(c.prompt || c.label)}">${esc(c.label)}</button>`
    ).join("");
    chipsWrap.querySelectorAll("[data-ai-prompt]").forEach(c => {
      c.onclick = () => {
        if (state.liveEditMode) return;
        document.getElementById("aiChefInput").value = c.dataset.aiPrompt;
        handleAiChefSubmit();
      };
    });
  }

  // פוטר, חלון זכויות יוצרים ומסך התחברות
  if (cms.legal?.footerText) {
    const fs = document.querySelector(".site-footer > span");
    if (fs) fs.textContent = cms.legal.footerText.replace("{year}", new Date().getFullYear());
  }
  if (cms.legal?.legalLinkText) { const b = document.getElementById("btnOpenLegal"); if (b) b.textContent = cms.legal.legalLinkText; }
  if (cms.legal?.modalTitle) { const h = document.querySelector("#legalModalOverlay h3"); if (h) h.textContent = cms.legal.modalTitle; }
  const legalPs = document.querySelectorAll("#legalModalOverlay .sub-card p");
  if (legalPs[0] && cms.legal?.body1) legalPs[0].textContent = cms.legal.body1;
  if (legalPs[1] && cms.legal?.body2) legalPs[1].textContent = cms.legal.body2;
  if (cms.legal?.acceptText) { const ab = document.getElementById("btnAcceptLegal"); if (ab) ab.textContent = cms.legal.acceptText; }

  if (cms.authGate?.subtitle) { const s = document.querySelector("#authGate .muted-text"); if (s) s.textContent = cms.authGate.subtitle; }
  if (cms.authGate?.loginBtn) { const b = document.getElementById("btnGoogleLoginGate"); if (b) b.textContent = cms.authGate.loginBtn; }
  if (cms.authGate?.localBtn) { const b = document.getElementById("btnContinueLocal"); if (b) b.textContent = cms.authGate.localBtn; }

  // החלת עקיפות טקסט חופשיות בלי לדרוס תרגום שפה כשאין עקיפה
  const ov = cms.textOverrides || {};
  document.querySelectorAll("[data-cms-text]").forEach(el => {
    const val = ov[el.dataset.cmsText];
    if (val !== undefined && val !== "") el.textContent = val;
  });
  document.querySelectorAll("[data-cms-ph-key]").forEach(inp => {
    const val = ov[inp.dataset.cmsPhKey];
    inp.placeholder = (val !== undefined && val !== "") ? val : (inp.dataset.cmsDefaultPh || "");
  });

  applyCmsCustomCode(false);
  if (state.liveEditMode) mountLiveEditPencils();
}

function setLiveEditMode(on) {
  const next = Boolean(on && canEditCms());
  if (next && !state.liveEditMode) {
    state.liveSessionSnapshot = JSON.parse(JSON.stringify(state.cms));
    state.liveSessionDirty = false;
    state.clickTextEditEnabled = true;
  } else if (!next) {
    state.liveSessionSnapshot = null; state.liveSessionDirty = false;
    closeCmsContextMenu(); closeLiveEditDrawer(true);
  }
  state.liveEditMode = next;
  document.body.classList.toggle("live-edit-mode", next);
  document.body.classList.toggle("cms-text-edit-mode", next && state.clickTextEditEnabled);
  const dock = document.getElementById("floatingEditDock");
  if (dock) dock.hidden = !next;
  const btn = document.getElementById("btnToggleLiveEdit");
  if (btn) btn.textContent = next ? "✅ שמור וצא מעריכה" : "🪄 מצב עריכה חי בדף";
  const accBtn = document.getElementById("btnAccountLiveEdit");
  if (accBtn) accBtn.textContent = next ? "✅ שמור וצא מעריכה" : "🪄 הפעל מצב עריכה חי בדף";
  document.getElementById("btnHeaderCmsMenu")?.classList.toggle("is-editing", next);
  closeCmsQuickMenu();

  if (next) {
    mountLiveEditPencils();
    showToast("✏️ מצב עריכה חי פעיל — לחץ על עיפרון, טקסט או לחיצה ארוכה/קליק ימני על כל אלמנט!");
  } else {
    document.querySelectorAll(".live-edit-pencil").forEach(p => p.remove());
    document.querySelectorAll("[data-live-editable]").forEach(e => e.removeAttribute("data-live-editable"));
  }
}

function attachLivePencil(el, label, onClick) {
  if (!el) return;
  el.setAttribute("data-live-editable", "1");
  el.querySelector(":scope > .live-edit-pencil")?.remove();
  const pen = document.createElement("span");
  pen.className = "live-edit-pencil"; pen.title = `ערוך: ${label}`; pen.textContent = "✏️";
  pen.onclick = (e) => { e.preventDefault(); e.stopPropagation(); onClick(el); };
  el.appendChild(pen);
}

function mountLiveEditPencils() {
  if (!state.liveEditMode) return;
  attachLivePencil(document.getElementById("btnHeaderHome"), "לוגו ושם האתר", (el) => openLiveEditDrawer({
    el, title: "עריכת זהות ולוגו האתר",
    fields: [
      { label: "שם המותג", get: () => state.cms.brandName, set: v => state.cms.brandName = v },
      { label: "כותרת דף הדפדפן", get: () => state.cms.pageTitle, set: v => state.cms.pageTitle = v },
      { label: "לוגו האתר", type: "image", get: () => state.cms.brandLogo, set: v => state.cms.brandLogo = v }
    ]
  }));
  document.querySelectorAll(".bottom-nav .nav-item").forEach(btn => {
    const k = btn.dataset.view;
    if (!state.cms.navTabs?.[k]) return;
    attachLivePencil(btn, `לשונית ${state.cms.navTabs[k].label}`, (el) => openLiveEditDrawer({
      el, title: `עריכת לשונית תפריט (${k})`,
      fields: [
        { label: "אייקון", get: () => state.cms.navTabs[k].icon, set: v => state.cms.navTabs[k].icon = v },
        { label: "שם הלשונית", get: () => state.cms.navTabs[k].label, set: v => state.cms.navTabs[k].label = v },
        { label: "הצג לשונית", type: "checkbox", get: () => state.cms.navTabs[k].visible !== false, set: v => state.cms.navTabs[k].visible = v }
      ]
    }));
  });
  document.querySelectorAll(".recipe-card").forEach(card => {
    const rid = card.querySelector("[data-open-rec]")?.dataset?.openRec;
    if (!rid) return;
    attachLivePencil(card, "עריכת מתכון, תמונה וסרטון", () => {
      const rec = state.savedRecipes[rid] || state.discoverList.find(x => x.id === rid) || getActiveStarterRecipes().find(x => x.id === rid);
      if (rec) openQuickRecipeLiveEditor(card, rec);
    });
  });
  const topSwipeCard = document.querySelector("#cardStack .tinder-card.top-card");
  if (topSwipeCard && state.deck[0]) {
    attachLivePencil(topSwipeCard, "עריכת מתכון זה", () => openQuickRecipeLiveEditor(topSwipeCard, state.deck[0]));
  }
  attachLivePencil(document.getElementById("siteAnnouncementBar"), "פס הודעה עליון", () => openCmsStudio("identity"));
  attachLivePencil(document.querySelector(".site-footer"), "פוטר וזכויות יוצרים", () => openCmsStudio("identity"));
  document.querySelectorAll("main input[data-cms-ph-key], main textarea[data-cms-ph-key]").forEach(inp => {
    const phKey = inp.dataset.cmsPhKey;
    inp.oncontextmenu = (e) => {
      if (!state.liveEditMode) return;
      e.preventDefault();
      openLiveEditDrawer({
        el: inp, title: "עריכת טקסט רמז (Placeholder) בשדה",
        fields: [{
          label: "טקסט רמז חדש (ריק = ברירת מחדל)",
          get: () => state.cms.textOverrides?.[phKey] ?? inp.placeholder ?? "",
          set: v => { if (v.trim()) state.cms.textOverrides[phKey] = v.trim(); else delete state.cms.textOverrides[phKey]; }
        }]
      });
    };
  });
}

function openQuickRecipeLiveEditor(el, rec) {
  openLiveEditDrawer({
    el, title: `עריכת מתכון: ${rec.title}`,
    fields: [
      { label: "שם המתכון", get: () => rec.title, set: v => rec.title = v },
      { label: "תיאור קצר", type: "textarea", get: () => rec.description || "", set: v => rec.description = v },
      { label: "תמונת המתכון", type: "image", get: () => rec.image || "", set: v => rec.image = v },
      { label: "קישור סרטון (YouTube / Vimeo / Dailymotion / MP4)", dir: "ltr", get: () => rec.videoUrl || "", set: v => { rec.videoUrl = v.trim(); rec._manualVideo = Boolean(v.trim()); } }
    ],
    onSave: async () => {
      const starters = getActiveStarterRecipes();
      const sIdx = starters.findIndex(x => x.id === rec.id);
      if (sIdx >= 0) {
        const nextStarters = JSON.parse(JSON.stringify(starters));
        nextStarters[sIdx] = { ...nextStarters[sIdx], ...rec };
        state.cms.starterRecipes = nextStarters;
        await saveCmsConfig(state.cms, "✅ המתכון עודכן ופורסם!");
      }
      const updateInList = (arr) => {
        const idx = arr.findIndex(x => x.id === rec.id);
        if (idx >= 0) arr[idx] = { ...arr[idx], ...rec };
      };
      updateInList(state.discoverList);
      updateInList(state.deck);
      await saveRecipeToLibrary(rec);
      renderSwipeDeck(); renderDiscoverGrid(); renderFavoritesGrid();
    }
  });
}

function openLiveEditDrawer(spec) {
  if (state.liveEditSession) closeLiveEditDrawer(true);
  state.liveEditSession = { spec, snapCms: JSON.parse(JSON.stringify(state.cms)) };
  spec.el?.classList.add("live-editing-active");
  document.getElementById("liveEditTitle").textContent = `✏️ ${spec.title}`;
  const body = document.getElementById("liveEditFields");
  body.innerHTML = "";

  spec.fields.forEach(f => {
    const wrap = document.createElement("div");
    if (f.type === "checkbox") {
      wrap.innerHTML = `<label class="check-item" style="cursor:pointer;"><input type="checkbox" ${f.get() ? "checked" : ""} /><span class="item-txt">${esc(f.label)}</span></label>`;
      wrap.querySelector("input").onchange = (e) => { f.set(e.target.checked); applyCmsToDom(); };
    } else if (f.type === "image") {
      wrap.innerHTML = `<label class="muted-text">${esc(f.label)}</label><div class="btn-row"><input class="input-glass" dir="ltr" style="flex:1;" value="${esc(f.get() || "")}" /><label class="btn btn-xs btn-primary" style="cursor:pointer;">📷 העלה<input type="file" accept="image/*" hidden /></label></div>`;
      const txt = wrap.querySelector('input:not([type="file"])');
      txt.oninput = () => { f.set(txt.value); applyCmsToDom(); };
      wrap.querySelector('input[type="file"]').onchange = async (e) => {
        const file = e.target.files?.[0]; if (!file) return;
        const dataUrl = await compressCmsImage(file, 900, 220000);
        f.set(dataUrl); txt.value = dataUrl; applyCmsToDom();
      };
    } else {
      wrap.innerHTML = `<label class="muted-text">${esc(f.label)}</label>${f.type === "textarea" ? `<textarea rows="3" class="input-glass"></textarea>` : `<input class="input-glass" />`}`;
      const inp = wrap.querySelector("input, textarea");
      if (f.dir) inp.dir = f.dir;
      inp.value = f.get() ?? "";
      inp.oninput = () => { f.set(inp.value); applyCmsToDom(); };
    }
    body.appendChild(wrap);
  });

  document.getElementById("btnLiveEditSave").onclick = async () => {
    if (spec.onSave) await spec.onSave();
    else await saveCmsConfig(state.cms);
    state.liveSessionDirty = true;
    state.liveEditSession = null;
    closeLiveEditDrawer(false);
  };
  document.getElementById("liveEditDrawer").hidden = false;
}

function closeLiveEditDrawer(revert = false) {
  if (revert && state.liveEditSession) {
    state.cms = mergeCmsConfig(state.liveEditSession.snapCms);
    applyCmsToDom();
  }
  state.liveEditSession = null;
  document.querySelectorAll(".live-editing-active").forEach(e => e.classList.remove("live-editing-active"));
  const d = document.getElementById("liveEditDrawer");
  if (d) d.hidden = true;
}

function openDirectTextEditor(el) {
  const key = el?.dataset?.cmsText;
  if (!key) return;
  openLiveEditDrawer({
    el, title: "עריכת טקסט ישירה",
    fields: [{
      label: "טקסט חדש (השאר ריק לאיפוס)", type: "textarea",
      get: () => state.cms.textOverrides?.[key] ?? el.textContent.trim(),
      set: (v) => { if (v.trim()) state.cms.textOverrides[key] = v.trim(); else delete state.cms.textOverrides[key]; }
    }]
  });
}

let activeInspectedCmsEl = null;
function closeCmsContextMenu() {
  const b = document.getElementById("cmsCtxBackdrop");
  if (b) b.hidden = true;
  if (activeInspectedCmsEl) { activeInspectedCmsEl.classList.remove("cms-inspected-target"); activeInspectedCmsEl = null; }
}

function openCmsContextMenu(target, x, y) {
  if (!target || target.closest("#cmsStudioModal, #liveEditDrawer, #cmsCtxBackdrop, #floatingEditDock, #adminCmsBar")) return;
  closeCmsContextMenu();
  const card = target.closest(".recipe-card, .tinder-card.top-card");
  const txt = target.closest("[data-cms-text]");
  const actions = [];

  if (txt) actions.push({ icon: "✏️", label: `ערוך טקסט: "${txt.textContent.trim().slice(0, 28)}"`, primary: true, run: () => openDirectTextEditor(txt) });
  if (card) {
    const rid = card.dataset.recId || card.querySelector("[data-open-rec]")?.dataset?.openRec;
    const rec = state.savedRecipes[rid] || state.discoverList.find(x => x.id === rid) || state.deck.find(x => x.id === rid);
    if (rec) {
      actions.push({ icon: "🍽️", label: "ערוך מתכון, תמונה וסרטון", primary: !txt, run: () => openQuickRecipeLiveEditor(card, rec) });
      actions.push({ icon: "📝", label: "פתח בעורך המתכונים המלא", run: () => { setLiveEditMode(false); switchView("upload"); populateEditorForm(rec); } });
    }
  }
  actions.push(
    { sep: true },
    { icon: "🎨", label: "צבעים, פריסה ו-CSS חי", run: () => openCmsStudio("design") },
    { icon: "🧭", label: "תפריטים והצגה/הסתרה", run: () => openCmsStudio("layout") },
    { icon: "🎛️", label: "פתח סטודיו עריכת הכל", run: () => openCmsStudio("identity") }
  );

  const el = txt || card || target;
  activeInspectedCmsEl = el; el.classList.add("cms-inspected-target");
  document.getElementById("cmsCtxTitle").textContent = card ? "🍽️ כרטיס מתכון" : (txt ? "✏️ אלמנט טקסט" : "🛠️ עריכת אלמנט");
  document.getElementById("cmsCtxSub").textContent = (txt?.textContent || card?.querySelector(".recipe-title")?.textContent || "שליטה מלאה ללא קוד").trim().slice(0, 48);
  const host = document.getElementById("cmsCtxActions");
  host.innerHTML = "";
  actions.forEach(a => {
    if (a.sep) { host.insertAdjacentHTML("beforeend", `<div class="cms-ctx-sep"></div>`); return; }
    const b = document.createElement("button");
    b.type = "button"; b.className = `cms-ctx-btn ${a.primary ? "is-primary" : ""}`;
    b.innerHTML = `<span>${a.icon}</span><span>${esc(a.label)}</span>`;
    b.onclick = () => { closeCmsContextMenu(); a.run(); };
    host.appendChild(b);
  });

  const backdrop = document.getElementById("cmsCtxBackdrop");
  const menu = document.getElementById("cmsCtxMenu");
  backdrop.hidden = false;
  if (window.innerWidth > 640) {
    menu.style.left = `${Math.max(12, Math.min(window.innerWidth - 332, x))}px`;
    menu.style.top = `${Math.max(12, Math.min(window.innerHeight - 280, y))}px`;
  }
}

function openCmsStudio(tab = "identity") {
  if (!canEditCms()) return;
  state.cmsDraft = JSON.parse(JSON.stringify(state.cms));
  state.cmsStudioTab = tab;
  state.cmsStudioDirty = false;
  document.getElementById("cmsStudioModal").classList.remove("hidden");
  renderCmsStudioTab(tab);
}

function renderCmsStudioTab(tab) {
  state.cmsStudioTab = tab;
  document.querySelectorAll("#cmsStudioTabsBar [data-cms-tab]").forEach(b => b.classList.toggle("active", b.dataset.cmsTab === tab));
  const body = document.getElementById("cmsStudioBody");
  const d = state.cmsDraft;
  const markDirty = () => {
    state.cmsStudioDirty = true;
    const st = document.getElementById("cmsStudioStatus");
    if (st) { st.textContent = "🟡 יש שינויים שטרם נשמרו"; st.style.color = "#fbbf24"; }
  };

  if (tab === "identity") {
    body.innerHTML = `
      <div class="sub-card">
        <h4>🏷️ זהות, לוגו והודעה עליונה</h4>
        <div class="form-row">
          <div><label class="muted-text">שם האתר</label><input id="cmsBrandName" class="input-glass" value="${esc(d.brandName)}" /></div>
          <div><label class="muted-text">כותרת בלשונית הדפדפן</label><input id="cmsPageTitle" class="input-glass" value="${esc(d.pageTitle)}" /></div>
        </div>
        <div class="btn-row">
          <img id="cmsLogoPrev" src="${esc(d.brandLogo)}" style="width:46px;height:46px;border-radius:10px;object-fit:cover;border:1px solid var(--border-gold);" />
          <input id="cmsBrandLogo" dir="ltr" class="input-glass" style="flex:1;" value="${esc(d.brandLogo)}" />
          <button type="button" id="cmsPickLogoBtn" class="btn btn-xs btn-primary">📷 העלה לוגו</button>
        </div>
        <div>
          <label class="muted-text">🛡️ מצב נגן סרטונים וחסימת פרסומות</label>
          <select id="cmsVidAdMode" class="input-glass">
            <option value="adfree" ${d.videoAdBlockMode !== "nocookie" ? "selected" : ""}>🛡️ מקסימלי: זרם ישיר ללא פרסומות + גיבוי No-Cookie</option>
            <option value="nocookie" ${d.videoAdBlockMode === "nocookie" ? "selected" : ""}>🎬 נגן YouTube No-Cookie מאובטח בלבד</option>
          </select>
        </div>
      </div>
      <div class="sub-card" style="margin-top:12px;">
        <h4>📢 פס הודעה עליון</h4>
        <label class="check-item"><input type="checkbox" id="cmsAnnOn" ${d.announcement?.enabled ? "checked" : ""} /><span class="item-txt">הצג פס הודעה בראש האתר</span></label>
        <div class="form-row">
          <input id="cmsAnnTxt" class="input-glass" placeholder="טקסט ההודעה..." value="${esc(d.announcement?.text || "")}" />
          <select id="cmsAnnTone" class="input-glass">
            <option value="gold" ${d.announcement?.tone === "gold" ? "selected" : ""}>✨ זהב</option>
            <option value="success" ${d.announcement?.tone === "success" ? "selected" : ""}>✅ ירוק</option>
            <option value="danger" ${d.announcement?.tone === "danger" ? "selected" : ""}>⚠️ אדום</option>
          </select>
        </div>
      </div>
      <div class="sub-card" style="margin-top:12px;">
        <h4>⚖️ פוטר וחלון זכויות יוצרים (מלא)</h4>
        <input id="cmsFooterTxt" class="input-glass" placeholder="טקסט פוטר ({year} לשנה)" value="${esc(d.legal?.footerText || "")}" />
        <input id="cmsLegalLink" class="input-glass" placeholder="כיתוב קישור זכויות" value="${esc(d.legal?.legalLinkText || "")}" />
        <div class="form-row">
          <input id="cmsLegalTitle" class="input-glass" placeholder="כותרת חלון זכויות" value="${esc(d.legal?.modalTitle || "")}" />
          <input id="cmsLegalAccept" class="input-glass" placeholder="כיתוב כפתור אישור" value="${esc(d.legal?.acceptText || "")}" />
        </div>
        <textarea id="cmsLegalBody1" rows="2" class="input-glass" placeholder="פסקה ראשונה בחלון הזכויות">${esc(d.legal?.body1 || "")}</textarea>
        <textarea id="cmsLegalBody2" rows="2" class="input-glass" placeholder="פסקה שנייה בחלון הזכויות">${esc(d.legal?.body2 || "")}</textarea>
        <label class="check-item"><input type="checkbox" id="cmsLegalPopup" ${d.legal?.showPopupToGuests !== false ? "checked" : ""} /><span class="item-txt">הצג חלון זכויות אוטומטית בכניסה ראשונה לאורח</span></label>
      </div>
      <div class="sub-card" style="margin-top:12px;">
        <h4>🔐 מסך התחברות (ריק = ברירת מחדל לפי שפה)</h4>
        <input id="cmsAuthSub" class="input-glass" placeholder="תיאור מתחת ללוגו במסך הכניסה" value="${esc(d.authGate?.subtitle || "")}" />
        <div class="form-row">
          <input id="cmsAuthLogin" class="input-glass" placeholder="טקסט כפתור Google" value="${esc(d.authGate?.loginBtn || "")}" />
          <input id="cmsAuthLocal" class="input-glass" placeholder="טקסט כפתור מצב מקומי" value="${esc(d.authGate?.localBtn || "")}" />
        </div>
      </div>`;
    const sync = () => {
      d.brandName = document.getElementById("cmsBrandName").value;
      d.pageTitle = document.getElementById("cmsPageTitle").value;
      d.brandLogo = document.getElementById("cmsBrandLogo").value || "./icon.png";
      document.getElementById("cmsLogoPrev").src = d.brandLogo;
      d.videoAdBlockMode = document.getElementById("cmsVidAdMode").value;
      d.announcement = { enabled: document.getElementById("cmsAnnOn").checked, text: document.getElementById("cmsAnnTxt").value, tone: document.getElementById("cmsAnnTone").value };
      d.legal = {
        footerText: document.getElementById("cmsFooterTxt").value,
        legalLinkText: document.getElementById("cmsLegalLink").value,
        modalTitle: document.getElementById("cmsLegalTitle").value,
        acceptText: document.getElementById("cmsLegalAccept").value,
        body1: document.getElementById("cmsLegalBody1").value,
        body2: document.getElementById("cmsLegalBody2").value,
        showPopupToGuests: document.getElementById("cmsLegalPopup").checked
      };
      d.authGate = {
        subtitle: document.getElementById("cmsAuthSub").value.trim(),
        loginBtn: document.getElementById("cmsAuthLogin").value.trim(),
        localBtn: document.getElementById("cmsAuthLocal").value.trim()
      };
      markDirty();
    };
    body.querySelectorAll("input, select, textarea").forEach(el => { el.oninput = sync; el.onchange = sync; });
    document.getElementById("cmsPickLogoBtn").onclick = () => document.getElementById("cmsLogoUploadInput").click();
  }

  else if (tab === "recipes") {
    const list = Array.isArray(d.starterRecipes) && d.starterRecipes.length ? d.starterRecipes : JSON.parse(JSON.stringify(STARTER_RECIPES));
    d.starterRecipes = list;
    body.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px;">
        <span class="muted-text">ערוך ישירות מתכוני בסיס, תמונות וקישורי סרטונים (ללא קוד):</span>
        <button type="button" id="cmsAddStarterRec" class="btn btn-xs btn-accent">➕ הוסף מתכון חדש</button>
      </div>
      ${list.map((r, i) => `
        <div class="sub-card" style="margin-bottom:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <strong>#${i + 1} ${esc(r.title)}</strong>
            <div class="btn-row">
              <button type="button" class="btn btn-xs btn-glass" data-cms-mv-rec="${i}:-1">↑</button>
              <button type="button" class="btn btn-xs btn-glass" data-cms-mv-rec="${i}:1">↓</button>
              <button type="button" class="btn btn-xs btn-glass" data-cms-dup-rec="${i}" title="שכפל">📑</button>
              <button type="button" class="btn btn-xs btn-glass" data-cms-edit-full="${i}">📝 ערוך מלא</button>
              <button type="button" class="btn btn-xs btn-danger" data-cms-del-rec="${i}">🗑️</button>
            </div>
          </div>
          <div class="form-row">
            <input class="input-glass" data-cr-i="${i}" data-cr-f="title" value="${esc(r.title)}" placeholder="שם המתכון" />
            <input class="input-glass" dir="ltr" data-cr-i="${i}" data-cr-f="videoUrl" value="${esc(r.videoUrl || "")}" placeholder="קישור סרטון מאומת..." />
          </div>
          <div class="btn-row">
            <input class="input-glass" dir="ltr" style="flex:1;" data-cr-i="${i}" data-cr-f="image" value="${esc(r.image || "")}" placeholder="קישור תמונה..." />
            <button type="button" class="btn btn-xs btn-primary" data-cms-up-img="${i}">📷 העלה תמונה</button>
          </div>
        </div>`).join("")}`;
    body.querySelectorAll("[data-cr-i]").forEach(inp => {
      inp.oninput = () => {
        const idx = Number(inp.dataset.crI), f = inp.dataset.crF;
        d.starterRecipes[idx][f] = inp.value;
        if (f === "videoUrl") d.starterRecipes[idx]._manualVideo = Boolean(inp.value.trim());
        markDirty();
      };
    });
    body.querySelectorAll("[data-cms-mv-rec]").forEach(b => b.onclick = () => {
      const [iStr, dStr] = b.dataset.cmsMvRec.split(":");
      const i = Number(iStr), t = i + Number(dStr);
      if (t < 0 || t >= d.starterRecipes.length) return;
      [d.starterRecipes[i], d.starterRecipes[t]] = [d.starterRecipes[t], d.starterRecipes[i]];
      markDirty(); renderCmsStudioTab("recipes");
    });
    body.querySelectorAll("[data-cms-dup-rec]").forEach(b => b.onclick = () => {
      const i = Number(b.dataset.cmsDupRec);
      const copy = JSON.parse(JSON.stringify(d.starterRecipes[i]));
      copy.id = `starter_${Date.now()}`; copy.title += " (עותק)";
      d.starterRecipes.splice(i + 1, 0, copy);
      markDirty(); renderCmsStudioTab("recipes");
    });
    body.querySelectorAll("[data-cms-del-rec]").forEach(b => b.onclick = () => { d.starterRecipes.splice(Number(b.dataset.cmsDelRec), 1); markDirty(); renderCmsStudioTab("recipes"); });
    body.querySelectorAll("[data-cms-edit-full]").forEach(b => b.onclick = () => {
      const rec = d.starterRecipes[Number(b.dataset.cmsEditFull)];
      document.getElementById("cmsStudioModal").classList.add("hidden");
      switchView("upload"); populateEditorForm(rec);
    });
    body.querySelectorAll("[data-cms-up-img]").forEach(b => b.onclick = () => {
      const inp = document.getElementById("cmsRecipeImgUploadInput");
      inp.dataset.targetIdx = b.dataset.cmsUpImg;
      inp.click();
    });
    document.getElementById("cmsAddStarterRec").onclick = () => {
      d.starterRecipes.unshift({ id: `starter_${Date.now()}`, source: "starter", category: "Beef", area: "Israeli", title: "מתכון חדש", originalTitle: "New Recipe", description: "", image: "./icon.png", servings: 4, prepTime: 15, cookTime: 25, calories: 400, videoUrl: "", prepAhead: [], ingredients: [], steps: [], tips: "" });
      markDirty(); renderCmsStudioTab("recipes");
    };
  }

  else if (tab === "layout") {
    const v = d.visibility || {}, ly = d.layout || {};
    body.innerHTML = `
      <div class="sub-card">
        <h4>🧭 תפריט ניווט תחתון</h4>
        ${Object.keys(d.navTabs).map(k => `
          <div class="btn-row">
            <label class="check-item" style="padding:5px 8px;"><input type="checkbox" data-nt-vis="${k}" ${d.navTabs[k].visible !== false ? "checked" : ""} /> הצג</label>
            <input class="input-glass" style="width:62px;text-align:center;" data-nt-ic="${k}" value="${esc(d.navTabs[k].icon)}" />
            <input class="input-glass" style="flex:1;" data-nt-lb="${k}" value="${esc(d.navTabs[k].label)}" />
          </div>`).join("")}
      </div>
      <div class="sub-card" style="margin-top:12px;">
        <h4>👁️ הצגה/הסתרה ופריסה</h4>
        <label class="check-item"><input type="checkbox" data-vis="showRandomBtn" ${v.showRandomBtn !== false ? "checked" : ""} /> 🎲 כפתור "מתכון אקראי" בכותרת</label>
        <label class="check-item"><input type="checkbox" data-vis="showShoppingBtn" ${v.showShoppingBtn !== false ? "checked" : ""} /> 🛒 כפתור רשימת קניות</label>
        <label class="check-item"><input type="checkbox" data-vis="showSwipeHints" ${v.showSwipeHints !== false ? "checked" : ""} /> 💡 רמזי החלקה</label>
        <label class="check-item"><input type="checkbox" data-vis="showEnglishSub" ${v.showEnglishSub !== false ? "checked" : ""} /> 🔤 שם באנגלית מתחת לשם בעברית</label>
        <label class="check-item"><input type="checkbox" data-vis="showSyncBadge" ${v.showSyncBadge !== false ? "checked" : ""} /> 🟢 תגית סטטוס סנכרון בכותרת</label>
        <label class="check-item"><input type="checkbox" data-vis="showSwipeActions" ${v.showSwipeActions !== false ? "checked" : ""} /> 🎛️ 4 כפתורי החלקה למטה</label>
        <label class="check-item"><input type="checkbox" data-vis="showScrollDock" ${v.showScrollDock !== false ? "checked" : ""} /> ▲▼ כפתורי גלילה מהירה</label>
        <label class="check-item"><input type="checkbox" data-vis="showFooter" ${v.showFooter !== false ? "checked" : ""} /> 📄 שורת זכויות יוצרים</label>
        <div class="form-row" style="margin-top:8px;">
          <div><label class="muted-text">רוחב מינ׳ לכרטיס: <b id="vCardW">${ly.cardMinWidth || 260}px</b></label><input type="range" id="cmsCardW" min="200" max="380" value="${ly.cardMinWidth || 260}" style="width:100%;" /></div>
          <div><label class="muted-text">עיגול פינות: <b id="vRad">${ly.radius || 20}px</b></label><input type="range" id="cmsRad" min="8" max="32" value="${ly.radius || 20}" style="width:100%;" /></div>
          <div><label class="muted-text">גודל גופן: <b id="vFnt">${ly.fontScale || 100}%</b></label><input type="range" id="cmsFnt" min="85" max="120" value="${ly.fontScale || 100}" style="width:100%;" /></div>
        </div>
        <button type="button" id="cmsClearTextOv" class="btn btn-xs btn-danger" style="align-self:flex-start;">↩️ אפס טקסטים שנערכו בלחיצה (${Object.keys(d.textOverrides || {}).length})</button>
      </div>
      <div class="sub-card" style="margin-top:12px;">
        <h4>🔥 כפתורי ההחלקה (אייקון ותווית)</h4>
        ${["like","cooked","hide","nope"].map(k => `
          <div class="btn-row">
            <span class="badge" style="min-width:64px;justify-content:center;">${k}</span>
            <input class="input-glass" style="width:62px;text-align:center;" data-sa-ic="${k}" value="${esc(d.swipeActions?.[k]?.icon || "")}" />
            <input class="input-glass" style="flex:1;" data-sa-lb="${k}" value="${esc(d.swipeActions?.[k]?.label || "")}" />
          </div>`).join("")}
      </div>
      <div class="sub-card" style="margin-top:12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <h4>🤖 כפתורים מהירים של שף AI</h4>
          <button type="button" id="cmsAddAiChip" class="btn btn-xs btn-accent">➕ הוסף כפתור</button>
        </div>
        ${(d.aiQuickChips || []).map((c, i) => `
          <div class="btn-row">
            <input class="input-glass" style="flex:1;min-width:130px;" data-ac-i="${i}" data-ac-f="label" value="${esc(c.label)}" placeholder="כיתוב הכפתור" />
            <input class="input-glass" style="flex:2;min-width:170px;" data-ac-i="${i}" data-ac-f="prompt" value="${esc(c.prompt)}" placeholder="ההנחיה שתישלח לשף AI" />
            <button type="button" class="btn btn-xs btn-danger" data-ac-del="${i}">🗑️</button>
          </div>`).join("")}
      </div>`;
    const sync = () => {
      Object.keys(d.navTabs).forEach(k => {
        d.navTabs[k] = {
          visible: body.querySelector(`[data-nt-vis="${k}"]`).checked,
          icon: body.querySelector(`[data-nt-ic="${k}"]`).value,
          label: body.querySelector(`[data-nt-lb="${k}"]`).value
        };
      });
      ["like","cooked","hide","nope"].forEach(k => {
        d.swipeActions[k] = {
          icon: body.querySelector(`[data-sa-ic="${k}"]`).value,
          label: body.querySelector(`[data-sa-lb="${k}"]`).value
        };
      });
      body.querySelectorAll("[data-ac-i]").forEach(inp => {
        const idx = Number(inp.dataset.acI);
        if (d.aiQuickChips[idx]) d.aiQuickChips[idx][inp.dataset.acF] = inp.value;
      });
      body.querySelectorAll("[data-vis]").forEach(cb => d.visibility[cb.dataset.vis] = cb.checked);
      d.layout = { cardMinWidth: Number(document.getElementById("cmsCardW").value), radius: Number(document.getElementById("cmsRad").value), fontScale: Number(document.getElementById("cmsFnt").value) };
      document.getElementById("vCardW").textContent = `${d.layout.cardMinWidth}px`;
      document.getElementById("vRad").textContent = `${d.layout.radius}px`;
      document.getElementById("vFnt").textContent = `${d.layout.fontScale}%`;
      applyCmsTheme(d); markDirty();
    };
    body.querySelectorAll("input").forEach(el => { el.oninput = sync; el.onchange = sync; });
    body.querySelectorAll("[data-ac-del]").forEach(b => b.onclick = () => { d.aiQuickChips.splice(Number(b.dataset.acDel), 1); markDirty(); renderCmsStudioTab("layout"); });
    document.getElementById("cmsAddAiChip").onclick = () => { d.aiQuickChips.push({ label: "🍳 רעיון חדש", prompt: "מתכון מהיר וטעים" }); markDirty(); renderCmsStudioTab("layout"); };
    document.getElementById("cmsClearTextOv").onclick = () => { d.textOverrides = {}; markDirty(); applyLanguage(); renderCmsStudioTab("layout"); };
  }

  else if (tab === "design") {
    const th = d.theme || {};
    const cols = [["bg","רקע ראשי"],["bgCard","רקע כרטיסים"],["primary","צבע ראשי"],["accent","צבע הדגשה (זהב)"],["text","צבע טקסט"],["success","צבע הצלחה"],["danger","צבע מחיקה/התראה"]];
    body.innerHTML = `
      <div class="sub-card">
        <div style="display:flex;justify-content:space-between;align-items:center;"><h4>🎨 צבעי האתר ו-CSS חי</h4><button type="button" id="cmsResetTheme" class="btn btn-xs btn-danger">↩️ אפס עיצוב</button></div>
        <div class="cms-color-grid">
          ${cols.map(([k, lbl]) => `<label class="cms-color-box"><span>${lbl}</span><input type="color" data-th="${k}" value="${esc(th[k] || "#6366f1")}" /></label>`).join("")}
        </div>
        <label class="muted-text">CSS מותאם אישית (חל מיידית על כל האתר)</label>
        <textarea id="cmsCustomCss" class="input-glass cms-code-area">${esc(th.customCss || "")}</textarea>
      </div>`;
    const sync = () => {
      body.querySelectorAll("[data-th]").forEach(c => d.theme[c.dataset.th] = c.value);
      d.theme.customCss = document.getElementById("cmsCustomCss").value;
      applyCmsTheme(d); markDirty();
    };
    body.querySelectorAll("input, textarea").forEach(el => el.oninput = sync);
    document.getElementById("cmsResetTheme").onclick = () => { d.theme = JSON.parse(JSON.stringify(DEFAULT_CMS_CONFIG.theme)); applyCmsTheme(d); markDirty(); renderCmsStudioTab("design"); };
  }

  else if (tab === "firebase") {
    const cc = d.customCode || { enabled: true, htmlTop: "", htmlBottom: "", js: "" };
    const cfg = getFbCfg() || DEFAULT_FIREBASE_CONFIG;
    const projId = cfg?.projectId || "meirtastelab";
    const adminsCsv = ADMIN_EMAILS.join(", ");
    const buildRules = (csv) => {
      const cond = String(csv || adminsCsv).split(/[\s,;]+/).map(s => s.trim().toLowerCase()).filter(Boolean)
        .map(e => `        request.auth.token.email == "${e}"`).join(" ||\n");
      return `rules_version = '2';\nservice cloud.firestore {\n  match /databases/{database}/documents {\n    function isAdmin() {\n      return request.auth != null && (\n${cond}\n      );\n    }\n    match /siteConfig/{docId} { allow read: if true; allow write: if isAdmin(); }\n    match /allowedUsers/{email} { allow read: if request.auth != null; allow create: if request.auth != null; allow update, delete: if isAdmin(); }\n    match /users/{uid}/{document=**} { allow read, write: if request.auth != null && (request.auth.uid == uid || isAdmin()); }\n  }\n}`;
    };

    body.innerHTML = `
      <div class="sub-card">
        <h4>🔥 עורך מסמכי Firebase Firestore חי</h4>
        <div class="btn-row">
          <select id="cmsFbDocSel" class="input-glass" style="flex:1;min-width:200px;">
            <option value="siteConfig::main">🌐 siteConfig / main (הגדרות ה-CMS של האתר)</option>
            ${state.user ? `<option value="users::${esc(state.user.uid)}">👤 users / ${esc(state.user.email)} (הגדרות וקניות)</option>` : ""}
          </select>
          <button type="button" id="cmsFbLoadBtn" class="btn btn-xs btn-glass">⬇️ טען מ-Firebase</button>
        </div>
        <div id="cmsFbDocMeta" class="muted-text" style="color:#fde68a;"></div>
        <textarea id="cmsFbDocArea" class="input-glass cms-code-area" placeholder="לחץ 'טען מ-Firebase'..."></textarea>
        <div class="btn-row">
          <button type="button" id="cmsFbSaveBtn" class="btn btn-xs btn-accent">🔥 שמור ישירות ל-Firebase</button>
          <button type="button" id="cmsFbFmtBtn" class="btn btn-xs btn-glass">✨ סדר פורמט</button>
        </div>
      </div>

      <div class="sub-card" style="margin-top:12px;">
        <h4>⚡ קוד חי בענן (HTML / JS — חירום: הוסף <code>?safemode=1</code> לכתובת)</h4>
        <label class="check-item"><input type="checkbox" id="cmsCcOn" ${cc.enabled !== false ? "checked" : ""} /> הפעל קוד HTML / JS מותאם</label>
        <label class="muted-text">HTML בראש הדף</label><textarea id="cmsCcTop" class="input-glass cms-code-area" style="min-height:70px;">${esc(cc.htmlTop || "")}</textarea>
        <label class="muted-text">HTML בתחתית הדף</label><textarea id="cmsCcBot" class="input-glass cms-code-area" style="min-height:70px;">${esc(cc.htmlBottom || "")}</textarea>
        <label class="muted-text">JavaScript חי (מקבל <code>api</code>)</label><textarea id="cmsCcJs" class="input-glass cms-code-area" style="min-height:95px;">${esc(cc.js || "")}</textarea>
      </div>

      <div class="sub-card" style="margin-top:12px;">
        <h4>🛡️ חוקי אבטחה <code>firestore.rules</code> (חובה לפרסם פעם אחת ב-Firebase Console לשמירת CMS בענן)</h4>
        <input id="cmsRulesAdmins" dir="ltr" class="input-glass" value="${esc(adminsCsv)}" />
        <textarea id="cmsRulesArea" class="input-glass cms-code-area" style="min-height:135px;">${esc(buildRules(adminsCsv))}</textarea>
        <div class="btn-row">
          <button type="button" id="cmsCopyRulesBtn" class="btn btn-xs btn-glass">📋 העתק firestore.rules</button>
          <a href="https://console.firebase.google.com/project/${encodeURIComponent(projId)}/firestore/rules" target="_blank" rel="noopener noreferrer" class="btn btn-xs btn-primary">🔗 פתח Rules ב-Firebase Console ↗</a>
        </div>
      </div>`;

    const sync = () => {
      d.customCode = { enabled: document.getElementById("cmsCcOn").checked, htmlTop: document.getElementById("cmsCcTop").value, htmlBottom: document.getElementById("cmsCcBot").value, js: document.getElementById("cmsCcJs").value };
      markDirty();
    };
    ["cmsCcOn", "cmsCcTop", "cmsCcBot", "cmsCcJs"].forEach(id => {
      const el = document.getElementById(id);
      if (el) { el.oninput = sync; el.onchange = sync; }
    });

    const loadFbDoc = async () => {
      if (!state.db) return showToast("⚠️ אין חיבור Firebase פעיל");
      const [col, docId] = (document.getElementById("cmsFbDocSel").value || "").split("::");
      document.getElementById("cmsFbDocMeta").textContent = "⏳ טוען...";
      try {
        const snap = await getDoc(doc(state.db, col, docId));
        const txt = snap.exists() ? JSON.stringify(snap.data(), null, 2) : "{}";
        document.getElementById("cmsFbDocArea").value = txt;
        document.getElementById("cmsFbDocMeta").textContent = `✅ ${col}/${docId} • ${(new Blob([txt]).size / 1024).toFixed(1)} KB`;
      } catch (err) { document.getElementById("cmsFbDocMeta").textContent = `❌ ${err.message}`; }
    };
    document.getElementById("cmsFbLoadBtn").onclick = loadFbDoc;
    document.getElementById("cmsFbDocSel").onchange = loadFbDoc;
    document.getElementById("cmsFbFmtBtn").onclick = () => {
      try { document.getElementById("cmsFbDocArea").value = JSON.stringify(JSON.parse(document.getElementById("cmsFbDocArea").value), null, 2); }
      catch (err) { showToast(`❌ ${err.message}`); }
    };
    document.getElementById("cmsFbSaveBtn").onclick = async () => {
      if (!state.db || !state.isAdmin) return showToast("⚠️ שמירה ישירה ל-Firebase זמינה לאדמין מחובר");
      const [col, docId] = (document.getElementById("cmsFbDocSel").value || "").split("::");
      try {
        const parsed = JSON.parse(document.getElementById("cmsFbDocArea").value);
        if (!confirm(`לשמור ישירות למסמך ${col}/${docId} ב-Firebase?`)) return;
        await setDoc(doc(state.db, col, docId), parsed);
        showToast(`🔥 ${col}/${docId} נשמר ישירות ב-Firebase!`);
      } catch (err) { showToast(`❌ ${err.message}`); }
    };
    document.getElementById("cmsRulesAdmins").oninput = (e) => { document.getElementById("cmsRulesArea").value = buildRules(e.target.value); };
    document.getElementById("cmsCopyRulesBtn").onclick = () => navigator.clipboard.writeText(document.getElementById("cmsRulesArea").value).then(() => showToast("📋 קוד firestore.rules הועתק!"));
    setTimeout(loadFbDoc, 60);
  }

  else if (tab === "json") {
    body.innerHTML = `
      <div class="sub-card">
        <h4>🧬 עורך JSON מלא (שליטה ב-100% בכל הגדרות האתר)</h4>
        <textarea id="cmsRawJson" class="input-glass cms-code-area" style="min-height:280px;">${esc(JSON.stringify(d, null, 2))}</textarea>
        <div class="btn-row">
          <button type="button" id="cmsApplyJson" class="btn btn-xs btn-accent">✅ החל JSON לטיוטה</button>
          <button type="button" id="cmsFmtJson" class="btn btn-xs btn-glass">✨ סדר פורמט</button>
          ${state.lastJsonRollback ? `<button type="button" id="cmsRollJson" class="btn btn-xs btn-danger">↩️ שחזר קודם</button>` : ""}
        </div>
      </div>`;
    document.getElementById("cmsFmtJson").onclick = () => { try { document.getElementById("cmsRawJson").value = JSON.stringify(JSON.parse(document.getElementById("cmsRawJson").value), null, 2); } catch (e) { showToast(`❌ ${e.message}`); } };
    document.getElementById("cmsApplyJson").onclick = () => {
      try {
        state.lastJsonRollback = JSON.parse(JSON.stringify(state.cmsDraft));
        state.cmsDraft = mergeCmsConfig(JSON.parse(document.getElementById("cmsRawJson").value));
        applyCmsTheme(state.cmsDraft); markDirty(); showToast("✅ JSON הוחל לטיוטה — לחץ שמור ופרסם");
      } catch (e) { showToast(`❌ ${e.message}`); }
    };
    document.getElementById("cmsRollJson")?.addEventListener("click", () => { state.cmsDraft = state.lastJsonRollback; state.lastJsonRollback = null; renderCmsStudioTab("json"); });
  }
}

function initFullCmsEngine() {
  updateCmsAdminVisibility();
  applyCmsToDom();

  const quickMenu = document.getElementById("cmsQuickMenu");
  const headerCmsBtn = document.getElementById("btnHeaderCmsMenu");
  headerCmsBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    quickMenu?.classList.toggle("hidden");
  });
  document.addEventListener("click", (e) => {
    if (quickMenu && !quickMenu.classList.contains("hidden") && !e.target.closest("#cmsQuickMenu, #btnHeaderCmsMenu")) {
      closeCmsQuickMenu();
    }
  });

  const toggleLiveHandler = async () => {
    closeCmsQuickMenu();
    if (state.liveEditMode) { await saveCmsConfig(state.cms, "✅ שינויי העריכה החיה נשמרו!"); setLiveEditMode(false); }
    else setLiveEditMode(true);
  };
  document.getElementById("btnToggleLiveEdit")?.addEventListener("click", toggleLiveHandler);
  document.getElementById("btnAccountLiveEdit")?.addEventListener("click", toggleLiveHandler);
  document.getElementById("btnOpenCmsStudio")?.addEventListener("click", () => { closeCmsQuickMenu(); openCmsStudio("identity"); });
  document.getElementById("btnAccountCmsStudio")?.addEventListener("click", () => openCmsStudio("identity"));
  document.getElementById("btnQuickCmsRecipes")?.addEventListener("click", () => { closeCmsQuickMenu(); openCmsStudio("recipes"); });
  document.getElementById("btnQuickCmsDesign")?.addEventListener("click", () => { closeCmsQuickMenu(); openCmsStudio("design"); });
  document.getElementById("btnQuickCmsFirebase")?.addEventListener("click", () => { closeCmsQuickMenu(); openCmsStudio("firebase"); });
  document.getElementById("dockStudioBtn")?.addEventListener("click", () => openCmsStudio("identity"));
  document.getElementById("dockSaveExitBtn")?.addEventListener("click", async () => {
    if (!document.getElementById("liveEditDrawer").hidden) await document.getElementById("btnLiveEditSave").onclick?.();
    await saveCmsConfig(state.cms, "✅ כל השינויים נשמרו ויצאת ממצב עריכה!");
    setLiveEditMode(false);
  });
  document.getElementById("dockDiscardBtn")?.addEventListener("click", async () => {
    if (state.liveSessionDirty && !confirm("לבטל את כל השינויים ולצאת ללא שמירה?")) return;
    if (state.liveSessionSnapshot) {
      if (state.liveSessionDirty) await saveCmsConfig(state.liveSessionSnapshot, "");
      else { state.cms = mergeCmsConfig(state.liveSessionSnapshot); saveLocal(KEYS.CMS, state.cms); applyCmsToDom(); }
    }
    setLiveEditMode(false); showToast("↩️ יצאת ללא שמירה — האתר חזר למצב הקודם");
  });
  document.getElementById("dockClickTextBtn")?.addEventListener("click", (e) => {
    state.clickTextEditEnabled = !state.clickTextEditEnabled;
    document.body.classList.toggle("cms-text-edit-mode", state.liveEditMode && state.clickTextEditEnabled);
    e.currentTarget.classList.toggle("active-cms-btn", state.clickTextEditEnabled);
  });
  document.getElementById("btnLiveEditCancel")?.addEventListener("click", () => closeLiveEditDrawer(true));
  document.getElementById("btnLiveEditCancelX")?.addEventListener("click", () => closeLiveEditDrawer(true));
  document.getElementById("btnCmsCtxClose")?.addEventListener("click", closeCmsContextMenu);
  document.getElementById("cmsCtxBackdrop")?.addEventListener("click", (e) => { if (e.target.id === "cmsCtxBackdrop") closeCmsContextMenu(); });

  document.querySelectorAll("#cmsStudioTabsBar [data-cms-tab]").forEach(b => b.onclick = () => renderCmsStudioTab(b.dataset.cmsTab));
  const closeStudio = () => {
    if (state.cmsStudioDirty && !confirm("לצאת ללא שמירה?")) return;
    applyCmsTheme(state.cms);
    document.getElementById("cmsStudioModal").classList.add("hidden");
  };
  document.getElementById("btnCloseCmsStudio")?.addEventListener("click", closeStudio);
  document.getElementById("btnDiscardCmsStudio")?.addEventListener("click", closeStudio);
  document.getElementById("btnSaveCmsStudio")?.addEventListener("click", async () => {
    state.cmsStudioDirty = false;
    await saveCmsConfig(state.cmsDraft, "✅ כל שינויי הסטודיו נשמרו ופורסמו!");
    document.getElementById("cmsStudioModal").classList.add("hidden");
    fetchGlobalRecipes({ category: state.activeDiscoverCat, area: document.getElementById("globalAreaSelect")?.value || "" });
  });

  document.getElementById("cmsLogoUploadInput")?.addEventListener("change", async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    const url = await compressCmsImage(f, 256, 160000);
    if (state.cmsDraft) { state.cmsDraft.brandLogo = url; renderCmsStudioTab("identity"); state.cmsStudioDirty = true; }
    e.target.value = "";
  });
  document.getElementById("cmsRecipeImgUploadInput")?.addEventListener("change", async (e) => {
    const f = e.target.files?.[0]; const idx = Number(e.target.dataset.targetIdx);
    if (!f || !state.cmsDraft?.starterRecipes?.[idx]) return;
    state.cmsDraft.starterRecipes[idx].image = await compressCmsImage(f, 900, 220000);
    state.cmsStudioDirty = true; renderCmsStudioTab("recipes");
    e.target.value = "";
  });

  // עריכה בלחיצה ישירה על טקסט + לחיצה ארוכה / קליק ימני על כל אלמנט
  let holdTimer = null, sx = 0, sy = 0;
  const ring = document.getElementById("cmsHoldRing");
  const clearHold = () => { clearTimeout(holdTimer); holdTimer = null; if (ring) ring.hidden = true; };
  document.addEventListener("pointerdown", (e) => {
    if (!state.liveEditMode || (e.pointerType === "mouse" && e.button !== 0)) return;
    if (e.target.closest("input, textarea, select, #cmsStudioModal, #liveEditDrawer, #cmsCtxBackdrop, #floatingEditDock, #cmsQuickMenu")) return;
    sx = e.clientX; sy = e.clientY;
    const target = e.target;
    if (ring) { ring.style.left = `${sx}px`; ring.style.top = `${sy}px`; ring.hidden = false; }
    holdTimer = setTimeout(() => { clearHold(); navigator.vibrate?.(20); openCmsContextMenu(target, sx, sy); }, 450);
  }, { passive: true });
  document.addEventListener("pointermove", (e) => { if (holdTimer && Math.hypot(e.clientX - sx, e.clientY - sy) > 10) clearHold(); }, { passive: true });
  document.addEventListener("pointerup", clearHold, { passive: true });
  document.addEventListener("pointercancel", clearHold, { passive: true });
  document.addEventListener("contextmenu", (e) => {
    if (!state.liveEditMode) return;
    if (e.target.closest("input, textarea, select, #cmsStudioModal, #liveEditDrawer, #cmsCtxBackdrop, #floatingEditDock, #cmsQuickMenu")) return;
    e.preventDefault(); clearHold(); openCmsContextMenu(e.target, e.clientX, e.clientY);
  });
  document.addEventListener("click", (e) => {
    if (!state.liveEditMode || !state.clickTextEditEnabled) return;
    if (e.target.closest("#cmsStudioModal, #liveEditDrawer, #cmsCtxBackdrop, #floatingEditDock, #cmsQuickMenu, #btnHeaderCmsMenu, .live-edit-pencil")) return;
    const txt = e.target.closest("[data-cms-text]");
    if (txt) { e.preventDefault(); e.stopPropagation(); openDirectTextEditor(txt); }
  }, true);
}

// Boot — משחזר בדיוק את המסך, הקטגוריה, הכרטיס, הגלילה, המתכון הפתוח והטיימר מהפעם הקודמת!
(function boot() {
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  const sess = loadSessionState();

  state.deckCat = sess.deckCat;
  state.activeDiscoverCat = sess.discoverCat;
  state.activeFavCat = sess.favCat;
  state.pendingScrollY = sess.scrollY || 0;
  state.scrollRestoreGuardUntil = state.pendingScrollY > 0 ? Date.now() + 4500 : 0;

  if (sess.topSwipeRecipe && sess.topSwipeRecipe.id && !state.savedRecipes[sess.topSwipeRecipe.id] && isRecipeAllowedByDietary(sess.topSwipeRecipe)) {
    state.deck.unshift(sess.topSwipeRecipe);
  }

  bindEvents();
  populateSettingsUI();
  applyLanguage();
  initFullCmsEngine();
  refreshCustomExclusionsEn();

  document.querySelectorAll("#swipeCategoryPills .pill").forEach(p => p.classList.toggle("active", p.dataset.swipeCat === state.deckCat));
  document.querySelectorAll("#discoverCategoryTabs .cat-tab").forEach(b => b.classList.toggle("active", b.dataset.cat === state.activeDiscoverCat));
  document.querySelectorAll("#favFilterTabs .cat-tab").forEach(b => b.classList.toggle("active", b.dataset.favCat === state.activeFavCat));

  if (document.getElementById("globalSearchInput")) document.getElementById("globalSearchInput").value = sess.discoverQuery;
  if (document.getElementById("globalAreaSelect")) document.getElementById("globalAreaSelect").value = sess.discoverArea;
  if (document.getElementById("globalSortSelect")) document.getElementById("globalSortSelect").value = sess.discoverSort;
  if (document.getElementById("favSearchInput")) document.getElementById("favSearchInput").value = sess.favQuery;
  if (document.getElementById("favSortSelect")) document.getElementById("favSortSelect").value = sess.favSort;

  renderFavoritesGrid();
  renderShoppingList();
  initFirebase();

  navViewStack = sess.view === "swipe" ? ["swipe"] : ["swipe", sess.view];
  initAppBackNavigation();

  switchView(sess.view, { preserveScroll: true, skipSave: true });
  fetchGlobalRecipes({ query: sess.discoverQuery, category: state.activeDiscoverCat, area: sess.discoverArea });
  setTimeout(prefetchRandomRecipes, 1200);

  if (sess.openRecipeModal?.recipe) {
    openRecipeModal(sess.openRecipeModal.recipe, sess.openRecipeModal).then(() => {
      if (sess.cookingMode?.open && state.currentRecipe) {
        openCookingMode(state.currentRecipe, sess.cookingMode.stepIdx || 0, true);
      }
    });
  }

  if (sess.activeTimer?.endAt) {
    const remMs = sess.activeTimer.endAt - Date.now();
    if (remMs > 0) startTimer(Math.ceil(remMs / 1000), sess.activeTimer.label, sess.activeTimer.endAt);
    else if (remMs > -15 * 60 * 1000) triggerTimerFinished(sess.activeTimer.label);
    else saveSessionState({ activeTimer: null });
  }
})();
setTimeout(() => {
  if (!state.isAdmin && state.cms?.legal?.showPopupToGuests !== false && localStorage.getItem(KEYS.LEGAL) !== "1") {
    document.getElementById("legalModalOverlay").classList.remove("hidden");
  }
}, 1800);
