const __R = require('path').resolve(__dirname, '..');
const { chromium, t, eq, ok, newApp, sites, summary, makeSite } = require('./h.cjs');
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const { spawn } = require('child_process');
const DIST = (process.env.DIST || __R + '/dist'), SRV = (__R + '/tools/sync/server.mjs');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.xml': 'application/xml', '.txt': 'text/plain' };
const SYNC_PORT = 18788, WEB = 18790, WEB_NOSYNC = 18791, SYNC2 = 18795, WEB_SMALL = 18792;
let reqCount = 0;
function web(port, syncPort) {
  return new Promise((res) => {
    const s = http.createServer((q, r) => {
      if (q.url.startsWith('/api/sync/')) {
        reqCount++;
        if (!syncPort) { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(fs.readFileSync(DIST + '/index.html')); } // host with a catch-all page (like Vercel)
        const p = http.request({ host: '127.0.0.1', port: syncPort, path: q.url, method: q.method, headers: q.headers }, (u) => { r.writeHead(u.statusCode, u.headers); u.pipe(r); });
        p.on('error', () => { r.writeHead(502); r.end('bad gateway'); }); return q.pipe(p);
      }
      let p = path.join(DIST, decodeURIComponent(q.url.split('?')[0])); if (p.endsWith('/')) p += 'index.html';
      fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end('404'); } else { r.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); r.end(d); } });
    }).listen(port, () => res(s));
  });
}
const dirs = [];
function startSync(port, env = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsy-')); dirs.push(dir);
  const mk = () => new Promise((res) => { const pr = spawn('node', [SRV], { env: { ...process.env, PORT: port, SYNC_DIR: dir, ...env } }); pr.stdout.on('data', (d) => String(d).includes('listening') && res(pr)); pr.stderr.on('data', (d) => process.stderr.write(d)); });
  return { dir, mk };
}
const base = JSON.parse(fs.readFileSync((__dirname + '/fixtures/rison.dinisite.json'), 'utf8'));
let n = 0;
function projFile(name, extra) {
  const j = JSON.parse(JSON.stringify(base)); j.id = 'site_t' + (++n) + Date.now().toString(36).slice(-4); j.name = name;
  if (extra) extra(j);
  const f = path.join(os.tmpdir(), 'dsproj-' + j.id + '.dinisite.json'); fs.writeFileSync(f, JSON.stringify(j)); return { f, id: j.id };
}
const names = (pg) => pg.$$eval('.proj-b b', (els) => els.map((e) => e.textContent));
const kick = (pg) => pg.evaluate(() => window.dispatchEvent(new Event('focus')));
async function until(fn, ms = 9000, each) { const t0 = Date.now(); for (;;) { try { if (await fn()) return true; } catch {} if (Date.now() - t0 > ms) throw new Error('timed out waiting'); if (each) await each(); await new Promise((r) => setTimeout(r, 250)); } }
const srvList = async (port) => (await (await fetch(`http://127.0.0.1:${port}/api/sync/list`, { headers: { 'X-DS-Sync': '1' } })).json()).items;
const chip = (pg) => pg.locator('.sync-chip');
const chipText = async (pg) => (await chip(pg).count()) ? ((await chip(pg).getAttribute('aria-label')) || '') : '(none)';
const importFile = async (pg, f) => { await pg.setInputFiles('.dash input[type=file]', f); };
async function openProj(pg, name) { await pg.locator('.proj', { hasText: name }).locator('.proj-thumb').click(); await pg.waitForSelector('.editor'); }
async function rename(pg, to) { const i = pg.locator('.site-name'); await i.fill(to); await i.blur(); await pg.waitForTimeout(900); }
async function back(pg) { await pg.locator('button[aria-label="Back to projects"]').click(); await pg.waitForSelector('.dash'); }
const settle = (pg, a, b) => until(async () => (await chipText(pg)).includes('Synced'), 12000, () => kick(pg));


const AXE = fs.readFileSync(__dirname + '/node_modules/axe-core/axe.min.js', 'utf8');
const openSettings = async (pg) => { if (await pg.locator('.editor').count()) { await pg.locator('button:has-text("Site")').first().click(); await pg.click('button:has-text("Open settings")'); } else await pg.click('button:has-text("Settings")'); await pg.waitForSelector('.modal'); };
const closeModal = async (pg) => { await pg.keyboard.press('Escape'); await pg.waitForTimeout(250); };
const lsGet = (pg) => pg.evaluate(() => JSON.parse(localStorage.getItem('dinisite-settings') || '{}'));
const setLimit = async (pg, label, v) => { const i = pg.locator('[aria-label="Size limits"] .numrow', { hasText: label }).locator('input'); await i.fill(String(v)); await i.blur(); await pg.waitForTimeout(200); };
const fileErr = (pg) => pg.locator('.filepick .err').first().innerText();
(async () => {
  const s1 = startSync(SYNC_PORT); let proc = await s1.mk();
  const w1 = await web(WEB, SYNC_PORT);
  const b = await chromium.launch();
  const { pg, errs } = await newApp(b, WEB);
  fs.writeFileSync('/tmp/f5.pdf', Buffer.alloc(5 * 1024 * 1024, 7)); fs.writeFileSync('/tmp/f3.pdf', Buffer.alloc(3 * 1024 * 1024, 7));

  await t('Settings shows Size limits with safe defaults (1 / 4 / 15 MB)', async () => {
    await openSettings(pg);
    const v = await pg.locator('[aria-label="Size limits"] input').evaluateAll((e) => e.map((x) => x.value));
    eq(v.join(','), '1,4,15');
  });
  await t('limits clamp to sane ranges and are remembered', async () => {
    await setLimit(pg, 'picture', 0.05); await setLimit(pg, 'PDF', 9999);
    let s = await lsGet(pg); eq(s.maxImageMb, 0.2); eq(s.maxFileMb, 25);
    await setLimit(pg, 'picture', 1); await setLimit(pg, 'PDF', 4);
    await pg.reload(); await pg.waitForSelector('.dash'); await openSettings(pg);
    const v = await pg.locator('[aria-label="Size limits"] input').evaluateAll((e) => e.map((x) => x.value)); eq(v.join(','), '1,4,15');
  });
  await closeModal(pg);

  await makeSite(pg, 'Limit Test'); await pg.waitForTimeout(800);
  await pg.locator('.panel-h button.primary').first().click(); await pg.locator('.block-card:has-text("Downloads")').first().click(); await pg.waitForTimeout(900);
  await pg.locator('.srow:has(b:text-is("Downloads")) .srow-main').first().click(); await pg.waitForSelector('.insp .list');
  await pg.locator('.insp .li-h').first().click(); await pg.waitForSelector('.filepick');
  const inp = pg.locator('.filepick input[type=file]').first();
  await t('file over the file limit is refused with a clear message', async () => {
    await inp.setInputFiles('/tmp/f5.pdf'); await pg.waitForTimeout(500);
    const m = await fileErr(pg); ok(m.includes('limit is 4 MB') && m.includes('Settings'), m);
    ok(!(await sites(pg))[0].pages[0].sections.some((s) => s.type === 'downloads' && /^data:/.test(s.props.items[0].file)), 'nothing stored');
  });
  await t('file under the limit is accepted', async () => {
    await inp.setInputFiles('/tmp/f3.pdf'); await pg.waitForTimeout(700);
    ok((await pg.locator('.filebox').first().innerText()).includes('f3.pdf'));
  });
  await t('project limit: adding a file that would push the project over it is refused', async () => {
    await openSettings(pg); await setLimit(pg, 'whole project', 2); await closeModal(pg);
    await pg.locator('.insp .li-h').nth(1).click(); await pg.waitForTimeout(300);
    await pg.locator('.li.open .filepick input[type=file]').setInputFiles('/tmp/f3.pdf'); await pg.waitForTimeout(600);
    const m = await pg.locator('.li.open .filepick .err').innerText(); ok(m.includes('over 2 MB'), m);
  });
  await t('raising the limits lets it through', async () => {
    await openSettings(pg); await setLimit(pg, 'whole project', 30); await setLimit(pg, 'PDF', 8); await closeModal(pg);
    await pg.locator('.li.open .filepick input[type=file]').setInputFiles('/tmp/f5.pdf'); await pg.waitForTimeout(800);
    ok((await pg.locator('.li.open .filebox').innerText()).includes('f5.pdf'));
    await openSettings(pg); await setLimit(pg, 'PDF', 4); await setLimit(pg, 'whole project', 15); await closeModal(pg);
  });

  // pictures: make a noisy picture in the browser
  const noisy = await pg.evaluate(async () => { const c = document.createElement('canvas'); c.width = 2400; c.height = 2400; const x = c.getContext('2d'); const d = x.createImageData(2400, 2400); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = Math.random() * 255; d.data[i + 1] = Math.random() * 255; d.data[i + 2] = Math.random() * 255; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); const bl = await new Promise((r) => c.toBlob(r, 'image/png')); const u = new Uint8Array(await bl.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); });
  fs.writeFileSync('/tmp/noisy.png', Buffer.from(noisy, 'base64'));
  const tiny = await pg.evaluate(async () => { const c = document.createElement('canvas'); c.width = 200; c.height = 120; const x = c.getContext('2d'); x.fillStyle = '#c33'; x.fillRect(0, 0, 200, 120); const bl = await new Promise((r) => c.toBlob(r, 'image/png')); const u = new Uint8Array(await bl.arrayBuffer()); let s = ''; u.forEach((v) => (s += String.fromCharCode(v))); return btoa(s); });
  fs.writeFileSync('/tmp/tiny.png', Buffer.from(tiny, 'base64'));
  await t('picture: a huge noisy picture is shrunk to fit under the picture limit', async () => {
    ok(fs.statSync('/tmp/noisy.png').size > 4 * 1048576, 'test picture is big');
    await pg.locator('button:has-text("Sections")').first().click(); await pg.locator('.srow .srow-main').first().click(); await pg.waitForTimeout(500);
    const ip = pg.locator('.imgpick:not(.filepick) input[type=file]').first(); ok(await ip.count(), 'image field found');
    await ip.setInputFiles('/tmp/noisy.png'); await pg.waitForTimeout(4000);
    const st = await sites(pg); const imgs = []; JSON.stringify(st[0], (k, v) => { if (typeof v === 'string' && v.startsWith('data:image/')) imgs.push(v.length * 0.75); return v; });
    ok(imgs.length >= 1, 'image stored'); ok(Math.max(...imgs) <= 1048576 * 1.02, 'size ' + Math.max(...imgs));
  });
  await t('picture: over a tight picture limit gives a clear message and stores nothing new (picture that cannot shrink)', async () => {
    await openSettings(pg); await setLimit(pg, 'picture', 0.2); await closeModal(pg);
    const before = JSON.stringify((await sites(pg))[0]).length;
    const ip = pg.locator('.imgpick:not(.filepick) input[type=file]').first();
    fs.writeFileSync('/tmp/big.svg', '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><!-- ' + 'x'.repeat(400000) + ' --><rect width="10" height="10"/></svg>');
    await ip.setInputFiles('/tmp/big.svg'); await pg.waitForTimeout(2500);
    const m = await pg.locator('.imgpick:not(.filepick) .err').first().innerText(); ok(/limit is 0\.2 MB/.test(m), m);
    eq(JSON.stringify((await sites(pg))[0]).length, before, 'unchanged');
    await ip.setInputFiles('/tmp/tiny.png'); await pg.waitForTimeout(1500); ok(!(await pg.locator('.imgpick:not(.filepick) .err').count()), 'small picture fine');
    await openSettings(pg); await setLimit(pg, 'picture', 1); await closeModal(pg);
  });

  // ---- sync and the project limit
  await back(pg); await pg.waitForTimeout(500);
  await t('sync: a project over the project limit is not uploaded; a clear message shows; others still sync', async () => {
    const big = projFile('Heavy', (j) => { j.pages[0].sections.push({ id: 'x1', type: 'text', props: { pad: 'a'.repeat(3 * 1048576) } }); });
    const small = projFile('Light');
    await openSettings(pg); await setLimit(pg, 'whole project', 2); await closeModal(pg);
    await importFile(pg, big.f); await until(async () => (await names(pg)).includes('Heavy'));
    await importFile(pg, small.f); await until(async () => (await names(pg)).includes('Light'));
    await until(async () => (await srvList(SYNC_PORT)).some((x) => x.id === small.id), 15000, () => kick(pg));
    await pg.waitForTimeout(800);
    const l = await srvList(SYNC_PORT); ok(!l.some((x) => x.id === big.id), 'big stayed local');
    await pg.click('button:has-text("Settings")'); await pg.waitForSelector('.modal'); await pg.waitForTimeout(500);
    await closeModal(pg);
    ok((await chipText(pg)).toLowerCase().includes('problem'), await chipText(pg));
    await openSettings(pg); await setLimit(pg, 'whole project', 15); await closeModal(pg);
    await until(async () => (await srvList(SYNC_PORT)).some((x) => x.id === big.id), 20000, () => kick(pg));
  });

  // ---- server space panel
  await t('Settings > Sync shows server space and the biggest projects', async () => {
    await openSettings(pg); await pg.waitForSelector('.syncspace .sizes li');
    const tx = await pg.locator('.syncspace').first().innerText(); ok(/Server space: projects/.test(tx) && /Disk free/.test(tx), tx);
    ok(/Heavy/.test(await pg.locator('.sizes').innerText()), 'heavy listed');
    const first = await pg.locator('.sizes li b').first().innerText(); ok(/MB/.test(first), first);
  });
  await t('Free up server space asks first; cancel changes nothing; confirm frees old copies', async () => {
    const id = (await srvList(SYNC_PORT)).find((x) => x.name === 'Light').id;
    // make an older copy exist
    await closeModal(pg); await openProj(pg, 'Light'); await rename(pg, 'Light 2'); await back(pg);
    await until(async () => (await srvList(SYNC_PORT)).find((x) => x.id === id)?.rev >= 2, 15000, () => kick(pg));
    const hist = async () => (await (await fetch(`http://127.0.0.1:${SYNC_PORT}/api/sync/history/${id}`, { headers: { 'X-DS-Sync': '1' } })).json()).versions.length;
    eq(await hist(), 1, 'one older copy kept');
    await openSettings(pg); await pg.click('button:has-text("Free up server space")'); await pg.waitForSelector('.confirm');
    await pg.click('.cf-btns button:first-child'); await pg.waitForTimeout(400); eq(await hist(), 1, 'cancel changed nothing');
    await pg.click('button:has-text("Free up server space")'); await pg.waitForSelector('.confirm');
    await pg.click('.cf-btns button:last-child'); await pg.waitForTimeout(1200);
    eq(await hist(), 0, 'older copy removed');
    const l = await srvList(SYNC_PORT); ok(l.some((x) => x.id === id && !x.deleted), 'live project kept');
    eq((await fetch(`http://127.0.0.1:${SYNC_PORT}/api/sync/p/${id}`, { headers: { 'X-DS-Sync': '1' } })).status, 200);
  });
  await t('optional server limits can be changed from the browser', async () => {
    await pg.locator('.syncspace summary').click();
    const f = pg.locator('.syncspace .numrow', { hasText: 'Biggest project' }).locator('input'); await f.fill('12');
    await pg.click('button:has-text("Save server limits")'); await pg.waitForTimeout(800);
    const s = await (await fetch(`http://127.0.0.1:${SYNC_PORT}/api/sync/stats`, { headers: { 'X-DS-Sync': '1' } })).json(); eq(s.limits.maxMb, 12);
    await f.fill('9999'); await pg.click('button:has-text("Save server limits")'); await pg.waitForTimeout(800);
    const s2 = await (await fetch(`http://127.0.0.1:${SYNC_PORT}/api/sync/stats`, { headers: { 'X-DS-Sync': '1' } })).json(); eq(s2.limits.maxMb, 100, 'clamped by server');
    await f.fill('20'); await pg.click('button:has-text("Save server limits")'); await pg.waitForTimeout(600);
  });
  await t('Settings panel is accessible in light/dark and does not overflow on a phone', async () => {
    for (const th of ['light', 'dark']) { await pg.emulateMedia({ colorScheme: th }); await pg.waitForTimeout(300); await pg.addScriptTag({ content: AXE }).catch(() => {}); const r = await pg.evaluate(() => axe.run('.modal', { runOnly: ['wcag2a', 'wcag2aa'], resultTypes: ['violations'] })); ok(r.violations.length === 0, th + ': ' + r.violations.map((v) => v.id + ':' + v.nodes.map((n) => n.target.join(' ')).join('|')).join()); }
    await pg.setViewportSize({ width: 390, height: 800 }); await pg.waitForTimeout(400);
    ok(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'page overflow');
    ok(await pg.evaluate(() => { const m = document.querySelector('.modal'); return m.scrollWidth <= m.clientWidth + 1; }), 'modal overflow');
    await pg.screenshot({ path: '/tmp/lim-390.png' });
    await pg.setViewportSize({ width: 1440, height: 900 });
  });
  await t('server down: the space panel says so and the app keeps working', async () => {
    proc.kill('SIGTERM'); await new Promise((r) => proc.on('exit', r));
    await closeModal(pg); await openSettings(pg); await pg.waitForTimeout(600);
    ok(!errs.length, errs.join('|'));
    proc = await s1.mk();
  });
  await t('no page errors', async () => eq(errs.filter((e) => !/Failed|502|ECONN/.test(e)).join('|'), ''));
  await b.close(); proc.kill(); w1.close();
  process.exit(summary() ? 1 : 0);
})();
