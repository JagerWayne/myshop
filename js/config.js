/* Sweet Tycoon — global tuning constants shared by every module. */
export const SAVE_KEY = 'sweet_tycoon_save_v1';
export const OPEN_MIN = 8 * 60, CLOSE_MIN = 23 * 60;   // working day 08:00 -> 23:00: nothing may be baked that cannot finish by 11 pm
export const MIN_PER_SEC = 1;                           // game minutes per real second @1x (1 s = 1 min, a trading day is 14 real minutes)
export const SPAWN_CAP = 12;

/* ---- PHASES ---- */
export const PHASE_HOME = 'HOME';        // Phase 1: relaxed home kitchen, phone orders only
export const PHASE_SHOP = 'SHOP';        // Phase 2: retail shop open, walk-in customers + adverts
export const SHOP_LEASE = 200;           // lease cost to open the retail shop
export const SHOP_RENT = 80;             // daily rent once the shop is open
export const MAX_CALLS = 3;              // gentle phone board: at most 3 live calls
export const CALL_INTERVAL = 210;        // game minutes between gentle phone calls
export const CASE_CAP = 24;              // units a display slot can hold
