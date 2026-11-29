/* Sweet Tycoon — the Kitchen panel: batch size, craft queue and the recipe manager (search, filter, sort, edit, duplicate, delete). */
import { TECH } from '../data/techniques.js';
import { ING, fmtAmt } from '../data/ingredients.js';
import { FORMULAS } from '../data/formulas.js';
import { S, CFG, ingQty } from '../state.js';
import { recipeIngs, trayCap } from '../recipes.js';
import { clamp, esc, money } from '../utils.js';
import { haveIngredients, jobSlots } from '../sim/crafting.js';
import { queueRowsHTML } from './queue.js';
import { iconURL } from './icons.js';

export function panelKitchen() {
  let side = '';
  side += '<div class="card" id="queueCard"><h3>Craft Queue <span class="pill b">' + (jobSlots() === 1 ? '1 oven' : jobSlots() + ' ovens') + '</span></h3><div id="queueBox2">' + queueRowsHTML() + '</div></div>';

  side += '<div class="card kfbar"><input type="text" id="kfSearch" maxlength="26" placeholder="Search recipes or ingredients" value="' + esc(KF.q) + '">' +
    '<div class="slots">' + [['all', 'All'], ['craft', 'Can craft'], ['stock', 'In stock']].map(([k, n]) =>
      '<button class="chipbtn sm' + (KF.show === k ? ' on' : '') + '" data-act="kf-show" data-v="' + k + '">' + n + '</button>').join('') + '</div>' +
    '<div class="slots">' + [['all', 'Any type']].concat(cats().map((c) => [c, c])).map(([k, n]) =>
      '<button class="chipbtn sm gold' + (KF.cat === k ? ' on' : '') + '" data-act="kf-cat" data-v="' + k + '">' + n + '</button>').join('') + '</div>' +
    '<div class="slots"><span class="tiny" style="align-self:center">Sort</span>' + [['tier', 'Stars'], ['profit', 'Profit'], ['name', 'Name'], ['new', 'Newest']].map(([k, n]) =>
      '<button class="chipbtn sm' + (KF.sort === k ? ' on' : '') + '" data-act="kf-sort" data-v="' + k + '">' + n + '</button>').join('') + '</div></div>';
  side += '<button class="btn wide gold" data-act="new-recipe">+ Create New Sweet</button>' +
    '<button class="btn wide" style="margin-top:6px" data-act="list-open">🛒 Shopping list (' + (S.shopList || []).length + ')</button>';

  return '<div class="fl-wrap"><aside class="fl-side">' + side + '</aside><main class="fl-main">' +
    '<div class="h2">Recipes (' + S.recipes.length + ')</div><div class="cards" id="recipeList">' + recipeListHTML() + '</div></main></div>';
}

export const KF = { q: '', show: 'all', cat: 'all', sort: 'tier', open: {} };
function cats() { return [...new Set(S.recipes.map((r) => r.category))].sort(); }
function matches(r) {
  const q = KF.q.trim().toLowerCase();
  if (q) {
    const hay = [r.name, r.noun, r.category].concat(Object.keys(recipeIngs(r)).map((id) => ING[id].n)).join(' ').toLowerCase();
    if (!q.split(/\s+/).every((w) => hay.includes(w))) return false;
  }
  if (KF.cat !== 'all' && r.category !== KF.cat) return false;
  if (KF.show === 'craft' && !haveIngredients(r, 1)) return false;
  if (KF.show === 'stock' && !((S.stock[r.id] && S.stock[r.id].qty) || (S.pantry && S.pantry[r.id]))) return false;
  return true;
}
const SORTS = {
  tier: (a, b) => b.tier - a.tier || a.name.localeCompare(b.name),
  profit: (a, b) => (b.bv - b.cost) - (a.bv - a.cost),
  name: (a, b) => a.name.localeCompare(b.name),
  new: (a, b) => (b.created || 0) - (a.created || 0),
};
export function recipeListHTML() {
  const list = S.recipes.filter(matches).sort(SORTS[KF.sort] || SORTS.tier);
  if (!list.length) return '<div class="empty">No recipes match. Clear the search or filters.</div>';
  let h = '';
  for (const r of list) {
    const st = S.stock[r.id] || { qty: 0, fresh: 100 };
    const tech = r.techniques.map((t) => '<span class="pill v">' + TECH[t].n + '</span>').join(' ');
    const have = haveIngredients(r, 1);
    const open = !!KF.open[r.id];
    h += '<div class="item"><img class="ic" src="' + iconURL(r, 44) + '" alt="">' +
      '<div class="bd"><div class="nm">' + esc(r.name) + ' <span class="pill y">' + r.tier + '★</span>' +
      (st.qty ? '<span class="pill g">stock ' + st.qty + '</span>' : '') + (have ? '' : '<span class="pill r">missing items</span>') +
      (S.pantry && S.pantry[r.id] ? '<span class="pill b">pantry ' + S.pantry[r.id] + '</span>' : '') + '</div>' +
      '<div class="mt">' + esc(FORMULAS[r.formula].n) + ' · ' + r.category + ' · ' + money(r.cost) + ' each · ' + r.prepTime + ' min' + (r.stove ? '' : ' per tray of ' + trayCap(r)) + ' · profit ' + money(r.bv - r.cost) + '/ea</div>' +
      (open
        ? '<div class="mt">' + r.tags.map((t) => '<span class="pill">' + t + '</span>').join(' ') + '</div>' +
          '<div class="mt">shelf ' + r.shelfLife + 'd · appeal ' + r.appeal + '</div>' +
          '<div class="mt ingline">' + Object.entries(recipeIngs(r)).map(([id, g]) => {
            const short = ingQty(id) < g;
            return '<span class="' + (short ? 'short' : '') + '">' + ING[id].n + ' ' + fmtAmt(id, g) + '</span>';
          }).join(' · ') + '</div>' + (tech ? '<div class="mt">' + tech + '</div>' : '')
        : (tech ? '<div class="mt">' + tech + '</div>' : '')) +
      '<div class="actrow"><button class="btn gold craftbtn" data-act="craft-open" data-v="' + r.id + '">🍳 Craft</button>' +
      '<button class="btn" data-act="kf-open" data-v="' + r.id + '" aria-label="' + (open ? 'Fewer options' : 'More options') + '">' + (open ? 'Less ▲' : 'More ▼') + '</button></div>' +
      (open
        ? '<div class="actgrid">' +
          '<button class="btn sm" data-act="edit-recipe" data-v="' + r.id + '">✏️ Edit</button>' +
          '<button class="btn sm" data-act="dup-recipe" data-v="' + r.id + '">📄 Duplicate</button>' +
          '<button class="btn sm" data-act="tech" data-v="' + r.id + '">🧪 Techniques</button>' +
          '<button class="btn sm red" data-act="del-recipe" data-v="' + r.id + '">🗑 Delete</button></div>'
        : '') +
      '</div></div>';
  }
  return h;
}
