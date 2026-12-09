// Isolated browser coverage for fast, draft-safe owner searches and check-in continuation.
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {createApp} from '../src/server.ts';
import {passwordHash} from '../src/auth.ts';
const {chromium}=await import(process.env.FF_PLAYWRIGHT_MODULE?pathToFileURL(resolve(process.env.FF_PLAYWRIGHT_MODULE)).href:'playwright');
const packaged=process.env.FF_CHROMIUM_MODULE?(await import(pathToFileURL(resolve(process.env.FF_CHROMIUM_MODULE)).href)).default:null;
const args=packaged?packaged.args.filter(arg=>!arg.includes('disable-web-security')&&!arg.includes('allow-running-insecure-content')&&!arg.includes('disable-site-isolation')&&!arg.startsWith('--disable-features=')):['--no-sandbox'];
const dir=mkdtempSync(join(tmpdir(),'ff-coaching-flow-')),origin='http://127.0.0.1:8144',app=createApp({dataDir:dir,origin,requireVerification:false}),password='Fictional coaching flow password';
const day=new Date();day.setUTCHours(12,0,0,0);day.setUTCDate(day.getUTCDate()-((day.getUTCDay()+6)%7));const week=day.toISOString().slice(0,10);day.setUTCDate(day.getUTCDate()-7);const previous=day.toISOString().slice(0,10);
for(const [id,name,role] of [['alex','Alex','admin'],['sam','Sam Rivers','client'],['jo','Jo Rowan','client']])app.db.prepare('INSERT INTO users(id,email,name,password,role,profile) VALUES(?,?,?,?,?,?)').run(id,id+'@example.test',name,passwordHash(password),role,JSON.stringify({timezone:'UTC',goals:id==='sam'?'Build strength':'Find my rhythm'}));
for(const id of ['sam','jo'])app.db.prepare("INSERT INTO requests(id,user_id,service_id,kind,details,status,active,idempotency_key) VALUES(?,?,'train','coaching','{}','approved',1,?)").run(id+'-request',id,id+'-key');
for(const [id,user,w] of [['sam-current','sam',week],['sam-previous','sam',previous],['jo-current','jo',week]])app.db.prepare('INSERT INTO checkins(id,user_id,week,progress,energy,notes) VALUES(?,?,?,?,3,?)').run(id,user,w,'A fictional week for browser verification.','');
await new Promise(r=>app.server.listen(8144,'127.0.0.1',r));let browser;
try{
 browser=await chromium.launch({headless:true,args,...(packaged?{executablePath:await packaged.executablePath()}:{})});const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'}),errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto(origin);await page.waitForFunction(()=>typeof api==='function');
 const go=async path=>{await page.evaluate(async path=>{history.replaceState(null,'','#'+path);await render();window.scrollTo(0,0);},path);assert.equal(await page.locator('#main [data-error-code]').count(),0,path);};
 const login=async who=>{await page.evaluate(async({who,password})=>{if(session.user)await api('/auth/logout','POST',{});await api('/auth/login','POST',{email:who+'@example.test',password});setWorkspaceSession(await api('/session'));},{who,password});};
 let layouts=0;const output=process.env.FF_UI_SCREENSHOTS;if(output)mkdirSync(output,{recursive:true});
 async function layout(path,width,name){
  await page.setViewportSize({width,height:900});await go(path);const issues=await page.evaluate(()=>{
   const problems=[];if(document.documentElement.scrollWidth>innerWidth+1)problems.push('Horizontal overflow');
   const controls=[...document.querySelectorAll('.workspace-content button,.workspace-content .button')].filter(el=>el.checkVisibility({visibilityProperty:true}));
   for(const el of controls){const r=el.getBoundingClientRect();if(r.left<-.5||r.right>innerWidth+.5)problems.push('Outside viewport: '+el.textContent.trim());if(el.scrollWidth>el.clientWidth+2)problems.push('Clipped: '+el.textContent.trim());if(r.height<43)problems.push('Short touch target: '+el.textContent.trim());}
   for(let i=0;i<controls.length;i++)for(let j=i+1;j<controls.length;j++){const a=controls[i].getBoundingClientRect(),b=controls[j].getBoundingClientRect();if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>2&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2)problems.push('Overlapping controls');}return problems;
  });assert.deepEqual(issues,[],width+'px '+path);layouts++;
  if(output&&name){await page.waitForFunction(()=>!document.querySelector('#toast')?.classList.contains('show'),null,{timeout:15000});await page.locator('.workspace-content').scrollIntoViewIfNeeded();await page.screenshot({path:join(output,name+'-'+width+'.png'),timeout:60000});}
 }
 await login('alex');await go('/portal/clients');const notes=page.locator('form[data-form=client-notes]').filter({has:page.locator('input[name=id][value=sam]')});await notes.locator('..').locator('summary').click();await notes.locator('[name=admin_notes]').fill('An unsaved note stays here.');
 const search=page.locator('[data-coach-client-search]');await search.fill('strength RIVERS');assert.equal(await page.locator('[data-coach-client-card]:visible').count(),1);assert.match(await page.locator('[data-coach-client-count]').innerText(),/1 of 2 clients/);await search.fill('jo');assert.equal(await notes.isVisible(),false);await search.press('Escape');assert.equal(await notes.locator('[name=admin_notes]').inputValue(),'An unsaved note stays here.');assert.equal(await search.evaluate(el=>el===document.activeElement),true);
 await search.fill('no matching person');await page.locator('[data-coach-client-empty] [data-coach-client-clear]').click();assert.equal(await page.locator('[data-coach-client-card]:visible').count(),2);assert.equal(await notes.locator('[name=admin_notes]').inputValue(),'An unsaved note stays here.');
 for(const width of [320,390,1280])await layout('/portal/clients',width,'clients');
 await go('/portal/requests?status=attention');assert.equal(await page.locator('#inbox-results .request').count(),0);await page.getByRole('button',{name:'Show all requests',exact:true}).click();assert.equal(await page.locator('#inbox-results .request').count(),2);assert.equal(await page.evaluate(()=>location.hash),'#/portal/requests');
 await page.locator('[data-inbox-search]').fill('SAM TRAIN');assert.equal(await page.locator('#inbox-results .request').count(),1);await page.locator('[data-inbox-search]').press('Escape');assert.equal(await page.locator('#inbox-results .request').count(),2);
 await page.locator('[name=inbox-kind]').selectOption('chef');assert.match(await page.evaluate(()=>location.hash),/kind=chef/);await page.reload();await page.waitForFunction(()=>document.querySelector('[name=inbox-kind]')?.value==='chef');assert.equal(await page.locator('#inbox-results .request').count(),0);await page.getByRole('button',{name:'Clear filters',exact:true}).click();assert.equal(await page.locator('[data-inbox-search]').evaluate(el=>el===document.activeElement),true);
 for(const width of [320,390,1280])await layout('/portal/requests',width,'requests');
 await go('/portal/checkins?status=pending&client=sam&checkin=sam-current');await page.locator('form[data-form=feedback] [name=feedback]').fill('Thanks for sharing your week.');await page.locator('form[data-form=feedback] button[type=submit]').click();await page.getByRole('heading',{name:'Feedback is saved.',exact:true}).waitFor();assert.equal(await page.locator('form[data-form=feedback]').count(),0);assert.match(await page.getByRole('link',{name:'Next check-in',exact:true}).getAttribute('href'),/client=sam&checkin=sam-previous/);assert.equal(app.db.prepare("SELECT feedback FROM checkins WHERE id='sam-current'").get().feedback,'Thanks for sharing your week.');
 for(const width of [320,390,1280])await layout('/portal/checkins?status=pending&client=sam&checkin=sam-current',width,'saved-feedback');
 await page.getByRole('link',{name:'Read saved feedback',exact:true}).click();await page.waitForFunction(()=>location.hash.includes('status=all')&&!!document.querySelector('form[data-form=feedback]'));assert.equal(await page.locator('form[data-form=feedback] [name=feedback]').inputValue(),'Thanks for sharing your week.');
 await go('/portal/rhythm?client=sam&day='+previous);
 const diary=page.getByRole('link',{name:'Review diary for this day'}),reflection=page.getByRole('link',{name:'Read this week’s check-in'});
 assert.equal(await diary.getAttribute('href'),'#/portal/nutrition?client=sam&day='+previous);
 await diary.click();await page.locator('[data-form=nutrition-admin-day]').waitFor();
 assert.equal(await page.locator('[data-form=nutrition-admin-day] [name=day]').inputValue(),previous);
 assert.equal(await page.locator('[data-form=nutrition-admin-day] [name=client]').inputValue(),'sam');
 await go('/portal/rhythm?client=sam&day='+previous);await reflection.click();
 await page.locator('form[data-form=feedback] [name=id][value=sam-previous]').waitFor({state:'attached'});
 await go('/portal/rhythm?client=jo&day='+previous);
 const earlier=page.getByRole('link',{name:'View this client’s check-ins'});
 assert.equal(await earlier.getAttribute('href'),'#/portal/checkins?status=all&client=jo');
 await earlier.click();await page.waitForFunction(()=>document.querySelector('[data-checkin-client-picker], .coach-checkin-filters'));
 assert.equal(await page.locator('.coach-checkin-list a[href*="sam-previous"]').count(),0);
 await go('/portal/rhythm?client=removed-client&day='+previous);
 await page.getByRole('heading',{name:'Client unavailable.'}).waitFor();
 assert.equal(await page.locator('[data-form=rhythm-admin-day]').count(),0);
 await login('sam');await go('/portal/checkins');assert.equal(await page.locator('.checkin-week-links').getByRole('link',{name:'Next week',exact:true}).count(),0);await page.getByRole('link',{name:'Previous week',exact:true}).click();await page.waitForFunction(previous=>location.hash.includes(previous)&&document.querySelector('.checkin-history[data-selected-week] time')?.getAttribute('datetime')===previous,previous);assert.equal(await page.getByRole('link',{name:'Next week',exact:true}).getAttribute('href'),'#/portal/checkins?week='+week);await page.getByRole('link',{name:'Back to this week',exact:true}).click();await page.waitForFunction(()=>location.hash==='#/portal/checkins');
 for(const width of [320,390,1280]){await layout('/portal/checkins',width,'client-week');await layout('/portal/checkins?week='+previous,width);}
 assert.deepEqual(errors,[]);console.log(`PASS: ${layouts} responsive layouts; word-based client/request search; clear and Escape controls; unsaved-note preservation; URL-safe filter reload; real feedback save and scoped next action; saved-feedback review; previous/next/current-week navigation; no JavaScript errors.`);
}finally{await browser?.close();await new Promise(r=>app.server.close(r));app.db.close();rmSync(dir,{recursive:true,force:true});}
