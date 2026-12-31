import { t, onLanguageChange, setLanguage } from '../i18n.js';
import { Bookmark, Copy, ExternalLink, Gamepad2, Keyboard, Mail, MapPinPlus, Share2, X } from 'lucide';
import { icon } from '../icons.js';
import './welcome.css';
import { reducedGraphicsButton } from './recovery.js';

const fr = {
  intro:'À toi les rues de Montréal.',
  keyboard:'Flèches pour conduire · Espace pour déraper',
  pad:'Manette · RT / R2 pour accélérer',
  mobile:'Tourne avec les flèches. Glisse de Gaz à Drift pour déraper sans relâcher l’accélérateur. Active l’inclinaison dans Commandes. Menus cachés? Touche la route.',
  unavailable:'WebGL 2 est indisponible. Ferme les autres onglets, quitte complètement ton navigateur puis rouvre-le. Vérifie que l’accélération matérielle est activée ou essaie un autre navigateur.',
  share:'Partager', email:'Courriel', copy:'Copier le lien', copied:'Lien copié.', manual:'Sélectionne et copie le lien ci-dessous.',
  save:'Enregistrer', bookmark:'Ajoute cette page aux favoris dans le menu de ton navigateur ou avec Ctrl+D (⌘D sur Mac).',
  cta:'Contribuer', contribute:'Aide à recréer ton quartier', request:'Propose un lieu à modéliser',
  menu:'Bienvenue · Partager et contribuer', close:'Fermer',
};
const en = {
  intro:'The streets of Montréal are yours.',
  keyboard:'Arrows to drive · Space to drift',
  pad:'Gamepad · RT / R2 to accelerate',
  mobile:'Steer with the arrows. Slide from Gas to Drift to keep accelerating in a drift. Enable tilt steering in Controls. Menus hidden? Tap the road.',
  unavailable:'WebGL 2 is unavailable. Close other tabs, quit the browser completely, then reopen it. Check that hardware acceleration is enabled or try another browser.',
  share:'Share', email:'Email', copy:'Copy link', copied:'Link copied.', manual:'Select and copy the link below.',
  save:'Save', bookmark:'Bookmark this page in your browser menu, or press Ctrl+D (⌘D on Mac).',
  cta:'Contribute', contribute:'Help build your neighbourhood', request:'Suggest a place to model',
  menu:'Welcome · Share and contribute', close:'Close',
};

export function setupWelcome(query) {
  const get = id => document.getElementById(id);
  const card = get('welcome'), menu = get('show-welcome'), manual = get('manual-copy');
  let copy = fr, unavailable = false, seen = false;
  try {
    seen = localStorage.getItem('drift-welcome-seen') === '1';
  } catch { /* The welcome works without persistent storage. */ }

  // Only forward public destination fields. Never share debug settings or account state.
  const url = new URL(location.pathname, location.origin);
  const keys = query.has('drive') ? ['drive','place','approach'] : query.has('find') ? ['find'] : ['x','z','heading'];
  for (const key of keys) if (query.has(key)) url.searchParams.set(key, query.get(key));
  manual.value = url.href;
  function render() {
    copy = t(en, fr);
    const switcher = get('guide-language');
    switcher.textContent = t('Français', 'English');
    switcher.lang = get('language').lang = t('fr-CA', 'en');
    get('hud-contribute').querySelector('span').textContent = copy.cta;
    card.lang = menu.lang = get('hud-contribute').lang = copy === fr ? 'fr-CA' : 'en';
    get('language').textContent = copy === fr ? 'EN' : 'FR';
    get('language').setAttribute('aria-label', copy === fr ? 'English' : 'Français');
    get('dismiss').setAttribute('aria-label', copy.close);
    get('dismiss').replaceChildren(icon(X,19));
    get('intro').textContent = unavailable ? copy.unavailable : copy.intro;
    get('desktop-hint').replaceChildren(icon(Keyboard), copy.keyboard);
    get('pad-hint').replaceChildren(icon(Gamepad2), copy.pad);
    get('mobile-hint').textContent = navigator.maxTouchPoints > 0 && matchMedia('(any-pointer: coarse)').matches
      ? copy.mobile : copy.keyboard;
    get('share').replaceChildren(...(navigator.share ? [icon(Share2),copy.share] : [icon(Mail),copy.email]));
    get('copy').replaceChildren(icon(Copy),copy.copy);
    get('save').replaceChildren(icon(Bookmark));
    get('save').setAttribute('aria-label', copy.save);
    get('save').title = copy.save;
    get('bookmark').textContent = copy.bookmark;
    get('contribute').replaceChildren(copy.contribute, icon(ExternalLink,14));
    get('request-place').replaceChildren(icon(MapPinPlus),copy.request);
    menu.replaceChildren(icon(Share2),copy.menu);
    get('shared').textContent = manual.hidden ? '' : copy.manual;
    manual.setAttribute('aria-label',copy.copy);
  }
  function dismiss() {
    if (card.hidden || unavailable) return;
    card.hidden = true;
    try { localStorage.setItem('drift-welcome-seen','1'); } catch { /* private mode */ }
  }
  function fallback() {
    manual.hidden = false;
    get('shared').textContent = copy.manual;
    manual.select();
  }
  get('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(url.href);
      manual.hidden = true;
      get('shared').textContent = copy.copied;
    } catch { fallback(); }
  };
  get('share').onclick = async () => {
    if (!navigator.share) {
      location.href = 'mailto:?subject=' + encodeURIComponent('Montréal Drift') + '&body=' + encodeURIComponent(url.href);
      return;
    }
    try { await navigator.share({title:'Montréal Drift', url:url.href}); }
    catch (error) { if (error.name !== 'AbortError') fallback(); }
  };
  get('save').onclick = () => {
    const help = get('bookmark');
    help.hidden = !help.hidden;
    get('save').setAttribute('aria-expanded', String(!help.hidden));
  };
  onLanguageChange(render);
  get('guide-language').onclick = get('language').onclick = () => setLanguage(t('fr', 'en'));
  menu.onclick = () => {
    get('guide').hidePopover();
    card.hidden = false;
    get('language').focus();
  };
  get('dismiss').onclick = () => { dismiss(); get('controls').focus({preventScroll:true}); };
  card.addEventListener('keydown', event => {
    if (event.code === 'Space' || event.target === manual) event.stopPropagation();
  });
  for (const id of ['drive-nav','map','sources','view']) get(id).addEventListener('click',dismiss);
  window.addEventListener('keydown', event => {
    if (!event.ctrlKey && !event.metaKey && !event.altKey && ['Escape','KeyM','KeyJ','KeyG','KeyT'].includes(event.code)) dismiss();
  });
  function showFallback() {
    unavailable = true;
    card.classList.add('unavailable');
    get('intro').after(reducedGraphicsButton(query));
    document.body.classList.add('no-webgl');
    card.hidden = false;
    render();
  }
  render();
  card.hidden = seen || ['models','drive','find','x'].some(key => query.has(key));
  return { dismiss, unavailable:showFallback };
}
