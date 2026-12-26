const __R = require('path').resolve(__dirname, '..');
const { chromium, serve, t, eq, ok, newApp, sites, summary, makeSite, order } = require('./h.cjs');
const S = __dirname + '/fixtures';
(async () => {
  const srv = await serve((process.env.DIST || __R + '/dist'), 4182);
  const b = await chromium.launch();
  const { ctx, pg, errs } = await newApp(b, 4182);
  pg.on('dialog', (d) => d.accept());
  await makeSite(pg, 'Design Test');
  const fr = pg.frameLocator('iframe[title="Site preview"]');
  const cur = async () => { await pg.waitForTimeout(950); return (await sites(pg))[0]; };
  const css = (v) => fr.locator('html').evaluate((el, v) => getComputedStyle(el).getPropertyValue(v).trim(), v);
  const tab = (n) => pg.click(`.ptabs button:has-text("${n}")`);

  // ---------------- Design panel
  await tab('Design');
  await t('design: style presets switch the preview style', async () => {
    eq(await pg.locator('.style-mini button').count(), 6);
    for (const [name, id] of [['Glass Dark', 'glass'], ['Bold Type', 'bold'], ['Warm Minimal', 'minimal'], ['Editorial Serif', 'editorial'], ['Vibrant Maximal', 'vibrant'], ['Bento Modern', 'bento']]) {
      await pg.click(`.style-mini button:has-text("${name}")`); await pg.waitForTimeout(300);
      eq(await fr.locator('html').getAttribute('data-style'), id, name);
    }
  });
  await t('design: brand colour updates CSS variables live and auto-derives the palette', async () => {
    await pg.locator('.colorin .hex').first().fill('#e11d48'); await pg.waitForTimeout(350);
    eq(await css('--primary'), '#e11d48');
    ok((await css('--on-primary')).length >= 4, 'on-primary set');
    ok(/^#[0-9a-f]{6}$/.test(await css('--bg')), 'bg derived');
  });
  await t('design: contrast meter warns for low-contrast text, and Accessibility tool flags it', async () => {
    await pg.locator('summary:has-text("Background & text")').click();
    const text = pg.locator('.colorin:has(b:text-is("Text")) .hex'); const bg = pg.locator('.colorin:has(b:text-is("Background")) .hex');
    await bg.fill('#ffffff'); await text.fill('#cccccc'); await pg.waitForTimeout(300);
    ok(await pg.locator('.ratio.bad').isVisible(), 'too-low badge');
    await pg.click('button:has-text("🧰 Tools")'); await pg.click('.modal .seg button:has-text("Accessibility")'); await pg.waitForSelector('.issues');
    ok(await pg.locator('.issues li.error').count() >= 1, 'a11y error present');
    ok((await pg.locator('.issues li.error').first().innerText()).toLowerCase().includes('contrast'), 'mentions contrast');
    await pg.keyboard.press('Escape');
    await text.fill('#111111'); await pg.waitForTimeout(300);
    ok(await pg.locator('.ratio.good, .ratio.ok').isVisible(), 'restored');
  });
  await t('design: light/dark mode switch + on-site toggle button option', async () => {
    await pg.click('.panel-body .seg button:has-text("Dark")'); await pg.waitForTimeout(350);
    eq(await fr.locator('html').getAttribute('data-theme'), 'dark');
    ok(luma(await css('--bg')) < 0.1, 'dark bg is dark: ' + await css('--bg'));
    await pg.click('.panel-body .seg button:has-text("Light")'); await pg.waitForTimeout(350);
    eq(await fr.locator('html').getAttribute('data-theme'), 'light');
    ok(await fr.locator('[data-toggle-theme]').count() >= 1, 'toggle present');
    await pg.locator('.switch:has-text("Show light/dark button")').click(); await pg.waitForTimeout(350);
    eq(await fr.locator('[data-toggle-theme]').count(), 0, 'toggle removed');
    await pg.locator('.switch:has-text("Show light/dark button")').click();
  });
  await t('design: font pairings and dropdowns update fonts', async () => {
    await pg.click('.pair-list button:has-text("Editorial")'); await pg.waitForTimeout(300);
    ok((await fr.locator('#fonts').getAttribute('href')).includes('Fraunces'), 'fraunces loaded');
    await pg.locator('.fld:has(> span:text-is("Heading font")) select').selectOption('Syne'); await pg.waitForTimeout(300);
    ok((await css('--fh')).includes('Syne'), 'Syne heading');
    ok((await fr.locator('#fonts').getAttribute('href')).includes('Syne'), 'Syne requested');
  });
  await t('design: radius, density and motion controls work', async () => {
    await pg.locator('.fld:has-text("Corner roundness") input[type=range]').fill('0'); await pg.waitForTimeout(300);
    eq(await css('--radius'), '0px');
    await pg.click('.panel-body .seg button:has-text("Spacious")'); await pg.waitForTimeout(300);
    ok((await css('--pad')).includes('9.5rem'), 'spacious padding');
    await pg.locator('.switch:has-text("Scroll & hover animations")').click();
    const s = await cur(); eq(s.tokens.motion, false); eq(s.tokens.density, 'spacious'); eq(s.tokens.radius, 0);
    await pg.locator('.switch:has-text("Scroll & hover animations")').click();
  });

  // ---------------- Pages
  await tab('Pages');
  await t('pages: add a page, it gets nav+footer and a tab', async () => {
    await pg.fill('input[placeholder="New page name"]', 'Menu'); await pg.keyboard.press('Enter'); await pg.waitForTimeout(500);
    eq(await pg.locator('.page-tabs button').count(), 2);
    eq(await pg.locator('.plist li').count(), 2);
    ok(await fr.locator('.sec-nav').count() === 1 && await fr.locator('footer').count() === 1, 'frame sections');
    eq(await pg.locator('.panel-body input').nth(1).inputValue(), 'Menu');
  });
  await t('pages: slug is sanitised, SEO fields + counters + Google preview update', async () => {
    await pg.locator('.fld:has(> span:text-is("Address (slug)")) input').fill('Our Menu'); await pg.waitForTimeout(200);
    eq(await pg.locator('.fld:has(> span:text-is("Address (slug)")) input').inputValue(), 'our-menu');
    await pg.locator('.fld:has(> span:has-text("Search title")) input').fill('Our menu | Design Test'); await pg.waitForTimeout(200);
    ok((await pg.locator('.fld span:has-text("Search title")').innerText()).includes('22/60'), 'counter');
    ok((await pg.locator('.serp b').innerText()).includes('Our menu | Design Test'));
    ok((await pg.locator('.serp span').innerText()).endsWith('/our-menu.html'));
  });
  await t('pages: switching tabs switches the preview', async () => {
    await pg.click('.page-tabs button:has-text("Home")'); await pg.waitForTimeout(500);
    ok(await fr.locator('.hero').count() === 1, 'home shows hero');
    await pg.click('.page-tabs button:has-text("Menu")'); await pg.waitForTimeout(500);
    eq(await fr.locator('.hero').count(), 0, 'menu has no hero');
  });
  await t('pages: nav "Pages of this site" lists all pages', async () => {
    await tab('Sections'); await pg.locator('.srow:has(b:text-is("Navigation")) .srow-main').click();
    await pg.locator('.insp .fld:has(> span:text-is("Links")) select').selectOption('pages'); await pg.waitForTimeout(400);
    const links = await fr.locator('.links a').allInnerTexts(); ok(links.includes('Home') && links.includes('Menu'), 'links: ' + links);
  });
  await t('pages: duplicate and delete page; home cannot be deleted', async () => {
    await tab('Pages');
    await pg.click('button:has-text("⧉ Duplicate page")'); await pg.waitForTimeout(400);
    eq(await pg.locator('.plist li').count(), 3);
    await pg.click('button:has-text("🗑 Delete page")'); await pg.click('.cf-btns button:last-child'); await pg.waitForTimeout(400);
    eq(await pg.locator('.plist li').count(), 2);
    await pg.click('.plist li:first-child button'); await pg.waitForTimeout(300);
    eq(await pg.locator('button:has-text("🗑 Delete page")').count(), 0, 'no delete on home');
  });
  await t('seo tool: missing description is reported as an error, fixing it clears it', async () => {
    await pg.locator('.fld:has(> span:has-text("Search description")) textarea').fill(''); await pg.waitForTimeout(300);
    await pg.click('button:has-text("🧰 Tools")'); await pg.waitForSelector('.issues');
    ok((await pg.locator('.issues li.error').allInnerTexts()).some((x) => x.includes('Missing meta description')), 'error shown');
    await pg.keyboard.press('Escape');
    await pg.locator('.fld:has(> span:has-text("Search description")) textarea').fill('A good description of this restaurant page that is long enough to pass the SEO length check nicely.'); await pg.waitForTimeout(300);
    await pg.click('button:has-text("🧰 Tools")'); await pg.waitForSelector('.issues');
    ok(!(await pg.locator('.issues li.error').allInnerTexts()).some((x) => x.includes('Home') && x.includes('Missing meta description')), 'fixed');
    await pg.keyboard.press('Escape');
  });

  // ---------------- Site panel
  await tab('Site');
  await t('site: brand edits flow into the contact section + website address saved', async () => {
    await pg.locator('.fld:has(> span:text-is("Email")) input').fill('hello@designtest.lk');
    await pg.locator('.fld:has(> span:text-is("Phone")) input').fill('+94 77 123 4567');
    await pg.locator('.fld:has(> span:text-is("Address")) input').fill('Colombo, Sri Lanka');
    await pg.locator('.fld:has(> span:has-text("Final website address")) input').fill('https://designtest.lk'); await pg.waitForTimeout(300);
    await tab('Pages'); await pg.click('.plist li:first-child button'); await pg.waitForTimeout(500);
    const info = await fr.locator('.cinfo').innerText(); ok(info.includes('hello@designtest.lk') && info.includes('Colombo'), info);
    ok(await fr.locator('.cinfo a[href="tel:+94771234567"]').count() === 1, 'tel link');
    eq((await cur()).siteUrl, 'https://designtest.lk');
  });
  await t('site: Supabase option without credentials opens Settings instead', async () => {
    await tab('Site'); await pg.click('.seg button:has-text("Supabase")'); await pg.waitForSelector('.modal'); await pg.keyboard.press('Escape');
    eq((await cur()).storage, 'local');
  });

  // ---------------- Tools
  await t('tools: SEO + speed report with score and issues', async () => {
    await pg.click('button:has-text("🧰 Tools")'); await pg.waitForSelector('.score');
    const n = +(await pg.locator('.score b').innerText()); ok(n > 0 && n <= 100, 'score ' + n);
    ok(await pg.locator('.issues li').count() > 8, 'issues listed');
    await pg.click('.modal button:has-text("Re-check")');
  });
  await t('tools: accessibility report passes for default colours', async () => {
    await pg.click('.modal .seg button:has-text("Accessibility")'); await pg.waitForTimeout(300);
    ok(+(await pg.locator('.score b').innerText()) >= 80, 'a11y score ' + await pg.locator('.score b').innerText());
  });
  await t('tools: palette generator (harmonies, random, apply, copy)', async () => {
    await pg.click('.modal .seg button:has-text("Palette")');
    await pg.locator('.sw-row').first().waitFor();
    for (const h of ['complementary', 'triad', 'split', 'mono', 'analogous']) { await pg.click(`.modal .seg button:has-text("${h}")`); }
    const before = await pg.locator('.sw code').first().innerText();
    await pg.click('button:has-text("🎲 Surprise me")'); await pg.waitForTimeout(200);
    ok((await pg.locator('.sw code').first().innerText()) !== before, 'random changed colour');
    const want = await pg.locator('.sw:has(b:text-is("primary")) code').innerText();
    await pg.click('button:has-text("Apply to this site")'); await pg.waitForTimeout(500);
    eq(await css('--primary'), want.toLowerCase(), 'applied to site');
    await pg.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
    await pg.click('button:has-text("Copy as CSS")'); ok((await pg.locator('button:has-text("Copied")').count()) >= 1, 'copied feedback');
  });
  await t('tools: font pairing cards apply a pairing', async () => {
    await pg.click('.modal .seg button:has-text("Fonts")'); await pg.locator('.font-card').first().waitFor();
    eq(await pg.locator('.font-card').count(), 12);
    await pg.click('.font-card:has-text("Luxury")'); await pg.waitForTimeout(400);
    ok((await css('--fh')).includes('DM Serif Display'), await css('--fh'));
  });
  await t('tools: image optimizer tests files and recompresses images in the site', async () => {
    await pg.click('.modal .seg button:has-text("Images")');
    ok(await pg.locator('button:has-text("Re-compress 0 image(s)")').isDisabled(), 'disabled with 0 images');
    await pg.setInputFiles('.modal input[type=file]', S + '/big.jpg'); await pg.waitForSelector('.tbl', { timeout: 20000 });
    const row = await pg.locator('.tbl tbody tr').first().innerText(); ok(/big\.jpg/.test(row) && /%/.test(row), row);
    await pg.keyboard.press('Escape');
    await tab('Sections'); await pg.locator('.srow:has(b:text-is("Hero")) .srow-main').first().click();
    await pg.locator('.insp .fld:has(> span:text-is("Image")) input[type=file]').setInputFiles(S + '/big.jpg');
    await pg.waitForFunction(() => document.querySelector('.thumb')?.style.backgroundImage.includes('data:image'), null, { timeout: 20000 });
    await pg.click('button:has-text("🧰 Tools")'); await pg.click('.modal .seg button:has-text("Images")');
    ok(await pg.locator('button:has-text("Re-compress 1 image(s)")').isEnabled(), 'enabled with 1 image');
    await pg.locator('.modal .fld:has-text("Quality") input').fill('50');
    await pg.click('button:has-text("Re-compress 1 image(s)")'); await pg.waitForSelector('.toast:has-text("ompressed"), .toast:has-text("already")', { timeout: 20000 });
    await pg.keyboard.press('Escape');
  });
  await t('no console/page errors in this group', async () => { eq(errs.length, 0, errs.join(' | ')); });
  const fails = summary(); await b.close(); srv.close(); process.exit(fails ? 1 : 0);
  function luma(hex) { const n = parseInt(hex.slice(1), 16); return (((n >> 16) & 255) * 0.2126 + ((n >> 8) & 255) * 0.7152 + (n & 255) * 0.0722) / 255; }
})().catch((e) => { console.error('CRASH', e); process.exit(2); });
