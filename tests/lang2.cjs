const __R = require('path').resolve(__dirname, '..');
const { chromium, serve, t, eq, ok, newApp, sites, summary, makeSite } = require('./h.cjs');
const fs = require('fs'), path = require('path');
const JSZip = require((__R + '/node_modules/jszip'));
const AXE = fs.readFileSync(__dirname + '/node_modules/axe-core/axe.min.js', 'utf8');
(async () => {
  const srv = await serve((process.env.DIST || __R + '/dist'), 4295); const b = await chromium.launch();
  const { pg, errs } = await newApp(b, 4295, { viewport: { width: 390, height: 800 } }); pg.setDefaultTimeout(8000);
  await makeSite(pg, 'Phone Site');
  await t('phone: Languages window fits the screen and works with touch-size buttons', async () => {
    await pg.click('button[aria-label="Languages"]'); await pg.waitForSelector('.modal[aria-label="Languages"]');
    await pg.locator('.addlang select').selectOption('ar'); await pg.click('.langtabs button:text-is("All languages")');
    const m = await pg.locator('.modal').boundingBox(); ok(m.x >= 0 && m.x + m.width <= 391, 'modal inside ' + JSON.stringify(m)); eq(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
    for (const bt of await pg.locator('.lrows button').all()) { const bb = await bt.boundingBox(); ok(bb.height >= 32, 'btn ' + bb.height); }
    ok(/right-to-left/.test(await pg.locator('.lrows').innerText()), 'rtl label');
  });
  await t('Languages window passes accessibility checks (light and dark, all tabs)', async () => {
    for (const cs of ['light', 'dark']) { await pg.emulateMedia({ colorScheme: cs }); await pg.addScriptTag({ content: AXE }).catch(() => {});
      for (const tab of ['All languages', 'Arabic', 'Small texts']) { await pg.click(`.langtabs button:text-is("${tab}")`); await pg.waitForTimeout(250); const r = await pg.evaluate(() => axe.run('.modal', { runOnly: ['wcag2a', 'wcag2aa'], resultTypes: ['violations'] })); ok(r.violations.length === 0, cs + ' ' + tab + ' ' + JSON.stringify(r.violations.map((v) => v.id + ':' + v.nodes.map((n) => n.target).join('|')))); } }
  });
  await t('Arabic text is shown right-to-left in the editor preview and in the export', async () => {
    await pg.click('.langtabs button:text-is("Arabic")'); await pg.locator('.trrow input, .trrow textarea').first().fill('مرحبا'); await pg.click('.modal .x');
    await pg.locator('.langpick').selectOption('ar'); await pg.waitForTimeout(900); let ok1 = false; for (const f of pg.frames()) if (f !== pg.mainFrame() && await f.locator('section[data-sid]').count()) ok1 = (await f.locator('html').getAttribute('dir')) === 'rtl'; ok(ok1, 'preview dir');
    await pg.locator('.langpick').selectOption('');
  });
  await t('export builds ar/ with dir=rtl and Arabic font; main page stays ltr', async () => {
    await pg.click('button:has-text("🚀 Export")'); const [d] = await Promise.all([pg.waitForEvent('download'), pg.click('button:has-text("Download website ZIP")')]);
    const z = await JSZip.loadAsync(fs.readFileSync(await d.path())); const ar = await z.file('ar/index.html').async('string'); const en = await z.file('index.html').async('string');
    ok(/<html lang="ar" dir="rtl"/.test(ar) && /<html lang="en" dir="ltr"/.test(en), 'dir'); ok(/Noto\+Sans\+Arabic/.test(ar) && !/Noto\+Sans\+Arabic/.test(en), 'font');
  });
  await t('no page errors', async () => eq(errs.join('|'), ''));
  await b.close(); srv.close(); summary();
})();
