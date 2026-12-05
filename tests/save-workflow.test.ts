import {test} from 'node:test';import assert from 'node:assert/strict';import {createContext,runInContext} from 'node:vm';import {readFileSync} from 'node:fs';
const cases=[['fitness-log','/metrics','POST'],['fitness-edit','/metrics/record','PUT'],['rhythm-plan','/planner','POST'],['rhythm-plan-edit','/planner/record','PUT'],['rhythm-plan-eaten','/planner/record/log','POST'],['rhythm-repeat','/nutrition/repeat','POST']];
function fixture(kind:string){let release:any,fail:any;const writes:any[]=[],listeners=new Map<string,any[]>(),moves:string[]=[],toasts:string[]=[];let renders=0;const attrs=new Map([['data-form',kind]]),control={type:'number',tagName:'INPUT',readOnly:false,value:'3'},form={isConnected:true,elements:[control],innerHTML:'entered data',setAttribute:(k:string,v:string)=>attrs.set(k,v),removeAttribute:(k:string)=>attrs.delete(k)};
 const c=createContext({document:{querySelectorAll:()=>[],addEventListener(name:string,fn:any){listeners.set(name,[...(listeners.get(name)||[]),fn]);}},window:{},location:{hash:kind.startsWith('fitness')?'#/portal/progress?metric=energy':'#/portal/planner?day=2026-10-01'},session:{user:{id:'one'}},renderVersion:1,form,URLSearchParams,esc:(s:string)=>s,route:()=>'/portal/progress',toast:(s:string)=>toasts.push(s),navigate:(p:string)=>moves.push(p),render:async()=>{renders++;},api:(...args:any[])=>{writes.push(args);return new Promise((yes,no)=>{release=yes;fail=no;});}});
 for(const file of ['save-workflow.js','fitness.js','rhythm.js'])runInContext(readFileSync(new URL('../public/'+file,import.meta.url),'utf8'),c);
 const run=()=>runInContext(`${kind.startsWith('fitness')?'submitFitnessForm':'submitRhythmForm'}(${JSON.stringify(kind)},{id:'record',day:'2026-10-01',quantity:'2',value:'3',version:'4',reps:'5',unit:'kg',metric:'strength_load',context:'squat',idempotency_key:'stable'},form)`,c);
 return {c,form,control,attrs,writes,moves,toasts,listeners,run,finish:()=>release({ok:true}),fail:()=>fail(Error('network outcome unknown')),get renders(){return renders;}};
}
for(const [kind,path,method] of cases)test(`${kind} writes captured payload once and cannot replace a newer view`,async()=>{const h=fixture(kind),pending=h.run();assert.equal(h.writes[0][0],path);assert.equal(h.writes[0][1],method);const payload=h.writes[0][2];if(kind.startsWith('fitness')){assert.equal(payload.value,3);assert.equal(payload.reps,5);assert.equal(payload.version,4);assert.equal(payload.context,'squat');assert.equal(payload.unit,'kg');}else assert.equal(payload.quantity,2);if(kind!=='rhythm-plan-eaten')assert.equal(payload.idempotency_key,'stable');assert.equal(h.control.readOnly,true);await h.run();assert.equal(h.writes.length,1);h.c.location.hash='#/portal/profile';h.c.renderVersion++;h.finish();await pending;assert.equal(h.renders,0);assert.deepEqual(h.moves,[]);assert.equal(h.form.innerHTML,'entered data');assert.equal(h.control.readOnly,false);});
for(const kind of ['fitness-edit','rhythm-plan-edit'])test(`${kind} failure retains input and retries with the same version`,async()=>{const h=fixture(kind),pending=h.run();h.fail();await assert.rejects(pending);assert.equal(h.attrs.get('data-form'),kind);assert.equal(h.control.value,'3');assert.equal(h.control.readOnly,false);const retry=h.run();assert.equal(h.writes[1][2].version,4);h.finish();await retry;assert.equal(h.renders,1);});
test('The shared lifecycle is loaded before its callers and served by the explicit static allowlist',()=>{const index=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');assert.ok(index.indexOf('/save-workflow.js')<index.indexOf('/nutrition.js'));for(const file of ['fitness.js','rhythm.js'])assert.ok(index.indexOf('/save-workflow.js')<index.indexOf('/'+file));assert.match(readFileSync(new URL('../src/app.ts',import.meta.url),'utf8'),/save-workflow\.js.*text\/javascript/);});

test('A cross-page planner save confirms in place and leaves navigation explicit',async()=>{const h=fixture('rhythm-plan');h.c.location.hash='#/portal/recipe?id=one';const pending=h.run();h.finish();await pending;assert.equal(h.renders,0);assert.deepEqual(h.moves,[]);assert.equal(h.attrs.has('data-form'),false);assert.match(h.form.innerHTML,/View saved planner/);assert.match(h.form.innerHTML,/#\/portal\/planner\?day=2026-10-01/);});

test('An owner save refreshes its common workspace location when the caller supplies a legacy destination',async()=>{
 const h=fixture('fitness-edit');h.c.location.hash='#/portal/fitness?client=one';
 h.c.workspacePath=(path:string)=>path.replace(/^\/admin(?=\/|\?|$)/,'/portal');
 h.c.write=()=>h.c.api('/metrics/record','PUT',{value:3});
 const pending=runInContext("saveFormTask(form,{write,destination:'/admin/fitness?client=one',success:'Saved',confirmation:'Saved safely',linkLabel:'View saved entry',unconfirmed:'Check your entry'})",h.c);
 h.finish();await pending;assert.equal(h.renders,1);assert.equal(h.form.innerHTML,'entered data');
});

test('Copy workflows can link to the exact saved record without navigating away from other work',async()=>{
 const h=fixture('rhythm-plan');h.c.location.hash='#/portal/plans?view=presets';h.c.workspacePath=(p:string)=>p.replace('/admin/','/portal/');h.c.write=async()=>({id:'saved-draft'});
 await runInContext("saveFormTask(form,{write,destination:result=>'/admin/plans?view=templates&edit='+result.id,success:'Copied',confirmation:'Copied safely',linkLabel:'Review draft',unconfirmed:'Check plans'})",h.c);
 assert.match(h.form.innerHTML,/#\/portal\/plans\?view=templates&edit=saved-draft/);assert.deepEqual(h.moves,[]);
});

test('A caller can preserve a draft that existed before a form save started',async()=>{
 const h=fixture('fitness-edit');h.c.canRefresh=()=>false;h.c.write=()=>h.c.api('/metrics/record','PUT',{});
 const pending=runInContext("saveFormTask(form,{write,destination:location.hash.slice(1),success:'Saved',confirmation:'Saved. Your notes are still here.',linkLabel:'View progress',unconfirmed:'Check progress',canRefresh})",h.c);
 h.finish();await pending;assert.equal(h.renders,0);assert.match(h.form.innerHTML,/Your notes are still here/);
});

function removalFixture(){
 let release:any,fail:any,renders=0;const listeners=new Map<string,any[]>(),toasts:string[]=[],attrs=new Map<string,string>(),insertions:string[]=[];
 const button={disabled:false,isConnected:true,textContent:'Remove',setAttribute:(k:string,v:string)=>attrs.set(k,v),removeAttribute:(k:string)=>attrs.delete(k),insertAdjacentHTML:(_position:string,html:string)=>insertions.push(html)};
 const c=createContext({document:{addEventListener(name:string,fn:any){listeners.set(name,[...(listeners.get(name)||[]),fn]);},querySelectorAll:()=>[]},location:{hash:'#/portal/progress'},session:{user:{id:'one'}},renderVersion:1,button,esc:(v:string)=>v,toast:(v:string)=>toasts.push(v),render:async()=>{renders++;button.isConnected=false;},write:()=>new Promise((yes,no)=>{release=yes;fail=no;})});
 runInContext(readFileSync(new URL('../public/save-workflow.js',import.meta.url),'utf8'),c);
 return {c,button,toasts,insertions,listeners,attrs,run:()=>runInContext("removeRecordTask(button,{write,success:'Record removed.',unconfirmed:'Check records before retrying.'})",c),finish:()=>release({ok:true}),fail:()=>fail(Error('Network interruption')),get renders(){return renders;}};
}
test('A confirmed removal refreshes an unchanged view once and ignores double taps',async()=>{
 const h=removalFixture(),pending=h.run();await h.run();assert.equal(h.button.disabled,true);h.finish();await pending;assert.equal(h.renders,1);assert.equal(h.button.disabled,true);assert.equal(h.attrs.has('aria-busy'),false);
});
test('A removal cannot replace edits typed while its response is pending',async()=>{
 const h=removalFixture(),pending=h.run();for(const listener of h.listeners.get('input')||[])listener();h.finish();await pending;assert.equal(h.renders,0);assert.equal(h.button.textContent,'Removed');assert.match(h.insertions[0],/Your other edits are still here/);
});
test('A late removal cannot refresh another page or expose results to another account',async()=>{
 for(const accountSwitch of [false,true]){const h=removalFixture(),pending=h.run();if(accountSwitch)h.c.session.user.id='two';else h.c.location.hash='#/portal/profile';h.finish();await pending;assert.equal(h.renders,0);assert.equal(h.insertions.length,0);assert.equal(h.toasts.length,accountSwitch?0:1);}
});
test('An unconfirmed removal restores its button and does not pretend the record was removed',async()=>{
 const h=removalFixture(),pending=h.run();h.fail();await pending;assert.equal(h.button.disabled,false);assert.equal(h.button.textContent,'Remove');assert.equal(h.renders,0);assert.equal(h.insertions.length,0);assert.match(h.toasts[0],/Check records before retrying/);
});
test('Typing during the refresh after a confirmed removal still cancels that refresh',async()=>{
 const h=removalFixture();let releaseRender:any,guard:any,markStarted:any;const started=new Promise(resolve=>markStarted=resolve);h.c.render=async(options:any)=>{guard=options.canCommit;markStarted();await new Promise(resolve=>releaseRender=resolve);if(guard())h.button.isConnected=false;};const pending=h.run();h.finish();await started;assert.equal(typeof guard,'function');for(const listener of h.listeners.get('input')||[])listener();assert.equal(guard(),false);releaseRender();await pending;assert.equal(h.button.isConnected,true);assert.match(h.insertions[0],/Your other edits are still here/);
});

test('Saving one form preserves an unrelated draft that already existed before the request',async()=>{
 const h=fixture('fitness-edit');h.c.document.querySelectorAll=()=>[{form:{},type:'text',tagName:'TEXTAREA',disabled:false,value:'Unsent note',defaultValue:''}];
 const pending=h.run();h.finish();await pending;assert.equal(h.renders,0);assert.match(h.form.innerHTML,/other edits are still here/);
});
test('The submitted form does not count as an unrelated draft when its own save succeeds',async()=>{
 const h=fixture('fitness-edit');h.c.document.querySelectorAll=()=>[{form:h.form,type:'number',tagName:'INPUT',disabled:false,value:'4',defaultValue:'3'}];
 const pending=h.run();h.finish();await pending;assert.equal(h.renders,1);
});
