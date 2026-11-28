// Saves the visible catalog (products, categories, occasions, settings) to data/catalog.json.
// The site uses this file when the database is unreachable. Run: node supabase/tools/snapshot.js
// (GitHub Actions runs it every day, which also keeps the free Supabase project from going to sleep.)
const fs = require("fs");
const path = require("path");

const cfg = fs.readFileSync(path.join(__dirname, "../../js/config.js"), "utf8");
const URL = cfg.match(/supabaseUrl:\s*"([^"]+)"/)[1];
const KEY = cfg.match(/supabaseKey:\s*"([^"]+)"/)[1];

async function get(p) {
  const r = await fetch(`${URL}/rest/v1/${p}`, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } });
  if (!r.ok) throw new Error(`${p}: ${r.status} ${await r.text()}`);
  return r.json();
}

(async () => {
  const [products, categories, occasions, settings] = await Promise.all([
    get("products?select=*&order=sort.asc,created_at.asc"),
    get("categories?select=id,name,short,tint&order=sort.asc"),
    get("occasions?select=id,name&order=sort.asc"),
    get("settings?select=data&id=eq.1"),
  ]);
  if (!products.length) throw new Error("no products – keeping the old snapshot");
  const data = {
    products: products.map(({ created_at, updated_at, is_visible, sort, ...p }) => p),
    categories: categories.map((c) => ({ ...c, short: c.short || c.name })),
    occasions,
    settings: (settings[0] && settings[0].data) || {},
  };
  const out = path.join(__dirname, "../../data/catalog.json");
  const json = JSON.stringify(data, null, 1) + "\n";
  const old = fs.existsSync(out) ? fs.readFileSync(out, "utf8") : "";
  if (old === json) return console.log("snapshot unchanged");
  fs.writeFileSync(out, json);
  console.log(`snapshot saved: ${products.length} products`);
})().catch((e) => { console.error(e.message); process.exit(1); });
