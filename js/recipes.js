/* Sweet Tycoon — recipes: categories, technique maths, naming and the starter set. */
import { ING, GRAMS, HUE, SHELF_DAYS } from './data/ingredients.js';
import { TECH } from './data/techniques.js';
import { S } from './state.js';
import { clamp, uid } from './utils.js';

export function categoryOf(base, flavors, coat) {
  if (coat === 'goldleaf') return 'praline';
  if (base === 'sugar') return flavors.includes('matcha') ? 'hard candy' : 'hard candy';
  if (base === 'cocoa') return 'chocolate';
  if (base === 'butter') return 'pastry';
  if (base === 'gelatin') return 'gummy';
  if (base === 'almond') return 'macaron';
  if (base === 'honey') return 'fudge';
  return 'fudge';
}
export function techStat(recipe) {
  let tier = 1, shelf = 1, time = 1, flavor = 0, appeal = 0, risk = 0;
  for (const t of recipe.techniques) {
    const T = TECH[t]; if (!T) continue;
    tier += T.tier; shelf *= T.shelf; time *= T.time; flavor += T.flavor;
    appeal += T.appeal; risk = Math.max(risk, T.risk);
  }
  return { tier: clamp(tier, 1, 5), shelf, time, flavor, appeal, risk };
}
export function calcRecipe(base, flavors, coat, techniques, name) {
  const r = {
    id: uid('r'), base, flavors: flavors.slice(), coat, techniques: (techniques || []).slice(),
    name: name || autoName(base, flavors, coat), created: S.day,
  };
  refreshRecipe(r);
  return r;
}
export function refreshRecipe(r) {
  const ids = [r.base, ...r.flavors, r.coat].filter(Boolean);
  let cost = 0, tags = new Set(), grams = 0;
  for (const id of ids) {
    if (!ING[id]) continue;
    cost += (GRAMS[id] || 10) * ING[id].c / 1000;
    grams += GRAMS[id] || 10;
    (ING[id].tag || []).forEach((t) => tags.add(t));
  }
  const ts = techStat(r);
  if (r.techniques.length >= 2) tags.add('Artisan');
  if (r.techniques.length >= 3) tags.add('Artisan');
  r.tags = [...tags];
  r.cost = Math.round(cost * 1000) / 1000;
  r.grams = grams;
  r.category = categoryOf(r.base, r.flavors, r.coat);
  r.tier = ts.tier;
  r.prepTime = Math.round((8 + grams * 0.28) * ts.time);          // game minutes
  r.shelfLife = Math.round((1 + (SHELF_DAYS[r.base] || 10) * 0.06) * ts.shelf * 10) / 10; // days
  r.flavorPower = 3 + ts.flavor;
  r.appeal = Math.round((0.5 + ts.appeal + (r.techniques.length * 0.15) + (r.tier - 1) * 0.2) * 100) / 100;
  r.bv = Math.round((r.cost * 2.8 + 0.55 + r.tier * 0.18 + r.appeal * 2.4) * 100) / 100; // base value
  r.colors = { a: r.flavors.length ? HUE[r.flavors[0]] : HUE[r.base], b: HUE[r.base], c: HUE[r.coat] };
  return r;
}
export const NAME_A = { sugar:'Sugar', cocoa:'Cocoa', butter:'Butter', gelatin:'Gelly', almond:'Almond', honey:'Honey' };
export const NAME_B = { strawberry:'Strawberry', matcha:'Matcha', seasalt:'Sea Salt', hazelnut:'Hazelnut', espresso:'Espresso', chili:'Chili', lavender:'Lavender', yuzu:'Yuzu', mint:'Mint' };
export const NAME_C = { goldleaf:'Gilded', sourdust:'Sour', darkglaze:'Glazed', sprinkles:'Sprinkle', powder:'Powdered' };
export const CAT_NOUN = { 'hard candy':'Drops', chocolate:'Truffle', pastry:'Horn', gummy:'Bear', macaron:'Macaron', fudge:'Fudge', caramel:'Caramel', praline:'Praline' };
export function autoName(base, flavors, coat) {
  const b = NAME_A[base] || 'Sugar';
  const f = flavors.length ? ' ' + NAME_B[flavors[0]] : '';
  const f2 = flavors.length > 1 ? '-' + NAME_B[flavors[1]] : '';
  const c = coat && NAME_C[coat] ? ' ' + NAME_C[coat] : '';
  const noun = CAT_NOUN[categoryOf(base, flavors, coat)] || 'Sweet';
  return b + f + f2 + c + ' ' + noun;
}

export const STARTERS = [
  ['Classic Gummy Bears', 'gelatin', ['strawberry'], 'sprinkles', []],
  ['Sour Yuzu Drops', 'gelatin', ['yuzu'], 'sourdust', []],
  ['Matcha Leaf Macaron', 'almond', ['matcha'], 'powder', []],
  ['Double Choc Truffle', 'cocoa', ['espresso'], 'darkglaze', ['tempering']],
  ['Sea Salt Caramel', 'sugar', ['seasalt'], 'powder', ['caramel']],
  ['Honeycomb Fudge', 'butter', ['honey'], 'powder', []],
  ['Chili Espresso Bark', 'cocoa', ['chili', 'espresso'], 'darkglaze', ['tempering']],
  ['Lavender Honey Nougat', 'sugar', ['lavender', 'honey'], 'powder', ['aeration']],
  ['Hazelnut Praline', 'cocoa', ['hazelnut'], 'goldleaf', ['tempering']],
  ['Strawberry Bonbon', 'cocoa', ['strawberry'], 'darkglaze', ['tempering']],
  ['Yuzu Meringue Macaron', 'almond', ['yuzu'], 'sourdust', []],
  ['Mint Condition Mints', 'sugar', ['mint'], 'powder', ['sugarpull']],
  ['Espresso Divinity', 'sugar', ['espresso'], 'powder', ['caramel']],
  ['Matcha Mochi', 'gelatin', ['matcha'], 'powder', ['aeration']],
  ['Cocoa Nut Cluster', 'cocoa', ['hazelnut'], 'darkglaze', ['tempering']],
  ['Gold Honey Praline', 'cocoa', ['honey'], 'goldleaf', ['tempering']],
  ['Fruit Punch Rock', 'sugar', ['strawberry', 'yuzu'], 'sourdust', ['sugarpull']],
  ['Almond Rose Cookie', 'almond', ['lavender'], 'powder', ['infusion']],
  ['Chili Honey Fudge', 'butter', ['chili', 'honey'], 'powder', []],
  ['Espresso Caramel Cube', 'sugar', ['espresso', 'seasalt'], 'darkglaze', ['tempering']],
];

export function seedRecipes() {
  S.recipes = [];
  for (const [nm, b, f, c, t] of STARTERS) {
    const r = calcRecipe(b, f, c, t, nm);
    S.prices[r.id] = 1.0;
    S.recipes.push(r);
  }
}
