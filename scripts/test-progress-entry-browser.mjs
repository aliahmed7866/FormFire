// Real browser checks for simple progress entry controls and their existing save path.
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {randomUUID} from 'node:crypto';
import {createApp} from '../src/server.ts';
import {passwordHash} from '../src/auth.ts';
import {metricDefinitions,saveMetric} from '../src/fitness.ts';

const {chromium}=await import(process.env.FF_PLAYWRIGHT_MODULE?pathToFileURL(resolve(process.env.FF_PLAYWRIGHT_MODULE)).href:'playwright');
const packaged=process.env.FF_CHROMIUM_MODULE?(await import(pathToFileURL(resolve(process.env.FF_CHROMIUM_MODULE)).href)).default:null;
const args=packaged?packaged.args.filter(arg=>!arg.includes('disable-web-security')&&!arg.includes('allow-running-insecure-content')&&!arg.includes('disable-site-isolation')&&!arg.startsWith('--disable-features=')):['--no-sandbox'];
const dir=mkdtempSync(join(tmpdir(),'ff-progress-entry-')),port=Number(process.env.FF_PROGRESS_TEST_PORT||8172),origin=`http://127.0.0.1:${port}`;
const app=createApp({dataDir:dir,origin,requireVerification:true});
const user=randomUUID(),email='progress-entry@example.test',password='Fictional password for progress entry checks';
app.db.prepare('INSERT INTO users(id,email,name,password,role,verified,profile) VALUES(?,?,?,?,?,?,?)').run(user,email,'Fictional Rowan',passwordHash(password),'client',1,JSON.stringify({fitness_goal:'wellbeing',units:'imperial',timezone:'UTC'}));
const today=new Date().toISOString().slice(0,10),yesterday=new Date(Date.parse(today+'T12:00:00Z')-86400000).toISOString().slice(0,10);
const old=saveMetric(app.db,user,{day:yesterday,metric:'energy',value:2,unit:'/5',context:'',reps:0,notes:'Fictional older note',idempotency_key:randomUUID()});
await new Promise(resolve=>app.server.listen(port,'127.0.0.1',resolve));
let browser;
try{
 browser=await chromium.launch({headless:true,args,...(process.env.FF_BROWSER_EXECUTABLE?{executablePath:process.env.FF_BROWSER_EXECUTABLE}:packaged?{executablePath:await packaged.executablePath()}:{})});
 const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[],writes=[];
 page.on('pageerror',error=>errors.push(error.message));
 page.on('request',request=>{if(!['GET','HEAD'].includes(request.method()))writes.push(request.url());});
 const go=async path=>{await page.evaluate(async path=>{history.replaceState(null,'','#'+path);await render();window.scrollTo(0,0);},path);assert.equal(await page.locator('#main [data-error-code]').count(),0,path);};
 const save=async form=>{const pending=page.evaluate(()=>new Promise(resolve=>document.addEventListener('ff:form-result',e=>resolve({ok:e.detail.ok,error:e.detail.form.querySelector('.error')?.textContent}),{once:true})));await form.locator('button[type=submit]').click();return pending;};
 await page.goto(origin);await page.waitForFunction(()=>typeof render==='function');
 await page.evaluate(async credentials=>api('/auth/login','POST',credentials),{email,password});
 await go('/portal/progress?metric=energy&range=all');
 const initialWrites=writes.length;
 let form=page.locator('[data-form=fitness-log]');
 assert.equal(await form.getByRole('group',{name:'How is your energy? (1–5)'}).count(),1);
 assert.equal(await form.getByRole('radio').count(),5);
 assert.equal(await form.locator('[name=value]:checked').count(),0,'Energy starts unanswered');
 assert.equal(await form.locator('[name=unit]').getAttribute('type'),'hidden');
 assert.equal(await form.locator('[name=value][type=number]').count(),0,'There is just one way to choose energy');
 await form.locator('button[type=submit]').click();
 assert.equal(await form.evaluate(f=>f.checkValidity()),false,'A choice is required before saving');
 assert.equal(writes.length,initialWrites,'Native validation prevents an unanswered write');
 await form.getByRole('radio').first().focus();await page.keyboard.press('ArrowDown');
 assert.equal(await form.locator('[name=value]:checked').inputValue(),'2','Native arrow keys choose one option');
 await page.keyboard.press('ArrowDown');assert.equal(await form.locator('[name=value]:checked').inputValue(),'3');
 assert.equal(writes.length,initialWrites,'Choosing a level does not save');
 console.log('PROGRESS: REQUIRED GRAPHICAL CHOICE, KEYBOARD NAVIGATION AND NO AUTO-SAVE PASSED');

 for(const [metric,def] of Object.entries(metricDefinitions)){
  await form.locator('[name=metric]').selectOption(metric);
  assert.equal(await form.locator('[name=metric] option').count(),Object.keys(metricDefinitions).length,'All metrics remain available');
  assert.equal(await form.locator('[name=value]:checked').count(),0,'Switching a metric never infers a result');
  assert.equal(await form.locator('[data-fitness-unit]').isVisible(),def.units.length>1,metric+' offers a unit choice only where useful');
  if(def.units.length===1){
   assert.equal(await form.locator('[name=unit]').inputValue(),def.units[0]);
   if(metric!=='energy')assert.match(await form.locator('[data-fitness-value]').innerText(),new RegExp('\\('+def.units[0].replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\)'));
  }else{
   const expected={kg:'lb',cm:'in',km:'mi'}[def.unit];
   assert.equal(await form.locator('[name=unit]').inputValue(),expected,'Imperial preference remains');
   await form.locator('[name=unit]').selectOption(def.unit);
   assert.equal(await form.locator('[name=unit]').inputValue(),def.unit,'Client can still select metric units');
  }
 }
 assert.equal(writes.length,initialWrites);
 await form.locator('[data-fitness-energy="4"]').click();
 await form.locator('.fitness-log-notes>summary').click();await form.locator('[name=notes]').fill('A fictional progress note.');
 let failOnce=true;
 await page.route('**/api/metrics',route=>{if(route.request().method()==='POST'&&failOnce){failOnce=false;return route.abort('failed');}return route.continue();});
 const failed=await save(form);assert.equal(failed.ok,false);
 assert.equal(await form.locator('[name=value]:checked').inputValue(),'4');
 assert.equal(await form.locator('[name=value]:disabled').count(),0,'A failed save restores the native choices');
 assert.equal(await form.locator('[name=notes]').inputValue(),'A fictional progress note.');
 assert.equal((await save(form)).ok,true);
 await go('/portal/progress?metric=energy&range=all');
 const saved=app.db.prepare('SELECT * FROM fitness_metrics WHERE user_id=? AND day=?').get(user,today);
 assert.equal(saved.value,4);assert.equal(saved.notes,'A fictional progress note.');
 assert.equal(app.db.prepare('SELECT COUNT(*) n FROM fitness_metrics WHERE user_id=?').get(user).n,2,'Retry creates exactly one entry');
 console.log('PROGRESS: ALL 13 METRICS, UNIT CHOICES, FAILURE RECOVERY AND EXPLICIT PERSISTENCE PASSED');

 form=page.locator('[data-form=fitness-edit]').filter({has:page.locator(`[name=id][value="${old.id}"]`)});
 await form.evaluate(form=>{for(let el=form.parentElement;el;el=el.parentElement)if(el.tagName==='DETAILS')el.open=true;});
 assert.equal(await form.locator('[name=value]:checked').inputValue(),'2');
 await form.locator('[name=notes]').fill('A corrected fictional older note.');assert.equal((await save(form)).ok,true);
 const edited=app.db.prepare('SELECT value,notes FROM fitness_metrics WHERE id=?').get(old.id);
 assert.equal(edited.value,2);assert.equal(edited.notes,'A corrected fictional older note.');
 await go('/portal/progress?metric=energy&range=all');
 await page.locator('.fitness-records>summary').click();assert.match(await page.locator('.fitness-story-table').innerText(),/corrected fictional older note/);
 console.log('PROGRESS: HISTORICAL EDITS AND ACCESSIBLE RAW ENTRIES PASSED');

 const screenshots=process.env.FF_UI_SCREENSHOTS;if(screenshots)mkdirSync(screenshots,{recursive:true});
 for(const width of [320,390,768,1280]){
  await page.setViewportSize({width,height:844});await go('/portal/progress?metric=energy&range=all');
  await page.locator('[data-fitness-log-jump]').click();form=page.locator('[data-form=fitness-log]');await form.locator('[data-fitness-energy="3"]').click();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,'No horizontal page overflow at '+width);
  assert.equal(await form.locator('.fitness-energy-face').evaluateAll(faces=>faces.every(face=>face.getBoundingClientRect().height>=44)),true,'Comfortable energy targets at '+width);
  if(screenshots)await page.screenshot({path:join(screenshots,'progress-entry-'+width+'.png'),fullPage:true});
 }
 assert.deepEqual(errors,[]);console.log('PROGRESS: FOUR RESPONSIVE LAYOUTS AND NO SCRIPT ERRORS PASSED');
}finally{await browser?.close();await new Promise(resolve=>app.server.close(resolve));app.db.close();rmSync(dir,{recursive:true,force:true});}
