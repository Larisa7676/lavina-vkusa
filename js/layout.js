// Общие части всех страниц: бегущая строка, шапка, меню, нижняя панель, подвал.
// "@name", "name", "t.me/name" or a full link -> one clean form (also used on the contacts page)
window.tgName = (v) => String(v || "").trim().replace(/^(https?:\/\/)?(www\.)?(t\.me|telegram\.me)\//i, "").replace(/^@/, "").replace(/[/?#].*$/, "");
window.vkUrl = (v) => { v = String(v || "").trim(); if (!v) return ""; if (/^https?:\/\//i.test(v)) return v; if (/^(m\.)?vk\.(com|ru)\//i.test(v)) return "https://" + v; return "https://vk.com/" + v.replace(/^@/, ""); };

// opened inside the Telegram mini app (same test as js/tg.js; layout may render before tg.js runs)
const lvInTg = /tgWebAppData=/.test(location.hash) || (() => { try { return !!sessionStorage.getItem("__telegram__initParams"); } catch (e) { return false; } })();

window.whenData(() => {
  const S = window.SITE, I = window.ICONS;
  let page = document.body.dataset.page || "";
  if (page === "catalog" && new URLSearchParams(location.search).get("filter") === "sale") page = "sale";
  const NAV = [
    { href: "catalog.html", label: "Каталог", id: "catalog" },
    { href: "catalog.html?cat=bouquets", label: "Букеты", id: "bouquets" },
    { href: "catalog.html?cat=sets", label: "Наборы", id: "sets" },
    { href: "catalog.html?filter=sale", label: "Акции", id: "sale" },
    { href: "about.html", label: "О мастерской", id: "about" },
    { href: "delivery.html", label: "Доставка и оплата", id: "delivery" },
    { href: "contacts.html", label: "Контакты", id: "contacts" },
    { href: "account.html", label: "Мои заказы", id: "account" },
  ];
  const TABS = [
    { href: "index.html", label: "Главная", icon: "home", id: "home" },
    { href: "catalog.html", label: "Каталог", icon: "grid", id: "catalog" },
    { href: "catalog.html?filter=sale", label: "Акции", icon: "tag", id: "sale" },
    { href: "cart.html", label: "Корзина", icon: "bag", id: "cart", count: true },
    lvInTg
      ? { href: "account.html", label: "Заказы", icon: "user", id: "account" }
      : { href: "contacts.html", label: "Связь", icon: "chat", id: "contacts" },
  ];
  const ticker = S.promoBar.map((t) => `<span>${t}</span><i>✦</i>`).join("");

  const header = `
    <div class="promo-bar" aria-label="Акции"><div class="promo-bar__track">${ticker}${ticker}</div></div>
    <header class="header">
      <div class="container header__row">
        <button class="header__icon header__burger" type="button" aria-label="Открыть меню" data-menu-open>${I.menu}</button>
        <a class="logo" href="index.html" aria-label="${S.brand} – на главную">
          <img src="img/emblem-256.png" alt="" width="44" height="44">
          <span class="logo__text"><b>${S.brand}</b><small>${S.tagline}</small></span>
        </a>
        <nav class="header__nav" aria-label="Основное меню">
          ${NAV.filter((n) => n.id !== "contacts" && n.id !== "account").map((n) => `<a href="${n.href}" class="${n.id === page ? "is-active" : ""}">${n.label}</a>`).join("")}
        </nav>
        <a class="header__phone" href="tel:${S.phoneRaw}">${I.phone}<span>${S.phone}</span></a>
        <a class="header__icon header__user" href="account.html" aria-label="Мои заказы">${I.user}</a>
        <a class="header__icon header__cart" href="cart.html" aria-label="Корзина">${I.bag}<span class="cart-count" hidden></span></a>
      </div>
    </header>
    <div class="drawer" data-drawer hidden>
      <div class="drawer__backdrop" data-menu-close></div>
      <aside class="drawer__panel" role="dialog" aria-modal="true" aria-label="Меню">
        <div class="drawer__top">
          <img src="img/emblem-256.png" alt="${S.brand}" width="72" height="72">
          <button class="header__icon" type="button" aria-label="Закрыть меню" data-menu-close>${I.close}</button>
        </div>
        <nav class="drawer__nav">
          ${NAV.map((n) => `<a href="${n.href}">${n.label}${I.chevron}</a>`).join("")}
        </nav>
        <a class="btn btn--primary btn--block" href="tel:${S.phoneRaw}">${I.phone} ${S.phone}</a>
        <p class="drawer__hours muted">${S.hours}</p>
      </aside>
    </div>`;

  const tabbar = `
    <nav class="tabbar" aria-label="Быстрое меню">
      ${TABS.map((t) => `<a href="${t.href}" class="${t.id === page ? "is-active" : ""}">
        <span class="tabbar__icon">${I[t.icon]}${t.count ? '<span class="cart-count" hidden></span>' : ""}</span>${t.label}</a>`).join("")}
    </nav>`;

  const year = new Date().getFullYear();
  const footer = `
    <footer class="footer">
      <div class="container footer__grid">
        <div class="footer__brand">
          <img src="img/emblem-256.png" alt="${S.brand}" width="96" height="96" loading="lazy">
          <p class="script">${S.slogan}</p>
        </div>
        <div><h3>Покупателям</h3>
          ${NAV.map((n) => `<a href="${n.href}">${n.label}</a>`).join("")}
        </div>
        <div><h3>Связаться</h3>
          <a href="tel:${S.phoneRaw}">${S.phone}</a>
          <a href="https://wa.me/${S.whatsapp}" target="_blank" rel="noopener">WhatsApp</a>
          ${window.tgName(S.telegram) ? `<a href="https://t.me/${window.tgName(S.telegram)}" target="_blank" rel="noopener">Telegram</a>` : ""}
          ${S.vk ? `<a href="${window.vkUrl(S.vk)}" target="_blank" rel="noopener">ВКонтакте</a>` : ""}
          <span class="muted">${S.hours}</span>
          ${S.address ? `<span class="muted">${S.address}</span>` : ""}
        </div>
      </div>
      <div class="container footer__bottom muted">© ${year} ${S.brand}. ${S.tagline}</div>
    </footer>`;

  // database and its daily copy are both unreachable: say so and give a way to order anyway
  const offline = window.DATA_SOURCE === "none" ? `
    <div class="offline" role="alert"><div class="container">
      <p><b>Каталог сейчас не загрузился.</b> Проверьте интернет и обновите страницу или закажите напрямую:</p>
      <div class="offline__btns">
        <a class="btn btn--primary btn--sm" href="tel:${S.phoneRaw}">${I.phone} Позвонить</a>
        <a class="btn btn--ghost btn--sm" href="https://wa.me/${S.whatsapp}" target="_blank" rel="noopener">${I.whatsapp} WhatsApp</a>
      </div></div></div>` : "";
  document.body.insertAdjacentHTML("afterbegin", header + offline);
  document.body.insertAdjacentHTML("beforeend", footer + tabbar);

  const drawer = document.querySelector("[data-drawer]");
  const openMenu = () => { drawer.hidden = false; requestAnimationFrame(() => drawer.classList.add("is-open")); document.body.style.overflow = "hidden"; };
  const closeMenu = () => { drawer.classList.remove("is-open"); document.body.style.overflow = ""; setTimeout(() => { drawer.hidden = true; }, 250); };
  document.querySelector("[data-menu-open]").addEventListener("click", openMenu);
  drawer.querySelectorAll("[data-menu-close]").forEach((b) => b.addEventListener("click", closeMenu));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !drawer.hidden) closeMenu(); });

  const renderCount = () => {
    const n = window.Cart.count();
    document.querySelectorAll(".cart-count").forEach((el) => { el.textContent = n; el.hidden = n === 0; });
  };
  window.addEventListener("cart:change", renderCount);
  const fresh = ["db", "cache"].includes(window.DATA_SOURCE) && window.PRODUCTS.length;
  const removed = fresh ? window.Cart.prune() : 0;
  renderCount();

  document.querySelectorAll("[data-icon]").forEach((el) => {
    if (I[el.dataset.icon]) el.insertAdjacentHTML("afterbegin", `<span class="ico">${I[el.dataset.icon]}</span>`);
  });

  let toastTimer;
  window.toast = (text) => {
    let el = document.querySelector(".toast");
    if (!el) { el = document.createElement("div"); el.className = "toast"; el.setAttribute("role", "status"); document.body.append(el); }
    el.textContent = text;
    requestAnimationFrame(() => el.classList.add("is-on"));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("is-on"), 1800);
  };

  const io = "IntersectionObserver" in window && new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-visible"); io.unobserve(e.target); } });
  }, { rootMargin: "0px 0px -8% 0px" });
  window.observeReveal = (root = document) => root.querySelectorAll(".reveal:not(.is-visible)").forEach((el) => io ? io.observe(el) : el.classList.add("is-visible"));
  window.observeReveal();
  if (removed) setTimeout(() => window.toast("Часть товаров закончилась – мы убрали их из корзины"), 400);
});
