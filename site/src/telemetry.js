/* MISSION TELEMETRY HUD + SYSTEM BOOT
   Read-only: listens to the portfolio's own events/DOM (sections, exploration store, discoveries, missions,
   constellation selection, command center). It never writes to those systems and never touches the scene. */
(() => {
'use strict';
const AA = window.AAPortfolio || {};
const $ = (s, r = document) => r.querySelector(s);
const RM = matchMedia('(prefers-reduced-motion: reduce)');

/* ── 1. Telemetry HUD ──────────────────────────────────────────────────── */
const SECTORS = [['top', 'Entry'], ['projects', 'Missions'], ['skills', 'Capabilities'], ['constellation', 'Constellation'], ['experience', 'Experience'], ['contact', 'Contact']];
const hud = document.createElement('button');
hud.type = 'button'; hud.className = 'tm'; hud.id = 'tm';
hud.innerHTML = `<span class="tm-row tm-main"><i class="tm-dot" aria-hidden="true"></i><b class="tm-n">01</b><span class="tm-name">Entry</span><span class="tm-pct">0%</span></span>
<span class="tm-more" aria-hidden="true">
 <span class="tm-row"><span class="tm-k">Explored</span><span class="tm-bar"><i></i></span><span class="tm-v tm-pct2">0%</span></span>
 <span class="tm-row"><span class="tm-k">Discoveries</span><span class="tm-v tm-disc">0/0</span></span>
 <span class="tm-row"><span class="tm-k tm-ctx-k">Status</span><span class="tm-v tm-ctx">Standby</span></span>
 <span class="tm-row tm-hint"><span class="tm-k">Command center</span><span class="tm-v"><kbd>Ctrl K</kbd></span></span></span>`;
document.body.appendChild(hud);
const q = c => $(c, hud);
const el = { n: q('.tm-n'), name: q('.tm-name'), pct: q('.tm-pct'), pct2: q('.tm-pct2'), bar: q('.tm-bar i'), disc: q('.tm-disc'), ctx: q('.tm-ctx'), ctxk: q('.tm-ctx-k') };
let sector = 'top', pulseT;
const pulse = (ms = 2600) => { hud.classList.add('is-live'); clearTimeout(pulseT); pulseT = setTimeout(() => hud.classList.remove('is-live'), ms); };

function readSector() {
  const cur = $('#navlinks a[aria-current="location"]'), id = cur ? cur.getAttribute('href').slice(1) : (scrollY < 200 ? 'top' : sector);
  return SECTORS.some(s => s[0] === id) ? id : 'top';
}
function readDisc() {
  const t = ($('#disc-tab-count') || {}).textContent || '';
  const m = t.match(/(\d+)\s*\/\s*(\d+)/); if (m) return m[0].replace(/\s/g, '');
  try { const p = JSON.parse(localStorage.getItem('aa-portfolio-discoveries-v1') || 'null'); if (p && p.got) return p.got.length + '/—'; } catch (e) {}
  return '0/—';
}
function context() {
  const cc = $('.cc-overlay.open'); if (cc) return ['Mode', 'Command center'];
  const sel = $('#mission-board .mission[data-selected="true"]');
  if (sel) { const st = sel.dataset.status, name = ($('.mission-open', sel) || {}).textContent || 'Mission'; return ['Mission', `${name} · ${st === 'lab' ? 'lab run' : 'open'}`]; }
  const h = $('#cx-panel h3'); const ht = h ? h.textContent.trim() : '';
  if (ht && ht !== 'Start anywhere.' && sector === 'constellation') return ['Star lock', ht];
  return ['Status', 'Standby'];
}
function render() {
  const nextSector = readSector(), changed = nextSector !== sector; sector = nextSector;
  const i = SECTORS.findIndex(s => s[0] === sector);
  el.n.textContent = String(i + 1).padStart(2, '0'); el.name.textContent = SECTORS[i][1];
  const sum = AA.explore && AA.explore.summary ? AA.explore.summary() : { pct: 0 };
  el.pct.textContent = el.pct2.textContent = sum.pct + '%'; el.bar.style.transform = `scaleX(${sum.pct / 100})`;
  el.disc.textContent = readDisc();
  const [k, v] = context(); el.ctxk.textContent = k; el.ctx.textContent = v;
  hud.setAttribute('aria-label', `Mission telemetry: sector ${SECTORS[i][1]}, ${sum.pct}% explored, discoveries ${el.disc.textContent}. Open command center.`);
  return changed;
}
const upd = (live) => { if (render() || live) pulse(); };
render();
const nav = $('#navlinks'); if (nav) new MutationObserver(() => upd(false)).observe(nav, { attributes: true, subtree: true, attributeFilter: ['aria-current'] });
const board = $('#mission-board'); if (board) new MutationObserver(() => upd(true)).observe(board, { attributes: true, subtree: true, attributeFilter: ['data-selected', 'data-status'] });
const dc = $('#disc-tab-count'); if (dc) new MutationObserver(() => upd(true)).observe(dc, { childList: true, characterData: true, subtree: true });
const cxp = $('#cx-panel'); if (cxp) new MutationObserver(() => upd(false)).observe(cxp, { childList: true });
const ccov = $('.cc-overlay'); if (ccov) new MutationObserver(() => { render(); hud.classList.toggle('is-quiet', !!$('.cc-overlay.open')); }).observe(ccov, { attributes: true, attributeFilter: ['class'] });
['portfolio:explore', 'portfolio:unlock', 'portfolio:star', 'portfolio:command'].forEach(ev => document.addEventListener(ev, () => requestAnimationFrame(() => upd(ev !== 'portfolio:star'))));
document.addEventListener('aa:sector', () => requestAnimationFrame(() => upd(false)));
hud.addEventListener('click', () => { if (AA.command && AA.command.open) AA.command.open(); });

/* ── 2. System boot ────────────────────────────────────────────────────── */
const boot = document.getElementById('aa-boot-pending') || null;
if (window.__aaBoot) {
  const ov = document.createElement('div'); ov.id = 'boot'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'System start-up');
  const LINES = ['star field', 'mission index', 'knowledge graph', 'telemetry'];
  ov.innerHTML = `<div class="bt-core"><div class="bt-orbit" aria-hidden="true"><i></i></div>
   <div class="bt-log" aria-hidden="true"><div class="bt-l bt-title">AA // PORTFOLIO &nbsp;system init</div>${LINES.map(l => `<div class="bt-l"><span>[ ok ]</span> ${l}</div>`).join('')}<div class="bt-l bt-ready">&gt; ready</div></div>
   <div class="bt-bar" aria-hidden="true"><i></i></div></div>
   <button class="bt-skip" type="button">Skip <kbd>Esc</kbd></button>`;
  document.body.appendChild(ov);
  document.documentElement.classList.add('aa-booting');
  const skip = $('.bt-skip', ov), rows = [...ov.querySelectorAll('.bt-l')], timers = [];
  let done = false;
  const finish = () => {
    if (done) return; done = true; timers.forEach(clearTimeout);
    ov.classList.add('is-out'); document.documentElement.classList.remove('aa-boot', 'aa-booting');
    setTimeout(() => ov.remove(), 380);
    removeEventListener('keydown', onKey, true);
  };
  const onKey = e => { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); finish(); } };
  addEventListener('keydown', onKey, true);
  ov.addEventListener('pointerdown', finish); skip.addEventListener('click', finish);
  document.documentElement.classList.remove('aa-boot');   // cover handed over to the overlay
  rows.forEach((r, i) => timers.push(setTimeout(() => r.classList.add('on'), 120 + i * 200)));
  ov.classList.add('go');
  timers.push(setTimeout(finish, 1700));
  skip.focus({ preventScroll: true });
}
})();
