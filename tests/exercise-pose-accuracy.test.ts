import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';

type Point = [number,number];
const context=createContext({});
// Deliberately validate the stable, existing 40 records independently of additions.
for(const file of ['exercise-catalog-extra.js','exercise-catalog.js','exercise-motion.js']) {
  runInContext(readFileSync(new URL('../public/'+file,import.meta.url),'utf8'),context);
}
const catalog=runInContext('exerciseMotionCatalog',context);
function sample(key:string,t:number):any {
  return runInContext(`exerciseMotionEngine.sample(${JSON.stringify(key)},${t})`,context);
}
const distance=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function close(a:Point,b:Point,message:string,tolerance=.00001) {
  assert.ok(distance(a,b)<=tolerance,`${message}: ${JSON.stringify(a)} vs ${JSON.stringify(b)}`);
}
function lineDistance(point:Point,a:Point,b:Point) {
  return Math.abs((b[0]-a[0])*(a[1]-point[1])-(a[0]-point[0])*(b[1]-a[1]))/distance(a,b);
}
const frames=Array.from({length:101},(_,index)=>index/100);

test('Existing guides preserve limb lengths and reach every declared support target throughout the motion',()=>{
  assert.equal(Object.keys(catalog).length,40);
  for(const [key,entry] of Object.entries<any>(catalog)) {
    assert.equal(entry.phases.length,entry.poses.length,`${key} needs a cue for every navigable pose`);
    for(const t of frames) {
      const g=sample(key,t),label=`${key} at ${t}`;
      for(let side=0;side<2;side++) {
        assert.ok(Math.abs(distance(g.shoulders[side],g.arms[side].mid)-36)<.00001,label+' upper arm');
        assert.ok(Math.abs(distance(g.arms[side].mid,g.arms[side].end)-35)<.00001,label+' forearm');
        // The clamshell explicitly projects a knee rotating out of the drawing plane.
        if(key!=='clamshell'||side===0) {
          const lengths=entry.legLengths||[52,50];
          assert.ok(Math.abs(distance(g.hips[side],g.legs[side].mid)-lengths[0])<.00001,label+' thigh');
          assert.ok(Math.abs(distance(g.legs[side].mid,g.legs[side].end)-lengths[1])<.00001,label+' shin');
        }
        if(g.targets.hands[side])close(g.arms[side].end,g.targets.hands[side],label+' hand contact');
        if(g.targets.feet[side])close(g.legs[side].end,g.targets.feet[side],label+' foot contact');
        for(const p of [g.shoulders[side],g.hips[side],g.arms[side].mid,g.arms[side].end,g.legs[side].mid,g.legs[side].end]) {
          assert.ok(p.every(Number.isFinite),label+' finite coordinates');
        }
      }
    }
  }
});

test('Wall, incline and floor press-ups retain fixed hands and feet with a straight body axis',()=>{
  for(const key of ['wall-push','incline-push-up','push-up']) {
    const start=sample(key,0);
    for(const t of frames) {
      const g=sample(key,t);
      for(let side=0;side<2;side++) {
        close(g.arms[side].end,start.arms[side].end,`${key} hand ${side} at ${t}`);
        close(g.legs[side].end,start.legs[side].end,`${key} foot ${side} at ${t}`);
        assert.ok(lineDistance(g.hips[side],g.shoulders[side],g.legs[side].end)<.00001,`${key} torso and leg axis ${t}`);
        assert.ok(lineDistance(g.legs[side].mid,g.hips[side],g.legs[side].end)<5.1,`${key} retains only a soft knee bend ${t}`);
      }
    }
    assert.ok(distance(sample(key,1).shoulder,start.shoulder)>25,key+' must visibly lower');
  }
});

test('Bridge keeps shoulders and feet down and finishes in shoulder–hip–knee alignment',()=>{
  const start=sample('glute-bridge',0),finish=sample('glute-bridge',1);
  for(const t of frames) {
    const g=sample('glute-bridge',t);
    close(g.shoulder,start.shoulder,'bridge shoulder anchor');
    for(let side=0;side<2;side++) {
      close(g.legs[side].end,start.legs[side].end,'bridge planted foot');
      close(g.arms[side].end,start.arms[side].end,'bridge resting arm');
      assert.ok(g.arms[side].mid[1]>=269&&g.arms[side].end[1]>=269,'bridge elbows and forearms rest near the mat');
      assert.ok(g.hip[1]<=start.hip[1]+.00001&&g.hip[1]>=finish.hip[1]-.00001,'bridge avoids lifting beyond its aligned finish');
    }
  }
  for(let side=0;side<2;side++)assert.ok(lineDistance(finish.hips[side],finish.shoulders[side],finish.legs[side].mid)<.00001,'bridge end alignment');
  assert.ok(start.hip[1]-finish.hip[1]>15,'bridge has a visible controlled hip lift');
});

test('Dead bug and bird dog alternate contralateral limbs and return to the same stable setup',()=>{
  for(const key of ['dead-bug','bird-dog']) {
    assert.equal(catalog[key].cycle,true,key+' repeats forwards without duplicating one side at the boundary');
    const setup=sample(key,0);
    for(const t of [0,.5,1]) {
      const g=sample(key,t);
      for(let side=0;side<2;side++) {
        close(g.arms[side].end,setup.arms[side].end,key+' arm reset');
        close(g.legs[side].end,setup.legs[side].end,key+' leg reset');
      }
    }
    for(const t of frames) {
      const g=sample(key,t),first=t<=.5;
      close(g.hip,setup.hip,key+' stable pelvis');close(g.shoulder,setup.shoulder,key+' stable shoulders');
      // The moving arm and moving leg have opposite indices in both reaches.
      const movingArm=key==='bird-dog'?(first?0:1):(first?1:0),movingLeg=1-movingArm;
      close(g.arms[1-movingArm].end,setup.arms[1-movingArm].end,key+' stationary opposite hand');
      close(g.legs[1-movingLeg].mid,setup.legs[1-movingLeg].mid,key+' stationary support knee');
      close(g.legs[1-movingLeg].end,setup.legs[1-movingLeg].end,key+' stationary support foot');
    }
    for(const [t,arm,leg] of key==='bird-dog'?[[.25,0,1],[.75,1,0]]:[[.25,1,0],[.75,0,1]]) {
      const g=sample(key,t);
      assert.ok(distance(g.arms[arm].end,setup.arms[arm].end)>60,key+' arm reaches');
      assert.ok(distance(g.legs[leg].end,setup.legs[leg].end)>40,key+' opposite leg reaches');
      if(key==='bird-dog') {
        assert.ok(Math.abs(g.arms[arm].end[1]-g.shoulders[arm][1])<.00001,'bird dog arm reaches level');
        assert.ok(Math.abs(g.legs[leg].end[1]-g.hips[leg][1])<.00001,'bird dog leg reaches level');
      }
    }
  }
});

test('Mountain climber alternates legs without sliding its supporting hands or foot through the floor',()=>{
  const start=sample('mountain-climber',0);
  assert.equal(catalog['mountain-climber'].cycle,true);
  for(const t of frames) {
    const g=sample('mountain-climber',t),support=t<=.5?0:1;
    close(g.legs[support].end,start.legs[support].end,'mountain climber support foot');
    for(let side=0;side<2;side++) {
      close(g.arms[side].end,start.arms[side].end,'mountain climber hand');
      assert.ok(g.legs[side].end[1]<=273.00001,'swinging foot clears the floor');
      assert.ok(g.legs[side].mid[1]<=277,'knee and its painted outline stay above the mat');
      assert.ok(distance(g.shoulders[side],start.shoulders[side])<10,'shoulders remain over the planted hands during the small pelvis lift');
    }
  }
  for(let side=0;side<2;side++)close(sample('mountain-climber',1).legs[side].end,start.legs[side].end,'closed alternating sequence');
});

test('Step-up clears the step edge, loads the leading foot, and brings the trailing foot onto the platform',()=>{
  const leadPlanted=sample('step-up',.4),finish=sample('step-up',1),start=sample('step-up',0);
  for(const t of frames) {
    const g=sample('step-up',t);
    if(t<=.4)close(g.legs[1].end,start.legs[1].end,'step-up trailing foot stays down until leading foot is placed');
    if(t>=.4)close(g.legs[0].end,leadPlanted.legs[0].end,'step-up loaded leading foot stays planted');
    for(const leg of g.legs) {
      const [x,y]=leg.end;
      // Shoe toe is +27, heel -8, sole +8; the platform occupies x244..327, top y242.
      if(x+27>=244&&x-8<=327)assert.ok(y+8<=243.00001,'whole shoe clears the platform edge');
      assert.ok(y<=275.00001,'feet do not sink below ground');
    }
  }
  assert.ok(sample('step-up',.2).legs[0].end[1]<235,'leading foot lifts above the platform before moving over it');
  close(finish.legs[0].end,[259,235],'leading foot at finish');close(finish.legs[1].end,[274,235],'trailing foot joins step');
  assert.ok(finish.hip[1]<start.hip[1]-35,'body rises onto the step');
});

test('Lunge places the rear foot before lowering; split-squat keeps its stance throughout',()=>{
  const lunge=sample('reverse-lunge',0),rearPlaced=sample('reverse-lunge',2/3);
  for(const t of frames) {
    const g=sample('reverse-lunge',t);
    close(g.legs[1].end,lunge.legs[1].end,'lunge front foot');
    if(t>=2/3)close(g.legs[0].end,rearPlaced.legs[0].end,'rear foot stops travelling before the lowering phase');
  }
  assert.ok(sample('reverse-lunge',1/3).legs[0].end[1]<rearPlaced.legs[0].end[1]-10,'rear foot visibly clears the floor');
  assert.ok(sample('reverse-lunge',1).hip[1]>rearPlaced.hip[1]+20,'lunge lowers after foot placement');
  const stance=sample('split-squat',0);
  for(const t of frames)for(let side=0;side<2;side++)close(sample('split-squat',t).legs[side].end,stance.legs[side].end,'split-squat fixed stance');
});
