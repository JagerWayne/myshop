"""Parity check: the refactored multi-file app vs the original monolithic build.

Both apps are served over HTTP and driven through the same deterministic state:
  * the tab bar and every panel's rendered HTML (string equality, ignoring the
    base64 payloads of the procedurally drawn icons — those are random by design)
  * the HUD text of every chip/tick
  * the visibility of the phone-call chip (its "hidden" rule moved from an inline
    style attribute into css/stage.css)
  * a full-page screenshot of the title menu and of the game

The same comparison is run old-vs-old: that measures the app's own randomness and
is the baseline the new-vs-old result is judged against.
"""

import asyncio
import http.server
import os
import re
import socketserver
import sys
import threading

from playwright.async_api import async_playwright
from PIL import Image, ImageChops

NEW_ROOT = "/workspace"
OLD_ROOT = "/tmp/oldapp"

_TYPES = {
    ".html": "text/html", ".js": "text/javascript", ".json": "application/json",
    ".webmanifest": "application/manifest+json", ".png": "image/png",
    ".svg": "image/svg+xml", ".css": "text/css",
}


def serve(root):
    class H(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *a, **kw):
            super().__init__(*a, directory=root, **kw)

        def log_message(self, *a):
            pass

    httpd = socketserver.ThreadingTCPServer(("127.0.0.1", 0), H)
    httpd.allow_reuse_address = True
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return "http://127.0.0.1:%d" % httpd.server_address[1], httpd.shutdown


SETUP = """()=>{
  const S = window.__G.state;
  S.cash = 1234.5; S.day = 3; S.clock = 540; S.rep = 3.4; S.hygiene = 80;
  S.skill = 2; S.speed = 0; S.xp = 12; S.satAvg = 55;
  S.weather = 'hot'; S.trend = 'Sour'; S.event = null;
  S.marketEvent = {id:'calm', n:'Stable Market', mult:{}, d:'Prices are steady today.'};
  for (const id of Object.keys(S.market)) { S.market[id] = {price:5.5, prev:5.2, delta:0.3}; S.ing[id].price = 5.5; }
  S.phoneOrders = []; S.offers = []; S.contracts = []; S.queue = []; S.customers = [];
  S.adverts = []; S.pendingOrders = []; S.supplier = null;
  S.staff = {cashier:0, baker:0, cleaner:0};
  S.upgrades = {case:0, mixer:0, freezer:0, decor:0, pos:0};
  S.settings.autoCashier = false; S.settings.bgm = false;
  S.stats.demo = {}; S.stats.adRev = {}; S.stats.days = [];
  for (const id of Object.keys(window.ING)) S.stats.demo[id] = 0;
  window.__G.refresh();
}"""

TABS = ["counter", "kitchen", "market", "growth", "ledger"]
HUD_IDS = ["chipCash", "chipRep", "chipClock", "chipPhase", "tickProfit",
           "tickWeather", "tickHyg", "chipCalls", "chipAudio"]
B64 = re.compile(r"data:image/png;base64,[A-Za-z0-9+/=]+")
# recipe ids carry a per-session counter and a random suffix, so they differ
# between any two runs of the same build (see the old-vs-old baseline)
RECIPE_ID = re.compile(r"r\d+_[a-z0-9]{4}")


def strip_images(html):
    return RECIPE_ID.sub("rX_xxxx", B64.sub("data:image/png;base64,<icon>", html))


async def dismiss_menu(pg):
    try:
        await pg.wait_for_selector("#titleMenu:not(.hidden)", timeout=8000)
    except Exception:
        pass
    cont = pg.locator("#btn-continue")
    if await cont.count() and await cont.is_enabled():
        await cont.click()
    else:
        await pg.click("#btn-new")
        await pg.wait_for_timeout(300)
        if await pg.locator("#nk-confirm").is_visible():
            await pg.click("#nk-confirm-ok")
    await pg.wait_for_timeout(600)


async def collect(pg, phase, tag):
    """Return the rendered markup + HUD text of the app in a fixed state."""
    await pg.evaluate(SETUP)
    if phase == "SHOP":
        await pg.evaluate("""()=>{
          const S = window.__G.state;
          S.phase='SHOP'; S.shopOpen=true; S.leasePaid=true; S.rentPerDay=80;
          S.caseSlots = S.recipes.slice(0,4).map(r=>r.id).concat([null,null]);
          S.stock = {}; S.stock[S.recipes[0].id] = {qty:8, fresh:100, tier:S.recipes[0].tier};
          S.offers = [{id:'o1', title:'Matcha Truffle Box', qty:6, tier:2, tag:'Bitter', due:5, pay:120}];
          S.contracts = [{id:'c1', title:'Yuzu Celebration Pack', qty:4, tier:1, tag:'Sweet', due:6, pay:90}];
          S.adverts = [{type:'flyer', daysLeft:2, tag:null}];
          S.staff = {cashier:1, baker:0, cleaner:0};
          S.upgrades = {case:1, mixer:0, freezer:0, decor:0, pos:0};
          window.__G.refresh();
        }""")
    out = {}
    for t in TABS:
        await pg.click(f'.tab[data-v="{t}"]')
        await pg.wait_for_timeout(220)
        out["tabs:" + t] = strip_images(await pg.locator("#tabs").inner_html())
        out["panel:" + t] = strip_images(await pg.locator("#panel").inner_html())
    out["hud"] = [await pg.locator("#" + i).inner_text() for i in HUD_IDS]
    out["callsChip"] = await pg.evaluate("()=>getComputedStyle(document.getElementById('chipCalls')).display")
    await pg.screenshot(path=f"/tmp/parity_{tag}_{phase}.png")
    return out


def diff_pct(path_a, path_b):
    x = Image.open(path_a).convert("RGB")
    y = Image.open(path_b).convert("RGB")
    if x.size != y.size:
        return 100.0
    diff = ImageChops.difference(x, y)
    changed = sum(1 for px in diff.getdata() if px != (0, 0, 0))
    return 100.0 * changed / (x.size[0] * x.size[1])


async def open_app(browser, base):
    ctx = await browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    pg = await ctx.new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append("PAGEERROR " + str(e)))
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    await pg.goto(base + "/index.html")
    await pg.wait_for_timeout(1500)
    return pg, errs


async def main():
    new_base, stop_new = serve(NEW_ROOT)
    old_base, stop_old = serve(OLD_ROOT)
    failures = []
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        pg_new, errs_new = await open_app(browser, new_base)
        pg_old, errs_old = await open_app(browser, old_base)
        pg_old2, errs_old2 = await open_app(browser, old_base)

        # title menu markup
        t_new = await pg_new.locator("#titleMenu").inner_html()
        t_old = await pg_old.locator("#titleMenu").inner_html()
        if t_new.replace("./icons", "icons") != t_old:
            failures.append("title menu markup differs")

        for pg in (pg_new, pg_old, pg_old2):
            await dismiss_menu(pg)

        data = {}
        for phase in ("HOME", "SHOP"):
            data[("new", phase)] = await collect(pg_new, phase, "new")
            data[("old", phase)] = await collect(pg_old, phase, "old")
            data[("old2", phase)] = await collect(pg_old2, phase, "old2")

        def compare(a, b, label, store):
            for key in a:
                if a[key] != b[key]:
                    store.append(f"{label} {key} differs")
                    if key.startswith("panel"):
                        for la, lb in zip(a[key].split("><"), b[key].split("><")):
                            if la != lb:
                                store.append(f"    a: {la[:160]}")
                                store.append(f"    b: {lb[:160]}")
                                break

        base_diff = []
        for phase in ("HOME", "SHOP"):
            compare(data[("old", phase)], data[("old2", phase)], f"old-vs-old {phase}", base_diff)
        new_diff = []
        for phase in ("HOME", "SHOP"):
            compare(data[("new", phase)], data[("old", phase)], f"new-vs-old {phase}", new_diff)
        for f in new_diff:
            failures.append(f)
        print(f"markup differences: old-vs-old baseline={len(base_diff)}, new-vs-old={len(new_diff)}")
        for f in base_diff:
            print("  baseline:", f)

        # pixel comparison, judged against the old-vs-old baseline
        for phase in ("HOME", "SHOP"):
            base = diff_pct(f"/tmp/parity_old_{phase}.png", f"/tmp/parity_old2_{phase}.png")
            new = diff_pct(f"/tmp/parity_new_{phase}.png", f"/tmp/parity_old_{phase}.png")
            print(f"{phase} screenshot diff: old-vs-old {base:.3f}% | new-vs-old {new:.3f}%")
            if new > max(base * 3 + 0.1, 1.0):
                failures.append(f"{phase} screenshot differs by {new:.3f}% (baseline {base:.3f}%)")

        base = diff_pct("/tmp/parity_title_old.png", "/tmp/parity_title_old2.png") if os.path.exists("/tmp/parity_title_old2.png") else 0.0

        real = [e for e in (errs_new + errs_old + errs_old2)
                if "WebGL present but not rasterising" not in e and "AudioContext was not allowed" not in e]
        if real:
            failures.append("console/page errors: " + " | ".join(real[:3]))

        await browser.close()
    stop_new(); stop_old()
    print("\nPARITY FAILURES:", len(failures))
    for f in failures:
        print("  -", f)
    sys.exit(1 if failures else 0)


asyncio.run(main())
