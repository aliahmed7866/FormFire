import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createContext,runInContext} from 'node:vm';
import {readFileSync} from 'node:fs';
const fixture={version:'1',title:'Your workspace guide',intro:'Small steps, at your pace.',categories:[{id:'start',label:'Getting started'},{id:'website',label:'Your website'}],quickStart:[{title:'Start here',description:'Find your way around.',article:'welcome'}],articles:[
 {id:'welcome',category:'start',title:'Welcome',summary:'Find your tools',steps:['Open Your space.','Use the guide search.'],notes:['Reading does not complete a task.'],links:[{label:'Open workspace',path:'/admin'}],related:['photos']},
 {id:'photos',category:'website',title:'Upload photos',summary:'A photo for a creation',steps:['Open Creations.','Add a photo, then publish.'],notes:['An uploaded photo is private until published.'],links:[{label:'Open Creations',path:'/admin/creations'}],related:['welcome']},
 {id:'copy',category:'website',title:'Edit website copy',summary:'Words visitors can read',steps:['Save a private draft.'],notes:[],links:[],related:[]}
]};
function harness(){
 const listeners=new Map<string,any>(),count={textContent:''},results={innerHTML:''},attrs=new Map();
 const root={dataset:{},isConnected:true,innerHTML:'Loading guide',setAttribute(k:string,v:string){attrs.set(k,v);},removeAttribute(k:string){attrs.delete(k);},replaceChildren(){this.innerHTML='';},querySelector(selector:string){return selector==='#owner-guide-count'?count:selector==='[data-guide-results]'?results:null;},querySelectorAll(){return [];}};
 const escape=(value:any)=>String(value??'').replace(/[&<>"']/g,(character:string)=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]!));
 const calls:any[]=[];
 const c=createContext({AbortController,URLSearchParams,session:{user:{id:'owner',role:'admin'}},renderVersion:3,location:{hash:'#/portal/guide'},history:{state:null,pushState(){}},document:{querySelector:(selector:string)=>selector==='[data-owner-guide]'?root:null,addEventListener:(type:string,fn:any)=>listeners.set(type,fn)},esc:escape,workspacePath:(path:string)=>path.replace(/^\/admin(?=\/|\?|$)/,'/portal'),link:(path:string,title:string)=>`<a href="#${escape(path.replace(/^\/admin(?=\/|\?|$)/,'/portal'))}">${escape(title)}</a>`,query:()=>new URLSearchParams(),fetch:async(path:string,options:any)=>{calls.push({path,options});return {ok:true,json:async()=>fixture};}});
 runInContext(readFileSync(new URL('../public/owner-guide.js',import.meta.url),'utf8'),c);c.fixture=fixture;
 return {c,root,results,count,calls,attrs,listeners};
}
test('Owner guide validates its structured contract and searches every procedure with categories',()=>{
 const {c}=harness();
 assert.equal(runInContext("ownerGuideMatches(fixture,'private publish','website').length",c),1);
 assert.equal(runInContext("ownerGuideMatches(fixture,'PHOTOS','website')[0].id",c),'photos');
 assert.equal(runInContext("ownerGuideMatches(fixture,'photo','start').length",c),0);
 assert.equal(runInContext('ownerGuideMatches(fixture).length',c),3);
 assert.throws(()=>runInContext('ownerGuideModel({...fixture,articles:[fixture.articles[0],fixture.articles[0]]})',c),/could not be read/);
});
test('Only an owner view requests protected guide data and every read bypasses caches',async()=>{
 const h=harness();await runInContext('initOwnerGuide()',h.c);
 assert.equal(h.calls.length,1);assert.equal(h.calls[0].path,'/api/admin/guide');assert.equal(h.calls[0].options.cache,'no-store');assert.equal(h.calls[0].options.credentials,'same-origin');
 assert.equal(h.count.textContent,'Showing 3 of 3 guides.');assert.match(h.root.innerHTML,/not a record of completed tasks/);assert.equal(h.attrs.has('aria-busy'),false);
 for(const user of [null,{id:'client',role:'client'}]){const other=harness();other.c.session.user=user;await runInContext('initOwnerGuide()',other.c);assert.equal(other.calls.length,0);assert.doesNotMatch(await runInContext('renderOwnerGuide()',other.c),/data-owner-guide/);}
});
test('Guide text is escaped, unknown related IDs are ignored, and unsafe tool destinations are discarded',async()=>{
 const h=harness();h.c.unsafe={...fixture,articles:[{...fixture.articles[0],title:'<img src=x onerror=alert(1)>',steps:['<script>bad()</script>'],links:[{label:'<b>Safe</b>',path:'/admin/website?x="'},{label:'External',path:'//attacker.test'},{label:'Script',path:'javascript:alert(1)'},{label:'Backslash',path:'/\\attacker.test'}],related:['not-a-guide']}]};
 runInContext('ownerGuideData=ownerGuideModel(unsafe)',h.c);const html=runInContext('ownerGuideArticle(ownerGuideData.articles[0])',h.c);
 assert.match(html,/&lt;img/);assert.match(html,/&lt;script/);assert.doesNotMatch(html,/<img|<script|attacker|javascript:|not-a-guide/);assert.match(html,/#\/portal\/website\?x=&quot;/);assert.match(html,/&lt;b&gt;Safe/);
});
for(const change of ['location.hash="#/portal/clients"','session={user:{id:"another-owner",role:"admin"}}','session={user:{id:"owner",role:"client"}}','renderVersion++'])test('A late guide response cannot commit after '+change,async()=>{
 const h=harness();let release:any;h.c.fetch=()=>new Promise(resolve=>release=()=>resolve({ok:true,json:async()=>fixture}));
 const pending=runInContext('initOwnerGuide()',h.c);runInContext(change,h.c);release();await pending;
 assert.equal(runInContext('ownerGuideData',h.c),null);assert.equal(h.root.innerHTML,'Loading guide');
});
test('Logout erases loaded guide state and aborts a pending read even before another page renders',async()=>{
 const h=harness();let signal:any,release:any;h.c.fetch=(_path:any,options:any)=>{signal=options.signal;return new Promise(resolve=>release=()=>resolve({ok:true,json:async()=>fixture}));};
 const pending=runInContext('initOwnerGuide()',h.c);runInContext('clearOwnerGuide()',h.c);assert.equal(signal.aborted,true);assert.equal(h.root.innerHTML,'');release();await pending;assert.equal(runInContext('ownerGuideData',h.c),null);assert.equal(h.root.innerHTML,'');
});
test('Failed reads give a manual retry, while denied reads never show guide content',async()=>{
 for(const status of [403,503]){const h=harness();h.c.fetch=async()=>({ok:false,status});await runInContext('initOwnerGuide()',h.c);assert.match(h.root.innerHTML,/data-guide-retry/);assert.doesNotMatch(h.root.innerHTML,/data-guide-article/);assert.equal(h.attrs.has('aria-busy'),false);if(status===403)assert.match(h.root.innerHTML,/authorised account/);}
});
test('Search reports exact counts and a recoverable no-result state',async()=>{
 const h=harness();await runInContext('initOwnerGuide()',h.c);runInContext("ownerGuideSearch='missing phrase';updateOwnerGuideResults()",h.c);
 assert.equal(h.count.textContent,'Showing 0 of 3 guides matching your search.');assert.match(h.results.innerHTML,/No matching guides/);assert.match(h.results.innerHTML,/data-guide-clear/);
 runInContext("ownerGuideSearch='';ownerGuideCategory='website';updateOwnerGuideResults()",h.c);assert.equal(h.count.textContent,'Showing 2 of 3 guides.');assert.equal((h.results.innerHTML.match(/data-guide-article=/g)||[]).length,2);
});
