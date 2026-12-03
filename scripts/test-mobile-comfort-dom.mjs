// Real HTTP/SQLite checks for phone-friendly food actions and contextual plan reading.
// Optional: FF_JSDOM_MODULE uses an external jsdom; FF_DOM_VISUAL_DIR exports fictional fixtures.
import assert from 'node:assert/strict';
import {runInContext} from 'node:vm';
import {readFileSync,mkdtempSync,rmSync,mkdirSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {randomUUID} from 'node:crypto';
import {createApp} from '../src/server.ts';
import {setupAdminTest} from '../src/admin-test.ts';
import {passwordHash,totp} from '../src/auth.ts';

const {JSDOM}=await import(process.env.FF_JSDOM_MODULE?pathToFileURL(resolve(process.env.FF_JSDOM_MODULE)).href:'jsdom');
const dir=mkdtempSync(join(tmpdir(),'ff-mobile-comfort-')),port=Number(process.env.FF_MOBILE_COMFORT_TEST_PORT||8126),origin=`http://127.0.0.1:${port}`;
const app=createApp({dataDir:dir,origin,requireVerification:true}),admin=setupAdminTest(app.db);
const user=app.db.prepare("SELECT * FROM users WHERE email='example-sam@form-fire.example'").get(),password='Mobile comfort fixture password';
app.db.prepare('UPDATE users SET password=? WHERE id=?').run(passwordHash(password),user.id);
const assignment=app.db.prepare('SELECT * FROM assignments WHERE user_id=? AND kind=?').get(user.id,'training'),plan=JSON.parse(assignment.snapshot);
plan.workouts=[{...plan.workouts[0],day:'Monday',name:'Fictional first session'},{...plan.workouts[0],day:'Tuesday',name:'Fictional Tuesday session'}];
app.db.prepare('UPDATE assignments SET snapshot=? WHERE id=?').run(JSON.stringify(plan),assignment.id);
await new Promise(resolve=>app.server.listen(port,'127.0.0.1',resolve));
const dom=new JSDOM(readFileSync(new URL('../public/index.html',import.meta.url),'utf8'),{url:origin,runScripts:'outside-only',pretendToBeVisual:true});
const w=dom.window,evaluate=code=>runInContext(code,dom.getInternalVMContext());let cookie='',writes=0;const scrolled=[];
// jsdom does not yet reflect the browser's inert boolean property.
if(!('inert' in w.HTMLElement.prototype))Object.defineProperty(w.HTMLElement.prototype,'inert',{get(){return this.hasAttribute('inert');},set(value){this.toggleAttribute('inert',Boolean(value));}});
w.AbortController=AbortController;w.structuredClone=structuredClone;w.crypto.randomUUID=randomUUID;w.confirm=()=>true;
w.matchMedia=()=>({matches:true,addEventListener(){},removeEventListener(){}});w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=function(){scrolled.push(this);};
w.fetch=async(path,options={})=>{if(options.method&&options.method!=='GET')writes++;const headers={...options.headers,Cookie:cookie};if(options.method&&options.method!=='GET')headers.Origin=origin;const response=await fetch(origin+path,{...options,headers});if(response.headers.get('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0];return response;};
const q=selector=>w.document.querySelector(selector),all=selector=>[...w.document.querySelectorAll(selector)];
const go=async path=>{w.history.replaceState(null,'','#'+path);await evaluate('render()');assert.equal(q('#main [data-error-code]'),null,'Route should render: '+path);};
const before=(a,b)=>Boolean(a.compareDocumentPosition(b)&w.Node.DOCUMENT_POSITION_FOLLOWING);
const snapshot=name=>{
 if(!process.env.FF_DOM_VISUAL_DIR)return;mkdirSync(process.env.FF_DOM_VISUAL_DIR,{recursive:true});const doc=w.document.cloneNode(true);const toast=doc.querySelector('#toast');if(toast){toast.textContent='';toast.className='';}
 for(const el of doc.querySelectorAll('script'))el.remove();
 for(const el of doc.querySelectorAll('link[rel="stylesheet"]')){const style=doc.createElement('style');style.textContent=readFileSync(new URL('../public'+el.getAttribute('href'),import.meta.url),'utf8');el.replaceWith(style);}
 if(!w.document.querySelector('link[href="/mobile-food.css"]')){const style=doc.createElement('style');style.textContent=readFileSync(new URL('../public/mobile-food.css',import.meta.url),'utf8');doc.head.append(style);}
 for(const el of doc.querySelectorAll('img[src^="/"]')){const path=el.getAttribute('src'),type=path.endsWith('.svg')?'image/svg+xml':path.endsWith('.png')?'image/png':path.endsWith('.webp')?'image/webp':'image/jpeg';el.setAttribute('src','data:'+type+';base64,'+readFileSync(new URL('../public'+path,import.meta.url)).toString('base64'));}
 for(const [i,el]of [...doc.querySelectorAll('select')].entries()){const value=w.document.querySelectorAll('select')[i].value;for(const option of el.options)option.toggleAttribute('selected',option.value===value);}
 for(const [i,el]of [...doc.querySelectorAll('input')].entries()){const source=w.document.querySelectorAll('input')[i];el.setAttribute('value',source.value);el.toggleAttribute('checked',source.checked);}
 for(const [i,el]of [...doc.querySelectorAll('textarea')].entries())el.textContent=w.document.querySelectorAll('textarea')[i].value;
 writeFileSync(join(process.env.FF_DOM_VISUAL_DIR,name+'.html'),'<!doctype html>'+doc.documentElement.outerHTML);
};
try{
 for(const el of all('script[src]'))evaluate(readFileSync(new URL('../public/'+el.getAttribute('src').slice(1),import.meta.url),'utf8').replace(/\nrender\(\);\s*$/,'\n'));
 await evaluate(`api('/auth/login','POST',{email:${JSON.stringify(user.email)},password:${JSON.stringify(password)}})`);
 await go('/portal/nutrition?day=2026-12-01');let baseline=writes;
 assert.ok(before(q('.food-diary-actions'),q('.nutrition-totals')),'Primary food actions precede totals');
 assert.equal(q('.nutrition-date-picker').open,false,'Ordinary day browsing does not require a date form');
 assert.equal(q('.nutrition-day-title time').dateTime,'2026-12-01');
 const dayLinks=all('.nutrition-day-links a');assert.equal(dayLinks[0].hash,'#/portal/nutrition?day=2026-11-30');assert.equal(dayLinks[1].hash,'#/portal/nutrition?day=2026-12-02');
 assert.match(dayLinks[0].getAttribute('aria-label'),/Previous day, Mon, 30 Nov 2026/);
 for(const a of all('.food-diary-actions a'))assert.equal(new URLSearchParams(a.hash.split('?')[1]).get('day'),'2026-12-01');
 assert.equal(q('form[data-form="nutrition-date"]').elements.day.value,'2026-12-01');
 assert.match(q('.food-diary-summary').textContent,/Not logged/);assert.match(q('.food-diary-summary').textContent,/logged food only/);snapshot('mobile-diary');
 await go(dayLinks[0].hash.slice(1));assert.equal(q('.nutrition-day-title time').dateTime,'2026-11-30');assert.equal(writes,baseline,'Changing the viewed date never logs food');
 console.log('MOBILE DIARY: ACTION PRIORITY, DAY CONTEXT, MONTH BOUNDARY, HONEST EMPTY TOTALS AND READ-ONLY NAVIGATION PASSED');

 const available=await evaluate("api('/nutrition/recipes?limit=24')"),recipe=available.recipes.find(r=>r.nutrition);assert.ok(recipe,'Fixture needs a measured recipe');
 const catalogue=new URLSearchParams({q:'oats',sort:'fastest',day:'2026-12-01'}).toString();
 await go('/portal/recipe?'+new URLSearchParams({id:recipe.id,day:'2026-12-01',catalogue}));baseline=writes;
 assert.ok(before(q('.recipe-quick-actions'),q('.recipe-view')),'Recipe actions precede the full method');
 const kitchen=q('.recipe-quick-actions a'),kitchenParams=new URLSearchParams(kitchen.hash.split('?')[1]);assert.equal(kitchenParams.get('day'),'2026-12-01');assert.equal(kitchenParams.get('catalogue'),catalogue);
 const log=q('form[data-form="nutrition-log"]'),planner=q('form[data-form="rhythm-plan"]');assert.ok(planner);log.elements.quantity.value='1.5';
 const hash=w.location.hash;q('[data-food-jump="recipe-planning"]').click();assert.equal(q('#recipe-planning details').open,true);assert.equal(w.document.activeElement,q('#recipe-planning h3'));assert.equal(scrolled.at(-1),q('#recipe-planning'));
 q('[data-food-jump="recipe-log"]').click();assert.equal(w.document.activeElement,q('#recipe-log h3'));assert.equal(scrolled.at(-1),q('#recipe-log'));assert.equal(log.elements.quantity.value,'1.5');assert.equal(log.elements.quantity.inputMode,'decimal');assert.equal(log.elements.day.value,'2026-12-01');assert.equal(w.location.hash,hash);assert.equal(writes,baseline,'Recipe shortcuts must not submit or create records');
 assert.ok(q('.recipe-guidance'),'Recipe safety and source guidance remains present');assert.match(q('.recipe-view').textContent,/Ingredients/);assert.match(q('.recipe-view').textContent,/Preparation/);
 assert.doesNotMatch(evaluate('recipeQuickActions({id:"legacy"})'),/data-food-jump/,'No plan/log shortcut for recipes missing nutrition');snapshot('mobile-recipe');
 await go(kitchen.hash.slice(1));assert.equal(new URLSearchParams(q('.workspace-content .back').hash.split('?')[1]).get('day'),'2026-12-01');
 console.log('MOBILE RECIPE: EARLY KITCHEN ACTION, ACCESSIBLE JUMPS, OPEN PLANNER, PRESERVED DRAFTS/DATE/FILTERS AND NO IMPLICIT SAVES PASSED');

 await go('/portal/today?date=2026-12-01&zone=Europe/London');baseline=writes;
 const card=all('.daily-item').find(el=>el.textContent.includes('Fictional Tuesday session'));assert.ok(card);const fullPlan=card.querySelector('a[href*="/plan/"]');assert.equal(new URLSearchParams(fullPlan.hash.split('?')[1]).get('part'),'day:Tuesday');snapshot('mobile-today');
 await go(fullPlan.hash.slice(1));assert.equal(q('[data-plan-reader-nav] select').value,'day:Tuesday');assert.equal(all('[data-plan-day]:not([hidden])').length,1);assert.equal(q('[data-plan-day]:not([hidden])').dataset.planDay,'Tuesday');assert.equal(writes,baseline,'Opening the intended plan day cannot record a workout');
 const specialRoute=evaluate('dailyPlanRoute({assignment:{id:"fixture"},item:{day:"Recovery / easy & steady"}})');assert.equal(new URLSearchParams(specialRoute.split('?')[1]).get('part'),'day:Recovery / easy & steady');
 assert.equal(new URLSearchParams(evaluate('dailyPlanRoute({assignment:{id:"fixture"},item:{}})').split('?')[1]).get('part'),'day:Flexible day');snapshot('mobile-plan');
 await go('/portal/checkins?week=2026-11-30');snapshot('mobile-checkin');
 console.log('MOBILE PLAN: TODAY OPENS THE EXACT PUBLISHED DAY, ESCAPED LABELS, FLEXIBLE FALLBACK AND NO ACTIVITY WRITES PASSED');
 // Hold one real dashboard response while the user picks a different tab.
 async function checkNavigationRace(owner=false){
  await go('/portal');const previous=q('.workspace-content'),previousHTML=previous.innerHTML,realFetch=w.fetch;
  let unblock,reached;const gate=new Promise(resolve=>unblock=resolve),started=new Promise(resolve=>reached=resolve);let held=false;
  w.fetch=async(path,options)=>{if(!held&&path===(owner?'/api/admin/dashboard':'/api/dashboard')){held=true;reached();await gate;}return realFetch(path,options);};
  w.history.replaceState(null,'','#/portal/requests');const first=evaluate('render({navigation:true})');await started;
  assert.equal(q('.workspace-content'),previous,'Keep the existing page visible while reading');assert.equal(previous.innerHTML,previousHTML);assert.equal(previous.inert,true);assert.equal(q('#main').inert||false,false);
  const navigation=q(owner?'.owner-mobile-dock':'.client-primary-links');assert.ok(navigation);for(let node=navigation;node;node=node.parentElement)assert.equal(node.inert||false,false,'Phone tabs remain interactive');
  await new Promise(resolve=>setTimeout(resolve,550));assert.equal(q('[data-page-transition]').hidden,false);
  w.history.replaceState(null,'','#/portal/plans');await evaluate('render({navigation:true})');const latest=q('#main').innerHTML;
  assert.equal(q('[data-page-transition]').hidden,true);assert.equal(q('.workspace-content').inert||false,false);
  unblock();await first;assert.equal(q('#main').innerHTML,latest,'A late page cannot replace the chosen tab');assert.equal(q('[data-page-transition]').hidden,true);assert.equal(all('[data-navigation-pending]').length,0);
  w.fetch=realFetch;
 }
 await checkNavigationRace();console.log('CLIENT TAB LOADING: VISIBLE CONTENT, INTERACTIVE PHONE NAVIGATION AND LATEST DESTINATION PASSED');
 await evaluate(`api('/auth/login','POST',${JSON.stringify({email:admin.email,password:admin.password,otp:totp(admin.secret)})})`);
 await go('/portal');assert.equal(all('.owner-mobile-dock').length,1);evaluate('initMobileWorkspace();initMobileWorkspace()');assert.equal(all('.owner-mobile-dock').length,1,'Initialising twice must not duplicate phone navigation');
 const more=q('[data-mobile-workspace-more]'),sections=q('.owner-workspace [data-section-toggle]');more.click();assert.equal(sections.getAttribute('aria-expanded'),'true');assert.equal(more.getAttribute('aria-expanded'),'true');more.click();assert.equal(sections.getAttribute('aria-expanded'),'false');assert.equal(more.getAttribute('aria-expanded'),'false');
 for(const [path,name]of [['/portal','owner-overview'],['/portal/requests','owner-requests'],['/portal/clients','owner-clients'],['/portal/plans?view=templates','owner-plans']]){await go(path);snapshot(name);}
 await checkNavigationRace(true);console.log('OWNER TAB LOADING: VISIBLE CONTENT, INTERACTIVE PHONE NAVIGATION AND LATEST DESTINATION PASSED');
 const editorJump=q('[data-mobile-workspace-jump="#editor"]');assert.ok(editorJump,'Plans offer a shortcut beyond the library');const editor=q('#editor');editorJump.click();assert.equal(scrolled.at(-1),editor);assert.ok(editor===w.document.activeElement||editor.contains(w.document.activeElement));
 await evaluate(`api('/auth/login','POST',{email:${JSON.stringify(user.email)},password:${JSON.stringify(password)}})`);await go('/portal');assert.equal(q('.owner-mobile-dock'),null);assert.equal(w.document.body.classList.contains('has-owner-mobile-dock'),false);snapshot('today');
 console.log('MOBILE OWNER LIFECYCLE: SINGLE DOCK, MORE MENU STATE, PLAN EDITOR FOCUS AND CLIENT ACCOUNT CLEANUP PASSED');
 const realFetch=w.fetch;w.fetch=async(path,options)=>{if(path==='/api/dashboard')throw Object.assign(new Error('This page is taking too long to load.'),{code:'request_timeout'});return realFetch(path,options);};
 w.history.replaceState(null,'','#/portal');await evaluate('render({navigation:true})');assert.equal(q('[data-error-code]').dataset.errorCode,'request_timeout');assert.ok(q('[data-action="retry-page"]'));assert.equal(q('#main').inert,false);assert.equal(q('[data-page-transition]').hidden,true);assert.equal(w.document.body.classList.contains('has-client-navigation'),false);assert.equal(w.document.body.classList.contains('has-owner-mobile-dock'),false);
 w.fetch=realFetch;await go('/portal');assert.ok(q('.client-day-lead'),'A retry can return to the client home');console.log('MOBILE READ RECOVERY: TIMEOUT PAGE, EXPLICIT RETRY, RELEASED FOCUS AND CLEAN NAVIGATION PASSED');


}finally{dom.window.close();app.server.closeAllConnections?.();await new Promise(resolve=>app.server.close(resolve));app.db.close();rmSync(dir,{recursive:true,force:true});}
