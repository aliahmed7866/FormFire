/* Private next steps for the coach. Dates are calendar dates, never UTC deadlines. */
function followupToday(){
 const zone=session.user?.profile?.timezone||'Europe/London';
 try{return new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
 catch{return new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
}
function followupDate(day){return new Intl.DateTimeFormat('en-GB',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'}).format(new Date(day+'T12:00:00Z'));}
function followupDue(day){const today=followupToday();return day===today?'Due today':day<today?'Due '+followupDate(day):'Planned for '+followupDate(day);}
function coachFollowupPanel(c,d){
 const step=(d.followups||[]).find(f=>f.user_id===c.id),expanded=query().get('client')===c.id&&query().get('followup')==='1';
 const hidden=`<input type="hidden" name="user_id" value="${esc(c.id)}"><input type="hidden" name="id" value="${esc(step?.id||'')}"><input type="hidden" name="version" value="${step?.version||1}">`;
 const editor=form('followup-save',hidden+`<input type="hidden" name="idempotency_key" value="${crypto.randomUUID()}">`+area('title','Your next step',step?.title||'',true).replace('name="title"','name="title" maxlength="300"')+field('due_on','Follow-up date',step?.due_on||followupToday(),'date','required')+'<p class="micro">Private to administrators. Saving this does not send a message or change the client’s plan.</p>',step?'Save follow-up':'Save next step');
 return `<details class="coach-followup" ${expanded?'open':''}><summary>Next follow-up${step?' · '+esc(followupDue(step.due_on)):''}</summary>${step?`<p class="coach-followup-title">${esc(step.title)}</p><div class="actions">${form('followup-state',hidden+'<input type="hidden" name="action" value="done">','Mark done')}</div><details><summary>Change date or next step</summary>${editor}</details><details><summary>Cancel this follow-up</summary><p class="micro">Keep it in the history as cancelled. The client’s service and plans stay as they are.</p>${form('followup-state',hidden+'<input type="hidden" name="action" value="cancelled">','Cancel follow-up')}</details>`:editor}<details class="followup-history" data-followup-history="${esc(c.id)}"><summary>Previous follow-ups</summary><div data-followup-history-body></div></details></details>`;
}
function ownerFollowupTasks(d){
 const today=followupToday(),items=(d.followups||[]).map(f=>({key:'followup:'+f.id,group:'coaching',kind:'followup',client:typeof coachClientName==='function'?coachClientName(d,f.user_id,(d.clients||[]).find(c=>c.id===f.user_id)?.name):(d.clients||[]).find(c=>c.id===f.user_id)?.name||'Client',title:f.title,detail:followupDue(f.due_on),date:f.due_on,priority:1.5,href:'/admin/clients?client='+encodeURIComponent(f.user_id)+'&followup=1',action:'Review next step'}));
 return {due:items.filter(i=>i.date<=today),upcoming:items.filter(i=>i.date>today)};
}
async function submitFollowupForm(kind,b,f){
 const destination=location.hash.slice(1)||'/admin/clients?client='+encodeURIComponent(b.user_id)+'&followup=1';
 await saveFormTask(f,{write:()=>kind==='followup-state'?api('/admin/followups/'+encodeURIComponent(b.id),'PUT',{version:Number(b.version),action:b.action}):b.id?api('/admin/followups/'+encodeURIComponent(b.id),'PUT',{version:Number(b.version),action:'edit',title:b.title,due_on:b.due_on}):api('/admin/clients/'+encodeURIComponent(b.user_id)+'/followups','POST',{title:b.title,due_on:b.due_on,idempotency_key:b.idempotency_key}),destination,success:kind==='followup-state'?(b.action==='done'?'Follow-up marked done.':'Follow-up cancelled.'):'Your next step is saved.',confirmation:'The follow-up is saved. Your other edits are still here.',linkLabel:'Open saved follow-up',unconfirmed:'The follow-up save was not confirmed. Open the client record before retrying.'});
}
async function loadFollowupHistory(panel,offset=0){
 const body=panel.querySelector('[data-followup-history-body]'),owner=session.user?.id,epoch=workspaceDataEpoch,request=Symbol();
 panel.followupRequest=request;body.innerHTML='<p role="status">Loading previous follow-ups…</p>';
 const current=()=>panel.isConnected&&session.user?.role==='admin'&&owner===session.user.id&&epoch===workspaceDataEpoch&&panel.followupRequest===request;
 try{
  const data=await api('/admin/clients/'+encodeURIComponent(panel.dataset.followupHistory)+'/followups?offset='+offset);
  if(!current())return;
  body.innerHTML=`${data.entries.length?`<ol class="followup-history-list">${data.entries.map(f=>`<li><strong>${esc(f.title)}</strong><p>${esc(f.status==='done'?'Done':'Cancelled')} · due ${esc(followupDate(f.due_on))}</p><small>${esc(ownerSavedTime(f.completed_at))}</small></li>`).join('')}</ol>`:'<p class="micro">Finished and cancelled follow-ups will appear here.</p>'}<div class="actions">${offset?`<button type="button" class="secondary small" data-followup-page="${Math.max(0,offset-20)}">Newer steps</button>`:''}${data.has_more?`<button type="button" class="secondary small" data-followup-page="${offset+20}">Older steps</button>`:''}</div>`;
 }catch(error){if(current())body.innerHTML=`<p class="error" role="alert">${esc(error.message)}</p><button type="button" class="secondary small" data-followup-page="${offset}">Try again</button>`;}
}
document.addEventListener('toggle',event=>{const panel=event.target;if(panel.matches?.('[data-followup-history]')&&panel.open)loadFollowupHistory(panel);},true);
document.addEventListener('click',event=>{const button=event.target.closest?.('[data-followup-page]');if(button)loadFollowupHistory(button.closest('[data-followup-history]'),Number(button.dataset.followupPage));});
