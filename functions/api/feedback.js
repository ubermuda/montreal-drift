// The inbox has no public read path. Never log request bodies or client metadata.
import { publisherDelayed } from './feedback/status.js';
import { githubSession, sessionName } from '../../src/feedback/github-session.js';
import { validPosition, gameTrace, screenshotBlob } from '../../src/feedback/evidence.js';

import { CONSENT_VERSION, imageDigest, issuePreview } from '../../src/feedback/issue.js';

const maxBytes = 256 * 1024; // Includes exact public preview and base64 image.
const fields = new Set(['githubLogin','type','title','details','position','location','siteId','website','page','basic','screenshot','trace','id','consentVersion','preview','publish']);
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
  if (body.githubLogin !== undefined && (typeof body.githubLogin !== 'string' ||
      !/^[a-zA-Z0-9-]{1,39}$/.test(body.githubLogin))) throw Error();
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
  const jpeg = city ? screenshotBlob(screenshot, !!body.githubLogin) : null;
  const digest = jpeg ? await imageDigest(jpeg) : null;
  const expected = await issuePreview(body);
  if (preview.title !== expected.title || preview.body !== expected.body ||
      new TextEncoder().encode(expected.body).length > 48 * 1024) throw Error();
  // A retake or new UUID must not bypass short-term duplicate suppression.
  const key = JSON.stringify([type,title,details,location,siteId,page,position?.x,position?.z,position?.heading]);
  const fingerprint = await imageDigest(new TextEncoder().encode(key));
  return [id,consentVersion,fingerprint,expected.title,expected.body,jpeg,digest];
}

// Limits and insertion are atomic across isolates. Only signed reports store a public login.
const insert = `
  INSERT INTO feedback_outbox (id,consent_version,fingerprint,title,body,screenshot,image_digest,github_login,issue)
  SELECT ?1,?2,?3,?4,?5,?6,?7,?8,CASE WHEN ?8 IS NOT NULL THEN 0 END
  WHERE (SELECT count(*) FROM feedback_outbox WHERE created_at > unixepoch()-60) < 30
    AND (SELECT count(*) FROM feedback_outbox WHERE created_at > unixepoch()-86400) < 240
    AND (SELECT count(*) FROM feedback_outbox) < 1800
    AND NOT EXISTS (SELECT 1 FROM feedback_outbox WHERE created_at > unixepoch()-60 AND fingerprint=?3)
  ON CONFLICT(id) DO NOTHING`;

const receipt = (id, issue) => Response.json({ok:true,id,issue},{status:201,headers:{'Cache-Control':'no-store'}});
const uncertain = () => failure(409,'Check your GitHub issues before retrying. Publication could not be confirmed.');

// The reservation is committed before this single attempt. A lost HTTP response
// or D1 update must never turn into another POST, especially not by the bot.
async function postSigned(db, session, [id,,,title,body]) {
  try {
    const response = await fetch('https://api.github.com/repos/ubermuda/montreal-drift/issues', {
      method:'POST', redirect:'error', signal:AbortSignal.timeout(10000),
      headers:{'User-Agent':'Montreal-Drift-Feedback', Accept:'application/vnd.github+json',
        Authorization:'Bearer '+session.token, 'Content-Type':'application/json'},
      body:JSON.stringify({ title, body }),
    });
    if (response.status >= 400 && response.status < 500 && response.status !== 408) {
      await db.prepare(`UPDATE feedback_outbox SET rejected=1,screenshot=NULL,image_digest=NULL
        WHERE id=?1 AND issue=0 AND github_login=?2`).bind(id,session.login).run();
      return failure(response.status === 401 ? 401 : 403,'GitHub refused the report. Check your account and permissions.');
    }
    if (response.status !== 201) return uncertain();
    const saved = await response.json();
    if (saved.user?.login !== session.login || saved.body !== body ||
        !Number.isSafeInteger(saved.number) || saved.number < 1) return uncertain();
    const stored = await db.prepare(`UPDATE feedback_outbox SET issue=?1
      WHERE id=?2 AND issue=0 AND github_login=?3 AND rejected=0`).bind(saved.number,id,session.login).run();
    if (!stored.success || stored.meta.changes !== 1) return uncertain();
    return receipt(id,saved.number);
  } catch {
    return uncertain();
  }
}

export async function onRequest({ request, env }) {
  if (request.method !== 'POST') return failure(405,'Use POST.',{Allow:'POST'});
  const url = new URL(request.url);
  const source = request.headers.get('sec-fetch-site');
  if (request.headers.get('origin') !== url.origin || (source && source !== 'same-origin'))
    return failure(403,'Submit from the game.');
  if (url.search) return failure(400,'Send feedback in the request body.');
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json')
    return failure(415,'Send JSON.');

  let values, login;
  try {
    const body = await readBody(request);
    if (body === undefined) return failure(413,'Feedback too large.');
    values = await validate(body);
    login = body.githubLogin;
  } catch {
    return failure(400,'Check the feedback fields.');
  }

  let session;
  const hasSession = (request.headers.get('cookie') ?? '').split(';').some(c=>c.trim().startsWith(sessionName+'='));
  if (login || hasSession) {
    try { session = await githubSession(request,env); } catch { /* fail closed */ }
    if (!login || !session?.token || session.login !== login || session.expires <= Date.now()/1000)
      return failure(401,'Sign in again and review the publishing account.');
  }
  try {
    const db = env.FEEDBACK_DB;
    const [id,,,title,body] = values;
    const [, result] = await db.batch([
      db.prepare(`DELETE FROM feedback_outbox WHERE created_at <= unixepoch()-2592000
        OR (created_at <= unixepoch()-432000 AND screenshot IS NULL AND (issue>0 OR rejected=1))`),
      db.prepare(insert).bind(...values,login ?? null),
    ]);
    if (!result.success) throw Error();
    if (result.meta.changes === 0) {
      if (login) {
        const saved = await db.prepare(`SELECT issue FROM feedback_outbox
          WHERE id=?1 AND github_login=?2 AND body=?3 AND title=?4 AND rejected=0`)
          .bind(id,login,body,title).first();
        if (saved) return saved.issue ? receipt(id,saved.issue) : uncertain();
      }
      return failure(429,'Duplicate or too many submissions. Try again later.');
    }
    if (result.meta.changes !== 1) throw Error();
    if (session) return postSigned(db,session,values);
    // Health lookup failure must never turn a committed submission into a retry.
    const delayed = await publisherDelayed(db).catch(()=>true);
    return Response.json({ok:true,id,delayed},{status:202,headers:{'Cache-Control':'no-store'}});
  } catch {
    return failure(503,'Feedback storage unavailable. Please try again later.');
  }
}
