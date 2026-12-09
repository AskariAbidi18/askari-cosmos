"""Assemble index.html. The Three.js <script type="module"> block is copied byte-for-byte
from the original file; the build fails if its hash differs."""
import re, hashlib, sys, pathlib
B = pathlib.Path(__file__).parent; ORIG = pathlib.Path(sys.argv[2]) if len(sys.argv)>2 else B.parent/'original-index.html'
orig = ORIG.read_text()
m = re.search(r'<script type="module">.*?</script>', orig, re.S)
locked = m.group(0)
# SVG previews from the original, patched only to add a "flow" class for the hover preview
svgs = re.findall(r'<svg viewBox="0 0 560 185".*?</svg>', orig, re.S)
assert len(svgs) == 4
patch = [
 ('<path d="M74 130 145 75 225 104 294 45 380 78 430 145" stroke="#b5f36b"', '<path class="flow" d="M74 130 145 75 225 104 294 45 380 78 430 145" stroke="#b5f36b"'),
 ('<path d="M117 91H177M269 91H310V45', '<path class="flow" d="M117 91H177M269 91H310V45'),
 ('<path d="M114 91H158M248 91H292M382 91H426"', '<path class="flow" d="M114 91H158M248 91H292M382 91H426"'),
 ('<path d="M35 145 85 135', '<path class="flow" d="M35 145 85 135'),
]
for i,(a,b) in enumerate(patch):
    assert a in svgs[i], i
    svgs[i] = svgs[i].replace(a,b,1)
GROUPS = [('languages','Languages',['Python','Java','SQL','C']),
 ('ml','Machine learning',['NumPy','Pandas','scikit-learn','TensorFlow','PyTorch','XGBoost','RAG']),
 ('backend','Backend',['FastAPI','REST APIs','Redis','PostgreSQL','DuckDB']),
 ('frontend','Frontend',['React','JavaScript','HTML / CSS','Mapbox']),
 ('tooling','Tooling',['Git','GitHub','Linux','Docker']),
 ('foundations','Foundations',['Data structures','Algorithms','Operating systems','DBMS','Computer networks','Distributed systems'])]
groups_html = '\n'.join(
 f'<div class="skill-group" data-group="{gid}"><h3>{gname}</h3><div class="skill-items">' +
 ''.join(f'<button class="skill" type="button" aria-pressed="false">{t}</button>' for t in ts) + '</div></div>'
 for gid,gname,ts in GROUPS)
total = sum(len(g[2]) for g in GROUPS)
body = (B/'body.tpl.html').read_text()
for k,v in {'{{SVG_CAMPUS}}':svgs[0],'{{SVG_ASYNC}}':svgs[1],'{{SVG_ML}}':svgs[2],'{{SVG_ERGO}}':svgs[3],'{{SKILL_GROUPS}}':groups_html,'{{TECH_TOTAL}}':str(total)}.items():
    assert k in body, k; body = body.replace(k,v)
head = orig[:orig.index('<style>')]
head = head.replace('<meta name="viewport" content="width=device-width, initial-scale=1">','<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">')
head = head.replace('<title>', '<meta name="color-scheme" content="dark"><meta name="robots" content="index,follow"><meta property="og:type" content="website"><meta property="og:title" content="Askari Abidi \u2014 Software &amp; Applied ML"><meta property="og:description" content="Software engineering, backend systems and applied machine learning."><meta name="twitter:card" content="summary"><link rel="icon" href="/favicon.svg" type="image/svg+xml"><title>',1)
head += "<script>document.documentElement.classList.add('js');(function(){try{var d=document.documentElement,k='aa-boot-v1',n=Date.now(),l=+localStorage.getItem(k)||0,f=/[?&]boot\\b/.test(location.search);if((f||(!location.hash&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&scrollY<40&&n-l>6048e5))){window.__aaBoot=true;d.classList.add('aa-boot');localStorage.setItem(k,n);setTimeout(function(){d.classList.remove('aa-boot','aa-booting')},4500)}}catch(e){}})()</script>\n"
out = head + '<style>\n' + (B/'style.css').read_text() + '</style>\n</head>\n<body>\n' + body + '<script>\n' + (B/'app.js').read_text() + '</script>\n<script>\n' + (B/'constellation.js').read_text() + '</script>\n<script>\n' + (B/'command.js').read_text() + '</script>\n<script>\n' + (B/'discoveries.js').read_text() + '</script>\n<script>\n' + (B/'atmosphere.js').read_text() + '</script>\n<script>\n' + (B/'missions-vis.js').read_text() + '</script>\n<script>\n' + (B/'telemetry.js').read_text() + '</script>\n' + locked + '\n</body></html>\n'
# verify locked block
h = lambda s: hashlib.sha256(s.encode()).hexdigest()
m2 = re.search(r'<script type="module">.*?</script>', out, re.S)
assert h(m2.group(0)) == h(locked) == h(re.search(r'<script type="module">.*?</script>', orig, re.S).group(0)), 'LOCKED BLOCK CHANGED'
pathlib.Path(sys.argv[1] if len(sys.argv)>1 else str(B.parent/'index.html')).parent.mkdir(parents=True, exist_ok=True)
pathlib.Path(sys.argv[1] if len(sys.argv)>1 else str(B.parent/'index.html')).write_text(out)
print('built', len(out), 'bytes; locked block sha256', h(locked)[:16], 'IDENTICAL; technologies', total)
