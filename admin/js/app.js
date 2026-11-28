// Admin entry: decides between login, "set a password" and the panel itself.
(() => {
  const { sb, app, esc, loginScreen, passwordScreen, canLeave, setGuard } = window.Adm;
  const tabs = document.querySelector("[data-tabs]");
  const out = document.querySelector("[data-logout]");
  let started = false;

  document.querySelectorAll("[data-icon]").forEach((el) => { el.innerHTML = window.ICONS[el.dataset.icon] || ""; });

  let current = "orders";
  function tab(name) {
    current = name;
    tabs.querySelectorAll("button").forEach((b) => b.classList.toggle("is-active", b.dataset.tab === name));
    ({ orders: window.AdmOrders, products: window.AdmList, settings: window.AdmSettings })[name].show();
  }
  tabs.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-tab]");
    if (!b || !(await canLeave())) return;
    if (history.state && history.state.ed) history.replaceState(null, "");
    tab(b.dataset.tab);
  });
  out.addEventListener("click", async () => { if (await canLeave()) sb.auth.signOut(); });

  // phone "back" inside the product editor: back to the list (asks first if something is unsaved)
  window.addEventListener("popstate", async () => {
    if (!started) return;
    if (await canLeave()) tab(current);
    else history.pushState({ ed: 1 }, "");
  });

  const badgeEl = document.querySelector("[data-badge]");
  window.AdmApp = { badge: (n) => { badgeEl.hidden = !n; badgeEl.textContent = n; } };

  async function start(session) {
    if (started) return;
    started = true;
    out.hidden = false;
    const { data } = await sb.from("admins").select("user_id").eq("user_id", session.user.id);
    if (!data || !data.length) {
      app.innerHTML = `<div class="adm-login"><h1>Нет доступа</h1>
        <p>Почта ${esc(session.user.email)} не добавлена в админы. Напишите Валерию.</p></div>`;
      return;
    }
    tabs.hidden = false;
    tab("orders");
  }

  function stop(msg) {
    started = false;
    tabs.hidden = true;
    out.hidden = true;
    loginScreen(msg);
  }

  // Invite / reset links fire several auth events in a row (SIGNED_IN, then INITIAL_SESSION...).
  // While the "set a password" screen is open, ignore them all, or the panel would replace it.
  let pwMode = false;
  sb.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_OUT") { pwMode = false; setGuard(null); stop(); return; }
    if (event === "PASSWORD_RECOVERY" || (session && window.Adm.needsPassword)) {
      window.Adm.needsPassword = false;
      if (!pwMode) { pwMode = true; passwordScreen(() => { pwMode = false; start(session); }); }
      return;
    }
    if (pwMode) return;
    else if (session && (event === "SIGNED_IN" || event === "INITIAL_SESSION")) setTimeout(() => start(session), 0);
    else if (event === "INITIAL_SESSION" && !session) stop();
  });
})();
