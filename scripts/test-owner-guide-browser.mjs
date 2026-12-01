// Real authenticated server + Chromium checks for the private workspace manual.
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,readFileSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {createServer} from 'node:http';
import {pathToFileURL} from 'node:url';
import {openDb} from '../src/db.ts';
import {createHandler} from '../src/app.ts';
import {passwordHash,totpSecret,totp} from '../src/auth.ts';
const {chromium}=await import(process.env.FF_PLAYWRIGHT_MODULE?pathToFileURL(resolve(process.env.FF_PLAYWRIGHT_MODULE)).href:'playwright');
const packaged=process.env.FF_CHROMIUM_MODULE?(await import(pathToFileURL(resolve(process.env.FF_CHROMIUM_MODULE)).href)).default:null;
const args=packaged?packaged.args.filter(arg=>!arg.includes('disable-web-security')&&!arg.includes('allow-running-insecure-content')&&!arg.includes('disable-site-isolation')&&!arg.startsWith('--disable-features=')):['--no-sandbox'];
const dir=mkdtempSync(join(tmpdir(),'ff-guide-browser-')),db=openDb(dir),password='Fictional guide browser password',secret=totpSecret();
for(const [id,role] of [['alex','admin'],['sam','client']])db.prepare('INSERT INTO users(id,email,name,password,role,verified,totp_secret) VALUES(?,?,?,?,?,1,?)').run(id,id+'@example.test',id,passwordHash(password),role,role==='admin'?secret:null);
let handler;const server=createServer((request,response)=>handler(request,response));await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
handler=createHandler({db,origin,cloud:true,requireVerification:true,readAsset:file=>readFileSync(new URL('../public/'+file,import.meta.url)),rateLimit:()=>true}).handle;
let browser;
try{
 browser=await chromium.launch({headless:true,args,...(process.env.FF_BROWSER_EXECUTABLE?{executablePath:process.env.FF_BROWSER_EXECUTABLE}:packaged?{executablePath:await packaged.executablePath()}:{})});
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'}),errors=[];page.on('pageerror',error=>errors.push(error.message));
 const output=process.env.FF_UI_SCREENSHOTS;if(output)mkdirSync(output,{recursive:true});
 const go=async path=>{await page.evaluate(async path=>{history.replaceState(null,'','#'+path);await render();window.scrollTo(0,0);},path);};
 const guideReady=async()=>{await page.locator('[data-guide-search]').waitFor();await page.locator('[data-owner-guide][aria-busy=true]').waitFor({state:'hidden'});};
 const signIn=async(who,next='/portal/guide')=>{
  await go('/login?next='+encodeURIComponent(next));const form=page.locator('[data-form=login]');await form.locator('[name=email]').fill(who+'@example.test');await form.locator('[name=password]').fill(password);await form.getByRole('button',{name:'Sign in',exact:true}).click();
  if(who==='alex'){await form.locator('[name=otp]').waitFor();await form.locator('[name=otp]').fill(totp(secret));await form.getByRole('button',{name:'Verify & sign in'}).click();}
  await page.waitForFunction(()=>session.user&&!document.querySelector('[data-form=login]'));assert.equal(await page.locator('#main [data-error-code]').count(),0);
 };
 const signOut=async()=>{await page.evaluate(async()=>{await api('/auth/logout','POST',{});setWorkspaceSession({});});await go('/');};
 console.log('Guide browser: anonymous/client protection and normal owner sign-in');
 await page.goto(origin+'/#/portal/guide?article=portfolio');await page.locator('[data-form=login]').waitFor();
 assert.equal(await page.locator('[data-owner-guide]').count(),0);assert.equal(await page.locator('a[href*="/guide"]').count(),0);assert.equal(await page.evaluate(async()=>(await fetch('/api/admin/guide')).status),401);
 await signIn('sam');assert.equal(await page.locator('[data-owner-guide]').count(),0);assert.match(await page.locator('.workspace-content').innerText(),/isn’t available/);assert.equal(await page.evaluate(async()=>(await fetch('/api/admin/guide')).status),403);await signOut();
 const dashboardReads=[];page.on('request',request=>{if(new URL(request.url()).pathname==='/api/admin/dashboard')dashboardReads.push(request.url());});
 await signIn('alex','/portal/guide?article=portfolio');await guideReady();assert.equal(dashboardReads.length,0,'Guide should not fetch private dashboard records');
 assert.equal(await page.locator('[data-guide-article=portfolio]').getAttribute('open'),'');assert.equal(await page.locator('a[href^="#/admin"]').count(),0);assert.equal(await page.evaluate(()=>location.hash),'#/portal/guide?article=portfolio');
 const response=await page.request.get(origin+'/api/admin/guide'),data=await response.json();assert.equal(response.status(),200);assert.match(response.headers()['cache-control'],/no-store/);assert.ok(data.articles.length>=30);
 console.log('Guide browser: category/search counts, keyboard controls and responsive layout');
 await go('/portal/guide');await guideReady();assert.equal(await page.locator('[data-guide-article]').count(),data.articles.length);assert.equal(await page.locator('.owner-guide-start').getAttribute('open'),null);
 assert.equal(await page.locator('#owner-guide-count').innerText(),`Showing ${data.articles.length} of ${data.articles.length} guides.`);
 assert.ok(await page.locator('[data-guide-search]').evaluate(el=>el.getBoundingClientRect().top<innerHeight),'Search should be visible in the first phone viewport');
 let layouts=0;
 async function layout(name,width){
  await page.setViewportSize({width,height:900});const problems=await page.evaluate(()=>{const issues=[];if(document.documentElement.scrollWidth>innerWidth+1)issues.push('Horizontal overflow');const root=document.querySelector('[data-owner-guide]');const controls=[...root.querySelectorAll('button,a,input,summary')].filter(el=>el.checkVisibility({visibilityProperty:true}));for(const el of controls){const rect=el.getBoundingClientRect();if(rect.left<-.5||rect.right>innerWidth+.5)issues.push('Outside viewport: '+el.textContent.trim());if(rect.height<43)issues.push('Short target: '+el.textContent.trim());if(el.tagName!=='INPUT'&&el.scrollWidth>el.clientWidth+2)issues.push('Clipped control: '+el.textContent.trim());}return issues;});if(problems.length&&output)await page.screenshot({path:join(output,'guide-failure-'+width+'.png'),fullPage:true});assert.deepEqual(problems,[],`${width}px ${name}`);layouts++;
 }
 for(const width of [320,390,768,1280]){await layout('browse',width);await page.locator('.owner-guide-topics>summary').click();await layout('expanded topics',width);await page.locator('.owner-guide-topics>summary').click();}
 await page.locator('.owner-guide-start>summary').focus();await page.keyboard.press('Enter');assert.equal(await page.locator('.owner-guide-start').getAttribute('open'),'');assert.equal(await page.locator('.owner-guide-start [data-guide-open]').count(),data.quickStart.length);await page.locator('.owner-guide-start [data-guide-open]').first().click();assert.equal(await page.locator('[data-guide-article="'+data.quickStart[0].article+'"]').getAttribute('open'),'');await go('/portal/guide');await guideReady();
 await page.locator('.owner-guide-topics>summary').click();await page.locator('[data-guide-category=website]').click();const websiteCount=data.articles.filter(article=>article.category==='website').length;
 assert.equal(await page.locator('[data-guide-article]').count(),websiteCount);assert.equal(await page.locator('[data-guide-category=website]').getAttribute('aria-pressed'),'true');assert.equal(await page.locator('#owner-guide-count').innerText(),`Showing ${websiteCount} of ${data.articles.length} guides.`);
 await page.locator('[data-guide-search]').fill('zzzz-no-guide-matches');assert.equal(await page.locator('[data-guide-article]').count(),0);assert.match(await page.locator('#owner-guide-count').innerText(),/^Showing 0 of /);
 for(const width of [320,390,768,1280])await layout('empty search',width);
 await page.locator('[data-guide-search]').focus();await page.keyboard.press('Escape');assert.equal(await page.locator('[data-guide-search]').inputValue(),'');assert.equal(await page.locator('[data-guide-article]').count(),websiteCount);
 await page.locator('.owner-guide-search-row [data-guide-clear]').click();assert.equal(await page.locator('[data-guide-article]').count(),data.articles.length);assert.equal(await page.locator('[data-guide-search]').evaluate(el=>el===document.activeElement),true);
 await page.locator('[data-guide-search]').fill('encrypted');assert.ok(await page.locator('[data-guide-article=workspace-backups]').count());assert.equal(await page.locator('[data-guide-search]').inputValue(),'encrypted');await page.keyboard.press('Escape');
 const first=page.locator('[data-guide-article]').first(),summary=first.locator('summary');await summary.focus();await page.keyboard.press('Enter');assert.equal(await first.getAttribute('open'),'');await page.keyboard.press('Enter');assert.equal(await first.getAttribute('open'),null);
 await go('/portal/guide?article=workspace-backups');await guideReady();assert.equal(await page.locator('[data-guide-article=workspace-backups]').getAttribute('open'),'');
 for(const width of [320,390,768,1280])await layout('expanded procedure',width);
 console.log('Guide browser: linked procedures, history, tool navigation and retry');
 const relatedId=data.articles.find(article=>article.id==='workspace-backups').related[0];assert.ok(relatedId);
 await page.locator('[data-guide-article=workspace-backups] .owner-guide-related [data-guide-open="'+relatedId+'"]').click();assert.equal(await page.evaluate(()=>location.hash),'#/portal/guide?article='+relatedId);assert.equal(await page.locator('[data-guide-article="'+relatedId+'"] summary').evaluate(el=>el===document.activeElement),true);
 await page.goBack();await guideReady();await page.locator('[data-guide-article=workspace-backups][open]').waitFor();assert.equal(await page.evaluate(()=>location.hash),'#/portal/guide?article=workspace-backups');assert.equal(await page.locator('[data-guide-article=workspace-backups]').getAttribute('open'),'');
 await page.goForward();await guideReady();await page.locator('[data-guide-article="'+relatedId+'"][open]').waitFor();assert.equal(await page.evaluate(()=>location.hash),'#/portal/guide?article='+relatedId);
 await go('/admin/guide?article=portfolio');await guideReady();assert.equal(await page.evaluate(()=>location.hash),'#/portal/guide?article=portfolio');
 await page.locator('[data-guide-article=portfolio] .owner-guide-tools a').first().click();await page.locator('.studio-welcome').waitFor();assert.equal(await page.evaluate(()=>location.hash),'#/portal/creations');await page.goBack();await guideReady();assert.equal(await page.locator('[data-guide-article=portfolio]').getAttribute('open'),'');
 await go('/portal/guide?article=does-not-exist');await guideReady();assert.match(await page.locator('[data-owner-guide]').innerText(),/no longer available/);assert.equal(await page.locator('[data-guide-article]').count(),data.articles.length);
 let failOnce=true;await page.route('**/api/admin/guide',async route=>{if(failOnce){failOnce=false;await route.fulfill({status:503,contentType:'application/json',body:'{"error":"Temporary test failure"}'});}else await route.continue();});
 await go('/portal/guide');await page.locator('[data-guide-retry]').waitFor();assert.equal(await page.locator('[data-guide-article]').count(),0);await page.locator('[data-guide-retry]').click();await guideReady();assert.equal(await page.locator('[data-guide-search]').evaluate(el=>el===document.activeElement),true);await page.unroute('**/api/admin/guide');
 if(output){await page.setViewportSize({width:390,height:844});await go('/portal/guide');await guideReady();await page.screenshot({path:join(output,'owner-guide-390.png'),fullPage:false});await go('/portal/guide?article=portfolio');await guideReady();await page.screenshot({path:join(output,'owner-guide-article-390.png'),fullPage:false});await page.setViewportSize({width:1280,height:900});await go('/portal/guide');await guideReady();await page.screenshot({path:join(output,'owner-guide-1280.png'),fullPage:false});}
 console.log('Guide browser: delayed reads cannot follow another page or account');
 let release,arrived,delivered;const arrival=new Promise(r=>arrived=r),hold=new Promise(r=>release=r),done=new Promise(r=>delivered=r);
 await page.route('**/api/admin/guide',async route=>{const response=await route.fetch();arrived();await hold;await route.fulfill({response}).catch(()=>{});delivered();});
 await go('/portal/guide');await arrival;assert.match(await page.locator('[data-owner-guide]').innerText(),/Opening the guide/);await go('/portal/clients');release();await done;
 assert.equal(await page.locator('[data-owner-guide]').count(),0);assert.ok(await page.locator('.workspace-content').count());await page.unroute('**/api/admin/guide');
 let releaseLogout,arrivedLogout,deliveredLogout;const arrivalLogout=new Promise(r=>arrivedLogout=r),holdLogout=new Promise(r=>releaseLogout=r),doneLogout=new Promise(r=>deliveredLogout=r);
 await page.route('**/api/admin/guide',async route=>{const response=await route.fetch();arrivedLogout();await holdLogout;await route.fulfill({response}).catch(()=>{});deliveredLogout();});
 await go('/portal/guide');await arrivalLogout;await page.locator('[data-action=logout]').click();await page.waitForFunction(()=>!session.user&&document.querySelector('.hero'));releaseLogout();await doneLogout;assert.equal(await page.evaluate(()=>ownerGuideData),null);assert.equal(await page.locator('[data-owner-guide]').count(),0);await page.unroute('**/api/admin/guide');
 await signIn('sam');assert.equal(await page.locator('[data-owner-guide]').count(),0);assert.equal(await page.evaluate(async()=>(await fetch('/api/admin/guide')).status),403);assert.deepEqual(errors,[]);
 console.log(`PASS: ${data.articles.length} protected guides; ${layouts} layouts across 320/390/768/1280; real owner MFA sign-in; anonymous/client API + UI denial; counts/search/Escape/keyboard disclosures; article links + browser Back/Forward; canonical tool links; manual retry + focus; no dashboard read; late-navigation/logout guards; no page errors.`);
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));db.close();rmSync(dir,{recursive:true,force:true});}
