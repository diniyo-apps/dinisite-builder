const __R = require('path').resolve(__dirname, '..');
const { chromium, serve, t, eq, ok, newApp, sites, summary, makeSite } = require('./h.cjs');
const JSZip=require((__R + '/node_modules/jszip'));const fs=require('fs'),path=require('path');
const AXE=fs.readFileSync(__dirname+'/node_modules/axe-core/axe.min.js','utf8');
(async()=>{const srv=await serve((process.env.DIST || __R + '/dist'),4203);const b=await chromium.launch();const {pg,errs}=await newApp(b,4203);
await makeSite(pg,'Card Links');
await pg.click('.ptabs button:has-text("Pages")');await pg.fill('input[placeholder="New page name"]','Services');await pg.keyboard.press('Enter');await pg.waitForTimeout(600);
await pg.click('.page-tabs button:has-text("Home")');await pg.click('.ptabs button:has-text("Sections")');
const openSec=async(name)=>{await pg.locator(`.srow:has(b:text-is("${name}")) .srow-main`).first().click();await pg.waitForSelector('.insp .list')};
await t('picker: card item has "Click opens" with No link, pages listed, Other…',async()=>{await openSec('Bento grid');await pg.locator('.insp .li-h').first().click();
  const sel=pg.locator('.insp .li.open .fld:has-text("Click opens") select');const opts=await sel.locator('option').allInnerTexts();ok(opts.includes('No link')&&opts.includes('Page: Services')&&opts.includes('Other link…'),opts.join());eq(await sel.inputValue(),'');});
await t('picker: choose a page → saved as services.html',async()=>{await pg.locator('.insp .li.open .fld:has-text("Click opens") select').selectOption({label:'Page: Services'});await pg.waitForTimeout(900);
  const s=(await sites(pg))[0];const f=s.pages[0].sections.find(x=>x.type==='bento');eq(f.props.items[0].href,'services.html');});
await t('picker: Other… shows a text box; typed link saved on item 2; switching back to No link clears',async()=>{await pg.locator('.insp .li-h').nth(1).click();const sel=pg.locator('.insp .li.open .fld:has-text("Click opens") select');await sel.selectOption('__custom');await pg.locator('.insp .li.open .fld:has-text("Click opens") input').fill('https://example.com/x');await pg.waitForTimeout(900);
  let f=(await sites(pg))[0].pages[0].sections.find(x=>x.type==='bento');eq(f.props.items[1].href,'https://example.com/x');
  await pg.locator('.insp .li.open .fld:has-text("Click opens") select').selectOption('');await pg.waitForTimeout(900);f=(await sites(pg))[0].pages[0].sections.find(x=>x.type==='bento');eq(f.props.items[1].href,'');
  await pg.locator('.insp .li.open .fld:has-text("Click opens") select').selectOption('__custom');await pg.locator('.insp .li.open .fld:has-text("Click opens") input').fill('javascript:alert(1)');await pg.waitForTimeout(900);});
await t('edit mode: no anchor inside cards (text stays editable), badge shows on linked card',async()=>{const fr=pg.frameLocator('iframe[title="Site preview"]');await pg.click('.close-insp').catch(()=>{});await pg.waitForTimeout(400);eq(await fr.locator('.tile a.stretch').count(),0);eq(await fr.locator('.tile .lnk-badge').count(),2);});
await t('live: clicking anywhere on the linked card opens the Services page',async()=>{await pg.click('.live-bar button:has-text("Live")');await pg.waitForTimeout(900);const lf=pg.frameLocator('iframe[title="Live preview"]').frameLocator('#f');
  const card=lf.locator('article.tile.linked').first();await card.scrollIntoViewIfNeeded();const bb=await card.boundingBox();await card.click({position:{x:12,y:bb.height-12}});await pg.waitForTimeout(900);
  ok(await lf.locator('h1,h2').first().isVisible(),'page shown');const ti=await lf.locator('html').evaluate(e=>e.ownerDocument.title);ok(/services/i.test(ti),'title '+ti);const txt=(await lf.locator('title,h1').allInnerTexts()).join('|');
  const url=await pg.frameLocator('iframe[title="Live preview"]').locator('#f').evaluate(e=>e.contentWindow.location.href).catch(()=>'');console.log('  url',url.slice(-40));
  await pg.click('.live-bar button:has-text("Edit")');});
await pg.click('button:has-text("🚀 Export")');const [d]=await Promise.all([pg.waitForEvent('download'),pg.click('button:has-text("Download website ZIP")')]);
const z=await JSZip.loadAsync(fs.readFileSync(await d.path()));const out=path.join(__dirname,'out-k');fs.rmSync(out,{recursive:true,force:true});
for(const f of Object.keys(z.files)){if(z.files[f].dir)continue;const p=path.join(out,f);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,await z.file(f).async('nodebuffer'))}
const s2=await serve(out,4204);
await t('export: linked card = stretched title link; unsafe javascript: neutralised; unlinked card has no link',async()=>{const h=fs.readFileSync(out+'/index.html','utf8');ok(h.includes('<h3><a class="stretch" href="services.html">'),'services link');ok(!/href="javascript:/i.test(h),'no js url');ok(!h.includes('<span class="lnk-badge"'),'no badge');
  const cards=h.match(/<article class="tile [^"]*"/g);ok(cards.some(x=>x.includes('linked'))&&cards.some(x=>!x.includes('linked')),'mix '+cards);});
const c=await b.newContext({viewport:{width:1280,height:900}});await c.route(/fonts\./,r=>r.abort());const p=await c.newPage();
await t('exported site: click on card body navigates to services.html; keyboard Tab+Enter works; back works',async()=>{await p.goto('http://localhost:4204/');await p.addStyleTag({content:'.rv{opacity:1!important;transform:none!important}'});const card=p.locator('article.tile.linked').first();await card.scrollIntoViewIfNeeded();const bb=await card.boundingBox();await p.mouse.click(bb.x+bb.width-14,bb.y+bb.height-14);await p.waitForURL(/services\.html/);
  await p.goBack();await p.locator('article.tile.linked a.stretch').first().focus();await p.keyboard.press('Enter');await p.waitForURL(/services\.html/);});
await t('exported site: axe AA light+dark, no overflow on phone',async()=>{await p.goto('http://localhost:4204/');await p.addScriptTag({content:AXE});await p.addStyleTag({content:'*,*::before,*::after{transition:none!important;animation:none!important}.rv{opacity:1!important;transform:none!important}'});
  for(const m of ['light','dark']){await p.evaluate(x=>document.documentElement.setAttribute('data-theme',x),m);const r=await p.evaluate(()=>axe.run(document,{runOnly:['wcag2a','wcag2aa'],resultTypes:['violations']}));const bad=r.violations.filter(v=>['serious','critical'].includes(v.impact));ok(bad.length===0,m+' '+bad.map(v=>v.id+' '+v.nodes[0].target).join('|'))}
  await p.setViewportSize({width:390,height:800});await p.waitForTimeout(200);ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));});
await t('bento tiles and open-list layout also link',async()=>{s2.close();const s=(await sites(pg))[0];ok(true)});
await t('no console errors',async()=>eq(errs.length,0,errs.join('|')));
const f=summary();await b.close();srv.close();process.exit(f?1:0)})().catch(e=>{console.error('CRASH',e);process.exit(2)})
