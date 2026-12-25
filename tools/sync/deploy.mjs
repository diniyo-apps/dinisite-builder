// "Deploy to this VM": health check, upload, job queue and status. Runs inside the sync server (unprivileged).
// It never touches website files. It only saves the uploaded ZIP and a small job file; a separate root worker
// (tools/deploy/worker.mjs, started by systemd) validates and installs it. Everything here is small and streaming.
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import dns from 'node:dns/promises';
import crypto from 'node:crypto';

const E = process.env;
export const CFG = {
  dir: E.DEPLOY_DIR || '/var/lib/dinideploy',
  sites: E.SITES_DIR || '/var/www/sites',
  prev: E.PREV_DIR || '/var/www/.dinideploy-prev',
  avail: E.NGX_AVAIL || '/etc/nginx/sites-available',
  maxZip: (Number(E.DEPLOY_MAX_MB) || 60) * 1048576,
  reserveMb: Number(E.DEPLOY_RESERVE_MB) || 500,
};
const MB = 1048576;
const DOMAIN_RE = /^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/;
const ID_RE = /^[a-f0-9]{16}$/;
export const validDomain = (d) => typeof d === 'string' && d.length <= 100 && DOMAIN_RE.test(d);
export const slugOf = (d) => d.replace(/\./g, '-');
const dirs = () => ({ inbox: path.join(CFG.dir, 'inbox'), status: path.join(CFG.dir, 'status'), flag: path.join(CFG.dir, 'enabled') });
const rd = async (f) => { try { return await fsp.readFile(f, 'utf8'); } catch { return ''; } };
const exists = (f) => { try { fs.accessSync(f); return true; } catch { return false; } };

export const enabled = () => exists(dirs().flag);

async function meminfo() {
  const t = await rd(E.DEPLOY_MEMINFO || '/proc/meminfo'); const g = (k) => { const m = t.match(new RegExp('^' + k + ':\\s+(\\d+)', 'm')); return m ? Number(m[1]) / 1024 : null; };
  return { avail: g('MemAvailable'), swapTotal: g('SwapTotal'), swapFree: g('SwapFree') };
}
async function load1() { const t = await rd(E.DEPLOY_LOADAVG || '/proc/loadavg'); const v = parseFloat(t); return Number.isFinite(v) ? v : null; }
async function freeMb() {
  if (E.DEPLOY_FREE_MB) return Number(E.DEPLOY_FREE_MB);
  for (const p of [CFG.sites, path.dirname(CFG.sites)]) { try { const f = await fsp.statfs(p); return Number(f.bavail) * Number(f.bsize) / MB; } catch {} }
  return null;
}
function nginxUp() {
  if (E.DEPLOY_NGINX) return E.DEPLOY_NGINX === 'active';
  try { const pid = parseInt(fs.readFileSync('/run/nginx.pid', 'utf8')); if (!pid) return false; try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } } catch { return false; }
}
async function vmIp(host) {
  if (E.DEPLOY_VM_IP) return E.DEPLOY_VM_IP;
  try { return (await dns.resolve4(host))[0]; } catch { return null; }
}
async function busy() {
  const d = dirs();
  try { if ((await fsp.readdir(d.inbox)).some((f) => f.endsWith('.job'))) return true; } catch {}
  try {
    for (const f of await fsp.readdir(d.status)) {
      if (!f.endsWith('.json')) continue;
      const s = await readStatus(f.slice(0, -5));
      if (s && (s.state === 'queued' || s.state === 'running')) return true;
    }
  } catch {}
  return false;
}

/** Health check before a deploy. level: ok | warn | block. Block means: do not deploy, the VM could slow down. */
export async function health({ size = 0, mode = 'replace', domain = '', host = '' } = {}) {
  const checks = []; const advice = [];
  const add = (id, label, value, level, tip) => { checks.push({ id, label, value, level }); if (tip && level !== 'ok') advice.push(tip); };
  const free = await freeMb();
  const need = (size / MB) * 4;
  if (free === null) add('disk', 'Free disk', 'unknown', 'warn', 'Could not read the free disk space.');
  else {
    const left = free - need;
    const lv = left < CFG.reserveMb ? 'block' : left < CFG.reserveMb * 3 ? 'warn' : 'ok';
    add('disk', 'Free disk', `${Math.round(free)} MB`, lv, lv === 'block' ? `Not enough free disk for this deploy. Run "dini clean" and "dini zips clean" on the VM, then try again.` : 'Disk is getting low. Run "dini clean" soon.');
  }
  const m = await meminfo();
  if (m.avail === null) add('mem', 'Free memory', 'unknown', 'warn', 'Could not read memory.');
  else add('mem', 'Free memory', `${Math.round(m.avail)} MB`, m.avail < 150 ? 'block' : m.avail < 250 ? 'warn' : 'ok', m.avail < 150 ? 'The VM is short of memory. Wait a few minutes, or run "dini status" and "dini fix" on the VM.' : 'Memory is a bit low. A deploy is light, but avoid doing other heavy work now.');
  if (m.swapTotal) {
    const used = 1 - m.swapFree / m.swapTotal;
    add('swap', 'Swap used', Math.round(used * 100) + '%', used > 0.85 ? 'block' : used > 0.6 ? 'warn' : 'ok', used > 0.85 ? 'The VM is using too much swap, so it is already slow. Restart it ("dini reboot") before deploying.' : 'Swap use is high. Consider "dini reboot" at a quiet time.');
  }
  const l = await load1(); const cpus = Math.max(1, os.cpus().length || 1);
  if (l !== null) { const r = l / cpus; add('load', 'CPU load', l.toFixed(2), r > 1.5 ? 'block' : r > 0.8 ? 'warn' : 'ok', r > 1.5 ? 'The VM is very busy right now. Try again in a few minutes.' : 'The VM is fairly busy. A deploy is gentle, but wait if visitors are on your sites.'); }
  const ng = nginxUp(); add('nginx', 'Web server (Nginx)', ng ? 'running' : 'NOT running', ng ? 'ok' : 'block', 'Nginx is not running. On the VM run "dini fix".');
  if (size) add('size', 'ZIP size', (size / MB).toFixed(1) + ' MB', size > CFG.maxZip ? 'block' : size > 25 * MB ? 'warn' : 'ok', size > CFG.maxZip ? `The website is bigger than ${Math.round(CFG.maxZip / MB)} MB. Shrink the pictures with the Image optimizer tool first.` : 'Big site. Pictures are usually the reason. The Image optimizer tool can shrink them and keep pages fast.');
  if (await busy()) add('busy', 'Another deploy', 'running', 'block', 'Another deploy is still running. Wait for it to finish.');
  if (mode === 'new' && domain) {
    const ip = await vmIp(host);
    let dnsIp = null;
    if (E.DEPLOY_FAKE_DNS) { try { dnsIp = JSON.parse(E.DEPLOY_FAKE_DNS)[domain] || null; } catch {} }   // test hook
    else { try { dnsIp = (await dns.resolve4(domain))[0]; } catch {} }
    if (!ip) add('dns', 'Domain points here', 'cannot check', 'warn', 'Could not find this VM\'s address to check the domain.');
    else add('dns', 'Domain points here', dnsIp ? (dnsIp === ip ? 'yes' : 'no (' + dnsIp + ')') : 'not found', dnsIp === ip ? 'ok' : 'block', `${domain} must point to ${ip} first (an A record at DuckDNS or your domain host). Wait a few minutes after changing it, then try again.`);
  }
  const level = checks.some((c) => c.level === 'block') ? 'block' : checks.some((c) => c.level === 'warn') ? 'warn' : 'ok';
  return { level, checks, advice: [...new Set(advice)] };
}

async function confDomain(slug) {
  const t = await rd(path.join(CFG.avail, 'site-' + slug));
  const m = t.match(/(?:^|[{;])\s*server_name\s+([^;]+);/m);
  return m ? m[1].trim().split(/\s+/)[0] : null;
}
export async function listSites() {
  const out = [];
  let names = []; try { names = await fsp.readdir(CFG.sites); } catch {}
  for (const n of names.sort()) {
    if (n.startsWith('.')) continue;
    let st; try { st = await fsp.stat(path.join(CFG.sites, n)); } catch { continue; }
    if (!st.isDirectory()) continue;
    const domain = await confDomain(n); if (!domain) continue;
    let upd = 0; try { upd = (await fsp.stat(path.join(CFG.sites, n, 'index.html'))).mtimeMs; } catch {}
    out.push({ domain, updatedAt: upd, hasPrev: exists(path.join(CFG.prev, n)) });
  }
  return out;
}

export async function readStatus(id) {
  if (!ID_RE.test(id)) return null;
  try {
    const f = path.join(dirs().status, id + '.json'); const s = JSON.parse(await fsp.readFile(f, 'utf8'));
    if ((s.state === 'queued' || s.state === 'running') && Date.now() - (s.updatedAt || 0) > 10 * 60000) return { ...s, state: 'failed', message: 'The VM did not finish in time. On the VM run: dini deploy status' };
    return s;
  } catch { return null; }
}
async function putStatus(id, obj) {
  const d = dirs().status; await fsp.mkdir(d, { recursive: true });
  const t = path.join(d, id + '.' + crypto.randomBytes(3).toString('hex') + '.tmp');
  await fsp.writeFile(t, JSON.stringify({ id, updatedAt: Date.now(), ...obj })); await fsp.rename(t, path.join(d, id + '.json'));
}
async function prune() {
  try { const d = dirs().status; const fl = (await fsp.readdir(d)).filter((f) => f.endsWith('.json')); const old = Date.now() - 7 * 86400000;
    for (const f of fl) { const st = await fsp.stat(path.join(d, f)); if (st.mtimeMs < old) await fsp.rm(path.join(d, f), { force: true }); } } catch {}
}

let chain = Promise.resolve();
const locked = (fn) => { const r = chain.then(fn); chain = r.catch(() => {}); return r; };

async function queue(job) {
  const d = dirs(); await fsp.mkdir(d.inbox, { recursive: true }); await fsp.mkdir(d.status, { recursive: true });
  await putStatus(job.id, { state: 'queued', action: job.action, domain: job.domain, step: 'Waiting for the VM', pct: 0 });
  const t = path.join(d.inbox, job.id + '.job.tmp');
  await fsp.writeFile(t, JSON.stringify({ ...job, created: Date.now() }));
  await fsp.rename(t, path.join(d.inbox, job.id + '.job'));   // the worker starts when this file appears
}

function receiveZip(req, tmp, max) {
  return new Promise((resolve, reject) => {
    const out = fs.createWriteStream(tmp, { flags: 'wx', mode: 0o600 });
    let n = 0, head = Buffer.alloc(0), dead = false;
    const fail = (e) => { if (dead) return; dead = true; out.destroy(); reject(e); };
    req.on('data', (c) => {
      if (dead) return; n += c.length;
      if (n > max) return fail(Object.assign(new Error('too big'), { code: 413 }));
      if (head.length < 4) head = Buffer.concat([head, c.subarray(0, 4 - head.length)]);
      if (!out.write(c)) { req.pause(); out.once('drain', () => req.resume()); }
    });
    req.on('end', () => { if (!dead) out.end(() => resolve({ size: n, zip: head.length >= 4 && head[0] === 0x50 && head[1] === 0x4b && head[2] === 3 && head[3] === 4 })); });
    req.on('aborted', () => fail(Object.assign(new Error('aborted'), { code: 400 })));
    req.on('error', fail); out.on('error', fail);
  });
}

/** Returns true when it handled the request. `p` is the path after /api/sync. */
export async function handleDeploy(req, res, p, url, json) {
  if (!p.startsWith('/deploy/')) return false;
  const host = String(req.headers.host || '').replace(/:\d+$/, '').toLowerCase();
  if (p === '/deploy/info' && req.method === 'GET') {
    if (!enabled()) return json(res, 200, { ok: true, enabled: false }), true;
    const mode = url.searchParams.get('mode') === 'new' ? 'new' : 'replace';
    const dom = (url.searchParams.get('domain') || '').toLowerCase();
    const h = await health({ size: Math.max(0, Number(url.searchParams.get('size')) || 0), mode, domain: validDomain(dom) ? dom : '', host });
    return json(res, 200, { ok: true, enabled: true, builderHost: host, maxMb: Math.round(CFG.maxZip / MB), health: h, sites: await listSites() }), true;
  }
  if (!enabled()) return json(res, 404, { ok: false, error: 'Deploy is not installed on this VM. Run: dini deploy install' }), true;

  let m = p.match(/^\/deploy\/job\/([a-f0-9]+)$/);
  if (m && req.method === 'GET') {
    const s = await readStatus(m[1]); if (!s) return json(res, 404, { ok: false, error: 'unknown job' }), true;
    return json(res, 200, { ok: true, job: s }), true;
  }

  if ((p === '/deploy/upload' || p === '/deploy/rollback') && req.method === 'POST') {
    const domain = (url.searchParams.get('domain') || '').toLowerCase();
    const bad = (code, error, extra = {}) => { req.resume(); return json(res, code, { ok: false, error, ...extra }, { Connection: 'close' }), true; };
    if (!validDomain(domain)) return bad(400, 'That does not look like a domain name (example: mysite.duckdns.org).');
    if (domain === host || domain === 'localhost') return bad(400, 'That is the builder itself. It can never be replaced from here.');
    const slug = slugOf(domain);
    const live = exists(path.join(CFG.sites, slug));
    const isNew = !live;
    if (p === '/deploy/rollback') {
      if (!live || !exists(path.join(CFG.prev, slug))) return bad(404, 'There is no older version to go back to for this site.');
      return await locked(async () => {
        const h = await health({ size: 0 }); if (h.level === 'block') return bad(409, 'health', { health: h });
        const id = crypto.randomBytes(8).toString('hex'); await queue({ id, action: 'rollback', domain }); await prune();
        return json(res, 200, { ok: true, id }), true;
      });
    }
    const requested = url.searchParams.get('mode') === 'new' ? 'new' : 'replace';
    if (requested === 'replace' && isNew) return bad(404, `${domain} is not a site on this VM yet. Choose "New site".`);
    if (requested === 'new' && !isNew) return bad(409, `${domain} already exists. Choose it from the list to replace it.`);
    if (requested === 'new' && (await confDomain(slug))) return bad(409, `${domain} already has an Nginx site.`);
    const len = Number(req.headers['content-length']);
    if (!Number.isFinite(len) || len < 22) return bad(411, 'The upload has no size. Please try again.');
    if (len > CFG.maxZip) return bad(413, `The website is bigger than ${Math.round(CFG.maxZip / MB)} MB.`, { health: await health({ size: len, mode: requested, domain, host }) });
    return await locked(async () => {
      const h = await health({ size: len, mode: requested, domain, host });
      if (h.level === 'block') return bad(409, 'health', { health: h });
      const id = crypto.randomBytes(8).toString('hex'); const d = dirs(); await fsp.mkdir(d.inbox, { recursive: true });
      const tmp = path.join(d.inbox, id + '.zip.part');
      let got; try { got = await receiveZip(req, tmp, CFG.maxZip); } catch (e) { await fsp.rm(tmp, { force: true }); return json(res, e.code === 413 ? 413 : 400, { ok: false, error: e.code === 413 ? 'too big' : 'upload stopped' }), true; }
      if (!got.zip) { await fsp.rm(tmp, { force: true }); return json(res, 400, { ok: false, error: 'That is not a ZIP file. Use the website ZIP from the builder.' }), true; }
      await fsp.rename(tmp, path.join(d.inbox, id + '.zip'));
      await queue({ id, action: 'deploy', mode: requested, domain, size: got.size }); await prune();
      return json(res, 200, { ok: true, id, health: h }), true;
    });
  }
  return json(res, 404, { ok: false, error: 'not found' }), true;
}
