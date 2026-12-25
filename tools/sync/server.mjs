// DiniSite sync server: stores your projects on the VM so every device sees the same sites.
// No dependencies. Listens on 127.0.0.1 only; Nginx (with your login) sits in front of it.
import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { handleDeploy } from './deploy.mjs';

const PORT = Number(process.env.PORT) || 8787;
const HOST = process.env.HOST || '127.0.0.1';
const DIR = process.env.SYNC_DIR || '/var/lib/dinisync';
// Limits (safe small defaults for a small VM). Can be changed from the browser (Settings) or with `dini sync limits`.
const BOUNDS = { maxMb: [1, 100], maxTotalMb: [50, 5000], keepHistory: [0, 5], minFreeMb: [100, 50000] };
const envNum = (k, d) => { const v = process.env[k]; return v !== undefined && v !== '' && Number.isFinite(Number(v)) ? Number(v) : d; };
const lim = { maxMb: envNum('MAX_MB', 20), maxTotalMb: envNum('MAX_TOTAL_MB', 1000), keepHistory: envNum('KEEP_HISTORY', 1), minFreeMb: envNum('MIN_FREE_MB', 1024) };
const clampLim = (o) => { const r = {}; for (const k of Object.keys(BOUNDS)) { const v = Number(o?.[k]); if (o?.[k] !== undefined && Number.isFinite(v)) r[k] = Math.min(BOUNDS[k][1], Math.max(BOUNDS[k][0], Math.round(v))); } return r; };
const MAX_BODY_FN = () => lim.maxMb * 1048576;
const MAX_TOTAL_FN = () => lim.maxTotalMb * 1048576;
const LIM_FILE_NAME = 'config.json';
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const DATA = path.join(DIR, 'data');
const HIST = path.join(DIR, 'history');
const TMP = path.join(DIR, 'tmp');
const INDEX = path.join(DIR, 'index.json');
const LIM_FILE = path.join(DIR, LIM_FILE_NAME);

let items = {}; // id -> { id, name, rev, updatedAt, size, deleted, savedAt }

async function init() {
  for (const d of [DIR, DATA, HIST, TMP]) await fsp.mkdir(d, { recursive: true });
  for (const f of await fsp.readdir(TMP)) await fsp.rm(path.join(TMP, f), { force: true });
  try { items = JSON.parse(await fsp.readFile(INDEX, 'utf8')).items || {}; } catch { items = {}; }
  try { Object.assign(lim, clampLim(JSON.parse(await fsp.readFile(LIM_FILE, 'utf8')))); } catch {}
  await locked(() => cleanup({ tombstoneDays: 30 })).catch(() => {});
  setInterval(() => { locked(() => cleanup({ tombstoneDays: 30 })).catch(() => {}); }, 24 * 3600 * 1000).unref();
}

let chain = Promise.resolve();
const locked = (fn) => { const run = chain.then(fn); chain = run.catch(() => {}); return run; };

async function saveIndex() {
  const t = path.join(TMP, 'index.' + crypto.randomBytes(4).toString('hex'));
  await fsp.writeFile(t, JSON.stringify({ version: 1, items }));
  await fsp.rename(t, INDEX);
}

async function pruneHistory(id) {
  const d = path.join(HIST, id);
  let fl = [];
  try { fl = (await fsp.readdir(d)).filter((f) => /^\d+\.json$/.test(f)).sort((a, b) => parseInt(a) - parseInt(b)); } catch { return; }
  for (const f of fl.slice(0, Math.max(0, fl.length - lim.keepHistory))) await fsp.rm(path.join(d, f), { force: true });
}

async function toHistory(id, rev) {
  const src = path.join(DATA, id + '.json');
  const d = path.join(HIST, id);
  await fsp.mkdir(d, { recursive: true });
  try { await fsp.rename(src, path.join(d, rev + '.json')); } catch { return; }
  await pruneHistory(id);
}

const json = (res, code, obj, extra = {}) => {
  const b = JSON.stringify(obj);
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-DS-Sync': '1', 'Content-Length': Buffer.byteLength(b), ...extra });
  res.end(b);
};

const total = () => Object.values(items).reduce((n, x) => n + (x.deleted ? 0 : x.size || 0), 0);

async function freeBytes() { try { const f = await fsp.statfs(DIR); return Number(f.bavail) * Number(f.bsize); } catch { return null; } }
async function dirSize(d) { let n = 0, c = 0; try { for (const f of await fsp.readdir(d)) { try { n += (await fsp.stat(path.join(d, f))).size; c++; } catch {} } } catch {} return { n, c }; }

/** Frees space: trims old copies to the limit (or drops them all when dropCopies), drops removed projects older than N days, clears stray files. Run inside locked(). */
async function cleanup({ tombstoneDays = 7, all = false, dropCopies = false } = {}) {
  const before = await dirSize(DATA).then(async (d) => { let h = 0; try { for (const x of await fsp.readdir(HIST)) h += (await dirSize(path.join(HIST, x))).n; } catch {} return d.n + h; });
  let purged = 0;
  const cutoff = Date.now() - tombstoneDays * 86400000;
  for (const [id, it] of Object.entries(items)) {
    if (it.deleted && (all || (it.savedAt || 0) < cutoff)) { await fsp.rm(path.join(HIST, id), { recursive: true, force: true }); await fsp.rm(path.join(DATA, id + '.json'), { force: true }); delete items[id]; purged++; }
  }
  for (const id of Object.keys(items)) { if (dropCopies && !items[id].deleted) await fsp.rm(path.join(HIST, id), { recursive: true, force: true }); else await pruneHistory(id); }
  try { for (const d of await fsp.readdir(HIST)) if (!items[d]) await fsp.rm(path.join(HIST, d), { recursive: true, force: true }); } catch {}
  try { for (const f of await fsp.readdir(DATA)) { const id = f.replace(/\.json$/, ''); if (!items[id] || items[id].deleted) await fsp.rm(path.join(DATA, f), { force: true }); } } catch {}
  await saveIndex();
  let h = 0; try { for (const x of await fsp.readdir(HIST)) h += (await dirSize(path.join(HIST, x))).n; } catch {}
  const after = (await dirSize(DATA)).n + h;
  return { freed: Math.max(0, before - after), purged };
}

async function readSmall(req, max = 4096) {
  return new Promise((resolve, reject) => {
    let n = 0; const ch = [];
    req.on('data', (c) => { n += c.length; if (n > max) { if (n - c.length <= max) reject(new Error('too big')); } else ch.push(c); });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(ch).toString('utf8') || '{}')); } catch { reject(new Error('bad json')); } });
    req.on('error', reject);
  });
}

function receive(req, tmpFile) {
  return new Promise((resolve, reject) => {
    const out = fs.createWriteStream(tmpFile);
    let n = 0, first = null, last = null, dead = false;
    const fail = (e) => { if (dead) return; dead = true; out.destroy(); reject(e); };
    req.on('data', (c) => {
      if (dead) return;
      n += c.length;
      if (n > MAX_BODY_FN()) { fail(Object.assign(new Error('too big'), { code: 413 })); return; }
      if (first === null) { const s = c.toString('utf8', 0, Math.min(c.length, 64)).trimStart(); first = s[0] || null; }
      last = c;
      if (!out.write(c)) { req.pause(); out.once('drain', () => req.resume()); }
    });
    req.on('end', () => { if (!dead) out.end(() => { if (dead) return; const t = last ? last.toString('utf8', Math.max(0, last.length - 64)).trimEnd() : ''; resolve({ size: n, ok: first === '{' && t.endsWith('}') }); }); });
    req.on('aborted', () => fail(Object.assign(new Error('aborted'), { code: 400 })));
    req.on('error', fail);
    out.on('error', fail);
  });
}

async function handle(req, res) {
  const url = new URL(req.url, 'http://x');
  let p = url.pathname.replace(/^\/api\/sync/, '') || '/';
  if (req.headers['x-ds-sync'] !== '1') return json(res, 400, { ok: false, error: 'missing sync header' });

  if (p.startsWith('/deploy/') && await handleDeploy(req, res, p, url, json)) return;
  if (req.method === 'GET' && p === '/ping') return json(res, 200, { ok: true, v: 1, items: Object.keys(items).length });
  if (req.method === 'GET' && p === '/list') return json(res, 200, { ok: true, serverTime: Date.now(), items: Object.values(items) });

  if (req.method === 'GET' && p === '/stats') {
    const projects = []; let histBytes = 0, deleted = 0;
    for (const it of Object.values(items)) {
      if (it.deleted) { deleted++; }
      const h = await dirSize(path.join(HIST, it.id));
      histBytes += h.n;
      if (!it.deleted) projects.push({ id: it.id, name: it.name, size: it.size || 0, hist: h.n, histCount: h.c, updatedAt: it.updatedAt });
    }
    let orphan = 0; try { for (const d of await fsp.readdir(HIST)) if (!items[d]) orphan += (await dirSize(path.join(HIST, d))).n; } catch {}
    projects.sort((a, b) => (b.size + b.hist) - (a.size + a.hist));
    return json(res, 200, { ok: true, limits: { ...lim }, bounds: BOUNDS, free: await freeBytes(), projectBytes: total(), historyBytes: histBytes + orphan, removedProjects: deleted, projects });
  }
  if (req.method === 'POST' && p === '/config') {
    let b; try { b = await readSmall(req); } catch (e) { req.resume(); return json(res, 400, { ok: false, error: e.message }, { Connection: 'close' }); }
    const c = clampLim(b);
    await locked(async () => { Object.assign(lim, c); const t = path.join(TMP, 'cfg.' + crypto.randomBytes(4).toString('hex')); await fsp.writeFile(t, JSON.stringify(lim)); await fsp.rename(t, LIM_FILE); await cleanup({ tombstoneDays: 30 }); });
    return json(res, 200, { ok: true, limits: { ...lim } });
  }
  if (req.method === 'POST' && p === '/clean') {
    let b; try { b = await readSmall(req); } catch (e) { req.resume(); return json(res, 400, { ok: false, error: e.message }, { Connection: 'close' }); }
    const days = Number.isFinite(Number(b.tombstoneDays)) ? Math.min(365, Math.max(0, Number(b.tombstoneDays))) : 7;
    const r = await locked(() => cleanup({ tombstoneDays: days, dropCopies: true }));
    return json(res, 200, { ok: true, ...r });
  }

  let m = p.match(/^\/p\/([^/]+)$/);
  if (m) {
    const id = m[1];
    if (!ID_RE.test(id)) return json(res, 400, { ok: false, error: 'bad id' });
    if (req.method === 'GET') {
      const it = items[id];
      if (!it) return json(res, 404, { ok: false, error: 'not found' });
      if (it.deleted) return json(res, 410, { ok: false, error: 'deleted', rev: it.rev });
      const f = path.join(DATA, id + '.json');
      let st; try { st = await fsp.stat(f); } catch { return json(res, 404, { ok: false, error: 'missing file' }); }
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-DS-Sync': '1', 'X-DS-Rev': String(it.rev), 'X-DS-Updated': String(it.updatedAt), 'Content-Length': st.size });
      return fs.createReadStream(f).pipe(res);
    }
    if (req.method === 'PUT') {
      const base = Number(req.headers['x-ds-base']);
      if (!Number.isInteger(base) || base < 0) return json(res, 400, { ok: false, error: 'bad base' });
      const upd = Number(req.headers['x-ds-updated']) || Date.now();
      let name = 'Untitled';
      try { name = decodeURIComponent(String(req.headers['x-ds-name'] || '')).trim().slice(0, 200) || 'Untitled'; } catch {}
      const len = Number(req.headers['content-length']);
      if (len > MAX_BODY_FN()) { req.resume(); return json(res, 413, { ok: false, error: 'project too big' }); }
      const tmp = path.join(TMP, 'put.' + crypto.randomBytes(6).toString('hex'));
      let got;
      try { got = await receive(req, tmp); } catch (e) { await fsp.rm(tmp, { force: true }); return json(res, e.code === 413 ? 413 : 400, { ok: false, error: e.message }); }
      if (!got.ok || got.size < 2) { await fsp.rm(tmp, { force: true }); return json(res, 400, { ok: false, error: 'not a project file' }); }
      try {
        const out = await locked(async () => {
          const cur = items[id];
          const curRev = cur ? cur.rev : 0;
          if (base !== curRev) return { code: 409, body: { ok: false, error: 'conflict', rev: curRev } };
          const others = total() - (cur && !cur.deleted ? cur.size : 0);
          if (others + got.size > MAX_TOTAL_FN()) return { code: 507, body: { ok: false, error: 'server storage full' } };
          const fr = await freeBytes();
          if (fr !== null && fr - got.size < lim.minFreeMb * 1048576) return { code: 507, body: { ok: false, error: 'server disk almost full' } };
          if (cur && !cur.deleted) await toHistory(id, cur.rev);
          await fsp.rename(tmp, path.join(DATA, id + '.json'));
          const rev = curRev + 1;
          items[id] = { id, name, rev, updatedAt: upd, size: got.size, deleted: false, savedAt: Date.now() };
          await saveIndex();
          return { code: 200, body: { ok: true, rev } };
        });
        if (out.code !== 200) await fsp.rm(tmp, { force: true });
        return json(res, out.code, out.body);
      } catch (e) { await fsp.rm(tmp, { force: true }); return json(res, 500, { ok: false, error: 'server error' }); }
    }
    if (req.method === 'DELETE') {
      const base = Number(url.searchParams.get('base'));
      if (!Number.isInteger(base) || base < 0) return json(res, 400, { ok: false, error: 'bad base' });
      const out = await locked(async () => {
        const cur = items[id];
        if (!cur) return { code: 404, body: { ok: false, error: 'not found' } };
        if (cur.deleted) return { code: 200, body: { ok: true, rev: cur.rev } };
        if (base !== cur.rev) return { code: 409, body: { ok: false, error: 'conflict', rev: cur.rev } };
        await toHistory(id, cur.rev);
        items[id] = { ...cur, rev: cur.rev + 1, deleted: true, size: 0, savedAt: Date.now() };
        await saveIndex();
        return { code: 200, body: { ok: true, rev: cur.rev + 1 } };
      });
      return json(res, out.code, out.body);
    }
    return json(res, 405, { ok: false, error: 'method not allowed' });
  }

  m = p.match(/^\/history\/([^/]+)(?:\/(\d+))?$/);
  if (m && req.method === 'GET') {
    const id = m[1];
    if (!ID_RE.test(id)) return json(res, 400, { ok: false, error: 'bad id' });
    const d = path.join(HIST, id);
    if (!m[2]) {
      let fl = [];
      try { fl = await fsp.readdir(d); } catch {}
      const out = [];
      for (const f of fl.filter((x) => /^\d+\.json$/.test(x))) { const st = await fsp.stat(path.join(d, f)); out.push({ rev: parseInt(f), size: st.size, savedAt: st.mtimeMs }); }
      return json(res, 200, { ok: true, versions: out.sort((a, b) => b.rev - a.rev) });
    }
    const f = path.join(d, m[2] + '.json');
    let st; try { st = await fsp.stat(f); } catch { return json(res, 404, { ok: false, error: 'not found' }); }
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-DS-Sync': '1', 'Content-Length': st.size });
    return fs.createReadStream(f).pipe(res);
  }
  return json(res, 404, { ok: false, error: 'not found' });
}

await init();
const server = http.createServer((req, res) => { handle(req, res).catch(() => { try { json(res, 500, { ok: false, error: 'server error' }); } catch {} }); });
server.requestTimeout = 120000;
server.headersTimeout = 20000;
server.listen(PORT, HOST, () => console.log(`dinisync listening on ${HOST}:${PORT}, data in ${DIR}`));
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => server.close(() => process.exit(0)));
