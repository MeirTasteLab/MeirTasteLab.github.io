import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import { initializeFirestore, persistentLocalCache, memoryLocalCache, doc, setDoc, deleteDoc, getDoc, getDocs, collection, onSnapshot } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

// =========================================================================
// ⚙️ הגדרות ברירת מחדל (הדבק כאן את Firebase Config של הפרויקט החדש שלך, או הזן במסך "חשבון")
// =========================================================================
const DEFAULT_FIREBASE_CONFIG = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: ""
};

const ADMIN_EMAILS = ["meirhadad74@gmail.com", "meirhadad75@gmail.com"];
const KEYS = {
  SAVED: "mcc_saved_recipes_v1",
  SHOPPING: "mcc_shopping_v1",
  SETTINGS: "mcc_settings_v1",
  TRANS: "mcc_trans_cache_v1",
  LEGAL: "mcc_legal_ack_v1",
  LOCAL_BYPASS: "mcc_local_bypass_v1"
};

// =========================================================================
// 🍲 מאגר פתיחה מאומת בעברית (עובד מיד גם באופליין!)
// =========================================================================
const STARTER_RECIPES = [
  {
    id: "starter_salmon_bowl", source: "starter", category: "Seafood", area: "ים-תיכוני",
    title: "פילה סלמון צרוב בדבש, שום ולימון עם אורז ובטטה",
    description: "מנה ביתית עסיסית, עשירה בחלבון ואומגה 3, שמוכנה במחבת או בתנור בפחות מחצי שעה.",
    image: "https://images.unsplash.com/photo-1467003909585-2f8a72700288?auto=format&fit=crop&w=900&q=80",
    servings: 2, prepTime: 10, cookTime: 18, calories: 540,
    videoUrl: "https://www.youtube.com/watch?v=xQ6K3G5kY7g",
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
    id: "starter_lentil_soup", source: "starter", category: "Soup", area: "ביתי ישראלי",
    title: "מרק עדשים כתומות וירקות שורש עשיר בסיר אחד",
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
    id: "starter_shakshuka", source: "starter", category: "Breakfast", area: "ישראלי",
    title: "שקשוקה עגבניות צלויות, פלפל קלוי ושום",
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
    id: "starter_chicken_pasta", source: "starter", category: "Pasta", area: "איטלקי",
    title: "פסטה חזה עוף ופטריות ברוטב שום-שמנת קליל",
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
  activeFavCat: "all",
  currentRecipe: null,
  scaleMode: "servings", // 'servings' | 'people'
  scaleServings: 4,
  scalePeople: 2,
  scaleAppetite: 1, // 0.75 | 1 | 1.35
  checkedIngs: new Set(),
  checkedPrep: new Set(),
  checkedSteps: new Set(),
  pendingUploadImage: null,
  // Cooking mode & timer
  cookStepIdx: 0,
  wakeLock: null,
  timerLeftSec: 0,
  timerInterval: null,
  // Firebase
  fbApp: null, auth: null, db: null, user: null, isApproved: false, isAdmin: false,
  unsubUser: null, unsubRecipes: null, unsubAdmin: null, cloudLoaded: false
};

const transCache = loadLocal(KEYS.TRANS, {});

function loadLocal(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key) || "null") ?? fallback; } catch { return fallback; }
}
function saveLocal(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
}
function loadSettings() {
  const raw = loadLocal(KEYS.SETTINGS, {});
  return {
    geminiKey: raw.geminiKey || "",
    groqKey: raw.groqKey || "",
    openrouterKey: raw.openrouterKey || "",
    spoonacularKey: raw.spoonacularKey || "",
    firebaseConfig: raw.firebaseConfig || null,
    updatedAt: raw.updatedAt || ""
  };
}
function esc(s = "") {
  return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function setBusy(on) {
  document.getElementById("globalTopLoader")?.classList.toggle("hidden", !on);
}
function showToast(msg, undoFn = null) {
  const host = document.getElementById("toastContainer");
  const el = document.createElement("div");
  el.className = "toast";
  el.innerHTML = `<span>${esc(msg)}</span>`;
  if (undoFn) {
    const b = document.createElement("button");
    b.className = "btn btn-xs btn-accent";
    b.textContent = "↩️ בטל";
    b.onclick = () => { undoFn(); el.remove(); };
    el.appendChild(b);
  }
  host.appendChild(el);
  setTimeout(() => el.remove(), undoFn ? 5500 : 3400);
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
  const baseAmt = parseFractionValue(ing.amount);
  let unit = String(ing.unit || "").trim();
  const name = String(ing.name || "").trim();
  if (!baseAmt) return { displayQty: unit, name, scaledAmt: 0, unit };

  let amt = baseAmt * factor;

  // המרות יחידות חכמות ואמינות בזמן שינוי כמויות
  const uLow = unit.toLowerCase();
  if ((uLow === "גרם" || uLow === "ג׳" || uLow === "g") && amt >= 1000) {
    amt = amt / 1000; unit = "ק״ג";
  } else if ((uLow === "ק״ג" || uLow === "kg") && amt < 0.5) {
    amt = Math.round(amt * 1000); unit = "גרם";
  } else if ((uLow === "מ״ל" || uLow === "ml") && amt >= 1000) {
    amt = amt / 1000; unit = "ליטר";
  } else if ((uLow === "ליטר" || uLow === "l") && amt < 0.5) {
    amt = Math.round(amt * 1000); unit = "מ״ל";
  } else if ((uLow === "כפית" || uLow === "כפיות" || uLow === "tsp") && amt >= 3) {
    amt = amt / 3; unit = amt === 1 ? "כף" : "כפות";
  } else if ((uLow === "כף" || uLow === "כפות" || uLow === "tbsp") && amt >= 16) {
    amt = amt / 16; unit = amt === 1 ? "כוס" : "כוסות";
  }

  // התאמת יחיד/רבים בעברית
  if (unit === "כף" && amt > 1) unit = "כפות";
  if (unit === "כפות" && amt <= 1) unit = "כף";
  if (unit === "כפית" && amt > 1) unit = "כפיות";
  if (unit === "כפיות" && amt <= 1) unit = "כפית";
  if (unit === "כוס" && amt > 1) unit = "כוסות";
  if (unit === "כוסות" && amt <= 1) unit = "כוס";
  if (unit === "יחידה" && amt > 1) unit = "יחידות";
  if (unit === "יחידות" && amt <= 1) unit = "יחידה";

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
// 🌐 תרגום חכם ומאגר מתכונים עולמי (TheMealDB חינמי + Spoonacular אופציונלי)
// =========================================================================
async function translateToHebrew(text) {
  const s = String(text || "").trim();
  if (!s || /[\u0590-\u05FF]/.test(s)) return s;
  const key = s.slice(0, 120);
  if (transCache[key]) return transCache[key];
  try {
    const res = await fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=he&dt=t&q=${encodeURIComponent(s.slice(0, 1800))}`);
    const data = await res.json();
    const out = Array.isArray(data?.[0]) ? data[0].map(x => x?.[0] || "").join("").trim() : s;
    if (out) { transCache[key] = out; saveLocal(KEYS.TRANS, transCache); return out; }
  } catch {}
  return s;
}

async function translateToEnglish(text) {
  const s = String(text || "").trim();
  if (!s || !/[\u0590-\u05FF]/.test(s)) return s;
  try {
    const res = await fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=he&tl=en&dt=t&q=${encodeURIComponent(s)}`);
    const data = await res.json();
    return Array.isArray(data?.[0]) ? data[0].map(x => x?.[0] || "").join("").trim() : s;
  } catch { return s; }
}

function parseMealDbRecipe(m) {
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
    area: m.strArea || "בינלאומי",
    title: m.strMeal || "מתכון",
    originalTitle: m.strMeal || "",
    description: `מתכון ${m.strArea || ""} קלאסי מקטגוריית ${m.strCategory || ""}`,
    image: m.strMealThumb || "",
    servings: 4,
    prepTime: 15,
    cookTime: 30,
    calories: 450,
    videoUrl: m.strYoutube || "",
    prepAhead: ["להכין ולשקול את כל הרכיבים על השיש לפני תחילת הבישול."],
    ingredients,
    steps: rawSteps.length ? rawSteps.map(t => ({ text: t, videoUrl: "" })) : [{ text: m.strInstructions || "", videoUrl: "" }],
    tips: m.strSource ? `מקור המתכון: ${m.strSource}` : "",
    needsTranslate: true
  };
}

async function fetchGlobalRecipes({ query = "", category = "all", area = "" } = {}) {
  setBusy(true);
  const statusEl = document.getElementById("discoverStatus");
  statusEl.textContent = "⏳ טוען מתכונים מהמאגר העולמי...";

  try {
    let results = [];
    const qEn = query ? await translateToEnglish(query) : "";

    // 1) Local Hebrew Starters matching filter
    const localHits = STARTER_RECIPES.filter(r => {
      const catOk = category === "all" || r.category === category;
      const qOk = !query || (r.title + " " + r.description + " " + r.ingredients.map(i => i.name).join(" ")).toLowerCase().includes(query.toLowerCase());
      return catOk && qOk && !area;
    });
    results.push(...localHits);

    // 2) TheMealDB Free Massive API (Zero key required)
    let meals = [];
    if (qEn) {
      const [byName, byIng] = await Promise.all([
        fetch(`https://www.themealdb.com/api/json/v1/1/search.php?s=${encodeURIComponent(qEn)}`).then(r => r.json()).catch(() => ({})),
        fetch(`https://www.themealdb.com/api/json/v1/1/filter.php?i=${encodeURIComponent(qEn)}`).then(r => r.json()).catch(() => ({}))
      ]);
      meals = [...(byName.meals || [])];
      const existingIds = new Set(meals.map(x => x.idMeal));
      (byIng.meals || []).slice(0, 8).forEach(x => { if (!existingIds.has(x.idMeal)) meals.push(x); });
    } else if (area) {
      const r = await fetch(`https://www.themealdb.com/api/json/v1/1/filter.php?a=${encodeURIComponent(area)}`).then(x => x.json()).catch(() => ({}));
      meals = (r.meals || []).slice(0, 16);
    } else if (category !== "all" && category !== "Soup") {
      const r = await fetch(`https://www.themealdb.com/api/json/v1/1/filter.php?c=${encodeURIComponent(category)}`).then(x => x.json()).catch(() => ({}));
      meals = (r.meals || []).slice(0, 16);
    } else {
      const searchSeed = category === "Soup" ? "soup" : "a";
      const r = await fetch(`https://www.themealdb.com/api/json/v1/1/search.php?${category === "Soup" ? "s=soup" : "f=c"}`).then(x => x.json()).catch(() => ({}));
      meals = (r.meals || []).slice(0, 14);
    }

    // Parse full or stub meals
    for (const m of meals) {
      if (m.strInstructions) {
        results.push(parseMealDbRecipe(m));
      } else {
        results.push({
          id: `mdb_${m.idMeal}`, idMeal: m.idMeal, source: "themealdb_stub",
          category: category !== "all" ? category : "Beef", area: area || "בינלאומי",
          title: m.strMeal, originalTitle: m.strMeal, description: "לחץ לפתיחת המתכון המלא (יתורגם אוטומטית לעברית) + סרטון",
          image: m.strMealThumb, servings: 4, prepTime: 15, cookTime: 30, calories: 420,
          ingredients: [], steps: [], prepAhead: [], needsFetchFull: true
        });
      }
    }

    // 3) Optional Spoonacular API (360,000+ recipes if user entered free key)
    if (state.settings.spoonacularKey && (qEn || category !== "all")) {
      const spUrl = `https://api.spoonacular.com/recipes/complexSearch?apiKey=${encodeURIComponent(state.settings.spoonacularKey)}&query=${encodeURIComponent(qEn || category)}&addRecipeInformation=true&fillIngredients=true&number=8`;
      const spRes = await fetch(spUrl).then(r => r.json()).catch(() => ({}));
      (spRes.results || []).forEach(r => {
        results.push({
          id: `sp_${r.id}`, source: "spoonacular", category: category !== "all" ? category : "Beef",
          area: (r.cuisines || [])[0] || "עולמי", title: r.title, originalTitle: r.title,
          description: String(r.summary || "").replace(/<[^>]+>/g, "").slice(0, 160),
          image: r.image || "", servings: r.servings || 4,
          prepTime: r.preparationMinutes > 0 ? r.preparationMinutes : 15,
          cookTime: r.readyInMinutes || 30, calories: 450, videoUrl: "",
          prepAhead: ["להכין את כל הרכיבים מראש לפי הסדר."],
          ingredients: (r.extendedIngredients || []).map(i => ({ amount: i.amount || 0, unit: i.unit || "", name: i.name || i.original })),
          steps: (r.analyzedInstructions?.[0]?.steps || []).map(s => ({ text: s.step, videoUrl: "" })),
          tips: "", needsTranslate: true
        });
      });
    }

    // Translate titles smoothly in background for Hebrew readability
    state.discoverList = results;
    renderDiscoverGrid();
    statusEl.textContent = `נמצאו ${results.length} מתכונים — מתרגם כותרות לעברית...`;

    await Promise.all(results.slice(0, 18).map(async (r) => {
      if (!/[\u0590-\u05FF]/.test(r.title)) r.title = await translateToHebrew(r.title);
    }));
    renderDiscoverGrid();
    statusEl.textContent = `מוצגים ${results.length} מתכונים מוכנים להכנה`;
  } finally {
    setBusy(false);
  }
}

async function ensureFullRecipeLoaded(recipe) {
  let r = { ...recipe };
  if (r.needsFetchFull && r.idMeal) {
    setBusy(true);
    try {
      const data = await fetch(`https://www.themealdb.com/api/json/v1/1/lookup.php?i=${encodeURIComponent(r.idMeal)}`).then(x => x.json());
      if (data?.meals?.[0]) r = parseMealDbRecipe(data.meals[0]);
    } finally { setBusy(false); }
  }
  if (r.needsTranslate) {
    setBusy(true);
    try {
      const [trTitle, trDesc, trIngs, trSteps] = await Promise.all([
        translateToHebrew(r.title),
        translateToHebrew(r.description),
        Promise.all((r.ingredients || []).map(async (i) => ({
          ...i,
          unit: await translateToHebrew(i.unit),
          name: await translateToHebrew(i.name)
        }))),
        Promise.all((r.steps || []).map(async (st) => ({
          ...st,
          text: await translateToHebrew(st.text)
        })))
      ]);
      r.title = trTitle; r.description = trDesc; r.ingredients = trIngs; r.steps = trSteps;
      r.needsTranslate = false;
    } finally { setBusy(false); }
  }
  return r;
}

// =========================================================================
// 🤖 מנוע AI מאוחד (Gemini + Groq + OpenRouter + חינמי)
// =========================================================================
async function runAI(systemPrompt, userPrompt, { imageBase64 = null } = {}) {
  const s = state.settings;
  const callGemini = async () => {
    for (const model of ["gemini-2.5-flash", "gemini-2.0-flash"]) {
      const parts = [{ text: `${systemPrompt}\n\n${userPrompt}` }];
      if (imageBase64) {
        const b64 = imageBase64.includes(",") ? imageBase64.split(",")[1] : imageBase64;
        parts.push({ inline_data: { mime_type: "image/jpeg", data: b64 } });
      }
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(s.geminiKey)}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts }], generationConfig: { temperature: 0.3 } })
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        const txt = json?.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("").trim();
        if (txt) return { text: txt, engine: `Gemini (${model})` };
      }
    }
    throw new Error("Gemini API error");
  };
  const callCompat = async (url, key, model) => {
    const res = await fetch(url, {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({ model, temperature: 0.3, messages: [{ role: "system", content: systemPrompt }, { role: "user", content: userPrompt }] })
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(j?.error?.message || `HTTP ${res.status}`);
    return j?.choices?.[0]?.message?.content?.trim();
  };
  const callFree = async () => {
    const res = await fetch("https://text.pollinations.ai/", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: "openai", private: true, messages: [{ role: "system", content: systemPrompt }, { role: "user", content: userPrompt }] })
    });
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

const RECIPE_JSON_SCHEMA = `החזר JSON תקין בלבד (ללא טקסט מסביב) בעברית עשירה, מקצועית ומדויקת במבנה:
{
  "title": "שם מתכון ברור ומגרה",
  "category": "Seafood|Chicken|Beef|Pasta|Soup|Vegetarian|Breakfast|Dessert",
  "area": "סגנון מטבח",
  "description": "תיאור קצר של המנה",
  "servings": 4,
  "prepTime": 15,
  "cookTime": 25,
  "calories": 420,
  "prepAhead": ["הכנה מראש 1 (קיצוץ/השריה/חימום תנור)", "הכנה מראש 2"],
  "ingredients": [{"amount": 2, "unit": "כפות", "name": "שמן זית"}],
  "steps": [{"text": "הוראה מפורטת עם זמנים וטמפרטורות", "videoSearchHint": "מונח קצר לחיפוש הדגמת טכניקה אם השלב דורש טכניקה"}],
  "tips": "טיפ שף להצלחה מובטחת"
}`;

// --- AI Chef Recommendation ---
async function handleAiChefSubmit(e) {
  e?.preventDefault();
  const promptText = document.getElementById("aiChefInput").value.trim();
  if (!promptText) return showToast("כתוב מה מתחשק לך או מה יש במקרר");
  const people = Number(document.getElementById("aiChefPeople").value || 2);
  const diet = document.getElementById("aiChefDiet").value;
  const statusEl = document.getElementById("aiChefStatus");
  const outEl = document.getElementById("aiChefResults");

  setBusy(true);
  statusEl.textContent = "👨‍🍳 שף ה-AI בונה ומתאים לך מתכון מדויק...";
  try {
    const sys = `אתה שף קולינרי ישראלי מקצועי. התאם מתכון מושלם ומדויק לבקשת המשתמש, כולל כמויות מספריות מדויקות (שניתנות להכפלה), הכנות מראש, שלבי הכנה ברורים וזמני בישול.\n${RECIPE_JSON_SCHEMA}`;
    const usr = `בקשה: ${promptText}\nכמות אנשים/מנות רצויה: ${people}\nהעדפה תזונתית: ${diet || "ללא"}`;
    const { text, engine } = await runAI(sys, usr);
    const data = extractJson(text);
    const rec = {
      ...data,
      id: `ai_${Date.now()}`,
      source: "ai",
      image: "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=900&q=80",
      videoUrl: "",
      steps: (data.steps || []).map(st => typeof st === "string" ? { text: st, videoUrl: "" } : { text: st.text || "", videoUrl: "", videoSearchHint: st.videoSearchHint || "" })
    };
    statusEl.textContent = `✅ מתכון הותאם ונבנה בהצלחה (${engine}) — לחץ לפתיחה, חישוב כמויות ושמירה!`;
    outEl.innerHTML = renderRecipeCardHtml(rec);
    bindCardButtons(outEl, [rec]);
    openRecipeModal(rec);
  } catch (err) {
    statusEl.textContent = `❌ ${err.message}`;
  } finally { setBusy(false); }
}

// --- Smart Upload (Image or Messy Text -> Structured Professional Recipe) ---
async function handleAiStructureUpload() {
  const rawText = document.getElementById("uploadRecipeTextInput").value.trim();
  if (!rawText && !state.pendingUploadImage) return showToast("העלה תמונה או הדבק טקסט של מתכון");
  const statusEl = document.getElementById("uploadAiStatus");
  setBusy(true);
  statusEl.textContent = "✨ ה-AI מנתח, מארגן ומשלים פרטים חסרים בצורה מקצועית...";
  try {
    const sys = `אתה עורך מתכונים מקצועי. קבל תמונה של מנה או מתכון ו/או טקסט חופשי, סדר הכל בצורה מקצועית, אחידה וברורה, והשלם בצורה חכמה ומדויקת כל מה שחסר (כמויות מספריות מדויקות, יחידות מידה, הכנות מראש, זמני בישול, קלוריות משוערות וטיפים).\n${RECIPE_JSON_SCHEMA}`;
    const usr = rawText ? `טקסט/הנחיות מהמשתמש:\n${rawText}` : "זהה את המנה או המתכון בתמונה והפק מתכון שלם ומדויק.";
    const { text, engine } = await runAI(sys, usr, { imageBase64: state.pendingUploadImage });
    const d = extractJson(text);
    populateEditorForm({
      id: `mine_${Date.now()}`,
      ...d,
      image: state.pendingUploadImage || "https://images.unsplash.com/photo-1495521821757-a1efb6729352?auto=format&fit=crop&w=900&q=80"
    });
    statusEl.textContent = `✅ המתכון סודר והושלם (${engine})! בדוק את הפרטים למטה ולחץ שמור.`;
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
// 🎬 YouTube Embed Helper + Recipe Full Detail Modal (with Per-Step Videos & Timers)
// =========================================================================
function getYoutubeId(url = "") {
  const m = String(url).match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([A-Za-z0-9_-]{6,20})/);
  return m ? m[1] : "";
}

function detectMinutesInStep(text = "") {
  const m = String(text).match(/(\d+)\s*(?:דקות|דק׳|דקה|min|minutes)/i);
  if (m) return Number(m[1]);
  if (/חצי שעה/.test(text)) return 30;
  if (/שעה/.test(text)) return 60;
  return 0;
}

async function openRecipeModal(rawRecipe) {
  const overlay = document.getElementById("recipeModalOverlay");
  const content = document.getElementById("recipeModalContent");
  overlay.classList.remove("hidden");
  content.innerHTML = `<div style="padding:40px;text-align:center;" class="muted-text">⏳ טוען ומתרגם את פרטי המתכון...</div>`;

  const saved = state.savedRecipes[rawRecipe.id];
  const full = saved ? { ...saved } : await ensureFullRecipeLoaded(rawRecipe);
  state.currentRecipe = full;
  state.scaleMode = "servings";
  state.scaleServings = Number(full.servings) || 4;
  state.scalePeople = Number(full.servings) || 2;
  state.scaleAppetite = 1;
  state.checkedIngs = new Set();
  state.checkedPrep = new Set();
  state.checkedSteps = new Set();

  renderRecipeModalContent();
}

function renderRecipeModalContent() {
  const r = state.currentRecipe;
  if (!r) return;
  const content = document.getElementById("recipeModalContent");
  const saved = state.savedRecipes[r.id];
  const factor = getScaleFactor(r);
  const effectiveServings = formatCulinaryNumber((Number(r.servings) || 4) * factor);
  const mainYtId = getYoutubeId(r.videoUrl);
  const ytSearchLink = `https://www.youtube.com/results?search_query=${encodeURIComponent("מתכון " + r.title)}`;

  const scaledIngredients = (r.ingredients || []).map(i => smartScaleIngredient(i, factor));

  content.innerHTML = `
    ${r.image ? `<img class="modal-hero-img" src="${esc(r.image)}" alt="${esc(r.title)}" />` : ""}
    <div class="modal-body">
      <div>
        <div class="btn-row" style="margin-bottom:8px;">
          <span class="badge badge-gold">${esc(r.category || "כללי")}</span>
          ${r.area ? `<span class="badge badge-blue">🌍 ${esc(r.area)}</span>` : ""}
          <span class="badge">⏱️ הכנה ${r.prepTime || 15} דק׳ • בישול ${r.cookTime || 25} דק׳</span>
          ${r.calories ? `<span class="badge badge-green">🔥 ~${r.calories} קק״ל למנה</span>` : ""}
        </div>
        <h2 style="font-size:1.6rem;font-weight:900;word-break:break-word;">${esc(r.title)}</h2>
        ${r.description ? `<p class="muted-text" style="margin-top:4px;">${esc(r.description)}</p>` : ""}
      </div>

      <!-- Action Buttons -->
      <div class="btn-row">
        <button id="btnToggleFav" class="btn btn-sm ${saved?.favTag === 'favorite' ? 'btn-danger' : 'btn-glass'}">❤️ ${saved?.favTag === 'favorite' ? 'במועדפים' : 'שמור במועדפים'}</button>
        <button id="btnTagWant" class="btn btn-sm ${saved?.favTag === 'want' ? 'btn-accent' : 'btn-glass'}">📌 רוצה להכין</button>
        <button id="btnTagCooked" class="btn btn-sm ${saved?.favTag === 'cooked' ? 'btn-success' : 'btn-glass'}">✅ הכנתי ואהבתי</button>
        <button id="btnOpenCookingMode" class="btn btn-sm btn-primary">👨‍🍳 מצב בישול (מסך דלוק)</button>
        <button id="btnEditRecipeInForm" class="btn btn-sm btn-glass">✏️ ערוך מתכון</button>
      </div>

      <!-- Smart Serving & People Scaler -->
      <div class="scaler-box">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <strong>📐 חישוב כמויות חכם (מנות / מספר אנשים)</strong>
          <span class="badge badge-gold">סה״כ כעת: ${effectiveServings} מנות (${factor === 1 ? "מתכון מקורי" : `×${Number(factor.toFixed(2))}`})</span>
        </div>
        <div class="scaler-controls">
          <button id="btnModeServings" class="btn btn-xs ${state.scaleMode === 'servings' ? 'btn-accent' : 'btn-glass'}">🍽️ לפי מנות</button>
          <button id="btnModePeople" class="btn btn-xs ${state.scaleMode === 'people' ? 'btn-accent' : 'btn-glass'}">👥 לפי אנשים</button>

          ${state.scaleMode === "servings" ? `
            <div class="stepper">
              <button id="btnScaleMinus">−</button>
              <span>${state.scaleServings}</span>
              <button id="btnScalePlus">+</button>
            </div>
          ` : `
            <div class="stepper">
              <button id="btnPeopleMinus">−</button>
              <span>${state.scalePeople}</span>
              <button id="btnPeoplePlus">+</button>
            </div>
            <select id="selAppetite" class="input-glass" style="width:auto;padding:6px 10px;font-size:0.82rem;">
              <option value="0.75" ${state.scaleAppetite === 0.75 ? "selected" : ""}>מנה קלילה (×0.75)</option>
              <option value="1" ${state.scaleAppetite === 1 ? "selected" : ""}>מנה רגילה (×1)</option>
              <option value="1.35" ${state.scaleAppetite === 1.35 ? "selected" : ""}>מנה נדיבה/רעבים (×1.35)</option>
            </select>
          `}
          ${factor !== 1 ? `<button id="btnResetScale" class="btn btn-xs btn-glass">↩️ איפוס למקור</button>` : ""}
        </div>
        ${factor >= 1.8 ? `<div style="font-size:0.78rem;color:#fde68a;">💡 שים לב: הכפלת משמעותית את הכמות — השתמש בסיר/תבנית גדולים יותר ובדוק את זמן הבישול (לרוב תוספת קלה של 10%–15%).</div>` : ""}
      </div>

      <!-- Main Video -->
      <div class="sub-card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <h3>🎥 סרטון הדרכה ראשי</h3>
          <div class="btn-row">
            <button id="btnAttachMainVideo" class="btn btn-xs btn-glass">➕ הוסף/שנה קישור YouTube</button>
            <a href="${ytSearchLink}" target="_blank" class="btn btn-xs btn-danger">🔍 חפש ב-YouTube ↗</a>
          </div>
        </div>
        ${mainYtId ? `<div class="main-video-wrap"><iframe src="https://www.youtube-nocookie.com/embed/${mainYtId}?rel=0" allowfullscreen></iframe></div>` : `<p class="muted-text">אין עדיין סרטון מוטמע — לחץ "חפש ב-YouTube" או הדבק קישור סרטון משלך.</p>`}
      </div>

      <!-- Prep Ahead -->
      ${(r.prepAhead || []).length ? `
      <div class="sub-card">
        <h3>🔪 הכנות מראש (Mise en Place)</h3>
        ${r.prepAhead.map((p, i) => `
          <label class="check-item ${state.checkedPrep.has(i) ? 'is-done' : ''}">
            <input type="checkbox" data-prep-idx="${i}" ${state.checkedPrep.has(i) ? 'checked' : ''} />
            <span class="item-txt">${esc(p)}</span>
          </label>
        `).join("")}
      </div>` : ""}

      <!-- Ingredients + Shopping List + AI Substitute -->
      <div class="sub-card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <h3>🧺 רכיבים (סמן מה שכבר יש בבית)</h3>
          <button id="btnSendMissingToCart" class="btn btn-xs btn-success">🛒 שלח חסרים לרשימת הקניות</button>
        </div>
        ${scaledIngredients.map((ing, i) => `
          <div class="check-item ${state.checkedIngs.has(i) ? 'is-done' : ''}">
            <input type="checkbox" data-ing-idx="${i}" ${state.checkedIngs.has(i) ? 'checked' : ''} />
            <div class="item-txt">
              ${ing.displayQty ? `<span class="qty-pill">${esc(ing.displayQty)}</span>` : ""}
              <span>${esc(ing.name)}</span>
            </div>
            <button class="btn btn-xs btn-glass" data-sub-ing="${esc(ing.name)}" title="שאל AI לתחליף">🔄 תחליף</button>
          </div>
        `).join("")}
      </div>

      <!-- Ordered Steps with Timers & Per-Step Video Guides -->
      <div class="sub-card">
        <h3>👨‍🍳 אופן ההכנה שלב אחר שלב</h3>
        ${(r.steps || []).map((st, idx) => {
          const mins = detectMinutesInStep(st.text);
          const stepYt = getYoutubeId(st.videoUrl);
          const hintQ = st.videoSearchHint || st.text.slice(0, 45);
          const stepYtSearch = `https://www.youtube.com/results?search_query=${encodeURIComponent("איך " + hintQ)}`;
          return `
            <div class="step-card ${state.checkedSteps.has(idx) ? 'is-done' : ''}">
              <div class="step-top">
                <input type="checkbox" data-step-idx="${idx}" ${state.checkedSteps.has(idx) ? 'checked' : ''} style="width:19px;height:19px;margin-top:4px;accent-color:var(--success);" />
                <div class="step-num">${idx + 1}</div>
                <div class="item-txt" style="font-size:0.95rem;line-height:1.6;">${esc(st.text)}</div>
              </div>
              <div class="btn-row" style="padding-right:38px;">
                ${mins > 0 ? `<button class="btn btn-xs btn-accent" data-start-timer="${mins}" data-timer-lbl="שלב ${idx + 1}: ${esc(r.title.slice(0,22))}">⏱️ הפעל טיימר (${mins} דק׳)</button>` : ""}
                <button class="btn btn-xs btn-glass" data-add-step-vid="${idx}">🎥 ${st.videoUrl ? "שנה סרטון לשלב" : "צרף סרטון לשלב זה"}</button>
                <a href="${stepYtSearch}" target="_blank" class="btn btn-xs btn-glass">🔍 הדגמה ב-YouTube ↗</a>
                <button class="btn btn-xs btn-glass" data-explain-step="${idx}">🤖 הסבר AI לשלב</button>
              </div>
              <div id="stepExplain-${idx}" class="hidden muted-text" style="padding:8px 12px;background:rgba(99,102,241,0.14);border-radius:10px;"></div>
              ${stepYt ? `<div class="step-video-frame"><iframe src="https://www.youtube-nocookie.com/embed/${stepYt}?rel=0" allowfullscreen></iframe></div>` : ""}
            </div>
          `;
        }).join("")}
      </div>

      ${r.tips ? `<div class="sub-card" style="border-right:4px solid var(--accent);"><strong>💡 טיפ של שף:</strong><p class="muted-text">${esc(r.tips)}</p></div>` : ""}
    </div>
  `;

  // Bind Scaler Events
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

  // Bind Save/Favorite Tags
  const saveWithTag = async (tag) => {
    const nextTag = state.savedRecipes[r.id]?.favTag === tag ? "saved" : tag;
    await saveRecipeToLibrary({ ...r, favTag: nextTag });
    renderRecipeModalContent();
    showToast(nextTag === "favorite" ? "❤️ נשמר במועדפים!" : nextTag === "want" ? "📌 נשמר ב'רוצה להכין'" : nextTag === "cooked" ? "✅ סומן כ'הכנתי ואהבתי'" : "התגית הוסרה");
  };
  document.getElementById("btnToggleFav").onclick = () => saveWithTag("favorite");
  document.getElementById("btnTagWant").onclick = () => saveWithTag("want");
  document.getElementById("btnTagCooked").onclick = () => saveWithTag("cooked");
  document.getElementById("btnOpenCookingMode").onclick = () => openCookingMode(r);
  document.getElementById("btnEditRecipeInForm").onclick = () => {
    closeModal("recipeModalOverlay");
    switchView("upload");
    populateEditorForm(r);
  };

  // Attach Main Video
  document.getElementById("btnAttachMainVideo").onclick = async () => {
    const url = prompt("הדבק קישור YouTube לסרטון ההדרכה הראשי:", r.videoUrl || "");
    if (url === null) return;
    r.videoUrl = url.trim();
    await saveRecipeToLibrary(r);
    renderRecipeModalContent();
    showToast("🎥 סרטון ההדרכה עודכן ונשמר!");
  };

  // Send Missing Ingredients to Shopping List
  document.getElementById("btnSendMissingToCart").onclick = async () => {
    const missing = scaledIngredients.filter((_, idx) => !state.checkedIngs.has(idx));
    if (!missing.length) return showToast("סימנת שכבר יש לך את כל הרכיבים בבית!");
    let added = 0;
    missing.forEach(m => {
      const label = `${m.displayQty ? m.displayQty + " " : ""}${m.name}`.trim();
      state.shoppingList.unshift({ id: `sh_${Date.now()}_${Math.random().toString(36).slice(2,6)}`, text: label, fromRecipe: r.title, done: false });
      added++;
    });
    saveShoppingAndSync();
    showToast(`🛒 נוספו ${added} מצרכים (לפי הכמות המחושבת) לרשימת הקניות!`);
  };

  // Checkboxes
  content.querySelectorAll("[data-prep-idx]").forEach(cb => cb.onchange = () => {
    const i = Number(cb.dataset.prepIdx); cb.checked ? state.checkedPrep.add(i) : state.checkedPrep.delete(i);
    cb.closest(".check-item").classList.toggle("is-done", cb.checked);
  });
  content.querySelectorAll("[data-ing-idx]").forEach(cb => cb.onchange = () => {
    const i = Number(cb.dataset.ingIdx); cb.checked ? state.checkedIngs.add(i) : state.checkedIngs.delete(i);
    cb.closest(".check-item").classList.toggle("is-done", cb.checked);
  });
  content.querySelectorAll("[data-step-idx]").forEach(cb => cb.onchange = () => {
    const i = Number(cb.dataset.stepIdx); cb.checked ? state.checkedSteps.add(i) : state.checkedSteps.delete(i);
    cb.closest(".step-card").classList.toggle("is-done", cb.checked);
  });

  // Per-Step Timers, Per-Step Videos, AI Step Explanation & Ingredient Substitutes
  content.querySelectorAll("[data-start-timer]").forEach(b => b.onclick = () => startTimer(Number(b.dataset.startTimer) * 60, b.dataset.timerLbl));
  content.querySelectorAll("[data-add-step-vid]").forEach(b => b.onclick = async () => {
    const idx = Number(b.dataset.addStepVid);
    const url = prompt(`הדבק קישור YouTube להסבר שלב ${idx + 1}:`, r.steps[idx].videoUrl || "");
    if (url === null) return;
    r.steps[idx].videoUrl = url.trim();
    await saveRecipeToLibrary(r);
    renderRecipeModalContent();
    showToast(`🎥 סרטון צורף לשלב ${idx + 1} ונשמר!`);
  });
  content.querySelectorAll("[data-explain-step]").forEach(b => b.onclick = async () => {
    const idx = Number(b.dataset.explainStep);
    const box = document.getElementById(`stepExplain-${idx}`);
    box.classList.remove("hidden");
    box.textContent = "🤖 שף AI מסביר את הטכניקה בפשטות...";
    try {
      const { text } = await runAI("אתה מורה לבישול. הסבר בפשטות ובתמציתיות (עד 4 שורות בעברית) איך לבצע את השלב הזה נכון ומה הטעויות הנפוצות שכדאי להימנע מהן.", `מתכון: ${r.title}\nשלב: ${r.steps[idx].text}`);
      box.textContent = `👨‍🍳 ${text}`;
    } catch (e) { box.textContent = `❌ ${e.message}`; }
  });
  content.querySelectorAll("[data-sub-ing]").forEach(b => b.onclick = async () => {
    const ingName = b.dataset.subIng;
    showToast(`🔄 בודק תחליפים ל-${ingName}...`);
    try {
      const { text } = await runAI("הצע 2–3 תחליפים ביתיים מדויקים בעברית בקצרה (שורה אחת).", `תחליף ל"${ingName}" במתכון "${r.title}"`);
      alert(`🔄 תחליפים מומלצים ל-${ingName}:\n\n${text}`);
    } catch (e) { showToast(`❌ ${e.message}`); }
  });
}

// =========================================================================
// 👨‍🍳 Cooking Mode (Wake Lock + Large Steps) & Timer
// =========================================================================
async function openCookingMode(r) {
  state.cookStepIdx = 0;
  document.getElementById("cookModeTitle").textContent = `👨‍🍳 ${r.title}`;
  document.getElementById("cookingModeOverlay").classList.remove("hidden");
  renderCookStep();
  try { if ("wakeLock" in navigator) state.wakeLock = await navigator.wakeLock.request("screen"); } catch {}
}

function renderCookStep() {
  const r = state.currentRecipe;
  const steps = r?.steps || [];
  if (!steps.length) return;
  const st = steps[state.cookStepIdx];
  document.getElementById("cookModeCounter").textContent = `שלב ${state.cookStepIdx + 1} מתוך ${steps.length}`;
  document.getElementById("cookModeStepText").textContent = st.text;
  const extra = document.getElementById("cookModeExtra");
  const mins = detectMinutesInStep(st.text);
  extra.innerHTML = mins > 0 ? `<button class="btn btn-accent" id="btnCookStepTimer">⏱️ הפעל טיימר ${mins} דקות</button>` : "";
  document.getElementById("btnCookStepTimer")?.addEventListener("click", () => startTimer(mins * 60, `שלב ${state.cookStepIdx + 1}`));
  document.getElementById("cookPrevBtn").disabled = state.cookStepIdx === 0;
  document.getElementById("cookNextBtn").textContent = state.cookStepIdx === steps.length - 1 ? "🎉 סיימתי!" : "שלב הבא ←";
}

function startTimer(sec, label) {
  clearInterval(state.timerInterval);
  state.timerLeftSec = sec;
  document.getElementById("timerLabel").textContent = label || "טיימר בישול";
  document.getElementById("timerDock").classList.remove("hidden");
  const paint = () => {
    const m = String(Math.floor(state.timerLeftSec / 60)).padStart(2, "0");
    const s = String(state.timerLeftSec % 60).padStart(2, "0");
    document.getElementById("timerDisplay").textContent = `${m}:${s}`;
  };
  paint();
  state.timerInterval = setInterval(() => {
    state.timerLeftSec--;
    if (state.timerLeftSec <= 0) {
      clearInterval(state.timerInterval);
      document.getElementById("timerDock").classList.add("hidden");
      showToast(`🔔 הטיימר הסתיים: ${label}!`);
      if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    } else paint();
  }, 1000);
}

// =========================================================================
// 🃏 Rendering Cards, Favorites & Shopping List
// =========================================================================
function renderRecipeCardHtml(r) {
  const isFav = state.savedRecipes[r.id]?.favTag === "favorite";
  const totalMins = (Number(r.prepTime) || 0) + (Number(r.cookTime) || 0);
  return `
    <article class="recipe-card">
      <div class="recipe-img-wrap" data-open-rec="${esc(r.id)}">
        <img src="${esc(r.image || './icon.png')}" alt="${esc(r.title)}" loading="lazy" />
        <div class="recipe-badges-top">
          <span class="badge badge-gold">${esc(r.category || 'כללי')}</span>
          ${r.videoUrl ? `<span class="badge badge-blue">🎥 וידאו</span>` : ""}
        </div>
      </div>
      <div class="recipe-body">
        <h3 class="recipe-title" data-open-rec="${esc(r.id)}">${esc(r.title)}</h3>
        ${r.description ? `<p class="recipe-desc">${esc(r.description)}</p>` : ""}
        <div class="recipe-meta-row">
          ${totalMins ? `<span>⏱️ ${totalMins} דק׳</span>` : ""}
          <span>🍽️ ${r.servings || 4} מנות</span>
          ${r.area ? `<span>🌍 ${esc(r.area)}</span>` : ""}
        </div>
        <div class="recipe-card-actions">
          <button class="btn btn-xs btn-primary" data-open-rec="${esc(r.id)}">📖 פתח מתכון</button>
          <button class="btn btn-xs ${isFav ? 'btn-danger' : 'btn-glass'}" data-quick-fav="${esc(r.id)}" style="flex:0 0 auto;">${isFav ? '❤️' : '🤍'}</button>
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
  container.querySelectorAll("[data-quick-fav]").forEach(btn => {
    btn.onclick = async () => {
      const raw = map.get(btn.dataset.quickFav);
      if (!raw) return;
      if (state.savedRecipes[raw.id]?.favTag === "favorite") {
        state.savedRecipes[raw.id].favTag = "saved";
        await saveRecipeToLibrary(state.savedRecipes[raw.id]);
        showToast("הוסר מהמועדפים");
      } else {
        const full = await ensureFullRecipeLoaded(raw);
        await saveRecipeToLibrary({ ...full, favTag: "favorite" });
        showToast("❤️ נשמר במועדפים!");
      }
      renderDiscoverGrid(); renderFavoritesGrid();
    };
  });
}

function renderDiscoverGrid() {
  const sort = document.getElementById("globalSortSelect").value;
  let list = [...state.discoverList];
  if (sort === "fast") list.sort((a, b) => ((a.prepTime || 15) + (a.cookTime || 30)) - ((b.prepTime || 15) + (b.cookTime || 30)));
  if (sort === "title") list.sort((a, b) => (a.title || "").localeCompare(b.title || "", "he"));
  const grid = document.getElementById("discoverGrid");
  grid.innerHTML = list.length ? list.map(renderRecipeCardHtml).join("") : `<div class="muted-text">לא נמצאו מתכונים.</div>`;
  bindCardButtons(grid, list);
}

function renderFavoritesGrid() {
  const all = Object.values(state.savedRecipes).sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
  const counts = { all: all.length, favorite: 0, want: 0, cooked: 0, mine: 0 };
  all.forEach(r => {
    if (r.favTag === "favorite") counts.favorite++;
    if (r.favTag === "want") counts.want++;
    if (r.favTag === "cooked") counts.cooked++;
    if (r.source === "mine" || r.source === "ai") counts.mine++;
  });
  Object.entries(counts).forEach(([k, v]) => { const el = document.getElementById(`cnt-fav-${k}`); if (el) el.textContent = v; });

  const q = (document.getElementById("favSearchInput")?.value || "").trim().toLowerCase();
  const filtered = all.filter(r => {
    if (state.activeFavCat === "mine" && !(r.source === "mine" || r.source === "ai")) return false;
    if (["favorite", "want", "cooked"].includes(state.activeFavCat) && r.favTag !== state.activeFavCat) return false;
    if (!q) return true;
    return (r.title + " " + (r.description || "") + " " + (r.ingredients || []).map(i => i.name).join(" ")).toLowerCase().includes(q);
  });

  const grid = document.getElementById("favoritesGrid");
  grid.innerHTML = filtered.length ? filtered.map(r => `
    <article class="recipe-card">
      <div class="recipe-img-wrap" data-open-rec="${esc(r.id)}">
        <img src="${esc(r.image || './icon.png')}" alt="${esc(r.title)}" loading="lazy" />
        <div class="recipe-badges-top"><span class="badge badge-gold">${esc(r.category || 'כללי')}</span></div>
      </div>
      <div class="recipe-body">
        <h3 class="recipe-title" data-open-rec="${esc(r.id)}">${esc(r.title)}</h3>
        ${r.description ? `<p class="recipe-desc">${esc(r.description)}</p>` : ""}
        <div class="recipe-card-actions">
          <button class="btn btn-xs btn-primary" data-open-rec="${esc(r.id)}">📖 פתח</button>
          <button class="btn btn-xs btn-danger" data-del-rec="${esc(r.id)}" style="flex:0 0 auto;">🗑️</button>
        </div>
      </div>
    </article>
  `).join("") : `<div class="muted-text" style="padding:20px;">אין עדיין מתכונים בקטגוריה זו — שמור מתכונים מהמאגר או העלה מתכון משלך!</div>`;

  bindCardButtons(grid, filtered);
  grid.querySelectorAll("[data-del-rec]").forEach(btn => {
    btn.onclick = async () => {
      const id = btn.dataset.delRec;
      const backup = { ...state.savedRecipes[id] };
      delete state.savedRecipes[id];
      saveLocal(KEYS.SAVED, state.savedRecipes);
      if (state.user && state.isApproved && state.db) deleteDoc(doc(state.db, "users", state.user.uid, "recipes", id)).catch(() => {});
      renderFavoritesGrid();
      showToast(`נמחק: ${backup.title}`, () => saveRecipeToLibrary(backup));
    };
  });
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

async function saveUserProfileToCloud() {
  if (!state.user || !state.isApproved || !state.db || !state.cloudLoaded) return;
  await setDoc(doc(state.db, "users", state.user.uid), {
    settings: state.settings,
    shoppingList: state.shoppingList,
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
        state.settings = {
          geminiKey: d.settings.geminiKey || state.settings.geminiKey,
          groqKey: d.settings.groqKey || state.settings.groqKey,
          openrouterKey: d.settings.openrouterKey || state.settings.openrouterKey,
          spoonacularKey: d.settings.spoonacularKey || state.settings.spoonacularKey,
          firebaseConfig: state.settings.firebaseConfig || d.settings.firebaseConfig,
          updatedAt: d.settings.updatedAt || new Date().toISOString()
        };
        saveLocal(KEYS.SETTINGS, state.settings);
        populateSettingsUI();
      }
      if (Array.isArray(d.shoppingList)) {
        state.shoppingList = d.shoppingList;
        saveLocal(KEYS.SHOPPING, state.shoppingList);
        renderShoppingList();
      }
    }
  });

  state.unsubRecipes = onSnapshot(collection(state.db, "users", uid, "recipes"), (snap) => {
    snap.docs.forEach(d => { state.savedRecipes[d.id] = d.data(); });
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
  const badge = document.getElementById("syncBadge");
  const av = document.getElementById("headerAvatarImg");
  const fb = document.getElementById("headerAvatarFallback");
  if (state.user) {
    badge.className = `sync-badge ${state.isApproved ? 'synced' : 'pending'}`;
    badge.textContent = state.isApproved ? "🟢 מסונכרן לענן" : "🟡 ממתין לאישור";
    if (state.user.photoURL) { av.src = state.user.photoURL; av.classList.remove("hidden"); fb.classList.add("hidden"); }
    document.getElementById("accountUserBox").innerHTML = `מחובר כ-<strong>${esc(state.user.displayName || state.user.email)}</strong> (${esc(state.user.email)})${state.isAdmin ? " • 👑 אדמין" : ""}`;
    document.getElementById("btnGoogleSignIn").classList.add("hidden");
    document.getElementById("btnGoogleSignOut").classList.remove("hidden");
    document.getElementById("btnForceSync").classList.toggle("hidden", !state.isApproved);
  } else {
    badge.className = "sync-badge";
    badge.textContent = "🟠 מצב מקומי";
    av.classList.add("hidden"); fb.classList.remove("hidden");
    document.getElementById("accountUserBox").textContent = getFbCfg() ? "התחבר עם Google כדי לסנכרן הכל לענן." : "הדבק למטה את ה-Firebase Config מהפרויקט שלך כדי להפעיל ענן.";
    document.getElementById("btnGoogleSignIn").classList.remove("hidden");
    document.getElementById("btnGoogleSignOut").classList.add("hidden");
    document.getElementById("btnForceSync").classList.add("hidden");
  }
}

function populateSettingsUI() {
  document.getElementById("inpGeminiKey").value = state.settings.geminiKey || "";
  document.getElementById("inpGroqKey").value = state.settings.groqKey || "";
  document.getElementById("inpOpenRouterKey").value = state.settings.openrouterKey || "";
  document.getElementById("inpSpoonacularKey").value = state.settings.spoonacularKey || "";
  document.getElementById("inpFirebaseCfg").value = state.settings.firebaseConfig ? JSON.stringify(state.settings.firebaseConfig, null, 2) : "";
}

// =========================================================================
// 🧭 Navigation, Backup, Events & Boot
// =========================================================================
function switchView(name) {
  document.querySelectorAll(".view").forEach(v => v.classList.remove("active"));
  document.getElementById(`view-${name}`)?.classList.add("active");
  document.querySelectorAll(".nav-item").forEach(b => b.classList.toggle("active", b.dataset.view === name));
  window.scrollTo({ top: 0, behavior: "smooth" });
  if (name === "favorites") renderFavoritesGrid();
  if (name === "shopping") renderShoppingList();
  if (name === "account") { populateSettingsUI(); renderAccountUI(); }
}
function closeModal(id) {
  document.getElementById(id)?.classList.add("hidden");
  if (id === "recipeModalOverlay") document.getElementById("recipeModalContent").innerHTML = "";
  if (id === "cookingModeOverlay" && state.wakeLock) { state.wakeLock.release().catch(() => {}); state.wakeLock = null; }
}

function bindEvents() {
  document.getElementById("copyrightYear").textContent = new Date().getFullYear();
  document.getElementById("btnHeaderHome").onclick = () => switchView("discover");
  document.getElementById("btnHeaderAccount").onclick = () => switchView("account");
  document.getElementById("btnQuickShopping").onclick = () => switchView("shopping");
  document.querySelectorAll(".nav-item").forEach(b => b.onclick = () => switchView(b.dataset.view));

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
      fetchGlobalRecipes({ category: state.activeDiscoverCat });
    };
  });

  const pickSurprise = async () => {
    setBusy(true);
    try {
      const res = await fetch("https://www.themealdb.com/api/json/v1/1/random.php").then(r => r.json());
      if (res?.meals?.[0]) openRecipeModal(parseMealDbRecipe(res.meals[0]));
      else openRecipeModal(STARTER_RECIPES[Math.floor(Math.random() * STARTER_RECIPES.length)]);
    } catch { openRecipeModal(STARTER_RECIPES[0]); } finally { setBusy(false); }
  };
  document.getElementById("btnQuickRandom").onclick = pickSurprise;
  document.getElementById("btnDiscoverSurprise").onclick = pickSurprise;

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
      id, source: existing?.source || "mine", favTag: existing?.favTag || "favorite",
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
    renderFavoritesGrid();
  });
  document.getElementById("favSearchInput").oninput = renderFavoritesGrid;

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
    const txt = "🛒 רשימת קניות — Meir Chef's Cut:\n" + state.shoppingList.filter(i => !i.done).map(i => `• ${i.text}`).join("\n");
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
  document.getElementById("timerAddMinBtn").onclick = () => { state.timerLeftSec += 60; };
  document.getElementById("timerStopBtn").onclick = () => { clearInterval(state.timerInterval); document.getElementById("timerDock").classList.add("hidden"); };

  // Auth & Settings & Backup
  const doLogin = async () => {
    if (!state.auth) { switchView("account"); document.getElementById("authGate").classList.add("hidden"); return showToast("הדבק תחילה Firebase Config במסך חשבון"); }
    const p = new GoogleAuthProvider(); p.setCustomParameters({ prompt: "select_account" });
    try { await signInWithPopup(state.auth, p); localStorage.removeItem(KEYS.LOCAL_BYPASS); } catch (e) { showToast(`❌ ${e.message}`); }
  };
  document.getElementById("btnGoogleSignIn").onclick = doLogin;
  document.getElementById("btnGoogleLoginGate").onclick = doLogin;
  document.getElementById("btnContinueLocal").onclick = () => { localStorage.setItem(KEYS.LOCAL_BYPASS, "1"); document.getElementById("authGate").classList.add("hidden"); };
  const doLogout = async () => { if (state.auth) await signOut(state.auth); localStorage.removeItem(KEYS.SAVED); localStorage.removeItem(KEYS.SHOPPING); location.reload(); };
  document.getElementById("btnGoogleSignOut").onclick = doLogout;
  document.getElementById("btnGateSignOut").onclick = doLogout;
  document.getElementById("btnForceSync").onclick = async () => { await saveUserProfileToCloud(); showToast("☁️ סונכרן בהצלחה!"); };

  document.getElementById("btnSaveSettings").onclick = async () => {
    state.settings.geminiKey = document.getElementById("inpGeminiKey").value.trim();
    state.settings.groqKey = document.getElementById("inpGroqKey").value.trim();
    state.settings.openrouterKey = document.getElementById("inpOpenRouterKey").value.trim();
    state.settings.spoonacularKey = document.getElementById("inpSpoonacularKey").value.trim();
    const fbRaw = document.getElementById("inpFirebaseCfg").value.trim();
    if (fbRaw) {
      try { state.settings.firebaseConfig = JSON.parse(fbRaw); } catch { return showToast("❌ JSON של Firebase לא תקין"); }
    }
    state.settings.updatedAt = new Date().toISOString();
    saveLocal(KEYS.SETTINGS, state.settings);
    await saveUserProfileToCloud();
    showToast("✅ כל המפתחות וההגדרות נשמרו וסונכרנו לענן!");
    if (fbRaw && !state.fbApp) setTimeout(() => location.reload(), 600);
  };

  document.getElementById("btnTestAiKeys").onclick = async () => {
    const out = document.getElementById("apiTestOut");
    out.textContent = "⏳ בודק חיבור AI...";
    try { const r = await runAI("החזר JSON בלבד.", 'החזר {"ok":true}'); out.textContent = `✅ עובד דרך ${r.engine}`; }
    catch (e) { out.textContent = `❌ ${e.message}`; }
  };

  document.getElementById("adminAddEmailForm").onsubmit = async (e) => {
    e.preventDefault();
    const inp = document.getElementById("adminAddEmailInput");
    const em = inp.value.trim().toLowerCase();
    if (em && state.db) { await setDoc(doc(state.db, "allowedUsers", em), { email: em, status: "approved", updatedAt: new Date().toISOString() }, { merge: true }); inp.value = ""; showToast(`✅ ${em} אושר!`); }
  };

  // Backup JSON + TXT (Full including API keys)
  document.getElementById("btnExportJson").onclick = () => {
    const payload = { app: "Meir Chef's Cut", exportedAt: new Date().toISOString(), savedRecipes: state.savedRecipes, shoppingList: state.shoppingList, settings: state.settings };
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }));
    a.download = `Meir_Chefs_Cut_Backup_${new Date().toISOString().slice(0,10)}.json`;
    a.click();
    showToast("✅ גיבוי JSON מלא ירד למכשיר!");
  };
  document.getElementById("btnExportTxt").onclick = () => {
    const txt = Object.values(state.savedRecipes).map(r =>
      `=== ${r.title} (${r.servings} מנות) ===\nרכיבים:\n${(r.ingredients||[]).map(i=>`- ${i.amount||""} ${i.unit||""} ${i.name}`).join("\n")}\n\nשלבים:\n${(r.steps||[]).map((s,i)=>`${i+1}. ${s.text}`).join("\n")}\n`
    ).join("\n----------------------------------\n") + `\n\n[MCC_FULL_BACKUP_JSON]:${JSON.stringify({ savedRecipes: state.savedRecipes, shoppingList: state.shoppingList, settings: state.settings })}`;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\uFEFF" + txt], { type: "text/plain;charset=utf-8" }));
    a.download = `Meir_Chefs_Cut_Backup_${new Date().toISOString().slice(0,10)}.txt`;
    a.click();
    showToast("✅ קובץ טקסט (כולל הגדרות ומפתחות) ירד!");
  };
  document.getElementById("inputImportBackup").onchange = async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    try {
      const raw = (await f.text()).replace(/^\uFEFF/, "").trim();
      const match = raw.match(/\[MCC_FULL_BACKUP_JSON\]:(\{[\s\S]*\})$/);
      const parsed = match ? JSON.parse(match[1]) : JSON.parse(raw);
      if (parsed.settings) { state.settings = { ...state.settings, ...parsed.settings }; saveLocal(KEYS.SETTINGS, state.settings); populateSettingsUI(); }
      if (Array.isArray(parsed.shoppingList)) { state.shoppingList = parsed.shoppingList; saveShoppingAndSync(); }
      if (parsed.savedRecipes) {
        for (const rec of Object.values(parsed.savedRecipes)) await saveRecipeToLibrary(rec);
      }
      await saveUserProfileToCloud();
      showToast("✅ הגיבוי (מתכונים, קניות, הגדרות ומפתחות) שוחזר בהצלחה!");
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

  document.getElementById("btnOpenLegal").onclick = () => { document.getElementById("btnCloseLegal").classList.remove("hidden"); document.getElementById("legalModalOverlay").classList.remove("hidden"); };
  document.getElementById("btnCloseLegal").onclick = () => closeModal("legalModalOverlay");
  document.getElementById("btnAcceptLegal").onclick = () => { localStorage.setItem(KEYS.LEGAL, "1"); closeModal("legalModalOverlay"); };

  // PWA Install
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {});
  let deferredPwa = null;
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferredPwa = e; document.getElementById("btnInstallPwa").classList.remove("hidden"); });
  document.getElementById("btnInstallPwa").onclick = async () => { if (deferredPwa) { deferredPwa.prompt(); await deferredPwa.userChoice; deferredPwa = null; } };
}

// Boot
bindEvents();
populateSettingsUI();
renderFavoritesGrid();
renderShoppingList();
initFirebase();
fetchGlobalRecipes({ category: "all" });
setTimeout(() => {
  if (!state.isAdmin && localStorage.getItem(KEYS.LEGAL) !== "1") {
    document.getElementById("legalModalOverlay").classList.remove("hidden");
  }
}, 1800);