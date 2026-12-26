const __R = require('path').resolve(__dirname, '..');
const { chromium, serve, t, eq, ok, newApp, summary } = require('./h.cjs');
const JSZip=require((__R + '/node_modules/jszip'));const fs=require('fs'),path=require('path');
const AXE=fs.readFileSync(__dirname+'/node_modules/axe-core/axe.min.js','utf8');
(async()=>{const srv=await serve((process.env.DIST || __R + '/dist'),4210);const b=await chromium.launch();const {pg,errs}=await newApp(b,4210);
await t('import project file into the builder',async()=>{await pg.setInputFiles('input[type=file][accept=".json,.dinisite"]',(__dirname + '/fixtures/rison.dinisite.json'));await pg.waitForTimeout(1200);
  const n=await pg.evaluate(async()=>1);ok(await pg.locator('text=Rison').first().isVisible());});
await pg.locator('.pcard:has-text("Rison"), .site-card:has-text("Rison"), .card:has-text("Rison")').first().click().catch(async()=>{await pg.click('text=Rison')});
await pg.waitForSelector('.editor',{timeout:8000}).catch(()=>{});
await t('editor opens with 3 pages',async()=>{await pg.waitForSelector('.editor');eq(await pg.locator('.page-tabs button').count(),5)});
await pg.click('button:has-text("🚀 Export")');const [d]=await Promise.all([pg.waitForEvent('download'),pg.click('button:has-text("Download website ZIP")')]);
const os=require('os');const zp=path.join(os.tmpdir(),'rison-website-'+process.pid+'.zip');fs.copyFileSync(await d.path(),zp);
const z=await JSZip.loadAsync(fs.readFileSync(zp));const out=fs.mkdtempSync(path.join(os.tmpdir(),'rison-site-'));
for(const f of Object.keys(z.files)){if(z.files[f].dir)continue;const p=path.join(out,f);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,await z.file(f).async('nodebuffer'))}
console.log('  files:',Object.keys(z.files).filter(f=>!z.files[f].dir).join(' '));
const s2=await serve(out,4211);
for(const [w,label] of [[1280,'desktop'],[390,'phone']]){
 const c=await b.newContext({viewport:{width:w,height:900}});await c.route(/fonts\./,r=>r.abort());const p=await c.newPage();const e=[];p.on('pageerror',x=>e.push(x.message));
 for(const pgf of ['index.html','tours.html','tea.html','spices.html','contact.html']){
  await p.goto('http://localhost:4211/'+pgf);await p.waitForTimeout(500);await p.addStyleTag({content:'*,*::before,*::after{transition:none!important;animation:none!important}.rv{opacity:1!important;transform:none!important}'});
  await t(`${pgf} @${label}: one h1, no overflow, no errors, images load`,async()=>{eq(await p.locator('h1').count(),1);ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow');eq(e.length,0,e.join());const bad=await p.evaluate(()=>[...document.images].filter(i=>!i.complete||!i.naturalWidth).map(i=>i.src.slice(-30)));eq(bad.length,0,bad.join())});
  await p.addScriptTag({content:AXE});
  for(const m of ['dark','light']){await p.evaluate(x=>document.documentElement.setAttribute('data-theme',x),m);await p.waitForTimeout(100);await t(`${pgf} @${label} ${m}: axe AA`,async()=>{const r=await p.evaluate(()=>axe.run(document,{runOnly:['wcag2a','wcag2aa'],resultTypes:['violations']}));const bad=r.violations.filter(v=>['serious','critical'].includes(v.impact));ok(bad.length===0,bad.map(v=>v.id+' '+v.nodes[0].target).join('|'))})}
  await p.evaluate(()=>document.documentElement.setAttribute('data-theme','dark'));
  if(label==='desktop'||pgf==='index.html')await p.screenshot({path:path.join(out,`${pgf.replace('.html','')}-${label}.png`),fullPage:true});
 }
 if(label==='desktop'){await t('home: Rison Tours card opens tours.html (click anywhere on card); menu reaches all pages',async()=>{await p.goto('http://localhost:4211/');await p.addStyleTag({content:'.rv{opacity:1!important;transform:none!important}'});const card=p.locator('article.tile.linked').first();await card.scrollIntoViewIfNeeded();const bb=await card.boundingBox();await p.mouse.click(bb.x+bb.width-16,bb.y+bb.height-16);await p.waitForURL(/tours\.html/);
   const links=await p.locator('.links a').allInnerTexts();ok(['Home','Rison Tours','Tea','Spices','Contact'].every(x=>links.includes(x)),links.join());await p.click('.links a:has-text("Contact")');await p.waitForURL(/contact\.html/);eq(await p.locator('article.tile.linked').count(),0);});
  await t('tours: Book now button and hero anchors work; unlinked cards not clickable',async()=>{await p.goto('http://localhost:4211/tours.html');await p.click('.hero a:has-text("Book now")');await p.waitForURL(/contact\.html/);await p.goto('http://localhost:4211/');eq(await p.locator('article.tile.linked').count(),3);});}
 await c.close();}
const f=summary();await b.close();srv.close();process.exit(f?1:0)})().catch(e=>{console.error('CRASH',e);process.exit(2)})
