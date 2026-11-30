/* Sweet Tycoon — modals: day summary, recipe creator, technique picker, slot picker. */
import { CLOSE_MIN, PHASE_HOME, SHOP_RENT } from '../config.js';
import { COAT_IDS, FILL_IDS, FLAV_IDS, GRAMS, GROUPS, ING, fmtAmt } from '../data/ingredients.js';
import { FORMULAS, FORMULA_GROUPS, FORMULA_IDS } from '../data/formulas.js';
import { TECH, TECH_IDS } from '../data/techniques.js';
import { CFG, S, ingQty } from '../state.js';
import { bakeTotal, finishOf, jobSlots, tooLate } from '../sim/crafting.js';
import { activeCalls } from '../sim/phone.js';
import { clockStr, esc, money, money0 } from '../utils.js';
import { openModal } from '../dom.js';
import { MAX_ADDINS, calcRecipe, maxCraft, planTrays, recipeIngs, trayCap } from '../recipes.js';
import { iconURL } from './icons.js';
import { miniGames3D, miniGamesOn } from './cooking-minigame.js';

export function showDaySummary(s, missed) {
  const net = s.net;
  openModal(
    '<h2>Day ' + s.day + ' Closed</h2>' +
    '<div class="statgrid">' +
    '<div class="stat"><div class="k">Revenue</div><div class="v" style="color:var(--green)">' + money(s.rev) + '</div></div>' +
    '<div class="stat"><div class="k">Materials</div><div class="v" style="color:var(--red)">' + money(s.cost) + '</div></div>' +
    '<div class="stat"><div class="k">Wages</div><div class="v" style="color:var(--red)">' + money(s.wages) + '</div></div>' +
    '<div class="stat"><div class="k">Net</div><div class="v" style="color:' + (net >= 0 ? 'var(--green)' : 'var(--red)') + '">' + money(net) + '</div></div>' +
    '</div><div class="sep"></div>' +
    '<div class="row">' +
    (s.phase === PHASE_HOME
      ? '<span class="pill g">phone orders ' + (s.calls || 0) + '</span><span class="pill v">home kitchen</span>'
      : '<span class="pill g">served ' + s.served + '</span><span class="pill r">walkouts ' + s.angry + '</span>' +
        '<span class="pill b">satisfaction ' + s.sat + '%</span><span class="pill y">discount-bin ' + money0(s.discount) + '</span>') +
    (s.rent ? '<span class="pill r">rent ' + money0(s.rent) + '</span>' : '') +
    '<span class="pill r">waste ' + money0(s.waste) + '</span></div>' +
    (missed && missed.length ? '<p style="color:var(--red)">Missed ' + missed.length + ' contract deadline — reputation hit.</p>' : '') +
    (S.marketEvent ? '<p>Tomorrow: <b>' + S.marketEvent.n + '</b> — ' + S.marketEvent.d + '</p>' : '') +
    '<div class="sep"></div><button class="btn wide gold" data-act="close-modal">Open Day ' + (S.day + 1) + '</button>'
  );
}

export const RC = { closed: {}, id: null, formula: null, flavors: [], filling: null, coat: null, name: '' };
export function showRecipeCreator(editId) {
  const r = editId ? S.recipes.find((x) => x.id === editId) : null;
  if (r) { RC.id = r.id; RC.formula = r.formula; RC.flavors = r.flavors.slice(); RC.filling = r.filling || null; RC.coat = r.coat || null; RC.name = r.name; }
  else { RC.id = null; RC.formula = null; RC.flavors = []; RC.filling = null; RC.coat = null; RC.name = ''; }
  renderCreator();
}
/* pantry status of one ingredient for ONE unit of a recipe: how much is in stock and whether it is enough */
export function stockInfo(id, perUnit) {
  const have = ingQty(id), need = perUnit || GRAMS[id] || 10;
  if (have >= need) return { cls: 'ing-eligible', badge: 'Can use', text: 'In Pantry (' + fmtAmt(id, have) + ')', ok: true };
  if (have > 0) return { cls: 'ing-missing', badge: '', text: 'Low (' + fmtAmt(id, have) + ') · Need in Market', ok: false };
  return { cls: 'ing-missing', badge: '', text: 'Need in Market', ok: false };
}
/* an ingredient chip: green and "Can use" when it is in the pantry, dashed and dimmed with a 🛒 quick link when it has to be bought */
function ingChip(id, act, on, cls) {
  const si = stockInfo(id);
  return '<span class="ingwrap"><button class="chipbtn ing ' + si.cls + (cls ? ' ' + cls : '') + (on ? ' on' : '') + '" data-act="' + act + '" data-v="' + id + '">' +
    '<span class="inm">' + ING[id].n + (si.badge ? ' <i class="mbadge">' + si.badge + '</i>' : '') + '</span><span class="stk ' + (si.ok ? 'have' : 'need') + '">' + si.text + '</span></button>' +
    (si.ok ? '' : '<button class="chipbtn sm cart" data-act="rc-need" data-v="' + id + '" aria-label="Add ' + esc(ING[id].n) + ' to the shopping list" title="Add to shopping list">🛒</button>') + '</span>';
}
function chipRow(ids, act, isOn, cls) {
  return '<div class="slots">' + ids.map((id) => ingChip(id, act, isOn(id), cls)).join('') + '</div>';
}
/* can the player apply this technique right now? */
export function techState(k) {
  const T = TECH[k];
  if (S.skill < T.skill) return { ok: false, why: 'Skill ' + T.skill };
  if (T.need && !S.upgrades[T.need]) return { ok: false, why: 'Needs ' + (T.need === 'freezer' ? 'Freezer Unit' : 'Shop Decor') };
  return { ok: true, why: S.cash < T.cost ? 'Costs ' + money0(T.cost) : 'Can use' };
}
/* a collapsible step; its ingredients are shown in the shop's sections (Nuts, Fruit, ...) */
function step(n, title, note, body) {
  const shut = !!RC.closed[n];
  return '<div class="sect" data-act="rc-toggle" data-v="' + n + '"><span>' + n + ' · ' + title + ' <i>' + note + '</i></span><b>' + (shut ? '▸' : '▾') + '</b></div>' + (shut ? '' : body);
}
function grouped(ids, act, isOn, cls) {
  let h = '';
  for (const [g, list] of GROUPS) {
    const here = list.filter((id) => ids.includes(id));
    if (here.length) h += '<div class="subl">' + g + '</div>' + chipRow(here, act, isOn, cls);
  }
  return h;
}
/* the chosen formula's base ingredients, each with its pantry status (what you can combine right now, and what to buy) */
function baseNeeds(F) {
  return '<div class="subl">Base ingredients (per unit)</div><div class="slots">' + Object.keys(F.ings).map((id) => {
    const si = stockInfo(id, F.ings[id]);
    return '<span class="ingwrap"><span class="chipbtn ing static ' + si.cls + '"><span class="inm">' + ING[id].n + ' ' + fmtAmt(id, F.ings[id]) + (si.badge ? ' <i class="mbadge">Match</i>' : '') + '</span><span class="stk ' + (si.ok ? 'have' : 'need') + '">' + si.text + '</span></span>' +
      (si.ok ? '' : '<button class="chipbtn sm cart" data-act="rc-need" data-v="' + id + '" aria-label="Add ' + esc(ING[id].n) + ' to the shopping list" title="Add to shopping list">🛒</button>') + '</span>';
  }).join('') + '</div>';
}
/* the player's toolkit: which techniques can be applied after the sweet is created */
function techKit() {
  return '<div class="subl">Techniques you can apply</div><div class="slots">' + TECH_IDS.map((k) => {
    const st = techState(k);
    return '<span class="chipbtn ing static ' + (st.ok ? 'tech-eligible' : 'tech-locked') + '"><span class="inm">' + TECH[k].n + (st.ok ? ' <i class="mbadge">Can use</i>' : '') + '</span><span class="stk ' + (st.ok ? 'have' : 'need') + '">' + st.why + '</span></span>';
  }).join('') + '</div>';
}
export function renderCreator() {
  const prevScroll = document.querySelector('#modalCard .cr-scroll');
  const keepTop = prevScroll ? prevScroll.scrollTop : 0;
  const old = RC.id ? S.recipes.find((x) => x.id === RC.id) : null;
  const preview = RC.formula ? calcRecipe(RC.formula, RC.flavors, RC.coat, old ? old.techniques : [], undefined, RC.filling) : null;
  const F = RC.formula ? FORMULAS[RC.formula] : null;
  let steps = '';
  steps += step(1, 'Formula', RC.formula ? F.n : 'required',
    FORMULA_GROUPS.map((g) => '<div class="subl">' + g + '</div><div class="slots">' +
      FORMULA_IDS.filter((id) => FORMULAS[id].grp === g).map((id) => {
        const need = Object.keys(FORMULAS[id].ings).filter((k) => !stockInfo(k, FORMULAS[id].ings[k]).ok).length;
        return '<button class="chipbtn ing ' + (need ? 'ing-missing' : 'ing-eligible') + (RC.formula === id ? ' on' : '') + '" data-act="rc-formula" data-v="' + id + '">' +
          '<span class="inm">' + FORMULAS[id].n + (need ? '' : ' <i class="mbadge">Ready</i>') + '</span><span class="stk ' + (need ? 'need' : 'have') + '">' + (need ? need + ' to buy' : 'All in pantry') + '</span></button>';
      }).join('') + '</div>').join('') +
    (F ? '<p class="tiny">' + F.d + ' · ' + F.tier + '★ start</p>' + baseNeeds(F) : '<p class="tiny legend">Green = in your pantry. Dashed = buy in the Market (🛒 adds it to your list).</p>'));
  steps += step(2, 'Add-ins', RC.flavors.length + '/' + MAX_ADDINS, grouped(FLAV_IDS, 'rc-flav', (id) => RC.flavors.includes(id)));
  steps += step(3, 'Filling', RC.filling ? ING[RC.filling].n : 'optional', chipRow(FILL_IDS, 'rc-fill', (id) => RC.filling === id));
  steps += step(4, 'Finish', RC.coat ? ING[RC.coat].n : 'optional', chipRow(COAT_IDS, 'rc-coat', (id) => RC.coat === id, 'gold'));
  steps += step(5, 'Name', 'optional', '<input type="text" id="rcName" maxlength="26" placeholder="' + esc(preview ? preview.name : 'auto-generated') + '" value="' + esc(RC.name) + '">');
  let side = '';
  if (preview) {
    const per = recipeIngs(preview);
    side += '<div class="item"><img class="ic" src="' + iconURL(preview, 44) + '" alt="">' +
      '<div class="bd"><div class="nm">' + esc(RC.name || preview.name) + ' <span class="pill y">' + preview.tier + '★</span></div>' +
      '<div class="mt">' + preview.tags.map((t) => '<span class="pill">' + t + '</span>').join(' ') + '</div>' +
      '<div class="mt">cost ' + money(preview.cost) + ' each · bakes ' + preview.prepTime + ' min/tray (' + (preview.stove ? 'stove' : trayCap(preview) + ' per tray') + ') · shelf ' + preview.shelfLife + 'd · appeal ' + preview.appeal + '</div>' +
      '<div class="mt">base value ' + money(preview.bv) + ' · profit ' + money(preview.bv - preview.cost) + ' each</div></div></div>';
    side += '<table class="ingtbl"><tr><th>Ingredient</th><th>per unit</th><th>×' + CFG.batch + ' batch</th><th>in stock</th></tr>';
    for (const id of Object.keys(per).sort((x, y) => per[y] - per[x])) {
      const need = per[id] * CFG.batch, have = ingQty(id);
      side += '<tr' + (have < need ? ' class="short"' : '') + '><td>' + ING[id].n + '</td><td>' + fmtAmt(id, per[id]) + '</td><td>' + fmtAmt(id, need) + '</td><td>' + fmtAmt(id, have) + '</td></tr>';
    }
    side += '</table>';
  } else side += '<div class="empty">Pick a formula to see the cost and the ingredient list.</div>';
  side += techKit();
  openModal(
    '<div class="cr-head"><h2>' + (old ? 'Edit Recipe' : 'Recipe Creator Lab') + '</h2><button class="btn sm" data-act="close-modal">✕</button></div>' +
    '<div class="cr-scroll"><div class="cr-wrap"><div class="cr-steps">' + steps + '</div><div class="cr-side">' + side + '</div></div></div>' +
    '<div class="cr-actions"><button class="btn gold" style="flex:2" data-act="rc-create"' + (RC.formula ? '' : ' disabled') + '>' + (old ? 'Save Changes' : 'Create Sweet') + '</button>' +
    (preview ? '<button class="btn blue" data-act="list-preview">🛒 Add missing</button>' : '') +
    '<button class="btn" data-act="close-modal">Cancel</button></div>', true);
  const sc = document.querySelector('#modalCard .cr-scroll');
  if (sc) sc.scrollTop = keepTop;
}

/* the Craft pop-up: how many, how that splits into oven trays, cost, what is missing, then Craft / Rush */
export function showCraftModal(rid) {
  const r = S.recipes.find((x) => x.id === rid);
  if (!r) return;
  const cap = trayCap(r), max = maxCraft(r);
  const qty = Math.max(1, Math.min(max, CFG.batch));
  CFG.batch = qty;
  const per = recipeIngs(r), trays = planTrays(r, qty), total = r.cost * qty;
  const lack = Object.keys(per).filter((id) => ingQty(id) < per[id] * qty);
  const tray = Math.round(bakeTotal(r, false)), trayRush = Math.round(bakeTotal(r, true));
  const lateN = tooLate(r, qty, false), lateR = tooLate(r, qty, true);
  const doneN = clockStr(finishOf(r, qty, false)), doneR = clockStr(finishOf(r, qty, true));
  const chips = new Map([[1, '1']]);
  chips.set(cap, cap + (r.stove ? '' : ' · 1 tray'));
  for (let k = 2; k <= 3; k++) if (cap * k <= max) chips.set(cap * k, cap * k + ' · ' + k + ' trays');
  for (const o of activeCalls()) if (o.rid === r.id && o.qty <= max) chips.set(o.qty, o.qty + ' · order');
  const ahead = jobSlots() === 1 ? S.queue.reduce((a, j) => a + Math.max(0, j.total - j.prog), 0) : 0;
  let h = '<div class="craftbox"><div class="item" style="margin-bottom:8px"><img class="ic" src="' + iconURL(r, 44) + '" alt="">' +
    '<div class="bd"><div class="nm">' + esc(r.name) + ' <span class="pill y">' + r.tier + '★</span></div>' +
    '<div class="mt">' + esc(FORMULAS[r.formula].n) + ' · ' + money(r.cost) + ' each · sells about ' + money(r.bv) + '</div></div></div>';
  h += '<label class="lb">How many</label><div class="qtyrow"><button class="btn" data-act="craft-qty" data-d="-1" data-r="' + rid + '" aria-label="One less">−</button>' +
    '<div class="qtyval">' + qty + '</div><button class="btn" data-act="craft-qty" data-d="1" data-r="' + rid + '" aria-label="One more">+</button></div>';
  h += '<div class="batchrow">' + [...chips.entries()].filter(([n]) => n <= max).sort((x, y) => x[0] - y[0]).map(([n, label]) =>
    '<button class="chipbtn' + (qty === n ? ' on' : '') + '" data-act="craft-batch" data-v="' + n + '" data-r="' + rid + '">' + label + '</button>').join('') + '</div>';
  h += '<p class="tiny" style="margin-top:6px">' + (r.stove
    ? '🍬 Made on the stove: one batch, up to ' + cap + ' at a time.'
    : '🔥 Your oven holds <b>' + cap + '</b> ' + (r.size > 1 ? (r.size >= 4 ? 'of these (a whole cake takes a full tray)' : 'of these (' + r.size + ' slots each)') : 'of these') + ' per tray → <b>' + trays.length + '</b> tray' + (trays.length === 1 ? '' : 's') + (trays.length > 1 ? ' (' + trays.join(' + ') + ')' : '') + '.') + '</p>';
  h += '<div class="statgrid" style="margin-top:8px"><div class="stat"><div class="k">Materials</div><div class="v">' + money(total) + '</div></div>' +
    '<div class="stat"><div class="k">Bake time</div><div class="v">' + tray + ' min' + (trays.length > 1 ? ' / tray' : '') + '</div></div></div>';
  h += '<p class="tiny" style="margin-top:6px;' + (lateN ? 'color:var(--red);font-weight:800' : '') + '">⏰ ' + (lateN ? 'Too late today: ' + (trays.length > 1 ? 'the last tray' : 'it') + ' would be done at ' + doneN + (lateR ? '' : ' (rush: ' + doneR + ')') : 'Done at about ' + doneN) + ' · the kitchen closes at ' + clockStr(CLOSE_MIN) + '</p>';
  if (ahead > 0.5) h += '<p class="tiny">⌛ ' + S.queue.length + ' tray' + (S.queue.length === 1 ? '' : 's') + ' ahead: this starts in about ' + Math.ceil(ahead) + ' min. You can reorder the queue afterwards.</p>';
  h += '<table class="ingtbl"><tr><th>Ingredient</th><th>needs</th><th>have</th></tr>' +
    Object.keys(per).sort((a, b) => per[b] - per[a]).map((id) => {
      const need = per[id] * qty, have = ingQty(id);
      return '<tr' + (have < need ? ' class="short"' : '') + '><td>' + ING[id].n + '</td><td>' + fmtAmt(id, need) + '</td><td>' + fmtAmt(id, have) + '</td></tr>';
    }).join('') + '</table>';
  const ok = !lack.length && !lateN, okRush = !lack.length && !lateR;
  h += '<div class="craftbtns">' +
    '<button class="btn gold" data-act="craft" data-v="' + rid + '"' + (ok ? '' : ' disabled') + '>🍳 Bake ×' + qty + ' · ' + money(total) + '</button>' +
    '<button class="btn red" data-act="craft-rush" data-v="' + rid + '"' + (okRush ? '' : ' disabled') + '>⚡ Rush</button>' +
    (lack.length ? '<button class="btn blue" data-act="craft-list" data-v="' + rid + '">🛒 Add ' + lack.length + ' missing to list</button>' : '') +
    (miniGamesOn() ? '<button class="btn" data-act="craft-quick" data-v="' + rid + '"' + (ok ? '' : ' disabled') + '>⏩ Quick Craft (skip mini-game)</button>' : '') +
    '<button class="btn" data-act="cook-toggle" data-v="' + rid + '" aria-pressed="' + miniGamesOn() + '">🎮 Mini-games: ' + (miniGamesOn() ? 'ON' : 'OFF') + '</button>' +
    (miniGamesOn() ? '<button class="btn" data-act="cook-toggle3d" data-v="' + rid + '" aria-pressed="' + miniGames3D() + '">🧊 3D view: ' + (miniGames3D() ? 'ON' : 'OFF') + '</button>' : '') +
    '<button class="btn" data-act="close-modal">Close</button></div></div>';
  openModal('<h2>Craft</h2>' + h);
}

export function showTechniquePicker(rid) {
  const r = S.recipes.find((x) => x.id === rid);
  if (!r) return;
  let h = '<h2>Techniques · ' + esc(r.name) + '</h2><p class="tiny">Skill level ' + S.skill + ' · max 3 techniques per recipe</p>';
  for (const k of TECH_IDS) {
    const T = TECH[k];
    const on = r.techniques.includes(k);
    const locked = S.skill < T.skill;
    const need = T.need && !S.upgrades[T.need];
    const needName = T.need === 'freezer' ? 'Freezer Unit' : 'Shop Decor';
    h += '<div class="card ' + (!locked && !need ? 'tech-eligible' : 'tech-locked') + '"><div class="row between"><div><b>' + T.n + (!locked && !need ? ' <i class="mbadge">Can use</i>' : '') + '</b><div class="mt">' + T.d + '</div>' +
      '<div class="mt">+tier ' + T.tier + ' · shelf ×' + T.shelf + ' · time ×' + T.time + ' · risk ' + Math.round(T.risk * 100) + '%' +
      (T.need ? ' · needs ' + needName : '') + '</div></div>' +
      (locked ? '<span class="pill r">skill ' + T.skill + '</span>'
        : need ? '<span class="pill r">need upgrade</span>'
        : '<button class="btn sm ' + (on ? 'red' : 'green') + '" data-act="toggle-tech" data-v="' + k + '" data-r="' + rid + '">' + (on ? 'Remove' : 'Apply ' + money0(T.cost)) + '</button>') +
      '</div></div>';
  }
  h += '<button class="btn wide" data-act="close-modal">Done</button>';
  openModal(h);
}

export function showSlotPicker(slot) {
  const used = S.caseSlots.filter((x) => x && x !== S.caseSlots[slot]);
  let h = '<h2>Display Slot ' + (slot + 1) + '</h2><div class="slots">';
  for (const r of S.recipes) {
    if (used.includes(r.id)) continue;
    const st = S.stock[r.id];
    h += '<button class="chipbtn' + (S.caseSlots[slot] === r.id ? ' on' : '') + '" data-act="assign-slot" data-v="' + r.id + '" data-s="' + slot + '">' +
      (st && st.qty ? '' : '⚠ ') + esc(r.name.slice(0, 16)) + ' (' + r.tier + '★)</button>';
  }
  h += '</div><div class="sep"></div><div class="row"><button class="btn wide" data-act="assign-slot" data-v="" data-s="' + slot + '">Clear slot</button>' +
    '<button class="btn" data-act="close-modal">Close</button></div>';
  openModal(h);
}
