/* Small, explicit controls for owners who do not work with code. */
let websiteEditorFilter={section:'all',search:''};
function appearanceEditor(d){
 const chosen=FormFireSite.design(d),c=FormFireSite.choices;
 const radios=(key,items)=>items.map(([value,label,description])=>`<label class="website-choice"><input type="radio" name="_design_${key}" value="${value}" ${chosen[key]===value?'checked':''}><span><strong>${label}</strong>${description?`<small>${description}</small>`:''}${key==='palette'?`<span class="palette-sample palette-${value}" aria-hidden="true"><i></i><i></i><i></i></span>`:''}</span></label>`).join('');
 const imageChoices=key=>Object.entries(c.artworks).map(([value,item])=>`<label class="website-art-choice"><input type="radio" name="_design_${key}" value="${value}" ${chosen[key]===value?'checked':''}><img src="${item.src}" alt="" width="160" height="120" loading="lazy"><span>${item.label}</span></label>`).join('');
 const rows=mode=>{const key=mode+'_sections',enabled=chosen[key],items=[...enabled,...FormFireSite.defaults[key].filter(x=>!enabled.includes(x))];return `<fieldset class="homepage-order"><legend>${mode==='portfolio'?'Portfolio':'Business'} homepage</legend><p class="micro">Untick a section to leave it off the homepage. Move the others into the order you want.</p><ol data-homepage-order="${mode}">${items.map((key,i)=>`<li data-home-section="${key}"><label class="check"><input type="checkbox" ${enabled.includes(key)?'checked':''}>${c.sections[key]}</label><div class="order-actions"><button type="button" class="secondary small" data-section-move="up" aria-label="Move ${c.sections[key]} up" ${i===0?'disabled':''}>↑</button><button type="button" class="secondary small" data-section-move="down" aria-label="Move ${c.sections[key]} down" ${i===items.length-1?'disabled':''}>↓</button></div></li>`).join('')}</ol></fieldset>`;};
 return `<details class="card copy-section" data-design-panel><summary>Colours, artwork and frames</summary><p>Pick a ready-made look. Text stays readable, buttons keep their purpose, and every illustration is included.</p><fieldset><legend>Colour palette</legend><div class="website-palette-choices">${radios('palette',c.palettes)}</div></fieldset><fieldset><legend>Homepage illustration</legend><div class="website-art-choices">${imageChoices('hero_art')}</div></fieldset><fieldset><legend>Meet Alex illustration</legend><div class="website-art-choices">${imageChoices('about_art')}</div></fieldset><fieldset><legend>Illustration frame</legend><div class="website-palette-choices">${radios('shape',c.shapes)}</div></fieldset><button type="button" class="secondary small" data-reset-design>Restore the original look</button><p class="micro">Restoring changes this draft only. Your words and homepage order stay as they are.</p></details><details class="card copy-section" data-layout-panel><summary>Homepage sections and order</summary><p>These controls change the homepage only. Gallery and dining invitations also need to be enabled in Website mode. To hide an entire page or stop account creation, use <a href="#/admin/site-mode">Website mode</a>.</p>${rows('portfolio')}${rows('business')}<p class="micro" role="status" data-order-status></p></details>`;
}
function websiteDesignDocument(f){
 if(!f.querySelector('[data-design-panel]'))return undefined;
 const data={};for(const key of ['palette','shape','hero_art','about_art'])data[key]=f.querySelector(`[name="_design_${key}"]:checked`).value;
 for(const mode of ['portfolio','business'])data[mode+'_sections']=[...f.querySelectorAll(`[data-homepage-order="${mode}"] > li`)].filter(row=>row.querySelector('input').checked).map(row=>row.dataset.homeSection);
 return data;
}
function websiteEditorTools(state){
 const changed=JSON.stringify(state.draft)!==JSON.stringify(state.published);
 return `<section class="website-editor-welcome"><div><span class="eyebrow">You’re in charge</span><h2>Your website, <span class="serif">your way.</span></h2><p>Change the words, choose the artwork and arrange your homepage. No code needed.</p><p class="website-live-state"><strong>Live now · ${isPortfolio()?'Portfolio':'Business'}</strong><span>${changed?'Your saved draft has unpublished changes.':'Your saved draft matches the live website.'}</span></p></div>${artwork('business','website-editor-art')}</section><div class="website-edit-steps"><p><b>1</b> Choose what to change</p><p><b>2</b> Preview your draft</p><p><b>3</b> Publish when ready</p></div><div class="website-editor-tools"><label>Jump to a section<select data-website-section><option value="all">All sections</option></select></label><label>Find a setting<input type="search" data-website-search placeholder="Try headline, artwork, footer or button" autocomplete="off"></label><button type="button" class="secondary small" data-clear-website-search>Show everything</button><p class="micro" role="status" data-website-match-count></p></div>`;
}
function filterWebsiteEditor(){
 const form=document.querySelector('[data-studio-form=website]');if(!form)return;
 const controls=document.querySelector('.website-editor-tools'),section=controls.querySelector('[data-website-section]').value,query=controls.querySelector('[data-website-search]').value.trim().toLowerCase();
 websiteEditorFilter={section,search:query};let shown=0;
 for(const panel of form.querySelectorAll(':scope > .copy-section')){const match=(section==='all'||section===panel.dataset.editorSection)&&(!query||(panel.dataset.editorTitle+' '+panel.textContent).toLowerCase().includes(query));panel.hidden=!match;if(match){shown++;if(query||section!=='all')panel.open=true;}}
 controls.querySelector('[data-website-match-count]').textContent=shown?`${shown} ${shown===1?'section':'sections'} shown. Hidden fields keep your edits.`:'No matching section. Choose Show everything or try another word.';
}
function initWebsiteEditor(){
 const f=document.querySelector('[data-studio-form=website]');if(!f)return;
 const select=document.querySelector('[data-website-section]');if(!select)return;
 const panels=[...f.querySelectorAll(':scope > .copy-section')];
 panels.forEach((panel,index)=>{const title=panel.querySelector('summary').textContent;panel.dataset.editorSection=String(index);panel.dataset.editorTitle=title;const option=document.createElement('option');option.value=String(index);option.textContent=title;select.append(option);if(title===(isPortfolio()?'Portfolio homepage':'Business homepage'))panel.open=true;});
 select.value=[...select.options].some(o=>o.value===websiteEditorFilter.section)?websiteEditorFilter.section:'all';document.querySelector('[data-website-search]').value=websiteEditorFilter.search;filterWebsiteEditor();
}
function markWebsiteEdited(f){studioDirty=true;const status=f.querySelector('[data-studio-status]');if(status)status.textContent='Unsaved changes · save a draft when you’re ready.';}
function previewWebsiteLayout(f){
 const doc=websiteDocument(f),settings=FormFireSite.design(doc),mode=isPortfolio()?'portfolio':'business';
 const dialog=studioDialog(`<span class="eyebrow">Private preview</span><h2>Preview your homepage</h2><p>This uses your unsaved words, artwork and layout with your currently published services and creations. Links and controls inside the preview are disabled.</p><div class="website-preview-controls"><label>Preview website mode<select data-preview-mode><option value="portfolio" ${mode==='portfolio'?'selected':''}>Portfolio</option><option value="business" ${mode==='business'?'selected':''}>Business</option></select></label><div class="actions"><button type="button" class="secondary small" data-preview-size="wide" aria-pressed="true">Wider screen</button><button type="button" class="secondary small" data-preview-size="phone" aria-pressed="false">Phone</button></div></div><div class="website-preview-frame"><iframe title="Private homepage preview" sandbox="allow-same-origin" referrerpolicy="no-referrer"></iframe></div>`);
 dialog.classList.add('website-layout-dialog');const frame=dialog.querySelector('iframe');
 const styles=[...document.querySelectorAll('link[rel=stylesheet]')].map(link=>`<link rel="stylesheet" href="${esc(link.href)}">`).join('');
 function show(){
  const selected=dialog.querySelector('[data-preview-mode]').value,old=websiteCopy,oldSession=session,oldServices=services,oldEntries=publicCreations;let content;
  try{websiteCopy=doc;session={...session,website:{mode:selected,...(websiteDraft?.modeSettings?.[selected]||session.website)}};session.website.mode=selected;services=(adminData?.services||services).filter(s=>s.published&&!s.archived).filter(s=>s.kind==='chef'?session.website.dining:selected==='business');publicCreations=websiteDraft?.previewEntries||[];content=home();}
  finally{websiteCopy=old;session=oldSession;services=oldServices;publicCreations=oldEntries;}
  frame.srcdoc=`<!doctype html><html lang="en-GB" data-site-palette="${settings.palette}" data-public-page="true"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${styles}</head><body><main class="website-layout-preview" inert>${content}</main></body></html>`;
 }
 dialog.querySelector('[data-preview-mode]').addEventListener('change',show);show();
 for(const button of dialog.querySelectorAll('[data-preview-size]'))button.addEventListener('click',()=>{dialog.dataset.previewSize=button.dataset.previewSize;for(const b of dialog.querySelectorAll('[data-preview-size]'))b.setAttribute('aria-pressed',String(b===button));});
}
document.addEventListener('input',e=>{if(e.target.matches?.('[data-website-search]'))filterWebsiteEditor();});
document.addEventListener('change',e=>{if(e.target.matches?.('[data-website-section]'))filterWebsiteEditor();const f=e.target.closest?.('[data-studio-form=website]');if(f)markWebsiteEdited(f);});
document.addEventListener('invalid',e=>{const f=e.target.closest?.('[data-studio-form=website]');if(!f)return;websiteEditorFilter={section:'all',search:''};document.querySelector('[data-website-section]').value='all';document.querySelector('[data-website-search]').value='';filterWebsiteEditor();const panel=e.target.closest('details');if(panel)panel.open=true;},true);
document.addEventListener('click',e=>{
 const button=e.target.closest?.('button');if(!button)return;
 if(button.hasAttribute('data-clear-website-search')){document.querySelector('[data-website-section]').value='all';document.querySelector('[data-website-search]').value='';filterWebsiteEditor();return;}
 const f=button.closest('[data-studio-form=website]');if(!f||studioTasks.has(f))return;
 if(button.hasAttribute('data-preview-layout'))previewWebsiteLayout(f);
 if(button.hasAttribute('data-reset-design')){for(const key of ['palette','shape','hero_art','about_art'])f.querySelector(`[name="_design_${key}"][value="${FormFireSite.defaults[key]}"]`).checked=true;markWebsiteEdited(f);toast('Original look restored in this draft. Preview before publishing.');}
 if(button.dataset.sectionMove){const row=button.closest('[data-home-section]'),list=row.parentElement,other=button.dataset.sectionMove==='up'?row.previousElementSibling:row.nextElementSibling;if(!other)return;if(button.dataset.sectionMove==='up')list.insertBefore(row,other);else list.insertBefore(other,row);const rows=[...list.children];rows.forEach((el,i)=>{el.querySelector('[data-section-move=up]').disabled=i===0;el.querySelector('[data-section-move=down]').disabled=i===rows.length-1;});markWebsiteEdited(f);f.querySelector('[data-order-status]').textContent=`${FormFireSite.sections[row.dataset.homeSection]} moved to position ${rows.indexOf(row)+1}. Save or publish to keep this order.`;const focus=button.disabled?row.querySelector('input'):button;focus.focus();}
});
