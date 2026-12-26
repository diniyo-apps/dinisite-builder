const __R = require('path').resolve(__dirname, '..');
const { chromium, newApp, t, ok, eq, summary } = require('./h.cjs');
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const { spawn } = require('child_process');
const DIST = (process.env.DIST || __R + '/dist'), SRV = (__R + '/tools/sync/server.mjs');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const SP = 18811, WP = 18812;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsw-'));
const sync = spawn('node', [SRV], { env: { ...process.env, PORT: SP, SYNC_DIR: dir } });
const web = http.createServer((q, r) => {
  if (q.url.startsWith('/api/sync/')) { const p = http.request({ host: '127.0.0.1', port: SP, path: q.url, method: q.method, headers: q.headers }, (u) => { r.writeHead(u.statusCode, u.headers); u.pipe(r); }); p.on('error', () => { r.writeHead(502); r.end(); }); return q.pipe(p); }
  let p = path.join(DIST, decodeURIComponent(q.url.split('?')[0])); if (p.endsWith('/')) p += 'index.html';
  fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end('404'); } else { r.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); r.end(d); } });
}).listen(WP);
const probe = () => {
  const W = document.documentElement.clientWidth, bad = [], scr = [];
  const vis = (e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  for (const e of document.querySelectorAll('body *')) {
    if (!vis(e) || e.closest('iframe') ) continue; const r = e.getBoundingClientRect();
    const cs = getComputedStyle(e);
    if (cs.overflowX !== 'visible' && e.scrollWidth > e.clientWidth + 1 && ['auto', 'scroll'].includes(cs.overflowX)) scr.push((e.className || e.tagName).toString().slice(0, 28) + ' ' + e.scrollWidth + '>' + e.clientWidth);
    if (r.right > W + 1 || r.left < -1) {
      let clipped = false; for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) { const c = getComputedStyle(a); if (c.overflowX !== 'visible') { const ar = a.getBoundingClientRect(); if (ar.right <= W + 1 && ar.left >= -1) { clipped = true; break; } } }
      if (!clipped && getComputedStyle(e).position !== 'fixed') bad.push((e.className || e.tagName).toString().slice(0, 28) + ' L' + Math.round(r.left) + ' R' + Math.round(r.right));
    }
  }
  return { W, doc: document.documentElement.scrollWidth, bad: [...new Set(bad)].slice(0, 5), scr: [...new Set(scr)].slice(0, 5) };
};
(async () => {
  await new Promise((r) => setTimeout(r, 900));
  const b = await chromium.launch();
  for (const w of [320, 360, 390, 411, 480, 560, 600, 768]) {
    const { pg } = await newApp(b, WP, { viewport: { width: w, height: 780 }, ctx: { isMobile: w < 700, hasTouch: w < 700, deviceScaleFactor: 2 } }); pg.setDefaultTimeout(7000);
    await pg.click('text=Start the wizard'); await pg.fill('input[placeholder^="e.g. Lanka"]', 'Spice House With A Long Name');
    for (let i = 0; i < 5; i++) await pg.click('button:has-text("Next →")');
    await pg.click('text=Create my website'); await pg.waitForSelector('.editor'); await pg.waitForTimeout(1500);
    await pg.click('button[aria-label="Languages"]'); await pg.waitForSelector('.modal[aria-label="Languages"]');
    for (const c of ['si', 'ta', 'ar']) { await pg.click('.langtabs button:text-is("All languages")'); await pg.locator('.addlang select').selectOption(c); await pg.waitForTimeout(150); }
    await pg.click('.modal .x'); await pg.waitForTimeout(500);
    await t('top bar at ' + w + 'px (sync chip + 3 languages): nothing hidden, every button on screen', async () => {
      const r = await pg.evaluate(() => { const bar = document.querySelector('.ed-top'); const W = innerWidth; const out = []; for (const e of bar.querySelectorAll('button,select,input')) { const q = e.getBoundingClientRect(); if (q.width && (q.right > W + 1 || q.left < -1)) out.push(e.textContent.slice(0, 12) || e.className); } return { sw: bar.scrollWidth, cw: bar.clientWidth, out, hasChip: !!bar.querySelector('.sync-chip'), exp: [...bar.querySelectorAll('button')].some((x) => /Export/.test(x.textContent) && x.getBoundingClientRect().right <= W) }; });
      ok(r.hasChip, 'sync chip present'); ok(r.sw <= r.cw + 1, 'bar scrolls: ' + r.sw + '>' + r.cw); eq(r.out.join(','), ''); ok(r.exp, 'Export on screen');
    });
    await pg.close();
  }
  await b.close(); web.close(); sync.kill(); process.exit(summary() ? 1 : 0);
})();
