// Real-browser checks for explicit repeat logging and date-focused meal planning.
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
const dir=mkdtempSync(join(tmpdir(),'ff-food-shortcuts-')),origin='http://127.0.0.1:8174',app=createApp({dataDir:dir,origin,requireVerification:true});setupAdminTest(app.db);
const alice=app.db.prepare("SELECT * FROM users WHERE email='example-sam@form-fire.example'").get(),bob=app.db.prepare("SELECT * FROM users WHERE email='example-jamie@form-fire.example'").get(),password='Fictional food shortcut fixture password';
for(const user of [alice,bob])app.db.prepare('UPDATE users SET password=? WHERE id=?').run(passwordHash(password),user.id);
await new Promise(r=>app.server.listen(8174,'127.0.0.1',r));let browser;
try{
 browser=await chromium.launch({headless:true,args,...(process.env.FF_BROWSER_EXECUTABLE?{executablePath:process.env.FF_BROWSER_EXECUTABLE}:packaged?{executablePath:await packaged.executablePath()}:{})});
 const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[],writes=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!['GET','HEAD'].includes(r.method()))writes.push(r.url());});
 const shots=process.env.FF_UI_SCREENSHOTS;if(shots)mkdirSync(shots,{recursive:true});
 const go=async path=>{await page.evaluate(async path=>{history.replaceState(null,'','#'+path);await render();window.scrollTo(0,0);},path);assert.equal(await page.locator('#main [data-error-code]').count(),0,path);};
 const outcome=()=>page.evaluate(()=>new Promise(resolve=>{const listener=e=>{document.removeEventListener('ff:form-result',listener);resolve({ok:e.detail.ok,error:e.detail.form.querySelector('.error')?.textContent});};document.addEventListener('ff:form-result',listener);}));
 const save=async form=>{const result=outcome();await form.locator('button[type=submit]').click();return await result;};
 const count=user=>app.db.prepare('SELECT COUNT(*) n FROM food_diary WHERE user_id=?').get(user.id).n;
 await page.goto(origin);await page.waitForFunction(()=>typeof render==='function');
 await page.evaluate(async c=>api('/auth/login','POST',c),{email:alice.email,password});await go('/portal/nutrition');
 const fixture=await page.evaluate(async()=>{
  const day=localNutritionDay(),previous=dateShift(day,-1),other=dateShift(day,1),recipes=(await api('/nutrition/recipes?limit=20')).recipes.filter(r=>r.nutrition).slice(0,4),entries=[];
  for(const [i,r] of recipes.entries())entries.push(await api('/nutrition/diary','POST',{kind:'recipe',source_id:r.id,day:previous,slot:i===0?'breakfast':'lunch',quantity:i===0?1.5:1,idempotency_key:crypto.randomUUID()}));
  const planned=[];for(const mealDay of [day,day,other])planned.push(await api('/planner','POST',{recipe_id:recipes[0].id,day:mealDay,slot:'dinner',quantity:2,idempotency_key:crypto.randomUUID()}));
  return {day,previous,other,planned,recipes,entries};
 });
 const beforeRead=count(alice),beforeWrites=writes.length;
 await go('/portal/nutrition?day='+fixture.day);
 assert.equal(await page.locator('.food-repeat>[data-repeat-meal]').count(),3);assert.equal(await page.locator('.food-repeat-more').count(),1);
 assert.equal(await page.locator('.repeat-meal-options[open]').count(),0);
 let first=page.locator('.food-repeat>[data-repeat-meal]').first(),form=first.locator('form');
 assert.equal(await form.locator('[name=day]').inputValue(),fixture.day);assert.match(await first.locator('[data-repeat-summary]').innerText(),/1 serving · Lunch/);
 assert.equal(await form.locator('button[type=submit]').isVisible(),true);
 assert.equal(await page.locator('.food-repeat').evaluate(e=>e.compareDocumentPosition(document.querySelector('.food-diary-summary'))&Node.DOCUMENT_POSITION_FOLLOWING),4,'Recent meals precede optional nutrition totals');
 await first.locator('.repeat-meal-options>summary').focus();await page.keyboard.press('Enter');
 await form.locator('[name=quantity]').fill('0.5');await form.locator('[name=slot]').selectOption('dinner');assert.match(await first.locator('[data-repeat-summary]').innerText(),/0.5 servings · Dinner/);
 assert.equal(writes.length,beforeWrites,'Opening and adjusting a shortcut never writes food');
 const sourceId=await form.locator('[name=source_entry_id]').inputValue(),source=app.db.prepare('SELECT * FROM food_diary WHERE id=?').get(sourceId);
 assert.equal((await save(form)).ok,true);assert.equal(count(alice),beforeRead+1);
 const saved=app.db.prepare('SELECT * FROM food_diary WHERE user_id=? ORDER BY rowid DESC LIMIT 1').get(alice.id);
 assert.equal(saved.day,fixture.day);assert.equal(saved.slot,'dinner');assert.equal(saved.quantity,0.5);assert.equal(saved.snapshot,source.snapshot,'Repeat retains the original nutrition snapshot');
 console.log('REPEAT: visible original portion, explicit save, keyboard adjustments, target date and immutable snapshot passed');

 // A dropped response must retain the same key and allow a safe exact retry.
 await go('/portal/nutrition?day='+fixture.day);form=page.locator('.food-repeat>[data-repeat-meal] form').first();const repeatKey=await form.locator('[name=idempotency_key]').inputValue();
 await page.route('**/api/nutrition/repeat',async route=>{await route.fetch();await route.abort('failed');},{times:1});
 const countBeforeLost=count(alice);assert.equal((await save(form)).ok,false);assert.equal(count(alice),countBeforeLost+1);assert.equal(await form.locator('[name=idempotency_key]').inputValue(),repeatKey);assert.equal(await form.locator('button[type=submit]').isEnabled(),true);
 await form.locator('.repeat-meal-options>summary').click();await form.locator('[name=quantity]').fill('0.75');assert.equal((await save(form)).ok,false);assert.equal(count(alice),countBeforeLost+1,'Changed retry is rejected without another record');await form.locator('[name=quantity]').fill('0.5');assert.equal((await save(form)).ok,true);assert.equal(count(alice),countBeforeLost+1,'Exact retry does not duplicate meal');
 await go('/portal/nutrition?day='+fixture.day);form=page.locator('.food-repeat>[data-repeat-meal] form').first();
 let release,arrive;const gate=new Promise(r=>release=r),arrived=new Promise(r=>arrive=r);let requests=0;
 await page.route('**/api/nutrition/repeat',async route=>{requests++;arrive();await gate;await route.continue();},{times:1});
 const sending=outcome();await form.locator('button[type=submit]').click();await arrived;await form.evaluate(f=>f.requestSubmit());assert.equal(requests,1,'Repeated submission is held while pending');assert.equal(await form.locator('[name=slot]').isEnabled(),false);
 await go('/portal/nutrition?day='+fixture.previous);release();assert.equal((await sending).ok,true);assert.equal(new URL(await page.url()).hash,'#/portal/nutrition?day='+fixture.previous,'Late save does not steal chosen diary date');
 console.log('RETRY: lost response, duplicate taps, pending lock and date navigation passed');

 // Same stale-response rule applies when the account changes during a write.
 await go('/portal/nutrition?day='+fixture.day);form=page.locator('.food-repeat>[data-repeat-meal] form').first();
 let releaseAccount,arriveAccount;const accountGate=new Promise(r=>releaseAccount=r),accountArrived=new Promise(r=>arriveAccount=r);const bobBefore=count(bob);
 await page.route('**/api/nutrition/repeat',async route=>{arriveAccount();await accountGate;await route.continue();},{times:1});
 const oldSave=outcome();await form.locator('button[type=submit]').click();await accountArrived;
 await page.evaluate(async c=>api('/auth/login','POST',c),{email:bob.email,password});await go('/portal/nutrition?day='+fixture.previous);
 releaseAccount();await oldSave;assert.equal(count(bob),bobBefore);assert.equal(await page.evaluate(()=>session.user.id),bob.id);assert.equal(await page.locator('.food-repeat').count(),0,'Prior account shortcuts are absent');
 await page.evaluate(async c=>api('/auth/login','POST',c),{email:alice.email,password});

 // Opening a day or focusing a meal only selects a view; the whole week's shopping stays intact.
 const plannerPath='/portal/planner?day='+fixture.day+'&meal='+fixture.planned[1].id,plannerWrites=writes.length;
 await go(plannerPath);assert.equal(await page.locator('.planner-day-links>a').count(),7);assert.equal(await page.locator('.planner-selected-day').count(),1);assert.equal(await page.locator('.planner-selected-day').getAttribute('data-planner-day'),fixture.day);assert.equal(await page.locator('.planner-selected-day [data-planned-meal]').count(),2);assert.equal(await page.locator('[data-meal-selected=true]').getAttribute('data-planned-meal'),fixture.planned[1].id);
 assert.equal(await page.locator('.planner-selected-day [data-planned-meal]').first().getAttribute('data-planned-meal'),fixture.planned[1].id);
 assert.equal(await page.locator('.planner-meal-estimates .nutrition-macros').first().isVisible(),false,'Estimates stay optional while cooking and logging actions remain visible');await page.locator('.planner-meal-estimates>summary').first().click();assert.equal(await page.locator('.planner-meal-estimates .nutrition-macros').first().isVisible(),true);const shoppingBefore=await page.locator('.planner-shopping .shopping-items').innerText();
 const dayLink=page.locator('.planner-day-links>a[href="#/portal/planner?day='+fixture.other+'"]');if(await dayLink.count())await dayLink.click();else await go('/portal/planner?day='+fixture.other);
 await page.waitForFunction(day=>document.querySelector('[data-planner-day]')?.dataset.plannerDay===day,fixture.other);assert.equal(await page.locator('.planner-selected-day [data-planned-meal]').count(),1);
 if(new Date(fixture.day+'T12:00:00Z').getUTCDay()!==0)assert.equal(await page.locator('.planner-shopping .shopping-items').innerText(),shoppingBefore,'Changing days in one week leaves aggregate shopping intact');
 await go('/portal/planner?day='+fixture.day+'&meal='+fixture.planned[2].id);assert.equal(await page.locator('[data-meal-selected=true]').count(),0,'A focus from another day cannot select a meal');
 await go('/portal/planner?day='+fixture.day+'&meal=missing');assert.equal(await page.locator('[data-meal-selected=true]').count(),0,'Stale meal focus is harmless');
 assert.equal(writes.length,plannerWrites,'Planner navigation and focus never log a meal');
 // Independent ticks must leave open meal edits intact, including after a lost response.
 await go(plannerPath);
 const mealEdit=page.locator('[data-meal-selected] form[data-form=rhythm-plan-edit]');
 await mealEdit.locator('..').locator('summary').click();
 await mealEdit.locator('[name=quantity]').fill('3.75');
 await page.locator('[data-shopping-jump]').click();
 assert.equal(await page.locator('#planner-shopping-title').evaluate(el=>el===document.activeElement),true);
 const list=page.locator('.planner-shopping'),ticks=list.locator('[data-planner-shop]'),one=ticks.nth(0),two=ticks.nth(1);
 const shoppingReads=[];page.on('request',r=>{if(r.method()==='GET'&&new URL(r.url()).pathname==='/api/planner')shoppingReads.push(r.url());});
 const heldTick=Promise.withResolvers(),releaseTick=Promise.withResolvers(),firstId=await one.getAttribute('data-planner-shop');
 const holdTick=async route=>{
  if(route.request().postDataJSON().food_id===firstId){heldTick.resolve();await releaseTick.promise;}
  await route.continue();
 };
 await page.route('**/api/planner/shopping',holdTick);
 await one.check();await heldTick.promise;
 await two.check();await page.waitForFunction(()=>document.querySelectorAll('[data-planner-shop]')[1].dataset.version==='1');
 assert.equal(await two.isChecked(),true);
 releaseTick.resolve();await page.waitForFunction(()=>document.querySelector('[data-planner-shop]').dataset.version==='1');
 await page.unroute('**/api/planner/shopping',holdTick);
 assert.match(await list.locator('[data-shopping-count]').innerText(),/^2 of |^All 2 picked up/);
 assert.equal(shoppingReads.length,0,'Checking ingredients neither fetches the week again nor replaces the meal form');
 const filter=list.locator('[data-shopping-filter]');await filter.click();assert.equal(await one.isVisible(),false);
 await filter.click();await one.uncheck();await page.waitForFunction(()=>document.querySelector('[data-planner-shop]').dataset.version==='2');
 await filter.click();await one.focus();await page.keyboard.press('Space');
 await one.waitFor({state:'hidden'});
 assert.equal(await page.evaluate(()=>document.activeElement.matches('[data-shopping-filter],[data-planner-shop]')),true);
 await filter.click();
 const refresh=list.locator('[data-shopping-refresh]');
 await page.route('**/api/planner/shopping',async route=>{await route.fetch();await route.abort('failed');},{times:1});
 await one.click();await refresh.waitFor();assert.equal(await one.isChecked(),true,'Unconfirmed writes keep the last confirmed tick on screen');
 await refresh.click();await refresh.waitFor({state:'hidden'});assert.equal(await one.isChecked(),false,'A list-only refresh reconciles the lost response');
 await page.evaluate(async()=>{const i=document.querySelector('[data-planner-shop]');await api('/planner/shopping','PUT',{week:i.dataset.week,food_id:i.dataset.plannerShop,quantity:Number(i.dataset.quantity),version:Number(i.dataset.version),purchased:true});});
 await one.click();await refresh.waitFor();assert.match(await list.locator('.error').innerText(),/list changed/);
 await refresh.click();await refresh.waitFor({state:'hidden'});assert.equal(await one.isChecked(),true);
 assert.equal(await mealEdit.locator('[name=quantity]').inputValue(),'3.75','List recovery keeps unsaved meal edits');
 await page.reload();await page.locator('[data-planner-shop]').first().waitFor();assert.equal(await one.isChecked(),true,'Confirmed ticks survive a reload');
 const writeSent=Promise.withResolvers(),deliver=Promise.withResolvers();
 await page.route('**/api/planner/shopping',async route=>{const response=await route.fetch();writeSent.resolve();await deliver.promise;await route.fulfill({response});},{times:1});
 await one.click();await writeSent.promise;
 const awayDay=await page.evaluate(day=>dateShift(day,-35),fixture.day);await go('/portal/planner?day='+awayDay);
 const leaving=await page.evaluate(()=>location.hash),delivered=page.waitForResponse('**/api/planner/shopping');deliver.resolve();
 await delivered;
 assert.equal(await page.evaluate(()=>location.hash),leaving);
 assert.equal(await list.locator('[data-planner-shop]').count(),0,'A late confirmation cannot paint a different week');
 console.log('SHOPPING: independent saves, keyboard filtering, quantity edits, stale and lost responses, reload and list-only recovery passed');
 for(const width of [320,390,768,1280]){
  await page.setViewportSize({width,height:844});for(const [name,path] of [['diary','/portal/nutrition?day='+fixture.day],['planner',plannerPath]]){
   await go(path);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,name+' fits '+width);
   if(shots)await page.screenshot({path:join(shots,name+'-'+width+'.png'),fullPage:true});
  }
 }
 assert.deepEqual(errors,[]);console.log('PLANNER: chosen day, scoped meal focus, weekly shopping, harmless stale links, account isolation and eight responsive layouts passed');
}finally{await browser?.close();await new Promise(r=>app.server.close(r));app.db.close();rmSync(dir,{recursive:true,force:true});}
