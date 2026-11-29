/* Sweet Tycoon — floating feedback particles in shop space. */
import { textCanvas } from '../view/canvas.js';
import { bubbleCanvas } from '../view/characters.js';

export const FX = [];   // floating particles in shop space

export function addFloat(text, color, x, y, w, h) {
  FX.push({ canvas: textCanvas(text, color, h ? h * 0.62 : 18, w || 96, h || 34), x, y, vy: -34, life: 1.2, max: 1.2, kind: 'text' });
}
export function addBubble(kind, x, y) {
  FX.push({ canvas: bubbleCanvas(kind, 30), x, y, vy: -16, life: 1.4, max: 1.4, kind: 'bubble' });
}
