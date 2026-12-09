/* ATMOSPHERE — living starfield and orbital sector transitions (scan effects removed).
   Self-contained: never touches the Three.js black-hole scene. All motion is transform/opacity,
   pauses when the tab is hidden, and is reduced to static art under prefers-reduced-motion. */
(() => {
'use strict';
const RM = matchMedia('(prefers-reduced-motion: reduce)');
const COARSE = matchMedia('(pointer: coarse)').matches || innerWidth < 720;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* ── 1. Living starfield ───────────────────────────────────────────────── */
const cv = document.createElement('canvas');
cv.id = 'starfield'; cv.setAttribute('aria-hidden', 'true');
document.body.insertBefore(cv, document.body.firstChild);
const ctx = cv.getContext('2d');
let W = 0, H = 0, dpr = 1, stars = [], shooters = [];
const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
let scrollY0 = scrollY, vel = 0, boost = 0, running = false, last = 0, nextShoot = 0;
const LAYERS = [ // depth: parallax px, size, alpha, share of stars, drift
  { par: 6,  r: .6, a: .38, share: .55, drift: .004 },
  { par: 14, r: .9, a: .55, share: .33, drift: .009 },
  { par: 30, r: 1.3, a: .8, share: .12, drift: .016 }
];
const TINTS = ['233,238,233', '233,238,233', '181,243,107', '170,205,255'];
function build() {
  dpr = Math.min(devicePixelRatio || 1, COARSE ? 1.5 : 2);
  W = innerWidth; H = innerHeight;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const total = Math.round(clamp(W * H / (COARSE ? 11000 : 8500), 60, COARSE ? 110 : 230));
  stars = [];
  LAYERS.forEach((L, li) => {
    const n = Math.round(total * L.share);
    for (let i = 0; i < n; i++) stars.push({
      l: li, x: Math.random() * W, y: Math.random() * H,
      r: L.r * (.7 + Math.random() * .6), ph: Math.random() * 6.283, sp: .4 + Math.random() * 1.2,
      t: TINTS[(Math.random() * TINTS.length) | 0], tw: Math.random() < .55
    });
  });
}
function spawnShooter() {
  const fromLeft = Math.random() < .5, ang = (fromLeft ? 1 : -1) * (.25 + Math.random() * .35) + (fromLeft ? 0 : Math.PI);
  shooters.push({ x: fromLeft ? Math.random() * W * .5 : W - Math.random() * W * .5, y: Math.random() * H * .45,
    vx: Math.cos(ang) * (720 + Math.random() * 380), vy: Math.sin(ang) * (720 + Math.random() * 380), life: 0, max: .9 + Math.random() * .5, len: 90 + Math.random() * 90 });
}

/* Gravity well. The black hole's screen position is derived from the same lerps and camera as the
   Three.js scene (read-only mirror: nothing in that scene is touched), so the field follows it as it travels. */
const bh = { x: -9999, y: -9999, R: 0 };
let pCur = 0;
const lerpN = (a, b, k) => a + (b - a) * k;
function updBH(dt, t, snap) {
  const max = Math.max(1, document.documentElement.scrollHeight - innerHeight), tgt = clamp(scrollY / max, 0, 1);
  pCur = snap ? tgt : pCur + (tgt - pCur) * (1 - Math.pow(.955, dt * 60));
  const p = pCur, m = innerWidth < 700;
  const cx = Math.sin(p * Math.PI * 1.4) * .42, cy = m ? 4.0 : 3.15, cz = m ? 20.2 : 16.4;
  const bx = lerpN(3.1, -2.6, p), by = lerpN(.15, -.85, p) + (snap ? 0 : Math.sin(t * .18) * .08), sc = lerpN(.82, .68, p);
  const cl = Math.hypot(cx, cy, cz), fx = -cx / cl, fy = -cy / cl, fz = -cz / cl;
  let rx = -fz, rz = fx; const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;           // right = f × up
  const ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy;                                  // up = r × f
  const dx = bx - cx, dy = by - cy, dz = -cz, zc = dx * fx + dy * fy + dz * fz;
  const th = Math.tan(21 * Math.PI / 180), xc = dx * rx + dz * rz, yc = dx * ux + dy * uy + dz * uz;
  bh.x = (xc / (zc * th * (W / H)) + 1) / 2 * W; bh.y = (1 - yc / (zc * th)) / 2 * H;
  bh.R = 1.12 * sc / (zc * th) * H / 2;
}
const wr = { x: 0, y: 0, a: 1, st: 0, tx: 0, ty: 0 };   // reusable result
function warp(px, py) {
  wr.x = px; wr.y = py; wr.a = 1; wr.st = 0;
  const R = bh.R, dx = px - bh.x, dy = py - bh.y, d = Math.hypot(dx, dy);
  if (R < 1 || d > R * 9) return wr;
  const u = d / R, pull = Math.min(R * .9 / Math.pow(u, 1.5), d - R * 1.05);                // pulled toward the hole
  if (pull > 0) { wr.x = px - dx / d * pull; wr.y = py - dy / d * pull; }
  const u2 = Math.hypot(wr.x - bh.x, wr.y - bh.y) / R;
  wr.a = u2 < 1.7 ? clamp((u2 - 1.05) / .65, 0, 1) : 1;                                        // dim into the shadow
  if (u < 3.4) { wr.st = clamp(pull * .22, 0, 3.5); wr.tx = -dy / d; wr.ty = dx / d; }          // faint tangential stretch
  return wr;
}
// infalling stars: a few spiral slowly inward, accelerate, stretch and vanish at the horizon
const fall = [];
const FALL_N = COARSE ? 8 : 18;
function respawn(f, fresh) {
  f.u = fresh ? 3 + Math.random() * 5 : 6 + Math.random() * 2.5; f.th = Math.random() * 6.283;
  f.sz = .6 + Math.random() * .6; f.tr = []; f.tt = 0;
}
for (let i = 0; i < FALL_N; i++) { const f = {}; respawn(f, true); fall.push(f); }
function stepFall(dt) {
  for (const f of fall) {
    const u = f.u;
    f.u -= (.05 + .22 / (u * u)) * 1.5 * dt;
    f.th += .5 / Math.pow(u, 1.5) * dt;
    f.tt += dt; if (f.tt > .045) { f.tt = 0; f.tr.push(f.x, f.y); if (f.tr.length > 12) f.tr.splice(0, 2); }
    f.x = bh.x + Math.cos(f.th) * f.u * bh.R; f.y = bh.y + Math.sin(f.th) * f.u * bh.R * .78;    // slightly flattened, like the disk plane
    if (f.u < 1.08) respawn(f, false);
  }
}
function drawFall() {
  if (bh.R < 1) return;
  for (const f of fall) {
    if (f.x === undefined || f.x < -20 || f.x > W + 20 || f.y < -20 || f.y > H + 20) continue;
    const u = f.u, fade = clamp((u - 1.08) / .7, 0, 1) * clamp((8.5 - u) / 1.5, 0, 1), warm = clamp(1.6 - u, 0, 1);
    const col = warm > 0 ? `255,${Math.round(240 - 50 * warm)},${Math.round(200 - 90 * warm)}` : '220,240,215';
    if (f.tr.length >= 4) {
      ctx.strokeStyle = `rgba(${col},${(.28 * fade).toFixed(3)})`; ctx.lineWidth = f.sz * .8; ctx.beginPath();
      ctx.moveTo(f.tr[0], f.tr[1]); for (let i = 2; i < f.tr.length; i += 2) ctx.lineTo(f.tr[i], f.tr[i + 1]); ctx.lineTo(f.x, f.y); ctx.stroke();
    }
    ctx.fillStyle = `rgba(${col},${(.7 * fade).toFixed(3)})`; ctx.beginPath(); ctx.arc(f.x, f.y, f.sz, 0, 6.283); ctx.fill();
  }
}
function frame(ts) {
  if (!running) return;
  const dt = Math.min((ts - last) / 1000 || .016, .05); last = ts;
  // scroll velocity -> star trails
  const sy = scrollY, dv = (sy - scrollY0) / Math.max(dt, .001); scrollY0 = sy;
  vel += (clamp(dv, -2600, 2600) - vel) * .12;
  boost *= Math.pow(.02, dt);
  const streak = clamp(Math.abs(vel) / 2600 + boost, 0, 1);
  mouse.x += (mouse.tx - mouse.x) * .05; mouse.y += (mouse.ty - mouse.y) * .05;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
  const t = ts / 1000;
  updBH(dt, t, false); stepFall(dt);
  for (const s of stars) {
    const L = LAYERS[s.l];
    s.y += (L.drift * 60 + (vel * -.00035 * (s.l + 1))) * dt * 60 * .5;
    s.x += L.drift * 30 * dt;
    if (s.y > H + 4) s.y -= H + 8; else if (s.y < -4) s.y += H + 8;
    if (s.x > W + 4) s.x -= W + 8;
    const w = warp(s.x + mouse.x * L.par, s.y + mouse.y * L.par), px = w.x, py = w.y;
    const tw = s.tw ? .65 + .35 * Math.sin(t * s.sp + s.ph) : 1;
    if (w.a <= .01) continue;
    ctx.fillStyle = `rgba(${s.t},${(L.a * tw * w.a).toFixed(3)})`;
    if (streak > .08 && s.l > 0) {
      const len = streak * (14 + s.l * 22);
      ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = s.r; ctx.beginPath();
      ctx.moveTo(px, py); ctx.lineTo(px, py - Math.sign(vel || 1) * len); ctx.stroke();
    } else if (w.st > .6) {
      ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = s.r * 1.1; ctx.beginPath();
      ctx.moveTo(px - w.tx * w.st, py - w.ty * w.st); ctx.lineTo(px + w.tx * w.st, py + w.ty * w.st); ctx.stroke();
    } else { ctx.beginPath(); ctx.arc(px, py, s.r, 0, 6.283); ctx.fill(); }
  }
  drawFall();
  // shooting stars
  if (ts > nextShoot) { if (shooters.length < 2) spawnShooter(); nextShoot = ts + 9000 + Math.random() * 11000; }
  for (let i = shooters.length - 1; i >= 0; i--) {
    const m = shooters[i]; m.life += dt; if (m.life > m.max) { shooters.splice(i, 1); continue; }
    m.x += m.vx * dt; m.y += m.vy * dt;
    const k = Math.sin(Math.PI * m.life / m.max), sp = Math.hypot(m.vx, m.vy), tx = m.x - m.vx / sp * m.len, ty = m.y - m.vy / sp * m.len;
    const g = ctx.createLinearGradient(m.x, m.y, tx, ty);
    g.addColorStop(0, `rgba(220,255,180,${.85 * k})`); g.addColorStop(1, 'rgba(181,243,107,0)');
    ctx.strokeStyle = g; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(tx, ty); ctx.stroke();
  }
  requestAnimationFrame(frame);
}
function start() { if (running || RM.matches) return; running = true; last = performance.now(); nextShoot = last + 4000 + Math.random() * 5000; requestAnimationFrame(frame); }
function stop() { running = false; }
function drawStatic() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
  updBH(.016, 0, true);
  for (const s of stars) { const w = warp(s.x, s.y); if (w.a <= .01) continue; ctx.fillStyle = `rgba(${s.t},${(LAYERS[s.l].a * w.a).toFixed(3)})`; ctx.beginPath(); ctx.arc(w.x, w.y, s.r, 0, 6.283); ctx.fill(); }
}
build(); RM.matches ? drawStatic() : start();
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { build(); RM.matches ? drawStatic() : 0; }, 200); });
document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());
RM.addEventListener?.('change', () => { if (RM.matches) { stop(); drawStatic(); } else start(); });
if (!COARSE) addEventListener('pointermove', e => { mouse.tx = (e.clientX / W - .5) * -2; mouse.ty = (e.clientY / H - .5) * -2; }, { passive: true });
else addEventListener('deviceorientation', e => { if (e.gamma == null) return; mouse.tx = clamp(e.gamma / 35, -1, 1) * -1; mouse.ty = clamp((e.beta - 45) / 35, -1, 1) * -1; }, { passive: true });

/* ── 2. Orbital section transitions ────────────────────────────────────── */
const sections = $$('section[id]');
const NAMES = { top: 'Entry', projects: 'Missions', skills: 'Capabilities', constellation: 'Constellation', experience: 'Experience', contact: 'Contact' };
// sector changes are shown by the telemetry HUD (telemetry.js); here we only track them for the warp trails
let lastSector = null;
function announce(id) { document.dispatchEvent(new CustomEvent('aa:sector', { detail: { id } })); }

const order = ['top', ...sections.map(s => s.id).filter(i => i !== 'top')];
const secIO = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return; const id = e.target.id;
  if (lastSector && id !== lastSector) announce(id, order.indexOf(id) - order.indexOf(lastSector));
  lastSector = id;
}), { rootMargin: '-45% 0px -50% 0px' });
sections.forEach(s => secIO.observe(s));
document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (a && a.getAttribute('href').length > 1) boost = Math.max(boost, .55); }, true);

// orbital dividers: one thin ellipse arc per section whose satellite follows scroll
const divs = [];
sections.filter(s => !s.classList.contains('hero') && s.id !== 'top').forEach(s => {
  const d = document.createElement('div'); d.className = 'orbit-divider'; d.setAttribute('aria-hidden', 'true');
  d.innerHTML = '<svg viewBox="0 0 1200 60" preserveAspectRatio="none"><path class="od-arc" d="M0 52C260 6 940 6 1200 52" fill="none" vector-effect="non-scaling-stroke"/></svg><i class="od-sat"></i>';
  s.insertBefore(d, s.firstChild); divs.push({ el: d, sat: $('.od-sat', d), vis: false });
});
const dIO = new IntersectionObserver(es => es.forEach(e => { const o = divs.find(x => x.el === e.target); if (o) o.vis = e.isIntersecting; }), { rootMargin: '10% 0px' });
divs.forEach(o => dIO.observe(o.el));
let ticking = false;
function updOrbit() {
  ticking = false;
  for (const o of divs) if (o.vis) {
    const r = o.el.getBoundingClientRect(), p = clamp(1 - (r.top + 30) / (innerHeight + 60), 0, 1);
    const x = p * 100, y = 52 - 46 * Math.sin(Math.PI * p) ** 1.0;   // follows the arc roughly
    o.sat.style.transform = `translate3d(${(x / 100) * o.el.clientWidth}px,${y - 52 + 52}px,0)`;
    o.sat.style.opacity = (Math.sin(Math.PI * p) * .9).toFixed(2);
  }
}
addEventListener('scroll', () => { if (!ticking && !RM.matches) { ticking = true; requestAnimationFrame(updOrbit); } }, { passive: true });
updOrbit();

})();
