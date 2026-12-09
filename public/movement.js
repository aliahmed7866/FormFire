/* Self-reported activity stays separate from steps, programme ticks and food. */
const movementNames={gentle:'Gentle movement',moderate:'Moderate aerobic',vigorous:'Vigorous aerobic',strength:'Strength work'};
function movementFields(d,e={}) {
 return field('day','Activity date',e.day||d.day,'date',`required max="${d.today}"`)+field('title','What did you do?',e.title||'','text','required maxlength="100" placeholder="A walk, a swim, a session with bands…"')+
 select('intensity','How would you describe it?',Object.entries(movementNames),e.intensity||'gentle')+
 field('minutes','Minutes spent on this activity',e.minutes||'','number','required min="1" max="1440" step="1"')+
 `<label>Anything worth noticing? (optional)<textarea name="notes" maxlength="1000">${esc(e.notes||'')}</textarea></label>`;
}
function movementSummaryView(d,clientName) {
 const s=d.summary;
 return `<section class="card movement-summary"><span class="eyebrow">${rhythmDateLabel(d.week)} – ${rhythmDateLabel(d.to)}</span><h3>${clientName?esc(clientName)+'’s week in motion.':'Your week in motion.'}</h3><div class="movement-totals"><div><strong>${s.total_minutes}</strong><span>minutes recorded</span></div><div><strong>${s.recorded_days}</strong><span>days with activity notes</span></div><div><strong>${s.strength_days}</strong><span>days with strength notes</span></div></div><dl class="movement-breakdown">${[['Gentle',s.gentle_minutes],['Moderate aerobic',s.moderate_minutes],['Vigorous aerobic',s.vigorous_minutes],['Strength',s.strength_minutes]].map(([name,n])=>`<div><dt>${name}</dt><dd>${n} min</dd></div>`).join('')}</dl><p class="micro">${s.records?'Based on the activities in this journal.':'Nothing recorded here yet.'} An empty day simply means there is no journal entry. Programme ticks and daily cardio totals are kept separate and are not added here.</p><details><summary>How this relates to general adult guidance</summary><p>NHS guidance for adults aged 19–64 includes at least 150 moderate or 75 vigorous aerobic minutes a week, or a mixture, plus strengthening all major muscle groups on at least two days.</p><p>This journal contains <strong>${s.equivalent_minutes} moderate-equivalent aerobic minutes</strong>: moderate minutes + twice vigorous minutes. Gentle movement and strength time are shown separately. Strength-day counts do not confirm that you worked every major muscle group.</p><p>This is context, not a personal target or a score. Start with what suits you and build gradually with Alex. More recorded minutes are not automatically better.</p><a href="https://www.nhs.uk/live-well/exercise/physical-activity-guidelines-for-adults-aged-19-to-64/" target="_blank" rel="noopener noreferrer">Read the NHS adult activity guide ↗</a></details></section>`;
}
function movementWeekLabel(week){
 return 'Week of '+new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(week+'T12:00:00Z'));
}
function movementHistory(d,clientId) {
 const max=Math.max(1,...d.weeks.map(w=>w.total_minutes));
 const weekLabel=w=>{
  const label=movementWeekLabel(w.week);
  if(w.week===d.week||!w.records)return `<span${w.week===d.week?' aria-current="date"':''}>${label}</span>`;
  const href=clientId?'/admin/rhythm?'+new URLSearchParams({client:clientId,day:w.week}):'/portal/movement?day='+w.week;
  return `<a href="#${esc(workspacePath(href))}" aria-label="Read activity · ${label}">${label}</a>`;
 };
 return `<section class="card movement-history"><span class="eyebrow">Room to notice patterns</span><h3>${clientId?'Eight weeks of activity.':'Eight weeks, at your pace.'}</h3><p class="micro">Recorded minutes across all four activity types. Weeks with no records stay unknown; this is not a fitness score. Recent weeks may still be in progress.</p><div class="movement-bars">${d.weeks.map(w=>`<div><span class="movement-week-label">${weekLabel(w)}</span>${w.records?`<meter min="0" max="${max}" value="${w.total_minutes}" aria-label="Week of ${w.week}: ${w.total_minutes} recorded minutes">${w.total_minutes} minutes</meter><strong>${w.total_minutes} min</strong>`:'<span class="movement-gap">No records</span>'}</div>`).join('')}</div><details><summary>Read the weekly figures</summary><div class="movement-table"><table><caption>Activity journal totals by week · all times in minutes</caption><thead><tr><th scope="col">Week of</th><th scope="col">Gentle</th><th scope="col">Moderate</th><th scope="col">Vigorous</th><th scope="col">Strength</th><th scope="col">Recorded days</th></tr></thead><tbody>${d.weeks.map(w=>`<tr><th scope="row">${w.week}</th>${w.records?[w.gentle_minutes,w.moderate_minutes,w.vigorous_minutes,w.strength_minutes,w.recorded_days].map(n=>`<td>${n}</td>`).join(''):'<td colspan="5">No records</td>'}</tr>`).join('')}</tbody></table></div></details></section>`;
}
function movementGuide() {
 return `<details class="card movement-help"><summary>Find your pace · choosing an activity type</summary><dl><dt>Gentle movement</dt><dd>Easy movement, mobility or stretching. It belongs in your week even when it does not count towards aerobic guidance.</dd><dt>Moderate aerobic</dt><dd>You breathe faster and can talk, but cannot sing comfortably.</dd><dt>Vigorous aerobic</dt><dd>You breathe hard and can only say a few words before pausing for breath.</dd><dt>Strength work</dt><dd>Resistance exercises such as weights, bands or bodyweight work. Record this separately from aerobic minutes.</dd></dl><p>Intensity depends on you, not just the activity name. For a mixed session, record separate portions without overlapping their minutes. Avoid logging the same activity twice.</p><p>If you have not exercised for some time, or have medical concerns, speak to your GP about an appropriate start.</p>${link('/portal/learn?guide=movement','More movement know-how','secondary small')}</details>`;
}
function movementEntries(d,editable=false) {
 return `<section class="card"><h3 tabindex="-1" data-movement-entries-heading>${editable?'The moments you made room for.':'Their activity notes'}</h3>${d.entries.map(e=>`<article class="movement-entry"><div class="row"><div><span class="eyebrow">${rhythmDateLabel(e.day)}</span><h4>${esc(e.title)}</h4></div><span class="pill">${e.minutes} min</span></div><p class="micro">${movementNames[e.intensity]}</p>${e.notes?`<p class="pre">${esc(e.notes)}</p>`:''}${editable?`<details><summary>Edit or remove activity</summary>${form('movement-edit',`<input type="hidden" name="id" value="${esc(e.id)}"><input type="hidden" name="version" value="${e.version}">`+movementFields(d,e),'Save activity')}<details class="movement-remove"><summary>Remove this record…</summary><p>This removes the activity from your journal and weekly totals.</p><button type="button" class="danger small" data-movement-delete="${esc(e.id)}" data-version="${e.version}">Yes, remove activity</button><p class="error" role="alert"></p></details></details>`:''}</article>`).join('')||'<p>No activity notes for this week. There is nothing to catch up on.</p>'}</section>`;
}
function recentMovementPicker(recent=[]){
 if(!recent.length)return '';
 return `<details class="movement-recent"><summary>Use a recent activity</summary>
  <p class="micro">Choose one to fill in its name, type and minutes. Adjust them for this session before you save.</p>
  <div class="movement-choices">${recent.map(entry=>`<button type="button" class="secondary movement-choice" data-movement-choice data-title="${esc(entry.title)}" data-intensity="${esc(entry.intensity)}" data-minutes="${entry.minutes}"><strong>${esc(entry.title)}</strong><span>${movementNames[entry.intensity]} · ${entry.minutes} min</span></button>`).join('')}</div>
  <div class="movement-replace" data-movement-replace hidden><p data-movement-prompt></p><div class="actions"><button type="button" class="small" data-movement-use>Use these details</button><button type="button" class="secondary small" data-movement-keep>Keep my entry</button></div></div>
 </details><p class="micro movement-prefill-status" role="status" data-movement-prefill-status></p>`;
}
function applyMovementChoice(f,choice){
 const fields=f.elements;
 fields.title.value=choice.dataset.title;fields.intensity.value=choice.dataset.intensity;fields.minutes.value=choice.dataset.minutes;
 fields.minutes.dispatchEvent(new Event('input',{bubbles:true}));
 f.querySelector('[data-movement-replace]').hidden=true;
 f.querySelector('.movement-recent').open=false;
 f.querySelector('[data-movement-prefill-status]').textContent='Details filled in. Check the minutes for this session, then save.';
 fields.minutes.focus();
}
async function movementPage() {
 if(rhythmRestricted())return rhythmRestriction();
 const day=rhythmDay();
 if(!validCalendarDate(day))return empty('Choose a date for your journal.','Open this week, then pick the date you want to review.',link('/portal/movement','Open this week'));
 const d=await api('/movement?day='+encodeURIComponent(day));
 if(d.day>d.today)return empty('That date is ahead of today.','You can record movement for today or an earlier day.',link('/portal/movement','Open this week'));
 const next=dateShift(d.week,7);
 const entryForm=form('movement-add',`<input type="hidden" name="idempotency_key" value="${crypto.randomUUID()}">`+recentMovementPicker(d.recent)+movementFields(d),'Save activity');
 return `<section class="movement-lead"><div><span class="eyebrow">Your activity journal</span><h2>Move <span class="serif">your way.</span></h2><p>A dance in the kitchen, a swim, a session with bands. Keep a little record of movement that fits your life.</p><button type="button" data-movement-jump>Add an activity ↗</button></div><img src="/art-outdoors.svg" width="800" height="600" alt="" aria-hidden="true"></section>
 <p class="movement-selected-week">${movementWeekLabel(d.week)}</p><nav class="actions" aria-label="Activity weeks">${link('/portal/movement?day='+dateShift(d.week,-7),'← Previous week','secondary small')}${link('/portal/movement','This week','secondary small')}${next<=d.today?link('/portal/movement?day='+next,'Next week →','secondary small'):''}</nav>
 <details class="movement-week-picker"><summary>Choose another date</summary>${form('movement-date',field('day','Date in your week',d.day,'date',`required max="${d.today}"`),'Show week')}</details>
 <div data-movement-week="${esc(d.week)}"><div class="movement-layout"><div><section class="card" id="movement-add"><h3 tabindex="-1">What got you moving?</h3><p class="micro">Alex can read what you choose to record here. Plan workouts have their own completion log.</p>${entryForm}</section>${movementGuide()}</div><div>${movementEntries(d,true)}</div></div>
 ${movementSummaryView(d)}${movementHistory(d)}</div><div class="actions">${link('/portal/today?date='+d.day,'My training programme','secondary')}${link('/portal/checkins?week='+d.week,'Check in about this week','secondary')}</div>`;
}
async function submitMovementForm(k,b,f) {
 if(k==='movement-date'){navigate('/portal/movement?day='+encodeURIComponent(b.day));return;}
 const editing=k==='movement-edit',week=f.closest('[data-movement-week]').dataset.movementWeek;
 const destination=b.day>=week&&b.day<=dateShift(week,6)?location.hash.slice(1):'/portal/movement?day='+encodeURIComponent(b.day);
 const payload={...b,minutes:Number(b.minutes),...(editing?{version:Number(b.version)}:{})};
 await saveFormTask(f,{
  write:()=>api(editing?'/movement/'+encodeURIComponent(b.id):'/movement',editing?'PUT':'POST',payload),
  destination,success:editing?'Activity updated.':'Activity saved to your journal.',
  confirmation:'Your activity is saved. Your other edits are still here.',linkLabel:'Open saved week',
  unconfirmed:'The save wasn’t confirmed. Check your activity journal before trying again.'
 });
}
const movementChoicesToConfirm=new WeakMap();
document.addEventListener('click',async e=>{
 const jump=e.target.closest('[data-movement-jump]');
 if(jump){document.querySelector('#movement-add h3')?.focus();return;}
 const choice=e.target.closest('[data-movement-choice]'),decision=e.target.closest('[data-movement-use],[data-movement-keep]');
 if(choice||decision){
  const f=(choice||decision).form,fields=f.elements,prompt=f.querySelector('[data-movement-replace]');
  if(f.getAttribute('aria-busy')==='true')return;
  if(decision){
   const selected=movementChoicesToConfirm.get(f);
   if(!selected)return;
   movementChoicesToConfirm.delete(f);prompt.hidden=true;
   if(decision.hasAttribute('data-movement-use'))applyMovementChoice(f,selected);
   else selected.focus();
   return;
  }
  const hasDetails=fields.title.value!==''||fields.minutes.value!==''||fields.intensity.value!=='gentle';
  const same=fields.title.value===choice.dataset.title&&fields.minutes.value===choice.dataset.minutes&&fields.intensity.value===choice.dataset.intensity;
  if(hasDetails&&!same){
   movementChoicesToConfirm.set(f,choice);prompt.hidden=false;
   prompt.querySelector('[data-movement-prompt]').textContent='Use the name, type and minutes from “'+choice.dataset.title+'”? Your date and notes will stay as entered.';
   prompt.querySelector('[data-movement-keep]').focus();
  }else{movementChoicesToConfirm.delete(f);applyMovementChoice(f,choice);}
  return;
 }
 const button=e.target.closest('[data-movement-delete]');
 if(!button)return;
 const owner=session.user?.id,locationAtClick=location.hash;
 await removeRecordTask(button,{
  write:()=>api('/movement/'+encodeURIComponent(button.dataset.movementDelete),'DELETE',{version:Number(button.dataset.version)}),
  success:'Activity removed from your journal.',unconfirmed:'Open your journal to check the saved activity.'
 });
 if(!button.disabled||button.hasAttribute('aria-busy')||session.user?.id!==owner||location.hash!==locationAtClick)return;
 if(button.isConnected){
  // The list stayed in place to protect another draft. The removed record can no longer be edited.
  const edit=button.closest('.movement-entry').querySelector('form[data-form=movement-edit]');
  edit?.remove();
 }else if(document.activeElement===document.body){
  document.querySelector('[data-movement-entries-heading]')?.focus({preventScroll:true});
 }

});
