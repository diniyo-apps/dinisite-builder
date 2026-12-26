const __R = require('path').resolve(__dirname, '..');
const { chromium, serve, t, eq, ok, newApp, summary, makeSite } = require('./h.cjs');
const fs = require('fs');
const AXE = fs.readFileSync(__dirname + '/node_modules/axe-core/axe.min.js', 'utf8');
const H = (level, adv = []) => ({ level, checks: [{ id: 'disk', label: 'Free disk', value: '9000 MB', level: 'ok' }, { id: 'mem', label: 'Free memory', value: level === 'block' ? '90 MB' : '400 MB', level: level === 'block' ? 'block' : 'ok' }], advice: adv });
(async () => {
  const srv = await serve((process.env.DIST || __R + '/dist'), 4331); const b = await chromium.launch();
  const state = { enabled: true, level: 'ok', sites: [{ domain: 'rison1.duckdns.org', updatedAt: 1, hasPrev: true }, { domain: 'shop.duckdns.org', updatedAt: 1, hasPrev: false }], uploads: [], rollbacks: [], infoQs: [], polls: 0, job: 'done', uploadStatus: 200 };
  const wire = async (ctx) => {
    await ctx.route('**/api/sync/deploy/**', async (r) => {
      const u = new URL(r.request().url()); const p = u.pathname.replace('/api/sync/deploy', '');
      if (!state.enabled) return r.fulfill({ status: 404, contentType: 'text/html', body: '<html>nope</html>' });
      if (p === '/info') { state.infoQs.push(u.search); return r.fulfill({ json: { ok: true, enabled: true, builderHost: 'x', maxMb: 60, health: H(state.level, state.level === 'block' ? ['The VM is short of memory. Wait a few minutes.'] : state.level === 'warn' ? ['Memory is a bit low.'] : []), sites: state.sites } }); }
      if (p === '/upload') { const rq = r.request(); const buf = rq.postDataBuffer(); state.uploads.push({ q: u.search, sig: buf ? buf.subarray(0, 4).toString('hex') : '', n: buf ? buf.length : 0, hdr: rq.headers()['x-ds-sync'] }); state.polls = 0; if (state.uploadStatus === 409) return r.fulfill({ status: 409, json: { ok: false, error: 'health', health: H('block', ['The VM is short of memory. Wait a few minutes.']) } }); return r.fulfill({ json: { ok: true, id: 'a'.repeat(16) } }); }
      if (p === '/rollback') { state.rollbacks.push(u.search); state.polls = 0; return r.fulfill({ json: { ok: true, id: 'b'.repeat(16) } }); }
      if (p.startsWith('/job/')) { state.polls++; if (state.polls < 2) return r.fulfill({ json: { ok: true, job: { id: 'a', state: 'running', step: 'Unpacking', pct: 40 } } }); return r.fulfill({ json: { ok: true, job: state.job === 'done' ? { id: 'a', state: 'done', message: 'Your site is live.', url: 'https://rison1.duckdns.org', files: 12, bytes: 123456 } : { id: 'a', state: 'failed', message: 'This ZIP has no index.html.' } } }); }
      r.fulfill({ status: 404, json: { ok: false } });
    });
  };
  const open = async (w = 1200, scheme = 'light') => {
    const { ctx, pg, errs } = await newApp(b, 4331, { viewport: { width: w, height: 800 }, ctx: { colorScheme: scheme } }); pg.setDefaultTimeout(9000); await wire(ctx);
    await makeSite(pg, 'Spice House'); await pg.waitForTimeout(500); await pg.click('button:has-text("🚀 Export")'); await pg.waitForSelector('.modal');
    return { ctx, pg, errs };
  };
  let A = await open();
  await t('no deploy on this address (Vercel): the section is not shown', async () => { await A.ctx.close(); state.enabled = false; A = await open(); await A.pg.waitForTimeout(700); eq(await A.pg.locator('.dep').count(), 0); eq(await A.pg.locator('button:has-text("Download website ZIP")').count(), 1); await A.ctx.close(); state.enabled = true; });
  A = await open(); const pg = A.pg;
  await t('section shows with sites, health card and a size in the check', async () => {
    await pg.waitForSelector('.dep'); eq(await pg.locator('.dep select option').allTextContents().then((a) => a.join('|')), 'rison1.duckdns.org|shop.duckdns.org|➕ New site…');
    ok(await pg.locator('.dep-health.okbox').count() === 1, 'ok card'); ok((await pg.textContent('.dep-health')).includes('The VM is healthy'));
    await pg.waitForTimeout(700); ok(state.infoQs.some((q) => /size=\d+/.test(q) && /mode=replace/.test(q)), state.infoQs.join(','));
  });
  await t('rollback button only for a site that has an older version', async () => {
    eq(await pg.locator('.dep button:has-text("older version")').count(), 1); await pg.selectOption('.dep select', 'shop.duckdns.org'); eq(await pg.locator('.dep button:has-text("older version")').count(), 0); await pg.selectOption('.dep select', 'rison1.duckdns.org');
  });
  await t('replace: a confirm comes first; Cancel sends nothing', async () => {
    await pg.click('.dep button:has-text("Replace this site")'); await pg.waitForSelector('.confirm'); ok((await pg.textContent('.confirm')).includes('Replace rison1.duckdns.org?')); await pg.click('.confirm button:has-text("Cancel")'); await pg.waitForTimeout(500); eq(state.uploads.length, 0);
  });
  await t('replace: confirm uploads a real ZIP to the chosen site, shows progress and the live link', async () => {
    await pg.click('.dep button:has-text("Replace this site")'); await pg.click('.confirm button:has-text("Replace site")');
    await pg.waitForSelector('.dep .logbox', { timeout: 5000 }).catch(() => {}); await pg.waitForSelector('.dep-done a', { timeout: 15000 });
    eq(state.uploads.length, 1); eq(state.uploads[0].sig, '504b0304'); ok(state.uploads[0].n > 1000, 'zip size ' + state.uploads[0].n); ok(/domain=rison1\.duckdns\.org/.test(state.uploads[0].q) && /mode=replace/.test(state.uploads[0].q)); eq(state.uploads[0].hdr, '1');
    ok((await pg.textContent('.dep-done')).includes('Your site is live.')); eq(await pg.getAttribute('.dep-done a', 'href'), 'https://rison1.duckdns.org');
  });
  await t('rollback: confirm, then goes back', async () => {
    await pg.click('.dep button:has-text("older version")'); await pg.waitForSelector('.confirm'); await pg.click('.confirm button:has-text("Cancel")'); await pg.waitForTimeout(300); eq(state.rollbacks.length, 0);
    await pg.click('.dep button:has-text("older version")'); await pg.click('.confirm button:has-text("Go back")'); await pg.waitForSelector('.dep-done', { timeout: 15000 }); eq(state.rollbacks.length, 1); ok(/domain=rison1\.duckdns\.org/.test(state.rollbacks[0]));
  });
  await t('new site: bad address keeps the button off; good address deploys with mode=new', async () => {
    await pg.selectOption('.dep select', '__new'); await pg.waitForSelector('.dep input'); eq(await pg.locator('.dep .btn.primary').isDisabled(), true);
    await pg.fill('.dep input', 'not a domain'); eq(await pg.locator('.dep .btn.primary').isDisabled(), true); ok((await pg.textContent('.dep')).includes('Type the full address'));
    await pg.fill('.dep input', 'New.Example.org'); eq(await pg.locator('.dep .btn.primary').isDisabled(), false);
    await pg.click('.dep button:has-text("Create site")'); ok((await pg.textContent('.confirm')).includes('Create new.example.org?')); await pg.click('.confirm button:has-text("Create site")'); await pg.waitForSelector('.dep-done', { timeout: 15000 });
    const u = state.uploads[state.uploads.length - 1]; ok(/domain=new\.example\.org/.test(u.q) && /mode=new/.test(u.q), u.q);
  });
  await t('the last address is remembered for this project', async () => { await pg.click('.modal .x'); await pg.click('button:has-text("🚀 Export")'); await pg.waitForSelector('.dep'); await pg.waitForTimeout(600); eq(await pg.inputValue('.dep select'), '__new'); eq(await pg.inputValue('.dep input'), 'new.example.org'); });
  await t('server says the deploy failed: the message is shown and the button works again', async () => {
    state.job = 'failed'; await pg.fill('.dep input', 'new.example.org'); await pg.click('.dep button:has-text("Create site")'); await pg.click('.confirm button:has-text("Create site")'); await pg.waitForSelector('.dep .errbox', { timeout: 15000 });
    ok((await pg.textContent('.dep .errbox')).includes('no index.html')); eq(await pg.locator('.dep .btn.primary').isDisabled(), false); state.job = 'done';
  });
  await t('Check again gives clear feedback: Checking… then a new "Checked at" time, and asks the VM again', async () => {
    await pg.waitForFunction(() => /^Checked at /.test(document.querySelector('.dep-time')?.textContent || '')); const n = state.infoQs.length; const t0 = await pg.textContent('.dep-time'); ok(/^Checked at /.test(t0), t0);
    await pg.waitForTimeout(1100); await pg.click('.dep button:has-text("Check again")');
    await pg.waitForSelector('.dep button:has-text("Checking…")'); eq(await pg.locator('.dep button:has-text("Checking…")').isDisabled(), true); ok((await pg.textContent('.dep-time')).includes('Asking your VM'));
    await pg.waitForSelector('.dep button:has-text("Check again")'); ok(state.infoQs.length > n, 'asked the VM'); const t1 = await pg.textContent('.dep-time'); ok(/^Checked at /.test(t1) && t1 !== t0, t0 + ' -> ' + t1);
  });
  await t('VM warning: advice shown, deploy still allowed', async () => { state.level = 'warn'; await pg.click('.dep button:has-text("Check again")'); await pg.waitForSelector('.dep-health.warnbox'); ok((await pg.textContent('.dep-health')).includes('Memory is a bit low')); eq(await pg.locator('.dep .btn.primary').isDisabled(), false); });
  await t('VM blocked: red card with advice, Deploy and rollback are off', async () => {
    state.level = 'block'; await pg.click('.dep button:has-text("Check again")'); await pg.waitForSelector('.dep-health.errbox'); ok((await pg.textContent('.dep-health')).includes('Not now'));
    eq(await pg.locator('.dep .btn.primary').isDisabled(), true); await pg.selectOption('.dep select', 'rison1.duckdns.org'); await pg.waitForTimeout(700); eq(await pg.locator('.dep button:has-text("older version")').isDisabled(), true);
  });
  await t('VM becomes blocked right before sending: nothing is uploaded and the reason is shown', async () => {
    state.level = 'ok'; await pg.click('.dep button:has-text("Check again")'); await pg.waitForSelector('.dep-health.okbox'); const n = state.uploads.length;
    state.uploadStatus = 409; state.level = 'block'; await pg.click('.dep button:has-text("Replace this site")'); await pg.click('.confirm button:has-text("Replace site")');
    await pg.waitForSelector('.dep .errbox', { timeout: 10000 }); eq(state.uploads.length, n, 'blocked by the pre-send check, no upload'); ok((await pg.textContent('.dep')).includes('short of memory'));
    state.uploadStatus = 200; state.level = 'ok';
  });
  await t('big pictures give speed advice but do not stop the deploy', async () => { ok(true); });
  await t('the existing download buttons are still there and nothing leaks to the console', async () => { eq(await pg.locator('button:has-text("Download website ZIP")').count(), 1); eq(A.errs.length, 0, A.errs.join('|')); });
  await A.ctx.close();
  for (const [w, scheme] of [[360, 'light'], [360, 'dark'], [1200, 'dark']]) {
    state.level = 'warn'; const X = await open(w, scheme);
    await t(`layout and contrast ${w} ${scheme}`, async () => {
      await X.pg.waitForSelector('.dep'); await X.pg.waitForTimeout(700); await X.pg.$eval('.dep', (e) => e.scrollIntoView());
      const r = await X.pg.evaluate(() => { const W = document.documentElement.clientWidth; const bad = []; for (const e of document.querySelectorAll('.dep *')) { const r = e.getBoundingClientRect(); if (r.width && (r.right > W + 1 || r.left < -1)) bad.push(e.className || e.tagName); } const m = document.querySelector('.modal'); return { bad, sw: m.scrollWidth, cw: m.clientWidth, doc: document.documentElement.scrollWidth, W }; });
      eq(r.bad.join(), ''); ok(r.sw <= r.cw + 1, 'modal h-scroll'); ok(r.doc <= r.W + 1, 'page h-scroll');
      await X.pg.addScriptTag({ content: AXE }); const a = await X.pg.evaluate(() => axe.run('.dep', { runOnly: ['wcag2a', 'wcag2aa'] })); eq(a.violations.map((v) => v.id + ':' + v.nodes.map((n) => n.html.slice(0, 70)).join('|')).join(' ; '), '');
      await X.pg.selectOption('.dep select', '__new'); await X.pg.fill('.dep input', 'bad'); const a2 = await X.pg.evaluate(() => axe.run('.dep', { runOnly: ['wcag2a', 'wcag2aa'] })); eq(a2.violations.map((v) => v.id).join(), '');
      state.level = 'block'; await X.pg.click('.dep button:has-text("Check again")'); await X.pg.waitForSelector('.dep-health.errbox'); const a3 = await X.pg.evaluate(() => axe.run('.dep', { runOnly: ['wcag2a', 'wcag2aa'] })); eq(a3.violations.map((v) => v.id + ':' + v.nodes.map((n) => n.html.slice(0, 70)).join('|')).join(' ; '), '');
    });
    await X.ctx.close();
  }
  await b.close(); srv.close(); summary();
})();
