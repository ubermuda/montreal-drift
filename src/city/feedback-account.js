import { t } from '../i18n.js';
import { LogIn, LogOut, RefreshCw } from 'lucide';
import { icon } from '../icons.js';

async function session(action = 'session') {
  const response = await fetch('/api/github/' + action, {
    method:action === 'session' ? 'GET' : 'POST', credentials:'same-origin',
    cache:'no-store', redirect:'error', referrerPolicy:'no-referrer', signal:AbortSignal.timeout(8000),
  });
  if (action === 'logout' && response.status === 204) return { available:true, login:null };
  if (!response.ok) throw Error();
  const state = await response.json();
  if (typeof state.available !== 'boolean' || !(state.login === null ||
      typeof state.login === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(state.login))) throw Error();
  return state;
}

class LoginError extends Error {}

// The popup gets an empty form, never the issue or its screenshot. A callback
// can prompt a session refresh but cannot supply the publishing identity.
function signIn(dialog) {
  const target = 'mtl-login-' + crypto.randomUUID();
  const popup = window.open('about:blank', target, 'popup,width=550,height=720');
  if (!popup) throw new LoginError(t('Allow popups to sign in with GitHub.', 'Autorise les fenêtres contextuelles pour te connecter à GitHub.'));
  const form = document.createElement('form');
  Object.assign(form, { method:'POST', action:'/api/github/login', target, hidden:true });
  document.body.append(form);
  form.submit();
  form.remove();
  return new Promise((resolve, reject) => {
    let busy = false;
    const started = Date.now();
    function finish(login) {
      clearInterval(timer);
      clearTimeout(timeout);
      window.removeEventListener('message', message);
      dialog.removeEventListener('close', cancel);
      if (login) resolve({available:true,login});
      else reject(new LoginError(t('Sign-in was not completed. Your report is still here.', 'La connexion a échoué. Ton signalement est toujours ici.')));
    }
    const cancel = () => finish(null);
    async function check() {
      if (busy) return;
      busy = true;
      try {
        const result = await session();
        if (result.login) finish(result.login);
        // Some providers sever window.opener. Keep polling if the window
        // appeared closed as soon as it left the game origin.
        else if (popup.closed && Date.now() - started > 10000 && document.hasFocus()) cancel();
      } catch { /* Keep the draft local and retry the session check until timeout. */ }
      busy = false;
    }
    function message(event) {
      if (event.origin !== location.origin || event.source !== popup || event.data?.type !== 'mtl-github') return;
      if (event.data.ok) check();
      else cancel();
    }
    const timer = setInterval(check, 2000);
    const timeout = setTimeout(cancel, 120000);
    window.addEventListener('message', message);
    dialog.addEventListener('close', cancel, {once:true});
  });
}

export function feedbackAccount(dialog, changed) {
  const panel = dialog.querySelector('[data-account]');
  const label = panel.querySelector('strong'), action = panel.querySelector('button');
  const note = panel.querySelector('p');
  let state = null, pending = false, stale = false;
  function render() {
    const login = state?.login;
    label.textContent = pending ? t('Checking publishing account…', 'Vérification du compte…')
      : login ? t('Posting as @', 'Publication sous le nom @') + login : state ? t('Posting through Montréal Drift', 'Publication par Montréal Drift') : t('Publishing account unavailable', 'Compte de publication inaccessible');
    action.hidden = state?.available === false;
    action.disabled = pending;
    if (stale || !state) action.replaceChildren(icon(RefreshCw), t('Check account', 'Vérifier le compte'));
    else if (login) action.replaceChildren(icon(LogOut), t('Sign out', 'Se déconnecter'));
    else action.replaceChildren(icon(LogIn), t('Sign in with GitHub', 'Se connecter avec GitHub'));
    changed();
  }
  async function update(operation) {
    pending = true;
    note.textContent = '';
    render();
    try {
      state = await operation();
      stale = false;
    } catch (error) {
      note.textContent = (error instanceof LoginError && error.message) || t('Could not check your account. Try again.', 'Impossible de vérifier ton compte. Réessaie.');
      stale = true;
    }
    pending = false;
    render();
  }
  action.onclick = () => {
    if (!state || stale) update(session);
    else if (state.login) update(() => session('logout'));
    else update(() => signIn(dialog));
  };
  return {
    start() { update(session); },
    get ready() { return state && !stale && !pending; },
    get login() { return state?.login; },
    lock(value) { action.disabled = value; },
    invalidate() { stale = true; render(); },
  };
}
