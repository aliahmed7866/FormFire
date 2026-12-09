// Public cloud presentation checks against an isolated local server and synthetic session mode.
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync,mkdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {createApp} from '../src/server.ts';
import {passwordHash} from '../src/auth.ts';
const {chromium}=await import(process.env.FF_PLAYWRIGHT_MODULE?pathToFileURL(resolve(process.env.FF_PLAYWRIGHT_MODULE)).href:'playwright');
const packaged=process.env.FF_CHROMIUM_MODULE?(await import(pathToFileURL(resolve(process.env.FF_CHROMIUM_MODULE)).href)).default:null;
const args=packaged?packaged.args.filter(arg=>!arg.includes('disable-web-security')&&!arg.includes('allow-running-insecure-content')&&!arg.includes('disable-site-isolation')&&!arg.startsWith('--disable-features=')):['--no-sandbox'];
const dir=mkdtempSync(join(tmpdir(),'ff-public-')),origin='http://127.0.0.1:8138',app=createApp({dataDir:dir,origin,requireVerification:false}),password='Fictional public review password';
app.db.prepare('INSERT INTO users(id,email,name,password,role) VALUES(?,?,?,?,?)').run('public-review','review@example.test','Fictional reviewer',passwordHash(password),'client');
await new Promise(r=>app.server.listen(8138,'127.0.0.1',r));let browser;
try{
 browser=await chromium.launch({headless:true,args,...(packaged?{executablePath:await packaged.executablePath()}:{})});
 const context=await browser.newContext({reducedMotion:'reduce'}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 let onboardingOpen=false,kind='cloud';
 await page.route('**/api/session',async route=>{const response=await route.fetch(),data=await response.json();await route.fulfill({response,json:{...data,mode:kind==='demo'?'local-test':'cloud',instance:{...data.instance,kind,label:kind==='demo'?'Fictional demo':'FORM & FIRE'},onboarding:{open:onboardingOpen}}});});
 await page.route('**/api/app-info',async route=>{const response=await route.fetch(),data=await response.json();await route.fulfill({response,json:{...data,channel:'cloud',connections:{...data.connections,publicHosting:true}}});});
 const reader=await browser.newPage({javaScriptEnabled:false,viewport:{width:320,height:820}});
 await reader.goto(origin+'/about');
 const staticMenu=reader.getByRole('navigation',{name:'Main navigation'});
 await staticMenu.locator('a[href="/work"]').click();
 await reader.waitForURL(origin+'/work');
 assert.equal(await staticMenu.locator('[aria-current=page]').getAttribute('href'),'/work');
 const enquiry=await reader.locator('.service-card a').first().getAttribute('href');
 const service=new URL(enquiry,origin).hash.split('?')[1];
 assert.ok(new URLSearchParams(service).get('service'));
 await reader.locator('header .brand').click();
 await reader.waitForURL(origin+'/');
 await reader.close();
 // A visitor may open the mobile menu while published page settings are still loading.
 await page.setViewportSize({width:390,height:844});
 const requested=Promise.withResolvers(),releaseSettings=Promise.withResolvers();
 await page.route('**/api/website',async route=>{
  requested.resolve();
  await releaseSettings.promise;
  await route.continue();
 },{times:1});
 await page.goto(origin,{waitUntil:'domcontentloaded'});
 await requested.promise;
 const menuToggle=page.locator('[data-nav-toggle]');
 await menuToggle.click();
 assert.equal(await menuToggle.getAttribute('aria-expanded'),'true');
 releaseSettings.resolve();
 const aboutLink=page.locator('#main-menu a[href="#/about"]');
 await aboutLink.waitFor({state:'attached'});
 assert.equal(await menuToggle.getAttribute('aria-expanded'),'true','Finishing the current page must preserve an open menu');
 await aboutLink.click();
 await page.waitForFunction(()=>location.hash==='#/about'&&document.title.startsWith('Meet Alex'));
 assert.equal(await menuToggle.getAttribute('aria-expanded'),'false','Following a link closes the menu');
 onboardingOpen=true;
 await page.goto(new URL(enquiry,origin).href);
 await page.locator('form[data-form=enquiry-coaching]').waitFor();
 assert.equal(await page.locator('form[data-form=enquiry-coaching] [name=service_id]').inputValue(),new URLSearchParams(service).get('service'));
 onboardingOpen=false;
 const index=readFileSync('public/index.html','utf8');assert.match(index,/<div class="test-banner" data-demo-banner hidden>/);
 await page.goto(origin);await page.waitForFunction(()=>typeof api==='function'&&document.querySelector('.hero'));
 const go=async path=>{await page.evaluate(async path=>{history.replaceState(null,'','#'+path);await render();window.scrollTo(0,0);},path);assert.equal(await page.locator('#main [data-error-code]').count(),0,path);};
 const output=process.env.FF_UI_SCREENSHOTS;if(output)mkdirSync(output,{recursive:true});let layouts=0;
 async function layout(path,width){
  await page.setViewportSize({width,height:900});await go(path);
  assert.equal(await page.locator('[data-demo-banner]').isVisible(),false);
  const problems=await page.evaluate(()=>{
   const issues=[];if(document.documentElement.scrollWidth>innerWidth+1)issues.push('Horizontal overflow');
   const controls=[...document.querySelectorAll('main button,main .button,.header-actions a,.header-actions button')].filter(el=>el.checkVisibility({visibilityProperty:true}));
   for(const el of controls){const r=el.getBoundingClientRect();if(r.left<-.5||r.right>innerWidth+.5)issues.push('Outside viewport: '+el.textContent.trim());if(el.scrollWidth>el.clientWidth+2)issues.push('Clipped: '+el.textContent.trim());if(r.height<43)issues.push('Short target: '+el.textContent.trim());}
   for(let i=0;i<controls.length;i++)for(let j=i+1;j<controls.length;j++){const a=controls[i].getBoundingClientRect(),b=controls[j].getBoundingClientRect();if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>2&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2)issues.push('Overlap: '+controls[i].textContent.trim()+' / '+controls[j].textContent.trim());}
   return issues;
  });if(problems.length&&output)await page.screenshot({path:join(output,'public-failure-'+width+'.png'),fullPage:true});assert.deepEqual(problems,[],`${width}px ${path}`);layouts++;
 }
 const focus=process.env.FF_PUBLIC_QA_FOCUS==='1';
 for(const width of focus?[320,390]:[320,390,768,1280])for(const path of focus?['/','/login','/register','/app']:['/','/work','/about','/chef','/enquire','/login','/recover','/register','/app','/contact','/faq','/creations'])await layout(path,width);
 await page.setViewportSize({width:320,height:800});await go('/login');await page.getByRole('button',{name:'Menu',exact:true}).click();assert.equal(await page.locator('[data-nav-toggle]').getAttribute('aria-expanded'),'true');await page.keyboard.press('Escape');assert.equal(await page.locator('[data-nav-toggle]').getAttribute('aria-expanded'),'false');assert.equal(await page.locator('[data-nav-toggle]').evaluate(el=>el===document.activeElement),true);
 await page.locator('[name=email]').fill('review@example.test');await page.locator('[name=password]').fill('An incorrect fictional password');await page.getByRole('button',{name:'Show password',exact:true}).click();assert.equal(await page.locator('[name=password]').getAttribute('type'),'text');await page.getByRole('button',{name:'Hide password',exact:true}).click();assert.equal(await page.locator('[name=password]').getAttribute('type'),'password');await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.waitForFunction(()=>!!document.querySelector('form[data-form=login] .error')?.textContent);assert.equal(await page.locator('form[data-form=login] .error').evaluate(el=>el===document.activeElement),true);assert.equal(await page.locator('[name=email]').inputValue(),'review@example.test');
 await page.getByText('Having trouble signing in?',{exact:true}).click();const help=await page.locator('.signin-help').innerText();assert.match(help,/saved recovery code/);assert.doesNotMatch(help,/Termux|on port|another port/);await page.getByRole('button',{name:'Check connection',exact:true}).click();await page.waitForFunction(()=>document.querySelector('[data-connection-status]')?.textContent.startsWith('Connected'));assert.doesNotMatch(await page.locator('[data-connection-status]').innerText(),/Termux|on port/);
 await go('/register?next=%2Fchef');assert.equal(await page.locator('form[data-form=register]').count(),0);assert.equal(await page.locator('form[data-form=login]').count(),1);assert.equal(await page.locator('a[href^="#/register"]').count(),0);assert.equal(await page.evaluate(()=>location.hash),'#/login?next=%2Fchef');
 onboardingOpen=true;for(const width of [320,390,768,1280])await layout('/register',width);assert.equal(await page.locator('form[data-form=register]').count(),1);assert.doesNotMatch(await page.locator('#main').innerText(),/test account|fictional details/);
 await go('/app');assert.doesNotMatch(await page.locator('#main').innerText(),/cloud-test|Termux|Cloudflare|Google Play release preparation/);assert.match(await page.locator('#main').innerText(),/your saved plans and records/i);
 kind='demo';await go('/login');assert.equal(await page.locator('[data-demo-banner]').isVisible(),true);assert.match(await page.locator('[data-demo-banner]').innerText(),/FICTIONAL DEMO/);
 kind='cloud';await go('/login?google_error=registration_closed');assert.match(await page.locator('[role=status]').filter({hasText:'Registration is currently closed'}).innerText(),/Registration is currently closed/);
 await page.locator('[name=email]').fill('review@example.test');await page.locator('[name=password]').fill(password);await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.waitForURL('**/#/portal');await page.waitForFunction(()=>!!document.querySelector('.client-workspace-nav'));assert.equal(await page.locator('[data-demo-banner]').isVisible(),false);
 await go('/');await page.setViewportSize({width:390,height:844});await page.locator('.chef-strip').scrollIntoViewIfNeeded();await page.waitForFunction(()=>{const img=document.querySelector('.chef-strip img');return img?.complete&&img.naturalWidth>0;});
 if(output){await page.screenshot({path:join(output,'public-chef-390.png')});await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:join(output,focus?'public-home-fold-390.png':'public-home-390.png'),fullPage:!focus});await go('/login');await page.screenshot({path:join(output,'public-signin-390.png'),fullPage:true});}
 // Published categories can change independently of the remembered Home filter.
 app.db.prepare("UPDATE services SET published=0 WHERE kind NOT IN ('eat','chef')").run();
 await page.goto(origin);await page.waitForSelector('#featured-services .service-row');
 assert.equal(await page.locator('[data-filter]').count(),0,'A single published kind needs no picker');
 assert.equal(await page.locator('#featured-services a[href*="enquire?service="]').count(),1);
 app.db.prepare("UPDATE services SET published=0 WHERE kind='eat'").run();
 await page.reload();await page.waitForSelector('#featured-services .notice');
 assert.equal(await page.locator('#featured-services .notice a').getAttribute('href'),'#/contact');
 await go('/work');assert.equal(await page.locator('.service-grid .notice a').count(),1);
 assert.deepEqual(errors,[]);console.log(`PASS: ${layouts} public responsive layouts; no live banner or initial flash; local demo distinction; cloud registration gate; cloud sign-in and recovery help; password visibility; focused errors; keyboard menu; existing account sign-in.`);
}finally{await browser?.close();await new Promise(r=>app.server.close(r));app.db.close();rmSync(dir,{recursive:true,force:true});}
