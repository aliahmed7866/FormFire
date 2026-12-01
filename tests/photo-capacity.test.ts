import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash,randomBytes} from 'node:crypto';
import {saveMedia,cleanJpeg,mediaLimits,mediaUsage} from '../src/publishing.ts';
import {storePhoto,photoBytes,removePhoto,type PhotoStore} from '../src/photo-storage.ts';
import {createWorkspaceBackup,backupChunk,backupPhotoPart,restoreWorkspaceBackup,finishWorkspaceBackup} from '../src/workspace-backup.ts';
const jpeg=readFileSync(new URL('./fixtures/portfolio-test.jpg',import.meta.url));
function db(seed=true){const d=new DatabaseSync(':memory:');d.exec('PRAGMA foreign_keys=ON;CREATE TABLE migrations(version INTEGER PRIMARY KEY)');for(const f of readdirSync(new URL('../migrations/',import.meta.url)).filter(f=>f.endsWith('.sql')).sort()){d.exec(readFileSync(new URL('../migrations/'+f,import.meta.url),'utf8'));d.prepare('INSERT INTO migrations VALUES(?)').run(Number(f.split('_')[0]));}if(seed)d.prepare("INSERT INTO users(id,email,name,password,role) VALUES('owner','owner@example.test','Owner','test-hash','admin')").run();else{d.exec('PRAGMA defer_foreign_keys=ON');for(const r of d.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name<>'migrations'").all())d.exec('DELETE FROM "'+r.name+'"');}return d;}
const auth=()=>{};
function store(){const data=new Map<string,Uint8Array>();return {data,put:async(id:string,b:Uint8Array)=>{data.set(id,b);},get:async(id:string)=>data.get(id)||null,remove:async(id:string)=>{data.delete(id);}};}
function photo(n:number,size=900000){const extra=Buffer.alloc(size-jpeg.length,17+n);extra.writeUInt32BE(n);return Buffer.concat([jpeg.subarray(0,-2),extra,jpeg.subarray(-2)]);}
test('1 GB quota counts reservations, deduplicates, and preserves legacy photos',async()=>{
 const d=db(),s=store();try{
  const old=saveMedia(d,jpeg,'owner');assert.deepEqual(await photoBytes(d,old.id,s),cleanJpeg(jpeg).bytes);
  const fresh=await storePhoto(d,photo(1),'owner',s,auth);assert.equal(d.prepare('SELECT length(bytes) n FROM portfolio_media WHERE id=?').get(fresh.id)!.n,0);
  assert.equal((await storePhoto(d,photo(1),'owner',s,auth)).id,fresh.id);assert.equal(s.data.size,1);
  d.prepare('UPDATE portfolio_media SET size=? WHERE id=?').run(mediaLimits.total-fresh.size,old.id);assert.equal(mediaUsage(d).bytes,1000000000);
  await assert.rejects(storePhoto(d,photo(2),'owner',s,auth),/full/);assert.equal(s.data.size,1);
 }finally{d.close();}
});
test('failed external writes reserve quota, can retry after restart, and cannot publish half an upload',async()=>{
 const d=db(),s=store();let fail=true;const flaky={...s,put:async(id:string,b:Uint8Array)=>{if(fail)throw Error('connection interrupted');await s.put(id,b);}};
 try{
  await assert.rejects(storePhoto(d,jpeg,'owner',flaky,auth),/interrupted/);const pending=d.prepare('SELECT * FROM portfolio_media').get()!;assert.equal(pending.state,'pending');
  await assert.rejects(photoBytes(d,String(pending.id),s),/unavailable/);assert.throws(()=>createWorkspaceBackup(d,'owner',randomBytes(32).toString('base64'),true),/unfinished/);
  fail=false;const ready=await storePhoto(d,jpeg,'owner',flaky,auth);assert.equal(ready.id,pending.id);assert.equal(mediaUsage(d).count,1);
  let permitted=true;await assert.rejects(storePhoto(d,photo(2),'owner',{...s,put:async(id,b)=>{await s.put(id,b);permitted=false;}},()=>{if(!permitted)throw Error('session revoked');}),/revoked/);
  assert.equal(d.prepare("SELECT count(*) n FROM portfolio_media WHERE state='pending'").get()!.n,1);
  await removePhoto(d,ready.id,'owner',s,auth);assert.equal(s.data.has(ready.id),false);
 }finally{d.close();}
});
test('multipart backup roundtrip checks photo completeness, corruption, ownership and deletion pins',async()=>{
 const d=db(),s=store(),key=randomBytes(32).toString('base64');try{
  for(let n=0;n<9;n++)await storePhoto(d,photo(n),'owner',s,auth);
  const info=createWorkspaceBackup(d,'owner',key,true)!;assert.equal(info.photo_parts,2);assert.ok(info.total_bytes<100000,'photo bytes are not duplicated in the core snapshot');
  const frames=Array.from({length:info.chunk_count},(_,i)=>backupChunk(d,info.id,i,'owner'));
  await assert.rejects(backupPhotoPart(d,info.id,1,'stranger',key,s),/unavailable/);
  await assert.rejects(backupPhotoPart(d,info.id,1,'owner',randomBytes(32).toString('base64'),s),/authentication/);
  const one=await backupPhotoPart(d,info.id,1,'owner',key,s),two=await backupPhotoPart(d,info.id,2,'owner',key,s);
  assert.ok(JSON.stringify(one).length<16*1024*1024);const mid=String(d.prepare('SELECT id FROM portfolio_media LIMIT 1').get()!.id);
  await assert.rejects(removePhoto(d,mid,'owner',s,auth),/unfinished backup/);
  for(const bad of [[],one.frames,[...two.frames,...one.frames],[...one.frames,...two.frames.slice(0,-1)]]){const target=db(false);try{assert.throws(()=>restoreWorkspaceBackup(target,frames,key,bad));assert.equal(target.prepare('SELECT count(*) n FROM users').get()!.n,0);}finally{target.close();}}
  const target=db(false);try{restoreWorkspaceBackup(target,frames,key,[...one.frames,...two.frames]);for(const row of target.prepare('SELECT * FROM portfolio_media').all()){assert.equal(row.storage,'inline');assert.equal(createHash('sha256').update(row.bytes as Uint8Array).digest('hex'),row.sha256);}assert.equal(target.prepare('SELECT count(*) n FROM portfolio_media').get()!.n,9);}finally{target.close();}
  finishWorkspaceBackup(d,info.id,'owner');await removePhoto(d,mid,'owner',s,auth);
 }finally{d.close();}
});
test('a full 1 GB photo catalogue can snapshot metadata without reading or duplicating the image payloads',()=>{
 const d=db(),key=randomBytes(32).toString('base64');try{
  const insert=d.prepare("INSERT INTO portfolio_media(id,sha256,bytes,size,width,height,storage) VALUES(?,?,X'',1000000,2560,1920,'external')");
  d.exec('BEGIN');for(let n=0;n<1000;n++)insert.run('capacity-'+n,'capacity-sha-'+n);d.exec('COMMIT');
  const info=createWorkspaceBackup(d,'owner',key,true)!;assert.equal(mediaUsage(d).bytes,1000000000);assert.equal(info.photo_parts,125);assert.ok(info.total_bytes<1024*1024);assert.equal(d.prepare('SELECT count(*) n FROM workspace_backup_media').get()!.n,1000);
 }finally{d.close();}
});
