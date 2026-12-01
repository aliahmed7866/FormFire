import foods from '../data-sources/cofid-2021.json' with {type:'json'};

// Exact food IDs, never keyword-based allergen clearance. This is an editorial
// ingredient check, not a product specification or cross-contact assessment.
export const contentReviewDate='2026-11-19';
export const foodGuidanceSources=[
 {title:'UK CoFID: food identities, weights and nutrient data',url:'https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid'},
 {title:'FSA: cooking and reheating',url:'https://www.food.gov.uk/safety-hygiene/cooking-your-food'},
 {title:'FSA: chilling, freezing and defrosting',url:'https://www.food.gov.uk/safety-hygiene/chilling'},
 {title:'FSA: rice storage',url:'https://www.gov.uk/government/publications/home-food-fact-checker/home-food-fact-checker'},
 {title:'Allergen labelling and its limits',url:'https://www.gov.uk/understanding-food-labelling/allergen-labelling'}
];
type IngredientNote={preparation:string;allergens:string[];label_check?:string};
const notes:Record<string,IngredientNote>={};
function add(codes:string[],preparation:string,allergens:string[]=[],label_check?:string){for(const code of codes)notes['cofid-'+code]={preparation,allergens,label_check};}
add(['18-323'],'Weigh after grilling: breast meat only, without skin or bones. Cook raw chicken thoroughly before weighing; 70°C for 2 minutes at the centre, or 75°C for 30 seconds. Keep raw chicken and ready-to-eat foods separate.');
add(['16-358'],'Weigh steamed salmon flesh after cooking; remove skin and check for bones. Cook until opaque and separating easily.',['Fish']);
add(['16-416'],'Drain the brine before weighing the tuna. Do not substitute tuna in oil without updating the food entry.',['Fish']);
add(['13-670','13-660'],'These are canned beans: prepare as the pack directs, then weigh heated and drained. Do not use dry bean weights. Dried kidney beans need separate soaking and boiling instructions.');
add(['13-661'],'Boil green or brown lentils according to the pack, drain, then weigh. The listed grams are cooked lentils, not dry lentils.');
add(['13-570'],'Use plain steamed tofu and weigh after preparation. Firm, silken and branded tofu can have different macros; choose a closer food entry or ask Alex to review.',['Soya']);
add(['11-858','11-869'],'Cook rice according to the pack and weigh after cooking. Do not measure this quantity as dry rice. Cool leftovers quickly, ideally within one hour, and refrigerate.');
add(['11-902'],'Prepare plain couscous according to the pack, then weigh the hydrated couscous. Oil or butter added during preparation needs to be included.',['Wheat (gluten)']);
add(['11-1129'],'Boil plain pasta according to the pack, drain and weigh cooked. The dry weight will be different.',['Wheat (gluten)'],'Check for egg and any other allergens in the actual pasta.');
add(['11-941'],'Boil the egg noodles, drain and weigh cooked, rather than weighing dry noodles.',['Egg','Wheat (gluten)']);
add(['11-725'],'Boil rice noodles, drain and weigh cooked. Rice noodles are not automatically allergen-free; check the pack.');
add(['13-529'],'Drain canned sweetcorn before weighing. This entry is not the same as frozen sweetcorn; frozen vegetables may need cooking.');
add(['13-504'],'Steam the broccoli first, then weigh the cooked florets and edible stalk.');
add(['13-536'],'Boil frozen peas as directed on the pack, drain and weigh after cooking. Do not add uncooked frozen peas to a cold dish.');
add(['13-491'],'Weigh after baking, including the edible skin. Baking from raw takes additional time.');
add(['13-530'],'Weigh the canned tomatoes with their juice; this entry includes the whole contents, not drained tomatoes.');
add(['13-496','13-517','13-521','13-523','13-505','13-318'],'Wash or clean, remove inedible parts, then weigh raw before the recipe’s cooking step.');
add(['13-499','13-244','13-890'],'Remove skin and inedible ends, then weigh the raw edible ingredient before cooking.');
add(['13-844'],'Wash, remove tough stems and weigh the herbs used.');
add(['14-277'],'Weigh the fresh juice used, excluding peel and pips.');
add(['14-318','14-386'],'Remove peel and any stone, then weigh the edible flesh.');
add(['14-319'],'Wash and core; the weight includes edible skin but excludes the core.');
add(['14-325','14-324','14-388'],'Wash fresh fruit and remove stalks before weighing. Frozen fruit is a different food entry; follow its pack instructions.');
add(['11-788'],'Weigh dry oats before adding liquid. Use oats suitable for eating soaked if making a no-cook recipe.',['Oats (gluten)'],'For coeliac requirements, use appropriately labelled gluten-free oats and individual advice.');
add(['11-981'],'Weigh bread before toasting. Slice weights vary, so do not assume one slice equals the recipe grams.',['Wheat (gluten)'],'Check the full bread label for additional allergens and dietary suitability.');
add(['11-925'],'Weigh the wheat tortilla as sold. Wrap size and added ingredients vary by brand.',['Wheat (gluten)'],'Check the full tortilla label for additional allergens and dietary suitability.');
add(['12-313'],'Weigh the semi-skimmed milk used. Grams and millilitres are not an exact interchangeable measure.',['Milk']);
add(['12-379','12-550'],'Weigh the specified low-fat plain dairy product. Greek yoghurt, full-fat yoghurt and other cheeses have different nutrition.',['Milk'],'Check the actual label, including vegetarian suitability where relevant.');
add(['12-524'],'Use the listed fortified, unsweetened soya drink. Brand fortification and macros vary; weigh the amount used.',['Soya']);
add(['12-609'],'This estimate is for fruit-flavoured fortified soya yoghurt, not plain soya yoghurt. Check flavour, ingredients and the label before swapping.',['Soya']);
add(['12-940'],'Boil the eggs thoroughly, remove the shells and weigh the cooked edible eggs.',['Egg']);
add(['14-892'],'Weigh smooth peanut butter; spoonful sizes vary. Check for added ingredients in your brand.',['Peanuts']);
add(['14-896'],'Weigh shelled almond kernels. Chop if needed for the recipe texture.',['Almonds (tree nuts)']);
add(['17-038'],'Weigh the measured olive oil in grams. Include oil used in cooking or dressing; a tablespoon is not a fixed gram weight.');
add(['13-876'],'Weigh the curry powder used. Blends vary; check the actual ingredients.',[],'Check the blend for mustard, celery, gluten-containing cereals and other declared allergens.');
export const reviewedIngredientIds=Object.keys(notes);
const foodMap=new Map<string,any>(foods.map(f=>[f.id,f]));

export function recipeGuidance(recipe:any){
 const items=Array.isArray(recipe.ingredient_items)?recipe.ingredient_items:[];
 const ingredients=items.map((item:any)=>{
  const food=foodMap.get(item.food_id),note=notes[item.food_id];
  return {food_id:item.food_id,name:food?.name||item.name||'Unidentified ingredient',grams:item.grams,source_code:food?.source_code||null,
   preparation:note?.preparation||'No specific preparation or allergen review is available for this entry. Check the food state, full product label and method with Alex.',
   allergens:note?.allergens||[],label_check:note?.label_check||null,reviewed:!!note,
   missing_nutrients:food?['kcal','protein_g','carbs_g','fat_g','fibre_g'].filter(k=>food[k]===null):['kcal','protein_g','carbs_g','fat_g','fibre_g']};
 });
 const unknown=ingredients.filter((i:any)=>!i.reviewed).map((i:any)=>i.name);
 const hasRice=items.some((i:any)=>/^cofid-11-(858|869|725)$/.test(i.food_id)||/\brice\b/i.test(foodMap.get(i.food_id)?.name||i.name||''));
 const overnight=/overnight/i.test(recipe.preparation||'');
 const method=String(recipe.preparation||'');
 const equipment=['Kitchen scales','Bowl, utensils and serving dishes'];
 if(/chop|dice|slice|peel/i.test(method))equipment.push('Knife and chopping board');
 if(/pan|simmer|boil|heat|warm|steam/i.test(method))equipment.push('Suitable pan and hob or the appliance specified on the pack');
 if(/toast/i.test(method))equipment.push('Toaster or grill');
 if(/blend/i.test(method))equipment.push('Blender');
 if(/refrigerate|chill|cool|overnight/i.test(method))equipment.push('Covered food containers and fridge');
 return {version:1,checked_on:contentReviewDate,ingredients,known_allergens:[...new Set<string>(ingredients.flatMap((i:any)=>i.allergens))].sort(),
  ingredient_coverage:items.length&&unknown.length===0?'catalogue-ingredients-covered':'needs-ingredient-review',unreviewed_ingredients:unknown,
  review_status:'Ingredient notes checked against named foods; actual products, the finished recipe and suitability still need review.',
  allergen_note:'This ingredient check is not an allergy clearance. Check every product label and cross-contact risk. Vegan or vegetarian does not mean allergen-free. Other ingredients can also cause allergies.',
  equipment,equipment_note:'Suggested from the written method. Include equipment needed to cook any ingredients supplied in a cooked state.',
  time_note:overnight?'Preparation estimate excludes overnight refrigeration and any cooking needed for the listed ingredients.':'Preparation and assembly estimate. Cooked, steamed, boiled or baked ingredients must be prepared first; this may add time. Follow the pack and check doneness.',
  portion_note:'Ingredient weights are for the whole recipe. Nutrition is per stated serving. Divide the finished batch evenly; water loss or absorption means ingredient grams are not the finished serving weight.',
  storage:hasRice?'Rice or rice noodles: cool quickly, ideally within one hour; refrigerate promptly at 0–5°C and use within 24 hours. Reheat only once until steaming hot throughout.':'For cooked leftovers, cool and refrigerate within 1–2 hours at 0–5°C; use within 48 hours or freeze sooner. Reheat only once until steaming hot throughout.',
  storage_note:'Follow any shorter use-by or opened-pack instructions. The clock starts when food was first prepared, not when it is mixed into a new meal. Keep cold dishes refrigerated; no recipe-specific shelf-life test has been performed.',
  sources:foodGuidanceSources};
}
