const __R = require('path').resolve(__dirname, '..');
const { chromium, serve, t, eq, ok, newApp, sites, summary, makeSite } = require('./h.cjs');
(async()=>{const srv=await serve((process.env.DIST || __R + '/dist'),4220);const b=await chromium.launch();const {pg,errs}=await newApp(b,4220);
await makeSite(pg,'Empty State');
await t('desktop: empty-state "Add a section" opens the block picker, adds a block; and adds a block',async()=>{
 ok(await pg.locator('.insp-empty').isVisible(),'empty state');const n0=(await sites(pg).catch(()=>[]));
 await pg.click('.insp-empty button:has-text("Add a section")');await pg.waitForTimeout(300);
 ok(await pg.locator('.panel-h button:has-text("Close")').isVisible(),'picker open');
 const before=await pg.locator('.srow').count();await pg.locator('.add-grid button, .block-card').first().click();await pg.waitForTimeout(400);eq(await pg.locator('.srow').count(),before+1);
});
await t('no console errors',async()=>eq(errs.length,0,errs.join('|')));
const f=summary();await b.close();srv.close();process.exit(f?1:0)})().catch(e=>{console.error('CRASH',e);process.exit(2)})
