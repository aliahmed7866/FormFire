// Check the public break and the existing-client entrance against real local storage.
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {createApp} from '../src/server.ts';
import {setupAdminTest} from '../src/admin-test.ts';
import {totp,passwordHash} from '../src/auth.ts';
const {chromium}=await import(process.env.FF_PLAYWRIGHT_MODULE?pathToFileURL(resolve(process.env.FF_PLAYWRIGHT_MODULE)).href:'playwright');
const packaged=process.env.FF_CHROMIUM_MODULE?(await import(pathToFileURL(resolve(process.env.FF_CHROMIUM_MODULE)).href)).default:null;
const args=packaged?packaged.args.filter(arg=>!arg.includes('disable-web-security')&&!arg.includes('allow-running-insecure-content')&&!arg.includes('disable-site-isolation')&&!arg.startsWith('--disable-features=')):['--no-sandbox'];
const dir=mkdtempSync(join(tmpdir(),'ff-pause-browser-')),port=8156,origin=`http://127.0.0.1:${port}`,app=createApp({dataDir:dir,origin,requireVerification:true}),admin=setupAdminTest(app.db);
const clientPassword='Disposable client pause password';app.db.prepare("UPDATE users SET password=? WHERE email='example-sam@form-fire.example'").run(passwordHash(clientPassword));
await new Promise(r=>app.server.listen(port,'127.0.0.1',r));let browser;
try{
 browser=await chromium.launch({headless:true,args,...(process.env.FF_BROWSER_EXECUTABLE?{executablePath:process.env.FF_BROWSER_EXECUTABLE}:packaged?{executablePath:await packaged.executablePath()}:{})});
 const ownerContext=await browser.newContext(),visitorContext=await browser.newContext(),page=await ownerContext.newPage(),visitor=await visitorContext.newPage(),errors=[];for(const p of [page,visitor])p.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin);await page.waitForFunction(()=>typeof render==='function');await page.evaluate(async credentials=>api('/auth/login','POST',credentials),{email:admin.email,password:admin.password,otp:totp(admin.secret)});
 const screenshots=process.env.FF_UI_SCREENSHOTS;if(screenshots)mkdirSync(screenshots,{recursive:true});
 const go=async path=>{await page.evaluate(async path=>{history.replaceState(null,'','#'+path);await render();},path);assert.equal(await page.locator('#main [data-error-code]').count(),0,path);};
 const save=async()=>{const result=page.evaluate(()=>new Promise(resolve=>document.addEventListener('ff:form-result',e=>resolve({ok:e.detail.ok,error:e.detail.form.querySelector('.error')?.textContent}),{once:true})));await page.locator('[data-form=site-pause] button[type=submit]').click();const event=await result;assert.equal(event.ok,true,event.error);};
 await go('/portal/site-mode');await page.locator('[data-form=site-pause] [value=break]').check();await page.locator('[data-form=site-pause] [name=message]').fill('A little time to recharge. Existing clients, your space is here.');await page.locator('[data-form=site-pause] [name=return_on]').fill('2027-01-10');
 await page.getByText('Preview the holding page',{exact:true}).click();assert.match(await page.locator('[data-pause-preview]').innerText(),/A little time to recharge/);assert.equal(app.db.prepare('SELECT mode FROM site_pause').get().mode,'open','Preview does not publish');for(const width of [390,1280]){await page.setViewportSize({width,height:844});await page.evaluate(()=>window.scrollTo(0,0));assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);if(screenshots)await page.screenshot({path:join(screenshots,`pause-preview-${width}.png`),fullPage:true});}await save();assert.equal(app.db.prepare('SELECT mode FROM site_pause').get().mode,'break');
 for(const width of [320,390,1280]){
  await visitor.setViewportSize({width,height:844});const r=await visitor.goto(origin+'/about');assert.equal(r.status(),503);await visitor.waitForSelector('#pause-heading');await visitor.waitForFunction(()=>document.documentElement.dataset.sitePaused==='true'&&typeof render==='function');assert.equal(await visitor.locator('#main [data-error-code]').count(),0);assert.match(await visitor.locator('#main').innerText(),/Existing client sign in/);assert.equal(await visitor.locator('#main-menu a:visible').count(),0);assert.equal(await visitor.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'No horizontal overflow at '+width);if(screenshots)await visitor.screenshot({path:join(screenshots,`pause-visitor-${width}.png`),fullPage:true});
 }
 await visitor.getByRole('link',{name:'Existing client sign in'}).click();await visitor.waitForSelector('[data-form=login]');assert.equal(await visitor.locator('a[href*=register]:visible').count(),0);assert.equal(await visitor.locator('#main [data-error-code]').count(),0);
 await visitor.locator('[data-form=login] [name=email]').fill('example-sam@form-fire.example');await visitor.locator('[data-form=login] [name=password]').fill(clientPassword);await visitor.locator('[data-form=login] button[type=submit]').click();
 // This disposable account signs in through the same form used by existing clients.
 await visitor.waitForFunction(()=>session.user?.role==='client');assert.equal(await visitor.locator('#main [data-error-code]').count(),0);assert.equal(await visitor.evaluate(()=>publicSitePaused()),false);assert.equal(await visitor.evaluate(async()=> (await api('/dashboard')).user?.role||session.user.role),'client');
 await go('/portal/site-mode');await page.locator('[data-form=site-pause] [value=open]').check();await save();await visitorContext.clearCookies();await visitor.goto(origin);await visitor.waitForFunction(()=>typeof render==='function'&&session.availability?.mode==='open');assert.equal(await visitor.locator('#pause-heading').count(),0);
 // If Alex pauses between session bootstrap and public data, show the holding page.
 let pausedDuringFetch=false;await visitor.route('**/api/website',async route=>{if(!pausedDuringFetch){pausedDuringFetch=true;app.db.prepare("UPDATE site_pause SET mode='maintenance',version=version+1").run();}await route.continue();});
 await visitor.evaluate(()=>render());await visitor.waitForSelector('#pause-heading');assert.equal(await visitor.locator('#main [data-error-code]').count(),0);assert.match(await visitor.locator('#pause-heading').innerText(),/freshen things up/);await visitor.unroute('**/api/website');
 assert.deepEqual(errors,[]);console.log('Site pause browser checks passed: preview, publish, 320/390/1280 layouts, deep links, existing-client sign-in, reopening and a pause during navigation.');
}finally{if(browser)await browser.close();await new Promise(r=>app.server.close(r));app.db.close();rmSync(dir,{recursive:true,force:true});}
