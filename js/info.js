// Заполняет текстовые страницы данными из config.js, чтобы цены и контакты жили в одном месте.
window.whenData(() => {
  const S = window.SITE, I = window.ICONS, D = S.delivery, fmt = window.formatPrice;

  const ship = document.getElementById("ship-cards");
  if (ship) {
    const courierPrice = D.courier.freeFrom ? `${fmt(D.courier.price)}, бесплатно от ${fmt(D.courier.freeFrom)}` : fmt(D.courier.price);
    ship.innerHTML = [
      ["truck", D.courier.title, `Привезём ${D.courier.time}${S.city ? ` (${S.city})` : ""}.`, courierPrice],
      ["gift", D.pickup.title, `Заберите заказ ${D.pickup.time}.`, "Бесплатно"],
      ["box", D.cdek.title, `Отправляем наборы, пастилу и букеты из сухофруктов. ${D.cdek.time}.`, "По тарифу СДЭК"],
    ].map(([icon, t, p, b]) => `<div class="info-card reveal"><span class="ico">${I[icon]}</span><h3>${t}</h3><p>${p}</p><b>${b}</b></div>`).join("");
  }

  const contacts = document.getElementById("contact-list");
  if (contacts) {
    const items = [
      [`tel:${S.phoneRaw}`, "phone", S.phone, "Позвонить"],
      [`https://wa.me/${S.whatsapp}`, "whatsapp", "WhatsApp", "Написать в мессенджер"],
      window.tgName(S.telegram) && [`https://t.me/${window.tgName(S.telegram)}`, "chat", "Telegram", `@${window.tgName(S.telegram)}`],
      S.vk && [window.vkUrl(S.vk), "heart", "ВКонтакте", "Наша группа"],
      [null, "clock", "Часы работы", S.hours],
      S.address && [null, "home", "Адрес", S.address],
    ].filter(Boolean);
    contacts.innerHTML = items.map(([href, icon, title, sub]) => {
      const inner = `<span class="ico">${I[icon]}</span><span>${title}<small>${sub}</small></span>`;
      return href ? `<a href="${href}" ${href.startsWith("http") ? 'target="_blank" rel="noopener"' : ""}>${inner}</a>` : `<div>${inner}</div>`;
    }).join("");
  }

  document.querySelectorAll("[data-wa]").forEach((a) => {
    a.href = `https://wa.me/${S.whatsapp}?text=${encodeURIComponent(a.dataset.wa)}`;
  });
  window.observeReveal && window.observeReveal();
});
