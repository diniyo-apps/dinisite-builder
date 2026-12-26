const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.xml': 'application/xml', '.txt': 'text/plain', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
function serve(root, port) {
  return new Promise((res) => {
    const s = http.createServer((q, r) => {
      let p = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (p.endsWith('/')) p += 'index.html';
      fs.readFile(p, (e, d) => { if (e) { r.writeHead(404, { 'content-type': 'text/html' }); r.end('<h1>404</h1>'); } else { r.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); r.end(d); } });
    }).listen(port, () => res(s));
  });
}
const results = [];
async function t(name, fn) {
  const t0 = Date.now();
  try { await fn(); results.push({ name, ok: true }); console.log('PASS', name); }
  catch (e) { results.push({ name, ok: false, err: String(e.message || e).split('\n')[0].slice(0, 220) }); console.log('FAIL', name, '::', String(e.message || e).split('\n')[0].slice(0, 220)); }
}
function eq(a, b, msg) { if (a !== b) throw new Error(`${msg || 'eq'}: got ${JSON.stringify(a)} expected ${JSON.stringify(b)}`); }
function ok(c, msg) { if (!c) throw new Error(msg || 'assertion failed'); }
async function newApp(browser, port, opts = {}) {
  const ctx = await browser.newContext({ viewport: opts.viewport || { width: 1440, height: 900 }, acceptDownloads: true, ...(opts.ctx || {}) });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on('pageerror', (e) => errs.push('PAGEERR ' + e.message));
  pg.on('console', (m) => m.type() === 'error' && !/fonts\.g|ERR_|Failed to load resource|net::/.test(m.text()) && errs.push('CONSOLE ' + m.text()));
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await pg.goto(`http://localhost:${port}/`);
  await pg.waitForSelector('.dash, .boot, .wizard, .editor');
  return { ctx, pg, errs };
}
// read the persisted sites from IndexedDB
async function sites(pg) {
  return pg.evaluate(() => new Promise((res) => {
    const r = indexedDB.open('keyval-store');
    r.onsuccess = () => { const db = r.result; const st = db.transaction('keyval').objectStore('keyval'); const all = []; const c = st.openCursor(); c.onsuccess = () => { const cur = c.result; if (cur) { if (String(cur.key).startsWith('site:')) all.push(cur.value); cur.continue(); } else res(all); }; };
    r.onerror = () => res([]);
  }));
}
function summary() {
  const f = results.filter((r) => !r.ok);
  console.log(`\nRESULT: ${results.length - f.length}/${results.length} passed`);
  f.forEach((x) => console.log(' ✗', x.name, '-', x.err));
  return f.length;
}
module.exports = { chromium, serve, t, eq, ok, newApp, sites, summary, results };
module.exports.makeSite = async function (pg, name = 'Edit Test') {
  await pg.click('text=Start the wizard');
  await pg.fill('input[placeholder^="e.g. Lanka"]', name);
  for (let i = 0; i < 5; i++) await pg.click('button:has-text("Next →")');
  await pg.click('text=Create my website');
  await pg.waitForSelector('.editor');
  await pg.waitForSelector('iframe[title="Site preview"]');
  await pg.frameLocator('iframe[title="Site preview"]').locator('section[data-sid]').first().waitFor({ timeout: 8000 });
};
module.exports.order = (pg) => pg.locator('.srow .srow-main b').allInnerTexts();
