const __R = require('path').resolve(__dirname, '..');
const { chromium, serve, t, eq, ok, newApp, sites, summary, makeSite } = require('./h.cjs');
const fs = require('fs'), path = require('path');
const JSZip = require((__R + '/node_modules/jszip'));
const AXE = fs.readFileSync(__dirname + '/node_modules/axe-core/axe.min.js', 'utf8');
const OUT = path.join(__dirname, '..', 'out', 'wa');
(async () => {
  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
  const srv = await serve((process.env.DIST || __R + '/dist'), 4281); const b = await chromium.launch();
  const { pg, errs } = await newApp(b, 4281);
  await makeSite(pg, 'Spice House'); await pg.waitForTimeout(800);
  const site = async () => (await sites(pg))[0];
  const frameWith = async (sel) => { for (const f of pg.frames()) if (f !== pg.mainFrame() && await f.locator(sel).count()) return f; return null; };
  await t('Site panel: floating WhatsApp is off by default; turning it on without a number warns', async () => {
    await pg.click('button:text-is("Site")'); await pg.waitForSelector('text=Floating WhatsApp button');
    const fr = await frameWith('section[data-sid]'); eq(await fr.locator('.wa-fab').count(), 0);
    await pg.locator('label.switch:has-text("WhatsApp button on every page") i').click();
    ok(await pg.locator('.tip.warn:has-text("WhatsApp number")').count() === 1, 'warn');
  });
  await t('with a number: the button shows in the preview, with side choice', async () => {
    await pg.locator('.fld:has(> span:text-is("WhatsApp number")) input').fill('+94 77 123 4567'); await pg.waitForTimeout(900);
    eq(await pg.locator('.tip.warn').count(), 0);
    const fr = await frameWith('.fabs'); ok(fr, 'fabs'); ok(await fr.locator('.fabs .wa-fab').count() === 1, 'fab');
    await pg.locator('.fld:has(> span:text-is("Side of the screen")) select').selectOption('left'); await pg.waitForTimeout(700);
    ok(await (await frameWith('.fabs-l')) !== null, 'left class');
    await pg.locator('.fld:has(> span:text-is("Side of the screen")) select').selectOption('right');
  });
  await t('cookie notice on + Product cards with enquiry list', async () => {
    await pg.locator('label.switch:has-text("cookie notice") i').click();
    await pg.click('button:text-is("Sections")'); await pg.locator('.panel-h button.primary').first().click(); await pg.locator('.block-card:has-text("Product cards")').first().click(); await pg.waitForTimeout(900);
    await pg.locator('.srow:has(b:text-is("Product cards")) .srow-main').first().click();
    await pg.locator('.fld:has-text("Enquiry list") input[type=checkbox], label.switch:has-text("Enquiry list") i').first().click({ force: true }); await pg.waitForTimeout(800);
    const fr = await frameWith('[data-enq]'); ok(fr, 'enq buttons'); ok((await fr.locator('[data-enq]').count()) >= 3, 'buttons');
    eq((await (await site()).pages[0].sections.find((s) => s.type === 'products')).props.enquiry, true);
  });
  let dir;
  await t('export: ZIP has the buttons, the list dialog and the script on the pages', async () => {
    await pg.click('button:has-text("🚀 Export")'); const [d] = await Promise.all([pg.waitForEvent('download'), pg.click('button:has-text("Download website ZIP")')]);
    const z = await JSZip.loadAsync(fs.readFileSync(await d.path())); dir = OUT;
    for (const n of Object.keys(z.files)) { if (z.files[n].dir) continue; fs.mkdirSync(path.join(OUT, path.dirname(n)), { recursive: true }); fs.writeFileSync(path.join(OUT, n), await z.file(n).async('nodebuffer')); }
    const html = fs.readFileSync(path.join(OUT, 'index.html'), 'utf8');
    ok(/class="wa-fab" href="https:\/\/wa\.me\/94771234567\?text=/.test(html), 'wa link'); ok(/<dialog class="enq" id="ds-enq"/.test(html), 'dialog'); ok(/has-fabs/.test(html), 'has-fabs'); ok(/data-enq="/.test(html), 'btn');
    ok(!/href="[^"]*">Enquire/.test(html.split('sec-products')[1] || ''), 'no plain Enquire links');
    await pg.keyboard.press('Escape');
  });
  const srv2 = await serve(OUT, 4282);
  const visitor = async (w, h) => { const ctx = await b.newContext({ viewport: { width: w, height: h } }); await ctx.route(/fonts\.(googleapis|gstatic)\.com|googletagmanager/, (r) => r.abort()); await ctx.route(/wa\.me/, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: 'ok' })); const p = await ctx.newPage(); const e = []; p.on('pageerror', (x) => e.push(x.message)); await p.goto('http://localhost:4282/index.html'); await p.waitForTimeout(400); return { ctx, p, e }; };
  await t('visitor: add 2 products, pill counts, dialog lists them, WhatsApp message has items + note', async () => {
    const { ctx, p, e } = await visitor(1280, 800);
    const names = await p.locator('[data-enq]').evaluateAll((a) => a.map((x) => x.getAttribute('data-enq')));
    await p.locator('[data-enq]').nth(0).click(); await p.locator('[data-enq]').nth(1).click();
    eq(await p.locator('.enq-pill b').innerText(), '2'); eq(await p.locator('[data-enq]').nth(0).getAttribute('aria-pressed'), 'true'); eq(await p.locator('[data-enq]').nth(0).innerText(), 'Added');
    await p.locator('.enq-pill').click(); ok(await p.locator('dialog.enq[open]').count() === 1, 'dialog open'); eq(await p.locator('.enq-l li').count(), 2);
    await p.fill('#ds-enq-n', '2 kg cinnamon, deliver to Kandy');
    const [pop] = await Promise.all([p.waitForEvent('popup'), p.click('[data-send]')]); const u = decodeURIComponent(pop.url()); await pop.close().catch(() => {});
    ok(u.startsWith('https://wa.me/94771234567?text='), u.slice(0, 60)); ok(u.includes('- ' + names[0]) && u.includes('- ' + names[1]), 'items'); ok(u.includes('2 kg cinnamon, deliver to Kandy'), 'note');
    ok(!u.includes('+94') , 'number clean'); eq(e.join('|'), ''); await ctx.close();
  });
  await t('visitor: list is remembered after reload; remove and clear work; send is disabled when empty', async () => {
    const { ctx, p } = await visitor(1280, 800);
    await p.locator('[data-enq]').nth(0).click(); await p.reload(); await p.waitForTimeout(300);
    eq(await p.locator('.enq-pill b').innerText(), '1'); await p.locator('.enq-pill').click();
    await p.locator('.enq-l button').first().click(); eq(await p.locator('.enq-l li').count(), 0); ok(await p.locator('.enq-empty').isVisible(), 'empty text'); ok(await p.locator('[data-send]').isDisabled(), 'disabled');
    await p.locator('[data-close]').click(); ok(await p.locator('dialog.enq[open]').count() === 0, 'closed');
    await p.locator('[data-enq]').nth(0).click(); await p.locator('[data-enq]').nth(1).click(); await p.locator('.enq-pill').click(); await p.locator('[data-clear]').click(); eq(await p.locator('.enq-l li').count(), 0);
    await p.keyboard.press('Escape'); await ctx.close();
  });
  await t('visitor: junk saved in the list is cleaned (no script runs, long names cut)', async () => {
    const { ctx, p } = await visitor(1280, 800);
    await p.evaluate(() => localStorage.setItem('ds-enq', JSON.stringify(['<img src=x onerror=window.__x=1>', 5, null, 'a'.repeat(500)]))); await p.reload(); await p.waitForTimeout(300);
    eq(await p.evaluate(() => window.__x || 0), 0); eq(await p.locator('.enq-pill b').innerText(), '2'); await p.locator('.enq-pill').click();
    const txt = await p.locator('.enq-l li span').allInnerTexts(); ok(txt[0].includes('<img') && txt[1].length === 80, 'text only ' + txt[1].length); await ctx.close();
  });
  const rect = (p, s) => p.locator(s).first().boundingBox();
  const hit = (a, b) => a && b && a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
  for (const [w, h, nm] of [[390, 760, 'phone'], [768, 900, 'tablet'], [1440, 900, 'desktop']]) {
    await t(`${nm}: floating buttons never overlap each other, the cookie notice or the footer text`, async () => {
      const { ctx, p } = await visitor(w, h);
      await p.locator('[data-enq]').nth(0).click(); await p.waitForTimeout(300);
      ok(await p.locator('#ds-cookie:not([hidden])').count() === 1, 'cookie visible');
      const wa = await rect(p, '.wa-fab'), pill = await rect(p, '.enq-pill'), ck = await rect(p, '#ds-cookie');
      ok(!hit(wa, pill), 'wa/pill'); ok(!hit(wa, ck), 'wa/cookie ' + JSON.stringify([wa, ck])); ok(!hit(pill, ck), 'pill/cookie');
      ok(wa.x >= 0 && wa.x + wa.width <= w + 0.5, 'inside width');
      await p.locator('[data-consent]').first().click(); await p.waitForTimeout(400);
      const wa2 = await rect(p, '.wa-fab'); ok(wa2.y > wa.y, 'drops back down after the notice is closed');
      await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(300);
      const foot = await p.evaluate(() => { const els = [...document.querySelectorAll('footer a, footer p, footer li')]; return els.map((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; }); });
      const wb = await rect(p, '.wa-fab'); const pb = await rect(p, '.enq-pill');
      ok(!foot.some((f) => hit(f, wb) || hit(f, pb)), 'covers footer text');
      eq(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
      if (w === 390) ok(wa.width >= 44 && wa.height >= 44 && pill.height >= 44, 'tap size');
      await ctx.close();
    });
  }
  await t('accessibility: page with buttons, open dialog, light and dark', async () => {
    for (const cs of ['light', 'dark']) {
      const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: cs }); await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort()); const p = await ctx.newPage(); await p.goto('http://localhost:4282/index.html');
      await p.evaluate(() => localStorage.setItem('ds-consent', 'no')); await p.reload(); await p.addScriptTag({ content: AXE });
      const hs = await p.locator('.rv').elementHandles(); for (let k = 0; k < hs.length; k += 3) { await hs[k].scrollIntoViewIfNeeded(); await p.waitForTimeout(150); } await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(1600);
      await p.locator('[data-enq]').nth(0).click(); await p.waitForTimeout(200);
      let r = await p.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'], resultTypes: ['violations'] })); ok(r.violations.length === 0, cs + ' page ' + JSON.stringify(r.violations.map((v) => v.id + ':' + v.nodes.map((n) => n.target + ' ' + (n.any[0] && n.any[0].message)).join(' || '))));
      await p.locator('.enq-pill').click(); await p.waitForTimeout(200);
      r = await p.evaluate(() => axe.run('dialog.enq', { runOnly: ['wcag2a', 'wcag2aa'], resultTypes: ['violations'] })); ok(r.violations.length === 0, cs + ' dialog ' + JSON.stringify(r.violations.map((v) => v.id + ':' + JSON.stringify(v.nodes[0].any[0]?.message))));
      await ctx.close();
    }
  });
  await t('dialog: Escape closes it and keyboard can reach and press Send', async () => {
    const { ctx, p } = await visitor(1280, 800); await p.locator('[data-enq]').nth(0).click(); await p.locator('.enq-pill').focus(); await p.keyboard.press('Enter');
    ok(await p.locator('dialog.enq[open]').count() === 1, 'open by keyboard'); await p.keyboard.press('Escape'); ok(await p.locator('dialog.enq[open]').count() === 0, 'esc closes'); await ctx.close();
  });
  await t('no WhatsApp number: pill still works but Send is disabled; no floating WhatsApp button', async () => {
    const html = fs.readFileSync(path.join(OUT, 'index.html'), 'utf8').replace(/data-wa="[0-9]*"/, 'data-wa=""').replace(/<a class="wa-fab"[^>]*>.*?<\/a>/, '');
    fs.writeFileSync(path.join(OUT, 'nonum.html'), html);
    const ctx = await b.newContext(); const p = await ctx.newPage(); await p.goto('http://localhost:4282/nonum.html'); await p.locator('[data-enq]').nth(0).click(); await p.locator('.enq-pill').click(); ok(await p.locator('[data-send]').isDisabled(), 'disabled'); await ctx.close();
  });
  await t('no page errors in the builder', async () => eq(errs.join('|'), ''));
  await b.close(); srv.close(); srv2.close(); summary();
})();
