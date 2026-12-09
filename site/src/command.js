/* ═══════════════════════════════════════════════════════════════════════════
   Portfolio Command Center
   One place to search and launch everything on the page: sections, missions
   (and their architecture views), technologies, constellation stars, experience
   entries and actions. Replaces the original five-link palette.

   Independent of the locked background scene: it only reads the DOM and calls the
   same navigation functions the nav, dock and mission buttons call, via
   window.AAPortfolio.nav (see app.js). It never touches the scene.

   Sections: 1 setup · 2 catalog · 3 search · 4 view model · 5 rendering ·
             6 preview · 7 open / close · 8 running a command · 9 keyboard & pointer
   ═══════════════════════════════════════════════════════════════════════════ */
(() => {
'use strict';
const AA = window.AAPortfolio;
const overlay = document.getElementById('command-overlay');
if (!AA || !AA.nav || !overlay) return;

/* 1 ── setup ───────────────────────────────────────────────────────────── */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const N = AA.nav, TECH = AA.tech, MISSIONS = AA.missions, Explore = AA.explore;
const panel = $('#cc-panel'), input = $('#command-input'), list = $('#cc-list'), rowsEl = $('#cc-rows'), beam = $('#cc-beam');
const chipsEl = $('#cc-chips'), previewEl = $('#cc-preview'), liveEl = $('#cc-live'), countEl = $('#cc-count');
const clearBtn = $('#cc-clear'), engageEl = $('#cc-engage');
const isMac = /Mac|iPhone|iPad|iPod/i.test((navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '');
const coarse = matchMedia('(pointer: coarse)');
const KEY_LABEL = isMac ? '⌘K' : 'Ctrl K';
const narrow = matchMedia('(max-width: 600px)'), PH_WIDE = input.placeholder, PH_NARROW = 'Search or jump to…';
$$('[data-cc-key]').forEach(n => { n.textContent = KEY_LABEL; });

// Category order = order of the groups on screen. Colour is a quiet accent used for the icon and the preview orbit.
const CATS = [
  { id: 'nav',      label: 'Navigate',      color: '#b5f36b', icon: '<circle cx="8" cy="8" r="5.5"/><path d="M8 1v3M8 12v3M1 8h3M12 8h3"/>' },
  { id: 'missions', label: 'Missions',      color: '#eef4e4', icon: '<circle cx="8" cy="8" r="1.9"/><ellipse cx="8" cy="8" rx="6.6" ry="3" transform="rotate(-28 8 8)"/>' },
  { id: 'skills',   label: 'Skills',        color: '#7fb4e8', icon: '<path d="M8 1.8 14.2 8 8 14.2 1.8 8z"/><circle cx="8" cy="8" r="1.2"/>' },
  { id: 'graph',    label: 'Constellation', color: '#b69fe0', icon: '<circle cx="3.4" cy="12" r="1.6"/><circle cx="8" cy="3.8" r="1.6"/><circle cx="12.6" cy="10.8" r="1.6"/><path d="M4.3 10.5 7.2 5.3M9 5.1l2.8 4.3M5 12h6"/>' },
  { id: 'exp',      label: 'Experience',    color: '#d7a76a', icon: '<path d="M4 2v12"/><circle cx="4" cy="4.2" r="1.5"/><circle cx="4" cy="10.2" r="1.5"/><path d="M8 4.2h6M8 10.2h5"/>' },
  { id: 'act',      label: 'Actions',       color: '#6fd0c0', icon: '<path d="M2.5 8h9.5M8.5 4l4 4-4 4"/>' }
];
const CAT = Object.fromEntries(CATS.map((c, i) => [c.id, { ...c, order: i }]));
const BOOST = { nav: 6, missions: 4, exp: 2, act: 0, skills: 0, graph: -6 };

const RECENT_KEY = 'aa-portfolio-command-recent-v1';
const recent = {
  get() { try { const r = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]'); return Array.isArray(r) ? r.filter(x => typeof x === 'string').slice(0, 6) : []; } catch (e) { return []; } },
  add(id) { try { localStorage.setItem(RECENT_KEY, JSON.stringify([id, ...this.get().filter(x => x !== id)].slice(0, 6))); } catch (e) { /* storage blocked: recents are a convenience only */ } }
};
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const trunc = (s, n) => s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s;
const behavior = () => N.reduced() ? 'auto' : 'smooth';

/* 2 ── catalog ─────────────────────────────────────────────────────────────
   Built each time the palette opens, so contextual commands (next mission …) and
   explored markers are current. Text is read from the page wherever it already
   exists (mission summaries, lab names, the technology inspector) instead of being copied here. */
const SECTORS = [
  ['top',           'Entry',         'Introduction and highlights',            'home intro hero start about top'],
  ['projects',      'Missions',      'Selected work and labs',                 'projects work portfolio labs board'],
  ['skills',        'Capabilities',  'Technical profile and tools',            'skills tech stack toolkit technologies'],
  ['constellation', 'Constellation', 'Skills and projects as a graph',         'graph network stars map web'],
  ['experience',    'Experience',    'Roles, milestones and education',        'work history jobs internships resume cv education timeline'],
  ['contact',       'Contact',       'Get in touch',                           'email hire reach collaborate message']
];
const SECTOR_NAME = Object.fromEntries(SECTORS.map(s => [s[0], s[1]]));
const SECTOR_NOTE = {
  top: 'Who I am, what I build and the four headline numbers, each linking to its evidence.',
  projects: 'Four missions. Each opens a console with a lab you can run and an architecture you can trace.',
  skills: 'Thirty technologies grouped by area. Select one to see where it is used, or light up the stack behind a mission.',
  constellation: 'The same skills, tools, projects and experience drawn as a web of relationships you can follow.',
  experience: 'Research, industry experience, student leadership, recognition and education.',
  contact: 'Email, LinkedIn and a draft that can mention the missions you explored.'
};
const EXP = [
  ['research',   'Research Assistant Intern',        'May – Oct 2026 · CHRIST University', 'role research campus navigation internship', 'Role'],
  ['industry',   'Frontend Developer Intern',        'Apr – May 2025 · iLogic Web Consultancies', 'role industry frontend wordpress html css javascript internship', 'Role'],
  ['leadership', 'Media Head',                       'Jun 2024 – May 2025 · CAADS', 'role leadership student club events nexus', 'Role'],
  ['hackathon',  '3rd place, IEEE Xplore and Evolve Hackathon', 'Sep 2025 · CHRIST University', 'award recognition hackathon ieee prize', 'Award'],
  ['cert',       'Programming with Generative AI',   'Jun 2025 · NPTEL / IISc Bangalore', 'certification course nptel iisc genai', 'Certificate'],
  ['edu',        'B.Tech, Computer Science (AI/ML)', '2023 – 2027 · CHRIST University · CGPA 8.78', 'education degree university cgpa study college', 'Education']
];
const DOMAIN = { systems: 'Backend systems', ml: 'Applied ML' };
const KIND = { hub: 'Area', tech: 'Technology', project: 'Project', exp: 'Experience', concept: 'Concept' };
const GRAPH_ORDER = { hub: 0, concept: 1, project: 2, exp: 3, tech: 4 };

function buildCatalog() {
  const items = [];
  const add = o => { o.cat = o.cat; o.tag = o.tag || CAT[o.cat].label; items.push(o); return o; };
  const cur = N.current();

  // Navigate ─ the six sectors, same targets as the header nav and mobile dock
  SECTORS.forEach(([id, title, sub, kw]) => add({
    id: 'nav:' + id, cat: 'nav', title, sub, kw, tag: 'Sector', home: true, verb: 'Jump to this section',
    seen: id === 'top' ? null : () => Explore.has('sections', id),
    pv: () => ({ body: SECTOR_NOTE[id], dest: '#' + id, here: N.activeSector() === id }),
    run: () => N.route(id)
  }));

  // Missions ─ open, architecture view, and the domain filter
  N.missionIds.forEach(id => {
    const m = MISSIONS[id], panelEl = document.getElementById('mission-' + id);
    const summary = panelEl ? ($('.mp-summary', panelEl) || {}).textContent || '' : '';
    const labName = panelEl && $('.lab-topline span', panelEl) ? $('.lab-topline span', panelEl).textContent.trim().toLowerCase() : 'lab';
    const stack = Object.keys(TECH).filter(t => (TECH[t][1] || []).includes(id));
    const kw = `mission project ${DOMAIN[m.domain]} ${m.domain} ${m.short} ${stack.join(' ')} ${summary}`;
    const status = () => Explore.has('labs', id) ? 'Lab run' : Explore.has('missions', id) ? 'Opened' : 'Not opened yet';
    add({
      id: 'mission:' + id, cat: 'missions', title: m.title, sub: `${DOMAIN[m.domain]} · ${labName.charAt(0).toUpperCase() + labName.slice(1)}`, kw, tag: 'Mission', home: true, verb: 'Open mission',
      seen: () => Explore.has('missions', id),
      pv: () => ({ body: summary, tags: stack, tagLabel: 'Stack', dest: '#mission-' + id, status: status() }),
      run: () => N.openMission(id)
    });
    add({
      id: 'mission:' + id + ':arch', cat: 'missions', title: `${m.short} · Architecture`, sub: 'Trace the system step by step', kw: kw + ' architecture diagram components flow design system', tag: 'Architecture', verb: 'Open the architecture view',
      pv: () => ({ body: 'Step through how data moves between the components of ' + m.title + ', or select any component to read about it.', tags: stack, tagLabel: 'Stack', dest: '#mission-' + id, status: status() }),
      run: () => N.openMission(id, { tab: 'arch' })
    });
  });
  [['all', 'Show all missions', 'Clear the domain filter'], ['systems', 'Show backend systems', 'Dim missions outside this domain'], ['ml', 'Show applied ML', 'Dim missions outside this domain']].forEach(([d, title, sub]) => add({
    id: 'domain:' + d, cat: 'missions', title, sub, kw: 'filter domain category ' + (DOMAIN[d] || 'everything'), tag: 'Filter', verb: 'Filter the mission board',
    pv: () => ({ body: d === 'all' ? 'Every mission, in any order.' : `Highlights the ${DOMAIN[d].toLowerCase()} missions on the board. The others are dimmed but stay open.`, dest: '#projects' }),
    run: () => { N.setDomain(d); N.route('projects'); }
  }));

  // Skills ─ every technology in the inspector, and the "stack behind a mission" lens
  const groupOf = {};
  $$('#skill-list .skill').forEach(b => { const g = b.closest('.skill-group'); groupOf[b.textContent.trim()] = g ? (($('h3', g) || {}).textContent || '') : ''; });
  Object.keys(TECH).forEach(name => {
    const [desc, ms, es] = TECH[name], where = ms.map(m => MISSIONS[m].title);
    add({
      id: 'tech:' + slug(name), cat: 'skills', title: name, sub: trunc(desc, 78), kw: `${groupOf[name] || ''} technology skill tool ${where.join(' ')}`, tag: 'Skill', group: groupOf[name], verb: 'Inspect this technology',
      seen: () => Explore.has('techs', name),
      pv: () => ({ body: desc, tags: where, tagLabel: where.length ? 'Used in' : '', note: where.length || es.length ? '' : 'Part of the working toolkit; not tied to a showcased mission.', dest: '#skills' }),
      run: () => {
        const btn = $$('#skill-list .skill').find(b => b.textContent.trim() === name); if (!btn) return N.route('skills');
        btn.click();   // same code path as clicking it: inspector text and exploration log update
        btn.scrollIntoView({ behavior: behavior(), block: 'center' });
        N.afterScroll(() => btn.focus({ preventScroll: true }));
      }
    });
  });
  N.missionIds.forEach(id => add({
    id: 'lens:' + id, cat: 'skills', title: `Stack behind ${MISSIONS[id].short}`, sub: 'Light up the technologies this mission uses', kw: 'lens stack technologies highlight ' + MISSIONS[id].title, tag: 'Lens', group: 'Stack lens', verb: 'Light up this stack',
    pv: () => ({ body: 'Highlights only the technologies that appear in ' + MISSIONS[id].title + '. The rest are not part of it.', tags: Object.keys(TECH).filter(t => TECH[t][1].includes(id)), tagLabel: 'Lights up', dest: '#skills' }),
    run: () => {
      const b = $(`[data-lens="${id}"]`); if (!b) return N.route('skills');
      if (b.getAttribute('aria-pressed') !== 'true') b.click();
      b.scrollIntoView({ behavior: behavior(), block: 'center' });
      N.afterScroll(() => b.focus({ preventScroll: true }));
    }
  }));

  // Constellation ─ stars, ordered areas → concepts → projects → experience → technologies
  const CX = AA.constellation;
  if (CX && CX.nodes) {
    const label = Object.fromEntries(CX.nodes.map(n => [n.id, n.label]));
    const nbr = {}; CX.edges.forEach(e => { (nbr[e.a] = nbr[e.a] || []).push([e.b, e.type]); (nbr[e.b] = nbr[e.b] || []).push([e.a, e.type]); });
    [...CX.nodes].sort((a, b) => GRAPH_ORDER[a.type] - GRAPH_ORDER[b.type]).forEach(n => {
      const links = (nbr[n.id] || []).filter(([, t]) => n.type === 'hub' || t !== 'member').map(([id]) => label[id]);
      add({
        id: 'node:' + n.id, cat: 'graph', title: n.label, sub: `${KIND[n.type]} · open as a star`, kw: `constellation graph star node ${KIND[n.type]}`, tag: 'Star', group: n.type === 'tech' ? 'Technologies' : 'Areas, concepts, projects and roles', verb: 'Open in the constellation',
        pv: () => ({ body: `${KIND[n.type]} in the knowledge constellation, with ${links.length} ${links.length === 1 ? 'connection' : 'connections'}. Opening it flies the camera to the star and lists what it connects to.`, tags: links.slice(0, 7).concat(links.length > 7 ? ['+' + (links.length - 7) + ' more'] : []), tagLabel: 'Connected to', dest: '#node-' + n.id }),
        run: () => {
          const stage = document.getElementById('cx-stage'); if (!stage) return N.route('constellation');
          stage.scrollIntoView({ behavior: behavior(), block: 'center' });
          CX.select(n.id);
          N.afterScroll(() => { const s = document.getElementById('cx-svg'); s && s.focus({ preventScroll: true }); });
        }
      });
    });
  }

  // Experience ─ read the opening bullet from the entry itself where there is one
  EXP.forEach(([id, title, sub, kw, tag]) => {
    const row = document.getElementById('exp-' + id); if (!row) return;
    const li = $('.exp-body li', row);
    add({
      id: 'exp:' + id, cat: 'exp', title, sub, kw: kw + ' experience', tag, verb: 'Open this entry',
      seen: ['research', 'industry', 'leadership'].includes(id) ? () => Explore.has('roles', id) : null,
      pv: () => ({ body: li ? trunc(li.textContent.trim(), 190) : sub, dest: '#exp-' + id }),
      run: () => N.openExperience('exp-' + id)
    });
  });

  // Actions ─ contextual mission controls first, then contact and utilities
  if (cur) {
    const n = N.missionIds.length, at = N.missionIds.indexOf(cur);
    const next = N.missionIds[(at + 1) % n], prev = N.missionIds[(at + n - 1) % n];
    add({ id: 'act:next', cat: 'act', title: 'Next mission', sub: MISSIONS[next].title, kw: 'forward following project', tag: 'Console', home: true, verb: 'Open the next mission', pv: () => ({ body: `Opens ${MISSIONS[next].title}, staying on the same tab.`, dest: '#mission-' + next }), run: () => N.stepMission(1) });
    add({ id: 'act:prev', cat: 'act', title: 'Previous mission', sub: MISSIONS[prev].title, kw: 'back earlier project', tag: 'Console', home: true, verb: 'Open the previous mission', pv: () => ({ body: `Opens ${MISSIONS[prev].title}, staying on the same tab.`, dest: '#mission-' + prev }), run: () => N.stepMission(-1) });
    add({ id: 'act:close', cat: 'act', title: 'Close mission console', sub: 'Back to the full mission board', kw: 'all missions exit board', tag: 'Console', home: true, verb: 'Close the console', pv: () => ({ body: 'Returns to the board with all four missions side by side.', dest: '#projects' }), run: () => N.closeMission() });
  }
  const composeEl = $('#compose'), linkedin = $('.contact-social');
  add({ id: 'act:email', cat: 'act', title: 'Write an email', sub: N.email, kw: 'contact mail message hire reach out compose', tag: 'Contact', home: true, verb: 'Open an email draft', pv: () => ({ body: 'Opens a draft in your mail client. It can mention the missions you explored; you can edit it before sending.', dest: 'mailto:' + N.email }), run: () => { location.href = composeEl ? composeEl.href : 'mailto:' + N.email; }, keepFocus: true });
  add({ id: 'act:copy-email', cat: 'act', title: 'Copy email address', sub: N.email, kw: 'contact mail clipboard', tag: 'Contact', home: true, verb: 'Copy the address', pv: () => ({ body: 'Copies the address to your clipboard.', dest: 'clipboard' }), run: () => N.copyText(N.email, 'Email address copied'), keepFocus: true });
  if (linkedin) add({ id: 'act:linkedin', cat: 'act', title: 'Open LinkedIn', sub: 'linkedin.com/in/askariabidi18', kw: 'social profile network connect', tag: 'External', home: true, verb: 'Open in a new tab', pv: () => ({ body: 'Opens the LinkedIn profile in a new tab.', dest: linkedin.href.replace(/^https?:\/\//, '') + ' ↗' }), run: () => { window.open(linkedin.href, '_blank', 'noopener'); }, keepFocus: true });
  add({ id: 'act:top', cat: 'act', title: 'Back to top', sub: 'Return to the entry', kw: 'start beginning scroll up home', tag: 'Page', home: true, verb: 'Scroll to the top', pv: () => ({ body: 'Scrolls back to the entry.', dest: '#top' }), run: () => N.route('top') });
  // Hidden: only answers to an exact search (see discoveries.js)
  add({ id: 'act:horizon', cat: 'act', secret: /^(black ?hole|singularity|event horizon)$/i, title: 'Event horizon', sub: 'Something answers from behind the page', kw: 'black hole singularity', tag: 'Uncharted', verb: 'Listen', pv: () => ({ body: 'A signal from the thing bending light in the background.' }), run: () => document.dispatchEvent(new CustomEvent('portfolio:discovery', { detail: { id: 'horizon' } })), keepFocus: true });
  add({ id: 'act:log', cat: 'act', title: 'Open exploration log', sub: 'See what you have opened so far', kw: 'progress explored history checklist achievements discoveries', tag: 'Page', verb: 'Show the log', pv: () => { const s = Explore.summary(); return { body: `${s.pct}% explored: ${s.done} of ${s.total} checkpoints, plus ${s.techs} technologies inspected. Saved only in this browser.`, dest: 'header' }; }, run: () => { N.openLog(); const c = $('#explore-chip'); c && c.focus(); }, keepFocus: true });
  add({ id: 'act:link', cat: 'act', title: 'Copy link to this view', sub: 'Includes the open mission or star', kw: 'share url permalink clipboard', tag: 'Page', verb: 'Copy the link', pv: () => ({ body: 'Copies the current address, including the open mission, experience entry or constellation star.', dest: 'clipboard' }), run: () => N.copyText(location.href, 'Link copied'), keepFocus: true });
  add({ id: 'act:reset', cat: 'act', title: 'Reset exploration progress', sub: 'Clears the log saved in this browser', kw: 'clear start over forget', tag: 'Reset', danger: true, confirm: true, verb: 'Reset the log', pv: () => ({ body: 'Clears which missions, labs, technologies and sections you have opened, and your discoveries. Takes a second Enter to confirm.', dest: 'this browser only' }), run: () => { Explore.reset(); N.toast('Exploration progress reset'); }, keepFocus: true });

  items.forEach((it, i) => { it.n = i; it.sub = it.sub || ''; });
  return items;
}

/* 3 ── search ──────────────────────────────────────────────────────────────
   Every word typed must match somewhere. Strength per word: label start > word start > inside a
   word > loose in-order match (typo tolerance) > keywords > subtitle. */
function matchWord(text, tok) {
  const t = text.toLowerCase(), i = t.indexOf(tok);
  if (i === 0) return { s: 100, r: [[0, tok.length]] };
  if (i > 0) return { s: /[\s\-\/·(&]/.test(t[i - 1]) ? 80 : 52, r: [[i, i + tok.length]] };
  if (tok.length >= 3) {   // letters in order, close together: "kuberntes", "fstapi"
    let p = -1, first = -1; const pos = [];
    for (const ch of tok) { p = t.indexOf(ch, p + 1); if (p < 0) return null; if (first < 0) first = p; pos.push(p); }
    const span = p - first + 1;
    if (span <= tok.length + 2) return { s: 30 - (span - tok.length) * 5, r: pos.map(x => [x, x + 1]) };
  }
  return null;
}
function score(it, q) {
  const toks = q.toLowerCase().split(/\s+/).filter(Boolean);
  let total = 0, hits = [], inTitle = 0;
  for (const tok of toks) {
    const a = matchWord(it.title, tok);
    const b = a ? null : matchWord(it.kw || '', tok);
    const c = a || b ? null : matchWord(it.sub, tok);
    const best = a ? a.s : b ? b.s * .55 : c ? c.s * .35 : 0;
    if (!best) return null;
    total += best; if (a) { inTitle++; hits.push(...a.r); }
  }
  if (inTitle === toks.length) total += 20;
  if (it.title.toLowerCase() === q.toLowerCase().trim()) total += 40;
  return { s: total + (BOOST[it.cat] || 0) - it.title.length * .04, hits };
}
function mark(text, ranges) {
  if (!ranges || !ranges.length) return esc(text);
  const on = new Array(text.length).fill(false); ranges.forEach(([a, b]) => { for (let i = a; i < b && i < on.length; i++) on[i] = true; });
  let out = '', open = false;
  for (let i = 0; i < text.length; i++) { if (on[i] !== open) { out += open ? '</mark>' : '<mark>'; open = on[i]; } out += esc(text[i]); }
  return out + (open ? '</mark>' : '');
}

/* 4 ── view model ──────────────────────────────────────────────────────── */
const state = { items: [], q: '', cat: 'all', groups: [], flat: [], active: 0, confirm: null, engaging: false, lastFocus: null, isOpen: false, firstPaint: true };

function computeView() {
  const q = state.q.trim(), pool = state.items.filter(it => (state.cat === 'all' || it.cat === state.cat) && (!it.secret || it.secret.test(q)));
  let groups = [];
  if (q) {
    const res = pool.map(it => ({ it, sc: score(it, q) })).filter(x => x.sc).sort((a, b) => b.sc.s - a.sc.s || a.it.n - b.it.n).slice(0, 40);
    if (res.length) groups = [{ key: 'results', label: 'Results', items: res.map(x => ({ item: x.it, hits: x.sc.hits })) }];
  } else if (state.cat === 'all') {
    const byId = Object.fromEntries(state.items.map(i => [i.id, i]));
    const rec = recent.get().map(id => byId[id]).filter(Boolean).slice(0, 3);
    if (rec.length) groups.push({ key: 'recent', label: 'Recent', items: rec.map(item => ({ item, recent: true })) });
    const used = new Set(rec.map(r => r.id));
    CATS.forEach(c => {
      const its = state.items.filter(i => i.cat === c.id && i.home && !used.has(i.id));
      if (its.length) groups.push({ key: c.id, label: c.label, items: its.map(item => ({ item })) });
    });
  } else {
    // One category: sub-group where the items carry a group (skills by area, stars by kind)
    const map = new Map(); pool.forEach(it => { const k = it.group || CAT[it.cat].label; if (!map.has(k)) map.set(k, []); map.get(k).push({ item: it }); });
    map.forEach((items, label) => groups.push({ key: slug(label), label, items }));
  }
  state.groups = groups; state.flat = groups.flatMap(g => g.items);
}
function counts() {   // for the chips: how many entries each category has right now
  const q = state.q.trim(), c = { all: 0 };
  state.items.forEach(it => { if (!q || score(it, q)) { c[it.cat] = (c[it.cat] || 0) + 1; c.all++; } });
  return c;
}

/* 5 ── rendering ───────────────────────────────────────────────────────── */
const svgIcon = cat => `<svg class="cc-ico" viewBox="0 0 16 16" aria-hidden="true">${CAT[cat].icon}</svg>`;
function rowHTML(entry, idx) {
  const it = entry.item, seen = it.seen && it.seen(), confirming = state.confirm === it.id;
  const sub = confirming ? 'Press Enter again to confirm. Esc cancels.' : it.sub;
  const label = `${it.title}. ${sub}. ${it.tag}${seen ? '. Already explored' : ''}`;
  return `<div class="cc-row${confirming ? ' is-confirm' : ''}${it.danger ? ' is-danger' : ''}" role="option" id="cc-o-${idx}" data-idx="${idx}" aria-selected="false" aria-label="${esc(label)}" style="--cc-c:${CAT[it.cat].color}">` +
    svgIcon(it.cat) + `<span class="cc-main"><span class="cc-name">${mark(it.title, entry.hits)}</span><span class="cc-sub">${esc(sub)}</span></span>` +
    (seen ? '<i class="cc-seen" aria-hidden="true"></i>' : '') + `<span class="cc-tag">${esc(it.tag)}</span><span class="cc-go" aria-hidden="true">↵</span></div>`;
}
function render({ keepActive = false } = {}) {
  computeView();
  const prevId = keepActive && state.flat[state.active] ? state.flat[state.active].item.id : null;
  let idx = 0, html = '';
  state.groups.forEach(g => {
    html += `<div class="cc-group" role="group" aria-label="${esc(g.label)}"><div class="cc-gh" aria-hidden="true"><span>${esc(g.label)}</span><i></i><b>${g.items.length}</b></div>` + g.items.map(e => rowHTML(e, idx++)).join('') + '</div>';
  });
  if (state.cat === 'all' && !state.q.trim()) {
    const extra = state.items.filter(i => !i.home).length;
    html += `<p class="cc-more" aria-hidden="true">Type to search ${extra} more: technologies, stars in the constellation, experience entries and actions.</p>`;
  }
  if (!state.flat.length) {
    const sug = ['missions', 'python', 'architecture', 'contact'];
    html = `<div class="cc-empty" role="presentation"><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="3"/><circle cx="32" cy="32" r="12"/><circle cx="32" cy="32" r="22"/><circle cx="50" cy="22" r="2.2"/></svg><b>Nothing in range for “${esc(state.q.trim())}”</b><span>Try a project, a technology or a place on the page.</span><div class="cc-sug">${sug.map(s => `<button type="button" data-q="${s}">${s}</button>`).join('')}</div></div>`;
  }
  rowsEl.innerHTML = html;
  rowsEl.setAttribute('aria-label', state.q.trim() ? 'Search results' : 'Commands');
  rowsEl.setAttribute('role', state.flat.length ? 'listbox' : 'group');   // a listbox must contain options
  const at = prevId ? state.flat.findIndex(e => e.item.id === prevId) : -1;
  state.active = at >= 0 ? at : 0;
  setActive(state.active, { scroll: false, instant: true });
  renderChips();
  const n = state.flat.length;
  countEl.textContent = state.q.trim() ? `${n} ${n === 1 ? 'MATCH' : 'MATCHES'}` : state.cat === 'all' ? `${state.items.length} COMMANDS` : `${n} ENTRIES`;
  clearBtn.hidden = !state.q;
  input.setAttribute('aria-expanded', String(n > 0));
  announce(n ? `${n} ${n === 1 ? 'result' : 'results'}` : 'No results');
}
let announceTimer;
function announce(msg) { clearTimeout(announceTimer); announceTimer = setTimeout(() => { liveEl.textContent = msg; }, 250); }

function renderChips() {
  const c = counts(), all = [{ id: 'all', label: 'All' }, ...CATS];
  const sel = state.cat;
  chipsEl.innerHTML = all.map(x => {
    const on = x.id === sel, n = c[x.id] || 0;
    return `<button class="cc-chip" type="button" role="radio" aria-checked="${on}" tabindex="${on ? 0 : -1}" data-cat="${x.id}"${n === 0 && x.id !== 'all' ? ' data-empty="true"' : ''}>${x.label}<small aria-hidden="true">${n}</small><span class="sr-only"> (${n})</span></button>`;
  }).join('');
}

function setActive(i, { scroll = true, instant = false } = {}) {
  const rows = $$('.cc-row', rowsEl);
  if (!rows.length) { beam.style.opacity = '0'; input.removeAttribute('aria-activedescendant'); previewEl.innerHTML = ''; return; }
  i = (i + rows.length) % rows.length; state.active = i;
  rows.forEach((r, k) => r.setAttribute('aria-selected', String(k === i)));
  const row = rows[i];
  input.setAttribute('aria-activedescendant', row.id);
  if (scroll) {
    const g = row.parentElement, first = row === $('.cc-row', g), top = first ? g.offsetTop : row.offsetTop, bot = row.offsetTop + row.offsetHeight;
    if (i === 0) list.scrollTop = 0;
    else if (top - 6 < list.scrollTop) list.scrollTop = top - 6;
    else if (bot + 8 > list.scrollTop + list.clientHeight) list.scrollTop = bot + 8 - list.clientHeight;
  }
  if (instant || state.firstPaint) beam.classList.add('no-anim');
  beam.style.opacity = '1'; beam.style.height = row.offsetHeight + 'px'; beam.style.transform = `translateY(${row.offsetTop}px)`;
  if (instant || state.firstPaint) { void beam.offsetHeight; beam.classList.remove('no-anim'); }
  renderPreview(state.flat[i]);
}

/* 6 ── preview (wide screens): where the highlighted entry leads, before you go ── */
function renderPreview(entry) {
  if (!entry) { previewEl.innerHTML = ''; return; }
  const it = entry.item, c = CAT[it.cat], d = it.pv ? it.pv() : { body: it.sub };
  let h = 0; for (const ch of it.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const ang = h % 360;
  const tags = (d.tags || []).length ? `<div class="cc-pv-tags"><span class="cc-pv-lab">${esc(d.tagLabel || '')}</span>${d.tags.map(t => `<span>${esc(t)}</span>`).join('')}</div>` : '';
  const status = d.status ? `<dt>Status</dt><dd>${esc(d.status)}</dd>` : (it.seen ? `<dt>Status</dt><dd>${it.seen() ? '<i class="cc-seen"></i> Explored' : 'Not explored yet'}</dd>` : '');
  previewEl.style.setProperty('--cc-c', c.color);
  previewEl.innerHTML =
    `<svg class="cc-orbit" viewBox="0 0 120 120" aria-hidden="true"><circle class="r3" cx="60" cy="60" r="52"/><circle class="r2" cx="60" cy="60" r="36"/><circle class="r1" cx="60" cy="60" r="20"/><circle class="core" cx="60" cy="60" r="3"/>` +
    `<g class="sat" style="transform:rotate(${ang}deg)"><circle cx="96" cy="60" r="4.2"/></g></svg>` +
    `<div class="cc-pv-kick">${esc(c.label)} / ${esc(it.tag)}</div><h3 class="cc-pv-title">${esc(it.title)}</h3>` +
    (d.here ? '<div class="cc-pv-here">You are here</div>' : '') +
    `<p class="cc-pv-body">${esc(d.body || it.sub)}</p>` + (d.note ? `<p class="cc-pv-note">${esc(d.note)}</p>` : '') + tags +
    `<dl class="cc-pv-meta">${d.dest ? `<dt>Leads to</dt><dd class="mono-dd">${esc(d.dest)}</dd>` : ''}${status}</dl>` +
    `<div class="cc-pv-act"><kbd>↵</kbd>${esc(it.verb || 'Run')}</div>`;
}

/* strip: where you are, and how much you have explored */
function renderStrip() {
  const cur = N.current(), loc = cur ? `${SECTOR_NAME.projects} › ${MISSIONS[cur].short}` : (SECTOR_NAME[N.activeSector()] || 'Entry');
  $('#cc-loc').innerHTML = `<span>LOCATION</span> ${esc(loc)}`;
  const s = Explore.summary(), p = $('#cc-prog');
  $('b', p).textContent = s.pct + '%'; $('i', p).style.transform = `scaleX(${s.pct / 100})`;
  p.title = `Exploration progress: ${s.pct}%`;
}

/* 7 ── open / close ────────────────────────────────────────────────────── */
const INERT = () => $$('main, header, footer, .dock, .interaction-bar, .skip-link');
function fitViewport() {   // keeps the sheet above the on-screen keyboard on phones
  const vv = window.visualViewport; if (!vv) return;
  overlay.style.setProperty('--cc-vh', vv.height + 'px'); overlay.style.setProperty('--cc-top', vv.offsetTop + 'px');
}
function open() {
  if (state.isOpen) return;
  state.lastFocus = document.activeElement; state.isOpen = true; state.engaging = false; state.confirm = null; state.firstPaint = true;
  N.closeLog();
  state.items = buildCatalog(); state.q = ''; state.cat = 'all'; input.value = '';
  renderStrip(); engageEl.textContent = '';
  panel.classList.remove('is-engaging');
  input.placeholder = narrow.matches ? PH_NARROW : PH_WIDE;
  overlay.setAttribute('aria-hidden', 'false'); fitViewport();
  INERT().forEach(n => { n.inert = true; });
  overlay.classList.add('open');
  render(); list.scrollTop = 0;
  requestAnimationFrame(() => { state.firstPaint = false; setActive(state.active, { scroll: false, instant: true }); });
  // Phones: do not raise the keyboard until the visitor taps the field, so the list can be browsed first.
  if (coarse.matches) panel.focus({ preventScroll: true }); else input.focus({ preventScroll: true });
  $$('[data-open-command]').forEach(b => b.setAttribute('aria-expanded', 'true'));
}
function close({ restore = true } = {}) {
  if (!state.isOpen) return;
  state.isOpen = false; state.confirm = null;
  overlay.classList.remove('open'); overlay.setAttribute('aria-hidden', 'true');
  INERT().forEach(n => { n.inert = false; });
  $$('[data-open-command]').forEach(b => b.setAttribute('aria-expanded', 'false'));
  const f = state.lastFocus;
  if (restore && f && document.contains(f) && typeof f.focus === 'function') f.focus({ preventScroll: true });
}
const toggle = () => state.isOpen ? close() : open();
window.AAPortfolio.command = { open, close, toggle, get isOpen() { return state.isOpen; } };

/* 8 ── running a command ───────────────────────────────────────────────── */
function run(entry) {
  if (!entry || state.engaging) return;
  const it = entry.item;
  if (it.confirm && state.confirm !== it.id) { state.confirm = it.id; render({ keepActive: true }); announce('Press Enter again to confirm.'); return; }
  state.engaging = true; state.confirm = null;
  recent.add(it.id);
  document.dispatchEvent(new CustomEvent('portfolio:command', { detail: { id: it.id, cat: it.cat, title: it.title } }));
  const go = () => {
    const back = state.lastFocus;
    close({ restore: !!it.keepFocus }); state.engaging = false;
    try { it.run(); } catch (e) { console.error('command failed', it.id, e); }
    // Some actions (the clipboard fallback) drop focus to <body>; hand it back to where the visitor was.
    if (it.keepFocus) setTimeout(() => { if ((!document.activeElement || document.activeElement === document.body) && back && document.contains(back)) back.focus({ preventScroll: true }); }, 0);
  };
  if (N.reduced()) { go(); return; }
  // A brief "engage" beat: the row flares and the footer names the destination, then the palette lets go.
  const row = $(`.cc-row[data-idx="${state.flat.indexOf(entry)}"]`, rowsEl);
  row && row.classList.add('is-engaged'); panel.classList.add('is-engaging');
  engageEl.textContent = 'ENGAGING › ' + it.title.toUpperCase();
  setTimeout(go, 190);
}

/* 9 ── keyboard & pointer ──────────────────────────────────────────────── */
function setCat(id, { focus = false } = {}) {
  state.cat = id; state.confirm = null; render();
  list.scrollTop = 0;
  if (focus) { const b = $(`.cc-chip[data-cat="${id}"]`, chipsEl); b && b.focus(); }
}
function cycleCat(dir, focus) {
  const ids = ['all', ...CATS.map(c => c.id)], i = ids.indexOf(state.cat);
  setCat(ids[(i + dir + ids.length) % ids.length], { focus });
}
input.addEventListener('input', () => { state.q = input.value; state.confirm = null; render(); list.scrollTop = 0; });
clearBtn.addEventListener('click', () => { input.value = ''; state.q = ''; render(); input.focus(); });
$('#cc-close').addEventListener('click', () => close());
chipsEl.addEventListener('click', e => { const b = e.target.closest('.cc-chip'); if (b) setCat(b.dataset.cat, { focus: true }); });
rowsEl.addEventListener('click', e => {
  const sug = e.target.closest('[data-q]'); if (sug) { input.value = sug.dataset.q; state.q = sug.dataset.q; render(); input.focus(); return; }
  const r = e.target.closest('.cc-row'); if (!r) return;
  const i = +r.dataset.idx; setActive(i, { scroll: false }); run(state.flat[i]);
});
// Hover moves the selection only when the pointer really moves (scrolling under a still pointer must not steal it).
let lastXY = '';
rowsEl.addEventListener('mousemove', e => {
  const xy = e.clientX + ',' + e.clientY; if (xy === lastXY) return; lastXY = xy;
  const r = e.target.closest('.cc-row'); if (r && +r.dataset.idx !== state.active) setActive(+r.dataset.idx, { scroll: false });
});
rowsEl.addEventListener('mousedown', e => { if (!e.target.closest('[data-q]')) e.preventDefault(); });   // keep focus in the field
overlay.addEventListener('mousedown', e => { if (e.target === overlay) close(); });
overlay.addEventListener('touchstart', e => { if (e.target === overlay) { e.preventDefault(); close(); } }, { passive: false });
overlay.addEventListener('wheel', e => { if (e.target === overlay) e.preventDefault(); }, { passive: false });

panel.addEventListener('keydown', e => {
  if (e.isComposing) return;
  const k = e.key, onInput = e.target === input, onChip = e.target.classList && e.target.classList.contains('cc-chip');
  if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); if (state.flat.length) setActive(state.active + (k === 'ArrowDown' ? 1 : -1)); return; }
  if (k === 'PageDown' || k === 'PageUp') { e.preventDefault(); if (state.flat.length) setActive(Math.max(0, Math.min(state.flat.length - 1, state.active + (k === 'PageDown' ? 6 : -6)))); return; }
  if ((k === 'Home' || k === 'End') && (onInput && (!input.value || e.ctrlKey || e.metaKey))) { e.preventDefault(); if (state.flat.length) setActive(k === 'Home' ? 0 : state.flat.length - 1); return; }
  if (k === 'Enter' && (onInput || e.target === list)) { e.preventDefault(); run(state.flat[state.active]); return; }
  if ((k === 'ArrowLeft' || k === 'ArrowRight') && ((onInput && !input.value) || onChip)) { e.preventDefault(); cycleCat(k === 'ArrowRight' ? 1 : -1, onChip); return; }
  if (k === 'Tab') {   // keep Tab inside the dialog: field → filter → close → field
    const stops = [input, $('.cc-chip[tabindex="0"]', chipsEl), $('#cc-close')].filter(Boolean), i = stops.indexOf(document.activeElement);
    const next = e.shiftKey ? (i <= 0 ? stops.length - 1 : i - 1) : (i === stops.length - 1 ? 0 : i + 1);
    e.preventDefault(); stops[next].focus(); return;
  }
  // typing from anywhere in the dialog goes to the field
  if (k.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && !onInput && e.target !== clearBtn) input.focus();
});
// Global keys: open (Ctrl/⌘+K, or "/" outside form fields), close (Esc, Ctrl/⌘+K)
addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') { e.preventDefault(); toggle(); return; }
  if (e.key === 'Escape' && state.isOpen) {
    e.preventDefault();
    if (state.confirm) { state.confirm = null; render({ keepActive: true }); announce('Cancelled.'); return; }
    close(); return;
  }
  if (e.key === '/' && !state.isOpen && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) && !document.activeElement.isContentEditable) { e.preventDefault(); open(); }
});
document.addEventListener('click', e => { const t = e.target.closest('[data-open-command]'); if (t) { e.preventDefault(); open(); } });
if (window.visualViewport) { visualViewport.addEventListener('resize', fitViewport); visualViewport.addEventListener('scroll', fitViewport); }
addEventListener('resize', () => { if (state.isOpen) setActive(state.active, { scroll: false, instant: true }); });
})();
