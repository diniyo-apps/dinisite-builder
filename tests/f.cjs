const __R = require('path').resolve(__dirname, '..');
const { chromium, serve, t, eq, ok, newApp, sites, summary } = require('./h.cjs');
(async () => {
  const srv = await serve((process.env.DIST || __R + '/dist'), 4186);
  const b = await chromium.launch();
  const { pg, errs } = await newApp(b, 4186, { viewport: { width: 390, height: 844 }, ctx: { isMobile: true, hasTouch: true } });
  const noOverflow = async (w) => { const o = await pg.evaluate(() => ({ s: document.documentElement.scrollWidth, c: document.documentElement.clientWidth })); ok(o.s <= o.c, `${w}: overflow ${o.s}>${o.c}`); };
  await t('mobile: dashboard fits the screen', async () => { await noOverflow('dash'); ok(await pg.locator('text=Start the wizard').isVisible()); });
  await t('mobile: wizard works end to end', async () => {
    await pg.tap('text=Start the wizard'); await noOverflow('wizard');
    await pg.fill('input[placeholder^="e.g. Lanka"]', 'Phone Test');
    for (let i = 0; i < 5; i++) { await pg.tap('button:has-text("Next →")'); await noOverflow('wizard step ' + i); }
    await pg.tap('text=Create my website'); await pg.waitForSelector('.editor');
  });
  await t('mobile: editor top bar fits and Export button is reachable', async () => {
    await noOverflow('editor'); const bx = await pg.locator('button:has-text("Export")').boundingBox(); ok(bx && bx.x + bx.width <= 392, 'export at x=' + (bx && bx.x + bx.width));
  });
  await t('mobile: Edit / Preview tabs switch the view', async () => {
    await pg.tap('.mtabs button:has-text("Preview")'); await pg.waitForTimeout(500);
    const fr = pg.frameLocator('iframe[title="Site preview"]'); ok(await fr.locator('section[data-sid]').first().isVisible(), 'preview visible');
    const w = await pg.locator('iframe[title="Site preview"]').evaluate((e) => e.getBoundingClientRect().width); ok(w >= 300 && w <= 392, 'iframe width ' + w);
    await pg.tap('.mtabs button:has-text("Edit")'); await pg.waitForTimeout(300); ok(await pg.locator('.srow').first().isVisible(), 'list visible');
  });
  await t('mobile: select section → inspector opens and edits apply', async () => {
    await pg.tap('.srow:has(b:text-is("Hero")) .srow-main'); await pg.waitForTimeout(300);
    const ta = pg.locator('.insp textarea, .insp input[type=text]').first(); await ta.fill('Phone edit'); await pg.waitForTimeout(900);
    const s = (await sites(pg))[0]; ok(JSON.stringify(s).includes('Phone edit'), 'saved');
    await noOverflow('inspector');
  });
  await t('mobile: design panel + tools modal fit', async () => {
    await pg.tap('.close-insp'); await pg.tap('.ptabs button:has-text("Design")'); await noOverflow('design');
    await pg.tap('button[aria-label="Tools"]'); await pg.waitForSelector('.modal'); await noOverflow('tools');
    const m = await pg.locator('.modal').boundingBox(); ok(m.width <= 390 && m.x >= 0, 'modal width ' + m.width); await pg.keyboard.press('Escape').catch(() => {});
  });
  await t('mobile: export modal fits', async () => {
    if (await pg.locator('.modal').count()) await pg.tap('.modal .x, .modal button[aria-label="Close"]').catch(() => {});
    await pg.tap('button:has-text("Export")'); await pg.waitForSelector('.pub-grid'); await noOverflow('export'); const m = await pg.locator('.modal').boundingBox(); ok(m.width <= 390, 'modal width ' + m.width);
  });
  await t('no console errors', async () => eq(errs.length, 0, errs.join('|')));
  const f = summary(); await b.close(); srv.close(); process.exit(f ? 1 : 0);
})().catch((e) => { console.error('CRASH', e); process.exit(2); });
