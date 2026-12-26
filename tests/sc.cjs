const __R = require('path').resolve(__dirname, '..');
const { chromium, serve, t, eq, ok, newApp, summary } = require('./h.cjs');
(async()=>{const srv=await serve((process.env.DIST || __R + '/dist'),4280);const b=await chromium.launch();
{const {pg}=await newApp(b,4280);
await t('settings: login-off message when no login gate',async()=>{await pg.click('button:has-text("Settings")');await pg.waitForSelector('[aria-label="Security"]');ok((await pg.innerText('[aria-label="Security"]')).includes('Login is off'));eq(await pg.locator('[aria-label="Security"] a').count(),0)});}
{const {pg}=await newApp(b,4280);await pg.route('**/__status',r=>r.fulfill({status:200,headers:{'x-ds-auth':'1','x-ds-kind':'vercel','content-type':'application/json'},body:'{"protected":true}'}));
await t('settings: login-on shows sign out link to /__logout',async()=>{await pg.click('button:has-text("Settings")');await pg.waitForSelector('[aria-label="Security"]');const tx=await pg.innerText('[aria-label="Security"]');ok(tx.includes('Login is on'),tx);eq(await pg.getAttribute('[aria-label="Security"] a','href'),'/__logout')});
await t('settings: Vercel login text mentions Vercel',async()=>{ok((await pg.innerText('[aria-label="Security"]')).includes('Vercel'))});
await t('settings: server (Nginx) login: no Vercel wording, no sign-out link, shows the VM password command',async()=>{const c2=await newApp(b,4280);await c2.pg.route('**/__status',r=>r.fulfill({status:200,headers:{'x-ds-auth':'1','content-type':'application/json'},body:'{"protected":true}'}));await c2.pg.click('button:has-text("Settings")');await c2.pg.waitForSelector('[aria-label="Security"]');const tx=await c2.pg.innerText('[aria-label="Security"]');ok(tx.includes('Login is on')&&tx.includes('Nginx')&&tx.includes('htpasswd'),tx);ok(!/Vercel|LOGIN\.md/.test(tx),tx);eq(await c2.pg.locator('[aria-label="Security"] a').count(),0);});
await t('settings: about box still shows version',async()=>{ok((await pg.innerText('.about-ver')).includes('1.10.0'))});}
await b.close();srv.close();summary()})();
