"""Shared helpers for the headless game tests.

The game now starts on the PWA title menu (New / Continue / Options / Share / Exit)
instead of the old welcome modal, so every test has to leave that menu before it
can click the game UI.

The tests also serve the game over HTTP instead of ``file://``: the app loads
three.js as an ES module through an import map, and module imports from a
``file://`` page are blocked by the browser's CORS rules.
"""

import http.server
import os
import socketserver
import threading

ROOT = "/workspace"

_TYPES = {
    ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript",
    ".json": "application/json", ".webmanifest": "application/manifest+json",
    ".png": "image/png", ".svg": "image/svg+xml", ".css": "text/css",
}


class _Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def log_message(self, *a):
        pass


def serve():
    """Start a static server for the game folder. Returns (base_url, shutdown_fn)."""
    httpd = socketserver.ThreadingTCPServer(("127.0.0.1", 0), _Handler)
    httpd.allow_reuse_address = True
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    base = "http://127.0.0.1:%d" % httpd.server_address[1]
    return base, httpd.shutdown


async def dismiss_menu(pg, timeout=10000):
    """Leave the PWA title menu and get into the game.

    Continue when a save exists (it keeps the state under test), otherwise a fresh
    New Game. If a confirmation pops up, accept it.
    """
    try:
        await pg.wait_for_selector("#titleMenu:not(.hidden)", timeout=timeout)
    except Exception:
        pass
    try:
        cont = pg.locator("#btn-continue")
        if await cont.count() and await cont.is_enabled():
            await cont.click()
        else:
            await pg.click("#btn-new")
            await pg.wait_for_timeout(400)
            if await pg.locator("#nk-confirm").is_visible():
                await pg.click("#nk-confirm-ok")
    except Exception as e:
        print("dismiss_menu:", e)
    await pg.wait_for_timeout(700)
