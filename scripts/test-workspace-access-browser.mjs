// One sign-in and one browser workspace, with server-enforced role boundaries.
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {createApp} from '../src/server.ts';
import {passwordHash,totpSecret,totp} from '../src/auth.ts';
const {chromium}=await import(process.env.FF_PLAYWRIGHT_MODULE?pathToFileURL(resolve(process.env.FF_PLAYWRIGHT_MODULE)).href:'playwright');
const packaged=process.env.FF_CHROMIUM_MODULE?(await import(pathToFileURL(resolve(process.env.FF_CHROMIUM_MODULE)).href)).default:null;
const args=packaged?packaged.args.filter(arg=>!arg.includes('disable-web-security')&&!arg.includes('allow-running-insecure-content')&&!arg.includes('disable-site-isolation')&&!arg.startsWith('--disable-features=')):['--no-sandbox'];
const dir=mkdtempSync(join(tmpdir(),'ff-access-')),origin='http://127.0.0.1:8142',app=createApp({dataDir:dir,origin,requireVerification:true}),password='Fictional workspace access password',secret=totpSecret();
for(const [id,role] of [['alex','admin'],['sam','client']])app.db.prepare('INSERT INTO users(id,email,name,password,role,verified,totp_secret) VALUES(?,?,?,?,?,1,?)').run(id,id+'@example.test',id,passwordHash(password),role,role==='admin'?secret:null);
await new Promise(r=>app.server.listen(8142,'127.0.0.1',r));let browser;
try{
 browser=await chromium.launch({headless:true,args,...(process.env.FF_BROWSER_EXECUTABLE?{executablePath:process.env.FF_BROWSER_EXECUTABLE}:packaged?{executablePath:await packaged.executablePath()}:{})});
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const output=process.env.FF_UI_SCREENSHOTS;if(output)mkdirSync(output,{recursive:true});
 await page.goto(origin);await page.waitForFunction(()=>typeof render==='function'&&document.querySelector('.hero'));
 assert.equal(await page.locator('a[href^="#/admin"]').count(),0);assert.equal(await page.locator('#account-link').getAttribute('href'),'#/login');assert.doesNotMatch(await page.locator('body').innerText(),/Alex.s admin|Try admin/);
 assert.equal(await page.evaluate(async()=> (await fetch('/api/admin/dashboard')).status),401);
 const go=async path=>page.evaluate(async path=>{history.replaceState(null,'','#'+path);await render();window.scrollTo(0,0);},path);
 const ownerClean=async({standalone=false}={})=>{
  assert.equal(await page.locator('a[href^="#/admin"]').count(),0);
  const headerLink=page.locator('#account-link');
  assert.match(await headerLink.innerText(),standalone?/^Your space/:/^View website$/);
  assert.equal(await headerLink.getAttribute('href'),standalone?'#/portal':'#/');
  assert.doesNotMatch(await page.locator('body').innerText(),/Alex.s admin|Client view/);
 };
 const signIn=async(who,next='/portal')=>{
  await go('/login?next='+encodeURIComponent(next));const f=page.locator('form[data-form=login]');assert.equal(await f.locator('[name=otp]').count(),0);
  await f.locator('[name=email]').fill(who+'@example.test');await f.locator('[name=password]').fill(password);await f.locator('button[type=submit]').click();
  if(who==='alex'){
   await f.locator('[name=otp]').waitFor();assert.equal(await f.locator('[name=password]').inputValue(),password);assert.equal(await page.locator('.workspace-content').count(),0);
   await f.locator('[name=otp]').fill(totp(secret));await f.locator('button[type=submit]').click();
  }
  await page.waitForFunction(()=>session.user&&!document.querySelector('form[data-form=login]')&&!document.querySelector('.loading')&&document.title!=='Sign in · FORM & FIRE');assert.equal(await page.locator('#main [data-error-code]').count(),0);
 };
 console.log('Workspace browser: anonymous entry and normal owner sign-in');
 // An anonymous deep link uses the same sign-in and retains the intended destination.
 await go('/portal/creations?edit=new');assert.equal(await page.locator('form[data-form=login]').count(),1);assert.equal(await page.locator('[name=next]').inputValue(),'/portal/creations?edit=new');assert.equal(await page.locator('.workspace-nav').count(),0);
 await signIn('alex','/portal/creations?edit=new');assert.equal(await page.evaluate(()=>location.hash),'#/portal/creations?edit=new');assert.equal(await page.locator('[data-studio-form=creation]').count(),1);await ownerClean();
 console.log('Workspace browser: canonical links and browser history');
 // Old bookmarks preserve parameters without adding an extra history entry.
 await go('/admin/requests?status=all');assert.equal(await page.evaluate(()=>location.hash),'#/portal/requests?status=all');assert.equal(await page.evaluate(()=>route()),'/admin/requests');await ownerClean();
 await page.evaluate(()=>navigate('/admin/clients'));await page.waitForFunction(()=>document.title.startsWith('Clients ·'));
 await page.goBack();await page.waitForFunction(()=>location.hash==='#/portal/requests?status=all'&&document.title.startsWith('Requests ·'));
 await page.goForward();await page.waitForFunction(()=>location.hash==='#/portal/clients'&&document.title.startsWith('Clients ·'));
 // A late-inserted legacy link also navigates directly to the common address.
 await page.evaluate(()=>{const a=document.createElement('a');a.href='#/admin/website';a.textContent='Late-rendered owner task';a.id='late-owner-task';document.querySelector('.workspace-content').append(a);});
 await page.locator('#late-owner-task').click();await page.waitForFunction(()=>location.hash==='#/portal/website'&&Boolean(document.querySelector('[data-studio-form=website]')));await ownerClean();
 await go('/portal/profile');assert.equal(await page.locator('[data-security-form=password]').count(),1);assert.equal(await page.evaluate(()=>route()),'/admin/security');
 await go('/portal');await page.locator('[data-section-toggle]').click();await page.locator('[data-task-query]').fill('publish a creation');assert.equal(await page.locator('.workspace-task-results a').first().getAttribute('href'),'#/portal/creations');await page.locator('.workspace-task-results a').first().click();await page.waitForFunction(()=>location.hash==='#/portal/creations'&&document.title.startsWith('Creations ·'));await ownerClean();
 if(output)await page.screenshot({path:join(output,'owner-common-workspace-390.png'),fullPage:false});
 await page.locator('[data-action=logout]').click();await page.waitForFunction(()=>location.hash==='#/'&&document.querySelector('.hero'));assert.deepEqual(await page.evaluate(()=>[adminData,clientData]),[null,null],'Sign-out clears retained dashboard data');
 console.log('Workspace browser: client role and direct access rejection');
 await signIn('sam','/admin/clients');assert.equal(await page.evaluate(()=>location.hash),'#/portal');assert.equal(await page.locator('.client-primary-links').count(),1);assert.equal(await page.locator('.workspace-nav a[href="#/portal/clients"]').count(),0);
 // Guessing an owner page cannot cause owner reads or display its controls.
 const ownerReads=[];page.on('request',r=>{if(new URL(r.url()).pathname.startsWith('/api/admin'))ownerReads.push(r.url());});
 await go('/admin/clients');assert.match(await page.locator('#main').innerText(),/isn’t available for this account/);assert.equal(await page.locator('form[data-form=client-profile]').count(),0);assert.deepEqual(ownerReads,[]);
 await go('/portal/website');assert.match(await page.locator('.workspace-content').innerText(),/This page isn’t available/);assert.equal(await page.locator('[data-studio-form=website]').count(),0);assert.deepEqual(ownerReads,[]);
 assert.deepEqual(await page.evaluate(async()=>{const get=await fetch('/api/admin/dashboard'),write=await fetch('/api/admin/website',{method:'PUT',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf()},body:JSON.stringify({version:0,content:{hero_first:'Not permitted'}})});return [get.status,write.status];}),[403,403]);
 await go('/portal/requests');const request=await page.evaluate(async()=>api('/requests','POST',{service_id:'both',idempotency_key:'workspace-access-request',details:{goals:'Fictional request for routing checks'}}));
 await go('/request/'+request.id+'?from=workspace');assert.equal(await page.evaluate(()=>location.hash),'#/request/'+request.id+'?from=workspace');assert.equal(await page.locator('#main [data-error-code]').count(),0);assert.equal(await page.locator('form[data-form=activate]').count(),0);
 await page.evaluate(async()=>{await api('/auth/logout','POST',{});session={};});await go('/request/'+request.id+'?from=workspace');assert.equal(await page.locator('[name=next]').inputValue(),'/request/'+request.id+'?from=workspace');
 console.log('Workspace browser: authenticated request return');
 await signIn('alex','/request/'+request.id+'?from=workspace');assert.equal(await page.evaluate(()=>location.hash),'#/request/'+request.id+'?from=workspace');await ownerClean({standalone:true});
 assert.deepEqual(errors,[]);console.log('PASS: shared normal sign-in for client and owner; owner MFA; common workspace URLs; legacy bookmarks; browser Back/Forward; late links; profile alias; role-specific task search; public/client denial; direct API read/write rejection; request deep-link return; no page errors.');
}finally{await browser?.close();await new Promise(r=>app.server.close(r));app.db.close();rmSync(dir,{recursive:true,force:true});}
