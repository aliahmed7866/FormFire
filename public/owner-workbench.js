'use strict';
// View preferences stay in this signed-in tab's memory, never in a URL or persistent storage.
let ownerViewAccount='',ownerViewMemory={};
function clearOwnerViews(){ownerViewAccount='';ownerViewMemory={};}
function ownerView(name,next){
 const account=session.user?.role==='admin'?session.user.id:'';
 if(ownerViewAccount!==account){clearOwnerViews();ownerViewAccount=account;}
 if(!account)return {};
 if(next)ownerViewMemory[name]={...next};
 return ownerViewMemory[name]||{};
}

function ownerSavedTime(value) {
 const text=String(value||''),date=new Date(/(?:Z|[+-]\d{2}:\d{2})$/.test(text)?text:text.replace(' ','T')+'Z');
 return Number.isNaN(date.valueOf())?'Date unavailable':date.toLocaleString('en-GB',{timeZone:'UTC'})+' UTC';
}

// This list is derived from saved records. Opening it never sends a reply or changes a client.
function ownerQueue(d) {
 const {attention,waiting}=coachAttention(d),summary=d.workbench||{},followups=typeof ownerFollowupTasks==='function'?ownerFollowupTasks(d):{due:[],upcoming:[]};
 const items=attention.map(item=>({...item,group:(d.requests||[]).some(r=>r.id===item.id&&r.kind==='chef')?'enquiries':'coaching',key:item.kind+':'+item.id}));
 items.push(...followups.due);
 for(const guest of summary.guests||[])items.push({key:'guest:'+guest.id,group:'enquiries',kind:'review',client:guest.name,title:'Read a guest dining enquiry',detail:guest.guests+' guests · reply from your email app',date:guest.created_at,priority:2,href:'/admin/requests?guest='+encodeURIComponent(guest.id),action:'Open enquiry'});
 if(summary.guest_count>(summary.guests||[]).length)items.push({key:'guest-more',group:'enquiries',kind:'review',title:'More guest dining enquiries',detail:(summary.guest_count-summary.guests.length)+' more saved enquiries',date:'',priority:2,href:'/admin/requests?guest_status=new',action:'Open all enquiries'});
 for(const invoice of d.invoices||[])if(invoice.outstanding_minor>0)items.push({key:'invoice:'+invoice.id,group:'money',kind:'money',client:invoice.client_name,title:'Review an outstanding balance',detail:money(invoice.outstanding_minor,invoice.currency)+' · '+invoice.description,date:invoice.created_at,priority:5,href:'/admin/money?invoice='+encodeURIComponent(invoice.id),action:'Review invoice'});
 if(summary.website_draft)items.push({key:'website',group:'website',kind:'content',title:'Review your website draft',detail:'Saved changes are waiting for you to publish.',date:'',priority:6,href:'/admin/website',action:'Preview & edit'});
 for(const creation of summary.creations||[])items.push({key:'creation:'+creation.id,group:'website',kind:'content',title:creation.title,detail:'Creation with unpublished changes',date:creation.updated_at,priority:6,href:'/admin/creations?edit='+encodeURIComponent(creation.id),action:'Review creation'});
 if(summary.creation_count>(summary.creations||[]).length)items.push({key:'creation-more',group:'website',kind:'content',title:'More creations to review',detail:(summary.creation_count-summary.creations.length)+' more drafts in your studio',date:'',priority:6,href:'/admin/creations',action:'Open studio'});
 if(summary.policies_draft)items.push({key:'policies',group:'website',kind:'content',title:'Review your business policy draft',detail:'Review the wording before publishing in Workspace care.',date:'',priority:6,href:'/admin/operations?section=policies',action:'Review policies'});
 const deletions=(d.account_requests||[]).filter(r=>r.kind==='deletion'&&r.status==='requested');
 if(deletions.length)items.push({key:'deletion',group:'care',kind:'care',title:'Review account deletion requests',detail:deletions.length+' awaiting your review',date:'',priority:3,href:'/admin/operations?section=deletion',action:'Open workspace care'});
 items.sort((a,b)=>a.priority-b.priority||String(a.date||'').localeCompare(String(b.date||''))||a.key.localeCompare(b.key));
 return {items,waiting,upcoming:followups.upcoming};
}
const ownerTaskPreviewCount=6;
function ownerRemainingLabel(total){const remaining=Math.max(0,total-ownerTaskPreviewCount);return `Show remaining ${remaining} ${remaining===1?'task':'tasks'}`;}
function ownerTaskRow(item,index=-1) {
 const search=[item.client,item.title,item.detail].filter(Boolean).join(' ').toLowerCase();
 const names={coaching:'Coaching',enquiries:'Dining',money:'Money',website:'Website',care:'Workspace care'};
 return `<li class="owner-task" data-owner-task${index>=ownerTaskPreviewCount?' hidden':''} data-group="${esc(item.group)}" data-search="${esc(search)}"><div class="owner-task-copy"><span class="owner-task-category">${names[item.group]||'Coaching'}</span><h4>${esc(item.title)}</h4><p>${item.client?`<strong>${esc(item.client)}</strong> · `:''}${esc(item.detail||'')}</p>${item.date&&!['checkin','followup'].includes(item.kind)?`<small>${esc('Saved '+ownerSavedTime(item.date))}</small>`:''}</div>${link(item.href,item.action,'secondary small')}</li>`;
}
function ownerWorkbench(d) {
 const {items,waiting,upcoming}=ownerQueue(d),summary=d.workbench||{},active=coachActiveClientCount(d),first=items[0];
 const groups=[['all','Everything'],['coaching','Coaching'],['enquiries','Dining'],['money','Money'],['website','Website'],['care','Workspace care']];
 const today=new Date().toISOString().slice(0,10),bookings=(d.requests||[]).filter(r=>r.kind==='chef'&&r.booking_status==='confirmed'&&r.details?.date>=today).sort((a,b)=>a.details.date.localeCompare(b.details.date));
 return `<section class="owner-today"><div><span class="eyebrow">A little focus. More time for people.</span><h2>Let’s make room<br>for <span class="serif">the good work.</span></h2><p>Your saved requests, client follow-ups and website drafts, brought together.</p><div class="owner-start">${first?`<p><span class="owner-next-label">Up next</span><strong>${esc(first.title)}</strong>${first.client?`<span>${esc(first.client)}</span>`:''}</p>${link(first.href,first.action,'lime')}`:link('/admin/creations?edit=new','Add a creation','secondary')}</div></div><img class="owner-chef-mascot" src="/art-chef-mascot.webp" alt="" width="640" height="960" decoding="async"></section>
 <div class="owner-metrics"><a href="#/admin/checkins?status=pending"><strong>${(d.checkins||[]).filter(c=>!coachHasFeedback(c)).length}</strong><span>Check-ins to reply to</span></a><a href="#/admin/requests?status=attention&guest_status=new"><strong>${(d.requests||[]).filter(r=>['submitted','under_review'].includes(r.status)).length+(summary.guest_count||0)}</strong><span>Enquiries to review</span></a><a href="#/admin/clients"><strong>${active}</strong><span>Active coaching clients</span></a></div>
 <section class="card owner-queue" data-owner-expanded="false"><div class="row"><div><span class="eyebrow">Start where you’re needed</span><h3>Your next useful steps</h3></div><button type="button" class="secondary small" data-action="retry-page">Refresh tasks</button></div><p class="micro">Check-ins and due follow-ups come first. Open any task to review it.</p>
 <div class="owner-queue-tools"><label>Find a task<input type="search" data-owner-search placeholder="Client, creation or invoice" autocomplete="off" aria-controls="owner-task-list"></label><label>Show<select data-owner-group>${groups.map(([value,title])=>`<option value="${value}">${title} (${value==='all'?items.length:items.filter(i=>i.group===value).length})</option>`).join('')}</select></label><button type="button" class="secondary small" data-owner-clear hidden>Clear filters</button></div>
 <p class="micro" data-owner-count role="status" aria-atomic="true">${items.length>ownerTaskPreviewCount?'Showing '+ownerTaskPreviewCount+' of '+items.length+' tasks':items.length+' '+(items.length===1?'task':'tasks')+' to review'}</p><ul id="owner-task-list" class="owner-task-list">${items.map(ownerTaskRow).join('')}</ul><button type="button" class="secondary owner-task-more" data-owner-more aria-expanded="false" aria-controls="owner-task-list" ${items.length<=ownerTaskPreviewCount?'hidden':''}>${ownerRemainingLabel(items.length)}</button><div data-owner-empty ${items.length?'hidden':''}>${empty(items.length?'No tasks match these filters.':'A little breathing room.',items.length?'Try a different name or choose Everything.':'There are no tasks awaiting review in this list.')}</div><p class="micro owner-queue-note">${summary.generated_at?'Updated '+esc(ownerSavedTime(summary.generated_at))+'. ':''}Opening a task never sends, charges or publishes anything.</p></section>
 ${upcoming.length?`<details class="card owner-upcoming-followups"><summary>Upcoming client follow-ups (${upcoming.length})</summary><p class="micro">These move into your task list on their planned date when you open or refresh the overview. No notifications or messages are sent.</p><ul class="coach-queue">${upcoming.map(coachQueueRow).join('')}</ul></details>`:''}
 ${waiting.length?`<details class="card"><summary>Waiting for a client response (${waiting.length})</summary><p>These are separate from your action list. An accepted proposal still needs your review.</p><ul class="coach-queue">${waiting.map(coachQueueRow).join('')}</ul></details>`:''}
 ${summary.guest_contacted_count?`<section class="card"><h3>Dining follow-ups (${summary.guest_contacted_count})</h3><p>You marked these guest enquiries as contacted. Check for replies in your email app, then close or reopen the enquiry when ready.</p>${link('/admin/requests?guest_status=contacted','Review contacted enquiries','secondary small')}</section>`:''}
 ${bookings.length?`<section class="card"><h3>Next confirmed gatherings</h3><ul class="coach-queue">${bookings.slice(0,3).map(r=>coachQueueRow({kind:'booking',client:r.client_name,title:r.details.date,detail:r.service_title,href:'/request/'+encodeURIComponent(r.id),action:'View booking'})).join('')}</ul></section>`:''}
 <div class="owner-tool-grid"><section class="card"><span class="eyebrow">Your people</span><h3>Keep their week moving.</h3><p>Find a client, pick up a conversation or prepare an agreed plan.</p><div class="actions">${link('/admin/clients','Find a client','secondary small')}${link('/admin/plans?view=publish','Publish a plan','secondary small')}</div></section><section class="card"><span class="eyebrow">Your website</span><h3>Make it feel like you.</h3><p>Update your words, showcase your work and choose what visitors see.</p><div class="actions">${link('/admin/creations?edit=new','Add a creation','secondary small')}${link('/admin/website','Edit website','secondary small')}${link('/admin/site-mode','Website mode','secondary small')}${link('/admin/setup','Launch checklist','secondary small')}</div></section></div>`;
}
function filterOwnerTasks(remember=true) {
 const input=document.querySelector('[data-owner-search]');if(!input)return;
 const group=document.querySelector('[data-owner-group]').value,words=input.value.trim().toLowerCase().split(/\s+/).filter(Boolean),rows=[...document.querySelectorAll('[data-owner-task]')];
 const queue=input.closest('.owner-queue'),expanded=queue?.dataset.ownerExpanded==='true',filtered=group!=='all'||words.length>0;
 if(remember)ownerView('tasks',{search:input.value,group,expanded});
 let matched=0,visible=0;
 // Searching covers the whole list, including tasks outside the short preview.
 for(const row of rows){
  const matches=(group==='all'||row.dataset.group===group)&&words.every(word=>row.dataset.search.includes(word));
  row.hidden=!matches||(!filtered&&!expanded&&matched>=ownerTaskPreviewCount);
  if(matches)matched++;
  if(!row.hidden)visible++;
 }
 document.querySelector('[data-owner-count]').textContent=filtered?`${matched} of ${rows.length} ${rows.length===1?'task':'tasks'} match`:
  visible<rows.length?`Showing ${visible} of ${rows.length} tasks`:`${rows.length} ${rows.length===1?'task':'tasks'} to review`;
 const more=document.querySelector('[data-owner-more]');
 if(more){more.hidden=filtered||rows.length<=ownerTaskPreviewCount;more.setAttribute('aria-expanded',String(expanded));more.textContent=expanded?'Show fewer tasks':ownerRemainingLabel(rows.length);}
 const blank=document.querySelector('[data-owner-empty]');blank.hidden=matched>0;blank.innerHTML=empty(rows.length?'No tasks match these filters.':'A little breathing room.',rows.length?'Try a different name or choose Everything.':'There are no tasks awaiting review in this list.');
 document.querySelector('[data-owner-clear]').hidden=!filtered;
}

function ownerBalances(invoices) {
 const totals=new Map();
 for(const invoice of invoices){const row=totals.get(invoice.currency)||{currency:invoice.currency,outstanding:0,paid:0,refunded:0};row.outstanding+=invoice.outstanding_minor;row.paid+=invoice.paid_minor;row.refunded+=invoice.refunded_minor;totals.set(invoice.currency,row);}
 return [...totals.values()].sort((a,b)=>a.currency.localeCompare(b.currency));
}
function ownerMoneyPage(d) {
 const invoices=d.invoices||[],requested=query().get('invoice')||'',selected=invoices.find(i=>i.id===requested),now=new Date().toISOString().slice(0,10);
 const sorted=[...invoices].sort((a,b)=>Number(b.outstanding_minor>0)-Number(a.outstanding_minor>0));
 return `<span class="eyebrow">Keep the details straight</span><h2>Clear records. No guesswork.</h2><p>Invoices and payments you have checked elsewhere. Entries here do not collect, send or verify money.</p>
 ${ownerBalances(invoices).length?`<div class="owner-balance-grid">${ownerBalances(invoices).map(total=>`<section class="card"><h3>${esc(total.currency)} · all saved invoices</h3><dl><div><dt>Outstanding</dt><dd>${money(total.outstanding,total.currency)}</dd></div><div><dt>Recorded payments</dt><dd>${money(total.paid,total.currency)}</dd></div><div><dt>Recorded refunds</dt><dd>${money(total.refunded,total.currency)}</dd></div></dl></section>`).join('')}</div>`:''}
 ${requested&&!selected?'<p class="error" role="alert">This invoice is no longer available. Choose an invoice below; no other invoice has been selected for you.</p>':''}
 ${selected?`<section class="card owner-selected-invoice"><span class="eyebrow">Selected invoice</span><h3>${esc(selected.client_name)} · ${esc(selected.description)}</h3><p>${money(selected.outstanding_minor,selected.currency)} outstanding · ${money(selected.paid_minor,selected.currency)} recorded paid</p>${link('/request/'+encodeURIComponent(selected.request_id),'Open agreed request','secondary small')}</section>`:''}
 <div class="owner-tool-grid"><section class="card"><h3>Record a payment or refund</h3>${invoices.length?form('payment',`<input type="hidden" name="event_key" value="${crypto.randomUUID()}">`+select('invoice_id','Invoice',[['','Choose an invoice'],...sorted.map(i=>[i.id,i.client_name+' · '+i.description+' · '+money(i.outstanding_minor,i.currency)+' outstanding'])],selected?.id||'')+select('kind','Entry type',[['payment','Manual payment'],['refund','Manual refund']])+`<p class="notice" data-invoice-context role="status">Choose an invoice to see the balance and currency.</p><button type="button" class="secondary small" data-use-invoice-balance disabled>Use outstanding balance</button>`+field('amount','Amount','','number','required min="0.01" step="0.01"')+field('reference','Bank or payment reference','','text','required maxlength="300"')+'<p class="micro">Check the amount and reference against the actual transaction before recording it.</p>','Record manual entry'):empty('Create an invoice first.','An agreed request is needed before recording money.')}</section>
 <section class="card"><h3>Create an invoice</h3>${d.requests.some(r=>r.status==='approved')?form('invoice',select('request_id','Approved request',[['','Choose an approved request'],...d.requests.filter(r=>r.status==='approved').map(r=>[r.id,r.client_name+' · '+r.service_title])])+field('description','Agreed package / invoice description','','text','required')+field('amount','Total amount','','number','required min="0.01" step="0.01"')+field('currency','Currency','GBP','text','required pattern="[A-Z]{3}"'),'Create invoice'):empty('No approved requests yet.','Review and agree a request before invoicing.',link('/admin/requests','Review requests','secondary small'))}</section></div>
 <section class="card"><h3>Saved invoices</h3>${invoices.length?`<label>Find an invoice<input type="search" data-invoice-search placeholder="Client, description or currency" aria-controls="owner-invoices"></label><p class="micro" data-invoice-count role="status">${invoices.length} invoices</p><div id="owner-invoices">${sorted.map(i=>`<article class="owner-invoice" data-invoice-row data-search="${esc([i.client_name,i.description,i.currency].join(' ').toLowerCase())}"><div><h4>${esc(i.client_name)} · ${esc(i.description)}</h4><p>${money(i.amount_minor,i.currency)} invoiced · <strong>${money(i.outstanding_minor,i.currency)} outstanding</strong></p><small>${money(i.paid_minor,i.currency)} recorded paid · ${money(i.refunded_minor,i.currency)} refunded</small><details><summary>Payment history (${i.payments.length})</summary>${i.payments.map(p=>`<p>${esc(label(p.kind))} · ${money(p.amount_minor,i.currency)} · ${esc(p.reference)}<br><small>${esc(ownerSavedTime(p.created_at))}</small></p>`).join('')||'<p>No manual entries recorded.</p>'}</details></div>${link('/admin/money?invoice='+encodeURIComponent(i.id),'Record an entry','secondary small')}</article>`).join('')}</div>`:empty('No invoices yet.','Create your first invoice from an approved request.')}</section>
 <details class="card"><summary>Report for a date range</summary>${form('earnings',`<div class="form-grid">${field('from','Period start',now.slice(0,7)+'-01','date','required')}${field('to','Period end',now,'date','required')}</div>`,'Show earnings')}<div id="earnings"></div></details><p class="micro">Currencies stay separate. Outstanding is the invoice amount less recorded payments; a refund does not automatically reopen an invoice.</p>`;
}
function updateOwnerInvoice() {
 const f=document.querySelector('form[data-form=payment]');if(!f||!f.querySelector('[data-invoice-context]'))return;
 const invoice=adminData?.invoices.find(i=>i.id===f.elements.namedItem('invoice_id').value),refund=f.elements.namedItem('kind').value==='refund';
 const balance=invoice?(refund?invoice.paid_minor-invoice.refunded_minor:invoice.outstanding_minor):0;
 f.querySelector('[data-invoice-context]').textContent=invoice?`${invoice.client_name} · ${invoice.description} · ${invoice.currency}. ${money(balance,invoice.currency)} ${refund?'available to refund':'outstanding'}. Check the actual transaction before recording.`:'Choose an invoice to see its balance and currency.';
 const button=f.querySelector('[data-use-invoice-balance]');button.disabled=!invoice||balance<=0;button.textContent=refund?'Use remaining refundable amount':'Use outstanding balance';
 // Never silently fill a financial amount: an explicit tap is required.
 f.elements.namedItem('invoice_id').required=true;
}
function filterOwnerInvoices(remember=true){
 const input=document.querySelector('[data-invoice-search]');if(!input)return;
 if(remember)ownerView('invoices',{search:input.value});
 const words=input.value.trim().toLowerCase().split(/\s+/).filter(Boolean),rows=[...document.querySelectorAll('[data-invoice-row]')];let count=0;
 for(const row of rows){row.hidden=!words.every(word=>row.dataset.search.includes(word));if(!row.hidden)count++;}
 document.querySelector('[data-invoice-count]').textContent=`${count} of ${rows.length} invoices${count?'':' · try another search'}`;
}
function initOwnerWorkbench(){
 updateOwnerInvoice();
 const task=document.querySelector('[data-owner-search]'),client=document.querySelector('[data-coach-client-search]'),invoice=document.querySelector('[data-invoice-search]'),inbox=document.querySelector('[data-inbox-search]');
 if(task){const saved=ownerView('tasks');task.value=saved.search||'';document.querySelector('[data-owner-group]').value=saved.group||'all';task.closest('.owner-queue').dataset.ownerExpanded=String(saved.expanded===true);filterOwnerTasks(false);}
 if(client&&!query().has('client')){const saved=ownerView('clients');client.value=saved.search||'';document.querySelector('[data-coach-client-filter]').value=saved.filter||'all';updateCoachClientSearch(client,false);}
 if(invoice){invoice.value=ownerView('invoices').search||'';filterOwnerInvoices(false);}
 if(inbox){const saved=ownerView('inbox');inbox.value=saved.search||'';for(const key of ['status','kind'])if(!query().has(key))document.querySelector('[name="inbox-'+key+'"]').value=saved[key]||'';refreshInbox(false);}
 if(typeof initGuestInbox==='function')initGuestInbox();
}

document.addEventListener('input',e=>{
 if(e.target.matches?.('[data-owner-search]'))filterOwnerTasks();
 if(e.target.matches?.('[data-invoice-search]'))filterOwnerInvoices();
});
document.addEventListener('change',e=>{
 if(e.target.matches?.('[data-owner-group]'))filterOwnerTasks();
 if(e.target.matches?.('form[data-form=payment] [name=invoice_id],form[data-form=payment] [name=kind]')){e.target.form.elements.namedItem('amount').value='';updateOwnerInvoice();}
});
document.addEventListener('click',e=>{
 const more=e.target.closest?.('[data-owner-more]');
 if(more){const queue=more.closest('.owner-queue'),expanding=queue.dataset.ownerExpanded!=='true';queue.dataset.ownerExpanded=String(expanding);filterOwnerTasks();if(expanding)queue.querySelectorAll('[data-owner-task]')[ownerTaskPreviewCount]?.querySelector('a')?.focus();else more.scrollIntoView({block:'nearest'});}
 if(e.target.closest?.('[data-owner-clear]')){document.querySelector('[data-owner-search]').value='';document.querySelector('[data-owner-group]').value='all';filterOwnerTasks();document.querySelector('[data-owner-search]').focus();}
 const button=e.target.closest?.('[data-use-invoice-balance]');if(!button||button.disabled)return;
 const f=button.closest('form'),invoice=adminData?.invoices.find(i=>i.id===f.elements.namedItem('invoice_id').value);if(!invoice)return;
 const amount=f.elements.namedItem('amount'),balance=f.elements.namedItem('kind').value==='refund'?invoice.paid_minor-invoice.refunded_minor:invoice.outstanding_minor;
 amount.value=(balance/100).toFixed(2);amount.dispatchEvent(new Event('input',{bubbles:true}));amount.focus();
});

document.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||!e.target.value)return;
 if(e.target.matches?.('[data-owner-search],[data-invoice-search]')){e.preventDefault();e.target.value='';e.target.dispatchEvent(new Event('input',{bubbles:true}));}
});
