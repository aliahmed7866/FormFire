import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createContext,runInContext} from 'node:vm';
import {readFileSync} from 'node:fs';

function fixture(){
 let finish:any,fail:any,dialogs=0,closed=0;
 const listeners=new Map<string,any[]>(),messages:string[]=[];
 const context=createContext({session:{user:{id:'alex',role:'admin'}},location:{hash:'#/portal/operations'},renderVersion:1,document:{addEventListener(name:string,fn:any){listeners.set(name,[...(listeners.get(name)||[]),fn]);},querySelectorAll(){return [{close(){closed++;}}];}},window:{addEventListener(){}},api:()=>new Promise((resolve,reject)=>{finish=resolve;fail=reject;}),toast:(s:string)=>messages.push(s)});
 runInContext(readFileSync(new URL('../public/operations.js',import.meta.url),'utf8'),context);
 context.openDialog=()=>dialogs++;
 runInContext('careDialog=openDialog;',context);
 return {context,listeners,messages,resolve:(value:any)=>finish(value),reject:(value:any)=>fail(value),get dialogs(){return dialogs;},get closed(){return closed;}};
}

for(const change of ['account','route','render','epoch'])test(`Late private deletion preview stays closed after ${change} changes`,async()=>{
 const h=fixture(),pending=runInContext("openCareDeletion('private-client')",h.context);
 if(change==='account')h.context.session.user={id:'client',role:'client'};
 if(change==='route')h.context.location.hash='#/portal/website';
 if(change==='render')h.context.renderVersion++;
 if(change==='epoch')runInContext('clearCareData()',h.context);
 h.resolve({user:{name:'Private client',email:'private@example.test'},counts:{}});await pending;assert.equal(h.dialogs,0);
});

test('Clearing workspace care erases private records, drafts and pending recovery state',()=>{
 const h=fixture();runInContext("careState={private:'record'};careDraft={business_name:'Private draft'};careDraftOwner='alex';careDirty=true;careBackupPending=true;clearCareData();",h.context);
 assert.equal(runInContext('careState===null&&careDraft===null&&careDraftOwner===null&&!careDirty&&!careBackupPending',h.context),true);assert.equal(h.closed,1);
});

test('A delayed workspace-care response cannot repopulate cleared account data',async()=>{
 const h=fixture(),pending=runInContext('operationsPage()',h.context);runInContext('clearCareData()',h.context);h.context.session.user={id:'client',role:'client'};h.resolve({deletion_requests:[{name:'Private client'}]});assert.equal(await pending,'');assert.equal(runInContext('careState',h.context),null);
});

test('A policy save on an earlier screen cannot replace a newer private draft',async()=>{
 const h=fixture(),names=['business_name','operating_country','support_email','privacy_email','privacy_text','retention_text','terms_text'];
 const fields:any=Object.fromEntries(names.map(name=>[name,{value:'Earlier '+name}]));fields.version={value:'2'};fields.namedItem=(name:string)=>fields[name];
 const button={disabled:false},error={textContent:''},form:any={dataset:{careForm:'policies'},isConnected:true,elements:fields,setAttribute(){},removeAttribute(){},querySelector:(selector:string)=>selector==='button[type=submit]'?button:selector==='[data-care-publish]'?null:error};
 const pending=Promise.all((h.listeners.get('submit')||[]).map(fn=>fn({target:form,preventDefault(){}})));assert.equal(button.disabled,true);
 h.context.location.hash='#/portal/operations?section=policies';h.context.renderVersion++;runInContext("careDraft={business_name:'Newer private title'};careDirty=true;careState={settings:{version:9}};",h.context);
 h.resolve({settings:{version:3}});await pending;
 assert.equal(runInContext('careDraft.business_name',h.context),'Newer private title');assert.equal(runInContext('careState.settings.version',h.context),9);assert.equal(runInContext('careDirty',h.context),true);assert.equal(button.disabled,false);assert.match(h.messages[0],/current screen is unchanged/);
});


test('Policy save keeps typing available while publication waits, then restores retry after failure',async()=>{
 const h=fixture(),attrs=new Map(),fields:any={version:{value:'2'},namedItem:()=>({value:'Private draft',readOnly:false})},button={disabled:false},publish={disabled:false},status={textContent:''},error={textContent:'',focus(){}},form:any={dataset:{careForm:'policies'},isConnected:true,elements:fields,setAttribute:(k:string,v:string)=>attrs.set(k,v),removeAttribute:(k:string)=>attrs.delete(k),querySelector:(s:string)=>s==='button[type=submit]'?button:s==='[data-care-publish]'?publish:s==='[data-care-save-status]'?status:error};
 const pending=Promise.all((h.listeners.get('submit')||[]).map(fn=>fn({target:form,preventDefault(){}})));assert.equal(button.disabled,true);assert.equal(publish.disabled,true);assert.equal(attrs.get('aria-busy'),'true');assert.match(status.textContent,/Saving private draft/);assert.equal(fields.namedItem('business_name').readOnly,false);
 h.reject(Error('Connection unavailable'));await pending;assert.equal(button.disabled,false);assert.equal(publish.disabled,false);assert.equal(attrs.has('aria-busy'),false);assert.match(error.textContent,/Connection unavailable/);assert.match(status.textContent,/Your edits are still here/);
});
