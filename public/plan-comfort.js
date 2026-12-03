'use strict';
// Reading a day or editing a session changes only the view, never the saved plan.
function planDayGroups(snapshot){return [...new Set([...(snapshot.workouts||[]),...(snapshot.meals||[])].map(item=>item.day||'Flexible day'))];}
function planReader(p){
 const days=planDayGroups(p.snapshot),choices=days.map(day=>['day:'+day,day]);
 const picker=days.length>1?`<section class="plan-day-picker card" data-plan-reader-nav aria-label="Plan day controls">${select('','View a day',choices.concat([['all','All days']])).replace('<select','<select aria-label="View a day"')}<div class="actions"><button type="button" class="secondary small" data-reader-step="-1">Previous day</button><button type="button" class="secondary small" data-reader-step="1">Next day</button><button type="button" class="secondary small" data-reader-jump>Go to selected day</button></div><p class="micro" role="status" data-reader-status></p><p class="micro">Read the shared guidance below before starting. Choosing a day does not log activity or change your schedule.</p></section>`:'';
 return `<div class="plan-reader" data-plan-reader>${picker}${publishedPlanView(p.snapshot)}${days.length>1?'<div class="actions"><button type="button" class="secondary" data-reader-return>Choose another day</button></div>':''}</div>`;
}
function applyPlanDay(reader,value,{remember=false}={}){
 const select=reader.querySelector('[data-plan-reader-nav] select');if(!select)return;
 const options=[...select.options],valid=options.some(o=>o.value===value)?value:options[0].value;select.value=valid;
 const day=valid==='all'?null:valid.slice(4),sections=[...reader.querySelectorAll('[data-plan-day]')];let visible=0;
 for(const section of sections){section.hidden=day!==null&&section.dataset.planDay!==day;if(!section.hidden)visible++;}
 for(const section of reader.querySelectorAll('[data-nutrition-day]'))section.hidden=day!==null&&section.dataset.nutritionDay!==day;
 const days=options.filter(o=>o.value!=='all'),index=days.findIndex(o=>o.value===valid);
 reader.querySelector('[data-reader-step="-1"]').disabled=index<=0;reader.querySelector('[data-reader-step="1"]').disabled=index<0||index===days.length-1;
 reader.querySelector('[data-reader-status]').textContent=(day===null?'All days':day)+' · '+visible+' scheduled '+(visible===1?'item':'items')+' shown';
 if(remember){const params=query();params.set('part',valid);history.replaceState(history.state,'','#'+location.hash.slice(1).split('?')[0]+'?'+params);}
}
const planEditorViews=new WeakMap();
function editorRows(f,kind){return [...f.querySelectorAll(kind==='meal'?'[data-meal-row]':'[data-workout]')];}
function editorGroups(f,kind){
 const rows=editorRows(f,kind),groups=[];
 for(const [index,row] of rows.entries()){
  const day=row.querySelector('[name="day"]').value.trim()||'Day not set';
  const key=kind==='meal'?'day:'+day:'session:'+index,label=kind==='meal'?day:(index+1)+'. '+(row.querySelector('[name="name"]').value.trim()||'Untitled session')+' · '+day;
  let group=groups.find(g=>g.key===key);if(!group){group={key,label,rows:[]};groups.push(group);}group.rows.push(row);
 }
 return groups;
}
function initPlanEditor(f,requested){
 if(!f||f.dataset.form!=='template')return;
 const kind=f.elements.kind.value,panel=f.querySelector('[data-kind="'+kind+'"]'),list=panel.querySelector(kind==='meal'?'[data-meal-list]':'[data-workout-list]');
 let controls=panel.querySelector('[data-plan-editor-nav]');
 if(!controls){controls=document.createElement('div');controls.className='plan-editor-nav';controls.dataset.planEditorNav='';list.before(controls);}
 const groups=editorGroups(f,kind),saved=planEditorViews.get(f),desired=requested??(saved?.kind===kind?saved.value:groups[0]?.key),value=groups.some(g=>g.key===desired)?desired:'all';
 controls.hidden=groups.length<2;
 const title=kind==='meal'?'Edit meals for':'Edit a workout';
 controls.innerHTML=select('',title,groups.map(g=>[g.key,g.label]).concat([['all',kind==='meal'?'All days':'All sessions']]),value).replace('<select','<select aria-label="'+title+'"')+'<p class="micro" role="status" data-editor-count></p><p class="micro">Every day and session is included when you save. This control only changes what is on screen.</p>';
 applyEditorView(f,value);
}
function applyEditorView(f,value){
 const kind=f.elements.kind.value,groups=editorGroups(f,kind),controls=f.querySelector('[data-kind="'+kind+'"] [data-plan-editor-nav]');if(!controls)return;
 let shown=0,total=0;for(const group of groups)for(const row of group.rows){row.hidden=value!=='all'&&group.key!==value;total++;if(!row.hidden)shown++;}
 controls.querySelector('select').value=value;controls.querySelector('[data-editor-count]').textContent=shown+' of '+total+' '+(kind==='meal'?'meals':'sessions')+' shown';planEditorViews.set(f,{kind,value});
}
function initPlanComfort(){
 const reader=document.querySelector('[data-plan-reader]');if(reader)applyPlanDay(reader,query().get('part'));
 initPlanEditor(document.querySelector('form[data-form="template"]'));
}
document.addEventListener('change',e=>{
 const reader=e.target.closest('[data-plan-reader-nav]');if(reader&&e.target.tagName==='SELECT')applyPlanDay(reader.closest('[data-plan-reader]'),e.target.value,{remember:true});
 const f=e.target.form;if(f?.dataset.form!=='template')return;
 if(e.target.closest('[data-plan-editor-nav]'))applyEditorView(f,e.target.value);
 else if(['kind','day','name'].includes(e.target.name))initPlanEditor(f,'all');
});
document.addEventListener('click',e=>{
 const button=e.target.closest('[data-reader-step],[data-reader-jump],[data-reader-return]');if(!button)return;
 const reader=button.closest('[data-plan-reader]'),select=reader.querySelector('[data-plan-reader-nav] select');
 if(button.hasAttribute('data-reader-return')){select.focus({preventScroll:true});reader.querySelector('[data-plan-reader-nav]').scrollIntoView({block:'start'});}
 else if(button.hasAttribute('data-reader-step')){const options=[...select.options].filter(o=>o.value!=='all'),index=options.findIndex(o=>o.value===select.value)+Number(button.dataset.readerStep);if(options[index]){applyPlanDay(reader,options[index].value,{remember:true});if(button.disabled)select.focus();}}
 else{const section=reader.querySelector('[data-plan-day]:not([hidden])');if(section){const heading=section.querySelector('h2,h3')||section;heading.tabIndex=-1;heading.focus({preventScroll:true});section.scrollIntoView({block:'start'});}}
});
// Browser validation must reveal an invalid meal/session even if a different day is selected.
document.addEventListener('invalid',e=>{const f=e.target.form;if(f?.dataset.form==='template'&&e.target.closest('[data-meal-row],[data-workout]'))initPlanEditor(f,'all');},true);
