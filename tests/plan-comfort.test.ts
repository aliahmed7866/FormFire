import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createContext,runInContext} from 'node:vm';
function reader(){const c=createContext({document:{addEventListener(){}},esc:(v:any)=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'),select:(name:any,title:any,options:any)=>'<label>'+title+'<select>'+options.map(([v,t]:any)=>'<option value="'+String(v).replaceAll('"','&quot;').replaceAll('<','&lt;')+'">'+String(t).replaceAll('<','&lt;')+'</option>').join('')+'</select></label>',publishedPlanView:(s:any)=>'<p>'+s.guidance+'</p>'});runInContext(readFileSync(new URL('../public/plan-comfort.js',import.meta.url),'utf8'),c);return c;}
test('Day reading keeps the original day order and combines repeated labels without changing snapshots',()=>{const c=reader();c.snapshot={workouts:[{day:'Week 2 · A'},{day:'Monday'}],meals:[{day:'Monday'},{day:'<Monday>"'},{day:''}]};assert.equal(JSON.stringify(runInContext('planDayGroups(snapshot)',c)),JSON.stringify(['Week 2 · A','Monday','<Monday>"','Flexible day']));assert.equal(c.snapshot.meals[2].day,'');const html=runInContext('planReader({snapshot})',c);assert.match(html,/&lt;Monday>/);assert.doesNotMatch(html,/<Monday>/);assert.match(html,/All days/);});
test('A legacy written plan remains readable without empty day controls',()=>{const c=reader();const html=runInContext("planReader({snapshot:{guidance:'Original agreed guidance'}})",c);assert.match(html,/Original agreed guidance/);assert.doesNotMatch(html,/data-plan-reader-nav/);});
function transition(workspace=true){
 let active:any=null,focus=0,scroll=0,clock=0,next=0;
 const callbacks=new Map<number,{fn:()=>void,at:number}>(),attributes=()=>({attrs:new Map<string,string>(),setAttribute(k:string,v:string){this.attrs.set(k,v);},removeAttribute(k:string){this.attrs.delete(k);},getAttribute(k:string){return this.attrs.get(k);}});
 const heading={tabIndex:0,focus(){active=heading;focus++;}},content={inert:false},nav={...attributes(),inert:false};nav.setAttribute('href','#/portal/plans');
 const main={...attributes(),inert:false,contains:(el:any)=>el===heading||el==='editor',querySelector:(s:string)=>s==='h1'?heading:s==='.workspace-content'&&workspace?content:null};
 const label={textContent:''},status={...attributes(),hidden:true,querySelector:()=>label};
 const document={querySelector:(s:string)=>s==='#main'?main:status,querySelectorAll:()=>[nav],get activeElement(){return active;}};
 const c=createContext({document,location:{hash:'#/portal/plans'},window:{scrollTo(){scroll++;}},setTimeout:(fn:any,ms:number)=>{callbacks.set(++next,{fn,at:clock+ms});return next;},clearTimeout:(id:number)=>callbacks.delete(id)});
 runInContext(readFileSync(new URL('../public/page-transitions.js',import.meta.url),'utf8'),c);
 return{c,main,content,nav,status,label,setActive:(x:any)=>active=x,advance:(ms:number)=>{clock+=ms;for(const [id,{fn,at}] of callbacks)if(at<=clock){callbacks.delete(id);fn();}},get focus(){return focus;},get scroll(){return scroll;}};
}
test('Fast page changes never flash an indicator; workspace navigation remains usable',()=>{
 const f=transition();runInContext('beginPageTransition(1,{navigation:true})',f.c);
 assert.equal(f.main.inert,false);assert.equal(f.content.inert,true);assert.equal(f.nav.inert,false);assert.equal(f.nav.attrs.has('data-navigation-pending'),true);
 f.advance(499);assert.equal(f.status.hidden,true);runInContext('readyPageTransition(1);endPageTransition(1,{committed:true})',f.c);f.advance(5000);
 assert.equal(f.content.inert,false);assert.equal(f.status.hidden,true);assert.equal(f.nav.attrs.has('data-navigation-pending'),false);assert.equal(f.focus,1);
});
test('Only the newest navigation releases loading state; rapid taps keep the visible indicator steady',()=>{
 const f=transition();runInContext('beginPageTransition(1,{navigation:true})',f.c);f.advance(500);assert.equal(f.status.hidden,false);
 runInContext('beginPageTransition(2,{navigation:true});endPageTransition(1,{committed:true})',f.c);assert.equal(f.content.inert,true);assert.equal(f.status.hidden,false);assert.equal(f.focus,0);
 runInContext('readyPageTransition(2);endPageTransition(2,{committed:true})',f.c);assert.equal(f.content.inert,false);assert.equal(f.status.hidden,true);assert.equal(f.main.attrs.has('aria-busy'),false);assert.equal(f.focus,1);
});
test('Background saves never show global loading, lock the editor or move focus',()=>{
 const f=transition();runInContext('beginPageTransition(1)',f.c);f.advance(6000);assert.equal(f.status.hidden,true);assert.equal(f.content.inert,false);assert.equal(f.main.attrs.has('aria-busy'),false);
 runInContext('endPageTransition(1,{committed:true})',f.c);assert.equal(f.focus,0);assert.equal(f.scroll,0);
 runInContext('beginPageTransition(2,{navigation:true});readyPageTransition(2)',f.c);f.setActive('editor');runInContext('endPageTransition(2,{committed:true})',f.c);assert.equal(f.focus,0);assert.equal(f.scroll,0);
});
test('Long waits provide accessible reassurance and cancellation restores the page',()=>{
 const f=transition(false);runInContext('beginPageTransition(1,{navigation:true})',f.c);assert.equal(f.main.inert,true);f.advance(5000);
 assert.equal(f.status.hidden,false);assert.match(f.label.textContent,/choose another page/);assert.equal(f.status.attrs.has('data-slow'),true);
 runInContext('endPageTransition(1,{committed:false})',f.c);assert.equal(f.main.inert,false);assert.equal(f.status.hidden,true);assert.equal(f.status.attrs.has('data-slow'),false);assert.equal(f.focus,0);
});
test('Cleanup preserves content that was already inert before navigation',()=>{
 const f=transition();f.content.inert=true;runInContext('beginPageTransition(1,{navigation:true});endPageTransition(1)',f.c);assert.equal(f.content.inert,true);
});
