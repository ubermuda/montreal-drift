// Use the default map scale, as in GPS results and driving links.
export function gamePosition({ x, z, heading }, scale) {
  return { x: Math.round(x / scale), z: Math.round(z / scale),
    heading: Number(Math.atan2(Math.sin(heading), Math.cos(heading)).toFixed(3)) };
}

export function feedbackData(fields, { siteId, position, street }) {
  const { type, title, details, location, include, website } = fields;
  const data = { type, title: title.trim(), details: details.trim(), website };
  if (siteId) data.siteId = siteId;
  if (include && position) data.position = position;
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
  if (!response.ok) throw new Error('Feedback unavailable');
  const receipt = await response.json();
  if (receipt?.ok !== true || typeof receipt.id !== 'string' || !receipt.id) throw new Error('Missing receipt');
  return { id: receipt.id };
}
