const __R = require('path').resolve(__dirname, '..');
const { chromium, serve, t, eq, ok, newApp, sites, summary, makeSite } = require('./h.cjs');
const fs=require('fs');const AXE=fs.readFileSync(__dirname+'/node_modules/axe-core/axe.min.js','utf8');
const JSZip=require((__R + '/node_modules/jszip'));
(async()=>{const srv=await serve((process.env.DIST || __R + '/dist'),4250);const b=await chromium.launch();const {pg,errs}=await newApp(b,4250,{viewport:{width:1440,height:1500}});
await makeSite(pg,'Catalog Test');await pg.waitForTimeout(900);
const PDF=Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF');
fs.writeFileSync('/tmp/Product Catalog 2027.pdf',PDF);fs.writeFileSync('/tmp/evil.html','<script>alert(1)</script>');fs.writeFileSync('/tmp/big.pdf',Buffer.alloc(9*1024*1024,1));fs.writeFileSync('/tmp/prices.csv','a,b\n1,2');
const secs=async()=>(await sites(pg))[0].pages[0].sections;
await t('Downloads block can be added and has default items',async()=>{await pg.locator('.panel-h button.primary').first().click();await pg.locator('.block-card:has-text("Downloads")').first().click();await pg.waitForTimeout(1100);const d=(await secs()).find(s=>s.type==='downloads');ok(d,'added');eq(d.props.items.length,2);});
await t('upload PDF into first item; shows name; HTML and >8MB rejected',async()=>{
  await pg.locator('.srow:has(b:text-is("Downloads")) .srow-main').first().click();await pg.waitForSelector('.insp .list');
  await pg.locator('.insp .li-h').first().click();await pg.waitForSelector('.filepick');
  const inp=pg.locator('.filepick input[type=file]').first();
  await inp.setInputFiles('/tmp/evil.html');await pg.waitForTimeout(300);ok(await pg.locator('.filepick .err').count()>0,'html rejected');
  await inp.setInputFiles('/tmp/big.pdf');await pg.waitForTimeout(600);ok((await pg.locator('.filepick .err').first().innerText()).includes('4 MB'),'big rejected');
  await inp.setInputFiles('/tmp/Product Catalog 2027.pdf');await pg.waitForTimeout(600);ok((await pg.locator('.filebox').first().innerText()).includes('Product Catalog 2027.pdf'),'name shown');await pg.waitForTimeout(900);
  const d=(await secs()).find(s=>s.type==='downloads');ok(/^data:application\/pdf;name=Product%20Catalog%202027\.pdf;base64,/.test(d.props.items[0].file),'stored');});
await t('second item: paste a link',async()=>{await pg.locator('.insp .li-h').nth(1).click();await pg.waitForTimeout(300);
  const box=pg.locator('.li.open .filepick .urlrow input');await box.fill('https://example.com/files/menu.pdf');await pg.locator('.li.open .filepick .urlrow button').click();await pg.waitForTimeout(1100);
  const d=(await secs()).find(s=>s.type==='downloads');eq(d.props.items[1].file,'https://example.com/files/menu.pdf');});
await t('Remove file asks first',async()=>{await pg.locator('.li.open .filepick button:has-text("Remove")').click();await pg.waitForSelector('.confirm');await pg.waitForTimeout(250);await pg.click('.cf-btns button:first-child');await pg.waitForTimeout(300);ok(await pg.locator('.li.open .filepick button:has-text("Remove")').count()>0,'kept');});
await t('preview shows cards with PDF badge and size; live links are download links',async()=>{
  await pg.locator('.live-bar .seg button:has-text("Live")').click();await pg.waitForTimeout(800);
  let fr=null;for(const f of pg.frames()){if(f!==pg.mainFrame()&&await f.locator('.card.dl').count())fr=f;}ok(fr,'frame found: '+pg.frames().length);const dl=fr.locator('.card.dl').first();const tx=await dl.innerText();ok(/PDF/.test(tx)&&/KB/.test(tx),tx);ok(await dl.locator('a[download="Product Catalog 2027.pdf"]').count()===1,'download attr');});
await t('export ZIP: real file in files/, link rewritten, no data: left, link item untouched',async()=>{
  await pg.click('button:has-text("🚀 Export")');const [d]=await Promise.all([pg.waitForEvent('download'),pg.click('button:has-text("Download website ZIP")')]);
  const z=await JSZip.loadAsync(fs.readFileSync(await d.path()));const names=Object.keys(z.files);ok(names.includes('files/Product-Catalog-2027.pdf'),names.filter(n=>n.startsWith('files')).join());
  const bytes=await z.file('files/Product-Catalog-2027.pdf').async('nodebuffer');ok(bytes.equals(PDF),'bytes identical');
  const h=await z.file('index.html').async('string');ok(h.includes('href="files/Product-Catalog-2027.pdf"'),'href');ok(!/data:application/.test(h),'no data uri');ok(h.includes('https://example.com/files/menu.pdf'),'link kept');
  ok(h.length<200000,'html small: '+h.length);await pg.keyboard.press('Escape');});
await t('axe clean light and dark with downloads section',async()=>{
  for(const th of ['light','dark']){await pg.emulateMedia({colorScheme:th});await pg.waitForTimeout(500);
    let fr=null;for(const f of pg.frames()){if(f!==pg.mainFrame()&&await f.locator('.card.dl').count())fr=f;}ok(fr,'frame');
    await fr.addScriptTag({content:AXE});const r=await fr.evaluate(()=>axe.run({runOnly:['wcag2a','wcag2aa'],resultTypes:['violations']}));ok(r.violations.length===0,th+': '+r.violations.map(v=>v.id+':'+v.nodes.length).join());}});
await t('phone: no horizontal overflow',async()=>{await pg.setViewportSize({width:390,height:900});await pg.waitForTimeout(600);const o=await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);ok(o,'page overflow');});
await t('no page errors',async()=>eq(errs.join('|'),''));
await b.close();srv.close();summary();})();
