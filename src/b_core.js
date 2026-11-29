/* ==================================================================
   SWEET TYCOON — core data, state, helpers, audio, persistence
   ================================================================== */
const SAVE_KEY = 'sweet_tycoon_save_v1';
const OPEN_MIN = 8 * 60, CLOSE_MIN = 22 * 60;   // trading day 08:00 -> 22:00
const MIN_PER_SEC = 12;                          // game minutes per real second @1x
const SPAWN_CAP = 12;

/* ---- PHASES ---- */
const PHASE_HOME = 'HOME';        // Phase 1: relaxed home kitchen, phone orders only
const PHASE_SHOP = 'SHOP';        // Phase 2: retail shop open, walk-in customers + adverts
const SHOP_LEASE = 350;           // lease cost to open the retail shop
const SHOP_RENT = 80;             // daily rent once the shop is open
const MAX_CALLS = 3;              // gentle phone board: at most 3 live calls
const CALL_INTERVAL = 210;        // game minutes between gentle phone calls

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const money = (v) => '$' + (Math.round(v * 100) / 100).toFixed(2);
const money0 = (v) => '$' + Math.round(v);
const clockStr = (m) => {
  const mm = Math.max(0, Math.min(24 * 60 - 1, Math.floor(m)));
  return String(Math.floor(mm / 60)).padStart(2, '0') + ':' + String(mm % 60).padStart(2, '0');
};
const uid = (() => { let n = 0; return (p) => p + (++n) + '_' + Math.random().toString(36).slice(2, 6); })();

/* ---------------- INGREDIENTS ---------------- */
const ING = {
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
const ING_IDS = Object.keys(ING);
const BASE_IDS = ING_IDS.filter((k) => ING[k].base);
const FLAV_IDS = ING_IDS.filter((k) => ING[k].flav);
const COAT_IDS = ING_IDS.filter((k) => ING[k].coat);
const GRAMS = { sugar:50, cocoa:30, butter:25, gelatin:8, almond:40, honey:30,
  strawberry:18, matcha:14, seasalt:8, hazelnut:15, espresso:12, chili:5,
  lavender:10, yuzu:14, mint:6, goldleaf:2, sourdust:8, darkglaze:10, sprinkles:6, powder:8 };
const SHELF_DAYS = { sugar:40, cocoa:30, butter:24, gelatin:30, almond:26, honey:45,
  strawberry:4, matcha:30, seasalt:60, hazelnut:20, espresso:16, chili:60,
  lavender:26, yuzu:6, mint:5, goldleaf:120, sourdust:12, darkglaze:20, sprinkles:14, powder:20 };
const HUE = { sugar:'#f3ecdd', cocoa:'#5a3620', butter:'#f2d98d', gelatin:'#e6edf2', almond:'#e8d3b0',
  honey:'#e5a12b', strawberry:'#e8425a', matcha:'#7ba05b', seasalt:'#dfe6ea', hazelnut:'#b5793c',
  espresso:'#3b241c', chili:'#d0341c', lavender:'#9b7bd0', yuzu:'#e8c93a', mint:'#7fd6b5',
  goldleaf:'#e6c15a', sourdust:'#f4f2f6', darkglaze:'#2c1a12', sprinkles:'#f0a0c0', powder:'#f7f7f2' };

/* ---------------- TECHNIQUES ---------------- */
const TECH = {
  tempering:  { n:'Tempering',       d:'Crisp shine, +1 tier',        skill:1, cost:20,  tier:1, shelf:1.15, time:1.10, flavor:1, risk:0.04, appeal:0.05 },
  sugarpull:  { n:'Sugar Pulling',   d:'Chewy pull, big appeal',      skill:2, cost:35,  tier:0, shelf:1.00, time:1.30, flavor:0, risk:0.08, appeal:0.25 },
  aeration:   { n:'Aeration / Whip', d:'Light & airy, faster craft',   skill:2, cost:30,  tier:0, shelf:0.90, time:0.70, flavor:0, risk:0.05, appeal:0.15 },
  infusion:   { n:'Infusion',        d:'Deep flavour intensity',      skill:2, cost:30,  tier:0, shelf:1.00, time:1.20, flavor:3, risk:0.03, appeal:0.05 },
  caramel:    { n:'Caramelization', d:'Rich notes, burn risk',        skill:3, cost:40,  tier:0, shelf:1.10, time:1.15, flavor:2, risk:0.10, appeal:0.10 },
  freeze:     { n:'Freeze-Drying',   d:'Huge shelf life (freezer)',    skill:3, cost:60,  tier:1, shelf:3.00, time:1.40, flavor:0, risk:0.05, appeal:0.10, need:'freezer' },
  mirror:     { n:'Mirror Glazing',  d:'Luxury finish, +1 tier',       skill:4, cost:70,  tier:1, shelf:1.05, time:1.10, flavor:0, risk:0.05, appeal:0.30, need:'decor' },
};
const TECH_IDS = Object.keys(TECH);

/* ---------------- CUSTOMER ARCHETYPES ---------------- */
const ARCH = {
  kids:   { n:'Kids',              emoji:'🧒', tags:['Sweet','Sour','Fun'],   budget:[6,15],  patience:22, tier:1, vol:1.35, hue:'#ff9ec4' },
  foodie: { n:'Foodies',           emoji:'🧑‍🍳', tags:['Exotic','Rich','Artisan'], budget:[18,46], patience:45, tier:3, vol:0.85, hue:'#c39bff' },
  office: { n:'Office Workers',    emoji:'💼', tags:['Bitter','Rich'],       budget:[9,19],  patience:14, tier:1, vol:1.15, hue:'#7cc9ff' },
  gift:   { n:'Gift Buyers',       emoji:'🎁', tags:['Luxury'],             budget:[42,95], patience:35, tier:2, vol:0.55, hue:'#ffcf5c' },
  tourist:{ n:'Tourists',          emoji:'🧳', tags:['Exotic','Spicy'],     budget:[15,32], patience:32, tier:2, vol:0.75, hue:'#6ee7a0' },
  health: { n:'Health Conscious',  emoji:'🥗', tags:['Fresh','Bitter'],     budget:[11,24], patience:30, tier:2, vol:0.70, hue:'#7fd6b5' },
};
const ARCH_IDS = Object.keys(ARCH);

/* ---------------- ADVERTS ---------------- */
const ADVERTS = {
  flyer:     { n:'Flyers',           cost:25,  days:3, vol:1.40, margin:1.00, target:['kids','office'], tagBoost:0,   d:'Cheap local reach. Kids + office workers.' },
  social:    { n:'Social Reels',     cost:80,  days:4, vol:1.55, margin:1.00, target:['foodie','tourist'], tagBoost:0.30, d:'Hype for one flavour tag. Foodies + tourists.' },
  coupon:    { n:'Newspaper Coupon', cost:50,  days:5, vol:1.50, margin:0.85, target:null, tagBoost:0,   d:'Volume up, margin down.' },
  influencer:{ n:'Influencer Collab',cost:250, days:3, vol:2.20, margin:1.05, target:['foodie','gift','tourist'], tagBoost:0.40, d:'Massive spike + VIP orders.' },
};

/* ---------------- WEATHER / TRENDS ---------------- */
const WEATHER = {
  hot:    { n:'Hot & Sunny',  icon:'☀️', boost:{ Sour:0.35, Fresh:0.25 }, mult:1.05 },
  rain:   { n:'Rainy',        icon:'🌧️', boost:{ Rich:0.35, Bitter:0.20 },   mult:0.95 },
  cold:   { n:'Cold Snap',    icon:'❄️', boost:{ Rich:0.40, Sweet:0.15 },   mult:0.90 },
  cloud:  { n:'Cloudy',       icon:'☁️', boost:{ Exotic:0.20 },              mult:1.00 },
  festival:{ n:'Sugar Rush Fest', icon:'🎉', boost:{ Fun:0.45, Sweet:0.30 }, mult:1.35 },
};
const WEATHER_IDS = Object.keys(WEATHER);

/* ---------------- MICRO EVENTS ---------------- */
const EVENTS = [
  { id:'inspector', n:'Health Inspector Visit', d:'Cleanliness & no expired stock, or a fine.', kind:'inspect' },
  { id:'critic',    n:'Food Critic Review',      d:'One critic reviews your best sweet. Quality matters.', kind:'critic' },
  { id:'pricewar',  n:'Rival Shop Price War',    d:'Rival cuts prices. Traffic up, price tolerance down.', kind:'war' },
  { id:'festival',  n:'Sugar Rush Festival',     d:'Town event. Sweet demand spikes all day.', kind:'boost' },
];

/* ---------------- UPGRADES ---------------- */
const UPGRADES = {
  case:  { n:'Display Case',  d:'+2 display slots', base:120, step:90, max:3 },
  mixer: { n:'Stand Mixer',   d:'Craft time -25%', base:150, step:110, max:3 },
  freezer:{n:'Freezer Unit',  d:'Unlocks Freeze-Drying', base:220, step:0, max:1 },
  decor: { n:'Shop Decor',    d:'Better ambiance + mirror glazing', base:100, step:80, max:4 },
  pos:   { n:'Cashier POS',   d:'Unlocks auto-cashier', base:90, step:0, max:1 },
};

/* ==================================================================
   STATE
   ================================================================== */
function newState() {
  const s = {
    v: 1,
    phase: PHASE_HOME,        // 'HOME' (Phase 1) -> 'SHOP' (Phase 2) after the lease is paid
    shopOpen: false,
    leasePaid: false,
    rentPerDay: SHOP_RENT,
    phoneOrders: [],          // gentle phone/message orders (home phase + bulk gift orders)
    callAcc: 0, lastCallAt: -999,
    cash: 120, day: 1, clock: OPEN_MIN, rep: 3.0, speed: 1,
    skill: 1, hygiene: 72, xp: 0, satAvg: 50,
    ing: {},              // id -> { lots:[{qty,exp,buy}], price }
    market: {},           // id -> { price, prev, event }
    marketEvent: null,
    recipes: [],          // dynamic recipe list (unbounded)
    stock: {},            // recipeId -> { qty, fresh, tier } (on display)
    pantry: {},           // overflow stock (contract fulfilment only)
    caseSlots: [null, null, null, null, null, null],
    prices: {},           // recipeId -> multiplier 0.5..2.5
    customers: [],
    contracts: [],        // accepted special orders
    offers: [],           // pending special-order offers
    queue: [],            // craft jobs
    adverts: [],          // { type, daysLeft, tag }
    staff: { cashier: 0, baker: 0, cleaner: 0 },
    upgrades: { case: 0, mixer: 0, freezer: 0, decor: 0, pos: 0 },
    weather: 'cloud', trend: '',
    event: null,          // today's micro-event
    hygienePenalty: 0,
    stats: {
      rev: 0, cost: 0, wages: 0, adSpend: 0, waste: 0, served: 0, angry: 0,
      satSum: 0, satCount: 0, tips: 0, dayRev: 0, dayCost: 0, dayWages: 0, dayAd: 0, dayRent: 0, rent: 0,
      dayWaste: 0, dayServed: 0, dayAngry: 0, daySat: 0, daySatN: 0, callsMade: 0, callsDone: 0,
      demo: {}, adRev: {}, days: [],
    },
    settings: { bgm: false, autoCashier: false },
    supplier: null, pendingOrders: [],
    lastEventText: '',
  };
  for (const id of ING_IDS) {
    s.ing[id] = { lots: [], price: ING[id].c };
    s.market[id] = { price: ING[id].c, prev: ING[id].c, delta: 0 };
    s.stats.demo[id] = 0;
  }
  return s;
}

let S = newState();
let CFG = { batch: 3 };

/* ---------------- helpers ---------------- */
function ingQty(id) { return S.ing[id].lots.reduce((a, l) => a + l.qty, 0); }
function ingFresh(id) {
  const lots = S.ing[id].lots;
  if (!lots.length) return 0;
  const soonest = Math.min(...lots.map((l) => l.exp - S.day));
  if (soonest <= 0) return 0;
  if (soonest === 1) return 55;      // stale
  if (soonest === 2) return 80;
  return 100;
}
function ingLotsFresh() { return ING_IDS.every((id) => ingFresh(id) > 0 || ingQty(id) === 0); }

/* ---------------- recipes ---------------- */
function categoryOf(base, flavors, coat) {
  if (coat === 'goldleaf') return 'praline';
  if (base === 'sugar') return flavors.includes('matcha') ? 'hard candy' : 'hard candy';
  if (base === 'cocoa') return 'chocolate';
  if (base === 'butter') return 'pastry';
  if (base === 'gelatin') return 'gummy';
  if (base === 'almond') return 'macaron';
  if (base === 'honey') return 'fudge';
  return 'fudge';
}
function techStat(recipe) {
  let tier = 1, shelf = 1, time = 1, flavor = 0, appeal = 0, risk = 0;
  for (const t of recipe.techniques) {
    const T = TECH[t]; if (!T) continue;
    tier += T.tier; shelf *= T.shelf; time *= T.time; flavor += T.flavor;
    appeal += T.appeal; risk = Math.max(risk, T.risk);
  }
  return { tier: clamp(tier, 1, 5), shelf, time, flavor, appeal, risk };
}
function calcRecipe(base, flavors, coat, techniques, name) {
  const r = {
    id: uid('r'), base, flavors: flavors.slice(), coat, techniques: (techniques || []).slice(),
    name: name || autoName(base, flavors, coat), created: S.day,
  };
  refreshRecipe(r);
  return r;
}
function refreshRecipe(r) {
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
const NAME_A = { sugar:'Sugar', cocoa:'Cocoa', butter:'Butter', gelatin:'Gelly', almond:'Almond', honey:'Honey' };
const NAME_B = { strawberry:'Strawberry', matcha:'Matcha', seasalt:'Sea Salt', hazelnut:'Hazelnut', espresso:'Espresso', chili:'Chili', lavender:'Lavender', yuzu:'Yuzu', mint:'Mint' };
const NAME_C = { goldleaf:'Gilded', sourdust:'Sour', darkglaze:'Glazed', sprinkles:'Sprinkle', powder:'Powdered' };
const CAT_NOUN = { 'hard candy':'Drops', chocolate:'Truffle', pastry:'Horn', gummy:'Bear', macaron:'Macaron', fudge:'Fudge', caramel:'Caramel', praline:'Praline' };
function autoName(base, flavors, coat) {
  const b = NAME_A[base] || 'Sugar';
  const f = flavors.length ? ' ' + NAME_B[flavors[0]] : '';
  const f2 = flavors.length > 1 ? '-' + NAME_B[flavors[1]] : '';
  const c = coat && NAME_C[coat] ? ' ' + NAME_C[coat] : '';
  const noun = CAT_NOUN[categoryOf(base, flavors, coat)] || 'Sweet';
  return b + f + f2 + c + ' ' + noun;
}

const STARTERS = [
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

function seedRecipes() {
  S.recipes = [];
  for (const [nm, b, f, c, t] of STARTERS) {
    const r = calcRecipe(b, f, c, t, nm);
    S.prices[r.id] = 1.0;
    S.recipes.push(r);
  }
}

/* ==================================================================
   AUDIO — procedural Web Audio
   ================================================================== */
const Audio = (() => {
  let ctx = null, master = null, bgmTimer = null, bgmOn = false;
  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.35; master.connect(ctx.destination);
    return ctx;
  }
  function resume() { const c = ensure(); if (c && c.state === 'suspended') c.resume(); }
  function tone(freq, dur, type, vol, delay, glide) {
    const c = ensure(); if (!c) return;
    const t0 = c.currentTime + (delay || 0);
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
    if (glide) o.frequency.exponentialRampToValueAtTime(Math.max(40, glide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.25, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.03);
  }
  function noise(dur, vol, hp, delay) {
    const c = ensure(); if (!c) return;
    const t0 = c.currentTime + (delay || 0);
    const n = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, n, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = c.createBufferSource(); s.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp || 1200;
    const g = c.createGain(); g.gain.setValueAtTime(vol || 0.12, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t0);
  }
  const api = {
    unlock() { resume(); },
    cash() { tone(1320, 0.09, 'square', 0.16); tone(1760, 0.16, 'square', 0.13, 0.07); tone(2640, 0.2, 'sine', 0.08, 0.14); },
    pour() { noise(0.28, 0.10, 2600); tone(520, 0.2, 'sine', 0.06, 0.02, 900); },
    timer() { tone(880, 0.1, 'triangle', 0.18); tone(660, 0.14, 'triangle', 0.16, 0.14); },
    chime() { tone(660, 0.14, 'sine', 0.14); tone(990, 0.18, 'sine', 0.12, 0.1); tone(1320, 0.2, 'sine', 0.09, 0.2); },
    angry() { tone(220, 0.22, 'sawtooth', 0.14, 0, 110); },
    click() { tone(440, 0.05, 'square', 0.07); },
    bad() { tone(180, 0.25, 'sawtooth', 0.12, 0, 120); },
    good() { tone(523, 0.1, 'triangle', 0.16); tone(659, 0.1, 'triangle', 0.16, 0.09); tone(784, 0.22, 'triangle', 0.16, 0.18); },
    bgm(on) {
      bgmOn = on; S.settings.bgm = on;
      if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; }
      if (!on) return;
      const seq = [392, 523, 659, 523, 440, 523, 659, 784];
      let i = 0;
      bgmTimer = setInterval(() => {
        if (!bgmOn) return;
        const f = seq[i % seq.length]; i++;
        tone(f, 0.22, 'triangle', 0.05);
        tone(f / 2, 0.26, 'sine', 0.035, 0.02);
      }, 340);
    },
    toggleBgm() { api.bgm(!bgmOn); return bgmOn; },
    isBgm() { return bgmOn; },
  };
  return api;
})();

/* ==================================================================
   PERSISTENCE
   ================================================================== */
function saveGame() {
  try {
    const data = JSON.stringify(S);
    localStorage.setItem(SAVE_KEY, data);
    return true;
  } catch (e) { return false; }
}
function migrateSave(o) {
  if (!o || o.v !== 1) throw new Error('bad save');
  /* --- phase-gate migration: never accept an invalid SHOP state --- */
  if (o.phase !== PHASE_SHOP && o.phase !== PHASE_HOME) {
    // legacy save from before the phase gate: keep real shop progress, otherwise start at home
    const shopProgress = (o.adverts && o.adverts.length) || (o.customers && o.customers.length) ||
      (o.stock && Object.keys(o.stock).some((k) => o.stock[k] && o.stock[k].qty > 0));
    o.phase = shopProgress ? PHASE_SHOP : PHASE_HOME;
    o.shopOpen = o.phase === PHASE_SHOP;
  }
  if (o.phase === PHASE_SHOP && o.shopOpen !== true) {
    // invalid: claims SHOP without the shopOpened flag -> reset to home, keep money & bakes
    o.phase = PHASE_HOME;
    o.shopOpen = false;
    o.leasePaid = false;
  }
  if (o.phase === PHASE_HOME) {
    o.shopOpen = false;
    o.customers = [];                       // no walk-ins before the shop opens
  }
  o.phoneOrders = o.phoneOrders || [];
  o.rentPerDay = o.rentPerDay || SHOP_RENT;
  o.callAcc = o.callAcc || 0;
  return o;
}
function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const o = migrateSave(JSON.parse(raw));
    const base = newState();
    S = Object.assign(base, o);
    for (const id of ING_IDS) {
      if (!S.ing[id]) S.ing[id] = { lots: [], price: ING[id].c };
      if (!S.market[id]) S.market[id] = { price: ING[id].c, prev: ING[id].c, delta: 0 };
    }
    S.customers = [];
    S.queue = S.queue || [];
    ensureFirstCall();          // the phone board always starts with one friendly call
    return true;
  } catch (e) { return false; }
}
function exportSave() {
  const blob = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'sweet-tycoon-day' + S.day + '.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
function importSave(text) {
  const o = migrateSave(JSON.parse(text));
  S = Object.assign(newState(), o);
  for (const id of ING_IDS) {
    if (!S.ing[id]) S.ing[id] = { lots: [], price: ING[id].c };
    if (!S.market[id]) S.market[id] = { price: ING[id].c, prev: ING[id].c, delta: 0 };
  }
  S.customers = [];
  ensureFirstCall();
  saveGame();
}
function resetGame() {
  S = newState();
  seedRecipes();
  S.caseSlots = new Array(4).fill(null);
  refreshMarket(true);
  ensureFirstCall();          // a fresh game starts with one friendly call on the board
}
