/* Sweet Tycoon — kitchen actions: crafting, techniques and the recipe creator. */
import { TECH } from '../data/techniques.js';
import { CFG, S } from '../state.js';
import { Audio } from '../audio.js';
import { closeModal, toast } from '../dom.js';
import { calcRecipe, refreshRecipe } from '../recipes.js';
import { queueCraft } from '../sim/crafting.js';
import { refresh } from './panels.js';
import { RC, renderCreator, showRecipeCreator, showTechniquePicker } from './modals.js';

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
  'rc-base': (el) => { RC.base = el.getAttribute('data-v'); renderCreator(); },
  'rc-flav': (el) => {
    const v = el.getAttribute('data-v');
    const i = RC.flavors.indexOf(v);
    if (i >= 0) RC.flavors.splice(i, 1);
    else { if (RC.flavors.length >= 2) { toast('Max 2 flavours'); Audio.bad(); } else RC.flavors.push(v); }
    renderCreator();
  },
  'rc-coat': (el) => {
    const v = el.getAttribute('data-v');
    RC.coat = RC.coat === v ? null : v;
    renderCreator();
  },
  'rc-create': () => {
    if (!RC.base) return;
    const nm = (document.getElementById('rcName').value || '').trim();
    const r = calcRecipe(RC.base, RC.flavors, RC.coat || 'powder', [], nm || undefined);
    S.recipes.push(r); S.prices[r.id] = 1;
    closeModal();
    refresh();
    toast('Created: ' + r.name);
    Audio.good();
  },
};
