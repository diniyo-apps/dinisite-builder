const __R = require('path').resolve(__dirname, '..');
const { chromium, serve, t, eq, ok, newApp, summary } = require('./h.cjs');
const JSZip=require((__R + '/node_modules/jszip'));const fs=require('fs');
(async()=>{const srv=await serve((process.env.DIST || __R + '/dist'),4206);const b=await chromium.launch();const {pg,errs}=await newApp(b,4206);
await pg.click('button:has-text("Browse templates")');await pg.click('.tpl[aria-label^="Use Lumen"]');await pg.click('button:has-text("Create website")');await pg.waitForSelector('.editor');
await pg.click('.ptabs button:has-text("Pages")');await pg.fill('input[placeholder="New page name"]','Services');await pg.keyboard.press('Enter');await pg.waitForTimeout(500);await pg.click('.page-tabs button:has-text("Home")');await pg.click('.ptabs button:has-text("Sections")');
await pg.click('button:has-text("＋ Add")');await pg.click('.block-card:has(b:text-is("Features"))');await pg.waitForTimeout(300);await pg.locator('.srow:has(b:text-is("Features")) .srow-main').first().click();await pg.waitForSelector('.insp .list');
for(const variant of ['cards','list']){
 await t('features '+variant+': link set and rendered in export',async()=>{
  const v=pg.locator('.insp .fld:has-text("Layout") select').first();await v.selectOption(variant);await pg.locator('.insp .li-h').first().click();
  await pg.locator('.insp .li.open .fld:has-text("Click opens") select').selectOption({label:'Page: Services'});await pg.waitForTimeout(900);
  await pg.click('button:has-text("🚀 Export")');const [d]=await Promise.all([pg.waitForEvent('download'),pg.click('button:has-text("Download website ZIP")')]);
  const z=await JSZip.loadAsync(fs.readFileSync(await d.path()));const h=await z.file('index.html').async('string');await pg.keyboard.press('Escape');
  ok(h.includes('<a class="stretch" href="services.html">'),'link');ok(variant==='list'?/class="item rv linked"/.test(h):/class="card rv linked"/.test(h),'class');
  await pg.locator('.insp .li-h').first().click().catch(()=>{});});}
await t('no console errors',async()=>eq(errs.length,0,errs.join('|')));
const f=summary();await b.close();srv.close();process.exit(f?1:0)})().catch(e=>{console.error('CRASH',e);process.exit(2)})
