// Admin core: Supabase client, login / password screens, shared helpers.
window.Adm = (() => {
  const S = window.SITE;
  // invite / password-reset links arrive with #...type=invite|recovery – then we ask for a new password
  const needsPassword = /type=(invite|recovery)/.test(location.hash);
  const sb = window.supabase.createClient(S.supabaseUrl, S.supabaseKey, {
    auth: { persistSession: true, detectSessionInUrl: true, flowType: "implicit" },
  });
  const app = document.getElementById("app");

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  let toastTimer;
  function toast(text, bad) {
    const t = document.querySelector("[data-toast]");
    t.textContent = text;
    t.classList.toggle("toast--bad", !!bad);
    t.hidden = false;
    requestAnimationFrame(() => t.classList.add("is-on"));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.classList.remove("is-on"); setTimeout(() => (t.hidden = true), 250); }, 2600);
  }

  // Cyrillic -> latin slug for product links
  const MAP = { а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya" };
  const slugify = (s) => String(s).toLowerCase().split("").map((c) => MAP[c] ?? c).join("")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48) || "tovar";

  // Shrinks a photo to max 1600 px and converts to WebP (JPEG where WebP encoding is missing, e.g. old Safari)
  async function shrink(file, max = 1600) {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    const blob = (t, q) => new Promise((r) => c.toBlob(r, t, q));
    let b = await blob("image/webp", 0.85);
    if (!b || b.type !== "image/webp") b = await blob("image/jpeg", 0.86);
    return b;
  }

  async function uploadPhoto(file, folder) {
    const b = await shrink(file);
    const ext = b.type === "image/webp" ? "webp" : "jpg";
    const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
    const { error } = await sb.storage.from("products").upload(path, b, { contentType: b.type, cacheControl: "31536000" });
    if (error) throw error;
    return sb.storage.from("products").getPublicUrl(path).data.publicUrl;
  }

  async function removePhotos(urls) {
    const marker = "/object/public/products/";
    const paths = urls.filter((u) => u.includes(marker)).map((u) => decodeURIComponent(u.split(marker)[1]));
    if (paths.length) await sb.storage.from("products").remove(paths);
  }

  // ---------- unsaved changes ----------
  // The open screen (product editor, settings) registers a guard: { dirty(), leave() }.
  // Anything that navigates away calls canLeave() first.
  let guard = null;
  const setGuard = (g) => { guard = g; };
  async function canLeave() {
    if (!guard) return true;
    if (guard.dirty() && !confirm("Есть несохранённые изменения. Уйти без сохранения?")) return false;
    const g = guard; guard = null;
    if (g.leave) await g.leave();
    return true;
  }
  window.addEventListener("beforeunload", (e) => { if (guard && guard.dirty()) { e.preventDefault(); e.returnValue = ""; } });

  // Supabase answers in English – translate what a person can actually run into
  function ru(error) {
    const m = String((error && error.message) || error || "");
    if (/security purposes|seconds/i.test(m)) return "Слишком часто. Подождите минуту и попробуйте снова.";
    if (/rate limit|too many|over_email_send_rate_limit/i.test(m)) return "Слишком много попыток. Подождите час и попробуйте снова.";
    if (/at least \d+ characters|weak|short/i.test(m)) return "Пароль слишком простой: нужно не меньше 8 символов.";
    if (/different from the old/i.test(m)) return "Новый пароль должен отличаться от старого.";
    if (/invalid login|invalid credentials/i.test(m)) return "Неверная почта или пароль.";
    if (/not confirmed/i.test(m)) return "Почта ещё не подтверждена: откройте ссылку из письма.";
    if (/fetch|network|load failed/i.test(m)) return "Нет связи с сервером. Проверьте интернет и попробуйте ещё раз.";
    if (/session|jwt|expired|missing/i.test(m)) return "Сеанс устарел. Выйдите и войдите заново.";
    return "Не получилось: " + m;
  }

  // ---------- auth screens ----------
  function loginScreen(msg) {
    app.innerHTML = `
      <form class="adm-login" data-login>
        <h1>Вход в админку</h1>
        <p>«Лавина вкуса» – товары, цены, фото и настройки сайта.</p>
        <label class="f"><span>Почта</span><input type="email" name="email" autocomplete="username" required></label>
        <label class="f"><span>Пароль</span><input type="password" name="password" autocomplete="current-password" required></label>
        <p class="adm-err" ${msg ? "" : "hidden"}>${esc(msg)}</p>
        <button class="btn btn--primary btn--block" type="submit">Войти</button>
        <button class="link" type="button" data-forgot>Забыли пароль?</button>
      </form>`;
    const form = app.querySelector("[data-login]");
    const err = form.querySelector(".adm-err");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = form.querySelector("[type=submit]");
      btn.disabled = true;
      const { error } = await sb.auth.signInWithPassword({ email: form.email.value.trim(), password: form.password.value });
      btn.disabled = false;
      if (error) { err.hidden = false; err.textContent = ru(error); }
    });
    form.querySelector("[data-forgot]").addEventListener("click", async () => {
      const email = form.email.value.trim();
      if (!email) { err.hidden = false; err.textContent = "Впишите почту, и я пришлю ссылку для нового пароля"; return; }
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
      err.hidden = false;
      err.textContent = error ? ru(error) : "Если такая почта есть, на неё пришла ссылка (проверьте и «Спам»). Откройте её на этом устройстве.";
    });
  }

  // onCancel is given when the screen is opened from Settings (then there is a way back)
  function passwordScreen(onDone, onCancel) {
    app.innerHTML = `
      <form class="adm-login" data-pass>
        <h1>Придумайте пароль</h1>
        <p>Он понадобится для входа в админку. Не меньше 8 символов.</p>
        <label class="f"><span>Новый пароль</span><input type="password" name="p1" autocomplete="new-password" minlength="8" required></label>
        <label class="f"><span>Ещё раз</span><input type="password" name="p2" autocomplete="new-password" minlength="8" required></label>
        <p class="adm-err" hidden></p>
        <button class="btn btn--primary btn--block" type="submit">Сохранить пароль</button>
        ${onCancel ? `<button class="link" type="button" data-cancel>Отмена</button>` : ""}
      </form>`;
    const form = app.querySelector("[data-pass]");
    const err = form.querySelector(".adm-err");
    if (onCancel) form.querySelector("[data-cancel]").addEventListener("click", onCancel);
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (form.p1.value.length < 8) { err.hidden = false; err.textContent = "Нужно не меньше 8 символов"; return; }
      if (form.p1.value !== form.p2.value) { err.hidden = false; err.textContent = "Пароли не совпадают"; return; }
      const btn = form.querySelector("[type=submit]");
      btn.disabled = true;
      const { error } = await sb.auth.updateUser({ password: form.p1.value });
      btn.disabled = false;
      if (error) { err.hidden = false; err.textContent = ru(error); return; }
      history.replaceState(null, "", location.pathname);
      toast("Пароль сохранён");
      onDone();
    });
  }

  return { sb, app, needsPassword, esc, toast, ru, slugify, uploadPhoto, removePhotos, loginScreen, passwordScreen, setGuard, canLeave };
})();
