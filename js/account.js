// Buyer's account: order history with statuses and "repeat order".
// Who the buyer is comes only from Telegram: the mini app signs it automatically,
// on the website the buyer taps "Log in with Telegram" (the login is kept in this browser for 30 days).
window.whenData(async () => {
  const S = window.SITE, I = window.ICONS, esc = window.Card.esc, fmt = window.formatPrice;
  const root = document.getElementById("account"), who = document.getElementById("who");
  const LOGIN_KEY = "lv_tg_login";
  const ST = { new: ["Принят", "new"], work: ["Собираем", "work"], done: ["Выполнен", "done"], cancel: ["Отменён", "cancel"] };
  const WAY = { courier: "Курьер", pickup: "Самовывоз", cdek: "СДЭК" };

  const readLogin = () => { try { return JSON.parse(localStorage.getItem(LOGIN_KEY)); } catch { return null; } };
  const W = await window.TG;                         // Telegram.WebApp in the mini app, null on the website

  async function load() {
    const login = W ? null : readLogin();
    if (!W && !login) return loginScreen();
    root.innerHTML = `<p class="muted">Загружаю заказы…</p>`;
    let res;
    try {
      const r = await fetch(`${S.supabaseUrl}/functions/v1/me`, {
        method: "POST", headers: { "Content-Type": "application/json", apikey: S.supabaseKey },
        body: JSON.stringify(W ? { initData: W.initData } : { login }),
      });
      res = await r.json();
    } catch (e) {
      root.innerHTML = `<div class="empty"><h2>Нет связи</h2><p class="muted">Проверьте интернет и обновите страницу.</p>
        <button class="btn btn--primary" type="button" data-retry>Обновить</button></div>`;
      root.querySelector("[data-retry]").onclick = load;
      return;
    }
    if (res.error === "auth") {                      // login expired or invalid: ask again
      try { localStorage.removeItem(LOGIN_KEY); } catch {}
      return loginScreen(W ? "Не получилось узнать вас в Telegram. Закройте магазин и откройте его снова из бота." : "");
    }
    if (!res.ok) { root.innerHTML = `<p class="form-err">${esc(res.error)}</p>`; return; }
    render(res);
  }

  function loginScreen(msg) {
    who.textContent = "";
    root.innerHTML = `
      <div class="acc-login">
        <img src="img/emblem-256.png" alt="" width="96" height="96">
        <h2>Войдите через Telegram</h2>
        <p class="muted">Здесь видно все ваши заказы и их статус. Пароль не нужен: одно нажатие – и готово.</p>
        ${msg ? `<p class="form-err">${esc(msg)}</p>` : ""}
        ${W ? "" : `<div class="acc-widget" id="tg-widget"></div>`}
        <a class="btn btn--ghost" href="https://t.me/${esc(S.bot)}" target="_blank" rel="noopener">${I.chat} Открыть магазин в Telegram</a>
      </div>`;
    if (W) return;
    // official "Log in with Telegram" button; Telegram calls window.lvTgAuth(user) after the buyer confirms
    window.lvTgAuth = (user) => { try { localStorage.setItem(LOGIN_KEY, JSON.stringify(user)); } catch {} load(); };
    const s = document.createElement("script");
    s.async = true;
    s.src = "https://telegram.org/js/telegram-widget.js?22";
    s.dataset.telegramLogin = S.bot;
    s.dataset.size = "large";
    s.dataset.radius = "12";
    s.dataset.requestAccess = "write";              // lets the bot send "order accepted" messages
    s.dataset.onauth = "lvTgAuth(user)";
    document.getElementById("tg-widget").append(s);
  }

  function card(o) {
    const [label, cls] = ST[o.status] || ["", ""];
    const when = new Date(o.created_at).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" });
    const date = o.date ? o.date.split("-").reverse().join(".") + (o.time ? `, ${esc(o.time)}` : "") : "";
    const can = o.items.some((i) => window.findProduct(i.id));
    return `<article class="acc-order acc-order--${cls}">
      <header><b>${esc(o.code)}</b><span class="acc-st acc-st--${cls}">${label}</span></header>
      <p class="muted">${when} · ${WAY[o.delivery] || ""}${date ? ` · к ${date}` : ""}</p>
      <ul>${o.items.map((i) => `<li><span>${esc(i.name)} × ${i.qty}</span><b>${fmt(i.sum)}</b></li>`).join("")}</ul>
      ${o.points_used ? `<p class="muted">Оплачено баллами: ${o.points_used}</p>` : ""}
      <footer><span>Итого: <b>${fmt(o.total)}</b>${o.shipping === null ? " + СДЭК" : ""}</span>
        ${can ? `<button class="btn btn--ghost btn--sm" type="button" data-repeat="${esc(o.code)}">Повторить</button>` : ""}</footer>
    </article>`;
  }

  const plural = (n) => (n % 10 === 1 && n % 100 !== 11 ? "балл" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? "балла" : "баллов");
  let invite = null;                                  // { site, bot, text } for the share / copy buttons

  // balance, invite link and points history
  function pointsBlock(p) {
    const g = p.program;
    if (!g.enabled && !p.balance) return "";
    const site = new URL(`./?ref=${p.code}`, location.href).href;
    const bot = `https://t.me/${S.bot}?start=ref_${p.code}`;
    const disc = S.firstOrderDiscount;
    invite = { site, bot, text: `Заказываю фруктовые букеты и пастилу в «${S.brand}» – попробуй${disc ? `, на первый заказ скидка ${disc}%` : ""}.` };
    const when = (iso) => new Date(iso).toLocaleDateString("ru-RU", { day: "numeric", month: "short" });
    return `<section class="acc-points">
      <div class="acc-bal"><span>Ваши баллы</span><b>${p.balance}</b>
        <small>1 балл = 1 ₽ · можно оплатить до ${g.maxPayPercent}% товаров${g.expireDays ? ` · сгорают, если ${g.expireDays} дней не было заказов` : ""}</small></div>
      ${g.enabled ? `<div class="acc-ref">
        <h2>Пригласите друга</h2>
        <p>${disc ? `Друг получит скидку ${disc}% на первый заказ, а вы` : "Вы получите"} <b>${g.refPercent}% от суммы его первого заказа баллами</b> (до ${g.refMax}), когда заказ будет выполнен.</p>
        <div class="acc-link"><input readonly value="${esc(site)}" aria-label="Ваша ссылка"><button class="btn btn--ghost btn--sm" type="button" data-copy>Копировать</button></div>
        <button class="btn btn--primary btn--block" type="button" data-share>Поделиться ссылкой</button>
        <p class="muted acc-stat">Друзей с заказом: ${p.friends} · получено ${p.earned} ${plural(p.earned)}${p.pending ? ` · ждут выполнения: ${p.pending}` : ""}</p>
      </div>` : ""}
      ${p.history.length ? `<details class="acc-hist"><summary>История баллов</summary><ul>${p.history.map((h) =>
        `<li><span>${esc(h.what)}${h.code ? ` · ${esc(h.code)}` : ""}<small>${when(h.at)}</small></span><b class="${h.amount > 0 ? "plus" : "minus"}">${h.amount > 0 ? "+" : "−"}${Math.abs(h.amount)}</b></li>`).join("")}</ul></details>` : ""}
    </section>`;
  }

  let orders = [];
  function render(res) {
    orders = res.orders;
    const name = res.user.first_name || (res.user.username ? "@" + res.user.username : "");
    who.innerHTML = name ? `${esc(name)}${W ? "" : ` · <button class="link" type="button" data-out>Выйти</button>`}` : "";
    root.innerHTML = (res.points ? pointsBlock(res.points) : "") + `<h2 class="acc-h">Заказы</h2>` + (orders.length ? orders.map(card).join("") : `
      <div class="empty"><img src="img/fruit.png" alt="" width="120"><h2>Заказов пока нет</h2>
        <p class="muted">Когда вы оформите заказ${W ? " в этом магазине" : ", войдя через Telegram"}, он появится здесь вместе со статусом.</p>
        <a class="btn btn--primary" href="catalog.html">Выбрать подарок</a></div>`);
  }

  // "Повторить": put the same items into the cart (only those still on sale) and go to checkout
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-copy]")) { copy(invite.site); return; }
    if (e.target.closest("[data-share]")) { share(); return; }
    if (e.target.closest("[data-out]")) { try { localStorage.removeItem(LOGIN_KEY); } catch {} loginScreen(); return; }
    const b = e.target.closest("[data-repeat]");
    if (!b) return;
    const o = orders.find((x) => x.code === b.dataset.repeat);
    const ok = o.items.filter((i) => window.findProduct(i.id));
    ok.forEach((i) => window.Cart.add(i.id, i.qty));
    if (ok.length < o.items.length) window.toast("Часть товаров уже не продаётся – добавили остальные");
    setTimeout(() => { location.href = "cart.html"; }, ok.length < o.items.length ? 1200 : 0);
  });

  async function copy(text) {
    try { await navigator.clipboard.writeText(text); window.toast("Ссылка скопирована"); }
    catch { const i = root.querySelector(".acc-link input"); i.select(); window.toast("Выделили ссылку – скопируйте её"); }
  }
  async function share() {
    const tgShare = `https://t.me/share/url?url=${encodeURIComponent(invite.site)}&text=${encodeURIComponent(invite.text + "\nИли сразу в Telegram: " + invite.bot)}`;
    if (W) { W.openTelegramLink(tgShare); return; }                  // mini app: pick a chat in Telegram
    if (navigator.share) { try { await navigator.share({ text: invite.text, url: invite.site }); return; } catch (e) { if (e.name === "AbortError") return; } }
    copy(invite.site);
  }

  load();
});
