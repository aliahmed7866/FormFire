import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createContext,runInContext} from 'node:vm';
import {openDb} from '../src/db.ts';
import {createHandler} from '../src/app.ts';
import {passwordHash,totp,totpSecret} from '../src/auth.ts';
import {pauseSettings,savePause,pausedDocument} from '../src/site-pause.ts';

test('A public pause preserves existing account access and closes every public content entry',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'ff-pause-')),db=openDb(dir),password='Fictional pause test password',secret=totpSecret(),sessions:any={};
 for(const [uid,role] of [['alex','admin'],['sam','client']])db.prepare('INSERT INTO users(id,email,name,password,role,totp_secret) VALUES(?,?,?,?,?,?)').run(uid,uid+'@example.test',uid,passwordHash(password),role,role==='admin'?secret:null);
 let handle:any;const server=createServer((req,res)=>handle(req,res));await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+(server.address() as any).port;
 handle=createHandler({db,origin,cloud:true,requireVerification:false,readAsset:path=>readFileSync(new URL('../public/'+path,import.meta.url)),rateLimit:()=>true}).handle;
 async function call(who:string,path:string,method='GET',body?:any,headers:any={}){const res=await fetch(origin+path,{method,headers:{Connection:'close',Origin:origin,'Content-Type':'application/json',...sessions[who],...headers},body:body===undefined?undefined:JSON.stringify(body)});const text=await res.text();return {status:res.status,data:res.headers.get('content-type')?.includes('json')?JSON.parse(text):text,res};}
 try{
  for(const who of ['alex','sam']){const r=await call('','/api/auth/login','POST',{email:who+'@example.test',password,otp:totp(secret)});assert.equal(r.status,200);sessions[who]={Cookie:r.res.headers.get('set-cookie')!.split(';')[0],'X-CSRF-Token':r.data.csrf};}
  await t.test('default is open; only the owner can change availability',async()=>{
   assert.equal(pauseSettings(db).mode,'open');assert.equal((await call('','/')).status,200);
   assert.equal((await call('','/api/admin/site-pause')).status,401);assert.equal((await call('sam','/api/admin/site-pause')).status,403);
   for(const headers of [{Origin:'https://untrusted.example'},{'X-CSRF-Token':'wrong'}])assert.equal((await call('alex','/api/admin/site-pause','PUT',{mode:'break',version:1,message:'',return_on:''},headers)).status,403);
  });
  await t.test('pause settings validate, persist and reject stale edits without changing saved choices',async()=>{
   for(const change of [{mode:'unknown'},{message:42},{message:'x'.repeat(601)},{return_on:'2026-02-30'},{return_on:'2026-12-05T00:00:00Z'}])assert.equal((await call('alex','/api/admin/site-pause','PUT',{mode:'break',version:1,message:'',return_on:'',...change})).status,400);
   const first=await call('alex','/api/admin/site-pause','PUT',{mode:'break',version:1,message:'Private preview <script>bad()</script>',return_on:'2027-01-10'});assert.equal(first.status,200);assert.equal(first.data.version,2);
   assert.equal((await call('alex','/api/admin/site-pause','PUT',{mode:'open',version:1,message:'',return_on:''})).status,409);
   const reopened=openDb(dir);try{assert.equal(pauseSettings(reopened).message,first.data.message);}finally{reopened.close();}
   assert.ok(!JSON.stringify(db.prepare('SELECT * FROM audit').all()).includes(first.data.message));
  });
  await t.test('holding HTML prevents deep-link, static HTML and search-index bypasses',async()=>{
   for(const path of ['/','/about','/work','/contact','/creations','/faq','/index.html','/setup','/cloud-setup.html','/offline.html','/unknown','/portal','/portal/food']){
    const r=await call('',path);assert.equal(r.status,503,path);assert.match(r.data,/Taking a little breathing space/);assert.match(r.data,/&lt;script&gt;bad/);assert.doesNotMatch(r.data,/<script>bad/);assert.doesNotMatch(r.data,/data-public-render|Explore Alex’s website/);assert.equal(r.res.headers.get('cache-control'),'no-store');assert.match(r.res.headers.get('x-robots-tag')||'',/noindex/);
    const head=await call('',path,'HEAD');assert.equal(head.status,503);assert.equal(head.data,'');
   }
   assert.equal((await call('','/login')).status,200);
   assert.match((await call('','/robots.txt')).data,/Disallow: \//);assert.doesNotMatch((await call('','/sitemap.xml')).data,/<loc>/);
   assert.equal((await call('','/health')).data.ok,true);
   for(const path of ['/privacy','/privacy.html','/delete-account','/delete-account.html','/site-pause.css','/art-rest.svg'])assert.equal((await call('',path)).status,200,path);
  });
  await t.test('public API calls and new accounts close, account recovery remains reachable',async()=>{
   for(const path of ['/api/website','/api/services','/api/portfolio','/api/portfolio/media/any-photo','/api/contact','/api/nutrition/foods','/api/dashboard'])assert.equal((await call('',path)).status,503,path);
   assert.equal((await call('','/api/guest-dining','POST',{})).status,503);
   assert.equal((await call('','/api/auth/register','POST',{email:'new@example.test',password,name:'new'})).status,409);
   assert.equal((await call('','/api/session')).data.onboarding.open,false);assert.equal((await call('','/api/session')).data.availability.mode,'break');
   assert.equal((await call('','/api/policies')).status,200);
   const recovery=await call('','/api/auth/recovery-code','POST',{email:'sam@example.test',code:'not-a-real-code',password});assert.notEqual(recovery.status,503);
   assert.equal(db.prepare('SELECT COUNT(*) n FROM users').get()!.n,2);
  });
  await t.test('existing clients sign in, use their own data and still cannot enter owner tools',async()=>{
   const result=await call('','/api/auth/login','POST',{email:'sam@example.test',password});assert.equal(result.status,200);
   assert.equal((await call('sam','/api/dashboard')).status,200);assert.equal((await call('sam','/api/admin/dashboard')).status,403);
   assert.equal((await call('sam','/api/profile','PUT',{name:'Sam during the break'})).status,200);
   assert.equal((await call('sam','/api/session')).data.user.name,'Sam during the break');
   for(const path of ['/about','/index.html'])assert.equal((await call('sam',path,'HEAD',undefined,{'X-CSRF-Token':''})).status,200);
  });
  await t.test('a maintenance pause and an explicit reopening preserve existing site settings and records',async()=>{
   const original=db.prepare('SELECT * FROM site_modes').get();
   savePause(db,{...pauseSettings(db),mode:'maintenance',message:'',return_on:''},'alex');assert.match((await call('','/')).data,/freshen things up/);
   savePause(db,{...pauseSettings(db),mode:'open'},'alex');assert.equal((await call('','/')).status,200);assert.equal((await call('','/api/website')).status,200);assert.deepEqual(db.prepare('SELECT * FROM site_modes').get(),original);
   assert.equal((await call('sam','/api/session')).data.user.name,'Sam during the break');
  });
 }finally{await new Promise<void>(r=>server.close(()=>r()));db.close();rmSync(dir,{recursive:true,force:true});}
});

test('Pause UI leaves only existing account journeys and escapes the preview',()=>{
 const c=createContext({esc:(value:any)=>String(value).replace(/</g,'&lt;'),document:{addEventListener(){}},window:{addEventListener(){}},Intl,session:{availability:{mode:'break'},user:null}});runInContext(readFileSync(new URL('../public/site-mode.js',import.meta.url),'utf8'),c);
 for(const path of ['/about','/work','/chef','/creations','/contact','/register','/google-setup','/test-admin'])assert.equal(runInContext(`publicRouteVisible(${JSON.stringify(path)})`,c),false,path);
 for(const path of ['/login','/recover','/reset','/privacy','/terms','/portal','/portal/profile','/plan/x','/request/x'])assert.equal(runInContext(`publicRouteVisible(${JSON.stringify(path)})`,c),true,path);
 assert.match(runInContext("pauseMarkup({mode:'break',message:'   ',return_on:'2026-02-30'},true)",c),/Sorry to miss you/);assert.doesNotMatch(runInContext("pauseMarkup({mode:'break',message:'   ',return_on:'2026-02-30'},true)",c),/Planned return/);
 const html=pausedDocument(readFileSync(new URL('../public/index.html',import.meta.url),'utf8'),{mode:'break',message:'<img src=x onerror=bad()>',return_on:'',version:1});assert.ok(!html.includes('<img src=x'));assert.ok(html.includes('&lt;img src=x'));assert.match(html,/<nav id="main-menu"[^>]*><\/nav><template data-paused-shell>/);assert.match(html,/<template data-paused-shell><footer/);
});
