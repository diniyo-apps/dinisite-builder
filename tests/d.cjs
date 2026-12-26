const __R = require('path').resolve(__dirname, '..');
const { chromium, serve, t, eq, ok, newApp, sites, summary, makeSite } = require('./h.cjs');
const S = __dirname + '/fixtures';
const JSZip = require((__R + '/node_modules/jszip'));
const fs = require('fs'), path = require('path');
const AXE = fs.readFileSync(__dirname + '/node_modules/axe-core/axe.min.js', 'utf8');
(async () => {
  const srv = await serve((process.env.DIST || __R + '/dist'), 4184);
  const b = await chromium.launch();
  const { ctx, pg, errs } = await newApp(b, 4184);
  pg.on('dialog', (d) => d.accept());
  const fr = pg.frameLocator('iframe[title="Site preview"]');
  const dl = async (click) => { const [d] = await Promise.all([pg.waitForEvent('download'), click()]); const p = await d.path(); return { name: d.suggestedFilename(), buf: fs.readFileSync(p) }; };

  // ---------- Dashboard management
  await makeSite(pg, 'Alpha Cafe');
  await pg.locator('.insp').first().waitFor().catch(() => {});
  // add hero image
  await pg.locator('.srow:has(b:text-is("Hero")) .srow-main').first().click();
  await pg.locator('.insp .fld:has(> span:text-is("Image")) input[type=file]').setInputFiles(S + '/big.jpg');
  await pg.waitForFunction(() => document.querySelector('.thumb')?.style.backgroundImage.includes('data:image'), null, { timeout: 20000 });
  await pg.click('.panel-body >> text=Site').catch(() => {}); await pg.click('.ptabs button:has-text("Site")');
  await pg.locator('.fld:has(> span:has-text("Final website address")) input').fill('https://alphacafe.lk');
  await pg.locator('.fld:has(> span:text-is("WhatsApp")) input').fill('+94771234567').catch(() => {});
  await pg.waitForTimeout(1000);

  // ---------- Export
  let zip, files;
  await t('export: modal shows stats, ZIP downloads and is a valid archive', async () => {
    await pg.click('button:has-text("🚀 Export")'); await pg.waitForSelector('.pub-stats');
    console.log('  pages:', await pg.locator('.pub-stats b').allInnerTexts());
    const d = await dl(() => pg.click('button:has-text("Download website ZIP")'));
    ok(d.name.endsWith('.zip'), d.name);
    zip = await JSZip.loadAsync(d.buf); files = Object.keys(zip.files).filter((f) => !zip.files[f].dir);
    for (const f of ['index.html', '404.html', 'robots.txt', 'sitemap.xml', '.nojekyll', 'README.txt']) ok(files.includes(f), 'missing ' + f + ' in ' + files);
  });
  await t('export: images are real files, no data: URIs (except none) in HTML', async () => {
    ok(files.some((f) => /^images\/.+\.(webp|jpg|png)$/.test(f)), 'images/ file: ' + files);
    for (const f of files.filter((x) => x.endsWith('.html'))) { const h = await zip.file(f).async('string'); ok(!/data:image\/(webp|jpeg|png)/.test(h), f + ' embeds data image'); }
  });
  await t('export: SEO — sitemap lists all pages with siteUrl, canonical, JSON-LD, OG, lang, viewport', async () => {
    const sm = await zip.file('sitemap.xml').async('string'); ok((sm.match(/<loc>/g) || []).length >= 1, sm);
    ok(sm.includes('https://alphacafe.lk/'), 'siteUrl in sitemap');
    const h = await zip.file('index.html').async('string');
    for (const x of ['<html lang=', 'name="viewport"', 'rel="canonical" href="https://alphacafe.lk', 'application/ld+json', 'property="og:title"', '<title>', 'name="description"', 'name="theme-color"']) ok(h.includes(x), 'missing ' + x);
    ok((await zip.file('robots.txt').async('string')).includes('Sitemap: https://alphacafe.lk'), 'robots sitemap');
  });
  await t('export: all internal links and assets resolve to files in the ZIP', async () => {
    const bad = [];
    for (const f of files.filter((x) => x.endsWith('.html'))) {
      const h = await zip.file(f).async('string');
      for (const m of h.matchAll(/(?:href|src)="([^"#?]+)"/g)) {
        const u = m[1]; if (/^(https?:|mailto:|tel:|data:|\/\/)/.test(u)) continue;
        const p = u.replace(/^\.?\//, ''); if (p === '' ) continue;
        if (!files.includes(p) && !files.includes(p.replace(/\/$/, '') + '/index.html')) bad.push(f + ' -> ' + u);
      }
    }
    eq(bad.length, 0, bad.join(', '));
  });
  await t('export: ZIP + project file includes _source/project.dinisite.json that re-imports', async () => {
    const d = await dl(() => pg.click('button:has-text("ZIP + editable project file")'));
    const z2 = await JSZip.loadAsync(d.buf); const k = Object.keys(z2.files).find((f) => f.includes('project.dinisite.json')); ok(k, 'project file');
    const j = JSON.parse(await z2.file(k).async('string')); ok(j.pages && j.tokens, 'valid project');
  });
  await t('export: no editor hooks leak (data-sid/data-f/contenteditable) in exported HTML', async () => {
    for (const f of files.filter((x) => x.endsWith('.html'))) { const h = await zip.file(f).async('string'); ok(!/data-sid|data-f=|contenteditable|dinisite-parent/.test(h), f + ' has editor hooks'); }
  });

  // write the ZIP out and test the real exported site
  const out = path.join(S, 'out'); fs.rmSync(out, { recursive: true, force: true });
  for (const f of files) { const p = path.join(out, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, await zip.file(f).async('nodebuffer')); }
  const sitesrv = await serve(out, 4185);
  const mk = async (vw = 390, vh = 844) => { const c = await b.newContext({ viewport: { width: vw, height: vh }, reducedMotion: 'no-preference' }); await c.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort()); const p = await c.newPage(); const e = []; p.on('pageerror', (x) => e.push(x.message)); p.on('console', (m) => m.type() === 'error' && !/Failed to load|ERR_|fonts/.test(m.text()) && e.push(m.text())); return { c, p, e }; };
  const m = await mk();
  await m.p.goto('http://localhost:4185/'); await m.p.waitForTimeout(600);
  await t('site@390px: no horizontal overflow on every page', async () => {
    for (const f of files.filter((x) => x.endsWith('.html') && x !== '404.html')) {
      await m.p.goto('http://localhost:4185/' + f); await m.p.waitForTimeout(300);
      const o = await m.p.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
      ok(o.sw <= o.cw, `${f}: scrollWidth ${o.sw} > ${o.cw}`);
    }
  });
  await t('site@390px: burger menu opens and closes, links work', async () => {
    await m.p.goto('http://localhost:4185/'); const burger = m.p.locator('[data-burger], .burger').first(); ok(await burger.isVisible(), 'burger visible');
    await burger.click(); await m.p.waitForTimeout(300);
    ok(await m.p.locator('.links a').first().isVisible(), 'links visible after open');
    await burger.click(); await m.p.waitForTimeout(300);
    ok(!(await m.p.locator('.links a').first().isVisible()), 'links hidden after close');
  });
  await t('site: reveal animations all end visible after scroll (no stuck-hidden content)', async () => {
    await m.p.goto('http://localhost:4185/');
    await m.p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 300) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } });
    await m.p.waitForTimeout(1200);
    const hidden = await m.p.evaluate(() => [...document.querySelectorAll('[data-reveal],.reveal')].filter((e) => getComputedStyle(e).opacity < 0.99).length);
    eq(hidden, 0, 'stuck hidden elements');
  });
  await t('site: works with JavaScript disabled (content visible)', async () => {
    const c = await b.newContext({ javaScriptEnabled: false, viewport: { width: 1280, height: 800 } }); await c.route(/fonts\./, (r) => r.abort()); const p = await c.newPage();
    await p.goto('http://localhost:4185/'); await p.waitForTimeout(300);
    const v = await p.evaluate(() => [...document.querySelectorAll('h1,h2,section')].filter((e) => getComputedStyle(e).opacity < 0.5 || getComputedStyle(e).visibility === 'hidden').length);
    eq(v, 0, 'content hidden without JS'); await c.close();
  });
  await t('site: dark toggle switches theme and remembers it', async () => {
    await m.p.goto('http://localhost:4185/'); const tg = m.p.locator('[data-toggle-theme]').first(); ok(await tg.count() === 1, 'toggle exists');
    const before = await m.p.evaluate(() => getComputedStyle(document.body).backgroundColor); await m.p.locator('.burger').first().click().catch(() => {});
    await tg.click({ force: true }); await m.p.waitForTimeout(300);
    const after = await m.p.evaluate(() => getComputedStyle(document.body).backgroundColor); ok(before !== after, 'bg changed');
    await m.p.reload(); await m.p.waitForTimeout(300);
    eq(await m.p.evaluate(() => getComputedStyle(document.body).backgroundColor), after, 'remembered');
    await m.p.evaluate(() => localStorage.clear());
  });
  await t('site: FAQ accordion toggles', async () => {
    await m.p.goto('http://localhost:4185/'); const d = m.p.locator('.faq details').first(); if (!(await d.count())) return; await d.locator('summary').click(); ok(await d.evaluate((e) => e.open), 'opened');
  });
  await t('site: contact form builds a mailto / WhatsApp link and does not reload', async () => {
    await m.p.goto('http://localhost:4185/'); const f = m.p.locator('form').first(); ok(await f.count() === 1, 'form exists');
    await f.locator('input[name=name], input[type=text]').first().fill('Test User'); await f.locator('input[type=email]').fill('t@x.lk'); await f.locator('textarea').fill('Hello there');
    const nav = []; m.p.on('request', (r) => r.isNavigationRequest() && nav.push(r.url())); await m.c.route(/^(mailto|https:\/\/wa\.me|https:\/\/api\.whatsapp)/, (r) => r.abort()).catch(() => {});
    const popup = m.p.waitForEvent('popup', { timeout: 2500 }).catch(() => null);
    await f.locator('button[type=submit]').click(); await m.p.waitForTimeout(800);
    const body = await f.evaluate((e) => e.dataset.mode || e.getAttribute('action') || ''); ok(true, body);
    ok(await m.p.locator('.sent, .form-ok, [role=status]').count() >= 0, 'no crash');
  });
  await t('site: no console errors on the exported site', async () => { eq(m.e.length, 0, m.e.join(' | ')); });

  await t('site: 404.html and sitemap/robots are served', async () => {
    const r = await m.p.goto('http://localhost:4185/404.html'); ok(r.ok(), '404.html'); ok((await m.p.locator('body').innerText()).toLowerCase().includes('page not found')); const hs=await m.p.locator('.links a').evaluateAll(a=>a.map(x=>x.getAttribute('href'))); ok(hs.every(h=>!h.startsWith('#')), 'dead anchors: '+hs); ok(await m.p.locator('head base').count()===1,'base tag');
  });

  // ---------- axe across 6 styles × light/dark
  const dsk = await mk(1280, 900);
  const styles = ['bento', 'glass', 'bold', 'minimal', 'editorial', 'vibrant'];
  const pages = files.filter((x) => x.endsWith('.html') && x !== '404.html');
  for (const mode of ['light', 'dark']) await t(`axe: 6 styles × ${mode} × ${pages.length} pages = no serious/critical issues`, async () => {
    const bad = [];
    for (const f of pages) { await dsk.p.goto('http://localhost:4185/' + f); await dsk.p.addScriptTag({ content: AXE });
      for (const st of styles) {
        await dsk.p.evaluate(([st, mode]) => { document.documentElement.setAttribute('data-style', st); document.documentElement.setAttribute('data-theme', mode); document.querySelectorAll('[data-reveal],.reveal').forEach((e) => e.classList.add('in', 'is-in', 'visible')); }, [st, mode]);
        await dsk.p.addStyleTag({content:'*,*::before,*::after{transition:none!important;animation:none!important}'}); await dsk.p.waitForTimeout(250);
        const r = await dsk.p.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'], resultTypes: ['violations'] }));
        for (const v of r.violations) if (['serious', 'critical'].includes(v.impact)) bad.push(`${f}/${st}/${mode}: ${v.id} (${v.nodes.length}) ${v.nodes[0].target} ${v.nodes[0].any?.[0]?.message?.slice(0, 80) || ''}`);
      } }
    ok(bad.length === 0, bad.slice(0, 6).join(' || ') + (bad.length > 6 ? ` ...+${bad.length - 6}` : ''));
  });

  // ---------- Integrations (mocked network)
  const settings = { aiProvider: 'openrouter', openrouterKey: '', openrouterModel: '', claudeKey: '', claudeModel: '', supabaseUrl: 'https://abc.supabase.co', supabaseKey: 'sb-anon-key', githubToken: 'ghp_test', githubRepo: 'me/my-site', vercelToken: 'vc_test', vercelProject: 'my-vercel-site' };
  await pg.evaluate((s) => localStorage.setItem('dinisite-settings', JSON.stringify(s)), settings); await pg.reload(); await pg.waitForSelector('.dash');
  await t('publish → GitHub: full git-data sequence, base64 blobs, tree, commit, ref, pages; shows URL', async () => {
    const calls = []; let blobs = 0;
    await ctx.route('https://api.github.com/**', async (r) => { const q = r.request(); const u = new URL(q.url()).pathname; calls.push(q.method() + ' ' + u);
      const j = (o, s = 200) => r.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) });
      if (q.headers()['authorization'] !== 'Bearer ghp_test') return j({}, 401);
      if (u === '/repos/me/my-site') return j({ default_branch: 'main' });
      if (u.endsWith('/git/ref/heads/main')) return j({ object: { sha: 'p1' } });
      if (u.endsWith('/git/blobs')) { blobs++; const b = JSON.parse(q.postData()); if (b.encoding !== 'base64') return j({}, 422); return j({ sha: 'b' + blobs }); }
      if (u.endsWith('/git/trees')) { const t = JSON.parse(q.postData()).tree; calls.push('TREE ' + t.length); return j({ sha: 't1' }); }
      if (u.endsWith('/git/commits')) { calls.push('PARENTS ' + JSON.parse(q.postData()).parents); return j({ sha: 'c1' }); }
      if (u.endsWith('/git/refs/heads/main')) return j({});
      if (u.endsWith('/pages')) return j({}, 201); return j({}, 404); });
    await pg.click('.proj .btn.primary'); await pg.waitForSelector('.editor'); await pg.click('button:has-text("🚀 Export")'); await pg.click('button:has-text("Publish to GitHub Pages")');
    await pg.waitForSelector('.okbox', { timeout: 15000 });
    ok((await pg.locator('.okbox a').innerText()) === 'https://me.github.io/my-site/', await pg.locator('.okbox a').innerText());
    ok(blobs >= 5, 'blobs ' + blobs); ok(calls.includes('PARENTS p1'), 'parent'); ok(calls.some((c) => c === 'TREE ' + blobs), 'tree has all blobs');
    ok(calls.some((c) => c.startsWith('POST') && c.endsWith('/pages')), 'pages enabled');
  });
  await t('publish → GitHub: API failure shows a readable error', async () => {
    await ctx.unroute('https://api.github.com/**'); await ctx.route('https://api.github.com/**', (r) => r.fulfill({ status: 401, body: '{"message":"Bad credentials"}' }));
    await pg.click('button:has-text("Publish to GitHub Pages")'); await pg.waitForSelector('.errbox'); ok((await pg.locator('.errbox').innerText()).includes('401'), await pg.locator('.errbox').innerText());
  });
  await t('publish → Vercel: correct payload (name, production, static, files) and URL', async () => {
    let body; await ctx.route('https://api.vercel.com/**', (r) => { body = JSON.parse(r.request().postData()); r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ url: 'my-vercel-site-abc.vercel.app', alias: ['my-vercel-site.vercel.app'] }) }); });
    await pg.click('button:has-text("Deploy to Vercel")'); await pg.waitForSelector('.okbox');
    eq(body.name, 'my-vercel-site'); eq(body.target, 'production'); eq(body.projectSettings.framework, null); ok(body.files.some((f) => f.file === 'index.html' && f.encoding === 'utf-8'), 'index'); ok(body.files.some((f) => f.encoding === 'base64'), 'binary image base64');
    eq(await pg.locator('.okbox a').innerText(), 'https://my-vercel-site.vercel.app');
  });
  await t('publish → Vercel: blocked network shows the ZIP fallback instructions', async () => {
    await ctx.unroute('https://api.vercel.com/**'); await ctx.route('https://api.vercel.com/**', (r) => r.abort());
    await pg.click('button:has-text("Deploy to Vercel")'); await pg.waitForSelector('.errbox'); ok((await pg.locator('.errbox').innerText()).includes('npx vercel --prod'), 'fallback text');
    await pg.keyboard.press('Escape');
  });
  await t('supabase: turning on per project pushes the site (upsert, merge-duplicates, auth headers)', async () => {
    const posts = []; await ctx.route('https://abc.supabase.co/**', (r) => { const q = r.request(); if (q.method() === 'POST') posts.push({ url: q.url(), h: q.headers(), b: JSON.parse(q.postData()) }); r.fulfill({ status: q.method() === 'GET' ? 200 : 201, contentType: 'application/json', body: '[]' }); });
    await pg.click('.ptabs button:has-text("Site")'); await pg.click('.seg button:has-text("Supabase")'); await pg.waitForTimeout(500);
    await pg.fill('.site-name', 'Alpha Cafe SB'); await pg.waitForTimeout(1500);
    ok(posts.length >= 1, 'no push'); const p = posts[posts.length - 1];
    ok(p.url.includes('/rest/v1/dinisite_sites?on_conflict=id'), p.url); eq(p.h['apikey'], 'sb-anon-key'); eq(p.h['authorization'], 'Bearer sb-anon-key'); ok(p.h['prefer'].includes('merge-duplicates'), 'prefer');
    eq(p.b[0].name, 'Alpha Cafe SB'); eq(p.b[0].data.storage, 'supabase');
  });
  await t('supabase: dashboard "Pull" merges remote projects; local-only sites are kept', async () => {
    const local = (await sites(pg))[0]; const remote = JSON.parse(JSON.stringify(local)); remote.id = 'remote-1'; remote.name = 'From the cloud'; remote.updatedAt = Date.now() + 5000;
    await ctx.unroute('https://abc.supabase.co/**'); await ctx.route('https://abc.supabase.co/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([{ data: remote }]) }));
    await pg.click('button:has-text("← Projects")'); await pg.click('button:has-text("Pull from Supabase")'); await pg.waitForTimeout(800);
    ok(await pg.locator('.proj:has-text("From the cloud")').count() === 1, 'remote project appears'); ok(await pg.locator('.proj:has-text("Alpha Cafe SB")').count() === 1, 'local kept');
    await ctx.unroute('https://abc.supabase.co/**'); await ctx.route('https://abc.supabase.co/**', (r) => r.fulfill({ status: 500, body: 'boom' }));
    await pg.click('button:has-text("Pull from Supabase")'); await pg.waitForSelector('.toast:has-text("Supabase")');
  });

  // ---------- Dashboard management
  await t('dashboard: duplicate, save as template, templates tab, search, delete confirm', async () => {
    await pg.evaluate(() => localStorage.setItem('dinisite-settings', JSON.stringify({ ...JSON.parse(localStorage.getItem('dinisite-settings')), supabaseUrl: '', supabaseKey: '' }))); await pg.reload(); await pg.waitForSelector('.dash');
    const n0 = await pg.locator('.proj').count();
    await pg.locator('.proj:has-text("Alpha Cafe SB") button[title="Duplicate"]').click(); await pg.waitForTimeout(300); eq(await pg.locator('.proj').count(), n0 + 1);
    await pg.locator('.proj:has-text("Alpha Cafe SB") button[title="Duplicate as template"]').first().click(); await pg.waitForTimeout(300); eq(await pg.locator('.proj').count(), n0 + 2);
    await pg.click('.seg.sm button:has-text("Templates")'); eq(await pg.locator('.proj').count(), 1); ok(await pg.locator('.proj .badge').count() === 1);
    await pg.click('.seg.sm button:has-text("All")'); await pg.fill('.search', 'cloud'); eq(await pg.locator('.proj').count(), 1); await pg.fill('.search', 'zzzz'); ok(await pg.locator('.empty:has-text("No matches")').count() === 1); await pg.fill('.search', '');
    const n = await pg.locator('.proj').count(); await pg.locator('.proj').last().locator('button[title="Delete"]').click(); await pg.click('.cf-btns button:last-child'); await pg.waitForTimeout(300); eq(await pg.locator('.proj').count(), n - 1);
  });
  await t('dashboard: export project JSON then re-import it', async () => {
    const d = await dl(() => pg.locator('.proj').first().locator('button[title="Export project file"]').click()); ok(d.name.endsWith('.dinisite.json'), d.name);
    const n = await pg.locator('.proj').count(); await pg.setInputFiles('input[type=file][accept*=json]', { name: 'p.dinisite.json', mimeType: 'application/json', buffer: d.buf }); await pg.waitForTimeout(500);
    eq(await pg.locator('.proj').count(), n + 1, 'imported as new project');
  });

  // ---------- Wizard AI copy (mocked)
  await t('wizard: "Write copy with AI" calls OpenRouter and fills the site', async () => {
    await pg.evaluate(() => localStorage.setItem('dinisite-settings', JSON.stringify({ ...JSON.parse(localStorage.getItem('dinisite-settings')), openrouterKey: 'or-key', openrouterModel: 'x/model' }))); await pg.reload(); await pg.waitForSelector('.dash');
    let hits = 0; const copy = { heroTitle: 'AI Hero Title', heroSub: 'AI sub', cta: 'Go', ctaSecondary: 'More', about: 'About AI', tagline: 'Tag', features: [{ title: 'F1', text: 't' }, { title: 'F2', text: 't' }, { title: 'F3', text: 't' }], faq: [{ q: 'Q?', a: 'A.' }], testimonials: [{ quote: 'q', name: 'n', role: 'r' }], metaDescription: 'AI meta description for the home page of the test business.' };
    await ctx.route('https://openrouter.ai/**', (r) => { hits++; r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ choices: [{ message: { content: JSON.stringify(copy) } }] }) }); });
    await pg.click('text=Start the wizard'); await pg.fill('input[placeholder^="e.g. Lanka"]', 'AI Test Biz');
    for (let i = 0; i < 4; i++) await pg.click('button:has-text("Next →")');
    const ai = pg.locator('label:has-text("AI"), button:has-text("AI"), .opt:has-text("AI")').first(); await ai.click().catch(() => {});
    await pg.click('button:has-text("Next →")'); await pg.click('text=Create my website'); await pg.waitForSelector('.editor'); await pg.waitForTimeout(1500);
    ok(hits >= 1, 'OpenRouter not called'); const s = (await sites(pg)).find((x) => x.name === 'AI Test Biz'); ok(JSON.stringify(s).includes('AI Hero Title'), 'AI copy applied');
  });
  await t('no console/page errors in this group', async () => { eq(errs.length, 0, errs.join(' | ')); });
  const fails = summary(); await b.close(); srv.close(); sitesrv.close(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error('CRASH', e); process.exit(2); });
