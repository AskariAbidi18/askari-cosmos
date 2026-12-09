/* ═══════════════════════════════════════════════════════════════════════════
   Portfolio interaction layer.  Independent of the (locked) Three.js module:
   it never touches the canvas, only reads/dispatches ordinary DOM events.
   Sections: 1 helpers · 2 exploration store · 3 toast · 4 navigation & environment
             5 mission board & console · 6 architecture tracer · 7 labs
             8 capabilities · 9 experience · 10 contact · 11 exploration log · 12 boot · (command center lives in command.js)
   ═══════════════════════════════════════════════════════════════════════════ */
(() => {
'use strict';

/* 1 ── helpers ─────────────────────────────────────────────────────────── */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
const reduceMQ = matchMedia('(prefers-reduced-motion: reduce)');
const reduce = () => reduceMQ.matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad2 = n => String(n).padStart(2, '0');
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function setHash(h) { try { history.replaceState(null, '', h); } catch (e) { /* file:// sandboxes */ } }
// The locked scene derives its motion from scroll position; after layout changes we
// give it (and our own loop) one ordinary scroll event so both re-read the page height.
const syncEnvironment = () => requestAnimationFrame(() => dispatchEvent(new Event('scroll')));

const MISSIONS = {
  campus: { title: 'Campus Navigation Platform', short: 'Campus Navigation', domain: 'systems' },
  async:  { title: 'AsyncForge', short: 'AsyncForge', domain: 'systems' },
  ml:     { title: 'BareMetalML', short: 'BareMetalML', domain: 'ml' },
  ergo:   { title: 'ErgoCare AI', short: 'ErgoCare AI', domain: 'ml' }
};
const MISSION_IDS = Object.keys(MISSIONS);
// Moments worth remembering that are not log checkpoints (listened to by discoveries.js)
const signal = id => document.dispatchEvent(new CustomEvent('portfolio:discovery', { detail: { id } }));

/* 2 ── exploration store (persistent, no rewards) ──────────────────────── */
const Explore = (() => {
  const KEY = 'aa-portfolio-explore-v1';
  const SCHEMA = {
    sections: ['projects', 'skills', 'constellation', 'experience', 'contact'],
    missions: MISSION_IDS,
    labs: MISSION_IDS,
    areas: ['languages', 'ml', 'backend', 'frontend', 'tooling', 'foundations'],
    roles: ['research', 'industry', 'leadership']
  };
  const LABELS = { sections: 'Sections visited', missions: 'Missions opened', labs: 'Labs run', areas: 'Capability areas inspected', roles: 'Experience entries opened' };
  let persistent = true;
  const blank = () => { const s = { techs: {} }; Object.keys(SCHEMA).forEach(g => s[g] = {}); return s; };
  function load() {
    const s = blank();
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const p = JSON.parse(raw);
        Object.keys(SCHEMA).forEach(g => SCHEMA[g].forEach(k => { if (p && p[g] && p[g][k] === true) s[g][k] = true; }));
        if (p && p.techs && typeof p.techs === 'object') Object.keys(p.techs).forEach(k => { if (p.techs[k] === true && k.length < 40) s.techs[k] = true; });
      }
    } catch (e) { persistent = false; }
    return s;
  }
  let state = load();
  const subs = [];
  function save() { if (!persistent) return; try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { persistent = false; } }
  function summary() {
    const groups = Object.keys(SCHEMA).map(g => ({ id: g, label: LABELS[g], done: SCHEMA[g].filter(k => state[g][k]).length, total: SCHEMA[g].length }));
    const done = groups.reduce((a, g) => a + g.done, 0), total = groups.reduce((a, g) => a + g.total, 0);
    return { groups, done, total, pct: Math.round(done / total * 100), techs: Object.keys(state.techs).length };
  }
  function emit(group, key) {
    const detail = { group, key, summary: summary() };
    subs.forEach(fn => fn(detail));
    document.dispatchEvent(new CustomEvent('portfolio:explore', { detail }));   // hook for later phases
  }
  return {
    has: (g, k) => g === 'techs' ? !!state.techs[k] : !!(state[g] && state[g][k]),
    mark(g, k) {
      if (g === 'techs') { if (state.techs[k]) return false; state.techs[k] = true; save(); emit(g, k); return true; }
      if (!SCHEMA[g] || !SCHEMA[g].includes(k) || state[g][k]) return false;
      state[g][k] = true; save(); emit(g, k); return true;
    },
    reset() { state = blank(); save(); emit('reset', null); },
    summary, on: fn => subs.push(fn), get persistent() { return persistent; }
  };
})();

/* 3 ── toast (clipboard + reset only) ──────────────────────────────────── */
const toastEl = $('#toast'); let toastTimer;
function toast(msg) {
  toastEl.textContent = msg; toastEl.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2400);
}

/* 4 ── navigation, sectors, scroll environment ─────────────────────────── */
const SECTION_IDS = ['top', 'projects', 'skills', 'constellation', 'experience', 'contact'];
const sectionEls = SECTION_IDS.map(id => document.getElementById(id));
const navAnchors = [...$$('#navlinks a'), ...$$('#dock a')];
let activeSector = 'top', visitTimer;

function afterScroll(fn) {
  let done = false;
  const go = () => { if (done) return; done = true; removeEventListener('scrollend', go); fn(); };
  if ('onscrollend' in window) addEventListener('scrollend', go, { once: true });
  setTimeout(go, reduce() ? 40 : 1200);
}
function jumpTo(el, { focusEl, flash = true } = {}) {
  if (!el) return;
  const top = el.id === 'top';
  const behavior = reduce() ? 'auto' : 'smooth';
  if (top) scrollTo({ top: 0, behavior }); else el.scrollIntoView({ behavior, block: 'start' });
  afterScroll(() => {
    const f = focusEl || $('h2[tabindex], h1, h3[tabindex]', el) || el;
    if (f && f !== document.body) { if (!f.hasAttribute('tabindex') && !/^(BUTTON|A|INPUT|SELECT)$/.test(f.tagName)) f.setAttribute('tabindex', '-1'); f.focus({ preventScroll: true }); }
    if (flash && !top) { el.classList.remove('is-arrived'); void el.offsetWidth; el.classList.add('is-arrived'); setTimeout(() => el.classList.remove('is-arrived'), 1500); }
  });
}
function setActive(id) {
  if (id === activeSector) return;
  activeSector = id;
  navAnchors.forEach(a => { if (a.getAttribute('href') === '#' + id) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); });
  $$('.trajectory .mark').forEach(m => m.classList.toggle('is-active', m.dataset.id === id));
  clearTimeout(visitTimer);
  if (id !== 'top') visitTimer = setTimeout(() => { if (activeSector === id) Explore.mark('sections', id); }, 900);
}
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) setActive(e.target.id); }), { rootMargin: '-40% 0px -55% 0px' });
  sectionEls.forEach(s => s && io.observe(s));
}
addEventListener('scroll', () => { if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2) setActive('contact'); }, { passive: true });

// trajectory (header underline): position of each section along the page + explored state
const trajectory = $('#trajectory'), fill = $('#scroll-progress'), gridLayer = $('#grid-layer'), heroCopy = $('#hero-copy');
SECTION_IDS.slice(1).forEach(id => { const m = document.createElement('i'); m.className = 'mark'; m.dataset.id = id; trajectory.appendChild(m); });
let docH = document.documentElement.scrollHeight, vh = innerHeight, ticking = false;
function layoutTrajectory() {
  docH = document.documentElement.scrollHeight; vh = innerHeight;
  const max = Math.max(1, docH - vh);
  $$('.trajectory .mark').forEach(m => { const el = document.getElementById(m.dataset.id); m.style.left = (clamp((el.offsetTop - 84) / max, 0, 1) * 100).toFixed(2) + '%'; });
}
function frame() {
  ticking = false;
  const y = scrollY, max = Math.max(1, docH - vh);
  fill.style.transform = `scaleX(${clamp(y / max, 0, 1).toFixed(4)})`;
  if (!reduce()) {
    gridLayer.style.transform = `translate3d(0,${(-(y * 0.16) % 48).toFixed(1)}px,0)`;
    const p = clamp(y / (vh * 0.85), 0, 1);
    heroCopy.style.opacity = (1 - p * 0.72).toFixed(3);
    heroCopy.style.transform = `translate3d(0,${(-p * 26).toFixed(1)}px,0)`;
  } else { heroCopy.style.opacity = ''; heroCopy.style.transform = ''; }
}
addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }, { passive: true });
addEventListener('resize', () => { layoutTrajectory(); frame(); });
if ('ResizeObserver' in window) new ResizeObserver(() => { layoutTrajectory(); frame(); }).observe(document.body);

// explored markers on nav, dock and trajectory
function renderExplored() {
  SECTION_IDS.slice(1).forEach(id => {
    const on = Explore.has('sections', id);
    navAnchors.forEach(a => { if (a.getAttribute('href') === '#' + id) a.classList.toggle('is-explored', on); });
    $$('.trajectory .mark').forEach(m => { if (m.dataset.id === id) m.classList.toggle('is-explored', on); });
  });
}

// in-page links: sectors, missions (#mission-*) and experience entries (#exp-*)
function route(id) {
  if (id.startsWith('mission-') && MISSIONS[id.slice(8)]) { openMission(id.slice(8)); return true; }
  if (id.startsWith('exp-') && openExperience(id)) return true;
  const el = document.getElementById(id);
  if (el && SECTION_IDS.includes(id)) { jumpTo(el); setHash('#' + id); return true; }
  return false;
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]');
  if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const href = a.getAttribute('href');
  if (href.length > 1 && route(href.slice(1))) e.preventDefault();
});
$('#back-top').addEventListener('click', () => route('top'));

/* 5 ── mission board & console ─────────────────────────────────────────── */
const board = $('#mission-board'), consoleEl = $('#mission-console'), emptyEl = $('#console-empty');
const cards = $$('.mission', board), panels = $$('.mission-panel', consoleEl);
const boardStatus = $('#board-status');
let current = null, domain = 'all';
const labs = {};   // id -> { start(), stop() }

function setDomain(d, announce = true) {
  domain = d;
  $$('.domain').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.domain === d)));
  let n = 0;
  cards.forEach(c => { const hit = d === 'all' || c.dataset.category === d; c.classList.toggle('is-dim', !hit); if (hit) n++; });
  const name = { all: 'all domains', systems: 'backend systems', ml: 'applied ML' }[d];
  if (announce) boardStatus.textContent = d === 'all' ? '' : `${n} of ${cards.length} missions are in ${name}. The others are dimmed but still open.`;
}
$$('.domain').forEach(b => b.addEventListener('click', () => setDomain(b.dataset.domain)));
$$('[data-start-domain]').forEach(b => b.addEventListener('click', () => { setDomain(b.dataset.startDomain); jumpTo($('#projects')); setHash('#projects'); }));

const REPOS = { campus: [['GitHub', 'https://github.com/yuvraajnarula/college-navigation-system']], async: [['GitHub', 'https://github.com/AskariAbidi18/AsyncForge']], ml: [['GitHub', 'https://github.com/AskariAbidi18/ML_from_Scratch'], ['PyPI', 'https://pypi.org/project/baremetalml/']], ergo: [['GitHub', 'https://github.com/AskariAbidi18/ErgoCare-AI/']] };
function buildTools(panel) {
  const id = panel.dataset.mission, i = MISSION_IDS.indexOf(id), n = MISSION_IDS.length;
  const prev = MISSION_IDS[(i + n - 1) % n], next = MISSION_IDS[(i + 1) % n];
  $('.mp-tools', panel).innerHTML =
    `<button class="tool-btn" type="button" data-act="prev" aria-label="Previous mission: ${esc(MISSIONS[prev].title)}">‹ Previous</button>` +
    `<button class="tool-btn" type="button" data-act="next" aria-label="Next mission: ${esc(MISSIONS[next].title)}">Next ›</button>` +
    (REPOS[id] || []).map(([l, u]) => `<a class="tool-btn tool-link" href="${u}" target="_blank" rel="noopener">${l} ↗</a>`).join('') +
    `<button class="tool-btn" type="button" data-act="link">Copy link</button>` +
    `<button class="tool-btn" type="button" data-act="close">All missions</button>`;
  $('.mp-tools', panel).addEventListener('click', e => {
    const act = e.target.closest('[data-act]')?.dataset.act; if (!act) return;
    if (act === 'prev') openMission(prev, { keepTab: true }); else if (act === 'next') openMission(next, { keepTab: true });
    else if (act === 'close') closeMission();
    else if (act === 'link') copyText(location.href.split('#')[0] + '#mission-' + id, 'Link to this mission copied');
  });
}
function selectTab(id, tab, focus) {
  const panel = $('#mission-' + id);
  $$('.tab', panel).forEach(t => {
    const on = t.dataset.tab === tab;
    t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1;
    document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    if (on && focus) t.focus();
  });
  if (tab === 'arch') Arch.render(id);
  if (tab === 'lab') labs[id] && labs[id].start(); else labs[id] && labs[id].stop();
}
panels.forEach(panel => {
  const id = panel.dataset.mission;
  buildTools(panel);
  const list = $('.tablist', panel);
  list.addEventListener('click', e => { const t = e.target.closest('.tab'); if (t) selectTab(id, t.dataset.tab); });
  list.addEventListener('keydown', e => {
    const tabs = $$('.tab', list), i = tabs.indexOf(document.activeElement); if (i < 0) return;
    let n = null;
    if (e.key === 'ArrowRight') n = (i + 1) % tabs.length; else if (e.key === 'ArrowLeft') n = (i + tabs.length - 1) % tabs.length;
    else if (e.key === 'Home') n = 0; else if (e.key === 'End') n = tabs.length - 1;
    if (n !== null) { e.preventDefault(); selectTab(id, tabs[n].dataset.tab, true); }
  });
});
function currentTab(id) { return $('.tab[aria-selected="true"]', $('#mission-' + id)).dataset.tab; }
function openMission(id, opts = {}) {
  const panel = document.getElementById('mission-' + id); if (!panel || !MISSIONS[id]) return false;
  const tab = opts.tab || (opts.keepTab && current ? currentTab(current) : 'lab');
  if (current && current !== id && labs[current]) labs[current].stop();
  current = id;
  panels.forEach(p => p.hidden = p !== panel);
  emptyEl.hidden = true;
  board.classList.add('is-compact');
  cards.forEach(c => { const sel = c.dataset.mission === id; c.dataset.selected = String(sel); $('.mission-open', c).setAttribute('aria-pressed', String(sel)); });
  selectTab(id, tab);
  if (!reduce()) { panel.classList.remove('enter'); void panel.offsetWidth; panel.classList.add('enter'); }
  Explore.mark('missions', id);
  setHash('#mission-' + id);
  syncEnvironment();
  if (opts.scroll !== false) jumpTo(board, { focusEl: $('h3', panel), flash: false });
  return true;
}
function closeMission() {
  if (!current) return;
  const id = current;
  labs[id] && labs[id].stop();
  current = null;
  panels.forEach(p => p.hidden = true);
  emptyEl.hidden = false;
  board.classList.remove('is-compact');
  cards.forEach(c => { c.dataset.selected = 'false'; $('.mission-open', c).setAttribute('aria-pressed', 'false'); });
  setHash('#projects');
  syncEnvironment();
  jumpTo($('#projects'), { focusEl: $('.mission-open', $(`.mission[data-mission="${id}"]`)), flash: false });
}
cards.forEach(c => $('.mission-open', c).addEventListener('click', () => {
  const id = c.dataset.mission;
  if (current === id) closeMission(); else openMission(id);
}));
function renderStatuses() {
  cards.forEach(c => {
    const id = c.dataset.mission, s = Explore.has('labs', id) ? 'lab' : Explore.has('missions', id) ? 'opened' : 'new';
    c.dataset.status = s;
    $('.mission-status', c).textContent = { lab: 'Lab run', opened: 'Opened', new: 'New' }[s];
  });
}

/* 6 ── architecture tracer ─────────────────────────────────────────────── */
// Descriptions are limited to what the project summaries and experience entries state.
const ARCH = {
  campus: {
    stages: [
      { n: 'Client', t: 'React, Mapbox', s: 'A visitor asks for a route in the React client; Mapbox handles the map interaction.' },
      { n: 'REST API', t: 'FastAPI', s: 'FastAPI exposes modular REST APIs for navigation, QR-based location detection and events. The route request reaches the navigation API.' },
      { n: 'Path search', t: 'A* with Haversine', s: 'A* selects the route, using Haversine distance as its heuristic so the search leans toward the destination.' },
      { n: 'Campus graph', t: 'NetworkX', s: 'The search runs over a hand-modelled graph of walkable campus paths.' }
    ],
    support: [
      { n: 'QR location', t: 'API', s: 'A REST API for QR-based location detection.' },
      { n: 'Events', t: 'API', s: 'A REST API for event management.' },
      { n: 'Data store', t: 'DuckDB', s: 'The data storage and query component used by the platform.' }
    ]
  },
  async: {
    stages: [
      { n: 'Producer', t: 'FastAPI', s: 'An application submits a task through the producer API. A pluggable middleware layer lets existing applications hand work to the framework.' },
      { n: 'Queue', t: 'Redis', s: 'Redis-backed queues decouple producers from worker execution, so producers do not wait for the work to finish.' },
      { n: 'Worker pool', t: 'Python workers', s: 'Worker pools take tasks from the queue and process them concurrently.' },
      { n: 'Retry policy', t: 'Configurable', s: 'Failed tasks are retried according to configurable retry settings.' },
      { n: 'Persistence', t: 'PostgreSQL', s: 'PostgreSQL persists task state.' }
    ],
    support: [{ n: 'Middleware', t: 'Pluggable', s: 'A pluggable middleware layer for integrating with existing applications.' }]
  },
  ml: {
    stages: [
      { n: 'Data transform', t: 'BaseTransformer', s: 'Transformers for scaling and encoding sit behind a shared BaseTransformer abstraction; train–test splitting separates fitting data from scoring data.' },
      { n: 'Feature engineering', t: 'Polynomial features', s: 'Polynomial features expand the inputs so a linear model can fit curved relationships.' },
      { n: 'Model', t: 'BaseModel: fit / predict', s: 'Models implement a shared BaseModel abstraction with fit and predict.' },
      { n: 'Evaluation', t: 'Metrics', s: 'Evaluation metrics score the model’s predictions.' }
    ],
    support: [
      { n: 'NumPy', t: 'Foundation', s: 'The numerical foundation. The framework is written with only NumPy.' },
      { n: 'PyPI', t: 'Distribution', s: 'Published on PyPI, with 70+ organic downloads.' }
    ]
  },
  ergo: {
    stages: [
      { n: 'Questionnaire', t: 'Input', s: 'Risk is predicted from questionnaire data.' },
      { n: 'Feature engineering', t: 'Posture Risk Index, Cognitive Load Score', s: 'Questionnaire inputs are transformed into engineered features such as the Posture Risk Index and the Cognitive Load Score.' },
      { n: 'Prediction', t: 'XGBoost', s: 'An XGBoost model predicts musculoskeletal risk. Reported accuracy is 94% across 60+ participants.' },
      { n: 'Rules + RAG', t: 'Explanations', s: 'Rule-based recommendations are paired with retrieval-augmented generation for contextual explanations.' },
      { n: 'Output', t: 'Transparent', s: 'The result combines the prediction with transparent recommendations from ML, rules and RAG.' }
    ],
    support: []
  }
};
const Arch = (() => {
  function render(id) {
    const host = $('#tp-' + id + '-arch');
    if (host.dataset.ready) return; host.dataset.ready = '1';
    const d = ARCH[id], total = d.stages.length;
    host.innerHTML =
      `<div class="arch-flow" role="group" aria-label="System flow, in order">${d.stages.map((s, i) => `<button class="stage" type="button" aria-pressed="false" data-i="${i}"><b>${esc(s.n)}</b><span>${esc(s.t)}</span></button>`).join('')}</div>` +
      (d.support.length ? `<div class="support-label">Supporting components</div><div class="support-row" role="group" aria-label="Supporting components">${d.support.map((s, i) => `<button class="stage" type="button" aria-pressed="false" data-s="${i}"><b>${esc(s.n)}</b><span>${esc(s.t)}</span></button>`).join('')}</div>` : '') +
      `<div class="arch-controls"><button class="tool-btn" type="button" data-act="back">‹ Previous step</button><button class="tool-btn" type="button" data-act="fwd">Next step ›</button><span class="step-count" aria-hidden="true"></span></div>` +
      `<div class="inspector" aria-live="polite"><b>Trace the flow</b>Step through the system in order, or select any component to see what it does.</div>`;
    let at = -1; const traced = new Set();
    const stageBtns = $$('[data-i]', host), supBtns = $$('[data-s]', host), insp = $('.inspector', host);
    const back = $('[data-act="back"]', host), fwd = $('[data-act="fwd"]', host), count = $('.step-count', host);
    function show(i, sup) {
      stageBtns.forEach(b => b.setAttribute('aria-pressed', String(sup === undefined && +b.dataset.i === i)));
      supBtns.forEach(b => b.setAttribute('aria-pressed', String(sup !== undefined && +b.dataset.s === sup)));
      if (sup === undefined) { at = i; traced.add(i); if (traced.size === total) signal('traced'); const s = d.stages[i]; insp.innerHTML = `<b>Step ${i + 1} of ${total}: ${esc(s.n)}</b>${esc(s.s)}<span class="mono">${esc(s.t)}</span>`; }
      else { const s = d.support[sup]; insp.innerHTML = `<b>${esc(s.n)}</b>${esc(s.s)}<span class="mono">${esc(s.t)}</span>`; }
      back.disabled = at <= 0; fwd.disabled = at >= total - 1;
      count.textContent = at >= 0 ? `${at + 1} / ${total}` : '';
    }
    back.disabled = true;
    stageBtns.forEach(b => b.addEventListener('click', () => show(+b.dataset.i)));
    supBtns.forEach(b => b.addEventListener('click', () => show(at, +b.dataset.s)));
    back.addEventListener('click', () => show(Math.max(0, at - 1)));
    fwd.addEventListener('click', () => show(Math.min(total - 1, at + 1)));
  }
  return { render };
})();

/* 7 ── labs: every number below is computed in the page ────────────────── */

/* 7a  Campus: A* (Haversine heuristic) vs Dijkstra on a simulated graph */
const CAMPUS = (() => {
  const NODES = [['gate', 'Gate', 40, 175], ['lib', 'Library', 125, 75], ['admin', 'Admin', 135, 275], ['cafe', 'Café', 240, 175], ['sci', 'Science', 265, 55], ['labs', 'Labs', 300, 285], ['lect', 'Lectures', 395, 150], ['sports', 'Sports', 405, 270], ['hostel', 'Hostel', 490, 60], ['fac', 'Faculty', 490, 195]];
  const EDGES = [['gate', 'lib', 1.15], ['gate', 'admin', 1.1], ['lib', 'sci', 1.3], ['lib', 'cafe', 1.2], ['admin', 'cafe', 1.15], ['admin', 'labs', 1.25], ['cafe', 'sci', 1.35], ['cafe', 'lect', 1.1], ['cafe', 'labs', 1.2], ['sci', 'lect', 1.45], ['sci', 'hostel', 1.2], ['labs', 'sports', 1.1], ['sports', 'lect', 1.3], ['sports', 'fac', 1.15], ['lect', 'hostel', 1.15], ['lect', 'fac', 1.1], ['fac', 'hostel', 1.25]];
  const M = 0.9, LAT0 = 12.93, LON0 = 77.6, R = 6371000, rad = x => x * Math.PI / 180;
  const node = {}; NODES.forEach(([id, name, x, y]) => node[id] = { id, name, x, y, lat: LAT0 - (y * M) / 111320, lon: LON0 + (x * M) / (111320 * Math.cos(rad(LAT0))) });
  const hav = (a, b) => { const A = node[a], B = node[b], dLat = rad(B.lat - A.lat), dLon = rad(B.lon - A.lon); const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(A.lat)) * Math.cos(rad(B.lat)) * Math.sin(dLon / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
  const edges = EDGES.map(([a, b, w], i) => ({ id: 'e' + i, a, b, w: hav(a, b) * w, label: `${node[a].name} – ${node[b].name}` }));
  const adj = {}; NODES.forEach(n => adj[n[0]] = []); edges.forEach(e => { adj[e.a].push([e.b, e.w, e.id]); adj[e.b].push([e.a, e.w, e.id]); });
  function search(start, goal, closed, useH) {
    const g = {}, prev = {}, open = new Set([start]), done = new Set(), order = [];
    NODES.forEach(n => g[n[0]] = Infinity); g[start] = 0;
    while (open.size) {
      let cur = null, best = Infinity;
      for (const n of open) { const f = g[n] + (useH ? hav(n, goal) : 0); if (f < best - 1e-9 || (Math.abs(f - best) <= 1e-9 && cur !== null && n < cur)) { best = f; cur = n; } }
      open.delete(cur); done.add(cur); order.push(cur);
      if (cur === goal) break;
      for (const [nb, w, eid] of adj[cur]) {
        if (closed.has(eid) || done.has(nb)) continue;
        const ng = g[cur] + w; if (ng < g[nb] - 1e-9) { g[nb] = ng; prev[nb] = [cur, eid]; open.add(nb); }
      }
    }
    if (!isFinite(g[goal])) return { found: false, order };
    const nodes = [goal], eids = []; let c = goal;
    while (c !== start) { const [p, eid] = prev[c]; eids.unshift(eid); nodes.unshift(p); c = p; }
    return { found: true, cost: g[goal], nodes, eids, order };
  }
  return { NODES, node, edges, search, hav };
})();

labs.campus = (() => {
  const svg = $('#campus-svg'), out = $('#campus-output'), selS = $('#campus-start'), selD = $('#campus-dest'), runBtn = $('#campus-run');
  const closed = new Set(); let algo = 'astar', pickNext = 'start', runId = 0, timers = [], built = false;
  const lab = $('#tp-campus-lab');
  function build() {
    if (built) return; built = true;
    svg.innerHTML =
      `<g id="c-edges">${CAMPUS.edges.map(e => { const A = CAMPUS.node[e.a], B = CAMPUS.node[e.b]; return `<g class="cedge" data-id="${e.id}"><title>${esc(e.label)}, ${Math.round(e.w)} m. Select to close or reopen.</title><line class="hit" x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}" stroke="transparent" stroke-width="22"/><line class="vis" x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}"/></g>`; }).join('')}</g>` +
      `<g id="c-nodes">${CAMPUS.NODES.map(([id, name, x, y]) => `<g class="cnode" data-id="${id}" transform="translate(${x} ${y})" tabindex="0" role="button" aria-label="${esc(name)}"><circle class="hit" r="34" fill="transparent"/><circle class="ring" r="21"/><circle class="base" r="11"/><text class="tagtxt" y="4" text-anchor="middle"></text><text y="${y > 230 ? 31 : -18}" text-anchor="middle">${esc(name)}</text></g>`).join('')}</g>`;
    const opts = CAMPUS.NODES.map(([id, name]) => `<option value="${id}">${esc(name)}</option>`).join('');
    selS.innerHTML = opts; selD.innerHTML = opts; selS.value = 'gate'; selD.value = 'lect';
    $('#campus-closures').innerHTML = CAMPUS.edges.map(e => `<label><input type="checkbox" data-id="${e.id}"> ${esc(e.label)}</label>`).join('');
    svg.addEventListener('click', e => {
      const n = e.target.closest('.cnode'), ed = e.target.closest('.cedge');
      if (n) pick(n.dataset.id); else if (ed) toggleClosed(ed.dataset.id);
    });
    svg.addEventListener('keydown', e => { const n = e.target.closest?.('.cnode'); if (n && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(n.dataset.id); } });
    $('#campus-closures').addEventListener('change', e => { const cb = e.target.closest('input'); if (cb) toggleClosed(cb.dataset.id, cb.checked); });
    selS.addEventListener('change', () => { markEnds(); say(`Start set to ${CAMPUS.node[selS.value].name}.`); });
    selD.addEventListener('change', () => { markEnds(); say(`Destination set to ${CAMPUS.node[selD.value].name}.`); });
    $$('[data-algo]', lab).forEach(b => b.addEventListener('click', () => { algo = b.dataset.algo; $$('[data-algo]', lab).forEach(x => x.setAttribute('aria-pressed', String(x === b))); clearRoute(); say(`${algo === 'astar' ? 'A*' : 'Dijkstra'} selected. Find a route to watch it search.`); }));
    runBtn.addEventListener('click', run);
    $('#campus-reset').addEventListener('click', () => { closed.clear(); syncClosed(); clearRoute(); say('All paths reopened.'); });
    markEnds();
  }
  const say = (t) => { out.className = 'lab-output'; out.textContent = t; };
  function markEnds() {
    $$('.cnode', svg).forEach(n => {
      const s = n.dataset.id === selS.value, d = n.dataset.id === selD.value;
      n.classList.toggle('is-start', s); n.classList.toggle('is-dest', d);
      $('.tagtxt', n).textContent = s && d ? '' : s ? 'S' : d ? 'D' : '';
      n.setAttribute('aria-label', CAMPUS.node[n.dataset.id].name + (s ? ', start' : d ? ', destination' : ''));
    });
    clearRoute();
  }
  function pick(id) {
    if (pickNext === 'start') { selS.value = id; pickNext = 'dest'; } else { selD.value = id; pickNext = 'start'; }
    const which = pickNext === 'dest' ? 'Start' : 'Destination';
    markEnds(); say(`${which} set to ${CAMPUS.node[id].name}. ${pickNext === 'dest' ? 'Select another location for the destination.' : 'Select a path to close it, or find a route.'}`);
  }
  function syncClosed() {
    $$('.cedge', svg).forEach(e => e.classList.toggle('closed', closed.has(e.dataset.id)));
    $$('#campus-closures input').forEach(cb => cb.checked = closed.has(cb.dataset.id));
  }
  function toggleClosed(id, force) {
    const want = force === undefined ? !closed.has(id) : force;
    if (want) closed.add(id); else closed.delete(id);
    syncClosed(); clearRoute();
    const e = CAMPUS.edges.find(x => x.id === id);
    say(`${want ? 'Closed' : 'Reopened'}: ${e.label}. ${closed.size} of ${CAMPUS.edges.length} paths closed.`);
  }
  function clearRoute() {
    runId++; timers.forEach(clearTimeout); timers = [];
    $$('.cnode', svg).forEach(n => n.classList.remove('searched', 'onroute'));
    $$('.cedge', svg).forEach(e => e.classList.remove('onroute'));
    runBtn.disabled = false;
  }
  function run() {
    clearRoute(); const my = runId;
    const s = selS.value, d = selD.value;
    if (s === d) { out.className = 'lab-output is-warn'; out.innerHTML = '<strong>CHOOSE TWO LOCATIONS</strong><br>The start and destination are the same. Pick a different destination.'; return; }
    Explore.mark('labs', 'campus');
    const a = CAMPUS.search(s, d, closed, true), dj = CAMPUS.search(s, d, closed, false);
    const chosen = algo === 'astar' ? a : dj, name = algo === 'astar' ? 'A*' : 'Dijkstra';
    runBtn.disabled = true;
    const finish = () => {
      if (my !== runId) return;
      runBtn.disabled = false;
      if (!chosen.found) {
        signal('no-route');
        out.className = 'lab-output is-bad';
        out.innerHTML = `<strong>NO ROUTE</strong><br>Every path between ${esc(CAMPUS.node[s].name)} and ${esc(CAMPUS.node[d].name)} is closed. ${name} searched ${chosen.order.length} locations before running out of options. Reopen a path and try again.`;
        return;
      }
      chosen.nodes.forEach(n => $(`.cnode[data-id="${n}"]`, svg).classList.add('onroute'));
      chosen.eids.forEach(id => $(`.cedge[data-id="${id}"]`, svg).classList.add('onroute'));
      const meters = Math.round(chosen.cost), mins = (chosen.cost / 78).toFixed(1);
      out.className = 'lab-output';
      out.innerHTML = `<strong>ROUTE FOUND · ${name.toUpperCase()}</strong><br>${chosen.nodes.map(n => esc(CAMPUS.node[n].name)).join(' → ')}` +
        `<div class="lab-metrics"><div class="lab-metric"><b>${meters} m</b><span>Route length</span></div><div class="lab-metric"><b>${mins} min</b><span>Walk at 1.3 m/s</span></div><div class="lab-metric"><b>${chosen.order.length} of ${CAMPUS.NODES.length}</b><span>Locations searched</span></div></div>` +
        `A* searched ${a.order.length} locations and Dijkstra ${dj.order.length}; both found a ${Math.round(a.cost)} m route. The Haversine heuristic is what lets A* skip locations that point away from the destination.`;
    };
    if (reduce()) { chosen.order.forEach(n => $(`.cnode[data-id="${n}"]`, svg).classList.add('searched')); finish(); return; }
    out.className = 'lab-output'; out.textContent = `${name} is searching…`;
    chosen.order.forEach((n, i) => timers.push(setTimeout(() => { if (my === runId) $(`.cnode[data-id="${n}"]`, svg).classList.add('searched'); }, 120 * (i + 1))));
    timers.push(setTimeout(finish, 120 * (chosen.order.length + 1) + 80));
  }
  return { start: build, stop: clearRoute };
})();

/* 7b  AsyncForge: deterministic worker-pool simulation */
const QUEUE = (() => {
  const NJOBS = 16, r = mulberry32(11);
  const dur = Array.from({ length: NJOBS }, () => 2 + Math.floor(r() * 5));
  const roll = Array.from({ length: NJOBS }, () => Array.from({ length: 4 }, () => r()));
  function simulate(workers, failPct, retries) {
    const p = failPct / 100, queue = dur.map((_, j) => ({ j, a: 0, ready: 0 })), free = Array(workers).fill(0), events = [];
    while (queue.length) {
      let w = 0; for (let i = 1; i < workers; i++) if (free[i] < free[w]) w = i;
      const idx = queue.findIndex(q => q.ready <= free[w]);
      if (idx < 0) { free[w] = Math.min(...queue.map(q => q.ready)); continue; }
      const q = queue.splice(idx, 1)[0], start = free[w], end = start + dur[q.j];
      const fails = roll[q.j][q.a] < p, status = !fails ? 'ok' : q.a < retries ? 'retry' : 'dead';
      events.push({ w, job: q.j, attempt: q.a, start, end, status });
      free[w] = end; if (status === 'retry') queue.push({ j: q.j, a: q.a + 1, ready: end });
    }
    const makespan = Math.max(...events.map(e => e.end)), ok = events.filter(e => e.status === 'ok').length;
    const busy = events.reduce((s, e) => s + (e.end - e.start), 0);
    return { events, makespan, ok, retried: events.filter(e => e.status === 'retry').length, dead: events.filter(e => e.status === 'dead').length, util: busy / (workers * makespan), throughput: ok / makespan };
  }
  return { NJOBS, simulate };
})();
labs.async = (() => {
  const lab = $('#tp-async-lab'), lanes = $('#async-lanes'), axis = $('#async-axis'), out = $('#async-output'), runBtn = $('#async-run');
  const failIn = $('#async-fail'), failOut = $('#async-fail-out');
  let workers = 2, retries = 2, raf = 0, last = null, bound = false;
  function bind() {
    if (bound) return; bound = true;
    $$('[data-workers]', lab).forEach(b => b.addEventListener('click', () => { workers = +b.dataset.workers; $$('[data-workers]', lab).forEach(x => x.setAttribute('aria-pressed', String(x === b))); clear(`${workers} worker${workers > 1 ? 's' : ''} selected. Dispatch to run.`); }));
    $$('[data-retries]', lab).forEach(b => b.addEventListener('click', () => { retries = +b.dataset.retries; $$('[data-retries]', lab).forEach(x => x.setAttribute('aria-pressed', String(x === b))); clear(`Up to ${retries} ${retries === 1 ? 'retry' : 'retries'} per job. Dispatch to run.`); }));
    failIn.addEventListener('input', () => { failOut.textContent = failIn.value + '%'; });
    failIn.addEventListener('change', () => clear(`Failure rate ${failIn.value}%. Dispatch to run.`));
    runBtn.addEventListener('click', run);
    $('#async-reset').addEventListener('click', () => { last = null; clear('Cleared. Pick a configuration and dispatch the queue.'); });
  }
  function stop() { cancelAnimationFrame(raf); raf = 0; runBtn.disabled = false; }
  function clear(msg) { stop(); lanes.innerHTML = ''; axis.innerHTML = ''; out.className = 'lab-output'; out.textContent = msg; }
  function run() {
    stop(); bind();
    Explore.mark('labs', 'async');
    const cfg = { workers, retries, fail: +failIn.value }, res = QUEUE.simulate(cfg.workers, cfg.fail, cfg.retries);
    lanes.innerHTML = Array.from({ length: cfg.workers }, (_, w) => `<div class="lane"><span class="lane-label">W${w + 1}</span><div class="lane-track" data-w="${w}"></div></div>`).join('');
    axis.innerHTML = `<span>0</span><span>${res.makespan} time units</span>`;
    const blocks = res.events.map(e => {
      const el = document.createElement('div');
      el.className = 'blk' + (e.status === 'retry' ? ' retry' : e.status === 'dead' ? ' dead' : '');
      el.style.left = (e.start / res.makespan * 100) + '%'; el.style.width = ((e.end - e.start) / res.makespan * 100) + '%';
      el.textContent = e.status === 'dead' ? '×' : e.job + 1;
      el.title = `Job ${e.job + 1}, attempt ${e.attempt + 1}: ${e.status === 'ok' ? 'completed' : e.status === 'retry' ? 'failed, re-queued' : 'failed, retries used up'} (t ${e.start}–${e.end})`;
      $(`.lane-track[data-w="${e.w}"]`, lanes).appendChild(el); return { el, e };
    });
    const finish = () => {
      blocks.forEach(b => b.el.classList.add('on')); runBtn.disabled = false;
      let cmp = '';
      if (last && (last.workers !== cfg.workers || last.retries !== cfg.retries || last.fail !== cfg.fail)) {
        const d = res.makespan - last.makespan;
        cmp = `<br>Compared with your previous run (${last.workers} worker${last.workers > 1 ? 's' : ''}, ${last.retries} retries, ${last.fail}% failures, ${last.makespan} units): ${d === 0 ? 'the same drain time' : `${Math.abs(d)} units ${d < 0 ? 'faster' : 'slower'}`}.`;
      }
      last = { ...cfg, makespan: res.makespan };
      const bad = res.dead > 0;
      if (!bad && res.retried && cfg.fail >= 30) signal('recovered');
      out.className = 'lab-output' + (bad ? ' is-warn' : '');
      out.innerHTML = `<strong>${bad ? `QUEUE DRAINED · ${res.dead} JOB${res.dead > 1 ? 'S' : ''} FAILED FOR GOOD` : 'QUEUE DRAINED · ALL JOBS COMPLETED'}</strong>` +
        `<div class="lab-metrics"><div class="lab-metric"><b>${res.makespan}</b><span>Time to drain</span></div><div class="lab-metric"><b>${res.ok} / ${QUEUE.NJOBS}</b><span>Completed</span></div><div class="lab-metric"><b>${res.retried}</b><span>Re-queued attempts</span></div>` +
        `<div class="lab-metric"><b>${res.throughput.toFixed(2)}</b><span>Jobs per unit</span></div><div class="lab-metric"><b>${Math.round(res.util * 100)}%</b><span>Worker utilisation</span></div><div class="lab-metric"><b>${res.dead}</b><span>Dead-lettered</span></div></div>` +
        (res.dead ? 'Some jobs used every allowed attempt and failed. More retries would recover them at the cost of extra work.' : cfg.fail === 0 ? 'No failures at this rate, so the pool size alone sets the drain time.' : 'Every failed job was retried successfully. Compare the drain time with a smaller pool.') + cmp;
    };
    if (reduce()) { finish(); return; }
    runBtn.disabled = true; out.className = 'lab-output'; out.textContent = 'Dispatching jobs…';
    const dur = clamp(res.makespan * 70, 1200, 3200), t0 = performance.now();
    const tick = now => {
      const t = Math.min(1, (now - t0) / dur) * res.makespan;
      blocks.forEach(b => { if (b.e.start <= t) b.el.classList.add('on'); });
      if (now - t0 < dur) raf = requestAnimationFrame(tick); else { raf = 0; finish(); }
    };
    raf = requestAnimationFrame(tick);
  }
  return { start: bind, stop };
})();

/* 7c  BareMetalML: a real (tiny) pipeline — standardise, one-hot, polynomial, gradient descent */
const ML = (() => {
  const XR = 4, A = 0.55, B = -2.1, OFF = [-1.4, 1.8, -0.2], LR = 0.02, ITERS = 300;
  const r = mulberry32(7), rows = [];
  const gauss = () => { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  for (let i = 0; i < 60; i++) { const x = XR * r(), g = Math.floor(r() * 3); rows.push({ x, g, y: A * x * x + B * x + OFF[g] + 0.35 * gauss() }); }
  const idx = [...rows.keys()]; for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
  const train = idx.slice(0, 42), val = idx.slice(42);
  const feats = (row, c) => { const f = [row.x]; for (let d = 2; d <= c.deg; d++) f.push(Math.pow(row.x, d)); if (c.encode) f.push(row.g === 0 ? 1 : 0, row.g === 1 ? 1 : 0, row.g === 2 ? 1 : 0); else f.push(row.g); return f; };
  function fit(c) {
    const X = train.map(i => feats(rows[i], c)), y = train.map(i => rows[i].y), p = X[0].length, n = X.length;
    const mu = Array(p).fill(0), sd = Array(p).fill(1);
    if (c.scale) for (let j = 0; j < p; j++) { mu[j] = X.reduce((s, q) => s + q[j], 0) / n; sd[j] = Math.sqrt(X.reduce((s, q) => s + (q[j] - mu[j]) ** 2, 0) / n) || 1; }
    const tr = f => f.map((v, j) => (v - mu[j]) / sd[j]), Xt = X.map(tr);
    let w = Array(p).fill(0), b = 0, diverged = false;
    for (let it = 0; it < ITERS; it++) {
      const gw = Array(p).fill(0); let gb = 0;
      for (let i = 0; i < n; i++) { let e = b - y[i]; for (let j = 0; j < p; j++) e += w[j] * Xt[i][j]; gb += e; for (let j = 0; j < p; j++) gw[j] += e * Xt[i][j]; }
      b -= LR * 2 * gb / n; for (let j = 0; j < p; j++) w[j] -= LR * 2 * gw[j] / n;
      if (!isFinite(b) || Math.abs(b) > 1e6) { diverged = true; break; }
    }
    const pred = row => { const f = tr(feats(row, c)); let e = b; for (let j = 0; j < p; j++) e += w[j] * f[j]; return e; };
    const mse = ids => ids.reduce((s, i) => s + (pred(rows[i]) - rows[i].y) ** 2, 0) / ids.length;
    const my = y.reduce((a, q) => a + q, 0) / n, base = val.reduce((s, i) => s + (rows[i].y - my) ** 2, 0) / val.length;
    return { train: diverged ? Infinity : mse(train), val: diverged ? Infinity : mse(val), base, diverged, pred };
  }
  return { rows, train, val, fit, XR };
})();
labs.ml = (() => {
  const lab = $('#tp-ml-lab'), svg = $('#ml-svg'), out = $('#ml-output');
  const cfg = { scale: true, encode: false, deg: 1 }; let prev = null, bound = false;
  const COL = ['#b5f36b', '#d7a76a', '#9fb7d9'], W = 520, H = 250, L = 38, Rr = 12, T = 12, Bm = 28, YMIN = -4, YMAX = 5;
  const sx = x => L + x / ML.XR * (W - L - Rr), sy = y => T + (YMAX - y) / (YMAX - YMIN) * (H - T - Bm);
  const label = () => { $('[data-ml="scale"]', lab).textContent = 'Scaling: ' + (cfg.scale ? 'on' : 'off'); $('[data-ml="encode"]', lab).textContent = 'One-hot encoding: ' + (cfg.encode ? 'on' : 'off'); $('[data-ml="scale"]', lab).setAttribute('aria-pressed', String(cfg.scale)); $('[data-ml="encode"]', lab).setAttribute('aria-pressed', String(cfg.encode)); $$('[data-deg]', lab).forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.deg === cfg.deg))); };
  const f2 = v => isFinite(v) ? v.toFixed(2) : '∞';
  function draw(res) {
    let s = `<defs><clipPath id="ml-clip"><rect x="${L}" y="${T}" width="${W - L - Rr}" height="${H - T - Bm}"/></clipPath></defs>`;
    for (let t = -4; t <= 4; t += 2) s += `<line x1="${L}" x2="${W - Rr}" y1="${sy(t)}" y2="${sy(t)}" stroke="${t === 0 ? '#39443d' : '#1c2520'}"/><text x="${L - 6}" y="${sy(t) + 4}" text-anchor="end" fill="#7f8b82" font-size="11" font-family="DM Mono,monospace">${t}</text>`;
    for (let t = 0; t <= 4; t++) s += `<text x="${sx(t)}" y="${H - 9}" text-anchor="middle" fill="#7f8b82" font-size="11" font-family="DM Mono,monospace">${t}</text>`;
    s += `<g clip-path="url(#ml-clip)">`;
    if (!res.diverged) for (let g = 0; g < 3; g++) { let pts = ''; for (let x = 0; x <= ML.XR + 1e-9; x += 0.1) pts += `${sx(x).toFixed(1)},${sy(res.pred({ x, g })).toFixed(1)} `; s += `<polyline points="${pts}" fill="none" stroke="${COL[g]}" stroke-width="2" opacity=".85"/>`; }
    ML.train.forEach(i => { const q = ML.rows[i]; s += `<circle cx="${sx(q.x).toFixed(1)}" cy="${sy(q.y).toFixed(1)}" r="3.6" fill="${COL[q.g]}" opacity=".9"/>`; });
    ML.val.forEach(i => { const q = ML.rows[i]; s += `<circle cx="${sx(q.x).toFixed(1)}" cy="${sy(q.y).toFixed(1)}" r="3.8" fill="none" stroke="${COL[q.g]}" stroke-width="1.6"/>`; });
    s += `</g>`;
    if (res.diverged) s += `<text x="${W / 2}" y="${H / 2 - 6}" text-anchor="middle" fill="#e0806f" font-size="15" font-weight="600" font-family="Geist,sans-serif">Training diverged</text><text x="${W / 2}" y="${H / 2 + 14}" text-anchor="middle" fill="#a0aaa2" font-size="12" font-family="Geist,sans-serif">No curve to draw</text>`;
    svg.innerHTML = s;
  }
  function update(action) {
    const res = ML.fit(cfg);
    draw(res);
    if (res.diverged) signal('diverged');
    const nTr = (cfg.scale ? 1 : 0) + (cfg.encode ? 1 : 0) + (cfg.deg > 1 ? 1 : 0);
    $('#ml-transform').textContent = nTr ? `TRANSFORM (${nTr})` : 'TRANSFORM (0)'; $('#ml-transform').classList.toggle('active', nTr > 0);
    $('#ml-fit').textContent = res.diverged ? 'FIT: DIVERGED' : 'FIT'; $('#ml-fit').classList.toggle('bad', res.diverged); $('#ml-fit').classList.toggle('active', !res.diverged);
    $('#ml-score').textContent = res.diverged ? 'SCORE: ∞' : `SCORE ${f2(res.val)}`; $('#ml-score').classList.toggle('bad', res.diverged); $('#ml-score').classList.toggle('active', !res.diverged);
    let note;
    if (res.diverged) note = 'Gradient descent diverged: the features span very different ranges, so with a fixed learning rate each update overshoots more than the last. Turn scaling on.';
    else if (prev && action) {
      if (prev.diverged) note = `${action}. Training is stable again; validation error is ${f2(res.val)}.`;
      else { const d = res.val - prev.val; note = `${action}. Validation error ${f2(prev.val)} → ${f2(res.val)}${Math.abs(d) < 0.005 ? ' (no meaningful change).' : d < 0 ? ` (${Math.round(-d / prev.val * 100)}% lower).` : ` (${Math.round(d / prev.val * 100)}% higher).`}`; }
    } else note = `Current pipeline: ${cfg.scale ? 'scaling, ' : ''}${cfg.encode ? 'one-hot encoding, ' : ''}${cfg.deg > 1 ? `degree ${cfg.deg} polynomial, ` : ''}linear model. Change a step to compare.`;
    out.className = 'lab-output' + (res.diverged ? ' is-bad' : '');
    out.style.marginTop = '0';
    out.innerHTML = `<strong>${res.diverged ? 'FIT FAILED' : 'FIT COMPLETE'} · MEAN SQUARED ERROR</strong><div class="lab-metrics"><div class="lab-metric"><b>${f2(res.train)}</b><span>Train</span></div><div class="lab-metric"><b>${f2(res.val)}</b><span>Validation</span></div><div class="lab-metric"><b>${f2(res.base)}</b><span>Baseline</span></div></div>${esc(note)}<br><span class="mono">Baseline = always predicting the training mean. A useful pipeline beats it on validation data.</span>`;
    prev = res;
  }
  function change(fn, action) { fn(); label(); update(action); Explore.mark('labs', 'ml'); }
  function bind() {
    if (bound) return; bound = true; label(); update();
    $('[data-ml="scale"]', lab).addEventListener('click', () => change(() => cfg.scale = !cfg.scale, `Scaling ${!cfg.scale ? 'on' : 'off'}`));
    $('[data-ml="encode"]', lab).addEventListener('click', () => change(() => cfg.encode = !cfg.encode, `One-hot encoding ${!cfg.encode ? 'on' : 'off'}`));
    $$('[data-deg]', lab).forEach(b => b.addEventListener('click', () => { if (+b.dataset.deg === cfg.deg) return; change(() => cfg.deg = +b.dataset.deg, b.textContent.trim()); }));
    $('#ml-reset').addEventListener('click', () => { cfg.scale = true; cfg.encode = false; cfg.deg = 1; prev = null; label(); update(); });
  }
  return { start: bind, stop() {} };
})();
/* 7d  ErgoCare: transparent weighted index with contributions and an illustrative rule layer */
labs.ergo = (() => {
  const IN = [['ergo-posture', 'Posture strain', 0.45, 'a workstation and posture-break check'], ['ergo-load', 'Cognitive load', 0.25, 'workload pacing and task switching'], ['ergo-repeat', 'Repetitive activity', 0.30, 'micro-breaks and varied tasks']];
  const out = $('#ergo-output'), meter = $('#ergo-meter'); let bound = false;
  function update(user) {
    const vals = IN.map(([id]) => +$('#' + id).value);
    IN.forEach(([id], i) => $('#' + id + '-value').textContent = vals[i]);
    const parts = IN.map(([, , w], i) => vals[i] * w), score = Math.round(parts.reduce((a, b) => a + b, 0));
    meter.style.width = score + '%';
    const level = score < 35 ? 'LOW' : score < 65 ? 'MODERATE' : 'ELEVATED', total = parts.reduce((a, b) => a + b, 0);
    const top = parts.indexOf(Math.max(...parts));
    const share = i => total ? Math.round(parts[i] / total * 100) : 0;
    const rule = score < 20 ? 'Illustrative rule layer: nothing flagged at this level.' : `Illustrative rule layer: flags ${IN[top][3]}, because ${IN[top][1].toLowerCase()} contributes most.`;
    out.className = 'lab-output' + (score >= 65 ? ' is-warn' : ''); out.style.marginTop = '8px';
    out.innerHTML = `<strong>${level} SAMPLE INDEX · ${score} / 100</strong><div class="lab-metrics">${IN.map(([, n], i) => `<div class="lab-metric"><b>${Math.round(parts[i])}</b><span>${n}${total ? ` · ${share(i)}%` : ''}</span></div>`).join('')}</div>` +
      (total ? `Largest contributor: ${IN[top][1].toLowerCase()} (${share(top)}% of the index). ` : 'All inputs are at zero, so nothing contributes. ') + esc(rule);
    if (user) Explore.mark('labs', 'ergo');
  }
  function bind() { if (bound) return; bound = true; IN.forEach(([id]) => $('#' + id).addEventListener('input', () => update(true))); $('#ergo-reset').addEventListener('click', () => { $('#ergo-posture').value = 35; $('#ergo-load').value = 45; $('#ergo-repeat').value = 25; update(false); }); update(false); }
  return { start: bind, stop() {} };
})();

/* 8 ── capabilities: stack lens + technology inspector ─────────────────── */
const TECH = {
  'Python': ['Primary implementation language across backend services, ML tooling and automation.', ['async', 'ml', 'ergo'], []],
  'Java': ['Additional programming language in the core engineering toolkit.', [], []],
  'SQL': ['Relational querying and data access across application backends.', [], []],
  'C': ['Low-level programming foundation.', [], []],
  'NumPy': ['Numerical foundation for BareMetalML and custom model components.', ['ml'], []],
  'Pandas': ['Data preparation and tabular analysis.', [], []],
  'scikit-learn': ['Reference point for estimator and transformer API design.', ['ml'], []],
  'TensorFlow': ['Deep learning framework in the ML toolkit.', [], []],
  'PyTorch': ['Deep learning framework in the ML toolkit.', [], []],
  'XGBoost': ['Used in the ErgoCare AI risk-prediction pipeline.', ['ergo'], []],
  'RAG': ['Retrieval-augmented generation for contextual, explainable responses.', ['ergo'], []],
  'FastAPI': ['API layer for the campus navigation platform and backend services.', ['campus', 'async'], ['research']],
  'REST APIs': ['Service interfaces for navigation, QR detection and event management.', ['campus'], ['research']],
  'Redis': ['Queue backend for AsyncForge.', ['async'], []],
  'PostgreSQL': ['Persistent task and application data storage.', ['async'], []],
  'DuckDB': ['Data storage and query component in the campus navigation platform.', ['campus'], ['research']],
  'React': ['Frontend framework used for the campus navigation platform.', ['campus'], ['research']],
  'JavaScript': ['Browser-side application logic.', [], ['industry']],
  'HTML / CSS': ['Semantic structure and responsive interface styling.', [], ['industry']],
  'Mapbox': ['Map rendering and geographic interaction in campus navigation.', ['campus'], ['research']],
  'Git': ['Version control for collaborative software development.', [], []],
  'GitHub': ['Repository hosting and collaboration workflow.', [], []],
  'Linux': ['Development and systems tooling.', [], []],
  'Docker': ['Containerization tooling.', [], []],
  'Data structures': ['Core foundations for efficient software.', [], []],
  'Algorithms': ['Problem-solving foundations, including A* pathfinding.', ['campus'], ['research']],
  'Operating systems': ['Core computer science foundation.', [], []],
  'DBMS': ['Data modelling and database fundamentals.', [], []],
  'Computer networks': ['Core systems and connectivity foundation.', [], []],
  'Distributed systems': ['Concepts applied in queueing and worker-based execution.', ['async'], []]
};
const EXP_TITLES = { research: 'Research Assistant Intern', industry: 'Frontend Developer Intern', leadership: 'Media Head' };
(() => {
  const list = $('#skill-list'), insp = $('#skill-inspector'), count = $('#tech-count');
  const skills = $$('.skill', list); let lens = null, selected = null;
  const renderCount = () => { count.textContent = Explore.summary().techs; skills.forEach(s => s.classList.toggle('is-explored', Explore.has('techs', s.textContent.trim()))); };
  const groupOf = s => s.closest('.skill-group').dataset.group;
  function inspect(btn) {
    const name = btn.textContent.trim(), t = TECH[name] || ['Part of the technical toolkit.', [], []];
    skills.forEach(s => s.setAttribute('aria-pressed', String(s === btn))); selected = btn;
    const links = [...t[1].map(m => `<a href="#mission-${m}">${esc(MISSIONS[m].title)}</a>`), ...t[2].map(e => `<a href="#exp-${e}">${esc(EXP_TITLES[e])}</a>`)];
    insp.innerHTML = `<b>${esc(name.toUpperCase())}</b>${esc(t[0])}` + (links.length ? `<div class="inspector-links"><span>Used in</span>${links.join('')}</div>` : `<div class="inspector-links"><span>Part of the working toolkit; not tied to a showcased mission.</span></div>`);
    Explore.mark('techs', name); Explore.mark('areas', groupOf(btn));
  }
  skills.forEach(s => s.addEventListener('click', () => inspect(s)));
  function setLens(id) {
    lens = lens === id ? null : id;
    $$('[data-lens]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lens === lens)));
    list.classList.toggle('lens-on', !!lens);
    let n = 0;
    skills.forEach(s => { const lit = !!lens && (TECH[s.textContent.trim()]?.[1] || []).includes(lens); s.classList.toggle('is-lit', lit); if (lit) n++; });
    if (lens) insp.innerHTML = `<b>STACK: ${esc(MISSIONS[lens].title.toUpperCase())}</b>${n} of the technologies below appear in this mission. The rest are not part of it.<div class="inspector-links"><a href="#mission-${lens}">Open this mission</a></div>`;
    else insp.innerHTML = '<b>TECHNOLOGY INSPECTOR</b>Select a technology to see its role and where it is used.';
    skills.forEach(s => s.setAttribute('aria-pressed', 'false'));
  }
  $$('[data-lens]').forEach(b => b.addEventListener('click', () => setLens(b.dataset.lens)));
  Explore.on(renderCount); renderCount();
})();

/* 9 ── experience accordion ────────────────────────────────────────────── */
const roleOf = id => id.replace('exp-', '');
function setExpOpen(row, open, user) {
  const btn = $('.exp-toggle', row); if (!btn) return;
  row.classList.toggle('is-open', open); btn.setAttribute('aria-expanded', String(open));
  if (open && user) { row.classList.add('is-explored'); Explore.mark('roles', roleOf(row.id)); }
}
$$('.exp-row.is-collapsible').forEach(row => $('.exp-toggle', row).addEventListener('click', () => setExpOpen(row, !row.classList.contains('is-open'), true)));
function openExperience(id) {
  const row = document.getElementById(id); if (!row || !row.classList.contains('exp-row')) return false;
  if (row.classList.contains('is-collapsible') && !row.classList.contains('is-open')) setExpOpen(row, true, true);
  else if (row.classList.contains('is-collapsible')) { row.classList.add('is-explored'); Explore.mark('roles', roleOf(id)); }
  const target = $('.exp-toggle', row) || $('h3', row);
  const behavior = reduce() ? 'auto' : 'smooth';
  row.scrollIntoView({ behavior, block: 'center' });
  afterScroll(() => { if (target && !target.matches('button')) target.setAttribute('tabindex', '-1'); target && target.focus({ preventScroll: true }); row.classList.remove('is-arrived'); void row.offsetWidth; row.classList.add('is-arrived'); setTimeout(() => row.classList.remove('is-arrived'), 1600); });
  setHash('#' + id);
  return true;
}

/* 10 ── contact: debrief + email draft ─────────────────────────────────── */
const EMAIL = 'askari.abidi.2005@gmail.com';
function copyText(text, okMsg) {
  const fallback = () => { const ta = document.createElement('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) { } ta.remove(); toast(ok ? okMsg : `Could not copy automatically: ${text}`); };
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(() => toast(okMsg), fallback); else fallback();
}
function renderDebrief() {
  const s = Explore.summary(), g = id => s.groups.find(x => x.id === id);
  const opened = MISSION_IDS.filter(m => Explore.has('missions', m)), unopened = MISSION_IDS.filter(m => !Explore.has('missions', m));
  const labsRun = g('labs').done;
  const txt = $('#debrief-text'), next = $('#debrief-next');
  if (!opened.length) txt.textContent = 'You have not opened a mission yet. Each one has a lab you can run in under a minute.';
  else if (!unopened.length) txt.textContent = `You opened all four missions, ran ${labsRun} of 4 labs and inspected ${s.techs} ${s.techs === 1 ? 'technology' : 'technologies'}. Thanks for taking the time.`;
  else txt.textContent = `You opened ${opened.length} of 4 missions, ran ${labsRun} ${labsRun === 1 ? 'lab' : 'labs'} and inspected ${s.techs} ${s.techs === 1 ? 'technology' : 'technologies'}.`;
  next.innerHTML = unopened.length ? `<span>Still to see</span>${unopened.map(m => `<a href="#mission-${m}">${esc(MISSIONS[m].title)}</a>`).join('')}` : '';
  const mention = $('#mention').checked && opened.length;
  const body = `Hi Askari,\n\n\n\n` + (mention ? `---\nI explored on your portfolio: ${opened.map(m => MISSIONS[m].title + (Explore.has('labs', m) ? ' (ran the lab)' : '')).join(', ')}.\n` : '');
  const href = `mailto:${EMAIL}?subject=${encodeURIComponent('Hello from your portfolio')}&body=${encodeURIComponent(body).replace(/%0A/g, '%0D%0A')}`;
  $('#compose').href = href;
}
$('#mention').addEventListener('change', renderDebrief);
$('#copy-email').addEventListener('click', () => copyText(EMAIL, 'Email address copied'));

/* 11 ── exploration log (the command palette is now the Command Center, command.js) ── */
const chip = $('#explore-chip'), logEl = $('#explore-log');
function renderLog() {
  const s = Explore.summary();
  $('#explore-pct').textContent = s.pct + '%'; $('#explore-bar').style.transform = `scaleX(${s.pct / 100})`;
  chip.setAttribute('aria-label', `Exploration progress ${s.pct} percent. Open the log.`);
  $('#explore-rows').innerHTML = s.groups.map(g => `<div class="log-row"><span>${g.label}</span><b>${g.done} / ${g.total}</b><div class="meter" aria-hidden="true"><i style="width:${g.done / g.total * 100}%"></i></div></div>`).join('') + `<div class="log-row"><span>Technologies inspected</span><b>${s.techs} / ${Object.keys(TECH).length}</b></div>`;
  $('#explore-storage').textContent = Explore.persistent ? 'Saved in this browser' : 'Not saved: storage is blocked';
}
function openLog() { logEl.hidden = false; chip.setAttribute('aria-expanded', 'true'); }
function closeLog(restore) { if (logEl.hidden) return; logEl.hidden = true; chip.setAttribute('aria-expanded', 'false'); if (restore) chip.focus(); }
chip.addEventListener('click', () => logEl.hidden ? openLog() : closeLog());
document.addEventListener('click', e => { if (!logEl.hidden && !e.target.closest('.explore-wrap')) closeLog(); });
$('#explore-reset').addEventListener('click', () => { Explore.reset(); toast('Exploration progress reset'); });
addEventListener('keydown', e => { if (e.key === 'Escape' && !logEl.hidden) closeLog(true); });

/* 12 ── boot ────────────────────────────────────────────────────────────── */
Explore.on(d => { renderLog(); renderExplored(); renderStatuses(); renderDebrief(); if (d.group === 'reset') { $$('.exp-row').forEach(r => r.classList.remove('is-explored')); } });
renderLog(); renderExplored(); renderStatuses(); renderDebrief();
setDomain('all', false);
function routeFromHash() {
  const id = decodeURIComponent(location.hash.slice(1)); if (!id) return;
  if (id.startsWith('mission-') && MISSIONS[id.slice(8)]) { openMission(id.slice(8)); return; }
  if (id.startsWith('exp-')) { openExperience(id); return; }
  if (SECTION_IDS.includes(id) && id !== 'top') jumpTo(document.getElementById(id), { flash: false });
}
addEventListener('hashchange', routeFromHash);
layoutTrajectory(); frame();
if (location.hash) addEventListener('load', routeFromHash, { once: true });

// Navigation surface used by the Command Center (command.js). These are the same functions the nav,
// dock and mission buttons call, so a command behaves exactly like clicking the control it stands for.
const nav = {
  route, jumpTo, afterScroll, copyText, toast, openLog, closeLog, openExperience, openMission, closeMission, setDomain,
  missionIds: MISSION_IDS, current: () => current, activeSector: () => activeSector, reduced: reduce, email: EMAIL,
  stepMission(dir) { if (!current) return false; const n = MISSION_IDS.length; return openMission(MISSION_IDS[(MISSION_IDS.indexOf(current) + dir + n) % n], { keepTab: true }); }
};
window.AAPortfolio = { nav, tech: TECH, missions: MISSIONS, explore: Explore, campus: { search: CAMPUS.search, nodes: CAMPUS.NODES.map(n => n[0]), edges: CAMPUS.edges }, queue: QUEUE, ml: ML };
})();
