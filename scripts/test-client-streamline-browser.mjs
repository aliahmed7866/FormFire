// Connected shortcuts and resumed work against fictional clients and real SQLite.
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
const dir=mkdtempSync(join(tmpdir(),'ff-client-streamline-')),port=8158,origin=`http://127.0.0.1:${port}`;
const app=createApp({dataDir:dir,origin,requireVerification:true});setupAdminTest(app.db);
const client=app.db.prepare("SELECT * FROM users WHERE email='example-sam@form-fire.example'").get(),password='Fictional streamline password';
app.db.prepare('DELETE FROM checkins WHERE user_id=?').run(client.id);
app.db.prepare('UPDATE users SET password=?,profile=? WHERE id=?').run(passwordHash(password),JSON.stringify({...JSON.parse(client.profile),timezone:'Europe/London'}),client.id);
const plan=app.db.prepare("SELECT * FROM assignments WHERE user_id=? AND kind='training'").get(client.id),snapshot=JSON.parse(plan.snapshot);
snapshot.workouts=Array.from({length:2},(_,index)=>({...snapshot.workouts[0],day:'Every day',name:'Fictional manageable session '+(index+1)}));
app.db.prepare('UPDATE assignments SET snapshot=? WHERE id=?').run(JSON.stringify(snapshot),plan.id);
app.db.prepare('DELETE FROM plan_activity WHERE user_id=?').run(client.id);
await new Promise(resolve=>app.server.listen(port,'127.0.0.1',resolve));let browser;
try{
 browser=await chromium.launch({headless:true,args,...(process.env.FF_BROWSER_EXECUTABLE?{executablePath:process.env.FF_BROWSER_EXECUTABLE}:packaged?{executablePath:await packaged.executablePath()}:{})});
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'}),errors=[],writes=[];page.setDefaultTimeout(12000);page.on('pageerror',error=>errors.push(error.message));
 const screenshots=process.env.FF_UI_SCREENSHOTS;if(screenshots)mkdirSync(screenshots,{recursive:true});
 const go=async path=>{await page.evaluate(async path=>{history.replaceState(null,'','#'+path);await render();},path);assert.equal(await page.locator('#main [data-error-code]').count(),0,path);};
 const save=async form=>{const completion=page.evaluate(()=>new Promise(resolve=>document.addEventListener('ff:form-result',event=>resolve({ok:event.detail.ok,error:event.detail.form.querySelector('.error')?.textContent}),{once:true})));await form.locator('button[type=submit]').click();const result=await completion;assert.equal(result.ok,true,result.error);};
 const countActivity=()=>app.db.prepare('SELECT COUNT(*) n FROM plan_activity WHERE user_id=?').get(client.id).n;
 await page.goto(origin);await page.waitForFunction(()=>typeof render==='function');await page.evaluate(async credentials=>api('/auth/login','POST',credentials),{email:client.email,password});await go('/portal');
 const fixture=await page.evaluate(async()=>{
  const day=localNutritionDay(),tomorrow=dateShift(day,1),recipes=(await api('/nutrition/recipes?limit=10')).recipes.filter(recipe=>recipe.nutrition),planned=[];
  for(const [index,date]of [[0,day],[1,day],[2,tomorrow]])planned.push(await api('/planner','POST',{recipe_id:recipes[index%recipes.length].id,day:date,slot:index===0?'breakfast':'dinner',quantity:1,idempotency_key:crypto.randomUUID()}));
  for(let index=0;index<3;index++)await api('/nutrition/diary','POST',{kind:'recipe',source_id:recipes[index%recipes.length].id,day:dateShift(day,-1),slot:'lunch',quantity:1,idempotency_key:crypto.randomUUID()});
  const training=await api('/training'),programme=training.programmes.find(p=>p.kind==='strength'),session=programme.sessions[0];
  return {day,tomorrow,planned:planned.map(entry=>entry.id||entry.entry?.id),trainingRoute:trainingRoute(programme.id,session.id,day),priorTrainingRoute:trainingRoute(programme.id,session.id,dateShift(day,-1))};
 });
 page.on('request',request=>{if(!['GET','HEAD'].includes(request.method()))writes.push(request.url());});
 // Today opens a known assigned session, with guidance ready and no invented completion.
 await go('/portal');await page.locator('.daily-priority').first().click();await page.locator('[data-daily-selected=true]').waitFor();
 const selected=page.locator('[data-daily-selected=true]');assert.equal(await selected.getAttribute('data-daily-item'),plan.id+'-workout-0');assert.equal(await selected.locator('details').first().getAttribute('open'),'');assert.equal(countActivity(),0);assert.equal(writes.length,0);
 await selected.locator('[data-daily-action]').click();await page.waitForFunction(()=>document.querySelector('[data-daily-selected=true]')?.classList.contains('logged'));assert.equal(countActivity(),1);
 await go('/portal');await page.locator('.daily-priority').first().click();await page.locator('[data-daily-selected=true]').waitFor();assert.equal(await page.locator('[data-daily-selected=true]').getAttribute('data-daily-item'),plan.id+'-workout-1');assert.equal(countActivity(),1);
 const badRoute=await page.evaluate(()=>dailyLink(localNutritionDay(),session.user.profile.timezone)+'&item=another-account-workout-0');await go(badRoute);assert.equal(await page.locator('[data-daily-selected=true]').count(),0);assert.equal((await page.locator('.workspace-content').innerText()).includes('another-account'),false);assert.equal(countActivity(),1);
 console.log('TODAY SHORTCUT: exact current assigned session opens, completion stays explicit, next saved-state action advances, foreign focus is refused');
 // The meal shortcut retains the selected date; the planner no longer renders six other full days.
 await go('/portal');const mealLink=page.locator('.daily-priority').nth(1);const mealHref=await mealLink.getAttribute('href');assert.match(mealHref,/portal\/planner\?day=/);assert.match(mealHref,/meal=/);const mealId=new URLSearchParams(mealHref.split('?')[1]).get('meal');const beforeMeal=writes.length;
 await mealLink.click();await page.locator(`[data-planned-meal="${mealId}"]`).waitFor();assert.equal(await page.locator('[data-meal-selected=true]').getAttribute('data-planned-meal'),mealId);assert.equal(await page.locator('.planner-day-links a').count(),7);assert.equal(await page.locator('.planner-day').count(),1);assert.equal(writes.length,beforeMeal);
 const cookLink=page.locator(`[data-planned-meal="${mealId}"] a`).filter({hasText:'cook'}).first();assert.equal(await cookLink.isVisible(),true);await cookLink.click();await page.locator('[data-cook-next]').first().waitFor();assert.equal(writes.length,beforeMeal,'Opening cooking never logs consumption');
 await go('/portal/planner?day='+fixture.tomorrow+'&meal='+encodeURIComponent(mealId));assert.equal(await page.locator('[data-meal-selected=true]').count(),0,'A meal from another day cannot be injected into this day');assert.equal(await page.locator('.planner-day').count(),1);assert.equal(await page.locator('[data-planned-meal]').count(),1);assert.equal(writes.length,beforeMeal);
 console.log('FOOD SHORTCUT: exact meal and day, one-day planner, cooking handoff without a diary write');
 // Returning to a weekly reflection picks up at the next unanswered choice.
 await go('/portal/checkins');let checkin=page.locator('[data-form=checkin]');await checkin.locator('[name=energy][value="3"]').check();await go('/portal');await go('/portal/checkins');checkin=page.locator('[data-form=checkin]');assert.equal(await checkin.locator('[data-checkin-step]:not([hidden])').getAttribute('data-checkin-step-id'),'notice');assert.equal(await checkin.locator('[data-checkin-resume]').isVisible(),true);
 await checkin.locator('[data-checkin-question=goal_reflection] input').first().check();await checkin.locator('[data-checkin-next]').click();await checkin.locator('[data-checkin-question=next_step] input').first().check();await checkin.locator('[data-checkin-next]').click();await checkin.locator('[data-checkin-question=support] input[value=keep]').check();await checkin.locator('[name=notes]').fill('Fictional words to finish later.');
 const checkinWrites=writes.length;await page.reload();await checkin.waitFor();assert.equal(await checkin.locator('[data-checkin-step]:not([hidden])').getAttribute('data-checkin-step-id'),'support');assert.equal(await checkin.locator('.checkin-review').getAttribute('open'),'');assert.equal(await checkin.locator('[name=notes]').inputValue(),'Fictional words to finish later.');assert.equal(writes.length,checkinWrites);await save(checkin);await page.locator('.checkin-saved').waitFor();assert.equal(app.db.prepare('SELECT COUNT(*) n FROM checkins WHERE user_id=?').get(client.id).n,1);
 console.log('CHECK-IN CONTINUITY: partial answers resume at Notice; complete draft resumes at review; no send until the explicit button');
 // Session notes remain a draft through navigation and reload, distinct for each record date.
 await go(fixture.trainingRoute);let training=page.locator('[data-form=training-log]');await training.locator('[name=outcome]').selectOption('partial');await training.locator('[name=notes]').fill('Fictional session notes retained in this tab.');const trainingWrites=writes.length;await go('/portal');await go(fixture.trainingRoute);training=page.locator('[data-form=training-log]');assert.equal(await training.locator('[name=notes]').inputValue(),'Fictional session notes retained in this tab.');await page.reload();await training.waitFor();assert.equal(await training.locator('[name=outcome]').inputValue(),'partial');assert.equal(await training.locator('[name=notes]').inputValue(),'Fictional session notes retained in this tab.');assert.equal(writes.length,trainingWrites);
 await go(fixture.priorTrainingRoute);assert.equal(await page.locator('[data-form=training-log] [name=notes]').inputValue(),'');await go(fixture.trainingRoute);training=page.locator('[data-form=training-log]');assert.equal(await training.locator('[name=notes]').inputValue(),'Fictional session notes retained in this tab.');await save(training);await page.waitForFunction(()=>Number(document.querySelector('[data-form=training-log] [name=version]')?.value)>0);
 console.log('TRAINING CONTINUITY: navigation/reload keep unsent outcome and notes; other dates remain distinct; confirmed save advances the record');
 // Representative combined pages remain readable with native keyboard/touch controls.
 await page.waitForFunction(()=>!document.querySelector('#toast')?.classList.contains('show'));
 let layouts=0;const pages=[['today','/portal'],['meal-planner','/portal/planner?day='+fixture.day],['food-diary','/portal/nutrition?day='+fixture.day],['training',fixture.trainingRoute]];
 for(const width of [320,390,768,1280]){await page.setViewportSize({width,height:900});for(const [name,path]of pages){await go(path);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,name+' fits '+width);const issues=await page.locator('.workspace-content').evaluate(root=>[...root.querySelectorAll('button,select,textarea,summary')].filter(el=>el.checkVisibility({visibilityProperty:true})).flatMap(el=>{const rect=el.getBoundingClientRect();return rect.width&&rect.height&&(rect.left<-.5||rect.right>innerWidth+.5)?[el.textContent.trim().slice(0,50)]:[];}));assert.deepEqual(issues,[],name+' controls fit '+width);layouts++;if(screenshots&&(width===390||width===1280)){await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:join(screenshots,`streamline-${name}-${width}.png`),fullPage:true});}}}
 // Exercise real controls with a controlled browser clock so whole-second boundaries are deterministic.
 await go('/portal/cook?planned='+encodeURIComponent(mealId)+'&day='+fixture.day);
 await page.clock.install();await page.clock.pauseAt(new Date(Date.now()+2000));
 const kitchen=page.locator('[data-rhythm-clock=kitchen]'),rest=page.locator('[data-rhythm-clock=rest]');
 const duration=kitchen.locator('[data-clock-minutes]'),display=kitchen.locator('[data-clock-display]');
 const beforeTimers=writes.length;
 await duration.fill('0.2');await page.locator('[data-cook-next="1"]').click();
 assert.equal(await duration.inputValue(),'0.2');await kitchen.getByRole('button',{name:'Start',exact:true}).click();
 await page.clock.runFor(3000);assert.equal(await display.innerText(),'00:09');
 await kitchen.getByRole('button',{name:'Pause',exact:true}).click();await page.clock.runFor(3000);
 assert.equal(await display.innerText(),'00:09');
 await go('/portal/today');await page.getByText('Food diary, shopping & little helpers',{exact:true}).click();
 await page.getByText('A timer for your agreed rest periods',{exact:true}).click();
 assert.equal(await rest.locator('[data-clock-display]').innerText(),'00:00');
 await rest.getByRole('button',{name:'Start',exact:true}).click();
 await go('/portal/cook?planned='+encodeURIComponent(mealId)+'&day='+fixture.day);
 await kitchen.getByRole('button',{name:'Resume',exact:true}).click();await page.clock.runFor(9000);
 assert.equal(await display.innerText(),'00:00');assert.equal(await kitchen.locator('[data-clock-status]').innerText(),'Time’s up.');
 await kitchen.getByRole('button',{name:'Start again'}).click();assert.equal(await display.innerText(),'00:12');
 await kitchen.getByRole('button',{name:'Reset'}).click();assert.equal(await display.innerText(),'00:00');
 assert.equal(await duration.isEditable(),true);
 await go('/portal/today');await page.getByText('Food diary, shopping & little helpers',{exact:true}).click();await page.getByText('A timer for your agreed rest periods',{exact:true}).click();
 assert.equal(await rest.locator('[data-clock-display]').innerText(),'00:51');
 assert.equal(writes.length,beforeTimers,'Timer actions never record food or workout completion');
 await page.reload();await page.locator('[data-rhythm-clock=rest]').waitFor({state:'attached'});
 assert.equal(await rest.locator('[data-clock-display]').textContent(),'00:00');
 console.log('TIMERS: pause, resume, completion, restart, reset, independent countdowns, kitchen step changes, reload and zero record writes passed');
 assert.deepEqual(errors,[]);console.log(`COMBINED LAYOUTS: ${layouts} pages at 320/390/768/1280px; no overflow or browser errors`);
}finally{await browser?.close();await new Promise(resolve=>app.server.close(resolve));app.db.close();rmSync(dir,{recursive:true,force:true});}
