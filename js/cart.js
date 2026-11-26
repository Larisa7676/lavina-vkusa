// Корзина хранится в браузере покупателя (localStorage), сервер не нужен.
window.Cart = (() => {
  const KEY = "lv_cart_v1";
  let memory = [];

  function read() {
    try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return memory; }
  }
  function write(items) {
    memory = items;
    try { localStorage.setItem(KEY, JSON.stringify(items)); } catch {}
    window.dispatchEvent(new CustomEvent("cart:change", { detail: items }));
  }
  function set(id, qty) {
    const items = read().filter((i) => i.id !== id);
    if (qty > 0) items.push({ id, qty: Math.min(qty, 99) });
    write(items);
  }
  function qtyOf(id) {
    const row = read().find((i) => i.id === id);
    return row ? row.qty : 0;
  }

  return {
    items: read,
    qtyOf,
    set,
    add: (id, n = 1) => set(id, qtyOf(id) + n),
    remove: (id) => set(id, 0),
    clear: () => write([]),
    count: () => read().reduce((s, i) => s + i.qty, 0),
    lines: () => read()
      .map((i) => ({ ...i, product: window.PRODUCTS.find((p) => p.id === i.id) }))
      .filter((l) => l.product),
    subtotal() { return this.lines().reduce((s, l) => s + l.product.price * l.qty, 0); },
  };
})();

window.addEventListener("storage", (e) => {
  if (e.key === "lv_cart_v1") window.dispatchEvent(new CustomEvent("cart:change"));
});
