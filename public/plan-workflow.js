'use strict';
// Preview stays in this page. Only the explicit second submit publishes a client version.
const planPublicationReviews=new WeakMap();
function publicationSelection(f){return {request_id:f.elements.request_id.value,template_id:f.elements.template_id.value,customisation:f.elements.customisation.value};}
function publicationViewCurrent(state){return state.form.isConnected&&state.owner===session.user?.id&&session.user?.role==='admin'&&state.hash===location.hash&&state.render===renderVersion;}
function publicationReviewMarkup(p){
 return `<section class="publication-review" data-publication-review><div class="notice"><strong>Ready for your review</strong><p>${esc(p.title)} · client version ${p.version} · template v${p.template_version}</p><p>For <strong>${esc(p.client.name)}</strong> · ${esc(p.client.email)}</p></div>${[['Goals',p.client.goals],['Food preferences',p.client.preferences],['Dietary needs',p.client.dietary]].filter(([,v])=>v).map(([k,v])=>`<p><strong>${k}:</strong> ${esc(v)}</p>`).join('')}${p.warnings.map(w=>`<p class="notice">${esc(w)}</p>`).join('')}<details class="card"><summary>Read the complete client plan</summary>${publishedPlanView(p.snapshot)}</details><p class="micro">Publishing creates a new saved version for this client. Earlier versions stay intact. It does not send an email or WhatsApp message.</p>${check('reviewed','I have checked the client, content and portions.',false).replace('type="checkbox"','type="checkbox" required')}</section>`;
}
async function submitPlanPublication(b,f){
 const state={form:f,owner:session.user?.id,hash:location.hash,render:renderVersion},input=publicationSelection(f),review=planPublicationReviews.get(f);
 if(!review){
  const p=await api('/admin/assignments/preview','POST',input);
  if(!publicationViewCurrent(state))return;
  const target=f.querySelector('[data-publication-preview]');target.innerHTML=publicationReviewMarkup(p);
  planPublicationReviews.set(f,{revision:p.revision,input:JSON.stringify(input)});
  f.querySelector('[type="submit"]').textContent='Publish to '+p.client.name;
  const summary=target.querySelector('strong');summary.tabIndex=-1;summary.focus({preventScroll:true});target.scrollIntoView({block:'nearest'});
  return;
 }
 if(review.input!==JSON.stringify(input)||!f.elements.reviewed?.checked)throw Error('Review the current plan and confirm the details before publishing.');
 try{
  const result=await api('/admin/assignments','POST',{...input,review_revision:review.revision,idempotency_key:f.elements.idempotency_key.value});
  if(!publicationViewCurrent(state))return;
  planPublicationReviews.delete(f);f.removeAttribute('data-form');
  f.innerHTML=`<div role="status"><h3>Published. Their next step is ready.</h3><p>Your client can now open this saved plan. Earlier versions are preserved.</p></div><div class="actions">${link('/plan/'+encodeURIComponent(result.id),'Open the published plan','secondary')}${link('/admin/plans?view=publish','Publish another plan','secondary')}</div>`;
  if(typeof canonicalizeWorkspaceLinks==='function')canonicalizeWorkspaceLinks();
 }catch(error){
  if(publicationViewCurrent(state)&&error.status===409){invalidatePlanReview(f);if(error.message.includes('already used')){f.elements.idempotency_key.value=crypto.randomUUID();error.message+=' A fresh preview will show the next client version.';}else error.message+=' Choose Preview client plan to review it again.';}
  else if(publicationViewCurrent(state))error.message+=' If the result is uncertain, retry this unchanged review or check Published client versions. The same submission cannot create a second version.';
  throw error;
 }
}
function invalidatePlanReview(f){
 if(!planPublicationReviews.has(f))return;
 planPublicationReviews.delete(f);const target=f.querySelector('[data-publication-preview]');if(target)target.innerHTML='<p class="micro" role="status">Your selection changed. Preview the updated plan before publishing.</p>';
 f.querySelector('[type="submit"]').textContent='Preview client plan';
}
for(const type of ['input','change'])document.addEventListener(type,e=>{
 const f=e.target.form;if(f?.dataset.form==='assignment'&&['request_id','template_id','customisation'].includes(e.target.name))invalidatePlanReview(f);
});
function initPlanWorkflow(){
 const search=document.querySelector('[data-plan-library-search]');
 if(search){const saved=typeof ownerView==='function'?ownerView('plan-library'):{};search.value=saved.search||'';document.querySelector('[data-plan-library-state]').value=saved.state||'active';document.querySelector('[data-plan-library-kind]').value=saved.kind||'all';filterPlanLibrary(false);}
 const selected=query().get('edit');
 if(selected&&document.querySelector('form[data-form="template"] [name="id"]')?.value===selected){const editor=document.querySelector('#editor');editor.scrollIntoView({block:'start'});editor.querySelector('[name="title"]').focus({preventScroll:true});}
}
function filterPlanLibrary(remember=true){
 const input=document.querySelector('[data-plan-library-search]');if(!input)return;
 const state=document.querySelector('[data-plan-library-state]').value,kind=document.querySelector('[data-plan-library-kind]').value,words=input.value.trim().toLowerCase().split(/\s+/).filter(Boolean),cards=[...document.querySelectorAll('[data-plan-library-card]')];let shown=0;
 for(const card of cards){card.hidden=(state!=='all'&&card.dataset.state!==state)||(kind!=='all'&&card.dataset.kind!==kind)||!words.every(word=>card.dataset.search.includes(word));if(!card.hidden)shown++;}
 document.querySelector('[data-plan-library-count]').textContent=shown+' of '+cards.length+' plans shown';document.querySelector('[data-plan-library-empty]').hidden=shown!==0;
 if(remember&&typeof ownerView==='function')ownerView('plan-library',{search:input.value,state,kind});
}
for(const type of ['input','change'])document.addEventListener(type,e=>{if(e.target.matches('[data-plan-library-search],[data-plan-library-state],[data-plan-library-kind]'))filterPlanLibrary();});
document.addEventListener('click',e=>{if(!e.target.closest('[data-plan-library-clear]'))return;document.querySelector('[data-plan-library-search]').value='';document.querySelector('[data-plan-library-state]').value='active';document.querySelector('[data-plan-library-kind]').value='all';filterPlanLibrary();document.querySelector('[data-plan-library-search]').focus();});
// A long meal week can take time to tailor. Warn before leaving an unsaved editor.
const dirtyPlanForms=new WeakSet();
function markPlanDirty(f){if(f?.dataset.form!=='template')return;dirtyPlanForms.add(f);const message=f.querySelector('[data-plan-save-status]');if(message)message.textContent='Unsaved plan changes. Save the template to keep them.';}
for(const type of ['input','change'])document.addEventListener(type,e=>{if(!e.target.closest('[data-plan-editor-nav]'))markPlanDirty(e.target.form);});
document.addEventListener('click',e=>{const b=e.target.closest('[data-builder-action]');if(b)markPlanDirty(b.closest('form'));},true);
function unsavedPlanForm(){const f=document.querySelector('form[data-form="template"]');return f&&dirtyPlanForms.has(f)?f:null;}
window.addEventListener('beforeunload',e=>{if(!unsavedPlanForm())return;e.preventDefault();e.returnValue='';});
document.addEventListener('click',e=>{
 const f=unsavedPlanForm();if(!f)return;
 const link=e.target.closest('a[href]'),button=e.target.closest('[data-action]');
 const leaving=link&&link.target!=='_blank'&&!link.hasAttribute('download')||button&&['edit-template','duplicate-template','new-template','retry-page','logout'].includes(button.dataset.action);
 if(!leaving)return;
 if(!confirm('This plan has unsaved changes. Leave the editor and discard those changes?')){e.preventDefault();e.stopImmediatePropagation();return;}
 dirtyPlanForms.delete(f);
},true);
document.addEventListener('ff:form-result',e=>{if(e.detail.ok&&e.detail.form?.dataset.form==='template')dirtyPlanForms.delete(e.detail.form);});
