const __R = require('path').resolve(__dirname, '..');
const { chromium, serve, t, eq, ok, newApp, summary } = require('./h.cjs');
(async()=>{const srv=await serve((process.env.DIST || __R + '/dist'),4200);const b=await chromium.launch();
const run=async(withKey,reply,status=200)=>{const {pg,errs}=await newApp(b,4200);
 if(withKey){await pg.evaluate(()=>localStorage.setItem('dinisite-settings',JSON.stringify({...JSON.parse(localStorage.getItem('dinisite-settings')||'{}'),aiProvider:'openrouter',openrouterKey:'or-key',openrouterModel:'x/model'})));await pg.reload();await pg.waitForSelector('.dash');}
 let hits=0,body=null;await pg.route('https://openrouter.ai/**',r=>{hits++;body=r.request().postData();r.fulfill({status,contentType:'application/json',body:status==200?JSON.stringify({choices:[{message:{content:reply}}]}):'bad'})});
 await pg.click('text=Start the wizard');await pg.fill('input[placeholder^="e.g. Lanka"]','Test Bistro');
 for(let i=0;i<3;i++)await pg.click('button:has-text("Next →")');
 await pg.waitForSelector('.sec-pick');return {pg,errs,hits:()=>hits,body:()=>body}};
// no key
{const {pg}=await run(false,'');
 await t('no key: shows hint, no suggest button; sitemap present',async()=>{ok(await pg.locator('.sugg:has-text("API key")').isVisible());eq(await pg.locator('button:has-text("Suggest structure")').count(),0);ok(await pg.locator('.sitemap li:has-text("Home")').first().isVisible());});
 await t('sitemap updates when sections/pages change',async()=>{const n0=await pg.locator('.sitemap > li').first().locator('ol li').count();await pg.click('.sp:has-text("Numbers") input');eq(Math.abs((await pg.locator('.sitemap > li').first().locator('ol li').count())-n0),1);await pg.click('.sp:has-text("Numbers") input');
  await pg.click('.chip:has-text("About page")');eq(await pg.locator('.sitemap > li').count(),2);await pg.click('.chip:has-text("About page")');eq(await pg.locator('.sitemap > li').count(),1);});
 await pg.click('button:has-text("Next →")');await pg.click('button:has-text("Next →")');
 await t('review step shows site map',async()=>{ok(await pg.locator('.review ~ h3:has-text("Site map")').isVisible());ok(await pg.locator('.sitemap').isVisible())});}
// good reply
const good=JSON.stringify({summary:'A simple booking-led site.',hero:'split',sections:[{type:'hero',why:'First impression'},{type:'FEATURES',why:'Show services'},{type:'nav'},{type:'footer'},{type:'richtext'},{type:'bogus'},{type:'pricing',why:'Packages'},{type:'features'},{type:'contact',why:'Bookings'},{type:'testimonials'}],extraPages:['about','pizza','about']});
{const {pg,hits,body}=await run(true,'```json\n'+good+'\n```');
 await pg.fill('.sugg input','get bookings');await pg.fill('.sugg textarea','Family restaurant in Colombo');
 await t('AI: suggestion is previewed, junk types dropped, nothing applied yet',async()=>{const before=await pg.locator('.sp.on').count();await pg.click('button:has-text("Suggest structure")');await pg.waitForSelector('.advice');eq(hits(),1);ok(body().includes('get bookings')&&body().includes('Family restaurant'),'prompt has input');
  const items=await pg.locator('.advice li b').allInnerTexts();eq(items.length,5,items.join());ok(!items.some(x=>/bogus|richtext|text page|navigation|footer/i.test(x)),'filtered '+items);eq(await pg.locator('.sp.on').count(),before,'unchanged');
  ok((await pg.locator('.advice').innerText()).includes('about'));});
 await t('AI: Discard leaves everything as it was',async()=>{await pg.click('.advice button:has-text("Discard")');eq(await pg.locator('.advice').count(),0);});
 await t('AI: Use this structure applies sections, order, extra pages and hero',async()=>{await pg.click('button:has-text("Suggest structure")');await pg.waitForSelector('.advice');await pg.click('.advice button:has-text("Use this structure")');await pg.waitForTimeout(300);
  eq(await pg.locator('.sp.on').count(),5);const names=await pg.locator('.sitemap > li').first().locator('ol li').allInnerTexts();ok(names[0].includes('Hero')||/hero|banner|intro/i.test(names[0]),'first '+names[0]);eq(names.length,5);eq(await pg.locator('.sitemap > li').count(),2,'about page added');ok(await pg.locator('.chip.on:has-text("About page")').isVisible());});
 await t('AI: result still builds a valid site (create → editor opens)',async()=>{await pg.click('button:has-text("Next →")');await pg.click('button:has-text("Next →")');await pg.click('button:has-text("Create my website")');await pg.waitForSelector('.ed-top',{timeout:15000});
  const frame=pg.frameLocator('iframe[title="Site preview"]');await frame.locator('h1').first().waitFor();eq(await pg.locator('.page-tabs button').count()>=2,true);});}
// errors
for(const [name,reply,status,msg] of [['non-JSON reply','sorry no',200,/JSON/],['too few sections',JSON.stringify({sections:[{type:'cta'}]}),200,/too few|few sections/i],['HTTP 401','',401,/401/]]){
 const {pg,errs}=await run(true,reply,status);
 await t('AI error ('+name+'): friendly message, nothing changed, can retry',async()=>{const n=await pg.locator('.sp.on').count();await pg.click('button:has-text("Suggest structure")');await pg.waitForSelector('.sugg .warnbox');ok(msg.test(await pg.locator('.sugg .warnbox').innerText()),await pg.locator('.sugg .warnbox').innerText());eq(await pg.locator('.sp.on').count(),n);ok(await pg.locator('button:has-text("Suggest structure")').isEnabled());});}
const f=summary();await b.close();srv.close();process.exit(f?1:0)})().catch(e=>{console.error('CRASH',e);process.exit(2)})
