// Orders tab: list with status filter, details, status change, private note, Telegram notifications.
window.AdmOrders = (() => {
  const { sb, app, esc, toast } = window.Adm;
  const BOT = window.SITE.bot || "lavinavkusabot";
  const ST = { new: "Новый", work: "В работе", done: "Выполнен", cancel: "Отменён" };
  const WAY = { courier: "Курьер", pickup: "Самовывоз", cdek: "СДЭК" };
  const LABELS = { recipient: "Получатель", city: "Город", address: "Адрес", date: "Дата", time: "Время", card: "Открытка", comment: "Комментарий" };
  const state = { items: [], filter: "active", chats: [] };
  const LIMIT = 300;
  const rub = (n) => (n ?? 0).toLocaleString("ru-RU") + " ₽";
  const when = (iso) => new Date(iso).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

  async function load(quiet) {
    const [o, c] = await Promise.all([
      sb.from("orders").select("*").order("created_at", { ascending: false }).limit(LIMIT),
      sb.from("tg_admins").select("*").order("linked_at"),
    ]);
    if (o.error) { if (!quiet) toast("Не удалось загрузить заказы", true); return; }
    state.items = o.data;
    state.chats = c.data || [];
    window.AdmApp && window.AdmApp.badge(state.items.filter((x) => x.status === "new").length);
  }

  function card(o) {
    const c = o.customer || {};
    const extra = Object.entries(LABELS).filter(([k]) => c[k]).map(([k, l]) =>
      `<div><dt>${l}</dt><dd>${esc(k === "date" ? c[k].split("-").reverse().join(".") : c[k])}</dd></div>`).join("");
    const tg = o.tg_user ? (o.tg_user.username
      ? `<a href="https://t.me/${esc(o.tg_user.username)}" target="_blank" rel="noopener">@${esc(o.tg_user.username)}</a>`
      : esc(o.tg_user.first_name || "покупатель")) : "";
    return `<details class="or or--${o.status}" data-id="${o.id}">
      <summary>
        <span class="or__top"><b>${esc(o.code)}</b><i class="or__st">${ST[o.status]}</i><small>${when(o.created_at)}</small></span>
        <span class="or__mid">${esc(c.name)} · ${rub(o.total)}${o.shipping === null ? " + СДЭК" : ""}</span>
        <span class="or__low">${WAY[o.delivery]} · ${o.source === "telegram" ? "Telegram" : "сайт"} · ${o.items.reduce((s, i) => s + i.qty, 0)} шт.</span>
      </summary>
      <div class="or__body">
        <ul class="or__items">${o.items.map((i) => `<li>${esc(i.name)} × ${i.qty}<b>${rub(i.sum)}</b></li>`).join("")}</ul>
        <dl class="or__dl">
          <div><dt>Телефон</dt><dd><a href="tel:${esc(c.phone)}">${esc(c.phone)}</a></dd></div>
          ${tg ? `<div><dt>Telegram</dt><dd>${tg}</dd></div>` : ""}
          <div><dt>Доставка</dt><dd>${o.shipping === null ? "по тарифу СДЭК" : o.shipping ? rub(o.shipping) : "бесплатно"}</dd></div>
          ${extra}
        </dl>
        <div class="picks or__set">${Object.entries(ST).map(([k, l]) =>
          `<label class="pick"><input type="radio" name="st-${o.id}" value="${k}" data-status ${o.status === k ? "checked" : ""}><span>${l}</span></label>`).join("")}</div>
        <label class="f"><span>Заметка (видна только в админке)</span><textarea data-note rows="2">${esc(o.note)}</textarea></label>
      </div>
    </details>`;
  }

  function tgBlock() {
    const list = state.chats.map((c) => `<li>${esc(c.name || "Чат " + c.chat_id)}<button type="button" class="link" data-unlink="${c.chat_id}">Отключить</button></li>`).join("");
    if (!list) return `<section class="f-group or-tg or-tg--warn"><h2>Уведомления не подключены</h2>
      <p>Сейчас о новых заказах никто не узнает, пока не откроет эту страницу. Нажмите кнопку и в Telegram нажмите «Запустить» – заказы будут приходить туда сразу.</p>
      <button type="button" class="btn btn--primary btn--sm" data-link>Подключить Telegram</button></section>`;
    return `<section class="f-group or-tg"><h2>Уведомления в Telegram</h2><ul>${list}</ul>
      <button type="button" class="btn btn--ghost btn--sm" data-link>+ Подключить ещё один</button></section>`;
  }

  function render() {
    const f = state.filter;
    const items = state.items.filter((o) => f === "all" || (f === "active" ? ["new", "work"].includes(o.status) : o.status === f));
    const n = (k) => state.items.filter((o) => (k === "active" ? ["new", "work"].includes(o.status) : o.status === k)).length;
    const chips = [["active", `Текущие ${n("active")}`], ["done", "Выполненные"], ["cancel", "Отменённые"], ["all", "Все"]];
    app.innerHTML = `<div class="ords">
      <div class="pl-head"><h1>Заказы</h1><button class="btn btn--ghost btn--sm" type="button" data-reload>Обновить</button></div>
      ${state.chats.length ? "" : tgBlock()}
      <div class="picks pl-cats">${chips.map(([k, l]) => `<label class="pick"><input type="radio" name="of" value="${k}" ${f === k ? "checked" : ""}><span>${l}</span></label>`).join("")}</div>
      ${items.length ? items.map(card).join("") : `<p class="adm-loading">Здесь пока пусто</p>`}
      ${state.chats.length ? tgBlock() : ""}
      ${state.items.length >= LIMIT ? `<p class="muted">Показаны последние ${LIMIT} заказов.</p>` : ""}</div>`;
  }

  async function setStatus(id, status) {
    const { error } = await sb.from("orders").update({ status }).eq("id", id);
    if (error) { toast("Не сохранилось", true); return; }
    state.items.find((o) => o.id === id).status = status;
    toast(`Статус: ${ST[status]}`);
    const open = app.querySelector(`.or[data-id="${id}"]`)?.open;
    window.AdmApp && window.AdmApp.badge(state.items.filter((x) => x.status === "new").length);
    render();
    if (open) app.querySelector(`.or[data-id="${id}"]`)?.setAttribute("open", "");
  }

  async function link() {
    const code = [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, "0")).join("");
    const { error } = await sb.from("tg_link_codes").insert({ code });
    if (error) { toast("Не получилось, попробуйте ещё раз", true); return; }
    location.href = `https://t.me/${BOT}?start=link_${code}`;
  }

  function bind() {
    app.addEventListener("change", (e) => {
      if (!app.querySelector(".ords")) return;
      if (e.target.name === "of") { state.filter = e.target.value; render(); return; }
      if (e.target.matches("[data-status]")) setStatus(+e.target.closest(".or").dataset.id, e.target.value);
      if (e.target.matches("[data-note]")) {
        const id = +e.target.closest(".or").dataset.id, note = e.target.value.trim();
        sb.from("orders").update({ note }).eq("id", id).then(({ error }) => {
          if (error) return toast("Заметка не сохранилась", true);
          state.items.find((o) => o.id === id).note = note; toast("Заметка сохранена");
        });
      }
    });
    app.addEventListener("click", async (e) => {
      if (!app.querySelector(".ords")) return;
      if (e.target.closest("[data-reload]")) show();
      if (e.target.closest("[data-link]")) link();
      const un = e.target.closest("[data-unlink]");
      if (un && confirm("Больше не присылать заказы в этот чат?")) {
        await sb.from("tg_admins").delete().eq("chat_id", un.dataset.unlink);
        state.chats = state.chats.filter((c) => String(c.chat_id) !== un.dataset.unlink);
        render();
      }
    });
  }

  // keep the list fresh without pressing "Обновить": every 30 s while the admin is open on screen
  const onScreen = () => !!app.querySelector(".ords");
  async function poll() {
    if (document.hidden) return;
    if (!onScreen()) {                       // another tab is open: only refresh the badge
      const { count } = await sb.from("orders").select("id", { count: "exact", head: true }).eq("status", "new");
      if (count != null) window.AdmApp && window.AdmApp.badge(count);
      return;
    }
    const before = new Set(state.items.map((o) => o.id));
    const sig = () => state.items.map((o) => o.id + o.status + o.note).join();
    const old = sig();
    await load(true);
    const fresh = state.items.filter((o) => !before.has(o.id));
    if (fresh.length) { toast(fresh.length === 1 ? `Новый заказ ${fresh[0].code}` : `Новых заказов: ${fresh.length}`); try { navigator.vibrate && navigator.vibrate(200); } catch (e) {} }
    // don't redraw under the fingers: skip while a note is being typed
    if (sig() === old || app.querySelector("[data-note]:focus")) return;
    const open = [...app.querySelectorAll(".or[open]")].map((d) => d.dataset.id), y = window.scrollY;
    render();
    open.forEach((id) => app.querySelector(`.or[data-id="${id}"]`)?.setAttribute("open", ""));
    window.scrollTo(0, y);
  }

  let bound = false;
  async function show() {
    if (!bound) {
      bind(); bound = true;
      setInterval(() => poll().catch(() => {}), 30000);
      document.addEventListener("visibilitychange", () => { if (!document.hidden) poll().catch(() => {}); });
    }
    app.innerHTML = `<p class="adm-loading">Загружаю заказы…</p>`;
    await load();
    render();
  }
  return { show, load };
})();
