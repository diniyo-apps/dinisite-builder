const __R = require('path').resolve(__dirname, '..');
const { chromium, serve, t, eq, ok, newApp, sites, summary, makeSite } = require('./h.cjs');
const fs = require('fs'), path = require('path');
const JSZip = require(__R + '/node_modules/jszip');
const OUT = path.join(__dirname, '..', 'out', 'aichat');
(async () => {
  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
  const srv = await serve(process.env.DIST || __R + '/dist', 4291); const b = await chromium.launch();
  const { pg, errs } = await newApp(b, 4291);
  await makeSite(pg, 'Chat Co'); await pg.waitForTimeout(800);
  const zipNow = async () => {
    await pg.click('button:has-text("🚀 Export")');
    const [d] = await Promise.all([pg.waitForEvent('download'), pg.click('button:has-text("Download website ZIP")')]);
    const z = await JSZip.loadAsync(fs.readFileSync(await d.path()));
    for (const n of Object.keys(z.files)) { if (z.files[n].dir) continue; fs.mkdirSync(path.join(OUT, path.dirname(n)), { recursive: true }); fs.writeFileSync(path.join(OUT, n), await z.file(n).async('nodebuffer')); }
    await pg.keyboard.press('Escape'); await pg.locator('.modal').waitFor({ state: 'detached', timeout: 2000 }).catch(() => {});
    return fs.readFileSync(path.join(OUT, 'index.html'), 'utf8');
  };
  const sw = (label) => pg.locator(`label.switch:has-text("${label}") i`).click();
  await t('off by default', async () => {
    await pg.click('button:text-is("Site")'); await pg.waitForSelector('text=AI chat assistant');
    eq(await pg.locator('input[aria-label="Business ID"]').count(), 0);
  });
  await t('on without a business ID warns; bad characters are removed', async () => {
    await sw('Add the AI chat'); ok(await pg.locator('.tip.warn:has-text("business ID")').count() === 1, 'warn');
    await pg.fill('input[aria-label="Business ID"]', 'Ri"<son'); eq(await pg.inputValue('input[aria-label="Business ID"]'), 'rison');
    eq(await pg.locator('.tip.warn:has-text("business ID")').count(), 0);
    await pg.fill('input[aria-label="Chat server"]', 'https://chat.test');
    await pg.fill('.fld:has(> span:text-is("WhatsApp number")) input', '+94771234567'); await sw('WhatsApp button on every page'); await sw('cookie notice');
    await pg.waitForTimeout(1200);
  });
  await t('page topic is saved', async () => {
    await pg.click('button:text-is("Pages")'); await pg.fill('input[aria-label="Chat topic"]', 'tea'); await pg.waitForTimeout(1200);
    eq((await sites(pg))[0].pages[0].chat, 'tea');
  });
  await t('export has one deferred script with business, topic and theme', async () => {
    const html = await zipNow();
    eq((html.match(/widget\.js/g) || []).length, 1);
    ok(html.includes('<script src="https://chat.test/widget.js" data-business="rison" data-portfolio="tea" data-side="right" data-pos="right" data-theme="page" defer></script>'), 'tag');
    ok(/<html[^>]*class="[^"]*has-aichat/.test(html), 'class');
    ok(!fs.readFileSync(path.join(OUT, '404.html'), 'utf8').includes('data-portfolio="x"'), '404');
  });
  const widget = fs.readFileSync(__dirname + '/fixtures/dini-widget.js', 'utf8');
  const srv2 = await serve(OUT, 4292);
  for (const [w, h, name] of [[390, 844, 'phone'], [1280, 800, 'desktop']]) {
    await t(`visitor ${name}: chat button never overlaps WhatsApp or the cookie notice; theme follows the site`, async () => {
      const ctx = await b.newContext({ viewport: { width: w, height: h } });
      await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
      await ctx.route('https://chat.test/**', (r) => r.request().url().endsWith('/widget.js') ? r.fulfill({ contentType: 'application/javascript', body: widget })
        : r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ name: 'Rison', greeting: 'Hello', whatsapp: 'https://wa.me/1' }) }));
      const p = await ctx.newPage(); const e = []; p.on('pageerror', (x) => e.push(x.message));
      await p.goto('http://localhost:4292/index.html'); await p.waitForTimeout(900);
      const clash = () => p.evaluate(() => {
        const r = document.body.lastElementChild; const host = [...document.body.children].find((n) => n.shadowRoot);
        const a = host.shadowRoot.querySelector('#open').getBoundingClientRect();
        return ['.wa-fab', '#ds-cookie'].filter((s) => { const n = document.querySelector(s); if (!n) return false; const c = n.getBoundingClientRect(); return c.height && a.left < c.right && a.right > c.left && a.top < c.bottom && a.bottom > c.top; }).join(',');
      });
      eq(await clash(), '', 'with cookie');
      await p.screenshot({ path: path.join(OUT, name + '.png') });
      await p.locator('#ds-cookie button').first().click(); await p.waitForTimeout(700); eq(await clash(), '', 'after cookie');
      await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); await p.waitForTimeout(100);
      const bg = () => p.evaluate(() => getComputedStyle([...document.body.children].find((n) => n.shadowRoot).shadowRoot.querySelector('#box')).backgroundColor);
      eq(await bg(), 'rgb(22, 32, 50)');
      await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'light')); await p.waitForTimeout(100); eq(await bg(), 'rgb(255, 255, 255)');
      await p.locator('#open').click(); await p.waitForTimeout(400); eq(await p.locator('.m').innerText(), 'Hello');
      eq(e.join('|'), ''); await ctx.close();
    });
  }
  await t('page switched off: no script; site switched off: no script', async () => {
    await sw('Show chat on this page'); await pg.waitForTimeout(1200); ok(!(await zipNow()).includes('widget.js'), 'page off');
    await sw('Show chat on this page'); await pg.click('button:text-is("Site")'); await sw('Add the AI chat'); await pg.waitForTimeout(1200);
    const html = await zipNow(); ok(!html.includes('widget.js') && !html.includes('class="has-aichat'), 'site off');
  });
  await t('no errors in the app', async () => eq(errs.join('|'), ''));
  await b.close(); srv.close(); srv2.close(); process.exit(summary() ? 1 : 0);
})();
