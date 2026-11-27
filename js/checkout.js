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

  function renderSummary() {
    const sub = window.Cart.subtotal(), s = shipping();
    const total = sub + (s || 0);
    $("summary").innerHTML = `<div><dt>Товары</dt><dd>${fmt(sub)}</dd></div><div><dt>Доставка</dt><dd>${shipText()}</dd></div>
      <div class="summary__total"><dt>Итого</dt><dd>${fmt(total)}${s === null ? " + СДЭК" : ""}</dd></div>`;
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
  $("ways").addEventListener("change", (e) => { way = e.target.value; renderWays(); renderSummary(); });
  window.addEventListener("cart:change", renderAll);

  function setError(id, msg) {
    const input = $(id), field = input.closest(".field");
    field.classList.toggle("has-error", !!msg);
    input.setAttribute("aria-invalid", msg ? "true" : "false");
    let err = field.querySelector(".field__err");
    if (!err) { err = document.createElement("p"); err.className = "field__err"; err.id = `${id}-err`; field.append(err); input.setAttribute("aria-describedby", err.id); }
    err.textContent = msg || "";
  }
  form.addEventListener("input", (e) => { if (e.target.id) setError(e.target.id, ""); });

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

  function orderText(id) {
    const v = (k) => $(k).value.trim();
    const lines = window.Cart.lines().map(({ product: p, qty }) => `• ${p.name} × ${qty} = ${fmt(p.price * qty)}`);
    const sub = window.Cart.subtotal(), s = shipping();
    const rows = [
      `Здравствуйте! Новый заказ с сайта ${id}`, "", ...lines, "",
      `Товары: ${fmt(sub)}`, `Доставка (${D[way].title}): ${shipText()}`, `Итого: ${fmt(sub + (s || 0))}${s === null ? " + СДЭК" : ""}`, "",
      `Имя: ${v("name")}`, `Телефон: ${v("phone")}`,
    ];
    const opt = [["recipient", "Получатель"], ["city", "Город"], ["address", "Адрес"], ["date", "Дата"], ["time", "Время"], ["card", "Открытка"], ["comment", "Комментарий"]];
    opt.forEach(([k, label]) => {
      if ($(k).closest("[hidden]")) return;
      let val = v(k);
      if (k === "date" && val) val = val.split("-").reverse().join(".");
      if (val) rows.push(`${label}: ${val}`);
    });
    return rows.join("\n");
  }

  function showDone(order) {
    $("checkout").hidden = true;
    $("done").hidden = false;
    $("count").textContent = "";
    document.querySelector(".page__head h1").textContent = "Спасибо!";
    $("order-id").textContent = order.id;
    $("resend").href = order.url;
    $("call").href = `tel:${S.phoneRaw}`;
    $("call").insertAdjacentHTML("afterbegin", I.phone);
    $("copy").onclick = async () => {
      try { await navigator.clipboard.writeText(order.text); window.toast("Текст заказа скопирован"); }
      catch { window.prompt("Скопируйте текст заказа:", order.text); }
    };
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!validate()) return;
    const d = new Date();
    const id = `LV-${String(d.getDate()).padStart(2, "0")}${String(d.getMonth() + 1).padStart(2, "0")}-${Math.floor(100 + Math.random() * 900)}`;
    const text = orderText(id);
    const url = `https://wa.me/${S.whatsapp}?text=${encodeURIComponent(text)}`;
    const order = { id, text, url };
    try { localStorage.setItem("lv_last_order", JSON.stringify(order)); } catch {}
    showDone(order);
    window.Cart.clear();
    const w = window.open(url, "_blank");
    if (w) w.opener = null;
    else location.href = url;
  });

  renderAll();
});
