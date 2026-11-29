/* Sweet Tycoon — the Kitchen panel: batch size, craft queue and the recipe manager (search, filter, sort, edit, duplicate, delete). */
import { TECH } from '../data/techniques.js';
import { ING, fmtAmt } from '../data/ingredients.js';
import { FORMULAS } from '../data/formulas.js';
import { S, CFG, ingQty } from '../state.js';
import { recipeIngs } from '../recipes.js';
import { clamp, esc, money } from '../utils.js';
import { haveIngredients, jobSlots } from '../sim/crafting.js';
import { iconURL } from './icons.js';

export function panelKitchen() {
  let side = '';
  side += '<div class="card"><h3>Batch size <span class="pill y">' + CFG.batch + ' units</span></h3><div class="row">' +
    [1, 3, 5, 10, 12].map((n) => '<button class="chipbtn' + (CFG.batch === n ? ' on' : '') + '" data-act="batch" data-v="' + n + '">' + n + '</button>').join('') +
    '</div><p>Queue slots: ' + jobSlots() + ' · assist baker levels: ' + S.staff.baker + '</p></div>';

  side += '<div class="card"><h3>Craft Queue</h3>';
  if (!S.queue.length) side += '<div class="empty">Queue empty. Tap CRAFT on a recipe to start a batch.</div>';
  for (const j of S.queue) {
    const r = S.recipes.find((x) => x.id === j.rid);
    const p = clamp(j.prog / j.total, 0, 1);
    side += '<div style="margin-bottom:9px"><div class="row between"><b style="font-size:12px">' + esc(r ? r.name : '?') + ' ×' + j.qty + '</b>' +
      '<span class="pill ' + (j.rush ? 'r' : 'b') + '">' + (j.rush ? 'RUSH' : 'normal') + ' ' + Math.round(p * 100) + '%</span></div>' +
      '<div class="bar ' + (j.rush ? 'r' : '') + '"><i style="width:' + (p * 100) + '%"></i></div></div>';
  }
  side += '</div>';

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
  if (KF.show === 'craft' && !haveIngredients(r, CFG.batch)) return false;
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
    const have = haveIngredients(r, CFG.batch);
    const open = !!KF.open[r.id];
    h += '<div class="item"><img class="ic" src="' + iconURL(r, 44) + '" alt="">' +
      '<div class="bd"><div class="nm">' + esc(r.name) + ' <span class="pill y">' + r.tier + '★</span>' +
      (st.qty ? '<span class="pill g">stock ' + st.qty + '</span>' : '') +
      (S.pantry && S.pantry[r.id] ? '<span class="pill b">pantry ' + S.pantry[r.id] + '</span>' : '') + '</div>' +
      '<div class="mt">' + esc(FORMULAS[r.formula].n) + ' · ' + r.category + ' · cost ' + money(r.cost * CFG.batch) + ' · ' + r.prepTime + 'min · profit ' + money(r.bv - r.cost) + '/ea</div>' +
      (open
        ? '<div class="mt">' + r.tags.map((t) => '<span class="pill">' + t + '</span>').join(' ') + '</div>' +
          '<div class="mt">shelf ' + r.shelfLife + 'd · appeal ' + r.appeal + '</div>' +
          '<div class="mt ingline">' + Object.entries(recipeIngs(r)).map(([id, g]) => {
            const short = ingQty(id) < g * CFG.batch;
            return '<span class="' + (short ? 'short' : '') + '">' + ING[id].n + ' ' + fmtAmt(id, g) + '</span>';
          }).join(' · ') + '</div>' + (tech ? '<div class="mt">' + tech + '</div>' : '')
        : (tech ? '<div class="mt">' + tech + '</div>' : '')) +
      '<div class="row" style="margin-top:6px">' +
      '<button class="btn sm ' + (have ? 'green' : '') + '" data-act="craft" data-v="' + r.id + '"' + (have ? '' : ' disabled') + '>Craft ×' + CFG.batch + '</button>' +
      '<button class="btn sm red" data-act="craft-rush" data-v="' + r.id + '"' + (have ? '' : ' disabled') + '>Rush</button>' +
      (have ? '' : '<button class="btn sm blue" data-act="list-recipe" data-v="' + r.id + '">🛒 Add missing</button>') +
      '<button class="btn sm" data-act="kf-open" data-v="' + r.id + '">' + (open ? 'Less ▲' : 'More ▼') + '</button></div>' +
      (open
        ? '<div class="row" style="margin-top:6px">' +
          '<button class="btn sm" data-act="edit-recipe" data-v="' + r.id + '">Edit</button>' +
          '<button class="btn sm" data-act="dup-recipe" data-v="' + r.id + '">Duplicate</button>' +
          '<button class="btn sm" data-act="tech" data-v="' + r.id + '">Techniques</button>' +
          '<button class="btn sm red" data-act="del-recipe" data-v="' + r.id + '">Delete</button></div>'
        : '') +
      '</div></div>';
  }
  return h;
}
