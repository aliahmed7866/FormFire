import {createFollowup} from '../src/client-followups.ts';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync,mkdtempSync,writeFileSync,rmSync,statSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {randomBytes,createCipheriv,createDecipheriv} from 'node:crypto';
import {seedContent} from '../src/seed.ts';
import {createWorkspaceBackup,backupStatus,backupChunk,finishWorkspaceBackup,restoreWorkspaceBackup,backupLimits} from '../src/workspace-backup.ts';
const migrations=new URL('../migrations/',import.meta.url),jpeg=readFileSync(new URL('fixtures/portfolio-test.jpg',import.meta.url));
function database(seed=false){
 const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON;CREATE TABLE migrations(version INTEGER PRIMARY KEY)');
 for(const file of readdirSync(migrations).filter(f=>/^\d+_.*\.sql$/.test(f)).sort()){db.exec(readFileSync(new URL(file,migrations),'utf8'));db.prepare('INSERT INTO migrations VALUES(?)').run(Number(file.split('_')[0]));}
 if(seed)seedContent(db);else for(const {name} of db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name<>'migrations'").all() as {name:string}[])db.exec('DELETE FROM "'+name+'"');
 return db;
}
function fixture(){
 const db=database(true);
 db.prepare('INSERT INTO guest_dining(id,name,email,occasion,guests,status,version,updated_at) VALUES(?,?,?,?,?,?,?,?)').run('guest','Guest','guest@example.test','Private gathering',5,'contacted',2,'2026-12-03 10:00:00');
 db.prepare('INSERT INTO users(id,email,name,password,role,totp_secret,profile) VALUES(?,?,?,?,?,?,?)').run('owner','owner@example.test','Owner','stored-owner-hash','admin','encrypted-in-archive-only','{}');
 db.prepare('INSERT INTO users(id,email,name,password,role,profile) VALUES(?,?,?,?,?,?)').run('client','private@example.test','Private client','stored-client-hash','client','{"goal":"Enjoy movement"}');
 db.prepare('INSERT INTO requests(id,user_id,service_id,kind,details,idempotency_key) VALUES(?,?,?,?,?,?)').run('request','client','both','coaching','{"private":"Preferences"}','request-key');
 db.prepare('INSERT INTO checkins(id,user_id,week,progress,energy,notes,reflection) VALUES(?,?,?,?,?,?,?)').run('visual-checkin','client','2026-11-30','Found a manageable routine',3,'Private optional note',JSON.stringify({version:1,goal:{id:'strength',label:'Get stronger'},answers:[{id:'support',question:'How can Alex help?',choice_id:'technique',label:'Help with technique'}]}));
 db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run('old-session','client','old-csrf',Date.now()+100000);
 db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run('suspended-owner','owner','owner-csrf',Date.now()+100000);
 db.prepare('INSERT INTO practice_sessions(client_session_id,parent_session_id) VALUES(?,?)').run('old-session','suspended-owner');
 db.prepare('INSERT INTO tokens VALUES(?,?,?,?)').run('old-reset','client','reset',Date.now()+100000);
 db.prepare('INSERT INTO outbox(id,user_id,kind,token) VALUES(?,?,?,?)').run('outbox','client','reset','plaintext-code');
 db.prepare('INSERT INTO recovery_codes(hash,user_id) VALUES(?,?)').run('old-recovery-hash','client');
 db.prepare('INSERT INTO google_transactions VALUES(?,?,?,?,?,?)').run('state','browser','nonce','verifier','/portal',Date.now()+100000);
 db.prepare('INSERT INTO google_identities(subject,user_id) VALUES(?,?)').run('provider-subject','client');
 db.prepare('INSERT INTO portfolio_media(id,sha256,bytes,size,width,height) VALUES(?,?,?,?,?,?)').run('photo','fixture-sha',jpeg,jpeg.length,40,30);
 db.prepare('INSERT INTO portfolio_entries(id,draft,published) VALUES(?,?,?)').run('creation','{"title":"Private draft","media_id":"photo"}','{"title":"Public plate","media_id":"photo"}');
 db.prepare('UPDATE site_content SET published=? WHERE id=1').run('{"hero_first":"Saved website copy"}');
 db.prepare('UPDATE workspace_settings SET published=?,published_at=CURRENT_TIMESTAMP WHERE id=1').run('{"business_name":"Owner approved business","privacy_text":"Approved policy"}');
 db.prepare("UPDATE site_pause SET mode='break',message='Saved break message',return_on='2027-01-10',version=2 WHERE id=1").run();
 createFollowup(db,'client',{title:'Private next step in backup',due_on:'2026-12-12',idempotency_key:'backup-followup'},'owner');
 return db;
}
function archive(db:DatabaseSync,key=randomBytes(32).toString('base64')){const info=createWorkspaceBackup(db,'owner',key)!;return {info,key,frames:Array.from({length:info.chunk_count},(_,i)=>backupChunk(db,info.id,i,'owner'))};}
function changedPayload(frame:any,key:string,change:(payload:any)=>void){
 const rawKey=Buffer.from(key,'base64'),aad=Buffer.from(frame.format+'\n'+frame.id+'\n'+frame.index),dec=createDecipheriv('aes-256-gcm',rawKey,Buffer.from(frame.iv,'base64'));dec.setAAD(aad);dec.setAuthTag(Buffer.from(frame.tag,'base64'));const payload=JSON.parse(Buffer.concat([dec.update(Buffer.from(frame.data,'base64')),dec.final()]).toString());change(payload);
 const iv=randomBytes(12),enc=createCipheriv('aes-256-gcm',rawKey,iv);enc.setAAD(aad);return {...frame,iv:iv.toString('base64'),data:Buffer.concat([enc.update(JSON.stringify(payload)),enc.final()]).toString('base64'),tag:enc.getAuthTag().toString('base64')};
}
test('encrypted snapshot restores complete records, binary photos, credentials and policy snapshots without resurrecting access',()=>{
 const source=fixture(),target=database();try{
  const {info,key,frames}=archive(source);
  assert.ok(info.chunk_count>2&&info.chunk_count<=backupLimits.chunks);assert.ok(info.total_bytes<=backupLimits.archive);
  const serialized=frames.map(f=>JSON.stringify(f)+'\n').join('');assert.equal(Buffer.byteLength(serialized),info.total_bytes);
  for(const secret of ['private@example.test','stored-owner-hash','encrypted-in-archive-only','plaintext-code',key])assert.ok(!serialized.includes(secret));
  source.prepare('UPDATE users SET name=? WHERE id=?').run('Changed after backup','client');
  const report=restoreWorkspaceBackup(target,frames,key);assert.equal(report.schema_version,27);assert.ok(report.restored_rows>100);
  assert.deepEqual({...target.prepare('SELECT status,version,updated_at FROM guest_dining WHERE id=?').get('guest')},{status:'contacted',version:2,updated_at:'2026-12-03 10:00:00'});
  assert.equal(target.prepare('SELECT name FROM users WHERE id=?').get('client')!.name,'Private client');
  assert.equal(target.prepare('SELECT title FROM client_followups WHERE user_id=?').get('client')!.title,'Private next step in backup');
  assert.deepEqual(JSON.parse(String(target.prepare('SELECT reflection FROM checkins WHERE id=?').get('visual-checkin')!.reflection)),JSON.parse(String(source.prepare('SELECT reflection FROM checkins WHERE id=?').get('visual-checkin')!.reflection)));
  assert.deepEqual({...target.prepare('SELECT mode,message,return_on,version FROM site_pause WHERE id=1').get()},{mode:'break',message:'Saved break message',return_on:'2027-01-10',version:2});
  assert.equal(target.prepare('SELECT password FROM users WHERE id=?').get('owner')!.password,'stored-owner-hash');
  assert.equal(target.prepare('SELECT totp_secret FROM users WHERE id=?').get('owner')!.totp_secret,'encrypted-in-archive-only');
  assert.deepEqual(Buffer.from(target.prepare('SELECT bytes FROM portfolio_media').get()!.bytes as Uint8Array),jpeg);
  assert.match(String(target.prepare('SELECT published FROM workspace_settings').get()!.published),/Approved policy/);
  assert.equal(target.prepare('SELECT subject FROM google_identities').get()!.subject,'provider-subject');
  for(const table of ['practice_sessions','sessions','tokens','outbox','google_transactions','recovery_codes','workspace_backups','workspace_backup_chunks'])assert.equal(target.prepare('SELECT count(*) n FROM '+table).get()!.n,0,table);
  assert.equal(target.prepare('PRAGMA integrity_check').get()!.integrity_check,'ok');assert.equal(target.prepare('PRAGMA foreign_key_check').all().length,0);
  assert.throws(()=>backupChunk(source,info.id,0,'client'),/unavailable/);assert.throws(()=>backupChunk(source,info.id,999,'owner'),/not found/);
  assert.throws(()=>createWorkspaceBackup(source,'owner',randomBytes(32).toString('base64')),/already exists/);
  assert.equal(finishWorkspaceBackup(source,info.id,'owner').removed,true);assert.equal(backupStatus(source,undefined,'owner'),null);
 }finally{source.close();target.close();}
});
test('wrong key, tampering, missing/reordered/duplicated/trailing frames roll back every restored row',()=>{
 const source=fixture();try{
  const {key,frames}=archive(source);const flipped=structuredClone(frames);flipped[1].data=(flipped[1].data[0]==='A'?'B':'A')+flipped[1].data.slice(1);
  const cases=[{frames,key:randomBytes(32).toString('base64')},{frames:flipped,key},{frames:frames.slice(0,-1),key},{frames:[frames[0],frames[2],frames[1],...frames.slice(3)],key},{frames:[frames[0],frames[1],...frames.slice(1)],key},{frames:[...frames,frames[0]],key}];
  for(const item of cases){const target=database();try{assert.throws(()=>restoreWorkspaceBackup(target,item.frames,item.key));assert.equal(target.prepare('SELECT count(*) n FROM users').get()!.n,0);assert.equal(target.prepare('SELECT count(*) n FROM services').get()!.n,0);}finally{target.close();}}
 }finally{source.close();}
});
test('restore refuses nonempty databases, schema mismatches, authenticated unknown tables, malformed rows and oversized input',()=>{
 const source=fixture();try{
  const {key,frames}=archive(source);assert.throws(()=>restoreWorkspaceBackup(source,frames,key),/new empty/);
  const target=database();try{target.exec('ALTER TABLE users ADD COLUMN unexpected TEXT');assert.throws(()=>restoreWorkspaceBackup(target,frames,key),/schema/);}finally{target.close();}
  const mutations=[(p:any)=>{p.table='users); DROP TABLE users;--';},(p:any)=>{p.rows=[[{sql:'DROP TABLE users'}]];}];
  for(const mutation of mutations){const target=database();try{const altered=[...frames];altered[1]=changedPayload(altered[1],key,mutation);assert.throws(()=>restoreWorkspaceBackup(target,altered,key));assert.equal(target.prepare('SELECT count(*) n FROM users').get()!.n,0);}finally{target.close();}}
  const target2=database();try{assert.throws(()=>restoreWorkspaceBackup(target2,['x'.repeat(backupLimits.frame+1)],key),/size limit/);}finally{target2.close();}
 }finally{source.close();}
});
test('snapshot failure leaves no temporary rows, expiry clears chunks and invalid keys never start a snapshot',()=>{
 const source=fixture();try{
  for(const key of ['',randomBytes(31).toString('base64'),'x'.repeat(44)])assert.throws(()=>createWorkspaceBackup(source,'owner',key),/recovery key/);
  source.prepare('UPDATE users SET profile=? WHERE id=?').run('x'.repeat(backupLimits.page),'client');assert.throws(()=>archive(source),/page limit/);
  assert.equal(source.prepare('SELECT count(*) n FROM workspace_backups').get()!.n,0);assert.equal(source.prepare('SELECT count(*) n FROM workspace_backup_chunks').get()!.n,0);
  source.prepare('UPDATE users SET profile=? WHERE id=?').run('{}','client');const {info}=archive(source);source.prepare('UPDATE workspace_backups SET expires_at=0 WHERE id=?').run(info.id);
  assert.equal(backupStatus(source,undefined,'owner'),null);assert.equal(source.prepare('SELECT count(*) n FROM workspace_backup_chunks').get()!.n,0);
 }finally{source.close();}
});
test('operator restore CLI creates a private isolated database, refuses overwrite and removes failed restore output',()=>{
 const source=fixture(),dir=mkdtempSync(join(tmpdir(),'ff-workspace-restore-'));
 try{
  const {key,frames}=archive(source),archivePath=join(dir,'workspace.ffworkspace'),keyPath=join(dir,'key.txt'),output=join(dir,'restored');
  writeFileSync(archivePath,frames.map(f=>JSON.stringify(f)+'\n').join(''),{mode:0o600});writeFileSync(keyPath,'FORMFIRE-WORKSPACE-KEY-V1\n'+key+'\n',{mode:0o600});
  const run=(out:string)=>spawnSync(process.execPath,['scripts/restore-workspace-backup.ts',archivePath,keyPath,out],{cwd:new URL('../',import.meta.url),encoding:'utf8'});
  const good=run(output);assert.equal(good.status,0,good.stderr);assert.equal(statSync(output).mode&0o777,0o700);assert.equal(statSync(join(output,'form-fire.sqlite')).mode&0o777,0o600);
  const reopened=new DatabaseSync(join(output,'form-fire.sqlite'));assert.equal(reopened.prepare('SELECT count(*) n FROM users').get()!.n,2);reopened.close();
  assert.notEqual(run(output).status,0);assert.ok(existsSync(join(output,'form-fire.sqlite')));
  writeFileSync(keyPath,'FORMFIRE-WORKSPACE-KEY-V1\n'+randomBytes(32).toString('base64')+'\n');const failed=join(dir,'failed');assert.notEqual(run(failed).status,0);assert.ok(!existsSync(failed));
 }finally{source.close();rmSync(dir,{recursive:true,force:true});}
});
