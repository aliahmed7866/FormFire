/* Accessible site navigation, workspace section picker and sign-in diagnostics. */
function isCloudWorkspace(){return session.instance?.kind==='cloud'||['cloud','cloud-test'].includes(session.mode);}
let menuOpenedAt=null;
function setMenu(open,{focus=false,firstLink=false}={}) {
  const header=document.querySelector('.site-header'),toggle=document.querySelector('[data-nav-toggle]');
  if(!header||!toggle)return;
  menuOpenedAt=open?location.href:null;
  header.classList.toggle('menu-open',open);toggle.setAttribute('aria-expanded',String(open));
  toggle.querySelector('[data-menu-label]').textContent=open?'Close':'Menu';
  if(focus)toggle.focus();
  else if(open&&firstLink)document.querySelector('#main-menu a:not([hidden])')?.focus();
}
function setSections(open,{focus=false}={}) {
  const nav=document.querySelector('.workspace-nav'),button=document.querySelector('[data-section-toggle]');
  if(!nav||!button)return;
  nav.classList.toggle('sections-open',open);button.setAttribute('aria-expanded',String(open));
  const label=button.querySelector('[data-section-label]');if(label)label.textContent=open?'Close':'Browse';
  if(focus)button.focus();
}
function workspaceIcon(name) {
  const shapes={
    today:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z"/>',
    train:'<path d="m8 8 8 8M6 10l4-4m4 12 4-4M3 7l4-4m10 18 4-4M3 3l4 4m10 10 4 4"/>',
    eat:'<path d="M4 3v6a3 3 0 0 0 6 0V3M7 3v18M19 3c-3 3-4 6-4 9h4V3Zm0 9v9"/>',
    progress:'<path d="M4 3v17h17M8 14l4-4 4 2 5-7"/><path d="M17 5h4v4"/>',
    account:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>'
  };
  return `<svg class="workspace-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${shapes[name]||shapes.today}</svg>`;
}
function clientPrimarySection(path=route()) {
  if(path.startsWith('/plan/'))return 'train';
  const section=path.split('?')[0].replace(/\/$/,'').split('/')[2]||'';
  if(['recipes','recipe','foods','nutrition','planner','shopping','cook','adapt','catering'].includes(section))return 'eat';
  if(['plans','movement','programmes'].includes(section))return 'train';
  if(section==='progress')return 'progress';
  if(['profile','money','security'].includes(section))return 'account';
  return 'today';
}
// Search destinations by the task, without touching page forms or fetching private records.
function workspaceTasks(admin=false) {
 const entries=admin?[
  ['', 'What needs my attention?', 'Overview, pending replies and the next useful action.', 'home overview dashboard queue'],
  ['requests','Review a request','Enquiries, saved updates and private dining bookings.','reply message inbox booking proposal approve'],
  ['training','Review programme records','Walk/run and strength companion attempts, or copy a review draft.','programme program couch 5k running exercise strength'],
  ['clients','Find a client','Client details, private notes and dated follow-ups.','people search profile notes followup follow-up reminder next step'],
  ['checkins','Reply to a check-in','Read the week, see their context and leave feedback.','weekly check in checkins check-in feedback reply energy'],
  ['plans','Create or publish a plan','Training, recipes and meal plans in the plan studio.','assign workout meal recipe exercise template library publish'],
  ['nutrition','Review food diaries','Recorded food and nutrition information.','meals eating diary calories'],
  ['rhythm','Review client weeks','Meal planning, habits and everyday routines.','planner cooking habit schedule'],
  ['progress','Review plan activity','Saved training and meal-plan activity.','workout completion history'],
  ['fitness','Review fitness progress','Comparable measurements and the client’s goal.','weight strength metrics chart trend'],
  ['creations','Publish a creation','Upload photos and tell the stories behind your work.','portfolio photo image gallery draft publish'],
  ['site-mode','Website mode','Choose your public website mode or pause for maintenance or a career break.','settings switch signups registration pause maintenance career break reopen'],
  ['website','Open website editor','Change words, colours and artwork. Arrange the homepage, preview and publish.','content cms about words copy colours colors art layout appearance'],
  ['security','Secure my account','Password, recovery codes and active sessions.','password recovery authenticator codes'],
  ['services','Manage services','Published services, descriptions and confirmed prices.','package price offers'],
  ['money','Review payments','Invoices, manual payment records and earnings.','invoice deposit refund revenue'],
  ['contact','Set contact options','Manage the contact channels clients can see.','whatsapp instagram phone'],
  ['audit','View activity history','Review recorded administration changes.','audit events security'],
  ['guide','How to use your workspace','Step-by-step help for every part of the app.','help guide manual tutorial instructions how to getting started learn troubleshooting backup publish'],
  ['setup','Launch checklist','Manage your public website and review the remaining launch checks.','setup launch review checklist'],
  ['operations','Workspace care','Business details, privacy, account requests and recovery copies.','settings policies backup recovery archive restore deletion requests retention']
 ]:[
  ['', 'My next step', 'Your daily hub and a few useful actions.', 'home today overview dashboard'],
  ['today','Follow today’s plan','Open scheduled workouts and meals; save what you did.','workout training exercise log session schedule'],
  ['plans','Open my plans','Training and meal plans Alex has published for you.','programme program coach assigned'],
  ['programmes','Explore training programmes','Couch to 5K and source-linked strength foundations.','running run couch 5k beginner exercise strength workout'],
  ['movement','Record an activity','Log a walk, a class or other movement you chose.','exercise workout training swimming running yoga cycling'],
  ['recipes','Find something to cook','Browse recipes and your saved favourites.','eat food meals dinner breakfast lunch vegan vegetarian favourite favorite quick'],
  ['planner','Plan my meals','Choose meals and quantities for the days ahead.','food week batch cooking servings'],
  ['shopping','Shop and prepare','Find your shopping list and preparation notes.','groceries ingredients checklist food'],
  ['nutrition','Log what I ate','Your food diary, with optional nutrition detail.','meals eating food calories breakfast lunch dinner journal'],
  ['progress','See my progress','Record a measurement or review comparable results.','weight strength fitness goal metrics chart trend'],
  ['checkins','Check in with Alex','Share your week and read coaching feedback.','weekly check in checkins check-in energy support reply'],
  ['requests','Track my requests','Enquiry status, agreed updates and booking records.','message inbox coach support enquiry booking'],
  ['rhythm','Shape my week','Choose habits that fit your life.','routine habit planner week'],
  ['profile','Update my details','Name, goals, preferences, time zone and units.','account settings password export delete dietary allergies profile'],
  ['money','See my payments','Agreed invoices and manual payment records.','invoice money cost price deposit'],
  ['contact','Contact Alex','Available ways to get in touch.','help whatsapp instagram support'],
  ['learn','Explore the field guide','Practical guides to training, food and routines.','learn tips help ideas'],
  ['feel-good','Take a little pause','Low-pressure ideas for a moment to yourself.','rest reset relaxing wellbeing lifestyle']
 ];
 return entries.map(([path,title,description,keywords])=>({href:'/portal'+(path?'/'+path:''),title,description,keywords}));
}
// Fixed page labels keep browser history useful without exposing client names or answers.
function pageTitle(path=route()) {
 const supplied=path.split('?')[0].replace(/\/$/,'')||'/',p=session.user?.role==='admin'?supplied.replace(/^\/portal(?=\/|$)/,'/admin'):supplied;
 const protectedPage=/^\/(portal|admin)(?:\/|$)/.test(p)||/^\/(request|plan)\/[^/]+$/.test(p);
 if(protectedPage&&!session.user)return 'Sign in · FORM & FIRE';
 const client={ '':'Today',today:'Daily schedule',plans:'My plans',movement:'Move your way',programmes:'Training programmes',recipes:'Recipes',recipe:'Recipe',foods:'Food library',nutrition:'Food diary',planner:'Meal planner',shopping:'Shop & prepare',cook:'Kitchen mode',adapt:'Recipe swaps',catering:'Group quantities',progress:'My progress',checkins:'Check-ins',requests:'My requests',rhythm:'My rhythm',security:'Account security',profile:'My details',money:'Payments',contact:'Contact Alex',learn:'Field guide','feel-good':'Feel-good ideas' };
 const coach={ '':'Overview',requests:'Requests',training:'Programme records',clients:'Clients',checkins:'Check-ins',plans:'Plan studio',nutrition:'Nutrition',rhythm:'Client weeks',progress:'Plan activity',fitness:'Fitness progress',services:'Services',money:'Money',contact:'Contact options',audit:'Activity',setup:'Launch checklist',creations:'Creations','site-mode':'Website mode',website:'Website editor',security:'Account security',operations:'Workspace care',guide:'How-to guide' };
 if(['/google-setup','/test-admin'].includes(p))return (session.user?.role==='admin'?(p==='/google-setup'?'Connection setup':'Setup & testing'):'Your space')+' · FORM & FIRE';
 if(p==='/'&&session.website?.mode!=='portfolio'&&typeof websiteCopy==='object'&&websiteCopy.hero_first)return websiteCopy.hero_first+' '+websiteCopy.hero_second+' · FORM & FIRE';
 if(p==='/'&&session.website?.mode==='portfolio')return 'Alex’s portfolio · FORM & FIRE';
 const publicPages={'/creations':'Made by Alex','/app':'App & connection','/':'Build strength. Eat brilliantly.','/work':'Work with Alex','/about':'Meet Alex','/chef':'Private dining enquiry','/enquire':'Coaching enquiry','/login':'Sign in','/register':'Create account','/recover':'Password recovery','/reset':'Reset password','/verify':session.requireVerification?'Verify account':'Sign in','/faq':'FAQs','/contact':'Contact Alex','/feel-good':'Feel-good ideas','/privacy':'Privacy','/terms':'Service terms'};
 if(/^\/portal(?:\/|$)/.test(p)){const section=p.slice('/portal'.length).replace(/^\//,'');return (Object.hasOwn(client,section)?client[section]:'Your space')+' · FORM & FIRE';}
 if(/^\/admin(?:\/|$)/.test(p)){if(session.user?.role!=='admin')return 'Your space · FORM & FIRE';const section=p.slice('/admin'.length).replace(/^\//,'');return (Object.hasOwn(coach,section)?coach[section]+' · Your workspace':'Your space')+' · FORM & FIRE';}
 if(/^\/request\/[^/]+$/.test(p))return 'Conversation · FORM & FIRE';
 if(/^\/plan\/[^/]+$/.test(p))return 'Published plan · FORM & FIRE';
 return (Object.hasOwn(publicPages,p)?publicPages[p]:'Page not found')+' · FORM & FIRE';
}
function workspaceTaskMatches(admin,queryText) {
 // People often ask a question instead of typing the exact name of a page.
 const commonWords=new Set(['a','an','and','are','can','do','for','how','i','in','is','it','me','my','of','on','the','to','where','with','your']);
 const words=String(queryText).toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim().split(/\s+/).filter(word=>word&&!commonWords.has(word));
 if(!words.length)return [];
 return workspaceTasks(admin).filter(task=>words.every(word=>(task.title+' '+task.description+' '+task.keywords).toLowerCase().includes(word)));
}
function workspaceTaskSearch(admin=false) {
 return `<div class="workspace-task-finder" data-task-finder data-task-audience="${admin?'coach':'client'}"><label for="workspace-task-query"><span aria-hidden="true">⌕</span> Find a task</label><div class="workspace-task-input"><input type="search" id="workspace-task-query" data-task-query placeholder="${admin?'Try clients or website':'Try meals or check-ins'}" autocomplete="off" aria-controls="workspace-task-results" aria-describedby="workspace-task-count"><button type="button" class="secondary small" data-task-clear hidden>Clear</button></div><p class="micro" id="workspace-task-count" role="status" aria-atomic="true">Search, or browse the sections below.</p><ul id="workspace-task-results" class="workspace-task-results" hidden></ul></div>`;
}
function updateWorkspaceTaskSearch(finder) {
 const input=finder.querySelector('[data-task-query]'),term=input.value.trim(),results=finder.querySelector('.workspace-task-results'),matches=workspaceTaskMatches(finder.dataset.taskAudience==='coach',term);
 finder.closest('.workspace-nav').classList.toggle('task-searching',!!term);
 finder.querySelector('[data-task-clear]').hidden=!term;results.hidden=!term;
 const current=route().split('?')[0].replace(/\/$/,'').replace(/^\/admin(?=\/|$)/,'/portal');
 results.innerHTML=matches.map(task=>`<li><a href="#${task.href}"${task.href===current?' aria-current="page"':''}><strong>${esc(task.title)}</strong><span>${esc(task.description)}</span>${task.href===current?'<em class="workspace-task-current">You’re here</em>':'<b aria-hidden="true">→</b>'}</a></li>`).join('');
 finder.querySelector('[role="status"]').textContent=term?(matches.length?`${matches.length} ${matches.length===1?'shortcut':'shortcuts'} found.`:'No matching shortcut. Try a simpler word, or clear to browse all sections.'):'Search, or browse the sections below.';
}
function workspaceGroupSummary(title,preview,icon='') {
 return `${icon?`<span aria-hidden="true">${icon}</span> `:''}<span class="workspace-group-title">${esc(title)}</span><small class="workspace-group-preview">${esc(preview)}</small>`;
}
function clientWorkspaceTabs() {
  const primary=[['','Today','today'],['plans','Train','train'],['recipes','Eat','eat'],['progress','Progress','progress'],['profile','Account','account']];
  const groups=[
    ['Your week','☀️',[['today','Daily schedule'],['plans','My plans'],['checkins','Check-ins'],['movement','Move your way'],['programmes','Training programmes'],['rhythm','My rhythm']],'Plans, activity, habits & check-ins'],
    ['Food & kitchen','🍽️',[['planner','Meal planner'],['shopping','Shop & prepare'],['nutrition','Food diary']],'Meal planner, shopping & food diary'],
    ['Support & ideas','💬',[['requests','My requests'],['contact','Contact Alex'],['money','Payments'],['learn','Field guide'],['feel-good','Feel-good ideas']],'Requests, contact, payments & guides']
  ];
  const path=route().split('?')[0].replace(/\/$/,''),active=clientPrimarySection(path);
  const titles={security:'Account security',adapt:'Recipe swaps',catering:'Group quantities',cook:'Kitchen mode',recipe:'Recipe',foods:'Food library'};
  const current=(path.startsWith('/plan/')?'Published plan':null)||titles[path.split('/')[2]]||groups.flatMap(([, ,links])=>links).find(([p])=>path==='/portal/'+p)?.[1]||primary.find(([p])=>path==='/portal'+(p?'/'+p:''))?.[1]||'Today';
  return `<aside class="workspace-nav client-workspace-nav"><nav class="client-primary-links" aria-label="Your everyday navigation">${primary.map(([p,title,icon])=>{const target='/portal'+(p?'/'+p:''),selected=icon===active;return `<a href="#${target}" class="client-primary-link${selected?' active':''}"${selected?` aria-current="${path===target?'page':'true'}"`:''}${icon==='train'?' title="Training & meal plans"':''}>${workspaceIcon(icon)}<span class="client-primary-label">${title}</span>${icon==='train'?'<small class="client-primary-description">Training & meal plans</small>':''}</a>`;}).join('')}</nav><button type="button" class="section-toggle" data-section-toggle aria-expanded="false" aria-controls="workspace-links"><span><small>More in your space</small><strong>${esc(current)}</strong></span><span class="section-toggle-hint"><span data-section-label>Browse</span> <span class="section-toggle-chevron" aria-hidden="true">⌄</span></span></button><nav id="workspace-links" class="tabs client-shortcuts" aria-label="More client shortcuts">${workspaceTaskSearch()}${groups.map(([title,icon,links,preview],group)=>`<details class="workspace-nav-group client-shortcut-group" role="group" aria-labelledby="workspace-group-${group}"${links.some(([p])=>path==='/portal/'+p)?' open':''}><summary id="workspace-group-${group}">${workspaceGroupSummary(title,preview,icon)}</summary><div class="workspace-nav-links">${links.map(([p,title])=>`<a href="#/portal/${p}"${path==='/portal/'+p?' class="active" aria-current="page"':''}>${esc(title)}<span aria-hidden="true">↗︎</span></a>`).join('')}</div></details>`).join('')}</nav></aside>`;
}
function workspaceTabs(admin=false) {
  if(!admin)return clientWorkspaceTabs();
  const groups=[
    ['Day to day',[['','Overview'],['requests','Requests'],['clients','Clients'],['training','Programme records'],['checkins','Check-ins']],'Requests, clients & check-ins'],
    ['Plans & progress',[['plans','Plan studio'],['nutrition','Nutrition'],['rhythm','Client weeks'],['progress','Plan activity'],['fitness','Fitness progress']],'Create plans & review client records'],
    ['Your website',[['site-mode','Website mode'],['creations','Creations'],['website','Website editor'],['contact','Contact options']],'Pages, portfolio & contact options'],
    ['Your business',[['services','Services'],['money','Money'],['operations','Workspace care'],['security','Account security'],['audit','Activity'],['guide','How-to guide'],['setup','Launch checklist']],'Services, payments, settings & help']
  ];
  const items=groups.flatMap(([,links])=>links);
  const base=admin?'/admin':'/portal',current=route().endsWith('/adapt')?'Recipe swaps':route().endsWith('/catering')?'Group quantities':route()==='/portal/cook'?'Kitchen mode':route()==='/portal/recipe'?'Recipe':route()==='/portal/foods'?'Food library':items.find(([p])=>route()===base+(p?'/'+p:''))?.[1]||'Overview';
  return `<aside class="workspace-nav"><button type="button" class="section-toggle" data-section-toggle aria-expanded="false" aria-controls="workspace-links"><span><small>${admin?'Alex’s workspace':'Your space'}</small><strong>${esc(current)}</strong></span><span class="section-toggle-hint"><span data-section-label>Browse</span> <span class="section-toggle-chevron" aria-hidden="true">⌄</span></span></button><nav id="workspace-links" class="tabs" aria-label="Workspace sections">${workspaceTaskSearch(true)}${groups.map(([title,links,preview],group)=>`<details class="workspace-nav-group owner-nav-group" role="group" aria-labelledby="workspace-group-${group}"${links.some(([p])=>route()===base+(p?'/'+p:''))?' open':''}><summary class="workspace-nav-label" id="workspace-group-${group}">${workspaceGroupSummary(title,preview)}</summary><div class="workspace-nav-links">${links.map(([p,t])=>{const path=base+(p?'/'+p:'');return `<a href="#${path.replace(/^\/admin(?=\/|$)/,'/portal')}" ${route()===path?'class="active" aria-current="page"':''}>${t}<span aria-hidden="true">↗︎</span></a>`;}).join('')}</div></details>`).join('')}</nav></aside>`;
}
function ownerPageHelp(tab='') {
 const articles={'site-mode':'website-modes',requests:'coaching-enquiries',clients:'client-profiles',checkins:'weekly-checkins',plans:'plan-studio',training:'training-programmes',nutrition:'food-diary',rhythm:'client-weeks',progress:'daily-schedule',fitness:'fitness-progress',services:'services',money:'manual-payments',creations:'portfolio',website:'website-copy',contact:'contact-options',operations:'business-policies',security:'account-security',audit:'privacy',setup:'launch-checklist'};
 let article=articles[tab];
 if(tab==='plans')article=({exercises:'exercise-library',recipes:'recipe-library',publish:'publish-plans'})[query().get('view')]||article;
 if(tab==='operations')article=({deletion:'deletion-requests',backup:'workspace-backups'})[query().get('section')]||article;
 return link('/admin/guide'+(article?'?article='+encodeURIComponent(article):''),article?'Help with this page':'How-to guide','secondary small');
}
function syncNavigation() {
  // A first render or background refresh can finish while a visitor is choosing a link.
  if(menuOpenedAt!==location.href||document.documentElement.dataset.sitePaused==='true')setMenu(false);
  setSections(false);
  document.body?.classList.toggle('has-client-navigation',Boolean(document.querySelector('.client-workspace-nav')));
  const ownerWorkspace=Boolean(document.querySelector('.owner-workspace'));
  document.body?.classList.toggle('has-owner-navigation',ownerWorkspace);
  const header=document.querySelector('.site-header');if(header)header.dataset.navReady='true';
  // Start hidden in HTML: a live visitor never sees a test-label flash.
  const demoBanner=document.querySelector('[data-demo-banner]');
  if(demoBanner)demoBanner.hidden=session.instance?.kind!=='demo';
  const account=document.querySelector('#account-link');
  if(account){const active=route().startsWith(session.user?.role==='admin'?'/admin':'/portal')||route()==='/login';if(active&&!ownerWorkspace)account.setAttribute('aria-current','page');else account.removeAttribute('aria-current');if(ownerWorkspace){account.textContent='View website';account.href='#/';}}
}
function passwordControl(title,extra='') {
  return `<div class="password-control">${field('password',title,'','password',`id="auth-password" required ${extra}`)}<button type="button" class="password-toggle" data-password-toggle aria-controls="auth-password" aria-pressed="false">Show password</button></div>`;
}
function workspaceIdentity() {
  const cloud=isCloudWorkspace(),port=location.port||(location.protocol==='https:'?'443':'80');
  return `<div class="workspace-identity"><span class="connection-dot" aria-hidden="true"></span><span>${esc(cloud?'Your FORM & FIRE space':session.instance?.label||'Your local workspace')} <small>${cloud?'Your account. Your plans.':('Port '+esc(port))}</small></span></div>`;
}
function loginHelp() {
  const demo=session.instance?.kind==='demo',cloud=isCloudWorkspace();
  const account=demo?'This demo has its own accounts. Use the logins from form-fire-demo logins, rather than your main app’s account.':cloud?'Use the email and password for your FORM & FIRE account. If you used the previous website address, your account is still here; sign in again on this address.':'Use the account created in this workspace. Accounts on another port may belong to a separate database.';
  const recovery=demo?'In Termux, use form-fire-demo status to check the server, or form-fire-demo recover followed by your demo email to get a private recovery code.':cloud?'Forgot your password? Choose the recovery option and use a saved recovery code. Email reset links are not connected.':'If you changed your password, use the new one or choose Forgot your password.';
  return `<details class="signin-help"><summary>Having trouble signing in?</summary><p>${account}</p><p>${recovery}</p><button type="button" class="secondary small" data-connection-check>Check connection</button><p class="micro" data-connection-status role="status"></p></details>`;
}
document.addEventListener('input',e=>{if(!e.target.matches?.('[data-task-query]'))return;const finder=e.target.closest('[data-task-finder]');if(finder)updateWorkspaceTaskSearch(finder);});
document.addEventListener('click',async e=>{
  const clear=e.target.closest('[data-task-clear]');if(clear){const finder=clear.closest('[data-task-finder]'),input=finder.querySelector('[data-task-query]');input.value='';updateWorkspaceTaskSearch(finder);input.focus();return;}
  if(e.target.closest('a[href="#main"]')){e.preventDefault();const main=document.querySelector('#main');main.focus();main.scrollIntoView({block:'start'});return;}
  const toggle=e.target.closest('[data-nav-toggle]');
  if(toggle){setMenu(toggle.getAttribute('aria-expanded')!=='true',{firstLink:e.detail===0});return;}
  const sections=e.target.closest('[data-section-toggle]');
  if(sections){setSections(sections.getAttribute('aria-expanded')!=='true');return;}
  if(e.target.closest('.site-header a'))setMenu(false);
  else if(!e.target.closest('.site-header')&&document.querySelector('.site-header.menu-open'))setMenu(false);
  if(e.target.closest('.workspace-nav a'))setSections(false);
  const password=e.target.closest('[data-password-toggle]');
  if(password){const input=document.querySelector('#auth-password'),show=input.type==='password';input.type=show?'text':'password';password.textContent=show?'Hide password':'Show password';password.setAttribute('aria-pressed',String(show));return;}
  const connection=e.target.closest('[data-connection-check]');if(!connection)return;
  const feedback=connection.closest('details').querySelector('[data-connection-status]');connection.disabled=true;feedback.textContent='Checking this workspace…';
  try{const refreshed=await api('/session');if(typeof setWorkspaceSession==='function')setWorkspaceSession(refreshed);else session=refreshed;const workspace=isCloudWorkspace()?'FORM & FIRE':`${session.instance?.label||'this workspace'} on port ${location.port||(location.protocol==='https:'?'443':'80')}`;feedback.textContent=`Connected to ${workspace}. Your session is refreshed; try signing in again.`;}
  catch(error){feedback.textContent=error.message;}
  finally{connection.disabled=false;}
});
document.addEventListener('keydown',e=>{
  if(e.key!=='Escape')return;
  const finder=e.target?.closest?.('[data-task-finder]'),taskInput=finder?.querySelector('[data-task-query]');if(taskInput?.value){taskInput.value='';updateWorkspaceTaskSearch(finder);taskInput.focus();e.preventDefault();return;}
  if(document.querySelector('.site-header.menu-open')){setMenu(false,{focus:true});e.preventDefault();}
  else if(document.querySelector('.workspace-nav.sections-open')){setSections(false,{focus:true});e.preventDefault();}
});
document.addEventListener('focusout',e=>{
  const header=document.querySelector('.site-header.menu-open');
  if(header&&e.relatedTarget&&!header.contains(e.relatedTarget))setMenu(false);
});
window.addEventListener('resize',()=>{if(window.innerWidth>=1024)setMenu(false);if(window.innerWidth>=1180)setSections(false);});
