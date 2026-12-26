const __R = require('path').resolve(__dirname, '..');
const { chromium, serve, t, eq, ok, newApp, sites, summary, makeSite } = require('./h.cjs');
(async()=>{const srv=await serve((process.env.DIST || __R + '/dist'),4240);const b=await chromium.launch();const {pg,errs}=await newApp(b,4240,{viewport:{width:1440,height:1700}});
await makeSite(pg,'DnD Test');await pg.waitForTimeout(900);
const types=async()=>(await sites(pg))[0].pages[0].sections.map(s=>s.type);
const fr=pg.frameLocator('iframe[title="Site preview"]');
const settle=()=>pg.waitForTimeout(1100);
const openAdd=async()=>{if(await pg.locator('.panel-body .block-grid').count())return;await pg.locator('.panel-h button.primary').first().click().catch(async()=>{await pg.locator('button:has-text("Add a section")').first().click()});await pg.waitForSelector('.panel-body .block-grid');};
await t('block cards are draggable and tip shown',async()=>{await openAdd();ok(await pg.locator('.block-card[draggable=true]').count()>5);ok(await pg.locator('.dnd-tip').isVisible());});
await t('drag block card onto section list row inserts there; nav first, footer last',async()=>{
  const n0=(await types()).length;
  const card=pg.locator('.block-card:has-text("FAQ")').first();const row=pg.locator('.srow').nth(2);
  await card.dragTo(row,{targetPosition:{x:20,y:4}});await settle();
  const ty=await types();eq(ty.length,n0+1,'added');eq(ty[0],'nav');eq(ty[ty.length-1],'footer');ok(ty.includes('faq'));});
await t('drag block card onto top of first row (nav) cannot go above nav',async()=>{
  await openAdd();await pg.locator('.block-card:has-text("Numbers")').first().dragTo(pg.locator(".srow").first(),{targetPosition:{x:60,y:6},timeout:8000,trial:false});await settle();
  const ty=await types();eq(ty[0],'nav');eq(ty[ty.length-1],'footer');});
await t('drag block card into preview adds a section',async()=>{
  const n0=(await types()).length;await openAdd();
  const box=await pg.locator('iframe[title="Site preview"]').boundingBox();
  await pg.locator('.block-card:has-text("Pricing")').first().dragTo(pg.locator('iframe[title="Site preview"]'),{targetPosition:{x:box.width/2,y:400}});await settle();
  const ty=await types();eq(ty.length,n0+1,'added');eq(ty[0],'nav');eq(ty[ty.length-1],'footer');});
await t('undo removes dropped block',async()=>{const n0=(await types()).length;await pg.keyboard.press('Control+z');await settle();eq((await types()).length,n0-1);});
await t('insert + button opens picker and adds block',async()=>{
  const n0=(await types()).length;
  const btn=fr.locator('.ds-insbtn').nth(1);await btn.waitFor({state:'attached'});await btn.click({force:true});
  await pg.waitForSelector('.modal .block-card');await pg.locator('.modal .block-card:has-text("Testimonials")').first().click();await settle();
  const ty=await types();eq(ty.length,n0+1);eq(ty[0],'nav');eq(ty[ty.length-1],'footer');});
await t('Esc closes the insert picker',async()=>{const btn=fr.locator('.ds-insbtn').nth(1);await btn.click({force:true});await pg.waitForSelector('.modal .block-card');await pg.locator('.modal').click({position:{x:5,y:5}});await pg.keyboard.press('Escape');await pg.waitForTimeout(300);eq(await pg.locator('.modal .block-card').count(),0);});
await t('drag section grip reorders; nav/footer stay',async()=>{
  const before=await types();const i=before.indexOf('faq');
  const sec=fr.locator('[data-sid]').nth(i);await sec.scrollIntoViewIfNeeded();await sec.click({position:{x:30,y:30},force:true});await pg.waitForTimeout(400);
  const grip=fr.locator('#ds-grip');ok(await grip.isVisible(),'grip visible');
  const target=fr.locator('[data-sid]').nth(1);await target.scrollIntoViewIfNeeded();
  await grip.dragTo(target,{targetPosition:{x:50,y:5}});await settle();
  const ty=await types();eq(ty.length,before.length);eq(ty[0],'nav');eq(ty[ty.length-1],'footer');ok(ty.indexOf('faq')<i,'moved up: '+ty.join());});
await t('undo reverts the move',async()=>{const cur=await types();await pg.click('.ed-top button[title*="ndo"]');await settle();ok((await types()).join()!==cur.join());});
await t('grip hidden on nav',async()=>{await fr.locator('[data-sid]').first().click({position:{x:30,y:10},force:true});await pg.waitForTimeout(400);ok(!(await fr.locator('#ds-grip').isVisible()),'hidden');});
const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==','base64');
await t('drop image file on inspector picker sets image; non-image rejected',async()=>{
  await pg.locator('.srow:has(b:text-is("About")) .srow-main').first().click().catch(async()=>{await pg.locator('.srow:has(b:text-is("Hero"))').first().click();});
  await pg.waitForSelector('.insp .imgpick');
  const drop=(name,type,data)=>pg.evaluate(async({name,type,data})=>{const el=document.querySelector('.insp .imgpick');const dt=new DataTransfer();dt.items.add(new File([new Uint8Array(data)],name,{type}));
    for(const k of ['dragenter','dragover','drop'])el.dispatchEvent(new DragEvent(k,{bubbles:true,cancelable:true,dataTransfer:dt}));},{name,type,data:[...data]});
  await drop('x.txt','text/plain',Buffer.from('hello'));await pg.waitForTimeout(500);eq(await pg.locator('.insp .imgpick button:has-text("Remove")').count(),0,'txt rejected');
  await drop('x.png','image/png',PNG);await pg.waitForTimeout(1500);eq(await pg.locator('.insp .imgpick button:has-text("Remove")').count()>0,true,'png applied');});
await t('Compare and Live modes still work',async()=>{for(const m of ['Compare','Live','Edit']){await pg.locator('.live-bar .seg button:has-text("'+m+'")').first().click();await pg.waitForTimeout(600);}ok(await pg.locator('iframe').count()>0);});
await t('no page errors',async()=>eq(errs.join('|'),''));
await b.close();srv.close();summary();})();
