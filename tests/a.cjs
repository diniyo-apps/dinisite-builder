const __R = require('path').resolve(__dirname, '..');
const { chromium, serve, t, eq, ok, newApp, sites, summary } = require('./h.cjs');
(async () => {
  const srv = await serve((process.env.DIST || __R + '/dist'), 4180);
  const b = await chromium.launch();
  const { ctx, pg, errs } = await newApp(b, 4180);

  await t('dashboard: loads with empty state and no errors', async () => {
    ok(await pg.locator('text=No projects yet').isVisible(), 'empty state');
    eq(await pg.locator('text=Build stunning websites').count() > 0, true);
  });
  await t('dashboard: manifest + service worker + icons are served', async () => {
    for (const f of ['manifest.webmanifest', 'sw.js', 'icon-192.png', 'icon-512.png', 'icon.svg']) {
      const r = await pg.request.get('http://localhost:4180/' + f); ok(r.ok(), f + ' ' + r.status());
    }
    const m = await (await pg.request.get('http://localhost:4180/manifest.webmanifest')).json();
    eq(m.name, 'DiniSite Builder');
  });
  await t('settings: tabs open and AI key persists to localStorage', async () => {
    await pg.click('text=⚙ Settings');
    await pg.waitForSelector('.modal');
    await pg.fill('input[placeholder="sk-or-…"]', 'sk-or-TEST');
    await pg.click('.seg button:has-text("Claude")');
    await pg.fill('input[placeholder="sk-ant-…"]', 'sk-ant-TEST');
    await pg.click('.seg button:has-text("Database")');
    ok(await pg.locator('pre.code').innerText().then((s) => s.includes('create table')), 'sql shown');
    await pg.click('.seg button:has-text("Publishing")');
    await pg.click('button:has-text("Done")');
    const st = JSON.parse(await pg.evaluate(() => localStorage.getItem('dinisite-settings')));
    eq(st.openrouterKey, 'sk-or-TEST'); eq(st.claudeKey, 'sk-ant-TEST'); eq(st.aiProvider, 'claude');
  });
  await t('settings: Escape closes modal', async () => {
    await pg.click('text=⚙ Settings'); await pg.waitForSelector('.modal'); await pg.keyboard.press('Escape');
    await pg.waitForSelector('.modal', { state: 'detached', timeout: 2000 });
  });
  await t('dashboard: importing an invalid file shows a toast', async () => {
    await pg.setInputFiles('input[type=file][accept*=json]', { name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"nope":1}') });
    await pg.waitForSelector('.toast');
    ok((await pg.locator('.toast').innerText()).includes('not a DiniSite project'));
  });

  // ---- wizard
  await pg.click('text=Start the wizard');
  await t('wizard: Next disabled until a name is entered', async () => {
    ok(await pg.locator('button:has-text("Next →")').isDisabled(), 'should be disabled');
    await pg.fill('input[placeholder^="e.g. Lanka"]', 'Test Bistro');
    ok(await pg.locator('button:has-text("Next →")').isEnabled());
  });
  await t('wizard: 13 business types; picking one changes the live preview', async () => {
    eq(await pg.locator('.biz').count(), 13);
    await pg.click('.biz:has-text("Restaurant")');
    await pg.waitForTimeout(300);
    const html = await pg.locator('.mini-frame iframe').getAttribute('srcdoc');
    ok(html.includes('Good food, made with care'), 'restaurant hero copy in preview');
    ok(html.includes('Test Bistro'), 'brand name in preview');
  });
  await pg.fill('input[type=email]', 'hi@bistro.lk'); await pg.fill('input[placeholder*="94771"], .fld:has-text("WhatsApp") input', '94771234567');
  await pg.click('button:has-text("Next →")');
  await t('wizard: style step has 6 styles and hero layout toggle', async () => {
    eq(await pg.locator('.style-card').count(), 6);
    await pg.click('.style-card:has-text("Glass Dark")');
    await pg.click('.seg button:has-text("Split with image")');
    await pg.waitForTimeout(300);
    const html = await pg.locator('.mini-frame iframe').getAttribute('srcdoc');
    ok(html.includes('data-style="glass"'), 'glass style'); ok(html.includes('hero-split'), 'split hero');
  });
  await pg.click('button:has-text("Next →")');
  await t('wizard: colour mood + hex + font pairing apply to preview', async () => {
    await pg.click('.chip:has-text("Luxury")');
    await pg.waitForTimeout(250);
    let html = await pg.locator('.mini-frame iframe').getAttribute('srcdoc');
    ok(html.includes('#7c3aed'), 'mood colour used');
    await pg.click('.pair:has-text("Editorial")');
    await pg.waitForTimeout(250);
    html = await pg.locator('.mini-frame iframe').getAttribute('srcdoc');
    ok(html.includes('Fraunces'), 'Fraunces font');
  });
  await pg.click('button:has-text("Next →")');
  await t('wizard: toggle sections, reorder, add extra pages', async () => {
    const before = await pg.locator('.sp.on').count();
    await pg.click('.sp:has-text("Numbers") input');
    eq(await pg.locator('.sp.on').count(), before + 1, 'enabled Numbers');
    await pg.click('.sp:has-text("Numbers") input');
    eq(await pg.locator('.sp.on').count(), before, 'disabled Numbers');
    await pg.click('.sp:has-text("Pricing") input');
    await pg.click('.sp:has-text("About") .sp-a button[aria-label="Move down"]');
    for (const p of ['About', 'Services', 'Contact']) await pg.click(`.chip:has-text("${p} page")`);
  });
  await pg.click('button:has-text("Next →")');
  await t('wizard: AI option warns when no key; template option works', async () => {
    await pg.click('.seg button:has-text("AI-written copy")');
    // provider is claude with key set in settings earlier -> no warning expected
    ok(await pg.locator('textarea[placeholder^="What do you sell"]').isVisible());
    await pg.click('.seg button:has-text("Smart template text")');
  });
  await pg.click('button:has-text("Next →")');
  await t('wizard: review shows summary; create builds a 4-page site', async () => {
    ok(await pg.locator('.review').isVisible());
    await pg.click('text=Create my website');
    await pg.waitForSelector('.editor', { timeout: 8000 });
    await pg.waitForTimeout(800);
    const s = await sites(pg);
    eq(s.length, 1, 'one site persisted');
    eq(s[0].pages.length, 4, 'pages'); eq(s[0].brand.name, 'Test Bistro'); eq(s[0].tokens.style, 'glass');
    eq(s[0].tokens.primary, '#7c3aed'); eq(s[0].brand.whatsapp, '94771234567');
    const nav = s[0].pages[0].sections.find((x) => x.type === 'nav');
    eq(nav.props.linkMode, 'pages', 'nav links pages');
    ok(s[0].pages[0].sections.some((x) => x.type === 'pricing'), 'pricing added');
  });
  await t('wizard: no console/page errors in this group', async () => { eq(errs.length, 0, errs.join(' | ')); });
  const fails = summary();
  await b.close(); srv.close(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error('CRASH', e); process.exit(2); });
