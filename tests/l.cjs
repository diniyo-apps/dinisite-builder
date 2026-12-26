const __R = require('path').resolve(__dirname, '..');
const { chromium, serve, t, eq, ok, newApp, summary } = require('./h.cjs');
(async () => {
  const srv = await serve((process.env.DIST || __R + '/dist'), 4191);
  const b = await chromium.launch();
  const { pg, errs, ctx } = await newApp(b, 4191, { viewport: { width: 390, height: 844 }, ctx: { isMobile: true, hasTouch: true } });
  await pg.tap('text=Start the wizard'); await pg.fill('input[placeholder^="e.g. Lanka"]', 'Live Test');
  for (let i = 0; i < 5; i++) await pg.tap('button:has-text("Next →")');
  // enable extra pages if toggles exist: just create
  await pg.tap('text=Create my website'); await pg.waitForSelector('.editor');
  await pg.tap('.mtabs button:has-text("Preview")');
  await t('live: toggle shows live site, hides edit frame', async () => {
    await pg.tap('.live-bar button:has-text("Live")'); await pg.waitForTimeout(600);
    const lf = pg.frameLocator('iframe[title="Live preview"]').frameLocator('#f'); ok(await lf.locator('h1').first().isVisible(), 'h1');
    eq(await lf.locator('[contenteditable]').count(), 0, 'no editable');
  });
  const lf = pg.frameLocator('iframe[title="Live preview"]').frameLocator('#f');
  await t('live: burger menu opens/closes', async () => {
    const bg = lf.locator('.burger').first(); await bg.tap(); await pg.waitForTimeout(300); ok(await lf.locator('.links a').first().isVisible(), 'open');
    await bg.tap(); await pg.waitForTimeout(300); ok(!(await lf.locator('.links a').first().isVisible()), 'closed');
  });
  await t('live: anchor link scrolls without leaving', async () => {
    await lf.locator('.burger').first().tap(); await lf.locator('.links a').nth(1).tap(); await pg.waitForTimeout(900);
    const y = await lf.locator('html').evaluate((e) => e.ownerDocument.defaultView.scrollY); ok(y > 200, 'scrolled ' + y);
    ok(await lf.locator('h1').count() === 1, 'still on page');
  });
  await t('live: FAQ details toggle', async () => { const d = lf.locator('.faq details').first(); if (await d.count()) { await d.locator('summary').scrollIntoViewIfNeeded(); await d.locator('summary').tap(); ok(await d.evaluate((e) => e.open)); } });
  await t('live: Edit button returns to editing', async () => { await pg.tap('.live-bar button:has-text("Edit")'); await pg.waitForTimeout(400); ok(await pg.frameLocator('iframe[title="Site preview"]').locator('[contenteditable]').first().count() === 1); });
  // desktop multi-page
  const d = await newApp(b, 4191); const p = d.pg;
  await p.click('text=Start the wizard'); await p.fill('input[placeholder^="e.g. Lanka"]', 'Multi');
  for (let i = 0; i < 4; i++) await p.click('button:has-text("Next →")');
  const toggles = p.locator('label:has-text("About page"), label:has-text("Services page"), label:has-text("Contact page")'); for (let i = 0; i < await toggles.count(); i++) await toggles.nth(i).click().catch(() => {});
  await p.click('button:has-text("Next →")'); await p.click('text=Create my website'); await p.waitForSelector('.editor');
  await t('live (desktop): page links switch pages; new-tab preview too', async () => {
    await p.click('.live-bar button:has-text("Live")'); await p.waitForTimeout(500);
    const f = p.frameLocator('iframe[title="Live preview"]').frameLocator('#f'); const n = await p.locator('.page-tabs button').count(); console.log('  pages:', n);
    if (n > 1) { const t0 = await f.locator('title').count(); await f.locator('.links a', { hasText: /about|services|contact/i }).first().click(); await p.waitForTimeout(700); ok(await f.locator('h1,h2').first().isVisible(), 'new page rendered'); const u = await f.locator('html').evaluate((e) => e.ownerDocument.title); console.log('  title now:', u); }
    const [tab] = await Promise.all([d.ctx.waitForEvent('page'), p.click('button:has-text("↗ Preview")')]); await tab.waitForLoadState(); await tab.waitForTimeout(600);
    const tf = tab.frameLocator('#f'); ok(await tf.locator('h1').first().isVisible(), 'tab h1');
    if (n > 1) { await tf.locator('.links a', { hasText: /about|services|contact/i }).first().click(); await tab.waitForTimeout(700); ok(await tf.locator('h1,h2').first().isVisible(), 'tab navigates'); }
  });
  await t('no errors', async () => eq((errs.concat(d.errs)).length, 0, errs.concat(d.errs).join('|')));
  const f = summary(); await b.close(); srv.close(); process.exit(f ? 1 : 0);
})().catch((e) => { console.error('CRASH', e); process.exit(2); });
