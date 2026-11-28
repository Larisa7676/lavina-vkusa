// Buyer login on the website. (In the mini app Telegram already tells us who the buyer is.)
//  - phone: one tap opens our bot, the buyer presses "Да, войти", comes back – this page notices by itself;
//  - computer: the official Telegram login window, plus the same bot link for Telegram Desktop.
// The session is kept in this browser for 30 days (localStorage "lv_tg_login").
window.Auth = (() => {
  const S = window.SITE;
  const KEY = "lv_tg_login", PEND = "lv_login_pending", TTL = 10 * 60 * 1000;
  const store = {
    get: (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
    set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  };
  const fire = () => window.dispatchEvent(new CustomEvent("auth:change", { detail: get() }));
  const get = () => store.get(KEY);
  function set(login) { store.set(KEY, login); store.set(PEND, null); stopPoll(); fire(); }
  function logout() { store.set(KEY, null); fire(); }
  const name = () => { const l = get(); return l ? l.first_name || (l.username ? "@" + l.username : "") : ""; };
  const mobile = () => matchMedia("(hover: none) and (pointer: coarse)").matches;
  const pageCode = () => ({ cart: "c", account: "a" })[document.body.dataset.page] || "h";

  // a random login token, made in advance so the bot link is ready for a single tap
  function pending() {
    let p = store.get(PEND);
    if (!p || Date.now() - p.at > TTL) {
      const token = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
      p = { token, at: Date.now(), tapped: false };
      store.set(PEND, p);
    }
    return p;
  }
  const botLink = (token) => `https://t.me/${S.bot}?start=login_${pageCode()}_${token}`;

  async function check(token) {
    try {
      const r = await fetch(`${S.supabaseUrl}/functions/v1/auth`, {
        method: "POST", headers: { "Content-Type": "application/json", apikey: S.supabaseKey }, body: JSON.stringify({ token }),
      });
      const res = await r.json();
      if (res.login) { set(res.login); window.toast && window.toast(`Вы вошли как ${name() || "покупатель"}`); return true; }
      if (res.error) { store.set(PEND, null); stopPoll(); document.querySelectorAll(".auth__wait").forEach((el) => { el.hidden = true; }); }
    } catch (e) { /* offline for a moment – the next check will try again */ }
    return false;
  }

  // while the buyer is in Telegram, keep asking; when they come back to this tab, ask at once
  let timer = null;
  function startPoll() {
    if (timer || get()) return;
    const p = store.get(PEND);
    if (!p || !p.tapped) return;
    timer = setInterval(() => {
      const q = store.get(PEND);
      if (!q || Date.now() - q.at > TTL) { stopPoll(); return; }
      if (!document.hidden) check(q.token);
    }, 2500);
  }
  function stopPoll() { clearInterval(timer); timer = null; }
  const nudge = () => { const p = store.get(PEND); if (p && p.tapped && !get()) { check(p.token); startPoll(); } };
  document.addEventListener("visibilitychange", () => { if (!document.hidden) nudge(); });
  window.addEventListener("pageshow", nudge);
  window.addEventListener("focus", nudge);

  // the "Вернуться на сайт" button in the bot opens ...?login=<token>
  const back = new URLSearchParams(location.search).get("login");
  if (back && /^[a-f0-9]{32}$/.test(back)) {
    const url = new URL(location.href); url.searchParams.delete("login");
    history.replaceState(history.state, "", url.pathname + url.search + url.hash);
    if (!get()) check(back);
  } else {
    startPoll();
  }

  // the login block: title, text, buttons; used by the cart and the account page
  function render(el, { title, text, extra = "" }) {
    const p = pending();
    const link = botLink(p.token);
    el.innerHTML = `<div class="auth">
      ${title ? `<h3>${title}</h3>` : ""}${text ? `<p>${text}</p>` : ""}
      ${mobile() ? "" : `<div class="auth__widget" data-widget></div><p class="auth__or">или</p>`}
      <a class="btn btn--tg btn--block" href="${link}" target="_blank" rel="noopener" data-auth-bot>${window.ICONS.chat}<span>${mobile() ? "Войти через Telegram" : "Войти через приложение Telegram"}</span></a>
      <p class="auth__wait" ${p.tapped ? "" : "hidden"}>Открыли Telegram. Нажмите в боте «Да, войти» и вернитесь сюда – страница обновится сама.</p>
      ${extra}
    </div>`;
    el.querySelector("[data-auth-bot]").addEventListener("click", () => {
      const q = pending(); q.tapped = true; store.set(PEND, q);
      el.querySelector(".auth__wait").hidden = false;
      startPoll();
    });
    if (!mobile()) {
      window.lvTgAuth = (user) => set(user);
      const s = document.createElement("script");
      s.async = true;
      s.src = "https://telegram.org/js/telegram-widget.js?22";
      Object.assign(s.dataset, { telegramLogin: S.bot, size: "large", radius: "12", requestAccess: "write", onauth: "lvTgAuth(user)" });
      el.querySelector("[data-widget]").append(s);
    }
  }

  return { get, logout, name, render, mobile };
})();
