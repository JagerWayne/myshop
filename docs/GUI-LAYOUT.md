# Sweet Tycoon — GUI layout (technical reference)

Applies to v1.6.x (warm Bakery theme). Everything here is plain HTML, CSS and ES modules. There is no framework and no build step.

- **Markup**: `index.html` (one file, every screen is a top-level element).
- **Styles**: `css/*.css`, linked in this order: `base, stage, drawer, components, items, modal, full, pwa, responsive`. `responsive.css` loads last so its media queries win.
- **Code**: `js/ui/*` builds panels and modals, `js/events.js` handles input, `js/main.js` runs the loop.
- **Two rendering systems**: the **UI** is DOM (HTML strings written into containers). The **stage** (kitchen or shop scene) is sprites drawn by `js/view/renderer.js`, with Three.js and a 2D canvas fallback.

---

## 1. Screen map

Everything lives in `#app` (the game) or is a fixed-position overlay on top of it.

### 1.1 Portrait (phone upright, the default)

`#app` is a flex **column**: a solid header (`#hud`), the stage (about 33% of the height, 35% on screens up to 640px tall) and the drawer (the rest). The header no longer floats over the stage, so nothing is hidden or truncated and the kitchen art is never covered.

```
┌───────────────────────────────┐
│ #hud   (header, header height grows with its content)
│  line 1  #chipCash #chipClock #speedBox ....... #hudMarketBtn (cart, icon only)
│  line 2  #chipRep #chipPhase #tickProfit #tickWeather #tickHyg ... #chipAudio   (wraps, never truncates)
│  line 3  #hudAlerts  rush · trend · event pills   (only while one is active)
├───────────────────────────────┤
│ #stage  (canvas sprites)      │  oven, rack, phone, customers, particles
│                      #notif   │  toasts that float over the stage bottom
├───────────────────────────────┤  ← #drawer starts (rounded top, overlaps stage by 14px, drag pill)
│ #quick  [🥣 Kitchen][🍳 Oven][📞 Orders][🛒 List]   quick-action row
│                               │
│ #panel  (scrolls)             │  the active tab's content
│                               │
├───────────────────────────────┤
│ #tabs   Counter Kitchen Market Growth Ledger   bottom dock
└───────────────────────────────┘
```

`#hud` is a `<header>` before `#stage`. Line 1 never wraps (it fits at 360px); line 2 is `flex-wrap:wrap`, so extra chips move to a new line instead of being cut; `#hudAlerts` is `hidden` when empty. `View.resize()` is re-run by a `ResizeObserver` (`js/main.js`) whenever the header height changes.

Inside `#drawer` the DOM order is `#quick`, `#tabs`, `#panel`, but CSS `order` puts them on screen as `#quick` (1), `#panel` (2), `#tabs` (3). Change the on-screen order in `css/drawer.css`, not in the markup.

### 1.2 Landscape phone and wide screens

When the media query in section 3 matches, `#app` becomes a **row** and `#hud` turns into an overlay on the stage column (`position:absolute`, same width as `#stage`, wrapping the same way); `HUD_H` is then measured so the wall art stays clear of it.

```
┌──────────────────────────┬────────────────────┐
│ #hud                     │ #quick             │
│                          │────────────────────│
│ #stage   58% (62% wide)  │ #panel   (scrolls) │
│                          │                    │
│               #notif     │────────────────────│
│                          │ #tabs   (dock)     │
└──────────────────────────┴────────────────────┘
```

`#drawer` loses its rounded top, the `-14px` overlap and the drag pill (`#drawer::before`), and gets a left border and side shadow instead.

### 1.3 Full-screen Kitchen and Market

The **Kitchen** and **Market** tabs do not use `#panel`. They render into `#fullBody` inside the overlay `#full` (`position:fixed; inset:0; z-index:40`), which covers the whole game.

```
┌───────────────────────────────────────────────────────────────┐
│ #fullBar  [← Game] #fullNav[🍳 Kitchen][🧺 Market] #fullCash #fullClock 🛒 #speedBox2 │
├───────────────────────────────────────────────────────────────┤
│ #fullBody (scrolls)                                           │
│  ┌ .fl-side (sticky, ≥820px) ┐ ┌ .fl-main ──────────────────┐ │
│  │ batch / queue / filters   │ │ .cards  → grid of cards    │ │
│  │ or shopping list / search │ │ (.item recipes or .icard)  │ │
│  └───────────────────────────┘ └────────────────────────────┘ │
└───────────────────────────────────────────────────────────────┘
```

- Below 820px wide the two columns stack: `.fl-side` first, then `.fl-main`.
- `.cards` is `grid-template-columns: repeat(auto-fill, minmax(270px, 1fr))` (230px in landscape phones).
- `#fullBar` has its own clock, cash, list count and speed buttons, because the HUD is hidden behind the overlay. The game keeps running while it is open.

### 1.4 Modals

`#modal` (fixed, z-index 50) holds `#modalCard`. It is filled by `openModal(html, full)` in `js/dom.js`.

| Mode | Class on `#modal` | Used by |
|---|---|---|
| Card (max 440px wide, 88dvh) | none | day summary, orders pop-up (`#callsBox`), craft queue (`#queueBox`), techniques, display slots |
| **Full screen** | `.full` | recipe creator |

The full-screen creator is a three-part flex column inside `#modalCard`:

```
.cr-head      title + ✕
.cr-scroll    .cr-wrap → .cr-steps (the 5 steps)  |  .cr-side (preview, ingredient table)
.cr-actions   Create / Save · 🛒 Add missing · Cancel   (always visible at the bottom)
```

At ≥820px wide (or landscape phone) `.cr-wrap` is two columns and `.cr-side` is sticky.

### 1.5 App shell (PWA) overlays

All are `position:fixed; inset:0` or small fixed strips, defined in `css/pwa.css`.

| Element | What it is |
|---|---|
| `#titleMenu`, `#optionsMenu`, `#exitScreen` | `.pwa-screen`, full-screen menus, one visible at a time (`showScreen` in `js/pwa/menu.js`) |
| `#nk-confirm` | confirm dialog, opened by `window.nkConfirm()` |
| `#nk-progress` | update progress dialog |
| `#nk-share` | share dialog with QR code |
| `#nk-strip` | small offline-download progress strip, bottom centre |
| `#nk-offline` | OFFLINE badge, top right |
| `#toast` | stack of short messages, `bottom:16%` |

---

## 2. Stacking order

| z-index | Element |
|---|---|
| 0 / 1 | `#fallbackCanvas` / `#threeCanvas` (inside `#stage`) |
| 2 | sticky section headers `#panel .h2` |
| 4 | `#drawer` (sits above the stage so it can overlap it) |
| 5 / 6 | `#hud` / `#notif` (inside `#stage`) |
| 40 | `#full` |
| 50 | `#modal` |
| 60 | `#toast` |
| 99997 / 99998 | `#nk-offline` / `#nk-strip` |
| 100000 | `.pwa-screen` (title, options, exit) |
| 100001 | `#nk-confirm`, `#nk-progress`, `#nk-share` |

A modal opened from the full-screen view appears above it (50 > 40). `closeModal()` also removes the `.full` class, so a card modal never inherits the full-screen look.

---

## 3. Responsive rules

All in `css/responsive.css` unless noted. They are evaluated top to bottom and later rules win.

| Condition | Effect |
|---|---|
| `max-height:640px` | `#stage` 35%, `#drawer` 65% (short phones; the header sits above the stage) |
| `min-height:641px` | `#stage` 33% |
| `(orientation:landscape) and (min-width:640px) and (max-height:700px)` **or** `(min-width:1000px) and (min-height:560px)` | `#app` becomes a row: `#stage` 58% wide and full height, `#drawer` fills the rest, smaller `.qbtn` (44px) and `.tab` (50px) |
| `min-width:1000px` and `min-height:560px` | `#stage` 62% wide |
| `max-height:520px` | title and options screens use a compact two-column grid |
| `css/full.css`: `min-width:820px` | full-screen views use `.fl-side` + `.fl-main` columns; creator uses `.cr-steps` + `.cr-side` |
| `css/full.css`: `max-height:520px` and `min-width:560px` | same two columns for landscape phones, tighter bar and cards |
| `prefers-reduced-motion: reduce` (`css/drawer.css`) | UI animations switched off |

| `max-width:380px` | tighter chips, alert pills and quick buttons (11px type) |

Safe areas: `#app` pads top, left and right with `env(safe-area-inset-*)`; the **bottom** inset is added by the dock (`.tab`) so it is not doubled. `#full` and `#modal.full` pad all four sides.

---

## 4. Components

### 4.1 Design tokens (`css/base.css`, `:root`)

Warm bakery palette: surfaces `--bg #f6ebd9`, `--bg2 #efe0c9`, `--card #fffdf9`, `--card2 #f9f1e4`, `--inset` (recessed fields), border `--line #dec8ab`; ink `--txt #3b2314`, `--dim #7c5c46`; accent fills `--gold --pink --green --red --blue --violet` plus darker text inks `--gold-ink --pink-ink --blue-ink --violet-ink` (use these for small text on cream); `--glass`/`--glass-line` for HUD chips; `--scrim` for modal backdrops; `--shadow-sm/md`, `--radius-card`, `--radius-pill`. Font: Nunito (variable, self-hosted in `vendor/nunito-5.3.0/`, cached by the service worker) with system fallbacks. Do not hard-code hex colours in CSS or `style=""` strings; use a token.

### 4.2 HUD (`#hud`, `css/stage.css`)

Three `.hudrow`s (`top`, `bottom`, `alerts`) of `.chip`s and `.tick` pills. The top row ends with `#hudMarketBtn`, an icon-only grocery-cart button (`data-act="tab" data-v="market"`, `aria-label="Open Market"`) with a badge `#hudMarketN` showing the shopping-list count. `updateHUD()` in `js/ui/hud.js` rewrites them (about 4 times a second from the main loop). Phase and hygiene chips hide themselves in the shop or home phase as appropriate. `#chipCash` gets a `.pop` animation when the amount changes.

### 4.3 Quick-action row and dock (`css/drawer.css`)

- `#quick` is a 4-column grid of `.qbtn` buttons: `#quickKitchen` (full-screen Kitchen), `#chipQueue` (craft queue pop-up), `#chipCalls` (orders pop-up), `#quickList` (Market / shopping list). A `.hot` class gives the gold highlight when there is something waiting.
- `#tabs` is the bottom dock. `renderTabs()` in `js/ui/panels.js` rebuilds the `.tab` buttons from `TABS`. Each tab has `data-act="tab"` and `data-v="<id>"`, and may carry a `.badge`.

### 4.4 Panel building blocks (`css/components.css`, `css/items.css`, `css/full.css`)

| Class | Use |
|---|---|
| `.card`, `.card h3` | grouped content; `h3` is the gold uppercase title |
| `.item`, `.ic`, `.bd`, `.nm`, `.mt` | list row: icon, body, name line, meta line (recipes, orders) |
| `.btn` + `.gold` `.green` `.blue` `.red` `.pri`, `.sm`, `.wide` | buttons: gold = primary, green/blue = buy, red = destructive; min size 44px (40px for `.sm`) |
| `.chipbtn` (`.on`, `.gold`, `.sm`) | toggle chips (filters, ingredient pickers) |
| `.pill` (`.g .r .y .b .v`) | small status tags |
| `.bar` > `i` | progress bar (`.r` rush, `.g`, `.b`) |
| `.sect`, `.subl` | collapsible section header and sub-label (market groups, creator steps) |
| `.icard`, `.ihead`, `.packs` | market ingredient card and its grid of pack buttons |
| `.lrow`, `.lnm`, `.lctl` | shopping-list row and its controls |
| `.ingtbl` | ingredient table in the creator (`.short` marks missing stock) |
| `.slots`, `.row`, `.row.between`, `.grid2/.grid3`, `.statgrid` | layout helpers |
| `.empty` | empty-state text |

---

## 5. How the UI is drawn

```
state (S in js/state.js)
   │  user taps / sim ticks
   ▼
js/events.js ──click──▶ onAction(data-act) ──▶ js/ui/actions*.js ──▶ change S
                                                         │
                                                         ▼
                              renderPanel(scrollTop)  /  updateHUD()  /  openModal()
```

1. **Tabs** are defined once in `TABS` (`js/ui/panels.js`). `FULL_TABS = ['kitchen','market']` decides which tabs use the full-screen overlay. `isFull()` and `panelEl()` return where the current tab renders (`#fullBody` or `#panel`). Always use `panelEl()` when you need the live container.
2. **`renderPanel(scrollTop)`** shows or hides `#full`, marks the active nav button, then sets `innerHTML` of `panelEl()` to the tab builder's output: `panelCounter`, `panelKitchen`, `panelMarket`, `panelGrowth`, `panelLedger` (`js/ui/panel-*.js`). Each builder returns an HTML string. Pass `panelEl().scrollTop` to keep the scroll position after an action; `refresh()` resets it to 0.
3. **Panels do not redraw on a timer.** They redraw after an action or when `refreshOrders()` (`js/main.js`) runs on the `orders-changed` window event, which fires when an order arrives, is delivered, or a batch finishes (it skips the redraw while a slider is focused).
4. **Live parts update in place**: `refreshDynamic()` in `js/main.js` runs every 0.25 s and calls `updateQueueLive()` (`js/ui/queue.js`) to update the countdown bars, the `#qQueueV` text and the oven hum, without rebuilding the panel.
5. **Search boxes** (`#kfSearch`, `#mkSearch`) only replace the inner list (`#recipeList`, `#marketList`) so the text field keeps focus.
6. **Modals**: `openModal(html, full)` and `closeModal()` in `js/dom.js`. The orders pop-up wraps its body in `#callsBox` and the queue pop-up in `#queueBox` so they can be refreshed in place.
7. **Toasts**: `toast(msg)` (centre pill) and `notify(msg)` (over the stage, `#notif`) in `js/dom.js`.

---

## 6. Input

- **One delegated click handler** (`js/events.js`) finds the nearest `[data-act]` and calls `onAction(act, el)` (`js/ui/actions.js`), which looks the name up in the merged maps `panelActions`, `counterActions`, `kitchenActions`, `shopActions`. Add a button by giving it `data-act="name"` and adding `name` to one of those maps.
- **Input events**: price sliders (`data-act="price"`), recipe name `#rcName`, `#kfSearch`, `#mkSearch`.
- **Stage taps**: in the home phase the oven opens the craft queue and the phone opens the orders pop-up, handled on `click` (never `pointerdown`: the backdrop would appear under the finger and its own click would close the pop-up again; hit rectangles `homeOvenRect`, `homePhoneRect` from `js/ui/scene.js`). In the shop phase tapping a queued customer serves them on `pointerdown` (no overlay opens). `modalJustOpened()` in `js/dom.js` also ignores a backdrop click within 400 ms of `openModal()`.
- **Keyboard**: Escape returns to the title menu (closes an open modal first); 1/2/3 set the game speed (ignored while a menu is open).
- **Android Back**: starting play pushes a history entry; `popstate` opens the title menu (`js/pwa/menu.js`).

---

## 7. The stage

`js/ui/scene.js` `buildScene()` returns a list of sprites `{ canvas, x, y, w, h, alpha, z }` every frame (`buildHomeScene()` for the home kitchen, the shop version for phase 2). `View.render(list)` draws them with Three.js sprites or the 2D fallback. Positions are computed from `stageW()` and `stageH()`, so the stage reflows when `#stage` changes size (`View.resize()` runs on `resize` and `orientationchange`).

Home kitchen placement (fractions of stage width): oven at 25%, phone at 47%, cooling rack at 72%, all standing on the bench near the bottom.

Particles live in the `FX` array (`js/sim/effects.js`, capped at 90): floating text, bubbles, steam, sparks, coins and ring waves. `simStep` moves them; `scene.js` draws them at `z:6`. Sound cues are in `js/audio.js` (oven hum while baking, bell on a finished batch).

---

## 8. Recipes for common changes

**Add a normal tab**: add an entry to `TABS` and a builder to the `fn` map in `renderPanel` (`js/ui/panels.js`), then create `js/ui/panel-<name>.js`.

**Make a tab full screen**: add its id to `FULL_TABS` and use the `.fl-wrap` > `.fl-side` + `.fl-main` structure and `.cards` grid in its builder; add a nav button to `#fullNav` in `index.html`.

**Add a modal**: build an HTML string and call `openModal(html)` (or `openModal(html, true)` for full screen with the `.cr-*` parts). Put close buttons on `data-act="close-modal"`.

**Add a quick-action button**: add a `.qbtn` in `#quick` (`index.html`), give it a `data-act`, update its value text in `updateHUD()` (or `updateQueueLive()` if it is live), and change `grid-template-columns` in `css/drawer.css`.

**Change the stage/drawer split**: edit the `#stage` flex-basis rules in `css/responsive.css` (portrait) and the row-layout block (landscape).

**Add a visual effect**: write an emitter in `js/sim/effects.js` that pushes into `FX`, then call it from the sim code that triggers the event (see `sparkBurst` in `finishJob`, `js/sim/crafting.js`).

---

## 9. Gotchas

- `#panel` and `#fullBody` are different containers: never query `#panel` directly for the active tab; use `panelEl()`.
- Drawer children are reordered with CSS `order`; DOM order is not screen order.
- Tab buttons exist in two places (`#tabs` and `#fullNav`); both use `data-act="tab"`, so scripts that click a tab should scope their selector.
- Panels only redraw on actions or the `orders-changed` event. If something changes silently (for example stock from a finished batch), dispatch `orders-changed` or call `refresh()`.
- Inline `onclick` is not used anywhere; every behaviour is a `data-act`.
- Money is formatted by `money()` and `money0()` in `js/utils.js` (euro sign); amounts of ingredients by `fmtAmt()` in `js/data/ingredients.js` (grams, kg or pieces).
- The service worker caches the files listed in `js/boot/files.js`. When you add a CSS or JS file, add it there and run `node tools/make-sizes.mjs`.
