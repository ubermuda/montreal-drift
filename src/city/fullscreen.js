import { Maximize, Minimize } from 'lucide';
import { icon } from '../icons.js';
import { t, onLanguageChange } from '../i18n.js';

export function bindFullscreen(button, help) {
  // Request the whole page so the HUD, touch controls and dialogs stay usable.
  const root = document.documentElement;
  const enter = root.requestFullscreen ?? root.webkitRequestFullscreen;
  const exit = document.exitFullscreen ?? document.webkitExitFullscreen;
  const available = enter && exit && (document.fullscreenEnabled ?? document.webkitFullscreenEnabled ?? true);
  const active = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  const apple = 'standalone' in navigator || /iPhone|iPad|iPod/.test(navigator.userAgent);
  if (!available && (navigator.standalone || matchMedia('(display-mode: standalone)').matches)) return;

  button.append(icon(Maximize, 18), icon(Minimize, 18));
  function update() {
    const label = active() ? t('Exit fullscreen', 'Quitter le plein écran')
      : available ? t('Enter fullscreen', 'Passer en plein écran')
      : t('Fullscreen options', 'Options de plein écran');
    button.title = label;
    button.setAttribute('aria-label', label);
    button.classList.toggle('exit', active());
    help.querySelector('p').textContent = active()
      ? t('Use your browser controls to exit fullscreen.', 'Utilise les commandes du navigateur pour quitter le plein écran.')
      : apple ? t(
        'Fullscreen is unavailable here. In Safari, tap Share, then Add to Home Screen. Turn on Open as Web App if shown, tap Add, then launch the game from your Home Screen.',
        'Le plein écran est indisponible ici. Dans Safari, touche Partager, puis Sur l’écran d’accueil. Active « Ouvrir comme app web » si proposé, touche Ajouter, puis lance le jeu depuis l’écran d’accueil.')
      : t('Fullscreen is unavailable here. Open the game directly in your browser or add it to your home screen from the browser menu.',
        'Le plein écran est indisponible ici. Ouvre le jeu directement dans ton navigateur ou ajoute-le à ton écran d’accueil à partir du menu du navigateur.');
  }
  function explain() {
    update();
    help.showPopover();
    help.querySelector('button').focus({ preventScroll: true });
  }
  button.addEventListener('click', async () => {
    if (!available) return explain();
    try {
      if (active()) await exit.call(document);
      else await enter.call(root);
    } catch { explain(); }
  });
  for (const prefix of ['', 'webkit']) {
    document.addEventListener(prefix + 'fullscreenchange', update);
    document.addEventListener(prefix + 'fullscreenerror', explain);
  }
  onLanguageChange(update);
  update();
  button.hidden = false;
}
