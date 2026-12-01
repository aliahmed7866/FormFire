import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,readdirSync,existsSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {DatabaseSync} from 'node:sqlite';
import {decryptBackup} from '../src/backup.ts';
const updater=resolve('termux/update.sh');
function fixture(fail=false){
 const root=mkdtempSync(join(tmpdir(),'ff-branch-')),repo=join(root,'repo'),remote=join(root,'origin.git'),data=join(root,'data'),config=join(root,'config');
 for(const dir of [repo,data,config])mkdirSync(dir,{mode:0o700});
 const env={...process.env,FF_CONFIG_DIR:config,FF_DATA_DIR:data,TMPDIR:root,GIT_AUTHOR_NAME:'Test',GIT_AUTHOR_EMAIL:'test@example.test',GIT_COMMITTER_NAME:'Test',GIT_COMMITTER_EMAIL:'test@example.test'};
 const exec=(cmd:string,args:string[],cwd=repo)=>{const r=spawnSync(cmd,args,{cwd,env,encoding:'utf8'});assert.equal(r.status,0,r.stderr+r.stdout);return r.stdout.trim();};
 const git=(...args:string[])=>exec('git',args);
 exec('git',['init','--bare',remote]);git('init','-b','main');git('remote','add','origin',remote);
 for(const dir of ['src','termux','scripts','tests'])mkdirSync(join(repo,dir));
 writeFileSync(join(repo,'termux/service.sh'),'set -e\nprintf "%s\\n" "$1" >> "$FF_DATA_DIR/service-events"\n');
 writeFileSync(join(repo,'src/healthcheck.ts'),'console.log("healthy fixture");\n');
 writeFileSync(join(repo,'src/backup.ts'),'throw Error("old backup must not run");\n');
 writeFileSync(join(repo,'version.txt'),'old');git('add','.');git('commit','-m','installed');const before=git('rev-parse','HEAD');git('push','origin','main');
 git('switch','-c','feature/mobile');
 writeFileSync(join(repo,'src/backup.ts'),readFileSync('src/backup.ts'));
 writeFileSync(join(repo,'package.json'),JSON.stringify({type:'module',scripts:{check:fail?'node -e "process.exit(3)"':'node --check src/healthcheck.ts','audit:nutrition':'node scripts/audit-nutrition.ts'}}));
 writeFileSync(join(repo,'tests/fixture.test.ts'),"import test from 'node:test'; test('candidate',()=>{});\n");
 writeFileSync(join(repo,'scripts/audit-nutrition.ts'),'console.log("fixture audit");\n');
 writeFileSync(join(repo,'version.txt'),'new');git('add','.');git('commit','-m','candidate');const after=git('rev-parse','HEAD');git('push','origin','feature/mobile');git('switch','main');
 writeFileSync(join(config,'env'),`export FF_MODE=local-test\nexport FF_DATA_DIR='${data}'\n`);
 const db=new DatabaseSync(join(data,'form-fire.sqlite'));db.exec("CREATE TABLE records(note TEXT); INSERT INTO records VALUES('preserve me');");db.close();
 return {root,repo,data,config,before,after,git,run:(branch='feature/mobile')=>spawnSync('bash',[updater,branch],{cwd:repo,env,encoding:'utf8'}),close:()=>rmSync(root,{recursive:true,force:true})};
}
test('Selected branch is tested, backed up and fast-forwarded, then remembered for Termux',async()=>{
 const f=fixture();try{const r=f.run();assert.equal(r.status,0,r.stdout+r.stderr);assert.equal(f.git('rev-parse','HEAD'),f.after);assert.equal(f.git('config','--get','formfire.updateBranch'),'feature/mobile');assert.deepEqual(readFileSync(join(f.data,'service-events'),'utf8').trim().split('\n'),['stop','repair-launcher','start']);
 const backups=readdirSync(join(f.data,'backups')).filter(x=>x.endsWith('.ffbackup'));assert.equal(backups.length,1);
 const restored=await decryptBackup(f.data,join(f.data,'backups',backups[0]),join(f.root,'restored.sqlite'));const db=new DatabaseSync(restored,{readOnly:true});assert.equal(db.prepare('SELECT note FROM records').get()?.note,'preserve me');db.close();
 assert.equal(existsSync(join(f.config,'update.lock')),false);assert.equal(f.git('worktree','list','--porcelain').match(/^worktree /gm)?.length,1);
 }finally{f.close();}
});
test('Candidate validation failure leaves installed code, service and database untouched',()=>{
 const f=fixture(true);try{const r=f.run();assert.notEqual(r.status,0);assert.match(r.stderr,/Installed code and service were not changed/);assert.equal(f.git('rev-parse','HEAD'),f.before);assert.equal(readFileSync(join(f.repo,'version.txt'),'utf8'),'old');assert.equal(existsSync(join(f.data,'service-events')),false);assert.equal(existsSync(join(f.data,'backups')),false);assert.equal(existsSync(join(f.config,'update.lock')),false);}finally{f.close();}
});
test('Updater rejects dirty checkouts, invalid branches and concurrent updates before service changes',()=>{
 const f=fixture();try{
 assert.notEqual(f.run('../invalid').status,0);
 writeFileSync(join(f.repo,'version.txt'),'local work');assert.match(f.run().stderr,/Working tree has changes/);assert.equal(readFileSync(join(f.repo,'version.txt'),'utf8'),'local work');
 writeFileSync(join(f.repo,'version.txt'),'old');mkdirSync(join(f.config,'update.lock'));assert.match(f.run().stderr,/Another update may be running/);assert.equal(existsSync(join(f.data,'service-events')),false);assert.equal(f.git('rev-parse','HEAD'),f.before);
 }finally{f.close();}
});

test('A missing original backup key blocks the update before code switch or service interruption',()=>{
 const f=fixture();try{
  writeFileSync(join(f.data,'backup-key-id'),'a'.repeat(64),{mode:0o600});
  const r=f.run();assert.notEqual(r.status,0);assert.match(r.stderr,/key is missing/);assert.equal(f.git('rev-parse','HEAD'),f.before);assert.equal(existsSync(join(f.data,'service-events')),false);assert.equal(existsSync(join(f.data,'backup.key')),false);assert.equal(existsSync(join(f.config,'update.lock')),false);
 }finally{f.close();}
});

test('Diverged local commits are preserved instead of reset to the release branch',()=>{
 const f=fixture();try{
  writeFileSync(join(f.repo,'local-choice.txt'),'keep this work');f.git('add','.');f.git('commit','-m','local choice');const head=f.git('rev-parse','HEAD');
  const r=f.run();assert.notEqual(r.status,0);assert.match(r.stderr,/diverged/);assert.equal(f.git('rev-parse','HEAD'),head);assert.equal(readFileSync(join(f.repo,'local-choice.txt'),'utf8'),'keep this work');assert.equal(existsSync(join(f.data,'service-events')),false);assert.equal(existsSync(join(f.data,'backup.key')),false);
 }finally{f.close();}
});
