// Opening splash: an orange and a lime slice crash into each other, juice splashes like an avalanche,
// the slices lock into the logo and the name fades in. Drawn on a canvas, no libraries.
// Shown once per browser session (every launch in the Telegram mini app), skipped on cart / account,
// for search robots and when coming back from the bot login. A tap skips it. Reduced motion: logo only.
(() => {
  const page = document.body.dataset.page || "";
  const ua = navigator.userAgent;
  let seen = false;
  try { seen = !!sessionStorage.getItem("lv_splash"); sessionStorage.setItem("lv_splash", "1"); } catch (e) { /* private mode */ }
  if (seen || page === "cart" || page === "account" || /[?&]login=/.test(location.search) ||
      navigator.webdriver || /bot|crawl|spider|slurp|yandex|lighthouse|headless/i.test(ua)) return;

  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const W = innerWidth, H = innerHeight, DPR = Math.min(2, devicePixelRatio || 1);
  if (W < 200 || H < 300) return;                      // window not laid out yet (background tab, webview starting): skip
  const S = Math.min(W * 0.62, H * 0.34, 280);          // logo size, px
  const f = S / 190;                                    // everything was tuned at a 190 px logo
  const K = S / 775, RB = 300 * K, EC = [W / 2, H * 0.38];

  const box = document.createElement("div");
  box.setAttribute("aria-hidden", "true");
  box.style.cssText = "position:fixed;inset:0;z-index:9999;background:#FFF8EC;transition:opacity .35s ease;touch-action:none";
  box.innerHTML = `<canvas style="position:absolute;left:0;top:0;width:${W}px;height:${H}px"></canvas>
    <div style="position:absolute;left:0;right:0;top:${EC[1] + S * 0.62}px;text-align:center;opacity:0;font:800 ${Math.round(S * 0.165)}px Montserrat,sans-serif;color:#4B2416;letter-spacing:.01em;white-space:nowrap">ЛАВИНА ВКУСА</div>
    <div style="position:absolute;left:0;right:0;top:${EC[1] + S * 0.62 + S * 0.24}px;text-align:center;opacity:0;font:400 ${Math.round(S * 0.13)}px 'Marck Script',cursive;color:#D06A04">мастерская вкусных букетов</div>`;
  document.body.prepend(box);
  const root = document.documentElement, overflow = root.style.overflow;
  root.style.overflow = "hidden";
  const [cv, title, tag] = box.children;
  cv.width = W * DPR; cv.height = H * DPR;
  const ctx = cv.getContext("2d");

  // ---- drawing the slices exactly like the logo (brand/emblem.py) ----
  const OR = { peel: ["#FFB347", "#F07A12", "#C9500A"], pith: "#FFF4DC", flesh: ["#FFD36B", "#FFA62B", "#F98510"], light: "#FFF0C2", dark: "#E56A06", zest: "#B94604", side: "#F39A3A" };
  const LI = { peel: ["#B5DC52", "#79B52A", "#3F7D14"], pith: "#F7FBE3", flesh: ["#F1F9B4", "#CDE873", "#A3CF3C"], light: "#FBFFE6", dark: "#86B82A", zest: "#2F6A0E", side: "#5E9A1E" };
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const rad = (d) => (d * Math.PI) / 180, pol = (r, a) => [r * Math.cos(rad(a)), r * Math.sin(rad(a))];
  const half = (g, r, dy = 0) => { g.beginPath(); g.moveTo(r, dy); g.arc(0, dy, r, 0, Math.PI); g.closePath(); };
  function wedge(g, ro, pa, pb, m) {
    const ep = (phi, s) => { const u = [Math.cos(rad(phi)), Math.sin(rad(phi))], n = [-u[1] * s, u[0] * s], t = Math.sqrt(ro * ro - m * m); return [t * u[0] + m * n[0], t * u[1] + m * n[1]]; };
    const ap = pol(m / Math.sin(rad((pb - pa) / 2)), (pa + pb) / 2), a1 = ep(pa, 1), b1 = ep(pb, -1);
    g.beginPath(); g.moveTo(ap[0], ap[1]); g.lineTo(a1[0], a1[1]); g.arc(0, 0, ro, Math.atan2(a1[1], a1[0]), Math.atan2(b1[1], b1[0])); g.closePath();
  }
  function sprite(fr, R) {
    const p = Math.ceil(R * 0.12), c = document.createElement("canvas");
    c.width = 2 * R + 2 * p; c.height = R + 2 * p;
    const g = c.getContext("2d"); g.translate(R + p, p);
    g.fillStyle = fr.side; half(g, R, R * 0.04); g.fill();
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, R);
    gr.addColorStop(0.86, fr.peel[0]); gr.addColorStop(0.94, fr.peel[1]); gr.addColorStop(1, fr.peel[2]);
    g.fillStyle = gr; half(g, R); g.fill();
    for (let i = 0; i < 220; i++) {
      const q = pol(R * (0.905 + rnd() * 0.085), 2 + rnd() * 176), zest = rnd() < 0.6;
      g.globalAlpha = zest ? 0.28 : 0.22; g.fillStyle = zest ? fr.zest : "#fff";
      g.beginPath(); g.arc(q[0], q[1], R * (0.004 + rnd() * 0.005), 0, 7); g.fill();
    }
    g.globalAlpha = 1; g.fillStyle = fr.pith; half(g, R * 0.895); g.fill();
    const fl = g.createRadialGradient(0, 0, 0, 0, 0, R);
    fl.addColorStop(0.1, fr.flesh[0]); fl.addColorStop(0.5, fr.flesh[1]); fl.addColorStop(0.84, fr.flesh[2]);
    const mem = R * 0.02, rr = R * 0.035, st = 36;
    for (let i = 0; i < 5; i++) {
      const pa = i * st, pb = pa + st;
      wedge(g, R * 0.835 - rr, pa, pb, mem + rr);
      g.fillStyle = fl; g.strokeStyle = fl; g.lineWidth = rr * 2; g.lineJoin = "round"; g.fill(); g.stroke();
      g.save(); wedge(g, R * 0.835 - rr * 0.25, pa, pb, mem + rr * 0.25); g.clip();
      for (let k = 0; k < 70; k++) {
        const rd = R * (0.18 + 0.66 * Math.sqrt(rnd())), an = pa + 2 + rnd() * (st - 4), q = pol(rd, an);
        const rx = R * (0.025 + (0.03 * rd) / R) * (0.7 + rnd() * 0.5), lt = rnd() < 0.62;
        g.globalAlpha = lt ? 0.35 + rnd() * 0.3 : 0.18 + rnd() * 0.15; g.fillStyle = lt ? fr.light : fr.dark;
        g.beginPath(); g.ellipse(q[0], q[1], rx, rx * 0.32, rad(an), 0, 7); g.fill();
      }
      g.restore();
      g.globalAlpha = 0.5; g.strokeStyle = "#fff"; g.lineWidth = R * 0.02; g.lineCap = "round";
      g.beginPath(); g.arc(0, 0, R * 0.75, rad(pa + st * 0.22), rad(pa + st * 0.62)); g.stroke(); g.globalAlpha = 1;
    }
    g.globalAlpha = 0.45; g.strokeStyle = "#fff"; g.lineWidth = R * 0.012;
    g.beginPath(); g.arc(0, 0, R * 0.975, rad(25), rad(80)); g.stroke(); g.globalAlpha = 1;
    return { c, R, p };
  }
  const SR = Math.ceil(RB * DPR), SO = sprite(OR, SR), SL = sprite(LI, SR);
  function drawHalf(s, x, y, r, a) {
    const k = r / s.R;
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    ctx.drawImage(s.c, -(s.R + s.p) * k, -s.p * k, s.c.width * k, s.c.height * k); ctx.restore();
  }
  function leaf(bx, by, ang, L, Wd, sc) {
    ctx.save(); ctx.translate(bx, by); ctx.rotate(rad(ang)); ctx.scale(sc, sc);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(L * 0.22, -Wd, L * 0.72, -Wd * 0.95, L, 0); ctx.bezierCurveTo(L * 0.74, Wd * 0.8, L * 0.25, Wd * 0.9, 0, 0); ctx.closePath();
    const lg = ctx.createLinearGradient(0, -Wd, 0, Wd);
    lg.addColorStop(0, "#8FD13A"); lg.addColorStop(0.55, "#4E9E25"); lg.addColorStop(1, "#2C6E17");
    ctx.fillStyle = lg; ctx.fill(); ctx.clip();
    ctx.strokeStyle = "#D9F08F"; ctx.lineWidth = Wd * 0.07; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(L * 0.5, -Wd * 0.08, L * 0.96, 0); ctx.stroke();
    ctx.restore();
  }
  const emb = (x, y) => [EC[0] + (x - 499.5) * K, EC[1] + (y - 517.5) * K];
  const CO = emb(454.69, 535.1), CL = emb(545.31, 504.9), STEM = emb(674.6, 363.3);

  // ---- motion: the two halves fly in, collide, spring back into the logo; juice droplets ----
  const TI = calm ? 0 : 0.62, nrm = [0.6157, 0.788], cut = [0.788, -0.6157];
  const JO = ["#FFB347", "#FFA62B", "#F98510", "#FFD36B", "#FFC15A"], JL = ["#CDE873", "#A3CF3C", "#B5DC52", "#E4F59A", "#93C83A"];
  const clamp = (t) => Math.max(0, Math.min(1, t)), eob = (t) => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2);
  const off = (T) => (T < TI ? 190 * f * (1 - Math.pow(T / TI, 3)) : -9 * f * Math.exp(-7 * (T - TI)) * Math.cos(26 * (T - TI)));
  const spin = (T) => (T < TI ? Math.pow(1 - T / TI, 2) * 2.2 : 0);
  const sq = (T) => (T < TI ? 1 : 1 - 0.12 * Math.exp(-9 * (T - TI)) * Math.cos(30 * (T - TI)));
  let D = [], shake = 0, burst = calm, simT = 0;
  const drop = (x, y, vx, vy, orange, r) => { const p = orange ? JO : JL; D.push({ x, y, vx: vx * f, vy: vy * f, r: (r || 1.4 + Math.pow(rnd(), 2.2) * 6.5) * Math.pow(f, 0.7), c: p[Math.floor(rnd() * p.length)], life: 1.1 + rnd() * 1.1, age: 0 }); };
  function splash() {
    for (let i = 0; i < 280; i++) {
      const s = rnd() * 2 - 1, side = rnd() < 0.5 ? 1 : -1, along = (rnd() * 2 - 1) * 900, perp = side * (250 + rnd() * 650), up = -(350 + rnd() * 950);
      drop(EC[0] + cut[0] * s * RB * 1.05 + nrm[0] * side * 4, EC[1] + cut[1] * s * RB * 1.05 + nrm[1] * side * 4,
        cut[0] * along + nrm[0] * perp + (rnd() - 0.5) * 300, cut[1] * along + nrm[1] * perp + up, side < 0);
    }
    for (let i = 0; i < 14; i++) { const a = rnd() * 7, v = 500 + rnd() * 700; drop(EC[0], EC[1], Math.cos(a) * v, Math.sin(a) * v - 600, rnd() < 0.5, 6 + rnd() * 5); }
  }
  function step(dt, T) {
    if (T >= TI && !burst) { burst = true; shake = 1; splash(); try { navigator.vibrate && navigator.vibrate(25); } catch (e) {} }
    if (T < TI && rnd() < 0.6) {
      const k = off(T);
      drop(CO[0] - nrm[0] * k, CO[1] - nrm[1] * k, (rnd() - 0.5) * 80, (rnd() - 0.5) * 80, true, 1 + rnd() * 2);
      drop(CL[0] + nrm[0] * k, CL[1] + nrm[1] * k, (rnd() - 0.5) * 80, (rnd() - 0.5) * 80, false, 1 + rnd() * 2);
    }
    if (!calm && T > TI && T < TI + 0.18 && rnd() < 0.9) for (let i = 0; i < 4; i++) {
      const s = rnd() * 2 - 1; drop(EC[0] + cut[0] * s * RB, EC[1] + cut[1] * s * RB, (rnd() - 0.5) * 500, -(200 + rnd() * 600), rnd() < 0.5);
    }
    for (const d of D) { d.vy += 1700 * f * dt; const dr = 1 - 0.5 * dt; d.vx *= dr; d.vy *= dr; d.x += d.vx * dt; d.y += d.vy * dt; d.age += dt; }
    D = D.filter((d) => d.age < d.life && d.y < H + 40);
  }
  function paintDrop(d) {
    const st = Math.min(3.2, 1 + Math.hypot(d.vx, d.vy) / (650 * f)), al = clamp((d.life - d.age) / 0.35) * 0.9;
    ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(Math.atan2(d.vy, d.vx)); ctx.globalAlpha = al; ctx.fillStyle = d.c;
    ctx.beginPath(); ctx.ellipse(0, 0, d.r * st, d.r, 0, 0, 7); ctx.fill();
    if (d.r > 2.2) { ctx.globalAlpha = al * 0.7; ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(d.r * st * 0.25, -d.r * 0.35, d.r * 0.3, 0, 7); ctx.fill(); }
    ctx.restore();
  }
  function slice(s, c, side, a0, T) {
    const k = off(T), n = Math.atan2(nrm[1], nrm[0]);
    ctx.save(); ctx.translate(c[0] + nrm[0] * side * k, c[1] + nrm[1] * side * k);
    ctx.rotate(n); ctx.scale(sq(T), 1 / sq(T)); ctx.rotate(-n);
    drawHalf(s, 0, 0, RB, rad(a0) + side * spin(T)); ctx.restore();
  }
  function render(T) {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.clearRect(0, 0, W, H);
    if (shake > 0) { ctx.translate((rnd() - 0.5) * 16 * f * shake, (rnd() - 0.5) * 16 * f * shake); shake *= 0.85; if (shake < 0.02) shake = 0; }
    ctx.globalAlpha = calm ? clamp(T / 0.4) : 1;
    for (const d of D) if (d.y > EC[1]) paintDrop(d);
    slice(SL, CL, 1, -38, T);
    const lk = calm ? 1 : eob(clamp((T - TI - 0.25) / 0.4));
    if (lk > 0) {
      ctx.save(); ctx.strokeStyle = "#6B4A1E"; ctx.lineWidth = 9 * K; ctx.lineCap = "round"; ctx.globalAlpha = clamp(lk);
      ctx.beginPath(); ctx.moveTo(STEM[0] - 6 * K, STEM[1] + 10 * K); ctx.quadraticCurveTo(STEM[0] - 2 * K, STEM[1] - 12 * K, STEM[0] + 12 * K, STEM[1] - 24 * K); ctx.stroke(); ctx.restore();
      leaf(STEM[0] + 8 * K, STEM[1] - 18 * K, -118, 126 * K, 45 * K, lk); leaf(STEM[0] + 10 * K, STEM[1] - 20 * K, -48, 168 * K, 57 * K, lk);
    }
    slice(SO, CO, -1, 142, T);
    for (const d of D) if (d.y <= EC[1]) paintDrop(d);
  }

  // ---- timeline and exit ----
  const textAt = calm ? 0.2 : 1.45, endAt = calm ? 1.4 : 3.2;          // the name stays on screen ~1.3 s
  title.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, delay: textAt * 1000, easing: "ease-out", fill: "forwards" });
  tag.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, delay: (textAt + 0.25) * 1000, easing: "ease-out", fill: "forwards" });
  let t0 = 0, raf = 0, gone = false;
  function close() {
    if (gone) return; gone = true;
    box.style.opacity = "0";
    setTimeout(() => { cancelAnimationFrame(raf); box.remove(); root.style.overflow = overflow; }, 380);
  }
  // leave once the show is over and the catalog has loaded (at most 2 s more); driven by the animation clock
  let dataOk = false, hooked = false;
  function frame(now) {
    if (!t0) t0 = now;
    const T = (now - t0) / 1000;
    if (!hooked && window.DATA_READY) { hooked = true; window.DATA_READY.then(() => { dataOk = true; }, () => { dataOk = true; }); }
    try {
      while (simT < T) { step(1 / 120, simT); simT += 1 / 120; }
      render(T);
    } catch (e) { close(); return; }                   // never leave a broken splash over the site
    if (T > endAt && (dataOk || T > endAt + 2)) close();
    if (!gone) raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  box.addEventListener("pointerdown", close);
  setTimeout(close, (endAt + 4) * 1000);          // safety net if animation frames never run
})();
