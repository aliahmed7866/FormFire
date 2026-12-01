import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openDb} from '../src/db.ts';
import {createHandler} from '../src/app.ts';
import {passwordHash,totpSecret,totp,digest} from '../src/auth.ts';

// Exercise the same async request-body boundary used by Node HTTP and the
// Cloudflare bridge, without timing sleeps or writes to a live workspace.
async function fixture(rateLimit?:(key:string,max:number)=>boolean,readAsset=()=>Buffer.from('')){
 const dir=mkdtempSync(join(tmpdir(),'ff-session-boundary-')),db=openDb(dir),origin='https://form-fire.example',secret=totpSecret(),password='Fictional boundary test password';
 const hash=passwordHash(password);
 for(const [uid,role] of [['alex','admin'],['sam','client']])db.prepare('INSERT INTO users(id,email,name,password,role,totp_secret) VALUES(?,?,?,?,?,?)').run(uid,uid+'@example.test',uid,hash,role,role==='admin'?secret:null);
 const {handle}=createHandler({db,origin,cloud:true,rateLimit,readAsset});
 let remoteAddress='127.0.0.1';
 function call(path:string,method='GET',body?:any,auth?:any,hold=false,raw=false){
  let release!:()=>void,reading!:()=>void;const gate=new Promise<void>(r=>release=r),started=new Promise<void>(r=>reading=r),headers:any={};let status=200,response:any,headersWritten=false;
  const bytes=body instanceof Buffer?body:Buffer.from(body===undefined?'':JSON.stringify(body));
  const req:any={url:raw?path:'/api'+path,method,headers:{host:'form-fire.example',origin,'content-type':body instanceof Buffer?'image/jpeg':'application/json',cookie:auth?.cookie||'','x-csrf-token':auth?.csrf||''},socket:{remoteAddress},async *[Symbol.asyncIterator](){if(hold){yield bytes.subarray(0,1);reading();await gate;yield bytes.subarray(1);}else if(bytes.length)yield bytes;}};
  const res:any={setHeader(name:string,value:any){headers[name.toLowerCase()]=value;},writeHead(code:number,values:any){assert.equal(headersWritten,false,'response headers are written once');headersWritten=true;status=code;for(const [k,v] of Object.entries(values||{}))this.setHeader(k,v);},end(value:any){response=value?JSON.parse(value.toString()):null;}};
  const result=handle(req,res).then(()=>({status,data:response,headers}));
  return {result,started,release};
 }
 async function login(who:string){const r=await call('/auth/login','POST',{email:who+'@example.test',password,otp:who==='alex'?totp(secret):undefined}).result;assert.equal(r.status,200);return {cookie:r.headers['set-cookie'].split(';')[0],csrf:r.data.csrf};}
 return {db,call,login,setAddress(value:string){remoteAddress=value;},close(){db.close();rmSync(dir,{recursive:true,force:true});}};
}

test('A streamed mutation cannot outlive logout or session expiry',async()=>{
 const f=await fixture();try{
  const session=await f.login('sam');
  const pending=f.call('/profile','PUT',{name:'After logout'},session,true);await pending.started;
  assert.equal((await f.call('/auth/logout','POST',{},session).result).status,200);
  pending.release();assert.equal((await pending.result).status,401);
  assert.equal(f.db.prepare('SELECT name FROM users WHERE id=?').get('sam')?.name,'sam');
  const current=await f.login('sam'),expired=f.call('/profile','PUT',{name:'After expiry'},current,true);await expired.started;
  f.db.prepare('UPDATE sessions SET expires=? WHERE user_id=?').run(Date.now()-1,'sam');
  expired.release();assert.equal((await expired.result).status,401);
  assert.equal(f.db.prepare('SELECT name FROM users WHERE id=?').get('sam')?.name,'sam');
 }finally{f.close();}
});

test('Streamed writes recheck current CSRF and profile revision',async()=>{
 const f=await fixture();try{
  const session=await f.login('sam');
  const csrf=f.call('/profile','PUT',{name:'Changed CSRF'},session,true);await csrf.started;
  f.db.prepare('UPDATE sessions SET csrf=? WHERE user_id=?').run('replaced-csrf','sam');
  csrf.release();const denied=await csrf.result;assert.equal(denied.status,403);assert.equal(denied.data.code,'session_changed');
  const fresh=await f.login('sam'),stale=f.call('/profile','PUT',{name:'Older edit',profile_version:1},fresh,true);await stale.started;
  const saved=await f.call('/profile','PUT',{name:'Newer edit',profile_version:1},fresh).result;assert.equal(saved.status,200);
  stale.release();assert.equal((await stale.result).status,409);
  assert.equal(f.db.prepare('SELECT name FROM users WHERE id=?').get('sam')?.name,'Newer edit');
 }finally{f.close();}
});

test('Admin role and upload authorisation are checked again after streaming',async()=>{
 const f=await fixture();try{
  const session=await f.login('alex');
  const pending=f.call('/admin/services','POST',{title:'Unexpected service'},session,true);await pending.started;
  f.db.prepare("UPDATE users SET role='client' WHERE id='alex'").run();
  pending.release();assert.equal((await pending.result).status,403,'role is not captured before the body arrives');
  f.db.prepare("UPDATE users SET role='admin' WHERE id='alex'").run();
  const jpeg=readFileSync(new URL('./fixtures/portfolio-test.jpg',import.meta.url));
  const upload=f.call('/admin/media','POST',jpeg,session,true);await upload.started;
  assert.equal((await f.call('/auth/logout','POST',{},session).result).status,200);
  upload.release();assert.equal((await upload.result).status,401);
  assert.equal(f.db.prepare('SELECT COUNT(*) n FROM portfolio_media').get()?.n,0,'revoked upload stores no photo');
  const fresh=await f.login('alex');assert.equal((await f.call('/admin/media','POST',jpeg,fresh).result).status,201,'valid admin uploads still work');
 }finally{f.close();}
});


test('Login and recovery share an opaque account budget across source addresses',async()=>{
 // The cloud adapter supplies this limiter; prefill to the last allowed attempt
 // to verify boundary behaviour without performing 240 expensive password hashes.
 const counts=new Map<string,number>(),seen:Array<{key:string,max:number}>=[];
 const f=await fixture((key,max)=>{seen.push({key,max});const count=(counts.get(key)||0)+1;counts.set(key,count);return count<=max;});
 try{
  for(const email of ['sam@example.test','missing@example.test'])for(const route of ['login','recovery-code']){
   const bucket=route==='login'?'login-account':'recovery-account',key='account:'+digest(email)+':'+bucket;
   counts.set(key,59);f.setAddress('192.0.2.1');
   const body=route==='login'?{email:'  '+email.toUpperCase()+' ',password:'Incorrect fictional password'}:{email:'  '+email.toUpperCase()+' ',code:'0'.repeat(32),new_password:'Fictional replacement password'};
   assert.equal((await f.call('/auth/'+route,'POST',body).result).status,401);
   f.setAddress('192.0.2.2');
   const throttled=await f.call('/auth/'+route,'POST',body).result;assert.equal(throttled.status,429);assert.equal(throttled.data.error,'Too many attempts. Please wait 15 minutes.');
   assert.equal(counts.get(key),61,'changing address cannot reset the account budget');
   assert.ok(seen.filter(row=>row.key===key).every(row=>row.max===60));
   counts.delete(key); // The production limiter expires this bucket after 15 minutes.
   f.setAddress('192.0.2.3');assert.equal((await f.call('/auth/'+route,'POST',body).result).status,401,'expiry releases the temporary budget');
  }
  assert.ok(seen.every(row=>!row.key.includes('@')),'rate-limit keys contain no raw email');
 }finally{f.close();}
});


test('An unavailable static asset returns a generic failure before response headers are sent',async()=>{
 const f=await fixture(undefined,()=>{throw Error('ENOENT: private filesystem path');});
 try{
  const response=await f.call('/art-refinement.css','GET',undefined,undefined,false,true).result;
  assert.equal(response.status,500);assert.equal(response.data.error,'Something went wrong. Please try again.');
  assert.equal(response.headers['content-type'],'application/json; charset=utf-8');
  assert.equal(response.headers['cache-control'],'no-store');
  assert.equal((await f.call('/session').result).status,200,'later requests still work');
 }finally{f.close();}
});
