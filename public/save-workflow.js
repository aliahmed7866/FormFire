'use strict';
// Save the requested data, but never let an older result take over newer work.
const pendingFormTasks=new WeakMap();
let formEditVersion=0;
for(const event of ['input','change'])document.addEventListener(event,()=>{formEditVersion++;});
document.addEventListener('submit',e=>{if(pendingFormTasks.has(e.target)){e.preventDefault();e.stopImmediatePropagation();}},true);
function formTaskView(state){return state.form.isConnected&&state.render===renderVersion&&state.hash===location.hash&&state.owner===session.user?.id;}
async function saveFormTask(f,{write,destination,success,confirmation,linkLabel,unconfirmed,canRefresh=()=>!recordPageHasDrafts(f)}){
 if(pendingFormTasks.has(f))return;
 if(typeof destination!=='function'&&typeof workspacePath==='function')destination=workspacePath(destination);
 formEditVersion++;
 const state={form:f,render:renderVersion,hash:location.hash,owner:session.user?.id,edits:formEditVersion,locked:[]};
 pendingFormTasks.set(f,state);f.setAttribute('aria-busy','true');
 // Callers captured the payload before locking. Preserve each control's prior state for retry.
 for(const control of f.elements){if(control.type==='hidden')continue;const property=control.tagName==='SELECT'||control.tagName==='BUTTON'||['checkbox','radio'].includes(control.type)?'disabled':'readOnly';state.locked.push([control,property,control[property]]);control[property]=true;}
 try{
  const saved=await write();
  if(typeof destination==='function'){destination=destination(saved);if(typeof destination!=='function'&&typeof workspacePath==='function')destination=workspacePath(destination);}
  if(state.owner!==session.user?.id)return;
  const sameView=formTaskView(state),untouched=state.edits===formEditVersion;
  toast(success);
  const sameDestination=state.hash==='#'+destination;
  if(sameView&&untouched&&sameDestination&&canRefresh()){
   // Privacy wins over edit preservation if this refresh discovers an account switch.
   await render({canCommit:()=>state.owner!==session.user?.id||(state.edits===formEditVersion&&state.hash===location.hash&&canRefresh())});
   if(state.owner!==session.user?.id)toast('Your signed-in account changed. Reopen the task in this account.');
  }
  if(sameView&&f.isConnected&&state.hash===location.hash&&state.owner===session.user?.id&&(!sameDestination||state.edits!==formEditVersion||!canRefresh())){
   // Cross-page saves stay here. Explicit navigation avoids racing edits against a new page load.
   const message=state.edits!==formEditVersion||!canRefresh()?confirmation:success+' You can keep working here or open the saved entry.';
   f.removeAttribute('data-form');f.innerHTML=`<p role="status">${esc(message)}</p><a class="button secondary small" href="#${esc(destination)}">${esc(linkLabel)}</a>`;
  }
 }catch(error){
  error.preserveFormFocus=!formTaskView(state)||state.edits!==formEditVersion;
  if(state.owner===session.user?.id&&!formTaskView(state))toast(unconfirmed);
  throw error;
 }finally{
  for(const [control,property,value] of state.locked)control[property]=value;
  f.removeAttribute('aria-busy');pendingFormTasks.delete(f);
 }
}

// Removing a record should never remove an unrelated draft along with it.
function recordPageHasDrafts(exceptForm){
 return [...document.querySelectorAll('form[data-form] input, form[data-form] textarea, form[data-form] select')].some(control=>{
  if(control.form===exceptForm||control.type==='hidden'||control.disabled)return false;
  if(['checkbox','radio'].includes(control.type))return control.checked!==control.defaultChecked;
  if(control.tagName==='SELECT'){
   const defaults=[...control.options].filter(option=>option.defaultSelected).map(option=>option.value);
   if(!defaults.length&&!control.multiple&&control.options.length)defaults.push(control.options[0].value);
   return JSON.stringify([...control.selectedOptions].map(option=>option.value))!==JSON.stringify(defaults);
  }
  return control.value!==control.defaultValue;
 });
}
const pendingRecordRemovals=new WeakSet();
async function removeRecordTask(button,{write,success,unconfirmed,doneLabel='Removed',canRefresh=()=>!recordPageHasDrafts()}){
 if(button.disabled||pendingRecordRemovals.has(button))return;
 const state={button,render:renderVersion,hash:location.hash,owner:session.user?.id,edits:++formEditVersion};
 const current=()=>button.isConnected&&state.render===renderVersion&&state.hash===location.hash&&state.owner===session.user?.id;
 pendingRecordRemovals.add(button);button.disabled=true;button.setAttribute('aria-busy','true');
 let confirmed=false;
 try{
  await write();confirmed=true;
  if(state.owner!==session.user?.id)return;
  toast(success);
  if(current()&&state.edits===formEditVersion&&canRefresh()){
   await render({canCommit:()=>state.owner!==session.user?.id||(state.edits===formEditVersion&&state.hash===location.hash&&canRefresh())});
  }
  if(button.isConnected&&state.owner===session.user?.id&&state.hash===location.hash){
   button.textContent=doneLabel;
   button.insertAdjacentHTML('afterend',`<p class="micro" role="status">${esc(success)} Your other edits are still here. Save them before loading the latest view.</p><button type="button" class="secondary small" data-action="retry-page">Load latest view</button>`);
  }
 }catch(error){
  if(state.owner===session.user?.id)toast(confirmed?success+' Load the page again when you are ready.':(current()?error.message+' ':'')+unconfirmed);
 }finally{
  button.removeAttribute('aria-busy');button.disabled=confirmed;pendingRecordRemovals.delete(button);
 }
}
