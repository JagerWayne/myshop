/* Sweet Tycoon — the Kitchen panel: batch size, craft queue and the recipe list. */
import { TECH } from '../data/techniques.js';
import { S, CFG } from '../state.js';
import { clamp, esc, money } from '../utils.js';
import { haveIngredients, jobSlots } from '../sim/crafting.js';
import { iconURL } from './icons.js';

export function panelKitchen() {
  let h = '';
  h += '<div class="card"><h3>Batch size <span class="pill y">' + CFG.batch + ' units</span></h3><div class="row">' +
    [1, 3, 5, 10, 12].map((n) => '<button class="chipbtn' + (CFG.batch === n ? ' on' : '') + '" data-act="batch" data-v="' + n + '">' + n + '</button>').join('') +
    '</div><p>Queue slots: ' + jobSlots() + ' · assist baker levels: ' + S.staff.baker + '</p></div>';

  h += '<div class="card"><h3>Craft Queue</h3>';
  if (!S.queue.length) h += '<div class="empty">Queue empty. Tap CRAFT below to start a batch.</div>';
  for (const j of S.queue) {
    const r = S.recipes.find((x) => x.id === j.rid);
    const p = clamp(j.prog / j.total, 0, 1);
    h += '<div style="margin-bottom:9px"><div class="row between"><b style="font-size:12px">' + esc(r ? r.name : '?') + ' ×' + j.qty + '</b>' +
      '<span class="pill ' + (j.rush ? 'r' : 'b') + '">' + (j.rush ? 'RUSH' : 'normal') + ' ' + Math.round(p * 100) + '%</span></div>' +
      '<div class="bar ' + (j.rush ? 'r' : '') + '"><i style="width:' + (p * 100) + '%"></i></div></div>';
  }
  h += '</div>';

  h += '<div class="h2">Recipes (' + S.recipes.length + ')</div>';
  for (const r of S.recipes) {
    const st = S.stock[r.id] || { qty: 0, fresh: 100 };
    const tech = r.techniques.map((t) => '<span class="pill v">' + TECH[t].n + '</span>').join(' ');
    const have = haveIngredients(r, CFG.batch);
    h += '<div class="item"><img class="ic" src="' + iconURL(r, 44) + '" alt="">' +
      '<div class="bd"><div class="nm">' + esc(r.name) + ' <span class="pill y">' + r.tier + '★</span>' +
      (st.qty ? '<span class="pill g">stock ' + st.qty + '</span>' : '') +
      (S.pantry && S.pantry[r.id] ? '<span class="pill b">pantry ' + S.pantry[r.id] + '</span>' : '') + '</div>' +
      '<div class="mt">' + r.tags.map((t) => '<span class="pill">' + t + '</span>').join(' ') + '</div>' +
      '<div class="mt">cost ' + money(r.cost * CFG.batch) + ' · ' + r.prepTime + 'min · shelf ' + r.shelfLife + 'd · appeal ' + r.appeal + '</div>' +
      (tech ? '<div class="mt">' + tech + '</div>' : '') +
      '<div class="row" style="margin-top:6px">' +
      '<button class="btn sm ' + (have ? 'green' : '') + '" data-act="craft" data-v="' + r.id + '"' + (have ? '' : ' disabled') + '>Craft ×' + CFG.batch + '</button>' +
      '<button class="btn sm red" data-act="craft-rush" data-v="' + r.id + '"' + (have ? '' : ' disabled') + '>Rush</button>' +
      '<button class="btn sm" data-act="tech" data-v="' + r.id + '">Techniques</button></div>' +
      '</div></div>';
  }
  h += '<button class="btn wide gold" data-act="new-recipe">+ Create New Sweet</button>';
  return h;
}
