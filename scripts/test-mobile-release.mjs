// Optional real Chromium QA. Uses only disposable fictional records.
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {createApp} from '../src/server.ts';
import {setupAdminTest} from '../src/admin-test.ts';
import {passwordHash} from '../src/auth.ts';
const {chromium}=await import(process.env.FF_PLAYWRIGHT_MODULE?pathToFileURL(resolve(process.env.FF_PLAYWRIGHT_MODULE)).href:'playwright');
const packaged=process.env.FF_CHROMIUM_MODULE?(await import(pathToFileURL(resolve(process.env.FF_CHROMIUM_MODULE)).href)).default:null;
const args=packaged?packaged.args.filter(arg=>!arg.includes('disable-web-security')&&!arg.includes('allow-running-insecure-content')&&!arg.includes('disable-site-isolation')&&!arg.startsWith('--disable-features=')):['--no-sandbox'];
const dir=mkdtempSync(join(tmpdir(),'ff-mobile-')),origin='http://127.0.0.1:8129',app=createApp({dataDir:dir,origin,requireVerification:false});
setupAdminTest(app.db);const password='Fictional mobile browser password';app.db.prepare('UPDATE users SET password=?').run(passwordHash(password));
await new Promise(r=>app.server.listen(8129,'127.0.0.1',r));
let browser;
try{
 browser=await chromium.launch({headless:true,args,...(packaged?{executablePath:await packaged.executablePath()}:process.env.FF_BROWSER_EXECUTABLE?{executablePath:process.env.FF_BROWSER_EXECUTABLE}:{})});
 const context=await browser.newContext({reducedMotion:'reduce'}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin);await page.waitForFunction(()=>typeof api==='function');
 const login=async email=>{await page.evaluate(async({email,password})=>{if(session.user)await api('/auth/logout','POST',{});await api('/auth/login','POST',{email,password});session=await api('/session');},{email,password});};
 const go=async path=>{await page.evaluate(async path=>{history.replaceState(null,'','#'+path);await render();},path);await page.waitForTimeout(70);assert.equal(await page.locator('#main [data-error-code]').count(),0,path);};
 await login('example-sam@form-fire.example');
 const output=process.env.FF_UI_SCREENSHOTS;if(output)mkdirSync(output,{recursive:true});let layouts=0;
 async function layout(path,width){
  await page.setViewportSize({width,height:900});await go(path);
  if(width===320)await page.evaluate(()=>document.querySelectorAll('.workspace-content details').forEach(el=>el.open=true));
  const problems=await page.evaluate(()=>{
   const issues=[];if(document.documentElement.scrollWidth>innerWidth+1)issues.push('Page has horizontal overflow');
   const controls=[...document.querySelectorAll('main button,main .button')].filter(el=>{const r=el.getBoundingClientRect();return r.width&&r.height&&el.checkVisibility({visibilityProperty:true});});
   for(const el of controls){const r=el.getBoundingClientRect();if(r.left<-.5||r.right>innerWidth+.5)issues.push('Outside viewport: '+el.textContent.trim());if(el.scrollWidth>el.clientWidth+2)issues.push('Clipped: '+el.textContent.trim());}
   for(let i=0;i<controls.length;i++)for(let j=i+1;j<controls.length;j++){const a=controls[i].getBoundingClientRect(),b=controls[j].getBoundingClientRect();if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>2&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2)issues.push('Overlap: '+controls[i].textContent.trim()+' / '+controls[j].textContent.trim());}
   return issues;
  });if(problems.length&&output)await page.screenshot({path:join(output,'failure-'+width+'.png'),fullPage:true});assert.deepEqual(problems,[],`${width}px ${path}`);layouts++;
 }
 for(const width of [320,390,768,1280])for(const path of ['/portal','/portal/plans','/portal/programmes','/portal/programmes?id=walk-run-9&session=w1s1','/portal/programmes?id=strength-home-6&session=w1s1','/portal/nutrition','/portal/profile','/app'])await layout(path,width);
 await page.setViewportSize({width:390,height:844});await go('/portal/programmes?id=walk-run-9&session=w1s1');
 await page.locator('[data-training-jump="guide"]').click();assert.equal(await page.evaluate(()=>document.activeElement.id),'training-session-guide');
 await page.locator('[data-training-clock-action="toggle"]').click();await page.waitForTimeout(1100);assert.notEqual(await page.locator('[data-training-time]').textContent(),'5:00');await page.locator('[data-training-clock-action="toggle"]').click();
 const notes=page.locator('form[data-form="training-log"] textarea[name="notes"]');await notes.fill('Fictional note kept during a connection check.');
 await page.evaluate(()=>setAppConnection(false));await page.route('**/api/app-info',route=>route.abort());await page.locator('[data-connection-banner] [data-check-connection]').click();
 await page.waitForFunction(()=>!document.querySelector('[data-connection-banner] [data-check-connection]').disabled);assert.equal(await notes.inputValue(),'Fictional note kept during a connection check.');assert.equal(app.db.prepare('SELECT COUNT(*) n FROM programme_sessions').get().n,0);
 await page.unroute('**/api/app-info');await page.locator('[data-connection-banner] [data-check-connection]').click();await page.locator('[data-connection-banner]').waitFor({state:'hidden'});assert.equal(await notes.inputValue(),'Fictional note kept during a connection check.');
 await page.locator('form[data-form="training-log"] select[name="outcome"]').selectOption('partial');await page.locator('form[data-form="training-log"] button[type="submit"]').click();await page.waitForFunction(()=>document.querySelector('form[data-form="training-log"] input[name="version"]')?.value==='1');
 await page.reload();await page.waitForFunction(()=>document.querySelector('form[data-form="training-log"] input[name="version"]')?.value==='1');assert.equal(await page.locator('form[data-form="training-log"] select[name="outcome"]').inputValue(),'partial');
 if(output){await page.screenshot({path:join(output,'training-390.png'),fullPage:true});await go('/app');await page.screenshot({path:join(output,'app-help-390.png'),fullPage:true});}
 await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
 const cacheURLs=await page.evaluate(async()=>{const requests=[];for(const key of await caches.keys())for(const request of await (await caches.open(key)).keys())requests.push(new URL(request.url).pathname);return requests.sort();});assert.deepEqual(cacheURLs,['/offline.css','/offline.html']);
 await context.setOffline(true);await page.goto(origin+'/');await page.getByRole('heading',{name:'A moment to reconnect.'}).waitFor();assert.equal(await page.locator('form').count(),0);await context.setOffline(false);await page.goto(origin);await page.waitForFunction(()=>typeof api==='function');
 await login('admin-test@form-fire.example');for(const width of [320,390,768,1280])for(const path of ['/admin','/admin/requests','/admin/clients','/admin/training','/admin/contact'])await layout(path,width);
 assert.deepEqual(errors,[]);console.log(`PASS: ${layouts} responsive layouts; timer; private partial-session save/reload; connection checks preserve edits; offline help; no private service-worker cache; client and admin routes.`);
}finally{await browser?.close();await new Promise(r=>app.server.close(r));app.db.close();rmSync(dir,{recursive:true,force:true});}
