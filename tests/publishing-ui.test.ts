import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createContext,runInContext} from 'node:vm';
import {readFileSync} from 'node:fs';

function fixture(kind='creation'){
 const listeners=new Map<string,any[]>(),writes:any[]=[],moves:string[]=[],messages:string[]=[];let resolveWrite:any,rejectWrite:any,renders=0,focus=0;
 const fields:any={id:'entry',version:'3',request_key:'stable-key',title:'Saved title',summary:'Short introduction',category:'Food',story:'A story',alt:'A plate',media_id:'photo',credit:'',position:'0',featured:true,rights_confirmed:true};
 const elements:any=Object.entries(fields).map(([name,value])=>({name,value:String(value),checked:typeof value==='boolean'&&value,type:typeof value==='boolean'?'checkbox':['id','version','request_key','media_id'].includes(name)?'hidden':'text',tagName:'INPUT',readOnly:false,disabled:false}));for(const el of elements)elements[el.name]=el;
 const button:any={tagName:'BUTTON',type:'submit',textContent:'Save draft',disabled:false};elements.push(button);
 const attrs=new Map(),error={textContent:'',focus(){focus++;}},status={textContent:''};
 const f:any={isConnected:true,dataset:kind==='security'?{securityForm:'codes'}:{studioForm:kind},elements,payload:fields,querySelector(s:string){return s==='.error'?error:s==='button[type=submit]'?button:status;},querySelectorAll(){return [];},setAttribute(k:string,v:string){attrs.set(k,v);},removeAttribute(k:string){attrs.delete(k);},reset(){}};
 const context=createContext({document:{querySelector(){return null;},addEventListener(n:string,fn:any){listeners.set(n,[...(listeners.get(n)||[]),fn]);}},window:{addEventListener(){}},location:{hash:'#/admin/creations?edit=entry'},history:{},session:{user:{id:'alex',email:'alex@example.test',role:'admin'}},renderVersion:1,formEditVersion:0,csrf:()=> 'token',esc:(x:any)=>String(x),toast:(m:string)=>messages.push(m),navigate:(p:string)=>moves.push(p),confirm:()=>true,FormData:class{form:any;constructor(form:any){this.form=form;}[Symbol.iterator](){return Object.entries(this.form.payload)[Symbol.iterator]();}},render:async(options:any)=>{context.renderVersion++;if(!options||options.canCommit())renders++;},api:(...args:any[])=>{writes.push(args);return new Promise((yes,no)=>{resolveWrite=yes;rejectWrite=no;});}});
 for(const name of ['publishing.js','security.js'])runInContext(readFileSync(new URL('../public/'+name,import.meta.url),'utf8'),context);
 const submit=()=>Promise.all((listeners.get('submit')||[]).map(fn=>fn({target:f,submitter:{value:'save'},preventDefault(){}})));
 return {context,listeners,f,fields,elements,button,attrs,error,status,writes,moves,messages,submit,finish:(value:any={id:'entry',version:4,codes:['private-recovery-code']})=>resolveWrite(value),fail:()=>rejectWrite(Error('Not connected')),get renders(){return renders;},get focus(){return focus;}};
}

test('Studio save locks the captured form, submits once and restores controls after failure',async()=>{
 const h=fixture(),pending=h.submit();assert.equal(h.elements.title.readOnly,true);assert.equal(h.elements.featured.disabled,true);assert.equal(h.button.disabled,true);assert.equal(h.attrs.get('aria-busy'),'true');assert.equal(h.writes[0][2].document.title,'Saved title');assert.equal(h.writes[0][2].document.featured,true);
 await h.submit();assert.equal(h.writes.length,1);h.fail();await pending;assert.equal(h.elements.title.readOnly,false);assert.equal(h.elements.featured.disabled,false);assert.equal(h.button.disabled,false);assert.equal(h.attrs.has('aria-busy'),false);assert.equal(h.elements.title.value,'Saved title');assert.match(h.error.textContent,/Not connected/);assert.match(h.status.textContent,/Not saved/);
 const retry=h.submit();assert.equal(h.writes[1][2].version,3);h.finish();await retry;assert.equal(h.renders,1);
});
for(const change of ['route','render','account'])test(`A late studio save cannot replace a newer ${change}`,async()=>{
 const h=fixture(),pending=h.submit();if(change==='route')h.context.location.hash='#/admin/website';if(change==='render')h.context.renderVersion++;if(change==='account')h.context.session.user.id='another-client';h.finish();await pending;assert.equal(h.renders,0);assert.deepEqual(h.moves,[]);assert.equal(h.focus,0);if(change==='account')assert.deepEqual(h.messages,[]);
});
test('New-creation save does not navigate back after the owner leaves',async()=>{
 const h=fixture();h.elements.id.value='';h.fields.id='';const pending=h.submit();h.context.location.hash='#/admin';h.f.isConnected=false;h.finish();await pending;assert.deepEqual(h.moves,[]);assert.equal(h.writes[0][1],'POST');
});
test('Account recovery codes never display after changing accounts',async()=>{
 const h=fixture('security'),pending=h.submit();assert.equal(h.button.disabled,true);h.context.session.user.id='another-client';h.finish();await pending;assert.deepEqual(h.messages,[]);assert.equal(h.renders,0);assert.equal(h.button.disabled,false);
});
test('A delayed recovery-code result on a different page does not open a dialog',async()=>{
 const h=fixture('security'),pending=h.submit();h.context.location.hash='#/admin/creations';h.finish();await pending;assert.match(h.messages[0],/Return to Account security/);assert.equal(h.renders,0);assert.deepEqual(h.moves,[]);
});
test('Public collection links preserve only known category context',()=>{
 const h=fixture();h.context.query=()=>new URLSearchParams({category:'Private dining'});assert.equal(runInContext("creationLink('plate & bowl')",h.context),'/creations?id=plate%20%26%20bowl&category=Private%20dining');assert.equal(runInContext('creationCollectionPath()',h.context),'/creations?category=Private%20dining');h.context.query=()=>new URLSearchParams({category:'https://outside.example'});assert.equal(runInContext('creationCollectionPath()',h.context),'/creations');
});

test('Saved history arriving during a pending save cannot replace the submitted editor',async()=>{
 const h=fixture(),pending=h.submit();h.context.document.querySelector=()=>h.f;const history={_versions:[{document:{title:'Older history'}}]},restore={dataset:{restoreContent:'0'},hasAttribute:(name:string)=>name==='data-restore-content',closest:(selector:string)=>selector==='button'?restore:selector==='[data-content-history]'?history:null};
 for(const fn of h.listeners.get('click')||[])await fn({target:restore});assert.equal(h.elements.title.value,'Saved title');assert.match(h.messages[0],/wait for the current save/);h.finish();await pending;assert.equal(h.renders,1);
});

test('Signing out other sessions preserves newer password edits in the same screen',async()=>{
 const h=fixture('security');h.f.dataset.securityForm='sessions';const pending=h.submit();h.context.formEditVersion++;h.finish();await pending;assert.equal(h.renders,0);assert.match(h.messages[0],/Other devices signed out/);assert.equal(h.button.disabled,false);
});

test('Removing old studio content cannot replace newer navigation or form edits',async()=>{
 for(const change of ['route','edit']){const h=fixture();h.button.isConnected=true;h.context.button=h.button;const pending=runInContext("removeStudioItem(button,'/admin/media/photo',{},'Unused photo removed.')",h.context);if(change==='route')h.context.location.hash='#/admin/website';else h.context.formEditVersion++;h.finish();await pending;assert.equal(h.renders,0);assert.equal(h.writes[0][1],'DELETE');assert.equal(h.button.disabled,false);}
});


test('Saved-version history offers a retry after failure and avoids duplicate loads',async()=>{
 const h=fixture(),attrs=new Map(),list={innerHTML:''},history:any={open:true,isConnected:true,dataset:{contentHistory:'entry'},querySelector:()=>list,setAttribute:(k:string,v:string)=>attrs.set(k,v),removeAttribute:(k:string)=>attrs.delete(k)};h.context.historyPanel=history;
 const pending=runInContext('loadStudioHistory(historyPanel)',h.context);assert.equal(attrs.get('aria-busy'),'true');assert.match(list.innerHTML,/Loading saved versions/);
 await runInContext('loadStudioHistory(historyPanel)',h.context);assert.equal(h.writes.length,1);h.fail();await pending;assert.match(list.innerHTML,/data-retry-history/);assert.equal(attrs.has('aria-busy'),false);
 const retry=runInContext('loadStudioHistory(historyPanel)',h.context);h.finish({versions:[]});await retry;assert.match(list.innerHTML,/No saved versions yet/);assert.equal(history.dataset.loaded,'true');await runInContext('loadStudioHistory(historyPanel)',h.context);assert.equal(h.writes.length,2);
});
test('A late saved-version response cannot display after an account change',async()=>{
 const h=fixture(),list={innerHTML:''},history:any={open:true,isConnected:true,dataset:{contentHistory:'entry'},querySelector:()=>list,setAttribute(){},removeAttribute(){}};h.context.historyPanel=history;const pending=runInContext('loadStudioHistory(historyPanel)',h.context);h.context.session.user.id='another-client';h.finish({versions:[{document:{title:'Private title'}}]});await pending;assert.equal(history._versions,undefined);assert.ok(!list.innerHTML.includes('Private title'));
});
for(const change of ['navigation','page replacement'])test(`Studio dialogs close and clean up on ${change}`,()=>{
 let mutation:any,disconnected=false,wiped=false;const events=new Map<string,any>(),close:any[]=[],button={};
 const dialog:any={open:false,isConnected:false,querySelector:(s:string)=>s==='[data-close-studio]'?button:null,addEventListener:(name:string,fn:any)=>{if(name==='close')close.push(fn);},remove(){this.isConnected=false;},showModal(){this.open=true;},close(){if(!this.open)return;this.open=false;close.forEach(fn=>fn());}};
 const ctx=createContext({session:{user:{id:'owner',role:'admin'}},location:{hash:'#/portal/security'},document:{activeElement:null,querySelector:()=>({}),createElement:()=>dialog,body:{append(){dialog.isConnected=true;}},addEventListener(){}},window:{addEventListener:(name:string,fn:any)=>events.set(name,fn),removeEventListener:(name:string)=>events.delete(name)},MutationObserver:class{constructor(fn:any){mutation=fn;}observe(){}disconnect(){disconnected=true;}},esc:(value:any)=>String(value)});
 runInContext(readFileSync(new URL('../public/publishing.js',import.meta.url),'utf8'),ctx);runInContext('studioDialog("Private preview")',ctx);dialog.addEventListener('close',()=>wiped=true);
 if(change==='navigation'){ctx.location.hash='#/portal';events.get('hashchange')();}else mutation();
 assert.equal(dialog.open,false);assert.equal(dialog.isConnected,false);assert.equal(disconnected,true);assert.equal(events.has('hashchange'),false);assert.equal(wiped,true);
});


test('History retry restores keyboard focus only when the owner has not moved on',async()=>{
 for(const moved of [false,true]){const h=fixture();let focuses=0;const retry={},loading={focus(){h.context.document.activeElement=loading;}},result={focus(){focuses++;}},list={innerHTML:'',contains:(el:any)=>el===retry,querySelector:(s:string)=>s==='[data-history-loading]'?loading:result},history:any={open:true,isConnected:true,dataset:{contentHistory:'entry'},querySelector:()=>list,setAttribute(){},removeAttribute(){}};h.context.document.activeElement=retry;h.context.historyPanel=history;const pending=runInContext('loadStudioHistory(historyPanel)',h.context);assert.equal(h.context.document.activeElement,loading);if(moved)h.context.document.activeElement={};h.finish({versions:[]});await pending;assert.equal(focuses,moved?0:1);}
});
