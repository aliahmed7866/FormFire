'use strict';
let currentPageTransition=null;
function beginPageTransition(version,{navigation=false}={}){
 const main=document.querySelector('#main'),status=document.querySelector('[data-page-transition]');if(!main||!status)return;
 const previous=currentPageTransition;if(previous)clearTimeout(previous.timer);
 const state={version,navigation:navigation||Boolean(previous?.navigation),main,status,timer:null};currentPageTransition=state;
 if(state.navigation){main.inert=true;main.setAttribute('aria-busy','true');}
 state.timer=setTimeout(()=>{if(currentPageTransition===state){status.hidden=false;status.textContent=state.navigation?'Opening your page…':'Updating this page…';}},200);
}
function readyPageTransition(version){if(currentPageTransition?.version===version)currentPageTransition.main.inert=false;}
function endPageTransition(version,{committed=false}={}){
 const state=currentPageTransition;if(!state||state.version!==version)return;
 clearTimeout(state.timer);state.status.hidden=true;state.status.textContent='';state.main.inert=false;state.main.removeAttribute('aria-busy');currentPageTransition=null;
 // A background save never moves focus. A late response cannot steal it from the current page.
 if(committed&&state.navigation&&!state.main.contains(document.activeElement)){
  const target=state.main.querySelector('h1')||state.main;target.tabIndex=-1;target.focus({preventScroll:true});window.scrollTo(0,0);
 }
}
