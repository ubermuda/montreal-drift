// The inbox has no public read path. Never log request bodies or client metadata.
import { validPosition, gameTrace, screenshotBlob } from '../../src/feedback/evidence.js';

import { CONSENT_VERSION, imageDigest, issuePreview } from '../../src/feedback/issue.js';

const maxBytes = 256 * 1024; // Includes exact public preview and base64 image.
const fields = new Set(['type','title','details','position','location','siteId','website','page','basic','screenshot','trace','id','consentVersion','preview','publish']);
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);

function failure(status, error, headers = {}) {
  return Response.json({ ok:false, error }, { status, headers:{ 'Cache-Control':'no-store', ...headers } });
}

// Cap the actual stream as well as Content-Length, which may be absent.
async function readBody(request) {
  if (Number(request.headers.get('content-length')) > maxBytes) return undefined;
  const reader = request.body?.getReader();
  if (!reader) throw Error();
  const decoder = new TextDecoder('utf-8', { fatal:true });
  let size = 0, text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return JSON.parse(text + decoder.decode());
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return undefined;
    }
    text += decoder.decode(value, { stream:true });
  }
}

function checkText(value, max, required = false) {
  if (!required && value === undefined) return null;
  if (typeof value !== 'string' || value.length > max ||
      /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069\ud800-\udfff]/u.test(value)) throw Error();
  const trimmed = value.trim();
  if (required && !trimmed) throw Error();
  return trimmed || null;
}

async function validate(body) {
  if (!record(body) || Object.keys(body).some(key=>!fields.has(key))) throw Error();
  const { type, position, website = '', id, consentVersion, preview, publish } = body;
  if (publish !== true || consentVersion !== CONSENT_VERSION || !record(preview) ||
      Object.keys(preview).length !== 2 || typeof id !== 'string' ||
      !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(id)) throw Error();
  if (website !== '' || (type !== 'bug' && type !== 'model')) throw Error();
  const title = checkText(body.title,120,true);
  const details = checkText(body.details,2400,true);
  const location = checkText(body.location,200);
  const siteId = checkText(body.siteId,180);
  if (position !== undefined && !validPosition(position)) throw Error();
  const {page,basic,screenshot,trace} = body;
  const city = type === 'bug' && page === 'city';
  if (!city && (screenshot !== undefined || trace !== undefined)) throw Error();
  if (type === 'model') {
    if (page !== undefined || basic !== undefined || (!location && !siteId && !position)) throw Error();
  } else if (city) {
    if (!position || basic !== undefined) throw Error();
  } else if (!['gallery','compendium'].includes(page) || basic !== true || position !== undefined) {
    throw Error();
  }
  if (city) gameTrace(trace);
  const jpeg = city ? screenshotBlob(screenshot) : null;
  const digest = jpeg ? await imageDigest(jpeg) : null;
  const expected = await issuePreview(body);
  if (preview.title !== expected.title || preview.body !== expected.body ||
      new TextEncoder().encode(expected.body).length > 48 * 1024) throw Error();
  // A retake or new UUID must not bypass short-term duplicate suppression.
  const key = JSON.stringify([type,title,details,location,siteId,page,position?.x,position?.z,position?.heading]);
  const fingerprint = await imageDigest(new TextEncoder().encode(key));
  return [id,consentVersion,fingerprint,expected.title,expected.body,jpeg,digest];
}

// Limits and insertion are atomic across isolates. No IP or visitor identifiers.
const insert = `
  INSERT INTO feedback_outbox (id,consent_version,fingerprint,title,body,screenshot,image_digest)
  SELECT ?1,?2,?3,?4,?5,?6,?7
  WHERE (SELECT count(*) FROM feedback_outbox WHERE created_at > unixepoch()-60) < 30
    AND (SELECT count(*) FROM feedback_outbox WHERE created_at > unixepoch()-86400) < 60
    AND (SELECT count(*) FROM feedback_outbox) < 1800
    AND NOT EXISTS (SELECT 1 FROM feedback_outbox WHERE created_at > unixepoch()-60 AND fingerprint=?3)
  ON CONFLICT(id) DO NOTHING`;

export async function onRequest({ request, env }) {
  if (request.method !== 'POST') return failure(405,'Use POST.',{Allow:'POST'});
  const url = new URL(request.url);
  const source = request.headers.get('sec-fetch-site');
  if (request.headers.get('origin') !== url.origin || (source && source !== 'same-origin'))
    return failure(403,'Submit from the game.');
  if (url.search) return failure(400,'Send feedback in the request body.');
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json')
    return failure(415,'Send JSON.');

  let values;
  try {
    const body = await readBody(request);
    if (body === undefined) return failure(413,'Feedback too large.');
    values = await validate(body);
  } catch {
    return failure(400,'Check the feedback fields.');
  }

  try {
    const db = env.FEEDBACK_DB;
    const [id] = values;
    const [, result] = await db.batch([
      db.prepare('DELETE FROM feedback_outbox WHERE created_at <= unixepoch()-2592000'),
      db.prepare(insert).bind(...values),
    ]);
    if (!result.success) throw Error();
    if (result.meta.changes === 0) return failure(429,'Duplicate or too many submissions. Try again later.');
    if (result.meta.changes !== 1) throw Error();
    return Response.json({ok:true,id},{status:202,headers:{'Cache-Control':'no-store'}});
  } catch {
    return failure(503,'Feedback storage unavailable. Please try again later.');
  }
}
