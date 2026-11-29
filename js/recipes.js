/* Sweet Tycoon — recipes: formulas + add-ins, ingredient maths, naming and the starter set. */
import { ING, GRAMS, HUE, SHELF_DAYS, FLAV_IDS } from './data/ingredients.js';
import { FORMULAS, LEGACY_BASE } from './data/formulas.js';
import { TECH } from './data/techniques.js';
import { S, ovenCapacity } from './state.js';
import { clamp, uid } from './utils.js';

export const MAX_ADDINS = 3;
export const STOVE_BATCH = 24;                      // candy, chocolate and gummies are not limited by the oven tray
/* how many units one oven tray holds for this recipe: oven capacity / item size (cookies 4, loaves 2, whole cakes 1 in a home oven) */
export function trayCap(r) {
  if (r.stove) return STOVE_BATCH;
  return Math.max(1, Math.floor(ovenCapacity() / Math.max(1, r.size || 1)));
}
/* the most one craft can ask for: six trays (or one stove batch) */
export function maxCraft(r) { return r.stove ? STOVE_BATCH : trayCap(r) * 6; }
/* units per tray for an order of qty: 5 on a 4-tray -> [4, 1] */
export function planTrays(r, qty) {
  const cap = trayCap(r), out = [];
  for (let left = Math.max(1, qty); left > 0; left -= cap) out.push(Math.min(cap, left));
  return out;
}

export function categoryOf(formula, coat) {
  if (coat === 'goldleaf') return 'praline';
  const f = FORMULAS[formula];
  return f ? f.cat : 'fudge';
}
/* grams of every ingredient needed for ONE unit: the formula's staples plus add-in, filling and finish */
export function recipeIngs(r) {
  const m = {};
  const add = (id, g) => { if (ING[id]) m[id] = (m[id] || 0) + g; };
  const f = FORMULAS[r.formula];
  if (f) for (const id in f.ings) add(id, f.ings[id]);
  for (const id of (r.flavors || [])) add(id, GRAMS[id] || 10);
  if (r.filling) add(r.filling, GRAMS[r.filling] || 10);
  if (r.coat) add(r.coat, GRAMS[r.coat] || 8);
  return m;
}
export function techStat(recipe) {
  let tier = (FORMULAS[recipe.formula] || { tier: 1 }).tier, shelf = 1, time = 1, flavor = 0, appeal = 0, risk = 0;
  for (const t of recipe.techniques) {
    const T = TECH[t]; if (!T) continue;
    tier += T.tier; shelf *= T.shelf; time *= T.time; flavor += T.flavor;
    appeal += T.appeal; risk = Math.max(risk, T.risk);
  }
  return { tier: clamp(tier, 1, 5), shelf, time, flavor, appeal, risk };
}
export function calcRecipe(formula, flavors, coat, techniques, name, filling) {
  const r = {
    id: uid('r'), formula, flavors: flavors.slice(), filling: filling || null, coat: coat || null,
    techniques: (techniques || []).slice(), created: S.day,
  };
  r.name = name || autoName(formula, r.flavors, r.coat, r.filling);
  refreshRecipe(r);
  return r;
}
/* old saves: one base ingredient -> the matching formula (name, add-ins and finish are kept) */
function upgradeLegacy(r) {
  if (r.formula && FORMULAS[r.formula]) return;
  r.formula = LEGACY_BASE[r.base] || 'shortbread';
  r.flavors = (r.flavors || []).filter((id) => ING[id]);
  r.filling = r.filling || null;
  r.coat = ING[r.coat] ? r.coat : null;
}
export function refreshRecipe(r) {
  upgradeLegacy(r);
  const f = FORMULAS[r.formula];
  const per = recipeIngs(r);
  let cost = 0, grams = 0, perishable = 0;
  const tags = new Set();
  for (const id in per) {
    cost += per[id] * ING[id].c / 1000;
    grams += per[id];
    (ING[id].tag || []).forEach((t) => tags.add(t));
    if (!(f.ings[id]) && (SHELF_DAYS[id] || 99) < 10) perishable++;
  }
  const ts = techStat(r);
  if (r.techniques.length >= 2) tags.add('Artisan');
  r.base = r.formula;                                          // icon cache key
  r.noun = f.noun;
  r.tags = [...tags];
  r.cost = Math.round(cost * 1000) / 1000;
  r.grams = grams;
  r.category = categoryOf(r.formula, r.coat);
  r.tier = ts.tier;
  r.prepTime = Math.max(4, Math.round(f.bake * ts.time));                  // game minutes per TRAY (the same for 1 item or a full tray)
  r.size = f.size || 0;
  r.stove = !!f.stove;
  r.shelfLife = Math.round((1 + f.shelf * 0.06 * Math.pow(0.85, perishable)) * ts.shelf * 10) / 10; // days
  r.flavorPower = 3 + ts.flavor;
  r.appeal = Math.round((0.5 + ts.appeal + (r.techniques.length * 0.15) + (r.tier - 1) * 0.2) * 100) / 100;
  r.bv = Math.round((r.cost * 2.8 + 0.55 + r.tier * 0.18 + r.appeal * 2.4) * (f.vm || 1) * 100) / 100; // base value
  r.colors = { a: r.flavors.length ? HUE[r.flavors[0]] : f.hue, b: f.hue, c: HUE[r.coat] || '#f7f7f2' };
  return r;
}
/* bring every recipe of a loaded save up to the current formulas */
export function normalizeRecipes() { for (const r of S.recipes) refreshRecipe(r); }

export const NAME_B = Object.fromEntries(FLAV_IDS.map((id) => [id, ING[id].n]));
export const NAME_C = { goldleaf:'Gilded', sourdust:'Sour', darkglaze:'Glazed', sprinkles:'Sprinkle', powder:'Powdered', icing:'Iced', cocoadust:'Dusted', nutcrunch:'Crunchy' };
export const CAT_NOUN = { 'hard candy':'Drops', chocolate:'Truffle', pastry:'Pastry', gummy:'Gummies', macaron:'Macaron', fudge:'Fudge', caramel:'Caramel', praline:'Praline' };
export function autoName(formula, flavors, coat, filling) {
  const f = FORMULAS[formula] || FORMULAS.shortbread;
  const fl = flavors.slice(0, 2).map((id) => ING[id].n);
  if (!fl.length && filling && ING[filling]) fl.push(ING[filling].n);
  const core = (fl.length ? fl.join('-') + ' ' : '') + (f.pre ? f.pre + ' ' : '') + f.noun;
  const c = coat && NAME_C[coat] ? NAME_C[coat] + ' ' : '';
  return (c + core).length <= 26 ? c + core : core;
}

/* the ten starter recipes: all real, classic sweets */
export const STARTERS = [
  // name, formula, add-ins, finish, techniques, filling
  ['Classic Shortbread',     'shortbread',  ['vanilla'],        'powder',    [],            null],
  ['Choc Chip Cookie',       'cookie',      ['darkchoc'],       null,        [],            null],
  ['Walnut Brownie',         'brownie',     ['walnut'],         'cocoadust', [],            null],
  ['Lemon Drizzle Cupcake',  'cupcake',     ['lemon'],          'icing',     [],            null],
  ['Chocolate Eclair',       'eclair',      ['vanilla'],        'darkglaze', [],            null],
  ['Raspberry Macaron',      'macaron',     ['raspberry'],      null,        [],            'jam'],
  ['Espresso Truffle',       'darktruffle', ['espresso'],       'cocoadust', ['tempering'], null],
  ['Salted Caramel',         'caramel',     ['seasalt'],        null,        ['caramel'],   null],
  ['Pistachio Nougat',       'nougat',      ['pistachio'],      null,        [],            null],
  ['Sour Strawberry Gummies','gummy',       ['strawberry'],     'sourdust',  [],            null],
];

export function seedRecipes() {
  S.recipes = [];
  for (const [nm, f, fl, c, t, fill] of STARTERS) {
    const r = calcRecipe(f, fl, c, t, nm, fill);
    S.prices[r.id] = 1.0;
    S.recipes.push(r);
  }
}
