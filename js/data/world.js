/* Sweet Tycoon — world data: weather, micro events, shop upgrades, market swings. */
export const WEATHER = {
  hot:    { n:'Hot & Sunny',  icon:'☀️', boost:{ Sour:0.35, Fresh:0.25 }, mult:1.05 },
  rain:   { n:'Rainy',        icon:'🌧️', boost:{ Rich:0.35, Bitter:0.20 },   mult:0.95 },
  cold:   { n:'Cold Snap',    icon:'❄️', boost:{ Rich:0.40, Sweet:0.15 },   mult:0.90 },
  cloud:  { n:'Cloudy',       icon:'☁️', boost:{ Exotic:0.20 },              mult:1.00 },
  festival:{ n:'Sugar Rush Fest', icon:'🎉', boost:{ Fun:0.45, Sweet:0.30 }, mult:1.35 },
};
export const WEATHER_IDS = Object.keys(WEATHER);

/* ---------------- MICRO EVENTS ---------------- */
export const EVENTS = [
  { id:'inspector', n:'Health Inspector Visit', d:'Cleanliness & no expired stock, or a fine.', kind:'inspect' },
  { id:'critic',    n:'Food Critic Review',      d:'One critic reviews your best sweet. Quality matters.', kind:'critic' },
  { id:'pricewar',  n:'Rival Shop Price War',    d:'Rival cuts prices. Traffic up, price tolerance down.', kind:'war' },
  { id:'festival',  n:'Sugar Rush Festival',     d:'Town event. Sweet demand spikes all day.', kind:'boost' },
];

/* ---------------- UPGRADES ---------------- */
export const UPGRADES = {
  case:  { n:'Display Case',  d:'+2 display slots', base:120, step:90, max:3 },
  mixer: { n:'Stand Mixer',   d:'Craft time -25%', base:150, step:110, max:3 },
  freezer:{n:'Freezer Unit',  d:'Unlocks Freeze-Drying', base:220, step:0, max:1 },
  decor: { n:'Shop Decor',    d:'Better ambiance + mirror glazing', base:100, step:80, max:4 },
  pos:   { n:'Cashier POS',   d:'Unlocks auto-cashier', base:90, step:0, max:1 },
  /* kitchen equipment: bought at home or in the shop (homeMax = highest level allowed before the shop opens) */
  ovensize: { n:'Oven Size', kitchen:true, costs:[120, 350, 1200, 2600], max:4, homeMax:2 },
  ovens:    { n:'More Ovens', kitchen:true, costs:[500, 800, 1200], max:3, homeMax:0 },
};
/* units of an item that fit in one tray of an oven, by oven-size level: home 4, 6, 12, then industrial 24, 48 */
export const OVEN_CAPS = [4, 6, 12, 24, 48];
export const OVEN_NAMES = ['Home oven', 'Large home oven', 'Double home oven', 'Industrial oven', 'Industrial deck oven'];
export function upgradeCost(k, lvl) { const U = UPGRADES[k]; return U.costs ? U.costs[lvl] : U.base + U.step * lvl; }

/* ---------------- MARKET EVENTS ---------------- */
export const MARKET_EVENTS = [
  { id: 'cocoa', n: 'Cocoa Shortage',      mult: { cocoa: 1.55, darkchoc: 1.4, milkchoc: 1.3, whitechoc: 1.2 }, d: 'Cocoa futures spike 55%.' },
  { id: 'berry', n: 'Berry Harvest Surplus', mult: { strawberry: 0.55, yuzu: 0.62 }, d: 'Berries glut the market.' },
  { id: 'sugar', n: 'Sugar Glut',          mult: { sugar: 0.55, powder: 0.6 }, d: 'Sugar floods the warehouses.' },
  { id: 'dairy', n: 'Dairy Shortage',      mult: { butter: 1.5, cream: 1.4, milk: 1.3, honey: 1.25 }, d: 'Butter and honey cost more.' },
  { id: 'chili', n: 'Chili Craze',         mult: { chili: 0.55, espresso: 1.2 }, d: 'Chili is cheap and hot.' },
  { id: 'eggs',  n: 'Egg Shortage',        mult: { eggs: 1.6, eggwhite: 1.5 }, d: 'Eggs and egg whites cost more.' },
  { id: 'nuts',  n: 'Nut Harvest',         mult: { pistachio: 0.7, walnut: 0.7, pecan: 0.7, peanut: 0.7 }, d: 'Nuts are plentiful and cheap.' },
  { id: 'calm',  n: 'Stable Market',       mult: {}, d: 'Prices are steady today.' },
];
