import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer} from 'node:http';
import {openDb} from '../src/db.ts';
import {createHandler} from '../src/app.ts';
import {passwordHash,totpSecret,totp} from '../src/auth.ts';

test('Owner guide is read-only, private, uncached and rechecks account permissions on every request',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'ff-guide-access-')),db=openDb(dir),secret=totpSecret(),password='Fictional guide test password';
 for(const [id,role]of [['owner','admin'],['client','client']])db.prepare('INSERT INTO users(id,email,name,password,role,totp_secret) VALUES(?,?,?,?,?,?)').run(id,id+'@example.test',id,passwordHash(password),role,role==='admin'?secret:null);
 let handler:ReturnType<typeof createHandler>['handle'];
 const server=createServer((req,res)=>handler(req,res));await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+(server.address() as {port:number}).port;
 handler=createHandler({db,origin,cloud:true,readAsset:path=>readFileSync(new URL('../public/'+path,import.meta.url))}).handle;
 const sessions:Record<string,Record<string,string>>={};
 const call=(path:string,who='',method='GET',body?:unknown)=>fetch(origin+path,{method,headers:{Connection:'close',Origin:origin,'Content-Type':'application/json',...(sessions[who]||{})},body:body===undefined?undefined:JSON.stringify(body)});
 try{
  assert.equal((await call('/api/admin/guide')).status,401);
  for(const who of ['owner','client']){const res=await call('/api/auth/login','','POST',{email:who+'@example.test',password,otp:totp(secret)});assert.equal(res.status,200);const data=await res.json();sessions[who]={Cookie:res.headers.get('set-cookie')!.split(';')[0],'X-CSRF-Token':data.csrf};}
  assert.equal((await call('/api/admin/guide','client')).status,403);
  const before=db.prepare('SELECT count(*) n FROM audit').get()!.n;
  const response=await call('/api/admin/guide','owner');assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');
  const guide=await response.json();assert.ok(guide.articles.length>=22);assert.ok(guide.quickStart.length>=4);assert.ok(!JSON.stringify(guide).includes('owner@example.test'));
  assert.equal(db.prepare('SELECT count(*) n FROM audit').get()!.n,before,'Reading the manual changes no business records');
  assert.equal((await call('/api/admin/guide','owner','POST',{})).status,404);
  db.prepare("UPDATE users SET role='client' WHERE id='owner'").run();assert.equal((await call('/api/admin/guide','owner')).status,403);
  db.prepare("UPDATE users SET role='admin' WHERE id='owner'").run();assert.equal((await call('/api/admin/guide','owner')).status,200);
  await call('/api/auth/logout','owner','POST',{});assert.equal((await call('/api/admin/guide','owner')).status,401);
  for(const file of ['owner-guide.js','owner-guide.css']){const res=await call('/'+file);assert.equal(res.status,200);assert.equal(await res.text(),readFileSync(new URL('../public/'+file,import.meta.url),'utf8'));}
 }finally{await new Promise<void>(resolve=>server.close(()=>resolve()));db.close();rmSync(dir,{recursive:true,force:true});}
});
