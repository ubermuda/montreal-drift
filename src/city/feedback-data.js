import { t } from '../i18n.js';
// Use the default map scale, as in GPS results and driving links.
export function gamePosition({ x, z, heading }, scale) {
  return { x: Math.round(x / scale), z: Math.round(z / scale),
    heading: Number(Math.atan2(Math.sin(heading), Math.cos(heading)).toFixed(3)) };
}

export function feedbackData(fields, { page, siteId, position, street, screenshot, trace }) {
  const { type, title, details, location, website } = fields;
  const data = { type, title: title.trim(), details: details.trim(), website };
  if (siteId) data.siteId = siteId;
  if (type === 'bug') {
    data.page = page;
    if (page === 'city') Object.assign(data, { position, screenshot, trace });
    else data.basic = true;
  }
  const place = location.trim() || (data.position && street);
  if (place) data.location = place.slice(0, 200);
  return data;
}

export async function sendFeedback(data) {
  const response = await fetch('/api/feedback', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    credentials: data.githubLogin ? 'same-origin' : 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
    body: JSON.stringify(data), signal: AbortSignal.timeout(15000),
  });
  if (data.githubLogin && response.status === 401) return { checkAccount:true, error:t('Your GitHub session changed. Check your account and review who will publish this issue.', 'Ta session GitHub a changé. Vérifie le compte qui publiera ce signalement.') };
  if (data.githubLogin && response.status === 403) return { error:t('GitHub refused the issue. Check your permissions before trying again.', 'GitHub a refusé le signalement. Vérifie tes autorisations avant de réessayer.') };
  if (data.githubLogin && response.status === 409) return { error:t('Publication could not be confirmed. Check GitHub before trying again.', 'Impossible de confirmer la publication. Vérifie sur GitHub avant de réessayer.') };
  if (response.status === 429) return { error: t('Duplicate report or too many submissions. Please wait before retrying.', 'Signalement en double ou trop de demandes. Attends avant de réessayer.') };
  if (response.status === 400) return { error: t('Please edit your report and check the fields.', 'Modifie ton signalement et vérifie les champs.') };
  if (response.status !== (data.githubLogin ? 201 : 202)) throw new Error('Feedback unavailable');
  const receipt = await response.json();
  if (receipt?.ok !== true || !receipt.id || receipt.id !== data.id) throw new Error('Missing receipt');
  if (data.githubLogin) {
    if (!Number.isSafeInteger(receipt.issue) || receipt.issue < 1) throw Error('Missing GitHub issue number');
    return { id:receipt.id, issue:receipt.issue };
  }
  return receipt.delayed === true ? { id:receipt.id, delayed:true } : { id:receipt.id };
}
