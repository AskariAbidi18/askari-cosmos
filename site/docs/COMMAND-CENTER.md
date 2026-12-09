# Command Center

Open with Ctrl/⌘+K, `/` (outside form fields), the bar button (desktop), the header button (narrow screens) or the hero hint link.

## Files
- `src/command.js` – catalog, search, rendering, keyboard/pointer, hand-off to the page
- `src/app.js` – exposes `AAPortfolio.nav` (the same functions the nav, dock and mission buttons call)
- `src/body.tpl.html` / `src/style.css` – shell markup and the "Command Center" CSS block
- `tests/command.py` – 142 checks (`T3=<node_modules> python3 tests/command.py`)

## Add a command
In `buildCatalog()` call `add({ id, cat, title, sub, kw, tag, verb, pv, run })`.
`kw` = extra search words, `home: true` = shown in the empty-state list, `keepFocus: true` = return focus to the previous control (copy/email style actions), `confirm: true` = needs a second Enter.

## Hooks
Every run dispatches `document` event `portfolio:command` with `{id, cat, title}`. API: `AAPortfolio.command.open/close/toggle`.
Recent commands are stored in this browser only (`aa-portfolio-command-recent-v1`).

## Notes
- The results list is focusable (`tabindex=0`) to satisfy axe's scrollable-region rule; Tab never stops there, arrows/Enter work if it is clicked.
- Known: tests/constellation.py has an intermittent flake (a star can settle under the graph search box); it also occurs on the original build.
