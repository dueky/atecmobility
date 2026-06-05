const IMG = "images/products";

const PRODUCT_BANNERS = {
  1: `${IMG}/banner-bus.jpg`,
  2: `${IMG}/banner-smart.jpg`,
  3: `${IMG}/banner-kiosk.jpg`,
  4: `${IMG}/banner-maintain.jpg`,
};

const PRODUCT_IMAGES = {
  1: [`${IMG}/b650r.png`, `${IMG}/b650d.png`, `${IMG}/b800.png`, `${IMG}/barrier-free.png`],
  2: [`${IMG}/obe.jpg`, `${IMG}/obe-driver.png`, `${IMG}/monitor.png`, `${IMG}/dtg.jpg`],
  3: [`${IMG}/kiosk-32.jpg`, `${IMG}/kiosk-pay.png`, `${IMG}/kiosk-27.jpg`],
  4: [`${IMG}/as-terminal.png`, `${IMG}/b650r.png`, `${IMG}/obe.jpg`, `${IMG}/b700ci.jpg`],
};

const BOARD_VIEWS = { 5: 1240, 4: 892, 3: 756, 2: 534, 1: 2103 };

const PAGE_SIZE = 5;
let currentPage = 1;
let searchQuery = "";
let activeTab = "notice";
let currentCateId = 1;
let heroIndex = 0;
let heroTimer = null;
let goToSlideFn = null;

function getBoardPosts() {
  return I18N[currentLang].board.posts.map((p) => ({
    ...p,
    date: getPostDate(p.id),
    views: BOARD_VIEWS[p.id] || 0,
  }));
}

function getPostDate(id) {
  const dates = { 5: "2026-05-28", 4: "2026-05-19", 3: "2025-11-10", 2: "2025-10-29", 1: "2025-12-11" };
  return dates[id];
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 3000);
}

function renderProducts(cateId) {
  currentCateId = cateId;
  const productData = I18N[currentLang].products.items[cateId];
  if (!productData) return;

  $("#productPanelTit").textContent = productData.title;

  const banner = $("#productBanner");
  const bannerUrl = PRODUCT_BANNERS[cateId];
  if (bannerUrl) {
    banner.innerHTML = `<img src="${bannerUrl}" alt="${escapeHtml(productData.title)}" loading="lazy">`;
    banner.hidden = false;
  } else {
    banner.innerHTML = "";
    banner.hidden = true;
  }

  const images = PRODUCT_IMAGES[cateId] || [];
  $("#productCards").innerHTML = productData.list
    .map(
      (item, i) => `
    <article class="product-item">
      <div class="product-item-img">
        <img src="${images[i] || ""}" alt="${escapeHtml(item.name)}" loading="lazy" onerror="this.style.display='none'">
      </div>
      <p class="product-item-name">${item.name}</p>
      <p class="product-item-desc">${item.desc}</p>
    </article>
  `
    )
    .join("");
}

function initProducts() {
  renderProducts(1);
  $$(".cate-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      $$(".cate-item").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      renderProducts(btn.dataset.cate);
    });
  });
}

function getFilteredPosts() {
  const q = searchQuery.trim().toLowerCase();
  let posts = getBoardPosts().filter((p) => p.tab === activeTab);
  posts.sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return b.id - a.id;
  });
  if (q) posts = posts.filter((p) => p.title.toLowerCase().includes(q));
  return posts;
}

function renderBoard() {
  const posts = getFilteredPosts();
  const totalPages = Math.max(1, Math.ceil(posts.length / PAGE_SIZE));
  currentPage = Math.min(currentPage, totalPages);
  const start = (currentPage - 1) * PAGE_SIZE;
  const pagePosts = posts.slice(start, start + PAGE_SIZE);
  const pinnedLabel = t("board.pinned");

  const tbody = $("#boardBody");
  if (!pagePosts.length) {
    tbody.innerHTML = `<tr><td colspan="4" style="text-align:center;padding:40px;color:#999">${t("board.empty")}</td></tr>`;
  } else {
    tbody.innerHTML = pagePosts
      .map(
        (p) => `
      <tr data-id="${p.id}">
        <td class="col-no">${p.pinned ? pinnedLabel : p.id}</td>
        <td class="col-title">
          <span class="board-title">
            ${p.pinned ? `<span class="badge">${pinnedLabel}</span>` : ""}
            ${escapeHtml(p.title)}
          </span>
        </td>
        <td class="col-date">${p.date}</td>
        <td class="col-views">${p.views.toLocaleString()}</td>
      </tr>
    `
      )
      .join("");

    tbody.querySelectorAll("tr[data-id]").forEach((row) => {
      row.addEventListener("click", () => openPost(Number(row.dataset.id)));
    });
  }

  const pagination = $("#boardPagination");
  pagination.innerHTML = "";
  for (let i = 1; i <= totalPages; i++) {
    const btn = document.createElement("button");
    btn.textContent = i;
    btn.className = i === currentPage ? "active" : "";
    btn.addEventListener("click", () => {
      currentPage = i;
      renderBoard();
    });
    pagination.appendChild(btn);
  }
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function openPost(id) {
  const post = getBoardPosts().find((p) => p.id === id);
  if (!post) return;
  BOARD_VIEWS[id] = (BOARD_VIEWS[id] || 0) + 1;
  $("#modalTitle").textContent = post.title;
  $(".modal-meta").textContent = `${t("board.meta")} ${post.date} · ${t("board.views")} ${BOARD_VIEWS[id].toLocaleString()}`;
  $(".modal-body").textContent = post.body;
  $("#boardModal").hidden = false;
  document.body.style.overflow = "hidden";
  renderBoard();
}

function closeModal() {
  $("#boardModal").hidden = true;
  document.body.style.overflow = "";
}

function initBoard() {
  $("#boardSearch").addEventListener("input", (e) => {
    searchQuery = e.target.value;
    currentPage = 1;
    renderBoard();
  });

  $$(".promo-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      $$(".promo-tab").forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      activeTab = tab.dataset.tab;
      currentPage = 1;
      renderBoard();
    });
  });

  renderBoard();
}

function initHero() {
  const slides = $$(".hero-slide");
  const dotsContainer = $("#heroDots");
  const heroTag = $("#heroTag");

  slides.forEach((_, i) => {
    const dot = document.createElement("button");
    dot.className = `hero-dot${i === 0 ? " active" : ""}`;
    dot.setAttribute("aria-label", `${t("aria.slide")} ${i + 1}`);
    dot.addEventListener("click", () => goToSlideFn(i));
    dotsContainer.appendChild(dot);
  });

  goToSlideFn = function goToSlide(index) {
    heroIndex = (index + slides.length) % slides.length;
    slides.forEach((s, i) => s.classList.toggle("active", i === heroIndex));
    $$(".hero-dot").forEach((d, i) => d.classList.toggle("active", i === heroIndex));
    if (heroTag) {
      const tags = I18N[currentLang].hero.tags;
      heroTag.textContent = tags[heroIndex] || t("hero.tagDefault");
    }
  };

  $("#heroPrev").addEventListener("click", () => goToSlideFn(heroIndex - 1));
  $("#heroNext").addEventListener("click", () => goToSlideFn(heroIndex + 1));

  if (heroTimer) clearInterval(heroTimer);
  heroTimer = setInterval(() => goToSlideFn(heroIndex + 1), 5000);
}

function initHeader() {
  const header = $("#header");
  const navToggle = $("#navToggle");
  const nav = $("#nav");

  window.addEventListener("scroll", () => {
    header.classList.toggle("scrolled", window.scrollY > 60);
  });

  navToggle.addEventListener("click", () => nav.classList.toggle("open"));
  nav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => nav.classList.remove("open"));
  });

  const sections = document.querySelectorAll("section[id]");
  const navLinks = nav.querySelectorAll("a");

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const id = entry.target.id;
          navLinks.forEach((a) => {
            a.classList.toggle("active", a.getAttribute("href") === `#${id}`);
          });
        }
      });
    },
    { rootMargin: "-40% 0px -50% 0px" }
  );

  sections.forEach((s) => observer.observe(s));
}

function initModal() {
  $("#boardModal").querySelectorAll("[data-close]").forEach((el) => {
    el.addEventListener("click", closeModal);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeModal();
  });
}

function initContact() {
  $("#contactForm").addEventListener("submit", (e) => {
    e.preventDefault();
    showToast(t("contact.toast"));
    e.target.reset();
  });
}

window.onLanguageChange = function () {
  renderProducts(currentCateId);
  renderBoard();
  if (goToSlideFn) goToSlideFn(heroIndex);
  $("#heroPrev")?.setAttribute("aria-label", t("aria.prev"));
  $("#heroNext")?.setAttribute("aria-label", t("aria.next"));
  $$(".hero-dot").forEach((d, i) => {
    d.setAttribute("aria-label", `${t("aria.slide")} ${i + 1}`);
  });
};

document.addEventListener("DOMContentLoaded", () => {
  initI18n();
  initHeader();
  initHero();
  initProducts();
  initModal();
  initBoard();
  initContact();
});
