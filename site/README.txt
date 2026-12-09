ASKARI ABIDI — PORTFOLIO (PHASE 0: INTERACTIVE EXPLORATION UX)

Run
- Open index.html in a modern browser (internet needed for the Three.js CDN and Google Fonts; WebGL required).
- Still a standalone single-file site: no build step is needed to use it.

What is here
- index.html            the site (the file you deploy)
- original-index.html   your previous file, kept for comparison and for the locked-scene check
- docs/PHASE0-REPORT.md changed files, interactions, design system, test report, open items
- src/                  readable source parts + build.py that assembles index.html and
                        FAILS if the Three.js black-hole block differs from original-index.html
- tests/                Playwright suite (146 checks) + harness; see report for how to run

Notes
- The Three.js <script type="module"> block is byte-identical to the original (sha256 prefix 92ed2a3d9255898b).
- Project labs run real computations in the page on synthetic/illustrative data. They do not call the real
  project backends and are not benchmarks of those projects (each lab says so on screen).
- Exploration progress is stored in this browser only (localStorage key aa-portfolio-explore-v1).

KNOWLEDGE CONSTELLATION (new section between Capabilities and Experience)
- src/constellation.js   the graph: data, force layout, SVG rendering, camera, panel, search, keyboard
- src/style.css          "Knowledge constellation" block near the end
- src/body.tpl.html      new <section id="constellation">, plus nav / dock ("Graph") / ⌘K entries
- src/app.js             3 one-line edits: constellation added to SECTION_IDS and the progress schema,
                         and TECH / MISSIONS exposed on window.AAPortfolio so descriptions are not duplicated
- tests/constellation.py 69 checks (data integrity, interaction, keyboard, mobile, widths, axe)
- Rebuild with: python3 src/build.py index.html original-index.html   (still verifies the Three.js block hash)
- Content: every star and line comes from existing portfolio text (project cards, technology inspector,
  experience entries). Solid line = used together, dashed = conceptual, faint = same area. To add a
  connection, add one row to EDGE_DEFS in constellation.js.
- The Three.js block and #cosmic-webgl rule are untouched (hash 92ed2a3d9255898b, identical).

COMMAND CENTER (replaces the five-link palette)
- Ctrl/Cmd+K or "/" opens a searchable launcher for sections, missions (+ architecture), technologies, constellation stars,
  experience and actions. Header button on narrow screens. See docs/COMMAND-CENTER.md.
- src/command.js (new), src/app.js (palette removed, AAPortfolio.nav exposed), body.tpl.html, style.css, build.py.
- Tests: tests/command.py (142 checks). The Three.js block hash is unchanged (92ed2a3d9255898b).

ATMOSPHERE (starfield, sector transitions, scan reveals)
- src/atmosphere.js (new), "ATMOSPHERE" block at the end of style.css, one line added to build.py. Three.js block hash unchanged.

DISCOVERIES (achievements on top of the exploration log)
- src/discoveries.js: definitions, unlock logic, notice and the Discoveries tab. To add one, add a row to LIST
  and call unlock(id). Styles are in the "Discoveries" block of src/style.css.
- Small hooks in app.js, constellation.js and command.js; new markup in body.tpl.html; build.py includes the file.
- Saved in this browser only (aa-portfolio-discoveries-v1). Tests: tests/discoveries.py
- Rebuild: python3 src/build.py index.html original-index.html

MISSION PLANETS + PROJECT HOLOGRAMS
- src/missions-vis.js (new) + last block of style.css + one line in build.py. Planet per mission (resting state), project schematic opens on hover / focus / touch-when-centred. Labels reuse existing site text only. Three.js block hash unchanged.

TELEMETRY HUD + SYSTEM BOOT
- src/telemetry.js (new), last block of style.css, head snippet in build.py. HUD is read-only; boot shows once per 7 days (add ?boot to the URL to replay), skippable with Esc/Enter/click, skipped for deep links and reduced motion. Three.js block hash unchanged.

DEPLOY (Vercel)
- Static site, no build step. Import the folder in Vercel (Framework: Other, no build command, output = root). vercel.json adds security headers; .vercelignore keeps src/tests/docs out of the deploy.
- Needs no environment variables. Three.js loads from jsDelivr (pinned 0.161.0), fonts from Google Fonts.
