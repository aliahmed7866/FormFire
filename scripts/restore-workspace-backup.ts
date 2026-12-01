import {DatabaseSync} from 'node:sqlite';
import {constants,openSync,closeSync,fstatSync,readSync,readFileSync,readdirSync,mkdirSync,chmodSync,rmSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {backupLimits,restoreWorkspaceBackup} from '../src/workspace-backup.ts';

// Offline operator tool. It creates a NEW private directory and database only.
// It never starts a server, contacts Cloudflare, opens the live app database,
// executes archived SQL, or overwrites an existing destination.
const [archivePath,keyPath,destination,...extra]=process.argv.slice(2);
if(!archivePath||!keyPath||!destination){console.error('Usage: node scripts/restore-workspace-backup.ts archive.ffworkspace recovery-key.txt NEW-ISOLATED-DIRECTORY [photo-parts.ffphotos ...]');process.exitCode=1;}
else{
 let archive:number|undefined,keyFile:number|undefined,db:DatabaseSync|undefined,created=false;
 const output=resolve(destination);
 try{
  archive=openSync(resolve(archivePath),constants.O_RDONLY|(constants.O_NOFOLLOW||0));const archiveInfo=fstatSync(archive);
  if(!archiveInfo.isFile()||archiveInfo.size===0||archiveInfo.size>backupLimits.archive)throw Error('Backup must be a non-empty regular file within the 92 MiB archive limit.');
  keyFile=openSync(resolve(keyPath),constants.O_RDONLY|(constants.O_NOFOLLOW||0));const keyInfo=fstatSync(keyFile);
  if(!keyInfo.isFile()||keyInfo.size>512||(keyInfo.mode&0o077)||(process.getuid&&keyInfo.uid!==process.getuid()))throw Error('Keep the original recovery key in an owner-only regular file (chmod 600).');
  const keyText=readFileSync(keyFile,'utf8');const match=/^FORMFIRE-WORKSPACE-KEY-V1\r?\n([A-Za-z0-9+/]{43}=)\r?\n?$/.exec(keyText);
  if(!match)throw Error('Use the original FORM & FIRE workspace recovery-key file.');
  mkdirSync(output,{mode:0o700});created=true;
  const database=join(output,'form-fire.sqlite');db=new DatabaseSync(database);chmodSync(database,0o600);db.exec('PRAGMA foreign_keys=ON; CREATE TABLE migrations(version INTEGER PRIMARY KEY)');
  const migrations=fileURLToPath(new URL('../migrations/',import.meta.url));
  for(const file of readdirSync(migrations).filter(f=>/^\d+_.*\.sql$/.test(f)).sort()){
   const version=Number(file.split('_')[0]);db.exec('BEGIN IMMEDIATE');
   try{db.exec(readFileSync(join(migrations,file),'utf8'));db.prepare('INSERT INTO migrations VALUES(?)').run(version);db.exec('COMMIT');}
   catch(error){db.exec('ROLLBACK');throw error;}
  }
  // These are trusted migration-created default singleton rows, not live data.
  const tables=db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name<>'migrations'").all() as {name:string}[];
  db.exec('BEGIN IMMEDIATE; PRAGMA defer_foreign_keys=ON');
  try{for(const table of tables){if(!/^[a-z_][a-z0-9_]*$/i.test(table.name))throw Error('Unexpected trusted schema.');db.exec('DELETE FROM "'+table.name+'"');}db.exec('COMMIT');}catch(error){db.exec('ROLLBACK');throw error;}
  function* frames(){
   const block=Buffer.alloc(64*1024);let pending=Buffer.alloc(0),bytes=0;
   while(true){const n=readSync(archive!,block,0,block.length,null);if(!n)break;bytes+=n;if(bytes>backupLimits.archive)throw Error('Archive exceeds the size limit.');pending=Buffer.concat([pending,block.subarray(0,n)]);
    let end;while((end=pending.indexOf(10))!==-1){const line=pending.subarray(0,end);if(!line.length||line.length>backupLimits.frame)throw Error('Invalid backup frame size.');yield line.toString('utf8');pending=pending.subarray(end+1);}
    if(pending.length>backupLimits.frame)throw Error('Backup frame exceeds the size limit.');
   }
   if(pending.length)throw Error('Backup is truncated: final newline is missing.');
  }
  function* photoFrames(){
   for(const path of extra){
    const fd=openSync(resolve(path),constants.O_RDONLY|(constants.O_NOFOLLOW||0));
    try{
     const info=fstatSync(fd);if(!info.isFile()||info.size===0||info.size>16*1024*1024)throw Error('Photo part must be a regular file below 16 MiB.');
     const block=Buffer.alloc(64*1024);let pending=Buffer.alloc(0),total=0;
     while(true){const n=readSync(fd,block,0,block.length,null);if(!n)break;total+=n;if(total>16*1024*1024)throw Error('Photo part exceeds limit.');pending=Buffer.concat([pending,block.subarray(0,n)]);let end;
      while((end=pending.indexOf(10))!==-1){if(end===0||end>backupLimits.frame)throw Error('Invalid photo frame size.');yield pending.subarray(0,end).toString('utf8');pending=pending.subarray(end+1);}
      if(pending.length>backupLimits.frame)throw Error('Photo frame exceeds limit.');
     }
     if(pending.length)throw Error('Photo part is truncated.');
    }finally{closeSync(fd);}
   }
  }
  const result=restoreWorkspaceBackup(db,frames(),match[1],photoFrames());
  const integrity=db.prepare('PRAGMA integrity_check').get() as any;if(integrity.integrity_check!=='ok')throw Error('Restored database failed SQLite integrity check.');
  db.close();db=undefined;
  console.log(JSON.stringify({verified:true,database,...result},null,2));
  console.log('This is an isolated restore, not a live deployment. Review deleted-record/retention obligations and generate fresh recovery codes before a separately reviewed recovery. Keep the restored database private.');
 }catch(error){try{db?.close();}catch{}if(created)rmSync(output,{recursive:true,force:true});console.error('Restore refused: '+(error instanceof Error?error.message:'Unknown failure'));process.exitCode=1;}
 finally{if(archive!==undefined)closeSync(archive);if(keyFile!==undefined)closeSync(keyFile);}
}
