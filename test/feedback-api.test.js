import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { origin as production, seal, sessionName } from '../src/feedback/github-session.js';
import { onRequest } from '../functions/api/feedback.js';

import { issuePreview, CONSENT_VERSION } from '../src/feedback/issue.js';
import { onRequest as imageRequest } from '../functions/api/feedback/image/[id]/[file].js';
import { onRequest as health } from '../functions/api/feedback/status.js';
import { onRequest as publisher } from '../functions/api/feedback/outbox.js';

const schema = readFileSync('migrations/0001_feedback.sql','utf8');
const origin = 'https://game.example';
const bug = { type:'bug', page:'gallery', basic:true, title:'  Glitch  ', details:"L'entrée\n'); DROP TABLE feedback; --" };
const model = { type:'model', title:'Corner shop', details:'A photo is available.' };

async function consent(body) {
  const data = {id:crypto.randomUUID(),...body};
  return {...data,preview:await issuePreview(data),publish:true,consentVersion:CONSENT_VERSION};
}
async function submit(db, body, ...args) {
  if (body?.type) {
    try { body = await consent(body); } catch { /* send malformed payload as-is */ }
  }
  return post(db,body,...args);
}
function post(db, body, headers = {}, method = 'POST') {
  const request = new Request(origin+'/api/feedback', {
    method, headers:{ origin, 'content-type':'application/json; charset=utf-8', ...headers },
    body:typeof body === 'string' ? body : JSON.stringify(body),
  });
  return onRequest({ request, env:{ FEEDBACK_DB:db } });
}

// Exercise the actual migration and bound SQL with an isolated SQLite database.
function inbox(t) {
  const sql = new DatabaseSync(':memory:');
  t.after(()=>sql.close());
  sql.exec(schema);
  sql.exec(readFileSync('migrations/0002_feedback_github.sql','utf8'));
  sql.exec(readFileSync('migrations/0003_feedback_health.sql','utf8'));
  const db = {
    prepare(query) {
      const stmt = sql.prepare(query);
      return {
        run:()=>stmt.run(),
        bind(...values) {
          const bindings = Object.fromEntries(values.map((v,i)=>['?'+(i+1),v instanceof ArrayBuffer ? new Uint8Array(v) : v]));
          return { run:()=>({success:true,meta:stmt.run(bindings)}), first:()=>stmt.get(bindings) };
        },
      };
    },
    batch: statements=>statements.map(stmt=>{const result=stmt.run(); return result.meta ? result : {success:true,meta:result};}),
  };
  return { sql, db };
}

test('feedback preserves existing Pages routes and exposes no read method', async () => {
  const { include } = JSON.parse(readFileSync('public/_routes.json'));
  for (const path of ['/live/weather','/live/traffic','/api/feedback','/api/feedback/outbox','/api/feedback/status','/api/feedback/image/*']) assert.ok(include.includes(path));
  for (const method of ['GET','HEAD','OPTIONS','PUT','DELETE']) {
    const response = await submit(null,undefined,{},method);
    assert.equal(response.status,405);
    assert.equal(response.headers.get('Allow'),'POST');
    assert.equal(response.headers.get('Cache-Control'),'no-store');
    assert.equal(response.headers.get('Access-Control-Allow-Origin'),null);
  }
});

test('only same-origin JSON within the byte budget reaches validation', async () => {
  for (const headers of [{origin:'null'},{origin:''},{origin:'https://elsewhere.example'},{'sec-fetch-site':'same-site'}])
    assert.equal((await submit(null,bug,headers)).status,403);
  assert.equal((await submit(null,bug,{'content-type':'text/plain'})).status,415);
  assert.equal((await submit(null,bug,{'content-length':'280000'})).status,413);
  assert.equal((await submit(null,'é'.repeat(140000))).status,413);
});

test('rejects malformed, unsolicited, invalid and oversized fields before storage', async () => {
  const invalid = ['{','null',[],model,{...model,location:' ',siteId:''},
    ...[{type:'other'},{title:' '},{details:null},{location:[]},{siteId:1},{website:'bot'},
      {email:'private'},{title:'a\0b'},{position:null},{position:{x:0,z:0}},
      {position:{x:'1',z:0,heading:1}},{position:{x:1,z:2,heading:3,lat:45}}].map(change=>({...bug,...change}))];
  for (const [key,max] of Object.entries({title:120,details:2400,location:200,siteId:180}))
    invalid.push({...bug,[key]:'a'.repeat(max+1)});
  for (const body of invalid) assert.equal((await submit(null,body)).status,400);
});

test('stores only preview and publication metadata and returns a queue receipt', async t => {
  const {sql,db} = inbox(t);
  const response = await submit(db,bug,{'cf-connecting-ip':'192.0.2.1',cookie:'unused=1'});
  assert.equal(response.status,202);
  const {id,...rest} = await response.json();
  assert.match(id,/^[a-f0-9-]{36}$/);
  assert.deepEqual(rest,{ok:true,delayed:true});
  const row = sql.prepare('SELECT * FROM feedback_outbox').get();
  assert.equal(row.id,id);
  assert.equal(row.title,'Bug · Glitch');
  assert.ok(row.body.includes("    '); DROP TABLE feedback; --"));
  assert.equal(row.screenshot,null);
  assert.doesNotMatch(JSON.stringify(row),/192\.0\.2|unused=1/);
  for (const extra of [{location:'Rue Peel'},{siteId:'fp:42'},{position:{x:0,z:-2.4,heading:0}}])
    assert.equal((await submit(db,{...model,website:'',...extra})).status,202);
  assert.equal((await submit(db,{...model,title:'a'.repeat(120),details:'é'.repeat(2400),
    location:'x'.repeat(200),siteId:'s'.repeat(180)})).status,202);
});

test('expires stale reports and enforces shared quotas and duplicate suppression', async t => {
  const {sql,db} = inbox(t);
  sql.exec(schema);
  assert.equal((await submit(db,bug)).status,202);
  assert.equal((await submit(db,bug)).status,429);
  sql.exec('UPDATE feedback_outbox SET created_at = unixepoch()-2592001');
  for (let i=0;i<30;i++) assert.equal((await submit(db,{...bug,title:String(i)})).status,202);
  assert.equal((await submit(db,bug)).status,429);
  assert.equal(sql.prepare('SELECT count(*) AS n FROM feedback_outbox').get().n,30);
  sql.exec(`UPDATE feedback_outbox SET created_at = unixepoch()-120;
    INSERT INTO feedback_outbox(id,consent_version,title,body,fingerprint,created_at)
    WITH RECURSIVE n(i) AS (VALUES(1) UNION ALL SELECT i+1 FROM n WHERE i<209)
    SELECT 'seed'||i,1,'seed','seed','fingerprint',unixepoch()-120 FROM n`);
  assert.equal((await submit(db,{...bug,title:'last allowed'})).status,202);
  assert.equal((await submit(db,bug)).status,429);
});

test('missing or failed D1 never produces a receipt or leaks diagnostics', async () => {
  for (const db of [undefined,{prepare(){throw Error('private');}},{prepare(){return {bind(){}};},batch(){return [{},{success:false}];}}]) {
    const r = await submit(db,bug);
    assert.equal(r.status,503);
    assert.deepEqual(await r.json(),{ok:false,error:'Feedback storage unavailable. Please try again later.'});
  }
});

// Minimal JPEG marker fixture for structure checks. Pixel decoding is outside the handler.
function jpeg(width=960,height=540) {
  const bytes = Buffer.from([
    0xff,0xd8, 0xff,0xe1,0,5,1,2,3, 0xff,0xfe,0,3,4,
    0xff,0xdb,0,67,0,...Array(64).fill(1),
    0xff,0xc4,0,38,0,1,...Array(16).fill(0),16,1,...Array(16).fill(0),
    0xff,0xc0,0,11,8,height>>8,height&255,width>>8,width&255,1,1,17,0,
    0xff,0xda,0,8,1,1,0,0,63,0, 127,0xff,0xd9,
  ]);
  return 'data:image/jpeg;base64,'+bytes.toString('base64');
}
const sample = [15000,20,-1,0,80,12,-1,0.2,0,31];
const trace = {samples:[sample],events:[[10,'land']]};
const city = {...bug,page:'city',basic:undefined,position:{x:20,z:-1,heading:0},screenshot:jpeg(),trace};

test('city reports store reviewed evidence together for re-encoding', async t => {
  const {sql,db} = inbox(t);
  const r = await submit(db,city);
  assert.equal(r.status,202);
  const {id} = await r.json();
  const row = sql.prepare('SELECT * FROM feedback_outbox WHERE id = ?').get(id);
  assert.equal(row.body,(await issuePreview({...city,id})).body);
  assert.ok(row.body.includes(JSON.stringify(trace)));
  assert.deepEqual(Buffer.from(row.screenshot),Buffer.from(city.screenshot.split(',')[1],'base64'));
  assert.equal((await submit(db,{...city,screenshot:jpeg(540,960)})).status,429);
  assert.equal((await submit(db,{...city,title:'Portrait',screenshot:jpeg(540,960),
    trace:{samples:Array(150).fill(sample),events:Array(32).fill([0,'contextlost'])}})).status,202);
  assert.equal((await submit(db,{...bug,page:'compendium'})).status,202);
});

test('requires explicit basic mode outside driving and rejects unrelated evidence', async () => {
  for (const body of [
    {...bug,page:undefined},{...bug,basic:undefined},{...bug,page:'city'},{...bug,page:'profile'},
    {...bug,trace},{...bug,screenshot:jpeg()},{...bug,position:city.position},
    {...model,location:'A',trace},{...model,location:'A',screenshot:jpeg()},
    {...city,basic:true},{...city,position:undefined},{...city,trace:undefined},{...city,screenshot:undefined},
    {...city,position:{...city.position,x:100001}},{...city,position:{...city.position,heading:4}},
  ]) assert.equal((await submit(null,body)).status,400);
});

test('rejects malformed, oversized and unexpected JPEG attachments', async () => {
  for (const screenshot of [jpeg(961),jpeg(541,541),jpeg(540,961),jpeg(0),jpeg().slice(0,-4),jpeg()+'AAAA',
    jpeg().replace('jpeg','png'),'data:image/jpeg;base64,AA==','data:image/jpeg;base64,'+'A'.repeat(131076)])
    assert.equal((await submit(null,{...city,screenshot})).status,400);
});

test('rejects raw logs, out-of-range input and excessive samples or events', async () => {
  const invalid = [{raw:'KeyboardEvent'},{events:[[1,'KeyA']]},{events:[[1,'error','stack']]},
    {events:Array(33).fill([1,'land'])},{events:[[15001,'land']]},{samples:Array(151).fill(sample)},
    {samples:[sample.slice(1)]},{samples:[[...sample,1]]},
    {samples:Array(150).fill([1,...Array(8).fill(0.1234567890123456),0])}];
  for (const [i,value] of [-1,100001,-100001,-4,2001,-1001,-2,1.1,-1,32].entries())
    invalid.push({samples:[sample.with(i,value)]});
  for (const change of invalid)
    assert.equal((await submit(null,{...city,trace:{...trace,...change}})).status,400);
});

test('the active inbox cannot exceed 1800 rows even after the daily window resets', async t => {
  const {sql,db} = inbox(t);
  sql.exec(`INSERT INTO feedback_outbox(id,consent_version,title,body,fingerprint,created_at)
    WITH RECURSIVE n(i) AS (VALUES(1) UNION ALL SELECT i+1 FROM n WHERE i<1800)
    SELECT 'seed'||i,1,'seed','seed','fingerprint',unixepoch()-90000 FROM n`);
  assert.equal((await submit(db,city)).status,429);
});

test('only a new, exactly reviewed public issue is accepted', async t => {
  const {db,sql} = inbox(t);
  const report = await consent({...bug,title:'@team #123 https://example.com',
    details:'@team\r</details>\n\n~~~\n[link](https://example.com)'});
  assert.equal(report.preview.title,'Bug · team 123 https example com');
  assert.ok(report.preview.body.includes('    @team\n    </details>\n    \n    ~~~\n    [link]'));
  for (const body of [bug,{...report,publish:false},{...report,publish:undefined},
    {...report,consentVersion:0},{...report,details:'different'},{...report,id:crypto.randomUUID()},
    {...report,preview:{...report.preview,title:'replacement'}},{...report,preview:{...report.preview,body:'replacement'}}])
    assert.equal((await post(db,body)).status,400);
  assert.equal(sql.prepare('SELECT count(*) n FROM feedback_outbox').get().n,0);
  assert.equal((await post(db,report)).status,202);
  sql.exec('UPDATE feedback_outbox SET created_at=unixepoch()-120');
  assert.equal((await post(db,report)).status,429);
});

const secret = 'test-only-synthetic-publisher-secret';
function outbox(db,input,token=secret) {
  const request = new Request(origin+'/api/feedback/outbox',{method:'POST',
    headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(input)});
  return publisher({request,env:{FEEDBACK_DB:db,FEEDBACK_OUTBOX_SECRET:secret}});
}

test('publisher requires authorization, leases one new public report, expires stale leases and acknowledges once', async t => {
  const {db,sql} = inbox(t), claim = {action:'claim'};
  sql.exec("CREATE TABLE feedback(details TEXT); INSERT INTO feedback VALUES('private')");
  assert.equal((await outbox(db,claim)).status,204);
  const data = await consent(city);
  assert.equal((await post(db,data)).status,202);
  assert.equal((await outbox(db,claim,'wrong')).status,403);
  const first = await (await outbox(db,claim)).json();
  assert.equal(first.id,data.id);
  assert.equal(first.publicConsent,true);
  assert.equal(first.body,data.preview.body);
  assert.equal(first.title,data.preview.title);
  assert.ok(first.body.includes('/'+first.imageDigest+'.jpg'));
  assert.equal(first.screenshot,city.screenshot);
  assert.equal((await outbox(db,claim)).status,204);
  sql.exec('UPDATE feedback_outbox SET lease_until=unixepoch()-1');
  const second = await (await outbox(db,claim)).json();
  assert.notEqual(second.lease,first.lease);
  const ack = {action:'ack',id:first.id,issue:123,lease:second.lease};
  assert.equal((await outbox(db,{...ack,lease:first.lease})).status,409);
  assert.equal((await outbox(db,{...ack,issue:0})).status,400);
  assert.equal((await outbox(db,ack)).status,204);
  assert.equal((await outbox(db,ack)).status,409);
  assert.equal((await outbox(db,claim)).status,204);
  const row = sql.prepare('SELECT * FROM feedback_outbox').get();
  assert.equal(row.issue,123);
  assert.equal(row.screenshot,null);
});

test('rejected and expired reports cannot be claimed', async t => {
  const {db,sql} = inbox(t), claim = {action:'claim'};
  await submit(db,bug);
  const {id,lease,screenshot} = await (await outbox(db,claim)).json();
  assert.equal(screenshot,null);
  assert.equal((await outbox(db,{action:'reject',id,lease})).status,204);
  assert.equal((await outbox(db,claim)).status,204);
  await submit(db,city);
  sql.exec('UPDATE feedback_outbox SET created_at=unixepoch()-2592001');
  assert.equal((await outbox(db,claim)).status,204);
});

test('only the fixed game origin links to reviewed numeric coordinates', async () => {
  const {preview} = await consent(city);
  assert.ok(preview.body.includes('[Drive there](https://montreal-drift.pages.dev/?x=20&z=-1&heading=0)'));
  assert.ok(!(await consent(bug)).preview.body.includes('[Drive there]'));
});

const auth = { GITHUB_APP_CLIENT_ID:'exampleClientID', GITHUB_APP_CLIENT_SECRET:'mock', SESSION_SECRET:'ab'.repeat(32) };
const githubLogin = 'Player';
async function signed(db, data, cookie) {
  cookie ??= (await seal(auth,sessionName,{login:githubLogin,token:'mock-user-token'},600)).split(';')[0];
  const request = new Request(production+'/api/feedback',{method:'POST',
    headers:{origin:production,cookie,'content-type':'application/json'},body:JSON.stringify(data)});
  return onRequest({request,env:{...auth,FEEDBACK_DB:db}});
}

test('signed submission requires the matching session and exact preview before any reservation', async t => {
  const {db,sql} = inbox(t);
  const report = await consent({...bug,githubLogin});
  const fetch = t.mock.method(globalThis,'fetch',()=>{ throw Error('unexpected'); });
  for (const cookie of ['',sessionName+'=invalid',(await seal(auth,sessionName,{login:githubLogin,token:'expired'},-10)).split(';')[0]])
    assert.equal((await signed(db,report,cookie)).status,401);
  assert.equal((await signed(db,{...report,githubLogin:'SomeoneElse'})).status,401);
  assert.equal((await signed(db,{...report,githubLogin:undefined})).status,401);
  assert.equal((await signed(db,{...report,githubLogin:null})).status,400);
  assert.equal((await signed(db,{...report,details:'changed'})).status,400);
  assert.equal((await signed(db,{...report,token:'untrusted'})).status,400);
  assert.equal(sql.prepare('SELECT count(*) n FROM feedback_outbox').get().n,0);
  assert.equal(fetch.mock.callCount(),0);
});

test('signed city issue is posted once using only the reviewed text, then leased for its image alone', async t => {
  const {db,sql} = inbox(t);
  const report = await consent({...city,githubLogin});
  const fetch = t.mock.method(globalThis,'fetch',async ()=>
    Response.json({number:55,user:{login:githubLogin},...report.preview},{status:201}));
  const results = await Promise.all([signed(db,report),signed(db,report)]);
  assert.ok(results.some(result=>result.status===201));
  for (const response of results) assert.ok([201,409].includes(response.status));
  assert.deepEqual(await (await signed(db,report)).json(),{ok:true,id:report.id,issue:55});
  assert.equal(fetch.mock.callCount(),1);
  const [url,options] = fetch.mock.calls[0].arguments;
  assert.equal(url,'https://api.github.com/repos/ubermuda/montreal-drift/issues');
  assert.equal(options.method,'POST');
  assert.equal(options.redirect,'error');
  assert.equal(options.headers.Authorization,'Bearer mock-user-token');
  assert.deepEqual(JSON.parse(options.body),report.preview);
  const row = sql.prepare('SELECT * FROM feedback_outbox').get();
  assert.doesNotMatch(JSON.stringify(row),/mock-user-token|__Host-mtl-github/);
  assert.equal(row.github_login,githubLogin);
  assert.equal(row.issue,55);
  assert.equal((await outbox(db,{action:'claim'})).status,204);
  const claimed = await (await outbox(db,{action:'claimImage'})).json();
  assert.equal(claimed.imageOnly,true);
  assert.equal(claimed.githubLogin,githubLogin);
  assert.equal(claimed.issue,55);
  assert.equal(claimed.screenshot,city.screenshot);
  const ack = {action:'ack',lease:claimed.lease,id:claimed.id,issue:55};
  assert.equal((await outbox(db,{...ack,issue:56})).status,409);
  assert.equal((await outbox(db,ack)).status,204);
  assert.equal((await outbox(db,ack)).status,409);
  assert.equal((await outbox(db,{action:'claimImage'})).status,204);
  assert.equal(sql.prepare('SELECT screenshot FROM feedback_outbox').get().screenshot,null);
});

test('uncertain publication can be reconciled by image lease only, never reposted', async t => {
  const {db,sql} = inbox(t);
  const report = await consent({...city,githubLogin});
  const fetch = t.mock.method(globalThis,'fetch',()=>{throw Error('mock-user-token');});
  const response = await signed(db,report);
  assert.equal(response.status,409);
  assert.doesNotMatch(await response.text(),/mock-user-token/);
  assert.equal((await signed(db,report)).status,409);
  assert.equal(fetch.mock.callCount(),1);
  assert.equal((await outbox(db,{action:'claim'})).status,204);
  assert.equal((await outbox(db,{action:'claimImage'})).status,204);
  sql.exec('UPDATE feedback_outbox SET created_at=unixepoch()-121');
  assert.equal(sql.prepare('SELECT count(*) n FROM feedback_outbox WHERE issue IS NULL').get().n,0);
  const {issue,id,lease} = await (await outbox(db,{action:'claimImage'})).json();
  assert.equal(issue,0);
  assert.equal((await outbox(db,{action:'ack',lease,id,issue:85})).status,204);
  assert.deepEqual(await (await signed(db,report)).json(),{ok:true,id,issue:85});
  assert.equal(fetch.mock.callCount(),1);
});

test('signed reports without evidence and definite refusals never reach either worker queue', async t => {
  const {db,sql} = inbox(t);
  const basic = await consent({...bug,githubLogin});
  const fetch = t.mock.method(globalThis,'fetch',async ()=>
    Response.json({number:32,user:{login:githubLogin},...basic.preview},{status:201}));
  assert.equal((await signed(db,basic)).status,201);
  fetch.mock.mockImplementation(async ()=>new Response('private',{status:403}));
  const failed = await signed(db,await consent({...city,githubLogin}));
  assert.equal(failed.status,403);
  assert.doesNotMatch(await failed.text(),/private/);
  assert.equal(sql.prepare('SELECT count(*) n FROM feedback_outbox WHERE screenshot IS NOT NULL').get().n,0);
  for (const action of ['claim','claimImage']) assert.equal((await outbox(db,{action})).status,204);
});

test('signed screenshot is served without metadata only after publication, then redirects to the archive', async t => {
  const {db,sql} = inbox(t);
  const report = await consent({...city,githubLogin});
  const url = report.preview.body.match(/!\[Game screenshot\]\(([^)]+)\)/)[1];
  assert.match(url,new RegExp('^https://montreal-drift\\.pages\\.dev/api/feedback/image/'+report.id+'/[0-9a-f]{64}\\.jpg$'));
  const file = url.split('/').at(-1);
  const get = (method='GET',name=file) => imageRequest({
    request:new Request(url,{method}),params:{id:report.id,file:name},env:{FEEDBACK_DB:db},
  });
  assert.equal((await get('POST')).status,405);
  assert.equal((await get('GET','../other.jpg')).status,404);
  let early;
  t.mock.method(globalThis,'fetch',async ()=>{
    early = get();
    return Response.json({number:144,user:{login:githubLogin},...report.preview},{status:201});
  });
  assert.equal((await signed(db,report)).status,201);
  const first = await early;
  assert.equal(first.status,200);
  assert.equal(first.headers.get('Content-Type'),'image/jpeg');
  assert.equal(first.headers.get('X-Content-Type-Options'),'nosniff');
  assert.match(first.headers.get('Content-Security-Policy'),/sandbox/);
  const clean = Buffer.from(await first.arrayBuffer());
  const original = Buffer.from(report.screenshot.split(',')[1],'base64');
  // Both the seven-byte APP1 and five-byte COM segment are dropped.
  assert.deepEqual(clean,Buffer.concat([original.subarray(0,2),original.subarray(14)]));
  const head = await get('HEAD');
  assert.equal(head.status,200);
  assert.equal(head.headers.get('Content-Length'),String(clean.length));
  assert.equal(await head.text(),'');
  sql.exec('UPDATE feedback_outbox SET rejected=1');
  assert.equal((await get()).status,302);
  sql.exec('UPDATE feedback_outbox SET rejected=0');
  const {id,lease} = await (await outbox(db,{action:'claimImage'})).json();
  assert.equal((await outbox(db,{action:'ack',id,lease,issue:144})).status,204);
  for (const phase of ['archived','expired']) {
    if (phase==='expired') sql.exec('DELETE FROM feedback_outbox');
    const redirect = await get();
    assert.equal(redirect.status,302);
    assert.equal(redirect.headers.get('Location'),'https://raw.githubusercontent.com/ubermuda/montreal-drift/feedback-images/'+file);
  }
});

test('unsupported temporary image framing is rejected before a signed report reaches GitHub', async t => {
  const {db} = inbox(t);
  const bytes = Buffer.from(city.screenshot.split(',')[1],'base64');
  bytes[bytes.indexOf(Buffer.from([255,192]))+1] = 0xc2;
  const report = await consent({...city,githubLogin,screenshot:'data:image/jpeg;base64,'+bytes.toString('base64')});
  const fetch = t.mock.method(globalThis,'fetch',()=>{throw Error('unexpected');});
  assert.equal((await signed(db,report)).status,400);
  assert.equal(fetch.mock.callCount(),0);
});

test('only a successful publisher can clear delay and outstanding old reports still warn', async t => {
  const {db,sql} = inbox(t);
  const status = () => health({request:new Request(origin+'/api/feedback/status'),env:{FEEDBACK_DB:db}});
  const pulse = {action:'heartbeat'};
  assert.equal((await outbox(db,pulse,'wrong')).status,403);
  assert.equal((await outbox(db,{...pulse,id:'x'})).status,400);
  assert.deepEqual(await (await status()).json(),{delayed:true});
  assert.equal((await outbox(db,pulse)).status,204);
  assert.deepEqual(await (await status()).json(),{delayed:false});
  assert.equal((await (await submit(db,bug)).json()).delayed,false);
  sql.exec('UPDATE feedback_outbox SET created_at=unixepoch()-2701');
  assert.deepEqual(await (await status()).json(),{delayed:true});
  sql.exec('UPDATE feedback_outbox SET issue=1');
  assert.deepEqual(await (await status()).json(),{delayed:false});
  sql.exec('UPDATE feedback_health SET completed_at=unixepoch()-2701');
  assert.deepEqual(await (await status()).json(),{delayed:true});
  assert.equal((await outbox(db,pulse)).status,204);
  sql.exec('DROP TABLE feedback_health');
  assert.equal((await status()).status,503);
  assert.equal((await (await submit(db,bug)).json()).delayed,true);
});

test('prunes five-day completed rows while retaining outstanding reports and signed images', async t => {
  const {db,sql} = inbox(t);
  for (const title of ['pending','closed','rejected','unconfirmed','image']) {
    assert.equal((await submit(db,{...(title==='image' ? city : bug),title})).status,202);
  }
  sql.exec(`UPDATE feedback_outbox SET created_at=unixepoch()-432001;
    UPDATE feedback_outbox SET issue=2 WHERE title LIKE '%closed';
    UPDATE feedback_outbox SET rejected=1 WHERE title LIKE '%rejected';
    UPDATE feedback_outbox SET github_login='Test',issue=0 WHERE title LIKE '%unconfirmed';
    UPDATE feedback_outbox SET github_login='Test',issue=3 WHERE screenshot IS NOT NULL`);
  assert.equal((await submit(db,bug)).status,202);
  assert.deepEqual(sql.prepare('SELECT title FROM feedback_outbox ORDER BY title').all().map(r=>r.title),
    ['Bug · Glitch','Bug · image','Bug · pending','Bug · unconfirmed']);
});

// CI runs this case in the read-only publisher job with Pillow installed.
if (process.env.FEEDBACK_TEST_PYTHON) test('anonymous city report reaches a simulated verified issue via the real publisher', async t => {
  const {spawn} = await import('node:child_process');
  const {createInterface} = await import('node:readline');
  const {once} = await import('node:events');
  const {db,sql} = inbox(t);
  const child = spawn(process.env.FEEDBACK_TEST_PYTHON,['-B','tools/feedback/offline_publisher.py'],
    {stdio:['pipe','pipe','inherit']});
  t.after(()=>child.kill());
  const finished = once(child,'exit');
  let report, published;
  for await (const line of createInterface({input:child.stdout})) {
    const data = JSON.parse(line);
    if (!report) {
      report = await consent({...city,screenshot:data});
      assert.equal((await post(db,report)).status,202);
      assert.equal((await post(db,report)).status,429);
    } else if (data.published) {
      published = data.published;
    } else {
      const res = await outbox(db,data);
      assert.ok(res.ok);
      child.stdin.write(JSON.stringify(res.status===204 ? null : await res.json())+'\n');
    }
  }
  assert.equal((await finished)[0],0);
  assert.deepEqual({title:published.title,body:published.body},report.preview);
  const saved = sql.prepare('SELECT * FROM feedback_outbox WHERE id=?').get(report.id);
  assert.equal(saved.issue,123);
  assert.equal(saved.screenshot,null);
  assert.equal(sql.prepare('SELECT count(*) AS n FROM feedback_health').get().n,1);
});
