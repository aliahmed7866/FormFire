import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,readdirSync,readFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {openDb} from '../src/db.ts';

test('Existing dining records survive migration and reopening without changing their original details',()=>{
 const dir=mkdtempSync(join(tmpdir(),'ff-guest-upgrade-'));let db=new DatabaseSync(join(dir,'form-fire.sqlite'));
 try{
  db.exec('CREATE TABLE migrations(version INTEGER PRIMARY KEY)');
  for(const file of readdirSync(new URL('../migrations/',import.meta.url)).filter(f=>/^\d+_.*\.sql$/.test(f)&&Number(f.split('_')[0])<=18).sort()){
   db.exec(readFileSync(new URL('../migrations/'+file,import.meta.url),'utf8'));db.prepare('INSERT INTO migrations VALUES(?)').run(Number(file.split('_')[0]));
  }
  db.prepare('INSERT INTO guest_dining(id,name,email,occasion,guests,created_at) VALUES(?,?,?,?,?,?)').run('old-guest','Saved guest','guest@example.test','Original message',7,'2026-10-02 08:00:00');
  db.close();db=openDb(dir);const migrated=db.prepare('SELECT * FROM guest_dining WHERE id=?').get('old-guest')!;
  assert.deepEqual({...migrated},{id:'old-guest',name:'Saved guest',email:'guest@example.test',occasion:'Original message',guests:7,created_at:'2026-10-02 08:00:00',status:'new',version:1,updated_at:null});
  db.prepare("UPDATE guest_dining SET status='closed',version=2 WHERE id=?").run('old-guest');db.close();db=openDb(dir);
  assert.equal(db.prepare('SELECT status FROM guest_dining WHERE id=?').get('old-guest')!.status,'closed');assert.equal(db.prepare('SELECT MAX(version) version FROM migrations').get()!.version,19);
 }finally{db.close();rmSync(dir,{recursive:true,force:true});}
});
