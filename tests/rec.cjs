const __R = require('path').resolve(__dirname, '..');
const { chromium, serve, t, eq, ok, newApp, summary } = require('./h.cjs');
const fs = require('fs');
const AXE = fs.readFileSync(__dirname + '/node_modules/axe-core/axe.min.js', 'utf8');
(async () => {
  const srv = await serve((process.env.DIST || __R + '/dist'), 4321); const b = await chromium.launch();
  for (const [w, h, scheme] of [[360, 740, 'light'], [360, 740, 'dark'], [1200, 800, 'light']]) {
    const { ctx, pg, errs } = await newApp(b, 4321, { viewport: { width: w, height: h }, ctx: { colorScheme: scheme } }); pg.setDefaultTimeout(9000);
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
    await t(`open ${w} ${scheme}`, async () => {
      await pg.click('button:has-text("Settings")'); await pg.waitForSelector('.rec-box');
      ok(!(await pg.$eval('.rec-box', (e) => e.open)), 'closed by default');
      await pg.click('.rec-box summary'); await pg.waitForSelector('.rec-body', { state: 'visible' });
      eq(await pg.$$eval('.rcmd', (a) => a.length), 10);
    });
    await t(`copy ${w} ${scheme}`, async () => {
      await pg.evaluate(() => { window.__c = []; navigator.clipboard.writeText = async (x) => { window.__c.push(x); }; });
      const btns = await pg.$$('.rcmd .btn'); await btns[6].click(); await btns[8].click();
      const c = await pg.evaluate(() => window.__c);
      eq(c[0], 'dini restore FILE sites'); ok(c[1].startsWith('git clone https://github.com/diniyo-apps/dinisite-builder.git'));
    });
    await t(`fit ${w} ${scheme}`, async () => {
      await pg.$eval('.rec-box', (e) => e.scrollIntoView());
      const r = await pg.evaluate(() => { const W = document.documentElement.clientWidth; const m = document.querySelector('.modal'); const bad = []; for (const e of document.querySelectorAll('.rec-box *')) { const r = e.getBoundingClientRect(); if (r.width && (r.right > W + 1 || r.left < -1)) bad.push(e.className || e.tagName); } return { bad, sw: m.scrollWidth, cw: m.clientWidth, doc: document.documentElement.scrollWidth, W }; });
      eq(r.bad.join(), ''); ok(r.sw <= r.cw + 1, 'modal h-scroll ' + r.sw + '>' + r.cw); ok(r.doc <= r.W + 1, 'page h-scroll');
    });
    await t(`axe ${w} ${scheme}`, async () => {
      await pg.addScriptTag({ content: AXE });
      const r = await pg.evaluate(() => axe.run('.rec-box', { runOnly: ['wcag2a', 'wcag2aa'] }));
      eq(r.violations.map((v) => v.id + ':' + v.nodes.map((n) => n.html.slice(0, 60)).join('|')).join(' ; '), '');
    });
    await t(`close ${w} ${scheme}`, async () => { await pg.click('.modal .x'); await pg.waitForSelector('.rec-box', { state: 'detached' }); });
    ok(errs.length === 0, 'console errors ' + errs.join('|'));
    await ctx.close();
  }
  await b.close(); srv.close(); summary();
})();
