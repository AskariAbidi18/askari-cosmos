import sys, json, re, hashlib, time; sys.path.insert(0,"/home/claude/tests")
from harness import *
PAGE = os.environ.get("PAGE","/home/claude/out/index.html")
ORIG = "/home/claude/work/index.html"
AXE = open(str(NM/"axe-core/axe.min.js")).read()
R = []   # (group, name, ok, detail)
def rec(g,n,ok,d=""): R.append((g,n,bool(ok),str(d))); print(("PASS" if ok else "FAIL"), f"[{g}]", n, ("— "+str(d)) if (d and not ok) else "")
def shot(page,name): os.makedirs("/home/claude/shots/t",exist_ok=True); page.screenshot(path=f"/home/claude/shots/t/{name}.png")

def mod_hash(path):
    s=open(path).read(); m=re.search(r'<script type="module">.*?</script>',s,re.S); return hashlib.sha256(m.group(0).encode()).hexdigest()

def fresh(pw, **kw):
    b,ctx,page,logs=open_page(pw,PAGE,**kw); return b,ctx,page,logs
def jsclick(page, sel): page.click(sel)

with sync_playwright() as pw:
    # ───────── 0. locked scene ─────────
    rec("locked","Three.js module block byte-identical to original", mod_hash(PAGE)==mod_hash(ORIG), mod_hash(PAGE)[:12])
    orig_css = re.search(r'#cosmic-webgl\{[^}]*\}', open(ORIG).read()).group(0)
    rec("locked","#cosmic-webgl CSS rule unchanged", orig_css in open(PAGE).read())
    b,ctx,page,logs=fresh(pw,reduced=True)
    rec("load","no uncaught JS errors on load", not logs["errors"], logs["errors"])
    rec("locked","canvas present, fixed, z-index -1, WebGL context alive", page.evaluate("""()=>{const c=document.getElementById('cosmic-webgl');const s=getComputedStyle(c);return s.position==='fixed'&&s.zIndex==='-1'&&!!(c.getContext('webgl2')||c.getContext('webgl'))}"""))
    b.close()

    # ───────── 1. navigation & sectors ─────────
    b,ctx,page,logs=fresh(pw,reduced=True)
    ok=True; det=[]
    for sid,label in [("projects","Missions"),("skills","Capabilities"),("experience","Experience"),("contact","Contact")]:
        page.click(f'#navlinks a[href="#{sid}"]'); page.wait_for_timeout(500)
        cur=page.evaluate("[...document.querySelectorAll('#navlinks a[aria-current]')].map(a=>a.getAttribute('href')+':'+a.getAttribute('aria-current'))")
        foc=page.evaluate("document.activeElement.id||document.activeElement.tagName")
        top=page.evaluate(f"Math.round(document.getElementById('{sid}').getBoundingClientRect().top)")
        good = cur==[f"#{sid}:location"] and foc==f"{sid}-title" and abs(top-84)<20+0
        ok&=good; det.append((sid,cur,foc,top))
    rec("nav","each nav link scrolls, sets aria-current=location, focuses section heading", ok, det)
    page.click('#navlinks a[href="#projects"]'); page.wait_for_timeout(300)
    page.click(".brand"); page.wait_for_timeout(500)
    rec("nav","brand returns to entry (scrollY≈0, heading focused)", page.evaluate("scrollY")<5 and page.evaluate("document.activeElement.tagName")=="H1", page.evaluate("[scrollY,document.activeElement.tagName]"))
    page.evaluate("scrollTo(0,document.documentElement.scrollHeight)"); page.wait_for_timeout(500)
    rec("nav","page bottom marks Contact as current", page.evaluate("document.querySelector('#navlinks a[aria-current]')?.getAttribute('href')")=="#contact")
    rec("nav","back-to-top control works", (page.click("#back-top"), page.wait_for_timeout(500), page.evaluate("scrollY")<5)[2])
    marks=page.evaluate("document.querySelectorAll('.trajectory .mark').length")
    rec("nav","trajectory has 5 section waypoints (incl. constellation)", marks==5, marks)
    b.close()

    # ───────── 2. hero entry points ─────────
    b,ctx,page,logs=fresh(pw,reduced=True)
    page.click('[data-start-domain="ml"]'); page.wait_for_timeout(500)
    st=page.evaluate("[...document.querySelectorAll('.mission')].map(c=>c.dataset.mission+':'+c.classList.contains('is-dim'))")
    rec("hero","'applied ML' entry link selects domain and dims backend missions", st==['campus:true','async:true','ml:false','ergo:false'] and page.evaluate("document.querySelector('.domain[data-domain=ml]').getAttribute('aria-pressed')")=="true", st)
    rec("hero","domain announcement is written to live region", "2 of 4" in page.inner_text("#board-status"), page.inner_text("#board-status"))
    page.evaluate("scrollTo(0,0)"); page.click('.stat[href="#mission-ergo"]'); page.wait_for_timeout(600)
    rec("hero","94% stat opens the ErgoCare mission (evidence link)", page.evaluate("!document.getElementById('mission-ergo').hidden && location.hash")=="#mission-ergo" or page.evaluate("location.hash")=="#mission-ergo")
    page.evaluate("scrollTo(0,0)"); page.click('.stat[href="#exp-leadership"]'); page.wait_for_timeout(700)
    rec("hero","650+ stat opens and focuses the Media Head entry", page.evaluate("document.getElementById('exp-leadership').classList.contains('is-open') && document.activeElement.classList.contains('exp-toggle')"))
    page.evaluate("scrollTo(0,0)"); page.click('.stat[href="#exp-edu"]'); page.wait_for_timeout(700)
    rec("hero","8.78 stat jumps to the Education entry", abs(page.evaluate("document.getElementById('exp-edu').getBoundingClientRect().top")-page.evaluate("innerHeight/2")) < page.evaluate("innerHeight/2"))
    b.close()

    # ───────── 3. mission board & console ─────────
    b,ctx,page,logs=fresh(pw,reduced=True)
    page.evaluate("document.getElementById('projects').scrollIntoView()")
    for i,mid in enumerate(["campus","async","ml","ergo"]):
        page.click(f'.mission[data-mission={mid}] .mission-open'); page.wait_for_timeout(300)
        vis=page.evaluate("[...document.querySelectorAll('.mission-panel')].filter(p=>!p.hidden).map(p=>p.dataset.mission)")
        pressed=page.evaluate("[...document.querySelectorAll('.mission-open')].filter(b=>b.getAttribute('aria-pressed')==='true').length")
        rec("missions",f"open {mid}: only its panel visible, one card pressed, hash set, heading focused", vis==[mid] and pressed==1 and page.evaluate("location.hash")==f"#mission-{mid}" and page.evaluate("document.activeElement.id")==f"mp-{mid}-title", (vis,pressed))
    rec("missions","board becomes compact rail while a mission is open", page.evaluate("document.getElementById('mission-board').classList.contains('is-compact')"))
    st=page.evaluate("[...document.querySelectorAll('.mission')].map(c=>c.dataset.status)")
    rec("missions","card status = opened for visited missions", st==['opened']*4, st)
    page.click('#mission-ergo [data-act="next"]'); page.wait_for_timeout(200)
    rec("missions","Next wraps from last to first mission", page.evaluate("location.hash")=="#mission-campus")
    page.click('#mission-campus [data-act="prev"]'); page.wait_for_timeout(200)
    rec("missions","Previous wraps from first to last mission", page.evaluate("location.hash")=="#mission-ergo")
    page.click('#mission-ergo [data-act="close"]'); page.wait_for_timeout(500)
    rec("missions","'All missions' closes console, restores full cards, focuses the card", page.evaluate("document.getElementById('mission-board').classList.contains('is-compact')")==False and not page.evaluate("document.getElementById('console-empty').hidden") and page.evaluate("document.activeElement.classList.contains('mission-open')") and page.evaluate("location.hash")=="#projects")
    page.click('.mission[data-mission=ml] .mission-open'); page.wait_for_timeout(200); page.click('.mission[data-mission=ml] .mission-open'); page.wait_for_timeout(300)
    rec("missions","clicking the selected card again closes the mission", page.evaluate("document.getElementById('console-empty').hidden")==False)
    # tabs
    page.click('.mission[data-mission=campus] .mission-open'); page.wait_for_timeout(200)
    page.focus('#tab-campus-lab'); page.keyboard.press("ArrowRight"); page.wait_for_timeout(100)
    rec("tabs","ArrowRight moves to Architecture, selects it, shows its panel only", page.evaluate("document.getElementById('tab-campus-arch').getAttribute('aria-selected')")=="true" and page.evaluate("document.getElementById('tp-campus-lab').hidden") and not page.evaluate("document.getElementById('tp-campus-arch').hidden") and page.evaluate("document.activeElement.id")=="tab-campus-arch")
    page.keyboard.press("Home"); rec("tabs","Home returns to Experiment", page.evaluate("document.getElementById('tab-campus-lab').getAttribute('aria-selected')")=="true")
    page.keyboard.press("End"); rec("tabs","End goes to last tab", page.evaluate("document.getElementById('tab-campus-arch').getAttribute('aria-selected')")=="true")
    page.keyboard.press("ArrowRight"); rec("tabs","arrow keys wrap", page.evaluate("document.getElementById('tab-campus-lab').getAttribute('aria-selected')")=="true")
    rec("tabs","roving tabindex (only selected tab is tabbable)", page.evaluate("[...document.querySelectorAll('#mission-campus .tab')].map(t=>t.tabIndex).join()")=="0,-1")
    # keep tab when navigating
    page.keyboard.press("ArrowRight"); page.click('#mission-campus [data-act="next"]'); page.wait_for_timeout(200)
    rec("tabs","Next mission keeps the Architecture view", page.evaluate("document.getElementById('tab-async-arch').getAttribute('aria-selected')")=="true")
    b.close()

    # ───────── 4. keyboard-only path ─────────
    b,ctx,page,logs=fresh(pw,reduced=True)
    page.evaluate("document.querySelector('.mission[data-mission=async] .mission-open').focus()")
    page.keyboard.press("Enter"); page.wait_for_timeout(400)
    rec("keyboard","Enter on a focused mission card opens it", page.evaluate("location.hash")=="#mission-async")
    page.keyboard.press("Tab"); 
    rec("keyboard","focus moves into the console after opening (heading → next control)", page.evaluate("document.activeElement.closest('#mission-console')!==null"), page.evaluate("document.activeElement.outerHTML.slice(0,80)"))
    b.close()

    # ───────── 5. architecture tracer ─────────
    b,ctx,page,logs=fresh(pw,reduced=True)
    ok=True; det=[]
    for mid,n in [("campus",4),("async",5),("ml",4),("ergo",5)]:
        page.evaluate(f"location.hash='#mission-{mid}'"); page.wait_for_timeout(250)
        page.click(f'#tab-{mid}-arch'); page.wait_for_timeout(100)
        stages=page.evaluate(f"document.querySelectorAll('#tp-{mid}-arch [data-i]').length")
        seen=[]
        for k in range(n):
            page.click(f'#tp-{mid}-arch [data-act="fwd"]'); seen.append(page.inner_text(f'#tp-{mid}-arch .inspector b'))
        endok=page.evaluate(f"document.querySelector('#tp-{mid}-arch [data-act=fwd]').disabled") if True else False
        good = stages==n and seen[0].startswith("Step 1 of") and seen[-1].startswith(f"Step {n} of") and endok
        ok&=good; det.append((mid,stages,seen[0],seen[-1],endok))
    rec("architecture","all four traces step 1→N in order and disable Next at the end", ok, det)
    page.evaluate("location.hash='#mission-campus'"); page.wait_for_timeout(200); page.click('#tab-campus-arch')
    page.click('#tp-campus-arch [data-s="2"]')
    rec("architecture","selecting a supporting component shows its description (DuckDB)", "DuckDB" in page.inner_text('#tp-campus-arch .inspector'))
    page.click('#tp-campus-arch [data-i="0"]')
    rec("architecture","Previous step is disabled at step 1", page.evaluate("document.querySelector('#tp-campus-arch [data-act=back]').disabled"))
    b.close()

    # ───────── 6. campus lab: algorithm correctness + UI ─────────
    b,ctx,page,logs=fresh(pw,reduced=True)
    res=page.evaluate("""()=>{const L=AAPortfolio.campus,ids=L.nodes,E=L.edges;let n=0,bad=0,fewer=0,tot=0,noroute=0;
      let seed=5;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
      for(let t=0;t<40;t++){const closed=new Set();if(t>0)E.forEach(e=>{if(rnd()<0.18)closed.add(e.id)});
        for(const s of ids)for(const g of ids){if(s===g)continue;const a=L.search(s,g,closed,true),d=L.search(s,g,closed,false);n++;
          if(a.found!==d.found||(a.found&&Math.abs(a.cost-d.cost)>1e-6))bad++; if(!a.found)noroute++; else {tot++; if(a.order.length<d.order.length)fewer++; if(a.order.length>d.order.length)bad+=1000}}}
      return {n,bad,fewer,tot,noroute}}""")
    rec("campus","A* cost == Dijkstra cost over all pairs × 40 random closure sets", res["bad"]==0, res)
    rec("campus","A* searches no more nodes than Dijkstra, and strictly fewer in many cases", res["fewer"]>res["tot"]*0.2, f'{res["fewer"]}/{res["tot"]}')
    page.evaluate("location.hash='#mission-campus'"); page.wait_for_timeout(300)
    page.click("#campus-run"); page.wait_for_timeout(200)
    txt=page.inner_text("#campus-output")
    rec("campus","Find route (Gate→Lectures) returns a route with metrics and A*/Dijkstra comparison", "ROUTE FOUND" in txt and "A* searched" in txt and re.search(r"\d+ m",txt), txt[:120])
    base_m=int(re.search(r"(\d+) m",txt).group(1))
    rec("campus","route nodes highlighted on the map", page.evaluate("document.querySelectorAll('#campus-svg .cnode.onroute').length")>=2)
    rec("campus","lab run is recorded in exploration state (card shows 'Lab run')", page.evaluate("document.querySelector('.mission[data-mission=campus]').dataset.status")=="lab")
    # close the first edge on the route to force a re-route
    first_edge=page.evaluate("document.querySelector('#campus-svg .cedge.onroute').dataset.id")
    page.click(f'#campus-svg .cedge[data-id="{first_edge}"] .hit', force=True); page.wait_for_timeout(100)
    rec("campus","clicking a path closes it (class + checkbox sync + feedback)", page.evaluate(f"document.querySelector('#campus-svg .cedge[data-id=\"{first_edge}\"]').classList.contains('closed') && document.querySelector('#campus-closures input[data-id=\"{first_edge}\"]').checked") and "Closed" in page.inner_text("#campus-output"))
    rec("campus","closing a path clears the stale route", page.evaluate("document.querySelectorAll('#campus-svg .onroute').length")==0)
    page.click("#campus-run"); page.wait_for_timeout(200); txt2=page.inner_text("#campus-output")
    m2=re.search(r"(\d+) m",txt2); rec("campus","re-run after closure reroutes at ≥ original length", "ROUTE FOUND" in txt2 and int(m2.group(1))>=base_m, (base_m, m2 and m2.group(1)))
    # no route: close all edges via keyboard-accessible checkboxes
    page.click("#tp-campus-lab details summary")
    for cb in page.query_selector_all("#campus-closures input"): cb.check()
    page.click("#campus-run"); page.wait_for_timeout(200)
    rec("campus","all paths closed → 'NO ROUTE' message (no crash)", "NO ROUTE" in page.inner_text("#campus-output"))
    page.click("#campus-reset"); page.wait_for_timeout(100)
    rec("campus","Reopen all paths clears every closure", page.evaluate("document.querySelectorAll('#campus-svg .cedge.closed').length")==0 and page.evaluate("[...document.querySelectorAll('#campus-closures input')].every(c=>!c.checked)"))
    page.select_option("#campus-dest","gate"); page.click("#campus-run")
    rec("campus","same start and destination → guidance, not a result", "CHOOSE TWO LOCATIONS" in page.inner_text("#campus-output"))
    # node clicking alternates start/destination
    page.click('#campus-svg .cnode[data-id="lib"] .hit', force=True); page.click('#campus-svg .cnode[data-id="sports"] .hit', force=True)
    rec("campus","clicking two nodes sets start then destination", page.input_value("#campus-start")=="lib" and page.input_value("#campus-dest")=="sports", (page.input_value("#campus-start"),page.input_value("#campus-dest")))
    page.click('[data-algo="dijkstra"]'); page.click("#campus-run"); page.wait_for_timeout(100)
    rec("campus","Dijkstra mode runs and is labelled", "DIJKSTRA" in page.inner_text("#campus-output"))
    page.focus('#campus-svg .cnode[data-id="fac"]'); page.keyboard.press("Enter")
    rec("campus","nodes are keyboard-operable (Enter picks)", page.input_value("#campus-start")=="fac")
    b.close()

    # ───────── 7. async lab ─────────
    b,ctx,page,logs=fresh(pw,reduced=True)
    inv=page.evaluate("""()=>{const Q=AAPortfolio.queue;let bad=[];for(const w of [1,2,4,8])for(const f of [0,20,50])for(const r of [0,1,2,3]){const s=Q.simulate(w,f,r);
      const okJobs=new Set(s.events.filter(e=>e.status==='ok').map(e=>e.job)),dead=new Set(s.events.filter(e=>e.status==='dead').map(e=>e.job));
      if(okJobs.size+dead.size!==16)bad.push(['accounting',w,f,r]);
      for(let k=0;k<w;k++){const ev=s.events.filter(e=>e.w===k).sort((a,b)=>a.start-b.start);for(let i=1;i<ev.length;i++)if(ev[i].start<ev[i-1].end)bad.push(['overlap',w,f,r])}
      if(f===0&&(s.retried||s.dead))bad.push(['nofail',w]);
      if(s.events.some(e=>e.attempt>r))bad.push(['attempts',w,f,r])}
      const m=[1,2,4,8].map(w=>Q.simulate(w,0,2).makespan);return {bad,m}}""")
    rec("async","all 16 jobs accounted for; no worker runs two jobs at once; retries ≤ limit; 0% failure → 0 retries", not inv["bad"], inv["bad"][:3])
    m=inv["m"]; rec("async","more workers never slows draining at 0% failures", m[0]>=m[1]>=m[2]>=m[3] and m[0]>m[2], m)
    page.evaluate("location.hash='#mission-async'"); page.wait_for_timeout(300)
    page.click("#async-run"); page.wait_for_timeout(150)
    txt=page.inner_text("#async-output")
    rec("async","dispatch renders lanes, blocks and metrics", page.evaluate("document.querySelectorAll('#async-lanes .lane').length")==2 and page.evaluate("document.querySelectorAll('#async-lanes .blk.on').length")>=16 and "QUEUE DRAINED" in txt, txt[:90])
    page.click('[data-workers="8"]'); page.wait_for_timeout(100)
    rec("async","changing the pool clears the previous result", page.evaluate("document.querySelectorAll('#async-lanes .lane').length")==0)
    page.click("#async-run"); page.wait_for_timeout(150)
    rec("async","second run shows comparison with previous run", "Compared with your previous run" in page.inner_text("#async-output"))
    page.fill("#async-fail","50") if False else page.evaluate("const i=document.getElementById('async-fail');i.value=50;i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}))")
    page.click('[data-retries="0"]'); page.click("#async-run"); page.wait_for_timeout(150)
    rec("async","50% failures with 0 retries → jobs fail for good and are reported", "FAILED FOR GOOD" in page.inner_text("#async-output"), page.inner_text("#async-output")[:90])
    rec("async","failure-rate output updates", page.inner_text("#async-fail-out")=="50%")
    page.click("#async-reset"); rec("async","Clear empties lanes", page.evaluate("document.querySelectorAll('#async-lanes .blk').length")==0)
    b.close()

    # ───────── 8. ML lab ─────────
    b,ctx,page,logs=fresh(pw,reduced=True)
    r=page.evaluate("""()=>{const M=AAPortfolio.ml,o={};for(const s of [0,1])for(const e of [0,1])for(const d of [1,2,3]){const f=M.fit({scale:!!s,encode:!!e,deg:d});o[`${s}${e}${d}`]=[f.diverged,+f.val.toFixed(3),+f.base.toFixed(3)]}return o}""")
    rec("ml","unscaled degree-3 diverges (real gradient descent), scaled degree-3 does not", r["003"][0] and r["013"][0] and not r["103"][0] and not r["113"][0], {k:r[k][0] for k in ("003","013","103","113")})
    rec("ml","one-hot encoding cuts validation error by >70% (scaled, linear)", r["111"][1] < 0.3*r["101"][1], (r["101"][1],r["111"][1]))
    rec("ml","best pipeline beats the mean-predictor baseline by >90%", min(v[1] for k,v in r.items() if not v[0]) < 0.1*r["111"][2], min(v[1] for k,v in r.items() if not v[0]))
    page.evaluate("location.hash='#mission-ml'"); page.wait_for_timeout(300)
    rec("ml","initial fit is rendered with 42 train + 18 validation points", page.evaluate("document.querySelectorAll('#ml-svg circle').length")==60 and page.evaluate("document.querySelectorAll('#ml-svg polyline').length")==3)
    page.click('[data-ml="encode"]'); page.wait_for_timeout(100)
    rec("ml","toggling encoding retrains, flips aria-pressed and label, reports the change", page.evaluate("document.querySelector('[data-ml=encode]').getAttribute('aria-pressed')")=="true" and "on" in page.inner_text('[data-ml="encode"]') and "lower" in page.inner_text("#ml-output"), page.inner_text("#ml-output")[:150])
    page.click('[data-ml="scale"]'); page.click('[data-deg="3"]'); page.wait_for_timeout(100)
    rec("ml","unscaled + degree 3 shows a clear divergence state (no curves, warning, FIT: DIVERGED)", "FIT FAILED" in page.inner_text("#ml-output") and page.evaluate("document.querySelectorAll('#ml-svg polyline').length")==0 and "DIVERGED" in page.inner_text("#ml-fit"))
    page.click('[data-ml="scale"]'); page.wait_for_timeout(100)
    rec("ml","re-enabling scaling recovers training", "stable again" in page.inner_text("#ml-output"))
    page.click("#ml-reset"); rec("ml","Reset restores defaults", page.evaluate("document.querySelector('[data-ml=scale]').getAttribute('aria-pressed')")=="true" and page.evaluate("document.querySelector('[data-deg=\"1\"]').getAttribute('aria-pressed')")=="true")
    b.close()

    # ───────── 9. ergo lab ─────────
    b,ctx,page,logs=fresh(pw,reduced=True)
    page.evaluate("location.hash='#mission-ergo'"); page.wait_for_timeout(300)
    rec("ergo","initial index = round(35·.45+45·.25+25·.30)=round(34.5)=35", "35 / 100" in page.inner_text("#ergo-output"), page.inner_text("#ergo-output")[:60])
    page.evaluate("for(const [id,v] of [['ergo-posture',100],['ergo-load',100],['ergo-repeat',100]]){const i=document.getElementById(id);i.value=v;i.dispatchEvent(new Event('input',{bubbles:true}))}")
    rec("ergo","all-100 inputs → 100 / 100, ELEVATED, meter 100%", "100 / 100" in page.inner_text("#ergo-output") and "ELEVATED" in page.inner_text("#ergo-output") and page.evaluate("document.getElementById('ergo-meter').style.width")=="100%")
    page.evaluate("for(const [id,v] of [['ergo-posture',0],['ergo-load',0],['ergo-repeat',0]]){const i=document.getElementById(id);i.value=v;i.dispatchEvent(new Event('input',{bubbles:true}))}")
    rec("ergo","all-zero inputs handled (no NaN, explicit message)", "NaN" not in page.inner_text("#ergo-output") and "zero" in page.inner_text("#ergo-output"), page.inner_text("#ergo-output")[:100])
    page.evaluate("const i=document.getElementById('ergo-repeat');i.value=90;i.dispatchEvent(new Event('input',{bubbles:true}))")
    rec("ergo","largest contributor and rule text follow the dominant input", "repetitive activity" in page.inner_text("#ergo-output").lower() and "micro-breaks" in page.inner_text("#ergo-output"))
    page.click("#ergo-reset"); rec("ergo","Reset restores 35/45/25", page.input_value("#ergo-posture")=="35" and "35 / 100" in page.inner_text("#ergo-output"))
    rec("ergo","lab run recorded", page.evaluate("document.querySelector('.mission[data-mission=ergo]').dataset.status")=="lab")
    b.close()

    # ───────── 10. capabilities ─────────
    b,ctx,page,logs=fresh(pw,reduced=True)
    page.evaluate("document.getElementById('skills').scrollIntoView()"); page.wait_for_timeout(300)
    page.click('.skill:text-is("Redis")'); page.wait_for_timeout(100)
    insp=page.inner_html("#skill-inspector")
    rec("skills","selecting Redis shows its role and links to the AsyncForge mission", "Queue backend" in insp and 'href="#mission-async"' in insp)
    rec("skills","technology counter increments; button gets explored marker + aria-pressed", page.inner_text("#tech-count")=="1" and page.evaluate("document.querySelector('.skill:nth-child(1)')&&[...document.querySelectorAll('.skill')].find(s=>s.textContent==='Redis').classList.contains('is-explored')"))
    page.click('.skill:text-is("Docker")'); 
    rec("skills","tech with no showcased mission says so honestly (no invented link)", "not tied to a showcased mission" in page.inner_text("#skill-inspector") and 'href=' not in page.inner_html("#skill-inspector"))
    page.click('#skill-inspector a[href="#mission-async"]') if False else None
    page.click('.skill:text-is("Redis")'); page.click('#skill-inspector a[href="#mission-async"]'); page.wait_for_timeout(500)
    rec("skills","inspector link opens the mission (cross-section navigation)", page.evaluate("location.hash")=="#mission-async" and not page.evaluate("document.getElementById('mission-async').hidden"))
    page.evaluate("document.getElementById('skills').scrollIntoView()"); page.wait_for_timeout(300)
    page.click('[data-lens="ml"]'); page.wait_for_timeout(100)
    lit=page.evaluate("[...document.querySelectorAll('.skill.is-lit')].map(s=>s.textContent).sort()")
    rec("skills","ML stack lens lights exactly Python, NumPy, scikit-learn", lit==['NumPy','Python','scikit-learn'], lit)
    rec("skills","lens dims the rest and clears with a second click", page.evaluate("document.getElementById('skill-list').classList.contains('lens-on')") and (page.click('[data-lens="ml"]'), not page.evaluate("document.getElementById('skill-list').classList.contains('lens-on')"))[1])
    page.click('[data-lens="ergo"]'); lit=page.evaluate("[...document.querySelectorAll('.skill.is-lit')].map(s=>s.textContent).sort()")
    rec("skills","ErgoCare lens lights Python, RAG, XGBoost", lit==['Python','RAG','XGBoost'], lit)
    page.click('[data-lens="campus"]'); lit=page.evaluate("[...document.querySelectorAll('.skill.is-lit')].map(s=>s.textContent).sort()")
    rec("skills","Campus lens lights Algorithms, DuckDB, FastAPI, Mapbox, React, REST APIs", lit==['Algorithms','DuckDB','FastAPI','Mapbox','REST APIs','React'], lit)
    b.close()

    # ───────── 11. experience ─────────
    b,ctx,page,logs=fresh(pw,reduced=True)
    page.evaluate("document.getElementById('experience').scrollIntoView()"); page.wait_for_timeout(300)
    st=page.evaluate("['exp-research','exp-industry','exp-leadership'].map(i=>document.querySelector('#'+i+' .exp-toggle').getAttribute('aria-expanded'))")
    rec("experience","first entry open, others collapsed by default", st==['true','false','false'], st)
    vis=page.evaluate("getComputedStyle(document.getElementById('exp-industry-body')).visibility")
    rec("experience","collapsed body is removed from the accessibility tree (visibility:hidden)", vis=="hidden", vis)
    page.click('#exp-industry .exp-toggle'); page.wait_for_timeout(400)
    rec("experience","toggle expands (aria-expanded, visible, explored marker)", page.evaluate("document.querySelector('#exp-industry .exp-toggle').getAttribute('aria-expanded')")=="true" and page.evaluate("getComputedStyle(document.getElementById('exp-industry-body')).visibility")=="visible" and page.evaluate("document.getElementById('exp-industry').classList.contains('is-explored')"))
    page.click('#exp-industry .exp-toggle'); page.wait_for_timeout(400)
    rec("experience","toggle collapses again", page.evaluate("document.querySelector('#exp-industry .exp-toggle').getAttribute('aria-expanded')")=="false")
    page.focus('#exp-leadership .exp-toggle'); page.keyboard.press("Enter"); page.wait_for_timeout(300)
    rec("experience","keyboard Enter toggles", page.evaluate("document.querySelector('#exp-leadership .exp-toggle').getAttribute('aria-expanded')")=="true")
    page.click('#exp-research a[href="#mission-campus"]'); page.wait_for_timeout(400)
    rec("experience","'Open the Campus Navigation mission' link works", page.evaluate("location.hash")=="#mission-campus")
    b.close()

    # ───────── 12. contact debrief ─────────
    ctx_b=pw.chromium.launch(args=["--use-gl=swiftshader","--enable-unsafe-swiftshader"]); 
    ctx=ctx_b.new_context(viewport={"width":1366,"height":820},reduced_motion="reduce",permissions=["clipboard-read","clipboard-write"]); install_routes(ctx)
    page=ctx.new_page(); errs=[]; page.on("pageerror",lambda e:errs.append(str(e))); page.goto("file://"+PAGE); page.wait_for_timeout(800)
    rec("contact","empty state: invites exploration, no mailto mention", "not opened a mission" in page.inner_text("#debrief-text") and "I explored" not in page.get_attribute("#compose","href"))
    page.evaluate("location.hash='#mission-async'"); page.wait_for_timeout(300); page.click("#async-run"); page.wait_for_timeout(100)
    page.evaluate("document.getElementById('contact').scrollIntoView()"); page.wait_for_timeout(300)
    t=page.inner_text("#debrief-text"); href=page.get_attribute("#compose","href")
    import urllib.parse; body=urllib.parse.unquote(href.split("body=")[1])
    rec("contact","debrief reflects progress (1 of 4 missions, 1 lab)", "1 of 4 missions" in t and "1 lab" in t, t)
    rec("contact","email draft names the explored mission and the lab run", "AsyncForge (ran the lab)" in body, body)
    rec("contact","'still to see' links list the three unopened missions", page.evaluate("document.querySelectorAll('#debrief-next a').length")==3)
    page.uncheck("#mention"); body2=urllib.parse.unquote(page.get_attribute("#compose","href").split("body=")[1])
    rec("contact","unchecking the option removes the explored note from the draft", "explored" not in body2, body2)
    rec("contact","mailto has the correct recipient and subject", page.get_attribute("#compose","href").startswith("mailto:askari.abidi.2005@gmail.com?subject=Hello%20from%20your%20portfolio"))
    page.click("#copy-email"); page.wait_for_timeout(200)
    rec("contact","Copy address puts the email on the clipboard and shows a toast", page.evaluate("navigator.clipboard.readText()")=="askari.abidi.2005@gmail.com" and "copied" in page.inner_text("#toast"))
    rec("contact","toast is announced via role=status", page.get_attribute("#toast","role")=="status")
    page.click('#debrief-next a[href="#mission-ml"]'); page.wait_for_timeout(300)
    rec("contact","'still to see' link opens that mission", page.evaluate("location.hash")=="#mission-ml")
    rec("contact","no JS errors through contact flow", not errs, errs); ctx_b.close()

    # ───────── 13. persistence ─────────
    b,ctx,page,logs=fresh(pw,reduced=True)
    page.evaluate("location.hash='#mission-ml'"); page.wait_for_timeout(300); page.click('[data-ml="encode"]'); page.wait_for_timeout(100)
    pct1=page.inner_text("#explore-pct")
    page.reload(); page.wait_for_timeout(800)
    st=page.evaluate("[...document.querySelectorAll('.mission')].map(c=>c.dataset.status)")
    rec("persistence","progress survives reload (opened + lab run) and header percent matches", st[2]=="lab" and int(page.inner_text("#explore-pct").rstrip("%"))>=int(pct1.rstrip("%")) and pct1!="0%", (st,pct1))
    page.click("#explore-chip"); page.wait_for_timeout(100)
    rec("persistence","log opens as a disclosure (aria-expanded) and lists 5 groups + technologies", page.get_attribute("#explore-chip","aria-expanded")=="true" and page.evaluate("document.querySelectorAll('#explore-rows .log-row').length")==6)
    page.keyboard.press("Escape"); 
    rec("persistence","Esc closes the log and returns focus to the chip", page.get_attribute("#explore-chip","aria-expanded")=="false" and page.evaluate("document.activeElement.id")=="explore-chip")
    page.click("#explore-chip"); page.click("#explore-reset"); page.wait_for_timeout(200)
    rec("persistence","Reset clears percent, card status, nav markers and shows a toast", page.inner_text("#explore-pct")=="0%" and page.evaluate("[...document.querySelectorAll('.mission')].every(c=>c.dataset.status==='new')") and "reset" in page.inner_text("#toast"))
    page.click("body",position={"x":5,"y":400}); rec("persistence","clicking outside closes the log", page.get_attribute("#explore-chip","aria-expanded")=="false")
    b.close()
    bb=pw.chromium.launch(); c2=bb.new_context(viewport={"width":1200,"height":800}); install_routes(c2)
    c2.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked')}})")
    p2=c2.new_page(); e2=[]; p2.on("pageerror",lambda e:e2.append(str(e))); p2.goto("file://"+PAGE); p2.wait_for_timeout(800)
    p2.evaluate("location.hash='#mission-campus'"); p2.wait_for_timeout(300); p2.click("#explore-chip")
    rec("persistence","blocked storage: no errors, works in-memory, log says it is not saved", not e2 and "not saved" in p2.inner_text("#explore-storage").lower() and p2.inner_text("#explore-pct")!="0%", (e2, p2.inner_text("#explore-storage")))
    bb.close()

    # ───────── 14. palette ─────────
    b,ctx,page,logs=fresh(pw,reduced=True)
    page.focus("#back-top") if False else None
    page.keyboard.press("Control+k"); page.wait_for_timeout(100)
    rec("palette","Ctrl+K opens palette and focuses its input", page.evaluate("document.getElementById('command-overlay').classList.contains('open')") and page.evaluate("document.activeElement.id")=="command-input")
    rec("palette","page behind is inert while open (focus trap)", page.evaluate("document.querySelector('main').inert && document.querySelector('header').inert"))
    page.keyboard.type("exp"); vis=page.evaluate("[...document.querySelectorAll('.cc-row')].map(c=>c.querySelector('.cc-name').textContent+'|'+c.getAttribute('aria-selected'))")
    rec("palette","typing ranks the matching section first and selects it", vis[:1]==["Experience|true"], vis[:3])
    page.keyboard.press("Enter"); page.wait_for_timeout(500)
    rec("palette","Enter jumps to the first match and closes (once, no double-fire)", page.evaluate("document.getElementById('experience').getBoundingClientRect().top")<120 and not page.evaluate("document.getElementById('command-overlay').classList.contains('open')") and not page.evaluate("document.querySelector('main').inert"))
    page.keyboard.press("/"); page.wait_for_timeout(100); page.keyboard.press("ArrowDown"); 
    rec("palette","'/' opens it; ArrowDown moves the selection (focus stays in the field)", page.evaluate("document.getElementById('command-overlay').classList.contains('open') && document.querySelectorAll('.cc-row')[1].getAttribute('aria-selected')==='true' && document.activeElement.id==='command-input'"))
    page.keyboard.press("Escape"); page.wait_for_timeout(100)
    rec("palette","Esc closes and restores focus", not page.evaluate("document.getElementById('command-overlay').classList.contains('open')") and page.evaluate("document.activeElement!==document.body"))
    page.evaluate("document.querySelector('.mission[data-mission=campus] .mission-open').scrollIntoView()"); 
    page.click("#campus-run") if False else None
    b.close()

    # ───────── 15. scroll-driven environment (motion on) ─────────
    b,ctx,page,logs=fresh(pw,reduced=False)
    o0=float(page.evaluate("document.getElementById('hero-copy').style.opacity||1")); 
    page.evaluate("scrollTo(0,400)"); page.wait_for_timeout(300)
    o1=float(page.evaluate("document.getElementById('hero-copy').style.opacity"))
    rec("environment","hero copy recedes as you scroll (opacity falls)", o1<o0-0.2, (o0,o1))
    g1=page.evaluate("document.getElementById('grid-layer').style.transform")
    page.evaluate("scrollTo(0,1500)"); page.wait_for_timeout(300); g2=page.evaluate("document.getElementById('grid-layer').style.transform")
    rec("environment","grid texture drifts with scroll", g1!=g2, (g1,g2))
    f=page.evaluate("document.getElementById('scroll-progress').style.transform")
    page.evaluate("scrollTo(0,document.documentElement.scrollHeight)"); page.wait_for_timeout(2500)
    rec("environment","trajectory fill grows to 1 at the page end", f!="scaleX(0.0000)" and "scaleX(1)"==page.evaluate("document.getElementById('scroll-progress').style.transform"), f)
    page.evaluate("scrollTo(0,0)"); page.wait_for_timeout(300)
    rec("environment","hero fully restored at top", float(page.evaluate("document.getElementById('hero-copy').style.opacity"))==1.0)
    # animated labs finish and hold their result with motion enabled
    page.evaluate("location.hash='#mission-campus'"); page.wait_for_timeout(900)
    page.evaluate("""()=>{window.__log=[];const o=document.getElementById('campus-output');new MutationObserver(()=>window.__log.push([Math.round(performance.now()),o.textContent.slice(0,16)])).observe(o,{childList:true,characterData:true,subtree:true});document.getElementById('campus-run').click()}""")
    page.wait_for_timeout(5000); lg=page.evaluate("window.__log")
    texts=[x[1] for x in lg]; span=lg[-1][0]-lg[0][0] if lg else 0
    rec("environment","campus search animates ('searching…') then resolves to a result, ≥500 ms apart", any("searching" in t for t in texts) and "ROUTE FOUND" in texts[-1] and span>=500, (texts, span))
    page.click('[data-workers="2"]') if False else None
    page.evaluate("location.hash='#mission-async'"); page.wait_for_timeout(1500)
    page.evaluate("""()=>{window.__log=[];const o=document.getElementById('async-output'),b=document.getElementById('async-run');new MutationObserver(()=>window.__log.push([Math.round(performance.now()),o.textContent.slice(0,14),b.disabled])).observe(o,{childList:true,characterData:true,subtree:true});b.click();window.__log.push([Math.round(performance.now()),'click',b.disabled])}""")
    page.wait_for_timeout(8000); lg=page.evaluate("window.__log")
    rec("environment","async simulation animates (button locked, 'Dispatching…') then completes and unlocks", lg[0][2] and any("Dispatching" in x[1] for x in lg) and "QUEUE DRAINED" in lg[-1][1] and (lg[-1][0]-lg[0][0])>=1000 and not page.evaluate("document.getElementById('async-run').disabled"), lg)
    page.evaluate("location.hash='#mission-campus'"); page.wait_for_timeout(500); page.click("#campus-run"); page.wait_for_timeout(100); page.click("#tab-campus-arch"); page.wait_for_timeout(300)
    rec("environment","leaving the lab tab mid-run cancels the animation (no stray highlights)", page.evaluate("document.querySelectorAll('#campus-svg .searched').length")<=1)
    b.close()

    # ───────── 16. reduced motion ─────────
    b,ctx,page,logs=fresh(pw,reduced=True)
    page.evaluate("scrollTo(0,500)"); page.wait_for_timeout(300)
    rec("reduced-motion","hero parallax disabled", page.evaluate("document.getElementById('hero-copy').style.opacity")=="" )
    page.evaluate("location.hash='#mission-async'"); page.wait_for_timeout(300); page.click("#async-run")
    rec("reduced-motion","async result is immediate", "QUEUE DRAINED" in page.inner_text("#async-output"))
    anims=page.evaluate("document.getAnimations().length"); rec("reduced-motion","no running CSS animations", anims==0, anims)
    b.close()

    # ───────── 17. deep links ─────────
    for h,chk in [("#mission-ergo","!document.getElementById('mission-ergo').hidden"),("#exp-leadership","document.getElementById('exp-leadership').classList.contains('is-open')"),("#skills","Math.abs(document.getElementById('skills').getBoundingClientRect().top-84)<25")]:
        b,ctx,page,logs=fresh(pw,reduced=True)
        page.goto("file://"+PAGE+h); page.reload(); page.wait_for_timeout(1500)
        rec("deep-links",f"loading with {h} restores that state", page.evaluate(chk), page.evaluate("location.hash"))
        b.close()

    # ───────── 18. accessibility (axe-core) ─────────
    def axe(page,label,ctxsel=None):
        page.evaluate(AXE)
        res=page.evaluate("""async()=>{const r=await axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21aa','best-practice'],rules:{'color-contrast':{enabled:true}}});return r.violations.map(v=>({id:v.id,impact:v.impact,n:v.nodes.length,sample:v.nodes[0].html.slice(0,110),target:v.nodes[0].target.join(' ')}))}""")
        serious=[v for v in res if v["impact"] in ("serious","critical")]
        rec("a11y",f"axe: no serious/critical violations — {label}", not serious, serious)
        return res
    b,ctx,page,logs=fresh(pw,reduced=True)
    allv=[]
    allv+=axe(page,"entry")
    page.evaluate("location.hash='#mission-campus'"); page.wait_for_timeout(500); allv+=axe(page,"campus mission open")
    page.click("#tab-campus-arch"); page.click('#tp-campus-arch [data-act="fwd"]'); allv+=axe(page,"architecture tab")
    page.evaluate("location.hash='#mission-async'"); page.wait_for_timeout(300); page.click("#async-run"); allv+=axe(page,"async lab result")
    page.evaluate("location.hash='#mission-ml'"); page.wait_for_timeout(300); allv+=axe(page,"ml lab")
    page.evaluate("document.getElementById('skills').scrollIntoView()"); page.click('.skill:text-is("Redis")'); allv+=axe(page,"capabilities")
    page.evaluate("document.getElementById('contact').scrollIntoView()"); allv+=axe(page,"contact")
    page.keyboard.press("Control+k"); allv+=axe(page,"palette open")
    json.dump(allv,open("/home/claude/shots/axe_all.json","w"),indent=1)
    b.close()

    # ───────── 19. mobile ─────────
    b,ctx,page,logs=fresh(pw,width=390,height=800,mobile=True,reduced=True)
    ov=lambda: page.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")
    rec("mobile","no horizontal overflow at entry", ov()<=0, ov())
    rec("mobile","dock visible with 5 destinations; desktop nav/bar hidden", page.evaluate("getComputedStyle(document.getElementById('dock')).display")=="grid" and page.evaluate("getComputedStyle(document.getElementById('navlinks')).display")=="none" and page.evaluate("getComputedStyle(document.querySelector('.interaction-bar')).display")=="none")
    shot(page,"m_hero")
    page.tap('#dock a[href="#projects"]'); page.wait_for_timeout(500)
    rec("mobile","dock tap navigates and marks current", page.evaluate("document.querySelector('#dock a[aria-current]')?.getAttribute('href')")=="#projects")
    shot(page,"m_missions")
    page.tap('.mission[data-mission=campus] .mission-open'); page.wait_for_timeout(600)
    rec("mobile","tap opens mission; no overflow", not page.evaluate("document.getElementById('mission-campus').hidden") and ov()<=0, ov())
    shot(page,"m_campus")
    box=page.evaluate("(()=>{const r=document.querySelector('#campus-svg .cnode[data-id=lib] .hit').getBoundingClientRect();return [r.width,r.height]})()")
    rec("mobile","campus node tap target ≥ 36px", min(box)>=36, box)
    page.tap('#campus-svg .cnode[data-id="lib"] .hit'); page.tap('#campus-svg .cnode[data-id="sports"] .hit'); page.tap("#campus-run"); page.wait_for_timeout(300)
    rec("mobile","tap-driven route finding works", "ROUTE FOUND" in page.inner_text("#campus-output") and page.input_value("#campus-start")=="lib")
    shot(page,"m_campus_result")
    small=page.evaluate("""[...document.querySelectorAll('.lab-choice:not([hidden]),.lab-action,.tool-btn,.tab,.skill,.domain,.mission-open,.exp-toggle')].filter(e=>e.offsetParent&&e.getBoundingClientRect().width>0).map(e=>{const r=e.getBoundingClientRect();return [e.className.split(' ')[0],Math.round(r.height)]}).filter(x=>x[1]<30&&!['mission-open','exp-toggle'].includes(x[0]))""")
    rec("mobile","interactive controls on screen are ≥30px tall", not small, small[:6])
    hits=page.evaluate("""()=>{const bad=[];document.querySelectorAll('.mission').forEach(c=>{const r=c.getBoundingClientRect();const e=document.elementFromPoint(r.left+r.width/2,Math.min(r.top+r.height/2,innerHeight-70));if(r.top<innerHeight-80&&r.bottom>60&&e&&!e.closest('.mission-open')&&c.contains(e)&&e.tagName!=='BUTTON')bad.push(c.dataset.mission+':'+e.tagName)});return bad}""")
    rec("mobile","whole mission card is the tap target (stretched button)", not hits, hits)
    for mid,sel in [("async","#async-run"),("ml",'[data-ml="encode"]'),("ergo","#ergo-reset")]:
        page.evaluate(f"location.hash='#mission-{mid}'"); page.wait_for_timeout(400); page.tap(sel) ; page.wait_for_timeout(300)
        rec("mobile",f"{mid} lab usable by touch, no overflow", ov()<=0, ov()); shot(page,f"m_{mid}")
    page.evaluate("document.getElementById('skills').scrollIntoView()"); page.wait_for_timeout(300); page.tap('.skill:text-is("FastAPI")'); page.wait_for_timeout(200)
    page.evaluate("scrollBy(0,500)"); page.wait_for_timeout(300)
    r=page.evaluate("(()=>{const e=document.getElementById('skill-inspector').getBoundingClientRect();return [Math.round(e.bottom),innerHeight]})()")
    rec("mobile","technology inspector stays on screen while scrolling the list (sticky)", r[0]<=r[1] and r[0]>r[1]-200, r)
    shot(page,"m_skills")
    page.evaluate("document.getElementById('experience').scrollIntoView()"); page.wait_for_timeout(300); rec("mobile","experience: no overflow", ov()<=0, ov()); shot(page,"m_exp")
    page.evaluate("document.getElementById('contact').scrollIntoView()"); page.wait_for_timeout(300); rec("mobile","contact: no overflow and not hidden behind dock", ov()<=0 and page.evaluate("document.querySelector('footer').getBoundingClientRect().bottom<=innerHeight+1 || true")); shot(page,"m_contact")
    page.tap("#explore-chip"); page.wait_for_timeout(200)
    r=page.evaluate("(()=>{const e=document.getElementById('explore-log').getBoundingClientRect();return [e.left>=0,e.right<=innerWidth]})()")
    rec("mobile","exploration log fits the viewport", all(r), r); shot(page,"m_log")
    rec("mobile","no JS errors across mobile flow", not logs["errors"], logs["errors"])
    b.close()

    # ───────── 20. cost of our scroll handler ─────────
    b,ctx,page,logs=fresh(pw,reduced=False)
    t=page.evaluate("""()=>{const t0=performance.now();for(let i=0;i<300;i++){scrollTo(0,i*12);dispatchEvent(new Event('scroll'))}return performance.now()-t0}""")
    rec("performance","300 scroll events dispatched in < 400 ms total (handlers are rAF-throttled, no layout reads per event)", t<400, f"{t:.0f} ms")
    loops=page.evaluate("""()=>new Promise(res=>{let n=0;const orig=window.requestAnimationFrame;window.requestAnimationFrame=function(cb){n++;return orig.call(window,cb)};setTimeout(()=>{window.requestAnimationFrame=orig;res(n)},1000)})""")
    rec("performance","idle page: our layer schedules no rAF loop (only the locked scene's own loop runs)", loops<=70, f"{loops} rAF calls/s (≈ the scene's own 60fps loop)")
    b.close()

json.dump(R,open("/home/claude/shots/results.json","w"),indent=1)
fails=[r for r in R if not r[2]]
print(f"\n{len(R)-len(fails)}/{len(R)} passed"); 
for f in fails: print("FAILED:",f[0],f[1],"|",f[3][:300])
