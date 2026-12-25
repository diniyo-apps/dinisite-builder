// DiniSite deploy worker. Runs as root from systemd (dinideploy.service), one job at a time, at the lowest priority.
// It treats everything in the job folder as untrusted: it validates the ZIP, unpacks it into a private staging folder,
// then switches the live site folder in a few instant renames. The previous version is kept for one-tap rollback.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';

const E = process.env;
const C = {
  dir: E.DEPLOY_DIR || '/var/lib/dinideploy',
  sites: E.SITES_DIR || '/var/www/sites',
  prev: E.PREV_DIR || '/var/www/.dinideploy-prev',
  stage: E.STAGE_DIR || '/var/www/.dinideploy-stage',
  avail: E.NGX_AVAIL || '/etc/nginx/sites-available',
  enabledDir: E.NGX_ENABLED || '/etc/nginx/sites-enabled',
  addSite: E.ADD_SITE || '/opt/dinideploy/add-site.sh',
  owner: E.WEB_OWNER === undefined ? 'www-data:www-data' : E.WEB_OWNER,   // empty = do not chown (tests)
  verify: E.VERIFY || 'curl',
  maxZip: (Number(E.DEPLOY_MAX_MB) || 60) * 1048576,
  maxFiles: Number(E.DEPLOY_MAX_FILES) || 4000,
  maxUnzipped: (Number(E.DEPLOY_MAX_UNZIPPED_MB) || 150) * 1048576,
  reserveMb: Number(E.DEPLOY_RESERVE_MB) || 500,
};
const MB = 1048576;
const NICE = E.NO_NICE ? '' : 'nice -n 19 ';
const ID_RE = /^[a-f0-9]{16}$/;
const DOMAIN_RE = /^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/;
const inbox = path.join(C.dir, 'inbox'), statusDir = path.join(C.dir, 'status');
const slugOf = (d) => d.replace(/\./g, '-');
class Fail extends Error {}
const fail = (m) => { throw new Fail(m); };

/** The only place that deletes folders. It refuses anything outside the staging and previous-version folders. */
export function rmTree(p) {
  const r = path.resolve(p);
  const ok = [C.stage, C.prev].some((root) => { const rr = path.resolve(root); return r !== rr && r.startsWith(rr + path.sep); });
  if (!ok) throw new Error('refused to delete outside the deploy folders: ' + r);
  fs.rmSync(r, { recursive: true, force: true });
}

function setStatus(id, obj) {
  try {
    const st = fs.statSync(statusDir);
    const t = path.join(statusDir, id + '.' + crypto.randomBytes(3).toString('hex') + '.tmp');
    fs.writeFileSync(t, JSON.stringify({ id, updatedAt: Date.now(), ...obj }), { flag: 'wx', mode: 0o640 });
    try { fs.chownSync(t, st.uid, st.gid); } catch {}
    fs.renameSync(t, path.join(statusDir, id + '.json'));
  } catch {}
}

const freeMb = (p) => { try { const f = fs.statfsSync(p); return Number(f.bavail) * Number(f.bsize) / MB; } catch { return Infinity; } };

function readNoFollow(file, maxBytes) {   // open without following links; must be a plain file
  const fd = fs.openSync(file, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW);
  try { const st = fs.fstatSync(fd); if (!st.isFile()) fail('not a plain file'); if (st.size > maxBytes) fail('file too big'); return { fd, size: st.size }; } catch (e) { fs.closeSync(fd); throw e; }
}
function copyNoFollow(src, dst, max) {
  const { fd, size } = readNoFollow(src, max);
  try { const out = fs.openSync(dst, 'wx', 0o600); try { const buf = Buffer.alloc(1 << 20); let n; while ((n = fs.readSync(fd, buf, 0, buf.length, null)) > 0) fs.writeSync(out, buf, 0, n); } finally { fs.closeSync(out); } } finally { fs.closeSync(fd); }
  return size;
}

function listZip(zipFile) {
  const r = spawnSync('unzip', ['-Z', '-l', zipFile], { encoding: 'utf8', maxBuffer: 64 * MB });
  if (r.status !== 0) fail('The ZIP file is damaged or not a ZIP.');
  const entries = []; let total = 0;
  for (const line of r.stdout.split('\n')) {
    const m = line.match(/^([-dlcbps?])\S{6,9}\s+\S+\s+\S+\s+(\d+)\s+\S+\s+(\d+)\s+\S+\s+\S+\s+\d\d:\d\d\s(.*)$/);
    if (!m) continue;
    entries.push({ type: m[1], size: Number(m[2]), name: m[4] }); total += Number(m[2]);
  }
  return { entries, total };
}
function checkEntries({ entries, total }) {
  if (!entries.length) fail('The ZIP file is empty.');
  if (entries.length > C.maxFiles) fail(`The ZIP has too many files (${entries.length}). The limit is ${C.maxFiles}.`);
  if (total > C.maxUnzipped) fail(`The website is too big when unpacked (${Math.round(total / MB)} MB). The limit is ${Math.round(C.maxUnzipped / MB)} MB.`);
  for (const e of entries) {
    if (e.type !== '-' && e.type !== 'd' && e.type !== '?') fail('The ZIP has a link or special file. It was not installed.');
    const n = e.name;
    if (!n || n.length > 250 || n.startsWith('/') || n.includes('\\') || n.includes('\0') || n.split('/').some((s) => s === '..')) fail('The ZIP has an unsafe file name. It was not installed.');
  }
}
function walk(root) {
  let files = 0, bytes = 0; const stack = [root];
  while (stack.length) {
    const d = stack.pop();
    for (const n of fs.readdirSync(d)) {
      const p = path.join(d, n); const st = fs.lstatSync(p);
      if (st.isSymbolicLink() || !(st.isFile() || st.isDirectory())) fail('The ZIP contained a link or special file. It was not installed.');
      if (st.isDirectory()) stack.push(p); else { files++; bytes += st.size; }
    }
  }
  return { files, bytes };
}
function fixPerms(root) {
  const stack = [root];
  while (stack.length) {
    const d = stack.pop(); fs.chmodSync(d, 0o755);
    for (const n of fs.readdirSync(d)) { const p = path.join(d, n); const st = fs.lstatSync(p); if (st.isDirectory()) stack.push(p); else fs.chmodSync(p, 0o644); }
  }
  if (C.owner) spawnSync('chown', ['-R', C.owner, root]);
}
function verify(domain) {
  if (C.verify === 'skip') return { ok: true, code: 'skipped' };
  let code = '000';
  for (let i = 0; i < 3; i++) {
    const r = spawnSync('curl', ['-s', '-k', '-o', '/dev/null', '-m', '8', '-w', '%{http_code}', '--resolve', `${domain}:443:127.0.0.1`, `https://${domain}/`], { encoding: 'utf8' });
    code = (r.stdout || '000').trim();
    if (code === '200') return { ok: true, code };
    if (code === '000') { const h = spawnSync('curl', ['-s', '-o', '/dev/null', '-m', '8', '-w', '%{http_code}', '-H', `Host: ${domain}`, 'http://127.0.0.1/'], { encoding: 'utf8' }); code = (h.stdout || '000').trim(); if (code === '200' || code === '301' || code === '308') return { ok: true, code }; }
    spawnSync('sleep', ['1']);
  }
  return { ok: code === '000', code };   // could not reach Nginx at all = cannot judge, keep the new version
}
const mv = (a, b) => fs.renameSync(a, b);
const hasDir = (p) => { try { return fs.lstatSync(p).isDirectory(); } catch { return false; } };

function protectedDomain(domain) {   // never touch the builder's own host or any other server's name
  const slug = slugOf(domain);
  let names = []; try { names = fs.readdirSync(C.avail); } catch {}
  for (const n of names) {
    if (n === 'site-' + slug) continue;
    let t = ''; try { t = fs.readFileSync(path.join(C.avail, n), 'utf8'); } catch { continue; }
    for (const m of t.matchAll(/(?:^|[{;])\s*server_name\s+([^;]+);/gm)) if (m[1].trim().split(/\s+/).some((x) => x === domain || x === 'www.' + domain)) return n;
  }
  return null;
}

function doDeploy(job, step) {
  const { id, domain, mode } = job; const slug = slugOf(domain);
  const live = path.join(C.sites, slug), prev = path.join(C.prev, slug);
  const zipIn = path.join(inbox, id + '.zip');
  step('Checking the VM', 5);
  let zsize; try { zsize = fs.lstatSync(zipIn).size; } catch { fail('The uploaded file is missing.'); }
  if (freeMb(C.sites) - (zsize / MB) * 4 < C.reserveMb) fail('Not enough free disk space. Nothing was changed.');
  const owner = protectedDomain(domain); if (owner) fail(`${domain} belongs to another site on this VM (${owner}). Nothing was changed.`);
  if (mode === 'replace' && !hasDir(live)) fail(`${domain} is not a site on this VM yet.`);
  if (mode === 'new' && (hasDir(live) || fs.existsSync(path.join(C.avail, 'site-' + slug)))) fail(`${domain} already exists.`);
  fs.mkdirSync(C.stage, { recursive: true, mode: 0o755 }); fs.mkdirSync(C.prev, { recursive: true, mode: 0o755 });
  const work = path.join(C.stage, id); fs.mkdirSync(work, { mode: 0o700 });
  try {
    step('Copying the upload', 15);
    const zip = path.join(work, 'site.zip');
    copyNoFollow(zipIn, zip, C.maxZip);
    try { fs.rmSync(zipIn, { force: true }); } catch {}
    step('Checking the ZIP', 25);
    checkEntries(listZip(zip));
    step('Unpacking', 40);
    const out = path.join(work, 'x'); fs.mkdirSync(out);
    const sh = spawnSync('sh', ['-c', 'ulimit -f 200000; exec ' + NICE + 'unzip -q -n "$1" -d "$2"', 'sh', zip, out], { encoding: 'utf8' });
    if (sh.status !== 0 && sh.status !== 1) fail('Could not unpack the ZIP.');   // 1 = warnings only
    try { fs.rmSync(path.join(out, '__MACOSX'), { recursive: true, force: true }); } catch {}
    let root = out;
    if (!fs.existsSync(path.join(out, 'index.html'))) {
      const kids = fs.readdirSync(out);
      if (kids.length === 1 && hasDir(path.join(out, kids[0])) && fs.existsSync(path.join(out, kids[0], 'index.html'))) root = path.join(out, kids[0]);
      else fail('This ZIP has no index.html. Use the website ZIP from the builder, not the project file.');
    }
    const w = walk(root); if (w.bytes > C.maxUnzipped) fail('The website is too big when unpacked.');
    step('Preparing files', 55);
    fixPerms(root);
    if (freeMb(C.sites) < C.reserveMb / 2) fail('Disk is too full to switch the site. Nothing was changed.');
    step('Switching the site', 70);
    if (mode === 'new') {
      mv(root, live);
      step('Setting up the web address and HTTPS', 80);
      const r = spawnSync('sh', ['-c', 'exec ' + NICE + 'bash "$1" add "$2"', 'sh', C.addSite, domain], { encoding: 'utf8', env: { ...E, ADD_SITE_KEEP_FILES: '1' } });
      if (r.status !== 0) fail(`The files are on the VM, but the web address or HTTPS setup stopped: ${(r.stdout + r.stderr).trim().split('\n').slice(-3).join(' ').slice(0, 300)} (On the VM, run: dini sites)`);
    } else {
      if (hasDir(prev)) rmTree(prev);
      mv(live, prev);
      try { mv(root, live); } catch (e) { mv(prev, live); throw e; }
      step('Checking the live site', 90);
      const v = verify(domain);
      if (!v.ok) { const bad = path.join(work, 'bad'); mv(live, bad); mv(prev, live); fail(`The new version did not load (answer ${v.code}), so the old version was put back.`); }
    }
    return { files: w.files, bytes: w.bytes };
  } finally { try { rmTree(work); } catch {} }
}

function doRollback(job, step) {
  const { id, domain } = job; const slug = slugOf(domain);
  const live = path.join(C.sites, slug), prev = path.join(C.prev, slug);
  step('Checking', 10);
  if (!hasDir(live) || !hasDir(prev)) fail('There is no older version to go back to.');
  fs.mkdirSync(C.stage, { recursive: true, mode: 0o755 });
  const tmp = path.join(C.stage, id + '.swap');
  step('Going back to the older version', 50);
  mv(live, tmp); try { mv(prev, live); } catch (e) { mv(tmp, live); throw e; } mv(tmp, prev);
  step('Checking the live site', 85);
  const v = verify(domain);
  if (!v.ok) { mv(live, tmp); mv(prev, live); mv(tmp, prev); fail(`The older version did not load (answer ${v.code}), so nothing was changed.`); }
  return {};
}

export function runJob(file) {
  const id = path.basename(file).replace(/\.job$/, '');
  if (!ID_RE.test(id)) { try { fs.rmSync(file, { force: true }); } catch {} return; }
  let job;
  try { const { fd, size } = readNoFollow(file, 4096); try { const b = Buffer.alloc(size); fs.readSync(fd, b, 0, size, 0); job = JSON.parse(b.toString('utf8')); } finally { fs.closeSync(fd); } } catch { try { fs.rmSync(file, { force: true }); } catch {} setStatus(id, { state: 'failed', message: 'The job file was not valid.' }); return; }
  try { fs.rmSync(file, { force: true }); } catch {}   // consume the job first so it can never loop
  const step = (s, pct) => setStatus(id, { state: 'running', action: job.action, domain: job.domain, step: s, pct });
  try {
    if (job.id !== id || !DOMAIN_RE.test(String(job.domain)) || String(job.domain).length > 100) fail('The job had an invalid domain.');
    if (job.action === 'deploy' && !['new', 'replace'].includes(job.mode)) fail('The job had an invalid mode.');
    step('Starting', 1);
    const r = job.action === 'rollback' ? doRollback(job, step) : job.action === 'deploy' ? doDeploy(job, step) : fail('Unknown job.');
    setStatus(id, { state: 'done', action: job.action, domain: job.domain, step: 'Done', pct: 100, url: 'https://' + job.domain, message: job.action === 'rollback' ? 'Went back to the older version.' : 'Your site is live.', ...r });
  } catch (e) {
    setStatus(id, { state: 'failed', action: job.action, domain: job.domain, message: e instanceof Fail ? e.message : 'Unexpected error: ' + String(e.message || e).slice(0, 200) });
  } finally {
    try { fs.rmSync(path.join(inbox, id + '.zip'), { force: true }); fs.rmSync(path.join(inbox, id + '.zip.part'), { force: true }); } catch {}
  }
}

export function runAll() {
  let names = []; try { names = fs.readdirSync(inbox).filter((f) => f.endsWith('.job')).sort(); } catch {}
  for (const n of names) runJob(path.join(inbox, n));
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) runAll();
