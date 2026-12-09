/* Shared by the public renderer and the owner editor. No network or browser state. */
(function(root){
 const artworks={
  chef:{label:'The chef & the dumbbell',src:'/art-chef-mascot.webp',alt:'A hand-drawn chef character holding a whisk and a dumbbell'},
  table:{label:'Food, movement & ideas',src:'/hero.svg',alt:'An illustrated table with good food, spices, study notes and training weights'},
  spices:{label:'Spices & ingredients',src:'/art-spices.svg',alt:'Paprika, star anise, fresh herbs and lemon'},
  strength:{label:'Movement & strength',src:'/art-strength.svg',alt:'Training weights, a rolled mat and a water bottle'},
  business:{label:'Study & ideas',src:'/art-business.svg',alt:'An open study notebook, pencil and coffee'},
  dining:{label:'Around the table',src:'/art-dining.svg',alt:'A thoughtfully laid table for dinner'}
 };
 const sections={subjects:'Food, training & studies',services:'Featured coaching',about:'A personal introduction',steps:'How it works',gallery:'Made by Alex',everyday:'Everyday inspiration',dining:'Private dining invitation'};
 const defaults={palette:'herb',shape:'arch',hero_art:'table',about_art:'business',portfolio_sections:['subjects','gallery','dining'],business_sections:['services','about','steps','gallery','everyday','dining']};
 const choices={palettes:[['herb','Herb garden','Fresh green, warm paper and citrus'],['paprika','Warm kitchen','Terracotta, cream and a little spice'],['ink','Quiet studio','Deep blue, ivory and soft sage']],shapes:[['arch','Soft arch'],['rounded','Rounded frame']],artworks,sections};
 const design=copy=>({...defaults,...copy?.presentation});
 const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const heading=value=>{const [first,...rest]=String(value||'').split(/\r?\n/);return esc(first)+(rest.length?'<br><span class="serif">'+esc(rest.join(' '))+'</span>':'');};
 function art(copy,kind='hero_art',className='hero-art'){
  const settings=design(copy),item=artworks[settings[kind]]||artworks.table;
  return `<div class="${className}" data-art-shape="${settings.shape}" data-art-kind="${settings[kind]}"><img src="${item.src}" alt="${item.alt}" width="800" height="${settings[kind]==='table'?1000:settings[kind]==='chef'?1200:600}" ${kind==='hero_art'?'fetchpriority="high"':'loading="lazy"'}></div>`;
 }
 function hero(copy,folio,gallery,hrefPrefix='#'){
  const first=folio?copy.folio_headline:copy.hero_first+'\n'+copy.hero_second;
  const destination=folio?(gallery?'/creations':'/about'):'/work';
  return `<section class="hero"><div class="hero-copy"><div class="eyebrow">${esc(copy[folio?'folio_eyebrow':'business_eyebrow']||(folio?'Alex’s portfolio':'A little form. A little fire.'))}</div><h1>${heading(first)}</h1><p>${esc(copy[folio?'folio_welcome':'hero_description'])}</p><div class="actions"><a class="button lime" href="${hrefPrefix}${destination}">${esc(folio?(gallery?copy.folio_button:copy.meet_button):copy.business_button)||'Meet Alex'}</a>${destination==='/about'?'':`<a class="button secondary" href="${hrefPrefix}/about">${esc(copy.meet_button||'Meet Alex')}</a>`}</div></div>${art(copy)}</section>`;
 }
 function subjectsHeader(copy){
  return `<div class="cooking-intro"><div class="cooking-intro-copy"><span class="eyebrow">${esc(copy.subjects_eyebrow||'Food. Form. Fresh ideas.')}</span><h2>${esc(copy.subjects_heading||'What’s cooking?')}</h2><p>${esc(copy.subjects_intro||'In the kitchen, in training, and in the ideas taking shape along the way.')}</p></div><img class="chef-mascot" src="/art-chef-mascot.webp" alt="A hand-drawn chef character holding a whisk and a dumbbell" width="640" height="960" loading="lazy" decoding="async"></div>`;
 }
 function coachingEmpty(hrefPrefix='#'){
  return `<div class="notice"><p>Alex hasn’t published any coaching options at the moment.</p><a href="${hrefPrefix}/contact">Contact Alex</a></div>`;
 }
 function ordered(copy,folio,renderers){return design(copy)[folio?'portfolio_sections':'business_sections'].map(key=>{const html=renderers[key]?.()||'';return html?`<div data-public-section="${key}">${html}</div>`:'';}).join('');}
 root.FormFireSite=Object.freeze({artworks,sections,defaults,choices,design,art,hero,subjectsHeader,coachingEmpty,ordered});
})(globalThis);
