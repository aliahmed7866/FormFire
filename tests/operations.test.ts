import {createFollowup} from '../src/client-followups.ts';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer} from 'node:http';
import {generateKeyPairSync,sign,randomBytes} from 'node:crypto';
import {openDb} from '../src/db.ts';
import {createHandler} from '../src/app.ts';
import {passwordHash,totpSecret,totp} from '../src/auth.ts';
import {deletionPreview,processDeletion,saveOperationsSettings,publicPolicies} from '../src/operations.ts';
import {createGoogleAuth,GoogleAuthError} from '../src/google-auth.ts';
const password='Fictional operations password 2026';
const policy={business_name:'Fictional studio',operating_country:'Fictional test location',support_email:'support@example.test',privacy_email:'privacy@example.test',privacy_text:'A fictional policy for tests, not public business advice.',retention_text:'Fictional test retention text. Downloaded copies require review.',terms_text:'Fictional test service terms.'};
async function fixture(cloud=true){
 const dir=mkdtempSync(join(tmpdir(),'ff-operations-')),db=openDb(dir),secret=totpSecret();
 for(const [uid,role]of [['alex','admin'],['other-admin','admin'],['sam','client'],['robin','client']])db.prepare('INSERT INTO users(id,email,name,password,role,totp_secret) VALUES(?,?,?,?,?,?)').run(uid,uid+'@example.test',uid,passwordHash(password),role,role==='admin'?secret:null);
 let handle:any;const server=createServer((req,res)=>handle(req,res));await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));const origin='http://127.0.0.1:'+(server.address() as any).port;
 handle=createHandler({db,origin,cloud,requireVerification:false,readAsset:path=>readFileSync(new URL('../public/'+path,import.meta.url)),rateLimit:()=>true}).handle;
 const sessions:any={};
 async function call(who:string,path:string,method='GET',body?:any,headers:any={}){
  const res=await fetch(origin+'/api'+path,{method,headers:{Connection:'close',Origin:origin,'Content-Type':'application/json',...(sessions[who]||{}),...headers},body:body===undefined?undefined:JSON.stringify(body)});
  const data=await res.json();return {status:res.status,data,res};
 }
 async function login(who:string){const r=await call('','/auth/login','POST',{email:who+'@example.test',password,otp:totp(secret)});assert.equal(r.status,200,JSON.stringify(r.data));sessions[who]={Cookie:r.res.headers.get('set-cookie')!.split(';')[0],'X-CSRF-Token':r.data.csrf};}
 const publish=()=>saveOperationsSettings(db,{version:0,action:'publish',document:policy,approved:true},'alex');
 return {db,secret,origin,sessions,call,login,publish,close:async()=>{await new Promise<void>(r=>server.close(()=>r()));db.close();rmSync(dir,{recursive:true,force:true});}};
}

test('Owner policy drafts remain private; reviewed publication opens only new cloud onboarding with role, Origin, CSRF and TOTP checks',async()=>{
 const f=await fixture();const {call,db}=f;
 try{
  await f.login('alex');await f.login('sam');
  assert.equal((await call('sam','/session')).data.mode,'cloud');assert.equal((await call('sam','/session')).data.user.id,'sam');assert.equal((await call('','/session')).data.onboarding.open,false);
  assert.equal((await call('','/admin/operations')).status,401);assert.equal((await call('sam','/admin/operations')).status,403);
  assert.equal((await call('','/auth/register','POST',{name:'New',email:'new@example.test',password})).data.code,'registration_closed');
  const draft={...policy,business_name:'PRIVATE DRAFT'};
  assert.equal((await call('alex','/admin/operations/settings','PUT',{version:0,action:'save',document:draft},{Origin:'https://untrusted.test'})).status,403);
  assert.equal((await call('alex','/admin/operations/settings','PUT',{version:0,action:'save',document:draft},{'X-CSRF-Token':'bad'})).status,403);
  assert.equal((await call('alex','/admin/operations/settings','PUT',{version:0,action:'save',document:draft})).status,200);
  const pub=await call('','/policies');assert.equal(pub.data.document,null);assert.ok(!JSON.stringify(pub.data).includes('PRIVATE DRAFT'));
  const body={version:1,action:'publish',document:policy,approved:true,password,otp:totp(f.secret)};
  assert.equal((await call('alex','/admin/operations/settings','PUT',{...body,otp:''})).status,401);
  assert.equal((await call('alex','/admin/operations/settings','PUT',{...body,password:'incorrect'})).status,401);
  assert.equal((await call('alex','/admin/operations/settings','PUT',{...body,approved:false})).status,400);
  assert.equal((await call('alex','/admin/operations/settings','PUT',{...body,document:{...policy,privacy_email:'bad'}})).status,400);
  assert.equal((await call('alex','/admin/operations/settings','PUT',{...body,document:{...policy,terms_text:''}})).status,400);
  assert.equal((await call('alex','/admin/operations/settings','PUT',{...body,document:{...policy,private_secret:'not published'}})).status,200);
  const published=(await call('','/policies')).data;assert.deepEqual(published.document,policy);assert.equal(published.onboarding.open,true);
  assert.equal((await call('alex','/admin/operations/settings','PUT',{...body,action:'save'})).status,409);
  assert.equal((await call('alex','/admin/operations/settings','PUT',{version:2,action:'save',document:{...policy,business_name:'New draft'}})).status,200);
  assert.equal((await call('','/policies')).data.document.business_name,policy.business_name);
  assert.equal((await call('','/auth/register','POST',{name:'New',email:'new@example.test',password})).status,201);
  for(const path of ['/auth/recover','/auth/reset','/auth/verify','/auth/resend'])assert.equal((await call('',path,'POST',{email:'sam@example.test'})).status,503);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM outbox').get()!.n,0);
 }finally{await f.close();}
});

test('Client-requested deletion checks current preview, financial records and owner TOTP; atomically removes sensitive records and access',async()=>{
 const f=await fixture();const {db,call}=f;
 try{
  f.publish();await f.login('alex');await f.login('sam');await f.login('robin');
  assert.equal((await call('alex','/account/deletion','POST',{})).status,403);
  assert.equal((await call('alex','/admin/operations/deletion/sam')).status,409);
  assert.equal((await call('alex','/admin/operations/deletion/alex')).status,404);
  const request=(await call('sam','/requests','POST',{service_id:'both',idempotency_key:'ops-request',details:{goals:'Private client goal'}})).data;
  assert.ok(request.id);await call('sam','/account/deletion','POST',{});
  db.prepare('INSERT INTO replies(id,request_id,author_id,body) VALUES(?,?,?,?)').run('reply-private',request.id,'alex','Private support record');
  db.prepare('INSERT INTO checkins(id,user_id,week,progress,energy,notes) VALUES(?,?,?,?,?,?)').run('check-private','sam','2026-11-16','Private progress',3,'Private notes');
  db.prepare('INSERT INTO recipes(id,title,ingredients,portions,preparation,substitutions,client_id) VALUES(?,?,?,?,?,?,?)').run('recipe-private','Personal food','Private ingredients','Private portions','Private prep','Private swaps','sam');
  db.prepare('INSERT INTO food_diary(id,user_id,day,slot,quantity,snapshot,idempotency_key) VALUES(?,?,?,?,?,?,?)').run('diary-private','sam','2026-11-16','lunch',1,'{"private":"health data"}','diary-key');
  db.prepare('INSERT INTO recovery_codes(hash,user_id) VALUES(?,?)').run('saved-code','sam');
  db.prepare('INSERT INTO google_identities(subject,user_id) VALUES(?,?)').run('google-sam','sam');
  db.prepare('INSERT INTO tokens(id,user_id,kind,expires) VALUES(?,?,?,?)').run('private-token','sam','reset',Date.now()+10000);
  for(const entity of ['sam',request.id,'check-private','recipe-private','reply-private'])db.prepare('INSERT INTO audit(id,actor_id,action,entity_id) VALUES(?,?,?,?)').run('audit-'+entity,'alex','old.action',entity);
  assert.equal((await call('sam','/admin/operations/deletion/sam')).status,403);
  let preview=(await call('alex','/admin/operations/deletion/sam')).data;
  assert.equal(preview.blocked,false);assert.equal(preview.counts.food_diary,1);
  createFollowup(db,'sam',{title:'Private next step',due_on:'2026-12-12',idempotency_key:'deletion-followup'},'alex');
  assert.notEqual(deletionPreview(db,'sam').revision,preview.revision,'A new follow-up invalidates deletion review');
  preview=deletionPreview(db,'sam');assert.equal(preview.counts.client_followups,1);
  const input=(p:any)=>({revision:p.revision,confirmation:p.confirmation,backup_handling_confirmed:true,password,otp:totp(f.secret)});
  assert.equal((await call('alex','/admin/operations/deletion/sam','POST',{...input(preview),otp:''})).status,401);
  assert.equal((await call('alex','/admin/operations/deletion/sam','POST',{...input(preview),backup_handling_confirmed:false})).status,400);
  assert.equal((await call('alex','/admin/operations/deletion/sam','POST',{...input(preview),confirmation:'DELETE robin'})).status,400);
  db.prepare('UPDATE checkins SET feedback=? WHERE id=?').run('New feedback','check-private');
  assert.equal((await call('alex','/admin/operations/deletion/sam','POST',input(preview))).status,409);
  preview=(await call('alex','/admin/operations/deletion/sam')).data;
  db.prepare('INSERT INTO invoices(id,user_id,request_id,description,amount_minor,currency,price_snapshot) VALUES(?,?,?,?,?,?,?)').run('invoice-private','sam',request.id,'Retained financial record',100,'GBP','{}');
  const blocked=(await call('alex','/admin/operations/deletion/sam')).data;assert.equal(blocked.blocked,true);assert.match(blocked.blockers.join(' '),/financial/);
  assert.equal((await call('alex','/admin/operations/deletion/sam','POST',input(blocked))).status,409);assert.ok(db.prepare('SELECT id FROM invoices').get());
  db.prepare('DELETE FROM invoices WHERE id=?').run('invoice-private');
  db.prepare('INSERT INTO workspace_backups(id,owner_id,created_at,expires_at,chunk_count,total_bytes,schema_version) VALUES(?,?,?,?,?,?,?)').run('temp-copy','alex',Date.now(),Date.now()+10000,1,10,16);
  db.prepare('INSERT INTO workspace_backup_chunks VALUES(?,?,?)').run('temp-copy',0,'encrypted test copy');
  preview=(await call('alex','/admin/operations/deletion/sam')).data;
  // A late SQL failure must not revoke access or leave a false completion receipt.
  db.exec("CREATE TRIGGER reject_deletion_receipt BEFORE INSERT ON deletion_receipts BEGIN SELECT RAISE(ABORT,'fixture failure'); END");
  assert.equal((await call('alex','/admin/operations/deletion/sam','POST',input(preview))).status,500);
  assert.ok(db.prepare('SELECT id FROM users WHERE id=?').get('sam'));assert.ok(db.prepare('SELECT id FROM replies').get());assert.equal(db.prepare('SELECT COUNT(*) n FROM deletion_receipts').get()!.n,0);
  db.exec('DROP TRIGGER reject_deletion_receipt');
  const result=await call('alex','/admin/operations/deletion/sam','POST',input(preview));assert.equal(result.status,200,JSON.stringify(result.data));
  assert.ok(!JSON.stringify(result.data.receipt).includes('sam'));
  assert.equal(db.prepare('SELECT id FROM users WHERE id=?').get('sam'),undefined);
  assert.equal(db.prepare('SELECT id FROM client_followups WHERE user_id=?').get('sam'),undefined);assert.ok(db.prepare('SELECT id FROM users WHERE id=?').get('robin'));
  for(const table of ['sessions','tokens','recovery_codes','google_identities','food_diary','checkins','requests','account_requests'])assert.equal(db.prepare(`SELECT COUNT(*) n FROM ${table} WHERE user_id=?`).get('sam')!.n,0);
  const recipe=db.prepare('SELECT * FROM recipes WHERE id=?').get('recipe-private') as any;assert.equal(recipe.client_id,null);assert.equal(recipe.archived,1);assert.equal(recipe.portions,'[]');assert.ok(!JSON.stringify(recipe).includes('Private'));
  assert.equal(db.prepare("SELECT COUNT(*) n FROM audit WHERE entity_id IN ('sam','check-private','recipe-private','reply-private') OR actor_id='sam'").get()!.n,0);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM workspace_backup_chunks').get()!.n,0);
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
  assert.equal((await call('sam','/session')).data.user,null);assert.equal((await call('','/auth/login','POST',{email:'sam@example.test',password})).status,401);
  assert.equal((await call('alex','/admin/operations/deletion/sam','POST',input(preview))).status,404);
 }finally{await f.close();}
});

test('Deletion review fails safely at its serialized-byte cap and does not retain all rows in memory',async()=>{
 const f=await fixture();
 try{
  f.publish();f.db.prepare('INSERT INTO account_requests(id,user_id,kind) VALUES(?,?,?)').run('requested','sam','deletion');
  const insert=f.db.prepare('INSERT INTO requests(id,user_id,service_id,kind,details,idempotency_key) VALUES(?,?,?,?,?,?)');
  for(let i=0;i<190;i++)insert.run('large-'+i,'sam','both','coaching',JSON.stringify({goals:'s'.repeat(50000)}),'large-'+i);
  assert.throws(()=>deletionPreview(f.db,'sam'),/8 MiB review limit/);assert.ok(f.db.prepare('SELECT id FROM users WHERE id=?').get('sam'));
 }finally{await f.close();}
});

test('New Google identities respect readiness while existing linked accounts can still sign in',async()=>{
 const f=await fixture();const key=generateKeyPairSync('rsa',{modulusLength:2048}),config={clientId:'fixture.apps.googleusercontent.com',clientSecret:'fixture-secret'};
 let issued='';const fetcher=async(input:any)=>new Response(JSON.stringify(String(input).endsWith('/token')?{id_token:issued}:{keys:[{...key.publicKey.export({format:'jwk'}),kid:'fixture-key',alg:'RS256',use:'sig'}]}));
 let open=false;const google=createGoogleAuth(f.db,f.origin,config,fetcher as any,()=>open);
 async function attempt(){const flow=google.begin('/portal',undefined),url=new URL(flow.location),now=Math.floor(Date.now()/1000),header={alg:'RS256',kid:'fixture-key'},claims={iss:'https://accounts.google.com',aud:config.clientId,sub:'fixture-google-client',email:'google@example.test',email_verified:true,name:'Google fixture',nonce:url.searchParams.get('nonce'),iat:now,exp:now+3600};const raw=Buffer.from(JSON.stringify(header)).toString('base64url')+'.'+Buffer.from(JSON.stringify(claims)).toString('base64url');issued=raw+'.'+sign('RSA-SHA256',Buffer.from(raw),key.privateKey).toString('base64url');return google.complete(new URLSearchParams({state:url.searchParams.get('state')!,code:'fixture-code'}),flow.cookie.split(';')[0].split('=')[1]);}
 try{await assert.rejects(attempt(),(e:any)=>e instanceof GoogleAuthError&&e.code==='registration_closed');assert.equal(f.db.prepare('SELECT COUNT(*) n FROM google_identities').get()!.n,0);open=true;const first=await attempt();open=false;assert.equal((await attempt()).userId,first.userId);}finally{await f.close();}
});

test('Encrypted workspace download endpoints require owner auth and keep snapshot access scoped to its creating administrator',async()=>{
 const f=await fixture();const {call}=f,key=randomBytes(32).toString('base64');
 try{
  await f.login('alex');await f.login('other-admin');await f.login('sam');
  const body={password,otp:totp(f.secret),recovery_key:key};
  assert.equal((await call('','/admin/backups')).status,401);assert.equal((await call('sam','/admin/backups','POST',body)).status,403);
  assert.equal((await call('alex','/admin/backups','POST',{...body,otp:''})).status,401);
  assert.equal((await call('alex','/admin/backups','POST',body,{Origin:'https://untrusted.test'})).status,403);
  assert.equal((await call('alex','/admin/backups','POST',body,{'X-CSRF-Token':'bad'})).status,403);
  const created=await call('alex','/admin/backups','POST',body);assert.equal(created.status,201,JSON.stringify(created.data));assert.ok(created.data.id);assert.ok(!JSON.stringify(created.data).includes(key));
  const bid=created.data.id;assert.equal((await call('alex','/admin/backups')).data.backup.id,bid);
  assert.equal((await call('sam','/admin/backups/'+bid)).status,403);assert.equal((await call('other-admin','/admin/backups/'+bid)).status,404);
  const chunk=await call('alex','/admin/backups/'+bid+'/chunks/0');assert.equal(chunk.status,200);assert.ok(!JSON.stringify(chunk.data).includes('Fictional operations'));
  assert.equal((await call('other-admin','/admin/backups/'+bid+'/chunks/0')).status,404);
  assert.equal((await call('other-admin','/admin/backups/'+bid+'/finish','POST',{})).status,404);
  assert.equal((await call('alex','/admin/backups/'+bid+'/finish','POST',{})).status,200);assert.equal((await call('alex','/admin/backups')).data.backup,null);
 }finally{await f.close();}
});

test('Website modes remember independent options and enforce registration, guest dining and access rules',async()=>{
 const f=await fixture(),{call,db}=f;
 try{
  await f.login('alex');await f.login('sam');
  const settings='/admin/site-mode',guests='/admin/guest-dining',submit='/guest-dining';
  const options={gallery:false,dining:true,registration:false};
  const change={active:'portfolio',version:0,options};
  assert.equal((await call('',settings)).status,401);
  assert.equal((await call('sam',settings,'PUT',change)).status,403);
  assert.equal((await call('alex',settings,'PUT',change,{'X-CSRF-Token':'wrong'})).status,403);
  assert.equal((await call('alex',settings,'PUT',change)).status,200);
  assert.equal((await call('alex',settings,'PUT',change)).status,409);
  const input={id:crypto.randomUUID(),name:'Guest',email:'guest@example.test',occasion:'Birthday lunch',guests:6};
  assert.equal((await call('',submit,'POST',input)).status,409);
  f.publish();
  assert.equal((await call('','/session')).data.onboarding.open,false);
  assert.equal((await call('','/auth/register','POST',{name:'New',email:'guest@example.test',password})).data.code,'registration_closed');
  await f.login('sam');
  assert.deepEqual((await call('','/services')).data.map((s:any)=>s.kind),['chef']);
  assert.equal((await call('sam','/requests','POST',{idempotency_key:'hidden-service',service_id:'both',details:{goals:'Hello'}})).status,409);
  assert.deepEqual((await call('','/portfolio')).data.entries,[]);
  assert.equal((await call('',submit,'POST',input)).status,201);
  assert.equal((await call('',submit,'POST',input)).status,200);
  assert.equal((await call('',submit,'POST',{...input,guests:8})).status,409);
  assert.equal((await call('',guests)).status,401);
  assert.equal((await call('sam',guests)).status,403);
  assert.equal((await call('alex',guests)).data.entries.length,1);
  assert.equal(db.prepare('SELECT id FROM users WHERE email=?').get(input.email),undefined);
  const business=(await call('alex',settings)).data.business;
  assert.deepEqual(business,{gallery:true,dining:true,registration:true});
  await call('alex',settings,'PUT',{version:1,active:'business',options:{...business,dining:false}});
  assert.equal((await call('',submit,'POST',input)).status,409);
  assert.equal((await call('sam','/requests','POST',{idempotency_key:'hidden-dining',service_id:'chef',details:{}})).status,409);
  assert.equal((await call('','/session')).data.onboarding.open,true);
  assert.deepEqual((await call('alex',settings)).data.portfolio,options);
  assert.equal((await call('alex',guests+'/'+input.id,'DELETE',{version:1})).status,200);
  assert.equal((await call('alex',guests)).data.entries.length,0);
 }finally{await f.close();}
});


test('Guest follow-up is owner-only, versioned, reversible and distinct from booking or messaging',async()=>{
 const f=await fixture(),{call,db}=f;
 try{
  await f.login('alex');await f.login('other-admin');await f.login('sam');
  const id=crypto.randomUUID(),path='/admin/guest-dining/'+id;
  db.prepare('INSERT INTO guest_dining(id,name,email,occasion,guests) VALUES(?,?,?,?,?)').run(id,'Guest','private@example.test','An evening gathering',5);
  const change={version:1,status:'contacted'};
  assert.equal((await call('',path,'PUT',change)).status,401);
  assert.equal((await call('sam',path,'PUT',change)).status,403);
  assert.equal((await call('alex',path,'PUT',change,{'X-CSRF-Token':'wrong'})).status,403);
  assert.equal((await call('alex',path,'PUT',change,{Origin:'https://elsewhere.example'})).status,403);
  assert.equal((await call('alex',path,'PUT',{status:'contacted'})).status,400);
  assert.equal((await call('alex',path,'PUT',{version:1,status:'confirmed'})).status,400);
  assert.equal((await call('alex','/admin/dashboard')).data.workbench.guest_count,1);
  const saved=await call('alex',path,'PUT',change);assert.equal(saved.status,200);assert.equal(saved.data.entry.version,2);assert.ok(saved.data.entry.updated_at);
  assert.equal((await call('other-admin',path,'PUT',{version:1,status:'closed'})).status,409);
  assert.equal((await call('other-admin',path,'DELETE',{version:1})).status,409);
  assert.equal((await call('alex',path,'PUT',{version:2,status:'contacted'})).data.entry.version,2,'Repeated same-state save must not create another audit event');
  let summary=(await call('alex','/admin/dashboard')).data.workbench;assert.equal(summary.guest_count,0);assert.equal(summary.guest_contacted_count,1);
  assert.equal((await call('alex',path,'PUT',{version:2,status:'closed'})).data.entry.version,3);
  summary=(await call('alex','/admin/dashboard')).data.workbench;assert.equal(summary.guest_count,0);assert.equal(summary.guest_contacted_count,0);
  assert.equal(db.prepare('SELECT email FROM guest_dining WHERE id=?').get(id)!.email,'private@example.test','Closing must preserve the record');
  assert.equal((await call('alex',path,'PUT',{version:3,status:'new'})).data.entry.version,4);
  assert.equal((await call('alex','/admin/dashboard')).data.workbench.guest_count,1);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM requests').get()!.n,0);assert.equal(db.prepare('SELECT COUNT(*) n FROM outbox').get()!.n,0);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM audit WHERE entity_id=?').get(id)!.n,3);
  assert.equal((await call('sam',path,'DELETE',{version:4})).status,403);
  assert.equal((await call('alex',path,'DELETE',{version:4})).status,200);
  assert.equal((await call('alex',path,'PUT',{version:4,status:'new'})).status,404);
  assert.equal(db.prepare('SELECT action FROM audit WHERE entity_id=? ORDER BY rowid DESC LIMIT 1').get(id)!.action,'guest-dining.remove');
 }finally{await f.close();}
});
