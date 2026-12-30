import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { onRequest } from '../functions/api/feedback.js';

const schema = readFileSync('migrations/0001_feedback.sql','utf8');
const origin = 'https://game.example';
const bug = { type:'bug', title:'  Glitch  ', details:"L'entrée\n'); DROP TABLE feedback; --" };
const model = { type:'model', title:'Corner shop', details:'A photo is available.' };

function submit(db, body, headers = {}, method = 'POST') {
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
  const db = {
    prepare(query) {
      const stmt = sql.prepare(query);
      return {
        run:()=>stmt.run(),
        bind(...values) {
          const bindings = Object.fromEntries(values.map((v,i)=>['?'+(i+1),v]));
          return { run:()=>stmt.run(bindings) };
        },
      };
    },
    batch: statements=>statements.map(stmt=>({success:true,meta:stmt.run()})),
  };
  return { sql, db };
}

test('feedback preserves existing Pages routes and exposes no read method', async () => {
  const { include } = JSON.parse(readFileSync('public/_routes.json'));
  for (const path of ['/live/weather','/live/traffic','/api/feedback']) assert.ok(include.includes(path));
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
  assert.equal((await submit(null,bug,{'content-length':'50000'})).status,413);
  assert.equal((await submit(null,'é'.repeat(13000))).status,413);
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

test('stores only permitted fields, protects SQL values and returns an opaque receipt', async t => {
  const {sql,db} = inbox(t);
  const response = await submit(db,bug,{'cf-connecting-ip':'192.0.2.1',cookie:'unused=1'});
  assert.equal(response.status,201);
  const {id,...rest} = await response.json();
  assert.match(id,/^[a-f0-9-]{36}$/);
  assert.deepEqual(rest,{ok:true});
  const row = sql.prepare('SELECT * FROM feedback').get();
  assert.deepEqual({...row},{id,created_at:row.created_at,type:'bug',title:'Glitch',details:bug.details,
    location:null,site_id:null,x:null,z:null,heading:null});
  for (const extra of [{location:'Rue Peel'},{siteId:'fp:42'},{position:{x:0,z:-2.4,heading:0}}])
    assert.equal((await submit(db,{...model,website:'',...extra})).status,201);
  assert.equal((await submit(db,{...model,title:'a'.repeat(120),details:'é'.repeat(2400),
    location:'x'.repeat(200),siteId:'s'.repeat(180)})).status,201);
});

test('expires stale reports and enforces shared quotas and duplicate suppression', async t => {
  const {sql,db} = inbox(t);
  sql.exec(schema);
  assert.equal((await submit(db,bug)).status,201);
  assert.equal((await submit(db,bug)).status,429);
  sql.exec('UPDATE feedback SET created_at = unixepoch()-2592001');
  for (let i=0;i<30;i++) assert.equal((await submit(db,{...bug,title:String(i)})).status,201);
  assert.equal((await submit(db,bug)).status,429);
  assert.equal(sql.prepare('SELECT count(*) AS n FROM feedback').get().n,30);
  sql.exec(`UPDATE feedback SET created_at = unixepoch()-120;
    INSERT INTO feedback(id,type,title,details,created_at)
    WITH RECURSIVE n(i) AS (VALUES(1) UNION ALL SELECT i+1 FROM n WHERE i<970)
    SELECT 'seed'||i,'bug','seed','seed',unixepoch()-120 FROM n`);
  assert.equal((await submit(db,bug)).status,429);
});

test('missing or failed D1 never produces a receipt or leaks diagnostics', async () => {
  for (const db of [undefined,{prepare(){throw Error('private');}},{prepare(){return {bind(){}};},batch(){return [{},{success:false}];}}]) {
    const r = await submit(db,bug);
    assert.equal(r.status,503);
    assert.deepEqual(await r.json(),{ok:false,error:'Feedback storage unavailable. Please try again later.'});
  }
});
