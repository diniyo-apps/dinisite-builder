const __R = require('path').resolve(__dirname, '..');
const { chromium, serve, t, eq, ok, newApp, sites, summary, makeSite, order } = require('./h.cjs');
const S = __dirname + '/fixtures';
(async () => {
  const srv = await serve((process.env.DIST || __R + '/dist'), 4181);
  const b = await chromium.launch();
  const { ctx, pg, errs } = await newApp(b, 4181);
  await pg.evaluate(() => localStorage.setItem('dinisite-settings', JSON.stringify({ aiProvider: 'openrouter', openrouterKey: 'sk-or-T', openrouterModel: 'test/model', claudeKey: 'sk-ant-T', claudeModel: 'claude-test' })));
  await pg.reload(); await pg.waitForSelector('.dash');
  await makeSite(pg);
  const fr = pg.frameLocator('iframe[title="Site preview"]');
  const rows = () => pg.locator('.srow').count();
  const cur = async () => { await pg.waitForTimeout(950); return (await sites(pg))[0]; };
  const hero = () => pg.locator('.srow:has(b:text-is("Hero")) .srow-main').first();
  const field = (label) => pg.locator(`.insp .fld:has(> span:text-is("${label}"))`);

  await t('editor: preview renders one element per section', async () => {
    const n = await rows(); eq(await fr.locator('[data-sid]').count(), n, 'sections in preview vs list');
  });
  await t('editor: click section in list selects it and shows inspector', async () => {
    await hero().click(); await pg.waitForSelector('.insp');
    ok((await pg.locator('.insp-h b').innerText()).includes('Hero'));
    ok(await fr.locator('[data-sid].sel').count() === 1, 'selection outline in preview');
  });
  await t('editor: click section in preview selects it', async () => {
    await fr.locator('section.sec-bento').first().click({ position: { x: 5, y: 5 } });
    await pg.waitForFunction(() => document.querySelector('.insp-h b')?.textContent.includes('Features'), null, { timeout: 3000 }).catch(() => {});
    ok((await pg.locator('.insp-h b').innerText()).includes('Bento'), 'inspector shows bento');
  });
  await t('editor: inline text edit in preview updates list + data', async () => {
    await hero().click();
    await fr.locator('h1').first().evaluate((el) => { el.focus(); el.innerText = 'Inline edit works'; el.blur(); });
    await pg.waitForTimeout(400);
    ok((await pg.locator('.srow:has(b:text-is("Hero")) small').innerText()).includes('Inline edit works'), 'list subtitle');
    const s = await cur(); eq(s.pages[0].sections.find((x) => x.type === 'hero').props.title, 'Inline edit works');
  });
  await t('editor: focus+blur on uppercase text does NOT rewrite it; typing keeps case', async () => {
    const before = await cur();
    const bento0 = before.pages[0].sections.find((x) => x.type === 'bento').props;
    const hero0 = before.pages[0].sections.find((x) => x.type === 'hero').props;
    for (const sel of ['.sec-bento .eyebrow', '.sec-bento h2', '.hero h1']) await fr.locator(sel).first().evaluate((el) => { el.focus(); el.blur(); });
    let after = await cur();
    eq(after.pages[0].sections.find((x) => x.type === 'bento').props.eyebrow, bento0.eyebrow, 'eyebrow unchanged');
    eq(after.pages[0].sections.find((x) => x.type === 'bento').props.title, bento0.title, 'bento title unchanged');
    eq(after.pages[0].sections.find((x) => x.type === 'hero').props.title, hero0.title, 'hero title unchanged');
    await fr.locator('.sec-bento .eyebrow').first().click(); await pg.keyboard.press('End'); await pg.keyboard.type(' plus'); await pg.keyboard.press('Escape');
    after = await cur();
    eq(after.pages[0].sections.find((x) => x.type === 'bento').props.eyebrow, bento0.eyebrow + ' plus', 'typed text keeps its case');
  });
  await t('editor: inspector textarea edit updates preview', async () => {
    await hero().click();
    await field('Headline').locator('textarea').fill('From the panel');
    await pg.waitForTimeout(400);
    ok((await fr.locator('h1').first().innerText()).toLowerCase().includes('from the panel'));
  });
  await t('editor: select field changes hero layout', async () => {
    await hero().click();
    await field('Layout').locator('select').selectOption('split');
    await pg.waitForTimeout(400);
    eq(await fr.locator('.hero-split').count(), 1);
  });
  await t('editor: list editor add / edit / reorder / delete items', async () => {
    await pg.locator('.srow:has(b:text-is("Bento grid")) .srow-main').click();
    const items = () => fr.locator('.tile').count();
    const n0 = await items();
    await pg.click('button:has-text("＋ Add tile")'); await pg.waitForTimeout(350);
    eq(await items(), n0 + 1, 'added');
    await pg.locator('.li.open .fld:has(> span:text-is("Title")) input').fill('Brand new tile'); await pg.waitForTimeout(350);
    ok((await fr.locator('.tile').last().innerText()).includes('Brand new tile'), 'edited');
    await pg.locator('.li.open .li-a button[title="Up"]').click(); await pg.waitForTimeout(350);
    ok((await fr.locator('.tile').nth(n0 - 1).innerText()).includes('Brand new tile'), 'moved up');
    await pg.locator('.li.open .li-a button[title="Delete"]').click(); await pg.click('.cf-btns button:last-child'); await pg.waitForTimeout(350);
    eq(await items(), n0, 'deleted');
  });
  await t('editor: Visible toggle hides a section from the preview', async () => {
    await pg.locator('.srow:has(b:text-is("Numbers")) .srow-main').click();
    const n0 = await fr.locator('[data-sid]').count();
    await pg.locator('.insp-actions .switch').click(); await pg.waitForTimeout(400);
    eq(await fr.locator('[data-sid]').count(), n0 - 1);
    ok(await pg.locator('.srow.hidden').count() === 1, 'row marked hidden');
    await pg.locator('.insp-actions .switch').click(); await pg.waitForTimeout(400);
    eq(await fr.locator('[data-sid]').count(), n0);
  });
  await t('editor: move up/down buttons reorder sections', async () => {
    const o0 = await order(pg);
    await pg.locator('.srow:has(b:text-is("About")) .srow-main').click();
    await pg.locator('.insp-h button[title="Move down"]').click(); await pg.waitForTimeout(300);
    const o1 = await order(pg);
    const i = o0.indexOf('About'); eq(o1[i + 1], 'About', 'moved down'); 
    await pg.locator('.insp-h button[title="Move up"]').click(); await pg.waitForTimeout(300);
    eq((await order(pg)).join(), o0.join(), 'moved back');
  });
  await t('editor: duplicate and delete section (inspector)', async () => {
    const n0 = await rows();
    await pg.locator('.srow:has(b:text-is("Testimonials")) .srow-main').click();
    await pg.locator('.insp-h button[title="Duplicate"]').click(); await pg.waitForTimeout(300);
    eq(await rows(), n0 + 1, 'duplicated');
    await pg.locator('.insp-h button[title="Delete"]').click(); await pg.click('.cf-btns button:last-child'); await pg.waitForTimeout(300);
    eq(await rows(), n0, 'deleted');
  });
  await t('editor: preview floating toolbar actions (up, dup, delete)', async () => {
    await pg.locator('.srow:has(b:text-is("Call to action")) .srow-main').click(); await pg.waitForTimeout(400);
    const n0 = await rows();
    await fr.locator('#ds-tb button[data-a="dup"]').click(); await pg.waitForTimeout(350);
    eq(await rows(), n0 + 1, 'dup via toolbar');
    await fr.locator('#ds-tb button[data-a="del"]').click(); await pg.click('.cf-btns button:last-child'); await pg.waitForTimeout(350);
    eq(await rows(), n0, 'del via toolbar');
  });
  await t('editor: undo / redo via buttons and keyboard', async () => {
    const n0 = await rows();
    await pg.locator('.srow:has(b:text-is("Numbers")) .srow-main').click();
    await pg.locator('.insp-h button[title="Delete"]').click(); await pg.click('.cf-btns button:last-child'); await pg.waitForTimeout(250);
    eq(await rows(), n0 - 1);
    await pg.click('button[title="Undo (Ctrl+Z)"]'); await pg.waitForTimeout(250);
    eq(await rows(), n0, 'undo button');
    await pg.click('button[title="Redo (Ctrl+Y)"]'); await pg.waitForTimeout(250);
    eq(await rows(), n0 - 1, 'redo button');
    await pg.locator('.ed-left').click({ position: { x: 5, y: 600 } });
    await pg.keyboard.press('Control+z'); await pg.waitForTimeout(250);
    eq(await rows(), n0, 'ctrl+z');
    await pg.keyboard.press('Control+y'); await pg.waitForTimeout(250);
    eq(await rows(), n0 - 1, 'ctrl+y');
    await pg.keyboard.press('Control+z'); await pg.waitForTimeout(250);
  });
  await t('editor: drag-and-drop reorders sections', async () => {
    const o0 = await order(pg);
    const grips = pg.locator('.srow .grip');
    const a = await grips.nth(2).boundingBox(), c = await grips.nth(5).boundingBox();
    await pg.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await pg.mouse.down();
    await pg.mouse.move(a.x + 8, a.y + 20, { steps: 4 });
    await pg.mouse.move(c.x + c.width / 2, c.y + c.height / 2 + 10, { steps: 12 });
    await pg.mouse.up(); await pg.waitForTimeout(400);
    const o1 = await order(pg);
    ok(o0.join() !== o1.join(), 'order changed'); eq(o1.length, o0.length);
    eq(o1[5], o0[2], 'dragged item landed at target index');
  });
  await t('editor: all 14 block types can be added and render', async () => {
    const labels = ['Navigation','Hero','Moving text','Features','Bento grid','About','Numbers','Services & pricing','Testimonials','Gallery','FAQ','Call to action','Contact form','Footer'];
    for (const l of labels) {
      const n0 = await rows();
      await pg.click('button:has-text("＋ Add")');
      await pg.click(`.block-card:has(b:text-is("${l}"))`); await pg.waitForTimeout(250);
      ok((await rows()) === n0 + 1, 'row added for ' + l);
    }
    await pg.waitForTimeout(400);
    eq(await fr.locator('[data-sid]').count(), await rows(), 'preview has all');
  });
  await t('editor: device switcher shows TRUE desktop/tablet/mobile widths (scaled to fit)', async () => {
    for (const [d, w] of [['tablet', 820], ['mobile', 390], ['desktop', 1280]]) {
      await pg.click(`button[title="${d}"]`); await pg.waitForTimeout(500);
      const iw = await fr.locator('html').evaluate(() => window.innerWidth);
      eq(iw, w, d + ' inner width');
      const bw = (await pg.locator('.canvas-in').boundingBox()).width;
      ok(bw <= 800, 'fits the panel: ' + bw);
    }
    const nav = await fr.locator('.links').first().isVisible(); ok(nav, 'desktop preview shows the full menu (no burger)');
  });
  await t('images: upload converts to WebP, resizes and shrinks', async () => {
    await hero().click(); await pg.waitForSelector('.insp');
    const picker = pg.locator('.insp .fld:has(> span:text-is("Image")) .imgpick');
    await picker.locator('input[type=file]').setInputFiles(S + '/big.jpg');
    await pg.waitForFunction(() => document.querySelector('.thumb')?.style.backgroundImage.includes('data:image'), null, { timeout: 15000 });
    const s = await cur(); const img = s.pages[0].sections.find((x) => x.type === 'hero').props.image;
    ok(img.startsWith('data:image/webp'), 'webp: ' + img.slice(0, 30));
    const bytes = Math.round((img.length - img.indexOf(',') - 1) * 3 / 4);
    ok(bytes < 4067781 / 4, 'under a quarter of the 4MB original: ' + bytes);
    const dims = await pg.evaluate((u) => new Promise((r) => { const i = new Image(); i.onload = () => r([i.naturalWidth, i.naturalHeight]); i.src = u; }), img);
    ok(dims[0] <= 1600 && dims[0] > 1000, 'resized to <=1600 wide: ' + dims);
    ok(await fr.locator('.hero img').count() >= 1, 'img shown in preview');
  });
  await t('images: Remove clears it; clicking placeholder in preview opens file chooser', async () => {
    await pg.locator('.insp .imgpick button:has-text("Remove")').click(); await pg.click('.cf-btns button:last-child'); await pg.waitForTimeout(400);
    eq(await fr.locator('.hero .media .ph').count() >= 1, true, 'placeholder back');
    const [fc] = await Promise.all([pg.waitForEvent('filechooser', { timeout: 4000 }), fr.locator('.hero .media').first().click()]);
    await fc.setFiles(S + '/big.jpg');
    await pg.waitForFunction(() => true); await pg.waitForTimeout(2500);
    ok(await fr.locator('.hero img').count() >= 1, 'jpg uploaded via preview');
  });
  await t('persistence: edits survive a page reload', async () => {
    const s0 = await cur(); await pg.reload(); await pg.waitForSelector('.dash');
    await pg.click('.proj-thumb'); await pg.waitForSelector('.editor');
    await fr.locator('[data-sid]').first().waitFor();
    eq((await order(pg)).length > 5, true); eq(await pg.locator('.site-name').inputValue(), 'Edit Test');
    const s1 = await cur(); eq(JSON.stringify(s1.pages), JSON.stringify(s0.pages), 'pages identical after reload');
  });
  await t('AI rewrite (OpenRouter): sends key + model, applies result, undo works', async () => {
    let req = null;
    await ctx.route('https://openrouter.ai/api/v1/chat/completions', async (r) => {
      req = { h: r.request().headers(), b: r.request().postDataJSON() };
      const user = req.b.messages[1].content; const j = JSON.parse(user.slice(user.indexOf('{')));
      const out = {}; for (const k of Object.keys(j)) out[k] = 'AI ' + j[k];
      await r.fulfill({ json: { choices: [{ message: { content: '```json\n' + JSON.stringify(out) + '\n```' } }] } });
    });
    await pg.locator('.srow:has(b:text-is("About")) .srow-main').first().click();
    await pg.click('button:has-text("✨ Rewrite with AI")'); await pg.waitForSelector('.modal');
    await pg.click('.modal button:has-text("Rewrite")');
    await pg.waitForSelector('.modal', { state: 'detached', timeout: 6000 });
    eq(req.h.authorization, 'Bearer sk-or-T'); eq(req.b.model, 'test/model');
    await pg.waitForTimeout(400);
    ok((await fr.locator('.sec-about h2').first().innerText()).startsWith('AI '), 'text replaced in preview');
    await pg.click('button[title="Undo (Ctrl+Z)"]'); await pg.waitForTimeout(300);
    ok(!(await fr.locator('.sec-about h2').first().innerText()).startsWith('AI '), 'undo restores');
  });
  await t('AI rewrite (Claude): uses x-api-key and browser-access header', async () => {
    await pg.evaluate(() => { const s = JSON.parse(localStorage.getItem('dinisite-settings')); s.aiProvider = 'claude'; localStorage.setItem('dinisite-settings', JSON.stringify(s)); });
    await pg.reload(); await pg.waitForSelector('.dash'); await pg.click('.proj-thumb'); await pg.waitForSelector('.editor');
    let req = null;
    await ctx.route('https://api.anthropic.com/v1/messages', async (r) => {
      req = { h: r.request().headers(), b: r.request().postDataJSON() };
      const j = JSON.parse(req.b.messages[0].content.slice(req.b.messages[0].content.indexOf('{')));
      const out = {}; for (const k of Object.keys(j)) out[k] = 'CL ' + j[k];
      await r.fulfill({ json: { content: [{ type: 'text', text: JSON.stringify(out) }] } });
    });
    await pg.locator('.srow:has(b:text-is("Call to action")) .srow-main').first().click();
    await pg.click('button:has-text("✨ Rewrite with AI")'); await pg.click('.modal button:has-text("Rewrite")');
    await pg.waitForSelector('.modal', { state: 'detached', timeout: 6000 });
    eq(req.h['x-api-key'], 'sk-ant-T'); eq(req.h['anthropic-version'], '2023-06-01'); eq(req.h['anthropic-dangerous-direct-browser-access'], 'true'); eq(req.b.model, 'claude-test');
  });
  await t('AI rewrite: API error is shown, nothing changes', async () => {
    await ctx.unroute('https://api.anthropic.com/v1/messages');
    await ctx.route('https://api.anthropic.com/v1/messages', (r) => r.fulfill({ status: 401, body: '{"error":"bad key"}' }));
    await pg.locator('.srow:has(b:text-is("FAQ")) .srow-main').first().click();
    await pg.click('button:has-text("✨ Rewrite with AI")'); await pg.click('.modal button:has-text("Rewrite")');
    await pg.waitForSelector('.errbox'); ok((await pg.locator('.errbox').innerText()).includes('401'));
    await pg.keyboard.press('Escape');
  });
  await t('AI rewrite: no key shows a warning and disables the button', async () => {
    await pg.evaluate(() => localStorage.setItem('dinisite-settings', JSON.stringify({ aiProvider: 'claude', claudeKey: '' })));
    await pg.reload(); await pg.waitForSelector('.dash'); await pg.click('.proj-thumb'); await pg.waitForSelector('.editor');
    await pg.locator('.srow:has(b:text-is("FAQ")) .srow-main').first().click();
    await pg.click('button:has-text("✨ Rewrite with AI")');
    ok(await pg.locator('.warnbox').isVisible()); ok(await pg.locator('.modal button:has-text("Rewrite")').isDisabled());
    await pg.keyboard.press('Escape');
  });
  await t('editor: no console/page errors in this group', async () => { eq(errs.length, 0, errs.join(' | ')); });
  const fails = summary(); await b.close(); srv.close(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error('CRASH', e); process.exit(2); });
