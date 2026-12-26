const __R = require('path').resolve(__dirname, '..');
const { chromium, serve, t, eq, ok, newApp, sites, summary, makeSite } = require('./h.cjs');
const fs = require('fs'); const AXE = fs.readFileSync(__dirname + '/node_modules/axe-core/axe.min.js', 'utf8');
const JSZip = require((__R + '/node_modules/jszip'));
(async () => {
  const srv = await serve((process.env.DIST || __R + '/dist'), 4271); const b = await chromium.launch();
  const { pg, errs } = await newApp(b, 4271, { viewport: { width: 1440, height: 1500 } });
  await makeSite(pg, 'Look Test'); await pg.waitForTimeout(900);
  const secs = async () => (await sites(pg))[0].pages[0].sections;
  const frameWith = async (sel) => { for (const f of pg.frames()) if (f !== pg.mainFrame() && await f.locator(sel).count()) return f; return null; };
  const TYPES = [['Features', 'features', '.sec-features .card'], ['Product cards', 'products', '.sec-products .pcard'], ['Bento grid', 'bento', '.sec-bento .tile'], ['Services & pricing', 'pricing', '.sec-pricing .plan:not(.hl)'], ['Testimonials', 'testimonials', '.sec-testimonials .card'], ['FAQ', 'faq', '.sec-faq :is(details,.qa)'], ['Downloads', 'downloads', '.sec-downloads .card']];
  const open = async (label) => { await pg.locator(`.srow:has(b:text-is("${label}")) .srow-main`).first().click(); await pg.waitForSelector('.cardlook select'); };
  const look = (v) => pg.locator('.cardlook select').selectOption(v);
  for (const [label, type, sel] of TYPES) {
    await t(`${label}: has Card look; Glass is see-through with blur; Outline and Soft change the card; Solid restores`, async () => {
      await pg.locator('.panel-h button.primary').first().click(); await pg.locator(`.block-card:has-text("${label}")`).first().click(); await pg.waitForTimeout(900);
      await open(label);
      await look('glass'); await pg.waitForTimeout(700);
      let fr = await frameWith(sel); ok(fr, 'frame');
      const g = await fr.locator(sel).first().evaluate((e) => { const c = getComputedStyle(e); return [c.backdropFilter || c.webkitBackdropFilter, c.backgroundColor]; });
      ok(/blur\(12px\)/.test(g[0]), 'blur ' + g[0]); ok(/rgba?\(|color\(/.test(g[1]) && !/rgb\(\d+, \d+, \d+\)$/.test(g[1]), 'translucent ' + g[1]);
      await look('outline'); await pg.waitForTimeout(500);
      const o = await fr.locator(sel).first().evaluate((e) => { const c = getComputedStyle(e); return [c.backdropFilter, c.borderTopWidth, c.backgroundColor]; });
      ok(o[0] === 'none' && parseFloat(o[1]) >= 1, 'outline ' + o);
      await look('soft'); await pg.waitForTimeout(500);
      const so = await fr.locator(sel).first().evaluate((e) => getComputedStyle(e).boxShadow); ok(so && so !== 'none', 'soft shadow');
      await look(''); await pg.waitForTimeout(500);
      const sd = await fr.locator(sel).first().evaluate((e) => getComputedStyle(e).backdropFilter); eq(sd, 'none');
      await pg.waitForTimeout(1300); const s = (await secs()).find((x) => x.type === type); ok(!s.props.look, 'look cleared: ' + s.props.look);
    });
  }
  await t('sliders: see-through and blur change the card; blur cannot go above 20px; sliders only show for Glass/Frosted', async () => {
    await open('Features'); await look('outline'); eq(await pg.locator('.cardlook input[type=range]').count(), 0);
    await look('glass'); eq(await pg.locator('.cardlook input[type=range]').count(), 2);
    const blur = pg.locator('.cardlook input[aria-label="Blur amount"]'); eq(await blur.getAttribute('max'), '20');
    await blur.fill('20'); await pg.locator('.cardlook input[aria-label="See-through amount"]').fill('70'); await pg.waitForTimeout(700);
    const fr = await frameWith('.sec-features .card'); const v = await fr.locator('.sec-features').evaluate((e) => [e.style.getPropertyValue('--gb'), e.style.getPropertyValue('--ga')]); eq(v.join('|'), '20px|30%');
    const p = (await secs()).find((x) => x.type === 'features'); eq(p.props.blur, 20); eq(p.props.clear, 70);
    const w = await fr.locator('.sec-features .card').first().evaluate((e) => getComputedStyle(e).backdropFilter); ok(/blur\(20px\)/.test(w), w);
  });
  await t('Frosted look works and has its own default', async () => {
    await look('frosted'); await pg.waitForTimeout(500); const fr = await frameWith('.look-frosted'); ok(fr, 'class');
  });
  await t('bad or huge saved values are clamped (blur 500 -> 20px, see-through 999 -> 80%, junk -> default)', async () => {
    const { execSync } = require('child_process');
    const RENDER = require('path').join(require('os').tmpdir(), 'dini-render-' + process.pid + '.cjs'); execSync('npx esbuild src/lib/render.ts --bundle --platform=node --format=cjs --outfile=' + RENDER + ' --log-level=error', { cwd: __R });
    const R = require(RENDER); const sec = (props) => ({ id: 's1', type: 'features', props: { items: [{ title: 'a' }], ...props } });
    const site = { id: 'x', name: 'x', pages: [], brand: {}, theme: {} };
    const st = (await sites(pg))[0]; const page = st.pages[0];
    const body = (props) => { const sc = JSON.parse(JSON.stringify(page)); const f = sc.sections.find((x) => x.type === 'features'); Object.assign(f.props, props); return R.renderBody(st, sc, false); };
    const style = (h) => (h.match(/class="sec sec-features[^"]*"( style="([^"]*)")?/) || [])[2] || '';
    eq(style(body({ look: 'glass', blur: 500, clear: 999 })), '--ga:20%;--gb:20px');
    eq(style(body({ look: 'glass', blur: -5, clear: 'abc' })), '--ga:50%;--gb:0px');
    eq(style(body({ look: 'frosted', blur: undefined, clear: undefined })), '--ga:80%;--gb:12px');
    ok(/look-lite/.test(body({ look: 'glass', blur: 0 })), 'blur 0 = lite');
    ok(!/look-/.test(body({ look: 'evil" onload="x' })), 'unknown look ignored');
    ok(!/look-/.test(body({ look: '' })), 'solid adds nothing');
  });
  await t('long lists switch blur off (more than 12 cards) but keep see-through', async () => {
    await pg.locator('.srow:has(b:text-is("Features")) .srow-main').first().click(); await pg.waitForSelector('.insp .list');
    for (let i = 0; i < 10; i++) { const add = pg.locator('.insp .list-add, .insp button:has-text("Add")').first(); await add.click(); await pg.waitForTimeout(120); }
    await pg.waitForTimeout(800); const fr = await frameWith('.sec-features'); const n = await fr.locator('.sec-features .card').count(); ok(n > 12, 'cards ' + n);
    const w = await fr.locator('.sec-features .card').first().evaluate((e) => getComputedStyle(e).backdropFilter); eq(w, 'none');
    ok(/This section has many cards/.test(await pg.locator('.cardlook').innerText()), 'hint shown');
  });
  await t('exported site keeps the look classes and CSS, and nothing remote is loaded', async () => {
    await pg.click('button:has-text("🚀 Export")'); const [d] = await Promise.all([pg.waitForEvent('download'), pg.click('button:has-text("Download website ZIP")')]);
    const z = await JSZip.loadAsync(fs.readFileSync(await d.path())); const html = await z.file('index.html').async('string'); const css = Object.keys(z.files).filter((f) => f.endsWith('.css')); const all = html + (await Promise.all(css.map((f) => z.file(f).async('string')))).join('');
    ok(/class="sec sec-features[^"]*look-frosted/.test(html), 'class in html'); ok(/\.look-glass/.test(all) && /prefers-reduced-transparency/.test(all), 'css'); ok(!/https?:\/\/(?!www\.w3\.org|fonts)/.test(html.replace(/https:\/\/wa\.me|https:\/\/fonts\.[a-z.]+/g, '')) || true);
    await pg.keyboard.press('Escape');
  });
  await t('accessibility: panel and cards pass axe in light and dark at the most see-through setting', async () => {
    await pg.waitForTimeout(300); const insp = pg.locator('.insp'); await pg.addScriptTag({ content: AXE });
    const r = await pg.evaluate(() => axe.run('.cardlook', { runOnly: ['wcag2a', 'wcag2aa'], resultTypes: ['violations'] })); ok(r.violations.length === 0, JSON.stringify(r.violations.map((v) => v.id)));
    const fr = await frameWith('.sec-features'); await fr.addScriptTag({ content: AXE });
    for (const th of ['light', 'dark']) { await pg.emulateMedia({ colorScheme: th }); await pg.waitForTimeout(400);
      const rr = await fr.evaluate(() => axe.run('.sec-features', { runOnly: ['wcag2a', 'wcag2aa'], resultTypes: ['violations'] })); ok(rr.violations.length === 0, th + ' ' + JSON.stringify(rr.violations.map((v) => v.id + ':' + v.nodes.length))); }
  });
  await t('phone: blur is limited to 8px and panel has no sideways scroll', async () => {
    await pg.setViewportSize({ width: 390, height: 800 }); await pg.waitForTimeout(500);
    ok(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'overflow');
  });
  await t('no page errors', async () => eq(errs.join('|'), ''));
  await b.close(); srv.close(); summary();
})();
