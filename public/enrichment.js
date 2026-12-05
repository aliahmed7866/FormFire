/* Everyday client tools and a focused coaching inbox. */
function clientRequestStartAction(){
 const available=(!session.availability?.mode||session.availability.mode==='open')&&session.website?.mode!=='portfolio';
 return link(available?'/work':'/portal/contact',available?'New request':'Contact Alex','small secondary');
}
function clientRequestState(r){
 if(['withdrawn','declined'].includes(r.status))return {group:'closed',copy:'This request is closed. Your answers and updates are kept for reference.',action:'View record'};
 if(r.kind==='chef'){
  const bookings={
   cancelled:{group:'current',copy:'The booking is cancelled. Any refund is recorded separately.',action:'View booking record'},
   proposed:{group:'attention',copy:'Alex’s proposal is ready for you to review. The booking is not confirmed yet.',action:'Review proposal'},
   accepted:{group:'current',copy:'You’ve accepted the proposal. Alex still needs to confirm the booking.',action:'View proposal'},
   confirmed:{group:'current',copy:'Your booking is confirmed. Keep the agreed details close to hand.',action:'View booking'}
  };
  if(bookings[r.booking_status])return bookings[r.booking_status];
 }
 if(r.status==='awaiting_client_response')return {group:'attention',copy:'Alex has a question for you. Open the request to read the saved updates.',action:'View next step'};
 if(r.kind==='chef')return {group:'current',copy:'Alex will review your gathering and agree the details with you.',action:'View enquiry'};
 if(r.active)return {group:'current',copy:'Your coaching is active. Agreed updates stay together here.',action:'View request'};
 if(r.status==='approved')return {group:'current',copy:'Your request is approved; the coaching service is not currently active.',action:'View next step'};
 return {group:'current',copy:r.status==='under_review'?'Alex is reviewing your request. You can read or add an agreed update.':'Your request is saved for Alex to review.',action:'View request'};
}
function clientRequestsPage(requests){
 if(!requests.length)return requestCards(requests);
 const groups={attention:[],current:[],closed:[]};
 // Keep saved ordering within each group; this only changes how records are presented.
 for(const request of requests)groups[clientRequestState(request).group].push(request);
 return `${groups.attention.length?`<section class="client-request-group client-request-attention" aria-labelledby="request-attention-heading"><h3 id="request-attention-heading">Your next step <span class="pill">${groups.attention.length}</span></h3>${requestCards(groups.attention)}</section>`:''}${groups.current.length?`<section class="client-request-group" aria-labelledby="request-current-heading"><h3 id="request-current-heading">${groups.attention.length?'Other requests':'Your current requests'}</h3>${requestCards(groups.current)}</section>`:''}${groups.closed.length?`<details class="client-request-history" ${groups.attention.length||groups.current.length?'':'open'}><summary>Closed requests (${groups.closed.length})</summary><p class="micro">Your saved details and updates are still here.</p>${requestCards(groups.closed)}</details>`:''}`;
}
function requestNextStep(r,isAdmin=false){
 let heading='What happens next',copy;
 if(['withdrawn','declined'].includes(r.status)){heading='This request is closed';copy='Its details and history are kept here for reference. Start a new enquiry if you would like to discuss something else.';}
 else if(r.kind==='chef'){
  const messages={enquiry:isAdmin?'Review the gathering details, then agree the menu, date and price before sending a proposal.':'Alex will review your gathering and agree the details with you. This enquiry is not a confirmed booking.',proposed:isAdmin?'The proposal is waiting for the client to review and accept. Acceptance and booking confirmation are separate.':'Read the proposal below. Accept it only when you are happy with the details; confirmation is a separate step.',accepted:isAdmin?'Check the agreed requirements and payment record, then confirm the booking.':'Your proposal is accepted. Alex will confirm the booking once its requirements are met.',confirmed:'The booking is confirmed. Keep the agreed proposal here as your reference.',cancelled:'The booking is cancelled. Any payment refund is recorded separately.'};copy=messages[r.booking_status]||messages.enquiry;if(r.status==='awaiting_client_response'&&!['proposed','accepted','confirmed','cancelled'].includes(r.booking_status))copy=isAdmin?'You are waiting for the client to respond. Keep agreed details in this request.':'Alex has a question for you. Read the saved updates below and use the available contact options.';
 }else if(r.active)copy=isAdmin?'The service is active. Publish the agreed plan so the client can follow it, then review their check-ins.':'Your service is active. Published plans, your activity and check-ins stay in your space.';
 else if(r.status==='approved')copy=isAdmin?'The request is approved. Record the agreed package below and explicitly choose Activate service when onboarding is ready.':'Your request is approved, but the service is not currently active. Alex can activate it once the package and onboarding are agreed.';
 else if(r.status==='awaiting_client_response')copy=isAdmin?'You are waiting for a client reply. If you discuss it elsewhere, keep agreed package or booking changes in this app.':'Alex has a question for you. Use WhatsApp below when available, then save agreed details in this request.';
 else copy=isAdmin?(r.status==='submitted'?'Read the short enquiry, then choose Start / resume review. Discuss missing details on WhatsApp and record the outcome here.':'Discuss what the client needs, then approve or decline the request. Approval alone does not activate a service.'):'Your request is saved. Alex will review it and agree the next step with you. Use the contact options below for a chat and save agreed updates here.';
 return `<div class="notice request-next-step"><strong>${heading}</strong><p>${esc(copy)}</p></div>`;
}
function clientNextStep(d) {
  if(!d.user.verified)return ['Verify your account','Use the verification code from the local test outbox to get started.','/verify'];
  const waiting=d.requests.find(r=>r.status==='awaiting_client_response');
  if(waiting)return ['Alex has a question for you','Open your request and agree the next step on WhatsApp when available.','/request/'+waiting.id];
  if(currentActivePlans(d).length)return ['Make a little time for you.','Your current plans are ready. Start with what fits today.','/portal/today'];
  if(d.requests.some(r=>r.active))return ['A plan is taking shape.','Your service is active. Alex will share your plan here when it is ready.','/portal/requests'];
  if(d.requests.some(r=>!['withdrawn','declined'].includes(r.status)))return ['You’ve made a start.','Follow your request and save agreed next steps with Alex.','/portal/requests'];
  return ['Let’s find your starting point.','Tell Alex what you’re working towards. You don’t need to have it all figured out.','/work'];
}
function clientOverview(d) {
  const plans=currentActivePlans(d),[title,copy,target]=clientNextStep(d);
  return `<div class="stats"><div class="stat"><strong>${d.requests.filter(r=>!['withdrawn','declined'].includes(r.status)).length}</strong><small>Open requests</small></div><div class="stat"><strong>${d.requests.filter(r=>r.active).length}</strong><small>Active services</small></div><div class="stat"><strong>${plans.length}</strong><small>Current plans</small></div></div><div class="card highlight next-step">${artwork('rhythm')}<div class="next-step-copy"><span class="eyebrow">Your next useful step</span><h2>${esc(title)}</h2><p>${esc(copy)}</p>${link(target,'Take the next step ↗','secondary')}</div></div>
  ${d.user.verified?`<div class="everyday-links"><a href="#/portal/today"><span class="eyebrow">01 / Move</span><h3>Your day, your pace.</h3><p>Open your workouts and record how it went.</p><span>Open Today ↗</span></a><a href="#/portal/shopping"><span class="eyebrow">02 / Eat</span><h3>Good food starts here.</h3><p>Your shopping list and recipes, together.</p><span>Shop & prepare ↗</span></a><a href="#/portal/checkins"><span class="eyebrow">03 / Reflect</span><h3>A little catch-up.</h3><p>Tell Alex about the week you actually had.</p><span>Weekly check-in ↗</span></a></div>`:''}<div class="card"><h3>Make it yours.</h3><p>Your goals, your food and the moments that show how far you’ve come.</p><div class="actions">${link('/portal/progress','My progress ↗','secondary small')}${link('/portal/nutrition','Food diary ↗','secondary small')}${link('/portal/recipes','Find something delicious ↗','secondary small')}</div></div><h2>Your requests</h2>${requestCards(d.requests.slice(0,3))}`;
}
function clientPlans(d) {
  const current=currentActivePlans(d),ids=new Set(current.map(a=>a.id)),history=d.assignments.filter(a=>!ids.has(a.id));
  return `<div class="row"><div><h2>Made for your week.</h2><p class="muted">Your latest plans for active services. Each published version stays intact.</p></div>${link('/portal/shopping','Shop & prepare ↗','secondary small')}</div><div class="grid">${planCards(current)}</div>${history.length?`<details class="plan-history"><summary>Previous plans & paused services (${history.length})</summary><p class="micro">Keep these for reference. Today and your shopping list use current plans for active services.</p><div class="grid">${planCards(history,[])}</div></details>`:''}<details class="card client-programme-discovery"><summary>Explore optional training programmes</summary><h3>A little structure. Your own pace.</h3><p>Explore a walk/run companion or a strength foundation, with source notes and saved session records. These are separate from the plans Alex publishes for you.</p>${link('/portal/programmes','Explore training programmes →','secondary')}</details>`;
}
function shoppingCard(list) {
  const count=list.purchased.length;
  return `<section class="card shopping-card" data-shopping-card="${esc(list.assignment_id)}" data-revision="${list.revision}"><div class="row"><div><span class="eyebrow">Your meal plan · Version ${list.version}</span><h3>${esc(list.title)}</h3></div>${starterBadge(list.is_demo)}</div><p class="micro">Alex’s list, one item per line. Check the quantities against your agreed servings.</p><p data-shopping-count role="status">${count} of ${list.items.length} picked up</p><div class="error" role="alert"></div>${list.items.length?`<div class="shopping-items">${list.items.map((item,i)=>`<label class="shopping-item ${list.purchased.includes(i)?'picked-up':''}"><input type="checkbox" data-shopping-item="${i}" ${list.purchased.includes(i)?'checked':''}><span>${esc(item)}</span></label>`).join('')}</div><div class="actions"><button type="button" class="secondary small" data-shopping-reset ${count?'':'disabled'}>Start a fresh shop</button><button type="button" class="secondary small" data-shopping-download>Download list</button>${link('/plan/'+list.assignment_id,'Full meal plan ↗','secondary small')}</div>`:empty('The list is still to come.','Open your meal plan for recipes and ask Alex to add a shopping list.',link('/plan/'+list.assignment_id,'Open meal plan','secondary small'))}</section>`;
}
async function shoppingPage(d) {
  if(d.user.role==='admin')return '<div class="notice">Shopping checklists belong to clients. Use Plan studio to prepare their lists.</div>';
  if(!d.user.verified)return '<div class="notice">Verify your account to open your shopping list. <a href="#/verify">Enter your code →</a></div>';
  const {lists}=await api('/shopping');
  const meals=currentActivePlans(d).filter(a=>a.kind==='meal');
  return `<div class="shopping-heading"><div><span class="eyebrow">A little preparation. A lot to enjoy.</span><h2>From the shops<br><span class="serif">to your table.</span></h2><p>Pick up what you need, then make something you’ll look forward to.</p><p class="micro">Ticks save to your account. Start a fresh shop whenever you need; a new plan version gets a new list.</p></div>${artwork('eat','shopping-art')}</div>${lists.length?`<div class="shopping-layout"><div>${lists.map(shoppingCard).join('')}</div><aside class="prep-sidebar"><span class="eyebrow">Make it your own</span><h3>A calmer start<br>in the kitchen.</h3><ol><li>Check what you already have.</li><li>Read your recipe and serving notes.</li><li>Keep any agreed substitutions in view.</li></ol><p>Something doesn’t suit you? Ask Alex through your request before changing your plan.</p>${link('/portal/requests','Ask Alex ↗','secondary small')}</aside></div><section class="prep-recipes"><div class="section-top"><div><span class="eyebrow">Next up / The good bit</span><h2>What’s cooking?</h2></div></div><p class="muted">Your published recipes and personal serving notes, ready when you are.</p>${meals.map(a=>`<h3>${esc(a.title)} · Version ${a.version}</h3>${(a.snapshot.meals||[]).map(m=>`<details><summary>${esc(m.day)} · ${esc(m.slot)} · ${esc(m.recipe.title)}</summary><p><strong>For you:</strong> ${Number.isFinite(m.quantity)?esc(m.quantity)+' recipe serving(s). ':''}${esc(m.servings)}</p>${m.notes?`<p class="pre">${esc(m.notes)}</p>`:''}${recipeView(m.recipe)}</details>`).join('')}${(a.snapshot.recipes||[]).filter(r=>!(a.snapshot.meals||[]).some(m=>m.recipe.id===r.id)).map(r=>`<details><summary>${esc(r.title)}</summary>${recipeView(r)}</details>`).join('')}`).join('')}</section>`:empty('Good food is on the way.','Your shopping list will appear when Alex publishes a meal plan for an active service.',link('/portal/requests','View your requests','secondary small'))}`;
}
function inboxMatches(r,search,status,kind) {
  const needsReview=['submitted','under_review'].includes(r.status);
  const text=[r.client_name,r.service_title].map(v=>String(v||'')).join(' ').toLowerCase(),words=search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return (words.every(word=>text.includes(word)))&&(!kind||r.kind===kind)&&(!status||(status==='attention'?needsReview:r.status===status));
}
function adminInbox(d) {
  const requested=query().get('status')||'',statuses=['attention','submitted','under_review','awaiting_client_response','approved','declined','withdrawn'],status=statuses.includes(requested)?requested:'';
  const selected=query().get('kind')||'',kind=['coaching','chef'].includes(selected)?selected:'';
  // Names stay out of URLs; search is local to the signed-in page.
  const rows=d.requests.filter(r=>inboxMatches(r,'',status,kind));
  return `<div class="section-top"><div><span class="eyebrow">The coaching inbox</span><h2>People first.<br><span class="serif">One conversation at a time.</span></h2></div></div><div class="inbox-summary"><a href="#/admin/requests?status=attention"><strong>${d.requests.filter(r=>['submitted','under_review'].includes(r.status)).length}</strong><span>Ready for your review</span></a><a href="#/admin/requests?status=awaiting_client_response"><strong>${d.requests.filter(r=>r.status==='awaiting_client_response').length}</strong><span>Waiting for a client</span></a><a href="#/admin/checkins"><strong>${d.checkins.filter(c=>!String(c.feedback||'').trim()).length}</strong><span>Check-ins without feedback</span></a></div><div class="card inbox-filters"><label>Find a client or service<input type="search" data-inbox-search placeholder="Search requests" maxlength="200" autocomplete="off" aria-controls="inbox-results" aria-describedby="inbox-count"></label>${select('inbox-status','Request status',[['','All statuses'],['attention','Ready for review'],...statuses.filter(s=>s!=='attention').map(s=>[s,label(s)])],status)}${select('inbox-kind','Service type',[['','All services'],['coaching','Coaching'],['chef','Private dining']],kind)}<div class="inbox-filter-actions"><button type="button" class="secondary small" data-inbox-reset ${status||kind?'':'hidden'}>Clear filters</button><span class="micro">Search and filters only change this view.</span></div></div><p class="micro" id="inbox-count" role="status" aria-atomic="true">${rows.length} of ${d.requests.length} ${d.requests.length===1?'request':'requests'}</p><div id="inbox-results">${rows.length?requestCards(rows,true):empty(d.requests.length?'Nothing here right now.':'No requests yet.',d.requests.length?'Clear the filters to see your full inbox.':'New enquiries will appear here for you to review.',d.requests.length?'<button type="button" class="secondary small" data-inbox-reset>Show all requests</button>':'')}</div>`;
}
function refreshInbox(remember=true) {
  const search=document.querySelector('[data-inbox-search]')?.value||'',status=document.querySelector('[name="inbox-status"]').value,kind=document.querySelector('[name="inbox-kind"]').value;
  if(remember&&typeof ownerView==='function')ownerView('inbox',{search,status,kind});
  const rows=adminData.requests.filter(r=>inboxMatches(r,search,status,kind));
  document.querySelector('#inbox-results').innerHTML=rows.length?requestCards(rows,true):adminData.requests.length?empty('Nothing matches just yet.','Try another name, service or filter.','<button type="button" class="secondary small" data-inbox-reset>Show all requests</button>'):empty('No requests yet.','New enquiries will appear here for you to review.');
  document.querySelector('#inbox-count').textContent=rows.length+' of '+adminData.requests.length+' '+(adminData.requests.length===1?'request':'requests');
  const reset=document.querySelector('.inbox-filter-actions [data-inbox-reset]');if(reset)reset.hidden=!search.trim()&&!status&&!kind;
}
function applyShoppingState(card,state) {
  card.dataset.revision=String(state.revision);
  const inputs=[...card.querySelectorAll('[data-shopping-item]')];
  for(const input of inputs){input.checked=state.purchased.includes(Number(input.dataset.shoppingItem));input.closest('label').classList.toggle('picked-up',input.checked);}
  card.querySelector('[data-shopping-count]').textContent=state.purchased.length+' of '+inputs.length+' picked up';
  card.querySelector('[data-shopping-reset]').disabled=!state.purchased.length;
}
async function updateShopping(card,input) {
  if(card.dataset.busy)return;
  card.dataset.busy='true';card.setAttribute('aria-busy','true');
  const error=card.querySelector('.error'),controls=[...card.querySelectorAll('input,button')],focus=document.activeElement;
  error.textContent='';controls.forEach(c=>c.disabled=true);
  let state;
  try {
    const payload=input?{revision:Number(card.dataset.revision),item_index:Number(input.dataset.shoppingItem),purchased:input.checked}:{revision:Number(card.dataset.revision)};
    state=await api('/assignments/'+card.dataset.shoppingCard+'/shopping'+(input?'':'/reset'),input?'PUT':'POST',payload);
  }catch(e){
    // A lost response may have committed. Read back before allowing another write.
    if(input)input.checked=!input.checked;
    error.textContent=e.message;
    try {const fresh=await api('/shopping');state=fresh.lists.find(l=>l.assignment_id===card.dataset.shoppingCard);if(!state){error.textContent+=' Open Shop & prepare again to see your current plan.';card.dataset.stale='true';}}
    catch {error.textContent+=' Reload this page to check what was saved.';card.dataset.stale='true';}
  }finally{
    delete card.dataset.busy;card.removeAttribute('aria-busy');
    if(!card.dataset.stale)controls.forEach(c=>c.disabled=false);
    if(state)applyShoppingState(card,state);
    else card.querySelector('[data-shopping-reset]').disabled=![...card.querySelectorAll('[data-shopping-item]')].some(c=>c.checked);
    if(card.dataset.stale)controls.forEach(c=>c.disabled=true);
    if(focus?.isConnected&&!focus.disabled)focus.focus({preventScroll:true});
  }
}
function syncInboxFilters() {
 const params=new URLSearchParams();
 for(const key of ['guest','guest_status'])if(query().has(key))params.set(key,query().get(key));
 for(const key of ['status','kind']){const value=document.querySelector('[name="inbox-'+key+'"]').value;if(value)params.set(key,value);}
 history.replaceState(history.state,'','#'+workspacePath('/admin/requests'+(params.size?'?'+params.toString():'')));
}
function clearInboxFilters() {
 const input=document.querySelector('[data-inbox-search]');if(!input)return;
 input.value='';document.querySelector('[name="inbox-status"]').value='';document.querySelector('[name="inbox-kind"]').value='';refreshInbox();syncInboxFilters();input.focus();
}
document.addEventListener('input',e=>{if(e.target.matches('[data-inbox-search]'))refreshInbox();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&e.target.matches?.('[data-inbox-search]')&&e.target.value){e.preventDefault();e.target.value='';refreshInbox();}});
document.addEventListener('change',e=>{
  if(e.target.matches('[name="inbox-status"],[name="inbox-kind"]')){refreshInbox();syncInboxFilters();}
  if(e.target.matches('[data-shopping-item]'))updateShopping(e.target.closest('[data-shopping-card]'),e.target);
});
document.addEventListener('click',e=>{
  if(e.target.closest('[data-inbox-reset]')){clearInboxFilters();return;}
  const reset=e.target.closest('[data-shopping-reset]');
  if(reset){if(confirm('Clear these ticks for your next shop? Your meal plan stays the same.'))updateShopping(reset.closest('[data-shopping-card]'));return;}
  const download=e.target.closest('[data-shopping-download]');if(!download)return;
  const card=download.closest('[data-shopping-card]'),lines=[...card.querySelectorAll('[data-shopping-item]')].map(i=>(i.checked?'[x] ':'[ ] ')+i.nextElementSibling.textContent);
  const text=card.querySelector('h3').textContent+'\n'+card.querySelector('.eyebrow').textContent+'\n\n'+lines.join('\n')+'\n\nPrepared by Alex. Check quantities against your agreed servings.\n';
  const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='form-fire-shopping-list.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
