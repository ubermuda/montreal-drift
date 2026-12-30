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
    credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
    body: JSON.stringify(data), signal: AbortSignal.timeout(15000),
  });
  if (response.status === 429) return { error: 'Duplicate report or too many submissions. Please wait before retrying.' };
  if (response.status === 400) return { error: 'Please edit your report and check the fields.' };
  if (response.status !== 202) throw new Error('Feedback unavailable');
  const receipt = await response.json();
  if (receipt?.ok !== true || !receipt.id || receipt.id !== data.id) throw new Error('Missing receipt');
  return { id: receipt.id };
}
