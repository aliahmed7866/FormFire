import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {openDb} from '../src/db.ts';
import {previewPlanPublication,publishPlan} from '../src/plan-publishing.ts';
import {createApp} from '../src/server.ts';
import {instanceCookie} from '../src/instance.ts';
import {digest} from '../src/auth.ts';
function prepare(db:any){
 for(const [id,role] of [['owner','admin'],['other-owner','admin'],['client','client'],['other','client']])db.prepare('INSERT INTO users(id,email,name,password,role,verified,profile) VALUES(?,?,?,?,?,1,?)').run(id,id+'@fixture.test',id,'fixture',role,JSON.stringify({dietary:'Check ingredient labels',preferences:'Quick lunches',goals:'Regular meals'}));
 db.prepare("INSERT INTO requests(id,user_id,service_id,kind,details,status,active,idempotency_key) VALUES('request','client','both','coaching','{}','approved',1,'request')").run();
}
function fixture(){const dir=mkdtempSync('/tmp/ff-publication-'),db=openDb(dir);prepare(db);return {db,close(){db.close();rmSync(dir,{recursive:true,force:true});}};}
const input={request_id:'request',template_id:'starter-meals',customisation:'Discussed together'};
test('Preview is read-only; retries preserve one immutable client version across content changes',()=>{
 const f=fixture();try{
 const preview=previewPlanPublication(f.db,input);assert.equal(preview.client.name,'client');assert.match(preview.client.dietary,/labels/);assert.equal(preview.version,1);assert.ok(preview.warnings.length);assert.equal(f.db.prepare('SELECT count(*) n FROM assignments').get()?.n,0);
 const b={...input,review_revision:preview.revision,idempotency_key:'stable-publish'},saved=publishPlan(f.db,'owner',b);assert.equal(publishPlan(f.db,'owner',b).id,saved.id);
 const original=f.db.prepare('SELECT snapshot FROM assignments WHERE id=?').get(saved.id)?.snapshot;
 f.db.prepare("UPDATE recipes SET title='Changed title',version=version+1 WHERE id='starter-oats'").run();assert.equal(publishPlan(f.db,'owner',b).id,saved.id,'Retry returns saved result even when the source changes');
 assert.equal(f.db.prepare('SELECT count(*) n FROM assignments').get()?.n,1);assert.equal(f.db.prepare('SELECT snapshot FROM assignments WHERE id=?').get(saved.id)?.snapshot,original);
 assert.throws(()=>publishPlan(f.db,'owner',{...b,customisation:'Changed intent'}),/already used/);
 const next=previewPlanPublication(f.db,input);assert.equal(next.version,2);assert.notEqual(next.revision,preview.revision);
 assert.throws(()=>publishPlan(f.db,'other-owner',b),/changed/,'Another owner cannot reuse this owner’s result');
 assert.equal(publishPlan(f.db,'owner',{...input,idempotency_key:'next',review_revision:next.revision}).version,2);
 }finally{f.close();}
});
test('Stale template, recipe, client and active-service changes stop publication until reviewed again',()=>{
 const f=fixture();try{for(const update of ["UPDATE templates SET version=version+1 WHERE id='starter-meals'","UPDATE recipes SET preparation='Changed method',version=version+1 WHERE id='starter-oats'","UPDATE users SET profile_version=profile_version+1,profile='{}' WHERE id='client'"]){const p=previewPlanPublication(f.db,input);f.db.exec(update);assert.throws(()=>publishPlan(f.db,'owner',{...input,idempotency_key:update,review_revision:p.revision}),/changed/);}
 const p=previewPlanPublication(f.db,input);f.db.prepare("UPDATE requests SET active=0 WHERE id='request'").run();assert.throws(()=>publishPlan(f.db,'owner',{...input,idempotency_key:'paused',review_revision:p.revision}),/active coaching/);assert.equal(f.db.prepare('SELECT count(*) n FROM assignments').get()?.n,0);
 }finally{f.close();}
});
test('Reviewed writes validate keys, roll back together and never preview another client’s private recipe',()=>{
 const f=fixture();try{
 const p=previewPlanPublication(f.db,input);for(const key of ['',1,' '.repeat(3),'x'.repeat(101)])assert.throws(()=>publishPlan(f.db,'owner',{...input,idempotency_key:key,review_revision:p.revision}));
 assert.throws(()=>publishPlan(f.db,'owner',{...input,idempotency_key:'missing-review'}),/review/);
 f.db.exec("CREATE TRIGGER reject_publication BEFORE INSERT ON plan_publication_submissions BEGIN SELECT RAISE(ABORT,'fixture rollback'); END");assert.throws(()=>publishPlan(f.db,'owner',{...input,idempotency_key:'rollback',review_revision:p.revision}),/rollback/);assert.equal(f.db.prepare('SELECT count(*) n FROM assignments').get()?.n,0);
 f.db.prepare("UPDATE recipes SET client_id='other' WHERE id='starter-oats'").run();assert.throws(()=>previewPlanPublication(f.db,input),/another client/);
 }finally{f.close();}
});
test('Preview and publish endpoints enforce admin, Origin and CSRF boundaries',async()=>{
 const dir=mkdtempSync('/tmp/ff-publication-api-'),origin='http://127.0.0.1:8150',app=createApp({dataDir:dir,origin,requireVerification:true});prepare(app.db);
 for(const id of ['owner','client'])app.db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(digest(id),id,'csrf',Date.now()+60000);
 await new Promise<void>(r=>app.server.listen(8150,'127.0.0.1',r));
 const call=async(who:string,path:string,b:any,extra={})=>{const r=await fetch(origin+'/api/admin/assignments'+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',Cookie:instanceCookie(origin)+'='+who,'X-CSRF-Token':'csrf',...extra},body:JSON.stringify(b)});return {status:r.status,data:await r.json()};};
 try{assert.equal((await call('','/preview',input)).status,401);assert.equal((await call('client','/preview',input)).status,403);assert.equal((await call('owner','/preview',input,{'X-CSRF-Token':''})).status,403);assert.equal((await call('owner','/preview',input,{Origin:'https://elsewhere.test'})).status,403);const p=await call('owner','/preview',input);assert.equal(p.status,200);assert.equal((await call('owner','',{...input,idempotency_key:'api',review_revision:p.data.revision})).status,201);
 }finally{await new Promise<void>(r=>app.server.close(()=>r()));app.db.close();rmSync(dir,{recursive:true,force:true});}
});
