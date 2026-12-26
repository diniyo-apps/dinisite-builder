const __R = require('path').resolve(__dirname, '..');
// App-wide sweep: tap every input / switch / select / text box on every screen. No clipped frame may ever get scrolled.
const { chromium, serve, newApp, makeSite } = require('./h.cjs');
const BAD = () => { const out = []; for (const e of document.querySelectorAll('*')) { const cs = getComputedStyle(e); if (/hidden|clip/.test(cs.overflowY) && !/auto|scroll/.test(cs.overflowY) && (e.scrollTop > 0 || e.scrollLeft > 0)) out.push((e.tagName + '.' + (e.className + '').slice(0, 24)) + ' top=' + e.scrollTop + ' left=' + e.scrollLeft); if (/hidden|clip/.test(cs.overflowX) && e.scrollLeft > 0 && !out.some((o) => o.startsWith(e.tagName + '.' + (e.className + '').slice(0, 24)))) out.push(e.tagName + '.' + (e.className + '').slice(0, 24) + ' left=' + e.scrollLeft); } if (document.documentElement.scrollLeft > 0 || document.body.scrollLeft > 0) out.push('page scrolled sideways'); return out; };
let total = 0, issues = [];
(async () => {
  const srv = await serve((process.env.DIST || __R + '/dist'), 4346); const b = await chromium.launch();
  for (const [name, w, h, touch] of [['phone 390', 390, 780, true], ['small phone 360', 360, 640, true], ['desktop 1200', 1200, 800, false]]) {
    const { ctx, pg } = await newApp(b, 4346, { viewport: { width: w, height: h }, ctx: touch ? { hasTouch: true, isMobile: true } : {} }); pg.setDefaultTimeout(6000); await ctx.route('**/api/sync/deploy/**', (r) => { const u = r.request().url(); if (u.includes('/info')) return r.fulfill({ json: { ok: true, enabled: true, health: { level: 'ok', checks: [{ id: 'disk', label: 'Free disk', value: '9000 MB', level: 'ok' }], advice: [] }, sites: [{ domain: 'a.example.org', updatedAt: 1, hasPrev: true }] } }); r.fulfill({ status: 404, json: { ok: false } }); });
    const closeAll = async () => { for (let k = 0; k < 3; k++) { const x = pg.locator('.modal .x'); if (await x.count()) await x.first().click().catch(() => {}); else break; await pg.waitForTimeout(150); } await pg.keyboard.press('Escape').catch(() => {}); };
    const sweep = async (where, scope) => {
      const loc = pg.locator(`${scope} :is(input:not([type=file]):not([type=hidden]), select, textarea)`); const n = await loc.count(); let done = 0;
      for (let i = 0; i < n; i++) {
        const el = loc.nth(i); try {
          const isChk = await el.evaluate((e) => e.type === 'checkbox' || e.type === 'radio'); const target = isChk ? el.locator('xpath=..').locator('i, span').first() : el;
          const useTarget = isChk && await target.count() ? target : el;
          if (!(await useTarget.isVisible())) continue;
          await useTarget.scrollIntoViewIfNeeded({ timeout: 1500 }); if (touch) await useTarget.tap({ timeout: 1500, force: false }); else await useTarget.click({ timeout: 1500 });
          await pg.keyboard.press('Tab'); done++; total++;
          const bad = await pg.evaluate(BAD); if (bad.length) issues.push(`${name} | ${where} | control #${i}: ${bad.join('; ')}`);
          await pg.evaluate(() => { for (const e of document.querySelectorAll('*')) if (e.scrollTop > 0 && /hidden|clip/.test(getComputedStyle(e).overflowY)) e.scrollTop = 0; });
        } catch (e) { /* control hidden or covered: skip */ }
      }
      console.log(`  ${name} | ${where}: ${done} controls tapped`);
    };
    // Settings from the project list
    try { await pg.click('button:has-text("Settings")', { timeout: 3000 }); await pg.waitForSelector('.modal'); await sweep('Settings', '.modal'); await pg.click('.modal .x'); } catch (e) { console.log('  settings skipped', e.message.split('\n')[0]); }
    // Wizard
    await pg.click('text=Start the wizard'); await pg.fill('input[placeholder^="e.g. Lanka"]', 'Spice House');
    for (let i = 0; i < 5; i++) { await sweep('Wizard step ' + (i + 1), '.wz-body, .wizard, main'); await pg.click('button:has-text("Next →")'); }
    await pg.click('text=Create my website'); await pg.waitForSelector('.editor'); await pg.waitForTimeout(800);
    const editTab = pg.locator('button:visible', { hasText: '✏️' }); if (await editTab.count()) await editTab.first().tap().catch(() => editTab.first().click());
    for (const tab of ['Sections', 'Design', 'Pages', 'Site']) { await pg.click(`.ptabs button:has-text("${tab}")`); await pg.waitForTimeout(250); await sweep('Editor > ' + tab, '.ed-left-body'); }
    // each section: open its editor and tap every field
    await pg.click('.ptabs button:has-text("Sections")');
    const rows = await pg.locator('.srow-main').count();
    for (let i = 0; i < Math.min(rows, 5); i++) { try { await pg.locator('.srow-main').nth(i).click(); await pg.waitForTimeout(300); await sweep('Section #' + (i + 1) + ' editor', 'body'); const ci = pg.locator('.close-insp:visible'); if (await ci.count()) await ci.first().click().catch(() => {}); const et = pg.locator('.mtabs button:has-text("Edit")'); if (await et.count() && await et.first().isVisible()) await et.first().click().catch(() => {}); await pg.locator('.ptabs button:has-text("Sections")').first().click({ timeout: 2000 }).catch(() => {}); } catch (e) { console.log('  section editor skipped', e.message.split('\n')[0]); } }
    // Languages (with two languages added so every row type exists)
    try {
      await closeAll(); await pg.locator('button[aria-label="Languages"]').first().click(); await pg.waitForSelector('.modal[aria-label="Languages"]'); await sweep('Languages (empty)', '.modal');
      for (const k of [2, 3]) { await pg.locator('.addlang select').first().selectOption({ index: k }); await pg.waitForTimeout(300); const c = pg.locator('.confirm button:text-is("Cancel")'); if (await c.count()) await c.click(); }
      await sweep('Languages (2 added)', '.modal'); await closeAll();
    } catch (e) { await closeAll(); console.log('  Languages skipped: ' + e.message.split('\n')[0]); }
    // Tools: every tool tab
    try {
      await closeAll(); await pg.locator('button[aria-label="Tools"]').first().click(); await pg.waitForSelector('.modal'); const n = await pg.locator('.modal .seg.scroll button').count();
      for (let i = 0; i < n; i++) { await pg.locator('.modal .seg.scroll button').nth(i).click(); await pg.waitForTimeout(250); await sweep('Tool #' + (i + 1), '.modal'); }
      await closeAll();
    } catch (e) { await closeAll(); console.log('  Tools skipped: ' + e.message.split('\n')[0]); }
    // Export window (with the deploy section shown through a pretend VM)
    try { await closeAll(); await pg.locator('button:has-text("Export")').first().click(); await pg.waitForSelector('.modal'); await pg.waitForTimeout(900); await sweep('Export window', '.modal'); await closeAll(); } catch (e) { await closeAll(); console.log('  Export skipped: ' + e.message.split('\n')[0]); }
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(`\nSWEEP: ${total} controls tapped across the app, ${issues.length} frames scrolled`); issues.slice(0, 40).forEach((x) => console.log('  ISSUE', x)); process.exit(issues.length ? 1 : 0);
})();
