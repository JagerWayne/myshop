/* Sweet Tycoon — the Kitchen panel: batch size, craft queue and the recipe manager (search, filter, sort, edit, duplicate, delete). */
import { TECH, TECH_IDS as TECH_ORDER } from '../data/techniques.js';
import { ING, fmtAmt } from '../data/ingredients.js';
import { FORMULAS } from '../data/formulas.js';
import { S, CFG, ingQty } from '../state.js';
import { recipeIngs, trayCap } from '../recipes.js';
import { clamp, esc, money } from '../utils.js';
import { haveIngredients, jobSlots } from '../sim/crafting.js';
import { queueRowsHTML } from './queue.js';
import { iconURL } from './icons.js';
import { techState } from './modals.js';
import { countText, emptyStateHTML, matcher, searchBarHTML, syncBar } from './search.js';

export function panelKitchen() {
  let side = '';
  side += '<div class="card" id="queueCard"><h3>Craft Queue <span class="pill b">' + (jobSlots() === 1 ? '1 oven' : jobSlots() + ' ovens') + '</span></h3><div id="queueBox2">' + queueRowsHTML() + '</div></div>';

  side += '<div class="card kfbar">' +
    '<div class="slots">' + [['all', 'Any type']].concat(cats().map((c) => [c, c])).map(([k, n]) =>
      '<button class="chipbtn sm gold' + (KF.cat === k ? ' on' : '') + '" data-act="kf-cat" data-v="' + k + '">' + n + '</button>').join('') + '</div>' +
    '<div class="slots"><span class="tiny" style="align-self:center">Sort</span>' + [['tier', 'Stars'], ['profit', 'Profit'], ['name', 'Name'], ['new', 'Newest']].map(([k, n]) =>
      '<button class="chipbtn sm' + (KF.sort === k ? ' on' : '') + '" data-act="kf-sort" data-v="' + k + '">' + n + '</button>').join('') + '</div></div>';
  side += '<button class="btn wide gold" data-act="new-recipe">+ Create New Sweet</button>' +
    '<button class="btn wide" style="margin-top:6px" data-act="list-open">🛒 Shopping list (' + (S.shopList || []).length + ')</button>';

  return kitchenBarHTML() + '<div class="fl-wrap"><aside class="fl-side">' + side + '</aside><main class="fl-main">' +
    '<div class="h2">Recipes (' + S.recipes.length + ')</div><div class="cards" id="recipeList">' + recipeListHTML() + '</div></main></div>';
}

/* KF.q = text query, KF.show = one-tap scope ('all' | 'craft' | 'stock' | 'margin'); both combine with the type filter */
export const KF = { q: '', show: 'all', cat: 'all', sort: 'tier', open: {} };
const KF_CHIPS = [['all', 'All'], ['craft', 'Craftable Now'], ['stock', 'In Stock'], ['margin', 'High Margin']];
function cats() { return [...new Set(S.recipes.map((r) => r.category))].sort(); }
/* everything a recipe can be found by: its name, kind, formula, notes, techniques, flavour tags and every ingredient it uses */
function recipeHay(r) {
  const F = FORMULAS[r.formula] || {};
  const ings = Object.keys(recipeIngs(r)).map((id) => ING[id].n + ' ' + (ING[id].tag || []).join(' ')).join(' ');
  const tech = (r.techniques || []).map((t) => (TECH[t] ? TECH[t].n + ' ' + TECH[t].d : '')).join(' ');
  return [r.name, r.noun, r.category, F.n, F.d, F.grp, (r.tags || []).join(' '), tech, ings, r.tier + ' star'].join(' ');
}
/* "High Margin" = the best third of the recipe book by profit share of the sale value */
function marginCut() {
  const ratios = S.recipes.map((r) => (r.bv > 0 ? (r.bv - r.cost) / r.bv : 0)).sort((a, b) => b - a);
  return ratios.length ? ratios[Math.ceil(ratios.length / 3) - 1] : 0;
}
function filteredRecipes() {
  const m = matcher(KF.q), cut = KF.show === 'margin' ? marginCut() : 0;
  return S.recipes.filter((r) => {
    if (m && !m(recipeHay(r))) return false;
    if (KF.cat !== 'all' && r.category !== KF.cat) return false;
    if (KF.show === 'craft' && !haveIngredients(r, 1)) return false;
    if (KF.show === 'stock' && !((S.stock[r.id] && S.stock[r.id].qty) || (S.pantry && S.pantry[r.id]))) return false;
    if (KF.show === 'margin' && !(r.bv > 0 && (r.bv - r.cost) / r.bv >= cut)) return false;
    return true;
  });
}
function kfBar(n) {
  return { id: 'kfSearch', value: KF.q, placeholder: 'Search name, ingredient, technique…', label: 'Search recipes', clearAct: 'kf-clear',
    chipAct: 'kf-show', chips: KF_CHIPS, current: KF.show, countId: 'kfCount', count: countText(n, S.recipes.length, 'recipes') };
}
function kitchenBarHTML() { return searchBarHTML(kfBar(filteredRecipes().length)); }
/* typing / chips / clear: refresh only the results, counter, clear button and chip states — the input is never re-created */
export function syncKitchenSearch() {
  const list = document.getElementById('recipeList');
  if (!list) return;
  list.innerHTML = recipeListHTML();
  syncBar(kfBar(filteredRecipes().length));
}
export function resetKitchenFilters() { KF.q = ''; KF.show = 'all'; KF.cat = 'all'; }
const SORTS = {
  tier: (a, b) => b.tier - a.tier || a.name.localeCompare(b.name),
  profit: (a, b) => (b.bv - b.cost) - (a.bv - a.cost),
  name: (a, b) => a.name.localeCompare(b.name),
  new: (a, b) => (b.created || 0) - (a.created || 0),
};
export function recipeListHTML() {
  const list = filteredRecipes().sort(SORTS[KF.sort] || SORTS.tier);
  if (!list.length) return emptyStateHTML('recipes', KF.q, 'kf-reset');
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
            const have = ingQty(id), ok = have >= g;
            return '<span class="ingwrap"><span class="ingtag ' + (ok ? 'ing-eligible' : 'ing-missing short') + '">' + ING[id].n + ' ' + fmtAmt(id, g) +
              '<span class="stk ' + (ok ? 'have' : 'need') + '">' + (ok ? 'In Pantry (' + fmtAmt(id, have) + ')' : (have > 0 ? 'Low (' + fmtAmt(id, have) + ') · ' : '') + 'Need in Market') + '</span></span>' +
              (ok ? '' : '<button class="chipbtn sm cart" data-act="list-add" data-v="' + id + '" aria-label="Add ' + esc(ING[id].n) + ' to the shopping list" title="Add to shopping list">🛒</button>') + '</span>';
          }).join('') + '</div>' + (tech ? '<div class="mt">' + tech + '</div>' : '') +
          '<div class="mt techkit">' + TECH_ORDER.filter((k) => !r.techniques.includes(k) && techState(k).ok).map((k) => '<span class="pill tech-eligible">' + TECH[k].n + '</span>').join(' ') + '</div>'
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
