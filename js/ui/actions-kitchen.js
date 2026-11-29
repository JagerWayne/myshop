/* Sweet Tycoon — kitchen actions: crafting, techniques and the recipe creator. */
import { TECH } from '../data/techniques.js';
import { CFG, S } from '../state.js';
import { Audio } from '../audio.js';
import { closeModal, toast } from '../dom.js';
import { MAX_ADDINS, autoName, calcRecipe, refreshRecipe } from '../recipes.js';
import { queueCraft } from '../sim/crafting.js';
import { refresh, renderPanel } from './panels.js';
import { updateHUD } from './hud.js';
import { KF } from './panel-kitchen.js';
import { RC, renderCreator, showRecipeCreator, showTechniquePicker } from './modals.js';

function keepScroll() { renderPanel(document.getElementById('panel').scrollTop); updateHUD(); }

export const kitchenActions = {
  'craft': (el) => {
    const r = S.recipes.find((x) => x.id === el.getAttribute('data-v'));
    if (r) queueCraft(r, CFG.batch, false);
    refresh();
  },
  'craft-rush': (el) => {
    const r = S.recipes.find((x) => x.id === el.getAttribute('data-v'));
    if (r) queueCraft(r, CFG.batch, true);
    refresh();
  },
  'tech': (el) => { showTechniquePicker(el.getAttribute('data-v')); },
  'toggle-tech': (el) => {
    const v = el.getAttribute('data-v');
    const rid = el.getAttribute('data-r');
    const r = S.recipes.find((x) => x.id === rid);
    const T = TECH[v];
    if (!r) return;
    const i = r.techniques.indexOf(v);
    if (i >= 0) { r.techniques.splice(i, 1); refreshRecipe(r); }
    else {
      if (r.techniques.length >= 3) { toast('Max 3 techniques'); Audio.bad(); return; }
      if (S.skill < T.skill) { toast('Skill too low'); Audio.bad(); return; }
      if (T.need && !S.upgrades[T.need]) { toast('Missing upgrade'); Audio.bad(); return; }
      if (S.cash < T.cost) { toast('Not enough cash'); Audio.bad(); return; }
      S.cash -= T.cost; S.stats.cost += T.cost; S.stats.dayCost += T.cost;
      r.techniques.push(v); refreshRecipe(r);
    }
    showTechniquePicker(rid);
    refresh();
  },
  'new-recipe': () => { showRecipeCreator(); },
  'edit-recipe': (el) => { showRecipeCreator(el.getAttribute('data-v')); },
  'dup-recipe': (el) => {
    const r = S.recipes.find((x) => x.id === el.getAttribute('data-v'));
    if (!r) return;
    const c = calcRecipe(r.formula, r.flavors, r.coat, r.techniques, (r.name + ' 2').slice(0, 26), r.filling);
    S.recipes.push(c); S.prices[c.id] = S.prices[r.id] || 1;
    KF.open[c.id] = true;
    toast('Copied: ' + c.name);
    keepScroll();
  },
  'del-recipe': async (el) => {
    const rid = el.getAttribute('data-v');
    const r = S.recipes.find((x) => x.id === rid);
    if (!r) return;
    if (S.queue.some((j) => j.rid === rid)) { toast('Wait: it is in the craft queue'); Audio.bad(); return; }
    if (S.recipes.length <= 1) { toast('Keep at least one recipe'); Audio.bad(); return; }
    const left = ((S.stock[rid] && S.stock[rid].qty) || 0) + ((S.pantry && S.pantry[rid]) || 0);
    const ok = await window.nkConfirm('DELETE RECIPE?', r.name + ' is removed for good' + (left ? ' and its ' + left + ' unsold sweets are thrown away.' : '.'), 'DELETE');
    if (!ok) return;
    S.recipes = S.recipes.filter((x) => x.id !== rid);
    delete S.stock[rid]; delete S.prices[rid]; delete KF.open[rid];
    if (S.pantry) delete S.pantry[rid];
    S.caseSlots = S.caseSlots.map((x) => (x === rid ? null : x));
    toast('Deleted ' + r.name);
    keepScroll();
  },
  'kf-open': (el) => { const id = el.getAttribute('data-v'); KF.open[id] = !KF.open[id]; keepScroll(); },
  'kf-show': (el) => { KF.show = el.getAttribute('data-v'); keepScroll(); },
  'kf-cat': (el) => { KF.cat = el.getAttribute('data-v'); keepScroll(); },
  'kf-sort': (el) => { KF.sort = el.getAttribute('data-v'); keepScroll(); },
  'rc-toggle': (el) => { const n = el.getAttribute('data-v'); RC.closed[n] = !RC.closed[n]; renderCreator(); },
  'rc-formula': (el) => { RC.formula = el.getAttribute('data-v'); renderCreator(); },
  'rc-flav': (el) => {
    const v = el.getAttribute('data-v');
    const i = RC.flavors.indexOf(v);
    if (i >= 0) RC.flavors.splice(i, 1);
    else { if (RC.flavors.length >= MAX_ADDINS) { toast('Max ' + MAX_ADDINS + ' add-ins'); Audio.bad(); return; } RC.flavors.push(v); }
    renderCreator();
  },
  'rc-fill': (el) => { const v = el.getAttribute('data-v'); RC.filling = RC.filling === v ? null : v; renderCreator(); },
  'rc-coat': (el) => {
    const v = el.getAttribute('data-v');
    RC.coat = RC.coat === v ? null : v;
    renderCreator();
  },
  'rc-create': () => {
    if (!RC.formula) return;
    const nameEl = document.getElementById('rcName');   // absent when the Name step is folded
    const nm = (nameEl ? nameEl.value : RC.name || '').trim();
    let r = RC.id ? S.recipes.find((x) => x.id === RC.id) : null;
    if (r) {
      Object.assign(r, { formula: RC.formula, flavors: RC.flavors.slice(), filling: RC.filling, coat: RC.coat });
      r.name = nm || autoName(r.formula, r.flavors, r.coat, r.filling);
      refreshRecipe(r);
      toast('Saved: ' + r.name);
    } else {
      r = calcRecipe(RC.formula, RC.flavors, RC.coat, [], nm || undefined, RC.filling);
      S.recipes.push(r); S.prices[r.id] = 1;
      toast('Created: ' + r.name);
    }
    closeModal();
    keepScroll();
    Audio.good();
  },
};
