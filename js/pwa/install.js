/* Sweet Tycoon — PWA install prompt and the offline-cache warm-up. */
import { toast } from '../dom.js';

let deferredPrompt = null;

export function hasDeferredPrompt() { return !!deferredPrompt; }

export function setupInstall() {
  // install prompt (Chrome/Edge/Android)
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    const b = document.getElementById('btn-install');
    if (b) b.style.display = '';
  });
  window.addEventListener('appinstalled', () => { deferredPrompt = null; });
  document.getElementById('btn-install').addEventListener('click', async () => {
    if (!deferredPrompt) {
      const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      toast(ios ? 'Tap Share, then Add to Home Screen' : 'Use your browser menu → Install app');
      return;
    }
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
  });
}

/* the SW fills the offline cache; do it once the first screen is up */
export function warmOfflineCache() {
  setTimeout(() => { try { window.refreshOfflineCache(); } catch (e) {} }, 1200);
}
