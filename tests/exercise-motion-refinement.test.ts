import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';
import test from 'node:test';

const source=readFileSync(fileURLToPath(new URL('../public/exercise-motion.js',import.meta.url)),'utf8');
const pose=(hipY=170)=>({hip:[200,hipY],lean:0,feet:[[183,265],[217,265]],hands:[[177,160],[227,160]],knees:[-1,1],elbows:[1,-1]});
const entry=(extra:Record<string,unknown>={})=>({title:'Three-part movement',group:'Core',view:'side',variant:0,duration:800,cue:'Move with control.',phases:['Set your position.','Move through the middle.','Reach the final position.'],poseLabels:['Start','Midpoint','Finish'],poses:[pose(),pose(178),pose(186)],returnCue:'Ease back to your starting position.',...extra});

function harness(catalog:Record<string,unknown>={three:entry()},reducedMotion=false) {
  const listeners=new Map<string,Function[]>(),frames=new Map<number,Function>();let frame=0;
  const media={matches:reducedMotion,addEventListener(){}};
  const document={hidden:false,addEventListener(type:string,listener:Function){listeners.set(type,[...(listeners.get(type)||[]),listener]);}};
  const context=vm.createContext({exerciseMotionCatalog:catalog,document,window:{innerHeight:1000,innerWidth:500,matchMedia:()=>media},requestAnimationFrame:(callback:Function)=>{frames.set(++frame,callback);return frame;},cancelAnimationFrame:(id:number)=>frames.delete(id)});
  vm.runInContext(source,context);
  const engine=vm.runInContext('exerciseMotionEngine',context);
  function guide(key='three') {
    const nodes=new Map<string,any>();
    for(const selector of ['[data-motion-figure]','[data-motion-cue]','[data-motion-step]','[data-motion-direction]','[data-motion-status]','[data-motion-play-label]','[data-motion-position]','.exercise-motion-note'])nodes.set(selector,{innerHTML:'',textContent:''});
    nodes.set('[data-motion-progress]',{style:{width:'0%'}});
    const buttons:any[]=[];
    const element={dataset:{exerciseMotion:key,motionState:'paused'},isConnected:true,querySelector:(selector:string)=>nodes.get(selector)||null,querySelectorAll:()=>buttons,closest:()=>null,getClientRects:()=>[{}],getBoundingClientRect:()=>({top:0,bottom:400,left:0,right:400})};
    function action(kind:string,index?:number) {
      return {dataset:{motionAction:kind,...(index===undefined?{}:{motionPose:String(index)})},attributes:{} as Record<string,string>,setAttribute(name:string,value:string){this.attributes[name]=value;},closest(selector:string):any{return selector==='[data-motion-action]'?this:selector==='[data-exercise-motion]'?element:null;}};
    }
    const play=action('play'),next=action('next');nodes.set('[data-motion-action="play"]',play);
    const poses=engine.poseSteps(catalog[key]);poses.forEach((_:unknown,index:number)=>buttons.push(action('pose',index)));
    const scrub={value:'0',attributes:{} as Record<string,string>,setAttribute(name:string,value:string){this.attributes[name]=value;},closest(selector:string):any{return selector==='[data-motion-scrub]'?this:selector==='[data-exercise-motion]'?element:null;}};
    nodes.set('[data-motion-scrub]',scrub);
    return {element,nodes,buttons,play,next,scrub};
  }
  return {context,engine,frames,guide,fire(type:string,target:any){for(const listener of listeners.get(type)||[])listener({target});},advance(now:number){const next=frames.entries().next().value;if(next){frames.delete(next[0]);next[1](now);}}};
}
const distance=(a:number[],b:number[])=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const close=(actual:number,expected:number,message='')=>assert.ok(Math.abs(actual-expected)<1e-8,`${message}: ${actual} versus ${expected}`);

test('Three-pose guides expose all keyframes and next-pose navigation reaches the middle before the end',()=>{
  const h=harness(),g=h.guide();
  const html=vm.runInContext('exerciseArt("three")',h.context);
  assert.match(html,/01 \/ 03/);assert.match(html,/data-motion-pose="1"/);assert.match(html,/>Midpoint<\/button>/);
  assert.equal(h.frames.size,0,'opening a guide must not animate it');
  for(const [progress,step,cue,index] of [['50%','02 / 03','Move through the middle.',1],['100%','03 / 03','Reach the final position.',2],['0%','01 / 03','Set your position.',0]]){
    h.fire('click',g.next);
    assert.equal(g.nodes.get('[data-motion-progress]').style.width,progress);
    assert.equal(g.nodes.get('[data-motion-step]').textContent,step);
    assert.equal(g.nodes.get('[data-motion-cue]').textContent,cue);
    assert.equal(g.buttons[Number(index)].attributes['aria-pressed'],'true');
    assert.equal(g.buttons.filter(button=>button.attributes['aria-pressed']==='true').length,1);
    assert.equal(h.frames.size,0);
  }
});

test('Direct pose selection pauses playback and remains usable with reduced motion',()=>{
  for(const reduced of [false,true]){
    const h=harness(undefined,reduced),g=h.guide();
    h.fire('click',g.play);h.advance(100);h.advance(180);
    h.fire('click',g.buttons[1]);
    assert.equal(g.nodes.get('[data-motion-progress]').style.width,'50%');
    assert.equal(g.nodes.get('[data-motion-step]').textContent,'02 / 03');
    assert.match(g.nodes.get('[data-motion-status]').textContent,/Pose 2 of 3\. Midpoint\./);
    assert.equal(g.play.attributes['aria-pressed'],'false');assert.equal(h.frames.size,0);
    g.buttons[1].dataset.motionPose='99';h.fire('click',g.buttons[1]);
    assert.equal(g.nodes.get('[data-motion-progress]').style.width,'50%','invalid pose indices cannot change the guide');
  }
});

test('Playback describes the return direction and pausing restores the selected static cue',()=>{
  const h=harness(),g=h.guide();h.fire('click',g.play);
  for(const now of [100,180,260,340,420,500,580])h.advance(now);
  assert.equal(g.nodes.get('[data-motion-direction]').textContent,'Returning');
  assert.equal(g.nodes.get('[data-motion-cue]').textContent,'Ease back to your starting position.');
  h.fire('click',g.play);
  assert.equal(g.nodes.get('[data-motion-direction]').textContent,'Still pose');
  assert.equal(g.nodes.get('[data-motion-cue]').textContent,'Reach the final position.');
  h.fire('click',g.buttons[1]);h.fire('click',g.play);h.advance(1000);
  assert.equal(g.nodes.get('[data-motion-progress]').style.width,'50%','resuming the middle keyframe must not jump to a different time');
});

test('Longer sequences preserve their own phase count and optional per-pose return instructions',()=>{
  const h=harness({three:entry({poses:[pose(170),pose(172),pose(174),pose(176),pose(178)],phases:['A','B','C','D','E'],poseLabels:['Setup','Reach left','Centre','Reach right','Reset'],returnPhases:['Return A','Return B','Return C','Return D','Return E']})}),g=h.guide();
  for(let index=0;index<5;index++){
    h.fire('click',g.buttons[index]);
    assert.equal(g.nodes.get('[data-motion-step]').textContent,`0${index+1} / 05`);
    assert.equal(g.nodes.get('[data-motion-progress]').style.width,`${index*25}%`);
  }
  h.fire('click',g.play);h.advance(100);h.advance(180);
  assert.equal(g.nodes.get('[data-motion-cue]').textContent,'Return E');
});

test('Closed alternating cycles play forward across the boundary and resume a scrubbed position without a jump',()=>{
  const h=harness({three:entry({cycle:true,poses:[pose(),pose(178),pose(),pose(186),pose()],phases:['Setup','Reach left','Reset','Reach right','Reset'],poseLabels:['Setup','Left','Centre','Right','Reset']})}),g=h.guide();
  h.fire('click',g.play);h.advance(100);
  const observed:string[]=[];
  for(let time=180;time<=1700;time+=80){
    h.advance(time);
    const cue=g.nodes.get('[data-motion-cue]').textContent;
    if(cue.startsWith('Reach')&&observed.at(-1)!==cue)observed.push(cue);
    assert.equal(g.nodes.get('[data-motion-direction]').textContent,'In sequence');
  }
  assert.deepEqual(observed,['Reach left','Reach right','Reach left','Reach right']);
  g.scrub.value='38';h.fire('input',g.scrub);const art=g.nodes.get('[data-motion-figure]').innerHTML;
  h.fire('click',g.play);h.advance(2000);
  assert.equal(g.nodes.get('[data-motion-progress]').style.width,'38%');
  assert.equal(g.nodes.get('[data-motion-figure]').innerHTML,art);
  h.advance(2080);
  assert.ok(Number.parseFloat(g.nodes.get('[data-motion-progress]').style.width)>38);
});

test('Holds use setup and hold language, keep the body still, and never imply a finishing repetition',()=>{
  const h=harness({three:entry({hold:true,poses:[pose(),pose()],phases:['Set up comfortably.','Hold and breathe.'],poseLabels:undefined})});
  const html=vm.runInContext('exerciseArt("three")',h.context);
  assert.match(html,/>Setup<\/button>/);assert.match(html,/>Hold<\/button>/);assert.doesNotMatch(html,/>Finish</);
  const start=h.engine.sample('three',0),end=h.engine.sample('three',1);
  assert.deepEqual(start.hip,end.hip);assert.deepEqual(start.arms,end.arms);assert.deepEqual(start.legs,end.legs);
  const g=h.guide();h.fire('click',g.play);h.advance(100);h.advance(180);
  assert.equal(g.nodes.get('[data-motion-direction]').textContent,'Hold · breathe');
});

test('Angular interpolation follows the short path across the 180-degree boundary',()=>{
  const a={...pose(),lean:170,headAngle:178,elbowAngles:[170,30],forearmAngles:[170,35],upperLegAngles:[170,20],lowerLegAngles:[170,25],shoeAngles:[170,10]};
  const b={...pose(),lean:-170,headAngle:-178,elbowAngles:[-170,60],forearmAngles:[-170,55],upperLegAngles:[-170,40],lowerLegAngles:[-170,45],shoeAngles:[-170,20]};
  const h=harness({three:entry({poses:[a,b]})}),mid=h.engine.sample('three',.5);
  close(mid.p.lean,180);close(mid.p.headAngle,180);close(mid.p.elbowAngles[0],180);close(mid.p.elbowAngles[1],45);close(mid.p.lowerLegAngles[0],180);close(mid.p.shoeAngles[0],180);
  assert.ok(mid.arms[0].end[1]<mid.shoulders[0][1],'the arm stays above its root rather than swinging through the body');
  assert.deepEqual(h.engine.sample('three',0).p.elbowAngles,a.elbowAngles);
  assert.deepEqual(h.engine.sample('three',1).p.elbowAngles,b.elbowAngles);
});

test('Two-bone solves preserve limb lengths at coincident roots, exact extension, and unreachable targets',()=>{
  for(const offset of [0,1,35,71,300]){
    const p={...pose(),hands:[[197,101+offset],[204,103+offset]],feet:[[197,167+offset],[204,169+offset]]};
    const h=harness({three:entry({poses:[p,p]})}),g=h.engine.sample('three',.5);
    for(let side=0;side<2;side++){
      close(distance(g.shoulders[side],g.arms[side].mid),36,`upper arm offset ${offset}`);
      close(distance(g.arms[side].mid,g.arms[side].end),35,`forearm offset ${offset}`);
      close(distance(g.hips[side],g.legs[side].mid),52,`thigh offset ${offset}`);
      close(distance(g.legs[side].mid,g.legs[side].end),50,`shin offset ${offset}`);
      if(offset===71)close(distance(g.arms[side].end,g.targets.hands[side]),0,'exactly reachable contact');
      if(offset===300)assert.ok(distance(g.arms[side].end,g.targets.hands[side])>200,'diagnostics expose unreachable contacts');
    }
  }
});

test('Fixed body anchors derive the torso from a stable support through every intermediate frame',()=>{
  const anchor=[300,270],a={...pose(),bodyAnchor:anchor,lean:-55},b={...pose(),bodyAnchor:anchor,lean:-75};
  const h=harness({three:entry({poses:[a,b],bodyLength:101.5})});
  for(const t of [0,.1,.25,.5,.75,.9,1]){
    const g=h.engine.sample('three',t);
    close(distance(g.hip,anchor),101.5);
    close(distance(g.hip,g.shoulder),66);
    const hipVector=g.hip.map((value:number,index:number)=>value-anchor[index]),torsoVector=g.shoulder.map((value:number,index:number)=>value-g.hip[index]);
    close(hipVector[0]*torsoVector[1]-hipVector[1]*torsoVector[0],0,'body support axis stays straight');
  }
});

test('Projected reverse-clam motion keeps its knee fixed while the ankle rises and the shin foreshortens',()=>{
  const a={...pose(),upperLegAngles:[65,65],lowerLegAngles:[110,110],topFootOpen:0},b={...a,topFootOpen:.45};
  const h=harness({three:entry({poses:[a,b],footRotationScale:.55})}),start=h.engine.sample('three',0);
  for(const t of [.25,.5,.75,1]){
    const g=h.engine.sample('three',t);
    assert.deepEqual(g.legs[1].mid,start.legs[1].mid);
    assert.ok(g.legs[1].end[1]<start.legs[1].end[1],'the top ankle lifts');
    assert.ok(distance(g.legs[1].mid,g.legs[1].end)<50,'the 2D projection shortens without stretching the actual shin');
    assert.deepEqual(g.legs[0],start.legs[0],'the lower leg remains still');
  }
});

test('Sampling supports one-pose entries, clamps progress and rejects prototype keys',()=>{
  const h=harness({three:entry({poses:[pose()],phases:['Hold comfortably.']})});
  for(const value of [-1,0,.5,1,2,NaN,Infinity,'bad']){
    const result=h.engine.sample('three',value);assert.ok(result);assert.ok(JSON.stringify(result).includes('shoulders'));
    assert.doesNotMatch(vm.runInContext(`exerciseIllustration('three',${JSON.stringify(value)})`,h.context),/NaN|Infinity/);
  }
  for(const key of ['missing','constructor','toString','__proto__'])assert.equal(h.engine.sample(key,0),null);
});

test('Pose titles and phase text are escaped before reaching guide markup',()=>{
  const h=harness({three:entry({poseLabels:['<img src=x onerror=alert(1)>','Midpoint','Finish'],phases:['<script>bad()</script>','Middle','End']})});
  const html=vm.runInContext('exerciseArt("three")',h.context);
  assert.ok(html.includes('&lt;img'));assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(!html.includes('<script>bad()'));assert.ok(!html.includes('<img src=x'));
});
