/* Sweet Tycoon — base formulas: real pastry/confectionery recipes, grams of each staple per unit sold.
 * Ratios follow the classic versions (shortbread 3:2:1, macaron almond:sugar:white, ganache 2:1, gummy gelatin+sugar+syrup).
 * cat = icon style, tier = starting star rating, time = bake-time factor, shelf = base shelf days. */
export const FORMULAS = {
  shortbread:   { n:'Shortbread',          noun:'Shortbread', cat:'pastry',     tier:1, time:1.00, shelf:30, hue:'#e9c98a', d:'Flour, butter and sugar at 3 : 2 : 1.',        ings:{ flour:36, butter:24, sugar:12 } },
  cookie:       { n:'Cookie Dough',        noun:'Cookie',     cat:'pastry',     tier:1, time:1.00, shelf:20, hue:'#d9a566', d:'Creamed butter and two sugars, egg, flour.',    ings:{ flour:28, butter:16, sugar:10, brownsugar:8, eggs:8, bakingpowder:1 } },
  brownie:      { n:'Brownie Batter',      noun:'Brownie',    cat:'fudge',      tier:2, time:1.15, shelf:25, hue:'#4a2c1c', d:'Melted chocolate and butter, sugar, eggs.',      ings:{ flour:12, sugar:20, butter:18, eggs:14, cocoa:8, darkchoc:14 } },
  cupcake:      { n:'Sponge Batter',       noun:'Cupcake',    cat:'pastry',     tier:1, time:1.05, shelf:14, hue:'#f2d98d', d:'Equal weights of flour, sugar, butter and eggs.', ings:{ flour:22, sugar:20, butter:20, eggs:20, milk:6, bakingpowder:1 } },
  eclair:       { n:'Choux + Cream',       noun:'Eclair',     cat:'pastry',     tier:2, time:1.30, shelf:8,  hue:'#ecc989', d:'Choux paste (flour, butter, eggs, milk) with cream.', ings:{ flour:14, butter:12, eggs:22, milk:18, sugar:2, cream:25 } },
  macaron:      { n:'Macaron Shells',      noun:'Macaron',    cat:'macaron',    tier:2, time:1.35, shelf:14, hue:'#e8d3b0', d:'Almond flour, sugar and whipped egg white.',     ings:{ almond:30, sugar:32, eggwhite:22 } },
  meringue:     { n:'Meringue',            noun:'Meringue',   cat:'macaron',    tier:1, time:1.20, shelf:40, hue:'#f6f1e2', d:'Egg white whipped with about twice its weight in sugar.', ings:{ eggwhite:30, sugar:58 } },
  darktruffle:  { n:'Dark Ganache',        pre:'Dark Chocolate', noun:'Truffle', cat:'chocolate', tier:2, time:1.10, shelf:24, hue:'#4a2c1c', d:'Dark chocolate and cream, roughly 2 : 1.', ings:{ darkchoc:28, cream:16 } },
  milktruffle:  { n:'Milk Ganache',        pre:'Milk Chocolate', noun:'Truffle', cat:'chocolate', tier:2, time:1.10, shelf:22, hue:'#7a4a2c', d:'Milk chocolate and cream, 2 : 1.',        ings:{ milkchoc:28, cream:14 } },
  whitetruffle: { n:'White Ganache',       pre:'White Chocolate', noun:'Truffle', cat:'chocolate', tier:2, time:1.10, shelf:20, hue:'#f3e6c4', d:'White chocolate and cream, 3 : 1.',      ings:{ whitechoc:30, cream:10 } },
  caramel:      { n:'Soft Caramel',        noun:'Caramel',    cat:'caramel',    tier:2, time:1.20, shelf:30, hue:'#c98a3a', d:'Cooked sugar, glucose, butter and cream.',        ings:{ sugar:30, butter:16, cream:20, glucose:6 } },
  fudge:        { n:'Milk Fudge',          noun:'Fudge',      cat:'fudge',      tier:1, time:1.00, shelf:30, hue:'#9a6a3c', d:'Sugar, butter and milk boiled to soft ball, chocolate stirred in.', ings:{ sugar:30, butter:14, milk:14, milkchoc:16 } },
  gummy:        { n:'Gummy Mix',           noun:'Gummies',    cat:'gummy',      tier:1, time:1.00, shelf:40, hue:'#e6edf2', d:'Gelatin set in sugar and glucose syrup.',        ings:{ gelatin:8, sugar:26, glucose:16 } },
  hardcandy:    { n:'Hard Candy',          noun:'Drops',      cat:'hard candy', tier:1, time:0.95, shelf:60, hue:'#f3ecdd', d:'Sugar and glucose cooked to hard crack.',        ings:{ sugar:42, glucose:16 } },
  nougat:       { n:'White Nougat',        noun:'Nougat',     cat:'fudge',      tier:2, time:1.25, shelf:40, hue:'#f4ead2', d:'Honey and sugar syrup whipped into egg white.',   ings:{ honey:20, sugar:24, eggwhite:10, glucose:8 } },
  marshmallow:  { n:'Marshmallow',         noun:'Marshmallow',cat:'gummy',      tier:1, time:1.10, shelf:20, hue:'#f6f1e8', d:'Gelatin and hot sugar syrup whipped light.',      ings:{ gelatin:6, sugar:26, glucose:14, eggwhite:6 } },
  mochi:        { n:'Mochi Dough',         noun:'Mochi',      cat:'gummy',      tier:2, time:1.20, shelf:8,  hue:'#f4efe4', d:'Glutinous rice flour steamed with sugar.',        ings:{ riceflour:24, sugar:16, glucose:4 } },
};
export const FORMULA_IDS = Object.keys(FORMULAS);
/* old saves stored a single base ingredient: map it to the closest real formula */
export const LEGACY_BASE = { sugar:'hardcandy', cocoa:'darktruffle', butter:'shortbread', gelatin:'gummy', almond:'macaron', honey:'nougat' };
