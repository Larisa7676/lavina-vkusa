// Запасные категории и поводы (если база недоступна). Актуальные данные – в Supabase, правятся в админке.
window.CATEGORIES = [
  { id: "bouquets", name: "Фруктовые букеты", short: "Фруктовые букеты", tint: "orange" },
  { id: "dried-bouquets", name: "Букеты из сухофруктов", short: "Из сухофруктов", tint: "gold" },
  { id: "sets", name: "Подарочные наборы", short: "Наборы", tint: "lime" },
  { id: "pastila", name: "Натуральная пастила", short: "Пастила", tint: "berry" },
  { id: "dried", name: "Сухофрукты и орехи", short: "Сухофрукты", tint: "nut" },
];

window.OCCASIONS = [
  { id: "birthday", name: "День рождения" },
  { id: "love", name: "Любимым" },
  { id: "march8", name: "8 Марта" },
  { id: "kids", name: "Детям" },
  { id: "colleagues", name: "Коллегам" },
  { id: "justbecause", name: "Просто так" },
];

// Товары приходят из базы (js/data.js). Здесь пусто, чтобы примеры не попадали на сайт.
window.PRODUCTS = [];

window.findProduct = (id) => window.PRODUCTS.find((p) => p.id === id);
window.findCategory = (id) => window.CATEGORIES.find((c) => c.id === id);
window.formatPrice = (n) => n.toLocaleString("ru-RU") + " ₽";
