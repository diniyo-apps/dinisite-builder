const __R = require('path').resolve(__dirname, '..');
const { chromium } = require('playwright'); const fs = require('fs'), http = require('http'), path = require('path'), os = require('os'); const { spawn } = require('child_process');
const AXE = fs.readFileSync(__dirname + '/node_modules/axe-core/axe.min.js', 'utf8');
const DIST = (process.env.DIST || __R + '/dist'), SRV = (__R + '/tools/sync/server.mjs');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.xml': 'application/xml', '.txt': 'text/plain' };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsu-'));
(async () => {
  const sp = spawn('node', [SRV], { env: { ...process.env, PORT: 18800, SYNC_DIR: dir } }); await new Promise((r) => sp.stdout.on('data', (d) => String(d).includes('listening') && r()));
  const web = http.createServer((q, r) => {
    if (q.url.startsWith('/api/sync/')) { const p = http.request({ host: '127.0.0.1', port: 18800, path: q.url, method: q.method, headers: q.headers }, (u) => { r.writeHead(u.statusCode, u.headers); u.pipe(r); }); return q.pipe(p); }
    let p = path.join(DIST, decodeURIComponent(q.url.split('?')[0])); if (p.endsWith('/')) p += 'index.html';
    fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); r.end(d); } });
  }).listen(18801);
  const proj = JSON.parse(fs.readFileSync((__dirname + '/fixtures/rison.dinisite.json'), 'utf8')); proj.name = 'UI check'; const pf = path.join(dir, 'p.json'); fs.writeFileSync(pf, JSON.stringify(proj));
  const b = await chromium.launch(); let bad = 0;
  for (const [vw, vh] of [[1280, 800], [390, 800]]) for (const m of ['light', 'dark']) {
    const c = await b.newContext({ viewport: { width: vw, height: vh }, colorScheme: m, deviceScaleFactor: 2 }); await c.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
    const p = await c.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('http://localhost:18801/'); await p.waitForSelector('.dash'); await p.setInputFiles('.dash input[type=file]', pf);
    await p.waitForSelector('.sync-chip'); await p.waitForFunction(() => /Synced/.test(document.querySelector('.sync-chip').getAttribute('aria-label')), null, { timeout: 15000 }); await p.waitForTimeout(500);
    const check = async (label) => { await p.waitForTimeout(400); const r = await p.evaluate(() => axe.run({ runOnly: ['wcag2a', 'wcag2aa'] })); const o = await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth); console.log(vw, m, label, 'axe', r.violations.map((v) => v.id + ':' + v.nodes.map((n) => n.target.join(' ')).join(';')).join(' | ') || 0, 'noOverflow', o); if (r.violations.length || !o) bad++; };
    await p.addScriptTag({ content: AXE });
    await check('dashboard');
    if (m === 'dark') await p.screenshot({ path: `${dir}/dash-${vw}.png` });
    await p.click('button:has-text("Settings")'); await p.waitForSelector('[aria-label="Sync"]'); await check('settings');
    if (m === 'dark') await p.locator('.modal').screenshot({ path: `${dir}/set-${vw}.png` });
    await p.click('.modal button:has-text("Done")');
    await p.locator('.proj-thumb').first().click(); await p.waitForSelector('.editor'); await p.waitForTimeout(800); await check('editor');
    if (m === 'dark') await p.screenshot({ path: `${dir}/ed-${vw}.png` });
    if (errs.length) { bad++; console.log('errors', errs); }
    await c.close();
  }
  await b.close(); sp.kill(); web.close(); console.log(bad ? 'FAIL' : 'RESULT: sync UI ok'); console.log(dir);
})();
