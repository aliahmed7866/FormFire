// Exercise the client journal and the same weeks in Alex's view using disposable records.
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createApp} from '../src/server.ts';
import {passwordHash} from '../src/auth.ts';
import {shiftDay,weekStart,userToday} from '../src/rhythm.ts';

const {chromium}=await import(process.env.FF_PLAYWRIGHT_MODULE?pathToFileURL(resolve(process.env.FF_PLAYWRIGHT_MODULE)).href:'playwright');
const packaged=process.env.FF_CHROMIUM_MODULE?(await import(pathToFileURL(resolve(process.env.FF_CHROMIUM_MODULE)).href)).default:null;
const args=packaged?packaged.args.filter(arg=>!arg.includes('disable-web-security')&&!arg.includes('allow-running-insecure-content')&&!arg.includes('disable-site-isolation')&&!arg.startsWith('--disable-features=')):['--no-sandbox'];
const dir=mkdtempSync(join(tmpdir(),'ff-movement-')),origin='http://127.0.0.1:8192';
const app=createApp({dataDir:dir,origin,requireVerification:false}),password='Fictional movement journal password';
for(const [id,name,role] of [['mia','Mia','client'],['noah','Noah','client'],['alex','Alex','admin']]){
 app.db.prepare('INSERT INTO users(id,email,name,password,role,verified,profile) VALUES(?,?,?,?,?,1,?)').run(id,id+'@example.test',name,passwordHash(password),role,JSON.stringify({timezone:'Europe/London'}));
}
const today=userToday(app.db,'mia'),week=weekStart(today),previous=shiftDay(week,-7);
const journal='/portal/movement?day='+today,prior='/portal/movement?day='+previous;
const count=id=>app.db.prepare('SELECT COUNT(*) n FROM movement_entries WHERE user_id=? AND deleted_at IS NULL').get(id).n;
await new Promise(r=>app.server.listen(8192,'127.0.0.1',r));
let browser;
try{
 browser=await chromium.launch({headless:true,args,...(packaged?{executablePath:await packaged.executablePath()}:{})});
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'}),errors=[];
 page.on('pageerror',err=>errors.push(err.message));
 const shots=process.env.FF_UI_SCREENSHOTS;if(shots)mkdirSync(shots,{recursive:true});
 const go=async path=>{await page.evaluate(async path=>{history.replaceState(null,'','#'+path);await render();},path);assert.equal(await page.locator('#main [data-error-code]').count(),0,path);};
 const login=async id=>{await page.evaluate(async({id,password})=>{if(session.user)await api('/auth/logout','POST',{});await api('/auth/login','POST',{email:id+'@example.test',password});setWorkspaceSession(await api('/session'));},{id,password});};
 const result=form=>form.evaluate(f=>new Promise(resolve=>document.addEventListener('ff:form-result',function finished(e){if(e.detail.form!==f)return;document.removeEventListener('ff:form-result',finished);resolve(e.detail.ok);})));
 const submit=async f=>{const done=result(f);await f.locator('[type=submit]').click();return done;};
 const adding=page.locator('form[data-form=movement-add]');
 const read=await page.goto(origin);assert.equal(read.status(),200);await page.waitForFunction(()=>typeof render==='function');
 await login('mia');await go(journal);assert.equal(await adding.locator('.movement-recent').count(),0);
 const fixture=await page.evaluate(async({today,previous})=>{
  const add=(title,minutes,intensity,day,notes='')=>api('/movement','POST',{title,minutes,intensity,day,notes,idempotency_key:crypto.randomUUID()});
  await add('Park loop',10,'gentle',previous,'Private older note');
  await add('Swimming',20,'moderate',previous);
  await add('Park loop',18,'gentle',today,'Private newer note');
  return await add('Resistance bands',15,'strength',today);
 },{today,previous});
 await go(journal);
 await page.locator('[data-movement-jump]').click();assert.equal(await page.locator('#movement-add h3').evaluate(el=>el===document.activeElement),true);
 const recent=adding.locator('.movement-recent'),choices=recent.locator('[data-movement-choice]');
 await recent.locator('summary').click();
 assert.deepEqual(await choices.locator('strong').allTextContents(),['Resistance bands','Park loop','Swimming']);
 assert.doesNotMatch(await recent.innerText(),/Private/);const start=count('mia');
 await adding.locator('[name=notes]').fill('A note about this session.');
 await choices.filter({hasText:'Park loop'}).click();
 assert.equal(await adding.locator('[name=minutes]').inputValue(),'18');
 assert.equal(await adding.locator('[name=day]').inputValue(),today);
 assert.equal(await adding.locator('[name=notes]').inputValue(),'A note about this session.');
 assert.equal(await adding.locator('[name=minutes]').evaluate(el=>el===document.activeElement),true);
 await adding.locator('[name=title]').fill('My own activity');await adding.locator('[name=minutes]').fill('22');
 await recent.locator('summary').click();await choices.filter({hasText:'Swimming'}).click();await adding.locator('[data-movement-keep]').click();
 assert.equal(await adding.locator('[name=title]').inputValue(),'My own activity');
 await choices.filter({hasText:'Swimming'}).click();await adding.locator('[data-movement-use]').click();
 assert.equal(await adding.locator('[name=minutes]').inputValue(),'20');assert.equal(await adding.locator('[name=intensity]').inputValue(),'moderate');
 assert.equal(count('mia'),start,'Opening or changing a shortcut cannot log activity');
 await adding.locator('[name=title]').fill('Pool session');await adding.locator('[name=minutes]').fill('21');

 // A committed response can arrive after the client leaves. Duplicate taps must not add another row.
 const entered=Promise.withResolvers(),release=Promise.withResolvers();let posts=0;
 await page.route('**/api/movement',async route=>{
  if(route.request().method()!=='POST')return route.continue();
  posts++;const response=await route.fetch();entered.resolve();await release.promise;await route.fulfill({response});
 },{times:1});
 const pending=submit(adding);await entered.promise;
 assert.equal(await adding.getAttribute('aria-busy'),'true');
 await adding.evaluate(f=>f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})));
 await go('/portal/profile');release.resolve();assert.equal(await pending,true);
 assert.equal(new URL(page.url()).hash,'#/portal/profile');assert.equal(posts,1);assert.equal(count('mia'),start+1);

 // An unconfirmed create retains the same key. Retrying an identical submission returns the original record.
 await go(journal);await adding.locator('[name=title]').fill('Walk home');await adding.locator('[name=minutes]').fill('14');
 const token=await adding.locator('[name=idempotency_key]').inputValue();
 await page.route('**/api/movement',async route=>{await route.fetch();await route.abort('failed');},{times:1});
 assert.equal(await submit(adding),false);assert.equal(count('mia'),start+2);
 assert.equal(await adding.locator('[name=idempotency_key]').inputValue(),token);
 assert.equal(await submit(adding),true);assert.equal(count('mia'),start+2);
 assert.equal(await adding.locator('[name=title]').inputValue(),'');

 const row=page.locator('.movement-entry').filter({has:page.getByRole('heading',{name:'Resistance bands',exact:true})});
 await row.locator('summary').first().click();
 await adding.locator('[name=title]').fill('An unfinished new entry');
 const editing=row.locator('form');await editing.locator('[name=minutes]').fill('23');
 assert.equal(await submit(editing),true);assert.equal(await adding.locator('[name=title]').inputValue(),'An unfinished new entry');
 await row.getByRole('link',{name:'Open saved week'}).waitFor();
 assert.equal(app.db.prepare('SELECT minutes FROM movement_entries WHERE id=?').get(fixture.id).minutes,23);
 await go(journal);await row.locator('summary').first().click();await row.locator('.movement-remove>summary').click();
 await adding.locator('[name=title]').fill('Another unfinished entry');await row.locator('[data-movement-delete]').click();
 await row.getByRole('button',{name:'Removed'}).waitFor();
 assert.equal(await row.locator('form[data-form=movement-edit]').isVisible(),false);
 assert.equal(await adding.locator('[name=title]').inputValue(),'Another unfinished entry');assert.equal(count('mia'),start+1);

 await go(journal);
 const pastLink=page.locator('.movement-history a');
 assert.equal(await pastLink.getAttribute('href'),'#'+prior);await pastLink.click();
 await page.waitForFunction(previous=>document.querySelector('[data-movement-week]')?.dataset.movementWeek===previous,previous);
 assert.equal(await page.locator('.movement-entry').count(),2);assert.equal(await adding.locator('.movement-choice[data-title="Park loop"]').getAttribute('data-minutes'),'10');
 assert.equal(await page.getByRole('link',{name:'Check in about this week'}).getAttribute('href'),'#/portal/checkins?week='+previous);
 await go('/portal/movement?day='+shiftDay(today,1));assert.equal(await adding.count(),0);await page.getByRole('link',{name:'Open this week'}).waitFor();
 await go('/portal/movement?day=2026-02-30');await page.getByRole('link',{name:'Open this week'}).waitFor();

 await login('noah');await go(journal);assert.equal(await adding.locator('.movement-recent').count(),0);
 assert.equal(await page.locator('.movement-entry').count(),0);
 assert.equal(await page.evaluate(async()=> (await fetch('/api/admin/rhythm/mia')).status),403);

 await login('alex');await go('/portal/rhythm?client=mia&day='+today);
 await page.getByRole('heading',{name:'Mia’s week in motion.'}).waitFor();
 const ownerWeek=page.locator('.movement-history a');assert.equal(await ownerWeek.getAttribute('href'),'#/portal/rhythm?client=mia&day='+previous);
 await ownerWeek.click();await page.waitForFunction(previous=>document.querySelector('[data-form=rhythm-admin-day] [name=day]')?.value===previous,previous);
 assert.equal(await page.locator('[data-form=rhythm-admin-day] [name=client]').inputValue(),'mia');
 assert.equal(await page.locator('.movement-entry').count(),2);
 assert.equal(await page.locator('[data-movement-delete],form[data-form=movement-edit]').count(),0);
 for(const width of [320,390,768,1280]){
  await page.setViewportSize({width,height:844});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,'owner '+width);
 }
 await login('mia');await go(journal);await recent.locator('summary').click();
 for(const width of [320,390,768,1280]){
  await page.setViewportSize({width,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,'client '+width);
  assert.ok((await choices.first().boundingBox()).height>=44,'Recent activity has a phone-sized touch target');
 }
 if(shots){await page.setViewportSize({width:390,height:844});await page.waitForFunction(()=>!document.querySelector('#toast')?.classList.contains('show'));await recent.screenshot({path:join(shots,'movement-choices-390.png')});}
 // A moved entry confirms its new week, and a clean removal returns keyboard focus to the list.
 const pool=page.locator('.movement-entry').filter({has:page.getByRole('heading',{name:'Pool session',exact:true})});
 await pool.locator('summary').first().click();const poolEdit=pool.locator('form');
 const movedDay=shiftDay(previous,-7);await poolEdit.locator('[name=day]').fill(movedDay);
 assert.equal(await submit(poolEdit),true);
 assert.equal(await pool.getByRole('link',{name:'Open saved week'}).getAttribute('href'),'#/portal/movement?day='+movedDay);
 await pool.getByRole('link',{name:'Open saved week'}).click();
 await page.waitForFunction(day=>document.querySelector('[data-movement-week]')?.dataset.movementWeek===day,movedDay);
 await pool.locator('summary').first().click();await pool.locator('.movement-remove>summary').click();
 await pool.locator('[data-movement-delete]').click();await pool.waitFor({state:'detached'});
 await page.waitForFunction(()=>document.activeElement?.hasAttribute('data-movement-entries-heading'));

 // Switching accounts while a successful save is returning must leave the second journal untouched.
 await go(journal);await adding.locator('[name=title]').fill('One quiet walk');await adding.locator('[name=minutes]').fill('9');
 const started=Promise.withResolvers(),deliver=Promise.withResolvers();
 await page.route('**/api/movement',async route=>{const response=await route.fetch();started.resolve();await deliver.promise;await route.fulfill({response});},{times:1});
 const pendingSwitch=submit(adding);await started.promise;
 await login('noah');await go(journal);deliver.resolve();assert.equal(await pendingSwitch,true);
 assert.equal(await page.evaluate(()=>session.user.id),'noah');assert.equal(count('noah'),0);
 assert.equal(await page.locator('.movement-entry,.movement-recent').count(),0);
 assert.deepEqual(errors,[]);
 console.log('PASS: client shortcuts, original notes and dates, editable minutes, cancel and replace, explicit saves, lost-response retry, late navigation, preserved drafts, safe removal, account isolation, coach week drill-down and eight responsive layouts.');
}finally{await browser?.close();await new Promise(r=>app.server.close(r));app.db.close();rmSync(dir,{recursive:true,force:true});}
