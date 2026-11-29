/* Sweet Tycoon — customer archetypes and marketing campaigns. */
export const ARCH = {
  kids:   { n:'Kids',              emoji:'🧒', tags:['Sweet','Sour','Fun'],   budget:[6,15],  patience:22, tier:1, vol:1.35, hue:'#ff9ec4' },
  foodie: { n:'Foodies',           emoji:'🧑‍🍳', tags:['Exotic','Rich','Artisan'], budget:[18,46], patience:45, tier:3, vol:0.85, hue:'#c39bff' },
  office: { n:'Office Workers',    emoji:'💼', tags:['Bitter','Rich'],       budget:[9,19],  patience:14, tier:1, vol:1.15, hue:'#7cc9ff' },
  gift:   { n:'Gift Buyers',       emoji:'🎁', tags:['Luxury'],             budget:[42,95], patience:35, tier:2, vol:0.55, hue:'#ffcf5c' },
  tourist:{ n:'Tourists',          emoji:'🧳', tags:['Exotic','Spicy'],     budget:[15,32], patience:32, tier:2, vol:0.75, hue:'#6ee7a0' },
  health: { n:'Health Conscious',  emoji:'🥗', tags:['Fresh','Bitter'],     budget:[11,24], patience:30, tier:2, vol:0.70, hue:'#7fd6b5' },
};
export const ARCH_IDS = Object.keys(ARCH);

/* ---------------- ADVERTS ---------------- */
export const ADVERTS = {
  flyer:     { n:'Flyers',           cost:25,  days:3, vol:1.40, margin:1.00, target:['kids','office'], tagBoost:0,   d:'Cheap local reach. Kids + office workers.' },
  social:    { n:'Social Reels',     cost:80,  days:4, vol:1.55, margin:1.00, target:['foodie','tourist'], tagBoost:0.30, d:'Hype for one flavour tag. Foodies + tourists.' },
  coupon:    { n:'Newspaper Coupon', cost:50,  days:5, vol:1.50, margin:0.85, target:null, tagBoost:0,   d:'Volume up, margin down.' },
  influencer:{ n:'Influencer Collab',cost:250, days:3, vol:2.20, margin:1.05, target:['foodie','gift','tourist'], tagBoost:0.40, d:'Massive spike + VIP orders.' },
};
