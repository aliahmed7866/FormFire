// Client next actions and interrupted saves against disposable real accounts and SQLite.
import assert from 'node:assert/strict';
import {prepareVisualCheckin} from './checkin-browser-helpers.mjs';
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
const dir=mkdtempSync(join(tmpdir(),'ff-client-journey-')),port=8153,origin=`http://127.0.0.1:${port}`;
const app=createApp({dataDir:dir,origin,requireVerification:true});setupAdminTest(app.db);
const client=app.db.prepare("SELECT * FROM users WHERE email='example-sam@form-fire.example'").get(),password='Fictional client journey password';
app.db.prepare('DELETE FROM checkins WHERE user_id=?').run(client.id);
app.db.prepare('UPDATE users SET password=?,profile=? WHERE id=?').run(passwordHash(password),JSON.stringify({...JSON.parse(client.profile),timezone:'Europe/London'}),client.id);
const plan=app.db.prepare("SELECT * FROM assignments WHERE user_id=? AND kind='training'").get(client.id),snapshot=JSON.parse(plan.snapshot);
snapshot.workouts=Array.from({length:2},(_,i)=>({...snapshot.workouts[0],day:'Every day',name:'Fictional strength session '+(i+1)+(i?' · '+('LongSessionTitle'.repeat(6)):'')}));
app.db.prepare('UPDATE assignments SET snapshot=? WHERE id=?').run(JSON.stringify(snapshot),plan.id);
await new Promise(r=>app.server.listen(port,'127.0.0.1',r));let browser;
try{
 browser=await chromium.launch({headless:true,args,...(process.env.FF_BROWSER_EXECUTABLE?{executablePath:process.env.FF_BROWSER_EXECUTABLE}:packaged?{executablePath:await packaged.executablePath()}:{})});
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const screenshots=process.env.FF_UI_SCREENSHOTS;if(screenshots)mkdirSync(screenshots,{recursive:true});
 const go=async path=>{await page.evaluate(async path=>{history.replaceState(null,'','#'+path);await render();window.scrollTo(0,0);},path);assert.equal(await page.locator('#main [data-error-code]').count(),0,path);};
 const save=async(form,ok=true)=>{const event=page.evaluate(()=>new Promise(resolve=>document.addEventListener('ff:form-result',e=>resolve({ok:e.detail.ok,error:e.detail.form.querySelector('.error')?.textContent}),{once:true})));await form.locator('button[type=submit]').click();const result=await event;assert.equal(result.ok,ok,result.error);};
 const card=i=>page.locator(`[data-daily-item="${plan.id}-workout-${i}"]`);
 const records=()=>app.db.prepare("SELECT * FROM plan_activity WHERE user_id=? AND item_kind='workout' ORDER BY item_index").all(client.id);
 const note=async i=>{const c=card(i);await c.locator('.daily-note-editor>summary').click();return c.locator('[data-form=activity-note]');};
 await page.goto(origin);await page.waitForFunction(()=>typeof render==='function');await page.evaluate(async c=>api('/auth/login','POST',c),{email:client.email,password});
 for(const width of [320,390,1280]){
  await page.setViewportSize({width,height:844});
  for(const path of ['/portal','/portal/today','/portal/plans']){
   await go(path);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,path+' fits '+width);
   if(path==='/portal')assert.equal(await page.locator('.daily-priority').count(),3);
   if(path==='/portal/plans')assert.equal(await page.locator('.client-programme-discovery').getAttribute('open'),null);
   if(screenshots)await page.screenshot({path:join(screenshots,path.split('/').pop()+'-'+width+'.png'),fullPage:false});
  }
 }
 await page.setViewportSize({width:390,height:844});await go('/portal/today');
 await page.locator('.daily-calendar>summary').focus();await page.keyboard.press('Enter');
 assert.match(await page.locator('.week-strip [aria-current=date]').getAttribute('aria-label'),/\d{4} · \d+ saved records? · Selected day/);
 await card(0).locator('[data-daily-action]').click();await page.locator('.daily-recorded').waitFor();assert.equal(records().length,1);
 await card(1).locator('[data-daily-action]').click();await page.waitForFunction(()=>document.querySelectorAll('.daily-recorded [data-kind=workout]').length===2);assert.equal(records().length,2);
 await go('/portal');assert.match(await page.locator('.daily-priority').first().innerText(),/Your training is logged/);
 await go('/portal/today');await page.locator('.daily-recorded>summary').click();await card(0).locator('[data-daily-action]').click();await page.waitForFunction(()=>document.querySelectorAll('.daily-recorded [data-kind=workout]').length===1);assert.equal(records().length,1);
 await go('/portal');assert.match(await page.locator('.daily-priority').first().innerText(),/Fictional strength session 1/);
 console.log('NEXT ACTIONS, REAL COMPLETION/UNDO, PERSONAL PLANS, KEYBOARD CALENDAR AND RESPONSIVE LAYOUT PASSED');
 // A pre-existing note must survive toggling another session; no blanket refresh is allowed.
 await go('/portal/today');let f=await note(0);await f.locator('[name=notes]').fill('An unsaved reflection stays with me.');
 await page.locator('.daily-recorded>summary').click();await card(1).locator('[data-daily-action]').click();await card(1).getByRole('button',{name:'Load latest view'}).waitFor();
 assert.equal(await f.locator('[name=notes]').inputValue(),'An unsaved reflection stays with me.');assert.equal(records().length,0);
 await save(f);await page.locator('.daily-recorded').waitFor();assert.equal(records()[0].notes,'An unsaved reflection stays with me.');
 console.log('PRE-EXISTING SIBLING DRAFT SURVIVES TOGGLE AND SAVES TO SQLITE');
 // A slow note save must leave newer input in a different card intact.
 await go('/portal/today');await page.locator('.daily-recorded>summary').click();f=await note(0);await f.locator('[name=notes]').fill('Confirmed note after a slow connection.');
 let release,started;const gate=new Promise(r=>release=r),seen=new Promise(r=>started=r);
 await page.route('**/api/assignments/*/activity',async r=>{if(r.request().method()==='PUT'){started();await gate;}await r.continue();});
 const pending=save(f);await seen;let sibling=await note(1);await sibling.locator('[name=notes]').fill('Newer words are still mine.');release();await pending;
 assert.equal(await sibling.locator('[name=notes]').inputValue(),'Newer words are still mine.');assert.equal(records()[0].notes,'Confirmed note after a slow connection.');await page.unroute('**/api/assignments/*/activity');
 await save(sibling);await page.locator('.daily-recorded').waitFor();assert.equal(records().length,2);
 console.log('DELAYED NOTE SAVE PRESERVES NEWER SIBLING INPUT');
 // A slow toggle must not replace the account form opened while it waits.
 await go('/portal/today');await page.locator('.daily-recorded>summary').click();let releaseToggle,startedToggle;const toggleGate=new Promise(r=>releaseToggle=r),toggleSeen=new Promise(r=>startedToggle=r);
 await page.route('**/api/assignments/*/activity',async r=>{if(r.request().method()==='PUT'){startedToggle();await toggleGate;}await r.continue();});
 await card(0).locator('[data-daily-action]').click();await toggleSeen;await go('/portal/profile');const name=page.locator('[data-form=profile] [name=name]');await name.fill('Newer unsaved account name');releaseToggle();await page.waitForResponse(r=>r.url().includes('/activity')&&r.request().method()==='PUT');
 assert.equal(await name.inputValue(),'Newer unsaved account name');assert.match(page.url(),/portal\/profile/);await page.unroute('**/api/assignments/*/activity');
 console.log('DELAYED TOGGLE PRESERVES A NEWER ACCOUNT PAGE');
 // Completion and notes share a record: one card cannot race its own writes.
 await go('/portal/today');f=await note(0);await f.locator('[name=notes]').fill('A draft made while completion waits.');
 let releaseSame,startedSame,sameWrites=0;const sameGate=new Promise(r=>releaseSame=r),sameSeen=new Promise(r=>startedSame=r);
 await page.route('**/api/assignments/*/activity',async r=>{if(r.request().method()==='PUT'){sameWrites++;startedSame();await sameGate;}await r.continue();});
 await card(0).locator('[data-daily-action]').click();await sameSeen;
 assert.equal(await f.locator('button[type=submit]').isDisabled(),true,'Note submission waits for the same item’s toggle');
 await f.evaluate(form=>form.requestSubmit());releaseSame();await card(0).getByRole('button',{name:'Load latest view'}).waitFor();
 assert.equal(sameWrites,1,'An overlapping form submit cannot add a second write');assert.equal(await f.locator('[name=notes]').inputValue(),'A draft made while completion waits.');
 assert.equal(await f.locator('button[type=submit]').isEnabled(),true);await page.unroute('**/api/assignments/*/activity');await save(f);await page.locator('.daily-recorded').waitFor();assert.equal(records().find(r=>r.item_index===0).notes,'A draft made while completion waits.');
 await go('/portal/today');await page.locator('.daily-recorded>summary').click();f=await note(0);await f.locator('[name=notes]').fill('The newest note wins.');
 const other=await note(1);await other.locator('[name=notes]').fill('Unrelated draft prevents refresh.');
 let releaseNote,startedNote,noteWrites=0;const noteGate=new Promise(r=>releaseNote=r),noteSeen=new Promise(r=>startedNote=r);
 await page.route('**/api/assignments/*/activity',async r=>{if(r.request().method()==='PUT'){noteWrites++;startedNote();await noteGate;}await r.continue();});
 const sameNote=save(f);await noteSeen;assert.equal(await card(0).locator('[data-daily-action]').isDisabled(),true,'Undo waits for the same item’s note');
 await card(0).locator('[data-daily-action]').evaluate(button=>button.click());releaseNote();await sameNote;assert.equal(noteWrites,1);
 assert.equal(records().find(r=>r.item_index===0).notes,'The newest note wins.');assert.equal(await other.locator('[name=notes]').inputValue(),'Unrelated draft prevents refresh.');
 assert.equal(await card(0).locator('[data-daily-action]').isDisabled(),true,'An unrefreshed toggle cannot submit its old saved note');
 await page.unroute('**/api/assignments/*/activity');
 console.log('SAME-ITEM NOTE/TOGGLE WRITES ARE SERIALISED, NEWER NOTES AND OTHER DRAFTS SURVIVE');
 // An optional planner outage keeps genuine training and coaching choices usable.
 await page.route('**/api/planner?*',r=>r.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'Temporary fixture outage'})}));
 await go('/portal');assert.equal(await page.locator('.daily-priority').count(),3);assert.match(await page.locator('.client-load-notice').innerText(),/your meal planner/);assert.match(await page.locator('.daily-priority').first().innerText(),/Your training is logged/);
 await page.unroute('**/api/planner?*');await page.locator('.client-load-notice [data-action=retry-page]').click();await page.locator('.client-load-notice').waitFor({state:'detached'});
 console.log('PARTIAL LOAD RECOVERY RETAINS REAL NEXT ACTIONS AND RETRY SUCCEEDS');
 // Native button clicks have a microtask checkpoint between event listeners.
 // Capture the selected energy before locking; ignore re-submission while it waits.
 await go('/portal/checkins');const checkin=await prepareVisualCheckin(page,{progress:'Fictional reflection from an actual button click.'});
 let releaseCheckin,startedCheckin,checkinPosts=0;const checkinGate=new Promise(r=>releaseCheckin=r),checkinSeen=new Promise(r=>startedCheckin=r);
 await page.route('**/api/checkins',async r=>{if(r.request().method()==='POST'){checkinPosts++;assert.equal(r.request().postDataJSON().reflection.answers.energy,'4','Selected energy survives capture and locking');startedCheckin();await checkinGate;await r.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'Temporary check-in fixture outage'})});}else await r.continue();});
 const failedCheckin=save(checkin,false);await checkinSeen;await page.waitForFunction(()=>document.querySelector('[data-form=checkin] [name=energy]').disabled);
 await checkin.evaluate(f=>f.requestSubmit());releaseCheckin();await failedCheckin;assert.equal(checkinPosts,1,'A second submit cannot overwrite the first pending draft');
 assert.equal(await checkin.locator('[name=energy][value="4"]').isEnabled(),true);assert.equal(await checkin.locator('[name=energy][value="4"]').isChecked(),true);assert.equal(await checkin.locator('[name=progress]').getAttribute('readonly'),null);assert.equal(await checkin.locator('[name=progress]').inputValue(),'Fictional reflection from an actual button click.');
 await page.unroute('**/api/checkins');await save(checkin);await page.locator('.checkin-saved').waitFor();const recordedCheckins=app.db.prepare('SELECT energy FROM checkins WHERE user_id=?').all(client.id);assert.deepEqual(recordedCheckins.map(c=>c.energy),[4]);
 assert.deepEqual(errors,[]);console.log('REAL CHECK-IN CLICK PRESERVES ENERGY, PENDING DEDUPE, FAILED-SEND UNLOCK AND RETRY SAVE');
}finally{await browser?.close();await new Promise(r=>app.server.close(r));app.db.close();rmSync(dir,{recursive:true,force:true});}
