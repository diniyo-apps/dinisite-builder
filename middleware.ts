// DiniSite Builder login gate (runs on Vercel before the app loads).
// - Does nothing until the DINISITE_AUTH environment variable is set (so it can never lock you out by accident).
// - The password is never stored in the browser or in the code. Only a salted PBKDF2 hash lives in Vercel settings.
// - See LOGIN.md for set-up, change and recovery steps.
import { next } from '@vercel/functions';

const COOKIE = 'ds_auth';
const enc = new TextEncoder();

const hex = (b: ArrayBuffer | Uint8Array) => Array.from(new Uint8Array(b as ArrayBuffer), (x) => x.toString(16).padStart(2, '0')).join('');
const fromHex = (s: string) => new Uint8Array((s.match(/../g) || []).map((h) => parseInt(h, 16)));
const same = (a: string, b: string) => { let d = a.length ^ b.length; const n = Math.max(a.length, b.length); for (let i = 0; i < n; i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0); return d === 0; };

function parse(v: string): { iter: number; salt: Uint8Array; hash: string } | null {
  const p = v.trim().split('$');
  if (p.length !== 4 || p[0] !== 'pbkdf2') return null;
  const iter = parseInt(p[1], 10);
  if (!(iter >= 10000 && iter <= 1000000) || !/^[0-9a-f]{16,}$/i.test(p[2]) || !/^[0-9a-f]{64}$/i.test(p[3])) return null;
  return { iter, salt: fromHex(p[2]), hash: p[3].toLowerCase() };
}

async function pbkdf2(password: string, salt: Uint8Array, iter: number): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, key, 256));
}

async function sign(secret: string, msg: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, enc.encode(msg)));
}

async function makeCookie(secret: string, days: number): Promise<string> {
  const exp = String(Math.floor(Date.now() / 1000) + days * 86400);
  return `${COOKIE}=${exp}.${await sign(secret, exp)}; Path=/; Max-Age=${days * 86400}; HttpOnly; Secure; SameSite=Strict`;
}

async function hasValidCookie(req: Request, secret: string): Promise<boolean> {
  const m = new RegExp('(?:^|;\\s*)' + COOKIE + '=(\\d+)\\.([0-9a-f]{64})').exec(req.headers.get('cookie') || '');
  if (!m) return false;
  if (parseInt(m[1], 10) < Date.now() / 1000) return false;
  return same(await sign(secret, m[1]), m[2]);
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
const safeNext = (p: string) => (/^\/(?!\/)[^\s\\]*$/.test(p) && !p.startsWith('/__') ? p : '/');

function page(error: string, nextPath: string, status: number, setup = false): Response {
  const body = setup
    ? `<h1>Login needs fixing</h1><p>The login is switched on, but the saved password code looks wrong. Open Vercel, go to this project's Settings, then Environment Variables, and replace <b>DINISITE_AUTH</b> with a fresh code from make-password.html. See LOGIN.md.</p>`
    : `<h1>DiniSite Builder</h1><p class="sub">Sign in to continue</p>
<form method="post" action="/__login">
<input type="hidden" name="next" value="${esc(nextPath)}">
<label for="pw">Password</label>
<input id="pw" name="password" type="password" autocomplete="current-password" autofocus required maxlength="200">
${error ? `<p class="err" role="alert">${esc(error)}</p>` : ''}
<label class="chk"><input type="checkbox" name="remember" value="1"> Keep me signed in for 30 days</label>
<button type="submit">Sign in</button>
</form>
<p class="help">Forgot your password? You can reset it in your Vercel settings. See LOGIN.md.</p>`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Sign in · DiniSite Builder</title>
<style>:root{--bg:#f6f7fb;--card:#fff;--text:#0f172a;--muted:#566074;--line:#d5d9e4;--brand:#4338ca;--on:#fff;--err:#b42318}
@media(prefers-color-scheme:dark){:root{--bg:#0b0f1a;--card:#151b2e;--text:#f1f5f9;--muted:#a3adc2;--line:#2b3350;--brand:#a5b4fc;--on:#0b0f1a;--err:#fca5a5}}
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:16px;background:var(--bg);color:var(--text);font:16px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
main{width:100%;max-width:380px;background:var(--card);border:1px solid var(--line);border-radius:20px;padding:28px}
h1{margin:0 0 4px;font-size:1.4rem}.sub{margin:0 0 20px;color:var(--muted)}label{display:block;font-weight:600;margin:0 0 6px}
input[type=password]{width:100%;padding:12px 14px;border:1px solid var(--line);border-radius:12px;background:transparent;color:var(--text);font:inherit}
input:focus-visible,button:focus-visible{outline:3px solid var(--brand);outline-offset:2px}
.chk{display:flex;gap:8px;align-items:center;font-weight:400;margin:14px 0}.err{color:var(--err);margin:10px 0 0;font-weight:600}
button{width:100%;padding:12px;border:0;border-radius:12px;background:var(--brand);color:var(--on);font:inherit;font-weight:700;cursor:pointer}
.help{margin:18px 0 0;color:var(--muted);font-size:.85rem}</style></head><body><main>${body}</main></body></html>`;
  return new Response(html, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-ds-auth': '1', 'x-ds-kind': 'vercel' } });
}

export default async function middleware(request: Request) {
  const stored = (process.env.DINISITE_AUTH || '').trim();
  if (!stored) return next(); // login not switched on yet
  const url = new URL(request.url);
  const path = url.pathname;
  const cfg = parse(stored);
  if (!cfg) return page('', '/', 500, true);

  // The password helper only makes a code on your own device. It must stay open so you can recover a lost password.
  if (path === '/make-password.html' && request.method === 'GET') return next();

  if (path === '/__status') return new Response('{"protected":true}', { status: 200, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-ds-auth': '1' } });

  if (path === '/__logout') {
    return new Response(null, { status: 303, headers: { location: '/', 'set-cookie': `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict`, 'cache-control': 'no-store' } });
  }

  if (path === '/__login' && request.method === 'POST') {
    let pw = '', nextPath = '/', remember = false;
    try { const f = await request.formData(); pw = String(f.get('password') || ''); nextPath = safeNext(String(f.get('next') || '/')); remember = f.get('remember') === '1'; } catch { /* bad body */ }
    const ok = pw.length > 0 && pw.length <= 200 && same(await pbkdf2(pw, cfg.salt, cfg.iter), cfg.hash);
    if (!ok) { await new Promise((r) => setTimeout(r, 1000)); return page('That password is not right. Try again.', nextPath, 401); }
    return new Response(null, { status: 303, headers: { location: nextPath, 'set-cookie': await makeCookie(stored, remember ? 30 : 1), 'cache-control': 'no-store' } });
  }

  if (await hasValidCookie(request, stored)) return next();

  const wantsPage = request.method === 'GET' && (request.headers.get('accept') || '').includes('text/html');
  if (!wantsPage) return new Response('Sign in required', { status: 401, headers: { 'cache-control': 'no-store', 'x-ds-auth': '1' } });
  return page('', safeNext(path + url.search), 401);
}
