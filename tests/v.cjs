const __R = require('path').resolve(__dirname, '..');
const { chromium, serve, t, eq, ok, newApp, summary } = require('./h.cjs');
const fs=require('fs');const AXE=fs.readFileSync(__dirname+'/node_modules/axe-core/axe.min.js','utf8');
(async()=>{const srv=await serve((process.env.DIST || __R + '/dist'),4221);const b=await chromium.launch();
for(const [w,h] of [[1280,900],[390,800]]){const c=await b.newContext({viewport:{width:w,height:h},permissions:['clipboard-read','clipboard-write']});const pg=await c.newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));await pg.goto('http://localhost:4221/');await pg.waitForSelector('.dash');
 await pg.click('button:has-text("Settings"), button[aria-label*="Settings"], button:has-text("⚙")');await pg.waitForSelector('.modal');
 await t(`${w}: About box shows version, build number and copyright on every settings tab`,async()=>{
  for(const tab of ['AI','Database','Publish']){const tb=pg.locator(`.modal .tabs button:has-text("${tab}")`);if(await tb.count())await tb.first().click();
   const a=pg.locator('.about-box');await a.scrollIntoViewIfNeeded();const txt=await a.innerText();ok(/DiniSite Builder/.test(txt),'name');ok(/Version \d+\.\d+\.\d+ \(build \d{8}\.\d{4}\)/.test(txt),'version: '+txt);ok(txt.includes('Sajan Rajaratne, trading as Diniyo Apps. All rights reserved.')&&/©\s?20\d\d/.test(txt),'copyright: '+txt);}});
 await t(`${w}: Copy button copies the version line; no overflow`,async()=>{await pg.locator('.about-box button').click();const clip=await pg.evaluate(()=>navigator.clipboard.readText());ok(/^Version \d+\.\d+\.\d+ \(build \d{8}\.\d{4}\)$/.test(clip),clip);ok(await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));const bb=await pg.locator('.about-box').boundingBox();ok(bb.x>=0&&bb.x+bb.width<=w+1,'inside viewport')});
 await t(`${w}: axe AA on the settings modal (about box)`,async()=>{await pg.addScriptTag({content:AXE});await pg.addStyleTag({content:'*{transition:none!important;animation:none!important}'});const r=await pg.evaluate(()=>axe.run('.modal',{runOnly:['wcag2a','wcag2aa'],resultTypes:['violations']}));const bad=r.violations.filter(v=>['serious','critical'].includes(v.impact));ok(bad.length===0,bad.map(v=>v.id+' '+v.nodes[0].target).join('|'))});
 await t(`${w}: no errors`,async()=>eq(errs.length,0,errs.join()));await c.close();}
const f=summary();await b.close();srv.close();process.exit(f?1:0)})().catch(e=>{console.error('CRASH',e);process.exit(2)})
