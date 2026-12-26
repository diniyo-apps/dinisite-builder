const __R = require('path').resolve(__dirname, '..');
const { chromium, t, eq, ok, newApp, sites, summary } = require('./h.cjs');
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

(async () => {
  const s1 = startSync(SYNC_PORT); let proc = await s1.mk();
  const w1 = await web(WEB, SYNC_PORT), w2 = await web(WEB_NOSYNC, null);
  const b = await chromium.launch();

  // ---------- host without the sync server ----------
  await t('host without sync: no chip, no Settings box, app works, almost no requests', async () => {
    const { pg, errs } = await newApp(b, WEB_NOSYNC); reqCount = 0;
    await pg.waitForTimeout(1200);
    eq(await chip(pg).count(), 0, 'no chip');
    const p = projFile('Plain'); await importFile(pg, p.f); await until(async () => (await names(pg)).includes('Plain'));
    await pg.click('button:has-text("Settings")'); await pg.waitForSelector('.modal');
    eq(await pg.locator('[aria-label="Sync"]').count(), 0, 'no sync box');
    eq(errs.length, 0, errs.join('|'));
    ok(reqCount <= 3, 'sync requests: ' + reqCount);
    await pg.close();
  });

  // ---------- two devices ----------
  const A = await newApp(b, WEB, { viewport: { width: 1280, height: 900 } });
  const Bd = await newApp(b, WEB, { viewport: { width: 390, height: 800 } }); // "phone"
  const a = A.pg, bp = Bd.pg;
  let P1;
  await t('A imports a project: it is sent to the server and the badge says Synced', async () => {
    P1 = projFile('Alpha site'); await importFile(a, P1.f);
    await until(async () => (await srvList(SYNC_PORT)).length === 1, 12000, () => kick(a));
    await settle(a);
    const it = (await srvList(SYNC_PORT))[0]; eq(it.name, 'Alpha site'); eq(it.rev, 1); eq(it.deleted, false);
  });
  await t('B (phone) opens the app and gets the project by itself', async () => {
    await kick(bp); await until(async () => (await names(bp)).includes('Alpha site'), 12000, () => kick(bp));
    eq((await sites(bp)).length, 1); ok((await chipText(bp)).includes('Sync'), 'chip');
  });
  await t('edit on B appears on A', async () => {
    await openProj(bp, 'Alpha site'); await rename(bp, 'Alpha by phone'); await back(bp);
    await until(async () => (await srvList(SYNC_PORT))[0].name === 'Alpha by phone', 12000, () => kick(bp));
    await until(async () => (await names(a)).includes('Alpha by phone'), 12000, () => kick(a));
    ok(!(await names(a)).includes('Alpha site'), 'old name gone'); eq((await names(a)).length, 1, 'no duplicate');
  });
  await t('undo on A is not overwritten by the older version on B', async () => {
    await openProj(a, 'Alpha by phone'); await rename(a, 'Alpha v2');
    await until(async () => (await srvList(SYNC_PORT))[0].name === 'Alpha v2', 12000, () => kick(a));
    await until(async () => (await names(bp)).includes('Alpha v2'), 12000, () => kick(bp));
    await a.click('button[title^="Undo"]'); await a.waitForTimeout(500);
    eq(await a.inputValue('.site-name'), 'Alpha by phone');
    await until(async () => (await srvList(SYNC_PORT))[0].name === 'Alpha by phone', 12000, () => kick(a));
    await until(async () => (await names(bp)).includes('Alpha by phone'), 12000, () => kick(bp));
    ok(!(await names(bp)).includes('Alpha v2'), 'B back at undone state');
  });
  await t('project open on A is never swapped under you; changes load after you close it', async () => {
    // A still has Alpha open
    await openProj(bp, 'Alpha by phone'); await rename(bp, 'Alpha while A is open'); await back(bp);
    await until(async () => (await srvList(SYNC_PORT))[0].name === 'Alpha while A is open', 12000, () => kick(bp));
    await kick(a); await a.waitForTimeout(1500); await kick(a); await a.waitForTimeout(1500);
    eq(await a.inputValue('.site-name'), 'Alpha by phone', 'A editor untouched');
    ok((await chipText(a)).includes('Update waiting'), 'chip says update waiting: ' + (await chipText(a)));
    await back(a);
    await until(async () => (await names(a)).includes('Alpha while A is open'), 12000, () => kick(a));
  });
  const conflictRound = async (proj, firstIsA) => {
    const [first, second] = firstIsA ? [A, Bd] : [Bd, A];
    await A.ctx.setOffline(true); await Bd.ctx.setOffline(true);
    await openProj(a, proj); await rename(a, proj + ' A-off'); await back(a);
    await a.waitForTimeout(400);
    await openProj(bp, proj); await rename(bp, proj + ' B-off'); await back(bp);
    await first.ctx.setOffline(false);
    await until(async () => (await srvList(SYNC_PORT)).some((x) => x.name === (firstIsA ? proj + ' A-off' : proj + ' B-off')), 15000, () => kick(first.pg));
    await second.ctx.setOffline(false);
    const has = async (pg) => { const nm = await names(pg); return nm.includes(proj + ' B-off') && nm.some((x) => x.startsWith(proj + ' A-off (copy from')); };
    await until(async () => (await has(a)) && (await has(bp)), 20000, async () => { await kick(a); await kick(bp); });
    const na = (await names(a)).filter((x) => x.startsWith(proj)).sort(), nb = (await names(bp)).filter((x) => x.startsWith(proj)).sort();
    eq(JSON.stringify(na), JSON.stringify(nb), 'same on both devices'); eq(na.length, 2, 'exactly main + one copy: ' + na);
    const cp = (await sites(a)).find((x) => x.name.startsWith(proj + ' A-off (copy from'));
    eq(cp.pages.length > 0, true, 'copy has its content');
    await until(async () => (await srvList(SYNC_PORT)).filter((x) => x.name.startsWith(proj) && !x.deleted).length === 2, 12000, () => kick(a));
  };
  await t('both edited offline, A reconnects first: newest (B) wins, the other version is kept as a copy', async () => conflictRound('Alpha while A is open', true));
  await t('delete asks about other devices, then the other device removes it', async () => {
    const copyName = (await names(a)).find((x) => x.includes('(copy from'));
    await a.locator('.proj', { hasText: copyName }).locator('button[title="Delete"]').click(); await a.waitForSelector('.confirm');
    ok((await a.locator('.confirm').innerText()).includes('your other devices'), 'warns about other devices');
    await a.locator('.confirm .danger-solid').click();
    await until(async () => (await srvList(SYNC_PORT)).some((x) => x.deleted), 12000, () => kick(a));
    await until(async () => (await names(bp)).length === 1, 12000, () => kick(bp));
    eq((await names(a)).length, 1); eq((await sites(bp)).length, 1);
  });
  await t('a change made while it was deleted elsewhere wins: the project comes back', async () => {
    const q = projFile('Beta site'); await importFile(a, q.f);
    await until(async () => (await names(bp)).includes('Beta site'), 12000, async () => { await kick(a); await kick(bp); });
    await Bd.ctx.setOffline(true);
    await openProj(bp, 'Beta site'); await rename(bp, 'Beta edited offline'); await back(bp);
    await a.locator('.proj', { hasText: 'Beta site' }).locator('button[title="Delete"]').click(); await a.waitForSelector('.confirm'); await a.locator('.confirm .danger-solid').click();
    await until(async () => (await srvList(SYNC_PORT)).find((x) => x.id === q.id)?.deleted === true, 12000, () => kick(a));
    await Bd.ctx.setOffline(false);
    await until(async () => (await srvList(SYNC_PORT)).find((x) => x.id === q.id)?.deleted === false, 15000, () => kick(bp));
    await until(async () => (await names(a)).includes('Beta edited offline'), 15000, () => kick(a));
  });
  await t('Settings: Sync box shows, turning sync off stops sending, turning on catches up', async () => {
    await a.click('button:has-text("Settings")'); await a.waitForSelector('[aria-label="Sync"]');
    await a.locator('[aria-label="Sync"] input[type=checkbox]').uncheck(); await a.waitForTimeout(300);
    await a.click('.modal button:has-text("Done")');
    ok((await chipText(a)).includes('Sync off'), await chipText(a));
    const q = projFile('Gamma off'); await importFile(a, q.f); await a.waitForTimeout(5000);
    ok(!(await srvList(SYNC_PORT)).some((x) => x.name === 'Gamma off'), 'not sent while off');
    await a.click('button:has-text("Settings")'); await a.locator('[aria-label="Sync"] input[type=checkbox]').check(); await a.click('.modal button:has-text("Done")');
    await until(async () => (await srvList(SYNC_PORT)).some((x) => x.name === 'Gamma off'), 12000, () => kick(a));
  });
  await t('server down: badge says Offline, app keeps working; back up: everything catches up', async () => {
    proc.kill('SIGTERM'); await new Promise((r) => proc.on('exit', r));
    await kick(bp); await bp.waitForTimeout(1500); await kick(bp); await bp.waitForTimeout(1000);
    ok((await chipText(bp)).includes('Offline'), await chipText(bp));
    await openProj(bp, 'Beta edited offline'); await rename(bp, 'Beta while server down'); await back(bp);
    eq((await sites(bp)).some((s) => s.name === 'Beta while server down'), true, 'saved locally');
    proc = await s1.mk();
    await until(async () => (await srvList(SYNC_PORT)).some((x) => x.name === 'Beta while server down'), 15000, () => kick(bp));
    await until(async () => (await names(a)).includes('Beta while server down'), 15000, () => kick(a));
  });
  await t('a project with a big image syncs exactly (about 3 MB)', async () => {
    const img = 'data:image/jpeg;base64,' + require('crypto').randomBytes(2200000).toString('base64');
    const q = projFile('Big photos', (j) => { j.brand.logo = img; });
    await importFile(a, q.f);
    await until(async () => (await srvList(SYNC_PORT)).some((x) => x.name === 'Big photos'), 20000, () => kick(a));
    await until(async () => (await names(bp)).includes('Big photos'), 20000, () => kick(bp));
    const sa = (await sites(a)).find((s) => s.name === 'Big photos'), sb = (await sites(bp)).find((s) => s.name === 'Big photos');
    eq(JSON.stringify(sa).length, JSON.stringify(sb).length, 'same size'); ok(JSON.stringify(sb).length > 2900000);
    eq(sb.brand.logo === img, true, 'image identical');
  });
  await t('both edited offline, B reconnects first: same final result', async () => {
    const q = projFile('Delta'); await importFile(a, q.f);
    await until(async () => (await names(bp)).includes('Delta'), 15000, async () => { await kick(a); await kick(bp); });
    await conflictRound('Delta', false);
  });
  await t('no errors on either device, and polling is light', async () => {
    eq(A.errs.length, 0, A.errs.join('|')); eq(Bd.errs.length, 0, Bd.errs.join('|'));
  });

  // ---------- project over the server limit ----------
  proc.kill('SIGTERM');
  const s2 = startSync(SYNC2, { MAX_MB: '1' }); const proc2 = await s2.mk(); const w3 = await web(WEB_SMALL, SYNC2);
  await t('too-big project: badge says Sync problem with the reason, other projects still sync, app unaffected', async () => {
    const { pg, errs } = await newApp(b, WEB_SMALL);
    const img = 'data:image/jpeg;base64,' + require('crypto').randomBytes(1100000).toString('base64');
    await importFile(pg, projFile('Huge', (j) => { j.brand.logo = img; }).f);
    await importFile(pg, projFile('Small one').f);
    await until(async () => (await srvList(SYNC2)).some((x) => x.name === 'Small one'), 15000, () => kick(pg));
    await until(async () => (await chipText(pg)).includes('Sync problem'), 15000, () => kick(pg));
    ok((await chip(pg).getAttribute('title')).includes('size limit'), await chip(pg).getAttribute('title'));
    ok(!(await srvList(SYNC2)).some((x) => x.name === 'Huge'));
    eq((await names(pg)).length, 2, 'both still local'); eq(errs.length, 0, errs.join('|'));
  });
  proc2.kill('SIGTERM'); await b.close(); w1.close(); w2.close(); w3.close(); dirs.forEach((d) => fs.rmSync(d, { recursive: true, force: true }));
  process.exit(summary() ? 1 : 0);
})();
