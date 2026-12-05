// Request presentation changes are exercised against disposable, fictional records.
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {createApp} from '../src/server.ts';
import {passwordHash} from '../src/auth.ts';
const {chromium}=await import(process.env.FF_PLAYWRIGHT_MODULE?pathToFileURL(resolve(process.env.FF_PLAYWRIGHT_MODULE)).href:'playwright');
const packaged=process.env.FF_CHROMIUM_MODULE?(await import(pathToFileURL(resolve(process.env.FF_CHROMIUM_MODULE)).href)).default:null;
const dir=mkdtempSync(join(tmpdir(),'ff-clear-requests-')),origin='http://127.0.0.1:8164',app=createApp({dataDir:dir,origin,requireVerification:false});
const password='Fictional request clarity password';
for(const [id,role]of [['alex','admin'],['sam','client']])app.db.prepare('INSERT INTO users(id,email,name,password,role,verified) VALUES(?,?,?,?,?,1)').run(id,id+'@example.test',id,passwordHash(password),role);
const cases=[['new','coaching','submitted','enquiry'],['closed','coaching','withdrawn','enquiry'],['question','coaching','awaiting_client_response','enquiry'],['proposal','chef','approved','proposed'],['cancelled','chef','awaiting_client_response','cancelled'],['paused','coaching','approved','enquiry']];
for(const [id,kind,status,booking]of cases){
 app.db.prepare('INSERT INTO requests(id,user_id,service_id,kind,details,status,booking_status,proposal,idempotency_key) VALUES(?,?,?,?,?,?,?,?,?)').run(id,'sam',kind==='chef'?'chef':'both',kind,JSON.stringify({goals:'Original fictional answers '.repeat(30),notes:'Keep every original detail <script>alert(1)</script>'}),status,booking,kind==='chef'?JSON.stringify({description:'Fictional menu and date to review',amount_minor:12000,currency:'GBP',payment_required:false}):null,'fixture-'+id);
 app.db.prepare('INSERT INTO request_events(id,request_id,actor_id,status) VALUES(?,?,?,?)').run('event-'+id,id,'alex',status);
}
await new Promise(resolve=>app.server.listen(8164,'127.0.0.1',resolve));let browser;
try{
 const args=packaged?packaged.args.filter(arg=>!arg.includes('disable-web-security')&&!arg.includes('allow-running-insecure-content')&&!arg.includes('disable-site-isolation')&&!arg.startsWith('--disable-features=')):['--no-sandbox'];
 browser=await chromium.launch({headless:true,args,...(process.env.FF_BROWSER_EXECUTABLE?{executablePath:process.env.FF_BROWSER_EXECUTABLE}:packaged?{executablePath:await packaged.executablePath()}:{})});
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'}),errors=[],writes=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(12000);
 const go=async path=>{await page.evaluate(async path=>{history.replaceState(null,'','#'+path);await render();},path);assert.equal(await page.locator('#main [data-error-code]').count(),0,path);};
 await page.goto(origin);await page.waitForFunction(()=>typeof render==='function');await page.evaluate(async password=>api('/auth/login','POST',{email:'sam@example.test',password}),password);
 page.on('request',r=>{if(!['GET','HEAD'].includes(r.method()))writes.push(r.url());});
 await go('/portal/requests');
 assert.deepEqual(await page.locator('.client-request-attention [data-client-request]').evaluateAll(rows=>rows.map(r=>r.dataset.clientRequest).sort()),['proposal','question']);
 assert.equal(await page.locator('[data-client-request]').count(),cases.length);
 assert.match(await page.locator('[data-client-request=paused]').innerText(),/not currently active/);
 assert.equal(await page.locator('[data-client-request=closed]').isVisible(),false);
 const history=page.locator('.client-request-history summary');await history.focus();await page.keyboard.press('Enter');assert.equal(await page.locator('[data-client-request=closed]').isVisible(),true);
 await page.locator('[data-client-request=question] a').click();await page.locator('.request-record').waitFor();
 assert.equal(await page.locator('.request-answers').getAttribute('open'),null);
 assert.equal(await page.locator('.request-record').evaluate(el=>el.getBoundingClientRect().top<document.querySelector('.request-answers').getBoundingClientRect().top),true,'Conversation precedes the long original questionnaire on phones');
 await page.locator('.request-answers summary').focus();await page.keyboard.press('Enter');assert.match(await page.locator('.request-answers').innerText(),/Keep every original detail <script>/);assert.equal(await page.locator('.request-answers script').count(),0);
 await page.locator('.request-status-history summary').click();assert.match(await page.locator('.request-status-history').innerText(),/awaiting client response/i);
 await page.locator('.request-update-editor summary').click();await page.locator('[data-form=reply] [name=body]').fill('Agreed next step saved from the clearer request.');
 assert.equal(writes.length,0,'Reading, grouping and revealing original records makes no writes');
 const completed=page.evaluate(()=>new Promise(resolve=>document.addEventListener('ff:form-result',event=>resolve(event.detail.ok),{once:true})));await page.locator('[data-form=reply] button[type=submit]').click();assert.equal(await completed,true);
 assert.equal(app.db.prepare('SELECT status FROM requests WHERE id=?').get('question').status,'under_review');await go('/portal/requests');assert.equal(await page.locator('.client-request-attention [data-client-request=question]').count(),0);
 // The proposal remains explicit and does not become a confirmed booking on acceptance.
 await page.locator('[data-client-request=proposal] a').click();await page.locator('[data-action=accept]').waitFor();assert.equal(await page.locator('.request-proposal').evaluate(el=>el.compareDocumentPosition(document.querySelector('.request-record'))&Node.DOCUMENT_POSITION_FOLLOWING),4);
 page.once('dialog',dialog=>dialog.dismiss());await page.locator('[data-action=accept]').click();assert.equal(app.db.prepare('SELECT booking_status FROM requests WHERE id=?').get('proposal').booking_status,'proposed');
 page.once('dialog',dialog=>dialog.accept());await page.locator('[data-action=accept]').click();await page.waitForFunction(()=>!document.querySelector('[data-action=accept]'));
 assert.equal(app.db.prepare('SELECT booking_status FROM requests WHERE id=?').get('proposal').booking_status,'accepted');assert.match(await page.locator('.request-next-step').innerText(),/confirm the booking once/);
 const output=process.env.FF_UI_SCREENSHOTS;if(output)mkdirSync(output,{recursive:true});
 for(const width of [320,390,768,1280]){await page.setViewportSize({width,height:900});for(const path of ['/portal/requests','/request/question','/request/proposal']){await go(path);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,path+' fits '+width);if(output&&width===390){await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:join(output,path.replaceAll('/','-')+'-'+width+'.png'),fullPage:true});}}}
 await page.evaluate(async password=>{await api('/auth/logout','POST',{});await api('/auth/login','POST',{email:'alex@example.test',password});},password);await go('/request/question');
 assert.equal(await page.locator('.request-answers').evaluate(el=>el.tagName),'SECTION');assert.match(await page.locator('.request-answers').innerText(),/Original fictional answers/);assert.equal(await page.locator('[data-action=status]').count()>0,true);
 assert.deepEqual(errors,[]);console.log('PASS: all request states reachable, next-step grouping, original answers/history keyboard access, explicit shared update and proposal acceptance, admin controls, 12 responsive layouts.');
}finally{await browser?.close();await new Promise(resolve=>app.server.close(resolve));app.db.close();rmSync(dir,{recursive:true,force:true});}
