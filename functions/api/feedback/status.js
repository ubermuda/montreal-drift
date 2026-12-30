// Allow three missed quarter-hour runs. A successful batch can still leave
// older reports waiting. Never expose their count, timestamps or contents.
export async function publisherDelayed(db) {
  const row = await db.prepare(`SELECT
    NOT EXISTS (SELECT 1 FROM feedback_health WHERE singleton=?1
      AND completed_at > unixepoch()-2700)
    OR EXISTS (SELECT 1 FROM feedback_outbox WHERE issue IS NULL AND rejected=0
      AND created_at > unixepoch()-2592000 AND created_at <= unixepoch()-2700)
    AS delayed`).bind(1).first();
  return !!row.delayed;
}

export async function onRequest({request,env}) {
  if (request.method !== 'GET') return new Response(null,{status:405,headers:{Allow:'GET'}});
  try {
    return Response.json({delayed:await publisherDelayed(env.FEEDBACK_DB)},
      {headers:{'Cache-Control':'public, max-age=60'}});
  } catch {
    return new Response(null,{status:503,headers:{'Cache-Control':'no-store'}});
  }
}
