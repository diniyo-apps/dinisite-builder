const __R = require('path').resolve(__dirname, '..');
const { chromium, serve, t, eq, ok, newApp, sites, summary, makeSite } = require('./h.cjs');
const fs = require('fs'), path = require('path'), os = require('os');
const AXE = fs.readFileSync(__dirname + '/node_modules/axe-core/axe.min.js', 'utf8');
const JSZip = require(__R + '/node_modules/jszip');
(async () => {
  const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'dini-aichat-look-'));
  const srv = await serve(process.env.DIST || __R + '/dist', 4291); const b = await chromium.launch();
  const { pg, errs } = await newApp(b, 4291);
  await makeSite(pg, 'Look Co'); await pg.waitForTimeout(800);
  const tag = async () => {
    await pg.waitForTimeout(1200);
    await pg.click('button:has-text("🚀 Export")');
    const [d] = await Promise.all([pg.waitForEvent('download'), pg.click('button:has-text("Download website ZIP")')]);
    const z = await JSZip.loadAsync(fs.readFileSync(await d.path()));
    const html = await z.file('index.html').async('string');
    await pg.keyboard.press('Escape'); await pg.locator('.modal').waitFor({ state: 'detached', timeout: 2000 }).catch(() => {});
    return (html.match(/<script src="https:\/\/chat\.test\/widget\.js"[^>]*><\/script>/) || [''])[0];
  };
  const sel = (v) => pg.selectOption('select[aria-label="Chat icon"]', v);
  await t('turn the chat on: default tag has side and pos, and no look settings', async () => {
    await pg.click('button:text-is("Site")'); await pg.waitForSelector('text=AI chat assistant');
    await pg.locator('label.switch:has-text("Add the AI chat") i').click();
    await pg.fill('input[aria-label="Business ID"]', 'rison'); await pg.fill('input[aria-label="Chat server"]', 'https://chat.test');
    const x = await tag();
    ok(x.includes('data-side="right" data-pos="right"'), x);
    ok(!/data-(avatar|color|greeting)=/.test(x), 'no look attrs: ' + x);
    eq(await pg.inputValue('select[aria-label="Chat icon"]'), '');
  });
  await t('ready-made avatars: all 8 are offered and written', async () => {
    const opts = await pg.locator('select[aria-label="Chat icon"] option').allTextContents();
    eq(opts.length, 11);
    for (const id of ['chat', 'headset', 'robot', 'smile', 'leaf', 'cup', 'compass', 'pin']) { await sel(id); ok((await tag()).includes(` data-avatar="${id}"`), id); }
  });
  await t('emoji: one emoji is kept; keycap, letters and two emojis are refused', async () => {
    await sel('emoji'); await pg.fill('input[aria-label="Chat emoji"]', '🙂'); ok((await tag()).includes('data-avatar="🙂"'), 'emoji');
    await pg.fill('input[aria-label="Chat emoji"]', '1️⃣'); ok(await pg.locator('.tip.warn:has-text("exactly one emoji")').count() === 1, 'warn'); ok(!(await tag()).includes('data-avatar'), 'keycap');
    await pg.fill('input[aria-label="Chat emoji"]', 'ab'); ok(!(await tag()).includes('data-avatar'), 'letters');
    await pg.fill('input[aria-label="Chat emoji"]', '🙂🙂'); ok(!(await tag()).includes('data-avatar'), 'two');
    await pg.fill('input[aria-label="Chat emoji"]', '🍵'); ok((await tag()).includes('data-avatar="🍵"'), 'tea');
    await pg.fill('input[aria-label="Chat emoji"]', ''); ok(!(await tag()).includes('data-avatar'), 'empty');
  });
  await t('own picture: shrunk, small, saved as data:image, preview shown', async () => {
    await sel('upload');
    await pg.setInputFiles('input[aria-label="Chat picture"]', path.join(__dirname, 'fixtures', 'big.jpg')); await pg.waitForSelector('img[alt="Your chat icon"]', { timeout: 15000 });
    const x = await tag(); const m = x.match(/data-avatar="(data:image\/[a-z+]+;base64,[A-Za-z0-9+/=]+)"/); ok(m, 'data url: ' + x.slice(0, 120));
    ok(m[1].length <= 40000, 'size ' + m[1].length); console.log('   avatar data URL chars:', m[1].length);
  });
  await t('switching away from your own picture asks first; Cancel keeps it, Remove clears it', async () => {
    await sel('robot'); await pg.waitForSelector('.confirm');
    await pg.locator('.confirm button:has-text("Cancel")').click(); await pg.waitForTimeout(300);
    eq(await pg.inputValue('select[aria-label="Chat icon"]'), 'upload'); ok((await tag()).includes('data-avatar="data:image'), 'kept');
    await sel('robot'); await pg.waitForSelector('.confirm'); await pg.locator('.confirm button:has-text("Remove")').click(); await pg.waitForTimeout(300);
    ok((await tag()).includes('data-avatar="robot"'), 'now robot');
  });
  await t('colour: written as hex; reset removes it', async () => {
    await pg.locator('input[aria-label="Chat colour"]').fill('#ff8800'); ok((await tag()).includes('data-color="#ff8800"'), 'set');
    await pg.click('button:has-text("Use default colour")'); ok(!(await tag()).includes('data-color'), 'reset');
  });
  await t('greeting: cut at 40, quotes and tags escaped, blank = none', async () => {
    await pg.fill('input[aria-label="Chat greeting"]', 'Need help? <b>"hi"</b> ' + 'x'.repeat(60));
    const v = await pg.inputValue('input[aria-label="Chat greeting"]'); eq(v.length, 40);
    const x = await tag(); const g = (x.match(/data-greeting="([^"]*)"/) || [])[1]; ok(g && !g.includes('<') && g.includes('&lt;b&gt;'), 'escaped: ' + g);
    await pg.fill('input[aria-label="Chat greeting"]', '   '); ok(!(await tag()).includes('data-greeting'), 'blank');
  });
  await t('side: left writes data-side and data-pos', async () => {
    await pg.selectOption('select[aria-label="Chat side"]', 'left'); const x = await tag(); ok(x.includes('data-side="left" data-pos="left"'), x);
  });
  await t('look settings are saved with the project', async () => {
    await pg.fill('input[aria-label="Chat greeting"]', 'Need help?'); await pg.waitForTimeout(1300);
    const a = (await sites(pg))[0].aiChat; eq(a.avatar, 'robot'); eq(a.greeting, 'Need help?'); eq(a.side, 'left');
  });
  await t('render guards: junk saved values never reach the page', async () => {
    const { execSync } = require('child_process');
    const R_ = path.join(OUT, 'render.cjs'); execSync('npx esbuild src/lib/render.ts --bundle --platform=node --format=cjs --outfile=' + R_ + ' --log-level=error', { cwd: __R });
    const R = require(R_);
    const A = R.chatAvatar;
    eq(A('robot'), 'robot'); eq(A('nope'), ''); eq(A('🙂'), '🙂'); eq(A('1️⃣'), ''); eq(A('1'), ''); eq(A('🙂🙂'), ''); eq(A('<img>'), '');
    eq(A('https://x.test/a.png'), 'https://x.test/a.png'); eq(A('http://x.test/a.png'), ''); eq(A('https://x.test/a"onload=1'), ''); eq(A('javascript:alert(1)'), '');
    eq(A('https://x.test/' + 'a'.repeat(2100)), ''); eq(A('data:image/png;base64,AAAA'), 'data:image/png;base64,AAAA'); eq(A('data:text/html;base64,AAAA'), '');
    eq(A('data:image/png;base64,' + 'A'.repeat(40001)), ''); eq(A(undefined), ''); eq(A(42), '');
    eq(R.chatColor('#fff'), '#fff'); eq(R.chatColor('#A1b2C3'), '#A1b2C3'); eq(R.chatColor('red'), ''); eq(R.chatColor('#ggg'), ''); eq(R.chatColor('#12345'), ''); eq(R.chatColor('#fff;x'), '');
    eq(R.chatGreeting('  a   b '), 'a b'); eq(R.chatGreeting('x'.repeat(50)).length, 40); eq(R.chatGreeting(null), '');
  });
  await t('chat off: no script and no look attributes', async () => {
    await pg.locator('label.switch:has-text("Add the AI chat") i').click(); await pg.waitForTimeout(1200);
    eq(await tag(), '');
  });
  await t('chat look controls: no sideways overflow and no accessibility problems (360 light, 360 dark, 1200 dark)', async () => {
    await pg.locator('label.switch:has-text("Add the AI chat") i').click(); await sel('upload'); await pg.fill('input[aria-label="Chat greeting"]', 'Need help?');
    for (const [w, h, dark] of [[360, 740, false], [360, 740, true], [1200, 800, true]]) {
      await pg.setViewportSize({ width: w, height: h }); await pg.evaluate((d) => document.documentElement.setAttribute('data-theme', d ? 'dark' : 'light'), dark); await pg.waitForTimeout(400);
      if (await pg.locator('.mtabs').isVisible().catch(() => false)) await pg.locator('.mtabs button:has-text("Edit")').click();
      await pg.click('button:text-is("Site")'); await pg.waitForTimeout(200);
      await pg.locator('select[aria-label="Chat icon"]').scrollIntoViewIfNeeded();
      const over = await pg.evaluate(() => { const bad = []; for (const el of document.querySelectorAll('.ed-left *')) { const r = el.getBoundingClientRect(); const f = el.closest('.ed-left').getBoundingClientRect(); if (r.width && r.right > f.right + 1) bad.push(el.tagName + '.' + el.className); } return bad.slice(0, 3).join(','); });
      eq(over, '', 'overflow at ' + w);
      await pg.evaluate(AXE);
      const v = await pg.evaluate(async () => (await axe.run('.ed-left', { runOnly: ['wcag2a', 'wcag2aa'] })).violations.map((x) => x.id + ':' + x.nodes.length).join(','));
      eq(v, '', 'axe at ' + w + (dark ? ' dark' : ' light'));
    }
  });
  await t('no errors in the app', async () => eq(errs.join('|'), ''));
  await b.close(); srv.close(); process.exit(summary() ? 1 : 0);
})();
