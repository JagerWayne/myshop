/* Sweet Tycoon — ingredient catalogue: real shop prices (EUR per kg, the 1 kg pack), roles, gram weights, shelf life, colours.
 * Roles: base = pantry staple used by formulas, flav = add-in, fill = filling, coat = finish. */
export const ING = {
  sugar:      { n:'Sugar',          c:1.3, tag:['Sweet'],            base:1, cls:['hard candy','fudge','caramel'] },
  cocoa:      { n:'Cocoa',          c:12, tag:['Rich','Bitter'],    base:1, cls:['chocolate'] },
  butter:     { n:'Butter',         c:9, tag:['Rich'],             base:1, cls:['pastry','fudge','caramel'] },
  gelatin:    { n:'Gelatin',       c:25, tag:[],                  base:1, cls:['gummy'] },
  almond:     { n:'Almond Flour',   c:14, tag:[],                  base:1, cls:['macaron','pastry'] },
  honey:      { n:'Honey',          c:10, tag:['Sweet','Fresh'],    base:1, cls:['fudge','pastry'] },
  strawberry: { n:'Strawberry',     c:7, tag:['Sour','Sweet'],    flav:1 },
  matcha:     { n:'Matcha',         c:90, tag:['Bitter','Exotic'], flav:1 },
  seasalt:    { n:'Sea Salt',       c:2.5, tag:['Salty'],           flav:1 },
  hazelnut:   { n:'Hazelnut',       c:14, tag:['Rich'],            flav:1 },
  espresso:   { n:'Espresso',       c:18, tag:['Bitter'],          flav:1 },
  chili:      { n:'Chili',          c:20, tag:['Spicy'],           flav:1 },
  lavender:   { n:'Lavender',       c:60, tag:['Exotic'],          flav:1 },
  yuzu:       { n:'Yuzu',           c:60, tag:['Sour','Exotic'],   flav:1 },
  mint:       { n:'Mint',           c:20, tag:['Fresh'],           flav:1 },
  goldleaf:   { n:'Gold Leaf',      c:6000, tag:['Luxury'],          coat:1, max:100 },
  sourdust:   { n:'Sour Dust',      c:12, tag:['Sour','Fun'],      coat:1 },
  darkglaze:  { n:'Dark Glaze',     c:11, tag:['Rich','Bitter'],   coat:1 },
  sprinkles:  { n:'Sprinkles',      c:9, tag:['Fun'],             coat:1 },
  powder:     { n:'Powdered Sugar', c:2.2, tag:['Sweet'],           coat:1 },
  flour:      { n:'Flour',          c:1.2,  tag:[],                  base:1 },
  riceflour:  { n:'Rice Flour',     c:3.5,  tag:[],                  base:1 },
  eggs:       { n:'Eggs',           c:4.5,  tag:[],                  base:1 },
  eggwhite:   { n:'Egg White',      c:8,  tag:[],                  base:1 },
  milk:       { n:'Milk',           c:1.1,  tag:[],                  base:1 },
  cream:      { n:'Cream',          c:6,  tag:['Rich'],            base:1 },
  glucose:    { n:'Glucose Syrup',  c:4,  tag:['Sweet'],           base:1 },
  bakingpowder:{n:'Baking Powder',  c:8,  tag:[],                  base:1 },
  brownsugar: { n:'Brown Sugar',    c:3,  tag:['Sweet'],           base:1 },
  darkchoc:   { n:'Dark Chocolate', c:14, tag:['Rich','Bitter'],   flav:1 },
  milkchoc:   { n:'Milk Chocolate', c:11, tag:['Rich','Sweet'],    flav:1 },
  whitechoc:  { n:'White Chocolate',c:12, tag:['Sweet','Rich'],    flav:1 },
  vanilla:    { n:'Vanilla',        c:250, tag:['Sweet','Rich'],    flav:1 },
  cinnamon:   { n:'Cinnamon',       c:18, tag:['Spicy'],           flav:1 },
  ginger:     { n:'Ginger',         c:12, tag:['Spicy','Exotic'],  flav:1 },
  coconut:    { n:'Coconut',        c:8, tag:['Exotic','Fresh'],  flav:1 },
  orange:     { n:'Orange Zest',    c:4,  tag:['Sour','Fresh'],    flav:1 },
  lemon:      { n:'Lemon',          c:3,  tag:['Sour','Fresh'],    flav:1 },
  raspberry:  { n:'Raspberry',      c:14, tag:['Sour','Sweet'],    flav:1 },
  blueberry:  { n:'Blueberry',      c:14, tag:['Sweet','Fresh'],   flav:1 },
  cherry:     { n:'Cherry',         c:8, tag:['Sweet','Sour'],    flav:1 },
  pistachio:  { n:'Pistachio',      c:28, tag:['Exotic','Rich'],   flav:1 },
  walnut:     { n:'Walnut',         c:14, tag:['Rich','Bitter'],   flav:1 },
  pecan:      { n:'Pecan',          c:28, tag:['Rich','Sweet'],    flav:1 },
  peanut:     { n:'Peanut',         c:5,  tag:['Rich','Salty'],    flav:1 },
  rosewater:  { n:'Rose Water',     c:20, tag:['Exotic'],          flav:1 },
  jam:        { n:'Fruit Jam',      c:5,  tag:['Sweet','Fun'],     fill:1 },
  pralinepaste:{n:'Praline Paste',  c:18, tag:['Rich'],            fill:1 },
  lemoncurd:  { n:'Lemon Curd',     c:8,  tag:['Sour','Sweet'],    fill:1 },
  peanutbutter:{n:'Peanut Butter',  c:6,  tag:['Rich','Salty'],    fill:1 },
  icing:      { n:'Icing',          c:3.5,  tag:['Sweet','Fun'],     coat:1 },
  cocoadust:  { n:'Cocoa Dusting',  c:12, tag:['Bitter'],          coat:1 },
  nutcrunch:  { n:'Nut Crunch',     c:15, tag:['Rich'],            coat:1 },
};

/* ---- more variety: [id, name, role, EUR/kg, tags, grams per unit, shelf days, colour, pieces?] ----
 * role: base = staple, flav = add-in, fill = filling, coat = finish. pieces = { pcg: grams per piece, sizes: pack counts, u: [singular, plural] } */
const MORE = [
  ['yeast','Yeast','base',20,[],1,120,'#d9c9a0'],
  ['cornflour','Cornflour','base',2.5,[],20,180,'#f7f2e1'],
  ['oats','Rolled Oats','base',2,[],30,150,'#d8c49a'],
  ['goldensyrup','Golden Syrup','base',4,['Sweet'],12,300,'#d99a2b'],
  ['maplesyrup','Maple Syrup','base',22,['Sweet','Exotic'],12,300,'#a8601c'],
  ['creamcheese','Cream Cheese','base',8,['Rich'],30,14,'#f6f1e2'],
  ['pectin','Pectin','base',40,[],2,365,'#e8e0c8'],
  ['cardamom','Cardamom','flav',90,['Spicy','Exotic'],2,150,'#9aa56a'],
  ['nutmeg','Nutmeg','flav',60,['Spicy'],1,150,'#a0693a'],
  ['saffron','Saffron','flav',8000,['Luxury','Exotic'],0.15,240,'#e8641c'],
  ['mango','Mango','flav',6,['Exotic','Sweet'],25,5,'#f4a62a',{pcg:300,sizes:[1,2,4,10],u:['mango','mangoes']}],
  ['pineapple','Pineapple','flav',3,['Sour','Exotic','Fresh'],20,5,'#f2d24a'],
  ['banana','Banana','flav',2,['Sweet'],25,4,'#f0d84e',{pcg:120,sizes:[1,4,8,20],u:['banana','bananas']}],
  ['apple','Apple','flav',2.5,['Fresh','Sweet'],25,20,'#c9d36a',{pcg:180,sizes:[1,4,8,20],u:['apple','apples']}],
  ['passionfruit','Passion Fruit','flav',12,['Sour','Exotic'],15,8,'#8a4a8a',{pcg:25,sizes:[1,6,12,30],u:['fruit','fruits']}],
  ['fig','Fig','flav',10,['Sweet','Exotic'],18,5,'#6a3a5a',{pcg:50,sizes:[1,6,12,24],u:['fig','figs']}],
  ['date','Date','flav',8,['Sweet','Rich'],18,60,'#6a3c1c'],
  ['cranberry','Cranberry','flav',10,['Sour','Sweet'],12,60,'#b3223f'],
  ['sesame','Sesame','flav',8,['Rich'],8,120,'#e2d2a8'],
  ['poppy','Poppy Seed','flav',12,['Fun'],5,150,'#2e2a3c'],
  ['cashew','Cashew','flav',16,['Rich'],10,60,'#e6cf9f'],
  ['macadamia','Macadamia','flav',38,['Rich','Luxury'],10,60,'#ecdcb4'],
  ['cocoanibs','Cocoa Nibs','flav',18,['Bitter'],6,120,'#4a2c1c'],
  ['dulcedeleche','Dulce de Leche','fill',7,['Sweet','Rich'],12,60,'#b9722a'],
  ['custard','Custard','fill',4,['Sweet'],15,5,'#f3de7a'],
  ['buttercream','Buttercream','fill',9,['Sweet','Rich'],12,10,'#f8ecc4'],
  ['whippedcream','Whipped Cream','fill',7,['Rich','Fresh'],15,3,'#fbf6ea'],
  ['biscoffspread','Biscuit Spread','fill',9,['Sweet','Fun'],10,90,'#b9702f'],
  ['ganachefill','Chocolate Ganache','fill',16,['Rich'],10,12,'#4a2c1c'],
  ['pearlsugar','Pearl Sugar','coat',5,['Sweet','Fun'],6,300,'#fbf8f0'],
  ['biscuitcrumb','Biscuit Crumb','coat',5,['Sweet'],8,60,'#c8995c'],
  ['berrypowder','Berry Powder','coat',120,['Sour','Fun'],2,200,'#d83a68'],
  ['flowers','Edible Flowers','coat',150,['Exotic','Luxury'],1,6,'#f0a8d0'],
  ['caramelglaze','Caramel Glaze','coat',9,['Sweet','Rich'],8,40,'#c17a2a'],
  ['milkglaze','Milk Choc Glaze','coat',11,['Rich','Sweet'],10,30,'#7a4a2c'],
  ['whiteglaze','White Choc Drizzle','coat',12,['Sweet'],8,30,'#f6ead0'],
];
for (const [id, n, role, c, tag, , , , pc] of MORE) {
  ING[id] = { n, c, tag };
  ING[id][role] = 1;
  if (pc) ING[id].pk = pc;
}
/* bought and shown by the piece instead of by weight: pcg = grams of one piece, sizes = pack counts, u = unit names */
const PIECES = {
  eggs:       { pcg: 55,  sizes: [1, 6, 12, 32], u: ['egg', 'eggs'] },
  eggwhite:   { pcg: 33,  sizes: [1, 6, 12, 32], u: ['egg white', 'egg whites'] },
  lemon:      { pcg: 100, sizes: [1, 4, 10, 30], u: ['lemon', 'lemons'] },
  orange:     { pcg: 150, sizes: [1, 4, 10, 30], u: ['orange', 'oranges'] },
  strawberry: { pcg: 250, sizes: [1, 2, 4, 12],  u: ['punnet', 'punnets'] },
  raspberry:  { pcg: 125, sizes: [1, 2, 4, 12],  u: ['punnet', 'punnets'] },
  blueberry:  { pcg: 125, sizes: [1, 2, 4, 12],  u: ['punnet', 'punnets'] },
  mint:       { pcg: 30,  sizes: [1, 3, 6, 12],  u: ['bunch', 'bunches'] },
};
for (const id in PIECES) ING[id].pk = PIECES[id];
ING.eggs.c = 5.5; ING.orange.c = 3;
export const ING_IDS = Object.keys(ING);
export const BASE_IDS = ING_IDS.filter((k) => ING[k].base);
export const FLAV_IDS = ING_IDS.filter((k) => ING[k].flav);
export const FILL_IDS = ING_IDS.filter((k) => ING[k].fill);
export const COAT_IDS = ING_IDS.filter((k) => ING[k].coat);
export const GRAMS = { sugar:50, cocoa:30, butter:25, gelatin:8, almond:40, honey:30,
  strawberry:18, matcha:14, seasalt:8, hazelnut:15, espresso:12, chili:5,
  lavender:10, yuzu:14, mint:6, goldleaf:0.25, sourdust:8, darkglaze:10, sprinkles:6, powder:8,
  flour:30, riceflour:24, eggs:15, eggwhite:15, milk:15, cream:15, glucose:10, bakingpowder:1, brownsugar:8,
  darkchoc:14, milkchoc:14, whitechoc:14, vanilla:2, cinnamon:2, ginger:3, coconut:8, orange:6, lemon:6,
  raspberry:14, blueberry:14, cherry:14, pistachio:10, walnut:10, pecan:10, peanut:10, rosewater:2,
  jam:12, pralinepaste:10, lemoncurd:12, peanutbutter:10, icing:8, cocoadust:3, nutcrunch:6 };
export const SHELF_DAYS = { sugar:40, cocoa:30, butter:24, gelatin:30, almond:26, honey:45,
  strawberry:4, matcha:30, seasalt:60, hazelnut:20, espresso:16, chili:60,
  lavender:26, yuzu:6, mint:5, goldleaf:120, sourdust:12, darkglaze:20, sprinkles:14, powder:20,
  flour:120, riceflour:120, eggs:14, eggwhite:10, milk:7, cream:6, glucose:180, bakingpowder:180, brownsugar:90,
  darkchoc:90, milkchoc:70, whitechoc:60, vanilla:180, cinnamon:150, ginger:90, coconut:60, orange:8, lemon:10,
  raspberry:4, blueberry:5, cherry:5, pistachio:60, walnut:50, pecan:50, peanut:60, rosewater:120,
  jam:60, pralinepaste:40, lemoncurd:14, peanutbutter:60, icing:60, cocoadust:120, nutcrunch:40 };
export const HUE = { sugar:'#f3ecdd', cocoa:'#5a3620', butter:'#f2d98d', gelatin:'#e6edf2', almond:'#e8d3b0',
  honey:'#e5a12b', strawberry:'#e8425a', matcha:'#7ba05b', seasalt:'#dfe6ea', hazelnut:'#b5793c',
  espresso:'#3b241c', chili:'#d0341c', lavender:'#9b7bd0', yuzu:'#e8c93a', mint:'#7fd6b5',
  goldleaf:'#e6c15a', sourdust:'#f4f2f6', darkglaze:'#2c1a12', sprinkles:'#f0a0c0', powder:'#f7f7f2',
  flour:'#f1e6cf', riceflour:'#f4efe4', eggs:'#f2cf7a', eggwhite:'#f6f1e2', milk:'#f4f6f7', cream:'#f8f1dc', glucose:'#e9dcb5',
  bakingpowder:'#eceae4', brownsugar:'#a9784a', darkchoc:'#3d2416', milkchoc:'#7a4a2c', whitechoc:'#f3e6c4',
  vanilla:'#e8d7a0', cinnamon:'#a8582a', ginger:'#d9a95c', coconut:'#f4f1e8', orange:'#f0963a', lemon:'#f2dd4a',
  raspberry:'#c92a5a', blueberry:'#4a5aa8', cherry:'#a8142e', pistachio:'#a3c46a', walnut:'#a98457', pecan:'#8a5a30',
  peanut:'#d4a86a', rosewater:'#f2a8c0', jam:'#b8243f', pralinepaste:'#8a5a34', lemoncurd:'#f1d84a', peanutbutter:'#c58a3c',
  icing:'#fdf7f2', cocoadust:'#4a2c1c', nutcrunch:'#b88a52' };

for (const [id, , , , , g, sh, hue] of MORE) { GRAMS[id] = g; SHELF_DAYS[id] = sh; HUE[id] = hue; }

/* "6 eggs", "250 g", "1.20 kg": amounts are stored in grams, shown the way the item is sold */
export function fmtAmt(id, grams) {
  const pk = ING[id] && ING[id].pk;
  if (pk) {
    const n = grams / pk.pcg;
    const t = n < 0.1 ? n.toFixed(2) : n < 10 ? String(Math.round(n * 10) / 10) : String(Math.round(n));
    return t + ' ' + (Math.abs(n - 1) < 0.05 ? pk.u[0] : pk.u[1]);
  }
  return grams >= 1000 ? (grams / 1000).toFixed(2) + ' kg' : (grams < 10 ? Math.round(grams * 10) / 10 : Math.round(grams)) + ' g';
}

/* shop sections: used by the Market panel and the recipe creator */
export const GROUPS = [
  ['Flours & Grains',      ['flour', 'riceflour', 'almond', 'cornflour', 'oats']],
  ['Sugars & Syrups',      ['sugar', 'brownsugar', 'honey', 'glucose', 'goldensyrup', 'maplesyrup']],
  ['Dairy & Eggs',         ['butter', 'milk', 'cream', 'creamcheese', 'eggs', 'eggwhite']],
  ['Setting & Raising',    ['gelatin', 'pectin', 'bakingpowder', 'yeast', 'cocoa']],
  ['Chocolate',            ['darkchoc', 'milkchoc', 'whitechoc', 'cocoanibs']],
  ['Berries',              ['strawberry', 'raspberry', 'blueberry', 'cherry', 'cranberry']],
  ['Citrus',               ['lemon', 'orange', 'yuzu']],
  ['Tropical & Orchard',   ['mango', 'pineapple', 'banana', 'apple', 'passionfruit', 'fig', 'date', 'coconut']],
  ['Nuts & Seeds',         ['hazelnut', 'pistachio', 'walnut', 'pecan', 'peanut', 'cashew', 'macadamia', 'sesame', 'poppy']],
  ['Spices & Flavours',    ['cinnamon', 'ginger', 'cardamom', 'nutmeg', 'saffron', 'chili', 'vanilla', 'seasalt', 'matcha', 'espresso']],
  ['Herbs & Flowers',      ['lavender', 'mint', 'rosewater']],
  ['Fillings',             ['jam', 'lemoncurd', 'custard', 'buttercream', 'whippedcream', 'dulcedeleche', 'pralinepaste', 'peanutbutter', 'biscoffspread', 'ganachefill']],
  ['Finishes',             ['sourdust', 'darkglaze', 'milkglaze', 'whiteglaze', 'caramelglaze', 'sprinkles', 'powder', 'icing', 'pearlsugar', 'cocoadust', 'nutcrunch', 'biscuitcrumb', 'berrypowder', 'flowers', 'goldleaf']],
];
