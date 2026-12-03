// The server returns the active public options with the normal session bootstrap.
function isPortfolio(){return session.website?.mode==='portfolio';}
function diningVisible(){return session.website?.dining!==false&&services.some(s=>s.kind==='chef');}
function galleryVisible(){return session.website?.gallery!==false;}
function updatePublicMetadata(path){
 const pages=['/','/about','/work','/creations','/faq','/contact'];
 const publicPage=pages.includes(path)&&publicRouteVisible(path);
 const description=path==='/about'?(isPortfolio()?websiteCopy.folio_about_body:websiteCopy.about_body):path==='/work'?websiteCopy.work_intro:path==='/creations'?websiteCopy.portfolio_intro:path==='/contact'?websiteCopy[isPortfolio()?'folio_contact_intro':'business_contact_intro']:path==='/faq'?'Questions about getting started with Alex, coaching and enquiries.':isPortfolio()?websiteCopy.folio_welcome:websiteCopy.hero_description;
 function meta(selector,attributes,value){let tag=document.querySelector(selector);if(!tag){tag=document.createElement('meta');for(const [key,val] of Object.entries(attributes))tag.setAttribute(key,val);document.head.append(tag);}tag.content=value;}
 meta('meta[name="description"]',{name:'description'},String(description||'FORM & FIRE by Alex').replace(/\s+/g,' ').slice(0,190));
 meta('meta[name="robots"]',{name:'robots'},publicPage?'index,follow':'noindex,follow');
 let canonical=document.querySelector('link[rel="canonical"]');
 if(!canonical){canonical=document.createElement('link');canonical.rel='canonical';document.head.append(canonical);}
 canonical.href=location.origin+(publicPage?path:'/');
 for(const [key,value] of Object.entries({title:document.title,description:document.querySelector('meta[name="description"]').content,url:canonical.href}))meta('meta[property="og:'+key+'"]',{property:'og:'+key},value);
 // Do not leave the previous server page's structured description on a private view.
 const structured=document.querySelector('script[type="application/ld+json"]');
 if(structured){if(publicPage)structured.textContent=JSON.stringify({'@context':'https://schema.org','@type':'WebPage',name:document.title,url:canonical.href,description:document.querySelector('meta[name="description"]').content});else structured.remove();}
}
function publicRouteVisible(path){
 switch(path.split('?')[0]){
  case '/chef': return diningVisible();
  case '/creations': return galleryVisible();
  case '/faq': case '/enquire': case '/work': return !isPortfolio();
  case '/register': return session.onboarding?.open===true;
  default: return true;
 }
}
function updatePublicNavigation(){
 const names={'/work':'nav_work','/about':'nav_about','/creations':'nav_gallery','/chef':'nav_dining','/faq':'nav_faq','/contact':'nav_contact'};
 for(const anchor of document.querySelectorAll('#main-menu a')){const path=anchor.hash.slice(1);anchor.hidden=!publicRouteVisible(path);if(websiteCopy[names[path]])anchor.textContent=websiteCopy[names[path]];}
 const footer=document.querySelector('.site-footer > p'),tagline=document.querySelector('.site-footer > small');
 if(footer)footer.textContent=websiteCopy[isPortfolio()?'folio_footer':'business_footer']||(isPortfolio()?'Alex’s portfolio · Business, food and training':'Online coaching. Chef-created meal plans.');
 if(tagline&&websiteCopy.footer_tagline)tagline.textContent=websiteCopy.footer_tagline;
 if(document.documentElement){document.documentElement.dataset.sitePalette=FormFireSite.design(websiteCopy).palette;document.documentElement.dataset.publicPage=String(['/','/about','/work','/creations','/chef','/faq','/contact','/feel-good'].includes(route()));}
}
function portfolioSubjects(){
 const subjects=[
  ['Food','food','spices'],
  ['Training','training','train'],
  ['Business studies','studies','business']
 ];
 return `<section class="wrap portfolio-subjects"><h2>${esc(websiteCopy.subjects_heading)}</h2><div class="service-grid">${subjects.map(([category,key,art])=>{
  const collection=galleryVisible()&&publicCreations.some(entry=>entry.category===category);
  return `<article class="service-card">${artwork(art,'service-art')}<div class="service-card-copy"><h3>${esc(websiteCopy[key+'_heading'])}</h3><p>${esc(websiteCopy[key+'_intro'])}</p>${collection?link('/creations?category='+encodeURIComponent(category),'Explore '+category.toLowerCase(),'secondary small'):''}</div></article>`;
 }).join('')}</div></section>`;
}
function portfolioHome(){
 return FormFireSite.hero(websiteCopy,true,galleryVisible())+FormFireSite.ordered(websiteCopy,true,{
  subjects:()=>portfolioSubjects(),
  gallery:()=>galleryVisible()&&publicCreations.length?creationsPreview():'',
  dining:()=>diningVisible()?diningInvitation():''
 });
}
function portfolioAbout(){
 return shell(`<div class="split"><div>${intro('Meet Alex',copyHeading(websiteCopy.folio_about_title))}${paragraphs(websiteCopy.folio_about_body)}${galleryVisible()?link('/creations','Explore my work','lime'):''}</div>${FormFireSite.art(websiteCopy,'about_art','about-art')}</div>`);
}
function diningInvitation(){
 return `<section class="wrap"><div class="chef-strip">${artwork('chef')}<div><h2>${copyHeading(websiteCopy.dining_invite_heading)}</h2><p>${esc(websiteCopy.dining_invite_body)}</p></div>${link('/chef','Ask about private dining','lime')}</div></section>`;
}
function guestDiningPage(){
 if(session.policiesReady===false)return shell(empty('Dining enquiries are paused.','You can find Alex’s published contact options here.',link('/contact','Contact Alex')));
 return shell(`<div class="split enquiry-layout"><div>${intro('Private dining',copyHeading(websiteCopy.guest_heading),esc(websiteCopy.guest_intro))}${artwork('chef','enquiry-art')}</div><div class="card">${form('guest-dining',
  '<input type="hidden" name="id" value="'+crypto.randomUUID()+'">'+field('name','Your name','','text','required maxlength="100" autocomplete="name"')+
  field('email','Where can Alex reply?','','email','required maxlength="254" autocomplete="email"')+
  field('guests','How many guests?','','number','required min="1" max="1000" step="1"')+
  '<label>Tell Alex about your gathering<textarea name="occasion" required maxlength="500" placeholder="An occasion, a town and a date if you have one"></textarea></label><p class="micro">Alex can use your email to discuss this enquiry. Leave dietary or health details for later. Dates and menus are agreed separately. <a href="/privacy">Privacy notice</a></p>','Send dining enquiry')}</div></div>`);
}
const guestStatuses={new:'To review',contacted:'Contacted',closed:'Closed'};
function guestEnquiryCard(r,selected=false){
 return `<details class="guest-enquiry" data-guest-row data-id="${esc(r.id)}" data-version="${r.version}" data-status="${esc(r.status)}" data-search="${esc([r.name,r.email,r.occasion].join(' ').toLowerCase())}" ${selected?'open':''}><summary><span><strong>${esc(r.name)}</strong><small>${esc(r.guests)} guests · ${esc(ownerSavedTime(r.created_at))}</small></span><span class="guest-status">${guestStatuses[r.status]}</span></summary><div class="guest-enquiry-body"><p class="pre">${esc(r.occasion)}</p>${r.updated_at?`<p class="micro">Status updated ${esc(ownerSavedTime(r.updated_at))}</p>`:''}<div class="actions"><a class="button secondary small" href="mailto:${esc(encodeURIComponent(r.email).replace('%40','@'))}">Email ${esc(r.email)}</a>${r.status==='new'?'<button type="button" class="secondary small" data-guest-status="contacted">Mark contacted</button>':''}${r.status!=='closed'?'<button type="button" class="secondary small" data-guest-status="closed">Close enquiry</button>':''}${r.status!=='new'?'<button type="button" class="secondary small" data-guest-status="new">Reopen for review</button>':''}</div><div class="guest-save-error" role="alert"></div><details class="guest-remove"><summary>Remove contact details</summary><p>Close an enquiry to keep it for reference. Removing it permanently deletes its contact details and message.</p><button type="button" class="secondary small" data-remove-guest="${esc(r.id)}">Permanently remove enquiry</button></details></div></details>`;
}
async function guestInbox(){
 const {entries:allEntries}=await api('/admin/guest-dining');
 const selected=query().get('guest'),entries=selected?allEntries.filter(r=>r.id===selected):allEntries;
 if(selected&&!entries.length)return empty('Guest enquiry not found.','It may have been removed.',link('/admin/requests?guest_status=all','All guest enquiries','secondary'));
 if(!entries.length)return '';
 return `<section class="card guest-inbox"><span class="eyebrow">Gatherings & good food</span><h2>Guest dining enquiries</h2>${selected?link('/admin/requests?guest_status=all','Back to guest enquiries','secondary small'):''}<p>Email opens your email app. Mark contacted after replying, then close when finished. These labels do not send messages or confirm a booking.</p>${selected?'':`<div class="guest-filters"><label>Find a guest enquiry<input type="search" data-guest-search placeholder="Name, email or occasion" autocomplete="off" maxlength="200" aria-controls="guest-results"></label><label>Enquiry status<select data-guest-filter><option value="new">To review (${allEntries.filter(r=>r.status==='new').length})</option><option value="contacted">Contacted (${allEntries.filter(r=>r.status==='contacted').length})</option><option value="closed">Closed (${allEntries.filter(r=>r.status==='closed').length})</option><option value="all">All enquiries (${allEntries.length})</option></select></label><button type="button" class="secondary small" data-guest-clear hidden>Clear filters</button></div><p class="micro" data-guest-count role="status"></p>`}<div id="guest-results">${entries.map(r=>guestEnquiryCard(r,Boolean(selected))).join('')}</div>${selected?'':'<p data-guest-empty hidden>No enquiries match. Choose another status or clear the filters.</p>'}</section>`;
}
function filterGuestInbox(remember=true){
 const input=document.querySelector('[data-guest-search]');if(!input)return;
 const status=document.querySelector('[data-guest-filter]').value,words=input.value.trim().toLowerCase().split(/\s+/).filter(Boolean),rows=[...document.querySelectorAll('[data-guest-row]')];let count=0;
 if(remember)ownerView('guests',{search:input.value,status});
 for(const row of rows){row.hidden=(status!=='all'&&row.dataset.status!==status)||!words.every(word=>row.dataset.search.includes(word));if(!row.hidden)count++;}
 document.querySelector('[data-guest-count]').textContent=`${count} of ${rows.length} guest ${rows.length===1?'enquiry':'enquiries'} shown`;
 document.querySelector('[data-guest-empty]').hidden=count>0;
 document.querySelector('[data-guest-clear]').hidden=!words.length&&status==='all';
}
function initGuestInbox(){
 const input=document.querySelector('[data-guest-search]');if(!input)return;
 const saved=ownerView('guests'),requested=query().get('guest_status'),valid=['new','contacted','closed','all'].includes(requested);
 input.value=valid?'':saved.search||'';document.querySelector('[data-guest-filter]').value=valid?requested:saved.status||'new';filterGuestInbox(false);
}
function keepGuestFilters(){const params=query();params.delete('guest_status');history.replaceState(history.state,'','#'+workspacePath('/admin/requests'+(params.size?'?'+params:'')));filterGuestInbox();}
document.addEventListener('input',e=>{if(e.target.matches?.('[data-guest-search]'))keepGuestFilters();});
document.addEventListener('change',e=>{if(e.target.matches?.('[data-guest-filter]'))keepGuestFilters();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&e.target.matches?.('[data-guest-search]')&&e.target.value){e.preventDefault();e.target.value='';keepGuestFilters();}});
document.addEventListener('click',async event=>{
 if(event.target.closest?.('[data-guest-clear]')){const input=document.querySelector('[data-guest-search]');input.value='';const filter=document.querySelector('[data-guest-filter]');filter.value='all';filter.dispatchEvent(new Event('change',{bubbles:true}));input.focus();return;}
 const button=event.target.closest?.('[data-guest-status],[data-remove-guest]');if(!button||button.disabled)return;
 const card=button.closest('[data-guest-row]'),remove=button.hasAttribute('data-remove-guest');
 if(remove&&!confirm('Permanently remove this guest enquiry and its contact details? Closing keeps it for reference.'))return;
 const path=location.hash,selected=query().get('guest'),account=session.user?.id,controls=[...card.querySelectorAll('button')];
 controls.forEach(control=>control.disabled=true);card.setAttribute('aria-busy','true');
 try{
  await api('/admin/guest-dining/'+card.dataset.id,remove?'DELETE':'PUT',{version:Number(card.dataset.version),...(!remove?{status:button.dataset.guestStatus}:{})});
  if(account===session.user?.id&&path.split('?')[0]===location.hash.split('?')[0]&&selected===query().get('guest')&&card.isConnected){if(remove&&query().has('guest'))history.replaceState(history.state,'','#'+workspacePath('/admin/requests?guest_status=all'));await render();toast(remove?'Guest enquiry removed.':'Enquiry marked '+guestStatuses[button.dataset.guestStatus].toLowerCase()+'.');}
 }catch(error){
  if(account===session.user?.id&&card.isConnected){const box=card.querySelector('.guest-save-error');box.textContent=error.message+' Refresh enquiries to check the saved status before trying again. ';const retry=document.createElement('button');retry.type='button';retry.className='secondary small';retry.dataset.action='retry-page';retry.textContent='Refresh enquiries';box.append(retry);}
 }finally{card.removeAttribute('aria-busy');}
});

async function siteModePage(){
 const saved=await api('/admin/site-mode');
 const labels={portfolio:'Portfolio',business:'Business'};
 const descriptions={portfolio:'Introduce yourself as a chef, personal trainer and business student.',business:'Show your published coaching services and accept enquiries.'};
 const choices=Object.keys(labels).map(key=>`<label class="mode-choice"><input type="radio" name="active" value="${key}" ${saved.active===key?'checked':''}><span><strong>${labels[key]}</strong><small>${descriptions[key]}</small></span></label>`).join('');
 const switches=Object.keys(labels).map(key=>`<fieldset data-mode-options="${key}" ${saved.active!==key?'hidden disabled':''}><legend>${labels[key]} options</legend>${check('gallery','Show Made by Alex and its photos',saved[key].gallery)}${check('dining','Accept private dining enquiries',saved[key].dining)}${check('registration','Allow visitors to create accounts',saved[key].registration)}</fieldset>`).join('');
 return `<div class="studio-heading"><div><span class="eyebrow">Your website</span><h2>Website mode</h2><p>Currently live in <strong>${labels[saved.active]}</strong> mode. Each mode remembers its own options.</p></div></div><div class="card site-mode-editor">${form('site-mode',`<input type="hidden" name="version" value="${saved.version}"><fieldset><legend>What should visitors see?</legend>${choices}</fieldset>${switches}<p>Existing clients can always sign in to their plans and records. Guest dining requests appear in Requests when Portfolio is live or account creation is switched off.</p>${session.policiesReady===false?'<p class="notice">Publish your business policies in Workspace care to open registration or collect guest enquiries on this website.</p>':''}`,'Apply to website')}</div>`;
}
document.addEventListener('change',event=>{
 if(!event.target.matches?.('[data-form="site-mode"] [name="active"]'))return;
 for(const group of event.target.form.querySelectorAll('[data-mode-options]')){
  group.disabled=group.hidden=group.dataset.modeOptions!==event.target.value;
 }
});
