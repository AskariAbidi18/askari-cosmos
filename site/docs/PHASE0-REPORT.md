# Phase 0 report — interactive exploration UX

Scope: overall UX and interaction architecture only. **Not** implemented (reserved for later phases): Knowledge Constellation, Command Center, Achievement System.

## 1. Locked black hole

The `<script type="module">` Three.js block is copied byte-for-byte from your file by `src/build.py`, which aborts if its SHA-256 differs (`92ed2a3d9255898b…`, identical). The `#cosmic-webgl` CSS rule is unchanged. No code reads from or writes to the scene.

What I did touch around it, all in the UI layer: opaque backing behind the skill list and experience rows (the disk passed directly behind text), and a feathered backing behind hero copy on screens ≤850px (the original also had the disk colliding with the body copy there). On those phones part of the disk is masked behind the text; that is the trade I made for readability, and it is one CSS rule (`@media(max-width:850px){.hero-sub,.hero-desc,.hero-hint{…}}`) if you prefer otherwise.

One dependency to know about: the scene derives its motion from `scrollY / (scrollHeight − innerHeight)`. So nothing here hijacks scroll or locks the page, and when the mission console opens/closes (page height changes) I dispatch one ordinary `scroll` event so the scene re-reads the height.

## 2. What I found in the existing site

| Finding | Resolution |
|---|---|
| Nav highlight never showed: JS set `aria-current=""`, CSS matched `"location"` | Fixed; also drives dock + trajectory |
| Each card stacked three disclosure layers (filter, "inspect system", lab toggle); lab toggle label wrong after first close | Replaced by one entry point per card → mission console |
| Labs were canned: route lab always picked B, ML score was `68 + n`, async failures hard-coded | Replaced with real computation (§4) |
| Skill inspector sat in an orphaned grid cell far from the list | Sticky beside the list (mobile: sticky above the dock) |
| Palette placeholder promised "find a project" but listed none; no focus trap; Enter double-fired | Placeholder corrected, page made `inert` while open, arrow keys, single Enter |
| `--dim` text `#68736b` was 4.0:1 at 9–10px | `#7f8b82` (5.6:1), minimum label size 0.68rem |
| Hero stat "ergo 36" text was stale (code computes 35) | Computed value shown |
| Header/bar `backdrop-filter` blur over a full-screen WebGL canvas | Removed (near-opaque instead): cheaper, and avoids glassmorphism |
| No mobile navigation (nav hidden ≤850px) | Bottom section dock |

**Observation in the locked code (not changed):** the `visibilitychange` handler calls `requestAnimationFrame(animate)` each time the tab becomes visible, while a loop is already queued, so each hide/show cycle can add another render loop. Worth fixing in a separate, approved change.

## 3. The journey

1. **Entry** — hero with "Start exploring" and two inline entry points (*backend systems* / *applied ML*). The four stats are now links to their evidence (94% → ErgoCare, 70+ → BareMetalML, 650+ → Media Head, 8.78 → Education).
2. **Exploration + mission selection** — three domain tiles. They dim (never hide) non-matching missions, so nothing is lost and layout does not jump.
3. **Project interaction** — each card is one stretched button. Opening it compacts the board into a rail and opens a **mission console** with *Experiment* and *Architecture* tabs. Previous / Next / Copy link / All missions keep exploration non-linear. Deep links: `#mission-ergo`, `#exp-leadership`.
4. **Technical profile** — 30 technologies are buttons. The inspector shows the role and *where it is used* (links into missions and experience; techs with no showcased use say so). A **stack lens** lights the technologies behind a chosen mission.
5. **Experience** — accordion; entries cross-link to missions.
6. **Contact** — "Your exploration" debrief from real progress, "still to see" links, and an email draft that can mention what you explored (checkbox, on by default; the draft opens in the visitor's mail client for editing before sending).

## 4. Implemented interactions (every one has a purpose)

| Interaction | Purpose | Feedback |
|---|---|---|
| Section jump (nav, dock, palette, CTAs) | Orient after a long scroll | Heading gets focus; one-time rule sweeps under the section header |
| Header trajectory | Show position and what is explored | Fill follows scroll; 4 waypoints fill when visited |
| Scroll environment | Foreground yields to the scene | Hero copy recedes with scroll; grid drifts (both off under reduced motion) |
| Domain tiles | Choose where to start | Dimming + live-region count |
| Card hover/focus | Preview how data moves in that system | Connector lines in the card diagram flow |
| Mission console, tabs (arrow/Home/End) | Enter a project | Hash updates; focus moves to console heading |
| Architecture tracer | Understand a system in order | Step n of N, Previous/Next, any component selectable |
| **Campus lab** | See A* work | Real A* (Haversine) vs Dijkstra on a simulated graph; click nodes/paths or use menus/checkboxes; reports locations searched by each and reroutes when paths close |
| **AsyncForge lab** | See pool/retry trade-offs | Deterministic event simulation, 1–8 workers, 0–50% failures, 0–3 retries; lane chart; compares with your previous run |
| **BareMetalML lab** | See what pipeline steps do | Real gradient-descent training in the page: scaling, one-hot, polynomial degree; train/validation/baseline MSE; shows genuine divergence for unscaled degree-3 |
| **ErgoCare lab** | See what drives risk | Transparent weighted index, per-input contribution and share, illustrative rule output |
| Stack lens + inspector | Connect skills to evidence | Lit/dim states, cross-links to missions |
| Experience accordion | Detail on demand | `aria-expanded`, animated rows, deep links |
| Exploration log (header chip) | Persistent progress | Percent, per-group counts, reset; saved in `localStorage` |
| Contact debrief / copy address | Close the loop | Debrief text, email draft, toast on copy |

Every lab states on screen that it is illustrative and not a result from the real project.

## 5. Interaction design system (documented at top of the CSS)

Actionable → hover/focus border `--green2`; Selected → `aria-pressed/selected/current` + green fill; Explored → small square marker (nav, trajectory, cards, technologies); Caution → amber (retry, closed path), danger (dead-lettered, diverged); Feedback → inline live region by default, toast **only** for clipboard and reset; Motion → 140 ms state / 240 ms open-close, only in response to an action or scroll, nothing loops by itself, removed under `prefers-reduced-motion`.

## 6. Progress model and the next phases

Progress is a plain log (21 checkpoints: 4 sections, 4 missions, 4 labs, 6 capability areas, 3 experience entries; technologies counted separately). No badges, unlocks or rewards. For later phases: every change dispatches `document` event `portfolio:explore` with `{group,key,summary}`, and `window.AAPortfolio` exposes `explore`, plus the pure lab functions. The existing ⌘K palette keeps its original scope (five section jumps).

## 7. Changed files

Single-file site, so one deliverable changed:

- `index.html` — rewritten around your original (`original-index.html` is kept). Unchanged: Three.js block, canvas rule, project facts, copy of the experience entries, contact details.
- Added: `src/` (readable parts + `build.py`), `tests/`, `docs/`, updated `README.txt`.

Visible content changes you may want to veto: nav "Projects" → "Missions"; filter bar → domain tiles; "Inspect system" and lab toggles removed; section numbering ("01 —") removed because the sections are not a sequence; hero CTA "Explore work" → "Start exploring"; small "evidence" caption under each hero stat.

## 8. Test report

146 automated checks, **146 passed**, 23 groups, headless Chromium 158 (software WebGL), fonts and Three.js served from npm copies. Suite: `tests/phase0.py` (`pip install playwright`, `npm i three@0.161.0 @fontsource/geist @fontsource/dm-mono axe-core`, set `T3` to the node_modules path, then `python3 tests/phase0.py`).

| Group | Checks | What is verified |
|---|---|---|
| locked | 3 | Module hash identical; canvas rule unchanged; WebGL alive |
| nav, hero, deep-links | 13 | Each link scrolls, sets `aria-current=location`, focuses heading; stat links; `#mission-*`, `#exp-*`, `#skills` on load |
| missions, tabs, keyboard | 18 | Open/close/wrap, compact rail, statuses, hash, tab arrow/Home/End, roving tabindex, Enter on card |
| architecture | 3 | All four traces step 1→N, ends disabled, supporting components |
| campus | 14 | **A\* cost = Dijkstra cost for every start/goal pair × 40 random closure sets**, A* never searches more; route UI; close/reopen; no-route; keyboard |
| async | 8 | 16 jobs always accounted for, no worker overlap, retries ≤ limit, more workers never slower at 0% failures, UI, comparison |
| ml | 8 | Unscaled degree 3 diverges, one-hot cuts error >70%, best pipeline beats baseline >90%, UI states and recovery |
| ergo, skills, experience | 20 | Arithmetic, zero case, lens sets exact, honest "no mission" case, accordion, visibility hidden when collapsed |
| contact, persistence | 16 | Debrief, mailto content with/without mention, clipboard, reload, reset, **blocked storage degrades without errors** |
| palette | 6 | Ctrl+K, inert page, filter, single Enter, `/`, Esc restores focus |
| environment, reduced-motion | 10 | Scroll effects, animations resolve (observed in-page), cancel on tab change; none under reduced motion |
| a11y | 8 | axe-core (WCAG 2.0/2.1 A/AA + best practice) on 8 states: **0 violations** |
| mobile (390px) | 16 | No horizontal overflow in any section, dock, tap targets ≥36px (graph nodes), whole-card tap, sticky inspector, log fits |
| performance | 2 | Scroll handlers cheap; no extra animation loop from this layer |

Defects found and fixed during testing: graph-node tap target 29.7 px → ~39 px; skill/experience text unreadable over the disk; "1 technologies" grammar; floating control bar not a landmark. Several early failures were test mistakes, not app bugs (e.g. my expected 36 vs the correct 35, measuring mid smooth-scroll).

### Not verified — please check on real devices
- Safari, Firefox, real iOS/Android touch and on-screen keyboards; screen readers (axe is automated and catches only part of accessibility).
- Real frame rate: the harness renders the particle scene on the CPU (each browser round-trip took ~1 s), so I could not measure FPS. I verified only that this layer adds no animation loop and that its scroll handler is cheap.
- `localStorage` on `file://` varies by browser; the page falls back to in-memory and says so in the log.
