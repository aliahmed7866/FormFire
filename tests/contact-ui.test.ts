import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
const script=readFileSync(new URL('../public/contact.js',import.meta.url),'utf8');
test('Contact cards escape copy, disclose external navigation and send no client-data prefill',()=>{
 const c=createContext({Intl,Date});runInContext(`const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));`,c);runInContext(script,c);
 const html=runInContext(`contactCards({channels:[{kind:'whatsapp',label:'Chat on WhatsApp',address:'+447700900123',url:'https://wa.me/447700900123'}],response_note:'<img src=x onerror=alert(1)>'})`,c);
 assert.match(html,/rel="noopener noreferrer"/);assert.match(html,/referrerpolicy="no-referrer"/);assert.match(html,/opens an external app or new tab/);assert.match(html,/&lt;img/);assert.ok(!html.includes('<img'));assert.ok(!html.includes('?text='));
});
test('Request handoff is optional and only prepares a fixed greeting after an explicit link click',()=>{
 const c=createContext({Intl,Date});runInContext(`const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));`,c);runInContext(script,c);
 c.contact={channels:[{kind:'whatsapp',label:'Chat on WhatsApp',address:'+447700900123',url:'https://wa.me/447700900123'}],response_note:'Reply hours: <script>private</script>',answers:'PRIVATE_HEALTH_ANSWER',name:'PRIVATE_CLIENT_NAME',token:'PRIVATE_AUTH_TOKEN'};
 const html=runInContext('requestContactHandoff(contact)',c),href=html.match(/href="([^"]+)"/)?.[1];
 assert.ok(href);const url=new URL(href.replaceAll('&amp;','&'));
 assert.equal(url.origin,'https://wa.me');assert.equal(url.pathname,'/447700900123');
 assert.deepEqual([...url.searchParams.keys()],['text']);
 assert.equal(url.searchParams.get('text'),'Hi Alex, I have sent an enquiry through FORM & FIRE. Can we talk about the next steps?');
 assert.doesNotMatch(html,/PRIVATE_HEALTH_ANSWER|PRIVATE_CLIENT_NAME|PRIVATE_AUTH_TOKEN|<script>|onclick=/);
 assert.match(html,/&lt;script&gt;/);assert.match(html,/nothing is sent automatically/);assert.match(html,/Save agreed changes in the request record/);assert.match(html,/messages are not copied into the app/);
 assert.match(html,/rel="noopener noreferrer"/);assert.match(html,/referrerpolicy="no-referrer"/);
 assert.equal(runInContext('requestContactHandoff(contact,{closed:true})',c),'');
 assert.equal(runInContext('requestContactHandoff(null)',c),'');
 assert.equal(runInContext('requestContactHandoff({channels:[]})',c),'');
 assert.equal(runInContext("requestContactHandoff({channels:[{kind:'instagram',url:'https://www.instagram.com/demo_alex/'}]})",c),'');
});
test('Outbound contact helpers do not render unexpected hosts, credentials, extra paths or supplied query data',()=>{
 const c=createContext({Intl,Date});runInContext('const esc=v=>String(v??"");',c);runInContext(script,c);
 for(const url of ['javascript:alert(1)','https://wa.me.evil.test/447700900123','https://user@wa.me/447700900123','https://wa.me/447700900123?text=private','https://wa.me/447700900123/extra','https://wa.me/447700900123#private','https://wa.me/447700900123\n']){
  c.contact={channels:[{kind:'whatsapp',url}]};
  assert.equal(runInContext('requestContactHandoff(contact)',c),'',url);
  assert.doesNotMatch(runInContext('contactCards(contact)',c),/href=/,url);
 }
});
test('Check-in default week follows the client time zone at Sunday/Monday boundaries',()=>{
 const c=createContext({Intl,Date,document:{addEventListener(){}}});runInContext(readFileSync(new URL('../public/daily-plan.js',import.meta.url),'utf8'),c);
 assert.equal(runInContext(`checkinMonday('America/Los_Angeles',new Date('2026-09-28T00:30:00Z'))`,c),'2026-09-21');
 assert.equal(runInContext(`checkinMonday('Europe/London',new Date('2026-09-28T00:30:00Z'))`,c),'2026-09-28');
 assert.equal(runInContext(`checkinMonday('Pacific/Auckland',new Date('2026-09-27T12:30:00Z'))`,c),'2026-09-28');
});

test('Request records preserve old updates, disclose shared visibility and keep the editor secondary',()=>{
 const c=createContext({Intl,Date});
 runInContext(`const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));const stamp=v=>v;const link=(href,title)=>'<a href="#'+href+'">'+title+'</a>';const area=(name,title)=>'<label>'+title+'<textarea name="'+name+'"></textarea></label>';const form=(kind,content,title)=>'<form data-form="'+kind+'">'+content+'<button>'+title+'</button></form>';`,c);
 runInContext(script,c);
 c.record={id:'request-1',status:'under_review',replies:[{name:'Sam <script>',role:'client',body:'Agreed <change>',created_at:'2026-10-27'}]};
 c.contact={channels:[{kind:'whatsapp',url:'https://wa.me/447700900123'}]};
 let html=runInContext('requestRecordPanel(record,false,contact)',c);
 assert.match(html,/Request record/);assert.match(html,/Continue on WhatsApp/);assert.match(html,/Sam &lt;script&gt;/);assert.match(html,/Agreed &lt;change&gt;/);
 assert.match(html,/<details class="request-update-editor"><summary>Add a request update/);
 assert.match(html,/Shared with Alex/);assert.match(html,/does not send a WhatsApp message/);assert.match(html,/Save update/);
 html=runInContext('requestRecordPanel(record,true,contact)',c);
 assert.doesNotMatch(html,/wa\.me/);assert.match(html,/visible to the client/);
 c.record.status='withdrawn';html=runInContext('requestRecordPanel(record,false,contact)',c);
 assert.doesNotMatch(html,/data-form="reply"|wa\.me/);assert.match(html,/Agreed &lt;change&gt;/);
 c.record.status='submitted';c.record.replies=[];html=runInContext('requestRecordPanel(record,false,null)',c);
 assert.match(html,/Contact Alex/);assert.match(html,/No updates recorded yet/);assert.match(html,/data-form="reply"/);
});

function recordUi(){
 const c=createContext({Intl,Date});
 runInContext(`const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));const stamp=v=>v;const link=(href,title)=>'<a href="#'+href+'">'+title+'</a>';const area=(name,title)=>'<label>'+title+'<textarea name="'+name+'"></textarea></label>';const form=(kind,content,title)=>'<form data-form="'+kind+'">'+content+'<button>'+title+'</button></form>';`,c);
 runInContext(script,c);return c;
}
test('Request records keep the latest three updates visible without losing or mutating earlier records',()=>{
 const c=recordUi();
 const replies=Array.from({length:7},(_,i)=>({id:'reply-'+i,name:i===6?'Sam <script>':'Alex',role:i%2?'admin':'client',body:'Unique update '+i+(i===0?' <img src=x>':''),created_at:'2026-12-05 10:00:00'}));
 c.record={id:'r',status:'awaiting_client_response',replies};
 const before=JSON.stringify(replies),html=runInContext('requestRecordPanel(record,false,null)',c);
 const visible=html.match(/<div class="request-latest-updates">([\s\S]*?)<\/div>/)?.[1]||'';
 assert.deepEqual([...visible.matchAll(/Unique update (\d+)/g)].map(m=>Number(m[1])),[6,5,4]);
 const earlier=html.match(/<details class="request-earlier-updates">([\s\S]*?)<\/details>/)?.[1]||'';
 assert.match(earlier,/Earlier updates \(4\)/);
 assert.deepEqual([...earlier.matchAll(/Unique update (\d+)/g)].map(m=>Number(m[1])),[3,2,1,0]);
 assert.equal((html.match(/class="reply"/g)||[]).length,7);
 assert.ok(html.indexOf('request-update-editor')<html.indexOf('request-earlier-updates'),'The update editor precedes older history');
 assert.equal(JSON.stringify(replies),before,'Reading the record does not reorder its source data');
 assert.match(html,/Sam &lt;script&gt;/);assert.match(html,/&lt;img src=x&gt;/);assert.doesNotMatch(html,/<script>|<img/);
 assert.match(html,/Latest first/);assert.match(html,/Shared with Alex/);
});
test('Short, closed and cancelled request histories retain the right update controls',()=>{
 const c=recordUi();
 for(const count of [0,1,2,3]){
  c.record={id:'r',status:'approved',kind:'chef',booking_status:'cancelled',replies:Array.from({length:count},(_,i)=>({name:'Sam',body:'Update '+i,created_at:'2026-12-05'}))};
  const html=runInContext('requestRecordPanel(record,false,null)',c);
  assert.doesNotMatch(html,/request-earlier-updates/);assert.equal((html.match(/class="reply"/g)||[]).length,count);
  assert.match(html,/data-form="reply"/,'Cancelled bookings still permit agreed updates');
  if(!count)assert.match(html,/No updates recorded yet/);
 }
 for(const status of ['withdrawn','declined']){
  c.record={id:'r',status,replies:Array.from({length:5},(_,i)=>({name:'Sam',body:'Saved '+i,created_at:'2026-12-05'}))};
  const html=runInContext('requestRecordPanel(record,false,null)',c);
  assert.doesNotMatch(html,/data-form="reply"|request-update-editor/);assert.equal((html.match(/class="reply"/g)||[]).length,5);assert.match(html,/Earlier updates \(2\)/);
 }
});
test('Signed-in Contact keeps coaching records reachable across public modes and only exposes configured channels',async()=>{
 const c=recordUi();
 runInContext(`const isPortfolio=()=>session.website.mode==='portfolio';const diningVisible=()=>session.website.dining===true;const shell=content=>'<main>'+content+'</main>';const intro=(eyebrow,title,copy)=>'<h1>'+title+'</h1><p>'+copy+'</p>';const copyHeading=copy=>copy;const diningInvitation=()=>'<p>Public dining invitation</p>';const api=async()=>contact;`,c);
 c.websiteCopy={folio_contact_heading:'Portfolio heading',folio_contact_intro:'Portfolio introduction',business_contact_heading:'Business heading',business_contact_intro:'Business introduction'};
 c.contact={channels:[{kind:'whatsapp',address:'+447700900123',label:'Chat on WhatsApp',url:'https://wa.me/447700900123'}],response_note:'Alex’s saved reply note'};
 for(const mode of ['portfolio','business'])for(const availability of ['open','maintenance','break']){
  c.session={user:{id:'sam',role:'client'},website:{mode,dining:true},availability:{mode:availability}};
  const html=await runInContext('contactPage(true)',c);
  assert.match(html,/<h2>Contact Alex<\/h2>/);assert.match(html,/#\/portal\/requests/);assert.match(html,/#\/portal\/checkins/);
  assert.match(html,/https:\/\/wa.me\/447700900123/);assert.match(html,/Alex’s saved reply note/);assert.match(html,/Messages are not copied here/);
  assert.doesNotMatch(html,/Portfolio heading|Business heading|Public dining invitation/);
  if(availability!=='open')assert.doesNotMatch(html,/href="#\/(work|chef)"/);
  if(mode==='portfolio')assert.doesNotMatch(html,/href="#\/work"/);
 }
 c.session={user:{id:'sam'},website:{mode:'portfolio',dining:false},availability:{mode:'break'}};
 c.contact={channels:[{kind:'whatsapp',url:'https://evil.test/private'}],response_note:'Hidden note'};
 const empty=await runInContext('contactPage(true)',c);
 assert.match(empty,/hasn’t added a contact option/);assert.match(empty,/#\/portal\/requests/);assert.doesNotMatch(empty,/evil.test|Hidden note|Continue on WhatsApp|About external conversations/);
 c.contact={channels:[],response_note:''};c.session.user=null;
 const publicPage=await runInContext('contactPage(false)',c);
 assert.match(publicPage,/Portfolio heading/);assert.doesNotMatch(publicPage,/contact-workspace-records/);
});
