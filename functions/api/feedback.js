// The inbox has no public read path. Never log request bodies or client metadata.
const maxBytes = 24 * 1024;
const fields = new Set(['type','title','details','position','location','siteId','website']);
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

function validate(body) {
  if (!record(body) || Object.keys(body).some(key=>!fields.has(key))) throw Error();
  const { type, position, website = '' } = body;
  if (website !== '' || (type !== 'bug' && type !== 'model')) throw Error();
  const title = checkText(body.title,120,true);
  const details = checkText(body.details,2400,true);
  const location = checkText(body.location,200);
  const siteId = checkText(body.siteId,180);
  if (position !== undefined && (!record(position) || Object.keys(position).length !== 3 ||
      ![position.x,position.z,position.heading].every(Number.isFinite))) throw Error();
  if (type === 'model' && !location && !siteId && !position) throw Error();
  return [type,title,details,location,siteId,position?.x ?? null,position?.z ?? null,position?.heading ?? null];
}

// Keep the checks and insertion atomic across isolates. Shared quotas avoid
// assigning visitors identifiers. IS compares nullable fields including NULL.
const insert = `
  INSERT INTO feedback (id,type,title,details,location,site_id,x,z,heading)
  SELECT ?1,?2,?3,?4,?5,?6,?7,?8,?9
  WHERE (SELECT count(*) FROM feedback WHERE created_at > unixepoch()-60) < 30
    AND (SELECT count(*) FROM feedback WHERE created_at > unixepoch()-86400) < 1000
    AND NOT EXISTS (
      SELECT 1 FROM feedback WHERE created_at > unixepoch()-60
        AND type=?2 AND title=?3 AND details=?4 AND location IS ?5
        AND site_id IS ?6 AND x IS ?7 AND z IS ?8 AND heading IS ?9
    )`;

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
    values = validate(body);
  } catch {
    return failure(400,'Check the feedback fields.');
  }

  try {
    const db = env.FEEDBACK_DB;
    const id = crypto.randomUUID();
    const [, result] = await db.batch([
      db.prepare('DELETE FROM feedback WHERE created_at <= unixepoch()-2592000'),
      db.prepare(insert).bind(id,...values),
    ]);
    if (!result.success) throw Error();
    if (result.meta.changes === 0) return failure(429,'Duplicate or too many submissions. Try again later.');
    if (result.meta.changes !== 1) throw Error();
    return Response.json({ok:true,id},{status:201,headers:{'Cache-Control':'no-store'}});
  } catch {
    return failure(503,'Feedback storage unavailable. Please try again later.');
  }
}
