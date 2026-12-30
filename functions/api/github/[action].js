import { origin,configured,githubSession,githubFlow,flowName,sessionName,seal,clearCookie,base64url,random }
  from '../../../src/feedback/github-session.js';

const callback = origin + '/api/github/callback';
const headers = {
  'Cache-Control':'private, no-store',
  'Referrer-Policy':'no-referrer',
  'X-Content-Type-Options':'nosniff',
  'X-Frame-Options':'DENY',
};
const empty = status => new Response(null,{status,headers});
const api = 'https://api.github.com';
const apiHeaders = {
  'Accept':'application/vnd.github+json',
  'User-Agent':'Montreal-Drift-Reports',
  'X-GitHub-Api-Version':'2026-03-10',
};

async function login(env) {
  const state = random(), verifier = random();
  const challenge = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier));
  const query = new URLSearchParams({
    client_id:env.GITHUB_APP_CLIENT_ID,redirect_uri:callback,state,
    code_challenge:base64url(new Uint8Array(challenge)),code_challenge_method:'S256',
  });
  return new Response(null,{status:303,headers:{
    ...headers,Location:'https://github.com/login/oauth/authorize?'+query,
    'Set-Cookie':await seal(env,flowName,{state,verifier},600),
  }});
}

async function github(url,options) {
  const response = await fetch(url,{...options,redirect:'error',signal:AbortSignal.timeout(8000)});
  if (!response.ok) throw Error();
  return response.json();
}

async function exchange(request,env) {
  const params = new URL(request.url).searchParams;
  const flow = await githubFlow(request,env);
  if (!flow || params.has('error') || params.getAll('state').length !== 1 ||
      params.get('state') !== flow.state || params.getAll('code').length !== 1 ||
      !/^[A-Za-z0-9_-]{1,512}$/.test(params.get('code') || '')) return null;
  const grant = await github('https://github.com/login/oauth/access_token',{
    method:'POST',headers:{Accept:'application/json','User-Agent':apiHeaders['User-Agent']},
    body:new URLSearchParams({
      client_id:env.GITHUB_APP_CLIENT_ID,client_secret:env.GITHUB_APP_CLIENT_SECRET,
      code:params.get('code'),redirect_uri:callback,code_verifier:flow.verifier,repository_id:'1515636757',
    }),
  });
  const token = grant.access_token;
  if (grant.error || grant.scope || grant.token_type !== 'bearer' || typeof token !== 'string' ||
      !/^ghu_[\x21-\x7e]{1,1796}$/.test(token)) return null;
  const ttl = Math.min(1800,(grant.expires_in ?? 1805)-5);
  if (!Number.isSafeInteger(ttl) || ttl <= 0) return null;
  const auth = {...apiHeaders,Authorization:'Bearer '+token};
  // GitHub can ignore repository_id when the app lacks access. Check the
  // intended repository by immutable ID as well as the URL used for posting.
  const [user,repo] = await Promise.all([
    github(api+'/user',{headers:auth}),
    github(api+'/repos/ubermuda/montreal-drift',{headers:auth}),
  ]);
  if (repo.id !== 1515636757 || typeof user.login !== 'string' || !/^[A-Za-z0-9-]{1,39}$/.test(user.login)) return null;
  return seal(env,sessionName,{login:user.login,token},ttl);
}

async function logout(request,env) {
  const session = await githubSession(request,env);
  if (session) {
    try {
      // Revoke just this token. Local sign-out must still work if GitHub is down.
      await fetch(api+'/applications/'+env.GITHUB_APP_CLIENT_ID+'/token',{
        method:'DELETE',redirect:'error',signal:AbortSignal.timeout(5000),
        headers:{...apiHeaders,'Content-Type':'application/json',
          Authorization:'Basic '+btoa(env.GITHUB_APP_CLIENT_ID+':'+env.GITHUB_APP_CLIENT_SECRET)},
        body:JSON.stringify({access_token:session.token}),
      });
    } catch { /* Never log OAuth credentials or upstream errors. */ }
  }
  const response = empty(204);
  response.headers.append('Set-Cookie',clearCookie(sessionName));
  response.headers.append('Set-Cookie',clearCookie(flowName));
  return response;
}

function finish(cookie) {
  // No query parameters or upstream messages are reflected into this page.
  const nonce = random();
  const message = JSON.stringify({type:'mtl-github',ok:!!cookie});
  const text = cookie ? 'Signed in.' : 'Sign-in could not be completed.';
  const html = '<!doctype html><html lang="en"><meta charset="utf-8"><title>Montréal Drift</title>'+
    '<p>'+text+' You can close this tab and return to Montréal Drift.</p>'+
    '<script nonce="'+nonce+'">history.replaceState(null,"",location.pathname);'+
    'window.opener?.postMessage('+message+',"'+origin+'");window.close();</script></html>';
  const response = new Response(html,{headers:{
    ...headers,'Content-Type':'text/html; charset=utf-8',
    'Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; frame-ancestors 'none'; base-uri 'none'",
    'Set-Cookie':clearCookie(flowName),
  }});
  if (cookie) response.headers.append('Set-Cookie',cookie);
  return response;
}

export async function onRequest({request,env,params}) {
  const action = params.action;
  if (!['session','login','logout','callback'].includes(action)) return empty(404);
  const post = action === 'login' || action === 'logout';
  if (request.method !== (post ? 'POST' : 'GET')) return empty(405);
  const url = new URL(request.url);
  const site = request.headers.get('Sec-Fetch-Site');
  if (post && (url.origin !== origin || request.headers.get('Origin') !== origin ||
      (site && site !== 'same-origin'))) return empty(403);
  const available = configured(request,env);
  if (action === 'session') {
    const session = await githubSession(request,env);
    return Response.json({available,login:session?.login ?? null},{headers});
  }
  if (action === 'logout') return logout(request,env);
  if (!available) return empty(503);
  try {
    if (action === 'login') return await login(env);
    return finish(await exchange(request,env));
  } catch {
    return finish(null);
  }
}
