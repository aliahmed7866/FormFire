// Exercise the shipped movement controls in an actual DOM, with no network media.
// FF_JSDOM_MODULE may point to an externally installed jsdom.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {runInContext} from 'node:vm';
import {exerciseAnimationKeys} from '../src/exercise-catalog.ts';

const {JSDOM}=await import(process.env.FF_JSDOM_MODULE?pathToFileURL(resolve(process.env.FF_JSDOM_MODULE)).href:'jsdom');
const dom=new JSDOM('<!doctype html><html><body><main></main></body></html>',{url:'https://formfire.example',runScripts:'outside-only',pretendToBeVisual:true});
const w=dom.window,context=dom.getInternalVMContext();
let reduced=false,notifyReduced=()=>{},nextFrame=0;
const frames=new Map();
w.matchMedia=()=>({get matches(){return reduced;},addEventListener(_type,callback){notifyReduced=callback;}});
w.requestAnimationFrame=callback=>{frames.set(++nextFrame,callback);return nextFrame;};
w.cancelAnimationFrame=id=>frames.delete(id);
w.HTMLElement.prototype.getClientRects=function(){return [{top:0,left:0,bottom:600,right:390}];};
w.HTMLElement.prototype.getBoundingClientRect=function(){return {top:0,left:0,bottom:600,right:390,width:390,height:600};};
for(const file of ['exercise-catalog-extra.js','exercise-catalog-expanded.js','exercise-catalog-functional.js','exercise-catalog.js','exercise-motion.js'])runInContext(readFileSync(new URL('../public/'+file,import.meta.url),'utf8'),context);
const evaluate=code=>runInContext(code,context),q=selector=>w.document.querySelector(selector);
const tick=time=>{const pending=[...frames.values()];frames.clear();for(const frame of pending)frame(time);};
try{
 for(const key of exerciseAnimationKeys){
  context.key=key;
  q('main').innerHTML=evaluate('exerciseArt(key)');
  const figure=q('[data-exercise-motion]'),poses=[...figure.querySelectorAll('[data-motion-action="pose"]')];
  assert.ok(poses.length>=2,key+' needs an inspectable sequence');
  const original=q('[data-motion-figure]').innerHTML;
  const options=q('.exercise-motion-options');
  assert.equal(options.open,false,key+' starts with optional tools tucked away');
  q('[data-motion-action="next"]').click();
  assert.notEqual(q('[data-motion-scrub]').value,'0',key+' next pose remains usable with options closed');
  poses[0].click();
  options.querySelector('summary').click();assert.equal(options.open,true);
  const pathButton=q('[data-motion-action="path"]'),jointButton=q('[data-motion-action="joints"]');
  assert.equal(pathButton.getAttribute('aria-pressed'),'false');
  assert.equal(figure.dataset.motionPathHidden,'true');
  pathButton.click();assert.equal(pathButton.getAttribute('aria-pressed'),'true');
  assert.equal(q('[data-motion-path]').getAttribute('visibility'),'visible');
  pathButton.click();assert.equal(q('[data-motion-path]').getAttribute('visibility'),'hidden');
  jointButton.click();assert.equal(jointButton.getAttribute('aria-pressed'),'true');
  assert.ok(q('[data-motion-joints]').querySelectorAll('circle').length>=12);
  jointButton.click();assert.equal(q('[data-motion-joints]').getAttribute('visibility'),'hidden');

  for(let index=0;index<poses.length;index++){
   poses[index].click();
   assert.equal(poses[index].getAttribute('aria-pressed'),'true',key+' pose selection');
   assert.equal(q('[data-motion-scrub]').value,String(Math.round(index/(poses.length-1)*100)));
   assert.match(q('[data-motion-step]').textContent,new RegExp(String(index+1).padStart(2,'0')+' / '+String(poses.length).padStart(2,'0')));
   assert.ok(q('[data-motion-cue]').textContent.length>10,key+' cue');
  }
  q('[data-motion-action="next"]').click();
  assert.equal(q('[data-motion-scrub]').value,'0',key+' returns to first pose');
  assert.equal(q('[data-motion-figure]').innerHTML,original,key+' exact start restored');
  const range=q('[data-motion-scrub]');range.value='37';range.dispatchEvent(new w.Event('input',{bubbles:true}));
  assert.equal(q('[data-motion-position]').textContent,'37%');
  assert.equal(figure.dataset.motionState,'paused');
  assert.ok(!/NaN|Infinity|undefined/.test(q('[data-motion-figure]').innerHTML),key+' scrub geometry');
  q('[data-motion-action="play"]').click();assert.equal(figure.dataset.motionState,'playing');
  tick(1000);tick(1040);assert.equal(frames.size,1);
  options.querySelector('summary').click();assert.equal(options.open,false);
  tick(1080);assert.equal(figure.dataset.motionState,'playing',key+' closing options keeps playback running');
  q('[data-motion-action="play"]').click();assert.equal(figure.dataset.motionState,'paused');assert.equal(frames.size,0);
 }
 q('main').innerHTML=evaluate('exerciseArt("step-up")+exerciseArt("heel-slide")');
 const [first,second]=q('main').children;
 first.querySelector('[data-motion-action="play"]').click();second.querySelector('[data-motion-action="play"]').click();
 assert.equal(first.dataset.motionState,'paused');assert.equal(second.dataset.motionState,'playing');
 reduced=true;notifyReduced();assert.equal(second.dataset.motionState,'paused');assert.equal(frames.size,0);
 second.querySelector('[data-motion-action="play"]').click();assert.equal(second.dataset.motionState,'paused');
 second.querySelector('[data-motion-action="next"]').click();assert.notEqual(second.querySelector('[data-motion-scrub]').value,'0');
 assert.match(second.querySelector('[data-motion-status]').textContent,/Pose/);
 assert.equal(w.document.querySelectorAll('img,video,iframe,canvas').length,0,'Guides need no external media or canvas');
 console.log(`${exerciseAnimationKeys.length} movement guides: direct pose selection, next-pose cycle, scrub, playback/pause, single-player and reduced-motion DOM checks passed.`);
}finally{w.close();}
