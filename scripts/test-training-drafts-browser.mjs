// Fictional, disposable records exercise draft recovery and explicit completion.
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createApp} from '../src/server.ts';
import {setupAdminTest} from '../src/admin-test.ts';
import {passwordHash} from '../src/auth.ts';
const {chromium}=await import(process.env.FF_PLAYWRIGHT_MODULE?pathToFileURL(resolve(process.env.FF_PLAYWRIGHT_MODULE)).href:'playwright');
const packaged=process.env.FF_CHROMIUM_MODULE?(await import(pathToFileURL(resolve(process.env.FF_CHROMIUM_MODULE)).href)).default:null;
const args=packaged?packaged.args.filter(arg=>!arg.includes('disable-web-security')&&!arg.includes('allow-running-insecure-content')&&!arg.includes('disable-site-isolation')&&!arg.startsWith('--disable-features=')):['--no-sandbox'];
const dir=mkdtempSync(join(tmpdir(),'ff-training-drafts-')),origin='http://127.0.0.1:8159',app=createApp({dataDir:dir,origin,requireVerification:false});
setupAdminTest(app.db);const password='Fictional training draft password';app.db.prepare('UPDATE users SET password=?').run(passwordHash(password));
await new Promise(r=>app.server.listen(8159,'127.0.0.1',r));
let browser;
try{
 browser=await chromium.launch({headless:true,args,...(packaged?{executablePath:await packaged.executablePath()}:process.env.FF_BROWSER_EXECUTABLE?{executablePath:process.env.FF_BROWSER_EXECUTABLE}:{})});
 const context=await browser.newContext({reducedMotion:'reduce'}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',dialog=>dialog.accept());
 await page.goto(origin);await page.waitForFunction(()=>typeof api==='function');
 const login=async email=>{await page.evaluate(async({email,password})=>{if(session.user)await api('/auth/logout','POST',{});setWorkspaceSession(await api('/auth/login','POST',{email,password}));},{email,password});};
 const go=async path=>{await page.evaluate(async path=>{history.replaceState(null,'','#'+path);await render();},path);assert.equal(await page.locator('#main [data-error-code]').count(),0,path);};
 await login('example-sam@form-fire.example');
 const route='/portal/programmes?id=walk-run-9&session=w1s1';await go(route);
 const f=()=>page.locator('form[data-form="training-log"]'),notes=()=>f().locator('[name=notes]'),outcome=()=>f().locator('[name=outcome]'),effort=()=>f().locator('[name=effort]'),save=()=>f().locator('[type=submit]');
 const today=await f().locator('[name=day]').inputValue(),yesterday=await page.evaluate(day=>dateShift(day,-1),today);
 await notes().fill('Fictional draft to bring back.');await outcome().selectOption('partial');await effort().selectOption('2');
 await go('/portal');await go(route);assert.equal(await notes().inputValue(),'Fictional draft to bring back.');assert.equal(await outcome().inputValue(),'partial');
 await page.reload();await f().waitFor();assert.equal(await notes().inputValue(),'Fictional draft to bring back.');assert.match(await page.locator('[data-training-draft-message]').innerText(),/draft is back/);
 await go(route+'&day='+yesterday);assert.equal(await notes().inputValue(),'');assert.equal(await outcome().inputValue(),'');await notes().fill('Yesterday only.');
 await go(route);assert.equal(await notes().inputValue(),'Fictional draft to bring back.');
 await page.route('**/api/training/walk-run-9/sessions/w1s1',route=>route.request().method()==='PUT'?route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'Fictional connection interruption'})}):route.continue());
 await save().click();await page.waitForFunction(()=>!document.querySelector('form[data-form="training-log"]')?.hasAttribute('aria-busy'));assert.equal(await save().isEnabled(),true);assert.equal(await notes().inputValue(),'Fictional draft to bring back.');assert.equal(app.db.prepare('SELECT COUNT(*) n FROM programme_sessions').get().n,0);
 await page.unroute('**/api/training/walk-run-9/sessions/w1s1');
 let dropped=false;await page.route('**/api/training/walk-run-9/sessions/w1s1',async route=>{if(route.request().method()==='PUT'&&!dropped){dropped=true;await route.fetch();await route.abort('failed');}else await route.continue();});
 await save().click();await page.waitForFunction(()=>!document.querySelector('form[data-form="training-log"]')?.hasAttribute('aria-busy'));assert.equal(app.db.prepare('SELECT COUNT(*) n FROM programme_sessions').get().n,1);assert.equal(await save().isEnabled(),true);assert.equal(await notes().inputValue(),'Fictional draft to bring back.');
 await save().click();await page.waitForFunction(()=>document.querySelector('form[data-form="training-log"] [name=version]')?.value==='1');assert.equal(app.db.prepare('SELECT COUNT(*) n FROM programme_sessions').get().n,1);assert.equal(await page.locator('[data-training-draft-discard]').isVisible(),false);
 await page.unroute('**/api/training/walk-run-9/sessions/w1s1');
 // A later draft never silently overwrites another tab's newer saved record.
 await notes().fill('My local draft remains private.');await page.evaluate(async day=>api('/training/walk-run-9/sessions/w1s1','PUT',{day,version:1,outcome:'completed',effort:3,notes:'Fictional saved change in another tab.'}),today);
 await page.reload();await f().waitFor();await page.locator('[data-training-draft-conflict]').waitFor();assert.equal(await notes().inputValue(),'Fictional saved change in another tab.');assert.equal(await save().isEnabled(),false);assert.match(await page.locator('[data-training-draft-conflict]').innerText(),/My local draft remains private/);
 await page.locator('[data-training-draft-use]').click();assert.equal(await notes().inputValue(),'My local draft remains private.');assert.equal(await outcome().inputValue(),'partial');assert.equal(await f().locator('[name=version]').inputValue(),'2');assert.equal(await save().isEnabled(),true);
 await save().click();await page.waitForFunction(()=>document.querySelector('form[data-form="training-log"] [name=version]')?.value==='3');assert.equal(app.db.prepare('SELECT notes FROM programme_sessions WHERE day=?').get(today).notes,'My local draft remains private.');
 await notes().fill('Discard me.');await page.locator('[data-training-draft-discard]').click();assert.equal(await notes().inputValue(),'My local draft remains private.');assert.equal(await page.locator('[data-training-draft-discard]').isVisible(),false);
 // Reopening after a dropped response reconciles exact saved content without a retry.
 await go(route+'&day='+yesterday);assert.equal(await notes().inputValue(),'Yesterday only.');await outcome().selectOption('skipped');
 await page.route('**/api/training/walk-run-9/sessions/w1s1',async route=>{if(route.request().method()==='PUT'){await route.fetch();await route.abort('failed');}else await route.continue();});
 await save().click();await page.waitForFunction(()=>!document.querySelector('form[data-form="training-log"]')?.hasAttribute('aria-busy'));await page.unroute('**/api/training/walk-run-9/sessions/w1s1');await page.reload();await f().waitFor();assert.equal(await page.locator('[data-training-draft-conflict]').count(),0);assert.equal(await page.locator('[data-training-draft-discard]').isVisible(),false);assert.equal(await outcome().inputValue(),'skipped');
 // Reopening a pending save keeps newer edits and advances only its known revision.
 const second='/portal/programmes?id=walk-run-9&session=w1s2';await go(second);await outcome().selectOption('partial');await notes().fill('First pending notes.');
 let releasePending;const gate=new Promise(resolve=>releasePending=resolve);let held=false;
 await page.route('**/api/training/walk-run-9/sessions/w1s2',async route=>{if(route.request().method()==='PUT'&&!held){held=true;await gate;}await route.continue();});
 await save().click();await page.waitForFunction(()=>trainingDraftPending.size===1);await go('/portal');await go(second);await notes().fill('Newer edits while saving.');assert.equal(await f().locator('[name=version]').inputValue(),'0');
 releasePending();await page.waitForFunction(()=>trainingDraftPending.size===0&&document.querySelector('form[data-form="training-log"] [name=version]')?.value==='1');assert.equal(await notes().inputValue(),'Newer edits while saving.');assert.match(await page.locator('[data-training-draft-message]').innerText(),/newer edits/);
 await save().click();await page.waitForFunction(()=>document.querySelector('form[data-form="training-log"] [name=version]')?.value==='2');assert.equal(app.db.prepare('SELECT notes FROM programme_sessions WHERE session_id=? AND day=?').get('w1s2',today).notes,'Newer edits while saving.');await page.unroute('**/api/training/walk-run-9/sessions/w1s2');
 const output=process.env.FF_UI_SCREENSHOTS;if(output)mkdirSync(output,{recursive:true});
 for(const width of [320,390,768,1280]){await page.setViewportSize({width,height:900});await go(route);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);assert.equal(await page.locator('.training-background').getAttribute('open'),null);assert.equal(await page.locator('.training-recovery').isVisible(),true);assert.equal(await page.locator('.training-safety').isVisible(),true);if(output)await page.screenshot({path:join(output,'training-draft-'+width+'.png'),fullPage:true});}
 await notes().fill('Do not keep this after sign out.');await go('/portal');await page.evaluate(async()=>{await api('/auth/logout','POST',{});setWorkspaceSession(await api('/session'));});assert.equal(await page.evaluate(()=>trainingDraftStoredKeys().length),0);assert.equal(await page.evaluate(()=>trainingDraftMemory.size),0);
 assert.deepEqual(errors,[]);console.log('PASS: session/date drafts, reload/navigation, explicit save, failed/lost-response recovery, pending-navigation rebase, saved-version review, discard, four layouts and account cleanup; no browser errors.');
}finally{await browser?.close();await new Promise(r=>app.server.close(r));app.db.close();rmSync(dir,{recursive:true,force:true});}
