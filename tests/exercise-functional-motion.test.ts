import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync,readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import vm from 'node:vm';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {openDb} from '../src/db.ts';
import {functionalStarterExercises,exerciseAnimationKeys} from '../src/exercise-catalog.ts';
import {exerciseGuidance} from '../src/exercise-guidance.ts';
const context=vm.createContext({});
for(const file of ['exercise-catalog-extra.js','exercise-catalog-expanded.js','exercise-catalog-functional.js','exercise-catalog.js','exercise-motion.js'])vm.runInContext(readFileSync(new URL('../public/'+file,import.meta.url),'utf8'),context);
const engine=vm.runInContext('exerciseMotionEngine',context),catalog=vm.runInContext('exerciseMotionCatalog',context);
const distance=(a:number[],b:number[])=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const near=(a:number[],b:number[],tolerance=1e-6)=>assert.ok(distance(a,b)<tolerance,`${a} vs ${b}`);
const frames=(key:string)=>Array.from({length:101},(_,i)=>engine.sample(key,i/100));

test('All 60 built-in exercises have matching artwork and every new variant has a specific technique source',()=>{
 assert.deepEqual(new Set(Object.keys(catalog)),new Set(exerciseAnimationKeys));
 for(const [id,,category,equipment,instructions,key] of functionalStarterExercises){
  assert.equal(id,'starter-'+key);assert.ok(category&&equipment&&instructions.length>50);
  assert.equal(exerciseGuidance[key].checked_on,'2026-12-04');
  assert.ok(exerciseGuidance[key].sources.some(s=>/nhs.uk|acefitness.org|bhf.org.uk/.test(s.url)));
  assert.equal(catalog[key].poses.length,catalog[key].phases.length);
  assert.equal(catalog[key].poses.length,catalog[key].poseLabels.length);
  for(const g of frames(key))for(let side=0;side<2;side++){
   for(const [limbs,roots,targets,lengths] of [[g.arms,g.shoulders,g.targets.hands,[36,35]],[g.legs,g.hips,g.targets.feet,[52,50]]] as any[]){
    const projected=key==='band-pull-apart'&&limbs===g.arms;
    if(!projected){assert.ok(Math.abs(distance(roots[side],limbs[side].mid)-lengths[0])<1e-6);assert.ok(Math.abs(distance(limbs[side].mid,limbs[side].end)-lengths[1])<1e-6);}
    if(targets[side])near(limbs[side].end,targets[side]);
    for(const point of [roots[side],limbs[side].mid,limbs[side].end])assert.ok(point.every(Number.isFinite)&&point[0]>30&&point[0]<350&&point[1]>20&&point[1]<286,key+' fits stage');
   }
  }
  for(const t of [0,.25,.5,.75,1])assert.doesNotMatch(engine.illustration(key,t),/NaN|Infinity|undefined/);
 }
});

test('Cable pressdown moves at fixed elbows and the pull-apart opens in the horizontal plane',()=>{
 const start=engine.sample('cable-triceps-pressdown',0),end=engine.sample('cable-triceps-pressdown',1);
 for(const g of frames('cable-triceps-pressdown'))for(let i=0;i<2;i++){near(g.arms[i].mid,start.arms[i].mid);near(g.shoulders[i],start.shoulders[i]);near(g.legs[i].end,start.legs[i].end);}
 assert.ok(end.arms[1].end[1]-start.arms[1].end[1]>40);
 const closed=engine.sample('band-pull-apart',0),opened=engine.sample('band-pull-apart',1);
 assert.ok(distance(opened.arms[0].end,opened.arms[1].end)>distance(closed.arms[0].end,closed.arms[1].end)+100);
 for(const g of frames('band-pull-apart'))for(let i=0;i<2;i++){
  assert.equal(g.arms[i].end[1],closed.arms[i].end[1]);near(g.hip,closed.hip);near(g.legs[i].end,closed.legs[i].end);
 }
});

test('Toe lifts pivot about the grounded heel; ankle mobility holds its raised leg still',()=>{
 const key='seated-toe-raise',initial=engine.sample(key,0);
 for(const g of frames(key))for(let i=0;i<2;i++){
  const angle=g.p.shoeAngles[i]*Math.PI/180;
  const heel=[g.legs[i].end[0]-7*Math.cos(angle)-8*Math.sin(angle),g.legs[i].end[1]-7*Math.sin(angle)+8*Math.cos(angle)];
  near(heel,[initial.legs[i].end[0]-7,initial.legs[i].end[1]+8]);
  near(g.hip,initial.hip);
 }
 const seated=engine.sample('seated-ankle-mobility',0);
 for(const g of frames('seated-ankle-mobility'))for(let i=0;i<2;i++){near(g.legs[i].mid,seated.legs[i].mid);near(g.legs[i].end,seated.legs[i].end);}
 assert.ok(engine.sample('seated-ankle-mobility',1).p.shoeAngles[1]<-60);
});

test('Side steps clear the floor and retain the planted foot until the weight transfer',()=>{
 const key='sideways-step',positions=catalog[key].poses.map((_:unknown,i:number)=>engine.sample(key,i/8));
 for(let i=0;i<9;i++){
  if(i%2===0)assert.ok(positions[i].legs.every((l:any)=>l.end[1]===273));
  else assert.equal(positions[i].legs.filter((l:any)=>l.end[1]<270).length,1);
 }
 near(positions[0].hip,positions[8].hip);
 for(const [from,to,support] of [[0,2,0],[2,4,1],[4,6,1],[6,8,0]])for(let t=from/8;t<=to/8;t+=.01)near(engine.sample(key,t).legs[support].end,positions[from].legs[support].end);
});

test('Balance and stretches are genuine holds with stable support and no body pulses',()=>{
 for(const key of ['supported-single-leg-balance','wall-calf-stretch','kneeling-hip-flexor-stretch']){
  const first=engine.sample(key,0);assert.equal(catalog[key].hold,true);
  for(const g of frames(key)){assert.deepEqual(g.arms,first.arms);assert.deepEqual(g.legs,first.legs);near(g.hip,first.hip);}
  assert.match(exerciseGuidance[key].counting,/hold duration/);
 }
 const balance=engine.sample('supported-single-leg-balance',0);
 assert.ok(balance.legs[1].end[1]<balance.legs[0].end[1]-8);
 assert.ok(balance.legs[1].end[0]+28<299,'raised foot stays clear of the wall');
 const calf=engine.sample('wall-calf-stretch',0);
 assert.ok(distance(calf.hips[0],calf.legs[0].end)>101,'rear knee is nearly straight');
});

test('The v22 to v23 upgrade preserves the current catalogue, owner edits and deleted examples',()=>{
 const dir=mkdtempSync(join(tmpdir(),'ff-functional-upgrade-'));
 let db:DatabaseSync|undefined;
 try{
  const previous=new DatabaseSync(join(dir,'form-fire.sqlite'));
  previous.exec('PRAGMA foreign_keys=ON; CREATE TABLE migrations(version INTEGER PRIMARY KEY)');
  for(const file of readdirSync(new URL('../migrations/',import.meta.url)).filter(f=>/^\d+_.*\.sql$/.test(f)&&Number(f.split('_')[0])<=22).sort()){
   previous.exec(readFileSync(new URL('../migrations/'+file,import.meta.url),'utf8'));previous.prepare('INSERT INTO migrations VALUES(?)').run(Number(file.split('_')[0]));
  }
  for(const pack of ['plan-library-v1','exercise-motions-v2','exercise-expansion-v3','exercise-motion-expansion-v4'])previous.prepare('INSERT INTO content_packs(id) VALUES(?)').run(pack);
  previous.prepare('INSERT INTO exercises(id,title,category,instructions,animation,version,is_demo,archived,video_url) VALUES(?,?,?,?,?,9,0,1,?)').run('starter-band-pull-apart','Owner custom exercise','Owner category','Owner instructions','row','https://example.org/demo.mp4');
  const before=previous.prepare('SELECT * FROM exercises').get();previous.close();
  db=openDb(dir);assert.deepEqual(db.prepare('SELECT * FROM exercises WHERE id=?').get('starter-band-pull-apart'),before);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM exercises').get()?.n,8,'previously removed examples stay removed');
  assert.ok(db.prepare('SELECT id FROM content_packs WHERE id=?').get('exercise-functional-v5'));
  db.prepare('DELETE FROM exercises WHERE id=?').run('starter-seated-toe-raise');
  const after=db.prepare('SELECT * FROM exercises ORDER BY id').all();db.close();db=openDb(dir);
  assert.deepEqual(db.prepare('SELECT * FROM exercises ORDER BY id').all(),after);
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
 }finally{db?.close();rmSync(dir,{recursive:true,force:true});}
});
