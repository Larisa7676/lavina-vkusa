window.whenData(() => {
  const S = window.SITE, I = window.ICONS, P = window.PRODUCTS, esc = window.Card.esc;
  const byBadge = (b) => P.filter((p) => (p.badges || []).includes(b));

  document.getElementById("cats").innerHTML = window.CATEGORIES.map((c) => {
    const n = P.filter((p) => p.cat === c.id).length;
    return `<a class="cat reveal ph--${c.tint}" href="catalog.html?cat=${c.id}">
      <span class="cat__name">${esc(c.name)}</span><span class="cat__count">${n} ${plural(n, "товар", "товара", "товаров")}</span>
      <img src="img/fruit.png" alt="" loading="lazy"></a>`;
  }).join("");

  [["hits", byBadge("hit")], ["sale", byBadge("sale")], ["new", byBadge("new")]].forEach(([id, list]) => {
    const root = document.getElementById(id);
    window.Card.render(root, list.slice(0, 8));
    window.Card.bind(root);
  });

  document.querySelectorAll("[data-discount]").forEach((el) => { el.textContent = S.firstOrderDiscount; });

  document.getElementById("occ").innerHTML = window.OCCASIONS.map((o) => {
    const n = P.filter((p) => p.occasions.includes(o.id)).length;
    return `<a class="occ reveal" href="catalog.html?occasion=${o.id}"><span>${esc(o.name)}</span><small>${n} ${plural(n, "вариант", "варианта", "вариантов")}</small>${I.arrow}</a>`;
  }).join("");

  const reviews = window.REVIEWS || [];
  document.getElementById("reviews").innerHTML = reviews.length
    ? reviews.map((r) => `<figure class="review reveal"><div class="review__stars">${I.star.repeat(5)}</div>
        <blockquote>${esc(r.text)}</blockquote><figcaption><b>${esc(r.name)}</b>${r.what ? ` · ${esc(r.what)}` : ""}</figcaption></figure>`).join("")
    : `<div class="reviews__empty reveal"><p>Мы только запустили сайт и собираем отзывы покупателей. Уже заказывали у нас? Расскажите, как вам подарок, – нам очень важно.</p>
        <a class="btn btn--ghost" href="https://wa.me/${S.whatsapp}?text=${encodeURIComponent("Здравствуйте! Хочу оставить отзыв о подарке: ")}" target="_blank" rel="noopener">${I.whatsapp} Оставить отзыв</a></div>`;

  const d = S.delivery;
  const ship = [
    ["truck", d.courier.title, d.courier.time, d.courier.freeFrom ? `${window.formatPrice(d.courier.price)}, бесплатно от ${window.formatPrice(d.courier.freeFrom)}` : window.formatPrice(d.courier.price)],
    ["gift", d.pickup.title, d.pickup.time, "Бесплатно"],
    ["box", d.cdek.title, d.cdek.time, "Наборы, пастила, букеты из сухофруктов"],
  ];
  document.getElementById("ship").innerHTML = ship.map(([icon, t, time, price]) =>
    `<div class="ship__item reveal"><span class="ship__icon">${I[icon]}</span><div><h3>${t}</h3><p>${time}</p><b>${price}</b></div></div>`).join("");

  window.observeReveal();

  function plural(n, one, few, many) {
    const m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return one;
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
    return many;
  }
});
