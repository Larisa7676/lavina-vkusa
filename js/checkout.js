window.whenData(() => {
  const S = window.SITE, I = window.ICONS, D = S.delivery, fmt = window.formatPrice, esc = window.Card.esc;
  const $ = (id) => document.getElementById(id);
  const form = $("form");
  const REQUIRED = { courier: ["name", "phone", "address", "date"], pickup: ["name", "phone", "date"], cdek: ["name", "phone", "city", "address"] };
  let way = "courier";

  document.querySelectorAll("[data-discount]").forEach((el) => { el.textContent = S.firstOrderDiscount; });
  const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  $("date").min = today;
  $("date").value = today;

  const hasFresh = () => window.Cart.lines().some((l) => l.product.cat === "bouquets");
  function shipping() {
    if (way === "pickup") return 0;
    if (way === "cdek") return null;
    const sub = window.Cart.subtotal();
    return D.courier.freeFrom && sub >= D.courier.freeFrom ? 0 : D.courier.price;
  }
  const shipText = () => { const s = shipping(); return s === null ? "по тарифу СДЭК" : s === 0 ? "бесплатно" : fmt(s); };

  function renderLines() {
    const lines = window.Cart.lines();
    $("empty").hidden = lines.length > 0;
    if (!lines.length && window.DATA_SOURCE === "none" && window.Cart.items().length) {
      $("empty").querySelector("h2").textContent = "Товары из корзины не загрузились";
      $("empty").querySelector("p").textContent = "Нет связи с каталогом. Обновите страницу чуть позже или позвоните нам – оформим заказ по телефону.";
      $("empty").querySelector("a").outerHTML = `<a class="btn btn--primary" href="tel:${S.phoneRaw}">${I.phone} Позвонить</a>`;
    }
    $("checkout").hidden = lines.length === 0;
    $("count").textContent = lines.length ? `${window.Cart.count()} шт.` : "";
    $("lines").innerHTML = lines.map(({ product: p, qty }) => {
      const cat = window.findCategory(p.cat);
      const thumb = p.images && p.images[0] ? `<img src="${esc(p.images[0])}" alt="">` : `<span class="ph ph--${cat.tint}"><img src="img/fruit.png" alt=""></span>`;
      return `<li class="line" data-id="${p.id}">
        <a class="line__thumb" href="product.html?id=${p.id}">${thumb}</a>
        <div class="line__info"><a class="line__name" href="product.html?id=${p.id}">${esc(p.name)}</a>
          <span class="line__price">${fmt(p.price)} × ${qty}</span>
          <div class="line__ctrl"><div class="stepper stepper--sm" data-id="${p.id}">
            <button type="button" data-dec aria-label="Убрать одну">${I.minus}</button><span>${qty}</span><button type="button" data-inc aria-label="Добавить ещё">${I.plus}</button></div>
            <button class="line__del" type="button" data-del aria-label="Удалить ${esc(p.name)}">${I.trash}</button></div>
        </div>
        <b class="line__sum">${fmt(p.price * qty)}</b></li>`;
    }).join("");
  }

  function renderWays() {
    const fresh = hasFresh();
    if (fresh && way === "cdek") way = "courier";
    const opts = [["courier", "truck"], ["pickup", "gift"], ["cdek", "box"]];
    $("ways").innerHTML = opts.map(([id, icon]) => {
      const off = id === "cdek" && fresh;
      const price = id === "courier" ? (D.courier.freeFrom ? `${fmt(D.courier.price)}, от ${fmt(D.courier.freeFrom)} бесплатно` : fmt(D.courier.price)) : id === "pickup" ? "Бесплатно" : "По тарифу СДЭК";
      return `<label class="way ${way === id ? "is-active" : ""} ${off ? "is-off" : ""}">
        <input type="radio" name="way" value="${id}" ${way === id ? "checked" : ""} ${off ? "disabled" : ""}>
        <span class="way__icon">${I[icon]}</span><span class="way__text"><b>${D[id].title}</b><small>${off ? "Недоступно для свежих букетов" : price}</small></span></label>`;
    }).join("");
    $("fresh-note").hidden = !fresh;
    document.querySelectorAll("[data-way]").forEach((el) => { el.hidden = !el.dataset.way.split(" ").includes(way); });
    $("address-label").textContent = way === "cdek" ? "Адрес пункта СДЭК или ваш адрес *" : "Адрес доставки *";
  }

  // points: known only for buyers identified by Telegram (mini app or "Войти через Telegram" on the site)
  let pts = null, usePts = false;                   // pts = { balance, program }
  const maxPts = () => (pts ? Math.min(pts.balance, Math.floor((window.Cart.subtotal() * pts.program.maxPayPercent) / 100)) : 0);
  const ptsUsed = () => (usePts ? maxPts() : 0);

  function renderSummary() {
    const sub = window.Cart.subtotal(), s = shipping(), used = ptsUsed();
    const total = sub + (s || 0) - used;
    const can = maxPts();
    $("points").hidden = !can;
    if (can) $("points").innerHTML = `<label class="pts"><input type="checkbox" id="use-points" ${usePts ? "checked" : ""}>
      <span>Списать <b>${can}</b> ${plural(can)}<small>У вас ${pts.balance}. Баллами можно оплатить до ${pts.program.maxPayPercent}% товаров</small></span></label>`;
    $("summary").innerHTML = `<div><dt>Товары</dt><dd>${fmt(sub)}</dd></div><div><dt>Доставка</dt><dd>${shipText()}</dd></div>
      ${used ? `<div><dt>Баллами</dt><dd>−${fmt(used)}</dd></div>` : ""}
      <div class="summary__total"><dt>Итого</dt><dd>${fmt(total)}${s === null ? " + СДЭК" : ""}</dd></div>`;
    document.dispatchEvent(new CustomEvent("summary:change"));
  }
  const plural = (n) => (n % 10 === 1 && n % 100 !== 11 ? "балл" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? "балла" : "баллов");
  $("points").addEventListener("change", (e) => { if (e.target.id === "use-points") { usePts = e.target.checked; renderSummary(); } });

  // ---- login before ordering (in the mini app Telegram already knows the buyer) ----
  const authBox = $("auth-box");
  async function gate() {
    const W = await window.TG;
    if (W) { authBox.hidden = true; $("submit").hidden = false; return; }
    const l = window.Auth.get();
    authBox.hidden = false;
    if (l) {
      authBox.innerHTML = `<p class="auth-me">Вы вошли через Telegram как <b>${esc(window.Auth.name() || "покупатель")}</b> · <button class="link" type="button" data-logout>Выйти</button></p>`;
      $("submit").hidden = false;
      if (!$("name").value.trim()) $("name").value = [l.first_name, l.last_name].filter(Boolean).join(" ");
      return;
    }
    $("submit").hidden = true;
    window.Auth.render(authBox, {
      title: "Войдите, чтобы оформить заказ",
      text: "Через Telegram: так вы увидите статус заказа, получите уведомления и баллы. Пароль не нужен.",
      extra: `<p class="auth__alt">Нет Telegram? <a href="tel:${S.phoneRaw}">Позвоните</a> или <a href="https://wa.me/${S.whatsapp}" target="_blank" rel="noopener" data-wa-order>напишите в WhatsApp</a> – оформим заказ.</p>`,
    });
  }
  authBox.addEventListener("click", (e) => {
    if (e.target.closest("[data-logout]")) { window.Auth.logout(); return; }
    const wa = e.target.closest("[data-wa-order]");              // WhatsApp with everything already filled in
    if (wa) wa.href = `https://wa.me/${S.whatsapp}?text=${encodeURIComponent(orderText())}`;
  });
  window.addEventListener("auth:change", () => { pts = null; usePts = false; gate(); loadPoints(); if (window.Cart.count() && $("done").hidden) renderSummary(); });

  async function loadPoints() {
    const W = await window.TG;
    const login = window.Auth.get();
    if (!W && !login) return;
    try {
      const r = await fetch(`${S.supabaseUrl}/functions/v1/me`, {
        method: "POST", headers: { "Content-Type": "application/json", apikey: S.supabaseKey },
        body: JSON.stringify({ lite: true, ...(W ? { initData: W.initData } : { login }) }),
      });
      const res = await r.json();
      if (res.ok && res.points.program.enabled && res.points.balance > 0) { pts = res.points; if (window.Cart.count() && $("done").hidden) renderSummary(); }
    } catch (e) { /* no points shown – ordering still works */ }
  }

  const renderAll = () => { if (!$("done").hidden) return; renderLines(); if (window.Cart.count()) { renderWays(); renderSummary(); } };

  $("lines").addEventListener("click", (e) => {
    const row = e.target.closest("[data-id]");
    if (!row) return;
    const id = row.dataset.id;
    if (e.target.closest("[data-inc]")) window.Cart.add(id);
    else if (e.target.closest("[data-dec]")) window.Cart.set(id, window.Cart.qtyOf(id) - 1);
    else if (e.target.closest("[data-del]")) window.Cart.remove(id);
  });
  $("ways").addEventListener("change", (e) => { way = e.target.value; renderWays(); renderSummary(); saveDraft(); });
  window.addEventListener("cart:change", renderAll);

  function setError(id, msg) {
    const input = $(id), field = input.closest(".field");
    if (!field) return;
    field.classList.toggle("has-error", !!msg);
    input.setAttribute("aria-invalid", msg ? "true" : "false");
    let err = field.querySelector(".field__err");
    if (!err) { err = document.createElement("p"); err.className = "field__err"; err.id = `${id}-err`; field.append(err); input.setAttribute("aria-describedby", err.id); }
    err.textContent = msg || "";
  }
  form.addEventListener("input", (e) => { if (e.target.id) setError(e.target.id, ""); saveDraft(); });

  // the form survives a reload: on phones the browser may reload this tab while the buyer logs in via Telegram
  const DRAFT = "lv_checkout_draft", FIELDS = ["name", "phone", "recipient", "city", "address", "date", "time", "card", "comment"];
  function saveDraft() {
    try { sessionStorage.setItem(DRAFT, JSON.stringify({ way, ...Object.fromEntries(FIELDS.map((k) => [k, $(k).value])) })); } catch {}
  }
  (() => {
    let d = null;
    try { d = JSON.parse(sessionStorage.getItem(DRAFT)); } catch {}
    if (!d) return;
    FIELDS.forEach((k) => { if (d[k] && !(k === "date" && d[k] < today)) $(k).value = d[k]; });
    if (d.way && D[d.way]) way = d.way;
  })();

  function validate() {
    let first = null;
    REQUIRED[way].forEach((id) => {
      const v = $(id).value.trim();
      let msg = v ? "" : "Заполните это поле";
      if (!msg && id === "phone" && v.replace(/\D/g, "").length < 10) msg = "Проверьте номер: нужно не меньше 10 цифр";
      if (!msg && id === "date" && v < today) msg = "Дата не может быть в прошлом";
      setError(id, msg);
      if (msg && !first) first = $(id);
    });
    if (first) { first.focus(); first.scrollIntoView({ block: "center", behavior: "smooth" }); }
    return !first;
  }

  function showDone(order) {
    $("checkout").hidden = true;
    $("done").hidden = false;
    $("count").textContent = "";
    document.querySelector(".page__head h1").textContent = "Спасибо!";
    $("order-id").textContent = order.code;
    $("done-points").hidden = !order.points;
    $("done-points").textContent = order.points ? `Списано ${order.points} ${plural(order.points)}, к оплате ${fmt(order.total)}.` : "";
    $("resend").href = `https://wa.me/${S.whatsapp}?text=${encodeURIComponent(`Здравствуйте! Пишу по заказу ${order.code}`)}`;
    $("call").href = `tel:${S.phoneRaw}`;
    if (!$("call").querySelector("svg")) $("call").insertAdjacentHTML("afterbegin", I.phone);
    window.scrollTo({ top: 0, behavior: "smooth" });
    document.dispatchEvent(new CustomEvent("order:done", { detail: order }));
  }

  function payload() {
    const customer = {};
    ["name", "phone", "recipient", "city", "address", "date", "time", "card", "comment"].forEach((k) => {
      if (!$(k).closest("[hidden]")) customer[k] = $(k).value.trim();
    });
    customer.website = $("website").value;     // hidden from people, bots fill it in
    return {
      key: orderKey(),
      items: window.Cart.lines().map(({ product: p, qty }) => ({ id: p.id, qty })),
      delivery: way, customer,
      points: ptsUsed(),
      ref: (() => { try { return localStorage.getItem("lv_ref") || ""; } catch { return ""; } })(),
      initData: (window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initData) || "",
      login: window.Auth.get(),                    // "Войти через Telegram" on the site
    };
  }

  // one key per checkout: if the answer gets lost and the buyer taps again, the server returns the same order
  function orderKey() {
    try {
      let k = sessionStorage.getItem("lv_order_key");
      if (!k) { k = "k" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); sessionStorage.setItem("lv_order_key", k); }
      return k;
    } catch { return "k" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); }
  }

  // the same order as plain text – sent through WhatsApp when our server is unreachable
  function orderText() {
    const sub = window.Cart.subtotal(), s = shipping(), v = (id) => $(id).value.trim();
    const rows = ["Здравствуйте! Хочу оформить заказ:", "",
      ...window.Cart.lines().map(({ product: p, qty }) => `• ${p.name} × ${qty} = ${fmt(p.price * qty)}`), "",
      `Товары: ${fmt(sub)}`, `Доставка (${D[way].title}): ${shipText()}`, `Итого: ${fmt(sub + (s || 0))}${s === null ? " + СДЭК" : ""}`, "",
      `Имя: ${v("name")}`, `Телефон: ${v("phone")}`];
    [["recipient", "Получатель"], ["city", "Город"], ["address", "Адрес"], ["date", "Дата"], ["time", "Время"], ["card", "Открытка"], ["comment", "Комментарий"]].forEach(([k, label]) => {
      if ($(k).closest("[hidden]")) return;
      let val = v(k);
      if (k === "date" && val) val = val.split("-").reverse().join(".");
      if (val) rows.push(`${label}: ${val}`);
    });
    return rows.join("\n");
  }

  let sending = false;
  async function send() {
    if (!(await window.TG) && !window.Auth.get()) { gate(); authBox.scrollIntoView({ block: "center", behavior: "smooth" }); return; }
    if (sending || !validate()) return;
    sending = true;
    const btn = $("submit"), err = $("send-err"), wa = $("send-wa");
    err.hidden = true; wa.hidden = true;
    btn.disabled = true; btn.textContent = "Отправляю…";
    document.dispatchEvent(new CustomEvent("order:sending", { detail: true }));
    try {
      const r = await fetch(`${S.supabaseUrl}/functions/v1/order`, {
        method: "POST", headers: { "Content-Type": "application/json", apikey: S.supabaseKey }, body: JSON.stringify(payload()),
      });
      const res = await r.json().catch(() => ({}));
      if (!res.ok) throw Object.assign(new Error(res.error || "Не удалось отправить заказ. Попробуйте ещё раз или позвоните нам."), { server: r.status >= 500 || !res.error });
      try { localStorage.setItem("lv_last_order", JSON.stringify({ code: res.code, at: Date.now() })); sessionStorage.removeItem("lv_order_key"); sessionStorage.removeItem("lv_checkout_draft"); localStorage.removeItem("lv_ref"); } catch {}
      window.Cart.clear();
      showDone(res);
    } catch (e) {
      const network = e.name === "TypeError";    // fetch itself failed: no internet or our server is unreachable
      err.textContent = network ? "Не получилось связаться с сервером. Попробуйте ещё раз или отправьте заказ нам в WhatsApp – всё уже заполнено." : e.message;
      err.hidden = false;
      if (network || e.server) {
        wa.href = `https://wa.me/${S.whatsapp}?text=${encodeURIComponent(orderText())}`;
        wa.hidden = false;
      }
    } finally {
      sending = false;
      btn.disabled = false; btn.textContent = "Отправить заказ";
      document.dispatchEvent(new CustomEvent("order:sending", { detail: false }));
    }
  }
  window.sendOrder = send;

  form.addEventListener("submit", (e) => { e.preventDefault(); send(); });

  renderAll();
  gate();
  loadPoints();
});
