import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';

const context=createContext({document:{addEventListener(){}},window:{}});
for(const file of ['exercise-catalog-expanded.js','exercise-catalog-extra.js','exercise-catalog.js','exercise-motion.js']) {
  runInContext(readFileSync(new URL('../public/'+file,import.meta.url),'utf8'),context);
}
const keys=['knee-push-up','seated-cable-row','seated-biceps-curl','seated-knee-extension','standing-hip-extension','side-lying-leg-raise','single-leg-bridge','heel-slide','seated-march','supported-mini-squat','reverse-clamshell','straight-leg-raise'];
const sample=(key:string,t:number):any=>{
  context.key=key;context.progress=t;
  return JSON.parse(runInContext('JSON.stringify(exerciseMotionEngine.sample(key,progress))',context));
};
const distance=(a:number[],b:number[])=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const near=(a:number[],b:number[],tolerance=1e-7,message='contact drift')=>assert.ok(distance(a,b)<=tolerance,`${message}: ${distance(a,b)}`);
const frames=(key:string)=>Array.from({length:101},(_,i)=>sample(key,i/100));
const cross=(a:number[],b:number[],c:number[])=>Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]));

test('Twelve new movement variants have valid geometry and reachable supports throughout each rep',()=>{
  assert.equal(keys.length,12);
  for(const key of keys) {
    context.key=key;
    const entry=JSON.parse(runInContext('JSON.stringify(exerciseMotionCatalog[key])',context));
    assert.equal(entry.phases.length,entry.poses.length,key+' phase labels');
    assert.equal(entry.poseLabels.length,entry.poses.length,key+' still poses');
    assert.ok(entry.returnCue.length>20,key+' controlled return cue');
    for(const g of frames(key)) {
      for(const [limbs,roots,targets,lengths] of [[g.arms,g.shoulders,g.targets.hands,[36,35]],[g.legs,g.hips,g.targets.feet,[52,50]]] as any[]) {
        for(let i=0;i<2;i++) {
          assert.ok(Math.abs(distance(roots[i],limbs[i].mid)-lengths[0])<1e-6,key+' upper limb length');
          const projected=key==='reverse-clamshell'&&limbs===g.legs&&i===1;
          const lower=distance(limbs[i].mid,limbs[i].end);
          assert.ok(projected?lower<=lengths[1]+1e-6:Math.abs(lower-lengths[1])<1e-6,key+' lower limb length');
          if(targets[i])near(limbs[i].end,targets[i],1e-6,key+' unreachable support');
          for(const point of [roots[i],limbs[i].mid,limbs[i].end]) {
            assert.ok(point.every(Number.isFinite),key+' finite joints');
            assert.ok(point[0]>30&&point[0]<360&&point[1]>25&&point[1]<286,key+' within stage');
          }
        }
      }
    }
    for(const t of [0,.25,.5,.75,1]) {
      context.progress=t;
      const svg=runInContext('exerciseIllustration(key,progress)',context);
      assert.ok(svg.includes('<svg')&&!/NaN|undefined|Infinity/.test(svg),key+' finite SVG');
    }
  }
});

test('Kneeling press-up keeps hands and knees planted while shoulders, hips and knees lower together',()=>{
  const all=frames('knee-push-up'),first=all[0],last=all.at(-1);
  for(const g of all)for(let i=0;i<2;i++) {
    near(g.arms[i].end,first.arms[i].end);
    near(g.legs[i].mid,first.legs[i].mid,.21,'planted knee');
    assert.ok(cross(g.shoulders[i],g.hips[i],g.legs[i].mid)<.01,'body line to knee');
  }
  assert.ok(last.shoulder[1]>first.shoulder[1]+30,'chest lowers');
  assert.ok(last.hip[1]>first.hip[1]+15,'hips lower with chest');
});

test('Seated curl, knee extension and march keep their own distinct working joint paths',()=>{
  for(const g of frames('seated-biceps-curl')) {
    const initial=sample('seated-biceps-curl',0);
    near(g.hip,initial.hip);near(g.shoulder,initial.shoulder);
    for(let i=0;i<2;i++){near(g.arms[i].mid,initial.arms[i].mid);near(g.legs[i].end,initial.legs[i].end);}
  }
  const curlStart=sample('seated-biceps-curl',0),curlEnd=sample('seated-biceps-curl',1);
  assert.ok(curlStart.arms[1].end[1]-curlEnd.arms[1].end[1]>60,'curl flexes the elbow');
  const kneeStart=sample('seated-knee-extension',0);
  for(const g of frames('seated-knee-extension')) {
    near(g.hip,kneeStart.hip);near(g.legs[1].mid,kneeStart.legs[1].mid);near(g.legs[0].end,kneeStart.legs[0].end);
  }
  const kneeEnd=sample('seated-knee-extension',1);
  assert.ok(kneeEnd.legs[1].end[0]>kneeStart.legs[1].end[0]+45,'lower leg extends forwards');
  const marchStart=sample('seated-march',0);
  for(const g of frames('seated-march')) {
    near(g.hip,marchStart.hip);near(g.shoulder,marchStart.shoulder);near(g.legs[0].end,marchStart.legs[0].end);
    const a=[g.legs[1].mid[0]-g.hips[1][0],g.legs[1].mid[1]-g.hips[1][1]];
    const b=[g.legs[1].end[0]-g.legs[1].mid[0],g.legs[1].end[1]-g.legs[1].mid[1]];
    assert.ok(Math.abs(a[0]*b[0]+a[1]*b[1])<1e-6,'march keeps the knee bent');
  }
  assert.ok(sample('seated-march',1).legs[1].mid[1]<marchStart.legs[1].mid[1]-20,'march lifts thigh');
});

test('Seated row draws the connected handle to the abdomen without rocking or moving feet',()=>{
  const start=sample('seated-cable-row',0),end=sample('seated-cable-row',1);
  for(const g of frames('seated-cable-row')) {
    near(g.hip,start.hip);near(g.shoulder,start.shoulder);
    for(let i=0;i<2;i++)near(g.legs[i].end,start.legs[i].end);
  }
  assert.ok(start.arms[1].end[0]-end.arms[1].end[0]>30,'handle pulls towards body');
  assert.ok(end.arms[1].end[1]>end.shoulder[1]+25&&end.arms[1].end[1]<end.hip[1],'handle at abdomen');
  context.key='seated-cable-row';context.progress=.37;
  assert.ok(runInContext('exerciseIllustration(key,progress)',context).includes('M330 185L'),'cable is visible');
});

test('Supported standing variants keep contacts fixed and use a modest hip movement',()=>{
  const start=sample('standing-hip-extension',0);
  for(const g of frames('standing-hip-extension')) {
    near(g.hip,start.hip);near(g.shoulder,start.shoulder);near(g.legs[0].end,start.legs[0].end);
    for(let i=0;i<2;i++)near(g.arms[i].end,start.arms[i].end);
    assert.ok(Math.abs(distance(g.hips[1],g.legs[1].end)-102)<1e-6,'working knee stays long');
  }
  const end=sample('standing-hip-extension',1);
  assert.ok(end.legs[1].end[0]<start.legs[1].end[0]-25,'leg moves behind');
  assert.ok(start.legs[1].end[1]-end.legs[1].end[1]<8,'small lift, no exaggerated arch');
  const squatStart=sample('supported-mini-squat',0);
  for(const g of frames('supported-mini-squat'))for(let i=0;i<2;i++) {
    near(g.arms[i].end,squatStart.arms[i].end);near(g.legs[i].end,squatStart.legs[i].end);
  }
  const squatEnd=sample('supported-mini-squat',1);
  assert.ok(squatEnd.hip[1]-squatStart.hip[1]>15&&squatEnd.hip[1]-squatStart.hip[1]<25,'mini-squat depth');
});

test('Side-lying raise keeps a straight top leg and stable pelvis; reverse clam rotates the foot with the knee fixed',()=>{
  const start=sample('side-lying-leg-raise',0);
  assert.ok(start.legs[0].end[1]>=269,'lower foot rests close to the mat');
  for(const g of frames('side-lying-leg-raise')) {
    near(g.hip,start.hip);near(g.shoulder,start.shoulder);near(g.legs[0].mid,start.legs[0].mid);near(g.legs[0].end,start.legs[0].end);
    assert.ok(Math.abs(distance(g.hips[1],g.legs[1].end)-102)<1e-6,'top leg stays straight');
  }
  const end=sample('side-lying-leg-raise',1);
  assert.ok(start.legs[1].end[1]-end.legs[1].end[1]>45,'leg lift visible');
  assert.ok(start.legs[1].end[1]-end.legs[1].end[1]<102*Math.sin(Math.PI/4),'raise below forty-five degrees');
  const clamStart=sample('reverse-clamshell',0);
  for(const g of frames('reverse-clamshell')) {
    near(g.hip,clamStart.hip);near(g.shoulder,clamStart.shoulder);
    for(let i=0;i<2;i++)near(g.legs[i].mid,clamStart.legs[i].mid);
    near(g.legs[0].end,clamStart.legs[0].end);
    assert.equal(g.p.lowerLegAngles[1],clamStart.p.lowerLegAngles[1],'no knee-extension angle change');
  }
  const clamEnd=sample('reverse-clamshell',1);
  assert.ok(clamEnd.legs[1].end[1]<clamStart.legs[1].end[1]-10,'top foot rotates up');
  assert.ok(distance(clamEnd.legs[1].mid,clamEnd.legs[1].end)<45,'shin is foreshortened by hip rotation');
});

test('Single-leg bridge holds the free knee, plants the other foot, and finishes in a shoulder–hip–knee line',()=>{
  const start=sample('single-leg-bridge',0);
  for(const g of frames('single-leg-bridge')) {
    near(g.shoulder,start.shoulder);near(g.legs[0].end,start.legs[0].end);
    assert.ok(g.legs[1].end[1]<g.legs[0].end[1]-10,'held leg stays off the floor');
    for(let i=0;i<2;i++)assert.ok(distance(g.arms[i].end,g.legs[1].mid)<7,'hands hold free knee');
  }
  const end=sample('single-leg-bridge',1);
  assert.ok(end.hip[1]<start.hip[1]-15,'pelvis lifts');
  assert.ok(cross(end.shoulders[0],end.hips[0],end.legs[0].mid)<25,'finish aligned without arching');
});

test('Heel slide remains on the mat and straight-leg raise lifts a straight leg from its resting position',()=>{
  const slideStart=sample('heel-slide',0);
  for(const g of frames('heel-slide')) {
    near(g.hip,slideStart.hip);near(g.shoulder,slideStart.shoulder);near(g.legs[0].end,slideStart.legs[0].end);
    assert.equal(g.legs[1].end[1],273,'working heel stays on mat');
  }
  const slideEnd=sample('heel-slide',1);
  assert.ok(distance(slideEnd.hips[1],slideEnd.legs[1].end)>101,'slide finishes nearly straight');
  const raiseStart=sample('straight-leg-raise',0);
  assert.ok(Math.abs(raiseStart.legs[1].end[1]-273)<.1,'straight leg starts resting');
  for(const g of frames('straight-leg-raise')) {
    near(g.hip,raiseStart.hip);near(g.shoulder,raiseStart.shoulder);near(g.legs[0].end,raiseStart.legs[0].end);
    for(let i=0;i<2;i++){near(g.arms[i].mid,raiseStart.arms[i].mid);near(g.arms[i].end,raiseStart.arms[i].end);}
    assert.ok(Math.abs(distance(g.hips[1],g.legs[1].end)-102)<1e-6,'working leg remains straight');
  }
  const raiseEnd=sample('straight-leg-raise',1),lift=raiseStart.legs[1].end[1]-raiseEnd.legs[1].end[1];
  assert.ok(lift>25&&lift<35,'modest straight-leg lift');
});
