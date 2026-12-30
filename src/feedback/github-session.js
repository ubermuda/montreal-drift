// Server-only. Keep the OAuth verifier and user token in separate, short-lived,
// authenticated cookies. Neither is available to the game or saved in D1.
export const origin = 'https://montreal-drift.pages.dev';
export const sessionName = '__Host-mtl-github';
export const flowName = '__Host-mtl-github-flow';
export const now = () => Math.floor(Date.now()/1000);
const utf8 = new TextEncoder();

export function configured(request,env) {
  return new URL(request.url).origin === origin &&
    /^[A-Za-z0-9._-]{8,100}$/.test(env.GITHUB_APP_CLIENT_ID || '') &&
    !!env.GITHUB_APP_CLIENT_SECRET?.trim() && /^[0-9a-f]{64}$/.test(env.SESSION_SECRET || '');
}

export function base64url(bytes) {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}

export const random = () => base64url(crypto.getRandomValues(new Uint8Array(32)));

function key(env) {
  const raw = Uint8Array.from(env.SESSION_SECRET.match(/../g),pair=>parseInt(pair,16));
  return crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);
}

const params = (env,name,iv) => ({
  name:'AES-GCM',iv,additionalData:utf8.encode(name+':'+env.GITHUB_APP_CLIENT_ID),
});

function cookie(name,value,seconds) {
  const sameSite = name === flowName ? 'Lax' : 'Strict';
  return name+'='+value+'; Path=/; HttpOnly; Secure; SameSite='+sameSite+'; Max-Age='+seconds;
}

export const clearCookie = name => cookie(name,'',0);

export async function seal(env,name,values,seconds) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const text = JSON.stringify({...values,expires:now()+seconds});
  const encrypted = await crypto.subtle.encrypt(params(env,name,iv),await key(env),utf8.encode(text));
  const bytes = new Uint8Array(12+encrypted.byteLength);
  bytes.set(iv);
  bytes.set(new Uint8Array(encrypted),12);
  return cookie(name,base64url(bytes),seconds);
}

async function read(request,env,name) {
  if (!configured(request,env)) return null;
  const cookies = (request.headers.get('cookie') || '').split(';').map(c=>c.trim()).filter(c=>c.startsWith(name+'='));
  if (cookies.length !== 1) return null;
  const raw = cookies[0].slice(name.length+1);
  if (!/^[A-Za-z0-9_-]{39,3600}$/.test(raw)) return null;
  try {
    const bytes = Uint8Array.from(atob(raw.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
    const data = await crypto.subtle.decrypt(params(env,name,bytes.slice(0,12)),await key(env),bytes.slice(12));
    const value = JSON.parse(new TextDecoder().decode(data));
    return value.expires > now() ? value : null;
  } catch {
    return null;
  }
}

export const githubSession = (request,env) => read(request,env,sessionName);
export const githubFlow = (request,env) => read(request,env,flowName);
