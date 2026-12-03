'use strict';
/* Phone shortcuts reuse the authorised workspace and leave the current forms in place. */
let mobileWorkspaceObserver=null,mobileWorkspaceSizeObserver=null;

function mobileWorkspaceIcon(name){
 const paths={
  overview:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z"/>',
  requests:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/>',
  clients:'<circle cx="9" cy="8" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6m2 4a5 5 0 0 1 3 5"/>',
  plans:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 3h6v3H9zM9 11h6M9 15h6"/>',
  more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>'
 };
 return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+(paths[name]||paths.more)+'</svg>';
}

function mobileWorkspaceSection(path){
 const clean=String(path||'').split('?')[0].replace(/\/$/,'');
 if(clean==='/portal'||clean==='/admin')return 'overview';
 const part=clean.match(/^\/(?:portal|admin)\/([^/]+)$/)?.[1];
 return ['requests','clients','plans'].includes(part)?part:'more';
}

function mobileWorkspaceDestinations(content){
 // Keep the list short and specific. It never changes filters, opens a new route or submits a form.
 const choices=[
  ['.owner-queue','Your tasks'],
  ['.owner-tool-grid','Quick tools'],
  ['.guest-inbox','Dining enquiries'],
  ['.inbox-filters','Coaching requests'],
  ['.coach-client-search','Find a client'],
  ['.coach-client-list','Client records'],
  ['.plan-library-tools, .exercise-library-filters, .studio-grid > div:first-child > .library-search','Find in library'],
  ['#editor','Editor'],
  ['form[data-form="payment"]','Record a payment'],
  ['form[data-form="invoice"]','Create an invoice'],
  ['#owner-invoices','Saved invoices'],
  ['.creation-editor-grid > div > .card:first-child','Photo & description'],
  ['.creation-editor-grid > div > .card:nth-child(2)','Title & story'],
  ['.studio-preview','Preview'],
  ['.website-editor-tools','Find a setting'],
  ['.studio-savebar','Save & publish']
 ];
 const selected=[];
 for(const [selector,title]of choices){
  const target=content.querySelector(selector);
  if(!target||target.closest('[hidden]'))continue;
  // Quick tools is useful on Overview, but the same wrapper on Money contains the payment forms.
  if(selector==='.owner-tool-grid'&&!content.querySelector('.owner-queue'))continue;
  const kind=selector==='#editor'?target.querySelector('form')?.dataset.form:'';
  const label=({template:'Plan editor',exercise:'Exercise editor',recipe:'Recipe editor',service:'Service editor'})[kind]||title;
  selected.push({selector,label,target});
 }
 // A single destination is still valuable when it skips a long service library.
 return selected.slice(0,4);
}

function focusMobileWorkspaceTarget(target){
 if(!target||target.closest('[hidden]'))return false;
 for(let parent=target;parent;parent=parent.parentElement)if(parent.tagName==='DETAILS')parent.open=true;
 const heading=target.matches('h1,h2,h3,h4,summary')?target:target.querySelector('h2,h3,h4,legend,summary');
 const focus=heading||target;
 if(!focus.hasAttribute('tabindex'))focus.setAttribute('tabindex','-1');
 focus.focus({preventScroll:true});
 // Instant movement keeps the destination and keyboard focus together, including reduced-motion use.
 target.scrollIntoView({behavior:'instant',block:'start'});
 return true;
}

function syncMobileWorkspaceMenu(){
 const toggle=document.querySelector('.owner-workspace [data-section-toggle]');
 const more=document.querySelector('[data-mobile-workspace-more]');
 if(more&&toggle)more.setAttribute('aria-expanded',toggle.getAttribute('aria-expanded')==='true'?'true':'false');
}

function initMobileWorkspace(){
 mobileWorkspaceObserver?.disconnect();mobileWorkspaceObserver=null;
 mobileWorkspaceSizeObserver?.disconnect();mobileWorkspaceSizeObserver=null;
 document.body.style?.removeProperty('--owner-mobile-dock-height');
 document.querySelectorAll('[data-mobile-workspace-generated]').forEach(node=>node.remove());
 const owner=typeof session!=='undefined'&&session.user?.role==='admin'?document.querySelector('.owner-workspace'):null;
 document.body.classList.toggle('has-owner-mobile-dock',!!owner);
 if(!owner)return;
 const nav=owner.querySelector('.workspace-nav'),content=owner.querySelector('.workspace-content');
 if(!nav||!content){document.body.classList.remove('has-owner-mobile-dock');return;}
 const active=mobileWorkspaceSection(typeof route==='function'?route():'');
 const dock=document.createElement('nav');
 dock.className='owner-mobile-dock';dock.dataset.mobileWorkspaceGenerated='';
 dock.setAttribute('aria-label','Your everyday workspace');
 const links=[['overview','Overview',''],['requests','Requests','requests'],['clients','Clients','clients'],['plans','Plans','plans']];
 for(const [key,title,path]of links){
  const href='#/portal'+(path?'/'+path:'');
  // Never introduce a destination that is absent from this account's rendered navigation.
  if(!nav.querySelector('a[href="'+href+'"]'))continue;
  const link=document.createElement('a');link.href=href;link.className='owner-mobile-link';
  link.innerHTML=mobileWorkspaceIcon(key);
  const label=document.createElement('span');label.textContent=title;link.append(label);
  if(active===key){link.classList.add('active');link.setAttribute('aria-current','page');}
  dock.append(link);
 }
 const sections=nav.querySelector('[data-section-toggle]');
 if(sections){
  const more=document.createElement('button');more.type='button';more.className='owner-mobile-link';
  more.dataset.mobileWorkspaceMore='';more.innerHTML=mobileWorkspaceIcon('more');
  const label=document.createElement('span');label.textContent='More';more.append(label);
  more.setAttribute('aria-label','More workspace sections');more.setAttribute('aria-expanded','false');
  more.setAttribute('aria-controls',sections.getAttribute('aria-controls')||'workspace-links');
  if(active==='more')more.classList.add('active');
  dock.append(more);
 }
 if(dock.children.length){
  owner.append(dock);syncMobileWorkspaceMenu();
  // Larger text and safe-area changes can make the dock taller than its initial spacing.
  const measure=()=>{const height=dock.getBoundingClientRect().height;if(height>0)document.body.style.setProperty('--owner-mobile-dock-height',Math.ceil(height+8)+'px');};
  measure();
  if(typeof ResizeObserver!=='undefined'){mobileWorkspaceSizeObserver=new ResizeObserver(measure);mobileWorkspaceSizeObserver.observe(dock);}
 }
 else document.body.classList.remove('has-owner-mobile-dock');
 const destinations=mobileWorkspaceDestinations(content);
 if(destinations.length){
  const jumps=document.createElement('nav');jumps.className='mobile-workspace-jumps';
  jumps.dataset.mobileWorkspaceGenerated='';jumps.setAttribute('aria-label','On this page');
  const title=document.createElement('span');title.className='mobile-workspace-jump-label';title.textContent='On this page';jumps.append(title);
  const actions=document.createElement('div');actions.className='mobile-workspace-jump-actions';
  destinations.forEach(({selector,label,target},index)=>{
   if(!target.id)target.id='mobile-workspace-section-'+index;
   target.classList.add('mobile-workspace-destination');
   const button=document.createElement('button');button.type='button';button.className='secondary small';
   button.dataset.mobileWorkspaceJump=selector;button.setAttribute('aria-controls',target.id);button.textContent=label+' ↓';actions.append(button);
  });
  jumps.append(actions);content.prepend(jumps);
 }
 if(sections&&typeof MutationObserver!=='undefined'){
  mobileWorkspaceObserver=new MutationObserver(syncMobileWorkspaceMenu);
  mobileWorkspaceObserver.observe(sections,{attributes:true,attributeFilter:['aria-expanded']});
 }
}

document.addEventListener('click',event=>{
 const more=event.target.closest?.('[data-mobile-workspace-more]');
 if(more){
  const owner=more.closest('.owner-workspace'),nav=owner?.querySelector('.workspace-nav'),toggle=nav?.querySelector('[data-section-toggle]');
  if(!toggle||typeof session==='undefined'||session.user?.role!=='admin'||typeof setSections!=='function')return;
  const open=toggle.getAttribute('aria-expanded')!=='true';
  setSections(open);syncMobileWorkspaceMenu();
  if(open){toggle.focus({preventScroll:true});nav.scrollIntoView({behavior:'instant',block:'start'});}
  return;
 }
 const jump=event.target.closest?.('[data-mobile-workspace-jump]');
 if(jump){
  const content=jump.closest('.workspace-content');
  if(content)focusMobileWorkspaceTarget(content.querySelector(jump.dataset.mobileWorkspaceJump));
 }
});
