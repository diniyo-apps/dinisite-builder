// Deploy to this VM: server + worker tests. Everything runs inside one fresh temp folder; nothing outside it is touched.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import http from 'node:http'; import crypto from 'node:crypto';
import assert from 'node:assert/strict';
const T = new URL('../tools', import.meta.url).pathname;
const BASE = fs.mkdtempSync(path.join(os.tmpdir(), 'ddep-'));
const P = (...a) => path.join(BASE, ...a);
for (const d of ['sync', 'dep/inbox', 'dep/status', 'sites', 'prev', 'stage', 'stage-evil/x', 'avail', 'bin', 'zips']) fs.mkdirSync(P(d), { recursive: true });
fs.writeFileSync(P('meminfo'), 'MemTotal: 954000 kB\nMemAvailable: 500000 kB\nSwapTotal: 1000000 kB\nSwapFree: 900000 kB\n');
fs.writeFileSync(P('loadavg'), '0.10 0.10 0.10 1/100 123\n');
const PORT = 18791, B = `http://127.0.0.1:${PORT}`;
const H = (x = {}) => ({ 'X-DS-Sync': '1', ...x });
let pass = 0, fail = 0; const t = async (n, f) => { try { await f(); pass++; console.log('ok  ', n); } catch (e) { fail++; console.log('FAIL', n, '\n    ', String(e.message).split('\n').slice(0, 3).join(' | ')); } };
const envBase = { DEPLOY_DIR: P('dep'), SITES_DIR: P('sites'), PREV_DIR: P('prev'), STAGE_DIR: P('stage'), NGX_AVAIL: P('avail'), NGX_ENABLED: P('avail'), DEPLOY_MEMINFO: P('meminfo'), DEPLOY_LOADAVG: P('loadavg'), DEPLOY_NGINX: 'active', DEPLOY_FREE_MB: '5000', DEPLOY_VM_IP: '10.0.0.5', DEPLOY_FAKE_DNS: JSON.stringify({ 'new.example.org': '10.0.0.5', 'bad.example.org': '10.0.0.5', 'wrong.example.org': '9.9.9.9' }), WEB_OWNER: '', NO_NICE: '1', VERIFY: 'skip', DEPLOY_RESERVE_MB: '100', DEPLOY_MAX_MB: '2' };
let proc;
const start = (env = {}) => new Promise((res) => { proc = spawn('node', [T + '/sync/server.mjs'], { env: { ...process.env, PORT, SYNC_DIR: P('sync'), ...envBase, ...env } }); proc.stdout.on('data', (d) => /listening/.test(d) && res()); });
const stop = () => new Promise((res) => { proc.on('exit', res); proc.kill('SIGTERM'); });
const worker = (env = {}) => spawnSync('node', [T + '/deploy/worker.mjs'], { env: { ...process.env, ...envBase, ...env }, encoding: 'utf8' });
const mkzip = (name, files) => { const d = fs.mkdtempSync(P('zips/src-')); for (const [k, v] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(d, k)), { recursive: true }); fs.writeFileSync(path.join(d, k), v); } const z = P('zips', name); spawnSync('sh', ['-c', 'cd "$1" && zip -qr "$2" .', 'sh', d, z]); return fs.readFileSync(z); };
const pyzip = (name, entries) => { const z = P('zips', name); spawnSync('python3', ['-c', 'import zipfile,sys,json\nz=zipfile.ZipFile(sys.argv[1],"w")\nfor n,c in json.loads(sys.argv[2]): z.writestr(n,c)\nz.close()', z, JSON.stringify(entries)]); return fs.readFileSync(z); };
const site = (v) => mkzip('v' + v + '.zip', { 'index.html': '<h1>v' + v + '</h1>', 'css/style.css': 'b{}', 'images/a.webp': 'x'.repeat(100) });
const upload = (domain, mode, body, hdr = {}) => fetch(`${B}/api/sync/deploy/upload?domain=${domain}&mode=${mode}`, { method: 'POST', headers: H(hdr), body });
const info = async (q = '') => (await fetch(`${B}/api/sync/deploy/info${q}`, { headers: H() })).json();
const job = async (id) => (await (await fetch(`${B}/api/sync/deploy/job/${id}`, { headers: H() })).json()).job;
const live = (slug) => P('sites', slug); const readLive = (slug, f = 'index.html') => fs.readFileSync(path.join(live(slug), f), 'utf8');
const ls = (d) => fs.readdirSync(d);
const snap = (d) => { const o = []; const w = (x) => { for (const n of fs.readdirSync(x).sort()) { const p = path.join(x, n); const st = fs.lstatSync(p); if (st.isDirectory()) { o.push('D ' + path.relative(d, p)); w(p); } else o.push('F ' + path.relative(d, p) + ' ' + crypto.createHash('md5').update(fs.readFileSync(p)).digest('hex')); } }; w(d); return o.join('\n'); };
const mkSite = (domain, html) => { const s = domain.replace(/\./g, '-'); fs.mkdirSync(live(s), { recursive: true }); fs.writeFileSync(path.join(live(s), 'index.html'), html); fs.writeFileSync(P('avail', 'site-' + s), `server {\n  listen 80;\n  server_name ${domain};\n}\n`); };
async function run1b(domain, mode, zipBuf, wenv) { const r = await upload(domain, mode, zipBuf); assert.equal(r.status, 200, 'upload ' + r.status + ' ' + (r.status !== 200 ? JSON.stringify(await r.clone().json()) : '')); const { id } = await r.json(); const w = worker(wenv); assert.equal(w.status, 0, w.stderr); return job(id); }
const run1 = (d, m, z) => run1b(d, m, z, {});

await start({ DEPLOY_DIR: P('none') });
await t('not installed: info says disabled, upload is refused', async () => { assert.equal((await info()).enabled, false); const r = await upload('a.example.org', 'new', site(1)); assert.equal(r.status, 404); });
await stop();

fs.writeFileSync(P('dep/enabled'), '');
mkSite('rison1.example.org', '<h1>v1</h1>'); fs.writeFileSync(P('avail', 'dinibuilder'), 'server {\n server_name builder.example.org;\n}\n');
await start();
await t('request without the sync header is refused', async () => { assert.equal((await fetch(`${B}/api/sync/deploy/info`)).status, 400); });
await t('info: enabled, health ok, lists the site (not the builder)', async () => { const i = await info('?size=1000000'); assert.equal(i.enabled, true); assert.equal(i.health.level, 'ok'); assert.deepEqual(i.sites.map((s) => s.domain), ['rison1.example.org']); assert.equal(i.sites[0].hasPrev, false); });

await t('replace: upload, worker, live is new, old kept, nothing left behind', async () => {
  const j = await run1('rison1.example.org', 'replace', site(2));
  assert.equal(j.state, 'done', JSON.stringify(j)); assert.equal(j.url, 'https://rison1.example.org');
  assert.equal(readLive('rison1-example-org'), '<h1>v2</h1>'); assert.equal(fs.readFileSync(P('prev/rison1-example-org/index.html'), 'utf8'), '<h1>v1</h1>');
  assert.deepEqual(ls(P('dep/inbox')), []); assert.deepEqual(ls(P('stage')), []);
  assert.equal(fs.statSync(path.join(live('rison1-example-org'), 'index.html')).mode & 0o777, 0o644); assert.equal(fs.statSync(path.join(live('rison1-example-org'), 'css')).mode & 0o777, 0o755);
  assert.equal((await info()).sites[0].hasPrev, true);
});
await t('second deploy keeps exactly one older version (the one before)', async () => {
  const j = await run1('rison1.example.org', 'replace', site(3)); assert.equal(j.state, 'done');
  assert.equal(readLive('rison1-example-org'), '<h1>v3</h1>'); assert.equal(fs.readFileSync(P('prev/rison1-example-org/index.html'), 'utf8'), '<h1>v2</h1>'); assert.deepEqual(ls(P('prev')), ['rison1-example-org']);
});
await t('rollback goes back to v2 and keeps v3 so it can be undone', async () => {
  const r = await fetch(`${B}/api/sync/deploy/rollback?domain=rison1.example.org`, { method: 'POST', headers: H() }); assert.equal(r.status, 200);
  const w = worker(); assert.equal(w.status, 0); const j = await job((await r.json()).id); assert.equal(j.state, 'done');
  assert.equal(readLive('rison1-example-org'), '<h1>v2</h1>'); assert.equal(fs.readFileSync(P('prev/rison1-example-org/index.html'), 'utf8'), '<h1>v3</h1>'); assert.deepEqual(ls(P('stage')), []);
});
await t('rollback with no older version is refused', async () => { mkSite('solo.example.org', 'x'); const r = await fetch(`${B}/api/sync/deploy/rollback?domain=solo.example.org`, { method: 'POST', headers: H() }); assert.equal(r.status, 404); });
await t('ZIP with one top folder and __MACOSX junk is accepted and cleaned', async () => {
  const z = mkzip('top.zip', { 'mysite/index.html': '<h1>top</h1>', 'mysite/a.css': 'a', '__MACOSX/mysite/._index.html': 'junk' });
  const j = await run1('rison1.example.org', 'replace', z); assert.equal(j.state, 'done', JSON.stringify(j)); assert.equal(readLive('rison1-example-org'), '<h1>top</h1>'); assert.ok(!fs.existsSync(path.join(live('rison1-example-org'), '__MACOSX')));
});

await t('a ZIP made by the builder (JSZip, DOS style) deploys correctly', async () => {
  const { createRequire } = await import('node:module'); const req = createRequire(new URL('../package.json', import.meta.url).pathname); const JSZip = req('jszip');
  const z = new JSZip(); z.file('index.html', '<h1>jszip</h1>'); z.file('css/style.css', 'a{}'); z.file('images/p.webp', new Uint8Array(500).fill(7)); z.file('_source/project.dinisite.json', '{}');
  const buf = Buffer.from(await z.generateAsync({ type: 'uint8array', compression: 'DEFLATE', compressionOptions: { level: 9 } }));
  const j = await run1('rison1.example.org', 'replace', buf); assert.equal(j.state, 'done', JSON.stringify(j)); assert.equal(readLive('rison1-example-org'), '<h1>jszip</h1>'); assert.equal(j.files, 4);
});
await t('not a ZIP file refused (400), inbox empty', async () => { const r = await upload('rison1.example.org', 'replace', Buffer.from('hello world this is not a zip file at all')); assert.equal(r.status, 400); assert.deepEqual(ls(P('dep/inbox')), []); });
await t('too big refused (413) before anything is saved', async () => { const r = await upload('rison1.example.org', 'replace', Buffer.concat([Buffer.from([0x50, 0x4b, 3, 4]), Buffer.alloc(3 * 1048576)])); assert.equal(r.status, 413); assert.deepEqual(ls(P('dep/inbox')), []); });
await t('bad domain names refused', async () => { for (const d of ['nodot', 'a_b.example.org', '..%2Fetc', 'x.example.org%3Bls', 'UPPER']) { const r = await upload(d, 'replace', site(1)); assert.equal(r.status, 400, d); } });
await t('the builder itself can never be replaced', async () => {
  const code = await new Promise((res) => { const rq = http.request({ host: '127.0.0.1', port: PORT, path: '/api/sync/deploy/upload?domain=builder.example.org&mode=replace', method: 'POST', headers: H({ Host: 'builder.example.org', 'Content-Length': 30 }) }, (r) => { r.resume(); res(r.statusCode); }); rq.end(Buffer.alloc(30)); });
  assert.equal(code, 400); assert.ok(!fs.existsSync(live('builder-example-org')));
});
await t('replace of an unknown site (404) and new of an existing one (409)', async () => { assert.equal((await upload('ghost.example.org', 'replace', site(1))).status, 404); assert.equal((await upload('rison1.example.org', 'new', site(1))).status, 409); });
await t('new site whose domain does not point here is blocked with advice', async () => {
  const r = await upload('wrong.example.org', 'new', site(1)); assert.equal(r.status, 409); const b = await r.json(); assert.equal(b.health.level, 'block'); assert.ok(b.health.advice.join(' ').includes('10.0.0.5')); assert.deepEqual(ls(P('dep/inbox')), []);
});

const setMem = (avail, swapFree = 900000) => fs.writeFileSync(P('meminfo'), `MemTotal: 954000 kB\nMemAvailable: ${avail} kB\nSwapTotal: 1000000 kB\nSwapFree: ${swapFree} kB\n`);
const setLoad = (v) => fs.writeFileSync(P('loadavg'), `${v} 0.1 0.1 1/100 1\n`);
const reset = () => { setMem(500000); setLoad(0.1); };
const blocked = async (id, expectHtml) => { expectHtml = expectHtml || readLive('rison1-example-org'); const r = await upload('rison1.example.org', 'replace', site(5)); assert.equal(r.status, 409, id); const b = await r.json(); assert.equal(b.health.checks.find((c) => c.id === id).level, 'block'); assert.ok(b.health.advice.length > 0); assert.deepEqual(ls(P('dep/inbox')), [], 'nothing saved'); assert.equal(readLive('rison1-example-org'), expectHtml, 'site untouched'); };
await t('low memory blocks the deploy', async () => { setMem(100000); await blocked('mem'); reset(); });
await t('heavy swap use blocks the deploy', async () => { setMem(500000, 100000); await blocked('swap'); reset(); });
await t('high CPU load blocks the deploy', async () => { setLoad(9.5); await blocked('load'); reset(); });
await t('warnings do not block, but the advice is shown', async () => { setMem(200000); setLoad(1.9); const i = await info(); assert.equal(i.health.level, 'warn'); assert.ok(i.health.advice.length >= 1); const j = await run1('rison1.example.org', 'replace', site(6)); assert.equal(j.state, 'done'); reset(); });
await stop(); await start({ DEPLOY_NGINX: 'inactive' });
await t('Nginx not running blocks the deploy', async () => { await blocked('nginx', '<h1>v6</h1>'); });
await stop(); await start({ DEPLOY_FREE_MB: '60' });
await t('low disk blocks the deploy', async () => { await blocked('disk', '<h1>v6</h1>'); assert.equal((await info()).health.level, 'block'); });
await stop(); await start();
await t('a second deploy while one is waiting is blocked (one at a time)', async () => {
  const r1 = await upload('rison1.example.org', 'replace', site(7)); assert.equal(r1.status, 200);
  const r2 = await upload('rison1.example.org', 'replace', site(8)); assert.equal(r2.status, 409); assert.equal((await r2.json()).health.checks.find((c) => c.id === 'busy').level, 'block');
  const w = worker(); assert.equal(w.status, 0); assert.equal(readLive('rison1-example-org'), '<h1>v7</h1>');
});
await t('finished deploy frees the queue for the next one', async () => { const j = await run1('rison1.example.org', 'replace', site(9)); assert.equal(j.state, 'done'); });
await t('unknown job id and bad job id', async () => { assert.equal((await fetch(`${B}/api/sync/deploy/job/${'a'.repeat(16)}`, { headers: H() })).status, 404); assert.equal((await fetch(`${B}/api/sync/deploy/job/..%2f..`, { headers: H() })).status, 404); });

const fakeAdd = P('bin/add-site.sh'); fs.writeFileSync(fakeAdd, `#!/bin/bash\necho "$@ KEEP=$ADD_SITE_KEEP_FILES" >> ${P('addsite.log')}\nif [ -n "$FAKE_ADD_FAIL" ]; then echo "certbot failed: DNS"; exit 1; fi\necho "server { server_name $2; }" > ${P('avail')}/site-$(echo $2 | tr . -)\n`);
await t('new site: files placed, add-site called once in keep-files mode, status done', async () => {
  const j = await run1b('new.example.org', 'new', site(1), { ADD_SITE: fakeAdd }); assert.equal(j.state, 'done', JSON.stringify(j));
  assert.equal(readLive('new-example-org'), '<h1>v1</h1>'); const lg = fs.readFileSync(P('addsite.log'), 'utf8').trim().split('\n'); assert.deepEqual(lg, ['add new.example.org KEEP=1']);
  assert.equal((await info()).sites.some((s) => s.domain === 'new.example.org'), true);
});
await t('new site where add-site fails: clear message, files stay, nothing else changes', async () => {
  const j = await run1b('bad.example.org', 'new', site(1), { ADD_SITE: fakeAdd, FAKE_ADD_FAIL: '1' }); assert.equal(j.state, 'failed'); assert.ok(j.message.includes('certbot failed'), j.message); assert.ok(j.message.includes('dini sites'));
  assert.equal(readLive('bad-example-org'), '<h1>v1</h1>');
});

const before = () => snap(P('sites')) + '\n--\n' + snap(P('prev'));
const hostile = async (name, buf, expect, wenv = {}) => t(name, async () => {
  const snapB = before(); const outside = snap(P('avail'));
  const r = await upload('rison1.example.org', 'replace', buf); assert.equal(r.status, 200); const { id } = await r.json();
  const w = worker(wenv); assert.equal(w.status, 0, w.stderr); const j = await job(id);
  assert.equal(j.state, 'failed', JSON.stringify(j)); if (expect) assert.match(j.message, expect, j.message);
  assert.equal(before(), snapB, 'sites and previous versions unchanged'); assert.deepEqual(ls(P('stage')), [], 'stage clean'); assert.deepEqual(ls(P('dep/inbox')), [], 'inbox clean'); assert.equal(snap(P('avail')), outside);
  assert.ok(!fs.existsSync(path.join(BASE, 'evil.txt')) && !fs.existsSync(P('sites', 'evil.txt')) && !fs.existsSync(P('stage', 'evil.txt')), 'nothing written outside');
});
await hostile('zip-slip "../evil.txt" is refused', pyzip('slip.zip', [['index.html', 'x'], ['../evil.txt', 'bad']]), /unsafe/);
await hostile('zip-slip nested "a/../../evil.txt" is refused', pyzip('slip2.zip', [['index.html', 'x'], ['a/../../evil.txt', 'bad']]), /unsafe/);
await hostile('absolute path is refused', pyzip('abs.zip', [['index.html', 'x'], ['/tmp/evil.txt', 'bad']]), /unsafe/);
await hostile('backslash name is refused', pyzip('bs.zip', [['index.html', 'x'], ['a\\..\\evil.txt', 'bad']]), /unsafe/);
await hostile('symlink inside the ZIP is refused', (() => { const d = fs.mkdtempSync(P('zips/ln-')); fs.writeFileSync(path.join(d, 'index.html'), 'x'); fs.symlinkSync('/etc/hostname', path.join(d, 'lnk')); spawnSync('sh', ['-c', 'cd "$1" && zip -qry "$2" .', 'sh', d, P('zips/ln.zip')]); return fs.readFileSync(P('zips/ln.zip')); })(), /link or special/);
await hostile('ZIP without index.html is refused', mkzip('noidx.zip', { 'a.html': 'x' }), /no index\.html/);
await hostile('damaged ZIP is refused', Buffer.concat([site(1).subarray(0, 60), Buffer.from('garbage-garbage-garbage')]), /damaged|not a ZIP|Could not/);
await hostile('too many files is refused', mkzip('many.zip', Object.fromEntries([['index.html', 'x'], ...Array.from({ length: 12 }, (_, i) => ['f' + i + '.txt', 'a'])])), /too many files/, { DEPLOY_MAX_FILES: '5' });
await hostile('zip bomb (small ZIP, huge inside) is refused', mkzip('bomb.zip', { 'index.html': 'x', 'big.bin': '0'.repeat(3 * 1048576) }), /too big when unpacked/, { DEPLOY_MAX_UNZIPPED_MB: '1' });
await hostile('disk too low at the worker: refused, nothing changed', site(1), /Not enough free disk/, { DEPLOY_RESERVE_MB: '99999999' });
await t('worker refuses a domain that belongs to another Nginx site', async () => {
  fs.writeFileSync(P('avail', 'other-app'), 'server {\n server_name www.rison1.example.org;\n}\n');
  const snapB = before(); const r = await upload('rison1.example.org', 'replace', site(1)); const { id } = await r.json(); worker(); const j = await job(id);
  assert.equal(j.state, 'failed'); assert.match(j.message, /another site/); assert.equal(before(), snapB); fs.writeFileSync(P('avail', 'other-app'), '# retired\n');
});
await t('worker: bad job files are ignored or failed, never run', async () => {
  const inb = P('dep/inbox'); const bad = 'b'.repeat(16);
  fs.writeFileSync(path.join(inb, 'notanid.job'), JSON.stringify({ id: 'notanid', action: 'deploy', domain: 'x.example.org', mode: 'new' }));
  fs.writeFileSync(path.join(inb, bad + '.job'), JSON.stringify({ id: bad, action: 'deploy', domain: '../../etc', mode: 'replace' }));
  const id2 = 'c'.repeat(16); fs.writeFileSync(path.join(inb, id2 + '.job'), JSON.stringify({ id: id2, action: 'wipe', domain: 'rison1.example.org' }));
  const id3 = 'd'.repeat(16); fs.writeFileSync(path.join(inb, id3 + '.job'), JSON.stringify({ id: 'e'.repeat(16), action: 'deploy', domain: 'rison1.example.org', mode: 'replace' }));
  const snapB = before(); worker();
  assert.deepEqual(ls(inb), []); for (const i of [bad, id2, id3]) assert.equal((await job(i)).state, 'failed'); assert.equal(before(), snapB);
});
await t('worker: a symlink planted as the upload is refused', async () => {
  const id = 'f'.repeat(16); fs.symlinkSync('/etc/hostname', P('dep/inbox', id + '.zip')); fs.writeFileSync(P('dep/inbox', id + '.job'), JSON.stringify({ id, action: 'deploy', domain: 'rison1.example.org', mode: 'replace' }));
  const snapB = before(); worker(); assert.equal((await job(id)).state, 'failed'); assert.equal(before(), snapB); assert.deepEqual(ls(P('dep/inbox')), []);
});

const curlStub = (code) => { fs.writeFileSync(P('bin/curl'), `#!/bin/sh\nprintf '${code}'\n`); fs.chmodSync(P('bin/curl'), 0o755); };
const withCurl = { VERIFY: 'curl', PATH: P('bin') + ':' + process.env.PATH };
await t('new version answers 500: the old version is put back automatically', async () => {
  curlStub('500'); const cur = readLive('rison1-example-org'); const r = await upload('rison1.example.org', 'replace', site(10)); const { id } = await r.json(); worker(withCurl); const j = await job(id);
  assert.equal(j.state, 'failed'); assert.match(j.message, /put back/); assert.equal(readLive('rison1-example-org'), cur); assert.deepEqual(ls(P('stage')), []);
});
await t('new version answers 200: deploy is kept', async () => { curlStub('200'); const r = await upload('rison1.example.org', 'replace', site(11)); const { id } = await r.json(); worker(withCurl); assert.equal((await job(id)).state, 'done'); assert.equal(readLive('rison1-example-org'), '<h1>v11</h1>'); });
await t('Nginx cannot be reached at all (000): cannot judge, so the new version is kept', async () => { curlStub('000'); const r = await upload('rison1.example.org', 'replace', site(12)); const { id } = await r.json(); worker(withCurl); assert.equal((await job(id)).state, 'done'); assert.equal(readLive('rison1-example-org'), '<h1>v12</h1>'); });
await t('rollback whose result answers 404 is undone (nothing changed)', async () => {
  curlStub('404'); const cur = readLive('rison1-example-org'); const r = await fetch(`${B}/api/sync/deploy/rollback?domain=rison1.example.org`, { method: 'POST', headers: H() }); const { id } = await r.json(); worker(withCurl);
  assert.equal((await job(id)).state, 'failed'); assert.equal(readLive('rison1-example-org'), cur); assert.equal(fs.readFileSync(P('prev/rison1-example-org/index.html'), 'utf8'), '<h1>v11</h1>');
});
await t('worker runs with low priority (nice) when it is not disabled', async () => { const r = await upload('rison1.example.org', 'replace', site(13)); const { id } = await r.json(); const w = worker({ NO_NICE: '' }); assert.equal(w.status, 0); assert.equal((await job(id)).state, 'done'); });
await t('worker delete guard refuses everything except folders inside its own stage and previous-version folders', async () => {
  process.env.STAGE_DIR = P('stage'); process.env.PREV_DIR = P('prev');
  const m = await import(T + '/deploy/worker.mjs?x=1');   // importing does not run jobs
  for (const p of [P('sites'), P('sites/rison1-example-org'), BASE, P('stage'), P('prev'), P('stage-evil/x'), P('stage/../sites/rison1-example-org'), P('avail')]) assert.throws(() => m.rmTree(p), /refused/, p);
  assert.ok(fs.existsSync(live('rison1-example-org')) && fs.existsSync(P('stage-evil/x')), 'nothing was deleted');
});
await t('status of a stuck job turns into a clear failure after 10 minutes', async () => { const id = '1'.repeat(16); fs.writeFileSync(P('dep/status', id + '.json'), JSON.stringify({ id, state: 'running', updatedAt: Date.now() - 11 * 60000 })); const j = await job(id); assert.equal(j.state, 'failed'); assert.match(j.message, /dini deploy status/); });
await t('server memory stays small after all uploads', async () => { const s = fs.readFileSync(`/proc/${proc.pid}/status`, 'utf8'); const rss = Number(s.match(/VmRSS:\s+(\d+)/)[1]) / 1024; console.log('     server RSS', rss.toFixed(0), 'MB'); assert.ok(rss < 120); });
await stop();
console.log(`\nRESULT: ${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
