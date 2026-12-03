import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';

const script=readFileSync(new URL('../public/mobile-workspace.js',import.meta.url),'utf8');
function harness(){
 const listeners=new Map<string,any>(),nodes=new Map<string,any>(),classes=new Set<string>();
 const c=createContext({session:{user:{role:'admin'}},document:{
  querySelector:(selector:string)=>nodes.get(selector)||null,
  querySelectorAll:()=>[],
  body:{classList:{toggle:(name:string,value:boolean)=>value?classes.add(name):classes.delete(name),remove:(name:string)=>classes.delete(name)}},
  addEventListener:(name:string,fn:any)=>listeners.set(name,fn)
 }});
 runInContext(script,c);return {c,listeners,nodes,classes};
}

test('Owner dock selection handles canonical and internal routes without treating deeper or public routes as owner destinations',()=>{
 const {c}=harness();
 for(const [path,expected]of [['/portal','overview'],['/admin/','overview'],['/portal/requests?status=attention','requests'],['/admin/clients','clients'],['/portal/plans?view=recipes','plans'],['/portal/checkins','more'],['/request/private-id','more'],['/portal/clients/extra','more'],['/','more']]){
  c.path=path;assert.equal(runInContext('mobileWorkspaceSection(path)',c),expected,path);
 }
});

test('Page jumps use existing visible destinations and identify the actual editor without reading private record names',()=>{
 const {c}=harness();
 const target=(kind='')=>({closest:()=>null,querySelector:()=>({dataset:{form:kind}})});
 const editor=target('recipe'),library=target(),hidden={...target(),closest:()=>({hidden:true})};
 c.content={querySelector:(s:string)=>s==='#editor'?editor:s.startsWith('.plan-library-tools')?library:s==='.guest-inbox'?hidden:null};
 const destinations=runInContext('mobileWorkspaceDestinations(content)',c);
 assert.deepEqual(Array.from(destinations,(d:any)=>d.label),['Find in library','Recipe editor']);
 assert.equal(destinations[1].target,editor);
 assert.ok(!destinations.some((d:any)=>d.label==='Dining enquiries'));
});

test('Overview quick tools are omitted from Money so payment forms remain the direct choices',()=>{
 const {c}=harness(),node={closest:()=>null,querySelector:()=>null};
 c.content={querySelector:(s:string)=>['.owner-tool-grid','form[data-form="payment"]','form[data-form="invoice"]','#owner-invoices'].includes(s)?node:null};
 assert.deepEqual(Array.from(runInContext('mobileWorkspaceDestinations(content)',c),(d:any)=>d.label),['Record a payment','Create an invoice','Saved invoices']);
});

test('Initialisation removes generated controls and clears phone spacing when leaving the owner workspace',()=>{
 const {c,classes}=harness();let removed=0,queries=0;
 c.document.querySelectorAll=()=>[{remove(){removed++;}}];c.document.querySelector=()=>{queries++;return null;};
 classes.add('has-owner-mobile-dock');c.session.user.role='client';runInContext('initMobileWorkspace()',c);
 assert.equal(queries,0);assert.equal(removed,1);assert.equal(classes.has('has-owner-mobile-dock'),false);
 c.session.user=null;runInContext('initMobileWorkspace()',c);assert.equal(queries,0);
 c.session.user={role:'admin'};runInContext('initMobileWorkspace()',c);assert.equal(queries,1);assert.equal(classes.has('has-owner-mobile-dock'),false);
});

test('Page jumps move focus and scroll without navigating, submitting, or changing a draft',()=>{
 const {c}=harness(),calls:any[]=[];let draft='Keep this unsaved wording';
 const heading={hasAttribute:()=>false,setAttribute:(k:string,v:string)=>calls.push(['attribute',k,v]),focus:(v:any)=>calls.push(['focus',v.preventScroll])};
 const detail={tagName:'DETAILS',open:false,parentElement:null};
 const target={tagName:'SECTION',parentElement:detail,closest:()=>null,matches:()=>false,querySelector:()=>heading,scrollIntoView:(v:any)=>calls.push(['scroll',v.behavior,v.block]),submit:()=>{draft='submitted';}};
 c.target=target;assert.equal(runInContext('focusMobileWorkspaceTarget(target)',c),true);
 assert.equal(detail.open,true);assert.equal(draft,'Keep this unsaved wording');
 assert.deepEqual(calls,[['attribute','tabindex','-1'],['focus',true],['scroll','instant','start']]);
 target.closest=()=>({hidden:true});assert.equal(runInContext('focusMobileWorkspaceTarget(target)',c),false);assert.equal(calls.length,3);
});

test('More reuses the existing disclosure and does not open routes or focus a text field',()=>{
 const {c,listeners,nodes}=harness();let expanded='false',focused=0,scrolled=0;
 const toggle={getAttribute:()=>expanded,focus:()=>focused++};
 const nav={querySelector:()=>toggle,scrollIntoView:()=>scrolled++};
 const owner={querySelector:()=>nav};
 const attrs=new Map<string,string>(),more={closest:()=>owner,setAttribute:(k:string,v:string)=>attrs.set(k,v)};
 nodes.set('.owner-workspace [data-section-toggle]',toggle);nodes.set('[data-mobile-workspace-more]',more);
 c.setSections=(open:boolean)=>{expanded=String(open);};
 const click={target:{closest:(s:string)=>s==='[data-mobile-workspace-more]'?more:null}};
 listeners.get('click')(click);assert.equal(expanded,'true');assert.equal(attrs.get('aria-expanded'),'true');assert.equal(focused,1);assert.equal(scrolled,1);
 listeners.get('click')(click);assert.equal(expanded,'false');assert.equal(attrs.get('aria-expanded'),'false');assert.equal(focused,1);
 c.session.user.role='client';listeners.get('click')(click);assert.equal(expanded,'false');
});
