// Products tab: search, category filter, visibility switch, open editor.
window.AdmList = (() => {
  const { sb, app, esc, toast } = window.Adm;
  const state = { items: [], q: "", cat: "" };
  const BADGE = { hit: "Хит", new: "Новинка", sale: "Акция" };

  async function load() {
    const { data, error } = await sb.from("products").select("*").order("sort").order("created_at");
    if (error) { toast("Не удалось загрузить товары", true); return; }
    state.items = data;
  }

  const price = (n) => (n ?? 0).toLocaleString("ru-RU") + " ₽";

  function row(p) {
    const cat = window.findCategory(p.cat);
    const img = p.images[0]
      ? `<img src="${esc(p.images[0])}" alt="" loading="lazy">`
      : `<span class="pl-row__ph">${window.ICONS.box || ""}</span>`;
    return `<li class="pl-row ${p.is_visible ? "" : "is-hidden"}">
      <button class="pl-row__main" type="button" data-edit="${esc(p.id)}">
        ${img}
        <span class="pl-row__txt"><b>${esc(p.name)}</b>
          <small>${esc(cat ? cat.short : p.cat)} · ${price(p.price)}${p.old_price ? ` <s>${price(p.old_price)}</s>` : ""}</small>
          <span class="pl-row__badges">${p.badges.map((b) => `<i class="b-${b}">${BADGE[b] || b}</i>`).join("")}${p.is_visible ? "" : "<i>Скрыт</i>"}</span>
        </span>
      </button>
      <label class="sw pl-row__sw" title="Показывать на сайте"><input type="checkbox" data-vis="${esc(p.id)}" ${p.is_visible ? "checked" : ""}></label>
    </li>`;
  }

  function render() {
    const q = state.q.toLowerCase();
    const items = state.items.filter((p) => (!state.cat || p.cat === state.cat) && (!q || p.name.toLowerCase().includes(q)));
    const cats = [{ id: "", short: "Все" }, ...window.CATEGORIES];
    app.innerHTML = `
      <div class="pl-head">
        <h1>Товары <small>${state.items.length}</small></h1>
        <button class="btn btn--primary btn--sm" type="button" data-new>+ Добавить</button>
      </div>
      <label class="f pl-search"><input type="search" placeholder="Поиск по названию" value="${esc(state.q)}" data-q></label>
      <div class="picks pl-cats">${cats.map((c) => `<label class="pick"><input type="radio" name="cat" value="${c.id}" ${state.cat === c.id ? "checked" : ""}><span>${esc(c.short)}</span></label>`).join("")}</div>
      ${items.length ? `<ul class="pl">${items.map(row).join("")}</ul>` : `<p class="adm-loading">Ничего не найдено</p>`}`;
  }

  function bind() {
    app.addEventListener("input", (e) => {
      if (e.target.matches("[data-q]")) {
        state.q = e.target.value;
        const pos = e.target.selectionStart;
        render();
        const inp = app.querySelector("[data-q]"); inp.focus(); inp.setSelectionRange(pos, pos);
      }
    });
    app.addEventListener("change", async (e) => {
      if (e.target.name === "cat" && app.querySelector(".pl")) { state.cat = e.target.value; render(); return; }
      const id = e.target.dataset.vis;
      if (!id) return;
      const on = e.target.checked;
      const { error } = await sb.from("products").update({ is_visible: on }).eq("id", id);
      if (error) { toast("Не сохранилось, попробуйте ещё раз", true); e.target.checked = !on; return; }
      state.items.find((p) => p.id === id).is_visible = on;
      toast(on ? "Товар снова на сайте" : "Товар скрыт с сайта");
      render();
    });
    app.addEventListener("click", (e) => {
      if (!app.querySelector(".pl-head")) return;
      const ed = e.target.closest("[data-edit]");
      if (ed) window.AdmEditor.open(state.items.find((p) => p.id === ed.dataset.edit));
      if (e.target.closest("[data-new]")) window.AdmEditor.open(null);
    });
  }

  let bound = false;
  async function show() {
    if (!bound) { bind(); bound = true; }
    app.innerHTML = `<p class="adm-loading">Загружаю товары…</p>`;
    await load();
    render();
  }

  return { show, state, minSort: () => Math.min(0, ...state.items.map((p) => p.sort)) };
})();
