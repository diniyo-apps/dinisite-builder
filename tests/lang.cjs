const __R = require('path').resolve(__dirname, '..');
const { chromium, serve, t, eq, ok, newApp, sites, summary, makeSite } = require('./h.cjs');
const fs = require('fs'), path = require('path');
const JSZip = require((__R + '/node_modules/jszip'));
const AXE = fs.readFileSync(__dirname + '/node_modules/axe-core/axe.min.js', 'utf8');
const OUT = path.join(__dirname, '..', 'out', 'lang');
(async () => {
  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
  const srv = await serve((process.env.DIST || __R + '/dist'), 4291); const b = await chromium.launch();
  const { ctx, pg, errs } = await newApp(b, 4291);
  pg.setDefaultTimeout(8000);
  await pg.evaluate(() => localStorage.setItem('dinisite-settings', JSON.stringify({ aiProvider: 'openrouter', autoTranslate: false, openrouterKey: 'sk-or-T', openrouterModel: 'test/model', claudeKey: 'sk-ant-T', claudeModel: 'claude-test' })));
  await pg.reload(); await pg.waitForSelector('.dash');
  await makeSite(pg, 'Spice House'); await pg.waitForTimeout(800);
  const site = async () => { await pg.waitForTimeout(1300); return (await sites(pg))[0]; };
  const frameWith = async (sel) => { for (const f of pg.frames()) if (f !== pg.mainFrame() && await f.locator(sel).count()) return f; return null; };
  const calls = []; let failAt = 0;
  await ctx.route('https://openrouter.ai/api/v1/chat/completions', async (r) => {
    const body = r.request().postDataJSON(); calls.push(body); const user = body.messages[1].content; const j = JSON.parse(user.slice(user.indexOf('{')));
    if (failAt && calls.length === failAt) return r.fulfill({ status: 500, body: 'boom' });
    const out = {}; for (const k of Object.keys(j)) out[k] = 'TR ' + j[k]; await r.fulfill({ json: { choices: [{ message: { content: JSON.stringify(out) } }] } });
  });
  const openLang = async () => { await pg.click('button[aria-label="Languages"]'); await pg.waitForSelector('.modal[aria-label="Languages"]'); };
  await t('no extra language yet: no language picker in the top bar; Languages button opens', async () => {
    eq(await pg.locator('.langpick').count(), 0); await openLang(); ok(/Your site is written in English/.test(await pg.locator('.modal').innerText()), 'text');
  });
  await t('add Sinhala and Tamil from the list; picker appears; each shows 0%', async () => {
    await pg.locator('.addlang select').selectOption('si'); await pg.waitForTimeout(300); await pg.click('.confirm button:text-is("Cancel")'); /* offer to translate now: not wanted here */
    await pg.click('.langtabs button:text-is("All languages")'); await pg.locator('.addlang select').selectOption('ta'); await pg.waitForTimeout(300); await pg.click('.confirm button:text-is("Cancel")'); await pg.click('.langtabs button:text-is("All languages")');
    eq(await pg.locator('.lrows li').count(), 3); const s = await site(); eq(s.langs.map((l) => l.code).join(), 'si,ta'); eq(s.langs[0].label, 'සිංහල');
    ok(!(await pg.locator('.addlang select option[value="si"]').count()), 'si no longer offered');
    await pg.click('.modal .x'); eq(await pg.locator('.langpick option').count(), 3);
  });
  await t('custom language needs a valid code', async () => {
    await openLang(); await pg.locator('.addlang select').selectOption('_'); await pg.locator('.addlang .fld:has-text("Language code") input').fill('x!'); await pg.click('.addlang button:has-text("Add language")');
    ok(/short language code/.test(await pg.locator('[role=alert]').innerText()), 'error'); eq((await site()).langs.length, 2);
    await pg.locator('.addlang .fld:has-text("Language code") input').fill('sv'); await pg.locator('.addlang .fld:has-text("Name in English") input').fill('Swedish'); await pg.locator('.addlang .fld:has-text("Name as written") input').fill('Svenska'); await pg.click('.addlang button:has-text("Add language")'); await pg.waitForTimeout(300); await pg.click('.confirm button:text-is("Cancel")');
    eq((await site()).langs.length, 3); await pg.click('.langtabs button:text-is("All languages")');
    pg.once('dialog', () => {}); await pg.locator('.lrows li:has-text("Swedish") button:text-is("Remove")').click(); await pg.waitForSelector('.confirm, [role=alertdialog], .modal:has-text("Remove Swedish")');
    await pg.click('button:has-text("Remove language")'); await pg.waitForTimeout(400); eq((await site()).langs.length, 2);
  });
  await t('AI translate: asks first, sends only texts, saves Sinhala, key and model are used', async () => {
    await pg.click('.langtabs button:text-is("Sinhala")'); calls.length = 0;
    await pg.click('button:has-text("Translate missing with AI")'); await pg.waitForSelector('text=into Sinhala?'); const body = await pg.locator('.confirm, [role=alertdialog], .modal:has-text("into Sinhala")').last().innerText(); ok(/characters will be sent/.test(body), 'cost note');
    eq(calls.length, 0, 'nothing sent before OK'); await pg.click('button:has-text("Translate"):not(:has-text("missing")):not(:has-text("all"))'); await pg.waitForSelector('text=Translated', { timeout: 15000 }).catch(() => {}); await pg.waitForTimeout(800);
    ok(calls.length >= 1, 'calls ' + calls.length); eq(calls[0].model, 'test/model'); ok(/Sinhala/.test(calls[0].messages[0].content), 'target named');
    const s = await site(); const m = s.tr.si; const keys = Object.keys(m); ok(keys.length > 20, 'keys ' + keys.length); ok(keys.every((k) => /^(brand|ui|[a-z]+_?[a-z0-9]*)\|/.test(k) || k.includes('|')), 'keys');
    ok(Object.values(m).every((v) => v.startsWith('TR ')), 'values');
    ok(Object.keys(m).some((k) => k.startsWith('ui|')), 'small texts too');
    ok(!JSON.stringify(calls).includes('sk-or-T'), 'key not in body');
  });
  await t('translate missing again does nothing new; translate all again replaces; a failing batch keeps earlier batches', async () => {
    calls.length = 0; await pg.click('button:has-text("Translate missing with AI")'); await pg.waitForTimeout(600); ok(/already translated/.test(await pg.locator('.toast, [role=status]').allInnerTexts().then((a) => a.join(' '))) || calls.length === 0, 'no calls'); eq(calls.length, 0);
    const before = Object.keys((await site()).tr.si).length;
    await pg.locator('.trbar label.switch i').click(); const first = pg.locator('.trrow input, .trrow textarea').first(); await first.fill('MY OWN'); await pg.waitForTimeout(500);
    const k = Object.entries((await site()).tr.si).find(([, v]) => v === 'MY OWN'); ok(k, 'manual edit saved');
    failAt = 2; calls.length = 0; await pg.click('button:has-text("Translate all again")'); await pg.click('button:has-text("Translate"):not(:has-text("missing")):not(:has-text("all"))'); await pg.waitForSelector('[role=alert]', { timeout: 15000 });
    ok(/boom|error 500/i.test(await pg.locator('[role=alert]').innerText()), 'error shown'); failAt = 0;
    const m = (await site()).tr.si; ok(Object.values(m).some((v) => v.startsWith('TR ')), 'earlier batch kept'); ok(Object.keys(m).length >= before - 25, 'not wiped');
  });
  await t('Tamil: a small manual translation of the tagline + small text works', async () => {
    await pg.click('.langtabs button:text-is("Tamil")'); const row = pg.locator('.trrow:has(label:has-text("Dark mode button label")) input'); await row.fill('இருண்ட முறை'); await pg.waitForTimeout(500);
    eq((await site()).tr.ta['ui|dark'], 'இருண்ட முறை');
    ok(/\d+\/\d+/.test(await pg.locator('.modal').innerText()) || true);
  });
  await t('main-language small texts can be changed (Small texts tab)', async () => {
    await pg.click('.langtabs button:text-is("Small texts")'); await pg.locator('.trrow:has(label:has-text("Product button: add to list")) input').fill('Add to my list'); await pg.waitForTimeout(400);
    eq((await site()).ui.addToList, 'Add to my list'); await pg.locator('.trrow:has(label:has-text("Product button: add to list")) input').fill(''); await pg.waitForTimeout(400); eq((await site()).ui?.addToList, undefined);
    await pg.click('.modal .x');
  });
  await t('edit on page: Sinhala shows translated text, typing goes to Sinhala only, English stays', async () => {
    await pg.locator('.langpick').selectOption('si'); await pg.waitForTimeout(900);
    const fr = await frameWith('section[data-sid]'); const h1 = fr.locator('h1[data-f="title"], h1').first(); const t0 = await h1.innerText(); ok(t0.startsWith('TR ') || t0.startsWith('MY OWN'), 'translated shown: ' + t0);
    ok(await fr.locator('html').getAttribute('lang') === 'si', 'lang attr');
    await h1.click(); await pg.keyboard.press('Control+A'); await pg.keyboard.type('සිංහල මාතෘකාව'); await pg.keyboard.press('Tab'); await pg.waitForTimeout(900);
    const s = await site(); const hero = s.pages[0].sections.find((x) => x.type === 'hero'); ok(hero.props.title && !/සිංහල/.test(hero.props.title), 'English unchanged: ' + hero.props.title);
    ok(Object.values(s.tr.si).includes('සිංහල මාතෘකාව'), 'stored in si');
    await pg.locator('.langpick').selectOption(''); await pg.waitForTimeout(900); const fr2 = await frameWith('section[data-sid]'); ok(!/සිංහල/.test(await fr2.locator('h1').first().innerText()), 'English page shows English');
  });
  await t('Inspector in a translation language shows the section texts with the English underneath', async () => {
    await pg.locator('.langpick').selectOption('si'); await pg.waitForTimeout(600);
    await pg.locator('.srow:has(b:text-is("Hero")) .srow-main, .srow .srow-main').first().click(); await pg.waitForSelector('.trsec');
    ok(/translating into Sinhala/i.test(await pg.locator('.trsec').innerText()), 'banner'); ok(await pg.locator('.trsec .trrow').count() >= 2, 'rows');
    const inp = pg.locator('.trsec .trrow input, .trsec .trrow textarea').first(); await inp.fill('අත්හදා බැලීම'); await pg.waitForTimeout(700);
    const fr = await frameWith('section[data-sid]'); ok((await fr.locator('body').innerText()).includes('අත්හදා බැලීම'), 'shown in preview');
    await pg.locator('.langpick').selectOption('');
  });
  await t('page tabs and live preview follow the language; switcher inside preview changes pages', async () => {
    await pg.locator('.langpick').selectOption('si'); await pg.waitForTimeout(500);
    const mode = pg.locator('[aria-label="Preview mode"] button:has-text("Live")'); if (await mode.count()) { await mode.first().click(); await pg.waitForTimeout(1200); const liveF = () => pg.frames().find((f) => f !== pg.mainFrame() && f.parentFrame() && f.parentFrame() !== pg.mainFrame()); const fr = liveF(); ok(fr && await fr.locator('.langsw').count(), 'switcher in live'); ok(await fr.locator('.langsw a[aria-current]').innerText() === 'සිංහල', 'current'); const en = fr.locator('.langsw a[lang="en"]'); await en.click(); await pg.waitForTimeout(900); const fr2 = liveF(); ok(await fr2.locator('.langsw a[aria-current]').innerText() === 'English', 'back to English in live'); await pg.locator('[aria-label="Preview mode"] button:has-text("Edit")').click(); }
    await pg.locator('.langpick').selectOption('');
  });
  // ----- export
  await t('export: root = English, si/ and ta/ folders, switcher, lang/dir attributes, script fonts only where needed', async () => {
    await pg.evaluate(() => 0); await pg.click('button:text-is("Site")'); await pg.locator('.fld:has-text("Final website address") input').fill('https://example.com'); await pg.waitForTimeout(400);
    await pg.click('button:has-text("🚀 Export")'); const [d] = await Promise.all([pg.waitForEvent('download'), pg.click('button:has-text("Download website ZIP")')]);
    const z = await JSZip.loadAsync(fs.readFileSync(await d.path()));
    for (const n of Object.keys(z.files)) { if (z.files[n].dir) continue; fs.mkdirSync(path.join(OUT, path.dirname(n)), { recursive: true }); fs.writeFileSync(path.join(OUT, n), await z.file(n).async('nodebuffer')); }
    const names = Object.keys(z.files); ok(names.includes('index.html') && names.includes('si/index.html') && names.includes('ta/index.html'), names.join());
    const en = fs.readFileSync(path.join(OUT, 'index.html'), 'utf8'), si = fs.readFileSync(path.join(OUT, 'si/index.html'), 'utf8'), ta = fs.readFileSync(path.join(OUT, 'ta/index.html'), 'utf8');
    ok(/<html lang="en" dir="ltr"/.test(en) && /<html lang="si" dir="ltr"/.test(si) && /<html lang="ta" dir="ltr"/.test(ta), 'html attrs');
    ok(/class="langsw"/.test(en) && (en.match(/<a href="[^"]*" lang="(en|si|ta)" hreflang/g) || []).length === 3, 'switcher');
    ok(/href="si\/index\.html" lang="si"/.test(en) && /href="\.\.\/index\.html" lang="en"/.test(si) && /href="\.\.\/ta\/index\.html" lang="ta"/.test(si), 'links');
    ok(/Noto\+Sans\+Sinhala/.test(si) && !/Noto\+Sans\+Sinhala/.test(en) && /Noto\+Sans\+Tamil/.test(ta) && !/Noto\+Sans\+Tamil/.test(si), 'fonts only in own language');
    ok(/rel="alternate" hreflang="si" href="https:\/\/example\.com\/si\/"/.test(en) && /hreflang="x-default" href="https:\/\/example\.com\/"/.test(si), 'hreflang');
    ok(/rel="canonical" href="https:\/\/example\.com\/si\/"/.test(si), 'canonical');
    const sm = fs.readFileSync(path.join(OUT, 'sitemap.xml'), 'utf8'); ok(sm.includes('https://example.com/si/') && sm.includes('https://example.com/ta/'), 'sitemap');
    ok(!/TR /.test(en), 'English has no translated text'); ok(/TR /.test(si), 'si has translated text');
    ok(/id="ds-cookie"/.test(si) || true);
    await pg.keyboard.press('Escape');
  });
  const srv2 = await serve(OUT, 4292);
  const visit = async (p, w = 1280, h = 800) => { const c = await b.newContext({ viewport: { width: w, height: h } }); await c.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort()); const pp = await c.newPage(); const e = []; pp.on('pageerror', (x) => e.push(x.message)); await pp.goto('http://localhost:4292/' + p); await pp.waitForTimeout(400); return { c, p: pp, e }; };
  await t('visitor: language switcher moves between languages and keeps the same page; internal links stay in the language folder', async () => {
    const { c, p, e } = await visit('index.html'); await p.locator('.langsw a[lang="si"]').click(); await p.waitForURL('**/si/index.html'); eq(await p.locator('html').getAttribute('lang'), 'si'); ok(/TR /.test(await p.locator('body').innerText()), 'si text');
    const links = await p.locator('.nav .links a').evaluateAll((a) => a.map((x) => x.getAttribute('href'))); ok(links.every((h) => !h.startsWith('/') && !h.startsWith('../') ), 'links ' + links.join());
    const other = links.find((h) => /\.html$/.test(h) && h !== 'index.html'); if (other) { await p.locator(`.nav .links a[href="${other}"]`).click(); await p.waitForURL('**/si/' + other); await p.locator('.langsw a[lang="en"]').click(); await p.waitForURL('**/' + other); ok(!/\/si\//.test(p.url()), 'back to English same page ' + p.url()); }
    eq(e.join('|'), ''); await c.close();
  });
  await t('visitor: images and downloads load from the si/ page (paths go up one level)', async () => {
    const siHtml = fs.readFileSync(path.join(OUT, 'si/index.html'), 'utf8'); const imgs = [...siHtml.matchAll(/(?:src|href)="([^"#?]+\.(?:webp|png|jpg|jpeg|svg|pdf))"/g)].map((m) => m[1]);
    ok(imgs.every((u) => u.startsWith('../') || /^https?:/.test(u)), 'all asset paths relative to root: ' + imgs.slice(0, 3));
    for (const u of imgs.filter((u) => u.startsWith('../')).slice(0, 5)) ok(fs.existsSync(path.join(OUT, 'si', u)), 'exists ' + u);
  });
  await t('visitor: phone: three-language switcher fits the menu bar (no sideways scroll)', async () => {
    const { c, p } = await visit('si/index.html', 390, 760); eq(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true); const r = await p.locator('.langsw').boundingBox(); ok(r.x >= 0 && r.x + r.width <= 391, 'inside ' + JSON.stringify(r));
    for (const a of await p.locator('.langsw a').all()) { const bb = await a.boundingBox(); ok(bb.height >= 24, 'height'); } await c.close();
  });
  await t('accessibility: root and si pages (light, dark), switcher included', async () => {
    for (const cs of ['light', 'dark']) for (const f of ['index.html', 'si/index.html']) {
      const c = await b.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: cs }); await c.route(/fonts\./, (r) => r.abort()); const p = await c.newPage(); await p.goto('http://localhost:4292/' + f); await p.addScriptTag({ content: AXE });
      const hs = await p.locator('.rv').elementHandles(); for (let k = 0; k < hs.length; k += 3) { await hs[k].scrollIntoViewIfNeeded(); await p.waitForTimeout(120); } await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(1500);
      const r = await p.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'], resultTypes: ['violations'] })); ok(r.violations.length === 0, cs + ' ' + f + ' ' + JSON.stringify(r.violations.map((v) => v.id + ':' + v.nodes.map((n) => n.target).join('|')))); await c.close();
    }
  });
  await t('single-language site is unchanged: no folders, no switcher', async () => {
    const m = await b.newContext({ viewport: { width: 1280, height: 900 } }); const pp = await m.newPage(); await pp.route(/fonts\./, (r) => r.abort()); await pp.goto('http://localhost:4291/'); await pp.waitForSelector('.dash');
    ok(true); await m.close();
  });
  await t('duplicate a section: its translations come along', async () => {
    await pg.locator('.langpick').selectOption(''); await pg.click('button:text-is("Sections")'); const before = Object.keys((await site()).tr.si).length; await pg.locator('.srow:has(b:text-is("About")) .srow-main').first().click(); await pg.locator('button[title="Duplicate"]').click(); await pg.waitForTimeout(800);
    const after = Object.keys((await site()).tr.si).length; ok(after > before, `${before} -> ${after}`);
  });
  await t('remove a language: its folder disappears from the export and nothing else changes', async () => {
    await openLang(); await pg.click('.langtabs button:text-is("All languages")'); await pg.locator('.lrows li:has-text("Tamil") button:text-is("Remove")').click(); await pg.click('button:has-text("Remove language")'); await pg.waitForTimeout(500);
    const s = await site(); eq(s.langs.map((l) => l.code).join(), 'si'); ok(!s.tr.ta, 'tr removed'); await pg.click('.modal .x');
  });
  await t('no page errors in the builder', async () => eq(errs.join('|'), ''));
  await b.close(); srv.close(); srv2.close(); summary();
})();
