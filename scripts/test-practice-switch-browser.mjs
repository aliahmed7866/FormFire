// Exercise the account switch through real cookies, client forms and server data.
import assert from 'node:assert/strict';
import {prepareVisualCheckin} from './checkin-browser-helpers.mjs';
import {mkdtempSync,mkdirSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {createApp} from '../src/server.ts';
import {setupAdminTest} from '../src/admin-test.ts';
import {ensurePracticeClient,practiceClientStatus,practiceClientCredentials} from '../src/practice-client.ts';
import {totp} from '../src/auth.ts';
const {chromium}=await import(process.env.FF_PLAYWRIGHT_MODULE?pathToFileURL(resolve(process.env.FF_PLAYWRIGHT_MODULE)).href:'playwright');
const packaged=process.env.FF_CHROMIUM_MODULE?(await import(pathToFileURL(resolve(process.env.FF_CHROMIUM_MODULE)).href)).default:null;
const args=packaged?packaged.args.filter(arg=>!arg.includes('disable-web-security')&&!arg.includes('allow-running-insecure-content')&&!arg.includes('disable-site-isolation')&&!arg.startsWith('--disable-features=')):['--no-sandbox'];
const dir=mkdtempSync(join(tmpdir(),'ff-practice-switch-browser-')),port=8159,origin=`http://127.0.0.1:${port}`;
const app=createApp({dataDir:dir,origin,requireVerification:true}),admin=setupAdminTest(app.db);
ensurePracticeClient(app.db);
const practice=practiceClientStatus(app.db),screenshots=process.env.FF_UI_SCREENSHOTS;
if(screenshots)mkdirSync(screenshots,{recursive:true});
await new Promise(r=>app.server.listen(port,'127.0.0.1',r));let browser;
try {
 browser=await chromium.launch({headless:true,args,...(process.env.FF_BROWSER_EXECUTABLE?{executablePath:process.env.FF_BROWSER_EXECUTABLE}:packaged?{executablePath:await packaged.executablePath()}:{})});
 const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage(),errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 const go=async path=>{await page.evaluate(async path=>{history.replaceState(null,'','#'+path);await render();window.scrollTo(0,0);},path);assert.equal(await page.locator('#main [data-error-code]').count(),0,path);};
 const openPanel=async()=>{await go('/portal/clients');await page.locator('[data-practice-panel]>summary').click();await page.locator('[data-practice-enter]').waitFor();};
 const enter=async()=>{await page.locator('[data-practice-enter]').click();await page.locator('[data-practice-leave]').waitFor();await page.waitForFunction(()=>!practiceSwitchPending);};
 const leave=async()=>{await page.locator('[data-practice-leave]').click();await page.locator('[data-practice-panel]').waitFor();await page.waitForFunction(()=>!practiceSwitchPending);};
 const identity=()=>page.evaluate(()=>api('/session'));
 await page.goto(origin);await page.waitForFunction(()=>typeof render==='function');
 await page.evaluate(async credentials=>api('/auth/login','POST',credentials),{email:admin.email,password:admin.password,otp:totp(admin.secret)});
 await openPanel();const owner=(await identity()).user.id;
 const initialPassword=app.db.prepare('SELECT password FROM users WHERE id=?').get(practice.id).password;
 let enters=0;page.on('request',request=>{if(request.url().endsWith('/api/admin/practice-client/enter')&&request.method()==='POST')enters++;});
 // A delayed write plus another click must produce one server switch only.
 let release;const held=new Promise(resolve=>release=resolve);let arrived;const waiting=new Promise(resolve=>arrived=resolve);
 const hold=async route=>{arrived();await held;await route.continue();};await page.route('**/api/admin/practice-client/enter',hold);
 await page.locator('[data-practice-enter]').click();await waiting;
 await page.evaluate(()=>document.querySelector('[data-practice-enter]').click());
 assert.equal(enters,1);release();await page.locator('[data-practice-leave]').waitFor();await page.waitForFunction(()=>!practiceSwitchPending);await page.unroute('**/api/admin/practice-client/enter',hold);
 assert.equal(enters,1,'A double click never enters twice');
 assert.equal((await identity()).user.id,practice.id);assert.equal((await identity()).user.role,'client');
 assert.equal(await page.evaluate(async()=>{try{await api('/admin/dashboard');return 200;}catch(error){return error.status;}}),403);
 assert.equal(await page.evaluate(()=>adminData),null,'The previous admin data is cleared');
 assert.equal(app.db.prepare('SELECT password FROM users WHERE id=?').get(practice.id).password,initialPassword,'One-click entry does not rotate the practice password');
 for(const width of [320,390,1280]){
  await page.setViewportSize({width,height:844});
  for(const route of ['/portal','/portal/train','/portal/eat','/portal/progress','/portal/profile']){
   await go(route);assert.equal(await page.locator('[data-practice-leave]').count(),1,route+' has a way back');
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,route+' fits '+width);
  }
  if(screenshots)await page.screenshot({path:join(screenshots,'practice-switch-'+width+'.png'),fullPage:false});
 }
 await page.reload();await page.locator('[data-practice-leave]').waitFor();assert.equal((await identity()).user.id,practice.id,'Refresh keeps the real practice session');
 await go('/portal/checkins');const checkin=await prepareVisualCheckin(page,{progress:'Fictional one-click practice check-in.'});
 const saving=page.evaluate(()=>new Promise(resolve=>document.addEventListener('ff:form-result',event=>resolve({ok:event.detail.ok,error:event.detail.error}),{once:true})));
 await checkin.locator('button[type=submit]').click();const saved=await saving;assert.equal(saved.ok,true,saved.error);await page.locator('.checkin-saved').waitFor();
 await leave();assert.equal((await identity()).user.id,owner);assert.equal((await identity()).practice_session,undefined);
 assert.equal(app.db.prepare('SELECT COUNT(*) n FROM checkins WHERE user_id=? AND progress=?').get(practice.id,'Fictional one-click practice check-in.').n,1,'Client actions persist after returning to admin');
 // Cookie changes may succeed while the response body is lost or damaged.
 const loseBody=async route=>{const response=await route.fetch();await route.fulfill({response,body:'{interrupted'});};
 await openPanel();await page.route('**/api/admin/practice-client/enter',loseBody);await enter();await page.unroute('**/api/admin/practice-client/enter',loseBody);
 assert.equal((await identity()).user.id,practice.id,'An interrupted response is reconciled with the actual session');
 await page.route('**/api/practice-client/leave',loseBody);await leave();await page.unroute('**/api/practice-client/leave',loseBody);
 assert.equal((await identity()).user.id,owner);
 // A failed write stays in admin; a failed reconciliation hides the old controls.
 await openPanel();const blocked=route=>route.abort('failed');await page.route('**/api/admin/practice-client/enter',blocked);
 await page.locator('[data-practice-enter]').click();await page.waitForFunction(()=>!practiceSwitchPending);await page.unroute('**/api/admin/practice-client/enter',blocked);
 assert.equal((await identity()).user.id,owner);assert.equal(await page.locator('[data-practice-enter]').isEnabled(),true);
 assert.match(await page.locator('[data-practice-switch-status]').innerText(),/couldn’t reach/i);
 await page.route('**/api/admin/practice-client/enter',loseBody);await page.route('**/api/session',blocked);
 await page.locator('[data-practice-enter]').click();await page.getByRole('button',{name:'Reload your space',exact:true}).waitFor();
 assert.equal(await page.locator('[data-practice-enter]').count(),0,'Unconfirmed identity never leaves the old admin controls usable');
 await page.unroute('**/api/admin/practice-client/enter',loseBody);await page.unroute('**/api/session',blocked);
 await page.getByRole('button',{name:'Reload your space',exact:true}).click();await page.locator('[data-practice-leave]').waitFor();assert.equal((await identity()).user.id,practice.id);await leave();
 // A saved enquiry from another page is still private unfinished work.
 await openPanel();await enter();await go('/portal');
 await page.evaluate(()=>sessionStorage.setItem('ff-draft-coaching',JSON.stringify({goals:'Fictional unfinished enquiry',_step:'1'})));
 page.once('dialog',dialog=>dialog.dismiss());await page.locator('[data-practice-leave]').click();assert.equal((await identity()).user.id,practice.id);
 assert.match(await page.evaluate(()=>sessionStorage.getItem('ff-draft-coaching')),/Fictional unfinished enquiry/);
 page.once('dialog',dialog=>dialog.accept());await leave();assert.equal(await page.evaluate(()=>sessionStorage.getItem('ff-draft-coaching')),null,'Confirmed switch clears the previous account’s enquiry draft');
 // Unsaved edits get one relevant warning; cancelling retains the exact draft.
 await openPanel();await enter();await go('/portal/profile');await page.locator('[data-form=profile] [name=name]').fill('Fictional unsaved practice edit');
 page.once('dialog',dialog=>dialog.dismiss());await page.locator('[data-practice-leave]').click();assert.equal((await identity()).user.id,practice.id);
 assert.equal(await page.locator('[data-form=profile] [name=name]').inputValue(),'Fictional unsaved practice edit');
 page.once('dialog',dialog=>dialog.accept());await leave();assert.equal((await identity()).user.id,owner);
 // Programme drafts on another page also participate in account-switch protection.
 await openPanel();await enter();const programmeRoute=await page.evaluate(async()=>{const data=await api('/training'),programme=data.programmes.find(p=>p.kind==='strength');return trainingRoute(programme.id,programme.sessions[0].id,data.today);});
 await go(programmeRoute);let trainingForm=page.locator('[data-form=training-log]');const priorNotes=await trainingForm.locator('[name=notes]').inputValue();await trainingForm.locator('[name=notes]').fill('Private fictional practice training draft');await go('/portal');
 page.once('dialog',dialog=>dialog.dismiss());await page.locator('[data-practice-leave]').click();assert.equal((await identity()).user.id,practice.id);await go(programmeRoute);assert.equal(await page.locator('[data-form=training-log] [name=notes]').inputValue(),'Private fictional practice training draft');await go('/portal');
 page.once('dialog',dialog=>dialog.accept());await leave();assert.equal(await page.evaluate(()=>trainingDraftStoredKeys().length),0,'Confirmed practice return removes training drafts from browser storage');
 await openPanel();await enter();await go(programmeRoute);trainingForm=page.locator('[data-form=training-log]');assert.equal(await trainingForm.locator('[name=notes]').inputValue(),priorNotes,'An accepted discard cannot return through the next practice session');
 await trainingForm.locator('[name=outcome]').selectOption('partial');await trainingForm.locator('[name=notes]').fill('A confirmed fictional programme note');let releaseTraining,trainingStarted;const trainingGate=new Promise(resolve=>releaseTraining=resolve),trainingSeen=new Promise(resolve=>trainingStarted=resolve);
 const holdTraining=async route=>{if(route.request().method()==='PUT'){trainingStarted();await trainingGate;}await route.continue();};await page.route('**/api/training/*/sessions/*',holdTraining);
 const trainingResult=page.evaluate(()=>new Promise(resolve=>document.addEventListener('ff:form-result',event=>resolve(event.detail.ok),{once:true})));await trainingForm.locator('button[type=submit]').click();await trainingSeen;
 await page.locator('[data-practice-leave]').click();assert.match(await page.locator('[data-practice-switch-status]').innerText(),/Wait for your current save/);assert.equal((await identity()).user.id,practice.id);releaseTraining();assert.equal(await trainingResult,true);await page.unroute('**/api/training/*/sessions/*',holdTraining);await leave();assert.equal((await identity()).user.id,owner);
 console.log('TRAINING PRACTICE GUARDS: off-page draft cancellation/confirmed discard and pending-save account switch protection passed');
 // A stale client button after another tab returned is a session refresh, never a repeat switch.
 await openPanel();await enter();const second=await context.newPage();await second.goto(origin+'/#/portal');await second.locator('[data-practice-leave]').waitFor();
 await second.locator('[data-practice-leave]').click();await second.locator('[data-practice-panel]').waitFor();
 await page.locator('[data-practice-leave]').click();await page.locator('[data-practice-panel]').waitFor();assert.equal((await identity()).user.id,owner);await second.close();
 // Logging in with ordinary practice credentials cannot offer an admin return.
 const status=practiceClientStatus(app.db),credentials=practiceClientCredentials(app.db,{action:'credentials',revision:status.revision},owner);
 const ordinaryContext=await browser.newContext({viewport:{width:390,height:844}}),ordinary=await ordinaryContext.newPage();
 await ordinary.goto(origin+'/#/login');await ordinary.locator('[data-form=login]').waitFor();await ordinary.locator('[name=email]').fill(credentials.email);await ordinary.locator('[name=password]').fill(credentials.password);await ordinary.locator('[data-form=login] button[type=submit]').click();await ordinary.locator('.practice-client-notice').waitFor();
 assert.equal(await ordinary.locator('[data-practice-leave]').count(),0,'The normal practice account has no path back to admin');
 assert.equal(await ordinary.evaluate(async()=>{try{await api('/practice-client/leave','POST',{});return 200;}catch(error){return error.status;}}),403);
 assert.deepEqual(errors,[]);
 console.log('ONE-CLICK PRACTICE ENTRY, CLIENT SAVES, ADMIN RETURN, REAL AUTH BOUNDARIES, REFRESH, DOUBLE CLICKS, LOST RESPONSES, UNSAVED EDITS, STALE TABS AND 320/390/1280 LAYOUTS PASSED');
} finally {await browser?.close();await new Promise(r=>app.server.close(r));app.db.close();rmSync(dir,{recursive:true,force:true});}
