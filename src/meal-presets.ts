import type {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {decorateRecipe,mealDayNutrition} from './nutrition.ts';
import {LibraryError,planContent} from './plan-library.ts';
import {nutritionGuidance} from './nutrition-guidance.ts';
import {id,transaction} from './transactions.ts';
const N=(n:number)=>'nutrition-v1-'+n,K=(n:number)=>'kitchen-v2-'+n,P=(n:number)=>'preset-kitchen-'+n;
const days=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const slots=['Breakfast','Lunch','Dinner','Snack / flexible extra'];
type Choice=string|[string,number];
const menu=(rows:Choice[][])=>rows.flatMap((row,i)=>row.map((choice,j)=>({day:days[i],slot:slots[j],recipe_id:typeof choice==='string'?choice:choice[0],quantity:typeof choice==='string'?1:choice[1],servings:'Starting portion: adjust with Alex to suit appetite, activity and needs.',notes:''})));
const common='Original seven-day menu ideas using the recipe library. General adult starting points, not calorie prescriptions, therapeutic diets or nutritionally complete guarantees. Review energy needs, allergies, preferences, budget and health needs with Alex. Daily estimates cover only the listed meals. Add, swap or resize meals as appropriate. Check actual product labels and raw/cooked weights. Freeze extra portions promptly rather than keeping a week of cooked food in the fridge.';
export const mealPresetDefinitions=[
 {id:'everyday-week',version:1,title:'Everyday mix · a week of good food',style:'Mixed diet',summary:'Oats, eggs, chicken, fish and pulses, with familiar lunches and flexible snacks.',fit:'Adults who enjoy a mixed diet and want a practical starting menu.',prep:'Prepare a few portions at a time. Keep fish, chicken and egg dishes chilled; freeze spare portions promptly. Cook rice fresh when possible.',meals:menu([
  [P(3),[N(1),1.5],[P(5),1.5],N(111)],
  [[N(81),1.5],[K(6),1.5],[K(5),1.5],N(114)],
  [P(1),[K(12),1.5],[P(4),1.5],N(115)],
  [P(3),[N(6),1.5],[P(5),1.5],N(118)],
  [[K(7),1.5],[K(6),1.5],[N(26),1.5],N(111)],
  [P(1),[K(10),1.5],[P(6),1.5],N(115)],
  [P(3),[K(12),1.5],[K(9),1.5],N(114)]
 ])},
 {id:'vegetarian-week',version:1,title:'Vegetarian variety · a flexible week',style:'Vegetarian',summary:'Eggs, dairy, tofu and pulses across simple breakfasts, bowls and warm dinners.',fit:'Adults eating eggs and dairy but no meat or fish. Check cheese and other product labels for vegetarian suitability.',prep:'Alternate bean dishes with egg or tofu meals. Use chilled or frozen vegetables where useful and increase fibre gradually if pulses are new to you.',meals:menu([
  [P(3),[N(11),1.5],[P(4),1.5],N(111)],
  [[N(81),1.5],[K(10),1.5],[K(3),1.5],N(114)],
  [P(1),[K(7),1.5],[P(6),1.5],N(115)],
  [P(3),[K(8),1.5],[K(9),1.5],N(118)],
  [P(2),[N(6),1.5],[P(4),1.5],N(111)],
  [P(1),[K(10),1.5],[K(2),1.5],N(115)],
  [P(3),[N(11),1.5],[K(3),1.5],N(114)]
 ])},
 {id:'plant-week',version:1,title:'Plant-based rhythm · seven days',style:'Plant-based',summary:'Soya, tofu, beans, grains, nuts and colourful produce, with planned leftovers.',fit:'Adults choosing plant-based food. Check that bread, pasta and other packaged ingredients are vegan. Arrange reliable B12 and review other micronutrient sources; these macro estimates cannot do that.',prep:'Choose fortified plant alternatives and check labels. Use canned or properly cooked pulses. Make small batches, freeze extras, and use the shorter rice storage rule.',meals:menu([
  [P(1),[N(11),1.5],[K(4),1.5],N(112)],
  [P(2),[K(10),1.5],[P(6),1.5],N(114)],
  [P(1),[K(8),1.5],[K(9),1.5],N(116)],
  [P(2),[N(6),1.5],[P(6),1.5],N(118)],
  [P(1),[N(11),1.5],[K(4),1.5],N(120)],
  [P(2),[K(10),1.5],[K(9),1.5],N(112)],
  [P(1),[N(16),1.5],[P(6),1.5],N(114)]
 ])}
];
export function mealPreset(db:DatabaseSync,presetId:string){
 const p=mealPresetDefinitions.find(p=>p.id===presetId);if(!p)throw new LibraryError('Meal preset not found.',404);
 const missing:string[]=[],changed:string[]=[];
 const meals=p.meals.map(m=>{const row=db.prepare('SELECT * FROM recipes WHERE id=? AND archived=0 AND client_id IS NULL').get(m.recipe_id) as any;
  if(!row){missing.push(m.recipe_id);return {...m,recipe:null};}
  if(row.version>1)changed.push(row.title);
  return {...m,recipe:decorateRecipe(row)};
 });
 const revision=createHash('sha256').update(JSON.stringify({version:p.version,meals})).digest('hex');
 return {...p,guidance:common,meals,revision,available:missing.length===0,unavailable_count:new Set(missing).size,changed_recipes:[...new Set(changed)],nutrition_days:mealDayNutrition(meals)};
}
export function mealPresets(db:DatabaseSync){return {presets:mealPresetDefinitions.map(p=>mealPreset(db,p.id)),guidance:nutritionGuidance};}
export function copyMealPreset(db:DatabaseSync,presetId:string,actor:string,b:any){
 if(typeof b.idempotency_key!=='string'||!b.idempotency_key.trim()||b.idempotency_key.length>100)throw new LibraryError('A submission key is required.');
 return transaction(db,()=>{
  const previous=db.prepare('SELECT * FROM programme_template_copies WHERE actor_id=? AND submission_key=?').get(actor,b.idempotency_key) as any;
  if(previous){if(previous.programme_id!=='meal:'+presetId)throw new LibraryError('That submission key belongs to another preset.',409);return {id:previous.template_id,duplicate:true};}
  const p=mealPreset(db,presetId);
  if(!p.available)throw new LibraryError('A recipe is archived or unavailable. Restore it before copying this preset.',409);
  if(b.revision!==p.revision)throw new LibraryError('Recipes changed after this preview. Refresh and review the menu before copying.',409);
  const content=planContent(db,'meal',{schedule:'Seven flexible days: breakfast, lunch, dinner and a snack or extra. Move meals to suit your week.',guidance:[p.guidance,p.fit,p.prep,...(p.changed_recipes.length?['Library recipes have changed since the original menu was written. Recheck ingredients and dietary style: '+p.changed_recipes.join(', ')]:[]),...nutritionGuidance.topics.filter(t=>['chill','rice'].includes(t.source)).map(t=>t.body),'General guidance: '+Object.values(nutritionGuidance.sources).map(s=>s.url).join(' ')].join('\n\n'),meals:p.meals.map(({recipe,...m})=>m)});
  const templateId=id();db.prepare("INSERT INTO templates(id,title,kind,content,is_demo) VALUES(?,?,'meal',?,0)").run(templateId,p.title+' · review draft',JSON.stringify(content));
  db.prepare('INSERT INTO programme_template_copies(actor_id,submission_key,programme_id,template_id) VALUES(?,?,?,?)').run(actor,b.idempotency_key,'meal:'+presetId,templateId);
  db.prepare('INSERT INTO audit(id,actor_id,action,entity_id) VALUES(?,?,?,?)').run(id(),actor,'meal.preset.copy',templateId);
  return {id:templateId};
 });
}
