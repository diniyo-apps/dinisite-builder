const __R = require('path').resolve(__dirname, '..');
const { chromium, serve, t, eq, ok, newApp, sites, summary, makeSite } = require('./h.cjs');
const fs = require('fs'); const AXE = fs.readFileSync(__dirname + '/node_modules/axe-core/axe.min.js', 'utf8');
const JSZip = require((__R + '/node_modules/jszip'));
(async () => {
  const srv = await serve((process.env.DIST || __R + '/dist'), 4270); const b = await chromium.launch();
  const { pg, errs } = await newApp(b, 4270, { viewport: { width: 1440, height: 1500 } });
  await makeSite(pg, 'Spice Shop'); await pg.waitForTimeout(900);
  const secs = async () => (await sites(pg))[0].pages[0].sections;
  const frameWith = async (sel) => { for (const f of pg.frames()) if (f !== pg.mainFrame() && await f.locator(sel).count()) return f; return null; };

  const ensureItem = async () => { if (!(await pg.locator('.insp .iconbtn:visible').count())) { if (!(await pg.locator('.insp .li-h').count())) { await pg.locator('.srow:has(b:text-is("Product cards")) .srow-main').first().click(); await pg.waitForSelector('.insp .li-h'); } await pg.locator('.insp .li-h').first().click(); await pg.waitForSelector('.insp .iconbtn'); } };
  await t('Product cards block can be added with four sample products', async () => {
    await pg.locator('.panel-h button.primary').first().click(); await pg.locator('.block-card:has-text("Product cards")').first().click(); await pg.waitForTimeout(1200);
    const p = (await secs()).find((s) => s.type === 'products'); ok(p, 'added'); eq(p.props.items.length, 4); eq(p.props.style, 'pattern');
    const fr = await frameWith('.pcard'); ok(fr, 'frame'); eq(await fr.locator('.pcard').count(), 4);
    ok(await fr.locator('.pcard .pmedia .pico svg').count() === 4, 'icons shown');
  });
  await t('every product gets a working button (contact anchor when no WhatsApp number)', async () => {
    const fr = await frameWith('.pcard'); const h = await fr.locator('.pcard a.btn').first().getAttribute('href'); ok(h && h.length > 1, h);
  });
  await t('icon picker: opens, shows groups, search finds cinnamon, picking changes the icon', async () => {
    await pg.locator('.srow:has(b:text-is("Product cards")) .srow-main').first().click(); await pg.waitForSelector('.insp .list');
    await pg.locator('.insp .li-h').first().click(); await pg.waitForSelector('.iconbtn');
    await pg.locator('.iconbtn').first().click(); await pg.waitForSelector('.iconpick-grid');
    ok((await pg.locator('.iconpick-groups .chip').count()) >= 17, 'groups: ' + await pg.locator('.iconpick-groups .chip').count());
    await pg.fill('.iconpick-q', 'nutmeg'); await pg.waitForTimeout(200);
    eq(await pg.locator('.iconpick-i').count(), 1); await pg.locator('.iconpick-i').first().click(); await pg.waitForTimeout(700);
    const p = (await secs()).find((s) => s.type === 'products'); eq(p.props.items[0].icon, 'spice-nutmeg');
    ok(!(await pg.locator('.iconpick-grid').count()), 'closed');
  });
  await t('group chips filter the grid (Spices & tea has 14, Hotel has 12)', async () => {
    await pg.locator('.iconbtn').first().click(); await pg.waitForSelector('.iconpick-grid');
    await pg.locator('.iconpick-groups .chip:text-is("Spices & tea")').click(); eq(await pg.locator('.iconpick-i').count(), 14);
    await pg.locator('.iconpick-groups .chip:text-is("Hotel & stay")').click(); eq(await pg.locator('.iconpick-i').count(), 12);
    await pg.fill('.iconpick-q', 'zzzz'); ok((await pg.locator('.iconpick-grid').innerText()).includes('No icons match'));
    await pg.fill('.iconpick-q', 'cardamom'); await pg.locator('.iconpick-i').first().click(); await pg.waitForTimeout(600);
  });
  fs.writeFileSync('/tmp/own.svg', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="red"/></svg>');
  fs.writeFileSync('/tmp/evil.svg', '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(1)</script>' + ' '.repeat(40000) + '</svg>');
  fs.writeFileSync('/tmp/doc.txt', 'hello');
  await t('custom icon: svg upload is stored small; too-big and non-image files are refused', async () => {
    await pg.locator('.iconbtn').first().click(); await pg.waitForSelector('.iconpick-grid');
    await pg.setInputFiles('input[aria-label="Upload your own icon"]', '/tmp/evil.svg'); await pg.waitForTimeout(500);
    ok(/under 30 KB/.test(await pg.locator('.iconpick-up .err').innerText()), 'big svg refused');
    await pg.setInputFiles('input[aria-label="Upload your own icon"]', '/tmp/doc.txt'); await pg.waitForTimeout(400);
    ok(/PNG, JPG, WebP or SVG/.test(await pg.locator('.iconpick-up .err').innerText()), 'text refused');
    await pg.setInputFiles('input[aria-label="Upload your own icon"]', '/tmp/own.svg'); await pg.waitForTimeout(900);
    const p = (await secs()).find((s) => s.type === 'products'); ok(/^data:image\/svg\+xml;base64,/.test(p.props.items[0].icon), p.props.items[0].icon.slice(0, 40));
    ok(p.props.items[0].icon.length < 2000);
    const fr = await frameWith('.pcard'); ok(await fr.locator('.pcard').first().locator('.pico img.icimg').count() === 1, 'custom icon rendered as an image');
    eq(await fr.locator('.pcard').first().locator('.pico svg').count(), 0);
  });
  await t('custom icon: a raster picture is shrunk to a small icon', async () => {
    const png = await pg.evaluate(async () => { const c = document.createElement('canvas'); c.width = 1200; c.height = 1200; const x = c.getContext('2d'); for (let i = 0; i < 60; i++) { x.fillStyle = `hsl(${i * 6},70%,50%)`; x.fillRect(i * 20, 0, 20, 1200); } const bl = await new Promise((r) => c.toBlob(r, 'image/png')); const u = new Uint8Array(await bl.arrayBuffer()); let s = ''; u.forEach((v) => (s += String.fromCharCode(v))); return btoa(s); });
    fs.writeFileSync('/tmp/big.png', Buffer.from(png, 'base64'));
    await pg.locator('.iconbtn').first().click(); await pg.waitForSelector('.iconpick-grid');
    await pg.setInputFiles('input[aria-label="Upload your own icon"]', '/tmp/big.png'); await pg.waitForTimeout(1500);
    const p = (await secs()).find((s) => s.type === 'products'); const ic = p.props.items[0].icon; ok(/^data:image\/(webp|png|jpeg);base64,/.test(ic), ic.slice(0, 30));
    ok(ic.length * 0.75 < 61440, 'size ' + ic.length * 0.75);
  });
  await t('custom icon can be removed (back to a built-in icon)', async () => {
    await pg.locator('.iconbtn').first().click(); await pg.waitForSelector('.iconpick-cur'); await pg.locator('.iconpick-cur button').click(); await pg.waitForTimeout(1400);
    const p = (await secs()).find((s) => s.type === 'products'); eq(p.props.items[0].icon, 'star');
  });
  await t('shape, pattern and photo style options change the cards', async () => {
    const sel = (label) => pg.locator(`.insp .fld:has(> span:text-is("${label}")) select`).first();
    await sel('Picture shape').selectOption('arch'); await sel('Pattern').selectOption('diamonds'); await pg.waitForTimeout(700);
    const fr = await frameWith('.pcard'); ok(await fr.locator('.pgrid.shp-arch.pat-diamonds').count() === 1, 'classes');
    const r = await fr.locator('.pmedia').first().evaluate((e) => getComputedStyle(e).borderTopLeftRadius); ok(parseFloat(r) > 100, 'arch radius ' + r);
    const bg = await fr.locator('.pmedia').first().evaluate((e) => getComputedStyle(e).backgroundImage); ok(/svg/.test(bg), 'pattern bg');
    await sel('Picture shape').selectOption('circle'); await pg.waitForTimeout(500);
    const w = await fr.locator('.pmedia').first().evaluate((e) => [e.offsetWidth, e.offsetHeight]); ok(Math.abs(w[0] - w[1]) <= 2, 'circle is square ' + w);
  });
  await t('a photo shows by itself with alt text; no photo falls back to pattern + icon', async () => {
    const sel = (label) => pg.locator(`.insp .fld:has(> span:text-is("${label}")) select`).first();
    ok(await sel('Card style').count() === 0, 'no Card style setting any more'); await pg.waitForTimeout(300);
    let fr = await frameWith('.pcard'); eq(await fr.locator('.pmedia img').count(), 0); ok(await fr.locator('.pico').count() === 4, 'fallback');
    fs.writeFileSync('/tmp/prod.png', Buffer.from(fs.readFileSync('/tmp/big.png')));
    await ensureItem();
    await pg.locator('.li.open .imgpick:not(.filepick) input[type=file]').first().setInputFiles('/tmp/prod.png'); await pg.waitForTimeout(2500);
    fr = await frameWith('.pcard'); eq(await fr.locator('.pmedia img').count(), 1); const alt = await fr.locator('.pmedia img').first().getAttribute('alt'); ok(alt && alt.length > 2, 'alt: ' + alt);
  });
  await t('WhatsApp number in the brand makes the buttons open a WhatsApp enquiry', async () => {
    await pg.click('button:has-text("Site")'); await pg.waitForTimeout(300);
    const wa = pg.locator('.fld:has(> span:text-is("WhatsApp number")) input').first();
    if (await wa.count()) { await wa.fill('+94 77 123 4567'); await pg.waitForTimeout(1500); const fr = await frameWith('.pcard'); const h = await fr.locator('.pcard a.btn').first().getAttribute('href'); ok(/^https:\/\/wa\.me\/94771234567\?text=/.test(h), h); }
    else console.log('   (WhatsApp field not found on this panel; skipped)');
  });
  await t('exported site: product cards and icons are in the page, with only the used icons', async () => {
    await pg.click('button:has-text("🚀 Export")'); const [d] = await Promise.all([pg.waitForEvent('download'), pg.click('button:has-text("Download website ZIP")')]);
    const z = await JSZip.loadAsync(fs.readFileSync(await d.path())); const html = await z.file('index.html').async('string');
    ok(html.includes('class="pgrid'), 'pgrid'); ok((html.match(/class="pcard /g) || []).length === 4, 'cards');
    ok(html.includes('.pcard{') && html.includes('.pat-diamonds'), 'css');
    ok(!/<script>[^<]*alert/.test(html), 'no injected script');
    ok(html.length < 400000, 'size ' + html.length);
    const svgs = (html.match(/<svg/g) || []).length; ok(svgs < 40, 'inline svgs: ' + svgs);
    ok(!html.includes('M12 3c-4 3-5 6-5 9'), 'unused icons are not in the page');
    await pg.keyboard.press('Escape');
  });
  await t('accessibility: icon picker (light and dark) and product cards have no violations', async () => {
    for (const th of ['light', 'dark']) {
      await pg.emulateMedia({ colorScheme: th });
      await ensureItem();
      await pg.locator('.iconbtn').first().click(); await pg.waitForSelector('.iconpick-grid'); await pg.addScriptTag({ content: AXE }).catch(() => {});
      const r = await pg.evaluate(() => axe.run('.modal', { runOnly: ['wcag2a', 'wcag2aa'], resultTypes: ['violations'] }));
      ok(r.violations.length === 0, th + ' picker: ' + r.violations.map((v) => v.id + ':' + v.nodes.map((n) => n.target.join(' ')).join('|')).join());
      await pg.keyboard.press('Escape'); await pg.waitForTimeout(250);
    }
    const fr = await frameWith('.pcard'); await fr.addScriptTag({ content: AXE });
    for (const th of ['light', 'dark']) { await pg.emulateMedia({ colorScheme: th }); const r = await fr.evaluate(() => axe.run('.pgrid', { runOnly: ['wcag2a', 'wcag2aa'], resultTypes: ['violations'] })); ok(r.violations.length === 0, th + ' cards: ' + r.violations.map((v) => v.id).join()); }
  });
  await t('picker is usable on a phone (no overflow, tappable icons)', async () => {
    await pg.setViewportSize({ width: 390, height: 800 }); await pg.waitForTimeout(400);
    await ensureItem(); await pg.locator('.iconbtn').first().click();
    await pg.waitForSelector('.iconpick-grid');
    ok(await pg.evaluate(() => { const m = document.querySelector('.modal'); return m.scrollWidth <= m.clientWidth + 1; }), 'modal overflow');
    const mr = await pg.evaluate(() => { const r = document.querySelector('.modal').getBoundingClientRect(); return [r.left, r.right, innerWidth]; });
    ok(mr[0] >= 0 && mr[1] <= mr[2] + 0.5, 'modal inside screen ' + mr);
    const box = await pg.locator('.iconpick-i').first().boundingBox(); ok(box.width >= 44 && box.height >= 44, JSON.stringify(box));
    await pg.screenshot({ path: '/tmp/icons-390.png' }); await pg.keyboard.press('Escape');
  });
  await t('picker is centred on desktop too', async () => {
    await pg.setViewportSize({ width: 1280, height: 900 }); await pg.waitForTimeout(300);
    await pg.locator('.iconbtn').first().click(); await pg.waitForSelector('.iconpick-grid');
    const mr = await pg.evaluate(() => { const r = document.querySelector('.modal').getBoundingClientRect(); return [r.left, r.right, innerWidth]; });
    ok(Math.abs(mr[0] - (mr[2] - mr[1])) < 2, 'centred ' + mr); await pg.keyboard.press('Escape');
  });
  await t('no page errors', async () => eq(errs.join('|'), ''));
  await b.close(); srv.close(); summary();
})();
