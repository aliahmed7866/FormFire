import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createContext,runInContext} from 'node:vm';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';

function ui(){
 const c=createContext({document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#/portal/checkins'},URLSearchParams,crypto:{randomUUID}});
 for(const file of ['experience.js','exercise-catalog-extra.js','exercise-catalog-expanded.js','exercise-catalog-functional.js','exercise-catalog.js','exercise-motion.js','plan-studio.js','daily-plan.js','enrichment.js','navigation.js','rhythm.js','client-experience.js','app.js'])runInContext(readFileSync(new URL('../public/'+file,import.meta.url),'utf8').replace(/\nrender\(\);\s*$/,'\n'),c);
 c.fixture={user:{id:'one',verified:true,role:'client',profile:{timezone:'Europe/London'}},requests:[{id:'service',kind:'coaching',active:1}],assignments:[],checkins:[]};
 return c;
}
test('Daily focus prioritises remaining training, limits visible items and keeps all saved logs reachable',()=>{
 const c=ui();c.items=Array.from({length:6},(_,index)=>({assignment:{id:'plan'},kind:index===4?'workout':'meal',index}));
 c.entries=[{assignment_id:'plan',item_kind:'meal',item_index:0,activity_date:'2026-09-30'}, {assignment_id:'plan',item_kind:'meal',item_index:1,activity_date:'2026-09-29'}];
 c.options={date:'2026-09-30'};
 const focus=JSON.parse(runInContext('JSON.stringify(dailyFocusItems(items,entries,options))',c));
 assert.deepEqual(focus.first.map(i=>i.index),[4,1,2]);assert.deepEqual(focus.more.map(i=>i.index),[3,5]);assert.deepEqual(focus.logged.map(i=>i.index),[0]);
 assert.equal(focus.first.length+focus.more.length+focus.logged.length,6);
});
test('Coach action reflects saved feedback, keeps unanswered requests first and handles local Sundays correctly',()=>{
 const c=ui();c.fixture.checkins=[{week:'2026-09-28',feedback:''}];
 const action=()=>JSON.parse(runInContext("JSON.stringify(clientCoachAction(fixture,'2026-10-04'))",c));
 assert.equal(action()[1],'Your check-in is saved.');
 c.fixture.checkins[0].feedback='Let’s find a manageable week.';assert.equal(action()[4],'Read feedback');
 c.fixture.requests.push({id:'reply-id',status:'awaiting_client_response'});assert.equal(action()[3],'/request/reply-id');
 c.fixture.requests=[];c.fixture.checkins=[];assert.equal(action()[3],'/portal/requests');
});
test('A saved check-in shows its real feedback and avoids offering a duplicate submission',()=>{
 const c=ui();c.location.hash='#/portal/checkins?week=2026-09-28';
 c.fixture.checkins=[{week:'2026-09-28',progress:'Enjoyed <script>food</script>',energy:3,notes:'<private>',measurements:'',feedback:'Try <a>this</a>'}];
 const html=runInContext('clientCheckinsPage(fixture)',c);
 assert.ok(html.includes('aria-label="Your saved check-in"'));assert.ok(!html.includes('data-form="checkin"'));
 assert.ok(html.includes('Try &lt;a&gt;this&lt;/a&gt;'));assert.ok(html.includes('&lt;private&gt;'));assert.ok(!html.includes('<script>'));
 assert.ok(html.includes('/portal/checkins?week=2026-09-21'));assert.ok(html.includes('class="reply"'));
 assert.ok(html.includes('<time datetime="2026-09-28">28 Sept 2026</time>')||html.includes('<time datetime="2026-09-28">28 Sep 2026</time>'));
 assert.ok(html.includes('data-selected-week="true"'));assert.ok(html.includes('Feedback ready'));
});
test('Check-in retains real form fields, offers optional disclosure and explains service activation',()=>{
 const c=ui();c.location.hash='#/portal/checkins?week=2026-09-28';
 const html=runInContext('clientCheckinsPage(fixture)',c);
 for(const name of ['week','progress','energy','notes','measurements'])assert.ok(html.includes(`name="${name}"`));
 assert.ok(html.includes('data-form="checkin"'));assert.ok(html.includes('class="checkin-options"'));
 c.fixture.requests=[];const inactive=runInContext('clientCheckinsPage(fixture)',c);assert.ok(!inactive.includes('data-form="checkin"'));assert.ok(inactive.includes('activates your coaching service'));
 c.location.hash='#/portal/checkins?week=2026-09-29';assert.match(runInContext('clientCheckinsPage(fixture)',c),/Monday[\s\S]+Open this week/);
 c.location.hash='#/portal/checkins?week=2026-02-30';assert.match(runInContext('clientCheckinsPage(fixture)',c),/Monday[\s\S]+Open this week/);
});
test('Publishing shortcut preselects only an eligible active request and never publishes automatically',()=>{
 const c=ui();c.location.hash='#/admin/plans?view=publish&request=second';
 c.crypto={randomUUID:()=> 'fixture-key'};c.data={requests:[{id:'first',kind:'coaching',active:1,client_name:'First',service_title:'Training'},{id:'second',kind:'coaching',active:1,client_name:'Second',service_title:'Meals'},{id:'paused',kind:'coaching',active:0,client_name:'Paused',service_title:'Training'}],templates:[{id:'template',title:'Reviewed plan',version:1,archived:0}],assignments:[]};
 let html=runInContext('planStudioPage(data)',c);assert.ok(html.includes('value="second" selected'));assert.ok(html.includes('type="submit"'));assert.ok(!html.includes('value="paused"'));
 c.location.hash='#/admin/plans?view=publish&request=paused';html=runInContext('planStudioPage(data)',c);assert.ok(!html.includes('value="paused"'));assert.ok(!html.includes('value="second" selected'));
});
test('Meal-only clients are invited to everyday movement without promising an assigned training programme',async()=>{
 const c=ui();c.localNutritionDay=()=> '2026-09-30';c.fitnessGoalNames={wellbeing:'General fitness'};
 c.fixture.assignments=[{id:'meal-plan',request_id:'service',kind:'meal',version:1,snapshot:{meals:[]}}];
 runInContext("session={user:fixture.user};api=async path=>path.startsWith('/rhythm')?{keys:[],options:{},logs:[],summary:{workouts:0,diary_days:0,habit_moments:0,energy:null,energy_days:0,sleep:null}}:{entries:[]}",c);
 let html=await runInContext('rhythmHome(fixture)',c);assert.ok(html.includes('Movement that feels like you.'));assert.ok(!html.includes('saved workout notes'));
 const actions=html.match(/<nav class="everyday-links"[^>]*>([\s\S]*?)<\/nav>/)?.[1]||'';
 const destinations=[...actions.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)].map(match=>match[1]);
 assert.deepEqual(destinations,['#/portal/movement','#/plan/meal-plan','#/portal/checkins'],'The three primary choices point to movement, food and support');
 const illustrations=actions.match(/<(?:svg|img)\b[^>]*>/g)||[];
 assert.equal(illustrations.length,3,'Each choice retains its decorative illustration');
 for(const illustration of illustrations){
  assert.doesNotMatch(illustration,/tabindex=/,'Decorative illustrations do not add keyboard stops');
  if(illustration.startsWith('<svg'))assert.match(illustration,/focusable="false"/);
  else assert.match(illustration,/\balt=""/,'Illustrated links already have visible names');
 }
 c.fixture.assignments.push({id:'training-plan',request_id:'service',kind:'training',version:1,snapshot:{workouts:[]}});
 html=await runInContext('rhythmHome(fixture)',c);assert.ok(html.includes('Your guidance from Alex.'));
});
test('Check-in starts with writing, asks for energy explicitly, and keeps older feedback reachable',()=>{
 const c=ui();c.location.hash='#/portal/checkins?week=2026-09-28';
 c.fixture.checkins=Array.from({length:5},(_,i)=>({id:'week'+i,week:['2026-09-21','2026-09-14','2026-09-07','2026-08-31','2026-08-24'][i],progress:'Saved week '+i,energy:3,notes:'',measurements:'',feedback:'Reply '+i}));
 let html=runInContext('clientCheckinsPage(fixture)',c);
 assert.ok(html.indexOf('data-form="checkin"')<html.indexOf('class="card checkin-history"'));
 assert.ok(html.includes('<select name="energy" required>'));
 assert.match(html,/<option value="" selected>Choose how it felt<\/option>/);
 assert.ok(html.includes('week=2026-08-24'));assert.ok(!html.includes('Reply 4'));
 c.location.hash='#/portal/checkins?week=2026-08-24';html=runInContext('clientCheckinsPage(fixture)',c);
 assert.ok(!html.includes('data-form="checkin"'));assert.ok(html.includes('Reply 4'));assert.ok(!html.includes('Reply 0'));
 assert.ok(html.includes('Back to this week'));
 assert.equal((html.match(/data-selected-week="true"/g)||[]).length,1,'Only the chosen historical week receives the selected treatment');
 assert.match(html,/<article class="card checkin-history" data-selected-week="true">[\s\S]*?datetime="2026-08-24"/);
});

test('Check-in week navigation moves both ways through earlier weeks without offering a future week',()=>{
 const c=ui();c.checkinMonday=()=> '2026-09-28';
 let html=runInContext('clientCheckinsPage(fixture)',c);
 assert.match(html,/aria-label="Check-in weeks"/);assert.ok(html.includes('Previous week'));assert.ok(!html.includes('Next week'));
 c.location.hash='#/portal/checkins?week=2026-09-21';html=runInContext('clientCheckinsPage(fixture)',c);
 assert.ok(html.includes('week=2026-09-14'));assert.ok(html.includes('week=2026-09-28'));
 assert.ok(html.includes('Next week'));assert.ok(html.includes('Back to this week'));
 assert.equal((html.match(/aria-label="Check-in weeks"/g)||[]).length,1);
 c.fixture.requests=[];html=runInContext('clientCheckinsPage(fixture)',c);assert.ok(!html.includes('aria-label="Check-in weeks"'));
});


test('Today uses actual activity for training completion and previews the next scheduled session',()=>{
 const c=ui();c.fixture.assignments=[{id:'training',request_id:'service',kind:'training',version:1,snapshot:{workouts:[{day:'Monday',name:'Fictional strength session'}]}}];
 c.records=[];let action=runInContext("clientTrainingAction(fixture,'2026-09-28',records)",c);
 assert.equal(action[1],'Fictional strength session');assert.equal(action[4],'Open my session');assert.match(action[3],/date=2026-09-28&zone=Europe%2FLondon&item=training-workout-0$/);
 c.records=[{assignment_id:'training',item_kind:'workout',item_index:0,activity_date:'2026-09-28'}];
 action=runInContext("clientTrainingAction(fixture,'2026-09-28',records)",c);assert.equal(action[1],'Your training is logged.');
 action=runInContext("clientTrainingAction(fixture,'2026-09-28',null)",c);assert.equal(action[1],'Your training, ready to open.');assert.match(action[2],/couldn’t check/);
 action=runInContext("clientTrainingAction(fixture,'2026-09-29',records)",c);assert.match(action[2],/Fictional strength session/);assert.match(action[3],/date=2026-10-05/);
 c.fixture.assignments[0].snapshot.workouts[0].day='Any day';action=runInContext("clientTrainingAction(fixture,'2026-09-29',records)",c);assert.equal(action[4],'Open my session');assert.match(action[3],/item=training-workout-0$/);
});
test('Food choices honour assigned meal guidance and personal planner records without logging anything',()=>{
 const c=ui();c.fixture.assignments=[{id:'meals',request_id:'service',kind:'meal',version:1,snapshot:{meals:[{day:'Monday',slot:'Lunch',recipe:{title:'Fictional lunch'}}]}}];
 let action=runInContext("clientFoodAction(fixture,'2026-09-28',{entries:[]},[])",c);assert.equal(action[1],'Fictional lunch');assert.match(action[3],/^\/plan\/meals\?part=/);
 action=runInContext("clientFoodAction(fixture,'2026-09-28',{entries:[{id:'planned-lunch',day:'2026-09-28',snapshot:{title:'My planned lunch'}}]},[])",c);assert.equal(action[1],'My planned lunch');assert.equal(action[3],'/portal/planner?day=2026-09-28&meal=planned-lunch');
 c.records=[{assignment_id:'meals',item_kind:'meal',item_index:0,activity_date:'2026-09-28'}];
 action=runInContext("clientFoodAction(fixture,'2026-09-28',{entries:[{day:'2026-09-28',logged_at:'saved'}]},records)",c);assert.equal(action[3],'/portal/nutrition?day=2026-09-28');
});
test('Home remains useful during partial loading failure and never labels unavailable records empty',async()=>{
 const c=ui();c.localNutritionDay=()=> '2026-09-30';c.fitnessGoalNames={wellbeing:'General fitness'};
 c.fixture.assignments=[{id:'training',request_id:'service',kind:'training',version:1,snapshot:{workouts:[{day:'Wednesday',name:'Test session'}]}}];
 runInContext("session={user:fixture.user};api=async()=>{throw Object.assign(Error('Connection unavailable'),{status:503})}",c);
 const html=await runInContext('rhythmHome(fixture)',c);
 assert.match(html,/couldn’t load your habits, your meal planner, today’s saved activity/);assert.match(html,/data-action="retry-page"/);assert.match(html,/Your training, ready to open/);assert.doesNotMatch(html,/0.*workouts recorded/);assert.match(html,/Your habits couldn’t be loaded/);
 runInContext("api=async()=>{throw Object.assign(Error('Sign in again'),{status:401})}",c);await assert.rejects(()=>runInContext('rhythmHome(fixture)',c),/Sign in again/);
});
test('Older feedback remains reachable and personalised plans precede optional programmes',()=>{
 const c=ui();c.fixture.checkins=[{week:'2026-09-21',feedback:'A private response'}];
 let html=runInContext("clientLatestFeedback(fixture,'2026-09-28')",c);assert.match(html,/week=2026-09-21/);assert.doesNotMatch(html,/A private response/,'The card links to feedback without repeating private text');
 c.fixture.checkins.push({week:'2026-09-28',feedback:'Current response'});html=runInContext("clientLatestFeedback(fixture,'2026-09-28')",c);assert.equal(html,'');
 html=runInContext('clientPlans(fixture)',c);assert.ok(html.indexOf('Made for your week.')<html.indexOf('Explore optional training programmes'));assert.match(html,/<details class="card client-programme-discovery">/);
});


test('Daily calendar and check-in fallback agree with the account-free nutrition day',()=>{
 const c=ui();runInContext("session={user:{profile:{}}}",c);
 assert.equal(runInContext('dailyOptions().timezone',c),'Europe/London');
 assert.equal(runInContext("checkinMonday(undefined,new Date('2026-09-27T23:30:00Z'))",c),'2026-09-28');
 assert.equal(runInContext("checkinMonday('America/Los_Angeles',new Date('2026-09-27T23:30:00Z'))",c),'2026-09-21');
 c.location.hash='#/portal/today?zone=Pacific/Auckland';assert.equal(runInContext('dailyOptions().timezone',c),'Pacific/Auckland');
 c.fixture.user.profile={};c.fixture.assignments=[{id:'training',request_id:'service',kind:'training',version:1,snapshot:{workouts:[{day:'Monday',name:'A planned session'}]}}];
 const action=runInContext("clientTrainingAction(fixture,'2026-09-29',[])",c);assert.match(action[3],/zone=Europe%2FLondon/);
});
test('Flexible training completion respects the exact day, item and latest active version',()=>{
 const c=ui();c.fixture.assignments=[{id:'old',request_id:'service',kind:'training',version:1,snapshot:{workouts:[{day:'Any day',name:'Old session'}]}},{id:'latest',request_id:'service',kind:'training',version:2,snapshot:{workouts:[{day:'Any day',name:'Session one'},{day:'Flexible',name:'Session two'}]}}];
 c.records=[{assignment_id:'old',item_kind:'workout',item_index:0,activity_date:'2026-09-29'},{assignment_id:'latest',item_kind:'workout',item_index:0,activity_date:'2026-09-29'},{assignment_id:'latest',item_kind:'workout',item_index:1,activity_date:'2026-09-28'}];
 let action=runInContext("clientTrainingAction(fixture,'2026-09-29',records)",c);assert.equal(action[4],'Choose a session');
 c.records.push({assignment_id:'latest',item_kind:'workout',item_index:1,activity_date:'2026-09-29'});action=runInContext("clientTrainingAction(fixture,'2026-09-29',records)",c);assert.equal(action[1],'Your flexible training is logged.');
 c.fixture.requests[0].active=0;action=runInContext("clientTrainingAction(fixture,'2026-09-29',records)",c);assert.equal(action[3],'/portal/movement');
});
