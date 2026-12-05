// Check that finding a page stays understandable without changing client records.
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {createApp} from '../src/server.ts';
import {setupAdminTest} from '../src/admin-test.ts';
import {passwordHash,totp} from '../src/auth.ts';

const {chromium}=await import(process.env.FF_PLAYWRIGHT_MODULE?pathToFileURL(resolve(process.env.FF_PLAYWRIGHT_MODULE)).href:'playwright');
const packaged=process.env.FF_CHROMIUM_MODULE?(await import(pathToFileURL(resolve(process.env.FF_CHROMIUM_MODULE)).href)).default:null;
const args=packaged?packaged.args.filter(arg=>!arg.includes('disable-web-security')&&!arg.includes('allow-running-insecure-content')&&!arg.includes('disable-site-isolation')&&!arg.startsWith('--disable-features=')):['--no-sandbox'];
const dir=mkdtempSync(join(tmpdir(),'ff-navigation-'));
const app=createApp({dataDir:dir,origin:'http://127.0.0.1:8159',requireVerification:true});
const admin=setupAdminTest(app.db),client=app.db.prepare("SELECT * FROM users WHERE email='example-sam@form-fire.example'").get();
const password='Fictional navigation clarity password';
app.db.prepare('UPDATE users SET password=? WHERE id=?').run(passwordHash(password),client.id);
await new Promise(resolve=>app.server.listen(8159,'127.0.0.1',resolve));
let browser;
try {
 browser=await chromium.launch({headless:true,args,...(process.env.FF_BROWSER_EXECUTABLE?{executablePath:process.env.FF_BROWSER_EXECUTABLE}:packaged?{executablePath:await packaged.executablePath()}:{})});
 const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[],writes=[];
 page.on('pageerror',error=>errors.push(error.message));
 page.on('request',request=>{if(!['GET','HEAD'].includes(request.method())&&!request.url().includes('/api/auth/'))writes.push(request.url());});
 const screenshots=process.env.FF_UI_SCREENSHOTS;
 if(screenshots)mkdirSync(screenshots,{recursive:true});
 const capture=async name=>{if(screenshots)await page.screenshot({path:join(screenshots,name+'.png'),fullPage:false});};
 const go=async path=>{await page.evaluate(async path=>{history.replaceState(null,'','#'+path);await render();window.scrollTo(0,0);},path);assert.equal(await page.locator('#main [data-error-code]').count(),0);};
 await page.goto('http://127.0.0.1:8159');await page.waitForFunction(()=>typeof render==='function');
 for(const role of ['client','admin']){
  if(role==='admin')await page.evaluate(async()=>{await api('/auth/logout','POST',{});session={};});
  await page.evaluate(async credentials=>{await api('/auth/login','POST',credentials);},role==='client'?{email:client.email,password}:{email:admin.email,password:admin.password,otp:totp(admin.secret)});
  for(const width of [320,390,768,1280]){
   await page.setViewportSize({width,height:844});await go('/portal/plans');
   const nav=page.locator('.workspace-nav'),toggle=nav.locator('[data-section-toggle]');
   assert.equal(await nav.locator('.client-primary-link').count(),role==='client'?5:0);
   if(width<1180){
    assert.equal(await nav.locator('[data-section-label]').innerText(),'Browse');
    await toggle.focus();await page.keyboard.press('Enter');
    assert.equal(await toggle.getAttribute('aria-expanded'),'true');
    assert.equal(await nav.locator('[data-section-label]').innerText(),'Close');
   }
   assert.equal(await nav.locator('.workspace-nav-group[open]').count(),1);
   for(const group of await nav.locator('.workspace-nav-group').all()){
    const open=await group.getAttribute('open')!==null;
    assert.equal(await group.locator('.workspace-group-preview').isVisible(),!open,'Only closed groups need a destination preview');
   }
   const paths=await nav.locator('a').evaluateAll(links=>[...new Set(links.map(link=>link.getAttribute('href')))]);
   assert.equal(paths.length,role==='client'?18:21,'Every existing destination remains available');
   assert.equal(paths.some(path=>path.startsWith('#/admin')),false);
   await capture(`navigation-${role}-${width}`);
   const input=nav.locator('[data-task-query]');
   await input.fill(role==='client'?'How do I log a workout?':'How do I publish a plan?');
   assert.equal(await nav.locator(`.workspace-task-results a[href="#/portal/${role==='client'?'today':'plans'}"]`).isVisible(),true,'Natural question reaches the expected task');
   await input.fill('plan');
   const current=nav.locator('.workspace-task-results a[aria-current="page"]');
   assert.equal(await current.count(),1);
   assert.equal(await current.getAttribute('href'),'#/portal/plans');
   assert.equal(await current.locator('.workspace-task-current').innerText(),'You’re here');
   assert.equal(await nav.locator('.workspace-nav-group:visible').count(),0,'Search keeps attention on the matching pages');
   await capture(`navigation-search-${role}-${width}`);
   const hash=await page.evaluate(()=>location.hash);
   await current.focus();await page.keyboard.press('Escape');
   assert.equal(await input.inputValue(),'');
   assert.equal(await input.evaluate(element=>element===document.activeElement),true,'Escape from results returns to the cleared search field');
   assert.equal(await nav.locator('.workspace-task-results').isVisible(),false);
   assert.equal(await nav.locator('.workspace-nav-group:visible').count(),role==='client'?3:4);
   assert.equal(await page.evaluate(()=>location.hash),hash,'Searching and clearing never changes the open page');
   if(width<1180){await page.keyboard.press('Escape');assert.equal(await toggle.getAttribute('aria-expanded'),'false');assert.equal(await toggle.evaluate(element=>element===document.activeElement),true);}
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,'No horizontal page overflow');
  }
 }
 assert.deepEqual(writes,[],'Navigation does not write records');assert.deepEqual(errors,[]);
 console.log('PASS: client/admin navigation at 320/390/768/1280px; all routes retained; clear group previews; natural question search; current-page label; keyboard open, clear and close with focus; no overflow, errors or record writes.');
} finally {await browser?.close();await new Promise(resolve=>app.server.close(resolve));app.db.close();rmSync(dir,{recursive:true,force:true});}
