// Карточка товара – одна функция для главной, каталога и «похожих».
window.Card = (() => {
  const I = window.ICONS;
  const BADGE = { hit: ["hit", "Хит"], new: ["new", "Новинка"], sale: ["sale", "Скидка"] };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function media(p, i) {
    const cat = window.findCategory(p.cat);
    if (p.images && p.images[i]) {
      return `<img src="${esc(p.images[i])}" alt="${esc(p.name)}" loading="lazy" decoding="async">`;
    }
    return `<div class="ph ph--${cat.tint}" aria-hidden="true"><img src="img/fruit.png" alt="" loading="lazy"><span>Фото скоро</span></div>`;
  }

  function back(p) {
    if (p.images && p.images[1]) return media(p, 1);
    return `<div class="card__inside"><b>Что внутри</b><ul>${p.inside.slice(0, 6).map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>`;
  }

  function buy(p) {
    const q = window.Cart.qtyOf(p.id);
    if (!q) return `<button class="card__add" type="button" data-add="${p.id}" aria-label="В корзину: ${esc(p.name)}">${I.plus}<span>В корзину</span></button>`;
    return `<div class="stepper" data-id="${p.id}">
      <button type="button" data-dec aria-label="Убрать одну">${I.minus}</button>
      <span aria-live="polite">${q}</span>
      <button type="button" data-inc aria-label="Добавить ещё">${I.plus}</button></div>`;
  }

  function html(p) {
    const url = `product.html?id=${encodeURIComponent(p.id)}`;
    const badges = (p.badges || []).map((b) => `<span class="badge badge--${BADGE[b][0]}">${BADGE[b][1]}</span>`).join("");
    const old = p.oldPrice ? `<s>${window.formatPrice(p.oldPrice)}</s>` : "";
    return `<article class="card reveal" data-card="${p.id}">
      <div class="card__media" data-flip tabindex="0" role="button" aria-label="Показать, что внутри: ${esc(p.name)}">
        <div class="card__face">${media(p, 0)}</div>
        <div class="card__face card__face--back">${back(p)}</div>
        <div class="card__badges">${badges}</div>
        <span class="card__peek">${I.box}<span>Заглянуть внутрь</span></span>
      </div>
      <div class="card__body">
        <a class="card__name" href="${url}">${esc(p.name)}</a>
        <p class="card__short">${esc(p.short)}</p>
        <div class="card__foot">
          <div class="card__price">${old}<b>${window.formatPrice(p.price)}</b></div>
          <div class="card__buy">${buy(p)}</div>
        </div>
      </div>
    </article>`;
  }

  function refresh(root) {
    root.querySelectorAll("[data-card]").forEach((el) => {
      const p = window.findProduct(el.dataset.card);
      el.querySelector(".card__buy").innerHTML = buy(p);
    });
  }

  function bind(root) {
    root.addEventListener("click", (e) => {
      const flip = e.target.closest("[data-flip]");
      if (flip) { flip.classList.toggle("is-flipped"); return; }
      const add = e.target.closest("[data-add]");
      if (add) { window.Cart.add(add.dataset.add); window.toast && window.toast("Добавлено в корзину"); return; }
      const st = e.target.closest(".stepper");
      if (!st || !e.target.closest("button")) return;
      const id = st.dataset.id;
      if (e.target.closest("[data-inc]")) window.Cart.add(id);
      else window.Cart.set(id, window.Cart.qtyOf(id) - 1);
    });
    root.addEventListener("keydown", (e) => {
      const flip = e.target.closest("[data-flip]");
      if (flip && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); flip.classList.toggle("is-flipped"); }
    });
    window.addEventListener("cart:change", () => refresh(root));
  }

  function render(root, list) {
    root.innerHTML = list.map(html).join("");
    window.observeReveal && window.observeReveal(root);
  }

  return { html, render, bind, esc };
})();
