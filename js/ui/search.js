/* Sweet Tycoon — shared search helpers for the Kitchen and Market: forgiving matcher, search bar, empty state, in-place sync. */
import { esc } from '../utils.js';

/* lower-case, accent-free text so "Crème" finds "creme" */
export function norm(s) { return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }

/* true when a and b are one edit apart (substitute, insert, delete or swap two neighbours) */
function oneEdit(a, b) {
  const la = a.length, lb = b.length;
  if (a === b) return true;
  if (Math.abs(la - lb) > 1) return false;
  let i = 0;
  while (i < la && i < lb && a[i] === b[i]) i++;
  if (la === lb) {
    if (a.slice(i + 1) === b.slice(i + 1)) return true;
    return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
  }
  const s = la < lb ? a : b, l = la < lb ? b : a;
  return s.slice(i) === l.slice(i + 1);
}

/* matcher(query) -> (haystack) => boolean, or null for an empty query.
   Every word of the query must appear in the haystack as a substring; words of 4+ letters also forgive one typo. */
export function matcher(query) {
  const words = norm(query).split(/[^a-z0-9]+/).filter(Boolean);
  if (!words.length) return null;
  return (hay) => {
    const h = norm(hay);
    let tokens = null;
    return words.every((w) => {
      if (h.includes(w)) return true;
      if (w.length < 4) return false;
      if (!tokens) tokens = h.split(/[^a-z0-9]+/);
      return tokens.some((t) => t.length >= 3 && oneEdit(w, t));
    });
  };
}

/* "Showing 6 of 24 recipes" */
export function countText(shown, total, noun) {
  return 'Showing ' + shown + ' of ' + total + ' ' + (total === 1 ? noun.replace(/s$/, '') : noun);
}

/* sticky search bar: input with inline clear button, one-tap filter chips and a live match counter.
   o = { id, value, placeholder, label, clearAct, chipAct, chips:[[key,label]], current, countId, count } */
export function searchBarHTML(o) {
  return '<div class="sbar"><div class="srow"><div class="sfield">' +
    '<span class="sico" aria-hidden="true">🔍</span>' +
    '<input type="text" id="' + o.id + '" class="sinput" maxlength="40" inputmode="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false" ' +
      'placeholder="' + esc(o.placeholder) + '" aria-label="' + esc(o.label) + '" value="' + esc(o.value) + '">' +
    '<button type="button" class="sclear" data-act="' + o.clearAct + '" aria-label="Clear search"' + (o.value ? '' : ' hidden') + '>×</button>' +
    '</div>' +
    '<div class="schips" role="group" aria-label="Quick filters">' +
    o.chips.map(([k, n]) => '<button type="button" class="chipbtn sm' + (o.current === k ? ' on' : '') + '" data-act="' + o.chipAct + '" data-v="' + k + '" aria-pressed="' + (o.current === k) + '">' + n + '</button>').join('') +
    '</div></div>' +
    '<div class="scount" id="' + o.countId + '" aria-live="polite">' + esc(o.count) + '</div></div>';
}

/* zero matches: say why and offer one tap back to the full list */
export function emptyStateHTML(noun, query, resetAct) {
  const q = query.trim();
  return '<div class="card sempty"><div class="empty">' +
    (q ? 'No ' + noun + ' match “' + esc(q) + '”' : 'No ' + noun + ' fit these filters') + '</div>' +
    '<button type="button" class="btn gold" data-act="' + resetAct + '">Reset Filters</button></div>';
}

/* update what the search bar shows without touching the input itself, so focus and caret survive */
export function syncBar(o) {
  const cnt = document.getElementById(o.countId);
  if (cnt) cnt.textContent = o.count;
  const inp = document.getElementById(o.id);
  if (inp) {
    if (inp.value !== o.value) inp.value = o.value;
    const clr = inp.parentElement.querySelector('.sclear');
    if (clr) clr.hidden = !o.value;
  }
  document.querySelectorAll('[data-act="' + o.chipAct + '"]').forEach((b) => {
    const on = b.getAttribute('data-v') === o.current;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
  });
}
