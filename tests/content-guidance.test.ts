import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createContext,runInContext} from 'node:vm';
import {openDb} from '../src/db.ts';
import {decorateRecipe,saveDiary,diary,foods} from '../src/nutrition.ts';
import {recipeGuidance,reviewedIngredientIds} from '../src/content-guidance.ts';
import {exerciseGuidance} from '../src/exercise-guidance.ts';
import {exerciseAnimationKeys} from '../src/exercise-catalog.ts';
import {recipeAdaptation} from '../src/recipe-adaptations.ts';
import {trainingProgrammes} from '../src/training-programmes.ts';
import {planMeal} from '../src/rhythm.ts';
import {planSnapshot} from '../src/plan-library.ts';

function fixture(){const dir=mkdtempSync(join(tmpdir(),'ff-content-')),db=openDb(dir);return {db,close(){db.close();rmSync(dir,{recursive:true,force:true});}};}

test('Every calculated recipe and supported substitution has exact-ID preparation and allergen checks',()=>{
 const f=fixture();try{
  const used=new Set<string>();let originals=0,variants=0;
  for(const row of f.db.prepare('SELECT * FROM recipes WHERE nutrition IS NOT NULL').all()){
   const original=decorateRecipe(row);originals++;
   const samples=[original];
   for(const style of ['vegan','vegetarian'])for(const protein of ['tofu','chickpea','lentil']){
    const a=recipeAdaptation(original,style,protein);assert.ok(a.available);samples.push(a.recipe);variants++;
    if(style==='vegan')for(const allergen of ['Milk','Egg','Fish'])assert.ok(!a.recipe.guidance.known_allergens.includes(allergen),original.title);
   }
   for(const recipe of samples){
    assert.equal(recipe.guidance.ingredient_coverage,'catalogue-ingredients-covered',recipe.title);
    assert.equal(recipe.guidance.ingredients.length,recipe.ingredient_items.length);
    assert.match(recipe.guidance.portion_note,/whole recipe/);
    for(const ingredient of recipe.guidance.ingredients){
     used.add(ingredient.food_id);assert.ok(ingredient.reviewed);
     assert.equal(ingredient.name,foods.find(x=>x.id===ingredient.food_id)?.name);
     assert.ok(ingredient.preparation.length>40);
    }
   }
  }
  assert.equal(originals,138);assert.equal(variants,828);
  assert.deepEqual([...used].sort(),reviewedIngredientIds.sort());
 }finally{f.close();}
});

test('Unknown and free-text ingredients never receive allergen clearance; prepared weights and time limits are explicit',()=>{
 const known=recipeGuidance({ingredient_items:[{food_id:'cofid-11-788',grams:50},{food_id:'cofid-12-313',grams:150}],preparation:'Cover and refrigerate overnight.'});
 assert.deepEqual(known.known_allergens,['Milk','Oats (gluten)']);assert.match(known.time_note,/excludes overnight/);
 const unknown=recipeGuidance({ingredient_items:[{food_id:'not-reviewed',name:'Unknown sauce',grams:20}]});
 assert.equal(unknown.ingredient_coverage,'needs-ingredient-review');assert.deepEqual(unknown.unreviewed_ingredients,['Unknown sauce']);assert.match(unknown.allergen_note,/not an allergy clearance/);
 assert.equal(recipeGuidance({ingredients:'Handful of beans'}).ingredient_coverage,'needs-ingredient-review');
 const rice=recipeGuidance({ingredient_items:[{food_id:'cofid-11-858',grams:160}]});assert.match(rice.storage,/within 24 hours/);assert.match(rice.ingredients[0].preparation,/after cooking/);
 const curry=recipeGuidance({ingredient_items:[{food_id:'cofid-13-876',grams:6}]});assert.match(curry.ingredients[0].label_check,/mustard/);assert.ok(curry.ingredients[0].missing_nutrients.includes('fibre_g'));
});

test('New diaries, planned meals and assigned plans freeze content guidance with their original ingredients',()=>{
 const f=fixture();try{
  f.db.prepare("INSERT INTO users(id,email,name,password,role,verified) VALUES('content-client','content@example.test','Content example','not-a-login','client',1)").run();
  const day='2026-11-19',rid='kitchen-v2-11';
  saveDiary(f.db,'content-client',{kind:'recipe',source_id:rid,quantity:1,day,slot:'breakfast',idempotency_key:'content-diary'});
  planMeal(f.db,'content-client',{recipe_id:rid,quantity:2,day,slot:'breakfast',idempotency_key:'content-plan'});
  const before=diary(f.db,'content-client',day).entries[0].snapshot;
  assert.ok(before.guidance.known_allergens.includes('Milk'));
  const planned=f.db.prepare("SELECT snapshot FROM planned_meals WHERE user_id='content-client'").get() as any;
  assert.ok(JSON.parse(planned.snapshot).guidance);
  const template=f.db.prepare("SELECT * FROM templates WHERE id='starter-training'").get();
  const assigned=planSnapshot(f.db,template,'','content-client');assert.ok(assigned.workouts[0].exercises[0].exercise.guidance.setup);
  f.db.prepare('UPDATE recipes SET preparation=?,version=version+1 WHERE id=?').run('A completely different method',rid);
  assert.deepEqual(diary(f.db,'content-client',day).entries[0].snapshot,before);
  assert.equal((f.db.prepare("SELECT snapshot FROM planned_meals WHERE user_id='content-client'").get() as any).snapshot,planned.snapshot);
 }finally{f.close();}
});

test('All 40 movements and every strength session have setup, counting, breathing and regression guidance',()=>{
 assert.deepEqual(Object.keys(exerciseGuidance).sort(),[...exerciseAnimationKeys].sort());
 for(const key of exerciseAnimationKeys){const g=exerciseGuidance[key];for(const field of ['setup','common_mistakes','easier','counting','breathing','pattern'])assert.ok((g as any)[field].length>0,key+' '+field);assert.match(g.review_status,/not a reviewed personal prescription/);}
 for(const programme of trainingProgrammes.filter(p=>p.kind==='strength')){
  assert.equal(programme.version,programme.id==='strength-home-6'||programme.id==='strength-gym-6'?3:1);
  for(const session of programme.sessions)for(const exercise of session.exercises)assert.ok(exercise.guidance,exercise.id);
 }
 assert.match(exerciseGuidance['side-plank'].counting,/each side/);
 assert.match(exerciseGuidance['plank'].counting,/timed/);
});

test('Content notes render escaped, distinguish prep time and show missing data and reviews',()=>{
 const c=createContext({document:{addEventListener(){}},Number,Math});
 runInContext(`const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');`,c);
 runInContext(readFileSync(new URL('../public/nutrition.js',import.meta.url),'utf8'),c);
 c.recipe={guidance:recipeGuidance({ingredient_items:[{food_id:'unreviewed',name:'<script>bad</script>',grams:2}],preparation:'Refrigerate overnight.'})};
 const html=runInContext('recipeGuidanceView(recipe)',c);
 assert.ok(!html.includes('<script>'));assert.match(html,/&lt;script&gt;/);assert.match(html,/Ingredient review needed/);assert.match(html,/excludes overnight/);
 assert.match(runInContext('recipeGuidanceView({})',c),/no ingredient review notes/);
 assert.doesNotMatch(readFileSync(new URL('../public/nutrition.js',import.meta.url),'utf8'),/Ready in 15 minutes/);
});
