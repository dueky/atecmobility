const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const DEFAULT_LANG = "ko";
const LANGS = ["ko", "en", "ja", "zh"];
const LANG_LABELS = { ko: "KOR", en: "ENG", ja: "JPN", zh: "CHN" };

const tokens = window.ATEC_TOKENS || {};
const TOKEN_PATHS = Object.keys(tokens);
const localeCache = {};

function tokenValue(path, lang) {
  const entry = tokens[path];
  if (!entry) return undefined;
  return entry[lang] ?? entry[DEFAULT_LANG];
}

function getChildSegments(parentPath) {
  const prefix = parentPath ? `${parentPath}.` : "";
  const children = new Set();
  for (const p of TOKEN_PATHS) {
    if (parentPath && !p.startsWith(prefix)) continue;
    if (p === parentPath) continue;
    const rest = parentPath ? p.slice(prefix.length) : p;
    children.add(rest.split(".")[0]);
  }
  return [...children];
}

function isArraySegment(parentPath) {
  const children = getChildSegments(parentPath);
  if (!children.length || !children.every((c) => /^\d+$/.test(c))) return false;
  const nums = children.map(Number).sort((a, b) => a - b);
  return nums[0] === 0 && nums.every((n, i) => n === i);
}

function buildNode(lang, parentPath) {
  const children = getChildSegments(parentPath);
  if (children.length === 0) return tokenValue(parentPath, lang);

  const useArray = isArraySegment(parentPath);
  const container = useArray ? [] : {};

  for (const seg of children) {
    const path = parentPath ? `${parentPath}.${seg}` : seg;
    const value = getChildSegments(path).length
      ? buildNode(lang, path)
      : tokenValue(path, lang);

    if (useArray) container[Number(seg)] = value;
    else container[seg] = value;
  }
  return container;
}

function attachBoardPosts(locale, lang) {
  const meta = window.ATEC_DATA?.boardPosts;
  if (!meta) return;
  locale.board.posts = meta.map((post, i) => ({
    ...post,
    title: tokenValue(`board.posts.${i}.title`, lang) ?? "",
    body: tokenValue(`board.posts.${i}.body`, lang) ?? "",
  }));
}

function getLocaleData(lang = currentLang) {
  if (localeCache[lang]) return localeCache[lang];
  const locale = buildNode(lang, "");
  attachBoardPosts(locale, lang);
  localeCache[lang] = locale;
  return locale;
}

function lookup(path, data) {
  const keys = path.split(".");
  let val = data;
  for (const k of keys) {
    if (val == null) return undefined;
    val = val[k];
  }
  return val;
}

const I18N = new Proxy(
  {},
  {
    get(_, lang) {
      return LANGS.includes(lang) ? getLocaleData(lang) : undefined;
    },
  }
);

let currentLang = DEFAULT_LANG;
try {
  const saved = localStorage.getItem("atec-lang");
  if (saved && LANGS.includes(saved)) currentLang = saved;
} catch (_) {
  /* file:// 등에서 localStorage 비활성화 시 기본값 사용 */
}

function t(path) {
  const direct = tokenValue(path, currentLang);
  if (direct != null) return direct;

  const val = lookup(path, getLocaleData(currentLang));
  if (val != null) return val;

  if (currentLang !== DEFAULT_LANG) {
    const fallback = tokenValue(path, DEFAULT_LANG) ?? lookup(path, getLocaleData(DEFAULT_LANG));
    if (fallback != null) return fallback;
  }
  return path;
}

function setLanguage(lang) {
  if (!LANGS.includes(lang) || lang === currentLang) return;
  currentLang = lang;
  try {
    localStorage.setItem("atec-lang", lang);
  } catch (_) {}
  document.documentElement.lang = lang === "zh" ? "zh-CN" : lang;
  try {
    applyTranslations();
    if (typeof window.onLanguageChange === "function") window.onLanguageChange();
  } catch (err) {
    console.error("Language switch failed:", err);
  }
}

function applyTranslations() {
  const data = getLocaleData(currentLang);

  document.title = data.meta.title;
  const metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc) metaDesc.content = data.meta.description;

  document.querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });

  document.querySelectorAll("[data-i18n-html]").forEach((el) => {
    el.innerHTML = t(el.dataset.i18nHtml);
  });

  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    el.placeholder = t(el.dataset.i18nPlaceholder);
  });

  document.querySelectorAll("[data-i18n-aria]").forEach((el) => {
    el.setAttribute("aria-label", t(el.dataset.i18nAria));
  });

  document.querySelectorAll("[data-i18n-alt]").forEach((el) => {
    el.alt = t(el.dataset.i18nAlt);
  });

  const navKeys = ["products", "about", "finance", "board", "contact"];
  $$(".nav a").forEach((a, i) => {
    if (navKeys[i]) a.textContent = data.nav[navKeys[i]];
  });

  $$(".lang-btn").forEach((btn) => {
    const isActive = btn.dataset.lang === currentLang;
    btn.classList.toggle("active", isActive);
    btn.setAttribute("aria-pressed", isActive ? "true" : "false");
  });

  const tagList = $(".about-card.accent .tag-list");
  if (tagList) {
    tagList.innerHTML = data.about.cards[1].tags.map((tag) => `<li>${tag}</li>`).join("");
  }

  const aboutCards = $$(".about-card");
  aboutCards.forEach((card, i) => {
    const h3 = card.querySelector("h3");
    const p = card.querySelector("p");
    if (h3 && data.about.cards[i]) h3.textContent = data.about.cards[i].title;
    if (p && data.about.cards[i]?.body) p.innerHTML = data.about.cards[i].body;
  });

  $$(".about-visual-item figcaption").forEach((cap, i) => {
    if (data.about.visual[i]) cap.textContent = data.about.visual[i];
  });
  $$(".about-visual-item img").forEach((img, i) => {
    if (data.about.visualAlt[i]) img.alt = data.about.visualAlt[i];
  });

  const fTh = $$(".finance-table thead th");
  data.finance.headers.forEach((h, i) => { if (fTh[i]) fTh[i].textContent = h; });
  const fRows = $$(".finance-table tbody tr");
  data.finance.rows.forEach((row, i) => {
    if (!fRows[i]) return;
    const cells = fRows[i].querySelectorAll("td");
    if (cells[0]) cells[0].textContent = row.label;
    row.values.forEach((v, j) => { if (cells[j + 1]) cells[j + 1].textContent = v; });
  });

  $$(".cate-item").forEach((btn, i) => {
    if (data.products.categories[i]) btn.textContent = data.products.categories[i];
  });

  $$(".promo-tab").forEach((tab, i) => {
    if (data.board.tabs[i]) tab.textContent = data.board.tabs[i];
  });

  $$(".board-table thead th").forEach((th, i) => {
    if (data.board.headers[i]) th.textContent = data.board.headers[i];
  });

  const contactItems = $$(".contact-list li");
  const contactKeys = ["company", "address", "phone", "listing"];
  contactItems.forEach((li, i) => {
    const strong = li.querySelector("strong");
    const span = li.querySelector("span");
    if (strong && contactKeys[i]) strong.textContent = data.contact.labels[contactKeys[i]];
    if (span && i === 0) span.textContent = data.contact.company;
    if (span && i === 1) span.textContent = data.contact.address;
    if (span && i === 3) span.textContent = data.contact.listing;
  });

  const formLabels = { name: "#name", email: "#email", subject: "#subject", message: "#message" };
  Object.entries(formLabels).forEach(([key]) => {
    const label = document.querySelector(`label[for="${key}"]`);
    if (label) label.textContent = data.contact.form[key];
  });
}

let i18nReady = false;

function initI18n() {
  if (!TOKEN_PATHS.length) {
    console.warn("i18n: 토큰이 없습니다. locales/tokens.js를 먼저 로드하세요.");
  }
  if (!i18nReady) {
    const switcher = $(".lang-switch");
    if (switcher) {
      switcher.addEventListener("click", (e) => {
        const btn = e.target.closest(".lang-btn");
        if (!btn) return;
        e.preventDefault();
        e.stopPropagation();
        setLanguage(btn.dataset.lang);
      });
    }
    i18nReady = true;
  }
  applyTranslations();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initI18n);
} else {
  initI18n();
}
