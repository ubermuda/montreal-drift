import { t, translate } from '../i18n.js';
import { Box, Bug, Camera, CarFront, Check, ChevronRight, ExternalLink, Eye, Pencil, Send, X } from 'lucide';
import { driveLink, issueSections, issuePreview, CONSENT_VERSION } from '../feedback/issue.js';
import { icon } from '../icons.js';
import { feedbackAccount } from './feedback-account.js';
import markup from './feedback.html?raw';
import './feedback.css';
import { feedbackData, sendFeedback } from './feedback-data.js';

document.getElementById('report').prepend(icon(Bug));

// Presets only edit the same two public fields the player can type into.
const bugTypes = () => [
  [t('Gap between building and ground', 'Espace entre le bâtiment et le sol'), t('The base of the building floats above the ground. It should meet the terrain.', 'Le bâtiment flotte au-dessus du sol. Sa base devrait toucher le terrain.')],
  [t('Missing building', 'Bâtiment manquant'), t('A building is missing at this location.', 'Il manque un bâtiment ici.')],
  [t('Wrong building', 'Bâtiment incorrect'), t('The building here does not match the real one.', 'Ce bâtiment ne ressemble pas au vrai.')],
  [t('Gap in road or terrain', 'Trou dans la route ou le terrain'), t('There is a gap in the driving surface where the ground should be continuous.', 'Il y a un trou dans la surface où je roule.')],
  [t('Invisible collision', 'Obstacle invisible'), t('My car hit an invisible obstacle where the way looked clear.', 'Ma voiture a heurté un obstacle invisible alors que la voie semblait libre.')],
  [t('Car stuck', 'Voiture coincée'), t('My car got stuck here and could not drive away.', 'Ma voiture est restée coincée ici.')],
  [t('Unexpected launch', 'Décollage imprévu'), t('The car suddenly went airborne where I expected it to stay on the road.', 'La voiture a décollé alors qu’elle aurait dû rester sur la route.')],
  [t('Traffic issue', 'Problème de circulation'), t('Traffic behaved unexpectedly here.', 'La circulation était anormale ici.')],
  [t('Visual issue', 'Problème d’affichage'), t('Something in this scene is not rendering correctly.', 'Un élément du décor s’affiche mal.')],
];

function bugPresets(fields) {
  for (const [title, details] of bugTypes()) fields.preset.add(new Option(title, details));
  let previous;
  function restore(index) {
    fields.preset.selectedIndex = index;
    previous = fields.preset.selectedOptions[0];
  }
  fields.preset.onchange = () => {
    const option = fields.preset.selectedOptions[0];
    for (const [field, key] of [[fields.title,'text'], [fields.details,'value']]) {
      if (!field.value.trim() || (previous.value && field.value === previous[key])) {
        field.value = option.value ? option[key] : '';
        field.setCustomValidity('');
      }
    }
    previous = option;
  };
  return restore;
}

// Only draft text survives closing the dialog. Reopening freezes fresh evidence.
const drafts = new Map();
export function openFeedback(context) {
  // A fast reopen can interrupt the previous dialog's exit transition.
  document.querySelector('#feedback[inert]')?.remove();
  const key = context.siteId || context.page;
  const dialog = document.createElement('dialog');
  dialog.id = 'feedback';
  dialog.setAttribute('aria-labelledby', 'feedback-heading');
  dialog.innerHTML = markup;
  translate(dialog);
  setup(dialog, context, key);
  document.body.append(dialog);
  dialog.showModal();
  dialog.querySelector('h2').focus();
  return dialog;
}

// Mirror the shared issue formatter with inert text and the local canvas image.
// Rendering a remote image URL here would leak the screenshot hash before consent.
function renderIssue(body, data) {
  function text(tag, value) {
    const node = document.createElement(tag);
    node.textContent = value;
    return node;
  }
  for (const [label, value] of issueSections(data)) {
    body.append(text('h4', label), text('pre', value));
  }
  const href = driveLink(data);
  if (href) {
    const link = text('a','Drive there');
    link.href = href;
    link.rel = 'noopener noreferrer';
    link.target = '_blank';
    link.prepend(icon(CarFront));
    body.append(link);
  }
  if (!data.screenshot) return;
  const image = document.createElement('img');
  image.alt = t('Game screenshot', 'Capture du jeu');
  image.src = data.screenshot;
  const trace = document.createElement('details');
  const history = text('pre', JSON.stringify(data.trace));
  history.tabIndex = 0;
  const summary = text('summary','Driving trace');
  summary.prepend(icon(ChevronRight));
  trace.append(summary,history);
  body.append(text('h4','Game screenshot'), image, trace);
}

function setup(dialog, context, key) {
  const find = selector => dialog.querySelector(selector);
  const form = find('form'), fields = form.elements;
  const review = find('[data-review]'), success = find('[data-success]');
  const send = find('[data-send]'), edit = find('[data-edit]'), error = find('[role=alert]');
  const heading = find('h2');
  find('.heading button').append(icon(X, 20));
  find('[value=bug] + span').prepend(icon(Bug));
  find('[value=model] + span').prepend(icon(Box));
  find('form .send').prepend(icon(Eye));
  find('[data-success] button').prepend(icon(Check));
  edit.prepend(icon(Pencil));
  find('[data-source] summary').prepend(icon(ChevronRight));
  const retake = find('[data-retake]');
  retake.prepend(icon(Camera));
  send.prepend(icon(Send));
  const { siteId, name, address, page } = context;
  if (siteId) {
    find('[data-site]').hidden = false;
    find('[data-site]').textContent = name + ' · ' + siteId;
    fields.location.value = (address || '').slice(0, 200);
  }
  const initialPlace = fields.location.value;
  const restorePreset = bugPresets(fields);
  // The HUD always starts on Bug, even if the player was drafting a model request.
  const saved = drafts.get(key) || {};
  let type = context.initialType || saved.last || 'bug';
  function remember() {
    if (fields.title.value || fields.details.value || fields.location.value !== initialPlace) {
      saved[type] = { preset:fields.preset.selectedIndex, title:fields.title.value, details:fields.details.value, location:fields.location.value };
      saved.last = type;
    } else delete saved[type];
  }
  function restore() {
    fields.type.value = type;
    const draft = saved[type];
    restorePreset(draft?.preset ?? 0);
    fields.title.value = draft?.title ?? '';
    fields.details.value = draft?.details ?? '';
    fields.location.value = draft?.location ?? initialPlace;
    for (const input of [fields.title,fields.details,fields.location]) input.setCustomValidity('');
  }
  restore();
  function prompts() {
    const model = fields.type.value === 'model';
    find('[data-bug-type]').hidden = model;
    fields.title.placeholder = model ? t('Which place or object?', 'Quel lieu ou objet?') : t('What went wrong?', 'Quel est le problème?');
    find('[data-prompt]').textContent = model ? t('What should the model include?', 'Quels détails faut-il reproduire?') : t('What happened and what did you expect?', 'Qu’est-il arrivé? À quoi t’attendais-tu?');
    fields.details.placeholder = model ? t('Describe distinctive features or the location.', 'Décris les détails distinctifs ou l’emplacement.') : t('Include the steps to reproduce it.', 'Décris les étapes pour reproduire le problème.');
    fields.location.required = model && !siteId;
    find('[data-scope]').textContent = model
      ? t('Model requests include only your text and any selected site.', 'Seuls ton texte et le lieu sélectionné, le cas échéant, seront inclus dans la demande.')
      : page === 'city'
        ? t('Review the game screenshot, position, heading and last 15 seconds of gameplay before publishing.', 'Avant de publier, vérifie la capture du jeu, ta position, ta direction et les 15 dernières secondes de conduite.')
        : t('Basic report from the ' + page + '. No screenshot, game position or gameplay history.',
            'Signalement depuis ' + (page === 'gallery' ? 'la galerie' : 'le Compendium') + ', sans capture, position ni historique de conduite.');
    find('[data-place]').textContent = fields.location.required ? t('Place', 'Lieu') : t('Place (optional)', 'Lieu (facultatif)');
  }
  prompts();
  form.oninput = e => {
    e.target.setCustomValidity('');
    if (e.target.name === 'type') {
      remember();
      type = fields.type.value;
      restore();
      prompts();
    }
  };
  dialog.onkeydown = e => e.stopPropagation();
  for (const button of dialog.querySelectorAll('[data-close]')) button.onclick = () => dialog.close();
  dialog.addEventListener('close', () => {
    dialog.inert = true;
    const fading = dialog.getAnimations().find(a => a.transitionProperty === 'opacity');
    const remove = () => dialog.remove();
    if (fading) fading.finished.then(remove, remove);
    else remove();
    if (success.hidden) remember();
    if (saved.bug || saved.model) drafts.set(key, saved);
    else drafts.delete(key);
  });
  function show(panel, title) {
    form.hidden = panel !== form;
    review.hidden = panel !== review;
    success.hidden = panel !== success;
    heading.textContent = title;
    if (dialog.open) { heading.focus(); dialog.scrollTop = 0; }
  }
  let data, preview, signed, revision = 0;
  const account = feedbackAccount(dialog, () => {
    if (account.ready && !review.hidden && data?.screenshot && signed !== !!account.login) updatePreview();
    send.disabled = !preview || !account.ready;
  });
  account.start();
  function prepareReport() {
    const report = feedbackData(Object.fromEntries(new FormData(form)), context);
    // Only changed fields or a new image need a new idempotency key.
    if (!data || Object.keys(report).length + 1 !== Object.keys(data).length ||
        Object.entries(report).some(([key,value]) => value !== data[key])) {
      data = { ...report, id:crypto.randomUUID() };
    }
  }
  async function updatePreview() {
    const current = ++revision;
    signed = !!account.login;
    preview = null;
    send.disabled = true;
    error.textContent = '';
    retake.hidden = data.page !== 'city';
    find('[data-source]').open = false;
    find('[data-source]').hidden = true;
    find('[data-body]').replaceChildren();
    find('h3').textContent = data.title;
    find('[data-shot]').textContent = '';
    if (data.page === 'city' && (!data.position || !data.trace || !data.screenshot)) {
      error.textContent = !data.screenshot ? t('A screenshot is required. Select Retake screenshot to try again.', 'Une capture est obligatoire. Choisis « Refaire la capture » pour réessayer.')
        : t('Game information is missing. Reopen the form to try again.', 'Il manque des données du jeu. Rouvre le formulaire pour réessayer.');
      return;
    }
    edit.disabled = retake.disabled = true;
    try {
      const issue = await issuePreview({ ...data, githubLogin:account.login });
      if (current !== revision) return;
      renderIssue(find('[data-body]'), data);
      find('h3').textContent = issue.title;
      find('[data-source] pre').textContent = issue.body;
      find('[data-source]').hidden = false;
      preview = issue;
      send.disabled = !account.ready;
    } catch {
      if (current !== revision) return;
      error.textContent = t('Could not prepare the issue. Edit the report and try again.', 'Impossible de préparer le signalement. Modifie-le et réessaie.');
    } finally {
      if (current === revision) edit.disabled = retake.disabled = false;
    }
  }
  retake.onclick = async () => {
    context.screenshot = context.retake();
    prepareReport();
    await updatePreview();
    if (preview) find('[data-shot]').textContent = t('Screenshot updated. Gameplay history unchanged.', 'Capture mise à jour. Historique de conduite inchangé.');
  };
  form.onsubmit = event => {
    event.preventDefault();
    for (const input of [fields.title,fields.details,fields.location]) {
      if (input.required && !input.value.trim()) {
        input.setCustomValidity(t('Please enter more than spaces.', 'Entre du texte, pas seulement des espaces.'));
        input.reportValidity();
        return;
      }
    }
    prepareReport();
    show(review, t('Preview public issue', 'Aperçu du signalement public'));
    updatePreview();
  };
  edit.onclick = () => show(form, t('Feedback', 'Commentaires'));
  send.onclick = async () => {
    if (send.disabled || !account.ready || !preview || review.hidden || !dialog.open) return;
    account.lock(true);
    const githubLogin = account.login;
    send.disabled = edit.disabled = retake.disabled = true;
    send.textContent = t('Submitting…', 'Envoi…');
    error.textContent = '';
    try {
      const report = { ...data, preview, publish:true, consentVersion:CONSENT_VERSION };
      if (githubLogin) report.githubLogin = githubLogin;
      const result = await sendFeedback(report);
      if (result.id) {
        delete saved[type];
        delete saved.last;
        if (result.issue) {
          const link = find('[data-issue]');
          link.hidden = false;
          link.href = 'https://github.com/ubermuda/montreal-drift/issues/' + result.issue;
          link.replaceChildren(t('View issue #', 'Voir le signalement nº ') + result.issue + ' ',icon(ExternalLink,14));
          find('[data-receipt]').textContent = t('Published as @', 'Publié sous le nom @') + githubLogin + '.';
          show(success, t('Issue published', 'Signalement publié'));
        } else {
          find('[data-receipt]').textContent = (result.delayed
            ? t('GitHub posting is delayed. Your report is queued. No need to resend.', 'La publication sur GitHub est retardée. Ton signalement est en attente. Inutile de le renvoyer.')
            : t('Queued for public GitHub posting.', 'En attente de publication sur GitHub.')) + t(' Your reference is ', ' Ton numéro de référence est ') + result.id + '.';
          show(success, t('Issue queued', 'Signalement en attente'));
        }
        return;
      }
      error.textContent = result.error;
      if (result.checkAccount) account.invalidate();
    } catch {
      error.textContent = githubLogin ? t('Could not confirm publication. Check GitHub before trying again.', 'Impossible de confirmer la publication. Vérifie sur GitHub avant de réessayer.')
        : t('Delivery couldn’t be confirmed. Your draft is here while this page stays open.', 'Envoi non confirmé. Ton brouillon est conservé tant que cette page reste ouverte.');
    }
    account.lock(false);
    send.disabled = !account.ready;
    edit.disabled = retake.disabled = false;
    send.replaceChildren(icon(Send), t('Publish to GitHub', 'Publier sur GitHub'));
    if (dialog.open) send.focus();
  };
}
