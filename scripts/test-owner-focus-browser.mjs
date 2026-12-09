// A long fictional queue stays manageable without hiding tasks from search or keyboard users.
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {createApp} from '../src/server.ts';
import {setupAdminTest} from '../src/admin-test.ts';
import {passwordHash,totp} from '../src/auth.ts';
const {chromium}=await import(process.env.FF_PLAYWRIGHT_MODULE?pathToFileURL(resolve(process.env.FF_PLAYWRIGHT_MODULE)).href:'playwright');
const packaged=process.env.FF_CHROMIUM_MODULE?(await import(pathToFileURL(resolve(process.env.FF_CHROMIUM_MODULE)).href)).default:null;
const args=packaged?packaged.args.filter(arg=>!arg.includes('disable-web-security')&&!arg.includes('allow-running-insecure-content')&&!arg.includes('disable-site-isolation')&&!arg.startsWith('--disable-features=')):['--no-sandbox'];
const dir=mkdtempSync(join(tmpdir(),'ff-owner-focus-')),port=8171,origin=`http://127.0.0.1:${port}`,app=createApp({dataDir:dir,origin,requireVerification:false}),admin=setupAdminTest(app.db);
const client=app.db.prepare("SELECT id FROM users WHERE email='example-sam@form-fire.example'").get();
const date=new Date('2025-08-04T12:00:00Z');
for(let i=0;i<12;i++){
 app.db.prepare('INSERT INTO checkins(id,user_id,week,progress,energy,notes,feedback) VALUES(?,?,?,?,3,?,?)').run('focus-'+i,client.id,date.toISOString().slice(0,10),'Fictional reflection '+i,'An optional fictional note.','');
 date.setUTCDate(date.getUTCDate()+7);
}
const otherPassword='Fictional second owner password';
app.db.prepare('INSERT INTO users(id,email,name,password,role) VALUES(?,?,?,?,?)').run('other-owner','other-owner@example.test','Other fictional owner',passwordHash(otherPassword),'admin');
await new Promise(r=>app.server.listen(port,'127.0.0.1',r));let browser;
try{
 browser=await chromium.launch({headless:true,args,...(process.env.FF_BROWSER_EXECUTABLE?{executablePath:process.env.FF_BROWSER_EXECUTABLE}:packaged?{executablePath:await packaged.executablePath()}:{})});
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'}),errors=[],writes=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.goto(origin);await page.waitForFunction(()=>typeof api==='function');
 await page.evaluate(async credentials=>{await api('/auth/login','POST',credentials);},{email:admin.email,password:admin.password,otp:totp(admin.secret)});
 const go=async path=>{await page.evaluate(async path=>{history.replaceState(null,'','#'+path);await render();window.scrollTo(0,0);},path);assert.equal(await page.locator('#main [data-error-code]').count(),0,path);};
 page.on('request',r=>{if(!['GET','HEAD'].includes(r.method()))writes.push(r.url());});
 await go('/admin');
 const total=await page.locator('[data-owner-task]').count();assert.ok(total>12);
 const firstHref=await page.locator('[data-owner-task]').first().locator('a').getAttribute('href');
 assert.equal(await page.locator('.owner-start a').getAttribute('href'),firstHref,'Main action opens the actual highest-priority task');
 assert.match(firstHref,/checkin=focus-0$/);
 assert.equal(await page.locator('[data-owner-task]:visible').count(),6);
 assert.equal(await page.locator('[data-owner-count]').innerText(),`Showing 6 of ${total} tasks`);
 const more=page.locator('[data-owner-more]'),search=page.locator('[data-owner-search]'),group=page.locator('[data-owner-group]');
 await more.focus();await page.keyboard.press('Enter');
 assert.equal(await more.getAttribute('aria-expanded'),'true');assert.equal(await page.locator('[data-owner-task]:visible').count(),total);
 assert.equal(await page.locator('[data-owner-task]').nth(6).locator('a').evaluate(el=>el===document.activeElement),true,'Focus moves to the first newly revealed action');
 await go('/admin/clients');await go('/admin');
 assert.equal(await page.locator('[data-owner-task]:visible').count(),total,'Expanded view survives navigation within this account');
 await more.click();assert.equal(await page.locator('[data-owner-task]:visible').count(),6);
 await search.fill('2025-10-20');
 assert.equal(await page.locator('[data-owner-task]:visible').count(),1,'Search reaches a task beyond the initial six');
 assert.match(await page.locator('[data-owner-task]:visible a').getAttribute('href'),/checkin=focus-11$/);
 assert.equal(await more.isVisible(),false);assert.equal(await page.locator('[data-owner-empty]').isVisible(),false);
 await search.fill('fictional phrase with no match');assert.equal(await page.locator('[data-owner-empty]').isVisible(),true);assert.equal(await page.locator('[data-owner-task]:visible').count(),0);
 await search.press('Escape');assert.equal(await page.locator('[data-owner-task]:visible').count(),6);assert.equal(await page.locator('[data-owner-empty]').isVisible(),false);
 await group.selectOption('coaching');const matching=await page.locator('[data-owner-task][data-group=coaching]').count();
 assert.ok(matching>6);assert.equal(await page.locator('[data-owner-task]:visible').count(),matching,'A selected category reveals every matching task');
 await search.fill('2025-10-20');await go('/admin/clients');await go('/admin');
 assert.equal(await search.inputValue(),'2025-10-20');assert.equal(await group.inputValue(),'coaching');assert.equal(await page.locator('[data-owner-task]:visible').count(),1);
 await page.locator('[data-owner-clear]').click();assert.equal(await page.locator('[data-owner-task]:visible').count(),6);assert.equal(await search.evaluate(el=>el===document.activeElement),true);
 const screenshots=process.env.FF_UI_SCREENSHOTS;if(screenshots)mkdirSync(screenshots,{recursive:true});
 for(const width of [320,390,768,1280]){
  await page.setViewportSize({width,height:844});await go('/admin');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,`Overview fits ${width}px`);
  const problems=await page.locator('.workspace-content').evaluate(root=>[...root.querySelectorAll('button,.button')].filter(el=>el.checkVisibility({visibilityProperty:true})).flatMap(el=>{
   const r=el.getBoundingClientRect();return r.height<43||r.left<-.5||r.right>innerWidth+.5||el.scrollWidth>el.clientWidth+2?[el.textContent.trim()]:[];
  }));assert.deepEqual(problems,[],`Overview controls fit at ${width}px`);
  if(screenshots){await page.screenshot({path:join(screenshots,`owner-focus-${width}.png`),fullPage:false});await page.locator('.owner-queue').scrollIntoViewIfNeeded();await page.screenshot({path:join(screenshots,`owner-queue-${width}.png`),fullPage:false});}
 }
 await page.locator('.owner-start a').click();await page.waitForFunction(()=>location.hash.includes('checkin=focus-0')&&document.querySelector('.coach-checkin-card'));
 assert.equal(await page.locator('.coach-checkin-card').count(),1,'Primary action opens one check-in');
 assert.match(await page.locator('.coach-reflection').innerText(),/Fictional reflection 0/);
 assert.deepEqual(writes,[],'Exploring, filtering and expanding never changes records');
 await go('/admin');await search.fill('2025-10-20');
 await page.evaluate(async password=>{await api('/auth/logout','POST',{});setWorkspaceSession({});await api('/auth/login','POST',{email:'other-owner@example.test',password});},otherPassword);
 await go('/admin');assert.equal(await search.inputValue(),'');assert.equal(await group.inputValue(),'all');assert.equal(await page.locator('[data-owner-task]:visible').count(),6,'A different account starts with its own default view');
 // A long reply queue should stay usable without mounting every client's editor.
 const second=app.db.prepare("SELECT id FROM users WHERE email='example-jamie@form-fire.example'").get();
 app.db.prepare('INSERT INTO checkins(id,user_id,week,progress,energy,notes,feedback) VALUES(?,?,?,?,3,?,?)')
  .run('picker-week',second.id,'2023-01-02','Fictional filter example','','');
 await go('/portal/checkins?status=pending');
 const picker=page.locator('form[data-checkin-client-picker]');
 await picker.getByLabel('Filter by client').selectOption(second.id);
 await picker.getByRole('button',{name:'Show check-ins'}).press('Enter');
 await page.waitForFunction(id=>{
  const link=document.querySelector('.coach-checkin-inbox a[href*="picker-week"]');
  return link&&new URLSearchParams(link.hash.split('?')[1]).get('client')===id;
 },second.id);
 assert.equal(await page.locator('.coach-checkin-inbox a[href*="focus-"]').count(),0);
 await page.reload();await picker.waitFor();
 assert.equal(await picker.getByLabel('Filter by client').inputValue(),second.id);
 await go('/portal/checkins?status=pending&client='+encodeURIComponent(client.id));
 const inbox=page.locator('.coach-checkin-inbox'), links=inbox.locator('li a');
 assert.equal(await links.count(),8);
 assert.match(await links.first().getAttribute('href'),/checkin=focus-0$/);
 assert.equal(await page.locator('form[data-form=feedback]').count(),0);
 for(const width of [320,390,768,1280]){
  await page.setViewportSize({width,height:844});
  assert.ok(await links.first().evaluate(a=>a.getBoundingClientRect().height>=44));
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  if(screenshots&&width===390)await inbox.screenshot({path:join(screenshots,'weekly-reply-queue.png')});
 }
 await inbox.getByRole('link',{name:'Next page'}).click();
 await page.waitForFunction(()=>document.querySelector('.coach-checkin-inbox li a')?.href.endsWith('checkin=focus-8'));
 await links.first().focus();await page.keyboard.press('Enter');
 await page.locator('form[data-form=feedback]').waitFor();
 assert.equal(await page.locator('form[data-form=feedback] [name=id]').inputValue(),'focus-8');
 await page.getByRole('link',{name:'Back to check-ins'}).click();
 await inbox.waitFor();
 assert.match(await links.first().getAttribute('href'),/page=2.*checkin=focus-8/);
 assert.equal(await page.locator('form[data-form=feedback]').count(),0);
 // Empty queues still have a useful, ordinary action; no disabled review link appears.
 app.db.prepare("UPDATE checkins SET feedback='Fictional saved response'").run();
 app.db.prepare("UPDATE requests SET status='declined',active=0").run();
 app.db.prepare('UPDATE workspace_settings SET published=draft').run();
 app.db.prepare('UPDATE site_content SET published=draft').run();
 await go('/admin');
 assert.equal(await page.locator('[data-owner-task]').count(),0);assert.equal(await more.isVisible(),false);assert.equal(await page.locator('[data-owner-empty]').isVisible(),true);
 assert.equal(await page.locator('.owner-start a').innerText(),'Add a creation');
 assert.deepEqual(errors,[]);
 console.log('PASS: first-six queue; full-list search/categories; counts/empty states; keyboard reveal focus; preserved same-account views and cleared account views; exact next task; 320/390/768/1280px; no record writes or page errors.');
}finally{await browser?.close();await new Promise(r=>app.server.close(r));app.db.close();rmSync(dir,{recursive:true,force:true});}
