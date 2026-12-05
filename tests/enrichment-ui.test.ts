import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createContext, runInContext } from 'node:vm';
import { readFileSync } from 'node:fs';
function ui() {
  const c=createContext({document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#/admin/requests'},URLSearchParams});
  for(const file of ['plan-studio.js','daily-plan.js','enrichment.js','navigation.js','app.js'])runInContext(readFileSync(new URL('../public/'+file,import.meta.url),'utf8').replace(/\nrender\(\);\s*$/,'\n'),c);
  return c;
}
test('Dashboard directs waiting clients to their conversation and excludes paused/old plans',()=>{
  const c=ui();c.d={user:{verified:true},requests:[{id:'active',active:1,status:'approved'},{id:'paused',active:0,status:'approved'}],assignments:[{id:'old',request_id:'active',kind:'meal',version:1},{id:'current',request_id:'active',kind:'meal',version:2},{id:'paused-plan',request_id:'paused',kind:'training',version:1}]};
  assert.equal(runInContext('currentActivePlans(d).length',c),1);
  assert.equal(runInContext('clientNextStep(d)[2]',c),'/portal/today');
  (c.d as any).requests[0].status='awaiting_client_response';assert.equal(runInContext('clientNextStep(d)[2]',c),'/request/active');
  (c.d as any).requests[0].status='approved';(c.d as any).requests[0].active=0;
  assert.equal(runInContext('clientNextStep(d)[2]',c),'/portal/requests');
  (c.d as any).user.verified=false;assert.equal(runInContext('clientNextStep(d)[2]',c),'/verify');
});
test('Request guidance keeps review, activation and booking confirmation separate',()=>{
 const c=ui();c.r={kind:'coaching',status:'approved',active:0};
 assert.match(runInContext('requestNextStep(r,true)',c),/explicitly choose Activate service/);
 assert.match(runInContext('requestNextStep(r,false)',c),/once the package and onboarding are agreed/);
 c.r={kind:'chef',status:'approved',booking_status:'accepted'};
 assert.match(runInContext('requestNextStep(r,false)',c),/confirm the booking once/);
 c.r={kind:'coaching',status:'withdrawn',active:0};assert.match(runInContext('requestNextStep(r,false)',c),/request is closed/);
});
test('Client request actions distinguish proposal, question, active service and closed records',()=>{
 const c=ui();
 const statuses=['submitted','under_review','awaiting_client_response','approved','withdrawn','declined'];
 const bookings=['enquiry','proposed','accepted','confirmed','cancelled'];
 for(const status of statuses)for(const booking_status of bookings){
  c.r={kind:'chef',status,booking_status};
  const state=JSON.parse(runInContext('JSON.stringify(clientRequestState(r))',c));
  const closed=['withdrawn','declined'].includes(status);
  assert.equal(state.group,closed?'closed':booking_status==='proposed'||(booking_status==='enquiry'&&status==='awaiting_client_response')?'attention':'current',status+' / '+booking_status);
  if(!closed&&booking_status==='accepted')assert.match(state.copy,/still needs to confirm/);
  if(!closed&&booking_status==='cancelled')assert.match(state.copy,/cancelled/);
 }
 c.r={kind:'coaching',status:'approved',active:0};
 assert.match(runInContext('clientRequestState(r).copy',c),/not currently active/);
 c.r={kind:'coaching',status:'approved',active:1};assert.match(runInContext('clientRequestState(r).copy',c),/coaching is active/);
 c.r={kind:'coaching',status:'awaiting_client_response',active:0};assert.equal(runInContext('clientRequestState(r).group',c),'attention');
});
test('Starting a request respects portfolio and paused public-service availability',()=>{
 const c=ui();
 for(const mode of ['portfolio','business'])for(const availability of ['open','maintenance','break']){
  c.settings={website:{mode},availability:{mode:availability}};runInContext('session=settings',c);
  const html=runInContext('clientRequestStartAction()',c);
  assert.match(html,mode==='business'&&availability==='open'?/#\/work/:/#\/portal\/contact/);
 }
});
test('Request groups keep every saved record reachable once without changing saved ordering',()=>{
 const c=ui();
 c.requests=[['new','submitted','coaching',''],['old','withdrawn','coaching',''],['question','awaiting_client_response','coaching',''],['proposal','approved','chef','proposed'],['cancelled','awaiting_client_response','chef','cancelled']].map(([id,status,kind,booking_status])=>({id,status,kind,booking_status,service_title:'<img src=x onerror=alert(1)>',created_at:'2026-12-05 08:00:00'}));
 const before=JSON.stringify(c.requests),html=runInContext('clientRequestsPage(requests)',c);
 assert.equal(JSON.stringify(c.requests),before);
 for(const r of c.requests as any[])assert.equal(html.split('data-client-request="'+r.id+'"').length,2,r.id);
 assert.ok(html.indexOf('data-client-request="question"')<html.indexOf('data-client-request="new"'));
 assert.ok(html.indexOf('data-client-request="question"')<html.indexOf('data-client-request="proposal"'));
 assert.match(html,/<details class="client-request-history" ><summary>Closed requests \(1\)/);
 assert.ok(html.includes('&lt;img'));assert.ok(!html.includes('<img'));
 c.requests=(c.requests as any[]).filter(r=>r.id==='old');assert.match(runInContext('clientRequestsPage(requests)',c),/client-request-history" open/);
 c.requests=[];assert.match(runInContext('clientRequestsPage(requests)',c),/Your requests will appear here/);
});
test('Shopping escapes list content, keeps duplicate lines distinct and shows saved state',()=>{
  const c=ui();c.list={assignment_id:'id',title:'<svg onload=evil()>',version:2,items:['<img src=x onerror=evil()>','Rice 200g','Rice 200g'],purchased:[1],revision:3,is_demo:true};
  const html=runInContext('shoppingCard(list)',c);
  // Trusted decorative SVG arrows are allowed; user-provided markup stays text.
  assert.match(html,/<h3>&lt;svg onload=evil\(\)&gt;<\/h3>/);assert.doesNotMatch(html,/<(?:svg|img)\b[^>]*\bon(?:load|error)\s*=/i);assert.ok(!html.includes('<img'));assert.ok(html.includes('&lt;img'));assert.ok(html.includes('1 of 3 picked up'));assert.ok(html.includes('data-shopping-item="1" checked'));assert.ok(html.includes('data-shopping-item="2" '));assert.ok(html.includes('data-revision="3"'));assert.ok(html.includes('Starter example'));
});
test('Inbox composes search and filters without treating awaiting clients or approved requests as ready for review',()=>{
  const c=ui();c.r={client_name:'Taylor <script>',service_title:'Training + good food',status:'under_review',kind:'coaching'};
  assert.equal(runInContext("inboxMatches(r,'tAyLoR','attention','coaching')",c),true);
  assert.equal(runInContext("inboxMatches(r,'FOOD','','')",c),true);
  assert.equal(runInContext("inboxMatches(r,'food Taylor','','coaching')",c),true);
  assert.equal(runInContext("inboxMatches(r,'Taylor','','chef')",c),false);
  assert.equal(runInContext("inboxMatches({...r,status:'awaiting_client_response'},'','attention','')",c),false);
  assert.equal(runInContext("inboxMatches({...r,status:'approved'},'','attention','')",c),false);
  c.d={requests:[{...(c.r as any),created_at:'2026-09-17 10:00:00',id:'request'}],checkins:[{feedback:''},{feedback:'Thanks'}]};
  const html=runInContext('adminInbox(d)',c);assert.ok(html.includes('&lt;script&gt;'));assert.ok(html.includes('Find a client or service'));assert.ok(html.includes('Check-ins without feedback'));
});
test('Shopping avoids fetching private lists for admin or unverified accounts',async()=>{
  const c=ui();runInContext("api=async()=>{throw Error('unexpected fetch')}",c);
  assert.match(await runInContext("shoppingPage({user:{role:'admin',verified:true}})",c),/belong to clients/);
  assert.match(await runInContext("shoppingPage({user:{role:'client',verified:false}})",c),/Verify your account/);
});
test('Recipe preparation view preserves servings, personal notes and substitutions',async()=>{
  const c=ui();c.d={user:{role:'client',verified:true},requests:[{id:'r',active:1}],assignments:[{id:'a',request_id:'r',kind:'meal',version:1,title:'Your week',snapshot:{meals:[{day:'Monday',slot:'Lunch',servings:'One bowl',notes:'Your agreed note',recipe:{id:'recipe',title:'Lunch',portions:'Two bowls',ingredients:'Rice',preparation:'Step one\nStep two',substitutions:'Agreed alternative'}}]}}]};
  runInContext("api=async()=>({lists:[{assignment_id:'a',version:1,title:'Your week',items:['Rice'],purchased:[],revision:0}]})",c);
  const html=await runInContext('shoppingPage(d)',c);
  for(const value of ['One bowl','Two bowls','Your agreed note','Agreed alternative','Step one','Step two'])assert.ok(html.includes(value),value);
});
