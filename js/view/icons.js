/* Sweet Tycoon — the procedural sweet icon: body, coating, gloss and tier stars. */
import { cv, rrect, shade, withAlpha } from './canvas.js';
import { rnd } from '../utils.js';

const iconCache = new Map();

export function sweetIcon(recipe, size) {
  size = size || 72;
  const key = recipe.id + ':' + size + ':' + recipe.coat + ':' + recipe.base + ':' + (recipe.colors ? recipe.colors.a : '') + ':' + recipe.tier;
  if (iconCache.has(key)) return iconCache.get(key);
  const c = cv(size, size), x = c.getContext('2d'), S1 = size;
  const col = recipe.colors;
  x.clearRect(0, 0, S1, S1);
  const cx = S1 / 2, cy = S1 / 2;
  const cat = recipe.category;

  // soft drop shadow
  x.save(); x.globalAlpha = 0.25; x.fillStyle = '#000';
  x.beginPath(); x.ellipse(cx, S1 * 0.86, S1 * 0.32, S1 * 0.07, 0, 0, 7); x.fill(); x.restore();

  const drawBody = () => {
    x.fillStyle = col.a;
    x.strokeStyle = withAlpha(shade(col.a, -60), 0.85); x.lineWidth = Math.max(1, S1 * 0.035);
    switch (cat) {
      case 'hard candy': {
        x.beginPath();
        x.moveTo(cx, cy - S1 * 0.22); x.lineTo(cx + S1 * 0.24, cy); x.lineTo(cx, cy + S1 * 0.22); x.lineTo(cx - S1 * 0.24, cy);
        x.closePath(); x.fill(); x.stroke();
        x.strokeStyle = withAlpha(shade(col.a, 40), 0.8); x.lineWidth = S1 * 0.02;
        x.beginPath(); x.moveTo(cx - S1 * 0.1, cy - S1 * 0.09); x.lineTo(cx + S1 * 0.02, cy + S1 * 0.03); x.stroke();
        break;
      }
      case 'chocolate': {
        rrect(x, cx - S1 * 0.26, cy - S1 * 0.28, S1 * 0.52, S1 * 0.56, S1 * 0.05); x.fill(); x.stroke();
        x.strokeStyle = withAlpha(shade(col.a, 45), 0.65); x.lineWidth = S1 * 0.03;
        for (let i = 1; i < 4; i++) {
          x.beginPath(); x.moveTo(cx - S1 * 0.26, cy - i * S1 * 0.12); x.lineTo(cx + S1 * 0.26, cy - i * S1 * 0.12); x.stroke();
        }
        break;
      }
      case 'pastry': {
        x.beginPath(); x.moveTo(cx - S1 * 0.3, cy + S1 * 0.26);
        x.quadraticCurveTo(cx - S1 * 0.34, cy - S1 * 0.2, cx, cy - S1 * 0.26);
        x.quadraticCurveTo(cx + S1 * 0.34, cy - S1 * 0.2, cx + S1 * 0.3, cy + S1 * 0.26);
        x.closePath(); x.fill(); x.stroke();
        break;
      }
      case 'gummy': {
        x.beginPath(); x.arc(cx, cy + S1 * 0.06, S1 * 0.2, 0, 7); x.fill(); x.stroke();
        x.beginPath(); x.arc(cx - S1 * 0.15, cy - S1 * 0.13, S1 * 0.075, 0, 7); x.fill(); x.stroke();
        x.beginPath(); x.arc(cx + S1 * 0.15, cy - S1 * 0.13, S1 * 0.075, 0, 7); x.fill(); x.stroke();
        break;
      }
      case 'macaron': {
        x.beginPath(); x.ellipse(cx, cy - S1 * 0.14, S1 * 0.22, S1 * 0.11, 0, 0, 7); x.fill(); x.stroke();
        x.fillStyle = shade(col.b, 20);
        x.beginPath(); x.ellipse(cx, cy - S1 * 0.02, S1 * 0.2, S1 * 0.06, 0, 0, 7); x.fill();
        x.fillStyle = col.a;
        x.beginPath(); x.ellipse(cx, cy + S1 * 0.12, S1 * 0.22, S1 * 0.11, 0, 0, 7); x.fill(); x.stroke();
        break;
      }
      case 'fudge': {
        rrect(x, cx - S1 * 0.24, cy - S1 * 0.22, S1 * 0.48, S1 * 0.44, S1 * 0.05); x.fill(); x.stroke();
        x.fillStyle = withAlpha(shade(col.c, -20), 0.85);
        for (let i = 0; i < 5; i++) {
          x.beginPath(); x.arc(cx + rnd(-S1 * 0.16, S1 * 0.16), cy + rnd(-S1 * 0.13, S1 * 0.13), S1 * 0.026, 0, 7); x.fill();
        }
        break;
      }
      case 'caramel': {
        x.beginPath();
        for (let i = 0; i <= 40; i++) {
          const a = (i / 40) * Math.PI * 4, rr = S1 * (0.05 + 0.017 * i);
          const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr * 0.85;
          i ? x.lineTo(px, py) : x.moveTo(px, py);
        }
        x.closePath(); x.fill(); x.stroke();
        break;
      }
      case 'praline': {
        x.beginPath(); x.arc(cx, cy, S1 * 0.27, 0, 7); x.fill(); x.stroke();
        x.fillStyle = withAlpha('#ffd76a', 0.9);
        for (let i = 0; i < 7; i++) {
          x.beginPath(); x.arc(cx + rnd(-S1 * 0.16, S1 * 0.16), cy + rnd(-S1 * 0.16, S1 * 0.16), S1 * 0.02, 0, 7); x.fill();
        }
        break;
      }
      default: {
        x.beginPath(); x.arc(cx, cy, S1 * 0.26, 0, 7); x.fill(); x.stroke();
      }
    }
  };
  drawBody();

  // coating
  x.save();
  if (recipe.coat === 'sprinkles') {
    x.fillStyle = '#ff9ecb';
    for (let i = 0; i < 10; i++) {
      x.save(); x.translate(cx + rnd(-S1 * 0.2, S1 * 0.2), cy + rnd(-S1 * 0.2, S1 * 0.2)); x.rotate(rnd(0, 3));
      x.fillRect(-S1 * 0.03, -S1 * 0.012, S1 * 0.06, S1 * 0.024); x.restore();
    }
  } else if (recipe.coat === 'goldleaf') {
    x.globalCompositeOperation = 'overlay';
    const g = x.createLinearGradient(cx - S1 * 0.3, cy - S1 * 0.3, cx + S1 * 0.3, cy + S1 * 0.3);
    g.addColorStop(0, 'rgba(255,240,170,.95)'); g.addColorStop(0.5, 'rgba(255,200,60,.35)'); g.addColorStop(1, 'rgba(255,245,200,.9)');
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, S1 * 0.3, 0, 7); x.fill();
  } else if (recipe.coat === 'sourdust') {
    x.globalAlpha = 0.85; x.fillStyle = '#ffffff';
    for (let i = 0; i < 22; i++) {
      x.beginPath(); x.arc(cx + rnd(-S1 * 0.22, S1 * 0.22), cy + rnd(-S1 * 0.22, S1 * 0.22), S1 * 0.015, 0, 7); x.fill();
    }
  } else if (recipe.coat === 'darkglaze') {
    const g = x.createLinearGradient(cx - S1 * 0.2, cy - S1 * 0.28, cx + S1 * 0.2, cy + S1 * 0.26);
    g.addColorStop(0, 'rgba(255,255,255,.45)'); g.addColorStop(0.35, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, S1 * 0.28, 0, 7); x.fill();
  } else if (recipe.coat && recipe.coat !== 'powder') {   // any other finish: a speckled coat in its own colour
    x.globalAlpha = 0.8; x.fillStyle = col.c;
    for (let i = 0; i < 16; i++) {
      x.beginPath(); x.arc(cx + rnd(-S1 * 0.2, S1 * 0.2), cy + rnd(-S1 * 0.2, S1 * 0.2), S1 * 0.025, 0, 7); x.fill();
    }
  } else if (recipe.coat === 'powder') {
    x.globalAlpha = 0.55; x.fillStyle = '#ffffff';
    x.beginPath(); x.arc(cx, cy, S1 * 0.29, 0, 7); x.fill();
  }
  x.restore();

  // glossy highlight
  x.save(); x.globalAlpha = 0.55; x.fillStyle = '#ffffff';
  x.beginPath(); x.ellipse(cx - S1 * 0.1, cy - S1 * 0.15, S1 * 0.07, S1 * 0.045, -0.6, 0, 7); x.fill(); x.restore();

  // tier stars
  const stars = recipe.tier || 1;
  x.font = 'bold ' + Math.round(S1 * 0.16) + 'px sans-serif'; x.textAlign = 'center';
  x.fillStyle = '#ffd45e'; x.strokeStyle = 'rgba(0,0,0,.6)'; x.lineWidth = 2;
  for (let i = 0; i < stars; i++) {
    const sx = cx - ((stars - 1) * S1 * 0.12) / 2 + i * S1 * 0.12, sy = S1 - S1 * 0.12;
    x.strokeText('★', sx, sy); x.fillText('★', sx, sy);
  }
  iconCache.set(key, c);
  return c;
}
