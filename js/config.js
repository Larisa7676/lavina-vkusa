// Значения по умолчанию. Контакты, доставка и бегущая строка приходят из базы и правятся в админке (/admin/).
window.SITE = {
  brand: "Лавина вкуса",
  tagline: "Мастерская вкусных букетов",
  slogan: "Подарок, который удивляет",
  phone: "+7 988 338-99-76",
  phoneRaw: "+79883389976",
  whatsapp: "79883389976",
  telegram: "",
  vk: "",
  instagram: "",
  city: "",
  address: "",
  hours: "Ежедневно с 9:00 до 21:00",
  promoBar: [
    "Скидка 10% на первый заказ",
    "Доставка по городу в день заказа",
    "Отправляем СДЭК по всей России",
    "Собираем букеты к нужному часу",
  ],
  delivery: {
    courier: { title: "Курьер по городу", price: 300, freeFrom: 3000, time: "в день заказа или к нужному часу" },
    pickup: { title: "Самовывоз", price: 0, time: "в удобное время по договорённости" },
    cdek: { title: "СДЭК по России", price: null, time: "2–7 дней, стоимость по тарифу СДЭК" },
  },
  firstOrderDiscount: 10,
  orderChannel: "telegram",
  bot: "lavinavkusabot",
  // База Supabase (публичный ключ: он только читает то, что видно на сайте, менять данные может лишь админ)
  supabaseUrl: "https://raaketkzqprillozoxeb.supabase.co",
  supabaseKey: "sb_publishable_0xz59SWWXz9uR6RU-RdreA_1kZl5Pij",
};
