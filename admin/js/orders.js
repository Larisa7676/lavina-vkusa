// Orders tab: list with status filter, details, status change, private note, Telegram notifications.
window.AdmOrders = (() => {
  const { sb, app, esc, toast } = window.Adm;
  const BOT = window.SITE.bot || "lavinavkusabot";
  const ST = { new: "Новый", work: "В работе", done: "Выполнен", cancel: "Отменён" };
  const WAY = { courier: "Курьер", pickup: "Самовывоз", cdek: "СДЭК" };
  const LABELS = { recipient: "Получатель", city: "Город", address: "Адрес", date: "Дата", time: "Время", card: "Открытка", comment: "Комментарий" };
  const state = { items: [], filter: "active", chats: [], people: {}, balances: {} };   // people: Telegram buyers / inviters by id
  const LIMIT = 300;
  const rub = (n) => (n ?? 0).toLocaleString("ru-RU") + " ₽";
  const when = (iso) => new Date(iso).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

  async function load(quiet) {
    const [o, c, st] = await Promise.all([
      sb.from("orders").select("*").order("created_at", { ascending: false }).limit(LIMIT),
      sb.from("tg_admins").select("*").order("linked_at"),
      sb.from("settings").select("data").eq("id", 1),
    ]);
    state.disc = Math.round(Number(st.data && st.data[0] && st.data[0].data.firstOrderDiscount) || 0);
    if (o.error) { if (!quiet) toast("Не удалось загрузить заказы", true); return; }
    state.items = o.data;
    state.chats = c.data || [];
    // names of inviters and balances of Telegram buyers (for the loyalty lines in the cards)
    const ids = [...new Set(o.data.flatMap((x) => [x.referrer, x.tg_user && x.tg_user.id]).filter(Boolean))];
    if (ids.length) {
      const [cu, pt] = await Promise.all([
        sb.from("customers").select("tg_id, first_name, username").in("tg_id", ids),
        sb.from("points").select("tg_id, amount").in("tg_id", ids),
      ]);
      state.people = Object.fromEntries((cu.data || []).map((x) => [x.tg_id, x]));
      state.balances = {};
      (pt.data || []).forEach((x) => { state.balances[x.tg_id] = (state.balances[x.tg_id] || 0) + x.amount; });
    }
    window.AdmApp && window.AdmApp.badge(state.items.filter((x) => x.status === "new").length);
  }

  function card(o) {
    const c = o.customer || {};
    const extra = Object.entries(LABELS).filter(([k]) => c[k]).map(([k, l]) =>
      `<div><dt>${l}</dt><dd>${esc(k === "date" ? c[k].split("-").reverse().join(".") : c[k])}</dd></div>`).join("");
    const buyer = o.tg_user && o.tg_user.id;
    const tg = o.tg_user ? (o.tg_user.username
      ? `<a href="https://t.me/${esc(o.tg_user.username)}" target="_blank" rel="noopener">@${esc(o.tg_user.username)}</a>`
      : esc(o.tg_user.first_name || "покупатель")) : "";
    return `<details class="or or--${o.status}" data-id="${o.id}">
      <summary>
        <span class="or__top"><b>${esc(o.code)}</b><i class="or__st">${ST[o.status]}</i>${o.first_order ? `<i class="or__first">1-й заказ</i>` : ""}<small>${when(o.created_at)}</small></span>
        <span class="or__mid">${esc(c.name)} · ${rub(o.total)}${o.shipping === null ? " + СДЭК" : ""}</span>
        <span class="or__low">${WAY[o.delivery]} · ${o.source === "telegram" ? "Telegram" : "сайт"} · ${o.items.reduce((s, i) => s + i.qty, 0)} шт.</span>
      </summary>
      <div class="or__body">
        <ul class="or__items">${o.items.map((i) => `<li>${esc(i.name)} × ${i.qty}<b>${rub(i.sum)}</b></li>`).join("")}</ul>
        <dl class="or__dl">
          <div><dt>Телефон</dt><dd><a href="tel:${esc(c.phone)}">${esc(c.phone)}</a></dd></div>
          ${tg ? `<div><dt>Telegram</dt><dd>${tg}</dd></div>` : ""}
          <div><dt>Доставка</dt><dd>${o.shipping === null ? "по тарифу СДЭК" : o.shipping ? rub(o.shipping) : "бесплатно"}</dd></div>
          ${o.first_order ? `<div class="or__firstrow"><dt>Первый заказ</dt><dd>${state.disc ? `скидка ${state.disc}% ≈ ${rub(Math.round((o.subtotal - (o.points_used || 0)) * state.disc / 100))} – учесть при подтверждении` : "да"}</dd></div>` : ""}
          ${o.points_used ? `<div><dt>Баллами</dt><dd>−${rub(o.points_used)} (товары ${rub(o.subtotal)})</dd></div>` : ""}
          ${o.referrer ? `<div><dt>Пригласил</dt><dd>${esc(who(o.referrer))}${o.status === "done" ? " · баллы начислены" : " · получит баллы, когда заказ будет выполнен"}</dd></div>` : ""}
          ${buyer && state.people[buyer] ? `<div><dt>Баллы покупателя</dt><dd>${Math.max(0, state.balances[buyer] || 0)} <button type="button" class="link" data-points="${buyer}">Изменить</button></dd></div>` : ""}
          ${extra}
        </dl>
        <div class="picks or__set">${Object.entries(ST).map(([k, l]) =>
          `<label class="pick"><input type="radio" name="st-${o.id}" value="${k}" data-status ${o.status === k ? "checked" : ""}><span>${l}</span></label>`).join("")}</div>
        <label class="f"><span>Заметка (видна только в админке)</span><textarea data-note rows="2">${esc(o.note)}</textarea></label>
      </div>
    </details>`;
  }

  const who = (id) => { const p = state.people[id]; return p ? (p.username ? "@" + p.username : p.first_name || "покупатель") : "покупатель"; };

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

  // through the server: it also returns / credits points and tells the buyer and the inviter in Telegram
  async function setStatus(id, status) {
    const { data: { session } } = await sb.auth.getSession();
    let res;
    try {
      const r = await fetch(`${window.SITE.supabaseUrl}/functions/v1/status`, {
        method: "POST", body: JSON.stringify({ id, status }),
        headers: { "Content-Type": "application/json", apikey: window.SITE.supabaseKey, Authorization: `Bearer ${session && session.access_token}` },
      });
      res = await r.json();
    } catch (e) { res = { error: "Нет связи с сервером" }; }
    if (!res.ok) { toast(res.error || "Не сохранилось", true); render(); return; }
    state.items.find((o) => o.id === id).status = status;
    const extra = res.credited ? ` · пригласившему начислено ${res.credited} баллов` : res.refunded ? ` · покупателю вернули ${res.refunded} баллов` : res.revoked ? ` · начисление ${res.revoked} баллов отменено` : "";
    toast(`Статус: ${ST[status]}${extra}`);
    if (res.credited || res.refunded || res.revoked) await load(true);
    const open = app.querySelector(`.or[data-id="${id}"]`)?.open;
    window.AdmApp && window.AdmApp.badge(state.items.filter((x) => x.status === "new").length);
    render();
    if (open) app.querySelector(`.or[data-id="${id}"]`)?.setAttribute("open", "");
  }

  // manual fix of a buyer's balance: "+200" adds, "-200" removes
  async function adjust(tg) {
    const n = Math.round(Number(String(prompt(`Баллы ${who(tg)}: сейчас ${Math.max(0, state.balances[tg] || 0)}.\nСколько добавить? Чтобы списать, поставьте минус (например −200).`, "") || "").replace(/[−–]/g, "-").replace(/\s/g, "")));
    if (!n) return;
    const note = prompt("За что? (покупатель увидит это в истории баллов)", n > 0 ? "подарок от магазина" : "исправление") || "";
    const { error } = await sb.from("points").insert({ tg_id: tg, amount: n, kind: "manual", note });
    if (error) { toast("Не сохранилось: " + window.Adm.ru(error), true); return; }
    toast(`Готово: ${n > 0 ? "+" : ""}${n} баллов`);
    await load(true); render();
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
      const pb = e.target.closest("[data-points]");
      if (pb) adjust(+pb.dataset.points);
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
