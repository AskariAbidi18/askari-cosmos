/* ═══════════════════════════════════════════════════════════════════════════
   Discoveries: the achievement layer on top of the exploration log.
   Each achievement is a small constellation: faint stars until earned, then its
   lines are drawn. Nothing here counts clicks; every condition is something the
   visitor saw, completed or found.

   Inputs (all events, so no component depends on this file):
     Explore.on                  checkpoints from the exploration log
     portfolio:discovery {id}    moments inside labs, architecture views, secrets
     portfolio:star {id, user}   constellation selections
     portfolio:command {id}      command center runs
   Independent of the locked background scene.

   Sections: 1 definitions · 2 store · 3 notice · 4 log panel · 5 triggers · 6 boot
   ═══════════════════════════════════════════════════════════════════════════ */
(() => {
'use strict';
const AA = window.AAPortfolio;
const logEl = document.getElementById('explore-log');
if (!AA || !logEl) return;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const Explore = AA.explore;

/* 1 ── definitions ─────────────────────────────────────────────────────────
   sig = [stars as [x,y] in a 32×32 box, lines as star indexes]. `hint` is all a
   hidden entry shows until it is found. Add one row here, then call unlock(id). */
const REGIONS = [
  { id: 'missions', label: 'Missions',            color: '#b5f36b' },
  { id: 'sky',      label: 'Constellation',       color: '#b69fe0' },
  { id: 'ship',     label: 'Around the site',     color: '#6fd0c0' },
  { id: 'hidden',   label: 'Uncharted',           color: '#d7a76a' }
];
const LIST = [
  { id: 'first-light', region: 'missions', name: 'First Light', desc: 'Opened your first mission.', todo: 'Open any mission.',
    sig: [[[16, 16], [16, 4], [28, 16], [16, 28], [4, 16]], [[0, 1], [0, 2], [0, 3], [0, 4]]] },
  { id: 'full-survey', region: 'missions', name: 'Full Survey', desc: 'Surveyed all four missions.', todo: 'Open all four missions.',
    sig: [[[6, 8], [25, 5], [27, 24], [8, 27]], [[0, 1], [1, 2], [2, 3], [3, 0]]] },
  { id: 'flight-tested', region: 'missions', name: 'Flight Tested', desc: 'Ran every experiment on board.', todo: 'Run the lab in all four missions.',
    sig: [[[16, 3], [27, 27], [16, 20], [5, 27]], [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2]]] },
  { id: 'under-hull', region: 'missions', name: 'Under the Hull', desc: 'Traced a system through every stage.', todo: 'Visit every step of one Architecture view.',
    sig: [[[3, 24], [10, 10], [16, 22], [23, 8], [29, 20]], [[0, 1], [1, 2], [2, 3], [3, 4]]] },
  { id: 'nothing-lost', region: 'missions', name: 'Nothing Lost', desc: 'Jobs failed, and retries brought every one home.', todo: 'In AsyncForge, finish every job at a failure rate of 30% or more.',
    sig: [[[16, 4], [27, 12], [23, 26], [9, 26], [5, 12], [11, 6]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]]] },

  { id: 'thread-walker', region: 'sky', name: 'Thread Walker', desc: 'Travelled a chain of connected stars.', todo: 'Select four connected stars, one after another.',
    sig: [[[4, 27], [13, 18], [18, 24], [28, 5]], [[0, 1], [1, 2], [2, 3]]] },
  { id: 'cartographer', region: 'sky', name: 'Cartographer', desc: 'Charted all six areas of the technical sky.', todo: 'Inspect something in each of the six skill areas.',
    sig: [[[16, 3], [27, 10], [27, 22], [16, 29], [5, 22], [5, 10]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0]]] },
  { id: 'wormhole', region: 'sky', name: 'Wormhole', desc: 'Jumped from a skill straight to the work that uses it.', todo: 'Follow a mission link from a technology or a star.',
    sig: [[[4, 6], [11, 4], [8, 12], [24, 20], [28, 27], [21, 28]], [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 3]]] },

  { id: 'navigator', region: 'ship', name: 'Navigator', desc: 'Plotted a course from the Command Center.', todo: 'Go somewhere using the Command Center.',
    sig: [[[16, 3], [21, 16], [16, 29], [11, 16], [27, 5]], [[0, 1], [1, 2], [2, 3], [3, 0], [1, 4]]] },
  { id: 'flight-record', region: 'ship', name: 'Flight Record', desc: 'Read the full service record.', todo: 'Open all the experience entries.',
    sig: [[[9, 5], [9, 16], [9, 27], [24, 5], [20, 16], [26, 27]], [[0, 1], [1, 2], [0, 3], [1, 4], [2, 5]]] },
  { id: 'charted', region: 'ship', name: 'Charted Space', desc: 'Nothing on the exploration log is left unvisited.', todo: 'Complete every row of the Progress tab.',
    sig: [[[16, 2], [20, 12], [30, 12], [22, 19], [25, 29], [16, 23], [7, 29], [10, 19], [2, 12], [12, 12]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 0]]] },

  { id: 'faint-signal', region: 'hidden', name: 'Faint Signal', desc: 'Found the dim star at the edge of the map.', hint: 'Something glimmers past the last line.',
    sig: [[[7, 24], [18, 7], [26, 21]], [[0, 1], [1, 2]]] },
  { id: 'horizon', region: 'hidden', name: 'Event Horizon', desc: 'Asked the Command Center about the thing behind the page.', hint: 'Search for what bends the light back there.',
    sig: [[[16, 5], [25, 9], [29, 16], [25, 23], [16, 27], [7, 23], [3, 16], [7, 9]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0], [6, 2]]] },
  { id: 'severed', region: 'hidden', name: 'Severed Orbit', desc: 'Cut the campus graph until no route survived.', hint: 'Every router has a bad day.',
    sig: [[[3, 22], [9, 11], [13, 17], [20, 15], [24, 23], [29, 9]], [[0, 1], [1, 2], [3, 4], [4, 5]]] },
  { id: 'runaway', region: 'hidden', name: 'Runaway Gradient', desc: 'Pushed a model until its training diverged.', hint: 'Some pipelines should not skip a step.',
    sig: [[[3, 28], [11, 26], [18, 22], [23, 15], [27, 3]], [[0, 1], [1, 2], [2, 3], [3, 4]]] }
];
const BY_ID = Object.fromEntries(LIST.map(a => [a.id, a]));
const COLOR = Object.fromEntries(REGIONS.map(r => [r.id, r.color]));

function sigil(a, on) {
  const [pts, lines] = a.sig;
  const path = on ? lines.map(([i, j], n) => `<path pathLength="1" style="--n:${n}" d="M${pts[i]}L${pts[j]}"/>`).join('') : '';
  return `<svg class="sigil${on ? ' is-on' : ''}" style="--c:${COLOR[a.region]}" viewBox="-2 -2 36 36" aria-hidden="true">${path}${pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${on ? 2 : 1.3}"/>`).join('')}</svg>`;
}

/* 2 ── store ───────────────────────────────────────────────────────────── */
const KEY = 'aa-portfolio-discoveries-v1';
let got = new Set(), unread = new Set(), persistent = true;
try {
  const p = JSON.parse(localStorage.getItem(KEY) || 'null');
  if (p) {
    got = new Set((Array.isArray(p.got) ? p.got : []).filter(id => BY_ID[id]));
    unread = new Set((Array.isArray(p.unread) ? p.unread : []).filter(id => got.has(id)));
  }
} catch (e) { persistent = false; }
function save() { if (!persistent) return; try { localStorage.setItem(KEY, JSON.stringify({ got: [...got], unread: [...unread] })); } catch (e) { persistent = false; } }

function unlock(id, { quiet = false } = {}) {
  if (!BY_ID[id] || got.has(id)) return false;
  got.add(id);
  if (!quiet) unread.add(id);
  save(); render();
  if (!quiet) announce(id);
  document.dispatchEvent(new CustomEvent('portfolio:unlock', { detail: { id } }));
  return true;
}

/* 3 ── notice: one quiet card under the header; several unlocks share it ── */
const note = document.createElement('div');
note.className = 'disc-note'; note.hidden = true;
const live = document.createElement('p');
live.className = 'sr-only'; live.id = 'disc-live'; live.setAttribute('role', 'status');
document.body.insertBefore(note, $('header'));
document.body.insertBefore(live, note);
let queue = [], flushTimer = 0, hideTimer = 0, held = false;

function announce(id) {
  queue.push(id);
  clearTimeout(flushTimer); flushTimer = setTimeout(flush, 650);   // lets the action's own result land first
}
function flush() {
  if (!queue.length) return;
  if (AA.command && AA.command.isOpen) { flushTimer = setTimeout(flush, 300); return; }
  const ids = queue.filter(id => got.has(id)); queue = [];
  if (!ids.length) return;
  const items = ids.map(id => BY_ID[id]), first = items[0], many = items.length > 1;
  const title = many ? `${items.length} discoveries` : first.name;
  const body = many ? items.map(a => a.name).join(', ') : first.desc;
  live.textContent = `Discovery unlocked: ${many ? body : `${title}. ${body}`}`;
  chip.classList.remove('glint'); void chip.offsetWidth; chip.classList.add('glint');
  if (!logEl.hidden) { if (tab === 'disc') markRead(); return; }      // the log is already showing it
  note.innerHTML = `<button type="button" class="disc-note-open">${sigil(first, true)}<span><small>${first.region === 'hidden' && !many ? 'Hidden discovery' : 'Discovery'}</small><b>${title}</b><span>${body}</span></span></button><button type="button" class="disc-note-x" aria-label="Dismiss">✕</button>`;
  note.hidden = false; held = false;
  note.classList.remove('show'); void note.offsetWidth; note.classList.add('show');
  schedule(5200);
}
function schedule(ms) { clearTimeout(hideTimer); hideTimer = setTimeout(() => { if (!held) hideNote(); }, ms); }
function hideNote() { clearTimeout(hideTimer); note.hidden = true; note.classList.remove('show'); }
const hold = on => { held = on; if (!on) schedule(2200); };
note.addEventListener('pointerenter', () => hold(true));
note.addEventListener('pointerleave', () => hold(false));
note.addEventListener('focusin', () => hold(true));
note.addEventListener('focusout', () => hold(false));
note.addEventListener('click', e => {
  e.stopPropagation();                                   // the page's "click outside closes the log" must not see this
  if (e.target.closest('.disc-note-x')) { hideNote(); return; }
  selectTab('disc'); AA.nav.openLog(); hideNote();
  $('#log-tab-disc').focus({ preventScroll: true });
});

/* 4 ── log panel: Progress (existing rows) and Discoveries ─────────────── */
const chip = $('#explore-chip'), countEl = $('#disc-count'), listEl = $('#disc-list');
const tabs = $$('[role="tab"]', logEl);
let tab = 'progress';
function selectTab(id, focus) {
  tab = id;
  tabs.forEach(t => {
    const on = t.dataset.logTab === id;
    t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1;
    document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    if (on && focus) t.focus();
  });
  if (id === 'disc' && !logEl.hidden) markRead();
}
tabs.forEach(t => t.addEventListener('click', () => selectTab(t.dataset.logTab)));
$('.log-tabs', logEl).addEventListener('keydown', e => {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
  e.preventDefault();
  selectTab(e.key === 'Home' ? 'progress' : e.key === 'End' ? 'disc' : tab === 'progress' ? 'disc' : 'progress', true);
});

// "New" tags stay for as long as the panel is open; the header dot clears as soon as they are on screen.
let fresh = new Set();
function markRead() { if (!unread.size) return; unread.forEach(id => fresh.add(id)); unread.clear(); save(); render(); }
new MutationObserver(() => {
  if (logEl.hidden) { fresh.clear(); render(); return; }
  hideNote();
  if (unread.size) selectTab('disc'); else if (tab === 'disc') render();
}).observe(logEl, { attributes: true, attributeFilter: ['hidden'] });

function row(a) {
  const on = got.has(a.id), secret = a.region === 'hidden' && !on, isNew = unread.has(a.id) || fresh.has(a.id);
  return `<li class="disc${on ? ' is-on' : ''}" data-id="${a.id}">${sigil(a, on)}<div><b>${secret ? 'Unknown signal' : a.name}${isNew ? '<em>New</em>' : ''}</b><span>${on ? a.desc : secret ? a.hint : a.todo}</span><span class="sr-only">${on ? 'Unlocked' : 'Locked'}</span></div></li>`;
}
function render() {
  listEl.innerHTML = REGIONS.map(r => {
    const items = LIST.filter(a => a.region === r.id);
    return `<div class="disc-region" style="--c:${r.color}"><h3>${r.label}<span>${items.filter(a => got.has(a.id)).length} of ${items.length}</span></h3><ul>${items.map(row).join('')}</ul></div>`;
  }).join('');
  countEl.textContent = got.size;
  $('#disc-tab-count').textContent = `${got.size}/${LIST.length}`;
  chip.classList.toggle('has-unread', unread.size > 0);
  chip.setAttribute('aria-label', `Exploration progress ${Explore.summary().pct} percent, ${got.size} of ${LIST.length} discoveries${unread.size ? `, ${unread.size} new` : ''}. Open the log.`);
}

/* 5 ── triggers ────────────────────────────────────────────────────────── */
function fromLog(opts) {
  const g = Object.fromEntries(Explore.summary().groups.map(x => [x.id, x]));
  const all = id => g[id].done === g[id].total;
  if (g.missions.done) unlock('first-light', opts);
  if (all('missions')) unlock('full-survey', opts);
  if (all('labs')) unlock('flight-tested', opts);
  if (all('areas')) unlock('cartographer', opts);
  if (all('roles')) unlock('flight-record', opts);
  if (Explore.summary().done === Explore.summary().total) unlock('charted', opts);
}
// The research entry is already expanded on arrival, so reading the section counts as having opened it.
function creditOpenRole() { if (Explore.has('sections', 'experience') && $('#exp-research.is-open')) Explore.mark('roles', 'research'); }

let path = [];                                           // constellation chain the visitor is walking
Explore.on(d => {
  if (d.group === 'reset') {
    got.clear(); unread.clear(); fresh.clear(); queue = []; path = []; clearTimeout(flushTimer);
    hideNote(); save(); render(); resetSignal(); return;
  }
  if (d.group === 'sections' && d.key === 'experience') creditOpenRole();
  fromLog(); render();
});

const INNER = { traced: 'under-hull', recovered: 'nothing-lost', 'no-route': 'severed', diverged: 'runaway', horizon: 'horizon' };
document.addEventListener('portfolio:discovery', e => { if (INNER[e.detail.id]) unlock(INNER[e.detail.id]); });

const links = new Set(((AA.constellation && AA.constellation.edges) || []).flatMap(e => [e.a + '|' + e.b, e.b + '|' + e.a]));
document.addEventListener('portfolio:star', e => {
  const { id, user } = e.detail;
  if (!user) { path = []; return; }                      // guided threads play themselves; they do not count
  const at = path.indexOf(id);
  if (at >= 0) path = path.slice(0, at + 1);
  else if (path.length && links.has(path[path.length - 1] + '|' + id)) path.push(id);
  else path = [id];
  if (path.length >= 4) unlock('thread-walker');
});
document.addEventListener('click', e => {
  if (e.target.closest('#skill-inspector a[href^="#mission-"], #cx-panel a[href^="#mission-"]')) unlock('wormhole');
});
document.addEventListener('portfolio:command', e => {
  if (!['act:reset', 'act:horizon', 'act:log'].includes(e.detail.id)) unlock('navigator');
});

// the faint star past the footer
const faint = $('#faint-star'), faintMsg = $('#faint-msg');
function resetSignal() { faint.classList.remove('is-found'); faintMsg.textContent = ''; }
faint.addEventListener('click', () => {
  faint.classList.add('is-found');
  faintMsg.textContent = 'You read all the way to the edge of the map. Thanks for looking closely.';
  unlock('faint-signal');
});

/* 6 ── boot: credit progress made before this feature existed, silently ── */
if (got.has('faint-signal')) faint.classList.add('is-found');
creditOpenRole();
fromLog({ quiet: true });
selectTab('progress');
render();

AA.discoveries = { unlock, has: id => got.has(id), get count() { return got.size; }, total: LIST.length, ids: LIST.map(a => a.id) };
})();
