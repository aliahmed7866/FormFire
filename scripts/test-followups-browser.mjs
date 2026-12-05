// Exercise Alex's next-step workflow against a disposable real workspace.
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {createApp} from '../src/server.ts';
import {setupAdminTest} from '../src/admin-test.ts';
import {totp} from '../src/auth.ts';
const {chromium}=await import(process.env.FF_PLAYWRIGHT_MODULE?pathToFileURL(resolve(process.env.FF_PLAYWRIGHT_MODULE)).href:'playwright');
const packaged=process.env.FF_CHROMIUM_MODULE?(await import(pathToFileURL(resolve(process.env.FF_CHROMIUM_MODULE)).href)).default:null;
const args=packaged?packaged.args.filter(arg=>!arg.includes('disable-web-security')&&!arg.includes('allow-running-insecure-content')&&!arg.includes('disable-site-isolation')&&!arg.startsWith('--disable-features=')):['--no-sandbox'];
const dir=mkdtempSync(join(tmpdir(),'ff-followups-browser-')),port=8151,origin=`http://127.0.0.1:${port}`;
const app=createApp({dataDir:dir,origin,requireVerification:true}),admin=setupAdminTest(app.db);
const client=app.db.prepare("SELECT * FROM users WHERE email='example-sam@form-fire.example'").get(),other=app.db.prepare("SELECT * FROM users WHERE email='example-jamie@form-fire.example'").get();
await new Promise(r=>app.server.listen(port,'127.0.0.1',r));let browser;
try{
 browser=await chromium.launch({headless:true,args,...(process.env.FF_BROWSER_EXECUTABLE?{executablePath:process.env.FF_BROWSER_EXECUTABLE}:packaged?{executablePath:await packaged.executablePath()}:{})});
 const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const screenshots=process.env.FF_UI_SCREENSHOTS;if(screenshots)mkdirSync(screenshots,{recursive:true});
 const go=async path=>{await page.evaluate(async path=>{history.replaceState(null,'','#'+path);await render();window.scrollTo(0,0);},path);assert.equal(await page.locator('#main [data-error-code]').count(),0,path);};
 const save=async(form,ok=true)=>{const result=page.evaluate(()=>new Promise(resolve=>document.addEventListener('ff:form-result',e=>resolve({ok:e.detail.ok,error:e.detail.form.querySelector('.error')?.textContent}),{once:true})));await form.locator('button[type=submit]').click();const event=await result;assert.equal(event.ok,ok,event.error);await page.waitForFunction(()=>!document.querySelector('form[aria-busy=true]'));};
 const open=()=>app.db.prepare("SELECT * FROM client_followups WHERE user_id=? AND status='open'").get(client.id);
 const route='/portal/clients?client='+client.id+'&followup=1';
 await page.goto(origin);await page.waitForFunction(()=>typeof render==='function');await page.evaluate(async credentials=>api('/auth/login','POST',credentials),{email:admin.email,password:admin.password,otp:totp(admin.secret)});
 await go(route);const today=await page.evaluate(()=>followupToday()),future=await page.evaluate(()=>dateShift(followupToday(),7));
 let form=page.locator('[data-form=followup-save]');await form.locator('[name=title]').fill('Review Sam’s preferred training days');await form.locator('[name=due_on]').fill(today);await save(form);assert.equal(open().title,'Review Sam’s preferred training days');
 for(const width of [320,390,1280]){
  await page.setViewportSize({width,height:844});await go('/portal');
  assert.equal(await page.locator('#owner-task-list [data-owner-task]').filter({hasText:'Review Sam’s preferred training days'}).count(),1);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,'Overview fits '+width);
  if(screenshots)await page.screenshot({path:join(screenshots,'followup-overview-'+width+'.png'),fullPage:false});
  await page.locator('#owner-task-list [data-owner-task]').filter({hasText:'Review Sam’s preferred training days'}).getByRole('link',{name:'Review next step'}).click();await page.locator('.coach-followup[open]').waitFor();
  assert.match(await page.locator('.coach-client-email').innerText(),/example-sam/);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,'Client fits '+width);
  await page.locator('.coach-followup').scrollIntoViewIfNeeded();if(screenshots)await page.screenshot({path:join(screenshots,'followup-client-'+width+'.png'),fullPage:false});
  await page.getByText('Change date or next step',{exact:true}).click();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,'Editor fits '+width);if(screenshots)await page.screenshot({path:join(screenshots,'followup-editor-'+width+'.png'),fullPage:false});await page.getByText('Change date or next step',{exact:true}).click();
 }
 await page.setViewportSize({width:390,height:844});
 await page.getByText('Change date or next step',{exact:true}).click();form=page.locator('[data-form=followup-save]');await form.locator('[name=due_on]').fill(future);await save(form);
 await go('/portal');assert.equal(await page.locator('#owner-task-list [data-owner-task]').filter({hasText:'Review Sam’s preferred training days'}).count(),0);assert.match(await page.locator('.owner-upcoming-followups>summary').innerText(),/1/);
 await page.locator('[data-owner-search]').fill('Sam');const shown=await page.locator('#owner-task-list [data-owner-task]:visible').count();assert.match(await page.locator('[data-owner-count]').innerText(),new RegExp('^'+shown+' of '),'Upcoming steps are not counted by current-task filters');
 await go(route);await save(page.locator('[data-form=followup-state]').filter({has:page.locator('[value=done]')}));assert.equal(open(),undefined);
 await page.locator('[data-followup-history]>summary').focus();await page.keyboard.press('Enter');await page.locator('.followup-history-list li').waitFor();assert.match(await page.locator('.followup-history-list').innerText(),/Done/);
 console.log('CREATE, DUE QUEUE, RESPONSIVE DEEP LINKS, RESCHEDULE, COMPLETION AND HISTORY PASSED');
 // A response can disappear after the write. Retry the same key, never create a second step.
 let lose=true;await page.route('**/api/admin/clients/*/followups',async r=>{if(r.request().method()==='POST'&&lose){lose=false;await r.fetch();await r.abort('failed');}else await r.continue();});
 form=page.locator('[data-form=followup-save]');await form.locator('[name=title]').fill('Keep the next conversation manageable');await save(form,false);assert.ok(open());await save(form);assert.equal(app.db.prepare("SELECT COUNT(*) n FROM client_followups WHERE user_id=? AND status='open'").get(client.id).n,1);await page.unroute('**/api/admin/clients/*/followups');
 await page.getByText('Change date or next step',{exact:true}).click();form=page.locator('[data-form=followup-save]');await form.locator('[name=title]').fill('Unsaved words for Alex');
 await page.evaluate(async id=>{const data=await api('/admin/dashboard'),entry=data.followups.find(f=>f.user_id===id);await api('/admin/followups/'+entry.id,'PUT',{version:entry.version,action:'edit',title:'Saved in another tab',due_on:entry.due_on});},client.id);
 await save(form,false);assert.equal(await form.locator('[name=title]').inputValue(),'Unsaved words for Alex');assert.equal(open().title,'Saved in another tab');
 console.log('LOST RESPONSE RETRY AND CONFLICTING EDIT PRESERVATION PASSED');
 await go(route);await page.getByText('Cancel this follow-up',{exact:true}).click();await save(page.locator('[data-form=followup-state]').filter({has:page.locator('[value=cancelled]')}));assert.equal(open(),undefined);
 await page.locator('[data-followup-history]>summary').click();await page.locator('.followup-history-list').waitFor();assert.match(await page.locator('.followup-history-list').innerText(),/Cancelled/);
 // A delayed save must not replace notes being typed elsewhere.
 let release;const gate=new Promise(r=>release=r);let held;const started=new Promise(r=>held=r);
 await page.route('**/api/admin/clients/*/followups',async r=>{if(r.request().method()==='POST'){held();await gate;}await r.continue();});
 form=page.locator('[data-form=followup-save]');await form.locator('[name=title]').fill('A carefully saved next step');const pending=save(form);await started;
 await go('/portal/clients?client='+other.id);await page.locator('.coach-private-notes>summary').click();const note=page.locator('[data-form=client-notes] textarea');await note.fill('Newer unsaved private note');release();await pending;
 assert.equal(await note.inputValue(),'Newer unsaved private note');assert.equal(await note.evaluate(e=>e===document.activeElement),true);assert.equal(open().title,'A carefully saved next step');await page.unroute('**/api/admin/clients/*/followups');
 assert.deepEqual(errors,[]);console.log('CANCELLATION AND LATE-SAVE PROTECTION FOR OTHER CLIENT WORK PASSED');
}finally{await browser?.close();await new Promise(r=>app.server.close(r));app.db.close();rmSync(dir,{recursive:true,force:true});}
