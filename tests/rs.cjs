const __R = require('path').resolve(__dirname, '..');
const { chromium, serve, t, eq, ok, newApp, sites, summary, makeSite } = require('./h.cjs');
const S = require('fs').mkdtempSync(require('path').join(require('os').tmpdir(), 'dini-rs-'));
// makes a 4000x3000 JPEG in the browser (noisy = hard to compress, photo = smooth with some texture)
async function mkjpg(b, file, noisy) {
  const p = await b.newPage();
  const b64 = await p.evaluate(({ noisy }) => {
    const c = document.createElement('canvas'); c.width = 4000; c.height = 3000; const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 4000, 3000); g.addColorStop(0, '#2a6'); g.addColorStop(1, '#a42'); x.fillStyle = g; x.fillRect(0, 0, 4000, 3000);
    const n = noisy ? 60000 : 4000; for (let i = 0; i < n; i++) { x.fillStyle = 'hsl(' + (i * 37 % 360) + ',70%,' + (20 + i % 60) + '%)'; x.fillRect((i * 7919) % 4000, (i * 104729) % 3000, noisy ? 40 : 200, noisy ? 40 : 120); }
    const d = x.getImageData(0, 0, 4000, 3000); if (noisy) for (let i = 0; i < d.data.length; i++) if (i % 4 != 3) d.data[i] = (d.data[i] + Math.random() * 120) & 255; x.putImageData(d, 0, 0);
    return c.toDataURL('image/jpeg', 0.95).split(',')[1];
  }, { noisy });
  require('fs').writeFileSync(file, Buffer.from(b64, 'base64')); await p.close();
}
(async () => {
  const srv = await serve((process.env.DIST || __R + '/dist'), 4291); const b = await chromium.launch();
  const { pg, errs } = await newApp(b, 4291);
  await mkjpg(b, S + '/noisy.jpg', true); await mkjpg(b, S + '/photo.jpg', false);
  console.log('fixture sizes KB', Math.round(require('fs').statSync(S + '/noisy.jpg').size / 1024), Math.round(require('fs').statSync(S + '/photo.jpg').size / 1024));
  await makeSite(pg, 'Resize Test'); await pg.waitForTimeout(800);
  const cur = async () => (await sites(pg))[0];
  const dims = (u) => pg.evaluate((u) => new Promise((r) => { const i = new Image(); i.onload = () => r([i.naturalWidth, i.naturalHeight]); i.src = u; }), u);
  const kb = (u) => Math.round((u.length - u.indexOf(',') - 1) * 3 / 4 / 1024);
  const pick = async (type) => {
    const row = pg.locator('.srow', { hasText: new RegExp(type, 'i') }).first(); await row.click(); await pg.waitForSelector('.insp');
  };
  await t('hero picture: 4000x3000 photo becomes <=1800 wide and <=500 KB, WebP', async () => {
    const ty = (await cur()).pages[0].sections.map((x) => x.type); await pg.locator('.srow').nth(ty.indexOf('hero')).click(); await pg.waitForSelector('.insp');
    await pg.locator('.insp .fld:has(> span:text-is("Image")) .imgpick input[type=file]').first().setInputFiles(S + '/noisy.jpg');
    await pg.waitForFunction(() => document.querySelector('.thumb')?.style.backgroundImage.includes('data:image'), null, { timeout: 20000 });
    await pg.waitForTimeout(1400);
    const s = await cur(); const sec = s.pages[0].sections.find((x) => x.type === 'hero'); const img = sec.props.image;
    ok(img.startsWith('data:image/webp'), 'webp'); const d = await dims(img); console.log('hero', d, kb(img) + ' KB');
    ok(d[0] <= 1800 && d[0] >= 640, 'width ' + d); ok(kb(img) <= 500, 'size ' + kb(img));
  });
  await t('tile/card picture (not hero): <=1200 wide and <=300 KB', async () => {
    const s0 = await cur(); const types = s0.pages[0].sections.map((x) => x.type); console.log(types.join(','));
    const want = ['about', 'split', 'story'].find((x) => types.includes(x)); ok(want, 'a section with a normal image field: ' + types);
    const idx = types.indexOf(want);
    await pg.locator('.srow').nth(idx).click(); await pg.waitForSelector('.insp');
    await pg.locator('.insp .fld:has(> span:text-is("Image")) .imgpick input[type=file]').first().setInputFiles(S + '/photo.jpg');
    await pg.waitForTimeout(3500);
    const s = await cur(); const img = s.pages[0].sections[idx].props.image; ok(img && img.startsWith('data:image/webp'), 'webp');
    const d = await dims(img); console.log('tile', d, kb(img) + ' KB');
    ok(d[0] <= 1200 && d[0] >= 640, 'width ' + d); ok(kb(img) <= 300, 'size ' + kb(img));
  });
  await t('small picture is not enlarged and a tiny one stays tiny', async () => {
    const { execSync } = require('child_process');
    execSync(`python3 -c "from PIL import Image; Image.new('RGB',(500,300),(200,30,30)).save('${S}/small.png')"`);
    const s0 = await cur(); const types = s0.pages[0].sections.map((x) => x.type); const idx = types.indexOf(['about', 'split', 'story'].find((x) => types.includes(x)));
    await pg.locator('.srow').nth(idx).click(); await pg.waitForSelector('.insp');
    await pg.locator('.insp .fld:has(> span:text-is("Image")) .imgpick input[type=file]').first().setInputFiles(S + '/small.png');
    await pg.waitForTimeout(2500);
    const img = (await cur()).pages[0].sections[idx].props.image; const d = await dims(img); eq(d[0], 500); ok(kb(img) < 30, 'tiny ' + kb(img));
  });
  await t('menu bar: no blur on phones, blur kept on desktop (exported page)', async () => {
    const css = await pg.evaluate(async () => { const m = await import('/assets/' + [...document.scripts].map((x) => x.src.split('/').pop()).find((x) => x.startsWith('index-'))); return ''; }).catch(() => '');
    const fs = require('fs'); const dist = (__R + '/dist/assets/'); const js = fs.readdirSync(dist).find((f) => /^index-.*\.js$/.test(f)); const src = fs.readFileSync(dist + js, 'utf8');
    ok(/@media \(max-width:760px\)\{\.nav\{-webkit-backdrop-filter:none;backdrop-filter:none/.test(src), 'rule is in the built css');
    const ctx = await b.newContext({ viewport: { width: 390, height: 800 } }); const p2 = await ctx.newPage();
    const sty = src.match(/\.nav\{position:sticky[^`]*?\.nav-in\{/)[0];
    await p2.setContent('<style>:root{--bg:#fff;--line:#ccc}' + sty + '</style><header class="nav"><div class="nav-in">x</div></header>');
    eq(await p2.locator('.nav').evaluate((e) => getComputedStyle(e).backdropFilter), 'none');
    await p2.setViewportSize({ width: 1200, height: 800 });
    ok((await p2.locator('.nav').evaluate((e) => getComputedStyle(e).backdropFilter)).includes('blur'), 'desktop blur');
    await ctx.close();
  });
  console.log('errs', errs.slice(0, 3));
  await b.close(); srv.close(); process.exit(summary() ? 1 : 0);
})();
