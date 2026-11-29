# Sweet Tycoon

2D mobile sweets-shop tycoon. One self-contained HTML file — open `index.html` in any browser, no
build step, no server, no local assets.

Built for vertical phone portrait (9:16, 390×844 / 375×667), touch-first, 44px+ tap targets.

![Home kitchen](docs/home-kitchen.png)

## Play

Open `index.html` in a browser (mobile Safari/Chrome, or desktop for quick testing).

### Phase 1 — Home Kitchen
You start in your kitchen. No shop, no crowds, no rent.

- Buy ingredients in **MARKET** (per-kg prices drift daily; retail now vs. next-day wholesale).
- Invent sweets in **KITCHEN** — **Recipe Creator**: 1 base + up to 2 flavours + 1 coating →
  auto name, procedural icon, flavour tags, cost, prep time, shelf life, appeal.
- Apply **techniques** (Tempering, Sugar Pulling, Aeration, Infusion, Caramelization,
  Freeze-Drying, Mirror Glazing) — skill-gated, they move quality tier, shelf life, craft time
  and flavour intensity. Rushing a batch risks burning it.
- The phone rings with gentle **phone orders** (max 3 live, "No Rush" deadlines). Bake the batch,
  tap **Deliver Order**, get paid at 1.8× base value.

### Phase 2 — Retail Shop
Tap **Open Retail Shop** (GROWTH tab or the COUNTER card, lease `$350`).

- The scene swaps to the storefront: display cases, jars, walk-in customers.
- Queue serving (tap a customer or the Serve button), auto-cashier, per-sweet price sliders
  (`0.5×`–`2.5×`) with live demand elasticity.
- Catering contracts at 2.5× payout, marketing campaigns with ROI, staff hiring
  (Cashier / Chocolatier / Cleaner), shop upgrades, daily rent `$80`.
- Customer satisfaction (0–100) drives reputation (1.0★–5.0★), which drives foot traffic and how
  much price tolerance you have.

![Retail shop](docs/retail-shop.png)

## Tech

- **Three.js r175+** (ES module via `esm.sh` import map) — `OrthographicCamera` + `WebGLRenderer`,
  procedural `CanvasTexture` sprites for jars, sweets, customers and particles.
- **Runtime WebGL capability probe** — if the device exposes WebGL but never rasterises (headless
  CI, locked-down WebViews), the game falls back to an equivalent 2D canvas renderer instead of
  showing a blank screen. Same scene, same draw list.
- **Web Audio API** procedural synth — cash ding, sugar pour, oven timer, customer chime, BGM.
  No `.mp3`.
- **Persistence** — `localStorage` autosave (10s + day close), manual Save / Export / Import /
  Reset. Saves carry a phase flag; a save claiming `SHOP` without `shopOpen` is migrated back to
  `HOME` on load, never silently trusted.
- **Canvas-based** HUD overlay for crisp mobile typography and touch controls.

## Layout

```
index.html        the whole game (built artifact)
src/              source parts + build.sh (concatenates into index.html)
test/             headless Playwright checks (phase gate, economy, persistence)
docs/             screenshots
```

Rebuild the single file after editing `src/`:

```bash
cd src && bash build.sh      # writes ../index.html
```

## Verification

Headless Chromium, 390×844 and 375×667: zero console errors, zero horizontal overflow, no tap
target under 40px, phase gate proven (0 walk-ins across a full home day, walk-ins only after the
lease is paid), save/export/import round-trips, day-close P&L with overnight spoilage and the
discount bin.

```bash
python3 test/t8.py            # phase gate: home → shop transition
python3 test/t7.py            # save migration + phone-order delivery
python3 test/t3.py            # shop-phase economy + day close
```
