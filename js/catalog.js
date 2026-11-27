window.whenData(() => {
  const S = window.SITE, esc = window.Card.esc;
  const FLAGS = [["hit", "Хиты"], ["new", "Новинки"], ["sale", "Акции"]];
  const params = new URLSearchParams(location.search);
  const state = {
    cat: params.get("cat") || "",
    occasion: params.get("occasion") || "",
    filter: params.get("filter") || "",
    sort: params.get("sort") || "popular",
  };

  const el = (id) => document.getElementById(id);
  const list = el("list");
  window.Card.bind(list);

  el("occasion").insertAdjacentHTML("beforeend", window.OCCASIONS.map((o) => `<option value="${o.id}">${esc(o.name)}</option>`).join(""));
  el("custom-link").href = `https://wa.me/${S.whatsapp}?text=${encodeURIComponent("Здравствуйте! Хочу заказать подарок под свой повод: ")}`;

  function renderControls() {
    const cats = [{ id: "", short: "Все" }, ...window.CATEGORIES];
    el("cats").innerHTML = cats.map((c) =>
      `<button class="chip ${state.cat === c.id ? "is-active" : ""}" type="button" role="tab" aria-selected="${state.cat === c.id}" data-cat="${c.id}">${esc(c.short)}</button>`).join("");
    el("flags").innerHTML = FLAGS.map(([id, label]) =>
      `<button class="chip ${state.filter === id ? "is-active" : ""}" type="button" aria-pressed="${state.filter === id}" data-flag="${id}">${label}</button>`).join("");
    el("occasion").value = state.occasion;
    el("sort").value = state.sort;
  }

  function pick() {
    let items = window.PRODUCTS.filter((p) =>
      (!state.cat || p.cat === state.cat) &&
      (!state.occasion || p.occasions.includes(state.occasion)) &&
      (!state.filter || (p.badges || []).includes(state.filter)));
    if (state.sort === "cheap") items = [...items].sort((a, b) => a.price - b.price);
    if (state.sort === "expensive") items = [...items].sort((a, b) => b.price - a.price);
    if (state.sort === "popular") items = [...items].sort((a, b) => score(b) - score(a));
    return items;
  }
  const score = (p) => ((p.badges || []).includes("hit") ? 2 : 0) + ((p.badges || []).includes("new") ? 1 : 0);

  function title() {
    const cat = state.cat && window.findCategory(state.cat);
    const occ = state.occasion && window.OCCASIONS.find((o) => o.id === state.occasion);
    const flag = state.filter && FLAGS.find((f) => f[0] === state.filter);
    let t = cat ? cat.name : flag ? flag[1] : "Каталог";
    if (occ) t += ` · ${occ.name}`;
    return t;
  }

  function render() {
    renderControls();
    const items = pick();
    window.Card.render(list, items);
    el("empty").hidden = items.length > 0;
    el("count").textContent = items.length ? `${items.length} ${plural(items.length)}` : "";
    const t = title();
    el("title").textContent = t;
    el("crumb").textContent = t;
    document.title = `${t} | ${S.brand}`;
    const q = new URLSearchParams();
    Object.entries(state).forEach(([k, v]) => { if (v && !(k === "sort" && v === "popular")) q.set(k, v); });
    history.replaceState(null, "", q.toString() ? `?${q}` : location.pathname);
  }

  document.querySelector(".filters").addEventListener("click", (e) => {
    const c = e.target.closest("[data-cat]");
    if (c) { state.cat = c.dataset.cat; render(); return; }
    const f = e.target.closest("[data-flag]");
    if (f) { state.filter = state.filter === f.dataset.flag ? "" : f.dataset.flag; render(); }
  });
  el("occasion").addEventListener("change", (e) => { state.occasion = e.target.value; render(); });
  el("sort").addEventListener("change", (e) => { state.sort = e.target.value; render(); });
  el("reset").addEventListener("click", () => { Object.assign(state, { cat: "", occasion: "", filter: "", sort: "popular" }); render(); });

  function plural(n) {
    const m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return "товар";
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return "товара";
    return "товаров";
  }

  render();
  const active = document.querySelector("#cats .is-active");
  if (active) active.scrollIntoView({ block: "nearest", inline: "center" });
});
