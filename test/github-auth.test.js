import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { onRequest } from '../functions/api/github/[action].js';
import { base64url,githubSession,seal,origin,flowName,sessionName } from '../src/feedback/github-session.js';

const env = {GITHUB_APP_CLIENT_ID:'Iv1.mockclient',GITHUB_APP_CLIENT_SECRET:'synthetic-client-secret',SESSION_SECRET:'cd'.repeat(32)};
const token = 'ghu_syntheticfixture';
const call = (action,{base=origin,method='GET',cookie='',headers={},query='',config=env}={}) => onRequest({
  request:new Request(base+'/api/github/'+action+query,{method,headers:{cookie,origin:base,...headers}}),
  env:config,params:{action},
});
const cookieFor = (response,name) => response.headers.getSetCookie().find(c=>c.startsWith(name+'='));
async function begin() {
  const res = await call('login',{method:'POST'});
  assert.equal(res.status,303);
  const url = new URL(res.headers.get('Location'));
  assert.equal(url.origin+url.pathname,'https://github.com/login/oauth/authorize');
  const params = url.searchParams;
  assert.equal(params.get('code_challenge_method'),'S256');
  assert.equal(params.get('redirect_uri'),origin+'/api/github/callback');
  assert.equal(params.has('code_verifier'),false);
  assert.equal(params.has('client_secret'),false);
  const state = params.get('state');
  assert.equal(state.length,43);
  const line = cookieFor(res,flowName);
  assert.match(line,/; Path=\/; HttpOnly; Secure; SameSite=Lax; Max-Age=600$/);
  assert.ok(!line.includes(state));
  return {cookie:line.split(';')[0],state,query:'?code=synthetic&state='+state,challenge:params.get('code_challenge')};
}

test('GitHub endpoints stay production-only, fail closed and require same-origin POSTs',async t=>{
  t.mock.method(globalThis,'fetch',()=>{throw Error('unexpected fetch')});
  assert.ok(JSON.parse(readFileSync('public/_routes.json')).include.includes('/api/github/*'));
  for (const config of [{},{...env,SESSION_SECRET:'short'},{...env,GITHUB_APP_CLIENT_SECRET:''}]) {
    assert.deepEqual(await (await call('session',{config})).json(),{available:false,login:null});
    assert.equal((await call('login',{method:'POST',config})).status,503);
    assert.equal((await call('callback',{config})).status,503);
  }
  for (const action of ['login','logout']) {
    assert.equal((await call(action)).status,405);
    for (const headers of [{origin:'null'},{origin:'https://elsewhere.example'},{'Sec-Fetch-Site':'same-site'}])
      assert.equal((await call(action,{method:'POST',headers})).status,403);
    assert.equal((await call(action,{base:'https://preview.montreal-drift.pages.dev',method:'POST'})).status,403);
  }
  assert.equal((await call('unknown')).status,404);
  assert.equal(fetch.mock.callCount(),0);
});

test('missing, expired, mismatched, duplicate or denied authorization state never reaches GitHub',async t=>{
  t.mock.method(globalThis,'fetch',()=>{throw Error('unexpected fetch')});
  const flow = await begin();
  const expired = await seal(env,flowName,{state:flow.state,verifier:'fixture'},-1);
  for (const value of [{cookie:''},{cookie:expired.split(';')[0]},{cookie:flow.cookie+'; '+flow.cookie},
    {cookie:(await begin()).cookie},{query:flow.query+'&state=second'},{query:flow.query+'&code=extra'},
    {query:flow.query+'&error=denied'},{query:'?code=untrusted&state=wrong'}]) {
    const res = await call('callback',{...flow,...value});
    assert.match(cookieFor(res,flowName),/Max-Age=0/);
    assert.equal(cookieFor(res,sessionName),undefined);
    const text = await res.text();
    assert.match(text,/"ok":false/);
    assert.doesNotMatch(text,/untrusted|denied|synthetic/);
  }
  assert.equal(fetch.mock.callCount(),0);
});

test('mock PKCE exchange is pinned to one repository, hides credentials and signs out',async t=>{
  const flow = await begin();
  const requests = [];
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    requests.push({url,options});
    if (url === 'https://github.com/login/oauth/access_token')
      return Response.json({access_token:token,token_type:'bearer',refresh_token:'never-retain',expires_in:28800});
    if (url === 'https://api.github.com/user') return Response.json({login:'Driver'});
    if (url === 'https://api.github.com/repos/ubermuda/montreal-drift') return Response.json({id:1515636757});
    throw Error('mock revoke unavailable');
  });
  const res = await call('callback',flow);
  assert.equal(requests.length,3);
  const body = requests[0].options.body;
  assert.equal(body.get('repository_id'),'1515636757');
  assert.equal(body.get('client_secret'),env.GITHUB_APP_CLIENT_SECRET);
  const hash = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(body.get('code_verifier')));
  assert.equal(base64url(new Uint8Array(hash)),flow.challenge);
  assert.ok(requests.every(({options})=>options.redirect==='error'));
  assert.equal(res.headers.get('referrer-policy'),'no-referrer');
  assert.match(res.headers.get('content-security-policy'),/default-src 'none'/);
  const text = await res.text();
  assert.match(text,/"ok":true/);
  assert.doesNotMatch(text,/synthetic|never-retain|Driver/);
  const line = cookieFor(res,sessionName);
  assert.match(line,/; Path=\/; HttpOnly; Secure; SameSite=Strict; Max-Age=1800$/);
  assert.doesNotMatch(line,/synthetic|never-retain|Driver/);
  const cookie = line.split(';')[0];
  const status = await call('session',{cookie});
  assert.match(status.headers.get('Cache-Control'),/no-store/);
  assert.deepEqual(await status.json(),{available:true,login:'Driver'});
  const session = await githubSession(new Request(origin,{headers:{cookie}}),env);
  assert.deepEqual(Object.keys(session).sort(),['expires','login','token']);
  assert.equal(session.token,token);
  const logout = await call('logout',{cookie,method:'POST'});
  assert.equal(logout.status,204);
  assert.equal(requests[3].options.method,'DELETE');
  assert.equal(requests[3].url,'https://api.github.com/applications/Iv1.mockclient/token');
  for (const name of [sessionName,flowName]) assert.match(cookieFor(logout,name),/Max-Age=0/);
});

test('sessions expire and cannot cross cookie purpose, environment, key or app',async()=>{
  const line = await seal(env,sessionName,{token,login:'Driver'},300);
  const cookie = line.split(';')[0];
  const expired = await seal(env,sessionName,{token,login:'Driver'},-1);
  const flow = await begin();
  for (const options of [{cookie:expired.split(';')[0]},{cookie:cookie.replace('=','=0000')},
    {cookie:flow.cookie.replace(flowName,sessionName)},{base:'https://other.example'},
    {config:{...env,SESSION_SECRET:'ab'.repeat(32)}},{config:{...env,GITHUB_APP_CLIENT_ID:'other-app'}}])
    assert.equal((await (await call('session',{cookie,...options})).json()).login,null);
});

test('upstream errors and repository mismatches never create sessions or leak diagnostics',async t=>{
  for (const result of [{error:'private-error'},{access_token:token,token_type:'bearer'},null]) {
    const mock = t.mock.method(globalThis,'fetch',async url=>{
      if (!result) throw Error('private-error');
      return Response.json(url.endsWith('/access_token') ? result : {login:'Driver',id:123});
    });
    const response = await call('callback',await begin());
    assert.equal(cookieFor(response,sessionName),undefined);
    assert.doesNotMatch(await response.text(),/private-error|synthetic/);
    mock.mock.restore();
  }
});
