// Two separate browser contexts exercise the same real client login as customers.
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
const dir=mkdtempSync(join(tmpdir(),'ff-practice-browser-')),port=8154,origin=`http://127.0.0.1:${port}`;
const app=createApp({dataDir:dir,origin,requireVerification:true}),admin=setupAdminTest(app.db);
await new Promise(r=>app.server.listen(port,'127.0.0.1',r));let browser;
try {
 browser=await chromium.launch({headless:true,args,...(process.env.FF_BROWSER_EXECUTABLE?{executablePath:process.env.FF_BROWSER_EXECUTABLE}:packaged?{executablePath:await packaged.executablePath()}:{})});
 const adminContext=await browser.newContext({viewport:{width:390,height:844}}),clientContext=await browser.newContext({viewport:{width:390,height:844}});
 const page=await adminContext.newPage(),client=await clientContext.newPage(),errors=[];
 for(const tab of [page,client])tab.on('pageerror',e=>errors.push(e.message));
 const screenshots=process.env.FF_UI_SCREENSHOTS;if(screenshots)mkdirSync(screenshots,{recursive:true});
 const go=async(tab,path)=>{await tab.evaluate(async path=>{history.replaceState(null,'','#'+path);await render();window.scrollTo(0,0);},path);assert.equal(await tab.locator('#main [data-error-code]').count(),0,path);};
 await page.goto(origin);await page.waitForFunction(()=>typeof render==='function');await page.evaluate(async credentials=>api('/auth/login','POST',credentials),{email:admin.email,password:admin.password,otp:totp(admin.secret)});await go(page,'/portal/clients');
 await page.locator('[data-practice-panel]>summary').click();await page.getByRole('button',{name:'Prepare practice client',exact:true}).click();await page.locator('[data-practice-issue]').click();await page.locator('[data-practice-details]:visible').waitFor();
 const email=await page.locator('[data-practice-details] input').nth(1).inputValue(),password=await page.locator('[data-practice-password]').inputValue();
 assert.equal(await page.locator('[data-practice-password]').getAttribute('type'),'password');await page.getByRole('button',{name:'Show password',exact:true}).click();assert.equal(await page.locator('[data-practice-password]').getAttribute('type'),'text');
 assert.equal(await page.getByRole('button',{name:'Close sign-in details ×',exact:true}).count(),1);assert.equal(await page.locator('[data-practice-action]').isVisible(),false,'Pre-creation instructions disappear after the account is ready');
 await page.evaluate(()=>{window.practiceCopied=[];Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value=>window.practiceCopied.push(value)}});});
 await page.getByRole('button',{name:'Copy email',exact:true}).click();await page.waitForFunction(()=>document.querySelector('[data-practice-copy-status]')?.textContent.startsWith('Email copied.'));
 await page.getByRole('button',{name:'Copy password',exact:true}).click();await page.waitForFunction(()=>document.querySelector('[data-practice-copy-status]')?.textContent.startsWith('Password copied.'));
 assert.deepEqual(await page.evaluate(()=>window.practiceCopied),[email,password]);
 await page.evaluate(()=>{navigator.clipboard.writeText=async()=>{throw new Error('Clipboard permission denied')};});
 await page.getByRole('button',{name:'Copy password',exact:true}).click();await page.waitForFunction(()=>document.querySelector('[data-practice-copy-status]')?.textContent.includes('Automatic copying is unavailable'));
 assert.equal(await page.locator('[data-practice-password]').evaluate(input=>input===document.activeElement&&input.selectionStart===0&&input.selectionEnd===input.value.length),true,'Denied clipboard selects the password for manual copying');
 await page.getByRole('button',{name:'Hide password',exact:true}).click();

 for(const width of [320,390,1280]){await page.setViewportSize({width,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,'Credentials fit '+width);assert.equal(await page.locator('dialog.practice-credentials').evaluate(dialog=>dialog.scrollWidth<=dialog.clientWidth+1),true,'Dialog fits '+width);assert.equal(await page.locator('[data-close-studio]').evaluate(button=>{const b=button.getBoundingClientRect(),d=button.closest('dialog').getBoundingClientRect();return b.top>=d.top&&b.bottom<=d.bottom;}),true,'Close stays reachable while reading credentials '+width);if(screenshots)await page.screenshot({path:join(screenshots,'practice-credentials-'+width+'.png'),fullPage:false});}
 // Credentials are never persisted to browser storage.
 assert.equal(await page.evaluate(secret=>JSON.stringify({...localStorage,...sessionStorage}).includes(secret),password),false);
 await client.goto(origin+'/#/login');await client.waitForSelector('[data-form=login]');await client.locator('[name=email]').fill(email);await client.locator('[name=password]').fill(password);await client.locator('[data-form=login] button[type=submit]').click();await client.waitForSelector('.practice-client-notice');
 assert.match(await client.locator('.practice-client-notice').innerText(),/fictional/i);assert.equal(await page.evaluate(async()=>(await api('/session')).user.role),'admin');
 assert.equal(await client.evaluate(async()=>(await api('/session')).user.role),'client');
 await page.keyboard.press('Escape');await page.locator('dialog.practice-credentials').waitFor({state:'detached'});assert.equal(await page.locator('[data-practice-password]').count(),0,'Password disappears with its dialog');
 for(const width of [320,390,1280]){
  await client.setViewportSize({width,height:844});
  for(const route of ['/portal','/portal/train','/portal/eat','/portal/checkins','/portal/progress']){
   await go(client,route);assert.equal(await client.locator('.practice-client-notice').count(),1,'Practice identity remains clear '+route);assert.equal(await client.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,route+' fits '+width);
   if(screenshots)await client.screenshot({path:join(screenshots,'practice-'+route.split('/').pop()+'-'+width+'.png'),fullPage:false});
  }
 }
 const data=await client.evaluate(()=>api('/dashboard'));assert.equal(data.assignments.length,2);assert.equal(data.checkins.length,1);assert.match(data.checkins[0].feedback,/Practice feedback/);
 await go(client,'/portal/checkins');const checkin=client.locator('[data-form=checkin]');await checkin.locator('[name=progress]').fill('Fictional test: a manageable first week.');await checkin.locator('[name=energy]').selectOption('4');const savedCheckin=client.evaluate(()=>new Promise(resolve=>document.addEventListener('ff:form-result',event=>resolve({ok:event.detail.ok,error:event.detail.error}),{once:true})));await checkin.locator('button[type=submit]').click();const savedResult=await savedCheckin;assert.equal(savedResult.ok,true,savedResult.error);await client.locator('.checkin-saved').waitFor();assert.equal(app.db.prepare('SELECT COUNT(*) n FROM checkins WHERE user_id=?').get(data.user.id).n,2,'Current week is available for practice');
 // Save a real fictional workout and verify the owner can see it.
 const training=data.assignments.find(a=>a.kind==='training');
 await client.evaluate(async id=>api('/assignments/'+id+'/activity','PUT',{item_kind:'workout',item_index:0,activity_date:localNutritionDay(),timezone:'Europe/London',completed:true,notes:'Fictional practice session',effort:3}),training.id);
 assert.equal(app.db.prepare('SELECT notes FROM plan_activity WHERE user_id=?').get(data.user.id).notes,'Fictional practice session');
 await go(page,'/portal/clients');await page.locator('[data-practice-panel]>summary').click();await page.getByRole('button',{name:'Get sign-in details',exact:true}).click();await page.locator('[data-practice-issue]').click();await page.locator('[data-practice-details]:visible').waitFor();
 const nextPassword=await page.locator('[data-practice-password]').inputValue();assert.notEqual(nextPassword,password);
 assert.equal(await client.evaluate(async()=>(await api('/session')).user),null,'New practice password revokes old practice session');assert.equal(await page.evaluate(async()=>(await api('/session')).user.role),'admin','Admin stays signed in');
 await page.keyboard.press('Escape');
 assert.equal(app.db.prepare('SELECT COUNT(*) n FROM assignments WHERE user_id=?').get(data.user.id).n,2,'Rotation preserves plans');
 // A confirmed server rotation with a lost response must offer a fresh explicit action.
 await page.getByRole('button',{name:'Get sign-in details',exact:true}).click();
 const issuedBefore=app.db.prepare("SELECT COUNT(*) n FROM audit WHERE action='practice-client.credentials-issued' AND entity_id=?").get(data.user.id).n;
 const lostResponse=async route=>{if(route.request().method()!=='POST')return route.continue();await route.fetch();await route.abort('failed');};
 await page.route('**/api/admin/practice-client',lostResponse);await page.locator('[data-practice-issue]').click();await page.locator('[data-practice-reload]').waitFor();
 assert.equal(app.db.prepare("SELECT COUNT(*) n FROM audit WHERE action='practice-client.credentials-issued' AND entity_id=?").get(data.user.id).n,issuedBefore+1);
 assert.equal(await page.locator('[data-practice-issue]').isDisabled(),true,'An uncertain rotation cannot silently repeat');assert.equal(await page.locator('[data-practice-password]').count(),0);
 await page.unroute('**/api/admin/practice-client',lostResponse);await page.locator('[data-practice-reload]').click();await page.locator('dialog.practice-credentials').waitFor({state:'detached'});
 await page.getByRole('button',{name:'Get sign-in details',exact:true}).click();await page.locator('[data-practice-issue]').click();await page.locator('[data-practice-password]').waitFor();
 const recoveredPassword=await page.locator('[data-practice-password]').inputValue();await page.keyboard.press('Escape');
 await go(client,'/login');await client.locator('[data-form=login] [name=email]').fill(email);await client.locator('[data-form=login] [name=password]').fill(recoveredPassword);await client.locator('[data-form=login] button[type=submit]').click();await client.locator('.practice-client-notice').waitFor();
 assert.equal(app.db.prepare('SELECT COUNT(*) n FROM users WHERE email=?').get(email).n,1);assert.equal(app.db.prepare('SELECT COUNT(*) n FROM assignments WHERE user_id=?').get(data.user.id).n,2);
 // Closing while a credential request is in flight must not reveal late details.
 await page.getByRole('button',{name:'Get sign-in details',exact:true}).click();let releaseResponse;const heldResponse=new Promise(resolve=>releaseResponse=resolve);let confirmWrite;const writeArrived=new Promise(resolve=>confirmWrite=resolve);let delivered;const delivery=new Promise(resolve=>delivered=resolve);
 const hold=async route=>{if(route.request().method()!=='POST')return route.continue();const response=await route.fetch();confirmWrite();await heldResponse;await route.fulfill({response});delivered();};await page.route('**/api/admin/practice-client',hold);
 await page.locator('[data-practice-issue]').click();await writeArrived;await page.keyboard.press('Escape');await page.locator('dialog.practice-credentials').waitFor({state:'detached'});releaseResponse();await delivery;await page.unroute('**/api/admin/practice-client',hold);
 await page.getByRole('button',{name:'Get sign-in details',exact:true}).waitFor();assert.equal(await page.locator('[data-practice-password]').count(),0,'Late credentials stay hidden after closing');
 assert.deepEqual(errors,[]);
 console.log('PRACTICE CREATION, PRIVATE CREDENTIALS, REAL CLIENT SIGN-IN, MOBILE PAGES, SAVED ACTIVITY, COPY FALLBACK, LOST RESPONSE RECOVERY AND LATE-CLOSE PRIVACY PASSED');
} finally {await browser?.close();await new Promise(r=>app.server.close(r));app.db.close();rmSync(dir,{recursive:true,force:true});}
