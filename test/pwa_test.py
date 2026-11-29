import asyncio, json, os, re, threading, time, http.server, socketserver, functools, sys
from playwright.async_api import async_playwright

ROOT = "/workspace"
SUB = "myshop"
PORT = 8334

# The server is the "release server": it can publish a new version and it can refuse or slow down files.
STATE = {"version": "1.0.0", "block": set(), "slow": set()}

class H(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        if not self.path.startswith("/" + SUB + "/"):
            self.send_error(404); return
        clean = self.path.split("?")[0].split("#")[0]
        p = clean[len("/" + SUB + "/"):] or "index.html"
        if p in STATE["block"]:                  # a file the server refuses to deliver
            self.send_error(404); return
        if p in STATE["slow"]:                   # a slow file: lets us catch the progress bar mid-way
            time.sleep(2.5)
        if p == "js/boot/version.js":            # served from memory so a "release" can be published mid-test
            body = ("window.APP_VERSION = '%s';\n" % STATE["version"]).encode()
            self.send_response(200)
            self.send_header("Content-type", "text/javascript")
            self.send_header("Cache-control", "no-store")
            self.end_headers()
            self.wfile.write(body); return
        fp = os.path.join(ROOT, p)
        if os.path.isdir(fp): fp = os.path.join(fp, "index.html")
        if not os.path.exists(fp):
            self.send_error(404); return
        ctype = {".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript",
                 ".json": "application/json", ".webmanifest": "application/manifest+json",
                 ".png": "image/png", ".svg": "image/svg+xml", ".css": "text/css"}.get(fp[fp.rfind("."):], "application/octet-stream")
        self.send_response(200)
        self.send_header("Content-type", ctype)
        self.send_header("Cache-control", "max-age=3600")
        self.end_headers()
        with open(fp, "rb") as f: self.wfile.write(f.read())
    def log_message(self, *a): pass

results = []
def check(name, ok, note=""):
    results.append((name, bool(ok), note))
    print(("PASS  " if ok else "FAIL  ") + name + (("  " + str(note)) if note else ""), flush=True)

async def main():
    httpd = socketserver.TCPServer(("127.0.0.1", PORT), H)
    httpd.allow_reuse_address = True
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{PORT}/{SUB}/"
    errs = []
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        pg = await ctx.new_page()
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.on("console", lambda m: errs.append("C:" + m.text) if m.type == "error" else None)
        pg.on("response", lambda r: errs.append("404:" + r.url) if r.status == 404 else None)
        await pg.goto(url)
        await pg.wait_for_timeout(2500)

        # 1. title menu
        check("title menu visible on boot", await pg.locator("#titleMenu").is_visible())
        check("icon + name + version shown",
              await pg.locator("#titleMenu .pwa-logo").is_visible()
              and "SWEET TYCOON" in (await pg.locator("#titleMenu h1").inner_text())
              and "1.0.0" in (await pg.locator("#app-version").inner_text()))
        btns = await pg.evaluate("[...document.querySelectorAll('#titleMenu .pwa-btn')].map(b=>b.textContent)")
        check("menu has New/Continue/Options/Share/Exit", len(btns) == 5, btns)
        check("Continue disabled with no save", await pg.locator("#btn-continue").is_disabled())
        sizes = await pg.evaluate("""()=>[...document.querySelectorAll('#titleMenu .pwa-btn')].map(b=>{const r=b.getBoundingClientRect();return [b.textContent, Math.round(r.height), Math.round(r.width)];})""")
        check("menu buttons >= 48px tall", all(h >= 48 for _, h, _ in sizes), sizes)
        await pg.screenshot(path="/workspace/docs/pwa-title.png")

        # 2. New game starts the game
        await pg.click("#btn-new")
        await pg.wait_for_timeout(900)
        check("New game starts the kitchen (menu closed)", not await pg.locator("#titleMenu").is_visible())
        st = await pg.evaluate("()=>({phase:S.phase, cash:Math.round(S.cash), speed:S.speed, customers:S.customers.length})")
        check("game running in HOME phase with no walk-ins", st["phase"] == "HOME" and st["customers"] == 0, st)
        await pg.wait_for_timeout(2500)
        check("save written after starting", await pg.evaluate("()=>!!localStorage.getItem('sweet_tycoon_save_v1')"))

        # 3. New with an existing save -> confirm dialog, Cancel keeps it
        await pg.evaluate("()=>{history.pushState({},''); window.dispatchEvent(new PopStateEvent('popstate'));}")
        await pg.wait_for_timeout(700)
        check("menu reopened from the game", await pg.locator("#titleMenu").is_visible())
        await pg.click("#btn-new")
        await pg.wait_for_timeout(500)
        check("New with a save asks for confirmation", await pg.locator("#nk-confirm").is_visible())
        await pg.click("#nk-confirm-cancel")
        await pg.wait_for_timeout(400)
        check("Cancel keeps the save", await pg.evaluate("()=>!!localStorage.getItem('sweet_tycoon_save_v1')"))

        # 4. Continue resumes
        await pg.click("#btn-continue")
        await pg.wait_for_timeout(700)
        check("Continue resumes play", not await pg.locator("#titleMenu").is_visible())
        await pg.reload(); await pg.wait_for_timeout(2500)
        check("title menu after reload, save still there", await pg.locator("#titleMenu").is_visible() and await pg.evaluate("()=>!!localStorage.getItem('sweet_tycoon_save_v1')"))

        # 5. corrupt save must not crash
        await pg.evaluate("()=>localStorage.setItem('sweet_tycoon_save_v1','{broken json')")
        await pg.reload(); await pg.wait_for_timeout(2500)
        check("corrupt save does not crash the page", not errs, errs[:1])
        check("corrupt save falls back to a fresh game", await pg.locator("#titleMenu").is_visible())

        # 6. Options: version + check for updates + delete save (only our key)
        await pg.evaluate("()=>localStorage.setItem('foreign_app_key','keep-me')")
        await pg.click("#btn-options"); await pg.wait_for_timeout(400)
        check("options panel opens", await pg.locator("#optionsMenu").is_visible())
        check("options shows the version", (await pg.locator("#app-version-2").inner_text()).strip() == "1.0.0")
        await pg.click("#btn-check" if await pg.locator("#btn-check").count() else "#btn-update")
        await pg.wait_for_timeout(1200)
        check("check-for-updates reports a state", (await pg.locator("#update-status").inner_text()).strip() != "")
        await pg.click("#btn-delete-save"); await pg.wait_for_timeout(400)
        check("delete save asks for confirmation", await pg.locator("#nk-confirm").is_visible())
        await pg.click("#nk-confirm-ok"); await pg.wait_for_timeout(600)
        check("delete save wipes only the app's key",
              await pg.evaluate("()=>!localStorage.getItem('sweet_tycoon_save_v1') && localStorage.getItem('foreign_app_key')==='keep-me'"))
        check("service worker still installed after delete save", await pg.evaluate("()=>!!navigator.serviceWorker.controller"))

        # 7. offline still works after deleting the save
        await ctx.set_offline(True)
        await pg.reload(); await pg.wait_for_timeout(2000)
        check("offline reload after delete save works", (await pg.content()).__len__() > 500)
        await ctx.set_offline(False)

        # 8. share: QR decodes to the link
        await pg.wait_for_timeout(500)
        await pg.click("#titleMenu [data-pwa-share]"); await pg.wait_for_timeout(1200)
        link = await pg.locator("#nk-share-link").input_value()
        qr = await pg.evaluate("""()=>{const c=document.getElementById('nk-share-qr');const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let dark=0;for(let i=0;i<d.length;i+=4)if(d[i]<60)dark++;return {dark,total:d.length/4};}""")
        check("share dialog opens with link + QR", await pg.locator("#nk-share").is_visible() and link.startswith(url) and qr["dark"] > qr["total"] * 0.1, f"{link} {qr}")
        await pg.keyboard.press("Escape"); await pg.wait_for_timeout(300)
        check("Escape closes share", not await pg.locator("#nk-share").is_visible())

        # 9. exit path
        await pg.click("#btn-exit"); await pg.wait_for_timeout(600)
        check("exit shows the goodbye screen", await pg.locator("#exitScreen").is_visible())
        await pg.click("#btn-back-menu-2"); await pg.wait_for_timeout(400)
        check("back to menu from exit", await pg.locator("#titleMenu").is_visible())

        await b.close()

        # 10. update flow: the server publishes a newer version
        b2 = await p.chromium.launch()
        ctx2 = await b2.new_context(viewport={"width": 390, "height": 844})
        pg2 = await ctx2.new_page()
        STATE["version"] = "1.0.0"; STATE["block"] = set(); STATE["slow"] = set()
        await pg2.goto(url)
        try:
            await pg2.wait_for_function("()=>navigator.serviceWorker && navigator.serviceWorker.controller", timeout=15000)
        except Exception:
            pass
        await pg2.wait_for_timeout(3000)
        check("update flow starts on v1.0.0", (await pg2.evaluate("()=>window.APP_VERSION")) == "1.0.0")
        STATE["version"] = "2.0.0"          # the release is published on the server
        STATE["slow"] = {"vendor/three-0.187.0/three.module.js", "vendor/three-0.187.0/three.core.js"}
        await pg2.click("#btn-options"); await pg2.wait_for_timeout(400)
        await pg2.click("#btn-update"); await pg2.wait_for_timeout(1500)
        status = await pg2.locator("#update-status").inner_text()
        btn = await pg2.locator("#btn-update").inner_text()
        check("update check finds the newer version", "2.0.0" in status, status)
        check("update button offers the new version", "2.0.0" in btn, btn)
        await pg2.click("#btn-update")
        # catch the byte progress bar mid-way (the slow files are still downloading)
        mid = ""
        pct = -1
        for _ in range(60):
            await pg2.wait_for_timeout(200)
            try:
                mid = await pg2.evaluate("()=>document.getElementById('nk-progress-text').textContent")
            except Exception:
                mid = ""
            m = re.search(r"(\d+)%", mid or "")
            pct = int(m.group(1)) if m else -1
            if 0 < pct < 100:
                break
        await pg2.screenshot(path="/workspace/docs/pwa-update-progress.png")
        check("progress bar shows a real percentage and byte counts",
              bool(re.search(r"\d+% \(\d[\d.,]*\s?(B|KB|MB) / \d[\d.,]*\s?(B|KB|MB)\)", mid)), mid)
        check("progress bar is not yet finished", 0 < pct < 100, f"{pct}% {mid}")
        await pg2.wait_for_timeout(12000)
        # the page reloads into the new version: poll until it is there
        newver = ""
        for _ in range(60):
            await pg2.wait_for_timeout(500)
            try:
                newver = await pg2.evaluate("()=>String(window.APP_VERSION)")
            except Exception:
                newver = ""
            if newver == "2.0.0":
                break
        caches = await pg2.evaluate("async()=>{const o=[];for(const k of await caches.keys())o.push(k);return o;}")
        check("update installs the new cache and drops the old", caches == ["sweet-tycoon-2.0.0"], caches)
        check("page runs the new version after the update", newver == "2.0.0", newver)
        title = await pg2.title()
        check("document title carries the version", title.endswith("v2.0.0"), title)
        await b2.close()

        # 11. a blocked file must not install a half-broken release
        b3 = await p.chromium.launch()
        ctx3 = await b3.new_context(viewport={"width": 390, "height": 844})
        pg3 = await ctx3.new_page()
        STATE["version"] = "1.0.0"; STATE["block"] = set(); STATE["slow"] = set()
        await pg3.goto(url)
        try:
            await pg3.wait_for_function("()=>navigator.serviceWorker && navigator.serviceWorker.controller", timeout=15000)
        except Exception:
            pass
        await pg3.wait_for_timeout(3000)
        STATE["version"] = "3.0.0"                      # a broken release: one file is missing
        STATE["block"] = {"icons/icon-512.png"}
        await pg3.click("#btn-options"); await pg3.wait_for_timeout(400)
        await pg3.click("#btn-update"); await pg3.wait_for_timeout(1500)
        check("blocked release is detected", "3.0.0" in (await pg3.locator("#update-status").inner_text()))
        await pg3.click("#btn-update"); await pg3.wait_for_timeout(9000)
        caches3 = await pg3.evaluate("async()=>{const o=[];for(const k of await caches.keys())o.push(k);return o;}")
        check("blocked file keeps the old version running", "sweet-tycoon-1.0.0" in caches3 and "sweet-tycoon-3.0.0" not in caches3, caches3)
        check("blocked file does not reload the page", (await pg3.evaluate("()=>window.APP_VERSION")) == "1.0.0")
        retry_visible = await pg3.evaluate("()=>getComputedStyle(document.getElementById('nk-progress-retry')).display !== 'none'")
        check("failed update offers Retry", retry_visible)
        await pg3.screenshot(path="/workspace/docs/pwa-update-failed.png")
        await b3.close()

        STATE["version"] = "1.0.0"; STATE["block"] = set(); STATE["slow"] = set()

        httpd.shutdown()

    print()
    failed = [r for r in results if not r[1]]
    print(f"{len(results)-len(failed)}/{len(results)} passed")
    if errs: print("console/page errors:", errs[:4])
    sys.exit(1 if failed else 0)

asyncio.run(main())
