// The server returns the active public options with the normal session bootstrap.
function isPortfolio(){return session.website?.mode==='portfolio';}
function diningVisible(){return session.website?.dining!==false&&services.some(s=>s.kind==='chef');}
function galleryVisible(){return !publicSitePaused()&&session.website?.gallery!==false;}
function updatePublicMetadata(path){
 if(publicSitePaused()){document.title='Taking a little pause · FORM & FIRE';document.querySelector('meta[name="description"]')?.setAttribute('content','The public website is taking a pause. Existing clients can still sign in.');document.querySelector('script[type="application/ld+json"]')?.remove();for(const tag of document.querySelectorAll('meta[property^="og:"],link[rel="canonical"]'))tag.remove();let robots=document.querySelector('meta[name="robots"]');if(!robots){robots=document.createElement('meta');robots.name='robots';document.head.append(robots);}robots.content='noindex,nofollow';return;}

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
 if(publicSitePaused())return /^(\/(login|recover|reset|verify|privacy|terms|app)(?:[?]|$)|\/(portal|admin)(?:[/?]|$)|\/(request|plan)\/)/.test(path);
 switch(path.split('?')[0]){
  case '/chef': return diningVisible();
  case '/creations': return galleryVisible();
  case '/faq': case '/enquire': case '/work': return !isPortfolio();
  case '/register': return session.onboarding?.open===true;
  default: return true;
 }
}
function updatePublicNavigation(){
 // A server-rendered pause carries the normal shell in inert templates. Restore
 // it once account access or reopening permits the ordinary navigation again.
 if(!publicSitePaused())for(const template of document.querySelectorAll('template[data-paused-shell]')){template.previousElementSibling?.replaceWith(template.content.cloneNode(true));template.remove();}
 document.documentElement.dataset.sitePaused=String(publicSitePaused());
 const names={'/work':'nav_work','/about':'nav_about','/creations':'nav_gallery','/chef':'nav_dining','/faq':'nav_faq','/contact':'nav_contact'};
 for(const anchor of document.querySelectorAll('#main-menu a')){
  const path=anchor.hash.slice(1)||anchor.pathname;
  anchor.setAttribute('href','#'+path);
  anchor.hidden=!publicRouteVisible(path);
  if(websiteCopy[names[path]])anchor.textContent=websiteCopy[names[path]];
 }
 for(const home of document.querySelectorAll('.brand[href="/"]'))home.setAttribute('href','#/');
 const footer=document.querySelector('.site-footer > p'),tagline=document.querySelector('.site-footer > small');
 if(footer)footer.textContent=publicSitePaused()?'FORM & FIRE by Alex':websiteCopy[isPortfolio()?'folio_footer':'business_footer']||(isPortfolio()?'Alex’s portfolio · Business, food and training':'Online coaching. Chef-created meal plans.');
 if(tagline&&websiteCopy.footer_tagline)tagline.textContent=websiteCopy.footer_tagline;
 if(document.documentElement){document.documentElement.dataset.sitePalette=FormFireSite.design(websiteCopy).palette;document.documentElement.dataset.publicPage=String(['/','/about','/work','/creations','/chef','/faq','/contact','/feel-good'].includes(route()));}
}
function portfolioSubjects(){
 const subjects=[
  ['Food','food','spices'],
  ['Training','training','train'],
  ['Business studies','studies','business']
 ];
 return `<section class="wrap portfolio-subjects">${FormFireSite.subjectsHeader(websiteCopy)}<div class="service-grid">${subjects.map(([category,key,art])=>{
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
 const [saved,availability]=await Promise.all([api('/admin/site-mode'),api('/admin/site-pause')]);
 const labels={portfolio:'Portfolio',business:'Business'};
 const descriptions={portfolio:'Introduce yourself as a chef, personal trainer and business student.',business:'Show your published coaching services and accept enquiries.'};
 const choices=Object.keys(labels).map(key=>`<label class="mode-choice"><input type="radio" name="active" value="${key}" ${saved.active===key?'checked':''}><span><strong>${labels[key]}</strong><small>${descriptions[key]}</small></span></label>`).join('');
 const switches=Object.keys(labels).map(key=>`<fieldset data-mode-options="${key}" ${saved.active!==key?'hidden disabled':''}><legend>${labels[key]} options</legend>${check('gallery','Show Made by Alex and its photos',saved[key].gallery)}${check('dining','Accept private dining enquiries',saved[key].dining)}${check('registration','Allow visitors to create accounts',saved[key].registration)}</fieldset>`).join('');
 return sitePauseEditor(availability)+`<div class="studio-heading"><div><span class="eyebrow">Your website</span><h2>Website mode</h2><p>${availability.mode==='open'?'Currently live in':'Saved for reopening in'} <strong>${labels[saved.active]}</strong> mode. Each mode remembers its own options.</p></div></div><div class="card site-mode-editor">${form('site-mode',`<input type="hidden" name="version" value="${saved.version}"><fieldset><legend>What should visitors see?</legend>${choices}</fieldset>${switches}<p>Existing clients can always sign in to their plans and records. Guest dining requests appear in Requests when Portfolio is live or account creation is switched off.</p>${session.policiesReady===false?'<p class="notice">Publish your business policies in Workspace care to open registration or collect guest enquiries on this website.</p>':''}`,'Apply to website')}</div>`;
}
document.addEventListener('change',event=>{
 if(!event.target.matches?.('[data-form="site-mode"] [name="active"]'))return;
 for(const group of event.target.form.querySelectorAll('[data-mode-options]')){
  group.disabled=group.hidden=group.dataset.modeOptions!==event.target.value;
 }
});

// The pause lives separately from Portfolio/Business, so reopening restores those choices.
function publicSitePaused(){return !session.user&&session.availability&&session.availability.mode!=='open';}
function pauseMarkup(value,preview=false){
 const mode=value.mode==='maintenance'?'maintenance':'break',message=String(value.message||'').trim()||(mode==='maintenance'?'Sorry, the public website is taking a short pause for a little care and attention. Thank you for your patience.':'Sorry to miss you. Alex is taking a break from the public website. Thank you for stopping by.');
 const validDate=/^\d{4}-\d{2}-\d{2}$/.test(value.return_on||'')&&Number.isFinite(Date.parse(value.return_on))&&new Date(value.return_on).toISOString().slice(0,10)===value.return_on;
 const date=validDate?new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(value.return_on+'T12:00:00Z')):'';
 return `<section class="site-pause wrap" aria-labelledby="${preview?'pause-preview-heading':'pause-heading'}"><div class="pause-copy"><span class="eyebrow">FORM &amp; FIRE by Alex</span><h1 id="${preview?'pause-preview-heading':'pause-heading'}">${mode==='maintenance'?'A little time to freshen things up.':'Taking a little breathing space.'}</h1><p class="pause-message">${esc(message)}</p>${date?`<p class="pause-date">Planned return: ${esc(date)}</p>`:''}<div class="pause-client"><h2>Already part of the crew?</h2><p>Your plans, records and client space are still here.</p><a class="button lime" href="/#/login">Existing client sign in <svg class="ui-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 19 19 5M5 5h14v14"/></svg></a></div></div><figure class="pause-art"><img src="/art-rest.svg" width="800" height="600" alt="An illustrated cup, comfortable chair and a quiet moment to recharge"><figcaption>A little form. A little fire. A little time to recharge.</figcaption></figure></section>`;
}
function sitePausePage(){return pauseMarkup(session.availability);}
function sitePauseEditor(saved){
 const labels={open:'Open',maintenance:'Maintenance',break:'Career break'},details={open:'Visitors see your published website.',maintenance:'A quiet holding page while you make improvements.',break:'A warm holding page while you take time away.'};
 return `<section class="card site-mode-editor pause-editor"><span class="eyebrow">Your public website</span><h2>Website availability</h2><p>Currently <strong>${labels[saved.mode]}</strong>. Existing clients and your owner account keep their normal access.</p>${form('site-pause',`<input name="version" type="hidden" value="${saved.version}"><fieldset><legend>What should visitors see?</legend>${Object.keys(labels).map(key=>`<label class="mode-choice"><input type="radio" name="mode" value="${key}" ${saved.mode===key?'checked':''}><span><strong>${labels[key]}</strong><small>${details[key]}</small></span></label>`).join('')}</fieldset><div data-pause-fields ${saved.mode==='open'?'hidden':''}><label>Message for visitors <span class="micro">(optional)</span><textarea name="message" maxlength="600" placeholder="Leave blank for the friendly default message">${esc(saved.message)}</textarea></label><label>Planned return <span class="micro">(optional)</span><input type="date" name="return_on" value="${esc(saved.return_on)}"></label><p class="micro">This date is a note for visitors. The website stays paused until you choose Open and save. New accounts and public enquiries are closed during a pause.</p><details><summary>Preview the holding page</summary><div class="pause-preview"><p class="pause-preview-label">Preview only · save to apply</p><div data-pause-preview>${pauseMarkup(saved,true)}</div></div></details></div><p class="micro">Pausing leaves plans, records, your chosen website mode and published content in place.</p>`,'Save availability')}</section>`;
}
function updatePausePreview(form){const values=Object.fromEntries(new FormData(form)),fields=form.querySelector('[data-pause-fields]');fields.hidden=values.mode==='open';form.querySelector('[data-pause-preview]').innerHTML=pauseMarkup(values,true);}
document.addEventListener('input',event=>{if(event.target.form?.dataset.form==='site-pause')updatePausePreview(event.target.form);});
document.addEventListener('change',event=>{if(event.target.form?.dataset.form==='site-pause')updatePausePreview(event.target.form);});
