const __R = require('path').resolve(__dirname, '..');
// Toggling any switch must never scroll the editor frame (tab strip must stay, nothing cut off).
const { chromium, serve, t, eq, ok, newApp, summary, makeSite } = require('./h.cjs');
(async () => {
  const srv = await serve((process.env.DIST || __R + '/dist'), 4345); const b = await chromium.launch();
  for (const [name, w, h, touch] of [['phone 390', 390, 780, true], ['phone 360', 360, 640, true], ['tablet 768', 768, 900, true], ['desktop 1200 mouse', 1200, 800, false]]) {
    const { ctx, pg } = await newApp(b, 4345, { viewport: { width: w, height: h }, ctx: touch ? { hasTouch: true, isMobile: true } : {} }); pg.setDefaultTimeout(8000);
    await makeSite(pg, 'Spice House'); await pg.waitForTimeout(600);
    if (await pg.locator('button:visible', { hasText: '✏️' }).count()) await pg.locator('button:visible', { hasText: '✏️' }).first().click();
    await pg.click('button:text-is("Site")'); await pg.waitForSelector('text=Floating WhatsApp button');
    const state = () => pg.evaluate(() => { const g = (s) => document.querySelector(s); const tabs = g('.ptabs').getBoundingClientRect(); const bad = []; for (const e of document.querySelectorAll('.ed, .ed-body, .ed-left, .ed-right, body, html, #root')) if (e.scrollTop || e.scrollLeft) bad.push((e.className || e.tagName) + ':' + e.scrollTop + '/' + e.scrollLeft); const sc = g('.ed-left-body').getBoundingClientRect(); const last = [...g('.panel-body').children].pop().getBoundingClientRect(); return { tabsTop: Math.round(tabs.top), tabsVisible: tabs.top >= 0 && tabs.bottom <= innerHeight, bad, scBottom: Math.round(sc.bottom), vh: innerHeight }; });
    const s0 = await state();
    const tog = async (txt) => { const l = pg.locator(`label.switch:has-text("${txt}")`); await l.locator('i').scrollIntoViewIfNeeded(); if (touch) await l.locator('i').tap(); else await l.locator('i').click(); await pg.waitForTimeout(500); };
    await t(`${name}: WhatsApp switch on/off keeps the frame in place`, async () => {
      await tog('WhatsApp button on every page'); let s = await state(); eq(s.bad.join(), '', 'frame scrolled'); ok(s.tabsVisible, 'tab strip scrolled away'); eq(s.tabsTop, s0.tabsTop);
      await tog('WhatsApp button on every page'); s = await state(); eq(s.bad.join(), '', 'frame scrolled (off)'); ok(s.tabsVisible, 'tab strip gone (off)'); eq(s.tabsTop, s0.tabsTop);
    });
    await t(`${name}: cookie switch, and keyboard (Space) on a switch, keep the frame in place`, async () => {
      await tog('cookie notice'); let s = await state(); eq(s.bad.join(), ''); ok(s.tabsVisible);
      const l = pg.locator('label.switch:has-text("WhatsApp button on every page") input'); await l.focus(); await pg.keyboard.press('Space'); await pg.waitForTimeout(300); s = await state(); eq(s.bad.join(), ''); ok(s.tabsVisible); eq(s.tabsTop, s0.tabsTop);
    });
    await t(`${name}: the panel still scrolls to its end and shows the last item`, async () => {
      await pg.evaluate(() => { const sc = document.querySelector('.ed-left-body'); sc.scrollTop = sc.scrollHeight; }); await pg.waitForTimeout(250);
      const r = await pg.evaluate(() => { const sc = document.querySelector('.ed-left-body'); const lastEl = [...document.querySelector('.panel-body').children].pop(); const a = sc.getBoundingClientRect(), z = lastEl.getBoundingClientRect(); return { inView: z.bottom <= a.bottom + 1 && z.top >= a.top, gap: Math.round(a.bottom - z.bottom) }; });
      ok(r.inView, 'last item not in view'); ok(r.gap < 60, 'blank gap under the last item: ' + r.gap);
    });
    await t(`${name}: Languages window (auto-translate switch, language rows) never scrolls the frame`, async () => {
      await pg.click('button[aria-label="Languages"]'); await pg.waitForSelector('.modal[aria-label="Languages"]');
      await pg.locator('.addlang select').first().selectOption('si'); await pg.waitForTimeout(300); const c = pg.locator('.confirm button:text-is("Cancel")'); if (await c.count()) await c.click();
      await pg.click('.langtabs button:text-is("All languages")'); const sw = pg.locator('.modal label.switch.autotr i'); ok(await sw.count() === 1, 'auto-translate switch present');
      for (let k = 0; k < 3; k++) { await sw.scrollIntoViewIfNeeded(); if (touch) await sw.tap(); else await sw.click(); await pg.waitForTimeout(250); const bad = await pg.evaluate(() => [...document.querySelectorAll('*')].filter((e) => /hidden|clip/.test(getComputedStyle(e).overflowY) && !/auto|scroll/.test(getComputedStyle(e).overflowY) && (e.scrollTop > 0 || e.scrollLeft > 0)).map((e) => (e.className || e.tagName) + ':' + e.scrollTop)); eq(bad.join(), ''); }
      await pg.click('.modal .x');
    });
    await ctx.close();
  }
  await b.close(); srv.close(); summary();
})();
