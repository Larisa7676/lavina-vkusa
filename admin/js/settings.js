// Settings tab: contacts, hours, promo ticker, delivery prices, first-order discount.
window.AdmSettings = (() => {
  const { sb, app, esc, toast, ru, setGuard, canLeave } = window.Adm;
  let start = "";
  const state = (form) => JSON.stringify([...new FormData(form)]);
  let data = {};

  const inp = (name, label, val, extra = "") =>
    `<label class="f"><span>${label}</span><input name="${name}" value="${esc(val ?? "")}" ${extra}></label>`;

  async function show() {
    app.innerHTML = `<p class="adm-loading">Загружаю настройки…</p>`;
    const { data: rows, error } = await sb.from("settings").select("data").eq("id", 1);
    if (error) { toast("Не удалось загрузить настройки", true); return; }
    data = (rows[0] && rows[0].data) || {};
    const d = data.delivery || {}, c = d.courier || {}, L = data.loyalty || {};
    app.innerHTML = `
      <form class="ed" data-set novalidate>
        <h1>Настройки сайта</h1>
        <section class="f-group"><h2>Контакты</h2>
          ${inp("phone", "Телефон", data.phone, 'type="tel" placeholder="+7 988 338-99-76"')}
          <label class="sw">WhatsApp на этом же номере<input type="checkbox" name="wa_same" ${!data.whatsapp || data.whatsapp === digits(data.phone) ? "checked" : ""}></label>
          ${inp("whatsapp", "Номер WhatsApp (если другой)", data.whatsapp, 'type="tel" placeholder="79883389976"')}
          ${inp("telegram", "Telegram", data.telegram, 'placeholder="@username или ссылка t.me/..."')}
          ${inp("vk", "ВКонтакте", data.vk, 'placeholder="vk.com/имя_группы"')}
          ${inp("city", "Город", data.city)}
          ${inp("address", "Адрес самовывоза", data.address)}
          ${inp("hours", "Часы работы", data.hours, 'placeholder="Ежедневно с 9:00 до 21:00"')}
        </section>
        <section class="f-group"><h2>Бегущая строка вверху сайта</h2>
          <label class="f"><textarea name="promoBar" placeholder="Каждая фраза с новой строки">${esc((data.promoBar || []).join("\n"))}</textarea></label>
        </section>
        <section class="f-group"><h2>Доставка и скидка</h2>
          <div class="f-row">
            ${inp("courier_price", "Курьер, ₽", c.price, 'type="number" inputmode="numeric" min="0"')}
            ${inp("courier_free", "Бесплатно от, ₽", c.freeFrom, 'type="number" inputmode="numeric" min="0"')}
          </div>
          ${inp("discount", "Скидка на первый заказ, %", data.firstOrderDiscount, 'type="number" inputmode="numeric" min="0" max="50"')}
        </section>
        <section class="f-group"><h2>Баллы и приглашения</h2>
          <label class="sw">Программа включена<input type="checkbox" name="l_on" ${L.enabled !== false ? "checked" : ""}></label>
          <div class="f-row">
            ${inp("l_ref", "Пригласившему, % от 1-го заказа друга", L.refPercent ?? 10, 'type="number" inputmode="numeric" min="0" max="50"')}
            ${inp("l_max", "Но не больше, баллов", L.refMax ?? 500, 'type="number" inputmode="numeric" min="0"')}
          </div>
          <div class="f-row">
            ${inp("l_pay", "Баллами можно оплатить до, % товаров", L.maxPayPercent ?? 30, 'type="number" inputmode="numeric" min="0" max="100"')}
            ${inp("l_exp", "Сгорают без заказов через, дней", L.expireDays ?? 180, 'type="number" inputmode="numeric" min="0"')}
          </div>
          <p class="muted">1 балл = 1 ₽. Баллы приходят пригласившему, только когда первый заказ друга отмечен «Выполнен». Если заказ отменить, списанные баллы вернутся покупателю.</p>
        </section>
        <div class="adm-bar"><button type="submit" class="btn btn--primary">Сохранить</button></div>
      </form>
      <section class="f-group acc"><h2>Мой вход в админку</h2>
        <p class="muted">Почта: <b data-me></b></p>
        <button type="button" class="btn btn--ghost btn--sm" data-pass>Сменить пароль</button>
      </section>`;
    sb.auth.getUser().then(({ data: u }) => { const el = app.querySelector("[data-me]"); if (el && u.user) el.textContent = u.user.email; });
    app.querySelector("[data-pass]").addEventListener("click", async () => {
      if (await canLeave()) window.Adm.passwordScreen(show, show);
    });
    const form = app.querySelector("[data-set]");
    const waField = form.whatsapp.closest(".f");
    const syncWa = () => { waField.hidden = form.wa_same.checked; };
    form.wa_same.addEventListener("change", syncWa); syncWa();
    form.addEventListener("submit", (e) => { e.preventDefault(); save(form); });
    start = state(form);
    setGuard({ dirty: () => state(form) !== start });
  }

  // same rules as the site (js/layout.js): store "name" for Telegram and a full link for VK
  const tgName = (v) => String(v || "").trim().replace(/^(https?:\/\/)?(www\.)?(t\.me|telegram\.me)\//i, "").replace(/^@/, "").replace(/[/?#].*$/, "");
  const vkUrl = (v) => { v = String(v || "").trim(); if (!v) return ""; if (/^https?:\/\//i.test(v)) return v; if (/^(m\.)?vk\.(com|ru)\//i.test(v)) return "https://" + v; return "https://vk.com/" + v.replace(/^@/, ""); };
  const digits = (s) => String(s || "").replace(/\D/g, "").replace(/^8(?=\d{10}$)/, "7");
  const num = (v) => (v === "" || v == null ? null : Math.max(0, Math.round(+v)));

  async function save(form) {
    const f = Object.fromEntries(new FormData(form));
    const phoneDigits = digits(f.phone);
    if (phoneDigits.length < 10) { toast("Проверьте телефон: он нужен для кнопок «Позвонить» на сайте", true); form.phone.focus(); return; }
    const next = {
      ...data,
      phone: f.phone.trim(),
      phoneRaw: phoneDigits ? "+" + phoneDigits : "",
      whatsapp: form.wa_same.checked ? phoneDigits : digits(f.whatsapp),
      telegram: tgName(f.telegram), vk: vkUrl(f.vk), city: f.city.trim(), address: f.address.trim(), hours: f.hours.trim(),
      promoBar: f.promoBar.split("\n").map((s) => s.trim()).filter(Boolean),
      firstOrderDiscount: num(f.discount) ?? 0,
      loyalty: { enabled: form.l_on.checked, refPercent: num(f.l_ref) ?? 0, refMax: num(f.l_max) ?? 0, maxPayPercent: Math.min(100, num(f.l_pay) ?? 0), expireDays: num(f.l_exp) ?? 0 },
      delivery: { ...(data.delivery || {}), courier: { ...((data.delivery || {}).courier || {}), price: num(f.courier_price) ?? 0, freeFrom: num(f.courier_free) } },
    };
    const { error } = await sb.from("settings").update({ data: next }).eq("id", 1);
    if (error) { toast("Не сохранилось. " + ru(error), true); return; }
    data = next;
    form.telegram.value = next.telegram; form.vk.value = next.vk;
    start = state(form);
    toast("Сохранено. На сайте обновится в течение пары минут");
  }

  return { show };
})();
