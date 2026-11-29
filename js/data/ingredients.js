/* Sweet Tycoon — ingredient catalogue: prices, roles, gram weights, shelf life, colours. */
export const ING = {
  sugar:      { n:'Sugar',          c:2.0, tag:['Sweet'],            base:1, cls:['hard candy','fudge','caramel'] },
  cocoa:      { n:'Cocoa',          c:20.0, tag:['Rich','Bitter'],    base:1, cls:['chocolate'] },
  butter:     { n:'Butter',         c:9.0, tag:['Rich'],             base:1, cls:['pastry','fudge','caramel'] },
  gelatin:    { n:'Gelatin',       c:7.0, tag:[],                  base:1, cls:['gummy'] },
  almond:     { n:'Almond Flour',   c:14.0, tag:[],                  base:1, cls:['macaron','pastry'] },
  honey:      { n:'Honey',          c:12.0, tag:['Sweet','Fresh'],    base:1, cls:['fudge','pastry'] },
  strawberry: { n:'Strawberry',     c:16.0, tag:['Sour','Sweet'],    flav:1 },
  matcha:     { n:'Matcha',         c:26.0, tag:['Bitter','Exotic'], flav:1 },
  seasalt:    { n:'Sea Salt',       c:9.0, tag:['Salty'],           flav:1 },
  hazelnut:   { n:'Hazelnut',       c:18.0, tag:['Rich'],            flav:1 },
  espresso:   { n:'Espresso',       c:22.0, tag:['Bitter'],          flav:1 },
  chili:      { n:'Chili',          c:12.0, tag:['Spicy'],           flav:1 },
  lavender:   { n:'Lavender',       c:24.0, tag:['Exotic'],          flav:1 },
  yuzu:       { n:'Yuzu',           c:28.0, tag:['Sour','Exotic'],   flav:1 },
  mint:       { n:'Mint',           c:8.0, tag:['Fresh'],           flav:1 },
  goldleaf:   { n:'Gold Leaf',      c:110.0, tag:['Luxury'],          coat:1 },
  sourdust:   { n:'Sour Dust',      c:15.0, tag:['Sour','Fun'],      coat:1 },
  darkglaze:  { n:'Dark Glaze',     c:13.0, tag:['Rich','Bitter'],   coat:1 },
  sprinkles:  { n:'Sprinkles',      c:6.0, tag:['Fun'],             coat:1 },
  powder:     { n:'Powdered Sugar', c:5.0, tag:['Sweet'],           coat:1 },
};
export const ING_IDS = Object.keys(ING);
export const BASE_IDS = ING_IDS.filter((k) => ING[k].base);
export const FLAV_IDS = ING_IDS.filter((k) => ING[k].flav);
export const COAT_IDS = ING_IDS.filter((k) => ING[k].coat);
export const GRAMS = { sugar:50, cocoa:30, butter:25, gelatin:8, almond:40, honey:30,
  strawberry:18, matcha:14, seasalt:8, hazelnut:15, espresso:12, chili:5,
  lavender:10, yuzu:14, mint:6, goldleaf:2, sourdust:8, darkglaze:10, sprinkles:6, powder:8 };
export const SHELF_DAYS = { sugar:40, cocoa:30, butter:24, gelatin:30, almond:26, honey:45,
  strawberry:4, matcha:30, seasalt:60, hazelnut:20, espresso:16, chili:60,
  lavender:26, yuzu:6, mint:5, goldleaf:120, sourdust:12, darkglaze:20, sprinkles:14, powder:20 };
export const HUE = { sugar:'#f3ecdd', cocoa:'#5a3620', butter:'#f2d98d', gelatin:'#e6edf2', almond:'#e8d3b0',
  honey:'#e5a12b', strawberry:'#e8425a', matcha:'#7ba05b', seasalt:'#dfe6ea', hazelnut:'#b5793c',
  espresso:'#3b241c', chili:'#d0341c', lavender:'#9b7bd0', yuzu:'#e8c93a', mint:'#7fd6b5',
  goldleaf:'#e6c15a', sourdust:'#f4f2f6', darkglaze:'#2c1a12', sprinkles:'#f0a0c0', powder:'#f7f7f2' };
