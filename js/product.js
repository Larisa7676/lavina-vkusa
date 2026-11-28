window.whenData(() => {
  const S = window.SITE, I = window.ICONS, esc = window.Card.esc, fmt = window.formatPrice;
  const root = document.getElementById("product");
  const p = window.findProduct(new URLSearchParams(location.search).get("id"));

  if (!p) {
    root.innerHTML = `<div class="empty"><img src="img/fruit.png" alt="" width="120"><h1>Такого товара нет</h1>
      <p class="muted">Возможно, он закончился или ссылка устарела.</p><a class="btn btn--primary" href="catalog.html">В каталог</a></div>`;
    return;
  }

  const cat = window.findCategory(p.cat);
  const freshOnly = p.cat === "bouquets";
  const BADGE = { hit: ["hit", "Хит"], new: ["new", "Новинка"], sale: ["sale", "Скидка"] };
  document.title = `${p.name} – ${fmt(p.price)} | ${S.brand}`;
  document.querySelector('meta[name="description"]').content = `${p.name}: ${p.short}. ${freshOnly ? "Доставка по городу" : "Доставка по городу и СДЭК по России"}. ${S.brand}.`;

  const slides = (p.images && p.images.length)
    ? p.images.map((src) => `<div class="gallery__slide"><img src="${esc(src)}" alt="${esc(p.name)}" decoding="async"></div>`)
    : [`<div class="gallery__slide ph ph--${cat.tint}"><img src="img/fruit.png" alt=""><span>Фото скоро</span></div>`];
  slides.push(`<div class="gallery__slide gallery__inside"><b>Что внутри</b><ul>${p.inside.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>`);

  const specs = [["Вес", p.weight], ["Размер", p.size], ["Категория", cat.name]].filter(([, v]) => v);
  const occ = window.OCCASIONS.filter((o) => p.occasions.includes(o.id));
  const discount = p.oldPrice ? Math.round((1 - p.price / p.oldPrice) * 100) : 0;

  root.innerHTML = `
    <nav class="crumbs" aria-label="Навигация"><a href="index.html">Главная</a><span>/</span>
      <a href="catalog.html?cat=${cat.id}">${esc(cat.short)}</a><span>/</span><span>${esc(p.name)}</span></nav>
    <div class="pdp">
      <div class="gallery">
        <div class="gallery__track" id="track">${slides.join("")}</div>
        <div class="gallery__dots" id="dots">${slides.map((_, i) => `<button type="button" aria-label="Фото ${i + 1}" data-i="${i}" class="${i ? "" : "is-active"}"></button>`).join("")}</div>
        <div class="card__badges">${(p.badges || []).map((b) => `<span class="badge badge--${BADGE[b][0]}">${BADGE[b][1]}</span>`).join("")}</div>
      </div>
      <div class="pdp__info">
        <h1>${esc(p.name)}</h1>
        <p class="pdp__short">${esc(p.short)}</p>
        <div class="pdp__price">${p.oldPrice ? `<s>${fmt(p.oldPrice)}</s>` : ""}<b>${fmt(p.price)}</b>${discount ? `<span class="badge badge--sale">−${discount}%</span>` : ""}</div>
        <div class="buybar" id="buybar"></div>
        <ul class="pdp__perks">
          <li>${I.truck}<span>${freshOnly ? "Только по городу: свежие фрукты не отправляем почтой" : "Курьер по городу или СДЭК по всей России"}</span></li>
          <li>${I.clock}<span>Соберём к нужному часу и пришлём фото перед отправкой</span></li>
          <li>${I.chat}<span>Хотите изменить состав? <a href="https://wa.me/${S.whatsapp}?text=${encodeURIComponent(`Здравствуйте! Вопрос по товару «${p.name}»: `)}" target="_blank" rel="noopener">Напишите нам</a></span></li>
        </ul>
        ${p.description ? `<h2 class="pdp__h">Описание</h2><div class="pdp__desc">${p.description.split(/\n{2,}/).map((x) => `<p>${esc(x).replace(/\n/g, "<br>")}</p>`).join("")}</div>` : ""}
        <h2 class="pdp__h">Состав</h2>
        <ul class="pdp__inside">${p.inside.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
        ${specs.length ? `<h2 class="pdp__h">Характеристики</h2><dl class="pdp__specs">${specs.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>` : ""}
        ${occ.length ? `<h2 class="pdp__h">Подойдёт для</h2><div class="pdp__occ">${occ.map((o) => `<a class="chip" href="catalog.html?occasion=${o.id}">${esc(o.name)}</a>`).join("")}</div>` : ""}
      </div>
    </div>`;

  const buybar = document.getElementById("buybar");
  function renderBuy() {
    const q = window.Cart.qtyOf(p.id);
    buybar.innerHTML = q
      ? `<div class="stepper" data-id="${p.id}"><button type="button" data-dec aria-label="Убрать одну">${I.minus}</button><span aria-live="polite">${q}</span><button type="button" data-inc aria-label="Добавить ещё">${I.plus}</button></div>
         <a class="btn btn--primary" href="cart.html">В корзину · ${fmt(window.Cart.subtotal())}</a>`
      : `<div class="buybar__price">${fmt(p.price)}</div><button class="btn btn--primary" type="button" data-add>${I.bag} В корзину</button>`;
  }
  buybar.addEventListener("click", (e) => {
    if (e.target.closest("[data-add]")) { window.Cart.add(p.id); window.toast("Добавлено в корзину"); }
    else if (e.target.closest("[data-inc]")) window.Cart.add(p.id);
    else if (e.target.closest("[data-dec]")) window.Cart.set(p.id, window.Cart.qtyOf(p.id) - 1);
  });
  window.addEventListener("cart:change", renderBuy);
  renderBuy();

  const track = document.getElementById("track"), dots = [...document.querySelectorAll("#dots button")];
  track.addEventListener("scroll", () => {
    const i = Math.round(track.scrollLeft / track.clientWidth);
    dots.forEach((d, j) => d.classList.toggle("is-active", i === j));
  }, { passive: true });
  dots.forEach((d) => d.addEventListener("click", () => track.scrollTo({ left: track.clientWidth * +d.dataset.i, behavior: "smooth" })));

  const similar = window.PRODUCTS.filter((x) => x.id !== p.id && (x.cat === p.cat || x.occasions.some((o) => p.occasions.includes(o)))).slice(0, 8);
  if (similar.length) {
    document.getElementById("similar-wrap").hidden = false;
    const rail = document.getElementById("similar");
    window.Card.render(rail, similar);
    window.Card.bind(rail);
  }

  const ld = document.createElement("script");
  ld.type = "application/ld+json";
  ld.textContent = JSON.stringify({
    "@context": "https://schema.org", "@type": "Product", name: p.name, description: p.description || p.short,
    image: (p.images || []).map((src) => new URL(src, location.href).href), brand: { "@type": "Brand", name: S.brand },
    offers: { "@type": "Offer", price: p.price, priceCurrency: "RUB", availability: "https://schema.org/InStock", url: location.href },
  });
  document.head.append(ld);
});
