const __R = require('path').resolve(__dirname, '..');
const { chromium, serve, t, eq, ok, newApp, sites, summary, makeSite } = require('./h.cjs');
const fs = require('fs'), path = require('path');
const AXE = fs.readFileSync(__dirname + '/node_modules/axe-core/axe.min.js', 'utf8');
(async () => {
  const srv = await serve((process.env.DIST || __R + '/dist'), 4311); const b = await chromium.launch();
  const { ctx, pg, errs } = await newApp(b, 4311); pg.setDefaultTimeout(9000);
  await makeSite(pg, 'Spice House'); await pg.waitForTimeout(900);
  const site = async () => { await pg.waitForTimeout(1400); return (await sites(pg))[0]; };
  const calls = []; let mode = 'ok';
  await ctx.route('https://openrouter.ai/api/v1/chat/completions', async (r) => {
    const body = r.request().postDataJSON(); calls.push(body); const user = body.messages[1].content; const j = JSON.parse(user.slice(user.indexOf('{')));
    if (mode === 'fail') return r.fulfill({ status: 500, body: 'boom' });
    const out = {}; for (const k of Object.keys(j)) out[k] = 'TR ' + j[k]; await r.fulfill({ json: { choices: [{ message: { content: JSON.stringify(out) } }] } });
  });
  const openLang = async () => { await pg.click('button[aria-label="Languages"]'); await pg.waitForSelector('.modal[aria-label="Languages"]'); };
  const addLang = async (c) => { await pg.click('.langtabs button:text-is("All languages")'); await pg.locator('.addlang select').selectOption(c); };
  const setMain = async (txt) => { for (const f of pg.frames()) if (f !== pg.mainFrame() && await f.locator('section[data-sid] h1').count()) { const h = f.locator('section[data-sid] h1').first(); await h.click(); await pg.keyboard.press('Control+A'); await pg.keyboard.type(txt); await pg.keyboard.press('Tab'); await pg.waitForTimeout(500); return; } throw new Error('no h1'); };
  await t('no AI key: adding a language shows the key guide, no popup, no AI call', async () => {
    await openLang(); await addLang('si'); await pg.waitForTimeout(500);
    eq(await pg.locator('.confirm, [role=alertdialog]').count(), 0); await pg.click('.langtabs button:text-is("All languages")');
    const txt = await pg.locator('.modal').innerText(); ok(/Get an AI key/.test(txt) && /openrouter\.ai/.test(txt), 'help'); ok(/Translate new and changed text automatically/.test(txt), 'toggle'); eq(calls.length, 0);
    await pg.click('.modal .x');
  });
  await t('globe button shows how many texts still need translating', async () => {
    await pg.waitForTimeout(1500); const tx = await pg.locator('.lbadge').innerText(); ok(tx === '99+' || Number(tx) > 10, 'badge ' + tx);
  });
  await t('with a key: adding a language offers to translate everything; Translate does it all (small texts too)', async () => {
    await pg.evaluate(() => { const s = JSON.parse(localStorage.getItem('dinisite-settings') || '{}'); localStorage.setItem('dinisite-settings', JSON.stringify({ ...s, autoTranslate: true, aiProvider: 'openrouter', openrouterKey: 'sk-or-T', openrouterModel: 'test/model' })); });
    await pg.reload(); await pg.waitForSelector('.dash'); await pg.locator('.proj .proj-thumb').first().click(); await pg.waitForSelector('.editor'); await pg.waitForTimeout(1200);
    await openLang(); await addLang('ta'); await pg.waitForSelector('text=Language added. Translate'); 
    await pg.click('.confirm button:text-is("Translate")'); await pg.waitForTimeout(2500);
    const s = await site(); const ta = s.tr.ta; const n = Object.keys(ta).length; ok(n > 20, 'many translated ' + n); ok(Object.values(ta).every((v) => v.startsWith('TR ')), 'all from AI'); ok(Object.keys(s.trH.ta).length === n, 'fingerprints saved');
  });
  await t('big job (100 texts, Sinhala) is NOT started silently: you get a notice; you start it from the window', async () => {
    await pg.click('.modal .x').catch(() => {}); await pg.waitForTimeout(300); const before = calls.length;
    await pg.waitForTimeout(8000); eq(calls.length, before, 'no silent big job'); ok(Object.keys((await site()).tr.si || {}).length === 0, 'si untouched');
    await openLang(); await pg.click('.langtabs button:text-is("Sinhala")'); await pg.waitForSelector('button:has-text("Translate missing with AI")'); await pg.click('button:has-text("Translate missing with AI")'); await pg.click('.confirm button:text-is("Translate")'); await pg.waitForTimeout(2500);
    ok(Object.keys((await site()).tr.si).length > 20, 'si translated'); await pg.click('.modal .x');
  });
  await t('auto: changed main text is translated by itself a few seconds later (only the changed text is sent)', async () => {
    const s = await site(); const before = calls.length; const hero = s.pages[0].sections.find((x) => x.type === 'hero');
    await setMain('Brand new headline'); await pg.waitForTimeout(9000);
    console.log('DBG calls', calls.length - before, JSON.stringify(calls.slice(before).map((c) => c.messages[1].content.slice(0, 150))));
    const s2 = await site(); const h2 = s2.pages[0].sections.find((x) => x.type === 'hero').props.title; eq(h2, 'Brand new headline');
    eq(s2.tr.ta[hero.id + '|title'], 'TR Brand new headline'); eq(s2.tr.si[hero.id + '|title'], 'TR Brand new headline');
    const sent = calls.slice(before).map((c) => c.messages[1].content).join(' '); ok(sent.includes('Brand new headline') && !sent.includes('Welcome'), 'only changed text sent');
  });
  await t('hand edit stays: a manual translation is not overwritten by auto-translate', async () => {
    await pg.locator('.langpick').selectOption('ta'); await pg.waitForTimeout(800);
    let s = await site(); const hero = s.pages[0].sections.find((x) => x.type === 'hero');
    await pg.locator('.srow').nth(s.pages[0].sections.indexOf(hero)).click(); await pg.waitForSelector('.trsec');
    await pg.locator('.trsec .trrow input, .trsec .trrow textarea').first().fill('MY OWN WORDS'); await pg.waitForTimeout(8500);
    s = await site(); eq(s.tr.ta[hero.id + '|' + Object.keys(s.tr.ta).find((k) => k.startsWith(hero.id + '|')).split('|')[1]], 'MY OWN WORDS');
    await pg.locator('.langpick').selectOption('');
  });
  await t('switch off: changed main text is NOT sent; the row is flagged "main text changed"; badge counts it', async () => {
    await pg.evaluate(() => { const s = JSON.parse(localStorage.getItem('dinisite-settings')); localStorage.setItem('dinisite-settings', JSON.stringify({ ...s, autoTranslate: false })); });
    await pg.reload(); await pg.waitForSelector('.dash'); await pg.locator('.proj .proj-thumb').first().click(); await pg.waitForSelector('.editor'); await pg.waitForTimeout(1200);
    const before = calls.length; await setMain('Second headline'); await pg.waitForTimeout(8500); eq(calls.length, before, 'no calls');
    ok(Number(await pg.locator('.lbadge').innerText()) >= 2, 'badge counts stale ones');
    await openLang(); await pg.click('.langtabs button:text-is("Tamil")'); ok(/main text changed/.test(await pg.locator('.trpane').innerText()), 'flag shown'); await pg.click('.modal .x');
  });
  await t('auto-translate is OFF by default: with a key but the switch off, nothing is sent after an edit', async () => {
    await pg.evaluate(() => { const s = JSON.parse(localStorage.getItem('dinisite-settings')); delete s.autoTranslate; localStorage.setItem('dinisite-settings', JSON.stringify(s)); });
    await pg.reload(); await pg.waitForSelector('.dash'); await pg.locator('.proj .proj-thumb').first().click(); await pg.waitForSelector('.editor'); await pg.waitForTimeout(1200);
    const before = calls.length; await setMain('Fourth headline'); await pg.waitForTimeout(8500); eq(calls.length, before, 'no calls'); await openLang(); ok(!(await pg.locator('.autotr input').isChecked()), 'switch is off'); await pg.click('.modal .x');
  });
  await t('banner in a translation language when texts are missing', async () => {
    await pg.locator('.langpick').selectOption('ta'); await pg.waitForTimeout(500); ok(await pg.locator('.trnote').count() === 1, 'banner'); await pg.locator('.langpick').selectOption(''); eq(await pg.locator('.trnote').count(), 0);
  });
  await t('errors do not loop: AI down => one notice, calls stop (no credit burn)', async () => {
    await pg.evaluate(() => { const s = JSON.parse(localStorage.getItem('dinisite-settings')); localStorage.setItem('dinisite-settings', JSON.stringify({ ...s, autoTranslate: true })); });
    await pg.reload(); await pg.waitForSelector('.dash'); await pg.locator('.proj .proj-thumb').first().click(); await pg.waitForSelector('.editor'); await pg.waitForTimeout(1200);
    mode = 'fail'; const before = calls.length; await setMain('Third headline'); await pg.waitForTimeout(9000);
    const a = calls.length - before; ok(a >= 1 && a <= 4, 'few calls: ' + a); await pg.waitForTimeout(16000); ok(calls.length - before === a, 'no more calls after failure: ' + (calls.length - before - a));
    mode = 'ok';
  });
  await t('accessibility: Languages window, badge and banner (light and dark)', async () => {
    for (const cs of ['light', 'dark']) { await pg.emulateMedia({ colorScheme: cs }); await pg.addScriptTag({ content: AXE }).catch(() => {});
      await pg.locator('.langpick').selectOption('ta'); await pg.waitForTimeout(500);
      let r = await pg.evaluate(() => axe.run('.ed-top, .trnote', { runOnly: ['wcag2a', 'wcag2aa'] })); eq(r.violations.map((v) => v.id + ':' + v.nodes.map((n) => n.html.slice(0, 50)).join('|')).join(' ; '), '');
      await pg.locator('.langpick').selectOption('');
      await openLang(); await pg.click('.langtabs button:text-is("Tamil")'); r = await pg.evaluate(() => axe.run('.modal', { runOnly: ['wcag2a', 'wcag2aa'] })); eq(r.violations.map((v) => v.id).join(), ''); await pg.click('.modal .x'); }
  });
  await t('no page errors', async () => eq(errs.join('|'), ''));
  await b.close(); srv.close(); process.exit(summary() ? 1 : 0);
})();
