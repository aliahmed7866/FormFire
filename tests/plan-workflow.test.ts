import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createContext,runInContext} from 'node:vm';
import {readFileSync} from 'node:fs';
function fixture(){
 let resolve:any;const writes:any[]=[],preview={innerHTML:'Original',querySelector:()=>({focus(){}}),scrollIntoView(){}},button={textContent:'Preview client plan'};
 const form={isConnected:true,innerHTML:'Original form',elements:{request_id:{value:'request'},template_id:{value:'template'},customisation:{value:'Tailored'},reviewed:{checked:true},idempotency_key:{value:'stable-key'}},querySelector:(s:string)=>s==='[type="submit"]'?button:preview,removeAttribute(){}};
 const c=createContext({form,document:{addEventListener(){}},window:{addEventListener(){}},session:{user:{id:'owner',role:'admin'}},location:{hash:'#/portal/plans?view=publish'},renderVersion:1,api:(...args:any[])=>{writes.push(args);return new Promise(r=>resolve=r);},encodeURIComponent,link:()=>'<a>Open</a>',crypto:{randomUUID:()=> 'new-key'}});
 runInContext(readFileSync(new URL('../public/plan-workflow.js',import.meta.url),'utf8'),c);runInContext("publicationReviewMarkup=()=>'<review>'",c);
 return {c,form,preview,button,writes,run:()=>runInContext('submitPlanPublication({},form)',c),finish:(p:any)=>resolve(p)};
}
for(const change of ['owner','route','render','detached'])test(`A late plan preview cannot replace the ${change} view`,async()=>{
 const h=fixture(),pending=h.run();if(change==='owner')h.c.session.user.id='someone-else';if(change==='route')h.c.location.hash='#/portal/clients';if(change==='render')h.c.renderVersion++;if(change==='detached')h.form.isConnected=false;
 h.finish({client:{name:'Client'},revision:'review'});await pending;assert.equal(h.preview.innerHTML,'Original');assert.equal(h.button.textContent,'Preview client plan');
});
test('Publication captures the reviewed input and key; a late response cannot rewrite another account',async()=>{
 const h=fixture();let pending=h.run();h.finish({client:{name:'Client'},revision:'review'});await pending;assert.equal(h.preview.innerHTML,'<review>');assert.equal(h.writes.length,1);
 pending=h.run();assert.equal(h.writes[1][0],'/admin/assignments');assert.equal(h.writes[1][2].review_revision,'review');assert.equal(h.writes[1][2].idempotency_key,'stable-key');h.c.session.user.id='different-owner';h.finish({id:'saved'});await pending;assert.equal(h.form.innerHTML,'Original form');
});
