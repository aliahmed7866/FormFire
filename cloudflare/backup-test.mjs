// Isolated actual-workerd verification. This fixture Worker is never deployed.
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import {build} from 'esbuild';
import {readFile,readdir,mkdtemp,rm} from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {randomBytes,createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {restoreWorkspaceBackup,backupLimits} from '../src/workspace-backup.ts';
const migrations=[];for(const file of (await readdir('migrations')).filter(f=>/^\d+_.*\.sql$/.test(f)).sort())migrations.push({version:Number(file.split('_')[0]),sql:await readFile('migrations/'+file,'utf8')});
const photo=await readFile('tests/fixtures/portfolio-test.jpg');
const worker=`
import {DurableObject} from 'cloudflare:workers';
import {Buffer} from 'node:buffer';
import {createHash} from 'node:crypto';
import {durableDatabase} from './sqlite.ts';
import {transaction} from '../src/transactions.ts';
import {createWorkspaceBackup,backupChunk,backupStatus,finishWorkspaceBackup,restoreWorkspaceBackup,BackupError} from '../src/workspace-backup.ts';
const migrations=${JSON.stringify(migrations)},photo=${JSON.stringify(photo.toString('base64'))};
export default {fetch(request,env){const url=new URL(request.url),name=url.pathname.split('/')[1];return env.FIXTURES.getByName(name).respond(request);}};
export class Fixture extends DurableObject {
 constructor(ctx,env){super(ctx,env);this.db=durableDatabase(ctx.storage);ctx.blockConcurrencyWhile(()=>{this.db.exec('CREATE TABLE IF NOT EXISTS migrations(version INTEGER PRIMARY KEY)');for(const m of migrations){if(!this.db.prepare('SELECT version FROM migrations WHERE version=?').get(m.version))transaction(this.db,()=>{this.db.exec(m.sql);this.db.prepare('INSERT INTO migrations VALUES(?)').run(m.version);});}});}
 async respond(request){const url=new URL(request.url),path=url.pathname.split('/').slice(2).join('/'),b=request.method==='POST'?await request.json():{};try{
 if(path==='seed'){transaction(this.db,()=>{this.db.prepare('INSERT INTO users(id,email,name,password,role,totp_secret) VALUES(?,?,?,?,?,?)').run('owner','owner@example.test','Owner','preserved-password-hash','admin','preserved-totp-secret');this.db.prepare('INSERT INTO users(id,email,name,password,role) VALUES(?,?,?,?,?)').run('client','client@example.test','Client','client-password-hash','client');this.db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run('old-session','client','csrf',Date.now()+100000);this.db.prepare('INSERT INTO recovery_codes(hash,user_id) VALUES(?,?)').run('old-code','client');const bytes=b.large?Buffer.alloc(300*1024,73):Buffer.from(photo,'base64');for(let i=0;i<(b.large?103:1);i++){const image=b.large&&i===102?bytes.subarray(0,120*1024):bytes;this.db.prepare('INSERT INTO portfolio_media(id,sha256,bytes,size,width,height) VALUES(?,?,?,?,?,?)').run('photo-'+i,'sha-'+i,image,image.length,40,30);}this.db.prepare('UPDATE workspace_settings SET published=? WHERE id=1').run('{"business_name":"Fixture business"}');});return Response.json({ok:true});}
 if(path==='create')return Response.json(createWorkspaceBackup(this.db,'owner',b.key));
 if(path==='chunk')return Response.json(backupChunk(this.db,url.searchParams.get('id'),Number(url.searchParams.get('index')),'owner'));
 if(path==='status')return Response.json(backupStatus(this.db,undefined,'owner'));
 if(path==='finish')return Response.json(finishWorkspaceBackup(this.db,b.id,'owner'));
 if(path==='clear'){transaction(this.db,()=>{for(const {name}of this.db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name<>'migrations'").all())this.db.exec('DELETE FROM "'+name+'"');});return Response.json({ok:true});}
 if(path==='restore')return Response.json(restoreWorkspaceBackup(this.db,b.frames,b.key));
 if(path==='summary')return Response.json({users:this.db.prepare('SELECT count(*) n FROM users').get().n,sessions:this.db.prepare('SELECT count(*) n FROM sessions').get().n,codes:this.db.prepare('SELECT count(*) n FROM recovery_codes').get().n,photos:this.db.prepare('SELECT count(*) n FROM portfolio_media').get().n,bytes:this.db.prepare('SELECT sum(size) n FROM portfolio_media').get().n,photo_sha:this.db.prepare('SELECT bytes FROM portfolio_media LIMIT 1').get()?createHash('sha256').update(Buffer.from(this.db.prepare('SELECT bytes FROM portfolio_media LIMIT 1').get().bytes)).digest('hex'):null});
 return new Response('Not found',{status:404});
 }catch(error){return Response.json({error:error.message},{status:error instanceof BackupError?error.status:500});}}
}
`;
const compiled=await build({stdin:{contents:worker,resolveDir:resolve('cloudflare'),sourcefile:'backup-fixture-worker.js',loader:'js'},bundle:true,write:false,format:'esm',platform:'neutral',target:'es2024',external:['node:*','cloudflare:*']});
const directory=await mkdtemp(join(tmpdir(),'ff-cloud-backup-'));
const options={name:'ff-backup-fixtures',modules:true,script:compiled.outputFiles[0].text,compatibilityDate:'2026-11-16',compatibilityFlags:['nodejs_compat'],durableObjects:{FIXTURES:{className:'Fixture',useSQLite:true}},durableObjectsPersist:directory};
const mf=new Miniflare({...convertV4MiniflareOptions(options),resourcePersistencePath:directory});let checks=0;
async function call(path,body,expected=200){const r=await mf.dispatchFetch('https://backup.example/'+path,{method:body===undefined?'GET':'POST',body:body===undefined?undefined:JSON.stringify(body),headers:{'Content-Type':'application/json'}});const data=await r.json();assert.equal(r.status,expected,JSON.stringify(data));checks++;return data;}
function emptyNode(){const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON;CREATE TABLE migrations(version INTEGER PRIMARY KEY)');for(const m of migrations){db.exec(m.sql);db.prepare('INSERT INTO migrations VALUES(?)').run(m.version);}for(const {name} of db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name<>'migrations'").all())db.exec('DELETE FROM "'+name+'"');return db;}
try{
 await call('source/seed',{});const key=randomBytes(32).toString('base64'),info=await call('source/create',{key});const frames=[];
 for(let i=0;i<info.chunk_count;i++)frames.push(await call('source/chunk?id='+info.id+'&index='+i));
 const target=emptyNode();try{const restored=restoreWorkspaceBackup(target,frames,key);assert.equal(restored.schema_version,migrations.at(-1).version);assert.equal(target.prepare('SELECT count(*) n FROM users').get().n,2);assert.deepEqual(Buffer.from(target.prepare('SELECT bytes FROM portfolio_media').get().bytes),photo);assert.equal(target.prepare('SELECT count(*) n FROM sessions').get().n,0);assert.equal(target.prepare('SELECT count(*) n FROM recovery_codes').get().n,0);checks++;}finally{target.close();}
 await call('target/clear',{});await call('target/restore',{frames:frames.slice(0,-1),key},400);assert.equal((await call('target/summary')).users,0);
 await call('target/restore',{frames,key});const summary=await call('target/summary');assert.equal(summary.users,2);assert.equal(summary.sessions,0);assert.equal(summary.codes,0);assert.equal(summary.photo_sha,createHash('sha256').update(photo).digest('hex'));
 await call('source/finish',{id:info.id});assert.equal(await call('source/status'),null);
 // Legacy inline-photo backup compatibility budget: 102 × 300 KiB + 120 KiB = exactly 30 MiB.
 await call('large/seed',{large:true});const largeSummary=await call('large/summary');assert.equal(largeSummary.bytes,30*1024*1024);
 const started=Date.now(),large=await call('large/create',{key:randomBytes(32).toString('base64')});assert.ok(large.total_bytes<backupLimits.archive&&large.chunk_count<backupLimits.chunks);
 await call('large/chunk?id='+large.id+'&index=0');await call('large/chunk?id='+large.id+'&index='+(large.chunk_count-1));await call('large/finish',{id:large.id});
 console.log(JSON.stringify({checks,actual_runtime:'workerd',roundtrip:'workerd → Node and workerd → isolated workerd',legacy_inline_photo_bytes:largeSummary.bytes,large_archive_bytes:large.total_bytes,large_chunks:large.chunk_count,large_export_wall_ms:Date.now()-started},null,2));
}finally{await mf.dispose();await rm(directory,{recursive:true,force:true});}
