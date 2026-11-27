// Builds supabase/migrations/..._seed.sql from js/config.js, js/products.js and tools/example-products.js.
const fs = require("fs");
const vm = require("vm");
const ctx = { window: {} };
vm.createContext(ctx);
for (const f of ["js/config.js", "js/products.js", "supabase/tools/example-products.js"]) vm.runInContext(fs.readFileSync(f, "utf8"), ctx);
const { SITE, CATEGORIES, OCCASIONS, PRODUCTS } = ctx.window;

const q = (v) => (v === null || v === undefined ? "null" : `'${String(v).replace(/'/g, "''")}'`);
const arr = (a) => `array[${(a || []).map(q).join(",")}]::text[]`;
const out = ["-- Seed: categories, occasions, settings and 15 EXAMPLE products (replace with real ones in the admin)."];

CATEGORIES.forEach((c, i) => out.push(
  `insert into public.categories (id, name, short, tint, sort) values (${q(c.id)}, ${q(c.name)}, ${q(c.short)}, ${q(c.tint)}, ${i}) on conflict (id) do nothing;`));
OCCASIONS.forEach((o, i) => out.push(
  `insert into public.occasions (id, name, sort) values (${q(o.id)}, ${q(o.name)}, ${i}) on conflict (id) do nothing;`));

const { brand, tagline, slogan, orderChannel, ...editable } = SITE;
out.push(`insert into public.settings (id, data) values (1, ${q(JSON.stringify(editable))}::jsonb) on conflict (id) do nothing;`);

PRODUCTS.forEach((p, i) => out.push(
  `insert into public.products (id, cat, name, short, price, old_price, badges, occasions, weight, size, inside, images, sort) values (` +
  [q(p.id), q(p.cat), q(p.name), q(p.short), p.price, p.oldPrice ?? "null", arr(p.badges), arr(p.occasions),
   q(p.weight || ""), q(p.size || ""), arr(p.inside), arr(p.images), i].join(", ") + `) on conflict (id) do nothing;`));

fs.writeFileSync("supabase/migrations/20261127000002_seed.sql", out.join("\n") + "\n");
console.log("seed:", CATEGORIES.length, "categories,", OCCASIONS.length, "occasions,", PRODUCTS.length, "products");
