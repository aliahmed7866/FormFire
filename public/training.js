/* Evidence-informed companions: records are deliberate, clocks never mark completion. */
let trainingTimer=null,trainingTimerHandle;
const trainingTime=seconds=>{const n=Math.max(0,Math.ceil(seconds));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');};
const trainingIntervalName=kind=>({warmup:'Warm-up walk',run:'Run',walk:'Recovery walk',cooldown:'Cool-down walk'})[kind]||'Interval';
function trainingRoute(pid='',sid='',day='',client=''){const q=new URLSearchParams();if(pid)q.set('id',pid);if(sid)q.set('session',sid);if(day)q.set('day',day);if(client)q.set('client',client);return (client||session.user?.role==='admin'?'/admin/training':'/portal/programmes')+(q.size?'?'+q:'');}
function trainingSourceLinks(p,d){return `<details><summary>Sources and what they support</summary><p>${esc(p.evidence)}</p><ul>${p.sources.map(key=>`<li><a href="${esc(d.sources[key].url)}" target="_blank" rel="noopener noreferrer">${esc(d.sources[key].title)} ↗</a></li>`).join('')}</ul><p class="micro">Sources checked ${esc(d.reviewed_on||'2026-10-27')}. No provider endorsement or guaranteed result is implied.</p></details>`;}
function trainingLibrary(d,client=''){
 return `<div class="training-lead"><span class="eyebrow">A plan you can grow into</span><h2>Start here.<br><span class="serif">Find your rhythm.</span></h2><p>Pick a starting point. Repeat when useful, rest when needed, and keep a little record of what you did.</p></div><div class="notice">General adult programmes. Your plans agreed with Alex remain in My plans; these companions do not activate a coaching service or replace an assigned plan.</div><div class="training-cards">${d.programmes.map(p=>{const summary=d.summaries.find(s=>s.id===p.id);return `<article class="card"><span class="training-symbol" aria-hidden="true">${p.kind==='running'?'👟':'✳'}</span><span class="eyebrow">${p.weeks} stages · ${p.sessions_per_week} sessions per stage</span><h3>${esc(p.title)}</h3><p>${esc(p.summary)}</p><p class="micro">${esc(p.equipment)}</p>${p.estimated_minutes?`<p class="micro">${esc(p.estimated_minutes)}</p>`:''}<p>${summary.completed} of ${summary.total} distinct sessions recorded complete</p><progress class="training-progress-meter" value="${summary.completed}" max="${summary.total}" aria-label="${esc(p.title)}: ${summary.completed} of ${summary.total} sessions completed"></progress>${link(trainingRoute(p.id,summary.next||p.sessions[0].id,'',client),summary.completed===summary.total?'Revisit programme →':summary.completed?'Continue programme →':'Explore programme →','secondary')}${session.user?.role==='admin'&&p.kind==='strength'?form('training-copy',`<input type="hidden" name="programme_id" value="${p.id}"><input type="hidden" name="idempotency_key" value="${crypto.randomUUID()}"><p class="micro">Creates a review draft in Plan studio. No client assignment is made.</p>`,'Copy week to Plan studio'):''}</article>`;}).join('')}</div><details class="card"><summary>A note on evidence and expectations</summary><p>Resistance training is supported by research; our particular exercise combinations are original templates, not clinically tested packages. The run/walk timings follow the NHS schedule. Reaching 30 minutes does not establish a 5 km distance. Programmes can take longer than their numbered stages.</p><p>${esc(d.safety)}</p></details>`;
}
function trainingSessionView(p,s,d,client=''){
 const requestedDay=query().get('day'),day=/^\d{4}-\d{2}-\d{2}$/.test(requestedDay||'')?requestedDay:d.today,entry=d.entries.find(e=>e.programme_id===p.id&&e.session_id===s.id&&e.day===day),past=d.entries.filter(e=>e.programme_id===p.id&&e.session_id===s.id);
 const displayed=entry?.snapshot.session||s;
 const intervalGuide=displayed.intervals.length?`<section class="card training-interval-guide" id="training-session-guide" tabindex="-1" data-training-clock data-programme="${p.id}" data-session="${s.id}" data-intervals="${esc(JSON.stringify(displayed.intervals))}"><h3>One interval at a time.</h3><p data-training-interval-label>${trainingIntervalName(displayed.intervals[0].kind)}</p><output data-training-time class="training-clock">${trainingTime(displayed.intervals[0].seconds)}</output><p data-training-clock-status role="status">Ready when you are.</p><div class="actions"><button type="button" data-training-clock-action="toggle">Start timer</button><button type="button" class="secondary" data-training-clock-action="previous">Previous interval</button><button type="button" class="secondary" data-training-clock-action="next">Next interval</button></div><p class="micro">Foreground helper only. Leaving this page or hiding it pauses/resets the clock. No background audio or GPS tracking. Advancing intervals never saves a completed session.</p><details><summary>All intervals · ${trainingTime(displayed.total_seconds)} total</summary><ol>${displayed.intervals.map(i=>`<li>${trainingIntervalName(i.kind)} · ${trainingTime(i.seconds)}</li>`).join('')}</ol></details></section>`:`<section class="card" id="training-session-guide" tabindex="-1"><h3>Your movements</h3><p class="micro">Start with light practice. Reps listed per side mean both sides; the rest is between working sets. Alternatives need Alex’s review.</p>${displayed.exercises.map(e=>`<details class="training-exercise"><summary>${esc(e.name)} · ${e.sets} × ${esc(e.reps)}</summary><p>${esc(e.cues)}</p><dl><dt>Equipment</dt><dd>${esc(e.equipment)}</dd><dt>Rest</dt><dd>${e.rest_seconds} seconds, or longer if needed</dd><dt>Possible alternative</dt><dd>${esc(e.alternative)}</dd></dl>${typeof exerciseGuidanceView==='function'?exerciseGuidanceView(e.guidance):''}</details>`).join('')}</section>`;
 const record=session.user?.role==='admin'?'':`<section class="card" id="training-session-record" tabindex="-1"><h3>Your session, honestly recorded.</h3><p>${esc(day)} · A partial session is useful information too.</p><details class="training-date-picker"><summary>Change the record date</summary>${form('training-day',`<input type="hidden" name="programme_id" value="${p.id}"><input type="hidden" name="session_id" value="${s.id}">`+field('day','Choose the record date',day,'date',`required max="${d.today}"`),'Show date')}</details>${form('training-log',`<input type="hidden" name="programme_id" value="${p.id}"><input type="hidden" name="session_id" value="${s.id}"><input type="hidden" name="day" value="${esc(day)}"><input type="hidden" name="version" value="${entry?.version||0}">`+select('outcome','How did it go?',[['','Choose an outcome'],['completed','Completed as planned'],['partial','Part completed / adapted'],['skipped','Skipped / chose to rest']],entry?.outcome||'').replace('<select name="outcome">','<select name="outcome" required>')+select('effort','Effort (optional)',[['','Leave blank'],['1','1 · Very easy'],['2','2 · Easy'],['3','3 · Moderate'],['4','4 · Hard'],['5','5 · Very hard']],entry?.effort||'')+area('notes','Notes, loads or changes (optional)',entry?.notes||'',false).replace('<textarea','<textarea maxlength="2000"')+'<p class="micro">Saved privately for you and Alex. This does not add calories, activity-journal minutes or assigned-plan ticks.</p>','Save session record')}${entry?`<button type="button" class="secondary small" data-training-remove data-programme="${p.id}" data-session="${s.id}" data-day="${day}" data-version="${entry.version}">Remove this record</button>`:''}</section>`;
 return `<h3>${esc(s.title)}</h3>${entry?'<p class="micro">Showing the session snapshot saved with this record.</p>':''}<div class="training-session-layout"><div>${intervalGuide}</div><div>${record}<section class="card"><h3>Previous attempts at this session</h3>${past.length?past.map(e=>`<article class="training-attempt"><a href="#${trainingRoute(p.id,s.id,e.day,client)}">${e.day}</a> · ${esc(({completed:'Completed',partial:'Part completed / adapted',skipped:'Rest / skipped'})[e.outcome])}${e.effort?` · effort ${e.effort}/5`:''}${e.notes?`<p class="pre">${esc(e.notes)}</p>`:''}</article>`).join(''):'<p>No attempts recorded. There is nothing to catch up on.</p>'}</section></div></div>`;
}
async function trainingPage(admin=false){
 let client='';if(admin){client=query().get('client')||adminData?.clients?.[0]?.id||'';}
 const d=await api(admin?'/admin/training?client='+encodeURIComponent(client):'/training');
 const clientPicker=admin&&adminData.clients.length?`<p>${link('/admin/clients','← Clients','secondary small')}</p>${form('training-client',select('client','Review programme records for',adminData.clients.map(c=>[c.id,c.name]),client),'View client')}`:'';
 const p=d.programmes.find(p=>p.id===query().get('id'));if(!p)return clientPicker+trainingLibrary(d,client);
 const summary=d.summaries.find(x=>x.id===p.id),s=p.sessions.find(s=>s.id===query().get('session'))||p.sessions.find(s=>s.id===summary.next)||p.sessions[0],complete=new Set(d.entries.filter(e=>e.programme_id===p.id&&e.outcome==='completed').map(e=>e.session_id));
 const position=p.sessions.findIndex(item=>item.id===s.id),previous=p.sessions[position-1],next=p.sessions[position+1];
 const navigation=`<nav class="training-session-nav" aria-label="Programme sessions">${previous?link(trainingRoute(p.id,previous.id,'',client),'← Previous session','secondary'):''}${next?link(trainingRoute(p.id,next.id,'',client),'Preview next session →','secondary'):''}</nav>`;
 const background=`<details class="card training-background"><summary>About this programme & how to progress</summary>${p.suitable_for?`<h3>Is this a good fit?</h3><p>${esc(p.suitable_for)}</p><p>${esc(p.schedule)}</p><p class="micro">${esc(p.estimated_minutes)}</p>`:''}<p>${esc(p.progression)}</p>${p.stage_guidance?`<h3>Progress without rushing</h3>${p.stage_guidance.map(stage=>`<h4>${esc(stage.stages)}</h4><p>${esc(stage.advice)}</p>`).join('')}<p>On a difficult week, keep the same load, do fewer sets, or repeat a stage. Missed sessions do not need to be squeezed together. Stop a set when control is lost; muscle soreness is not a target.</p>`:''}<p>Discuss this alongside any existing running, strength work or sports with Alex so the combined load fits your week.</p>${trainingSourceLinks(p,d)}</details>`;
 return clientPicker+`<a class="back" href="#${trainingRoute('','','',client)}">← Programme library</a><span class="eyebrow">${p.kind==='running'?'Walk / run companion':'Strength foundation'}</span><h2>${esc(p.title)}</h2><p class="training-session-context">Stage ${s.week} · Session ${s.number} · ${summary.completed} of ${summary.total} distinct sessions recorded complete</p><div class="actions training-quick-actions"><button type="button" data-training-jump="guide">${p.kind==='running'?'Go to timer':'See the movements'}</button>${admin?'':'<button type="button" class="secondary" data-training-jump="record">Record this session</button>'}</div><div class="notice training-recovery">${esc(p.recovery)}</div><details class="training-stage-picker"><summary>Choose a stage or repeat a session · viewing stage ${s.week}</summary>${Array.from({length:p.weeks},(_,w)=>`<div><h3>Stage ${w+1}</h3><div class="actions">${p.sessions.filter(s=>s.week===w+1).map(item=>link(trainingRoute(p.id,item.id,'',client),(complete.has(item.id)?'✓ ':'')+'Session '+item.number,item.id===s.id?'':'secondary')).join('')}</div></div>`).join('')}</details>${trainingSessionView(p,s,d,client)}<p class="micro training-safety">${esc(d.safety)}</p>${navigation}<p class="micro">Previewing another session never records a completion. Rest between sessions and repeat a stage whenever useful.</p>${background}`;
}
async function submitTrainingForm(k,b,f){
 if(k==='training-day'){navigate(trainingRoute(b.programme_id,b.session_id,b.day));return;}
 if(k==='training-client'){navigate(trainingRoute('','','',b.client));return;}
 const destination=k==='training-copy'?(saved=>'/admin/plans?view=templates&edit='+encodeURIComponent(saved.id)):location.hash.slice(1);
 return saveFormTask(f,{write:async()=>{const saved=k==='training-copy'?await api('/admin/training/'+encodeURIComponent(b.programme_id)+'/template','POST',{idempotency_key:b.idempotency_key}):await api('/training/'+encodeURIComponent(b.programme_id)+'/sessions/'+encodeURIComponent(b.session_id),'PUT',{day:b.day,version:Number(b.version),outcome:b.outcome,effort:b.effort===''?null:Number(b.effort),notes:b.notes});if(k==='training-log')confirmTrainingDraft(f,b,saved);return saved;},destination,success:k==='training-copy'?'Review draft created in Plan studio.':'Session record saved.',confirmation:'Your session is saved. Your other edits are still here.',linkLabel:k==='training-copy'?'Review draft in Plan studio':'View saved session',unconfirmed:'Session save was not confirmed. Check the record before retrying.'});
}
function pauseTrainingTimer(){if(trainingTimer?.running){trainingTimer.remaining=Math.max(0,Math.ceil((trainingTimer.end-Date.now())/1000));trainingTimer.running=false;}clearTimeout(trainingTimerHandle);}
function initTrainingTimer(){initTrainingDrafts();pauseTrainingTimer();const el=document.querySelector('[data-training-clock]');trainingTimer=el?{el,index:0,remaining:JSON.parse(el.dataset.intervals)[0].seconds,intervals:JSON.parse(el.dataset.intervals),running:false,owner:session.user?.id}:null;updateTrainingTimer();}
function updateTrainingTimer(){const t=trainingTimer;if(!t||!t.el.isConnected||t.owner!==session.user?.id){pauseTrainingTimer();return;}if(t.running)t.remaining=Math.max(0,Math.ceil((t.end-Date.now())/1000));if(t.running&&t.remaining===0){pauseTrainingTimer();t.el.querySelector('[data-training-clock-status]').textContent='Interval finished. Take your time, then choose Next interval.';}t.el.querySelector('[data-training-time]').textContent=trainingTime(t.remaining);t.el.querySelector('[data-training-interval-label]').textContent=`${t.index+1} / ${t.intervals.length} · ${trainingIntervalName(t.intervals[t.index].kind)}`;t.el.querySelector('[data-training-clock-action="toggle"]').textContent=t.running?'Pause timer':'Start / resume timer';t.el.querySelector('[data-training-clock-action="previous"]').disabled=t.index===0;t.el.querySelector('[data-training-clock-action="next"]').disabled=t.index===t.intervals.length-1;clearTimeout(trainingTimerHandle);if(t.running)trainingTimerHandle=setTimeout(updateTrainingTimer,250);}
// Unsent session notes stay in this tab. They are never completed activity.
const trainingDraftPrefix='ff-training-draft-v1:';
const trainingDraftMemory=new Map(),trainingDraftForms=new WeakMap(),trainingDraftPending=new Map();
let trainingDraftOwner='',trainingDraftStorage=true;
function trainingDraftStoredKeys(){try{return Object.keys(sessionStorage).filter(key=>key.startsWith(trainingDraftPrefix));}catch{trainingDraftStorage=false;return [];}}
function removeTrainingDraft(key){trainingDraftMemory.delete(key);try{sessionStorage.removeItem(key);}catch{trainingDraftStorage=false;}}
function clearTrainingDrafts(){for(const key of new Set([...trainingDraftMemory.keys(),...trainingDraftStoredKeys()]))removeTrainingDraft(key);trainingDraftPending.clear();trainingDraftOwner='';}
function trainingDraftAccount(){return session.user?.role==='client'?String(session.user.id):'';}
function syncTrainingDraftAccount(){
 const owner=trainingDraftAccount();if(trainingDraftOwner&&trainingDraftOwner!==owner)clearTrainingDrafts();trainingDraftOwner=owner;
 const prefix=trainingDraftPrefix+encodeURIComponent(owner)+':';
 for(const key of new Set([...trainingDraftMemory.keys(),...trainingDraftStoredKeys()]))if(!owner||!key.startsWith(prefix))removeTrainingDraft(key);
 return owner;
}
function trainingDraftValues(f){return Object.fromEntries(['outcome','effort','notes'].map(name=>[name,f.elements.namedItem(name)?.value||'']));}
function sameTrainingDraft(a,b){return ['outcome','effort','notes'].every(name=>a?.[name]===b?.[name]);}
function readTrainingDraft(state){
 let draft=trainingDraftMemory.get(state.key);if(!draft){try{draft=JSON.parse(sessionStorage.getItem(state.key)||'null');}catch{trainingDraftStorage=false;}}
 const validValues=value=>value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===3&&['outcome','effort','notes'].every(name=>typeof value[name]==='string')&&['','completed','partial','skipped'].includes(value.outcome)&&['','1','2','3','4','5'].includes(value.effort)&&value.notes.length<=2000;
 if(!draft||draft.owner!==state.owner||draft.context!==state.context||!Number.isSafeInteger(draft.savedVersion)||draft.savedVersion<0||!validValues(draft.values)||!validValues(draft.baseline))return null;
 trainingDraftMemory.set(state.key,draft);return draft;
}
function writeTrainingDraft(state,values){
 const draft={owner:state.owner,context:state.context,savedVersion:state.savedVersion,baseline:state.baseline,values};
 trainingDraftMemory.set(state.key,draft);try{sessionStorage.setItem(state.key,JSON.stringify(draft));}catch{trainingDraftStorage=false;}
 return draft;
}
function trainingDraftStatus(state,message,hasDraft=false){
 if(!state.notice)return;state.notice.querySelector('[data-training-draft-message]').textContent=message+(trainingDraftStorage?'':' Browser storage is unavailable; keep this page open to retain these notes.');
 state.notice.querySelector('[data-training-draft-discard]').hidden=!hasDraft;
}
function applyTrainingDraft(state,values){for(const [name,value] of Object.entries(values))state.form.elements.namedItem(name).value=value;}
function trainingDraftAccountChanged(state){
 if(!state.form.isConnected)return;trainingDraftForms.delete(state.form);state.form.removeAttribute('data-form');
 state.form.innerHTML='<p class="error" role="alert">Your account changed. Reopen your space before recording a session.</p><a class="button secondary" href="#/portal">Reopen your space</a>';
}
function clearTrainingDraftConflict(state){
 state.form.querySelector('[data-training-draft-conflict]')?.remove();
 for(const [control,property,value] of state.conflictLocks||[])control[property]=value;state.conflictLocks=[];state.conflict=false;
}
function restoreTrainingDraft(state){
 const draft=readTrainingDraft(state);if(!draft)return;
 // A previously lost response can already be present in the saved record.
 if(sameTrainingDraft(draft.values,state.baseline)){removeTrainingDraft(state.key);trainingDraftStatus(state,'This session record is already saved.');return;}
 if(draft.savedVersion!==state.savedVersion||!sameTrainingDraft(draft.baseline,state.baseline)){
  state.conflict=true;state.conflictLocks=[];
  for(const control of state.form.elements){if(control.type==='hidden'||control.hasAttribute('data-training-draft-discard'))continue;const property=control.tagName==='SELECT'||control.tagName==='BUTTON'?'disabled':'readOnly';state.conflictLocks.push([control,property,control[property]]);control[property]=true;}
  const box=document.createElement('div');box.dataset.trainingDraftConflict='';box.className='training-draft-conflict';
  const explanation=document.createElement('p');explanation.textContent='The saved record changed while this draft was away. Your current record is shown above. Review your draft below before choosing what to keep.';
  const preview=document.createElement('p');preview.className='pre';preview.textContent=({completed:'Completed as planned',partial:'Part completed / adapted',skipped:'Skipped / chose to rest'})[draft.values.outcome]||'No outcome chosen';
  if(draft.values.effort)preview.textContent+=' · effort '+draft.values.effort+'/5';if(draft.values.notes)preview.textContent+='\n'+draft.values.notes;
  const use=document.createElement('button');use.type='button';use.className='secondary small';use.dataset.trainingDraftUse='';use.textContent='Use my draft';box.append(explanation,preview,use);state.notice.before(box);
  trainingDraftStatus(state,'Review the saved record and your local draft. Nothing has been overwritten.',true);return;
 }
 applyTrainingDraft(state,draft.values);trainingDraftStatus(state,'Your unsaved session draft is back. Review it, then save when ready.',true);
}
function saveTrainingDraft(state){
 if(state.owner!==trainingDraftAccount()||state.conflict||state.pending)return;
 const values=trainingDraftValues(state.form);if(sameTrainingDraft(values,state.baseline)){removeTrainingDraft(state.key);trainingDraftStatus(state,'Your unsaved choices and notes stay in this tab.');return;}
 writeTrainingDraft(state,values);trainingDraftStatus(state,'Draft kept in this tab · not yet saved for Alex. Signing out clears it.',true);
}
function initTrainingDrafts(){
 const owner=syncTrainingDraftAccount();if(!owner)return;
 for(const f of document.querySelectorAll('form[data-form="training-log"]')){
  if(trainingDraftForms.has(f))continue;
  const values=Object.fromEntries(['programme_id','session_id','day','version'].map(name=>[name,f.elements.namedItem(name)?.value||'']));
  const context=[values.programme_id,values.session_id,values.day].join('|'),key=trainingDraftPrefix+encodeURIComponent(owner)+':'+encodeURIComponent(context);
  const state={form:f,owner,context,key,baseline:trainingDraftValues(f),savedVersion:Number(values.version)};trainingDraftForms.set(f,state);
  const note=document.createElement('div');note.className='training-draft';note.dataset.trainingDraft='';
  const message=document.createElement('p');message.className='micro';message.dataset.trainingDraftMessage='';message.setAttribute('role','status');
  const discard=document.createElement('button');discard.type='button';discard.className='secondary small';discard.dataset.trainingDraftDiscard='';discard.textContent='Discard draft';discard.hidden=true;note.append(message,discard);f.querySelector('[type="submit"]').before(note);state.notice=note;
  trainingDraftStatus(state,'Your unsaved choices and notes stay in this tab.');restoreTrainingDraft(state);
  if(trainingDraftPending.has(key))trainingDraftStatus(state,'A save for this session is still in progress. Wait for its result before saving again.',Boolean(readTrainingDraft(state)));
 }
}
function confirmTrainingDraft(f,payload,saved){
 const state=trainingDraftForms.get(f);if(!state||state.owner!==trainingDraftAccount())return;
 const draft=readTrainingDraft(state),submitted={outcome:payload.outcome,effort:payload.effort,notes:payload.notes};
 const previousVersion=state.savedVersion,previousBaseline=state.baseline,baseline={...submitted,notes:submitted.notes.trim()};
 if(draft&&draft.savedVersion===previousVersion&&sameTrainingDraft(draft.baseline,previousBaseline)){
  if(sameTrainingDraft(draft.values,submitted))removeTrainingDraft(state.key);
  else writeTrainingDraft({...state,baseline,savedVersion:saved.version},draft.values);
 }
 // A re-opened form can contain newer edits while the original save is pending.
 // Rebase only the version we just confirmed, never a different saved revision.
 for(const currentForm of document.querySelectorAll('form[data-form="training-log"]')){
  const current=trainingDraftForms.get(currentForm);
  if(currentForm===f||!current||current.owner!==state.owner||current.key!==state.key||current.conflict||current.savedVersion!==previousVersion||!sameTrainingDraft(current.baseline,previousBaseline))continue;
  current.baseline=baseline;current.savedVersion=saved.version;current.form.elements.namedItem('version').value=String(saved.version);
 }
 state.baseline=baseline;state.savedVersion=saved.version;
}
for(const event of ['input','change'])document.addEventListener(event,e=>{
 const state=trainingDraftForms.get(e.target.form);if(!state)return;
 if(state.owner!==syncTrainingDraftAccount()){trainingDraftAccountChanged(state);return;}
 if(['outcome','effort','notes'].includes(e.target.name))saveTrainingDraft(state);
});
document.addEventListener('submit',e=>{
 const state=trainingDraftForms.get(e.target);if(!state)return;
 if(state.owner!==syncTrainingDraftAccount()){e.preventDefault();e.stopImmediatePropagation();trainingDraftAccountChanged(state);return;}
 if(state.conflict||trainingDraftPending.has(state.key)){e.preventDefault();e.stopImmediatePropagation();trainingDraftStatus(state,state.conflict?'Choose whether to use or discard your draft first.':'This session is still saving. Wait for its result.',Boolean(readTrainingDraft(state)));return;}
 saveTrainingDraft(state);state.pending={key:state.key};trainingDraftPending.set(state.key,state.pending);trainingDraftStatus(state,'Saving… Your draft stays here until the result is confirmed.',Boolean(readTrainingDraft(state)));
},true);
document.addEventListener('ff:form-result',e=>{
 const state=trainingDraftForms.get(e.detail?.form);if(!state?.pending)return;
 if(trainingDraftPending.get(state.key)===state.pending)trainingDraftPending.delete(state.key);delete state.pending;
 if(state.owner!==syncTrainingDraftAccount()){trainingDraftAccountChanged(state);return;}
 for(const f of document.querySelectorAll('form[data-form="training-log"]')){
  const current=trainingDraftForms.get(f);if(!current||current.owner!==state.owner||current.key!==state.key||current.conflict)continue;
  const draft=readTrainingDraft(current);
  trainingDraftStatus(current,e.detail.ok?(draft?'Your previous save is confirmed. Your newer edits remain a draft until you save.':'Session saved.'):'The save wasn’t confirmed. Your draft is still here; review the record before retrying.',Boolean(draft));
 }
});
document.addEventListener('click',e=>{
 const button=e.target.closest('[data-training-draft-discard],[data-training-draft-use]');if(!button)return;
 const state=trainingDraftForms.get(button.closest('form'));if(!state||state.owner!==syncTrainingDraftAccount()||state.pending||trainingDraftPending.has(state.key))return;
 const draft=readTrainingDraft(state);if(!draft)return;
 if(button.hasAttribute('data-training-draft-use')){clearTrainingDraftConflict(state);applyTrainingDraft(state,draft.values);saveTrainingDraft(state);state.form.elements.namedItem('notes').focus();return;}
 if(!confirm('Discard this unsaved session draft? The saved record stays as it is.'))return;
 removeTrainingDraft(state.key);clearTrainingDraftConflict(state);applyTrainingDraft(state,state.baseline);trainingDraftStatus(state,'Draft discarded. Your saved record is unchanged.');state.form.elements.namedItem('outcome').focus();
});

document.addEventListener('visibilitychange',()=>{if(document.hidden){pauseTrainingTimer();updateTrainingTimer();}});
window.addEventListener('hashchange',pauseTrainingTimer);
document.addEventListener('click',async e=>{
 const button=e.target.closest('[data-training-clock-action],[data-training-remove],[data-training-jump]');if(!button)return;
 if(button.dataset.trainingJump){const target=document.getElementById(({guide:'training-session-guide',record:'training-session-record'})[button.dataset.trainingJump]);if(target){target.focus({preventScroll:true});target.scrollIntoView({block:'start',behavior:'auto'});}return;}
 if(button.hasAttribute('data-training-clock-action')){const t=trainingTimer;if(!t||t.el!==button.closest('[data-training-clock]'))return;const action=button.dataset.trainingClockAction;if(action==='toggle'){if(t.running)pauseTrainingTimer();else if(t.remaining>0){t.running=true;t.end=Date.now()+t.remaining*1000;t.el.querySelector('[data-training-clock-status]').textContent='Timer running. Stay within a comfortable effort.';}}else{pauseTrainingTimer();t.index=Math.min(t.intervals.length-1,Math.max(0,t.index+(action==='next'?1:-1)));t.remaining=t.intervals[t.index].seconds;t.el.querySelector('[data-training-clock-status]').textContent='Interval selected. Start when ready.';}updateTrainingTimer();return;}
 if(!confirm('Remove this session record? Other attempts stay saved.'))return;
 await removeRecordTask(button,{write:()=>api('/training/'+button.dataset.programme+'/sessions/'+button.dataset.session,'DELETE',{day:button.dataset.day,version:Number(button.dataset.version)}),success:'Session record removed.',unconfirmed:'Removal was not confirmed. Check your session records before trying again.'});
});
