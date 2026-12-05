import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';

function ui() {
 const c=createContext({document:{addEventListener(){}},session:{user:{profile:{}}},console});
 runInContext(`function esc(v){return String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');} function dateShift(day,n){const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}`,c);
 runInContext(readFileSync(new URL('../public/rhythm.js',import.meta.url),'utf8'),c);
 return c;
}

test('Small-win stamps reflect saved weekly moments without rewarding duplicate logs or quantities',()=>{
 const c=ui();c.client={user:{profile:{}},checkins:[{week:'2026-11-30'}]};
 c.rhythm={logs:[{day:'2026-12-01',habit:'move',completed:1},{day:'2026-12-02',habit:'move',completed:1},{day:'2026-12-03',habit:'prep',completed:1},{day:'2026-12-04',habit:'wind_down',completed:1}],summary:{workouts:9,diary_days:7,habit_moments:12}};
 const html=runInContext("clientSmallWins(client,rhythm,'2026-12-05')",c);
 assert.equal((html.match(/<li>/g)||[]).length,3);
 for(const title of ['Made space to reflect','A moment of movement','Made space for yourself'])assert.equal(html.split(title).length-1,1);
 const visible=html.replace(/<[^>]*>/g,'');assert.ok(!visible.includes('9'));assert.ok(!visible.includes('12'));assert.ok(!visible.includes('calorie'));assert.ok(!visible.includes('weight'));
 assert.match(html,/no streak to protect and no set to complete/);
 assert.match(html,/data-home-section="small-wins"/);
});

test('Old, future, undone or absent records cannot create small-win stamps',()=>{
 const c=ui();c.client={user:{profile:{}},checkins:[{week:'2026-11-23'}]};
 c.rhythm={logs:[{day:'2026-11-29',habit:'move',completed:1},{day:'2026-12-06',habit:'prep',completed:1},{day:'2026-12-03',habit:'wind_down',completed:0},{day:'2026-12-03',habit:'colour',completed:1}],summary:{workouts:0,diary_days:7,habit_moments:1}};
 let html=runInContext("clientSmallWins(client,rhythm,'2026-12-05')",c);
 assert.ok(!html.includes('<li>'));assert.match(html,/Choose what fits your week/);
 html=runInContext("clientSmallWins(client,null,'2026-12-05')",c);
 assert.match(html,/activity moments couldn’t load/);assert.ok(!html.includes('<li>'));
});

test('Quiet preference hides the collection while habit controls retain clear saved state and keyboard semantics',()=>{
 const c=ui();c.client={user:{profile:{show_milestones:false}},checkins:[{week:'2026-11-30'}]};
 assert.equal(runInContext("clientSmallWins(client,null,'2026-12-05')",c),'');
 c.session.user.profile.show_milestones=false;
 c.habits={day:'2026-12-05',today:'2026-12-05',keys:['move'],options:{move:{title:'Make room to move',copy:'An activity you enjoy.'}},logs:[{day:'2026-12-05',habit:'move',completed:1,version:4}]};
 const html=runInContext('habitTiles(habits)',c);
 assert.match(html,/data-quiet="true"/);assert.match(html,/type="button"/);assert.match(html,/aria-pressed="true"/);assert.match(html,/data-completed="false"/);assert.match(html,/data-version="4"/);assert.match(html,/Saved · tap to undo/);assert.match(html,/aria-hidden="true"/);
 c.habits.day='2026-12-06';assert.match(runInContext('habitTiles(habits)',c),/disabled/);
});

test('A reflection stays visible when optional activity reads fail, and quiet preference can be re-enabled',()=>{
 const c=ui();c.client={user:{profile:{show_milestones:true}},checkins:[{week:'2026-11-30'}]};
 let html=runInContext("clientSmallWins(client,null,'2026-12-05')",c);
 assert.equal((html.match(/<li>/g)||[]).length,1);assert.match(html,/Made space to reflect/);assert.match(html,/activity moments couldn’t load/);
 c.client.user.profile.show_milestones=false;assert.equal(runInContext("clientSmallWins(client,null,'2026-12-05')",c),'');
 c.client.user.profile.show_milestones=true;html=runInContext("clientSmallWins(client,null,'2026-12-05')",c);assert.match(html,/Made space to reflect/);
});

test('Coach cards preserve the submitted focus and graphical answers alongside feedback and the previous reflection',()=>{
 const c=createContext({document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#/admin/checkins'},URLSearchParams});
 for(const file of ['coach-workspace.js','checkin-journey.js','app.js'])runInContext(readFileSync(new URL('../public/'+file,import.meta.url),'utf8').replace(/\nrender\(\);\s*$/,'\n'),c);
 c.d={clients:[{id:'client-a',name:'Client A',profile:{fitness_goal:'strength',goals:'Current strength goal'}}],requests:[],assignments:[],checkins:[
  {id:'current',user_id:'client-a',client_name:'Client A',week:'2026-11-30',energy:3,progress:'A changing week.',notes:'Can we adapt my next step?',feedback:'',reflection:{version:1,goal:{id:'wellbeing',label:'This week’s saved focus'},answers:[{id:'goal_reflection',question:'How did it feel?',choice_id:'mixed',label:'Some room to adjust <script>alert(1)</script>'}]}},
  {id:'previous',user_id:'client-a',week:'2026-11-23',energy:4,progress:'Found something that helped.',feedback:'Keep making room for rest.',reflection:{version:1,goal:{id:'maintenance',label:'Previous saved focus'},answers:[{id:'next_step',question:'One small step?',choice_id:'keep',label:'Keep what works'}]}}
 ]};
 const html=runInContext('coachCheckinCard(d.checkins[0],d)',c);
 assert.match(html,/This week’s saved focus/);assert.match(html,/Previous saved focus/);assert.match(html,/Current strength goal/);
 assert.match(html,/How did it feel\?/);assert.match(html,/Keep what works/);assert.match(html,/Some room to adjust &lt;script&gt;alert\(1\)&lt;\/script&gt;/);assert.ok(!html.includes('<script>'));
 assert.match(html,/data-form="feedback"/);assert.match(html,/<textarea name="feedback" required><\/textarea>/);assert.match(html,/Can we adapt my next step\?/);assert.match(html,/Keep making room for rest\./);
 c.d.checkins[0].reflection=null;c.d.checkins[1].reflection=null;assert.ok(!runInContext('coachCheckinCard(d.checkins[0],d)',c).includes('checkin-choice-summary'));
});
