/* Sweet Tycoon — the HUD: money, reputation, clock, phase, weather and speed. */
import { WEATHER } from '../data/world.js';
import { PHASE_HOME } from '../config.js';
import { S } from '../state.js';
import { clockStr, money0 } from '../utils.js';
import { $ } from '../dom.js';
import { Audio } from '../audio.js';
import { activeCalls } from '../sim/phone.js';
import { isRushHour } from '../sim/demand.js';

export function updateHUD() {
  $('chipCash').textContent = money0(S.cash);
  $('chipRep').textContent = '★ ' + S.rep.toFixed(1);
  $('chipClock').textContent = 'Day ' + S.day + ' · ' + clockStr(S.clock);
  const home = S.phase === PHASE_HOME;
  const phaseChip = $('chipPhase');
  if (phaseChip) {
    phaseChip.innerHTML = home ? '🏠<span class="wn"> HOME</span>' : '🏪<span class="wn"> SHOP</span>';
    phaseChip.className = 'chip ' + (home ? 'rep' : 'money');
    phaseChip.style.display = home ? '' : 'none';   // shop phase is obvious from the storefront
  }
  const nCalls = activeCalls().length;
  $('qCallsV').textContent = nCalls;
  $('chipCalls').classList.toggle('hot', nCalls > 0);
  $('qListV').textContent = (S.shopList || []).length;
  $('quickList').classList.toggle('hot', (S.shopList || []).length > 0);
  const hm = $('hudMarketN'), nList = (S.shopList || []).length;
  hm.textContent = nList; hm.hidden = !nList;
  const cashEl = $('chipCash'), cashTxt = money0(S.cash);
  if (cashEl.textContent !== cashTxt && cashEl.dataset.prev !== undefined) { cashEl.classList.remove('pop'); void cashEl.offsetWidth; cashEl.classList.add('pop'); }
  cashEl.dataset.prev = cashTxt;
  const net = S.stats.dayRev - S.stats.dayCost - S.stats.dayWages - S.stats.dayAd - S.stats.dayRent;
  const t = $('tickProfit');
  t.innerHTML = 'P&amp;L <b class="' + (net < 0 ? 'neg' : '') + '">' + (net >= 0 ? '+' : '') + money0(net) + '</b>';
  const w = WEATHER[S.weather] || WEATHER.cloud;
  $('tickWeather').innerHTML = w.icon + '<span class="wn"> ' + w.n + '</span>';
  $('tickWeather').title = w.n;
  // alert ribbon: rush hour, trending flavour tag and today's event, each its own pill
  const alerts = [];
  if (isRushHour()) alerts.push('<span class="pill r">🔥 ' + (S.clock < 14 * 60 ? 'LUNCH RUSH' : 'AFTER-SCHOOL') + '</span>');
  if (S.trend) alerts.push('<span class="pill v">📈 Trend: ' + S.trend + '</span>');
  if (S.event) alerts.push('<span class="pill y">⚡ ' + S.event.n + '</span>');
  const ribbon = $('hudAlerts'), html = alerts.join('');
  if (ribbon.dataset.k !== html) { ribbon.dataset.k = html; ribbon.innerHTML = html; ribbon.hidden = !alerts.length; }
  const hygChip = $('tickHyg');
  if (hygChip) {
    const hygHTML = '🧼<span class="lbl"> Hygiene</span> ' + Math.round(S.hygiene) + '%';   // the only writer of #tickHyg
    if (hygChip.dataset.k !== hygHTML) { hygChip.dataset.k = hygHTML; hygChip.innerHTML = hygHTML; }
    hygChip.title = 'Hygiene ' + Math.round(S.hygiene) + '%';
    hygChip.classList.toggle('low', S.hygiene < 40);
    hygChip.style.display = home ? 'none' : '';   // hygiene is a shop metric
  }
  const bgm = Audio.isBgm(), sfx = S.settings.sfx !== false;
  const mus = $('chipAudio'), fx = $('chipSfx');
  mus.textContent = bgm ? '♫' : '♪'; mus.classList.toggle('on', bgm); mus.setAttribute('aria-pressed', String(bgm));
  mus.title = mus.getAttribute('aria-label') + (bgm ? ': on' : ': off');
  fx.textContent = sfx ? '🔊' : '🔇'; fx.classList.toggle('on', sfx); fx.setAttribute('aria-pressed', String(sfx));
  fx.title = fx.getAttribute('aria-label') + (sfx ? ': on' : ': off');
  $('fullListN').textContent = (S.shopList || []).length;
  const sp = document.querySelectorAll('#speedBox button');
  sp.forEach((b) => b.classList.toggle('on', +b.getAttribute('data-v') === S.speed));
}
