"""Discoveries checks: every achievement is earned through real UI input.
Run: T3=<node_modules> python3 tests/discoveries.py"""
import os, sys, re, hashlib, pathlib
HERE = pathlib.Path(__file__).resolve().parent; ROOT = HERE.parent; sys.path.insert(0, str(HERE))
from harness import *
PAGE = os.environ.get("PAGE", str(ROOT / "index.html")); ORIG = str(ROOT / "original-index.html")
AXE = (NM / "axe-core/axe.min.js").read_text()
R = []
def rec(n, ok, d=""):
    R.append(bool(ok)); print("PASS" if ok else "FAIL", n, "" if ok else d, flush=True)
mod = lambda p: re.search(r'<script type="module">.*?</script>', open(p).read(), re.S).group(0)
def has(p, i): return p.evaluate(f"AAPortfolio.discoveries.has('{i}')")
def wait(p, ms=250): p.wait_for_timeout(ms)
def mission(p, m): p.click(f'.mission[data-mission="{m}"] .mission-open') if p.get_attribute(f'.mission[data-mission="{m}"] .mission-open', 'aria-pressed') != 'true' else None; wait(p)
def axe(p, label):
    p.evaluate(AXE)
    v = p.evaluate("async()=>(await axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21aa','best-practice']})).violations.filter(v=>['serious','critical'].includes(v.impact)).map(v=>[v.id,v.nodes[0].html.slice(0,120)])")
    rec("axe: " + label, not v, v)

with sync_playwright() as pw:
    rec("locked scene block identical to original", mod(PAGE) == mod(ORIG))
    b, ctx, p, logs = open_page(pw, PAGE, reduced=True)
    rec("fresh visit: nothing unlocked, no notice", p.evaluate("AAPortfolio.discoveries.count") == 0 and p.is_hidden('.disc-note'))

    mission(p, 'campus'); wait(p, 800)
    rec("first-light on opening a mission", has(p, 'first-light'))
    rec("notice appears without taking focus", p.is_visible('.disc-note') and not p.evaluate("document.querySelector('.disc-note').contains(document.activeElement)"))
    rec("announced politely", 'First Light' in p.text_content('#disc-live'))
    p.click('.disc-note-open'); wait(p)
    rec("notice opens the Discoveries tab and the log stays open", p.is_visible('#log-disc') and p.get_attribute('#explore-chip', 'aria-expanded') == 'true')
    rec("unread dot cleared once seen", not p.evaluate("document.getElementById('explore-chip').classList.contains('has-unread')"))
    rec("hidden entries do not leak their names", not any(n in p.inner_text('#disc-list') for n in ['Faint Signal', 'Event Horizon', 'Severed Orbit', 'Runaway Gradient']))
    axe(p, "log open, discoveries tab")
    p.keyboard.press('ArrowLeft'); rec("arrow keys switch tabs", p.is_visible('#log-progress'))
    p.keyboard.press('Escape'); wait(p)

    # severed orbit: close every path
    p.click('.closure-list summary')
    for cb in p.query_selector_all('#campus-closures input'): cb.check()
    p.click('#campus-run'); wait(p)
    rec("severed on a route with no way through", has(p, 'severed'))
    p.click('#tab-campus-arch'); wait(p)
    stages = p.query_selector_all('#tp-campus-arch [data-i]')
    stages[0].click(); stages[-1].click()
    rec("skipping to the last stage is not a trace", not has(p, 'under-hull'))
    for s in stages: s.click()
    rec("under-hull after every stage", has(p, 'under-hull'))

    mission(p, 'async'); p.click('#tab-async-lab')
    p.click('[data-workers="4"]'); p.click('[data-retries="3"]'); p.click('#async-run'); wait(p)
    rec("20% failures is not enough for nothing-lost", not has(p, 'nothing-lost'))
    p.fill('#async-fail', '30'); p.dispatch_event('#async-fail', 'change'); p.click('#async-run'); wait(p)
    rec("nothing-lost at 30% with every job recovered", has(p, 'nothing-lost'))
    mission(p, 'ml'); p.click('#tab-ml-lab'); p.click('[data-ml="scale"]'); p.click('[data-deg="3"]'); wait(p)
    rec("runaway on divergence", has(p, 'runaway'))
    mission(p, 'ergo'); p.click('#tab-ergo-lab'); p.focus('#ergo-load'); p.keyboard.press('ArrowRight'); wait(p)
    rec("full-survey and flight-tested", has(p, 'full-survey') and has(p, 'flight-tested'))

    p.click('.skill >> text="Redis"'); p.click('#skill-inspector a[href="#mission-async"]'); wait(p)
    rec("wormhole from the technology inspector", has(p, 'wormhole'))
    for t in ['Python', 'NumPy', 'React', 'Git', 'Algorithms']: p.click(f'.skill >> text="{t}"')
    rec("cartographer after six areas", has(p, 'cartographer'))

    p.evaluate("document.getElementById('constellation').scrollIntoView()"); wait(p)
    p.evaluate("AAPortfolio.constellation.clear()")
    for n in ['t-python', 't-fastapi', 'p-async']:
        p.focus(f'.cx-node[data-id="{n}"]'); p.keyboard.press('Enter')
    rec("three stars is not yet a thread", not has(p, 'thread-walker'))
    p.click('#cx-panel button[data-id="t-redis"]')
    rec("thread-walker after four connected stars", has(p, 'thread-walker'))

    p.evaluate("document.getElementById('experience').scrollIntoView()"); wait(p, 1300)
    p.click('#exp-industry .exp-toggle'); p.click('#exp-leadership .exp-toggle'); wait(p)
    rec("flight-record without having to re-open the default entry", has(p, 'flight-record'))

    p.keyboard.press('Control+k'); wait(p); p.fill('#command-input', 'black'); wait(p)
    rec("secret command stays hidden on a partial search", 'Event horizon' not in p.inner_text('#cc-rows'))
    p.fill('#command-input', 'black hole'); wait(p); p.keyboard.press('Enter'); wait(p, 500)
    rec("horizon found by searching for the black hole", has(p, 'horizon'))
    rec("the secret alone does not grant navigator", not has(p, 'navigator'))
    p.keyboard.press('Control+k'); p.fill('#command-input', 'contact'); wait(p); p.keyboard.press('Enter'); wait(p, 1300)
    rec("navigator after a command center jump", has(p, 'navigator'))
    p.click('#faint-star'); wait(p)
    rec("faint-signal and its message", has(p, 'faint-signal') and 'edge of the map' in p.inner_text('#faint-msg'))
    for s in ['projects', 'skills', 'constellation', 'experience', 'contact']:
        p.evaluate(f"document.getElementById('{s}').scrollIntoView()"); wait(p, 1200)
    rec("charted once the log is complete", has(p, 'charted'), p.inner_text('#explore-pct'))
    rec("all 15 reachable", p.evaluate("AAPortfolio.discoveries.count") == 15)

    p.reload(); wait(p, 1200)
    rec("persists across reload without replaying notices", p.inner_text('#disc-count') == '15' and p.is_hidden('.disc-note'))
    p.click('#explore-chip'); p.click('#explore-reset'); wait(p, 900)
    rec("reset clears discoveries too", p.inner_text('#disc-count') == '0' and p.inner_text('#faint-msg') == '')
    rec("no page errors", not logs['errors'], logs['errors']); b.close()

    # returning visitor from before this feature: credited silently
    b, ctx, p, logs = open_page(pw, PAGE)
    p.evaluate("localStorage.setItem('aa-portfolio-explore-v1', JSON.stringify({missions:{campus:true}}))"); p.reload(); wait(p, 1500)
    rec("old progress is credited with no notice", has(p, 'first-light') and p.is_hidden('.disc-note')); b.close()

    b, ctx, p, logs = open_page(pw, PAGE)
    p.evaluate("Object.defineProperty(window,'x',{value:1})")
    p.click('#faint-star'); wait(p, 900)
    rec("animated notice shows", p.is_visible('.disc-note'))
    wait(p, 5800); rec("notice dismisses itself", p.is_hidden('.disc-note')); b.close()

    for w, h in [(320, 640), (390, 844), (900, 800), (1001, 800), (1024, 800), (1081, 800), (1180, 800), (1181, 800), (1251, 800)]:
        b, ctx, p, logs = open_page(pw, PAGE, w, h, mobile=w < 600)
        p.evaluate("AAPortfolio.discoveries.unlock('charted')"); wait(p, 900)
        inside = lambda s: p.evaluate(f"(()=>{{const r=document.querySelector('{s}').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight}})()")
        a = inside('.disc-note') and inside('#explore-chip')
        p.click('#explore-chip'); wait(p)
        rec(f"{w}px: chip, notice and log fit; no sideways scroll", a and inside('#explore-log') and p.evaluate("document.documentElement.scrollWidth<=innerWidth"))
        b.close()

    b = pw.chromium.launch(); ctx = b.new_context(); install_routes(ctx)
    ctx.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked')}})")
    p = ctx.new_page(); errs = []; p.on('pageerror', lambda e: errs.append(str(e))); p.goto('file://' + PAGE); wait(p, 1000)
    p.click('#faint-star'); wait(p)
    rec("blocked storage still works in memory", has(p, 'faint-signal') and not errs, errs); b.close()

print(f"{sum(R)}/{len(R)} passed")
