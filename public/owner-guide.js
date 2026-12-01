/* Private, plain-language help. No guide content or search state uses browser storage. */
let ownerGuideData=null,ownerGuideOwner=null,ownerGuideEpoch=0,ownerGuideRequest=null;
let ownerGuideSearch='',ownerGuideCategory='',ownerGuideSelected='';
function clearOwnerGuide(){
 ownerGuideEpoch++;ownerGuideRequest?.abort();ownerGuideRequest=null;
 ownerGuideData=null;ownerGuideOwner=null;ownerGuideSearch='';ownerGuideCategory='';ownerGuideSelected='';
 const root=document.querySelector('[data-owner-guide]');if(root)root.replaceChildren();
}
function ownerGuideView(){return {owner:session.user?.role==='admin'?session.user.id:null,hash:location.hash,render:renderVersion,epoch:ownerGuideEpoch};}
function ownerGuideCurrent(view,root){return !!view.owner&&session.user?.role==='admin'&&session.user.id===view.owner&&view.hash===location.hash&&view.render===renderVersion&&view.epoch===ownerGuideEpoch&&root.isConnected&&document.querySelector('[data-owner-guide]')===root;}
function ownerGuideStrings(values){return Array.isArray(values)?values.filter(value=>typeof value==='string'):[];}
function ownerGuideModel(raw){
 if(!raw||typeof raw.title!=='string'||!Array.isArray(raw.articles)||!Array.isArray(raw.categories))throw Error('The guide could not be read.');
 const categories=raw.categories.filter(item=>item&&typeof item.id==='string'&&typeof item.label==='string');
 const articles=raw.articles.filter(item=>item&&typeof item.id==='string'&&typeof item.title==='string'&&categories.some(category=>category.id===item.category)).map(item=>({id:item.id,category:item.category,title:item.title,summary:typeof item.summary==='string'?item.summary:'',steps:ownerGuideStrings(item.steps),notes:ownerGuideStrings(item.notes),related:ownerGuideStrings(item.related),links:Array.isArray(item.links)?item.links.filter(link=>link&&typeof link.label==='string'&&typeof link.path==='string'&&/^\/(?!\/)/.test(link.path)&&!/[\\\u0000-\u001f]/.test(link.path)):[]}));
 if(!articles.length||new Set(articles.map(item=>item.id)).size!==articles.length)throw Error('The guide could not be read.');
 return {title:raw.title,intro:typeof raw.intro==='string'?raw.intro:'',version:String(raw.version||''),categories,articles,quickStart:Array.isArray(raw.quickStart)?raw.quickStart.filter(item=>item&&typeof item.title==='string'&&typeof item.description==='string'&&articles.some(article=>article.id===item.article)):[]};
}
function ownerGuideMatches(data,search='',category=''){
 const words=search.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
 return data.articles.filter(article=>{
  if(category&&article.category!==category)return false;
  const categoryLabel=data.categories.find(item=>item.id===article.category)?.label||'';
  const text=[article.title,article.summary,...article.steps,...article.notes,categoryLabel].join(' ').toLocaleLowerCase();
  return words.every(word=>text.includes(word));
 });
}
function ownerGuideArticleLink(id,title,cls=''){return `<a class="${esc(cls)}" data-guide-open="${esc(id)}" href="#${esc(workspacePath('/admin/guide?article='+encodeURIComponent(id)))}">${esc(title)}</a>`;}
function ownerGuideArticle(article){
 const category=ownerGuideData.categories.find(item=>item.id===article.category)?.label||'';
 const related=article.related.map(id=>ownerGuideData.articles.find(item=>item.id===id)).filter(Boolean);
 return `<details class="owner-guide-article" data-guide-article="${esc(article.id)}" ${article.id===ownerGuideSelected?'open':''}><summary><span class="owner-guide-kicker">${esc(category)}</span><span class="owner-guide-article-title">${esc(article.title)}</span><span class="owner-guide-summary">${esc(article.summary)}</span></summary><div class="owner-guide-procedure">${article.steps.length?`<ol>${article.steps.map(step=>`<li>${esc(step)}</li>`).join('')}</ol>`:''}${article.notes.length?`<div class="owner-guide-notes"><h3>Good to know</h3>${article.notes.map(note=>`<p>${esc(note)}</p>`).join('')}</div>`:''}${article.links.length?`<div class="owner-guide-tools" aria-label="Open a tool">${article.links.map(item=>link(item.path,item.label,'secondary small')).join('')}</div>`:''}<div class="owner-guide-related">${ownerGuideArticleLink(article.id,'Link to this guide','owner-guide-permalink')}${related.length?`<span>Keep going:</span>${related.map(item=>ownerGuideArticleLink(item.id,item.title)).join('')}`:''}</div></div></details>`;
}
function ownerGuideResults(){
 const articles=ownerGuideMatches(ownerGuideData,ownerGuideSearch,ownerGuideCategory);
 return articles.length?articles.map(ownerGuideArticle).join(''):`<div class="owner-guide-empty"><h3>No matching guides</h3><p>Try a shorter word, such as “photos”, “plans” or “payments”, or clear the filters to browse everything.</p><button type="button" class="secondary" data-guide-clear>Clear search and category</button></div>`;
}
function ownerGuideBody(){
 const data=ownerGuideData,selected=ownerGuideSelected&&data.articles.some(article=>article.id===ownerGuideSelected);
 const quickStart=`<details class="owner-guide-start"><summary>New here? Start with these steps</summary><p>Read these in your own time. This is guidance, not a record of completed tasks.</p><ol>${data.quickStart.map(item=>`<li>${ownerGuideArticleLink(item.article,item.title)}<p>${esc(item.description)}</p></li>`).join('')}</ol></details>`;
 return `<header class="owner-guide-heading"><span class="owner-guide-mark" aria-hidden="true">✳</span><div><span class="eyebrow">A little help, whenever you need it</span><h2>${esc(data.title)}</h2><p>${esc(data.intro)}</p></div></header><div class="owner-guide-controls"><form role="search" data-guide-search-form><label for="owner-guide-search">What would you like to do?</label><div class="owner-guide-search-row"><input type="search" id="owner-guide-search" data-guide-search maxlength="200" value="${esc(ownerGuideSearch)}" placeholder="Try photos, meal plans or a password" aria-describedby="owner-guide-count" autocomplete="off"><button type="button" class="secondary" data-guide-clear>Clear</button></div></form>${quickStart}<details class="owner-guide-topics"><summary>Browse topics <span data-guide-topic-label>All guides</span></summary><fieldset class="owner-guide-categories"><legend>Choose a topic</legend>${[['','All guides'],...data.categories.map(category=>[category.id,category.label])].map(([id,label])=>`<button type="button" class="secondary" data-guide-category="${esc(id)}" aria-pressed="${ownerGuideCategory===id}">${esc(label)} <span>${id?data.articles.filter(article=>article.category===id).length:data.articles.length}</span></button>`).join('')}</fieldset></details><p class="micro owner-guide-count" id="owner-guide-count" role="status" aria-live="polite" aria-atomic="true"></p></div>${ownerGuideSelected&&!selected?'<div class="notice" role="status">That guide is no longer available. Browse the current guides below.</div>':''}<div data-guide-results>${ownerGuideResults()}</div><p class="micro owner-guide-footer">You can return here whenever you need a hand. Opening a guide does not change your website or client records.</p>`;
}
async function renderOwnerGuide(){
 if(session.user?.role!=='admin')return '<div class="notice">This page is not available for this account.</div>';
 return '<section class="owner-guide" data-owner-guide aria-label="Workspace guide"><div class="owner-guide-loading" role="status" aria-live="polite"><h2>Your workspace guide</h2><p>Opening the guide…</p></div></section>';
}
async function initOwnerGuide({restoreFocus=false}={}){
 const root=document.querySelector('[data-owner-guide]');if(!root||root.dataset.guideLoading==='true'||session.user?.role!=='admin')return;
 const view=ownerGuideView();root.dataset.guideLoading='true';root.setAttribute('aria-busy','true');
 ownerGuideRequest?.abort();const controller=new AbortController();ownerGuideRequest=controller;
 if(ownerGuideOwner!==view.owner){ownerGuideData=null;ownerGuideSearch='';ownerGuideCategory='';}
 ownerGuideSelected=query().get('article')||'';
 if(ownerGuideSelected){ownerGuideSearch='';ownerGuideCategory='';}
 try{
  const response=await fetch('/api/admin/guide',{credentials:'same-origin',cache:'no-store',signal:controller.signal,headers:{Accept:'application/json'}});
  if(!response.ok)throw Error(response.status===401||response.status===403?'Sign in to your authorised account to open this guide.':'The guide could not be loaded. Please try again.');
  const data=ownerGuideModel(await response.json());if(!ownerGuideCurrent(view,root))return;
  ownerGuideData=data;ownerGuideOwner=view.owner;root.innerHTML=ownerGuideBody();updateOwnerGuideResults(false);
  if(ownerGuideSelected)focusOwnerGuideArticle(ownerGuideSelected);else if(restoreFocus)root.querySelector('[data-guide-search]')?.focus();
 }catch(error){
  if(!ownerGuideCurrent(view,root)||controller.signal.aborted)return;
  ownerGuideData=null;ownerGuideOwner=null;
  root.innerHTML=`<div class="owner-guide-error" role="alert"><h2>The guide is taking a moment.</h2><p>${esc(error.message||'Check your connection and try again.')}</p><button class="secondary" type="button" data-guide-retry>Try again</button> ${link('/login?next=%2Fportal%2Fguide','Sign in','secondary')}</div>`;
  if(restoreFocus)root.querySelector('[data-guide-retry]')?.focus();
 }finally{if(ownerGuideCurrent(view,root)){root.removeAttribute('aria-busy');delete root.dataset.guideLoading;}if(ownerGuideRequest===controller)ownerGuideRequest=null;}
}
function updateOwnerGuideResults(replace=true){
 const root=document.querySelector('[data-owner-guide]');if(!root||!ownerGuideData||ownerGuideOwner!==session.user?.id||session.user?.role!=='admin')return;
 if(replace)root.querySelector('[data-guide-results]').innerHTML=ownerGuideResults();
 const count=ownerGuideMatches(ownerGuideData,ownerGuideSearch,ownerGuideCategory).length;
 root.querySelector('#owner-guide-count').textContent=`Showing ${count} of ${ownerGuideData.articles.length} guides${ownerGuideSearch?' matching your search':''}.`;
 root.querySelectorAll('[data-guide-category]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.guideCategory===ownerGuideCategory)));
 const topic=root.querySelector('[data-guide-topic-label]');if(topic)topic.textContent=ownerGuideData.categories.find(item=>item.id===ownerGuideCategory)?.label||'All guides';
}
function focusOwnerGuideArticle(id){
 const root=document.querySelector('[data-owner-guide]'),article=[...(root?.querySelectorAll('[data-guide-article]')||[])].find(item=>item.dataset.guideArticle===id);
 if(!article)return;article.open=true;article.querySelector('summary').focus({preventScroll:true});article.scrollIntoView({block:'start',behavior:'instant'});
}
function openOwnerGuideArticle(id){
 if(session.user?.role!=='admin'||!ownerGuideData?.articles.some(article=>article.id===id))return;
 ownerGuideSelected=id;ownerGuideSearch='';ownerGuideCategory='';
 history.pushState(history.state,'','#'+workspacePath('/admin/guide?article='+encodeURIComponent(id)));
 const input=document.querySelector('[data-guide-search]');if(input)input.value='';updateOwnerGuideResults();focusOwnerGuideArticle(id);
}
document.addEventListener('input',event=>{if(!event.target.matches?.('[data-guide-search]'))return;ownerGuideSearch=event.target.value.slice(0,200);resetOwnerGuideSelection();updateOwnerGuideResults();});
document.addEventListener('submit',event=>{if(!event.target.matches?.('[data-guide-search-form]'))return;event.preventDefault();updateOwnerGuideResults();});
document.addEventListener('click',event=>{
 const root=event.target.closest?.('[data-owner-guide]');if(!root||session.user?.role!=='admin')return;
 const article=event.target.closest('[data-guide-open]');if(article){if(event.button||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;event.preventDefault();openOwnerGuideArticle(article.dataset.guideOpen);return;}
 if(event.target.closest('[data-guide-retry]')){root.innerHTML='<div class="owner-guide-loading" role="status">Opening the guide…</div>';initOwnerGuide({restoreFocus:true});return;}
 const category=event.target.closest('[data-guide-category]');if(category){ownerGuideCategory=category.dataset.guideCategory;resetOwnerGuideSelection();updateOwnerGuideResults();if(window.innerWidth<=650){const topics=category.closest('details');topics.open=false;topics.querySelector('summary').focus();}return;}
 if(event.target.closest('[data-guide-clear]')){ownerGuideSearch='';ownerGuideCategory='';resetOwnerGuideSelection();const input=root.querySelector('[data-guide-search]');input.value='';updateOwnerGuideResults();input.focus();}
});

function resetOwnerGuideSelection(){
 ownerGuideSelected='';if(query().has('article'))history.replaceState(history.state,'','#'+workspacePath('/admin/guide'));
}
document.addEventListener('keydown',event=>{
 if(event.key!=='Escape'||!event.target.matches?.('[data-guide-search]')||!event.target.value)return;
 event.preventDefault();event.target.value='';ownerGuideSearch='';resetOwnerGuideSelection();updateOwnerGuideResults();
});
