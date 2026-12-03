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
async function guestInbox(){
 const {entries:allEntries}=await api('/admin/guest-dining');
 const selected=query().get('guest'),entries=selected?allEntries.filter(r=>r.id===selected):allEntries;
 if(selected&&!entries.length)return empty('Guest enquiry not found.','It may have been removed.',link('/admin/requests','All enquiries','secondary'));
 if(!entries.length)return '';
 return `<section class="card"><h2>Guest dining enquiries</h2>${selected?link('/admin/requests','All enquiries','secondary small'):''}<p>Reply using your email app. Remove an enquiry when you have finished with it.</p>${entries.map(r=>`<article class="request"><h3>${esc(r.name)}</h3><p>${esc(r.guests)} guests · ${esc(stamp(r.created_at))}</p><p class="pre">${esc(r.occasion)}</p><div class="actions"><a class="button secondary small" href="mailto:${esc(encodeURIComponent(r.email).replace('%40','@'))}">Reply to ${esc(r.email)}</a><button type="button" class="secondary small" data-remove-guest="${esc(r.id)}">Remove enquiry</button></div></article>`).join('')}</section>`;
}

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
document.addEventListener('click',async event=>{
 const button=event.target.closest?.('[data-remove-guest]');
 if(!button||!confirm('Remove this guest enquiry and its contact details?'))return;
 button.disabled=true;
 try{await api('/admin/guest-dining/'+button.dataset.removeGuest,'DELETE',{});if(button.isConnected)await render();}
 catch(error){toast(error.message);}finally{button.disabled=false;}
});
