// ПРИМЕРЫ товаров. Заменить на реальный ассортимент мамы: названия, цены, состав, фото.
// images: ["img/products/xxx-1.webp", "img/products/xxx-2.webp"] – первое фото на карточке, второе показывается «внутри».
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

window.PRODUCTS = [
  { id: "citrus-boom", cat: "bouquets", name: "Букет «Цитрусовый взрыв»", short: "Апельсины, лаймы, клубника и мята",
    price: 3900, badges: ["hit"], occasions: ["birthday", "colleagues", "justbecause"], weight: "≈ 2,5 кг", size: "45 × 35 см",
    inside: ["Апельсины", "Лаймы", "Клубника", "Виноград", "Свежая мята", "Крафт-упаковка с лентой"] },
  { id: "strawberry-love", cat: "bouquets", name: "Букет «Клубника в шоколаде»", short: "21 ягода в бельгийском шоколаде",
    price: 4500, badges: ["hit"], occasions: ["love", "march8", "birthday"], weight: "≈ 1,2 кг", size: "40 × 30 см",
    inside: ["21 клубника", "Бельгийский шоколад", "Декор из кокосовой стружки", "Фетровая упаковка"] },
  { id: "tropic", cat: "bouquets", name: "Букет «Тропики»", short: "Ананас, манго, маракуйя и физалис",
    price: 5900, oldPrice: 6900, badges: ["sale"], occasions: ["birthday", "love"], weight: "≈ 3 кг", size: "55 × 40 см",
    inside: ["Ананас", "Манго", "Маракуйя", "Физалис", "Голубика", "Эвкалипт"] },
  { id: "mini-joy", cat: "bouquets", name: "Мини-букет «Радость»", short: "Компактный букет для приятного повода",
    price: 1900, badges: ["new"], occasions: ["kids", "colleagues", "justbecause"], weight: "≈ 0,8 кг", size: "30 × 20 см",
    inside: ["Мандарины", "Клубника", "Виноград", "Маршмеллоу"] },

  { id: "east", cat: "dried-bouquets", name: "Букет «Восточный»", short: "Финики, курага, инжир и миндаль",
    price: 3200, badges: ["hit"], occasions: ["colleagues", "birthday"], weight: "≈ 900 г", size: "40 × 30 см",
    inside: ["Финики", "Курага", "Инжир", "Миндаль", "Грецкий орех", "Сушёный апельсин"] },
  { id: "for-him", cat: "dried-bouquets", name: "Букет «Для него»", short: "Орехи, вяленое мясо и сухофрукты",
    price: 4200, badges: ["new"], occasions: ["love", "birthday", "colleagues"], weight: "≈ 1,1 кг", size: "45 × 30 см",
    inside: ["Кешью", "Фундук", "Вяленое мясо", "Чернослив", "Пекан", "Шишки и хлопок для декора"] },
  { id: "golden", cat: "dried-bouquets", name: "Букет «Золотая осень»", short: "Сушёные цитрусы, яблоки и орехи",
    price: 2700, oldPrice: 3100, badges: ["sale"], occasions: ["colleagues", "justbecause"], weight: "≈ 700 г", size: "35 × 25 см",
    inside: ["Чипсы из апельсина", "Яблочные чипсы", "Курага", "Миндаль", "Корица"] },

  { id: "pastila-12", cat: "sets", name: "Набор «12 вкусов пастилы»", short: "Ассорти в подарочной коробке",
    price: 1900, badges: ["hit"], occasions: ["birthday", "colleagues", "kids"], weight: "600 г", size: "Коробка 25 × 25 см",
    inside: ["Яблоко", "Груша", "Слива", "Вишня", "Клубника", "Смородина", "Абрикос", "Айва", "Банан", "Манго", "Черника", "Клюква"] },
  { id: "health-box", cat: "sets", name: "Набор «Здоровье»", short: "Пастила, сухофрукты и орехи без сахара",
    price: 2600, badges: ["new"], occasions: ["colleagues", "justbecause"], weight: "900 г", size: "Коробка 30 × 20 см",
    inside: ["Пастила 6 видов", "Курага", "Чернослив", "Миндаль", "Кешью", "Открытка с пожеланием"] },
  { id: "kids-box", cat: "sets", name: "Набор «Сладкое детство»", short: "Фруктовые конфеты и пастила для детей",
    price: 1500, oldPrice: 1800, badges: ["sale"], occasions: ["kids"], weight: "500 г", size: "Коробка 20 × 20 см",
    inside: ["Фруктовые конфеты", "Пастила-рулетики", "Яблочные чипсы", "Мармелад без сахара"] },

  { id: "apple", cat: "pastila", name: "Пастила яблочная", short: "Без сахара, 100% антоновка",
    price: 290, badges: ["hit"], occasions: ["justbecause"], weight: "100 г", inside: ["Яблоко антоновка"] },
  { id: "berry-mix", cat: "pastila", name: "Пастила «Ягодное ассорти»", short: "Вишня, смородина, клюква",
    price: 350, badges: [], occasions: ["justbecause"], weight: "100 г", inside: ["Яблоко", "Вишня", "Смородина", "Клюква"] },
  { id: "rolls", cat: "pastila", name: "Пастила-рулетики", short: "Ассорти из 8 вкусов",
    price: 590, badges: ["new"], occasions: ["kids", "justbecause"], weight: "200 г", inside: ["8 видов фруктовых рулетиков"] },

  { id: "apricot", cat: "dried", name: "Курага отборная", short: "Крупная, без обработки",
    price: 450, badges: [], occasions: ["justbecause"], weight: "300 г", inside: ["Курага"] },
  { id: "nut-mix", cat: "dried", name: "Ореховый микс", short: "Миндаль, кешью, фундук, пекан",
    price: 790, badges: ["hit"], occasions: ["justbecause", "colleagues"], weight: "300 г", inside: ["Миндаль", "Кешью", "Фундук", "Пекан"] },
];

window.findProduct = (id) => window.PRODUCTS.find((p) => p.id === id);
window.findCategory = (id) => window.CATEGORIES.find((c) => c.id === id);
window.formatPrice = (n) => n.toLocaleString("ru-RU") + " ₽";
