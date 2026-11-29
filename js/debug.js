/* Sweet Tycoon — the debug/automation surface used by the test suite. */
import { ING } from './data/ingredients.js';
import { FX } from './sim/effects.js';
import { TECH } from './data/techniques.js';
import { ARCH, ADVERTS } from './data/customers.js';
import { S } from './state.js';
import { ingFresh, ingQty } from './state.js';
import { View } from './view/renderer.js';
import { buildScene } from './ui/scene.js';
import { refresh, renderPanel } from './ui/panels.js';
import { updateHUD } from './ui/hud.js';
import { exportSave, importSave, loadGame, resetGame, saveGame } from './storage.js';
import { refreshRecipe } from './recipes.js';
import { ensureFirstCall, generatePhoneOrder } from './sim/phone.js';
import { canDeliver, deliverContract, generateOffer } from './sim/shop.js';
import { craftCost, haveIngredients, queueCraft } from './sim/crafting.js';
import { endDay } from './sim/day.js';
import { bestMatch, serveCustomer } from './sim/serving.js';
import { elasticity, priceOf, demandMult } from './sim/pricing.js';
import { spawnCustomer } from './sim/demand.js';
import { stageH, stageW } from './dom.js';

export function installDebugSurface() {
  Object.defineProperty(window, 'S', { get: () => S, configurable: true });
  window.FX = FX;
  window.ING = ING; window.TECH = TECH; window.ARCH = ARCH; window.ADVERTS = ADVERTS;
  window.__G = {
    get state() { return S; },
    refresh, renderPanel, updateHUD, saveGame, loadGame, resetGame,
    refreshRecipe, generatePhoneOrder, ensureFirstCall,
    queueCraft, serveCustomer, canDeliver, deliverContract, priceOf, elasticity,
    craftCost, haveIngredients, endDay, generateOffer, ingQty, ingFresh, bestMatch, demandMult, spawnCustomer,
    importSave, exportSave,
    scene: () => buildScene(), view: View, size: () => [stageW(), stageH()], sceneProbe: () => buildScene(), three: () => View.threeLib(),
  };
}
