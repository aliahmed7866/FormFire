// Real browser and SQLite checks for progressive disclosure without losing saved data.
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
const dir=mkdtempSync(join(tmpdir(),'ff-client-simplicity-')),port=8149,origin=`http://127.0.0.1:${port}`;
const app=createApp({dataDir:dir,origin,requireVerification:true});setupAdminTest(app.db);
const client=app.db.prepare("SELECT * FROM users WHERE email='example-sam@form-fire.example'").get(),password='Fictional client simplicity password';
const original={...JSON.parse(client.profile),timezone:'Europe/London',equipment:'Fictional dumbbells',target_weight_kg:75,height_cm:175,hide_weight:true};
app.db.prepare('UPDATE users SET password=?,profile=? WHERE id=?').run(passwordHash(password),JSON.stringify(original),client.id);
await new Promise(r=>app.server.listen(port,'127.0.0.1',r));
let browser;
try{
 browser=await chromium.launch({headless:true,args,...(process.env.FF_BROWSER_EXECUTABLE?{executablePath:process.env.FF_BROWSER_EXECUTABLE}:packaged?{executablePath:await packaged.executablePath()}:{})});
 const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[],writes=[];
 page.on('pageerror',e=>errors.push(e.message));
 const screenshots=process.env.FF_UI_SCREENSHOTS;if(screenshots)mkdirSync(screenshots,{recursive:true});
 const go=async path=>{await page.evaluate(async path=>{history.replaceState(null,'','#'+path);await render();window.scrollTo(0,0);},path);assert.equal(await page.locator('#main [data-error-code]').count(),0,path);};
 const save=async form=>{const event=page.evaluate(()=>new Promise(resolve=>document.addEventListener('ff:form-result',e=>resolve({ok:e.detail.ok,error:e.detail.form.querySelector('.error')?.textContent}),{once:true})));await form.locator('button[type=submit]').click();const result=await event;assert.equal(result.ok,true,result.error);await page.waitForFunction(()=>!document.querySelector('form[aria-busy=true]'));};
 const profile=()=>JSON.parse(app.db.prepare('SELECT profile FROM users WHERE id=?').get(client.id).profile);
 await page.goto(origin);await page.waitForFunction(()=>typeof render==='function');
 await page.evaluate(async credentials=>api('/auth/login','POST',credentials),{email:client.email,password});await go('/portal/profile');
 await page.evaluate(async()=>{const recipes=await api('/nutrition/recipes?limit=10'),recipe=recipes.recipes.find(r=>r.nutrition);await api('/nutrition/diary','POST',{kind:'recipe',source_id:recipe.id,day:localNutritionDay(),slot:'lunch',quantity:1,idempotency_key:crypto.randomUUID()});await api('/metrics','POST',{day:dateShift(localNutritionDay(),-1),metric:'energy',value:3,unit:'/5',reps:0,context:'',idempotency_key:crypto.randomUUID()});});
 page.on('request',r=>{if(!['GET','HEAD'].includes(r.method()))writes.push(r.url());});
 for(const width of [320,390,1280]){
  await page.setViewportSize({width,height:844});
  for(const route of ['nutrition','progress','profile','security']){
   await go('/portal/'+route);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,route+' fits '+width);
   if(screenshots)await page.screenshot({path:join(screenshots,route+'-'+width+'.png'),fullPage:true});
   console.log(route,width,await page.locator('.workspace-content').evaluate(e=>({height:Math.round(e.getBoundingClientRect().height),visibleControls:[...e.querySelectorAll('input,select,textarea,button')].filter(c=>c.checkVisibility()).length})));
  }
 }
 assert.equal(writes.length,0,'Viewing the simplified pages must not write records');
 await page.setViewportSize({width:390,height:844});await go('/portal/profile');
 let form=page.locator('[data-form=profile]');assert.equal(await form.locator('input:visible,select:visible,textarea:visible').count(),1,'Only the name field starts open');
 const goals=form.locator('.profile-section').nth(0),preferences=form.locator('.profile-section').nth(2);
 await goals.locator(':scope>summary').focus();await page.keyboard.press('Enter');assert.equal(await goals.getAttribute('open'),'');
 await goals.locator('.profile-optional>summary').click();await form.locator('[name=height_cm]').fill('25');await goals.locator(':scope>summary').click();
 await form.locator('button[type=submit]').click();assert.equal(await goals.getAttribute('open'),'');assert.equal(await form.locator('[name=height_cm]').evaluate(e=>e===document.activeElement),true,'Invalid closed field is revealed and focused');
 await form.locator('[name=height_cm]').fill('175');await goals.locator(':scope>summary').click();await form.locator('[name=name]').fill('Example · Sam updated');
 const beforeWrites=writes.length;await preferences.locator(':scope>summary').click();await form.locator('[name=units]').selectOption('imperial');await preferences.locator(':scope>summary').click();assert.equal(writes.length,beforeWrites,'Disclosure and editing do not auto-save');
 await save(form);await go('/portal/profile');assert.equal(profile().units,'imperial');for(const key of ['goals','preferences','dietary','equipment','height_cm','target_weight_kg','hide_weight'])assert.deepEqual(profile()[key],original[key],key+' survives a closed section save');
 console.log('PROFILE: KEYBOARD DISCLOSURE, NATIVE VALIDATION AND SAVED HIDDEN FIELDS PASSED');
 await go('/portal/nutrition');assert.equal(await page.locator('.nutrition-totals').isVisible(),false);await page.locator('.food-diary-summary>summary').click();assert.equal(await page.locator('.nutrition-totals').isVisible(),true);
 const entry=page.locator('.nutrition-entry').first();await entry.locator('.diary-nutrition-details>summary').click();assert.match(await entry.locator('.diary-nutrition-details').innerText(),/Estimated for logged quantity/);
 await entry.getByText('Edit this entry',{exact:true}).click();form=entry.locator('[data-form=nutrition-edit]');await form.locator('[name=quantity]').fill('2');await save(form);await go('/portal/nutrition');assert.equal(await page.locator('[data-form=nutrition-edit] [name=quantity]').first().inputValue(),'2');
 await page.locator('.recent-meals>summary').click();const recent=page.locator('.recent-meals>details').first();await recent.locator(':scope>summary').click();await recent.locator('[name=quantity]').fill('0.5');await save(recent.locator('form'));await go('/portal/nutrition');assert.equal(await page.locator('.nutrition-entry').count(),2,'Repeat meal survives refresh');
 console.log('FOOD: OPTIONAL TOTALS, PORTION EDIT AND REPEATED MEAL SAVE PASSED');
 await go('/portal/progress?metric=energy');form=page.locator('[data-form=fitness-filter]');assert.equal(await form.locator('[name=range]').isVisible(),false);await form.locator('summary').click();await form.locator('[name=range]').selectOption('all');await save(form);await page.waitForURL(/range=all/);await page.waitForFunction(()=>document.querySelector('.fitness-chart-scope')?.textContent.includes('All records'));
 await page.locator('[data-fitness-log-jump]').click();assert.equal(await page.locator('#fitness-log h3').evaluate(e=>e===document.activeElement),true);
 form=page.locator('[data-form=fitness-log]');await form.locator('[data-fitness-energy="4"]').click();await form.locator('.fitness-log-notes>summary').click();await form.locator('[name=notes]').fill('Fictional note after simplifying.');await save(form);await go('/portal/progress?metric=energy&range=all');
 await page.locator('.fitness-records>summary').click();assert.match(await page.locator('.fitness-story-table').innerText(),/Fictional note after simplifying/);
 assert.equal(app.db.prepare("SELECT notes FROM fitness_metrics WHERE user_id=? ORDER BY created_at DESC, rowid DESC LIMIT 1").get(client.id).notes,'Fictional note after simplifying.');
 console.log('PROGRESS: FILTERS, LOG JUMP, REAL SAVE AND ACCESSIBLE RAW HISTORY PASSED');
 await go('/portal/security');assert.match(await page.locator('[data-section-toggle] strong').innerText(),/Account security/);assert.equal(await page.locator('[data-security-form] input:visible').count(),0);
 const second=await browser.newContext(),other=await second.newPage();await other.goto(origin);await other.waitForFunction(()=>typeof render==='function');await other.evaluate(async c=>api('/auth/login','POST',c),{email:client.email,password});
 const devices=page.locator('.security-setting').nth(2);await devices.locator('summary').click();await devices.locator('[name=password]').fill(password);await devices.locator('button[type=submit]').click();await page.waitForFunction(()=>document.querySelector('[data-session-count]').textContent.includes('signed out'));
 assert.equal(await other.evaluate(async()=>{const s=await api('/session');return s.user;}),null,'Other real session is revoked');await second.close();
 const recovery=page.locator('.security-setting').first();await recovery.locator('summary').click();await recovery.locator('[name=password]').fill(password);await recovery.locator('button[type=submit]').click();await page.locator('dialog .security-codes').waitFor();assert.equal(await page.locator('dialog .security-codes code').count(),8);await page.keyboard.press('Escape');
 const change=page.locator('.security-setting').nth(1);await change.locator('summary').click();await change.locator('[name=password]').fill(password);await change.locator('[name=new_password]').fill('Updated fictional client password');await change.locator('[name=confirm_password]').fill('Updated fictional client password');await change.locator('button[type=submit]').click();await page.waitForURL('**/#/login');await page.waitForFunction(()=>document.querySelector('[data-form=login]'));
 await page.locator('[data-form=login] [name=email]').fill(client.email);await page.locator('[data-form=login] [name=password]').fill('Updated fictional client password');await save(page.locator('[data-form=login]'));await page.waitForFunction(()=>document.querySelector('.workspace-content'));
 assert.deepEqual(errors,[]);console.log('SECURITY: RECOVERY CODES, OTHER-SESSION REVOCATION AND PASSWORD CHANGE/RELOGIN PASSED');
}finally{await browser?.close();await new Promise(r=>app.server.close(r));app.db.close();rmSync(dir,{recursive:true,force:true});}
