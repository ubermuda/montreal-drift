// Private GitHub publisher only. Do not log payloads, secrets or leases.
import { CONSENT_VERSION } from '../../../src/feedback/issue.js';

const headers = { 'Cache-Control':'no-store' };
const empty = status => new Response(null,{status,headers});
const uuid = value => typeof value === 'string' &&
  /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(value);

async function authorized(request, secret) {
  if (typeof secret !== 'string' || secret.length < 32) return false;
  const token = request.headers.get('Authorization');
  if (!token || token.length > 512) return false;
  const hash = async value => new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)));
  const actual = await hash(token), expected = await hash('Bearer '+secret);
  let diff = 0;
  for (let i=0;i<expected.length;i++) diff |= actual[i] ^ expected[i];
  return diff === 0;
}

// Atomic lease. A failed publisher can retry after 15 minutes. The GitHub
// worker checks the receipt marker before posting to avoid duplicate issues.
const claim = imageOnly => `
  UPDATE feedback_outbox SET lease=?1, lease_until=unixepoch()+900
  WHERE id=(
    SELECT id FROM feedback_outbox WHERE consent_version=?2 AND rejected=0
      AND ${imageOnly
        ? 'github_login IS NOT NULL AND screenshot IS NOT NULL AND (issue > 0 OR created_at <= unixepoch()-120)'
        : 'github_login IS NULL AND issue IS NULL'}
      AND created_at > unixepoch()-2592000 AND (lease_until IS NULL OR lease_until <= unixepoch())
    ORDER BY lease_until,created_at,id LIMIT 1
  )
  RETURNING id,title,body,screenshot,image_digest,github_login,issue`;

const close = `
  UPDATE feedback_outbox SET issue=coalesce(?1,issue), rejected=?2, lease=NULL, lease_until=NULL,
    screenshot=NULL, image_digest=NULL
  WHERE id=?3 AND lease=?4 AND lease_until > unixepoch() AND rejected=0
    AND (issue IS NULL OR (github_login IS NOT NULL AND screenshot IS NOT NULL
      AND (issue=0 OR issue=?1 OR ?2=1)))`;

export async function onRequest({ request,env }) {
  if (request.method !== 'POST') return empty(405);
  if (!await authorized(request,env.FEEDBACK_OUTBOX_SECRET)) return empty(403);
  if (new URL(request.url).search || request.headers.get('content-type')?.split(';')[0] !== 'application/json')
    return empty(400);
  const input = await request.json().catch(()=>null);
  if (!input || typeof input !== 'object') return empty(400);
  const {action,id,lease,issue} = input;
  const db = env.FEEDBACK_DB;
  try {
    if (action === 'heartbeat' && Object.keys(input).length === 1) {
      const result = await db.prepare(`INSERT INTO feedback_health(singleton,completed_at)
        VALUES (?1,unixepoch()) ON CONFLICT(singleton) DO UPDATE SET completed_at=excluded.completed_at`)
        .bind(1).run();
      return empty(result.success ? 204 : 503);
    }
    const imageOnly = action === 'claimImage';
    if ((action === 'claim' || imageOnly) && Object.keys(input).length === 1) {
      const token = crypto.randomUUID();
      const row = await db.prepare(claim(imageOnly)).bind(token,CONSENT_VERSION).first();
      if (!row) return empty(204);
      let screenshot = null;
      if (row.screenshot) {
        const data = new Uint8Array(row.screenshot);
        let binary = '';
        for (let i=0;i<data.length;i+=8192) binary += String.fromCharCode(...data.subarray(i,i+8192));
        screenshot = 'data:image/jpeg;base64,'+btoa(binary);
      }
      return Response.json({id:row.id,lease:token,publicConsent:true,title:row.title,body:row.body,
        imageDigest:row.image_digest,screenshot,
        ...(imageOnly ? {imageOnly:true,githubLogin:row.github_login,issue:row.issue} : {})},{headers});
    }
    const ack = action === 'ack';
    if (!uuid(id) || !uuid(lease) || (!ack && action !== 'reject') ||
        Object.keys(input).length !== (ack ? 4 : 3) || (ack && (!Number.isSafeInteger(issue) || issue < 1)))
      return empty(400);
    const result = await db.prepare(close).bind(ack ? issue : null,ack ? 0 : 1,id,lease).run();
    if (!result.success) return empty(503);
    return empty(result.meta.changes === 1 ? 204 : 409);
  } catch {
    return empty(503);
  }
}
