/* Sweet Tycoon — cached data URLs for the generated sweet icons. */
import { sweetIcon } from '../view/icons.js';

const urlCache = new Map();
export function iconURL(recipe, size) {
  const key = recipe.id + ':' + size + ':' + recipe.tier;
  if (urlCache.has(key)) return urlCache.get(key);
  const u = sweetIcon(recipe, size || 72).toDataURL();
  urlCache.set(key, u);
  return u;
}
