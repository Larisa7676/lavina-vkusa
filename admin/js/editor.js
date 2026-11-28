// Product editor: all fields, photos from the phone camera / gallery, save and delete.
window.AdmEditor = (() => {
  const { sb, app, esc, toast, ru, slugify, uploadPhoto, removePhotos, setGuard, canLeave } = window.Adm;
  const BADGES = [["hit", "Хит"], ["new", "Новинка"], ["sale", "Акция"]];
  let cur, photos, uploaded;          // product being edited, its photo URLs, photos uploaded in this session

  const picks = (name, list, on) => list.map(([v, t]) =>
    `<label class="pick"><input type="checkbox" name="${name}" value="${esc(v)}" ${on.includes(v) ? "checked" : ""}><span>${esc(t)}</span></label>`).join("");

  function photosHtml() {
    return photos.map((u, i) => `
      <figure class="ph-item">
        <img src="${esc(u)}" alt="">
        ${i === 0 ? `<figcaption>Главное</figcaption>` : `<button type="button" class="ph-main" data-main="${i}">Сделать главным</button>`}
        <button type="button" class="ph-del" data-del="${i}" aria-label="Удалить фото">✕</button>
      </figure>`).join("") + `
      <label class="ph-add"><input type="file" accept="image/*" multiple data-file hidden><span>+ Фото</span></label>`;
  }

  function open(p) {
    cur = p;
    photos = p ? [...p.images] : [];
    uploaded = [];
    const v = p || { name: "", cat: window.CATEGORIES[0].id, short: "", description: "", price: "", old_price: null,
      badges: [], occasions: [], weight: "", size: "", inside: [], is_visible: true };
    app.innerHTML = `
      <form class="ed" data-ed novalidate>
        <button type="button" class="ed-back" data-back>← Все товары</button>
        <h1>${p ? "Редактировать товар" : "Новый товар"}</h1>

        <section class="f-group"><h2>Фото</h2>
          <div class="ph-grid" data-photos>${photosHtml()}</div>
          <p class="f"><small>Первое фото – на карточке в каталоге, второе показывается при нажатии «Заглянуть внутрь».</small></p>
        </section>

        <section class="f-group"><h2>Основное</h2>
          <label class="f"><span>Название *</span><input name="name" value="${esc(v.name)}" required placeholder="Букет «Цитрусовый взрыв»"></label>
          <label class="f"><span>Категория</span><select name="cat">${window.CATEGORIES.map((c) =>
            `<option value="${c.id}" ${c.id === v.cat ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select></label>
          <label class="f"><span>Коротко (под названием)</span><input name="short" value="${esc(v.short)}" placeholder="Апельсины, лаймы, клубника и мята"></label>
          <label class="f"><span>Подробное описание</span><textarea name="description" placeholder="Необязательно">${esc(v.description)}</textarea></label>
        </section>

        <section class="f-group"><h2>Цена</h2>
          <div class="f-row">
            <label class="f"><span>Цена, ₽ *</span><input name="price" type="number" inputmode="numeric" min="0" value="${esc(v.price)}" required></label>
            <label class="f"><span>Старая цена, ₽</span><input name="old_price" type="number" inputmode="numeric" min="0" value="${esc(v.old_price ?? "")}" placeholder="для акции"></label>
          </div>
          <div class="f"><span>Метки</span><div class="picks">${picks("badges", BADGES, v.badges)}</div></div>
        </section>

        <section class="f-group"><h2>Подробности</h2>
          <div class="f-row">
            <label class="f"><span>Вес</span><input name="weight" value="${esc(v.weight)}" placeholder="≈ 2,5 кг"></label>
            <label class="f"><span>Размер</span><input name="size" value="${esc(v.size)}" placeholder="45 × 35 см"></label>
          </div>
          <label class="f"><span>Что внутри</span><textarea name="inside" placeholder="Каждый пункт с новой строки">${esc(v.inside.join("\n"))}</textarea></label>
          <div class="f"><span>Поводы</span><div class="picks">${picks("occasions", window.OCCASIONS.map((o) => [o.id, o.name]), v.occasions)}</div></div>
        </section>

        <section class="f-group">
          <label class="sw">Показывать на сайте<input type="checkbox" name="is_visible" ${v.is_visible ? "checked" : ""}></label>
        </section>

        <p class="adm-err" data-err hidden></p>
        <div class="adm-bar">
          ${p ? `<button type="button" class="btn btn--danger" data-remove>Удалить</button>` : ""}
          <button type="submit" class="btn btn--primary">Сохранить</button>
        </div>
      </form>`;
    window.scrollTo(0, 0);
    const form = app.querySelector("[data-ed]");
    bind(form);

    // remember the starting state: leaving with changes asks first; photos uploaded but not saved get deleted
    const state = () => JSON.stringify([[...new FormData(form)], photos]);
    const start = state();
    setGuard({ dirty: () => state() !== start, leave: async () => { await removePhotos(uploaded); uploaded = []; } });
    // the phone's own "back" button returns to the list instead of leaving the admin (see popstate in app.js)
    if (!(history.state && history.state.ed)) history.pushState({ ed: 1 }, "");
  }

  // after save / delete: nothing is unsaved any more and the "back" step is not needed
  function done() {
    setGuard(null);
    if (history.state && history.state.ed) history.replaceState(null, "");
    window.AdmList.show();
  }

  function bind(form) {
    const box = form.querySelector("[data-photos]");
    const redraw = () => { box.innerHTML = photosHtml(); };

    box.addEventListener("change", async (e) => {
      if (!e.target.matches("[data-file]")) return;
      const files = [...e.target.files];
      const label = box.querySelector(".ph-add span");
      for (const [i, f] of files.entries()) {
        label.textContent = `Загрузка ${i + 1}/${files.length}…`;
        try {
          const url = await uploadPhoto(f, cur ? cur.id : "new");
          photos.push(url); uploaded.push(url);
        } catch (err) { toast("Фото не загрузилось: " + err.message, true); }
      }
      redraw();
    });
    box.addEventListener("click", (e) => {
      const d = e.target.closest("[data-del]"), m = e.target.closest("[data-main]");
      if (d) { photos.splice(+d.dataset.del, 1); redraw(); }
      if (m) { const [x] = photos.splice(+m.dataset.main, 1); photos.unshift(x); redraw(); }
    });

    form.querySelector("[data-back]").addEventListener("click", async () => {
      if (!(await canLeave())) return;
      if (history.state && history.state.ed) history.replaceState(null, "");
      window.AdmList.show();
    });

    const rm = form.querySelector("[data-remove]");
    if (rm) rm.addEventListener("click", async () => {
      if (!confirm(`Удалить «${cur.name}» навсегда? Если товар просто закончился, лучше выключить «Показывать на сайте».`)) return;
      const { error } = await sb.from("products").delete().eq("id", cur.id);
      if (error) { toast("Не удалось удалить: " + ru(error), true); return; }
      await removePhotos([...cur.images, ...uploaded]);
      toast("Товар удалён");
      done();
    });

    form.addEventListener("submit", (e) => { e.preventDefault(); save(form); });
  }

  async function save(form) {
    const err = form.querySelector("[data-err]");
    const fd = new FormData(form);
    const name = fd.get("name").trim(), price = fd.get("price");
    if (!name || price === "") { err.hidden = false; err.textContent = "Заполните название и цену"; return; }
    const row = {
      name, cat: fd.get("cat"), short: fd.get("short").trim(), description: fd.get("description").trim(),
      price: Math.round(+price), old_price: fd.get("old_price") ? Math.round(+fd.get("old_price")) : null,
      badges: fd.getAll("badges"), occasions: fd.getAll("occasions"),
      weight: fd.get("weight").trim(), size: fd.get("size").trim(),
      inside: fd.get("inside").split("\n").map((s) => s.trim()).filter(Boolean),
      images: photos, is_visible: form.is_visible.checked,
    };
    const btn = form.querySelector("[type=submit]");
    btn.disabled = true; btn.textContent = "Сохраняю…";
    let error;
    if (cur) {
      ({ error } = await sb.from("products").update(row).eq("id", cur.id));
      if (!error) await removePhotos(cur.images.filter((u) => !photos.includes(u)));
    } else {
      const base = slugify(name);
      const taken = new Set(window.AdmList.state.items.map((p) => p.id));
      let id = base, n = 2;
      while (taken.has(id)) id = `${base}-${n++}`;
      ({ error } = await sb.from("products").insert({ ...row, id, sort: window.AdmList.minSort() - 1 }));
    }
    btn.disabled = false; btn.textContent = "Сохранить";
    if (error) { err.hidden = false; err.textContent = "Не сохранилось. " + ru(error); return; }
    await removePhotos(uploaded.filter((u) => !photos.includes(u)));
    uploaded = [];
    toast("Сохранено. На сайте появится в течение пары минут");
    done();
  }

  return { open };
})();
