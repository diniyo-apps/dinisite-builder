const __R = require('path').resolve(__dirname, '..');
const { chromium, serve, t, eq, ok, newApp, summary } = require('./h.cjs');
const JSZip=require((__R + '/node_modules/jszip'));const fs=require('fs'),path=require('path');
const AXE=fs.readFileSync(__dirname+'/node_modules/axe-core/axe.min.js','utf8');
(async()=>{const srv=await serve((process.env.DIST || __R + '/dist'),4201);const b=await chromium.launch();const {pg}=await newApp(b,4201);
const names=['Lumen','Atelier','Botanica','Sorbet','Nebula','Obsidian','Voltage','Ember'];
for(const n of names){
  await pg.click('button:has-text("Browse templates")');await pg.click(`.tpl[aria-label^="Use ${n}"]`);await pg.click('button:has-text("Create website")');await pg.waitForSelector('.editor');
  await pg.click('.ptabs button:has-text("Site")');await pg.locator('.switch:has-text("cookie notice")').click();await pg.waitForTimeout(900);await pg.click('button:has-text("🚀 Export")');const [d]=await Promise.all([pg.waitForEvent('download'),pg.click('button:has-text("Download website ZIP")')]);
  const z=await JSZip.loadAsync(fs.readFileSync(await d.path()));const out=path.join(__dirname,'tb-'+n);fs.rmSync(out,{recursive:true,force:true});
  for(const f of Object.keys(z.files)){if(z.files[f].dir)continue;const p=path.join(out,f);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,await z.file(f).async('nodebuffer'))}
  const s2=await serve(out,4202);
  for(const [vw,label] of [[1280,'desktop'],[390,'phone']]){
    const c=await b.newContext({viewport:{width:vw,height:900}});await c.route(/fonts\./,r=>r.abort());const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
    await p.goto('http://localhost:4202/');await p.addScriptTag({content:AXE});await p.addStyleTag({content:'*,*::before,*::after{transition:none!important;animation:none!important}.rv{opacity:1!important;transform:none!important}'});
    await t(`${n} @${label}: no horizontal overflow, no JS errors`,async()=>{const o=await p.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.clientWidth]);ok(await p.locator('#ds-cookie').isVisible()&&o[0]<=o[1],'overflow '+o);eq(errs.length,0,errs.join())});
    for(const mode of ['light','dark']){
      await p.evaluate(m=>document.documentElement.setAttribute('data-theme',m),mode);await p.waitForTimeout(150);
      await t(`${n} @${label} ${mode}: axe WCAG AA`,async()=>{const r=await p.evaluate(()=>axe.run(document,{runOnly:['wcag2a','wcag2aa'],resultTypes:['violations']}));const bad=r.violations.filter(v=>['serious','critical'].includes(v.impact));ok(bad.length===0,bad.map(v=>`${v.id}(${v.nodes.length}) ${v.nodes[0].target} ${(v.nodes[0].any[0]||{}).message||''}`.slice(0,150)).join(' || '))});
    }
    await c.close();
  }
  s2.close();await pg.click('.modal .x, .modal button[aria-label="Close"]').catch(()=>{});await pg.click('button:has-text("← Projects")');await pg.waitForSelector('.dash');
}
const f=summary();await b.close();srv.close();process.exit(f?1:0)})().catch(e=>{console.error('CRASH',e);process.exit(2)})
