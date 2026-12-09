"""Shared Playwright harness: serves Three.js + fonts from local npm copies so the
page renders offline exactly as it would with the CDN/Google Fonts."""
import os, pathlib
from playwright.sync_api import sync_playwright

NM = pathlib.Path(os.environ.get("T3", "/home/claude/t3/node_modules"))
THREE = NM / "three/build/three.module.js"
FONTS = {
  "Geist": {400:"geist/files/geist-latin-400-normal.woff2",500:"geist/files/geist-latin-500-normal.woff2",
            600:"geist/files/geist-latin-600-normal.woff2",700:"geist/files/geist-latin-700-normal.woff2"},
  "DM Mono": {400:"dm-mono/files/dm-mono-latin-400-normal.woff2",500:"dm-mono/files/dm-mono-latin-500-normal.woff2"},
}
def font_css():
    out=[]
    for fam,ws in FONTS.items():
        for w,p in ws.items():
            out.append(f"@font-face{{font-family:'{fam}';font-weight:{w};src:url(https://fonts.gstatic.com/local/{p}) format('woff2');}}")
    # Geist weight 650 requested by the page -> nearest (600) is fine
    return "\n".join(out)

def install_routes(ctx):
    def handler(route):
        url = route.request.url
        if "three.module.js" in url:
            route.fulfill(path=str(THREE), content_type="text/javascript")
        elif "fonts.googleapis.com" in url:
            route.fulfill(body=font_css(), content_type="text/css")
        elif "fonts.gstatic.com/local/" in url:
            rel = url.split("/local/")[1]
            route.fulfill(path=str(NM/"@fontsource"/rel), content_type="font/woff2")
        elif url.startswith("file://") or url.startswith("http://localhost"):
            route.continue_()
        else:
            route.abort()
    ctx.route("**/*", handler)

def open_page(pw, path, width=1366, height=820, mobile=False, reduced=False, color_scheme="dark"):
    b = pw.chromium.launch(args=["--use-gl=swiftshader","--enable-webgl","--ignore-gpu-blocklist","--enable-unsafe-swiftshader"])
    kw = dict(viewport={"width":width,"height":height}, reduced_motion="reduce" if reduced else "no-preference")
    if mobile:
        kw.update(is_mobile=True, has_touch=True, device_scale_factor=2)
    ctx = b.new_context(**kw)
    install_routes(ctx)
    page = ctx.new_page()
    logs = {"console":[], "errors":[]}
    page.on("console", lambda m: logs["console"].append((m.type, m.text)))
    page.on("pageerror", lambda e: logs["errors"].append(str(e)))
    page.goto("file://"+path)
    page.wait_for_timeout(1200)
    return b, ctx, page, logs
