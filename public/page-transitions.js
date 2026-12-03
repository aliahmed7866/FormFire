'use strict';
let currentPageTransition=null;
function releasePageContent(state){
 for(const [element,inert] of state.locked)element.inert=inert;
 state.locked=[];
}
function beginPageTransition(version,{navigation=false}={}){
 const main=document.querySelector('#main'),status=document.querySelector('[data-page-transition]');if(!main||!status)return;
 const previous=currentPageTransition;
 if(previous){clearTimeout(previous.timer);clearTimeout(previous.slowTimer);releasePageContent(previous);for(const link of previous.links)link.removeAttribute('data-navigation-pending');}
 const state={version,navigation:navigation||Boolean(previous?.navigation),main,status,timer:null,slowTimer:null,locked:[],links:[]};currentPageTransition=state;
 if(state.navigation){
  // Keep the old page in place, but leave both workspace and site navigation usable.
  const content=main.querySelector('.workspace-content')||main;
  state.locked.push([content,content.inert]);content.inert=true;main.setAttribute('aria-busy','true');
  state.links=[...document.querySelectorAll('header a[href],.workspace-nav a[href],.owner-mobile-dock a[href]')].filter(link=>link.getAttribute('href')===location.hash);
  for(const link of state.links)link.setAttribute('data-navigation-pending','');
 }
 const foreground=state.navigation||Boolean(main.querySelector('.loading'));
 if(!foreground){status.hidden=true;return;}
 // Fast navigation has no flashing toast. Slow navigation gets a quiet edge indicator.
 const label=status.querySelector('[data-page-transition-label]')||status;
 state.timer=setTimeout(()=>{if(currentPageTransition===state){label.textContent='Opening your page…';status.hidden=false;}},500);
 state.slowTimer=setTimeout(()=>{if(currentPageTransition===state){label.textContent='Still loading. You can choose another page.';status.setAttribute('data-slow','');}},5000);
}
function readyPageTransition(version){if(currentPageTransition?.version===version)releasePageContent(currentPageTransition);}
function endPageTransition(version,{committed=false}={}){
 const state=currentPageTransition;if(!state||state.version!==version)return;
 clearTimeout(state.timer);clearTimeout(state.slowTimer);state.status.hidden=true;state.status.removeAttribute('data-slow');
 const label=state.status.querySelector('[data-page-transition-label]')||state.status;label.textContent='';
 releasePageContent(state);for(const link of state.links)link.removeAttribute('data-navigation-pending');
 state.main.removeAttribute('aria-busy');currentPageTransition=null;
 // A background save never moves focus. A late response cannot steal it from the current page.
 if(committed&&state.navigation&&!state.main.contains(document.activeElement)){
  const target=state.main.querySelector('h1')||state.main;target.tabIndex=-1;target.focus({preventScroll:true});window.scrollTo(0,0);
 }
}
