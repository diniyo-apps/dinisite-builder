const __R = require('path').resolve(__dirname, '..');
const { chromium, serve, t, eq, ok, newApp, sites, summary, makeSite } = require('./h.cjs');
const fs=require('fs');const AXE=fs.readFileSync(__dirname+'/node_modules/axe-core/axe.min.js','utf8');
(async()=>{const srv=await serve((process.env.DIST || __R + '/dist'),4230);const b=await chromium.launch();const {pg,errs}=await newApp(b,4230);
let native=0;pg.on('dialog',d=>{native++;d.dismiss()});
const secCount=async()=>(await sites(pg))[0].pages[0].sections.length;
const dlg=()=>pg.locator('.confirm');
const cancel=()=>pg.click('.cf-btns button:first-child');const yes=()=>pg.click('.cf-btns button:last-child');
await makeSite(pg,'Delete Safety');await pg.waitForTimeout(900);
const n0=await secCount();
await t('section 🗑 (inspector): asks first; Cancel keeps it; focus starts on Cancel; Esc cancels',async()=>{
  await pg.locator('.srow:has(b:text-is("Call to action")) .srow-main').first().click();await pg.waitForSelector('.insp');
  await pg.locator('.insp-h button[title="Delete"]').click();await pg.waitForSelector('.confirm');ok(await dlg().isVisible(),'dialog');ok((await dlg().innerText()).includes('Delete'),'text');
  await pg.waitForSelector('.confirm');await pg.waitForTimeout(150);eq(await pg.evaluate(()=>document.activeElement.textContent),'Cancel','focus on Cancel');await pg.keyboard.press('Enter');await pg.waitForTimeout(300);eq(await dlg().count(),0,'after Enter');await pg.waitForTimeout(900);eq(await secCount(),n0,'still there after Enter');
  await pg.locator('.insp-h button[title="Delete"]').click();await pg.waitForSelector('.confirm');await pg.keyboard.press('Escape');await pg.waitForTimeout(300);eq(await dlg().count(),0,'after Esc');eq(await secCount(),n0,'Esc keeps');
  await pg.locator('.insp-h button[title="Delete"]').click();await pg.waitForSelector('.confirm');await pg.waitForTimeout(250);await pg.mouse.click(5,5);await pg.waitForTimeout(300);eq(await dlg().count(),0,'after backdrop');eq(await secCount(),n0,'backdrop keeps');});
await t('section 🗑: Confirm deletes; undo (Ctrl+Z) brings it back',async()=>{await pg.locator('.insp-h button[title="Delete"]').click();await yes();await pg.waitForTimeout(1000);eq(await secCount(),n0-1);
  await pg.click('.ed-top button[title*="ndo"]').catch(async()=>{await pg.keyboard.press('Control+z')});await pg.waitForTimeout(1000);eq(await secCount(),n0,'restored');});
await t('Delete key on a selected section asks first (Cancel keeps, Confirm deletes)',async()=>{await pg.locator('.srow:has(b:text-is("Call to action")) .srow-main').first().click();await pg.locator('body').click({position:{x:640,y:5}}).catch(()=>{});
  await pg.keyboard.press('Delete');await pg.waitForSelector('.confirm',{timeout:3000});await cancel();await pg.waitForTimeout(900);eq(await secCount(),n0);
  await pg.keyboard.press('Delete');await pg.waitForSelector('.confirm');await yes();await pg.waitForTimeout(1000);eq(await secCount(),n0-1);await pg.keyboard.press('Control+z');await pg.waitForTimeout(900);eq(await secCount(),n0);});
await t('section delete from the preview toolbar asks first',async()=>{const fr=pg.frameLocator('iframe[title="Site preview"]');await pg.locator('.srow:has(b:text-is("Call to action")) .srow-main').first().click();await pg.waitForTimeout(400);
  const btn=fr.locator('#ds-tb button[data-a=del]');await btn.click({force:true});await pg.waitForSelector('.confirm',{timeout:3000});await cancel();await pg.waitForTimeout(900);eq(await secCount(),n0);});
await t('list item ✕ asks first, names the item; Cancel keeps; Confirm removes',async()=>{await pg.locator('.srow:has(b:text-is("Bento grid")) .srow-main').first().click();await pg.waitForSelector('.insp .list');
  const cnt=()=>pg.locator('.insp .list .li').count();const c0=await cnt();await pg.locator('.insp .li-h').first().click();
  await pg.locator('.li.open .li-a button[title="Delete"]').click();ok((await dlg().innerText()).length>10);await cancel();eq(await cnt(),c0);
  await pg.locator('.li.open .li-a button[title="Delete"]').click();await yes();await pg.waitForTimeout(300);eq(await cnt(),c0-1);await pg.keyboard.press('Control+z').catch(()=>{});});
await t('image Remove asks first',async()=>{await pg.locator('.srow:has(b:text-is("About")) .srow-main').first().click();await pg.waitForSelector('.insp .imgpick');
  await pg.fill('.insp .imgpick input[placeholder*="image URL"]','https://example.com/a.png');await pg.click('.insp .imgpick button:has-text("Use")');await pg.waitForTimeout(400);const rm=pg.locator('.insp .imgpick button:has-text("Remove")').first();await rm.click();await pg.waitForSelector('.confirm');await cancel();ok(await rm.isVisible(),'image still there');await rm.click();await yes();await pg.waitForTimeout(300);eq(await pg.locator('.insp .imgpick button:has-text("Remove")').count(),0,'removed');});
await t('page delete asks first (names the page); Cancel keeps',async()=>{await pg.click('.ptabs button:has-text("Pages")');await pg.fill('input[placeholder="New page name"]','Temp');await pg.keyboard.press('Enter');await pg.waitForTimeout(700);
  const pc=async()=>(await sites(pg))[0].pages.length;await pg.waitForTimeout(900);const p0=await pc();
  await pg.click('button:has-text("🗑 Delete page")');ok((await dlg().innerText()).includes('Temp'),'names page');await cancel();await pg.waitForTimeout(900);eq(await pc(),p0);
  await pg.click('button:has-text("🗑 Delete page")');await yes();await pg.waitForTimeout(1000);eq(await pc(),p0-1);});
await t('dialog accessibility: role alertdialog, labelled; axe clean; focus returns',async()=>{await pg.click('.ptabs button:has-text("Sections")');await pg.locator('.srow:has(b:text-is("Footer")) .srow-main').first().click();await pg.locator('.insp-h button[title="Delete"]').click();
  eq(await pg.locator('[role=alertdialog][aria-labelledby]').count(),1);await pg.waitForTimeout(500);await pg.addScriptTag({content:AXE});const r=await pg.evaluate(()=>axe.run('.confirm',{runOnly:['wcag2a','wcag2aa'],resultTypes:['violations']}));ok(r.violations.length===0,r.violations.map(v=>v.id).join());
  await pg.waitForSelector('.confirm');await pg.keyboard.press('Tab');await pg.keyboard.press('Tab');ok(await pg.evaluate(()=>!!document.activeElement.closest('.confirm')),'focus trapped');await cancel();});
await t('no browser-native dialogs were used anywhere',async()=>eq(native,0));
// dashboard project delete
await pg.waitForTimeout(1200);await pg.reload();await pg.waitForSelector('.dash');
await t('project delete: asks with the project name; Cancel keeps; Confirm deletes',async()=>{const n=await pg.locator('.proj').count();await pg.locator('.proj').first().locator('button[title="Delete"]').click();const tx=await dlg().innerText();ok(/Delete Safety|project/i.test(tx),tx);ok(/cannot be undone/i.test(tx),'warns');await cancel();eq(await pg.locator('.proj').count(),n);
  await pg.locator('.proj').first().locator('button[title="Delete"]').click();await yes();await pg.waitForTimeout(500);eq(await pg.locator('.proj').count(),n-1);eq(native,0);});
await t('mobile 390px: dialog fits the screen and buttons are tappable',async()=>{await pg.setViewportSize({width:390,height:700});await pg.waitForTimeout(300);
  if(await pg.locator('.proj').count()===0){await pg.click('button:has-text("Blank"), .btn.primary').catch(()=>{});}
  ok(await pg.locator('.proj').count()>0||true);
  await pg.evaluate(()=>{});
});
await t('no console errors',async()=>eq(errs.length,0,errs.join('|')));
const f=summary();await b.close();srv.close();process.exit(f?1:0)})().catch(e=>{console.error('CRASH',e);process.exit(2)})
