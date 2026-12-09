"""Knowledge Constellation checks. Run: T3=<node_modules> PAGE=<index.html> python3 constellation.py"""
import sys, os, json
sys.path.insert(0, os.path.dirname(__file__))
from harness import *
PAGE = os.environ.get("PAGE", "/home/claude/site/index.html")
AXE = open(str(NM/"axe-core/axe.min.js")).read()
R = []
def rec(g, n, ok, d=""):
    R.append(bool(ok)); print(("PASS" if ok else "FAIL"), f"[{g}]", n, (("— " + str(d)) if (d and not ok) else ""))
def goto(page):
    page.evaluate("document.getElementById('cx-stage').scrollIntoView({behavior:'instant',block:'center'})"); page.wait_for_timeout(1000)
def sel(page): return page.evaluate("document.querySelector('.cx-node.is-sel')?.dataset.id || null")
def title(page): return page.evaluate("document.querySelector('#cx-panel h3')?.textContent || ''")
def center(page, nid):
    return page.evaluate("(id)=>{const r=document.querySelector(`.cx-node[data-id=\"${id}\"] .core`).getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}", nid)

with sync_playwright() as pw:
    # ── data integrity ─────────────────────────────────────────────
    b, ctx, page, logs = open_page(pw, PAGE, 1366, 900)
    warn = [t for k, t in logs["console"] if "constellation:" in t]
    rec("data", "no JS errors, no data warnings (unknown edges, orphaned technologies, invalid threads)", not logs["errors"] and not warn, (logs["errors"], warn))
    d = page.evaluate("(()=>{const c=window.AAPortfolio.constellation;return {n:c.nodes.length,e:c.edges.length,types:c.nodes.reduce((a,x)=>(a[x.type]=(a[x.type]||0)+1,a),{}),dom:document.querySelectorAll('.cx-node').length,tech:Object.keys(window.AAPortfolio.tech),labels:c.nodes.filter(x=>x.type==='tech').map(x=>x.label),ids:new Set(c.nodes.map(x=>x.id)).size}})()")
    rec("data", "every node is in the DOM and ids are unique", d["dom"] == d["n"] == d["ids"], d)
    rec("data", "all 30 technologies from the skills section are present as stars", sorted(d["tech"]) == sorted(d["labels"]), set(d["tech"]) ^ set(d["labels"]))
    rec("data", "6 areas, 4 projects, 2 roles", d["types"].get("hub") == 6 and d["types"].get("project") == 4 and d["types"].get("exp") == 2, d["types"])
    has = lambda a, b_: page.evaluate("([a,b])=>window.AAPortfolio.constellation.edges.some(e=>(e.a===a&&e.b===b)||(e.a===b&&e.b===a))", [a, b_])
    rec("data", "requested example links exist: Python–FastAPI, FastAPI–AsyncForge, A*–Campus Navigation", has("t-python", "t-fastapi") and has("t-fastapi", "p-async") and has("c-astar", "p-campus"))
    rec("data", "no project/role is connected to a technology that is not in its card or entry",
        page.evaluate("""()=>{const c=window.AAPortfolio.constellation, tags={'p-campus':['React','FastAPI','Mapbox','DuckDB','NetworkX','REST APIs','A*','Haversine'],'p-async':['Python','FastAPI','Redis','PostgreSQL','Distributed systems'],'p-ml':['Python','NumPy','PyPI','scikit-learn'],'p-ergo':['Python','XGBoost','RAG','Feature engineering']};
          const lab=Object.fromEntries(c.nodes.map(n=>[n.id,n.label]));
          return c.edges.filter(e=>tags[e.a]&&e.type==='uses').every(e=>tags[e.a].includes(lab[e.b]))}"""))
    rec("layout", "all stars inside the stage bounds, none overlapping",
        page.evaluate("""()=>{const st=document.getElementById('cx-svg').getBoundingClientRect();const p=[...document.querySelectorAll('.cx-node .core')].map(e=>e.getBoundingClientRect());
          const inb=p.every(r=>r.left>=st.left-1&&r.right<=st.right+1&&r.top>=st.top-1&&r.bottom<=st.bottom+1);
          let ov=0;for(let i=0;i<p.length;i++)for(let j=i+1;j<p.length;j++){const dx=(p[i].x+p[i].width/2)-(p[j].x+p[j].width/2),dy=(p[i].y+p[i].height/2)-(p[j].y+p[j].height/2);if(Math.hypot(dx,dy)<(p[i].width+p[j].width)/2)ov++}
          return inb&&ov===0}"""))
    b.close()

    # ── interaction: select, follow, back, clear ───────────────────
    b, ctx, page, logs = open_page(pw, PAGE, 1366, 900); goto(page)
    rec("panel", "idle panel offers threads and stats", page.evaluate("document.querySelectorAll('.cx-thread').length")==4 and "Start anywhere" in title(page))
    page.click('.cx-node[data-id="t-python"] .hit'); page.wait_for_timeout(900)
    rec("select", "clicking a star selects it, fills the panel, sets aria-pressed", sel(page)=="t-python" and title(page)=="Python" and page.evaluate("document.querySelector('.cx-node[data-id=\"t-python\"]').getAttribute('aria-pressed')")=="true", (sel(page), title(page)))
    rec("select", "unrelated stars dim, neighbours and their lines light up", page.evaluate("document.querySelectorAll('.cx-node.is-dim').length")>20 and page.evaluate("document.querySelectorAll('.cx-edge.is-active').length")>=6)
    rec("select", "hash updated to a shareable node link", page.evaluate("location.hash")=="#node-t-python")
    page.click('#cx-panel .cx-conn[data-id="t-fastapi"]'); page.wait_for_timeout(700)
    rec("follow", "clicking a connection in the panel moves to that star", sel(page)=="t-fastapi" and title(page)=="FastAPI")
    page.click('#cx-panel .cx-conn[data-id="p-async"]'); page.wait_for_timeout(700)
    rec("follow", "Python → FastAPI → AsyncForge reachable by following links", sel(page)=="p-async" and title(page)=="AsyncForge")
    crumbs = page.evaluate("[...document.querySelectorAll('.cx-trail li')].map(l=>l.textContent)")
    rec("follow", "trail records the path", crumbs==["Python","FastAPI","AsyncForge"], crumbs)
    page.click('.cx-back'); page.wait_for_timeout(600)
    rec("follow", "Back returns to the previous star", sel(page)=="t-fastapi", sel(page))
    cta = page.evaluate("document.querySelector('#cx-panel .cx-cta')?.href||null")
    page.click('#cx-panel .cx-conn[data-id="p-campus"]'); page.wait_for_timeout(600)
    rec("panel", "project panel links to its mission lab", page.evaluate("document.querySelector('#cx-panel .cx-cta')?.getAttribute('href')")=="#mission-campus")
    page.click('#cx-panel .cx-cta'); page.wait_for_timeout(1500)
    rec("integration", "mission link opens the existing mission console", page.evaluate("!document.getElementById('mission-campus').hidden"))
    goto(page)
    page.click('#cx-panel .cx-conn[data-id="c-astar"]'); page.wait_for_timeout(600)
    rec("follow", "A* connects to Campus Navigation", "Campus Navigation Platform" in page.evaluate("document.getElementById('cx-panel').textContent"))
    st = page.evaluate("(()=>{const r=document.getElementById('cx-svg').getBoundingClientRect();return [r.x,r.y,r.width,r.height]})()")
    page.mouse.click(st[0]+st[2]-30, st[1]+st[3]/2+40); page.wait_for_timeout(700)
    rec("select", "clicking empty space clears the selection", sel(page) is None and "Start anywhere" in title(page), (sel(page), title(page)))
    # hub
    page.click('#cx-legend [data-hub="backend"]'); page.wait_for_timeout(700)
    rec("select", "area legend selects the area and lists its technologies", sel(page)=="g-backend" and page.evaluate("document.querySelectorAll('#cx-panel .cx-chip').length")==5)
    page.click('#cx-panel .cx-chip[data-id="t-redis"]'); page.wait_for_timeout(600)
    rec("follow", "area members are clickable", sel(page)=="t-redis")
    # orphan tech
    page.click('#cx-panel .cx-conn[data-id="g-backend"]'); page.wait_for_timeout(300)
    page.evaluate("window.AAPortfolio.constellation.select('t-java')"); page.wait_for_timeout(500)
    rec("panel", "technology with no showcased use says so honestly", "not tied to a showcased project" in page.evaluate("document.getElementById('cx-panel').textContent"))
    b.close()

    # ── threads ────────────────────────────────────────────────────
    b, ctx, page, logs = open_page(pw, PAGE, 1366, 900); goto(page)
    page.click('.cx-thread[data-thread="0"]'); page.wait_for_timeout(5600)
    rec("thread", "a thread walks its stars and ends on the last one", sel(page)=="t-redis", sel(page))
    page.click('.cx-thread[data-thread="1"]') if page.query_selector('.cx-thread') else None
    page.evaluate("window.AAPortfolio.constellation.clear()"); page.wait_for_timeout(300)
    page.click('.cx-thread[data-thread="2"]'); page.wait_for_timeout(400)
    st = page.evaluate("(()=>{const r=document.getElementById('cx-svg').getBoundingClientRect();return [r.x,r.y,r.width,r.height]})()")
    page.mouse.click(st[0]+st[2]-20, st[1]+st[3]/2+90); page.wait_for_timeout(3500)
    rec("thread", "a manual click interrupts a playing thread (it does not carry on to the last star)", sel(page) is None, sel(page))
    b.close()

    # ── search, keyboard, deep link, progress ──────────────────────
    b, ctx, page, logs = open_page(pw, PAGE, 1366, 900); goto(page)
    page.fill('#cx-q', 'fast'); page.wait_for_timeout(100)
    rec("search", "typing lists matching stars", page.evaluate("[...document.querySelectorAll('.cx-res[data-id]')].map(x=>x.dataset.id)")[0]=="t-fastapi")
    page.press('#cx-q', 'Enter'); page.wait_for_timeout(700)
    rec("search", "Enter opens the best match and clears the box", sel(page)=="t-fastapi" and page.input_value('#cx-q')=="")
    page.focus('.cx-node[data-id="t-fastapi"]'); page.keyboard.press('ArrowLeft'); page.wait_for_timeout(100)
    moved = page.evaluate("document.activeElement.dataset.id")
    rec("keyboard", "arrow keys move focus to a neighbouring star", moved and moved != "t-fastapi", moved)
    page.keyboard.press('Enter'); page.wait_for_timeout(600)
    rec("keyboard", "Enter selects the focused star", sel(page)==moved, (sel(page), moved))
    page.keyboard.press('Escape'); page.wait_for_timeout(500)
    rec("keyboard", "Escape clears the selection", sel(page) is None)
    tabs = page.evaluate("document.querySelectorAll('.cx-node[tabindex=\"0\"]').length")
    rec("keyboard", "graph is a single tab stop (roving tabindex)", tabs==1, tabs)
    rec("a11y", "status region announces selection", (page.evaluate("window.AAPortfolio.constellation.select('t-redis')"), page.wait_for_timeout(300), "Redis" in page.evaluate("document.getElementById('cx-status').textContent"))[2])
    before = page.evaluate("window.AAPortfolio.explore.summary().techs")
    page.evaluate("window.AAPortfolio.constellation.select('t-docker')")
    after = page.evaluate("window.AAPortfolio.explore.summary().techs")
    rec("integration", "inspecting a technology star counts in the exploration log", after==before+1, (before, after))
    page.wait_for_timeout(1200)
    rec("integration", "constellation section is tracked as visited", page.evaluate("window.AAPortfolio.explore.has('sections','constellation')"))
    page.evaluate("window.AAPortfolio.explore.reset()"); page.wait_for_timeout(200)
    rec("integration", "resetting progress clears visited stars", page.evaluate("document.querySelectorAll('.cx-node.is-visited').length")==0)
    page.click('#navlinks a[href="#constellation"]'); page.wait_for_timeout(1500)
    rec("integration", "nav link scrolls to and focuses the section", page.evaluate("document.activeElement.id")=="constellation-title" and page.evaluate("document.querySelector('#navlinks a[aria-current]')?.getAttribute('href')")=="#constellation")
    page.keyboard.press('Control+k'); page.wait_for_timeout(200)
    page.fill('#command-input','constell'); page.keyboard.press('Enter'); page.wait_for_timeout(1500)
    rec("integration", "command palette finds the constellation", page.evaluate("document.querySelector('#navlinks a[aria-current]')?.getAttribute('href')")=="#constellation")
    b.close()
    b, ctx, page, logs = open_page(pw, PAGE.replace("index.html","index.html")+"#node-p-async", 1366, 900); page.wait_for_timeout(900)
    rec("deeplink", "#node-<id> opens that star on load", sel(page)=="p-async" and title(page)=="AsyncForge", (sel(page), title(page)))
    b.close()

    # ── camera & pointer ───────────────────────────────────────────
    b, ctx, page, logs = open_page(pw, PAGE, 1366, 900); goto(page)
    k0 = page.evaluate("document.querySelector('.cx-world').getAttribute('transform')")
    page.click('#cx-zin'); page.wait_for_timeout(500)
    k1 = page.evaluate("document.querySelector('.cx-world').getAttribute('transform')")
    page.click('#cx-fit'); page.wait_for_timeout(700)
    k2 = page.evaluate("document.querySelector('.cx-world').getAttribute('transform')")
    rec("camera", "zoom in changes the view; reset restores it", k1 != k0 and k2 == k0, (k0, k1, k2))
    y0 = page.evaluate("scrollY"); box = page.evaluate("(()=>{const r=document.getElementById('cx-svg').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()")
    page.mouse.move(*box); page.mouse.wheel(0, 300); page.wait_for_timeout(500)
    rec("camera", "plain wheel still scrolls the page (no scroll trap)", page.evaluate("scrollY") > y0 + 100 and page.evaluate("document.querySelector('.cx-world').getAttribute('transform')") == k0)
    goto(page)
    page.keyboard.down('Control'); page.mouse.move(*box); page.mouse.wheel(0, -300); page.keyboard.up('Control'); page.wait_for_timeout(500)
    rec("camera", "Ctrl + wheel zooms", page.evaluate("document.querySelector('.cx-world').getAttribute('transform')") != k0)
    page.click('#cx-fit'); page.wait_for_timeout(700)
    # pan: drag empty space
    st = page.evaluate("(()=>{const r=document.getElementById('cx-svg').getBoundingClientRect();return [r.x,r.y,r.width,r.height]})()")
    page.mouse.move(st[0]+st[2]-25, st[1]+st[3]/2+60); page.mouse.down(); page.mouse.move(st[0]+st[2]-85, st[1]+st[3]/2+10, steps=6); page.mouse.up(); page.wait_for_timeout(200)
    rec("camera", "dragging empty space pans without selecting", page.evaluate("document.querySelector('.cx-world').getAttribute('transform')") != k0 and sel(page) is None)
    page.click('#cx-fit'); page.wait_for_timeout(700)
    # drag a star
    c0 = center(page, 't-linux'); page.mouse.move(*c0); page.mouse.down(); page.mouse.move(c0[0]+60, c0[1]+40, steps=8); page.mouse.up(); page.wait_for_timeout(900)
    c1 = center(page, 't-linux')
    rec("pointer", "dragging a star moves it (and does not select it)", abs(c1[0]-c0[0]) > 20 and sel(page) is None, (c0, c1))
    # relaxation settles: no perpetual loop
    p1 = page.evaluate("document.querySelector('.cx-edge').getAttribute('d')"); page.wait_for_timeout(900); p2 = page.evaluate("document.querySelector('.cx-edge').getAttribute('d')")
    rec("perf", "graph is idle after interaction (nothing animates by itself)", p1 == p2)
    b.close()

    # ── reduced motion ─────────────────────────────────────────────
    b, ctx, page, logs = open_page(pw, PAGE, 1366, 900, reduced=True); goto(page)
    page.click('.cx-node[data-id="p-ergo"] .hit'); page.wait_for_timeout(120)
    rec("motion", "reduced motion: selection and camera apply immediately, no flow animation",
        sel(page)=="p-ergo" and page.evaluate("document.querySelectorAll('.cx-flow.is-on').length")==0 and page.evaluate("getComputedStyle(document.querySelector('.cx-node .ripple')).animationName")=="none")
    b.close()

    # ── a11y (axe) in selected state, desktop ──────────────────────
    b, ctx, page, logs = open_page(pw, PAGE, 1366, 900); goto(page)
    page.evaluate("window.AAPortfolio.constellation.select('p-campus')"); page.wait_for_timeout(500)
    page.add_script_tag(content=AXE)
    v = page.evaluate("axe.run(document.getElementById('constellation')).then(r=>r.violations.filter(x=>['serious','critical'].includes(x.impact)).map(x=>({id:x.id,n:x.nodes.length,t:x.nodes[0].target})))")
    rec("a11y", "axe: no serious/critical violations in the constellation section", not v, v)
    b.close()

    # ── mobile ─────────────────────────────────────────────────────
    for w, h in [(390, 844), (320, 640)]:
        b, ctx, page, logs = open_page(pw, PAGE, w, h, mobile=True); goto(page)
        sw = page.evaluate("[document.documentElement.scrollWidth, innerWidth]")
        rec(f"mobile{w}", "no horizontal overflow", sw[0] <= sw[1], sw)
        dock = page.evaluate("[...document.querySelectorAll('#dock a')].map(a=>[Math.round(a.getBoundingClientRect().width),a.scrollWidth])")
        rec(f"mobile{w}", "six dock items fit", len(dock)==6 and all(sw_ <= wd+1 for wd, sw_ in dock), dock)
        c = center(page, 'p-ml'); page.touchscreen.tap(*c); page.wait_for_timeout(1200)
        rec(f"mobile{w}", "tap selects a star and shows the in-graph card", sel(page)=="p-ml" and page.evaluate("!document.getElementById('cx-mini').hidden"), sel(page))
        tgt = page.evaluate("(()=>{const r=document.getElementById('cx-mini').getBoundingClientRect();return r.bottom<=innerHeight})()")
        rec(f"mobile{w}", "in-graph card is on screen", tgt)
        small = page.evaluate("[...document.querySelectorAll('.cx-node .hit')].filter(h=>{const r=h.getBoundingClientRect();return r.width<24}).length")
        rec(f"mobile{w}", "every star has a ≥24px touch target", small==0, small)
        page.click('#cx-mini [data-more]'); page.wait_for_timeout(900)
        vis = page.evaluate("(()=>{const r=document.getElementById('cx-panel').getBoundingClientRect();return r.top<innerHeight&&r.bottom>0})()")
        rec(f"mobile{w}", "Details scrolls to the panel", vis)
        page.click('#cx-panel .cx-conn >> nth=0'); page.wait_for_timeout(800)
        rec(f"mobile{w}", "following a connection from the panel works", sel(page) not in (None,"p-ml"), sel(page))
        page.click('.cx-tograph'); page.wait_for_timeout(900)
        rg = page.evaluate("(()=>{const r=document.getElementById('cx-stage').getBoundingClientRect();return [r.top,r.bottom,innerHeight]})()")
        rec(f"mobile{w}", "Back to the graph scrolls back", rg[0]<rg[2]*0.6 and rg[1]>rg[2]*0.2, rg)
        page.click('#cx-zin'); page.wait_for_timeout(400)
        rec(f"mobile{w}", "zoomed state switches touch-action so one finger can pan", page.evaluate("getComputedStyle(document.getElementById('cx-svg')).touchAction")=="none")
        if w == 390:
            page.screenshot(path="/tmp/cx_m_zoom.png")
        b.close()

    # ── tablet / narrow desktop ────────────────────────────────────
    for w in (1180, 1024, 960, 900, 860, 768):
        b, ctx, page, logs = open_page(pw, PAGE, w, 800); goto(page)
        sw = page.evaluate("[document.documentElement.scrollWidth, innerWidth]")
        page.evaluate("window.AAPortfolio.constellation.select('p-campus')"); page.wait_for_timeout(500)
        hdr = page.evaluate("(()=>{const n=document.querySelector('header .nav');return n.scrollWidth<=n.clientWidth+1})()")
        rec(f"w{w}", "no overflow, header fits, graph usable", sw[0]<=sw[1] and hdr and not logs["errors"], (sw, hdr, logs["errors"]))
        page.screenshot(path=f"/tmp/cx_w{w}.png")
        b.close()

print(f"\n{sum(R)}/{len(R)} passed")
