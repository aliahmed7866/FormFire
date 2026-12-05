import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createContext,runInContext} from 'node:vm';
import {readFileSync} from 'node:fs';
import {ownerGuide} from '../src/owner-guide.ts';

function harness(){
 const listeners=new Map<string,any>(),windowListeners=new Map<string,any>(),nodes=new Map<string,any>();
 const element=()=>({dataset:{},attrs:new Map<string,string>(),classes:new Set<string>(),focused:false,textContent:'',querySelector:(_s:string):any=>null,setAttribute(k:string,v:string){this.attrs.set(k,v);},getAttribute(k:string){return this.attrs.get(k);},focus(){this.focused=true;},classList:{toggle(_k:string,_v:boolean){}}});
 const header=element(),nav=element(),toggle=element(),section=element(),label=element(),sectionLabel=element(),body=element();
 for(const e of [header,nav,body])e.classList.toggle=(k,v)=>{if(v)e.classes.add(k);else e.classes.delete(k);};
 Object.assign(toggle,{querySelector:()=>label});
 section.querySelector=selector=>selector==='[data-section-label]'?sectionLabel:null;
 nodes.set('.site-header',header);nodes.set('.workspace-nav',nav);nodes.set('[data-nav-toggle]',toggle);nodes.set('[data-section-toggle]',section);
 const c=createContext({document:{body,querySelector(selector:string){if(selector==='.site-header.menu-open')return header.classes.has('menu-open')?header:null;if(selector==='.workspace-nav.sections-open')return nav.classes.has('sections-open')?nav:null;return nodes.get(selector)||null;},addEventListener:(k:string,f:any)=>listeners.set(k,f)},window:{innerWidth:390,addEventListener:(k:string,f:any)=>windowListeners.set(k,f)},location:{port:'8086'},session:{instance:{kind:'demo',label:'Fictional demo'}},route:()=>'/portal/plans',esc:(v:string)=>String(v).replaceAll('<','&lt;'),api:async()=>({instance:{label:'Fictional demo'},csrf:'fresh'})});
 runInContext(readFileSync(new URL('../public/navigation.js',import.meta.url),'utf8'),c);
 const click=(selector:string,target:any)=>listeners.get('click')({target:{closest:(s:string)=>s===selector?target:null}});
 return {c,header,nav,toggle,section,label,sectionLabel,body,nodes,listeners,windowListeners,click};
}
test('Contextual help reaches a current guide article and remains absent from client shortcuts',()=>{
 const h=harness(),ids=new Set(ownerGuide(true).articles.map(article=>article.id));
 h.c.link=(path:string,title:string)=>({path,title});h.c.query=()=>new URLSearchParams();
 for(const tab of ['requests','clients','checkins','plans','training','nutrition','rhythm','progress','fitness','services','money','creations','website','contact','operations','security','audit','setup']){
  const help=runInContext(`ownerPageHelp('${tab}')`,h.c);assert.ok(ids.has(new URL('https://fixture.test'+help.path).searchParams.get('article')!),tab);assert.equal(help.title,'Help with this page');
 }
 for(const [tab,params]of [['plans','view=exercises'],['plans','view=recipes'],['plans','view=publish'],['operations','section=backup'],['operations','section=deletion']]){
  h.c.query=()=>new URLSearchParams(params);const help=runInContext(`ownerPageHelp('${tab}')`,h.c);assert.ok(ids.has(new URL('https://fixture.test'+help.path).searchParams.get('article')!));
 }
 assert.equal(runInContext('ownerPageHelp()',h.c).path,'/admin/guide');
 assert.equal(runInContext('workspaceTasks(false)',h.c).some((task:any)=>task.href==='/portal/guide'),false);
 assert.equal(runInContext('workspaceTasks(true)',h.c).some((task:any)=>task.href==='/portal/guide'),true);
});
test('Phone menus toggle accessibly, close on Escape with focus restored, and reset at desktop widths',async()=>{
 const h=harness();await h.click('[data-nav-toggle]',h.toggle);
 assert.ok(h.header.classes.has('menu-open'));assert.equal(h.toggle.attrs.get('aria-expanded'),'true');assert.equal(h.label.textContent,'Close');
 let prevented=false;h.listeners.get('keydown')({key:'Escape',preventDefault(){prevented=true;}});
 assert.equal(h.toggle.attrs.get('aria-expanded'),'false');assert.ok(h.toggle.focused);assert.ok(prevented);
 await h.click('[data-section-toggle]',h.section);assert.ok(h.nav.classes.has('sections-open'));assert.equal(h.section.attrs.get('aria-expanded'),'true');
 assert.equal(h.sectionLabel.textContent,'Close');
 h.listeners.get('keydown')({key:'Escape',preventDefault(){}});assert.ok(h.section.focused);assert.equal(h.section.attrs.get('aria-expanded'),'false');
 assert.equal(h.sectionLabel.textContent,'Browse');
 await h.click('[data-nav-toggle]',h.toggle);await h.click('.site-header a',{});assert.equal(h.toggle.attrs.get('aria-expanded'),'false');
 await h.click('[data-section-toggle]',h.section);await h.click('[data-nav-toggle]',h.toggle);h.c.window.innerWidth=1440;h.windowListeners.get('resize')();assert.equal(h.toggle.attrs.get('aria-expanded'),'false');assert.equal(h.section.attrs.get('aria-expanded'),'false');
});
test('Keyboard opening starts at the first menu link and leaving the header closes the disclosure',async()=>{
 const h=harness(),first={focused:false,focus(){this.focused=true;}};
 h.nodes.set('#main-menu a:not([hidden])',first);
 await h.listeners.get('click')({detail:0,target:{closest:(selector:string)=>selector==='[data-nav-toggle]'?h.toggle:null}});
 assert.equal(first.focused,true);assert.equal(h.toggle.attrs.get('aria-expanded'),'true');
 const inside={};h.header.contains=(node:any)=>node===inside;
 h.listeners.get('focusout')({relatedTarget:inside});assert.equal(h.toggle.attrs.get('aria-expanded'),'true');
 h.listeners.get('focusout')({relatedTarget:{}});assert.equal(h.toggle.attrs.get('aria-expanded'),'false');
});
test('The public menu closes from its button or an outside click, but stays open for clicks inside the header',async()=>{
 const h=harness();
 await h.click('[data-nav-toggle]',h.toggle);
 await h.click('.site-header',h.header);
 assert.equal(h.toggle.attrs.get('aria-expanded'),'true');assert.ok(h.header.classes.has('menu-open'));assert.equal(h.label.textContent,'Close');
 await h.click('[data-nav-toggle]',h.toggle);
 assert.equal(h.toggle.attrs.get('aria-expanded'),'false');assert.ok(!h.header.classes.has('menu-open'));assert.equal(h.label.textContent,'Menu');
 await h.click('[data-nav-toggle]',h.toggle);
 await h.click('#main',{});
 assert.equal(h.toggle.attrs.get('aria-expanded'),'false');assert.ok(!h.header.classes.has('menu-open'));assert.equal(h.label.textContent,'Menu');
});
test('Cloud sign-in help and connection feedback describe the online account without a fictional local port',async()=>{
 const h=harness();h.c.session={instance:{kind:'cloud',label:'Cloud test workspace'},mode:'cloud-test'};h.c.location.port='';h.c.location.protocol='https:';
 assert.match(runInContext('workspaceIdentity()',h.c),/Your FORM & FIRE space/);
 assert.doesNotMatch(runInContext('workspaceIdentity()',h.c),/test|Port|8085/);
 assert.match(runInContext('loginHelp()',h.c),/saved recovery code/);
 assert.doesNotMatch(runInContext('loginHelp()',h.c),/another port|Termux/);
 const feedback={textContent:''},check={disabled:false,closest:()=>({querySelector:()=>feedback})};
 h.c.api=async()=>h.c.session;await h.click('[data-connection-check]',check);
 assert.match(feedback.textContent,/Connected to FORM & FIRE\./);assert.doesNotMatch(feedback.textContent,/port|test/);
});
test('Five labelled client destinations simplify the workspace without exposing admin destinations',()=>{
 const h=harness(),client=runInContext('workspaceTabs()',h.c);assert.ok(client.includes('aria-controls="workspace-links"'));assert.ok(client.includes('href="#/portal/plans" class="client-primary-link active" aria-current="page"'));assert.ok(!client.includes('#/admin'));
 const primary=client.match(/<nav class="client-primary-links"[^>]*>(.*?)<\/nav>/s)?.[1]||'';
 assert.deepEqual([...primary.matchAll(/href="#([^"]+)"/g)].map(m=>m[1]),['/portal','/portal/plans','/portal/recipes','/portal/progress','/portal/profile']);
 assert.deepEqual([...primary.matchAll(/class="client-primary-label">([^<]+)</g)].map(m=>m[1]),['Today','Train','Eat','Progress','Account']);
 assert.equal((primary.match(/<svg/g)||[]).length,5);assert.equal((primary.match(/aria-hidden="true" focusable="false"/g)||[]).length,5);
 assert.ok(primary.includes('Training & meal plans'));assert.ok(client.includes('>My plans<span'));
 h.c.route=()=>'/admin/requests';const admin=runInContext('workspaceTabs(true)',h.c);assert.ok(admin.includes('href="#/portal/requests" class="active" aria-current="page"'));assert.ok(admin.includes('#/portal/plans'));assert.ok(!admin.includes('#/admin'));
 assert.ok(!admin.includes('client-primary-links'));
});
test('Expandable client shortcuts preserve every existing destination, and admin programme review is reachable',()=>{
 const h=harness();
 for(const [admin,expected] of [
  [false,['','today','movement','programmes','progress','nutrition','recipes','planner','rhythm','learn','shopping','feel-good','requests','plans','checkins','money','contact','profile']],
  [true,['','requests','clients','training','plans','nutrition','rhythm','checkins','progress','fitness','services','money','audit','contact','setup','creations','site-mode','website','security','operations','guide']]
 ] as const){
  const html=runInContext(`workspaceTabs(${admin})`,h.c),base='/portal';
  const paths=[...html.matchAll(/href="#([^"]+)"/g)].map(m=>m[1]);
  assert.deepEqual([...new Set(paths)].sort(),expected.map(p=>base+(p?'/'+p:'')).sort());
  if(admin)assert.equal(paths.length,expected.length);
  else{
   assert.equal((html.match(/<details /g)||[]).length,3);assert.ok(html.includes('aria-label="More client shortcuts"'));
   // The inclusive My plans shortcut remains available alongside the Train primary link.
   assert.equal(paths.filter(p=>p==='/portal/plans').length,2);
   assert.equal((html.match(/<details [^>]* open>/g)||[]).length,1);
  }
  assert.equal((html.match(/role="group"/g)||[]).length,admin?4:3);
  for(let group=0;group<(admin?4:3);group++)assert.ok(html.includes(`id="workspace-group-${group}"`));
 }
});
test('Related routes highlight the appropriate primary destination while shortcuts identify the exact page',()=>{
 const h=harness();
 for(const [group,paths] of [
  ['today',['/portal','/portal/today','/portal/checkins','/portal/rhythm','/portal/requests','/portal/contact','/portal/learn','/portal/feel-good']],
  ['train',['/portal/plans','/portal/movement']],
  ['eat',['/portal/recipes','/portal/recipe','/portal/foods','/portal/nutrition','/portal/planner','/portal/shopping','/portal/cook','/portal/adapt','/portal/catering']],
  ['progress',['/portal/progress']],['account',['/portal/profile','/portal/money']]
 ] as const){
  for(const path of paths){
   h.c.route=()=>path;assert.equal(runInContext('clientPrimarySection()',h.c),group,path);
   const html=runInContext('workspaceTabs()',h.c),primary=html.match(/<nav class="client-primary-links"[^>]*>(.*?)<\/nav>/s)?.[1]||'';
   assert.equal((primary.match(/client-primary-link active/g)||[]).length,1,path);
   const active=primary.match(/<a href="#([^"]+)" class="client-primary-link active" aria-current="([^"]+)"/);
   assert.equal(active?.[1],({today:'/portal',train:'/portal/plans',eat:'/portal/recipes',progress:'/portal/progress',account:'/portal/profile'})[group],path);
   assert.equal(active?.[2],path===active?.[1]?'page':'true',path);
  }
 }
 h.c.route=()=>'/portal/today';const html=runInContext('workspaceTabs()',h.c);assert.ok(html.includes('href="#/portal/today" class="active" aria-current="page"'));assert.ok(html.includes('<strong>Daily schedule</strong>'));
 h.c.route=()=>'/portal/catering?id=recipe-1';assert.equal(runInContext('clientPrimarySection()',h.c),'eat');assert.ok(runInContext('workspaceTabs()',h.c).includes('<strong>Group quantities</strong>'));
});
test('Client mobile navigation reserves safe-area space and resets when leaving the client workspace',()=>{
 const h=harness();h.nodes.set('.client-workspace-nav',h.nav);runInContext('syncNavigation()',h.c);assert.ok(h.body.classes.has('has-client-navigation'));
 h.nodes.delete('.client-workspace-nav');runInContext('syncNavigation()',h.c);assert.ok(!h.body.classes.has('has-client-navigation'));
 const css=readFileSync(new URL('../public/navigation-experience.css',import.meta.url),'utf8');
 const mobile=css.slice(css.indexOf('@media(max-width:760px)'),css.indexOf('@media(max-width:340px)'));
 assert.match(mobile,/body\.has-client-navigation\{padding-bottom:calc\(82px \+ env\(safe-area-inset-bottom,0px\)\)/);
 assert.match(mobile,/\.client-workspace-nav \.client-primary-links\{position:fixed;inset:auto 0 0/);
 assert.match(mobile,/grid-template-columns:repeat\(5,minmax\(0,1fr\)\)/);
 assert.match(mobile,/body\.has-client-navigation #toast\{bottom:calc\(88px \+ env\(safe-area-inset-bottom,0px\)\)/);
 assert.match(mobile,/scroll-margin-bottom:calc\(94px \+ env\(safe-area-inset-bottom,0px\)\)/);
});
test('Skip to content focuses main without changing the application route',async()=>{
 const h=harness();let focused=false,scrolled=false,prevented=false;
 h.nodes.set('#main',{focus(){focused=true;},scrollIntoView(){scrolled=true;}});
 await h.listeners.get('click')({target:{closest:(selector:string)=>selector==='a[href="#main"]'?{}:null},preventDefault(){prevented=true;}});
 assert.ok(focused&&scrolled&&prevented);assert.equal(h.c.route(),'/portal/plans');
});
test('Password visibility and connection checks preserve entered values and refresh only the session',async()=>{
 const h=harness(),input={type:'password',value:'Keep this exact password'},button={textContent:'Show password',setAttribute(_k:string,v:string){this.pressed=v;},pressed:'false'};
 h.nodes.set('#auth-password',input);await h.click('[data-password-toggle]',button);assert.equal(input.type,'text');assert.equal(button.pressed,'true');await h.click('[data-password-toggle]',button);assert.equal(input.type,'password');assert.equal(input.value,'Keep this exact password');
 const feedback={textContent:''},check={disabled:false,closest:()=>({querySelector:()=>feedback})};let calls=0;
 h.c.api=async(path:string)=>{assert.equal(path,'/session');calls++;return {instance:{label:'Fictional demo'},csrf:'fresh'};};
 await h.click('[data-connection-check]',check);assert.equal(calls,1);assert.equal(check.disabled,false);assert.match(feedback.textContent,/Connected to Fictional demo on port 8086/);assert.equal(h.c.session.csrf,'fresh');assert.equal(input.value,'Keep this exact password');
});
test('Task search matches everyday phrases and stays within the selected role',()=>{
 const h=harness();
 const search=(admin:boolean,term:string)=>JSON.parse(runInContext(`JSON.stringify(workspaceTaskMatches(${admin},${JSON.stringify(term)}))`,h.c));
 assert.ok(search(false,'log food').some((task:any)=>task.href==='/portal/nutrition'));
 assert.ok(search(false,'check in').some((task:any)=>task.href==='/portal/checkins'));
 assert.ok(search(false,'workout').some((task:any)=>task.href==='/portal/today'));
 assert.ok(search(false,'How do I log a workout?').some((task:any)=>task.href==='/portal/today'));
 assert.ok(search(false,'Where are my check-ins?').some((task:any)=>task.href==='/portal/checkins'));
 assert.ok(search(true,'How do I publish a plan?').some((task:any)=>task.href==='/portal/plans'));
 assert.ok(search(true,'publish').some((task:any)=>task.href==='/portal/plans'));
 assert.ok(search(false,'publish').every((task:any)=>task.href.startsWith('/portal')));
 assert.equal(search(false,'zzzz no task').length,0);
 assert.equal(search(false,'  ').length,0);
 assert.equal(search(false,'How do I?').length,0);
 for(const admin of [false,true])for(const task of search(admin,'e'))assert.ok(task.href.startsWith('/portal'));
 assert.equal(search(false,'<script>').length,0);
 assert.equal(search(false,'publish a creation').length,0);assert.ok(search(true,'publish a creation').some((task:any)=>task.href==='/portal/creations'));
 assert.equal(search(false,'clients').length,0);
});
test('Task search stays within the optional sections disclosure without hiding itself while searching',()=>{
 const h=harness();
 for(const admin of [false,true]){
  const html=runInContext(`workspaceTabs(${admin})`,h.c),toggle=html.indexOf('data-section-toggle'),links=html.indexOf('id="workspace-links"'),finder=html.indexOf('data-task-finder');
  assert.ok(toggle>=0&&links>toggle&&finder>links,'Search follows the section toggle and belongs to its controlled region');
  assert.equal((html.match(/id="workspace-task-query"/g)||[]).length,1);
 }
 const css=readFileSync(new URL('../public/navigation-experience.css',import.meta.url),'utf8');
 assert.match(css,/\.workspace-nav\.task-searching \.workspace-nav-group\{display:none!important\}/);
 assert.doesNotMatch(css,/\.workspace-nav\.task-searching>\.tabs/);
});
test('Browser titles identify each destination without putting client records in history',()=>{
 const h=harness();
 for(const path of ['/portal/today?date=2026-10-01','/admin/clients','/request/private-client-id','/plan/private-title-id'])assert.equal(runInContext(`pageTitle(${JSON.stringify(path)})`,h.c),'Sign in · FORM & FIRE');
 h.c.session.user={role:'client'};
 for(const [path,title] of [['/portal','Today'],['/portal/today?date=2026-10-01','Daily schedule'],['/portal/nutrition','Food diary'],['/portal/profile','My details'],['/request/private-client-id','Conversation'],['/plan/private-title-id','Published plan'],['/login','Sign in'],['/privacy','Privacy'],['/unknown','Page not found']])assert.equal(runInContext(`pageTitle(${JSON.stringify(path)})`,h.c),title+' · FORM & FIRE');
 assert.equal(runInContext("pageTitle('/google-setup')",h.c),'Your space · FORM & FIRE');
 h.c.session.user={role:'admin'};assert.equal(runInContext("pageTitle('/google-setup')",h.c),'Connection setup · FORM & FIRE');assert.equal(runInContext("pageTitle('/test-admin')",h.c),'Setup & testing · FORM & FIRE');assert.equal(runInContext("pageTitle('/admin/requests?search=Private%20name')",h.c),'Requests · Your workspace · FORM & FIRE');
 assert.equal(runInContext("pageTitle('/portal/constructor')",h.c),'Your space · FORM & FIRE');
});


test('Live navigation has no test banner while fictional demo instances stay visibly distinct',()=>{
 const h=harness(),banner={hidden:true};h.nodes.set('[data-demo-banner]',banner);
 h.c.session={instance:{kind:'cloud',label:'Cloud test workspace'},mode:'cloud'};runInContext('syncNavigation()',h.c);assert.equal(banner.hidden,true);
 for(const mode of ['cloud','cloud-test']){h.c.session={mode,instance:{kind:'cloud'}};assert.equal(runInContext('isCloudWorkspace()',h.c),true);assert.doesNotMatch(runInContext('workspaceIdentity()+loginHelp()',h.c),/Cloud test|Termux|on port|another port|test data|Alex’s admin/i);}
 h.c.session={instance:{kind:'demo',label:'Fictional demo'},mode:'local-test'};runInContext('syncNavigation()',h.c);assert.equal(banner.hidden,false);assert.match(runInContext('loginHelp()',h.c),/form-fire-demo/);
 h.c.session={instance:{kind:'local'},mode:'local-test'};runInContext('syncNavigation()',h.c);assert.equal(banner.hidden,true);
 const index=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');assert.match(index,/<div class="test-banner" data-demo-banner hidden>/);assert.doesNotMatch(index,/CLOUD TEST|SAMPLE DATA ONLY/);
});
test('Cloud connection help preserves form data without describing the live site as a Termux server',async()=>{
 const h=harness(),feedback={textContent:''},button={disabled:false,closest:()=>({querySelector:()=>feedback})};
 h.c.api=async()=>({instance:{kind:'cloud'},mode:'cloud',csrf:'fresh'});
 await h.click('[data-connection-check]',button);assert.equal(button.disabled,false);assert.match(feedback.textContent,/Connected to FORM & FIRE/);assert.doesNotMatch(feedback.textContent,/port|Termux|test workspace/i);
 assert.ok(runInContext("workspaceTaskMatches(true,'privacy')",h.c).some((task:any)=>task.href==='/portal/operations'));
 h.c.session.user={role:'admin'};assert.equal(runInContext("pageTitle('/admin/operations')",h.c),'Workspace care · Your workspace · FORM & FIRE');
 assert.ok(runInContext("workspaceTaskMatches(false,'privacy')",h.c).every((task:any)=>task.href.startsWith('/portal')));
});

test('Published client plans keep Train selected in the everyday navigation',()=>{const h=harness();h.c.route=()=>'/plan/published-version';const html=runInContext('clientWorkspaceTabs()',h.c);assert.match(html,/Published plan/);assert.match(html,/href="#\/portal\/plans" class="client-primary-link active" aria-current="true"/);});
