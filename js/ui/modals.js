/* Sweet Tycoon — modals: day summary, recipe creator, technique picker, slot picker. */
import { PHASE_HOME, SHOP_RENT } from '../config.js';
import { BASE_IDS, COAT_IDS, FLAV_IDS, ING } from '../data/ingredients.js';
import { TECH, TECH_IDS } from '../data/techniques.js';
import { S } from '../state.js';
import { esc, money, money0 } from '../utils.js';
import { openModal } from '../dom.js';
import { calcRecipe } from '../recipes.js';
import { iconURL } from './icons.js';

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

export const RC = { base: null, flavors: [], coat: null, name: '' };
export function showRecipeCreator() {
  RC.base = null; RC.flavors = []; RC.coat = null; RC.name = '';
  renderCreator();
}
export function renderCreator() {
  const preview = RC.base ? calcRecipe(RC.base, RC.flavors, RC.coat || 'powder', []) : null;
  let h = '<h2>Recipe Creator Lab</h2>';
  h += '<label class="lb">1 · Base (required)</label><div class="slots">';
  for (const id of BASE_IDS) h += '<button class="chipbtn' + (RC.base === id ? ' on' : '') + '" data-act="rc-base" data-v="' + id + '">' + ING[id].n + '</button>';
  h += '</div>';
  h += '<label class="lb">2 · Flavour / mix-in (up to 2)</label><div class="slots">';
  for (const id of FLAV_IDS) h += '<button class="chipbtn' + (RC.flavors.includes(id) ? ' on' : '') + '" data-act="rc-flav" data-v="' + id + '">' + ING[id].n + '</button>';
  h += '</div>';
  h += '<label class="lb">3 · Finish / coating (1)</label><div class="slots">';
  for (const id of COAT_IDS) h += '<button class="chipbtn gold' + (RC.coat === id ? ' on' : '') + '" data-act="rc-coat" data-v="' + id + '">' + ING[id].n + '</button>';
  h += '</div>';
  h += '<label class="lb">4 · Name (optional)</label><input type="text" id="rcName" maxlength="26" placeholder="' + (preview ? preview.name : 'auto-generated') + '" value="' + esc(RC.name) + '">';
  if (preview) {
    h += '<div class="sep"></div><div class="item"><img class="ic" src="' + iconURL(preview, 44) + '" alt="">' +
      '<div class="bd"><div class="nm">' + esc(RC.name || preview.name) + '</div>' +
      '<div class="mt">' + preview.tags.map((t) => '<span class="pill">' + t + '</span>').join(' ') + '</div>' +
      '<div class="mt">cost ' + money(preview.cost) + ' · prep ' + preview.prepTime + 'min · shelf ' + preview.shelfLife + 'd · appeal ' + preview.appeal + '</div>' +
      '<div class="mt">base value ' + money(preview.bv) + '</div></div></div>';
  }
  h += '<div class="sep"></div><div class="row"><button class="btn wide gold" style="flex:1" data-act="rc-create"' + (RC.base ? '' : ' disabled') + '>Create Sweet</button>' +
    '<button class="btn" data-act="close-modal">Cancel</button></div>';
  openModal(h);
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
    h += '<div class="card"><div class="row between"><div><b>' + T.n + '</b><div class="mt">' + T.d + '</div>' +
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
