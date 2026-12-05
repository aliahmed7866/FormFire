import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openDb} from '../src/db.ts';
import {createHandler} from '../src/app.ts';
import {digest} from '../src/auth.ts';
import {instanceCookie} from '../src/instance.ts';
import {saveMedia} from '../src/publishing.ts';
import type {PhotoStore} from '../src/photo-storage.ts';
import {generateKeyPairSync,sign} from 'node:crypto';
import {createGoogleAuth} from '../src/google-auth.ts';
import {pauseSettings} from '../src/site-pause.ts';

// Pause can change while a request is streaming. Control those boundaries
// explicitly instead of relying on timing sleeps or production test records.
function fixture(photoStore?:PhotoStore){
 const dir=mkdtempSync(join(tmpdir(),'ff-pause-boundary-')),db=openDb(dir),origin='http://127.0.0.1:8085';
 for(const [uid,role] of [['owner','admin'],['client','client']])db.prepare('INSERT INTO users(id,email,name,password,role) VALUES(?,?,?,?,?)').run(uid,uid+'@example.test',uid,'unused-test-hash',role);
 const cookieName=instanceCookie(origin),sessions:any={};
 for(const uid of ['owner','client']){const raw=uid+'-pause-boundary-token';db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(digest('local-password:'+raw),uid,'csrf-'+uid,Date.now()+3600000);sessions[uid]={cookie:cookieName+'='+raw,csrf:'csrf-'+uid};}
 const {handle}=createHandler({db,origin,photoStore,readAsset:file=>readFileSync(new URL('../public/'+file,import.meta.url))});
 function call(path:string,method='GET',body?:any,auth?:any,hold=false){
  let release!:()=>void,reading!:()=>void;const gate=new Promise<void>(r=>release=r),started=new Promise<void>(r=>reading=r),headers:any={};let status=200,response='';
  const bytes=Buffer.from(body===undefined?'':JSON.stringify(body));
  const req:any={url:path,method,headers:{host:'127.0.0.1:8085',origin,'content-type':'application/json',cookie:auth?.cookie||'','x-csrf-token':auth?.csrf||''},socket:{remoteAddress:'127.0.0.1'},async *[Symbol.asyncIterator](){if(hold){yield bytes.subarray(0,1);reading();await gate;yield bytes.subarray(1);}else if(bytes.length)yield bytes;}};
  const res:any={setHeader(name:string,value:any){headers[name.toLowerCase()]=value;},writeHead(code:number,values:any){status=code;for(const [k,v] of Object.entries(values||{}))this.setHeader(k,v);},end(value:any){response=value?.toString()||'';}};
  const result=handle(req,res).then(()=>({status,headers,text:response,data:headers['content-type']?.startsWith('application/json')&&response?JSON.parse(response):null}));
  return {result,started,release};
 }
 return {db,call,sessions,pause(mode='maintenance'){db.prepare('UPDATE site_pause SET mode=? WHERE id=1').run(mode);},close(){db.close();rmSync(dir,{recursive:true,force:true});}};
}

test('Pause gates direct documents and public APIs while retaining existing-client and recovery access',async()=>{
 const f=fixture();try{
  f.db.prepare('UPDATE site_content SET published=? WHERE id=1').run(JSON.stringify({hero_first:'Public content canary'}));f.pause();
  for(const path of ['/','/about','/index.html','/unknown-route','/unknown.html','/cloud-setup.html']){
   const r=await f.call(path).result;assert.equal(r.status,503,path);assert.match(r.text,/Existing client sign in/);assert.doesNotMatch(r.text,/Public content canary/);assert.equal(r.headers['cache-control'],'no-store');
  }
  for(const path of ['/api/website','/api/services','/api/contact','/api/portfolio','/api/nutrition/recipes','/api/dashboard']){
   const r=await f.call(path).result;assert.equal(r.status,503,path);assert.equal(r.data.code,'site_paused');
  }
  assert.equal((await f.call('/api/website','GET',undefined,f.sessions.client).result).status,200);
  assert.equal((await f.call('/api/dashboard','GET',undefined,f.sessions.client).result).status,200);
  assert.equal((await f.call('/privacy').result).status,200);
  assert.equal((await f.call('/delete-account.html').result).status,200);
  assert.equal((await f.call('/health').result).data.ok,true,'pause must not make the healthy server appear down');
  assert.equal((await f.call('/api/auth/recovery-code','POST',{email:'client@example.test',code:'0'.repeat(32),new_password:'Replacement example password'}).result).status,401,'saved-code recovery remains reachable');
  const head=await f.call('/about','HEAD',undefined,f.sessions.client).result;assert.equal(head.status,200);assert.equal(head.text,'');
  f.db.prepare('UPDATE sessions SET expires=0 WHERE user_id=?').run('client');
  assert.equal((await f.call('/api/website','GET',undefined,f.sessions.client).result).status,503,'expired sessions no longer bypass pause');
 }finally{f.close();}
});

test('Pause rejects registration and guest submissions already streaming when availability changes',async()=>{
 const f=fixture();try{
  const registration=f.call('/api/auth/register','POST',{email:'late@example.test',name:'Late visitor',password:'Fictional password for registration'},undefined,true);await registration.started;
  const guest=f.call('/api/guest-dining','POST',{id:'12345678-1234-4234-8234-123456789012',name:'Late guest',email:'guest@example.test',occasion:'Example',guests:4},undefined,true);await guest.started;
  f.pause();registration.release();guest.release();
  assert.equal((await registration.result).status,409);assert.equal((await guest.result).status,503);
  assert.equal(f.db.prepare('SELECT id FROM users WHERE email=?').get('late@example.test'),undefined);
  assert.equal(f.db.prepare('SELECT count(*) n FROM guest_dining').get()!.n,0);
  f.pause('open');assert.equal((await f.call('/api/auth/register','POST',{email:'after@example.test',name:'After reopening',password:'Fictional password after reopening'}).result).status,201);
 }finally{f.close();}
});

test('A pause or expired client session during photo storage reads prevents public bytes being returned',async()=>{
 let release!:()=>void,started!:()=>void,gate:Promise<void>,ready:Promise<void>;let bytes:Uint8Array;
 const reset=()=>{gate=new Promise<void>(r=>release=r);ready=new Promise<void>(r=>started=r);};reset();
 const f=fixture({put:async()=>{},remove:async()=>{},get:async()=>{started();await gate;return bytes;}});
 try{
  const media=saveMedia(f.db,readFileSync(new URL('./fixtures/portfolio-test.jpg',import.meta.url)),'owner') as any;
  bytes=f.db.prepare('SELECT bytes FROM portfolio_media WHERE id=?').get(media.id)!.bytes as Uint8Array;
  f.db.prepare("UPDATE portfolio_media SET storage='external',bytes=X'' WHERE id=?").run(media.id);
  f.db.prepare('INSERT INTO portfolio_entries(id,draft,published) VALUES(?,?,?)').run('example',JSON.stringify({media_id:media.id}),JSON.stringify({media_id:media.id}));
  const openRead=f.call('/api/portfolio/media/'+media.id);await ready;f.pause();release();
  assert.equal((await openRead.result).status,503);
  reset();const clientRead=f.call('/api/portfolio/media/'+media.id,'GET',undefined,f.sessions.client);await ready;
  f.db.prepare('UPDATE sessions SET expires=0 WHERE user_id=?').run('client');release();
  assert.equal((await clientRead.result).status,503);
 }finally{f.close();}
});

test('Google completion rechecks a pause after the provider wait, while an existing Google client can return',async()=>{
 const f=fixture(),keys=generateKeyPairSync('rsa',{modulusLength:2048}),config={clientId:'test.apps.googleusercontent.com',clientSecret:'fictional-secret'};
 let issued='',release!:()=>void,started!:()=>void,waitForKeys=false;
 const gate=new Promise<void>(r=>release=r),ready=new Promise<void>(r=>started=r);
 const remote:typeof fetch=async input=>{
  if(String(input).endsWith('/token'))return Response.json({id_token:issued});
  if(waitForKeys){started();await gate;}
  return Response.json({keys:[{...keys.publicKey.export({format:'jwk'}),kid:'test',alg:'RS256',use:'sig'}]});
 };
 const google=createGoogleAuth(f.db,'http://127.0.0.1:8085',config,remote,()=>pauseSettings(f.db).mode==='open');
 const begin=(subject:string)=>{
  const flow=google.begin('/portal',undefined),url=new URL(flow.location),now=Math.floor(Date.now()/1000);
  const encode=(value:any)=>Buffer.from(JSON.stringify(value)).toString('base64url');
  const message=encode({alg:'RS256',kid:'test'})+'.'+encode({iss:'https://accounts.google.com',aud:config.clientId,sub:subject,email:subject+'@example.test',email_verified:true,name:'Fictional Google client',nonce:url.searchParams.get('nonce'),iat:now,exp:now+3600});
  issued=message+'.'+sign('RSA-SHA256',Buffer.from(message),keys.privateKey).toString('base64url');
  return {params:new URLSearchParams({state:url.searchParams.get('state')!,code:'example-code'}),browser:flow.cookie.split(';')[0].split('=')[1]};
 };
 try{
  const first=begin('existing'),existing=await google.complete(first.params,first.browser);
  const newAccount=begin('new');waitForKeys=true;const pending=google.complete(newAccount.params,newAccount.browser);await ready;f.pause();release();
  await assert.rejects(pending,(error:any)=>error.code==='registration_closed');
  assert.equal(f.db.prepare('SELECT id FROM users WHERE email=?').get('new@example.test'),undefined);
  waitForKeys=false;const returning=begin('existing');assert.equal((await google.complete(returning.params,returning.browser)).userId,existing.userId);
 }finally{f.close();}
});
