// No report text, identity, cookies or upload metadata are served from this route.
import { publicJpeg } from '../../../../../src/feedback/evidence.js';
import { archiveImage, CONSENT_VERSION, imageDigest, instantImage } from '../../../../../src/feedback/issue.js';

const headers = {
  'Content-Security-Policy': "default-src 'none'; sandbox",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'no-store',
};
const empty = status => new Response(null,{status,headers});

export async function onRequest({request,env,params}) {
  if (!['GET','HEAD'].includes(request.method)) return empty(405);
  const {id,file} = params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id) ||
      !/^[0-9a-f]{64}\.jpg$/.test(file) || new URL(request.url).search) return empty(404);
  const digest = file.slice(0,64);
  let row;
  try {
    // Primary key lookup. The reviewed URL must match as well as the raw image.
    const query = env.FEEDBACK_DB.prepare(`SELECT screenshot,image_digest,issue FROM feedback_outbox
      WHERE id=?1 AND consent_version=?2 AND github_login IS NOT NULL AND rejected=0
        AND created_at > unixepoch()-2592000 AND instr(body,?3)>0`)
      .bind(id,CONSENT_VERSION,'![Game screenshot]('+instantImage(id,digest)+')');
    row = await query.first();
    // GitHub's proxy may start fetching before its issue POST returns. Wait
    // briefly for confirmation, but never serve a pending or failed upload.
    for (const delay of [100,300,800]) {
      if (row?.issue !== 0) break;
      await new Promise(resolve=>setTimeout(resolve,delay));
      row = await query.first();
    }
    if (row?.issue === 0) return empty(503);
  } catch { return empty(503); }
  // The publisher verifies the committed image before clearing D1. Reports
  // eventually expire entirely, so the permanent destination must be derivable.
  if (!row?.screenshot) return new Response(null,{status:302,headers:{...headers,Location:archiveImage(digest)}});
  try {
    const bytes = new Uint8Array(row.screenshot);
    if (row.image_digest !== digest || await imageDigest(bytes) !== digest) return empty(404);
    const image = publicJpeg(bytes);
    return new Response(request.method === 'HEAD' ? null : image, {headers:{
      ...headers,'Content-Type':'image/jpeg','Content-Length':String(image.byteLength),
      'Content-Disposition':'inline; filename="screenshot.jpg"','Cache-Control':'public, max-age=300',
    }});
  } catch { return empty(404); }
}
