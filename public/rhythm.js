/* Food, movement and recovery meet here. Records are optional; progress is never a streak score. */
let rhythmGuides=null,activeCook=null;
const cookSessions=new Map();
const mealSlots=[['breakfast','Breakfast'],['lunch','Lunch'],['dinner','Dinner'],['snack','Snack']];
const kitchenRound=v=>Math.round(v*10)/10;
function rhythmDay(){return query().get('day')||localNutritionDay();}
function rhythmDateLabel(day){return new Intl.DateTimeFormat('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(day+'T12:00:00Z'));}
function rhythmRestricted(){return session.user?.role!=='client'||!session.user?.verified;}
function rhythmRestriction(){return '<div class="notice">These tools belong to client accounts. Sign in with a client to plan meals and record your week.</div>';}
function rhythmMomentArt(kind) {
 const paths={
  move:'<path d="m18 28 6-11 7 6 8 1M24 18l6-5M24 29l8 7-3 9M23 30l-8 10H8"/><circle cx="33" cy="8" r="4" fill="#edbd91"/><path d="M7 17h8M5 23h7" stroke="#829358"/>',
  colour:'<path d="M9 23h30c-1 13-6 19-15 19S10 36 9 23Z" fill="#edbd91"/><path d="M13 22c-3-7 3-11 8-7 1-9 10-9 13-2 7-1 9 6 4 9" fill="#bdca91"/><path d="M8 23h32M18 42h12"/>',
  prep:'<path d="M12 16h24v25H12Z" fill="#ede7cf"/><path d="M17 16v-3a7 7 0 0 1 14 0v3M18 24h12M18 30h8"/><path d="m30 35 4 4 8-10" stroke="#647c44"/>',
  wind_down:'<path d="M35 32A16 16 0 0 1 16 8a17 17 0 1 0 19 24Z" fill="#e9d39b"/><path d="M34 7v8m-4-4h8M42 20v4m-2-2h4" stroke="#829358"/>',
  fluids:'<path d="M15 13h20l-3 29H18Z" fill="#d6e4de"/><path d="M17 26c5-4 10 4 16 0M29 13l5-9h6"/><path d="M14 13h22"/>',
  reflection:'<path d="M9 10h30v27H25l-11 8 1-8H9Z" fill="#edcfb3"/><path d="M17 19h14M17 25h10M31 33l4 4 8-9"/>',
  care:'<path d="M24 42V22M24 31C11 32 8 24 9 17c10-1 17 5 15 14ZM24 23C24 11 31 7 40 9c0 9-6 16-16 14Z" fill="#bdca91"/><path d="M17 42h15"/>'
 };
 return `<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${paths[kind]||paths.care}</svg>`;
}
function habitTiles(d,compact=false){return `<div class="habit-tiles ${compact?'compact':''}" data-quiet="${session.user?.profile?.show_milestones===false}">${d.keys.map(key=>{const h=d.options[key],log=d.logs.find(l=>l.day===d.day&&l.habit===key),done=!!log?.completed;return `<button type="button" class="habit-tile ${done?'done':''}" data-habit="${key}" data-day="${d.day}" data-version="${log?.version||0}" data-completed="${!done}" aria-pressed="${done}" ${d.day>d.today?'disabled':''}><span class="habit-mark" aria-hidden="true">${rhythmMomentArt(key)}${done?'<span class="habit-saved-mark">✓</span>':''}</span><span class="habit-tile-copy"><strong>${esc(h.title)}</strong>${compact?'':`<small>${esc(h.copy)}</small>`}<span class="habit-state" data-habit-state>${done?'Saved · tap to undo':'Tap to note'}</span></span></button>`;}).join('')||'<p class="muted">No habits selected. Choose any that feel useful, or leave this space blank.</p>'}</div>`;}
// Stamps describe server-confirmed moments, not targets. Repeated logs do not
// earn extra stamps, and changing a record removes the corresponding stamp.
function clientSmallWins(d,r,day) {
 if(d.user?.profile?.show_milestones===false)return '';
 const week=dateShift(day,-((new Date(day+'T12:00:00Z').getUTCDay()+6)%7));
 const logs=(r?.logs||[]).filter(l=>l.completed&&l.day>=week&&l.day<=day);
 const moments=[];
 if((d.checkins||[]).some(c=>c.week===week))moments.push(['reflection','Made space to reflect','Your weekly check-in is saved.']);
 if(r&&((r.summary?.workouts||0)>0||logs.some(l=>l.habit==='move')))moments.push(['move','A moment of movement','Movement you chose to record this week.']);
 if(logs.some(l=>['prep','wind_down'].includes(l.habit)))moments.push(['care','Made space for yourself','A preparation or wind-down moment is saved.']);
 return `<details class="card client-small-wins" data-home-section="small-wins"><summary>Small wins this week${moments.length?' · '+moments.length:''}</summary><p class="micro">A few moments you chose to keep. There’s no streak to protect and no set to complete.</p>${moments.length?`<ul class="small-wins-collection">${moments.map(([kind,title,copy])=>`<li><span class="small-win-art">${rhythmMomentArt(kind)}</span><div><strong>${esc(title)}</strong><p>${esc(copy)}</p></div><span class="small-win-saved" aria-label="Saved">✓</span></li>`).join('')}</ul>`:'<p>A moment to reflect, a little movement or time to unwind can belong here. Choose what fits your week.</p>'}${!r?'<p class="micro">Your activity moments couldn’t load. They will appear when your saved week is available.</p>':''}<p class="micro">Prefer a quieter space? Turn off small wins and check-in celebrations in <a href="#/portal/profile">Account → App preferences</a>. Your records stay saved.</p></details>`;
}
function rhythmWeekSummary(d){const s=d.summary;return `<div class="rhythm-summary" aria-label="Your recorded week"><div><strong>${s.workouts}</strong><span>workouts recorded</span></div><div><strong>${s.diary_days}</strong><span>days with meal notes</span></div><div><strong>${s.habit_moments}</strong><span>habit moments</span></div><div><strong>${s.energy==null?'—':s.energy+'/5'}</strong><span>energy · ${s.energy_days} recorded days</span></div></div><p class="micro">This describes your records, not a grade. Unlogged days stay unlogged.${s.sleep!=null?' Sleep averaged '+s.sleep+' hours across '+s.sleep_days+' recorded days.':''}</p>`;}
// Keep a same-page save from hiding the result or keyboard focus inside a disclosure.
function rememberHomeSections(){
 const heading=document.querySelector('[data-home-owner]');
 return heading?{owner:heading.dataset.homeOwner,route:heading.dataset.homeRoute,open:[...document.querySelectorAll('details[data-home-section][open]')].map(el=>el.dataset.homeSection)}:null;
}
function restoreHomeSections(saved){
 const heading=document.querySelector('[data-home-owner]');
 if(!saved||!heading||saved.owner!==heading.dataset.homeOwner||saved.route!==heading.dataset.homeRoute)return;
 document.querySelectorAll('details[data-home-section]').forEach(el=>{el.open=saved.open.includes(el.dataset.homeSection);});
}
async function rhythmHome(d){
 if(rhythmRestricted())return clientOverview(d);
 const day=localNutritionDay(),results=await Promise.allSettled([api('/rhythm?day='+day),api('/planner?day='+day),api('/activity?from='+day+'&to='+day)]);
 // An unavailable optional section is not an empty list. Authentication errors still stop the view.
 const blocked=results.find(r=>r.status==='rejected'&&[401,403].includes(r.reason?.status));if(blocked)throw blocked.reason;
 const [habits,meals,activity]=results.map(r=>r.status==='fulfilled'?r.value:null),entries=activity?.entries||null;
 const unavailable=['your habits','your meal planner','today’s saved activity'].filter((_,i)=>results[i].status==='rejected'),todayMeals=meals?.entries.filter(e=>e.day===day)||[];
 const [title,copy,target]=clientNextStep(d),plans=currentActivePlans(d),goal=fitnessGoalNames[d.user.profile.fitness_goal||'wellbeing'];
 const needsConversation=d.requests.some(r=>r.status==='awaiting_client_response')||!plans.length;
 const priorities=[needsConversation?['Your next step',title,copy,target,'Continue with Alex']:clientTrainingAction(d,day,entries),clientFoodAction(d,day,meals,entries),needsConversation?['Move','Start where you are.','Record a walk or any movement that felt good. No plan is needed.','/portal/movement','Log movement']:clientCoachAction(d,day)];
 return `<div class="client-day-lead mobile-day-lead"><section class="rhythm-page-heading" data-home-owner="${esc(d.user.id)}" data-home-route="${esc(location.hash)}"><span class="eyebrow">${esc(rhythmDateLabel(day))} / ${esc(goal)}</span><h2>Your next <span class="serif">good step.</span></h2><p>Food, movement, a little support. Choose what helps today.</p></section><img src="/art-daily-table.svg" alt="" width="300" height="220" decoding="async"></div>${clientHomeLoadNotice(unavailable)}<nav class="everyday-links" aria-label="Your next three actions">${priorities.map(([eyebrow,heading,description,path,action],index)=>`<a class="daily-priority daily-priority-${index}" href="#${esc(path)}">${eyebrow==='Eat'?'<img class="daily-priority-art" src="/art-daily-table.svg" alt="" width="300" height="220" decoding="async">':eyebrow==='Move'?'<img class="daily-priority-art" src="/art-pocket-training.svg" alt="" width="260" height="220" decoding="async">':typeof clientActionArt==='function'?clientActionArt(eyebrow):''}<span class="eyebrow">${esc(eyebrow)}</span><h3>${esc(heading)}</h3><p>${esc(description)}</p><strong>${esc(action)}</strong></a>`).join('')}</nav>${clientLatestFeedback(d,day)}
 ${clientSmallWins(d,habits,day)}
 <details class="card" data-home-section="meals"><summary>Meals planned for today${todayMeals.length?' · '+todayMeals.length:''}</summary>${!meals?'<p>Your meal planner couldn’t be loaded. Try again above, or open Eat to retry.</p>':todayMeals.length?todayMeals.map(e=>plannedMealCard(e,meals,true)).join(''):empty('A little space to decide.','Save a recipe to your planner whenever you like.',link('/portal/recipes','Browse recipes','secondary small'))}</details>
 <details class="card" data-home-section="habits"><summary>Your optional habits & recorded week</summary><p class="micro">Choose what helps. Tap a habit again to undo. No catch-up required.</p>${habits?habitTiles(habits,true):'<p>Your habits couldn’t be loaded. Try again above to see your saved week.</p>'}<div class="actions">${link('/portal/rhythm','Choose habits','secondary small')}${link('/portal/progress','See progress','secondary small')}</div>${habits?rhythmWeekSummary(habits):''}</details>
 <details class="card" data-home-section="support"><summary>More support & personal settings</summary><div class="actions">${link('/portal/requests','My requests','secondary small')}${link('/portal/contact','Contact Alex','secondary small')}${link('/portal/learn','Food & movement guides','secondary small')}${link('/portal/profile','My profile','secondary small')}</div></details>`;
}
function plannerAddForm(recipe,day){return form('rhythm-plan',`<input type="hidden" name="recipe_id" value="${esc(recipe.id)}"><input type="hidden" name="idempotency_key" value="${crypto.randomUUID()}">`+field('day','Meal date',day,'date','required')+select('slot','Meal',mealSlots,'dinner')+field('quantity','Servings to prepare',1,'number','required min="0.25" max="100" step="0.25"')+'<p class="micro">A planned meal is an idea for your week. It enters your diary only when you choose “Log my portion”.</p>','Add to my week');}
function plannedMealCard(e,d,compact=false){const cook='/portal/cook?planned='+encodeURIComponent(e.id)+'&day='+e.day;return `<article class="planned-meal ${e.logged_at?'is-logged':''}" data-planned-meal="${esc(e.id)}"><div class="row"><div><span class="eyebrow">${esc(e.slot)}${e.logged_at?' · In your diary':''}</span><h4>${esc(e.snapshot.title)}</h4></div>${e.logged_at?'<span class="pill">Logged ✓</span>':''}</div><p class="micro">${e.quantity} ${e.quantity===1?'serving':'servings'} · ${e.snapshot.prep_minutes} min · Recipe v${e.snapshot.recipe_version}</p>${compact?'':`<details class="planner-meal-estimates"><summary>Nutrition estimates</summary>${nutritionMacros({...e.totals,source:e.snapshot.nutrition.source}).replace('Estimated per serving','Estimated for planned servings')}</details>`}<div class="actions">${link(cook,'Let’s cook ↗','secondary small')}${!e.logged_at&&e.day<=d.today?`<button type="button" class="small" data-plan-log="${esc(e.id)}" data-version="${e.version}" data-prepared="${e.quantity}">Log my portion ✓</button><div data-portion-log="${esc(e.id)}" hidden></div>`:''}</div>${compact?'':`<details><summary>${e.logged_at?'Remove from planner':'Change date or servings'}</summary>${e.logged_at?'<p class="micro">Your diary entry will stay saved if you remove this plan.</p>':form('rhythm-plan-edit',`<input type="hidden" name="id" value="${esc(e.id)}"><input type="hidden" name="version" value="${e.version}">`+field('day','Meal date',e.day,'date','required')+select('slot','Meal',mealSlots,e.slot)+field('quantity','Servings',e.quantity,'number','required min="0.25" max="100" step="0.25"'),'Save meal')}<button type="button" class="danger small" data-plan-delete="${esc(e.id)}" data-version="${e.version}">Remove planned meal</button></details>`}</article>`;}
function shoppingCount(total,picked){
 if(!total)return 'No ingredients on this list.';
 if(picked===total)return `All ${total} picked up.`;
 return `${picked} of ${total} picked up · ${total-picked} left`;
}
function shoppingItems(items,week){
 return items.map(i=>`<label class="shopping-item ${i.purchased?'picked-up':''}"><input type="checkbox" data-planner-shop="${esc(i.food_id)}" data-week="${week}" data-quantity="${i.grams}" data-version="${i.version}" ${i.purchased?'checked':''}><span><strong>${i.grams}g</strong> · ${esc(i.name)}</span></label>`).join('');
}
function plannerShopping(d){
 const picked=d.shopping.filter(i=>i.purchased).length;
 return `<section class="card planner-shopping" data-shopping-week="${esc(d.week)}" data-shopping-owner="${esc(session.user.id)}"><span class="eyebrow">From your planned meals</span><h3 id="planner-shopping-title" tabindex="-1">Your shopping list</h3>
 <p class="micro">Ingredients for this week’s unlogged meals. Quantities are edible weights in the named raw, cooked or drained state. A changed quantity needs a fresh tick.</p>
 <div class="shopping-tools"><p data-shopping-count role="status">${shoppingCount(d.shopping.length,picked)}</p><button type="button" class="secondary small" data-shopping-filter aria-pressed="false" ${d.shopping.length?'':'hidden'}>Hide picked-up items</button></div>
 <div class="shopping-items">${shoppingItems(d.shopping,d.week)}</div>
 <p data-shopping-empty ${d.shopping.length?'hidden':''}>Add a meal to your planner to see its ingredients here.</p>
 <div class="error" role="alert"></div><button type="button" class="secondary small" data-shopping-refresh hidden>Refresh shopping list</button>
 <p>${link('/portal/shopping','Alex’s assigned shopping lists ↗','secondary small')}</p><details><summary>A calmer batch-cook</summary><p>Read the methods first, set out the ingredients and check their specified state. Keep raw food separate from ready-to-eat ingredients.</p><p>Cool and store safely. Freeze portions you will not eat in time; rice needs a quicker cool-down and shorter fridge storage.</p>${link('/portal/learn?guide=prep','Storage & prep guide','secondary small')}</details></section>`;
}
function updateShoppingList(card){
 const filter=card.querySelector('[data-shopping-filter]'),onlyNeeded=filter.getAttribute('aria-pressed')==='true';
 const rows=[...card.querySelectorAll('.shopping-item')];
 const hiddenFocus=onlyNeeded&&document.activeElement?.closest('.shopping-item.picked-up');
 for(const row of rows)row.hidden=onlyNeeded&&row.classList.contains('picked-up');
 const pending=card.querySelectorAll('[data-planner-shop][aria-busy]').length;
 const count=shoppingCount(rows.length,rows.filter(row=>row.classList.contains('picked-up')).length);
 card.querySelector('[data-shopping-count]').textContent=pending?count+' · Saving…':count;
 card.querySelector('[data-shopping-empty]').hidden=rows.length>0;
 filter.hidden=rows.length===0;
 if(hiddenFocus&&card.contains(hiddenFocus)){
  const next=rows.slice(rows.indexOf(hiddenFocus)+1).find(row=>!row.hidden)||rows.find(row=>!row.hidden);
  (next?.querySelector('input')||filter).focus();
 }
}
async function refreshShoppingList(card){
 const refresh=card.querySelector('[data-shopping-refresh]'),items=card.querySelector('.shopping-items');
 if(card.dataset.shoppingOwner!==session.user?.id||refresh.disabled||card.querySelector('[data-planner-shop][aria-busy]'))return;
 refresh.disabled=true;items.inert=true;
 try{
  const latest=await api('/planner?day='+encodeURIComponent(card.dataset.shoppingWeek));
  if(!card.isConnected||card.dataset.shoppingOwner!==session.user?.id)return;
  items.innerHTML=shoppingItems(latest.shopping,latest.week);
  updateShoppingList(card);card.querySelector('.error').textContent='';
  if(document.activeElement===refresh||document.activeElement===document.body)card.querySelector('#planner-shopping-title').focus({preventScroll:true});
  refresh.hidden=true;
 }catch{card.querySelector('.error').textContent='Couldn’t refresh the shopping list. Try again when you’re connected.';}
 finally{items.inert=false;refresh.disabled=false;}
}
async function saveShoppingItem(input){
 const card=input.closest('.planner-shopping'),row=input.closest('.shopping-item'),refresh=card.querySelector('[data-shopping-refresh]');
 if(card.dataset.shoppingOwner!==session.user?.id||input.hasAttribute('aria-busy')||card.querySelector('.shopping-items').inert)return;
 input.setAttribute('aria-busy','true');input.setAttribute('aria-disabled','true');refresh.disabled=true;updateShoppingList(card);
 try{
  const saved=await api('/planner/shopping','PUT',{week:input.dataset.week,food_id:input.dataset.plannerShop,quantity:Number(input.dataset.quantity),version:Number(input.dataset.version),purchased:input.checked});
  if(!card.isConnected||card.dataset.shoppingOwner!==session.user?.id)return;
  if(!Number.isInteger(saved.version)||typeof saved.purchased!=='boolean')throw Error('Refresh to check the saved list.');
  input.dataset.version=String(saved.version);input.checked=saved.purchased;row.classList.toggle('picked-up',saved.purchased);
 }catch(error){
  input.checked=row.classList.contains('picked-up');
  card.querySelector('.error').textContent=error.status===409?'Your list changed. Refresh it to see the latest quantities and ticks.':'Couldn’t confirm this tick. Refresh the list to see what was saved.';
  refresh.hidden=false;
 }finally{
  input.removeAttribute('aria-busy');input.removeAttribute('aria-disabled');
  refresh.disabled=Boolean(card.querySelector('[data-planner-shop][aria-busy]'));
  if(card.isConnected&&card.dataset.shoppingOwner===session.user?.id)updateShoppingList(card);
 }
}
function plannerDayLinks(d,day){
 return `<nav class="planner-day-links" aria-label="Choose a meal planner day">${Array.from({length:7},(_,n)=>{const date=dateShift(d.week,n),count=d.entries.filter(e=>e.day===date).length,parts=new Intl.DateTimeFormat('en-GB',{weekday:'short',day:'numeric',timeZone:'UTC'}).formatToParts(new Date(date+'T12:00:00Z')),weekday=parts.find(p=>p.type==='weekday').value,dateNumber=parts.find(p=>p.type==='day').value;return `<a href="#/portal/planner?day=${date}" ${date===day?'aria-current="date"':''} aria-label="${esc(rhythmDateLabel(date))}, ${count} ${count===1?'meal':'meals'}${date===d.today?', today':''}"><span>${esc(weekday)}</span><strong>${esc(dateNumber)}</strong><small>${count?count+' '+(count===1?'meal':'meals'):'No meals'}</small></a>`;}).join('')}</nav>`;
}
async function rhythmPlannerPage(){
 if(rhythmRestricted())return rhythmRestriction();
 const day=rhythmDay(),d=await api('/planner?day='+encodeURIComponent(day)),dayEntries=d.entries.filter(e=>e.day===day),chosen=dayEntries.find(e=>e.id===query().get('meal')),entries=chosen?[chosen,...dayEntries.filter(e=>e!==chosen)]:dayEntries;
 return `<div class="rhythm-page-heading"><span class="eyebrow">A week with good food in it</span><h2>Less “what’s for dinner?”<br>More <span class="serif">“that looks good.”</span></h2><p>Your chosen day, ready to cook. The shopping list brings your week’s ingredients together.</p></div><div class="row planner-controls">${link('/portal/planner?day='+dateShift(day,-7),'← Previous week','secondary small')}${link('/portal/planner?day='+localNutritionDay(),'Today','secondary small')}${link('/portal/planner?day='+dateShift(day,7),'Next week →','secondary small')}</div><details class="planner-date-picker"><summary>Choose another date</summary>${form('rhythm-date',field('day','Meal date',day,'date','required'),'Show day')}</details><p class="micro">${rhythmDateLabel(d.week)} to ${rhythmDateLabel(d.to)} · Your own meal ideas. Alex’s assigned plans stay in My plans.</p>${plannerDayLinks(d,day)}<button type="button" class="secondary small shopping-jump" data-shopping-jump>Go to this week’s shopping list ↓</button><div class="planner-layout"><section class="planner-day planner-selected-day ${day===d.today?'is-today':''}" data-planner-day="${esc(day)}" aria-label="Meals for ${esc(rhythmDateLabel(day))}"><div class="row"><div><span class="eyebrow">${day===d.today?'Today’s meals':'Your selected day'}</span><h3>${esc(rhythmDateLabel(day))}</h3></div>${link('/portal/recipes?day='+day,'+ Add meal','secondary small')}</div>${entries.map(e=>{const card=plannedMealCard(e,d);return e===chosen?card.replace('<article ','<article data-meal-selected="true" '):card;}).join('')||empty('A little space to decide.','Pick something you enjoy. You can move it to another day whenever you need.',link('/portal/recipes?day='+day,'Choose a recipe','secondary small'))}</section><aside>${plannerShopping(d)}</aside></div>`;
}
async function rhythmHabitsPage(){if(rhythmRestricted())return rhythmRestriction();const day=rhythmDay(),d=await api('/rhythm?day='+day);return `<div class="rhythm-page-heading"><span class="eyebrow">Small things. Your choice.</span><h2>Find your <span class="serif">little rhythm.</span></h2><p>A meal you enjoyed. A walk. A calmer evening. Make space for the things that help you.</p></div><div class="card">${form('rhythm-habit-date',field('day','Your chosen date',day,'date','required'),'Show day')}</div>${habitTiles(d)}<div class="card"><h3>Your week, as it happened.</h3>${rhythmWeekSummary(d)}<div class="habit-week-wrap"><table class="habit-week"><caption>${d.week} to ${d.to} · optional habit records</caption><thead><tr><th scope="col">Habit</th>${Array.from({length:7},(_,n)=>`<th scope="col">${rhythmDateLabel(dateShift(d.week,n))}</th>`).join('')}</tr></thead><tbody>${d.keys.map(key=>`<tr><th scope="row">${esc(d.options[key].title)}</th>${Array.from({length:7},(_,n)=>{const date=dateShift(d.week,n),done=d.logs.some(l=>l.day===date&&l.habit===key&&l.completed);return `<td><a href="#/portal/rhythm?day=${date}" aria-label="${esc(d.options[key].title)} on ${rhythmDateLabel(date)}: ${done?'recorded':'no record'}">${done?'✓':'—'}</a></td>`;}).join('')}</tr>`).join('')}</tbody></table></div></div><div class="rhythm-bottom"><section class="card"><h3>Choose what belongs here.</h3><p>Keep a few, keep them all, or switch them off. Earlier records stay yours.</p>${form('rhythm-preferences',`<input type="hidden" name="profile_version" value="${session.user.profile_version}">`+Object.entries(d.options).map(([key,h])=>check('habit_'+key,esc(h.title),d.keys.includes(key))).join(''),'Save my choices')}</section><section class="card"><span class="eyebrow">How did the week feel?</span><h3>Numbers are only part of it.</h3><p>Your check-in is a place for what went well, what felt difficult and where Alex can help.</p>${link('/portal/checkins','Catch up with Alex','secondary')}${link('/portal/learn?category=Recovery','Recovery ideas','secondary small')}</section></div>`;}
async function rhythmLearnPage(){if(!rhythmGuides)rhythmGuides=await api('/guides');const category=query().get('category')||'',chosen=query().get('guide'),list=rhythmGuides.guides.filter(g=>(!category||g.category===category)&&(!chosen||g.id===chosen));return `<div class="rhythm-page-heading"><span class="eyebrow">The Form & Fire field guide</span><h2>A little know-how.<br>A lot more <span class="serif">confidence.</span></h2><p>Short, practical ideas for food, movement, recovery and the kitchen. Take one thing that helps today.</p></div><nav class="guide-filters" aria-label="Guide topics">${['','Food','Training','Recovery','Kitchen','Goals'].map(c=>`<a href="#/portal/learn${c?'?category='+c:''}" ${!chosen&&c===category?'aria-current="page"':''}>${c||'All ideas'}</a>`).join('')}</nav><p class="micro">General adult education · Sources reviewed ${rhythmGuides.reviewed}. Alex can help tailor your programme; medical or specialist dietary needs require appropriate professional advice.</p><div class="guide-grid">${list.map(g=>`<article class="card field-guide" id="guide-${g.id}"><span class="eyebrow">${g.category}</span><h3>${esc(g.title)}</h3><p>${esc(g.summary)}</p><ol>${g.steps.map(s=>`<li>${esc(s)}</li>`).join('')}</ol>${link(g.action,g.action_label+' ↗','secondary small')}<details><summary>Where this guidance comes from</summary>${g.sources.map(s=>`<p><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.name)} ↗</a></p>`).join('')}<p class="micro">Practical app ideas are our interpretation of these sources. These cards do not prescribe personal calorie, weight or training targets.</p></details></article>`).join('')||empty('That idea has moved.','Choose a topic to see the guides.')}</div>`;}
function cookingSteps(method){return String(method||'').split(/\n+|(?<=[.!?])\s+(?=[A-Z])/).map(v=>v.trim()).filter(Boolean);}
function cookingState(r){const key=session.user.id+':'+(query().get('planned')||r.id);if(!cookSessions.has(key))cookSessions.set(key,{servings:r.default_servings||r.yield_servings||1,step:0,ingredients:new Set()});return cookSessions.get(key);}
function cookingSafety(r){if(r.guidance&&typeof recipeGuidanceView==='function')return recipeGuidanceView(r);const hasRice=(r.ingredient_items||[]).some(i=>/rice/i.test(i.name));return `<details class="cooking-safety"><summary>Keep the good food good · storage & safety</summary><p>Check ingredient labels and your dietary needs. Follow the recipe and packaging for cooking; a timer alone cannot confirm that food is cooked.</p>${hasRice?'<p><strong>Rice:</strong> cool quickly, ideally within one hour, refrigerate promptly and eat within 24 hours. Reheat only once, until steaming hot throughout.</p>':'<p>Cool leftovers and refrigerate within 1–2 hours. Keep the fridge at 0–5°C and eat within 48 hours or freeze sooner. Reheat only once until steaming hot throughout.</p>'}${link('/portal/learn?guide='+(hasRice?'rice':'cooking'),'Read the guidance ↗','secondary small')}</details>`;}
function cookingReturnPath(recipe){
 const meal=query().get('planned');
 return meal?'/portal/planner?'+new URLSearchParams({day:rhythmDay(),meal}):recipeJourneyRoute('recipe',recipe.id);
}
function cookingBody(r){const state=cookingState(r),steps=cookingSteps(r.preparation),factor=state.servings/r.yield_servings;return `<div class="cooking-layout"><section class="card cooking-ingredients"><span class="eyebrow">Get everything ready</span><h3>On the counter.</h3><label>Servings to prepare<input type="number" data-cook-servings min="0.25" max="100" step="0.25" value="${state.servings}"></label><p class="micro">Ingredient quantities scale from the recipe yield. Cooking time may change for a larger batch.</p>${(r.ingredient_items||[]).map((i,n)=>`<label class="cooking-ingredient"><input type="checkbox" data-cook-ingredient="${n}" ${state.ingredients.has(n)?'checked':''}><span><strong>${kitchenRound(i.grams*factor)}g</strong> · ${esc(i.name)}</span></label>`).join('')||`<p class="pre">${esc(r.ingredients||'')}</p>`}<p role="status" data-cook-count>${state.ingredients.size} ingredients ready</p>${r.nutrition?nutritionMacros(nutritionScaled(r.nutrition,state.servings)).replace('Estimated per serving','Estimated for the entire prepared batch'):''}</section><div><section class="card cooking-step"><span class="eyebrow">One thing at a time · ${Math.min(state.step+1,steps.length)} / ${steps.length}</span><h3 tabindex="-1" data-cook-step>${state.step>=steps.length?'Ready to bring to the table.':'Let’s make something good.'}</h3><p class="cooking-instruction">${state.step>=steps.length?'Take a moment to check everything is cooked and served as intended. Log what you eat, or cool and store portions safely.':esc(steps[state.step])}</p><div class="cooking-step-dots" aria-hidden="true">${steps.map((s,n)=>`<span class="${n<=state.step?'seen':''}"></span>`).join('')}</div><div class="actions"><button type="button" class="secondary" data-cook-next="-1" ${state.step===0?'disabled':''}>← Back</button><button type="button" data-cook-next="1" ${state.step>=steps.length?'disabled':''}>${state.step>=steps.length?'Method complete ✓':state.step===steps.length-1?'Finish the method ✓':'Next step →'}</button></div><details><summary>See the complete method</summary><p class="pre">${esc(r.preparation)}</p>${r.substitutions?`<h4>Substitutions & notes</h4><p class="pre">${esc(r.substitutions)}</p>`:''}</details></section>${rhythmClockView('kitchen')}<section class="card"><h3>Keep the good bit.</h3>${link(cookingReturnPath(r),query().get('planned')?'Back to my planned meal':'Plan or log a portion ↗','secondary')}<p class="micro">“Finished cooking” does not log food or change your diary.</p></section>${cookingSafety(r)}</div></div>`;}
async function rhythmCookingPage(){if(rhythmRestricted())return rhythmRestriction();let r;if(query().get('planned')){const data=await api('/planner?day='+rhythmDay()),meal=data.entries.find(e=>e.id===query().get('planned'));if(!meal)throw Error('That planned meal is no longer available in this week. Open your planner.');r={...meal.snapshot,id:meal.snapshot.source_id,default_servings:meal.quantity};}else r=await api('/nutrition/recipes/'+encodeURIComponent(query().get('id')||''));activeCook=r;return `<a class="back" href="#${esc(cookingReturnPath(r))}">← Back to your meal</a><div class="rhythm-page-heading"><span class="eyebrow">Kitchen mode · ${r.prep_minutes} min prep / assembly estimate</span><h2>${esc(r.title)}</h2><p>Set out the ingredients. Follow the method at your pace.</p></div><div data-cooking-body>${cookingBody(r)}</div>`;}
const rhythmClocks=new Map();
let rhythmClockTimeout;
function clearRhythmClocks(){
 clearTimeout(rhythmClockTimeout);
 rhythmClocks.clear();
}
function getRhythmClock(scope){
 if(!rhythmClocks.has(scope))rhythmClocks.set(scope,{phase:'idle',duration:'1',remaining:0,end:0});
 const clock=rhythmClocks.get(scope);
 if(clock.phase==='running'&&clock.end<=Date.now()){
  clock.phase='finished';clock.remaining=0;clock.end=0;
 }
 return clock;
}
function rhythmClockText(clock){
 const seconds=clock.phase==='running'?Math.max(0,Math.ceil((clock.end-Date.now())/1000)):Math.ceil(clock.remaining/1000);
 return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
}
const clockActionNames={idle:'Start',running:'Pause',paused:'Resume',finished:'Start again'};
const clockStatusNames={idle:'',running:'Timer running.',paused:'Paused. Resume when you’re ready.',finished:'Time’s up.'};
function rhythmClockView(scope='rest'){
 const clock=getRhythmClock(scope),locked=clock.phase==='running'||clock.phase==='paused';
 return `<section class="card rhythm-clock" data-rhythm-clock="${scope}"><h3>${scope==='kitchen'?'Kitchen timer':'Rest timer'}</h3><p class="micro">Stays in this tab as you move around the app. Reloading clears it.</p>
 <div class="clock-display" data-clock-display role="timer" aria-label="Time remaining">${rhythmClockText(clock)}</div>
 <label>Timer duration (minutes)<input type="number" data-clock-minutes value="${esc(clock.duration)}" min="0.1" max="180" step="0.1" required ${locked?'readonly':''}></label>
 <div class="actions"><button type="button" class="small" data-clock-action="toggle">${clockActionNames[clock.phase]}</button><button type="button" class="secondary small" data-clock-action="reset">Reset</button></div>
 <p data-clock-status role="status">${clockStatusNames[clock.phase]}</p></section>`;
}
function rhythmTick(){
 clearTimeout(rhythmClockTimeout);
 let nextTick=Infinity;
 for(const scope of rhythmClocks.keys()){
  const clock=getRhythmClock(scope);
  if(clock.phase==='running')nextTick=Math.min(nextTick,Math.max(1,clock.end-Date.now())%1000||1000);
 }
 for(const card of document.querySelectorAll('[data-rhythm-clock]')){
  const clock=getRhythmClock(card.dataset.rhythmClock);
  card.querySelector('[data-clock-display]').textContent=rhythmClockText(clock);
  card.querySelector('[data-clock-minutes]').readOnly=clock.phase==='running'||clock.phase==='paused';
  const action=card.querySelector('[data-clock-action=toggle]'),status=card.querySelector('[data-clock-status]');
  if(action.textContent!==clockActionNames[clock.phase])action.textContent=clockActionNames[clock.phase];
  if(status.textContent!==clockStatusNames[clock.phase])status.textContent=clockStatusNames[clock.phase];
 }
 if(Number.isFinite(nextTick))rhythmClockTimeout=setTimeout(rhythmTick,nextTick);
}
function changeRhythmClock(button){
 const card=button.closest('[data-rhythm-clock]'),clock=getRhythmClock(card.dataset.rhythmClock),input=card.querySelector('[data-clock-minutes]');
 if(clock.phase==='finished'&&button.textContent===clockActionNames.running){rhythmTick();return;}
 if(button.dataset.clockAction==='reset'){
  clock.phase='idle';clock.remaining=0;clock.end=0;
 }else if(clock.phase==='running'){
  clock.remaining=Math.max(0,clock.end-Date.now());clock.end=0;clock.phase='paused';
 }else{
  if(clock.phase!=='paused'){
   if(!input.reportValidity())return;
   clock.duration=input.value;clock.remaining=Math.round(input.valueAsNumber*60000);
  }
  clock.end=Date.now()+clock.remaining;clock.phase='running';
 }
 rhythmTick();
}
document.addEventListener('input',e=>{
 if(!e.target.matches?.('[data-clock-minutes]'))return;
 const clock=getRhythmClock(e.target.closest('[data-rhythm-clock]').dataset.rhythmClock);
 if(clock.phase==='idle'||clock.phase==='finished')clock.duration=e.target.value;
});
async function adminRhythmPage(d){
 const requested=query().get('client'),client=requested?d.clients.find(c=>c.id===requested):d.clients[0];
 if(!client)return requested?empty('Client unavailable.','Choose a current client to review their week.',link('/admin/rhythm','Choose a client')):empty('A little space for their week.','Client records appear when someone joins.');
 const day=rhythmDay(),data=await api('/admin/rhythm/'+encodeURIComponent(client.id)+'?day='+encodeURIComponent(day));
 const checkin=d.checkins?.find(c=>c.user_id===client.id&&c.week===data.rhythm.week);
 const checkins=coachCheckinLink('all',client.id)+(checkin?'&checkin='+encodeURIComponent(checkin.id):'');
 return `<h2>The week behind <span class="serif">the numbers.</span></h2><div class="card">${form('rhythm-admin-day',select('client','Client',d.clients.map(c=>[c.id,c.name]),client.id)+field('day','Date in their week',day,'date','required'),'View week')}</div><h3>${esc(client.name)} · ${data.rhythm.week} to ${data.rhythm.to}</h3>${rhythmWeekSummary(data.rhythm)}${movementSummaryView(data.movement,client.name)}${movementEntries(data.movement)}${movementHistory(data.movement,client.id)}<div class="card"><h3>Their optional rhythm</h3>${data.rhythm.keys.map(key=>{const logs=data.rhythm.logs.filter(l=>l.habit===key&&l.completed);return `<p><strong>${esc(data.rhythm.options[key].title)}</strong> · ${logs.length} recorded moments<br><span class="micro">${logs.map(l=>l.day).join(' · ')||'No moments recorded this week.'}</span></p>`;}).join('')||'<p>No habits selected.</p>'}</div><div class="card"><h3>Their meal ideas</h3><p class="micro">Client-created plans; these do not replace your published assignments.</p>${data.planner.entries.map(e=>`<p><strong>${esc(e.snapshot.title)}</strong> · ${e.day} · ${esc(e.slot)} · ${e.quantity} servings${e.logged_at?' · Logged to diary':''}</p>`).join('')||'<p>No meals planned in this week.</p>'}</div><div class="actions">${link('/admin/nutrition?'+new URLSearchParams({client:client.id,day}),'Review diary for this day','secondary')}${link('/admin/fitness?client='+client.id,'Fitness progress','secondary')}${link(checkins,checkin?'Read this week’s check-in':'View this client’s check-ins','secondary')}</div>`;}
async function submitRhythmForm(k,b,f){if(['rhythm-plan-eaten','rhythm-plan','rhythm-plan-edit','rhythm-repeat'].includes(k)){
 const eaten=k==='rhythm-plan-eaten',repeat=k==='rhythm-repeat',editing=k==='rhythm-plan-edit';
 const path=eaten?'/planner/'+b.id+'/log':repeat?'/nutrition/repeat':editing?'/planner/'+b.id:'/planner';
 const payload=eaten?{version:Number(b.version),quantity:Number(b.quantity)}:{...b,quantity:Number(b.quantity),...(editing?{version:Number(b.version)}:{})};
 await saveFormTask(f,{write:()=>api(path,editing?'PUT':'POST',payload),destination:eaten?(location.hash.slice(1)||'/portal/planner'):(repeat?'/portal/nutrition?day=':'/portal/planner?day=')+encodeURIComponent(b.day),success:eaten||repeat?'Your portion is saved in your diary.':'Your meal is saved in the planner.',confirmation:(eaten||repeat?'Your diary entry':'Your planned meal')+' is saved. Your other edits are still here.',linkLabel:eaten||repeat?'View saved entry':'View saved planner',unconfirmed:eaten||repeat?'Meal save wasn’t confirmed. Check Food diary before trying again.':'Planner save wasn’t confirmed. Check Meal planner before trying again.'});return;
 }if(k==='rhythm-date'){navigate('/portal/planner?day='+b.day);return;}if(k==='rhythm-habit-date'){navigate('/portal/rhythm?day='+b.day);return;}if(k==='rhythm-admin-day'){navigate('/admin/rhythm?'+new URLSearchParams({client:b.client,day:b.day}));return;}if(k==='rhythm-preferences'){const fd=new FormData(f);await api('/profile','PUT',{name:session.user.name,profile_version:Number(b.profile_version),habit_keys:['move','colour','prep','wind_down','fluids'].filter(key=>fd.has('habit_'+key))});toast('Your rhythm, your way.');await render();return;}}
document.addEventListener('click',async e=>{
 if(e.target.closest('[data-shopping-jump]')){document.querySelector('#planner-shopping-title')?.focus();return;}
 if(e.target.closest('[data-planner-shop][aria-busy]')){e.preventDefault();return;}
 const filter=e.target.closest('[data-shopping-filter]');
 if(filter){filter.setAttribute('aria-pressed',String(filter.getAttribute('aria-pressed')!=='true'));updateShoppingList(filter.closest('.planner-shopping'));return;}
 const refresh=e.target.closest('[data-shopping-refresh]');
 if(refresh){await refreshShoppingList(refresh.closest('.planner-shopping'));return;}
 const next=e.target.closest('[data-cook-next]');if(next&&activeCook){const s=cookingState(activeCook);s.step=Math.max(0,Math.min(cookingSteps(activeCook.preparation).length,s.step+Number(next.dataset.cookNext)));document.querySelector('[data-cooking-body]').innerHTML=cookingBody(activeCook);document.querySelector('[data-cook-step]').focus({preventScroll:true});return;}
 const clockButton=e.target.closest('[data-clock-action]');if(clockButton){changeRhythmClock(clockButton);return;}
 const button=e.target.closest('[data-habit],[data-plan-log],[data-plan-delete],[data-recipe-surprise]');if(!button)return;
 if(button.dataset.recipeSurprise!==undefined){const links=[...document.querySelectorAll('.nutrition-recipe a[href*="/portal/recipe?"]')];if(links.length)location.hash=links[Math.floor(Math.random()*links.length)].hash;return;}
 if(button.dataset.planDelete){await removeRecordTask(button,{write:()=>api('/planner/'+button.dataset.planDelete,'DELETE',{version:Number(button.dataset.version)}),success:'Removed from your planner.',unconfirmed:'Removal was not confirmed. Check your meal planner before trying again.'});return;}
 button.disabled=true;if(button.dataset.habit){button.setAttribute('aria-busy','true');const state=button.querySelector('[data-habit-state]');if(state)state.textContent='Saving…';}try{if(button.dataset.habit){await api('/rhythm/habits','PUT',{habit:button.dataset.habit,day:button.dataset.day,version:Number(button.dataset.version),completed:button.dataset.completed==='true'});toast(button.dataset.completed==='true'?'A little moment, noted.':'Note removed. Your day is still yours.');}
 if(button.dataset.planLog){const panel=button.closest('[data-planned-meal]').querySelector('[data-portion-log]');panel.hidden=false;panel.innerHTML=form('rhythm-plan-eaten',`<input type="hidden" name="id" value="${esc(button.dataset.planLog)}"><input type="hidden" name="version" value="${button.dataset.version}">`+field('quantity','Servings I ate',1,'number','required min="0.01" max="100" step="0.01"')+`<p class="micro">${button.dataset.prepared} servings were prepared. Log only your own portion; this will mark this planned batch as logged.</p>`,'Add my portion to diary');panel.querySelector('input[name=quantity]').focus();button.disabled=false;return;}
 const key=button.dataset.habit;await render();if(key)document.querySelector('[data-habit="'+key+'"]')?.focus({preventScroll:true});
 }catch(error){toast(error.message);if(button.dataset.habit){const state=button.querySelector('[data-habit-state]');if(state)state.textContent=button.getAttribute('aria-pressed')==='true'?'Saved · tap to undo':'Tap to note';}}finally{button.disabled=false;button.removeAttribute('aria-busy');}
});
document.addEventListener('change',async e=>{
 if(e.target.matches('[data-cook-ingredient]')&&activeCook){const state=cookingState(activeCook),n=Number(e.target.dataset.cookIngredient);if(e.target.checked)state.ingredients.add(n);else state.ingredients.delete(n);document.querySelector('[data-cook-count]').textContent=state.ingredients.size+' ingredients ready';return;}
 if(e.target.matches('[data-cook-servings]')&&activeCook){const v=Number(e.target.value);if(!Number.isFinite(v)||v<0.25||v>100){e.target.setCustomValidity('Choose between 0.25 and 100 servings.');e.target.reportValidity();return;}e.target.setCustomValidity('');cookingState(activeCook).servings=v;document.querySelector('[data-cooking-body]').innerHTML=cookingBody(activeCook);document.querySelector('[data-cook-servings]').focus({preventScroll:true});return;}
 if(e.target.matches('[data-planner-shop]'))await saveShoppingItem(e.target);
});
