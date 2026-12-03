import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {installPresetRecipes} from '../src/preset-recipes.ts';
import {openDb} from '../src/db.ts';
import {createApp} from '../src/server.ts';
import {passwordHash} from '../src/auth.ts';
import {mealPresets,mealPreset,copyMealPreset} from '../src/meal-presets.ts';
import {mealDayNutrition,nutrients,calculateRecipe} from '../src/nutrition.ts';
import {planContent,planSnapshot} from '../src/plan-library.ts';
import {trainingProgrammes} from '../src/training-programmes.ts';
import {copyTrainingTemplate} from '../src/training.ts';
function fixture(){const dir=mkdtempSync('/tmp/ff-meal-presets-'),db=openDb(dir);db.prepare("INSERT INTO users(id,email,name,password,role,verified) VALUES('alex','alex@presets.test','Alex','fixture','admin',1)").run();return {db,close(){db.close();rmSync(dir,{recursive:true,force:true});}};}

test('Three complete menu weeks use compatible food styles and independent ingredient arithmetic',()=>{
 const f=fixture();try{const data=mealPresets(f.db);assert.equal(data.presets.length,3);
 for(const p of data.presets){assert.ok(p.available);assert.equal(p.meals.length,28);assert.equal(p.nutrition_days.length,7);assert.equal(p.changed_recipes.length,0);
  for(const m of p.meals){assert.ok(m.recipe?.nutrition);assert.equal(m.recipe.guidance.ingredient_coverage,'catalogue-ingredients-covered');assert.ok(m.quantity>0);const tags=m.recipe.tags;
   if(p.id==='plant-week')assert.ok(tags.includes('plant-based'),m.recipe.title);
   if(p.id==='vegetarian-week')assert.ok(tags.includes('vegetarian')||tags.includes('plant-based'),m.recipe.title);
   assert.deepEqual(calculateRecipe(m.recipe.ingredient_items,m.recipe.yield_servings).nutrition,m.recipe.nutrition);
  }
  for(const d of p.nutrition_days){assert.ok(d.complete);const meals=p.meals.filter(m=>m.day===d.day);assert.equal(meals.length,4);
   for(const n of nutrients){const values=meals.map(m=>m.recipe.nutrition.unrounded[n]);const expected=values.some(v=>v===null)?null:Math.round(values.reduce((total,v,i)=>total+v*meals[i].quantity,0)*10)/10;assert.equal(d.nutrition[n],expected);}
  }
 }
 }finally{f.close();}
});

test('Copy is idempotent, stale previews conflict, unavailable recipes stay private, and installed recipes preserve edits',()=>{
 const f=fixture();try{const p=mealPreset(f.db,'plant-week'),b={idempotency_key:'one-copy',revision:p.revision};const copy=copyMealPreset(f.db,p.id,'alex',b);assert.equal(copyMealPreset(f.db,p.id,'alex',b).id,copy.id);assert.equal(f.db.prepare('SELECT count(*) n FROM assignments').get()?.n,0);
 const template=f.db.prepare('SELECT * FROM templates WHERE id=?').get(copy.id) as any;
 const content=JSON.parse(template.content);assert.equal(content.meals.length,28);assert.equal(content.meals[1].quantity,1.5);
 const published=planSnapshot(f.db,template,'Tailored together');const original=JSON.stringify(published);
 f.db.prepare("UPDATE recipes SET title='New owner recipe',version=version+1 WHERE id=?").run(p.meals[0].recipe_id);
 assert.throws(()=>copyMealPreset(f.db,p.id,'alex',{...b,idempotency_key:'stale'}),/Recipes changed/);
 installPresetRecipes(f.db);assert.ok(mealPreset(f.db,p.id).changed_recipes.includes('New owner recipe'),'Reinstall must preserve owner edits');
 assert.equal(JSON.stringify(published),original,'Published snapshots must stay fixed after library edits');
 assert.equal(copyMealPreset(f.db,p.id,'alex',b).id,copy.id,'Lost-response retry returns its original result');
 assert.throws(()=>copyMealPreset(f.db,'vegetarian-week','alex',b),/another preset/);
 f.db.prepare('UPDATE recipes SET client_id=? WHERE id=?').run('alex',p.meals[0].recipe_id);
 const hidden=mealPreset(f.db,p.id);assert.equal(hidden.available,false);assert.equal(hidden.meals[0].recipe,null);
 assert.throws(()=>copyMealPreset(f.db,p.id,'alex',{idempotency_key:'private',revision:hidden.revision}),/unavailable/);
 f.db.prepare('UPDATE recipes SET client_id=NULL,archived=1 WHERE id=?').run(p.meals[0].recipe_id);
 assert.equal(mealPreset(f.db,p.id).available,false);
 }finally{f.close();}
});

test('Portion validation never infers quantities from legacy notes and incomplete nutrients stay unknown',()=>{
 const f=fixture();try{const base={schedule:'Flexible',guidance:'Review portions',meals:[{day:'Monday',slot:'Lunch',recipe_id:'preset-kitchen-1',servings:'Half a bowl'}]};
 assert.equal(planContent(f.db,'meal',base).meals[0].quantity,null);
 for(const bad of [0,-1,Infinity,'1.5',21])assert.throws(()=>planContent(f.db,'meal',{...base,meals:[{...base.meals[0],quantity:bad}]}),/Recipe servings/);
 const c=planContent(f.db,'meal',{...base,meals:[{...base.meals[0],quantity:1.5}]});assert.equal(c.meals[0].quantity,1.5);
 assert.equal(planSnapshot(f.db,{content:JSON.stringify(base)},'').nutrition_days[0].complete,false);
 const result=mealDayNutrition([{day:'M',quantity:1.5,recipe:{nutrition:{kcal:100,protein_g:3,carbs_g:10,fat_g:5,fibre_g:null}}}]);assert.equal(result[0].nutrition.kcal,150);assert.equal(result[0].nutrition.fibre_g,null);
 }finally{f.close();}
});

test('Strength copies include every prescribed day with reviewed stage guidance and valid movement references',()=>{
 const f=fixture();try{for(const p of trainingProgrammes.filter(p=>p.kind==='strength')){const t=copyTrainingTemplate(f.db,p.id,'alex',p.id);const row=f.db.prepare('SELECT * FROM templates WHERE id=?').get(t.id) as any,c=JSON.parse(row.content);assert.equal(c.workouts.length,p.sessions_per_week);assert.match(c.guidance,/1–2 · Learn/);assert.match(c.guidance,/2–3/);assert.equal(p.sessions.length,p.sessions_per_week*6);const snap=planSnapshot(f.db,row,'');assert.equal(snap.workouts.length,p.sessions_per_week);for(const w of snap.workouts)for(const e of w.exercises)assert.ok(e.exercise.guidance.setup);}
 const short=trainingProgrammes.find(p=>p.id==='strength-short-6');assert.ok(short.sessions.every(s=>s.exercises.length===4));
 }finally{f.close();}
});

test('Meal preset API enforces admin roles and CSRF; nutrition guidance is available to signed-in clients',async()=>{
 const dir=mkdtempSync('/tmp/ff-preset-api-'),origin='http://127.0.0.1:8148',app=createApp({dataDir:dir,origin,requireVerification:false}),password='Fictional preset test password',sessions:any={};
 for(const [id,role] of [['alex','admin'],['sam','client']])app.db.prepare('INSERT INTO users(id,email,name,password,role,verified) VALUES(?,?,?,?,?,1)').run(id,id+'@presets.test',id,passwordHash(password),role);
 await new Promise<void>(r=>app.server.listen(8148,'127.0.0.1',r));
 async function call(who:string,path:string,method='GET',body?:any,csrf=true){const headers={Origin:origin,'Content-Type':'application/json',...sessions[who]};if(!csrf)delete headers['X-CSRF-Token'];const response=await fetch(origin+'/api'+path,{method,headers,...(body?{body:JSON.stringify(body)}:{})});return {status:response.status,data:await response.json(),response};}
 try{assert.equal((await call('','/admin/meal-presets')).status,401);assert.equal((await call('','/nutrition/guidance')).status,401);
 for(const who of ['alex','sam']){const r=await call('','/auth/login','POST',{email:who+'@presets.test',password});assert.equal(r.status,200);sessions[who]={Cookie:r.response.headers.get('set-cookie')!.split(';')[0],'X-CSRF-Token':r.data.csrf};}
 assert.equal((await call('sam','/admin/meal-presets')).status,403);assert.equal((await call('sam','/nutrition/guidance')).data.topics.length,6);
 const p=(await call('alex','/admin/meal-presets')).data.presets[0],path='/admin/meal-presets/'+p.id+'/template',b={revision:p.revision,idempotency_key:'api-copy'};
 assert.equal((await call('sam',path,'POST',b)).status,403);assert.equal((await call('alex',path,'POST',b,false)).status,403);const saved=await call('alex',path,'POST',b);assert.equal(saved.status,201);assert.equal((await call('alex',path,'POST',b)).data.id,saved.data.id);
 assert.equal((await fetch(origin+'/preset-plans.js')).status,200);
 }finally{await new Promise<void>(r=>app.server.close(()=>r()));app.db.close();rmSync(dir,{recursive:true,force:true});}
});
