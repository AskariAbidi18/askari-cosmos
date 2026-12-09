/* ═══════════════════════════════════════════════════════════════════════════
   Knowledge Constellation
   An explorable graph of the skills, tools, projects and experience that are
   already on this page. Independent of the (locked) Three.js module: it only
   draws its own SVG and talks to the interaction layer through window.AAPortfolio.

   Every node and every connection below is taken from content elsewhere on the
   page (project cards, the technology inspector, experience entries).
   Edge types
     uses     solid   – used together in a project or role
     concept  dashed  – a conceptual relationship (e.g. SQL → PostgreSQL)
     member   faint   – belongs to an area of the technical profile
   ═══════════════════════════════════════════════════════════════════════════ */
(() => {
'use strict';
const AA = window.AAPortfolio;
const stage = document.getElementById('cx-stage');
if (!AA || !stage) return;

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const reduceMQ = matchMedia('(prefers-reduced-motion: reduce)');
const reduce = () => reduceMQ.matches;
const NS = 'http://www.w3.org/2000/svg';
const el = (name, attrs = {}, parent) => { const n = document.createElementNS(NS, name); for (const k in attrs) n.setAttribute(k, attrs[k]); if (parent) parent.appendChild(n); return n; };
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function setHash(h) { try { history.replaceState(null, '', h); } catch (e) { /* file:// sandboxes */ } }

/* 1 ── data ────────────────────────────────────────────────────────────── */
const TECH = AA.tech, MISSIONS = AA.missions, Explore = AA.explore;
const GROUPS = [
  { id: 'languages',   label: 'Languages',        color: '#b5f36b', items: ['Python', 'Java', 'SQL', 'C'] },
  { id: 'ml',          label: 'Machine learning', color: '#e08fb2', items: ['NumPy', 'Pandas', 'scikit-learn', 'TensorFlow', 'PyTorch', 'XGBoost', 'RAG'] },
  { id: 'backend',     label: 'Backend',          color: '#7fb4e8', items: ['FastAPI', 'REST APIs', 'Redis', 'PostgreSQL', 'DuckDB'] },
  { id: 'frontend',    label: 'Frontend',         color: '#b69fe0', items: ['React', 'JavaScript', 'HTML / CSS', 'Mapbox'] },
  { id: 'tooling',     label: 'Tooling',          color: '#6fd0c0', items: ['Git', 'GitHub', 'Linux', 'Docker'] },
  { id: 'foundations', label: 'Foundations',      color: '#cfc9b8', items: ['Data structures', 'Algorithms', 'Operating systems', 'DBMS', 'Computer networks', 'Distributed systems'] }
];
const STAR = '#eef4e4', AMBER = '#d7a76a', GREEN = '#b5f36b';

const NODES = [];
const byId = {};
const add = n => { n.edges = []; byId[n.id] = n; NODES.push(n); return n; };

GROUPS.forEach(g => add({ id: 'g-' + g.id, type: 'hub', label: g.label, group: g.id, color: g.color, r: 14, members: g.items.map(t => 't-' + slug(t)) }));
GROUPS.forEach(g => g.items.forEach(t => add({ id: 't-' + slug(t), type: 'tech', label: t, group: g.id, color: g.color, r: 5, desc: (TECH[t] || ['Part of the technical toolkit.'])[0] })));

const PROJECTS = {
  campus: { desc: 'A full-stack navigation platform for a university campus. A hand-modelled graph of walkable paths is routed with custom A* and Haversine distance, behind modular REST APIs for navigation, QR-based location detection and events.', date: 'MAY – OCT 2026', fact: 'Custom A* over a modelled campus graph', cta: 'Open the mission and run the route lab' },
  async:  { desc: 'A distributed task processing framework with worker pools, Redis-backed queues, configurable retries and PostgreSQL persistence, plus a pluggable middleware layer for existing applications.', date: 'JUL 2026 – PRESENT', fact: 'Concurrent workers, retry-aware execution', cta: 'Open the mission and run the worker simulation' },
  ml:     { desc: 'A scikit-learn-inspired machine learning framework written from scratch with only NumPy. Reusable BaseModel and BaseTransformer abstractions, plus scaling, encoding, polynomial features and train–test splitting.', date: 'JUN 2025 – JUL 2026', fact: '70+ organic downloads on PyPI', cta: 'Open the mission and build a pipeline' },
  ergo:   { desc: 'Predicts musculoskeletal risk from questionnaire data using engineered features like the Posture Risk Index and Cognitive Load Score, with transparent recommendations from ML, rules and RAG.', date: 'JUN 2025 – JUL 2026', fact: '94% accuracy across 60+ participants', cta: 'Open the mission and test the risk model' }
};
Object.keys(PROJECTS).forEach(k => add({ id: 'p-' + k, type: 'project', label: MISSIONS[k].title, short: MISSIONS[k].short, group: MISSIONS[k].domain, color: STAR, r: 11, ...PROJECTS[k], href: '#mission-' + k }));

add({ id: 'e-research', type: 'exp', label: 'Research Assistant Intern', short: 'Research Internship', color: AMBER, r: 9, date: 'MAY – OCT 2026', org: 'CHRIST University / Centre for Research', href: '#exp-research', cta: 'Open this experience entry',
  desc: 'Designed a full-stack campus navigation platform with React, FastAPI, Mapbox and DuckDB. Built a graph routing engine with NetworkX, A* pathfinding and Haversine distance. Shipped REST APIs for navigation, QR-based location detection and event management.' });
add({ id: 'e-industry', type: 'exp', label: 'Frontend Developer Intern', short: 'Frontend Internship', color: AMBER, r: 9, date: 'APR – MAY 2025', org: 'iLogic Web Consultancies / Noida', href: '#exp-industry', cta: 'Open this experience entry',
  desc: 'Migrated a WordPress blog to static HTML, cutting page load time by roughly 30–40%. Built responsive pages in HTML, CSS and JavaScript and fixed frontend issues with a team of developers.' });

const CONCEPTS = [
  ['c-astar', 'A*', 'foundations', 'A* pathfinding', 'Custom A* routes the hand-modelled campus graph in the Campus Navigation Platform. Its route lab lets you compare A* with Dijkstra on a simulated graph.'],
  ['c-haversine', 'Haversine', 'foundations', 'Haversine distance', 'Great-circle distance between coordinates, used together with A* in the campus routing engine.'],
  ['c-networkx', 'NetworkX', 'backend', 'NetworkX', 'Graph tooling in the campus platform’s routing engine.'],
  ['c-pypi', 'PyPI', 'tooling', 'PyPI', 'BareMetalML is published on PyPI and has 70+ organic downloads.'],
  ['c-features', 'Feature engineering', 'ml', 'Feature engineering', 'ErgoCare AI predicts risk from engineered features such as the Posture Risk Index and Cognitive Load Score.']
];
CONCEPTS.forEach(([id, label, group, title, desc]) => add({ id, type: 'concept', label, title, group, color: GROUPS.find(g => g.id === group).color, r: 6, desc }));

const T = n => 't-' + slug(n);
const EDGE_DEFS = [
  // Campus Navigation Platform
  ['p-campus', T('React'), 'uses', 'The frontend framework for the navigation interface.'],
  ['p-campus', T('FastAPI'), 'uses', 'Serves the navigation, QR-location and event APIs.'],
  ['p-campus', T('REST APIs'), 'uses', 'Modular REST APIs for navigation, QR-based location detection and events.'],
  ['p-campus', T('Mapbox'), 'uses', 'Renders the map and handles geographic interaction.'],
  ['p-campus', T('DuckDB'), 'uses', 'Data storage and query component.'],
  ['p-campus', 'c-networkx', 'uses', 'Part of the graph routing engine.'],
  ['p-campus', 'c-astar', 'uses', 'Custom A* finds routes across the modelled campus graph.'],
  ['p-campus', 'c-haversine', 'uses', 'Distance measure used when routing across the campus graph.'],
  ['c-astar', 'c-haversine', 'uses', 'Routing combines A* with Haversine (great-circle) distance.'],
  ['c-astar', T('Algorithms'), 'concept', 'Algorithms foundations include A* pathfinding.'],
  [T('Algorithms'), T('Data structures'), 'concept', 'Both are core foundations for efficient software.'],
  [T('FastAPI'), T('REST APIs'), 'uses', 'FastAPI is the API layer behind the service interfaces.'],
  // AsyncForge
  ['p-async', T('Python'), 'uses', 'AsyncForge is implemented in Python.'],
  ['p-async', T('FastAPI'), 'uses', 'Part of the AsyncForge stack.'],
  ['p-async', T('Redis'), 'uses', 'Redis-backed queues hold the pending tasks.'],
  ['p-async', T('PostgreSQL'), 'uses', 'Persists task state.'],
  ['p-async', T('Distributed systems'), 'uses', 'Queueing and worker-based execution apply these concepts.'],
  [T('Python'), T('FastAPI'), 'concept', 'FastAPI is a Python framework; the two are used together in AsyncForge.'],
  // BareMetalML
  ['p-ml', T('Python'), 'uses', 'BareMetalML is written in Python.'],
  ['p-ml', T('NumPy'), 'uses', 'The framework is built on NumPy alone.'],
  ['p-ml', T('scikit-learn'), 'uses', 'The reference point for its estimator and transformer API design.'],
  ['p-ml', 'c-pypi', 'uses', 'Published on PyPI: 70+ organic downloads.'],
  [T('Python'), T('NumPy'), 'concept', 'NumPy is a Python library; the two are used together in BareMetalML.'],
  // ErgoCare AI
  ['p-ergo', T('Python'), 'uses', 'ErgoCare AI is built in Python.'],
  ['p-ergo', T('XGBoost'), 'uses', 'Used in the risk-prediction pipeline.'],
  ['p-ergo', T('RAG'), 'uses', 'Retrieval-augmented generation supports contextual, explainable recommendations.'],
  ['p-ergo', 'c-features', 'uses', 'Engineered features such as the Posture Risk Index and Cognitive Load Score.'],
  // Experience
  ['e-research', 'p-campus', 'uses', 'Designed and built during this internship (May – Oct 2026).'],
  ['e-research', T('React'), 'uses', 'Used to design the full-stack platform.'],
  ['e-research', T('FastAPI'), 'uses', 'Used to design the full-stack platform.'],
  ['e-research', T('Mapbox'), 'uses', 'Used to design the full-stack platform.'],
  ['e-research', T('DuckDB'), 'uses', 'Used to design the full-stack platform.'],
  ['e-research', T('REST APIs'), 'uses', 'Shipped REST APIs for navigation, QR detection and events.'],
  ['e-research', 'c-networkx', 'uses', 'Part of the graph routing engine built here.'],
  ['e-research', 'c-astar', 'uses', 'A* pathfinding in the graph routing engine.'],
  ['e-research', 'c-haversine', 'uses', 'Haversine distance in the graph routing engine.'],
  ['e-industry', T('JavaScript'), 'uses', 'Responsive pages built in HTML, CSS and JavaScript.'],
  ['e-industry', T('HTML / CSS'), 'uses', 'Migrated a WordPress blog to static HTML; built responsive pages.'],
  // Conceptual
  [T('JavaScript'), T('React'), 'concept', 'React is a JavaScript library for building interfaces.'],
  [T('Git'), T('GitHub'), 'concept', 'GitHub hosts repositories managed with Git.'],
  [T('SQL'), T('PostgreSQL'), 'concept', 'PostgreSQL is a relational database queried with SQL.'],
  [T('SQL'), T('DuckDB'), 'concept', 'DuckDB is queried with SQL.'],
  [T('SQL'), T('DBMS'), 'concept', 'Relational querying builds on database fundamentals.']
];
const EDGES = [];
function link(a, b, type, note) {
  if (!byId[a] || !byId[b]) { console.warn('constellation: unknown edge', a, b); return; }
  const e = { a: byId[a], b: byId[b], type, note, id: EDGES.length };
  EDGES.push(e); e.a.edges.push(e); e.b.edges.push(e);
}
EDGE_DEFS.forEach(d => link(...d));
NODES.filter(n => n.type === 'tech').forEach(n => link('g-' + n.group, n.id, 'member', ''));
Object.keys(TECH).forEach(k => { if (!byId[T(k)]) console.warn('constellation: technology without a node', k); });

const other = (e, n) => e.a === n ? e.b : e.a;
NODES.forEach(n => { n.deg = n.edges.filter(e => e.type !== 'member').length; if (n.type === 'tech') n.r = 5 + Math.min(3.5, n.deg * 0.75); });
const KIND = { hub: 'Area', project: 'Project', exp: 'Experience', tech: 'Technology', concept: 'Concept' };
const groupLabel = id => (GROUPS.find(g => g.id === id) || {}).label || id;
const nodeName = n => n.type === 'concept' && n.title ? n.title : n.label;

const THREADS = [
  { label: 'Python → FastAPI → AsyncForge → Redis', ids: [T('Python'), T('FastAPI'), 'p-async', T('Redis')] },
  { label: 'A* → Haversine → Campus Navigation → Research internship', ids: ['c-astar', 'c-haversine', 'p-campus', 'e-research'] },
  { label: 'Feature engineering → ErgoCare AI → XGBoost', ids: ['c-features', 'p-ergo', T('XGBoost')] },
  { label: 'NumPy → BareMetalML → PyPI', ids: [T('NumPy'), 'p-ml', 'c-pypi'] }
];
THREADS.forEach(t => t.ids.forEach((id, i) => { if (i && !EDGES.some(e => (e.a.id === id && e.b.id === t.ids[i - 1]) || (e.b.id === id && e.a.id === t.ids[i - 1]))) console.warn('constellation: thread step is not an edge', t.label, id); }));

/* 2 ── SVG scaffolding ─────────────────────────────────────────────────── */
const svg = $('#cx-svg');
const defs = el('defs', {}, svg);
const colors = [...new Set(NODES.map(n => n.color).concat([GREEN]))];
colors.forEach(c => { const g = el('radialGradient', { id: 'cxg-' + c.slice(1) }, defs); el('stop', { offset: '0', 'stop-color': c, 'stop-opacity': '.5' }, g); el('stop', { offset: '.45', 'stop-color': c, 'stop-opacity': '.12' }, g); el('stop', { offset: '1', 'stop-color': c, 'stop-opacity': '0' }, g); });
const starsFar = el('g', { class: 'cx-stars far' }, svg), starsNear = el('g', { class: 'cx-stars near' }, svg);
const world = el('g', { class: 'cx-world' }, svg);
const edgeLayer = el('g', { class: 'cx-edges' }, world), nodeLayer = el('g', { class: 'cx-nodes' }, world);

EDGES.forEach(e => {
  e.line = el('path', { class: 'cx-edge ' + e.type }, edgeLayer);
  e.flow = el('path', { class: 'cx-flow' }, edgeLayer);
  e.bend = ((e.a.id.length * 7 + e.b.id.length * 13 + e.id) % 2 ? 1 : -1) * (e.type === 'member' ? 0.06 : 0.11);
});

NODES.forEach(n => {
  const g = n.g = el('g', { class: 'cx-node t-' + n.type, tabindex: '-1', role: 'button', 'aria-pressed': 'false', 'data-id': n.id }, nodeLayer);
  n.body = el('g', { class: 'body' }, g);
  const b = n.body, c = n.color;
  n.ripple = el('circle', { class: 'ripple', r: n.r, stroke: c, fill: 'none' }, b);
  el('circle', { class: 'halo', r: n.r * (n.type === 'tech' ? 3.4 : 3.8), fill: `url(#cxg-${c.slice(1)})` }, b);
  if (n.type === 'hub') {
    el('circle', { class: 'orbit', r: n.r + 7, fill: 'none', stroke: c }, b);
    el('circle', { class: 'core', r: n.r, fill: '#0b100d', stroke: c, 'stroke-width': 1.6 }, b);
    el('circle', { r: 4.2, fill: c }, b);
  } else if (n.type === 'project') {
    el('circle', { class: 'orbit', r: n.r + 7, fill: 'none', stroke: GREEN }, b);
    el('circle', { class: 'core', r: n.r, fill: '#0b100d', stroke: GREEN, 'stroke-width': 1.8 }, b);
    el('circle', { r: 4.6, fill: STAR }, b);
  } else if (n.type === 'exp') {
    el('rect', { class: 'core', x: -n.r * .78, y: -n.r * .78, width: n.r * 1.56, height: n.r * 1.56, transform: 'rotate(45)', fill: '#0b100d', stroke: c, 'stroke-width': 1.7 }, b);
    el('circle', { r: 2.4, fill: c }, b);
  } else if (n.type === 'concept') {
    el('circle', { class: 'core', r: n.r, fill: '#0b100d', stroke: c, 'stroke-width': 1.5 }, b);
    el('circle', { r: 1.9, fill: c }, b);
  } else {
    const s = n.r * 2.5;
    el('path', { class: 'spark', d: `M${-s} 0H${s}M0 ${-s}V${s}`, stroke: c }, b);
    el('circle', { class: 'core', r: n.r, fill: c }, b);
  }
  n.mark = el('rect', { class: 'visit', x: n.r * .55, y: -n.r * 1.25 - 3, width: 4, height: 4 }, b);
  el('circle', { class: 'hit', r: Math.max(15, n.r + 8), fill: 'transparent' }, b);
  n.text = el('text', { class: 'cx-label ' + (n.type === 'hub' ? 'hub' : ''), 'text-anchor': 'middle' }, g);
  n.text.textContent = n.type === 'hub' ? n.label.toUpperCase() : (n.short || n.label);
  n.labelW = n.text.textContent.length * (n.type === 'hub' ? 7.4 : 6.1) + 6;
  g.setAttribute('aria-label', `${n.text.textContent}, ${KIND[n.type].toLowerCase()}, ${n.members ? n.members.length : n.deg} connections`);
});

// two static star layers, generated in pixel space whenever the stage is sized (parallax follows the camera; nothing animates by itself)
function seedStars() {
  const rng = mulberry32(11);
  const mk = (layer, n, rmax, a) => {
    layer.textContent = '';
    for (let i = 0; i < n; i++) el('circle', { cx: (rng() * W * 1.4 - W * .2).toFixed(1), cy: (rng() * H * 1.4 - H * .2).toFixed(1), r: (0.45 + rng() * rmax).toFixed(2), fill: rng() > .82 ? GREEN : '#dfe9dc', opacity: (a * (.35 + rng() * .65)).toFixed(2) }, layer);
  };
  mk(starsFar, 120, .55, .5); mk(starsNear, 60, .95, .75);
}

/* 3 ── layout (seeded force simulation, no external library) ───────────── */
let W = 800, H = 600;
const cam = { x: 0, y: 0, k: 1 };
function layout() {
  const rng = mulberry32(4);
  const cx = W / 2, cy = H / 2, pad = 34;
  const ring = ['languages', 'ml', 'backend', 'foundations', 'frontend', 'tooling'];
  const rx = W * 0.42, ry = H * 0.365;
  NODES.forEach(n => {
    n.vx = n.vy = 0;
    if (n.type === 'hub') { const i = ring.indexOf(n.group), t = -Math.PI / 2 + i * Math.PI * 2 / ring.length; n.x = cx + rx * Math.cos(t); n.y = cy + ry * Math.sin(t); n.pin = true; n.hubAngle = t; }
    else { n.pin = false; }
  });
  NODES.forEach(n => {
    if (n.pin) return;
    const h = byId['g-' + n.group];
    if (n.type === 'tech' && h) { const t = h.hubAngle + (rng() - .5) * 1.6, d = 50 + rng() * 40; n.x = h.x + Math.cos(t) * d - Math.cos(h.hubAngle) * 20; n.y = h.y + Math.sin(t) * d - Math.sin(h.hubAngle) * 20; }
    else { n.x = cx + (rng() - .5) * W * .3; n.y = cy + (rng() - .5) * H * .3; }
  });
  for (let i = 0; i < 700; i++) tick(1 - i / 700 * .96, pad);
  NODES.forEach(n => { n.vx = n.vy = 0; });
}
const LEN = { member: 78, uses: 118, concept: 150 }, KS = { member: .04, uses: .03, concept: .012 };
function tick(alpha, pad = 34) {
  const N = NODES.length;
  for (let i = 0; i < N; i++) {
    const a = NODES[i];
    for (let j = i + 1; j < N; j++) {
      const b = NODES[j];
      let dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
      if (d2 < 0.01) { dx = Math.random() - .5; dy = Math.random() - .5; d2 = .5; }
      const d = Math.sqrt(d2), min = a.r + b.r + 34;
      let f = 6200 / (d2 + 220);
      if (d < min) f += (min - d) * .5;
      f *= alpha; const fx = dx / d * f, fy = dy / d * f;
      if (!a.pin && !a.drag) { a.vx -= fx; a.vy -= fy; }
      if (!b.pin && !b.drag) { b.vx += fx; b.vy += fy; }
    }
  }
  EDGES.forEach(e => {
    const a = e.a, b = e.b, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
    const f = (d - LEN[e.type]) * KS[e.type] * (.35 + alpha * .65), fx = dx / d * f, fy = dy / d * f;
    if (!a.pin && !a.drag) { a.vx += fx; a.vy += fy; }
    if (!b.pin && !b.drag) { b.vx -= fx; b.vy -= fy; }
  });
  NODES.forEach(n => {
    if (n.pin || n.drag) return;
    const g = n.type === 'tech' ? .002 : .012;
    n.vx += (W / 2 - n.x) * g * alpha; n.vy += (H / 2 - n.y) * g * alpha;
    n.vx *= .8; n.vy *= .8;
    n.x = clamp(n.x + n.vx, pad, W - pad); n.y = clamp(n.y + n.vy, pad + 6, H - pad - 8);
  });
}

/* 4 ── drawing ─────────────────────────────────────────────────────────── */
function edgePath(e) {
  const a = e.a, b = e.b, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
  const mx = (a.x + b.x) / 2 - dy / d * d * e.bend, my = (a.y + b.y) / 2 + dx / d * d * e.bend;
  return `M${a.x.toFixed(1)} ${a.y.toFixed(1)}Q${mx.toFixed(1)} ${my.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
}
function drawNode(n) { n.g.setAttribute('transform', `translate(${n.x.toFixed(1)} ${n.y.toFixed(1)})`); }
function drawEdges(list) { (list || EDGES).forEach(e => { const d = edgePath(e); e.line.setAttribute('d', d); e.flow.setAttribute('d', d); }); }
function drawAll() { NODES.forEach(drawNode); drawEdges(); }
function applyCamera() {
  world.setAttribute('transform', `translate(${cam.x.toFixed(2)} ${cam.y.toFixed(2)}) scale(${cam.k.toFixed(4)})`);
  const s = Math.pow(cam.k, -0.45).toFixed(4);                       // stars grow slower than the map: zoom reveals, it does not bloat
  NODES.forEach(n => { n.body.setAttribute('transform', `scale(${s})`); });
  starsFar.setAttribute('transform', `translate(${(cam.x * .1).toFixed(1)} ${(cam.y * .1).toFixed(1)})`);
  starsNear.setAttribute('transform', `translate(${(cam.x * .28).toFixed(1)} ${(cam.y * .28).toFixed(1)})`);
  stage.classList.toggle('is-zoomed', cam.k > 1.08);
  scheduleLabels();
}

// Labels are placed greedily by priority, so crowded regions show fewer names and zooming reveals the rest.
let labelRaf = 0;
const scheduleLabels = () => { if (!labelRaf) labelRaf = requestAnimationFrame(() => { labelRaf = 0; placeLabels(); }); };
const PRIORITY = { hub: 5, project: 5, exp: 4, concept: 3, tech: 2 };
function placeLabels() {
  const fs = 11, s = Math.pow(cam.k, -0.45), boxes = [];
  const focus = view.hover || view.sel, fnode = focus ? byId[focus] : null;
  const near = fnode ? new Set([focus, ...fnode.edges.map(e => other(e, fnode).id)]) : null;
  const score = n => (n.id === view.sel ? 100 : 0) + (n.id === view.hover ? 99 : 0) + (near && near.has(n.id) ? 50 : 0) + PRIORITY[n.type] * 3 + n.deg * .2;
  const order = NODES.slice().sort((a, b) => score(b) - score(a));
  // every star occupies a small box so a label never sits on top of another star
  const sx = n => n.x * cam.k + cam.x, sy = n => n.y * cam.k + cam.y;
  const stars = new Map(NODES.map(n => { const r = (n.r + (n.type === 'hub' || n.type === 'project' ? 7 : 3)) * s; return [n, [sx(n) - r, sy(n) - r, sx(n) + r, sy(n) + r]]; }));
  const hit = (b, o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1];
  order.forEach(n => {
    const x = sx(n), y = sy(n), w = n.labelW, forced = !!(near && near.has(n.id)), gap = (n.r + (n.type === 'hub' ? 11 : 7)) * s;
    const below = { off: gap + fs, box: [x - w / 2, y + gap, x + w / 2, y + gap + fs + 4] };
    const above = { off: -gap - 4, box: [x - w / 2, y - gap - fs - 4, x + w / 2, y - gap] };
    const inView = b => b.box[0] > 4 && b.box[2] < W - 4 && b.box[1] > 46 && b.box[3] < H - 26;
    const free = b => inView(b) && !boxes.some(o => hit(b.box, o)) && ![...stars].some(([m, o]) => m !== n && hit(b.box, o));
    let pick = null;
    if (n.type !== 'tech' || cam.k > .75 || forced) pick = [below, above].find(free) || null;
    if (!pick && forced && inView(below)) pick = below;
    if (pick) boxes.push(pick.box);
    n.text.style.display = pick ? '' : 'none';
    if (pick) n.text.setAttribute('transform', `translate(0 ${(pick.off / cam.k).toFixed(2)}) scale(${(1 / cam.k).toFixed(4)})`);
  });
}

/* 5 ── camera ──────────────────────────────────────────────────────────── */
let tween = 0;
function flyTo(t, ms = 640) {
  cancelAnimationFrame(tween);
  if (reduce() || ms === 0) { Object.assign(cam, t); applyCamera(); return; }
  const f = { ...cam }, t0 = performance.now();
  const step = now => {
    const p = clamp((now - t0) / ms, 0, 1), e = 1 - Math.pow(1 - p, 3);
    cam.x = f.x + (t.x - f.x) * e; cam.y = f.y + (t.y - f.y) * e; cam.k = f.k + (t.k - f.k) * e; applyCamera();
    if (p < 1) tween = requestAnimationFrame(step);
  };
  tween = requestAnimationFrame(step);
}
function framing(ids, { minK = .85, maxK = 2.1, pad = 80 } = {}) {
  const ns = ids.map(i => byId[i]);
  const x0 = Math.min(...ns.map(n => n.x)), x1 = Math.max(...ns.map(n => n.x)), y0 = Math.min(...ns.map(n => n.y)), y1 = Math.max(...ns.map(n => n.y));
  const k = clamp(Math.min(W / (x1 - x0 + pad * 2), H / (y1 - y0 + pad * 2)), minK, maxK);
  return { k, x: W / 2 - (x0 + x1) / 2 * k, y: H / 2 - (y0 + y1) / 2 * k };
}
const fitCam = () => ({ x: 0, y: 0, k: 1 });
function zoomAt(factor, px = W / 2, py = H / 2) {
  const k = clamp(cam.k * factor, .7, 3.4), r = k / cam.k;
  flyTo({ k, x: px - (px - cam.x) * r, y: py - (py - cam.y) * r }, 220);
}
$('#cx-zin').addEventListener('click', () => zoomAt(1.4));
$('#cx-zout').addEventListener('click', () => zoomAt(1 / 1.4));
$('#cx-fit').addEventListener('click', () => { flyTo(view.sel ? framing([view.sel, ...byId[view.sel].edges.map(e => other(e, byId[view.sel]).id)]) : fitCam()); });

/* 6 ── selection, focus states, trail, visited ─────────────────────────── */
const view = { sel: null, hover: null, peek: null, trail: [], visited: new Set(), threadTimer: 0 };
const panel = $('#cx-panel'), statusEl = $('#cx-status');

function refreshStates() {
  const focus = view.peek || view.hover || view.sel, fn = focus ? byId[focus] : null;
  const near = new Set(fn ? fn.edges.map(e => other(e, fn).id) : []);
  stage.classList.toggle('has-focus', !!fn);
  NODES.forEach(n => {
    const c = n.g.classList;
    c.toggle('is-sel', n.id === view.sel); c.toggle('is-focus', n.id === focus); c.toggle('is-near', near.has(n.id));
    c.toggle('is-dim', !!fn && n.id !== focus && !near.has(n.id)); c.toggle('is-visited', view.visited.has(n.id));
    n.g.setAttribute('aria-pressed', String(n.id === view.sel));
  });
  EDGES.forEach(e => { const on = !!fn && (e.a === fn || e.b === fn); e.line.classList.toggle('is-active', on); e.line.classList.toggle('is-dim', !!fn && !on); e.flow.classList.toggle('is-on', on && !!view.flowOn && (e.a.id === view.sel || e.b.id === view.sel)); });
  scheduleLabels();
}

function select(id, { camera = true, user = true, trail = true, hash = true } = {}) {
  const n = byId[id]; if (!n) return;
  if (user) cancelThread();
  const changed = view.sel !== id;
  view.sel = id; view.visited.add(id);
  if (trail && changed) { view.trail = view.trail.filter(x => x !== id).slice(-5); view.trail.push(id); }
  view.flowOn = !reduce();
  n.ripple.classList.remove('go'); void n.ripple.getBoundingClientRect(); if (!reduce()) n.ripple.classList.add('go');
  EDGES.forEach(e => e.flow.classList.remove('is-on'));
  void svg.getBoundingClientRect();
  refreshStates(); renderPanel(); renderMini(); renderLegend();
  if (camera) flyTo(framing([id, ...n.edges.map(e => other(e, n).id)], n.type === 'hub' ? { minK: .8, maxK: 1.25, pad: 56 } : {}));
  if (hash) setHash('#node-' + id);
  const conn = n.type === 'hub' ? n.members.length : n.deg;
  statusEl.textContent = `${nodeName(n)}, ${KIND[n.type].toLowerCase()}. ${conn} ${conn === 1 ? 'connection' : 'connections'}.`;
  if (n.type === 'tech') { Explore.mark('techs', n.label); Explore.mark('areas', n.group); }
  if (n.type === 'hub') Explore.mark('areas', n.group);
  setRoving(id);
  document.dispatchEvent(new CustomEvent('portfolio:star', { detail: { id, user } }));
}
function clearSel(hash = true) {
  cancelThread(); view.sel = null; view.flowOn = false;
  refreshStates(); renderPanel(); renderMini(); renderLegend();
  flyTo(fitCam()); if (hash) setHash('#constellation'); statusEl.textContent = 'Selection cleared.';
}
function back() {
  if (view.trail.length < 2) return;
  view.trail.pop(); select(view.trail[view.trail.length - 1], { trail: false });
}

// guided threads: step through a real path, one star at a time; any manual action stops it
function cancelThread() { clearTimeout(view.threadTimer); view.threadTimer = 0; }
function playThread(ids) {
  cancelThread(); view.trail = [];
  let i = 0;
  const step = () => {
    select(ids[i], { user: false });
    i++; if (i < ids.length) view.threadTimer = setTimeout(step, reduce() ? 0 : 1500);
  };
  step();
}

/* 7 ── panel ───────────────────────────────────────────────────────────── */
const dot = c => `<i class="cx-dot" style="--c:${c}"></i>`;
function connGroups(n) {
  const groups = { project: [], exp: [], tech: [], concept: [], hub: [] };
  n.edges.forEach(e => { const o = other(e, n); groups[o.type].push({ o, e }); });
  return groups;
}
function connBtn({ o, e }, showNote = true) {
  const rel = e.type === 'concept' ? 'conceptual' : '';
  return `<li><button type="button" class="cx-conn ${e.type}" data-id="${o.id}">${dot(o.color)}<span class="nm">${esc(nodeName(o))}</span><span class="kd">${KIND[o.type]}${rel ? ' · ' + rel : ''}</span>${showNote && e.note ? `<em>${esc(e.note)}</em>` : ''}</button></li>`;
}
function renderPanel() {
  const n = view.sel ? byId[view.sel] : null;
  if (!n) {
    const total = NODES.length;
    panel.innerHTML = `<div class="cx-kicker">KNOWLEDGE CONSTELLATION</div><h3>Start anywhere.</h3>
<p>Every star is something from this portfolio: a project, a role, a technology or the idea behind one. Lines show what was actually used with what. Select a star, then follow its lines.</p>
<div class="cx-block"><h4>Follow a thread</h4><ul class="cx-threads">${THREADS.map((t, i) => `<li><button type="button" class="cx-thread" data-thread="${i}"><span>${esc(t.label)}</span><b aria-hidden="true">▸</b></button></li>`).join('')}</ul></div>
<div class="cx-stats"><div><b>${total}</b><span>stars</span></div><div><b>${EDGES.length}</b><span>connections</span></div><div><b>${view.visited.size}</b><span>visited</span></div></div>
<div class="cx-key" aria-label="How to read the lines"><span><i class="k-uses"></i>Used together</span><span><i class="k-concept"></i>Conceptual</span><span><i class="k-member"></i>Same area</span></div>`;
    return;
  }
  const trail = view.trail.length > 1 ? `<nav class="cx-trail" aria-label="Your trail"><button type="button" class="cx-back" data-back aria-label="Back to ${esc(nodeName(byId[view.trail[view.trail.length - 2]]))}">‹ Back</button><ol>${view.trail.map((id, i) => `<li>${i === view.trail.length - 1 ? `<span aria-current="step">${esc(byId[id].short || byId[id].label)}</span>` : `<button type="button" data-id="${id}">${esc(byId[id].short || byId[id].label)}</button>`}</li>`).join('')}</ol></nav>` : '';
  const meta = [KIND[n.type].toUpperCase(), n.type === 'tech' || n.type === 'hub' ? groupLabel(n.group).toUpperCase() : (n.date || '')].filter(Boolean).join(' · ');
  let body = '';
  if (n.type === 'hub') {
    body = `<p>${n.members.length} technologies in this area of the technical profile.</p><ul class="cx-chips">${n.members.map(id => `<li><button type="button" class="cx-chip" data-id="${id}">${dot(byId[id].color)}${esc(byId[id].label)}${view.visited.has(id) ? '<u class="v" aria-label="visited"></u>' : ''}</button></li>`).join('')}</ul>`;
  } else {
    body = `<p>${esc(n.desc)}</p>`;
    if (n.org) body = `<div class="cx-org">${esc(n.org)}</div>` + body;
    if (n.fact) body += `<div class="cx-fact">${esc(n.fact)}</div>`;
    const g = connGroups(n), blocks = [['project', 'Projects'], ['exp', 'Experience'], ['tech', 'Technologies'], ['concept', 'Concepts']];
    const total = n.deg;
    const hub = g.hub[0];
    let conn = blocks.filter(([k]) => g[k].length).map(([k, l]) => `<div class="cx-block"><h4>${l} <span>${g[k].length}</span></h4><ul class="cx-list">${g[k].map(x => connBtn(x)).join('')}</ul></div>`).join('');
    if (!total) conn = `<div class="cx-block"><p class="cx-none">Part of the working toolkit; not tied to a showcased project or role.</p></div>`;
    else if (n.type === 'tech') conn = `<div class="cx-block lead"><h4>Connections <span>${total}</span></h4></div>` + conn;
    body += conn;
    if (hub) body += `<div class="cx-block"><h4>Area</h4><ul class="cx-list">${connBtn(hub, false)}</ul></div>`;
  }
  const cta = n.href ? `<a class="cx-cta" href="${n.href}">${esc(n.cta)} <span aria-hidden="true">↗</span></a>` : '';
  panel.innerHTML = `${trail}<div class="cx-head">${dot(n.color)}<div><div class="cx-kicker">${esc(meta)}</div><h3>${esc(nodeName(n))}</h3></div></div>${body}${cta}
<div class="cx-foot"><button type="button" class="cx-ghost cx-tograph" data-graph>↑ Back to the graph</button><button type="button" class="cx-ghost" data-clear>Clear selection</button><button type="button" class="cx-ghost" data-copy>Copy link to this star</button></div>`;
  panel.scrollTop = 0;
}

// panel delegation: follow connections, threads, back, clear, copy
panel.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.id) select(b.dataset.id);
  else if (b.dataset.thread) playThread(THREADS[+b.dataset.thread].ids);
  else if ('back' in b.dataset) { cancelThread(); back(); }
  else if ('clear' in b.dataset) clearSel();
  else if ('graph' in b.dataset) { stage.scrollIntoView({ behavior: reduce() ? 'auto' : 'smooth', block: 'center' }); }
  else if ('copy' in b.dataset) {
    const url = location.href.split('#')[0] + '#node-' + view.sel, done = ok => { b.textContent = ok ? 'Link copied' : 'Copy failed: use the address bar'; setTimeout(() => { if (b.isConnected) b.textContent = 'Copy link to this star'; }, 1800); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(url).then(() => done(true), () => done(false)); else done(false);
  }
});
// hovering (or keyboard-focusing) a connection previews it in the graph
const peek = id => { view.peek = id; refreshStates(); };
panel.addEventListener('pointerover', e => { const b = e.target.closest('[data-id]'); if (b && e.pointerType === 'mouse' && view.sel) { view.peekFrom = view.sel; view.peek = b.dataset.id; peekPreview(); } });
panel.addEventListener('pointerout', e => { if (e.target.closest('[data-id]') && view.peek) { view.peek = null; refreshStates(); } });
panel.addEventListener('focusin', e => { const b = e.target.closest('[data-id]'); if (b && view.sel) { view.peek = b.dataset.id; peekPreview(); } });
panel.addEventListener('focusout', e => { if (e.target.closest('[data-id]') && view.peek) { view.peek = null; refreshStates(); } });
function peekPreview() {                       // keeps the selected star's lines lit and adds the previewed star on top
  refreshStates();
  const p = byId[view.peek]; if (!p) return;
  p.g.classList.remove('is-dim'); p.g.classList.add('is-peek');
  $$('.cx-node.is-peek').forEach(g => { if (g !== p.g) g.classList.remove('is-peek'); });
}
panel.addEventListener('pointerout', () => $$('.cx-node.is-peek').forEach(g => g.classList.remove('is-peek')));
panel.addEventListener('focusout', () => $$('.cx-node.is-peek').forEach(g => g.classList.remove('is-peek')));

// compact selection card inside the graph (only shown on narrow screens, where the full panel sits below it)
const mini = $('#cx-mini');
function renderMini() {
  const n = view.sel && byId[view.sel];
  mini.hidden = !n; stage.classList.toggle('has-sel', !!n);
  if (!n) { mini.innerHTML = ''; return; }
  mini.innerHTML = `${dot(n.color)}<div><b>${esc(n.short || nodeName(n))}</b><span>${KIND[n.type]}${n.type === 'tech' ? ' · ' + esc(groupLabel(n.group)) : ''}</span></div><button type="button" data-more>Details ↓</button>`;
}
mini.addEventListener('click', e => { if (e.target.closest('[data-more]')) { panel.scrollIntoView({ behavior: reduce() ? 'auto' : 'smooth', block: 'start' }); panel.focus({ preventScroll: true }); } });

/* 8 ── legend, search ──────────────────────────────────────────────────── */
const legend = $('#cx-legend');
function renderLegend() {
  const sel = view.sel && byId[view.sel], area = sel ? (sel.type === 'hub' ? sel.group : (sel.type === 'tech' ? sel.group : null)) : null;
  legend.innerHTML = GROUPS.map(g => `<button type="button" class="cx-leg" data-hub="${g.id}" aria-pressed="${area === g.id && sel && (sel.type === 'hub')}" style="--c:${g.color}">${dot(g.color)}${esc(g.label)}</button>`).join('')
    + `<span class="cx-leg-kinds" aria-hidden="true"><span><i class="s-proj"></i>Project</span><span><i class="s-exp"></i>Role</span><span><i class="s-con"></i>Concept</span></span>`;
}
legend.addEventListener('click', e => { const b = e.target.closest('[data-hub]'); if (b) select('g-' + b.dataset.hub); });

const q = $('#cx-q'), results = $('#cx-results');
function search() {
  const s = q.value.trim().toLowerCase();
  if (!s) { results.hidden = true; q.setAttribute('aria-expanded', 'false'); return; }
  const hits = NODES.filter(n => (nodeName(n) + ' ' + (n.short || '') + ' ' + KIND[n.type]).toLowerCase().includes(s))
    .sort((a, b) => (nodeName(a).toLowerCase().startsWith(s) ? 0 : 1) - (nodeName(b).toLowerCase().startsWith(s) ? 0 : 1) || PRIORITY[b.type] - PRIORITY[a.type]).slice(0, 7);
  results.innerHTML = hits.length ? hits.map(n => `<button type="button" role="option" class="cx-res" data-id="${n.id}">${dot(n.color)}<span>${esc(nodeName(n))}</span><small>${KIND[n.type]}</small></button>`).join('') : '<div class="cx-res none">No star by that name</div>';
  results.hidden = false; q.setAttribute('aria-expanded', 'true');
}
q.addEventListener('input', search);
q.addEventListener('keydown', e => {
  const items = $$('.cx-res[data-id]', results);
  if (e.key === 'Enter') { e.preventDefault(); if (items[0]) pick(items[0].dataset.id); }
  else if (e.key === 'ArrowDown' && items[0]) { e.preventDefault(); items[0].focus(); }
  else if (e.key === 'Escape') { if (q.value) { e.stopPropagation(); q.value = ''; search(); } }
});
results.addEventListener('keydown', e => {
  const items = $$('.cx-res[data-id]', results), i = items.indexOf(document.activeElement);
  if (e.key === 'ArrowDown') { e.preventDefault(); items[Math.min(items.length - 1, i + 1)].focus(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); (i > 0 ? items[i - 1] : q).focus(); }
  else if (e.key === 'Escape') { e.stopPropagation(); q.focus(); q.value = ''; search(); }
});
results.addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b) pick(b.dataset.id); });
function pick(id) { q.value = ''; search(); select(id); }
document.addEventListener('click', e => { if (!e.target.closest('.cx-search')) { results.hidden = true; q.setAttribute('aria-expanded', 'false'); } });

/* 9 ── pointer interaction: hover, click, drag stars, pan, pinch ───────── */
const pts = new Map();
let gesture = null, relaxRaf = 0, relaxUntil = 0;
const toWorld = (cxp, cyp) => ({ x: (cxp - cam.x) / cam.k, y: (cyp - cam.y) / cam.k });
const local = ev => { const r = svg.getBoundingClientRect(); return { x: (ev.clientX - r.left) * (W / r.width), y: (ev.clientY - r.top) * (H / r.height) }; };
function relax() {
  cancelAnimationFrame(relaxRaf);
  const loop = now => {
    const left = relaxUntil - now; if (left <= 0 && !(gesture && gesture.type === 'node')) { relaxRaf = 0; return; }
    for (let i = 0; i < 2; i++) tick(clamp(left / 700, .06, .35), 18);
    drawAll(); scheduleLabels(); relaxRaf = requestAnimationFrame(loop);
  };
  relaxUntil = performance.now() + (reduce() ? 0 : 700);
  if (!reduce()) relaxRaf = requestAnimationFrame(loop);
}
svg.addEventListener('pointerdown', ev => {
  if (ev.button > 0) return;
  cancelThread(); cancelAnimationFrame(tween);
  const p = local(ev); pts.set(ev.pointerId, p);
  const nodeEl = ev.target.closest('.cx-node');
  if (pts.size === 2) {                                   // pinch
    const [a, b] = [...pts.values()]; gesture = { type: 'pinch', d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
  } else gesture = { type: nodeEl ? 'node' : 'pan', node: nodeEl && byId[nodeEl.dataset.id], sx: p.x, sy: p.y, ox: cam.x, oy: cam.y, moved: false, touch: ev.pointerType !== 'mouse' };
  try { svg.setPointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
});
svg.addEventListener('pointermove', ev => {
  const p = local(ev);
  if (pts.has(ev.pointerId)) pts.set(ev.pointerId, p);
  if (!gesture) return;
  if (gesture.type === 'pinch' && pts.size >= 2) {
    const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    const k = clamp(cam.k * d / gesture.d, .7, 3.4), r = k / cam.k;
    cam.x = mx - (gesture.cx - cam.x) * r; cam.y = my - (gesture.cy - cam.y) * r; cam.k = k;
    gesture.d = d; gesture.cx = mx; gesture.cy = my; applyCamera(); return;
  }
  const dx = p.x - gesture.sx, dy = p.y - gesture.sy;
  if (!gesture.moved && Math.hypot(dx, dy) > (gesture.touch ? 9 : 5)) { gesture.moved = true; if (gesture.type === 'node') { gesture.node.drag = true; stage.classList.add('is-dragging'); relax(); } else stage.classList.add('is-panning'); }
  if (!gesture.moved) return;
  if (gesture.type === 'pan') { cam.x = gesture.ox + dx; cam.y = gesture.oy + dy; applyCamera(); }
  else { const w = toWorld(p.x, p.y); gesture.node.x = clamp(w.x, 18, W - 18); gesture.node.y = clamp(w.y, 24, H - 24); }
});
const endGesture = ev => {
  pts.delete(ev.pointerId);
  if (pts.size === 1 && gesture && gesture.type === 'pinch') { const [p] = [...pts.values()]; gesture = { type: 'pan', sx: p.x, sy: p.y, ox: cam.x, oy: cam.y, moved: true }; return; }
  if (pts.size) return;
  const g = gesture; gesture = null; stage.classList.remove('is-dragging', 'is-panning');
  if (!g) return;
  if (g.type === 'node') { g.node.drag = false; if (!g.moved && ev.type === 'pointerup') select(g.node.id); else if (g.moved) { relaxUntil = performance.now() + 700; } }
  else if (g.type === 'pan' && !g.moved && ev.type === 'pointerup' && view.sel) clearSel();
};
svg.addEventListener('pointerup', endGesture); svg.addEventListener('pointercancel', endGesture);
svg.addEventListener('wheel', ev => {
  if (!(ev.ctrlKey || ev.metaKey)) return;                 // plain scrolling must keep scrolling the page
  ev.preventDefault(); const p = local(ev); zoomAt(Math.exp(-ev.deltaY * .0022), p.x, p.y);
}, { passive: false });
nodeLayer.addEventListener('pointerover', ev => { const g = ev.target.closest('.cx-node'); if (g && ev.pointerType === 'mouse' && !gesture) { view.hover = g.dataset.id; refreshStates(); } });
nodeLayer.addEventListener('pointerout', ev => { const g = ev.target.closest('.cx-node'); if (g && view.hover === g.dataset.id) { view.hover = null; refreshStates(); } });

/* 10 ── keyboard: roving focus, spatial arrows ─────────────────────────── */
let roving = null;
function setRoving(id) { if (roving === id) return; if (roving) byId[roving].g.setAttribute('tabindex', '-1'); roving = id; byId[id].g.setAttribute('tabindex', '0'); }
nodeLayer.addEventListener('focusin', ev => { const g = ev.target.closest('.cx-node'); if (g) { setRoving(g.dataset.id); view.hover = g.dataset.id; refreshStates(); stage.classList.add('kbd'); } });
nodeLayer.addEventListener('focusout', ev => { const g = ev.target.closest('.cx-node'); if (g && view.hover === g.dataset.id) { view.hover = null; refreshStates(); } });
svg.addEventListener('keydown', ev => {
  const g = ev.target.closest('.cx-node'); if (!g) return;
  const n = byId[g.dataset.id];
  if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); select(n.id, { camera: true }); return; }
  if (ev.key === 'Escape') { if (view.sel) { ev.stopPropagation(); clearSel(); } return; }
  if (ev.key === '+' || ev.key === '=') { zoomAt(1.4); return; }
  if (ev.key === '-') { zoomAt(1 / 1.4); return; }
  const dir = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[ev.key]; if (!dir) return;
  ev.preventDefault();
  let best = null, bs = 1e9;
  NODES.forEach(m => {
    if (m === n) return;
    const dx = m.x - n.x, dy = m.y - n.y, d = Math.hypot(dx, dy), cos = (dx * dir[0] + dy * dir[1]) / d;
    if (cos < .5) return;
    const s = d * (2 - cos) - (n.edges.some(e => other(e, n) === m) ? 60 : 0);
    if (s < bs) { bs = s; best = m; }
  });
  if (best) { best.g.focus({ preventScroll: true }); const sx = best.x * cam.k + cam.x, sy = best.y * cam.k + cam.y; if (sx < 40 || sx > W - 40 || sy < 60 || sy > H - 50) flyTo({ k: cam.k, x: cam.x + W / 2 - sx, y: cam.y + H / 2 - sy }, 300); }
});
addEventListener('keydown', ev => { if (ev.key === 'Escape' && view.sel && stage.contains(document.activeElement)) { clearSel(); } });

/* 11 ── sizing, boot, deep links ───────────────────────────────────────── */
function measure() {
  const r = svg.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) };
}
function setup(force) {
  const m = measure(); if (!m.w || !m.h) return;
  const widthChanged = Math.abs(m.w - W) > 24, aspectShift = Math.abs(m.h / m.w - H / W) > .22;
  if (!force && !widthChanged && !aspectShift) { if (m.h !== H) { H = m.h; svg.setAttribute('viewBox', `0 0 ${W} ${H}`); } return; }
  W = m.w; H = m.h; svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  seedStars(); layout(); drawAll();
  const sel = view.sel;
  cam.x = 0; cam.y = 0; cam.k = 1; applyCamera();
  if (sel) { const t = framing([sel, ...byId[sel].edges.map(e => other(e, byId[sel]).id)]); Object.assign(cam, t); applyCamera(); }
}
setRoving('p-campus');
renderPanel(); renderLegend(); refreshStates();
if ('ResizeObserver' in window) new ResizeObserver(() => setup(false)).observe(svg); else addEventListener('resize', () => setup(false));
setup(true);

// stay in step with the rest of the page: a reset of the exploration log also resets the trail
Explore.on(d => { if (d.group === 'reset') { view.visited.clear(); view.trail = []; refreshStates(); renderPanel(); renderMini(); } });

function fromHash() {
  const m = /^#node-(.+)$/.exec(decodeURIComponent(location.hash));
  if (!m || !byId[m[1]]) return;
  stage.scrollIntoView({ behavior: 'auto', block: 'center' });
  select(m[1], { user: true, hash: false });
}
addEventListener('hashchange', fromHash);
if (location.hash.startsWith('#node-')) addEventListener('load', () => setTimeout(fromHash, 60), { once: true });
// links written as <a href="#node-…"> anywhere on the page open the star in place
document.addEventListener('click', ev => {
  const a = ev.target.closest('a[href^="#node-"]'); if (!a || ev.defaultPrevented) return;
  const id = a.getAttribute('href').slice(6); if (!byId[id]) return;
  ev.preventDefault(); stage.scrollIntoView({ behavior: reduce() ? 'auto' : 'smooth', block: 'center' }); select(id);
});

AA.constellation = { nodes: NODES.map(n => ({ id: n.id, type: n.type, label: n.label })), edges: EDGES.map(e => ({ a: e.a.id, b: e.b.id, type: e.type })), select, clear: clearSel };
})();
