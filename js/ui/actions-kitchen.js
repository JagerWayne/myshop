/* Sweet Tycoon — kitchen actions: crafting, techniques and the recipe creator. */
import { TECH } from '../data/techniques.js';
import { CFG, S } from '../state.js';
import { Audio } from '../audio.js';
import { closeModal, toast } from '../dom.js';
import { MAX_ADDINS, autoName, calcRecipe, maxCraft, refreshRecipe, trayCap } from '../recipes.js';
import { missingIngredients, moveJob, queueCraft } from '../sim/crafting.js';
import { updateQueueLive } from './queue.js';
import { defaultPack, listAdd } from '../sim/market.js';
import { ING } from '../data/ingredients.js';
import { panelEl, refresh, renderPanel } from './panels.js';
import { updateHUD } from './hud.js';
import { KF, resetKitchenFilters, syncKitchenSearch } from './panel-kitchen.js';
import { RC, renderCreator, showCraftModal, showRecipeCreator, showTechniquePicker } from './modals.js';
import { miniGames3D, miniGamesOn, openCooking } from './cooking-minigame.js';

function keepScroll() { renderPanel(panelEl().scrollTop); updateHUD(); }

/* start a batch: through the cooking station (time frozen, up to 10% faster bake for a good result) or straight into the queue */
function startCraft(rid, rush, interactive) {
  const r = S.recipes.find((x) => x.id === rid);
  if (!r) return;
  if (interactive && miniGamesOn()) {
    closeModal();
    openCooking({ recipe: r, qty: CFG.batch, rush, onClose: keepScroll });
    return;
  }
  if (queueCraft(r, CFG.batch, rush)) closeModal();
  keepScroll();
}

export const kitchenActions = {
  'craft-open': (el) => {
    const r = S.recipes.find((x) => x.id === el.getAttribute('data-v'));
    if (!r) return;
    const want = +el.getAttribute('data-q');              // an order's quantity, when opened from an order card
    CFG.batch = want > 0 ? Math.min(want, maxCraft(r)) : trayCap(r);   // default: one full tray
    showCraftModal(r.id);
  },
  'craft-qty': (el) => {
    const r = S.recipes.find((x) => x.id === el.getAttribute('data-r'));
    if (!r) return;
    CFG.batch = Math.max(1, Math.min(maxCraft(r), CFG.batch + +el.getAttribute('data-d')));
    const box = document.getElementById('modalCard'), top = box.scrollTop;
    showCraftModal(r.id); box.scrollTop = top;
  },
  'q-top': (el) => { moveJob(el.getAttribute('data-v'), 'top'); updateQueueLive(); },
  'q-up': (el) => { moveJob(el.getAttribute('data-v'), 'up'); updateQueueLive(); },
  'q-down': (el) => { moveJob(el.getAttribute('data-v'), 'down'); updateQueueLive(); },
  'craft-batch': (el) => {
    CFG.batch = +el.getAttribute('data-v');
    const box = document.getElementById('modalCard'), top = box.scrollTop;
    showCraftModal(el.getAttribute('data-r'));
    box.scrollTop = top;
  },
  'craft-list': (el) => {
    const r = S.recipes.find((x) => x.id === el.getAttribute('data-v'));
    if (!r) return;
    const miss = missingIngredients(r, CFG.batch);
    miss.forEach((m) => listAdd(m.id, m.g));
    toast(miss.length ? miss.length + ' items added to the list' : 'Nothing missing');
    const box = document.getElementById('modalCard'), top = box.scrollTop;
    showCraftModal(r.id); box.scrollTop = top;
    updateHUD();
  },
  // Bake / Rush open the cooking station (mini-games) unless the player switched them off; Quick Craft always queues straight away
  'craft': (el) => startCraft(el.getAttribute('data-v'), false, true),
  'craft-rush': (el) => startCraft(el.getAttribute('data-v'), true, true),
  'craft-quick': (el) => startCraft(el.getAttribute('data-v'), el.getAttribute('data-rush') === '1', false),
  'cook-toggle3d': (el) => {
    S.settings.miniGames3D = !miniGames3D();
    toast(S.settings.miniGames3D ? '3D cooking view on' : '2D cooking view on');
    const box = document.getElementById('modalCard'), top = box.scrollTop;
    showCraftModal(el.getAttribute('data-v')); box.scrollTop = top;
  },
  'cook-toggle': (el) => {
    S.settings.miniGames = !miniGamesOn();
    toast(S.settings.miniGames ? 'Cooking mini-games on' : 'Cooking mini-games off — batches start instantly');
    const box = document.getElementById('modalCard'), top = box.scrollTop;
    showCraftModal(el.getAttribute('data-v')); box.scrollTop = top;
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
    const box = document.getElementById('modalCard'), top = box.scrollTop;
    showTechniquePicker(rid);
    box.scrollTop = top;          // the pop-up keeps its place...
    keepScroll();                 // ...and so does the recipe list behind it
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
  // quick filter chips toggle (tap the active one again for All) and update the results in place: the search box keeps focus
  'kf-show': (el) => { const v = el.getAttribute('data-v'); KF.show = KF.show === v ? 'all' : v; syncKitchenSearch(); },
  'kf-clear': () => {
    KF.q = '';
    syncKitchenSearch();
    const inp = document.getElementById('kfSearch');
    if (inp) inp.focus();
  },
  'kf-reset': () => { resetKitchenFilters(); keepScroll(); },
  'kf-cat': (el) => { KF.cat = el.getAttribute('data-v'); keepScroll(); },
  'kf-sort': (el) => { KF.sort = el.getAttribute('data-v'); keepScroll(); },
  // 🛒 on a chip that is out of stock: put it on the shopping list without leaving the creator
  'rc-need': (el) => { const id = el.getAttribute('data-v'); listAdd(id, defaultPack(id)); toast(ING[id].n + ' added to the list'); updateHUD(); renderCreator(); },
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
