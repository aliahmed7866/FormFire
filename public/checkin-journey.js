/* A short reflection, not a health score. Choices are sent only on the final action. */
const checkinJourneyStates = new WeakMap();
function checkinIcon(kind='spark',size=32) {
 const paths={
  energy:'<path d="m21 3-12 18h10l-3 14 12-20H18Z" fill="#e4cd78"/>',
  rest:'<path d="M28 7a13 13 0 1 0 3 21A15 15 0 0 1 28 7Z" fill="#d9e5ce"/><path d="m9 7 1-3 1 3 3 1-3 1-1 3-1-3-3-1Z"/>',
  move:'<circle cx="24" cy="7" r="3" fill="#e6b792"/><path d="m20 13-5 8 8 3 2 10m-9-13-5 11-7 1m13-17 9 5 7-2"/>',
  food:'<path d="M5 19h30c-1 12-8 15-15 15S6 31 5 19Z" fill="#edc5a0"/><path d="M10 17c-3-5 2-9 6-6 1-9 11-8 11-2 6-2 9 4 5 8M12 35h16"/>',
  strength:'<path d="m12 18 16 4M6 13l-2 12m5-15L6 28m25-13-3 16m7-13-2 10" stroke-width="4"/>',
  support:'<path d="M5 7h30v20H20l-9 8v-8H5Z" fill="#e8d2c2"/><path d="M12 14h16m-16 7h10"/>',
  plan:'<rect x="8" y="6" width="24" height="29" rx="4" fill="#e4e9d1"/><path d="M15 4h10v6H15Zm-2 15 2 2 4-4m3 3h6m-15 8 2 2 4-4m3 3h6"/>',
  spark:'<path d="m20 4 4 12 12 4-12 4-4 12-4-12-12-4 12-4Z" fill="#e4cf80"/>',
  question:'<circle cx="20" cy="20" r="15" fill="#e7e9dd"/><path d="M15 15c0-7 13-7 12 0-1 4-7 4-7 8m0 5v1"/>',
  time:'<circle cx="20" cy="20" r="15" fill="#eee0be"/><path d="M20 10v11l7 4"/>',
  confidence:'<path d="M20 5 33 10v10c0 8-7 13-13 16C14 33 7 28 7 20V10Z" fill="#dce8c9"/><path d="m13 20 5 5 10-12"/>',
  leaf:'<path d="M30 5C9 5 6 15 10 25c11 5 22-1 20-20Z" fill="#c8d8ae"/><path d="M7 35 25 13m-12 16-1-10m6 4 8-1"/>',
  pause:'<circle cx="20" cy="20" r="15" fill="#e5decb"/><path d="M16 13v14m8-14v14" stroke-width="4"/>'
 };
 return `<svg viewBox="0 0 40 40" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${paths[kind]||paths.spark}</svg>`;
}
function checkinReflectionSummary(reflection) {
 if(!reflection||reflection.version!==1||!Array.isArray(reflection.answers))return '';
 return `<div class="checkin-choice-summary"><p class="checkin-focus-label">${checkinIcon('leaf',24)} <strong>${esc(reflection.goal?.label||'My focus')}</strong></p><dl>${reflection.answers.map(answer=>`<div><dt>${esc(answer.question)}</dt><dd>${esc(answer.label)}</dd></div>`).join('')}</dl></div>`;
}
function checkinWhatsApp(contact,saved=false) {
 const channel=contact?.channels?.find(item=>item.kind==='whatsapp'&&typeof contactChannelUrl==='function'&&contactChannelUrl(item));
 if(!channel)return '';
 const greeting=saved?'Hi Alex, I have saved my weekly check-in in FORM & FIRE. Could we have a chat?':'Hi Alex, could we have a chat about my coaching in FORM & FIRE?';
 return `<aside class="checkin-chat"><div>${checkinIcon('support',30)}<strong>Prefer a conversation?</strong></div><p>${saved?'Your check-in is saved. You can talk it through with Alex.':'Your notes can start the conversation. WhatsApp is here too, if you prefer.'}</p>${contactExternalLink(contactChannelUrl(channel)+'?text='+encodeURIComponent(greeting),'Chat with Alex on WhatsApp','button secondary small')}${contact.response_note?`<p class="micro pre">${esc(contact.response_note)}</p>`:''}<p class="micro">Opens an editable greeting. Your answers aren’t included or sent automatically. WhatsApp chats stay outside this app.</p></aside>`;
}
function checkinQuestion(question,answers={}) {
 const name=question.id==='energy'?'energy':'checkin_'+question.id;
 const content=`<fieldset class="checkin-question" data-checkin-question="${esc(question.id)}" ${question.required?'data-required="true"':''}><legend>${esc(question.title)} ${question.required?'':'<span class="checkin-optional">Optional</span>'}</legend>${question.help?`<p class="micro checkin-question-help">${esc(question.help)}</p>`:''}<div class="checkin-choice-grid${question.id==='energy'?' checkin-energy-choices':''}">${question.options.map(option=>`<label class="checkin-choice"><input type="radio" name="${esc(name)}" value="${esc(option.id)}" ${answers[question.id]===option.id?'checked':''}><span class="checkin-choice-face"><span class="checkin-choice-art">${checkinIcon(option.icon)}</span><span>${esc(option.label)}</span><span class="checkin-choice-tick" aria-hidden="true">✓</span></span></label>`).join('')}</div>${question.required?'':`<button type="button" class="checkin-clear-choice" data-checkin-clear="${esc(question.id)}">Leave this one blank</button>`}</fieldset>`;
 return question.required?content:`<details class="checkin-optional-question" data-checkin-optional="${esc(question.id)}" ${answers[question.id]?'open':''}><summary>${esc(question.title)} <span class="checkin-optional">Optional</span></summary>${content}</details>`;
}
function checkinStepContent(guide,goal,step,answers={}) {
 return (guide.goal_questions[goal]||guide.questions).filter(question=>question.step===step).map(question=>checkinQuestion(question,answers)).join('');
}
function checkinNotebook(count) {
 const stamp=count>=12?'A collection of reflections':count>=6?'Making room for yourself':count>=3?'Your story is taking shape':count===1?'Your first page':'Your first pages';
 return `<div class="checkin-collection"><span class="checkin-collection-art">${checkinIcon('plan',54)}</span><div><span class="eyebrow">${esc(stamp)}</span><p><strong>${count} ${count===1?'check-in':'check-ins'} saved.</strong> Every kind of week belongs here.</p><span class="micro">No streak to protect. Come back when you’re ready.</span></div></div>`;
}
async function clientVisualCheckinsPage(d) {
 const thisWeek=checkinMonday(d.user.profile?.timezone),week=query().get('week')||thisWeek;
 if(!validCalendarDate(week)||new Date(week+'T12:00:00Z').getUTCDay()!==1)throw Error('Choose a Monday for your check-in week.');
 const saved=d.checkins.find(c=>c.week===week),active=d.requests.some(r=>r.active&&r.kind==='coaching'&&!['withdrawn','declined'].includes(r.status)),sorted=[...d.checkins].sort((a,b)=>b.week.localeCompare(a.week)),ordered=saved?[saved,...sorted.filter(c=>c!==saved)]:sorted;
 const results=await Promise.allSettled([active&&!saved?api('/checkins/guide'):Promise.resolve(null),api('/contact')]);
 const guide=results[0].status==='fulfilled'?results[0].value:null,contact=results[1].status==='fulfilled'?results[1].value:null;
 let editor;
 if(saved)editor=`<section class="card checkin-saved" role="status" tabindex="-1">${checkinIcon('spark',48)}<span class="eyebrow">A moment, made yours</span><h3>Your check-in is saved.</h3><p>Week of ${clientWeekDate(week)}. ${saved.feedback?'Alex’s response is in your saved update.':'Alex can now take a look.'}</p>${d.user.profile?.show_milestones!==false?checkinNotebook(d.checkins.length):''}<p class="micro">One check-in per week keeps your conversation together.</p></section>${checkinWhatsApp(contact,true)}`;
 else if(!active)editor=empty('Start with a conversation.','Weekly check-ins open when Alex activates your coaching service.',link('/portal/requests','View my requests','secondary'));
 else if(!guide)editor=`<div class="card"><h3>Your check-in is still here.</h3><p>We couldn’t load the questions. Your saved check-ins and any draft in this tab are kept.</p><button type="button" class="secondary" data-action="retry-page">Reload check-in questions</button></div>`;
 else {
  const goal=guide.goals.some(item=>item.id===guide.default_goal)?guide.default_goal:guide.goals[0].id,reflection={version:guide.version,goal,answers:{}};
  editor=`<section class="card checkin-editor checkin-journey"><div class="checkin-journey-intro"><div><span class="eyebrow">A little pause · week of <span data-checkin-week>${esc(week)}</span></span><h3>Your week, one small step at a time.</h3><p>Tap what fits. There are no right answers.</p></div><span>${checkinIcon('leaf',60)}</span></div><form data-form="checkin" data-checkin-journey data-checkin-guide="${esc(JSON.stringify(guide))}" novalidate><div class="error" role="alert" tabindex="-1"></div><input type="hidden" name="reflection" value="${esc(JSON.stringify(reflection))}"><nav class="checkin-wayfinder" aria-label="Check-in steps">${guide.steps.map((step,index)=>`<button type="button" data-checkin-step-link="${index}" ${index?'disabled':'aria-current="step"'}><span class="checkin-step-number">${index+1}</span><span>${esc(step.title)}</span></button>`).join('')}</nav><div class="checkin-progress"><span data-checkin-progress-copy>Step 1 of ${guide.steps.length}</span><span data-checkin-answered>0 of 4 main choices</span></div><p class="checkin-resume micro" data-checkin-resume role="status" hidden></p><label class="checkin-focus-picker">This week I’m working towards<select data-checkin-goal>${guide.goals.map(item=>`<option value="${esc(item.id)}" ${item.id===goal?'selected':''}>${esc(item.label)}</option>`).join('')}</select><span class="micro">This shapes your questions. It won’t change your saved goal or plan.</span></label>${d.user.profile?.goals?`<details class="checkin-personal-goal"><summary>Your goal, in your words</summary><p class="pre">${esc(d.user.profile.goals)}</p></details>`:''}${guide.steps.map((step,index)=>`<section class="checkin-step" data-checkin-step="${index}" data-checkin-step-id="${esc(step.id)}" ${index?'hidden':''}><h4 tabindex="-1" class="checkin-step-heading">${esc(step.title)}</h4><div data-checkin-step-questions="${esc(step.id)}">${checkinStepContent(guide,goal,step.id)}</div>${step.id==='support'?`<label class="checkin-notes-label">Anything you’d like Alex to know? <span class="checkin-optional">Optional</span><textarea name="notes" rows="4" maxlength="4000" placeholder="A win, a question, or something you’d like to make easier…"></textarea></label><details class="checkin-options"><summary>Add more detail or choose another week</summary>${field('week','Week starting (Monday)',week,'date','required max="'+esc(thisWeek)+'"')}${area('progress','Your own reflection (optional)','',false).replace('<textarea','<textarea maxlength="4000"')}${area('measurements','Measurements, only if useful to you (optional)','',false).replace('<textarea','<textarea maxlength="1000"')}</details><details class="checkin-review"><summary>Review my choices before sending</summary><div data-checkin-review></div></details>${checkinWhatsApp(contact)}<p class="micro checkin-privacy">Your choices and notes are shared privately with Alex only when you send. These questions start a conversation; they aren’t a health assessment.</p>`:''}</section>`).join('')}<p class="checkin-discomfort-note micro" data-checkin-discomfort hidden>Tell Alex what needs adapting. Seek appropriate health advice for pain or symptoms that worry you; don’t wait for a check-in reply if you need urgent help.</p><div class="checkin-step-actions"><button type="button" class="secondary" data-checkin-back hidden>Back</button><button type="button" class="lime" data-checkin-next>Next: ${esc(guide.steps[1]?.title||'Review')}</button><button type="submit" class="lime" hidden>Send my check-in ${UI_ARROW}</button></div></form></section>`;
 }
 const weekLinks=active||saved?`<nav class="actions checkin-week-links" aria-label="Check-in weeks">${link('/portal/checkins?week='+dateShift(week,-7),'Previous week','secondary small')}${week<thisWeek?link('/portal/checkins?week='+dateShift(week,7),'Next week','secondary small'):''}${week!==thisWeek?link('/portal/checkins','Back to this week','secondary small'):''}</nav>`:'';
 return `<div class="checkin-page-heading"><span class="client-action-symbol checkin-heading-art">${checkinIcon('support',38)}</span><div><h2>Your weekly catch-up.</h2><p>A few choices. A little reflection. Your next useful step.</p></div></div><div class="checkin-layout checkin-visual-layout"><section class="checkin-compose" aria-label="Your weekly check-in">${editor}${weekLinks}</section><section class="checkin-replies" aria-label="Check-in history and feedback"><h3>Your check-ins & feedback</h3>${ordered.slice(0,3).map(c=>clientCheckinHistory(c,week)).join('')||'<div class="checkin-first-page">'+checkinIcon('plan',44)+'<p>Your first page is waiting.</p><span class="micro">Your saved choices and Alex’s feedback will collect here. A tricky week is welcome too.</span></div>'}${ordered.length>3?`<details class="checkin-older"><summary>More check-ins (${ordered.length-3})</summary>${ordered.slice(3).map(c=>clientCheckinHistory(c,week)).join('')}</details>`:''}</section></div>`;
}
function checkinJourneyAnswers(f) {
 const state=checkinJourneyStates.get(f);if(!state)return {};
 const answers={};for(const question of state.guide.goal_questions[state.goal]||state.guide.questions){const checked=f.querySelector(`[data-checkin-question="${question.id}"] input:checked`);if(checked)answers[question.id]=checked.value;}return answers;
}
function checkinJourneySync(f,notify=false) {
 const state=checkinJourneyStates.get(f);if(!state)return;
 const answers=checkinJourneyAnswers(f),questions=state.guide.goal_questions[state.goal]||state.guide.questions;
 f.elements.namedItem('reflection').value=JSON.stringify({version:state.guide.version,goal:state.goal,answers});
 const required=questions.filter(q=>q.required),answered=required.filter(q=>answers[q.id]).length;
 f.querySelector('[data-checkin-answered]').textContent=answered+' of '+required.length+' main choices';
 f.querySelector('[data-checkin-review]').innerHTML=checkinReflectionSummary({version:1,goal:state.guide.goals.find(g=>g.id===state.goal),answers:questions.filter(q=>answers[q.id]).map(q=>({id:q.id,question:q.title,label:q.options.find(o=>o.id===answers[q.id])?.label||''}))});
 const discomfort=f.querySelector('[data-checkin-discomfort]');if(discomfort)discomfort.hidden=answers.barrier!=='discomfort';
 if(notify)f.elements.namedItem('reflection').dispatchEvent(new Event('input',{bubbles:true}));
}
function checkinJourneyShowStep(f,index,focus=true) {
 const state=checkinJourneyStates.get(f);if(!state)return;
 state.step=Math.max(0,Math.min(state.guide.steps.length-1,index));state.furthest=Math.max(state.furthest,state.step);
 for(const step of f.querySelectorAll('[data-checkin-step]'))step.hidden=Number(step.dataset.checkinStep)!==state.step;
 for(const button of f.querySelectorAll('[data-checkin-step-link]')){const i=Number(button.dataset.checkinStepLink);button.disabled=i>state.furthest;if(i===state.step)button.setAttribute('aria-current','step');else button.removeAttribute('aria-current');button.dataset.visited=String(i<state.step);}
 const last=state.step===state.guide.steps.length-1;
 f.querySelector('[data-checkin-back]').hidden=state.step===0;f.querySelector('[data-checkin-next]').hidden=last;f.querySelector('[type=submit]').hidden=!last;
 f.querySelector('[data-checkin-next]').textContent='Next: '+(state.guide.steps[state.step+1]?.title||'Review');
 f.querySelector('[data-checkin-progress-copy]').textContent='Step '+(state.step+1)+' of '+state.guide.steps.length;
 f.querySelector('.checkin-focus-picker').hidden=state.step!==0;
 const draft=f.querySelector('[data-coaching-draft]');if(draft)draft.hidden=!last;
 if(focus){const notice=f.querySelector('[data-checkin-resume]');if(notice)notice.hidden=true;const heading=f.querySelector(`[data-checkin-step="${state.step}"] .checkin-step-heading`);heading?.focus({preventScroll:true});heading?.scrollIntoView({block:'nearest'});}
}
function restoreCheckinJourneyDraft(f,{resume=false,unconfirmed=false}={}) {
 const state=checkinJourneyStates.get(f);if(!state)return;
 let reflection;try{reflection=JSON.parse(f.elements.namedItem('reflection').value);}catch{reflection=null;}
 const goal=state.guide.goals.some(g=>g.id===reflection?.goal)?reflection.goal:state.guide.default_goal;
 const legacyEnergy=f.elements.namedItem('energy')?.value;
 const answers=reflection?.answers&&typeof reflection.answers==='object'&&!Array.isArray(reflection.answers)?{...reflection.answers}:{};
 if(!answers.energy&&legacyEnergy)answers.energy=legacyEnergy;
 state.goal=goal;state.furthest=0;f.querySelector('[data-checkin-goal]').value=goal;
 for(const region of f.querySelectorAll('[data-checkin-step-questions]'))region.innerHTML=checkinStepContent(state.guide,goal,region.dataset.checkinStepQuestions,answers);
 checkinJourneySync(f);
 // Resume from the choices that still exist in this guide, never a stored step
 // number. Changed questions cannot make an unanswered step look complete.
 const current=checkinJourneyAnswers(f),questions=state.guide.goal_questions[goal]||state.guide.questions;
 const missing=questions.find(question=>question.required&&!current[question.id]);
 const index=resume?(missing?state.guide.steps.findIndex(step=>step.id===missing.step):state.guide.steps.length-1):0;
 checkinJourneyShowStep(f,index,false);
 const review=f.querySelector('.checkin-review');if(review)review.open=resume&&!missing;
 const notice=f.querySelector('[data-checkin-resume]');
 if(notice){notice.hidden=!resume;notice.textContent=resume?(unconfirmed?'Your previous send wasn’t confirmed. Your choices are kept here; check your saved history before sending again.':missing?'Your draft is back. Continue with '+state.guide.steps[index].title+'. Your earlier choices and notes are kept.':'Your choices are back. Review them below, then send when you’re ready.'):'';}
}
function initCheckinJourney() {
 for(const f of document.querySelectorAll('form[data-checkin-journey]')){
  if(checkinJourneyStates.has(f))continue;
  let guide;try{guide=JSON.parse(f.dataset.checkinGuide);}catch{continue;}
  checkinJourneyStates.set(f,{guide,goal:guide.default_goal,step:0,furthest:0});f.removeAttribute('data-checkin-guide');restoreCheckinJourneyDraft(f);
 }
}
function checkinJourneyValidate(f,all=false) {
 const state=checkinJourneyStates.get(f);if(!state)return true;
 const questions=state.guide.goal_questions[state.goal]||state.guide.questions,answers=checkinJourneyAnswers(f);
 const missing=questions.find(q=>q.required&&!answers[q.id]&&(all||q.step===state.guide.steps[state.step].id));
 const error=f.querySelector('.error');
 if(missing){checkinJourneyShowStep(f,state.guide.steps.findIndex(s=>s.id===missing.step));error.textContent='Choose what fits for “'+missing.title+'” before continuing.';f.querySelector(`[data-checkin-question="${missing.id}"] input`)?.focus({preventScroll:true});return false;}
 if(all){const week=f.elements.namedItem('week');if(!week?.value||!validCalendarDate(week.value)||new Date(week.value+'T12:00:00Z').getUTCDay()!==1||!week.checkValidity()){checkinJourneyShowStep(f,state.guide.steps.length-1);week.closest('details').open=true;error.textContent='Choose a Monday up to this week for your check-in.';week.focus();return false;}for(const input of f.querySelectorAll('textarea'))if(!input.checkValidity()){checkinJourneyShowStep(f,state.guide.steps.length-1);input.closest('details')?.setAttribute('open','');input.reportValidity();return false;}}
 error.textContent='';return true;
}
document.addEventListener('change',event=>{
 const f=event.target.form;if(!f?.hasAttribute('data-checkin-journey')||!checkinJourneyStates.has(f))return;
 if(f.getAttribute('aria-busy')==='true')return;
 const state=checkinJourneyStates.get(f);
 const notice=f.querySelector('[data-checkin-resume]');if(notice)notice.hidden=true;
 if(event.target.matches('[data-checkin-goal]')){
  const answers=checkinJourneyAnswers(f);delete answers.goal_reflection;delete answers.next_step;state.goal=event.target.value;
  for(const region of f.querySelectorAll('[data-checkin-step-questions]'))region.innerHTML=checkinStepContent(state.guide,state.goal,region.dataset.checkinStepQuestions,answers);
  state.furthest=0;checkinJourneyShowStep(f,0,false);checkinJourneySync(f,true);return;
 }
 if(event.target.matches('input[type=radio]'))checkinJourneySync(f,true);
});
document.addEventListener('click',event=>{
 const button=event.target.closest('[data-checkin-next],[data-checkin-back],[data-checkin-step-link],[data-checkin-clear]');if(!button)return;
 const f=button.closest('form'),state=checkinJourneyStates.get(f);if(!state||button.disabled||f.getAttribute('aria-busy')==='true')return;
 if(button.hasAttribute('data-checkin-clear')){for(const input of f.querySelectorAll(`[data-checkin-question="${button.dataset.checkinClear}"] input`))input.checked=false;checkinJourneySync(f,true);return;}
 if(button.hasAttribute('data-checkin-next')){if(checkinJourneyValidate(f))checkinJourneyShowStep(f,state.step+1);return;}
 if(button.hasAttribute('data-checkin-back')){checkinJourneyShowStep(f,state.step-1);return;}
 const next=Number(button.dataset.checkinStepLink);if(next<=state.step||checkinJourneyValidate(f))checkinJourneyShowStep(f,next);
});
// Runs before the generic form and draft listeners so invalid hidden steps never submit.
document.addEventListener('submit',event=>{
 const f=event.target;if(!f.matches('form[data-checkin-journey]'))return;
 const state=checkinJourneyStates.get(f);if(state&&state.step<state.guide.steps.length-1){event.preventDefault();event.stopImmediatePropagation();if(checkinJourneyValidate(f))checkinJourneyShowStep(f,state.step+1);return;}
 if(!checkinJourneyValidate(f,true)){event.preventDefault();event.stopImmediatePropagation();return;}checkinJourneySync(f);
},true);
