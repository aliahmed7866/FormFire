// Exercise the real visual form and tab-draft lifecycle without sending client data.
import assert from 'node:assert/strict';
import {runInContext} from 'node:vm';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {checkinGuide} from '../src/checkin-guide.ts';
const {JSDOM}=await import(process.env.FF_JSDOM_MODULE?pathToFileURL(resolve(process.env.FF_JSDOM_MODULE)).href:'jsdom');
const week='2026-11-30',previous='2026-11-23';
const profile={timezone:'Europe/London',fitness_goal:'strength'};
let dom,w,guide=checkinGuide(profile),submissions=0;
const sources=['checkin-journey.js','coaching-drafts.js'].map(file=>readFileSync(new URL('../public/'+file,import.meta.url),'utf8'));
const esc=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
async function open(saved=[],owner='sam',selected=week){
 dom?.window.close();dom=new JSDOM('<main></main>',{url:'https://example.test/#/portal/checkins?week='+selected,runScripts:'outside-only',pretendToBeVisual:true});w=dom.window;
 w.HTMLElement.prototype.scrollIntoView=function(){};w.confirm=()=>true;
 Object.assign(w,{session:{user:{id:owner,role:'client',profile}},esc,UI_ARROW:'→',query:()=>new URLSearchParams(w.location.hash.split('?')[1]),checkinMonday:()=>week,validCalendarDate:value=>/^\d{4}-\d{2}-\d{2}$/.test(value)&&new Date(value).toISOString().slice(0,10)===value,dateShift:(value,n)=>{const d=new Date(value+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);},clientWeekDate:value=>esc(value),clientCheckinHistory:()=>'',field:(name,label,value,type,attributes='')=>`<label>${esc(label)}<input name="${esc(name)}" value="${esc(value)}" type="${esc(type)}" ${attributes}></label>`,area:(name,label,value)=>`<label>${esc(label)}<textarea name="${esc(name)}">${esc(value)}</textarea></label>`,link:(href,label)=>`<a href="#${esc(href)}">${esc(label)}</a>`,empty:(title,text)=>`<p>${esc(title)} ${esc(text)}</p>`,api:async path=>path==='/checkins/guide'?structuredClone(guide):{channels:[]}});
 for(const [key,value] of saved)w.sessionStorage.setItem(key,value);
 for(const source of sources)runInContext(source,dom.getInternalVMContext());
 const data={user:w.session.user,requests:[{kind:'coaching',active:1,status:'approved'}],checkins:[]};
 w.document.querySelector('main').innerHTML=await w.clientVisualCheckinsPage(data);w.initCheckinJourney();w.initCoachingDrafts();
 w.document.addEventListener('submit',event=>{if(!event.defaultPrevented){event.preventDefault();submissions++;}});
 return w.document.querySelector('[data-checkin-journey]');
}
const saved=()=>Object.entries(w.sessionStorage);
const step=f=>Number(f.querySelector('[data-checkin-step]:not([hidden])').dataset.checkinStep);
const choose=(f,id,value)=>{const input=f.querySelector(`[data-checkin-question="${id}"] input[value="${value}"]`);assert.ok(input,id+' choice exists');input.click();};
const change=(f,name,value)=>{const input=f.elements.namedItem(name);input.value=value;input.dispatchEvent(new w.Event('input',{bubbles:true}));input.dispatchEvent(new w.Event('change',{bubbles:true}));};
const resume=f=>f.querySelector('[data-checkin-resume]');
try{
 let f=await open();assert.equal(step(f),0);assert.equal(resume(f).hidden,true);assert.equal(saved().length,0,'Opening a blank check-in does not create a draft');
 choose(f,'energy','4');f=await open(saved());assert.equal(step(f),1,'Energy-only draft resumes at Notice');assert.match(resume(f).textContent,/Continue with Notice/);assert.equal(f.querySelector('[data-checkin-step-link="0"]').disabled,false);assert.equal(f.querySelector('[data-checkin-step-link="2"]').disabled,true);assert.equal(f.querySelector('[type=submit]').hidden,true);
 choose(f,'goal_reflection','mixed');assert.equal(resume(f).hidden,true,'A user interaction dismisses the one-time resume explanation');f=await open(saved());assert.equal(step(f),2,'Second choice resumes at Next step');
 choose(f,'next_step','recovery');f=await open(saved());assert.equal(step(f),3);assert.equal(f.querySelector('.checkin-review').open,false,'Support is still unanswered');
 f.requestSubmit();assert.equal(submissions,0,'Missing Support cannot send even on the final step');assert.match(f.querySelector('.error').textContent,/Choose what fits/);assert.equal(w.document.activeElement.name,'checkin_support','Validation returns focus to the missing choice');
 choose(f,'support','simplify');change(f,'notes','Keep this private note.');f=await open(saved());assert.equal(step(f),3);assert.equal(f.querySelector('.checkin-review').open,true,'A complete draft opens its review without sending');assert.match(resume(f).textContent,/Review them below/);assert.equal(f.elements.notes.value,'Keep this private note.');assert.equal(f.elements.notes.closest('[data-checkin-step]').hidden,false);assert.equal(f.querySelectorAll('[data-checkin-step-link]:disabled').length,0,'All previous steps remain reviewable');assert.equal(submissions,0,'Restoring complete choices never submits');
 const full=saved();
 // A partially changed draft after an uncertain send must still disclose uncertainty.
 const uncertain=full.map(([key,value])=>{const draft=JSON.parse(value);draft.unconfirmed=true;const reflection=JSON.parse(draft.values.reflection);delete reflection.answers.next_step;draft.values.reflection=JSON.stringify(reflection);return [key,JSON.stringify(draft)];});
 f=await open(uncertain);assert.equal(step(f),2);assert.match(resume(f).textContent,/previous send wasn’t confirmed/);
 f=await open(full);change(f,'week',previous);assert.equal(step(f),0);assert.equal(resume(f).hidden,true);assert.equal(f.querySelectorAll('input[type=radio]:checked').length,0);assert.equal(f.elements.notes.value,'');assert.equal(f.querySelector('[data-checkin-step-link="3"]').disabled,true,'A blank week cannot jump to the prior week’s step');
 change(f,'week',week);assert.equal(step(f),3,'Returning to a completed draft resumes its review');assert.equal(f.querySelector('.checkin-review').open,true);assert.equal(f.elements.notes.value,'Keep this private note.');
 f.querySelector('[data-checkin-step-link="0"]').click();const focus=f.querySelector('[data-checkin-goal]');focus.value='endurance';focus.dispatchEvent(new w.Event('change',{bubbles:true}));assert.equal(step(f),0);f=await open(saved());assert.equal(step(f),1,'Changing focus requires a new goal reflection');assert.equal(JSON.parse(f.elements.reflection.value).answers.goal_reflection,undefined);assert.equal(JSON.parse(f.elements.reflection.value).answers.next_step,undefined);assert.equal(f.elements.energy.value,'4');
 f=await open(full);f.querySelector('[data-coaching-draft-discard]').click();assert.equal(step(f),0);assert.equal(resume(f).hidden,true);assert.equal(f.querySelector('.checkin-review').open,false);assert.equal(f.querySelectorAll('input[type=radio]:checked').length,0);assert.equal(saved().length,0);assert.equal(w.document.activeElement.name,'energy','Discard returns focus to a visible unanswered choice');
 // Guide changes are checked against current options instead of trusting saved progress.
 guide=checkinGuide(profile);guide.goal_questions.strength.find(q=>q.id==='energy').options=guide.goal_questions.strength.find(q=>q.id==='energy').options.filter(choice=>choice.id!=='4');
 f=await open(full);assert.equal(step(f),0,'An unavailable saved choice returns to the unanswered step');assert.equal(f.elements.energy.value,'');assert.equal(f.querySelector('.checkin-review').open,false);
 guide=checkinGuide(profile);f=await open(full,'jo');assert.equal(step(f),0);assert.equal(saved().length,0,'Another account clears previous tab drafts');assert.equal(f.elements.notes.value,'');assert.equal(resume(f).hidden,true);
 f=await open(full);f.requestSubmit();assert.equal(submissions,1,'Sending still requires the explicit final action');
 console.log('CHECK-IN RESUME: four progress states, full review, explicit send, unconfirmed warning, week/account isolation, goal changes, current-guide validation and discard passed');
}finally{dom?.window.close();}
