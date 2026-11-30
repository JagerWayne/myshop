/* Sweet Tycoon — action dispatch: one handler per data-act attribute value. */
import { panelActions } from './actions-panel.js';
import { counterActions } from './actions-counter.js';
import { kitchenActions } from './actions-kitchen.js';
import { shopActions } from './actions-shop.js';
import { cookingActions } from './cooking-minigame.js';

const ACTIONS = { ...panelActions, ...counterActions, ...kitchenActions, ...shopActions, ...cookingActions };

export function onAction(act, el) {
  const fn = ACTIONS[act];
  if (fn) fn(el);
}
