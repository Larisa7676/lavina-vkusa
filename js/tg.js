// Telegram mode: when the site is opened as a mini app inside @lavinavkusabot.
// Loads Telegram's script only there, then adds the native Back / Main buttons, haptics and prefill.
(() => {
  let resolveTg;
  window.TG = new Promise((r) => { resolveTg = r; });     // Telegram.WebApp inside the mini app, null on the website
  const inTg = /tgWebAppData=/.test(location.hash) || (() => {
    try { return !!sessionStorage.getItem("__telegram__initParams"); } catch (e) { return false; }
  })();
  if (!inTg) { resolveTg(null); return; }

  // "is-tg" hides the page's own order button in favour of Telegram's native one.
  // If Telegram's script fails or hangs, give the page button back, or the buyer can't order at all.
  const root = document.documentElement;
  root.classList.add("is-tg");
  let ok = false;
  const giveUp = () => { if (!ok) { root.classList.remove("is-tg"); resolveTg(null); } };
  const s = document.createElement("script");
  s.src = "https://telegram.org/js/telegram-web-app.js?59";
  s.onload = () => window.whenData(init);
  s.onerror = giveUp;
  setTimeout(giveUp, 8000);
  document.head.append(s);

  function init() {
    const W = window.Telegram && window.Telegram.WebApp;
    if (!W || !W.initData || !W.MainButton) { giveUp(); return; }
    ok = true;
    root.classList.add("is-tg");
    resolveTg(W);
    const page = document.body.dataset.page;
    const v = (x) => W.isVersionAtLeast && W.isVersionAtLeast(x);
    W.ready();
    W.expand();
    if (v("6.1")) { W.setHeaderColor("#FFF8EC"); W.setBackgroundColor("#FFF8EC"); }
    if (v("7.10")) W.setBottomBarColor("#FFFFFF");
    if (v("7.7")) W.disableVerticalSwipes();          // scrolling up must not close the app

    // native Back button everywhere except the home page
    if (page !== "home" && v("6.1")) {
      W.BackButton.show();
      W.BackButton.onClick(() => (history.length > 1 ? history.back() : (location.href = "index.html")));
    }

    // external links (WhatsApp, VK...) open outside the mini app
    document.addEventListener("click", (e) => {
      const a = e.target.closest('a[href^="http"]');
      if (!a || a.host === location.host) return;
      e.preventDefault();
      W.openLink(a.href);
    });

    const haptic = (kind) => { try { v("6.1") && W.HapticFeedback.impactOccurred(kind); } catch (e) {} };
    window.addEventListener("cart:change", () => haptic("light"));

    if (page === "cart") cart(W, v);
  }

  function cart(W, v) {
    const $ = (id) => document.getElementById(id);
    const user = W.initDataUnsafe && W.initDataUnsafe.user;
    if (user && !$("name").value) $("name").value = [user.first_name, user.last_name].filter(Boolean).join(" ");

    // "share my phone" button next to the phone field (Bot API 6.9+)
    if (v("6.9")) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn btn--ghost btn--sm tg-phone";
      btn.textContent = "Взять номер из Telegram";
      btn.onclick = () => W.requestContact((ok, res) => {
        const num = ok && res && res.responseUnsafe && res.responseUnsafe.contact && res.responseUnsafe.contact.phone_number;
        if (num) { $("phone").value = num.startsWith("+") ? num : "+" + num; $("phone").dispatchEvent(new Event("input", { bubbles: true })); }
      });
      $("phone").closest(".field").append(btn);
    }

    // native Main button instead of the page's "Отправить заказ"
    const MB = W.MainButton;
    MB.setParams({ color: "#F2861A", text_color: "#FFFFFF" });
    const sync = () => {
      const done = !$("done").hidden;
      if (done) { MB.setText("Вернуться в магазин"); MB.show(); return; }
      if (!window.Cart.count()) { MB.hide(); return; }
      const sum = $("summary").querySelector(".summary__total dd");
      MB.setText(`Отправить заказ${sum ? " · " + sum.textContent : ""}`);
      MB.show();
    };
    MB.onClick(() => {
      if (!$("done").hidden) { location.href = "index.html"; return; }
      window.sendOrder();
    });
    document.addEventListener("order:sending", (e) => (e.detail ? MB.showProgress(false) : MB.hideProgress()));
    document.addEventListener("order:done", () => {
      try { W.HapticFeedback.notificationOccurred("success"); } catch (e) {}
      sync();
    });
    window.addEventListener("cart:change", () => setTimeout(sync, 0));
    $("ways").addEventListener("change", () => setTimeout(sync, 0));
    document.addEventListener("summary:change", () => setTimeout(sync, 0));   // points on/off change the total
    sync();
  }
})();
