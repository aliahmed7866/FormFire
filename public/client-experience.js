/* Small, honest next steps. Presentation helpers never change coaching records. */
function clientCoachAction(d,day) {
  const waiting=d.requests.find(r=>r.status==='awaiting_client_response');
  if(waiting)return ['Your coach','Alex has a question for you.','Open your request, chat on WhatsApp and save the agreed next step.','/request/'+waiting.id,'View request'];
  const week=dateShift(day,-((new Date(day+'T12:00:00Z').getUTCDay()+6)%7));
  const saved=d.checkins.find(c=>c.week===week);
  if(saved)return ['Your coach',clientHasFeedback(saved)?'Alex’s feedback is here.':'Your check-in is saved.',clientHasFeedback(saved)?'Read the response with your weekly update.':'Alex can review it. Your saved update is here whenever you need it.','/portal/checkins',clientHasFeedback(saved)?'Read feedback':'View my check-in'];
  if(d.requests.some(r=>r.active&&r.kind==='coaching'&&!['withdrawn','declined'].includes(r.status)))return ['Your coach','How has your week felt?','A win, a tricky moment or a question. There’s room for all of it.','/portal/checkins','Catch up with Alex'];
  return ['Your coach','A conversation comes first.','Follow your enquiry or find the support that fits you.','/portal/requests','My requests'];
}
// These choices describe saved plans and records, never a guessed completion or target.
function clientTrainingAction(d,day,entries) {
 const plans=currentActivePlans(d).filter(a=>a.kind==='training'),items=planItems(plans);
 if(!plans.length)return ['Move','Movement that feels like you.','Keep a note of everyday movement you enjoy, at your pace.','/portal/movement','Move your way'];
 if(!items.length)return ['Move','Your guidance from Alex.','Open your published training plan and follow the notes agreed with Alex.','/plan/'+plans[0].id,'Read my training plan'];
 const scheduled=items.filter(i=>scheduleMatch(i.item.day,day)==='scheduled');
 if(!entries)return ['Move','Your training, ready to open.','We couldn’t check today’s saved logs. Open training to see your programme.','/portal/today','Open training'];
 const remaining=scheduled.filter(i=>!entries.some(e=>sameActivity(e,i,day)));
 if(remaining.length)return ['Move',remaining[0].title,remaining.length===1?'Your scheduled session for today. Open the guidance, then record how it went.':remaining.length+' scheduled sessions without a saved log. Start here, or choose another from your day.',dailyItemRoute(remaining[0],day,d.user.profile?.timezone||'Europe/London'),'Open my session'];
 if(scheduled.length)return ['Move','Your training is logged.','Your scheduled session'+(scheduled.length===1?' is':'s are')+' saved for today. Your notes are there whenever you need them.','/portal/today','Review my saved training'];
 const flexible=items.filter(i=>scheduleMatch(i.item.day,day)==='flexible');
 if(flexible.length){
  if(flexible.length===1&&!entries.some(e=>sameActivity(e,flexible[0],day)))return ['Move',flexible[0].title,'Your flexible session. Choose the timing agreed with Alex.',dailyItemRoute(flexible[0],day,d.user.profile?.timezone||'Europe/London'),'Open my session'];
  if(flexible.every(i=>entries.some(e=>sameActivity(e,i,day))))return ['Move','Your flexible training is logged.','Your chosen sessions are saved for today. Revisit your notes whenever you need them.','/portal/today','Review my saved training'];
  return ['Move','Training that fits today.','Your plan has flexible sessions. Choose the timing agreed with Alex.','/portal/today','Choose a session'];
 }
 for(let offset=1;offset<7;offset++){
  const nextDay=dateShift(day,offset),next=items.find(i=>scheduleMatch(i.item.day,nextDay)==='scheduled');
  if(next)return ['Move','A little breathing room.','Next on your schedule: '+next.title+' · '+rhythmDateLabel(nextDay)+'.',dailyItemRoute(next,nextDay,d.user.profile?.timezone||'Europe/London'),'Preview my next session'];
 }
 return ['Move','Training that fits today.','See your programme and saved workout notes.','/portal/today','Open training'];
}
function clientFoodAction(d,day,meals,entries) {
 const planned=meals?.entries.find(e=>e.day===day&&!e.logged_at);
 if(planned)return ['Eat',planned.snapshot?.title||'Something good is on the menu.','Your planned meal is ready when you are. Cook it, or log your portion when eaten.','/portal/planner?day='+encodeURIComponent(day)+(planned.id?'&meal='+encodeURIComponent(planned.id):''),'Open my meal'];
 const plans=currentActivePlans(d).filter(a=>a.kind==='meal'),scheduled=planItems(plans).filter(i=>scheduleMatch(i.item.day,day)==='scheduled');
 const next=scheduled.find(i=>!entries||!entries.some(e=>sameActivity(e,i,day)));
 if(next)return ['Eat',next.item.recipe.title,'From Alex’s meal plan for today. Your serving notes and preparation are together.',dailyPlanRoute(next),'Open my meal plan'];
 if(meals?.entries.some(e=>e.day===day&&e.logged_at))return ['Eat','Your meal notes are saved.','Revisit your diary, or choose something for another day.','/portal/nutrition?day='+day,'Open my food diary'];
 if(plans.length)return ['Eat','Good food, planned with Alex.','Your published recipes, serving notes and shopping list are ready.','/plan/'+plans[0].id,'Open my meal plan'];
 return ['Eat','What sounds good today?','Find a recipe you enjoy. Logging food is always optional.','/portal/recipes','Find a meal'];
}
function clientHomeLoadNotice(names) {
 return names.length?`<div class="notice client-load-notice" role="status"><div><strong>We couldn’t load everything yet.</strong><p>We couldn’t load ${esc(names.join(', '))}. Your saved records haven’t been changed. The other parts of your space are ready.</p></div><button type="button" class="secondary small" data-action="retry-page">Try again</button></div>`:'';
}
function clientLatestFeedback(d,day) {
 const week=dateShift(day,-((new Date(day+'T12:00:00Z').getUTCDay()+6)%7)),latest=d.checkins.filter(clientHasFeedback).sort((a,b)=>b.week.localeCompare(a.week))[0];
 return latest&&latest.week<week?`<aside class="client-feedback-return"><div><span class="eyebrow">Your latest feedback</span><p>Alex’s response to your check-in from ${clientWeekDate(latest.week)}.</p></div>${link('/portal/checkins?week='+latest.week,'Read feedback','secondary small')}</aside>`:'';
}
function clientActionArt(kind) {
  const scene=kind==='Eat'?'eat':kind==='Move'?'move':'coach';
  const drawings={
   eat:'<path d="M12 29h32c-1 12-7 18-16 18S13 41 12 29Z" fill="#f1a16e"/><path d="M15 27c-2-7 2-11 8-9 1-8 10-9 13-2 7-2 10 6 5 11" fill="#aabd79"/><path d="m25 23 5 4m4-8-2 7M11 30h34M19 47h18"/>',
   move:'<path d="m19 33 6-12 6 6 9 1M25 21l6-6M25 31l8 8-3 9M24 32l-8 10H9"/><circle cx="34" cy="9" r="4" fill="#f1a16e"/><path d="M8 18h8M6 25h7M41 40h7" stroke="#8b9d5e"/>',
   coach:'<path d="M9 14c0-5 5-8 12-8h14c7 0 12 4 12 10v10c0 6-5 10-12 10H23L12 45l1-13c-3-2-4-5-4-9Z" fill="#efd1b7"/><path d="M19 18h18M19 25h12"/><path d="m35 42 4 4 8-9" stroke="#597446"/>'
  };
  return `<span class="client-action-symbol client-action-illustration client-action-${scene}" aria-hidden="true"><svg viewBox="0 0 56 56" width="56" height="56" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" focusable="false">${drawings[scene]}</svg></span>`;
}
function dailyFocusItems(items,entries,options) {
  const remaining=items.filter(i=>!entries.some(e=>sameActivity(e,i,options.date)));
  const ordered=[...remaining.filter(i=>i.kind==='workout'),...remaining.filter(i=>i.kind!=='workout')];
  return {first:ordered.slice(0,3),more:ordered.slice(3),logged:items.filter(i=>entries.some(e=>sameActivity(e,i,options.date)))};
}
function clientWeekDate(week) {
 const label=validCalendarDate(week)?new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(week+'T12:00:00Z')):week;
 return `<time datetime="${esc(week)}">${esc(label)}</time>`;
}
function clientHasFeedback(checkin) {
 return Boolean(checkin.feedback?.trim());
}
function clientCheckinHistory(c,selectedWeek='') {
 const ready=clientHasFeedback(c), selected=c.week===selectedWeek;
 const choices=c.reflection&&typeof checkinReflectionSummary==='function'
  ? `<details class="checkin-choice-disclosure"><summary>Your choices · ${esc(c.reflection.goal?.label||'Your focus')}</summary>${checkinReflectionSummary(c.reflection)}</details>` : '';
 const notes=[c.notes,c.measurements].filter(Boolean).map(note=>`<p class="pre">${esc(note)}</p>`).join('');
 return `<article class="card checkin-history"${selected?' data-selected-week="true"':''}>
  <div class="row"><div>${selected?'<span class="checkin-selected-label">Selected week</span>':''}<h3>Week of ${clientWeekDate(c.week)}</h3></div>
  <span class="pill" data-feedback="${ready?'ready':'waiting'}">${ready?'Feedback ready':'Saved'}</span></div>
  <div class="reply" data-feedback="${ready?'ready':'waiting'}"><strong>${ready?'Alex’s feedback':'Awaiting Alex’s feedback'}</strong>${ready?`<p class="pre">${esc(c.feedback)}</p>`:'<p>Your check-in is saved. Alex can now take a look.</p>'}</div>
  <h4 class="checkin-reflection-label">Your reflection</h4><p class="pre checkin-reflection">${esc(c.progress)}</p>${choices}
  <p class="micro checkin-energy">Energy you reported <strong>${esc(c.energy)}<span>/5</span></strong></p>
  ${notes?`<details><summary>Your optional notes</summary>${notes}</details>`:''}</article>`;
}
function clientCheckinArchive(entries) {
 if(!entries.length)return '';
 const row=c=>`<li><a href="#/portal/checkins?week=${encodeURIComponent(c.week)}">
  <span>Week of ${clientWeekDate(c.week)}<small>${clientHasFeedback(c)?'Alex has replied':'Awaiting feedback'}</small></span><span aria-hidden="true">→</span></a></li>`;
 const list=rows=>`<ul class="checkin-week-list">${rows.map(row).join('')}</ul>`;
 const older=entries.slice(4);
 return `<nav aria-label="Earlier saved check-ins"><h3>Other saved weeks</h3>${list(entries.slice(0,4))}
  ${older.length?`<details class="checkin-older"><summary>More saved weeks (${older.length})</summary>${list(older)}</details>`:''}</nav>`;
}
function clientSavedCheckin(saved) {
 return `<section class="checkin-saved" tabindex="-1" aria-label="Your saved check-in">${clientCheckinHistory(saved,saved.week)}</section>`;
}
function clientCheckinHistoryPanel(checkins,saved) {
 const sorted=[...checkins].sort((a,b)=>b.week.localeCompare(a.week));
 if(!sorted.length)return '<p class="muted">Your saved check-ins and Alex’s replies will appear here.</p>';
 const featured=saved||sorted[0];
 const latest=saved?'':`<h3>Last saved check-in</h3>${clientCheckinHistory(featured)}`;
 return latest+clientCheckinArchive(sorted.filter(entry=>entry!==featured));
}
function unavailableCheckinWeek(week,thisWeek,saved) {
 const monday=validCalendarDate(week)&&new Date(week+'T12:00:00Z').getUTCDay()===1;
 if(monday&&(week<=thisWeek||saved))return '';
 return empty('Choose a check-in week.',monday?'This week hasn’t started yet.':'This link needs the Monday when the week began.',
  link('/portal/checkins','Open this week','secondary'));
}
function clientWeekNavigation(week,thisWeek) {
 return `<nav class="actions checkin-week-links" aria-label="Check-in weeks">
  ${link('/portal/checkins?week='+dateShift(week,-7),'Previous week','secondary small')}
  ${week<thisWeek?link('/portal/checkins?week='+dateShift(week,7),'Next week','secondary small'):''}
  ${week!==thisWeek?link('/portal/checkins','Back to this week','secondary small'):''}</nav>
  <details class="checkin-week-picker"><summary>Jump to a week</summary><form data-week-picker>
   <label>Pick any day in the week<input type="date" name="chosen_day" min="0001-01-01" max="${esc(dateShift(thisWeek,6))}" value="${esc(week)}" required></label>
   <button class="secondary small" type="submit">Open week</button></form></details>`;
}
function clientCheckinsPage(d) {
 if(typeof clientVisualCheckinsPage==='function')return clientVisualCheckinsPage(d);
 const thisWeek=checkinMonday(d.user.profile?.timezone),week=query().get('week')||thisWeek;
 const saved=d.checkins.find(c=>c.week===week),active=d.requests.some(r=>r.active&&r.kind==='coaching'&&!['withdrawn','declined'].includes(r.status));
 const unavailable=unavailableCheckinWeek(week,thisWeek,saved);
 if(unavailable)return unavailable;
 const weekLinks=active||saved?clientWeekNavigation(week,thisWeek):'';
 const editor=saved?clientSavedCheckin(saved):!active?empty('Start with a conversation.','Weekly check-ins open when Alex activates your coaching service.',link('/portal/requests','View my requests','secondary')):`<div class="card checkin-editor"><span class="eyebrow">A moment to reflect · week of <span data-checkin-week>${esc(week)}</span></span><h3>Your week, in your words.</h3><p>A sentence is enough. Start with whichever feels useful:</p><ul class="checkin-prompts"><li><span aria-hidden="true">✦</span> A small win</li><li><span aria-hidden="true">〰</span> A tricky moment</li><li><span aria-hidden="true">💬</span> Something to ask</li></ul>${form('checkin',`<label>How did training or your plan feel?<textarea name="progress" required maxlength="4000" rows="4"></textarea></label>`+select('energy','How was your energy this week?',[["",'Choose how it felt'],[1,'1 · Low'],[2,'2 · A little low'],[3,'3 · Steady'],[4,'4 · Good'],[5,'5 · High']],'').replace('<select name="energy">','<select name="energy" required>')+`<details class="checkin-options"><summary>Choose a different week or add a little more (optional)</summary>${field('week','Week starting (Monday)',week,'date','required')}${area('notes','Anything you’d like Alex to know?','',false).replace('<textarea name="notes"','<textarea maxlength="4000" name="notes"')}${area('measurements','Optional measurements','',false).replace('<textarea name="measurements"','<textarea maxlength="1000" name="measurements"')}</details><p class="micro checkin-privacy"><span aria-hidden="true">↗</span> Shared privately with Alex only when you send your check-in.</p>`,'Send check-in')}</div>`;
 return `<div class="checkin-page-heading"><span class="client-action-symbol" aria-hidden="true">💬</span><div><h2>How’s it going?</h2><p>Big wins, small steps, a tricky week — all welcome.</p></div></div><div class="checkin-layout"><section class="checkin-compose" aria-label="Your weekly check-in">${editor}${weekLinks}</section><section class="checkin-replies" aria-label="Check-in history and feedback">${clientCheckinHistoryPanel(d.checkins,saved)}${animatedArtwork('rest','checkin-art')}</section></div>`;
}

document.addEventListener('submit',event=>{
 const picker=event.target;
 if(!picker.matches?.('form[data-week-picker]'))return;
 event.preventDefault();
 const day=picker.elements.chosen_day;
 if(!picker.reportValidity()||!validCalendarDate(day.value))return;
 const weekday=new Date(day.value+'T12:00:00Z').getUTCDay();
 navigate('/portal/checkins?week='+dateShift(day.value,-((weekday+6)%7)));
});
