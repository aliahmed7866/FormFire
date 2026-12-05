import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createContext,runInContext} from 'node:vm';
import {openDb} from '../src/db.ts';
import {createHandler} from '../src/app.ts';
import {passwordHash,totpSecret,totp} from '../src/auth.ts';
import {createFollowup,changeFollowup,followupHistory} from '../src/client-followups.ts';

test('Private follow-ups have safe writes, bounded history and no client exposure',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'ff-followups-')),db=openDb(dir),password='Fictional followup test password',secret=totpSecret(),sessions:any={};
 for(const [uid,role] of [['alex','admin'],['sam','client'],['robin','client']])db.prepare('INSERT INTO users(id,email,name,password,role,totp_secret) VALUES(?,?,?,?,?,?)').run(uid,uid+'@example.test',uid,passwordHash(password),role,role==='admin'?secret:null);
 let handle:any;const server=createServer((req,res)=>handle(req,res));await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+(server.address() as any).port;
 handle=createHandler({db,origin,cloud:true,requireVerification:false,readAsset:path=>readFileSync(new URL('../public/'+path,import.meta.url)),rateLimit:()=>true}).handle;
 async function call(who:string,path:string,method='GET',body?:any,headers:any={}){const res=await fetch(origin+'/api'+path,{method,headers:{Connection:'close',Origin:origin,'Content-Type':'application/json',...sessions[who],...headers},body:body===undefined?undefined:JSON.stringify(body)});return {status:res.status,data:await res.json(),res};}
 const body={title:'PRIVATE follow-up: review the preferred routine',due_on:'2026-12-10',idempotency_key:'test-followup-key'};let entry:any;
 try{
  for(const who of ['alex','sam','robin']){const r=await call('','/auth/login','POST',{email:who+'@example.test',password,otp:totp(secret)});assert.equal(r.status,200);sessions[who]={Cookie:r.res.headers.get('set-cookie')!.split(';')[0],'X-CSRF-Token':r.data.csrf};}
  await t.test('role, Origin and CSRF guards reject direct access',async()=>{
   for(const who of ['','sam','robin'])for(const [path,method,data] of [['/admin/clients/sam/followups','GET',undefined],['/admin/clients/sam/followups','POST',body],['/admin/followups/guessed','PUT',{version:1,action:'done'}]] as const)assert.equal((await call(who,path,method,data)).status,who?403:401);
   for(const headers of [{Origin:'https://untrusted.example'},{'X-CSRF-Token':'wrong'}])assert.equal((await call('alex','/admin/clients/sam/followups','POST',body,headers)).status,403);
   assert.equal((await call('alex','/admin/clients/alex/followups','POST',body)).status,404);
  });
  await t.test('creation is idempotent and a client has one clear open next step',async()=>{
   const result=await call('alex','/admin/clients/sam/followups','POST',body);assert.equal(result.status,201);entry=result.data.entry;
   assert.equal((await call('alex','/admin/clients/sam/followups','POST',body)).data.entry.id,entry.id);
   assert.equal((await call('alex','/admin/clients/robin/followups','POST',body)).status,409);
   assert.equal((await call('alex','/admin/clients/sam/followups','POST',{...body,title:'Different payload'})).status,409);
   assert.equal((await call('alex','/admin/clients/sam/followups','POST',{...body,idempotency_key:'another-key'})).status,409);
   assert.equal(db.prepare('SELECT COUNT(*) n FROM client_followups').get()!.n,1);
   const owner=(await call('alex','/admin/dashboard')).data;assert.equal(owner.followups[0].id,entry.id);assert.equal(owner.followups[0].submission_key,undefined);assert.equal(owner.followups[0].submission_hash,undefined);
   for(const who of ['sam','robin'])for(const path of ['/session','/dashboard','/export'])assert.ok(!JSON.stringify((await call(who,path)).data).includes('PRIVATE follow-up'));
   assert.ok(!JSON.stringify(db.prepare('SELECT * FROM audit').all()).includes(body.title));
  });
  await t.test('conflicting edits cannot overwrite saved work and completion can safely retry',async()=>{
   const changed={version:1,action:'edit',title:"PRIVATE SQL '; DROP TABLE users; -- <script>test</script>",due_on:'2026-12-11'};
   const result=await call('alex','/admin/followups/'+entry.id,'PUT',changed);assert.equal(result.status,200);assert.equal(result.data.entry.title,changed.title);assert.equal(result.data.entry.version,2);
   assert.equal((await call('alex','/admin/followups/'+entry.id,'PUT',{...changed,title:'stale'})).status,409);
   assert.equal((await call('alex','/admin/followups/'+entry.id,'PUT',{version:1,action:'done'})).status,409);
   const done={version:2,action:'done'};assert.equal((await call('alex','/admin/followups/'+entry.id,'PUT',done)).status,200);assert.equal((await call('alex','/admin/followups/'+entry.id,'PUT',done)).data.duplicate,true);
   assert.equal((await call('alex','/admin/followups/'+entry.id,'PUT',{version:3,action:'edit',title:'revive',due_on:'2026-12-12'})).status,409);
   assert.equal((await call('alex','/admin/dashboard')).data.followups.length,0);
   const history=await call('alex','/admin/clients/sam/followups');assert.equal(history.data.entries[0].status,'done');assert.equal(history.data.entries[0].title,changed.title);assert.equal(history.res.headers.get('cache-control'),'no-store');
   assert.equal((await call('alex','/admin/clients/sam/followups','POST',body)).data.entry.status,'done','Retrying an old create never reopens a finished step');
   assert.equal(db.prepare('SELECT COUNT(*) n FROM users').get()!.n,3);
  });
  await t.test('validation, cancellation and pagination stay explicit',async()=>{
   for(const invalid of [{...body,title:''},{...body,title:'x'.repeat(301)},{...body,due_on:'2026-02-30'},{...body,due_on:'2026-12-10T00:00:00Z'},{...body,idempotency_key:''}])assert.equal((await call('alex','/admin/clients/sam/followups','POST',invalid)).status,400);
   for(let i=0;i<22;i++){const next=createFollowup(db,'sam',{...body,idempotency_key:'history-step-'+i},'alex');changeFollowup(db,next.entry.id,{version:1,action:'cancelled'},'alex');}
   const one=followupHistory(db,'sam',0),two=followupHistory(db,'sam',20);assert.equal(one.entries.length,20);assert.equal(one.has_more,true);assert.equal(two.entries.length,3);assert.equal(new Set([...one.entries,...two.entries].map(x=>x.id)).size,23);
   assert.equal((await call('alex','/admin/clients/sam/followups?offset=-1')).status,400);
  });
  await t.test('records survive reopen and remain tied to the client',async()=>{
   const next=createFollowup(db,'robin',{...body,idempotency_key:'persistent-next-step'},'alex');const reopened=openDb(dir);try{assert.equal(reopened.prepare('SELECT title FROM client_followups WHERE id=?').get(next.entry.id)!.title,body.title);}finally{reopened.close();}
   assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0);
  });
 }finally{await new Promise<void>(r=>server.close(()=>r()));db.close();rmSync(dir,{recursive:true,force:true});}
});

test('Follow-up task dates distinguish due and future work and escape private text',()=>{
 const c=createContext({document:{addEventListener(){},querySelector(){return null;}},window:{addEventListener(){}},location:{hash:'#/admin'},URLSearchParams,Intl,crypto:{randomUUID:()=> 'test-key'}});
 for(const file of ['coach-workspace.js','owner-workbench.js','client-followups.js','app.js'])runInContext(readFileSync(new URL('../public/'+file,import.meta.url),'utf8').replace(/\nrender\(\);\s*$/,'\n'),c);
 runInContext("followupToday=()=> '2026-12-05'",c);c.d={clients:[{id:'sam',name:'Sam'}],requests:[],checkins:[],followups:[{id:'one',user_id:'sam',title:'<img src=x onerror=1>',due_on:'2026-12-04'},{id:'two',user_id:'other',title:'Today',due_on:'2026-12-05'},{id:'three',user_id:'future',title:'Later',due_on:'2026-12-06'}]};
 const q=runInContext('ownerQueue(d)',c);assert.equal(q.items.length,2);assert.equal(q.upcoming.length,1);assert.match(q.items[0].href,/client=sam&followup=1/);const html=runInContext('ownerWorkbench(d)',c);assert.ok(!html.includes('<img src=x'));assert.ok(html.includes('&lt;img'));assert.equal((html.match(/data-owner-task /g)||[]).length,2,'Future rows must not be counted by current-task filters');
});

test('Upgrading an existing workspace adds follow-ups without rewriting client data',()=>{
 const dir=mkdtempSync(join(tmpdir(),'ff-followup-upgrade-'));let db=openDb(dir);
 try{
  db.prepare('INSERT INTO users(id,email,name,password,role,profile) VALUES(?,?,?,?,?,?)').run('existing','existing@example.test','Existing client','stored-password-hash','client','{"goals":"Keep my records"}');
  db.exec('DROP TABLE client_followups; DELETE FROM migrations WHERE version=24;');db.close();db=openDb(dir);
  assert.equal(db.prepare('SELECT profile FROM users WHERE id=?').get('existing')!.profile,'{"goals":"Keep my records"}');
  assert.equal(db.prepare('SELECT COUNT(*) n FROM client_followups').get()!.n,0);
  assert.equal(db.prepare('SELECT MAX(version) v FROM migrations').get()!.v,27);
 }finally{db.close();rmSync(dir,{recursive:true,force:true});}
});
