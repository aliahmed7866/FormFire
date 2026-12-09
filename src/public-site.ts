import {siteDesign} from './website-design.ts';
import type {DatabaseSync} from 'node:sqlite';
import {siteContent,portfolio} from './publishing.ts';
import {liveMode} from './site-modes.ts';
import {contactSettings,visibleContact} from './contact.ts';

// Public HTML is derived only from published records, never the owner draft or session.
export const publicPaths=['/','/about','/work','/creations','/faq','/contact'];
export const publicDocumentPaths=[...publicPaths,'/robots.txt','/sitemap.xml'];
const esc=(value:unknown)=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const paragraphs=(value:string)=>value.split(/\n\s*\n/).map(p=>`<p>${esc(p).replaceAll('\n','<br>')}</p>`).join('');
const heading=(value:string)=>esc(value).replaceAll('\n','<br>');
const action=(path:string,title:string)=>`<a class="button lime" href="${esc(path)}">${esc(title)} ↗</a>`;
const art=(path:string,alt:string)=>`<figure class="artwork"><img src="/${path}.svg" alt="${esc(alt)}" width="800" height="600" loading="lazy"></figure>`;

export function publicDocument(db:DatabaseSync,path:string,origin:string,template:string){
 const mode=liveMode(db),folio=mode.mode==='portfolio',copy=siteContent(db) as any;
 const paths=publicPaths.filter(p=>!((folio&&['/work','/faq'].includes(p))||(!mode.gallery&&p==='/creations')));
 const base=new URL(origin).origin;
 if(path==='/robots.txt')return {status:200,type:'text/plain',body:`User-agent: *\nAllow: /\nDisallow: /api/\nAllow: /api/portfolio/media/\nDisallow: /setup\nDisallow: /portal\nDisallow: /admin\nDisallow: /login\nDisallow: /register\nSitemap: ${base}/sitemap.xml\n`};
 if(path==='/sitemap.xml')return {status:200,type:'application/xml',body:`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map(p=>`<url><loc>${esc(base+p)}</loc></url>`).join('')}</urlset>`};
 const labels:Record<string,string>={'/':'Home','/about':copy.nav_about,'/work':copy.nav_work,'/creations':copy.nav_gallery,'/faq':copy.nav_faq,'/contact':copy.nav_contact,'/chef':copy.nav_dining};
 const visible=paths.includes(path),services=db.prepare('SELECT id,title,description,inclusions,kind,price_minor,currency FROM services WHERE published=1 AND archived=0').all() as any[];
 const cards=services.filter(s=>s.kind!=='chef').map(s=>{
  const image=s.kind==='train'?'art-strength':s.kind==='eat'?'art-spices':'art-nourish';
  const price=s.price_minor===null?'<p class="micro">Enquire to agree your package, price and start date.</p>':
   `<p>${esc(new Intl.NumberFormat('en-GB',{style:'currency',currency:s.currency}).format(s.price_minor/100))}</p>`;
  return `<article class="service-card">${art(image,s.kind==='train'?'Strength training equipment':'Fresh food and kitchen ingredients')}
   <div class="service-card-copy"><h2>${esc(s.title)}</h2><p>${esc(s.description)}</p>
   ${s.inclusions?`<p class="service-inclusions">${esc(s.inclusions)}</p>`:''}${price}
   ${action('/#/enquire?service='+encodeURIComponent(s.id),'Start a conversation')}</div></article>`;
 }).join('');
 const subjects=`<section class="wrap portfolio-subjects">${siteDesign.subjectsHeader(copy)}<div class="service-grid">${[['food','art-spices','Spices, herbs and lemon'],['training','art-strength','Training weights and a rolled mat'],['studies','art-business','Notebook, coffee and study notes']].map(([key,img,alt])=>`<article class="service-card">${art(img,alt)}<div class="service-card-copy"><h3>${esc(copy[key+'_heading'])}</h3><p>${esc(copy[key+'_intro'])}</p></div></article>`).join('')}</div></section>`;
 let title=labels[path]||'Page unavailable',description=folio?copy.folio_welcome:copy.hero_description,body='';
 if(!visible)body='<section class="wrap"><h1>This page is taking a break.</h1><p>Explore what Alex is sharing now.</p>'+action('/','Back to the website')+'</section>';
 else if(path==='/'){
  title=folio?'Alex’s portfolio':copy.hero_first+' '+copy.hero_second;
  const entries=mode.gallery?portfolio(db) as any[]:[];
  const gallery=()=>mode.gallery&&entries.length?`<section class="wrap"><h2>${heading(copy.gallery_feature_heading)}</h2><div class="creation-grid">${entries.slice(0,3).map(e=>`<article class="creation-card"><img src="/api/portfolio/media/${esc(e.media_id)}" alt="${esc(e.alt)}" width="800" height="650" loading="lazy"><h3>${esc(e.title)}</h3><p>${esc(e.summary)}</p></article>`).join('')}</div>${action('/creations',copy.nav_gallery)}</section>`:'';
  body=siteDesign.hero(copy,folio,mode.gallery,'')+siteDesign.ordered(copy,folio,{
   subjects:()=>subjects,
   services:()=>`<section class="wrap"><h2>${heading(copy.services_heading)}</h2><div class="service-grid">${cards||siteDesign.coachingEmpty('')}</div></section>`,
   about:()=>`<section class="about-block"><div class="wrap split"><div><h2>${heading(copy.about_home_heading)}</h2>${paragraphs(copy.about_body.split(/\n\s*\n/)[0])}${action('/about',copy.meet_button)}</div><blockquote class="quote">${esc(copy.business_quote)}</blockquote></div></section>`,
   steps:()=>`<section class="wrap"><h2>${heading(copy.steps_heading)}</h2><div class="steps">${['enquire','plan','rhythm'].map(key=>`<article><h3>${esc(copy[key+'_step_title'])}</h3><p>${esc(copy[key+'_step_body'])}</p></article>`).join('')}</div></section>`,
   gallery,
   everyday:()=>`<section class="wrap"><h2>A little room for everyday life.</h2><p>Food, movement and time to recharge.</p>${action('/#/feel-good','Explore everyday inspiration')}</section>`,
   dining:()=>mode.dining&&services.some(s=>s.kind==='chef')?`<section class="wrap"><div class="chef-strip"><div><h2>${heading(copy[folio?'dining_invite_heading':'business_dining_heading'])}</h2><p>${esc(copy[folio?'dining_invite_body':'business_dining_body'])}</p>${action('/#/chef',copy.nav_dining)}</div>${art('art-dining','A thoughtfully laid table')}</div></section>`:''
  });
 }else if(path==='/about'){
  description=folio?copy.folio_about_body:copy.about_body;
  body=`<section class="wrap split"><div><div class="eyebrow">Meet Alex</div><h1>${heading(folio?copy.folio_about_title:copy.about_title)}</h1>${paragraphs(description)}</div>${siteDesign.art(copy,'about_art','about-art')}</section>`;
 }else if(path==='/work'){
  description=copy.work_intro;body=`<section class="wrap"><h1>${heading(copy.work_heading)}</h1><p>${esc(description)}</p><div class="service-grid">${cards||siteDesign.coachingEmpty('')}</div></section>`;
 }else if(path==='/faq'){
  description='Questions about getting started with Alex, coaching and enquiries.';
  body=`<section class="wrap narrow"><h1>A few good questions.</h1>${copy.faqs.map((f:any)=>`<details><summary>${esc(f.question)}</summary>${paragraphs(f.answer)}</details>`).join('')}</section>`;
 }else if(path==='/creations'){
  description=copy.portfolio_intro;const entries=portfolio(db) as any[];
  body=`<section class="wrap"><h1>${esc(copy.portfolio_title)}</h1><p>${esc(description)}</p><div class="creation-grid">${entries.map(e=>`<article class="creation-card"><img src="/api/portfolio/media/${esc(e.media_id)}" alt="${esc(e.alt)}" width="800" height="600" loading="lazy"><div class="creation-caption"><span class="eyebrow">${esc(e.category)}</span><h2>${esc(e.title)}</h2><p>${esc(e.summary)}</p><a href="/#/creations?id=${encodeURIComponent(e.id)}">Explore this creation</a></div></article>`).join('')||`<div><p>Alex’s own creations will appear here as he publishes them.</p>${action('/about',copy.nav_about)}</div>`}</div></section>`;
 }else if(path==='/contact'){
  description=copy[folio?'folio_contact_intro':'business_contact_intro'];const contact=visibleContact(contactSettings(db));
  body=`<section class="wrap split"><div><h1>${heading(copy[folio?'folio_contact_heading':'business_contact_heading'])}</h1><p>${esc(description)}</p>${contact.channels.map(c=>`<p><a class="button secondary" href="${esc(c.url)}" rel="noreferrer">${esc(c.label)} ↗</a></p>`).join('')||'<p>Public contact options will appear here when Alex enables them.</p>'}${contact.response_note?`<p>${esc(contact.response_note)}</p>`:''}</div>${art('art-spices','A bowl of spices with herbs and lemon')}</section>`;
 }
 const canonical=base+(visible?path:'/'),metaDescription=String(description).replace(/\s+/g,' ').slice(0,190);
 const schema={'@context':'https://schema.org','@type':path==='/faq'&&visible?'FAQPage':'WebPage',...(path==='/faq'&&visible?{mainEntity:copy.faqs.map((f:any)=>({'@type':'Question',name:f.question,acceptedAnswer:{'@type':'Answer',text:f.answer}}))}:{}),name:title+' · FORM & FIRE',url:canonical,description:metaDescription,isPartOf:{'@type':'WebSite',name:'FORM & FIRE by Alex',url:base+'/'},...(path==='/about'&&visible?{about:{'@type':'Person',name:'Alex'}}:{})};
 const metadata=`<link rel="canonical" href="${esc(canonical)}"><meta name="robots" content="${visible?'index,follow':'noindex,follow'}"><meta property="og:type" content="website"><meta property="og:site_name" content="FORM &amp; FIRE by Alex"><meta property="og:title" content="${esc(title)} · FORM &amp; FIRE"><meta property="og:description" content="${esc(metaDescription)}"><meta property="og:url" content="${esc(canonical)}"><meta name="twitter:card" content="summary"><script type="application/ld+json">${JSON.stringify(schema).replaceAll('<','\\u003c')}</script>`;
 const navigation=paths.filter(p=>p!=='/').map(p=>`<a href="${p}">${esc(labels[p])}</a>`).join('');
 let html=template.replace('<html lang="en-GB">',()=>`<html lang="en-GB" data-site-palette="${siteDesign.design(copy).palette}" data-public-page="true">`).replace(/<title>.*?<\/title>/,()=>`<title>${esc(title)} · FORM &amp; FIRE</title>`).replace(/<meta name="description" content="[^"]*">/,()=>`<meta name="description" content="${esc(metaDescription)}">`).replace('</head>',()=>metadata+'</head>');
 html=html.replace(/<main id="main"[^>]*>[\s\S]*?<\/main>/,()=>`<main id="main" tabindex="-1" data-public-render="true">${body}<nav class="wrap public-directory" aria-label="Explore Alex’s website">${navigation}</nav><noscript><p class="wrap">You can read these pages without JavaScript. Enable JavaScript to use enquiries and your private workspace.</p></noscript></main>`);
 // Published pages work as ordinary links before the workspace router starts.
 const menu = template.match(/<nav id="main-menu"[^>]*>[\s\S]*?<\/nav>/)?.[0];
 if (menu) {
   const publishedMenu = menu.replace(/<a(?: hidden)? href="#([^"]+)">[^<]*<\/a>/g, (_, target) => {
     const publicPage = publicPaths.includes(target);
     const show = publicPage ? paths.includes(target) : target === '/chef' && mode.dining && services.some(s => s.kind === 'chef');
     return `<a${show ? '' : ' hidden'} href="${publicPage ? target : '/#' + target}"${target === path ? ' aria-current="page"' : ''}>${esc(labels[target])}</a>`;
   });
   html = html.replace(menu, () => publishedMenu);
 }
 html = html.replaceAll('class="brand" href="#/"', 'class="brand" href="/"');
 html=html.replace(/(<footer class="site-footer">[\s\S]*?<\/a><p>)[\s\S]*?(<\/p>)/,(_,start,end)=>start+esc(copy[folio?'folio_footer':'business_footer'])+end);
 html=html.replace(/<small>[^<]*<\/small><\/footer>/,()=>`<small>${esc(copy.footer_tagline)}</small></footer>`);
 return {status:visible?200:404,type:'text/html',body:html};
}
