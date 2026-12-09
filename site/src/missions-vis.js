/* MISSION PLANETS + PROJECT HOLOGRAMS
   Each mission card gets (1) a planet with its own surface, orbit and palette and (2) a wireframe "hologram"
   schematic that opens on hover, keyboard focus, or (touch) when the card is centred in view.
   Every label comes from text already on the site (card copy, tags, lab inputs, architecture panel).
   Cards stay fully clickable: all added layers are pointer-events:none. */
(() => {
'use strict';
const RM = matchMedia('(prefers-reduced-motion: reduce)');
const NOHOVER = matchMedia('(hover: none)');
const HEAD = '<svg viewBox="0 0 560 185" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">';
const orbitPath = (cx, cy, rx, ry) => `M${cx - rx} ${cy} a${rx} ${ry} 0 1 0 ${rx * 2} 0 a${rx} ${ry} 0 1 0 ${-rx * 2} 0`;
const CX = 140, CY = 100, R = 40;

/* ── planets ─────────────────────────────────────────────────────────── */
const PLANETS = {
  // Campus: a surveyed world — graticule + a routed path across the surface, one moon
  campus: `${HEAD}<defs>
   <radialGradient id="pc-s" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#7cbc52"/><stop offset=".5" stop-color="#2f5d2d"/><stop offset="1" stop-color="#0b1a0e"/></radialGradient>
   <radialGradient id="pc-h"><stop offset=".62" stop-color="#b5f36b" stop-opacity="0"/><stop offset=".72" stop-color="#b5f36b" stop-opacity=".2"/><stop offset="1" stop-color="#b5f36b" stop-opacity="0"/></radialGradient>
   <radialGradient id="pc-t" cx=".3" cy=".28" r=".85"><stop offset=".4" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".72"/></radialGradient>
   <clipPath id="pc-c"><circle cx="${CX}" cy="${CY}" r="${R}"/></clipPath></defs>
   <circle class="mp-halo" cx="${CX}" cy="${CY}" r="64" fill="url(#pc-h)"/>
   <g transform="rotate(-16 ${CX} ${CY})"><ellipse cx="${CX}" cy="${CY}" rx="92" ry="24" class="mp-orbit"/>
    <circle r="3.2" fill="#d9f7b0"><animateMotion dur="15s" repeatCount="indefinite" path="${orbitPath(CX, CY, 92, 24)}"/></circle></g>
   <circle cx="${CX}" cy="${CY}" r="${R}" fill="url(#pc-s)"/>
   <g clip-path="url(#pc-c)" fill="none" stroke="#b5f36b" stroke-opacity=".28" stroke-width=".8">
    <ellipse cx="${CX}" cy="${CY}" rx="14" ry="${R}"/><ellipse cx="${CX}" cy="${CY}" rx="28" ry="${R}"/><line x1="${CX}" y1="${CY - R}" x2="${CX}" y2="${CY + R}"/>
    <line x1="${CX - R}" y1="${CY - 22}" x2="${CX + R}" y2="${CY - 22}"/><line x1="${CX - R}" y1="${CY - 8}" x2="${CX + R}" y2="${CY - 8}"/><line x1="${CX - R}" y1="${CY + 8}" x2="${CX + R}" y2="${CY + 8}"/><line x1="${CX - R}" y1="${CY + 22}" x2="${CX + R}" y2="${CY + 22}"/>
    <path class="mp-flow" d="M112 118 C124 104 134 110 143 96 S162 88 170 78" stroke="#eaffc9" stroke-opacity=".85" stroke-width="1.4" stroke-dasharray="4 4"/></g>
   <circle cx="112" cy="118" r="2.2" fill="#eaffc9"/><circle cx="170" cy="78" r="2.2" fill="#eaffc9"/>
   <circle cx="${CX}" cy="${CY}" r="${R}" fill="url(#pc-t)"/></svg>`,

  // AsyncForge: an ember-bronze world with a worker ring — moons are workers circling the queue
  async: `${HEAD}<defs>
   <radialGradient id="pa-s" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="#e2b274"/><stop offset=".45" stop-color="#8a5c2a"/><stop offset="1" stop-color="#1a1109"/></radialGradient>
   <radialGradient id="pa-h"><stop offset=".6" stop-color="#d7a76a" stop-opacity="0"/><stop offset=".72" stop-color="#d7a76a" stop-opacity=".16"/><stop offset="1" stop-color="#d7a76a" stop-opacity="0"/></radialGradient>
   <radialGradient id="pa-t" cx=".3" cy=".28" r=".85"><stop offset=".4" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".72"/></radialGradient>
   <clipPath id="pa-c"><circle cx="${CX}" cy="${CY}" r="${R}"/></clipPath>
   <clipPath id="pa-f"><rect x="0" y="${CY}" width="280" height="90"/></clipPath></defs>
   <circle class="mp-halo" cx="${CX}" cy="${CY}" r="66" fill="url(#pa-h)"/>
   <g transform="rotate(-20 ${CX} ${CY})"><ellipse cx="${CX}" cy="${CY}" rx="84" ry="17" fill="none" stroke="#d7a76a" stroke-opacity=".5" stroke-width="3.5"/></g>
   <circle cx="${CX}" cy="${CY}" r="${R}" fill="url(#pa-s)"/>
   <g clip-path="url(#pa-c)" fill="none" stroke="#2a1a0c" stroke-opacity=".5" stroke-width="3"><path d="M96 86 Q140 80 184 88"/><path d="M96 100 Q140 94 184 102"/><path d="M98 114 Q140 108 182 116"/></g>
   <circle cx="${CX}" cy="${CY}" r="${R}" fill="url(#pa-t)"/>
   <g transform="rotate(-20 ${CX} ${CY})"><g clip-path="url(#pa-f)"><ellipse cx="${CX}" cy="${CY}" rx="84" ry="17" fill="none" stroke="#e8be84" stroke-opacity=".8" stroke-width="3.5"/></g>
    <g fill="#ffe3b8"><circle r="2.6"><animateMotion dur="9s" repeatCount="indefinite" path="${orbitPath(CX, CY, 84, 17)}"/></circle>
    <circle r="2.6"><animateMotion dur="9s" begin="-3s" repeatCount="indefinite" path="${orbitPath(CX, CY, 84, 17)}"/></circle>
    <circle r="2.6"><animateMotion dur="9s" begin="-6s" repeatCount="indefinite" path="${orbitPath(CX, CY, 84, 17)}"/></circle></g></g></svg>`,

  // BareMetalML: a bare wireframe sphere — nothing but lattice, rotating meridians, a chip in orbit
  ml: `${HEAD}<defs>
   <radialGradient id="pm-s" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="#2c382a"/><stop offset="1" stop-color="#060906"/></radialGradient>
   <radialGradient id="pm-h"><stop offset=".62" stop-color="#cfe8b5" stop-opacity="0"/><stop offset=".72" stop-color="#cfe8b5" stop-opacity=".12"/><stop offset="1" stop-color="#cfe8b5" stop-opacity="0"/></radialGradient></defs>
   <circle class="mp-halo" cx="${CX}" cy="${CY}" r="62" fill="url(#pm-h)"/>
   <circle cx="${CX}" cy="${CY}" r="${R}" fill="url(#pm-s)" stroke="#cfe8b5" stroke-opacity=".6" stroke-width="1"/>
   <g fill="none" stroke="#cfe8b5" stroke-opacity=".38" stroke-width=".8">
    ${[-28, -14, 0, 14, 28].map(d => `<ellipse cx="${CX}" cy="${CY + d}" rx="${Math.sqrt(R * R - d * d).toFixed(1)}" ry="4"/>`).join('')}
    ${[0, 1, 2, 3].map(i => `<ellipse cx="${CX}" cy="${CY}" rx="${R}" ry="${R}"><animate attributeName="rx" values="${R};0;${R}" dur="12s" begin="${-i * 3}s" repeatCount="indefinite"/></ellipse>`).join('')}</g>
   <g fill="#e4f6d0"><circle cx="${CX - 30}" cy="${CY}" r="1.8"/><circle cx="${CX + 18}" cy="${CY + 14}" r="1.8"/><circle cx="${CX - 6}" cy="${CY - 14}" r="1.8"/><circle cx="${CX + 30}" cy="${CY - 4}" r="1.8"/></g>
   <g transform="rotate(12 ${CX} ${CY})"><ellipse cx="${CX}" cy="${CY}" rx="88" ry="28" class="mp-orbit"/>
    <rect x="-3" y="-3" width="6" height="6" fill="#dff5c4" transform="rotate(45)"><animateMotion dur="16s" repeatCount="indefinite" rotate="0" path="${orbitPath(CX, CY, 88, 28)}"/></rect></g></svg>`,

  // ErgoCare: a banded world with a slow signal pulse — the "risk" body
  ergo: `${HEAD}<defs>
   <radialGradient id="pe-s" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="#e08a76"/><stop offset=".5" stop-color="#8a4a40"/><stop offset="1" stop-color="#1c0f0e"/></radialGradient>
   <radialGradient id="pe-h"><stop offset=".6" stop-color="#e0806f" stop-opacity="0"/><stop offset=".72" stop-color="#e0806f" stop-opacity=".15"/><stop offset="1" stop-color="#e0806f" stop-opacity="0"/></radialGradient>
   <radialGradient id="pe-t" cx=".3" cy=".28" r=".85"><stop offset=".4" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".72"/></radialGradient>
   <clipPath id="pe-c"><circle cx="${CX}" cy="${CY}" r="${R}"/></clipPath></defs>
   <circle class="mp-halo" cx="${CX}" cy="${CY}" r="66" fill="url(#pe-h)"/>
   <g fill="none" stroke="#e0806f" stroke-width="1"><circle cx="${CX}" cy="${CY}" r="${R}"><animate attributeName="r" values="${R};78" dur="5s" repeatCount="indefinite"/><animate attributeName="stroke-opacity" values=".45;0" dur="5s" repeatCount="indefinite"/></circle>
    <circle cx="${CX}" cy="${CY}" r="${R}"><animate attributeName="r" values="${R};78" dur="5s" begin="-2.5s" repeatCount="indefinite"/><animate attributeName="stroke-opacity" values=".45;0" dur="5s" begin="-2.5s" repeatCount="indefinite"/></circle></g>
   <circle cx="${CX}" cy="${CY}" r="${R}" fill="url(#pe-s)"/>
   <g clip-path="url(#pe-c)"><rect x="90" y="72" width="100" height="7" fill="#f0b7a6" opacity=".22"/><rect x="90" y="86" width="100" height="10" fill="#3a1d1a" opacity=".4"/><rect x="90" y="101" width="100" height="6" fill="#f0b7a6" opacity=".2"/><rect x="90" y="113" width="100" height="9" fill="#3a1d1a" opacity=".4"/></g>
   <circle cx="${CX}" cy="${CY}" r="${R}" fill="url(#pe-t)"/></svg>`
};

/* ── holograms ───────────────────────────────────────────────────────── */
const T = (x, y, s, a = 'middle') => `<text class="ht fi" x="${x}" y="${y}" text-anchor="${a}">${s}</text>`;
const HOLO = {
  // Campus: simulated graph, A* route S→D, a closed path, Haversine straight-line heuristic
  campus: () => {
    const N = { S: [70, 125], a: [130, 70], b: [150, 128], c: [215, 48], d: [232, 102], e: [300, 135], f: [322, 70], g: [392, 44], h: [402, 108], D: [470, 70], i: [466, 134] };
    const E = ['Sa', 'Sb', 'ac', 'ad', 'bd', 'be', 'cf', 'df', 'de', 'eh', 'fg', 'fh', 'gD', 'hD', 'hi'];
    const edges = E.map(k => `<line class="hl dr" x1="${N[k[0]][0]}" y1="${N[k[0]][1]}" x2="${N[k[1]][0]}" y2="${N[k[1]][1]}"/>`).join('');
    const nodes = Object.entries(N).map(([k, [x, y]]) => k === 'S' || k === 'D' ? `<circle class="hd fi" cx="${x}" cy="${y}" r="6.5"/>` : `<circle class="hb fi" cx="${x}" cy="${y}" r="4.5"/>`).join('');
    return `${HEAD}<path class="hl fi" d="M70 125 Q270 -2 470 70" stroke-dasharray="2 5" stroke-opacity=".45"/>${edges}
     <path class="hl hroute fl" d="M70 125 L130 70 L232 102 L322 70 L402 108 L470 70" stroke="#b5f36b" stroke-width="2"/>
     <g class="ha fi" stroke-width="1.6"><line x1="351" y1="51" x2="363" y2="63"/><line x1="363" y1="51" x2="351" y2="63"/></g>
     ${nodes}${T(70, 146, 'S')}${T(470, 90, 'D')}${T(204, 40, 'h(n)')}
     <circle r="3.4" fill="#eaffc9" class="fi"><animateMotion dur="4.5s" repeatCount="indefinite" path="M70 125 L130 70 L232 102 L322 70 L402 108 L470 70"/></circle>
     <g class="fi"><line x1="418" y1="146" x2="438" y2="146" stroke="#b5f36b" stroke-width="2"/><text class="ht" x="444" y="150">A*</text>
      <g class="ha" stroke-width="1.4"><line x1="478" y1="142" x2="486" y2="150"/><line x1="486" y1="142" x2="478" y2="150"/></g><text class="ht" x="492" y="150">CLOSED</text></g></svg>`;
  },
  // AsyncForge: producers → Redis queue → worker pool → PostgreSQL, with the retry loop
  async: () => `${HEAD}
    <g class="hl">${[62, 90, 118].map(y => `<line class="dr" x1="43" y1="${y}" x2="112" y2="90"/>`).join('')}<line class="dr" x1="190" y1="90" x2="246" y2="90"/><line class="dr" x1="354" y1="90" x2="412" y2="90"/></g>
    ${[62, 90, 118].map(y => `<circle class="hd fi" cx="36" cy="${y}" r="6"/>`).join('')}
    <rect class="hb dr" x="112" y="52" width="78" height="76"/>${[0, 1, 2, 3, 4].map(i => `<rect class="hb fi" x="120" y="${58 + 13 * i}" width="62" height="10"/>`).join('')}
    ${[[248, 58], [304, 58], [248, 94], [304, 94]].map(([x, y]) => `<rect class="hb dr" x="${x}" y="${y}" width="50" height="28"/><circle class="hd fi" cx="${x + 25}" cy="${y + 14}" r="3"/>`).join('')}
    <g class="hl"><path class="dr" d="M412 62 V112 a27 7 0 0 0 54 0 V62"/><ellipse class="dr" cx="439" cy="62" rx="27" ry="7"/><path class="dr" d="M412 80 a27 7 0 0 0 54 0" stroke-opacity=".5"/><path class="dr" d="M412 98 a27 7 0 0 0 54 0" stroke-opacity=".5"/></g>
    <path class="ha fl" d="M301 124 V134 H151 V129" stroke-width="1.4" stroke-dasharray="4 4"/>
    ${T(36, 40, 'PRODUCERS')}${T(151, 40, 'REDIS QUEUE')}${T(301, 40, 'WORKER POOL')}${T(439, 40, 'POSTGRESQL')}${T(226, 149, 'RETRY')}
    <g class="fi"><rect x="496" y="64" width="8" height="8" fill="#b5f36b"/><rect x="496" y="86" width="8" height="8" fill="#d7a76a"/><rect x="496" y="108" width="8" height="8" fill="none" stroke="#e0806f" stroke-width="1.4"/>
     <text class="ht" x="510" y="72">DONE</text><text class="ht" x="510" y="94">RETRY</text><text class="ht" x="510" y="116">FAILED</text></g>
    <g class="fi"><circle r="3" fill="#eaffc9"><animateMotion dur="3.6s" repeatCount="indefinite" path="M36 90 H439"/></circle><circle r="3" fill="#eaffc9"><animateMotion dur="3.6s" begin="-1.8s" repeatCount="indefinite" path="M36 90 H439"/></circle>
     <circle r="3" fill="#d7a76a"><animateMotion dur="3.6s" repeatCount="indefinite" path="M301 124 V134 H151 V129"/></circle></g></svg>`,
  // BareMetalML: DATA+SPLIT → TRANSFORM → FIT → SCORE, with BaseTransformer / BaseModel
  ml: () => {
    const X = [16, 158, 300, 442], names = ['DATA + SPLIT', 'TRANSFORM', 'FIT', 'SCORE'];
    const box = X.map((x, i) => `<rect class="hb dr" x="${x}" y="46" width="112" height="86"/>${T(x + 56, 38, names[i])}${i < 3 ? `<line class="hl dr" x1="${x + 112}" y1="89" x2="${X[i + 1]}" y2="89"/><path class="hd fi" d="M${X[i + 1] - 6} 85 l6 4 -6 4z"/>` : ''}`).join('');
    const solid = [[34, 112], [46, 104], [58, 94], [70, 88], [84, 80], [96, 72], [108, 66]].map(([x, y]) => `<circle class="hd fi" cx="${x}" cy="${y}" r="2.6"/>`).join('');
    const hollow = [[52, 116], [78, 100], [102, 84]].map(([x, y]) => `<circle class="hl fi" cx="${x}" cy="${y}" r="2.8"/>`).join('');
    const chips = ['SCALE', 'ENCODE', 'POLY'].map((s, i) => `<rect class="hb fi" x="172" y="${56 + 24 * i}" width="84" height="18"/><text class="ht fi" x="214" y="${69 + 24 * i}" text-anchor="middle">${s}</text>`).join('');
    return `${HEAD}${box}${solid}${hollow}${chips}
     <path class="hl dr" d="M314 62 C330 100 345 112 398 118" stroke="#b5f36b" stroke-width="1.6"/><circle r="3.4" fill="#eaffc9" class="fi"><animateMotion dur="3.4s" repeatCount="indefinite" path="M314 62 C330 100 345 112 398 118"/></circle>
     <path class="hl dr" d="M456 118 C480 106 500 82 540 62"/>${[[468, 112], [488, 98], [512, 80], [530, 68]].map(([x, y]) => `<circle class="hl fi" cx="${x}" cy="${y}" r="2.8"/>`).join('')}
     ${T(214, 148, 'BaseTransformer')}${T(356, 148, 'BaseModel')}</svg>`;
  },
  // ErgoCare: three questionnaire inputs → PRI / CLS features → XGBoost → risk gauge; rules + RAG → recommendations
  ergo: () => {
    const rows = [['POSTURE', 35], ['COGNITIVE', 45], ['REPETITIVE', 25]].map(([s, v], i) => { const y = 51 + 30 * i; return `${T(16, y, s, 'start')}<rect class="hb dr" x="16" y="${y + 6}" width="104" height="6"/><rect class="hd fi" x="16" y="${y + 6}" width="${(104 * v / 100).toFixed(1)}" height="6"/><line class="hl dr" x1="120" y1="${y + 9}" x2="146" y2="${y + 9}"/>`; }).join('');
    const tree = cx => `<g class="hl fi"><line x1="${cx}" y1="60" x2="${cx - 14}" y2="76"/><line x1="${cx}" y1="60" x2="${cx + 14}" y2="76"/><line x1="${cx - 14}" y1="76" x2="${cx - 22}" y2="96"/><line x1="${cx - 14}" y1="76" x2="${cx - 6}" y2="96"/><line x1="${cx + 14}" y1="76" x2="${cx + 6}" y2="96"/><line x1="${cx + 14}" y1="76" x2="${cx + 22}" y2="96"/></g><g class="hd fi"><circle cx="${cx}" cy="60" r="3"/><circle cx="${cx - 14}" cy="76" r="2.6"/><circle cx="${cx + 14}" cy="76" r="2.6"/>${[-22, -6, 6, 22].map(d => `<circle cx="${cx + d}" cy="96" r="2.2"/>`).join('')}</g>`;
    return `${HEAD}${rows}<line class="hl dr" x1="146" y1="60" x2="146" y2="120"/><line class="hl dr" x1="146" y1="66" x2="171" y2="66"/><line class="hl dr" x1="146" y1="106" x2="171" y2="106"/>
     <circle class="hb dr" cx="186" cy="66" r="15"/><circle class="hb dr" cx="186" cy="106" r="15"/>${T(186, 70, 'PRI')}${T(186, 110, 'CLS')}
     <line class="hl dr" x1="201" y1="66" x2="232" y2="80"/><line class="hl dr" x1="201" y1="106" x2="232" y2="92"/>
     <rect class="hb dr" x="232" y="48" width="120" height="62"/>${tree(262)}${tree(322)}
     <line class="hl dr" x1="352" y1="80" x2="394" y2="92"/>
     <g fill="none" stroke-width="3"><path class="dr" d="M396 100 A44 44 0 0 1 418 61.9" stroke="#b5f36b"/><path class="dr" d="M418 61.9 A44 44 0 0 1 462 61.9" stroke="#d7a76a"/><path class="dr" d="M462 61.9 A44 44 0 0 1 484 100" stroke="#e0806f"/></g>
     <line class="fi" x1="440" y1="100" x2="440" y2="66" stroke="#eaffc9" stroke-width="1.6"><animateTransform attributeName="transform" type="rotate" values="-34 440 100;22 440 100;-34 440 100" dur="7s" repeatCount="indefinite"/></line><circle class="hd fi" cx="440" cy="100" r="3.4"/>
     <path class="hl dr" d="M186 121 V135 H232"/><rect class="hb dr" x="232" y="124" width="60" height="22"/><rect class="hb dr" x="298" y="124" width="54" height="22"/>${T(262, 139, 'RULES')}${T(325, 139, 'RAG')}
     <line class="hl dr" x1="352" y1="135" x2="380" y2="135"/><rect class="hb dr" x="380" y="124" width="120" height="22"/>${T(440, 139, 'RECOMMENDATIONS')}<line class="hl dr" x1="440" y1="106" x2="440" y2="124"/>
     ${T(16, 36, 'QUESTIONNAIRE', 'start')}${T(186, 36, 'FEATURES')}${T(292, 36, 'XGBOOST')}${T(440, 36, 'RISK')}</svg>`;
  }
};
const CAPTION = {
  campus: 'Graph · A* with Haversine heuristic · closed paths · Dijkstra comparison',
  async: 'Producers → Redis queue → worker pool → PostgreSQL · failed jobs re-queued',
  ml: 'Data + split → transform → fit → score · BaseTransformer / BaseModel',
  ergo: 'Questionnaire → engineered features → XGBoost · rules + RAG → recommendations'
};

/* ── mount ───────────────────────────────────────────────────────────── */
const cards = [...document.querySelectorAll('.mission[data-mission]')];
cards.forEach(card => {
  const id = card.dataset.mission, vis = card.querySelector('.mission-visual');
  if (!vis || !PLANETS[id]) return;
  const old = vis.querySelector('svg'); if (old) old.classList.add('mp-old');
  vis.classList.add('mv-on');
  const tags = [...card.querySelectorAll('.tags .tag')].map(t => t.textContent.trim()).join(' · ');
  const sector = card.dataset.category === 'ml' ? 'Applied ML' : 'Backend systems';
  const scene = document.createElement('div'); scene.className = 'mp-scene'; scene.setAttribute('aria-hidden', 'true');
  scene.innerHTML = PLANETS[id] + `<dl class="mp-readout"><div><dt>Sector</dt><dd>${sector}</dd></div><div><dt>Payload</dt><dd>${tags}</dd></div></dl><span class="mp-hint">${NOHOVER.matches ? 'Schematic opens in view' : 'Hover for schematic'}</span>`;
  const holo = document.createElement('div'); holo.className = 'mp-holo'; holo.setAttribute('aria-hidden', 'true');
  holo.innerHTML = HOLO[id]() + `<div class="mp-cap">${CAPTION[id]}</div>`;
  holo.querySelectorAll('.dr').forEach((el, i) => { el.setAttribute('pathLength', '1'); el.style.setProperty('--d', Math.min(i * 30, 520) + 'ms'); });
  holo.querySelectorAll('.fi').forEach((el, i) => el.style.setProperty('--d', Math.min(200 + i * 20, 640) + 'ms'));
  vis.append(scene, holo);
  const chip = document.createElement('span'); chip.className = 'mp-chip'; chip.dataset.p = id; chip.setAttribute('aria-hidden', 'true');
  const h3 = card.querySelector('.mission-top h3'); if (h3) h3.prepend(chip);
});

/* run SMIL orbits only while a card is on screen; hologram auto-opens on touch when centred */
const svgs = new Map(cards.map(c => [c, [...c.querySelectorAll('.mp-scene svg, .mp-holo svg')]]));
const setRun = (c, on) => (svgs.get(c) || []).forEach(s => { try { (on && !RM.matches) ? s.unpauseAnimations() : s.pauseAnimations(); } catch (e) {} });
cards.forEach(c => setRun(c, false));
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver(es => es.forEach(e => setRun(e.target, e.isIntersecting)), { rootMargin: '60px 0px' });
  cards.forEach(c => io.observe(c));
  if (NOHOVER.matches) {
    const mid = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('mv-reveal', e.isIntersecting)), { rootMargin: '-32% 0px -32% 0px' });
    cards.forEach(c => mid.observe(c));
  }
}
/* ── way back to the planets ─────────────────────────────────────────── */
const board = document.getElementById('mission-board'), cons = document.getElementById('mission-console');
if (board && cons) {
  const back = document.createElement('button'); back.type = 'button'; back.className = 'mp-back';
  back.innerHTML = '<span class="mp-back-arrow" aria-hidden="true">←</span><span>Back to mission planets</span><kbd aria-hidden="true">Esc</kbd>';
  cons.insertBefore(back, cons.firstChild);
  const close = () => { const sel = board.querySelector('.mission[data-selected="true"] .mission-open'); if (sel) sel.click(); };
  back.addEventListener('click', close);
  addEventListener('keydown', e => {
    if (e.key !== 'Escape' || e.defaultPrevented || !board.classList.contains('is-compact')) return;
    if (e.target.closest && e.target.closest('input,select,textarea,[role="dialog"],.cc-overlay')) return;
    if (document.querySelector('.cc-overlay.open')) return;
    const log = document.getElementById('explore-log'); if (log && !log.hidden) return;
    close();
  });
}
})();
