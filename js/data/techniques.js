/* Sweet Tycoon — baking techniques and their effects on quality, time and risk. */
export const TECH = {
  tempering:  { n:'Tempering',       d:'Crisp shine, +1 tier',        skill:1, cost:20,  tier:1, shelf:1.15, time:1.10, flavor:1, risk:0.04, appeal:0.05 },
  sugarpull:  { n:'Sugar Pulling',   d:'Chewy pull, big appeal',      skill:2, cost:35,  tier:0, shelf:1.00, time:1.30, flavor:0, risk:0.08, appeal:0.25 },
  aeration:   { n:'Aeration / Whip', d:'Light & airy, faster craft',   skill:2, cost:30,  tier:0, shelf:0.90, time:0.70, flavor:0, risk:0.05, appeal:0.15 },
  infusion:   { n:'Infusion',        d:'Deep flavour intensity',      skill:2, cost:30,  tier:0, shelf:1.00, time:1.20, flavor:3, risk:0.03, appeal:0.05 },
  caramel:    { n:'Caramelization', d:'Rich notes, burn risk',        skill:3, cost:40,  tier:0, shelf:1.10, time:1.15, flavor:2, risk:0.10, appeal:0.10 },
  freeze:     { n:'Freeze-Drying',   d:'Huge shelf life (freezer)',    skill:3, cost:60,  tier:1, shelf:3.00, time:1.40, flavor:0, risk:0.05, appeal:0.10, need:'freezer' },
  mirror:     { n:'Mirror Glazing',  d:'Luxury finish, +1 tier',       skill:4, cost:70,  tier:1, shelf:1.05, time:1.10, flavor:0, risk:0.05, appeal:0.30, need:'decor' },
};
export const TECH_IDS = Object.keys(TECH);
