// Optional integration check: real HTTP/SQLite saves with the app's current script tags.
// Provide FF_JSDOM_MODULE when jsdom is installed outside this repository.
import assert from 'node:assert/strict';
import {fillFormControl,prepareVisualCheckinDom} from './checkin-dom-helpers.mjs';
import {runInContext} from 'node:vm';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {randomUUID} from 'node:crypto';
import {createApp} from '../src/server.ts';
import {setupAdminTest,readAdminTestOTP} from '../src/admin-test.ts';
import {passwordHash} from '../src/auth.ts';

const {JSDOM}=await import(process.env.FF_JSDOM_MODULE?pathToFileURL(resolve(process.env.FF_JSDOM_MODULE)).href:'jsdom');
const dir=mkdtempSync(join(tmpdir(),'ff-experience-')),port=Number(process.env.FF_EXPERIENCE_TEST_PORT||8114),origin=`http://127.0.0.1:${port}`;
const app=createApp({dataDir:dir,origin,requireVerification:true});
const admin=setupAdminTest(app.db),password='Fictional client password for DOM testing';
const sam=app.db.prepare("SELECT * FROM users WHERE email='example-sam@form-fire.example'").get();
const jamie=app.db.prepare("SELECT * FROM users WHERE email='example-jamie@form-fire.example'").get();
app.db.prepare('UPDATE users SET password=?,profile=? WHERE id=?').run(passwordHash(password),JSON.stringify({timezone:'Europe/London',fitness_goal:'strength'}),sam.id);
app.db.prepare("UPDATE requests SET status='approved',active=1,package=? WHERE user_id=?").run(JSON.stringify({description:'Fictional fixture agreement'}),jamie.id);
// Five scheduled items exercise the first-three view and both disclosed groups.
for(const kind of ['training','meal']){
 const assignment=app.db.prepare('SELECT * FROM assignments WHERE user_id=? AND kind=?').get(sam.id,kind),snapshot=JSON.parse(assignment.snapshot);
 if(kind==='training')snapshot.workouts=Array.from({length:2},(_,i)=>({...snapshot.workouts[0],day:'Every day',name:'Fictional workout '+(i+1)}));
 else snapshot.meals=Array.from({length:3},(_,i)=>({...snapshot.meals[0],day:'Every day',slot:'Fictional meal '+(i+1)}));
 app.db.prepare('UPDATE assignments SET snapshot=? WHERE id=?').run(JSON.stringify(snapshot),assignment.id);
}
await new Promise(resolve=>app.server.listen(port,'127.0.0.1',resolve));
const dom=new JSDOM(readFileSync(new URL('../public/index.html',import.meta.url),'utf8'),{url:origin,runScripts:'outside-only',pretendToBeVisual:true});
const w=dom.window,evaluate=code=>runInContext(code,dom.getInternalVMContext());let cookie='';
// jsdom supplies the dialog element but does not implement its modal lifecycle.
if(!w.HTMLDialogElement.prototype.showModal)w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
if(!w.HTMLDialogElement.prototype.close)w.HTMLDialogElement.prototype.close=function(){if(this.open){this.open=false;this.dispatchEvent(new w.Event('close'));}};
w.AbortController=AbortController;w.structuredClone=structuredClone;w.crypto.randomUUID=randomUUID;w.confirm=()=>true;
w.matchMedia=()=>({matches:true,addEventListener(){},removeEventListener(){}});w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=function(){};
Object.defineProperty(w,'innerWidth',{value:390,writable:true});
w.fetch=async(path,options={})=>{
 const headers={...options.headers,Cookie:cookie};if(options.method&&options.method!=='GET')headers.Origin=origin;
 const response=await fetch(origin+path,{...options,headers});
 if(response.headers.get('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0];
 return response;
};
const query=selector=>w.document.querySelector(selector),all=selector=>[...w.document.querySelectorAll(selector)];
const go=async path=>{w.history.replaceState(null,'','#'+path);await evaluate('render()');assert.equal(query('#main [data-error-code]'),null,'Route must render without an application error: '+path);};
const fill=fillFormControl;
const until=async predicate=>{const end=Date.now()+5000;while(!predicate()){if(Date.now()>end)throw Error('Expected saved UI state did not appear');await new Promise(resolve=>setTimeout(resolve,10));}};
const submit=f=>new Promise((resolve,reject)=>{
 const timeout=setTimeout(()=>{w.document.removeEventListener('ff:form-result',listener);reject(Error('Form submission timed out'));},5000);
 const listener=e=>{if(e.detail.form===f){clearTimeout(timeout);w.document.removeEventListener('ff:form-result',listener);resolve(e.detail);}};
 w.document.addEventListener('ff:form-result',listener);f.requestSubmit();
});
const signIn=async(email,pw,otp)=>{
 if(await evaluate('Boolean(session.user)')){await evaluate("api('/auth/logout','POST',{})");await evaluate('session={}');}
 await go('/login');let f=query('form[data-form="login"]');fill(f,'email',email);fill(f,'password',pw);
 let response=await submit(f);
 if(otp){assert.equal(response.ok,false);assert.equal(response.code,'authenticator_required');fill(f,'otp',otp());response=await submit(f);}
 assert.equal(response.ok,true,'Fixture account must sign in through normal controls');
 await until(()=>query('.workspace-content'));
};
const closedDisclosure=el=>{for(let p=el.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS'&&!p.open)return p;return null;};

try{
 for(const el of all('script[src]'))evaluate(readFileSync(new URL('../public/'+el.getAttribute('src').slice(1),import.meta.url),'utf8').replace(/\nrender\(\);\s*$/,'\n'));
 const week=evaluate("checkinMonday('Europe/London')"),previous=evaluate(`dateShift(${JSON.stringify(week)},-7)`);
 app.db.prepare('DELETE FROM checkins WHERE user_id=?').run(sam.id);
 app.db.prepare('INSERT INTO checkins(id,user_id,week,progress,energy,notes,feedback) VALUES(?,?,?,?,3,?,?)').run(randomUUID(),sam.id,previous,'Fictional earlier update','','A saved earlier reply.');
 await signIn(sam.email,password);

 const expected=['','today','programmes','movement','progress','nutrition','recipes','planner','rhythm','learn','shopping','feel-good','requests','plans','checkins','money','contact','profile'].map(p=>'#/portal'+(p?'/'+p:''));
 assert.deepEqual(all('.client-primary-label').map(el=>el.textContent),['Today','Train','Eat','Progress','Account']);
 assert.deepEqual([...new Set(all('.workspace-nav a').map(a=>a.getAttribute('href')))].sort(),expected.sort());
 assert.equal(query('.workspace-nav a[href^="#/admin"]'),null,'Client navigation must stay within client destinations');
 query('[data-section-toggle]').click();assert.equal(query('[data-section-toggle]').getAttribute('aria-expanded'),'true');
 for(const group of all('.client-shortcut-group')){
  const summary=group.querySelector(':scope > summary');assert.equal(group.getAttribute('aria-labelledby'),summary.id);
  if(!group.open)summary.click();assert.equal(group.open,true);
  for(const anchor of group.querySelectorAll('a')){anchor.focus();assert.equal(w.document.activeElement,anchor);assert.equal(closedDisclosure(anchor),null);}
 }
 w.document.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
 assert.equal(query('[data-section-toggle]').getAttribute('aria-expanded'),'false');assert.equal(w.document.activeElement,query('[data-section-toggle]'));
 for(const path of expected){await go(path.slice(1));assert.ok(query('.workspace-content'),'Every retained destination must render');}
 console.log('NAVIGATION: FIVE PRIMARY LINKS, EVERY SECONDARY DESTINATION, DISCLOSURES AND ESCAPE FOCUS PASSED');
 await go('/portal/checkins');const retained=query('form[data-form="checkin"]');fill(retained,'progress','Unsent words stay while finding a task.');
 const taskSearch=query('[data-task-query]');taskSearch.focus();taskSearch.value='log food';taskSearch.dispatchEvent(new w.Event('input',{bubbles:true}));
 assert.ok(query('#workspace-task-results a[href="#/portal/nutrition"]'));
 assert.equal(query('#workspace-task-results a[href^="#/admin"]'),null);
 assert.equal(query('form[data-form="checkin"]'),retained);assert.equal(retained.elements.progress.value,'Unsent words stay while finding a task.');assert.equal(w.document.activeElement,taskSearch);
 taskSearch.value='no-such-task-zzz';taskSearch.dispatchEvent(new w.Event('input',{bubbles:true}));assert.match(query('#workspace-task-count').textContent,/No matching shortcut/);
 taskSearch.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));assert.equal(taskSearch.value,'');assert.equal(query('#workspace-task-results').hidden,true);assert.equal(query('.workspace-nav').classList.contains('task-searching'),false);
 console.log('TASK FINDER: RELEVANT ROLE-ONLY LINKS, NO PAGE REPLACEMENT, PRESERVED WORDS AND CLEAR/ESCAPE RECOVERY PASSED');


 await go('/portal/today');
 const front=()=>all('.workspace-content > .daily-grid > .daily-item'),more=query('.daily-extras:not(.daily-recorded)');
 assert.equal(front().length,3);assert.equal(more.querySelectorAll('.daily-item').length,2);assert.equal(more.open,false);
 assert.deepEqual(front().map(card=>card.querySelector('[data-daily-action]').dataset.kind),['workout','workout','meal']);
 const before=query('[data-daily-action]'),key=before.closest('[data-daily-item]').dataset.dailyItem;
 before.focus();before.click();
 await until(()=>query(`[data-daily-item="${key}"].logged`)&&w.document.activeElement.dataset.dailyAction==='toggle');
 const saved=query(`[data-daily-item="${key}"]`),undo=saved.querySelector('[data-daily-action]');
 assert.ok(saved.closest('.daily-recorded'));assert.equal(saved.closest('.daily-recorded').open,true);
 assert.equal(closedDisclosure(undo),null);assert.equal(w.document.activeElement,undo);assert.match(undo.textContent,/Undo log/);
 assert.equal(front().length,3,'Logging should reveal the next remaining item');
 const logged=app.db.prepare('SELECT * FROM plan_activity WHERE user_id=?').all(sam.id);assert.equal(logged.length,1);
 assert.equal(logged[0].activity_date,undo.dataset.date);assert.equal(logged[0].timezone,'Europe/London');
 undo.click();await until(()=>!query(`[data-daily-item="${key}"].logged`)&&w.document.activeElement!==undo&&w.document.activeElement.dataset.dailyAction==='toggle');
 const restored=query(`[data-daily-item="${key}"] [data-daily-action]`);
 assert.equal(w.document.activeElement,restored);assert.equal(closedDisclosure(restored),null);assert.equal(query('.daily-recorded'),null);
 assert.equal(app.db.prepare('SELECT COUNT(*) n FROM plan_activity WHERE user_id=?').get(sam.id).n,0);
 await go('/portal/plans');await go('/portal/today');assert.equal(front().length,3);assert.equal(query('.daily-recorded'),null);
 console.log('TODAY: THREE REMAINING CARDS, SAVED DISCLOSURE, VISIBLE KEYBOARD FOCUS, PERSISTENCE AND UNDO PASSED');

 await go('/portal/checkins');const checkin=query('form[data-form="checkin"]');assert.ok(checkin);assert.equal(checkin.elements.week.value,week);
 fill(checkin,'progress','Fictional week: two comfortable sessions.');prepareVisualCheckinDom(checkin,{energy:'4'});fill(checkin,'notes','Please simplify next week.');
 assert.equal((await submit(checkin)).ok,true);assert.equal(query('form[data-form="checkin"]'),null);assert.ok(query('.checkin-saved'));
 const current=app.db.prepare('SELECT * FROM checkins WHERE user_id=? AND week=?').get(sam.id,week);
 assert.equal(current.progress,'Fictional week: two comfortable sessions.');assert.equal(current.notes,'Please simplify next week.');
 await go('/portal');await go('/portal/checkins');assert.equal(query('form[data-form="checkin"]'),null,'Reopening a saved week must not offer a duplicate submission');
 assert.equal(app.db.prepare('SELECT COUNT(*) n FROM checkins WHERE user_id=? AND week=?').get(sam.id,week).n,1);

 await signIn(admin.email,admin.password,()=>readAdminTestOTP(app.db));
 await go('/admin/checkins');assert.equal(all('.coach-checkin-inbox li').length,1);
 await go(query('.coach-checkin-inbox li a').hash.slice(1));assert.equal(query('form[data-form="feedback"]').elements.id.value,current.id);
 await go('/admin/checkins?status=all');assert.equal(all('.coach-checkin-inbox li').length,2);
 await go('/admin/checkins?status=pending&client='+encodeURIComponent(sam.id));assert.equal(all('.coach-checkin-inbox li').length,1);await go(query('.coach-checkin-inbox li a').hash.slice(1));
 const feedback=query('form[data-form="feedback"]'),message='Let’s keep two familiar meals. <b>Plain text</b>';
 fill(feedback,'feedback',message);assert.equal((await submit(feedback)).ok,true);
 assert.equal(all('.coach-checkin-card').length,0,'Answered check-ins must leave the pending list');
 assert.equal(app.db.prepare('SELECT feedback FROM checkins WHERE id=?').get(current.id).feedback,message);
 await go('/admin/checkins?status=all&client='+encodeURIComponent(sam.id));assert.equal(all('.coach-checkin-inbox li').length,2);
 await go(query('.coach-checkin-inbox li a').hash.slice(1));assert.equal(all('.coach-checkin-card details').filter(el=>el.querySelector('form[data-form="feedback"]')).every(el=>!el.open),true,'Saved feedback editors should start collapsed');
 console.log('CHECK-INS: ONE SAVED WEEK, PENDING/ALL AND CLIENT FILTERS, FEEDBACK SAVED THROUGH NORMAL CONTROLS PASSED');

 await go('/admin/clients');
 const notes=all('form[data-form="client-notes"]').find(f=>f.elements.id.value===sam.id),card=notes.closest('[data-coach-client-card]'),notesPanel=notes.closest('details');
 notesPanel.open=true;const draft='Unsaved private note stays while filtering.';fill(notes,'admin_notes',draft);
 const search=query('[data-coach-client-search]');search.value=jamie.email;search.dispatchEvent(new w.Event('input',{bubbles:true}));
 assert.equal(card.hidden,true);assert.equal(notes.isConnected,true);assert.equal(notes.elements.admin_notes.value,draft);
 search.value='';search.dispatchEvent(new w.Event('input',{bubbles:true}));
 assert.equal(card.hidden,false);assert.equal(notes.closest('[data-coach-client-card]'),card);assert.equal(notesPanel.open,true);assert.equal(notes.elements.admin_notes.value,draft);
 assert.notEqual(app.db.prepare('SELECT admin_notes FROM users WHERE id=?').get(sam.id).admin_notes,draft,'Local search must not save a note');
 await go('/admin');const request=app.db.prepare('SELECT id FROM requests WHERE user_id=?').get(jamie.id).id;
 assert.ok(all('.owner-task-list a').some(a=>a.getAttribute('href')==='#/portal/plans?view=publish&request='+encodeURIComponent(request)),'Missing plans should link to the relevant coaching request');
 await go('/admin/plans?view=publish');const requests=[...query('form[data-form="assignment"]').elements.request_id.options];assert.ok(requests.length>=2);
 const contextual=requests[1].value;
 await go('/admin/plans?view=publish&request='+encodeURIComponent(contextual));assert.equal(query('form[data-form="assignment"]').elements.request_id.value,contextual,'Contextual publishing must select the requested client, including a nondefault option');
 await go('/admin/plans?view=publish&request='+encodeURIComponent(request));assert.equal(query('form[data-form="assignment"]').elements.request_id.value,request);
 console.log('COACH WORKSPACE: LOCAL SEARCH RETAINS UNSAVED NOTES, QUEUE LINKS AND CONTEXTUAL PUBLISH SELECTION PASSED');

 await signIn(sam.email,password);await go('/portal/profile');
 const profile=query('form[data-form="profile"]'),optional=profile.querySelector('.profile-optional');
 assert.ok(query('.profile-overview .profile-name').textContent.includes('Sam'));
 assert.equal(all('.profile-section').length,3);assert.equal(optional.open,false);
 const names=[...profile.elements].filter(el=>el.name).map(el=>el.name);assert.equal(names.length,new Set(names).size,'Regrouping must not duplicate submitted fields');
 fill(profile,'height_cm','25');profile.requestSubmit();assert.equal(optional.open,true,'Native validation reveals an invalid field inside a closed optional section');
 fill(profile,'height_cm','175');fill(profile,'units','imperial');fill(profile,'avatar','leaf');fill(profile,'equipment','Fictional dumbbells');fill(profile,'target_weight_kg','75');optional.open=false;
 assert.equal((await submit(profile)).ok,true);await go('/portal/profile');
 const savedProfile=JSON.parse(app.db.prepare('SELECT profile FROM users WHERE id=?').get(sam.id).profile);
 assert.equal(savedProfile.height_cm,175);assert.equal(savedProfile.target_weight_kg,75);assert.equal(savedProfile.units,'imperial');assert.equal(savedProfile.equipment,'Fictional dumbbells');
 assert.equal(query('form[data-form="profile"]').elements.avatar.value,'leaf');
 const statuses=w.document.createElement('div');statuses.innerHTML=evaluate('pill("approved")+pill("active")+pill("<img src=x onerror=1>")');
 assert.ok(statuses.querySelector('.status-info').textContent.includes('approved'));assert.ok(statuses.querySelector('.status-positive').textContent.includes('active'));assert.equal(statuses.querySelector('img'),null);
 console.log('PROFILE: GROUPED FIELDS, INVALID DISCLOSURE RECOVERY, EXPLICIT SAVE AND CANONICAL UNITS PASSED');
 await go('/portal/checkins');
 assert.equal(query('form[data-form="checkin"]'),null);assert.ok(all('.checkin-history .reply').some(el=>el.textContent.includes(message)));
 assert.equal(query('.checkin-history .reply b'),null,'Feedback markup must remain plain text');
 console.log('CLIENT FEEDBACK: SAVED RESPONSE REOPENED BESIDE THE WEEKLY UPDATE WITHOUT A DUPLICATE FORM PASSED');
 await signIn(admin.email,admin.password,()=>readAdminTestOTP(app.db));
 // Exercise the compact owner shell and creations through the real API/SQLite store.
 for(const path of ['/portal/creations','/portal/website','/portal/site-mode','/portal/operations','/portal/setup']){
  await go(path);assert.ok(query('.owner-workspace'));assert.ok(w.document.body.classList.contains('has-owner-navigation'));
  assert.equal(query('.studio-paths'),null,'The workspace must not repeat a second publishing menu');
  assert.equal(query('#account-link').textContent,'View website');assert.equal(query('#account-link').hash,'#/');
  assert.equal(all('.owner-utilities [data-action=logout]').length,1);
  const sectionToggle=query('[data-section-toggle]');sectionToggle.click();assert.equal(sectionToggle.getAttribute('aria-expanded'),'true');
  assert.ok(query('#workspace-links a[href="#/portal/creations"]'));assert.ok(query('#workspace-links a[href="#/portal/website"]'));
  sectionToggle.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
  assert.equal(sectionToggle.getAttribute('aria-expanded'),'false');assert.equal(w.document.activeElement,sectionToggle);
 }
 await go('/portal/creations');assert.equal(all('.workspace-content a[href="#/portal/creations?edit=new"]').length,1,'A single clear add action');
 const photoResponse=await w.fetch('/api/admin/media',{method:'POST',headers:{'Content-Type':'image/jpeg','X-CSRF-Token':evaluate('session.csrf')},body:readFileSync(new URL('../tests/fixtures/portfolio-test.jpg',import.meta.url))});
 assert.equal(photoResponse.status,201);const photo=await photoResponse.json();
 await go('/portal/creations?edit=new');const creationForm=()=>query('[data-studio-form=creation]');
 for(const [key,value]of Object.entries({media_id:photo.id,title:'Fictional mobile creation',alt:'A green test rectangle',summary:'A fixture for the mobile owner workflow.'}))fill(creationForm(),key,value);
 creationForm().requestSubmit(creationForm().querySelector('[value=save]'));
 await until(()=>creationForm()?.elements.id.value&&creationForm()?.elements.version.value==='1');
 const creationId=creationForm().elements.id.value;
 assert.equal((await(await fetch(origin+'/api/portfolio')).json()).entries.length,0);
 assert.equal((await fetch(origin+'/api/portfolio/media/'+photo.id)).status,404);
 creationForm().elements.rights_confirmed.checked=true;creationForm().requestSubmit(creationForm().querySelector('[value=publish]'));
 await until(()=>creationForm()?.elements.version.value==='2');
 assert.equal((await(await fetch(origin+'/api/portfolio')).json()).entries[0].id,creationId);
 assert.equal((await fetch(origin+'/api/portfolio/media/'+photo.id)).status,200);
 await go('/portal/site-mode');query('[data-mode-options=business] [name=gallery]').click();assert.equal((await submit(query('[data-form=site-mode]'))).ok,true);
 await go('/portal/creations');assert.equal(query('.studio-welcome a[href="#/creations"]'),null);assert.ok(query('.studio-welcome a[href="#/portal/site-mode"]'));assert.equal(query('.studio-entry a[href^="#/creations"]'),null);
 await go('/portal/site-mode');query('[data-mode-options=business] [name=gallery]').click();assert.equal((await submit(query('[data-form=site-mode]'))).ok,true);
 await go('/portal/creations?edit='+creationId);creationForm().requestSubmit(creationForm().querySelector('[value=unpublish]'));
 await until(()=>creationForm()?.elements.version.value==='3');
 assert.equal((await(await fetch(origin+'/api/portfolio')).json()).entries.length,0);assert.equal((await fetch(origin+'/api/portfolio/media/'+photo.id)).status,404);
 await go('/');assert.equal(w.document.body.classList.contains('has-owner-navigation'),false);assert.match(query('#account-link').textContent,/Your space/);assert.equal(query('#account-link').hash,'#/portal');
 console.log('OWNER MOBILE: single menu, compact actions, public-header restoration, real photo storage, private draft, publication, hidden gallery and unpublish passed.');
 await go('/portal/website');
 const editor=()=>query('[data-studio-form="website"]');
 const sections=await evaluate("api('/admin/website').then(data=>data.sections)");
 const changes={...Object.fromEntries(sections.flatMap(s=>s.fields.map(({key})=>[key,'Edited '+key]))),
  folio_headline:'Test portfolio\nFrom Alex',studies_intro:'A business idea <em>from class</em>.',
  folio_about_body:'A separate portfolio biography.',guest_intro:'Tell me about your test gathering.',
  work_heading:'Test coaching page',business_contact_intro:'A test contact welcome.',
  business_quote:'A personal note from Alex.'
 };
 for(const [key,value] of Object.entries(changes))fill(editor(),key,value);
 const websiteSearch=query('[data-website-search]');websiteSearch.value='artwork';websiteSearch.dispatchEvent(new w.Event('input',{bubbles:true}));
 assert.equal(query('[data-design-panel]').hidden,false);assert.equal(query('[name=hero_first]').closest('details').hidden,true);
 query('[data-clear-website-search]').click();assert.equal(query('[name=hero_first]').closest('details').hidden,false);
 const savedFirst=editor().elements.hero_first.value;fill(editor(),'hero_first','');
 editor().elements.hero_first.dispatchEvent(new w.Event('invalid',{cancelable:true}));
 assert.equal(editor().elements.hero_first.closest('details').open,true);fill(editor(),'hero_first',savedFirst);
 editor().querySelector('[name=_design_palette][value=paprika]').click();
 editor().querySelector('[name=_design_hero_art][value=business]').click();
 editor().querySelector('[name=_design_shape][value=rounded]').click();
 const list=editor().querySelector('[data-homepage-order=business]');
 list.querySelector('[data-home-section=gallery] [data-section-move=up]').click();
 assert.deepEqual([...list.children].map(el=>el.dataset.homeSection),['services','about','gallery','steps','everyday','dining']);
 const unchanged=await evaluate('JSON.stringify({website:session.website,copy:websiteCopy,services})');
 editor().querySelector('[data-preview-layout]').click();
 assert.match(query('dialog iframe').srcdoc,/data-site-palette="paprika"/);assert.match(query('dialog iframe').srcdoc,/art-business.svg/);
 assert.equal(query('dialog iframe').getAttribute('sandbox'),'allow-same-origin');assert.ok(!query('dialog iframe').srcdoc.includes('<script'));
 query('[data-preview-size=phone]').click();assert.equal(query('dialog').dataset.previewSize,'phone');
 const mode=query('[data-preview-mode]');mode.value='portfolio';mode.dispatchEvent(new w.Event('change',{bubbles:true}));
 assert.match(query('dialog iframe').srcdoc,/Test portfolio/);
 assert.equal(await evaluate('JSON.stringify({website:session.website,copy:websiteCopy,services})'),unchanged,'Preview must not change live globals');
 query('dialog [data-close-studio]').click();

 const seen=new Set();
 const checkCopy=()=>{
  const words=query('body').textContent.replace(/\s/g,'');
  for(const [key,value] of Object.entries(changes))if(words.includes(value.replace(/\s/g,'')))seen.add(key);
 };
 editor().querySelector('[data-preview-website]').click();
 assert.match(query('dialog').textContent,/A business idea <em>from class<\/em>/);
 assert.equal(query('dialog em'),null);
 for(const value of Object.values(changes))assert.ok(query('dialog').textContent.includes(value)||query('dialog').textContent.includes(value.replace('\n','')));
 query('dialog [data-close-studio]').click();assert.equal(query('dialog'),null);
 const submitWebsite=async action=>{
  const f=editor(),oldVersion=Number(f.elements.version.value);
  f.requestSubmit(f.querySelector('button[value="'+action+'"]'));
  await until(()=>Number(editor()?.elements.version.value)===oldVersion+1);
 };
 await submitWebsite('save');
 assert.equal((await (await fetch(origin+'/api/website')).json()).presentation.palette,'herb');
 assert.equal((await evaluate("api('/admin/website')")).draft.presentation.palette,'paprika');

 assert.notEqual((await (await fetch(origin+'/api/website')).json()).studies_intro,changes.studies_intro);
 await go('/portal/website');assert.equal(editor().elements.studies_intro.value,changes.studies_intro);
 await submitWebsite('publish');
 assert.equal((await (await fetch(origin+'/api/website')).json()).presentation.hero_art,'business');
 console.log('WEBSITE EDITOR: search, validation reveal, illustration selection, section ordering, private preview and publish persistence passed.');

 const history=query('[data-content-history="website"]');history.open=true;
 await until(()=>history.querySelector('[data-restore-content]'));
 fill(editor(),'studies_intro','Unsaved temporary text');
 history.querySelector('[data-restore-content]').click();
 assert.equal(editor().elements.studies_intro.value,changes.studies_intro);
 assert.equal((await (await fetch(origin+'/api/website')).json()).studies_intro,changes.studies_intro);
 await go('/work');checkCopy();assert.equal(query('main h1').textContent,changes.work_heading);
 await go('/contact');checkCopy();assert.ok(query('main').textContent.includes(changes.business_contact_intro));
 await go('/chef');checkCopy();
 await go('/');checkCopy();assert.ok(query('main').textContent.includes(changes.business_quote));
 await go('/portal/site-mode');
 const chooseMode=mode=>query('[data-form="site-mode"] input[value="'+mode+'"]').click();
 chooseMode('portfolio');
 const options=query('[data-mode-options="portfolio"]');
 assert.equal(options.disabled,false);assert.equal(options.querySelector('[name=registration]').checked,false);
 options.querySelector('[name=dining]').click();
 assert.equal((await submit(query('[data-form="site-mode"]'))).ok,true);
 await evaluate("api('/auth/logout','POST',{})");await go('/');
 checkCopy();assert.ok(query('main').textContent.includes(changes.studies_intro));
 assert.equal(query('.portfolio-subjects em'),null);
 assert.equal(query('.hero h1 .serif').textContent,'From Alex');
 await go('/about');checkCopy();assert.ok(query('main').textContent.includes(changes.folio_about_body));
 await go('/contact');checkCopy();
 await go('/');
 assert.ok(query('#main').textContent.includes(changes.folio_welcome));
 assert.equal(query('#main-menu a[href="#/work"]').hidden,true);
 assert.equal(query('#main-menu a[href="#/chef"]').hidden,false);
 await go('/register?next=%2Fchef');
 assert.equal(w.location.hash,'#/login?next=%2Fchef');assert.equal(query('a[href^="#/register"]'),null);
 await go('/chef');const guest=query('[data-form="guest-dining"]');
 checkCopy();assert.ok(query('main').textContent.includes(changes.guest_intro));
 assert.deepEqual(Object.keys(changes).filter(key=>!seen.has(key)),[],'Every section field should reach its visitor page');
 fill(guest,'name','Fictional guest');fill(guest,'email','guest@example.test');fill(guest,'guests','6');fill(guest,'occasion','Family dinner');
 assert.equal((await submit(guest)).ok,true);assert.match(query('#main').textContent,/Your enquiry is with Alex/);
 await signIn(admin.email,admin.password,()=>readAdminTestOTP(app.db));await go('/portal/requests');
 assert.match(query('.workspace-content').textContent,/Family dinner/);
 await go('/portal/site-mode');chooseMode('business');query('[data-mode-options=business] [name=dining]').click();
 assert.equal((await submit(query('[data-form="site-mode"]'))).ok,true);await go('/chef');
 assert.equal(w.location.hash,'#/');assert.equal(query('#main-menu a[href="#/chef"]').hidden,true);
 await go('/portal/site-mode');chooseMode('portfolio');
 assert.equal(query('[data-mode-options=portfolio] [name=dining]').checked,true);
 console.log('Portfolio and Business switches, remembered options, public routes, guest dining inbox and sign-in passed.');
 await evaluate("api('/auth/logout','POST',{})");
 w.history.replaceState(null,'','/about');await evaluate('render()');
 assert.equal(evaluate('route()'),'/about');
 assert.match(query('main h1').textContent,/Your coach/);
 assert.equal(query('link[rel=canonical]').href,origin+'/about');
 assert.equal(query('meta[name=robots]').content,'index,follow');
 const initialPage=await (await fetch(origin+'/about')).text();
 assert.match(initialPage,/data-public-render="true"/);assert.doesNotMatch(initialPage,/Making a little space/);
 await go('/login');assert.equal(query('meta[name=robots]').content,'noindex,follow');
 assert.equal(query('script[type="application/ld+json"]'),null);
 console.log('DIRECT PUBLIC URLS: published initial HTML, client routing, canonical metadata and private-view noindex passed.');
}finally{w.close();await new Promise(resolve=>app.server.close(resolve));app.db.close();rmSync(dir,{recursive:true,force:true});}
