/* Sweet Tycoon — panel-level actions: tabs, speed, audio, batch size, save data. */
import { CFG, S } from '../state.js';
import { Audio } from '../audio.js';
import { closeModal, toast } from '../dom.js';
import { exportSave, importSave, resetGame, saveGame } from '../storage.js';
import { panelEl, refresh, renderPanel, renderTabs, setActiveTab } from './panels.js';
import { updateHUD } from './hud.js';
import { showCallsModal } from './panel-counter.js';
import { showQueueModal } from './queue.js';

export const panelActions = {
  'tab': (el) => { closeModal(); setActiveTab(el.getAttribute('data-v')); Audio.click(); renderPanel(); updateHUD(); },
  'speed': (el) => { S.speed = +el.getAttribute('data-v'); Audio.click(); renderTabs(); updateHUD(); },
  'audio': () => { const on = Audio.toggleBgm(); toast(on ? 'Music on' : 'Music off'); updateHUD(); },
  'batch': (el) => { CFG.batch = +el.getAttribute('data-v'); renderPanel(panelEl().scrollTop); },
  'price': () => { /* handled by the range input listener */ },
  'calls': () => { showCallsModal(); },
  'queue': () => { showQueueModal(); },
  'close-modal': () => { closeModal(); },
  'save': () => { toast(saveGame() ? 'Saved' : 'Save failed'); },
  'export': () => { exportSave(); },
  'import': () => {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'application/json';
    inp.addEventListener('change', () => {
      const f = inp.files[0]; if (!f) return;
      const rd = new FileReader();
      rd.addEventListener('load', () => {
        try { importSave(rd.result); refresh(); toast('Imported'); }
        catch (e) { toast('Bad file'); }
      });
      rd.readAsText(f);
    });
    inp.click();
  },
  'reset': () => {
    window.nkConfirm('RESET THE SHOP?', 'All progress is lost. This cannot be undone.', 'RESET').then((ok) => {
      if (ok) { resetGame(); refresh(); toast('New shop opened'); }
    });
  },
};
