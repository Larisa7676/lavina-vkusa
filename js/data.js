// Loads products, categories, occasions and settings from Supabase.
// Fresh cache (< 10 min) is used at once and refreshed in the background;
// otherwise the page waits for the database (up to 4 s), then falls back to the browser cache,
// then to data/catalog.json (a daily snapshot kept in the site itself), and only then to nothing.
// window.DATA_SOURCE tells pages where the data came from: "db" | "cache" (fresh) | "stale" | "snapshot" | "none".
(() => {
  const S = window.SITE;
  // invite link ...?ref=<code>: remember it until the first order is sent
  try {
    const ref = new URLSearchParams(location.search).get("ref");
    if (ref && /^[a-z0-9]{4,16}$/i.test(ref)) localStorage.setItem("lv_ref", ref.toLowerCase());
  } catch (e) { /* private mode */ }
  const KEY = "lv_data_v1";
  const FRESH_MS = 10 * 60 * 1000;
  const TIMEOUT_MS = 4000;

  const readCache = () => {
    try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; }
  };

  const mapProduct = (r) => ({
    id: r.id, cat: r.cat, name: r.name, short: r.short, description: r.description,
    price: r.price, oldPrice: r.old_price ?? undefined, badges: r.badges || [], occasions: r.occasions || [],
    weight: r.weight, size: r.size, inside: r.inside || [], images: r.images || [],
  });

  async function fetchAll() {
    const get = (path) => fetch(`${S.supabaseUrl}/rest/v1/${path}`, {
      headers: { apikey: S.supabaseKey, Authorization: `Bearer ${S.supabaseKey}` },
    }).then((r) => { if (!r.ok) throw new Error(`${path}: ${r.status}`); return r.json(); });
    const [products, categories, occasions, settings] = await Promise.all([
      get("products?select=*&order=sort.asc,created_at.asc"),
      get("categories?select=*&order=sort.asc"),
      get("occasions?select=*&order=sort.asc"),
      get("settings?select=data&id=eq.1"),
    ]);
    const data = {
      at: Date.now(),
      products: products.map(mapProduct),
      categories: categories.map(({ id, name, short, tint }) => ({ id, name, short: short || name, tint })),
      occasions: occasions.map(({ id, name }) => ({ id, name })),
      settings: (settings[0] && settings[0].data) || {},
    };
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* private mode */ }
    return data;
  }

  function apply(data) {
    if (!data) return;
    window.PRODUCTS = data.products;
    if (data.categories.length) window.CATEGORIES = data.categories;
    if (data.occasions.length) window.OCCASIONS = data.occasions;
    Object.assign(S, data.settings);
  }

  const timeout = (ms) => new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), ms));
  const source = (s) => { window.DATA_SOURCE = s; };

  async function snapshot() {
    const r = await Promise.race([fetch("data/catalog.json", { cache: "no-cache" }), timeout(4000)]);
    if (!r.ok) throw new Error("snapshot " + r.status);
    const d = await r.json();
    return { ...d, products: d.products.map(mapProduct) };
  }
  const cache = readCache();
  let ready;

  if (!S.supabaseUrl) {
    source("none");
    ready = Promise.resolve();
  } else if (cache && Date.now() - cache.at < FRESH_MS) {
    apply(cache); source("cache");
    fetchAll().catch(() => {});                 // refresh for the next page view
    ready = Promise.resolve();
  } else {
    ready = Promise.race([fetchAll(), timeout(TIMEOUT_MS)])
      .then((d) => { apply(d); source("db"); })
      .catch(async (e) => {
        console.warn("Данные из базы не загрузились:", e.message);
        if (cache) { apply(cache); source("stale"); return; }
        try { apply(await snapshot()); source("snapshot"); }
        catch (e2) { console.warn("Резервный каталог не загрузился:", e2.message); source("none"); }
      });
  }

  window.DATA_READY = ready;
  window.whenData = (fn) => ready.then(fn).catch((e) => console.error(e));
})();
