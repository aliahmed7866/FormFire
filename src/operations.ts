import type {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {id,transaction} from './transactions.ts';

export class OperationsError extends Error {
 status:number;
 constructor(message:string,status=400){super(message);this.status=status;}
}
function ensure(ok:unknown,message:string,status=400):asserts ok {if(!ok)throw new OperationsError(message,status);}
const policyFields={business_name:160,operating_country:100,support_email:254,privacy_email:254,privacy_text:12000,retention_text:6000,terms_text:12000} as const;
export type PolicyDocument=Record<keyof typeof policyFields,string>;
const emptyPolicy=()=>Object.fromEntries(Object.keys(policyFields).map(k=>[k,''])) as PolicyDocument;
function policyDocument(value:any,complete=false):PolicyDocument {
 ensure(value&&typeof value==='object'&&!Array.isArray(value),'Enter the business and policy details.');
 const result=emptyPolicy();
 for(const [key,max]of Object.entries(policyFields)){
  const raw=value[key]??'';
  ensure(typeof raw==='string'&&raw.length<=max&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(raw),`${key.replaceAll('_',' ')} must be plain text, at most ${max} characters.`);
  const field=key as keyof PolicyDocument;result[field]=raw.trim();
  if(complete)ensure(result[field].length>0,`Complete ${key.replaceAll('_',' ')} before publishing.`);
  if(key.endsWith('_email')&&result[field])ensure(/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(result[field]),'Enter valid support and privacy email addresses.');
 }
 return result;
}
export function operationsSettings(db:DatabaseSync){
 const row=db.prepare('SELECT * FROM workspace_settings WHERE id=1').get() as any;
 return {version:row.version,draft:policyDocument(JSON.parse(row.draft)),published:row.published?policyDocument(JSON.parse(row.published)):null,published_at:row.published_at,updated_at:row.updated_at};
}
export function publicPolicies(db:DatabaseSync){
 const row=db.prepare('SELECT version,published,published_at FROM workspace_settings WHERE id=1').get() as any;
 return {published:!!row.published,version:row.version,document:row.published?policyDocument(JSON.parse(row.published)):null,published_at:row.published_at};
}
export function onboardingOpen(db:DatabaseSync){return !!db.prepare('SELECT published FROM workspace_settings WHERE id=1').get()?.published;}
export function saveOperationsSettings(db:DatabaseSync,b:any,actor:string){
 ensure(Number.isSafeInteger(b.version)&&b.version>=0,'Reload workspace care before saving.');
 ensure(['save','publish'].includes(b.action),'Choose save draft or publish.');
 const publish=b.action==='publish',document=policyDocument(b.document,publish);
 if(publish)ensure(b.approved===true,'Confirm that these business, privacy and retention details have been reviewed for your service.');
 return transaction(db,()=>{
  const current=operationsSettings(db);
  ensure(current.version===b.version,'These settings changed in another tab. Keep your edits, reload and review before saving.',409);
  const serialized=JSON.stringify(document);
  if(publish)db.prepare('UPDATE workspace_settings SET draft=?,published=?,published_at=CURRENT_TIMESTAMP,version=version+1,updated_at=CURRENT_TIMESTAMP WHERE id=1').run(serialized,serialized);
  else db.prepare('UPDATE workspace_settings SET draft=?,version=version+1,updated_at=CURRENT_TIMESTAMP WHERE id=1').run(serialized);
  db.prepare('INSERT INTO audit(id,actor_id,action,entity_id) VALUES(?,?,?,?)').run(id(),actor,publish?'operations.policy.publish':'operations.policy.draft','workspace-settings');
  return operationsSettings(db);
 });
}
export function operationsOverview(db:DatabaseSync){
 return {settings:operationsSettings(db),deletion_requests:db.prepare("SELECT a.id,a.user_id,u.name,u.email,a.created_at FROM account_requests a JOIN users u ON u.id=a.user_id WHERE a.kind='deletion' AND a.status='requested' AND u.role='client' ORDER BY a.created_at,a.id LIMIT 201").all(),receipts:db.prepare('SELECT id,counts,completed_at FROM deletion_receipts ORDER BY completed_at DESC,rowid DESC LIMIT 50').all().map((r:any)=>({...r,counts:JSON.parse(r.counts)})),capabilities:{deletion_processing:true,financial_deletion:false,encrypted_backup:true,policy_publishing:true},onboarding:{open:onboardingOpen(db)}};
}
// This allowlist is intentionally explicit: a schema addition must be reviewed for deletion.
const userTables=['sessions','tokens','outbox','assignments','checkins','client_followups','account_requests','requests','plan_activity','shopping_progress','food_diary','recipe_favourites','nutrition_targets','fitness_metrics','fitness_goal_history','planned_meals','habit_logs','planner_shopping','recipe_adaptations','catering_batches','movement_entries','programme_sessions','google_identities','recovery_codes'] as const;
const auditPredicate=`actor_id=? OR entity_id=? OR entity_id IN (
 SELECT id FROM requests WHERE user_id=? UNION SELECT id FROM assignments WHERE user_id=?
 UNION SELECT id FROM checkins WHERE user_id=? UNION SELECT id FROM recipes WHERE client_id=?
 UNION SELECT id FROM replies WHERE author_id=? OR request_id IN (SELECT id FROM requests WHERE user_id=?))`;
const deletionReviewLimit=8*1024*1024;
function snapshotCounts(db:DatabaseSync,uid:string,hasher:ReturnType<typeof createHash>){
 const counts:Record<string,number>={accounts:1};let reviewedBytes=0;
 // SQL identifiers and predicates come only from these internal definitions.
 const specs=[...userTables.map(table=>({table,where:'user_id=?',args:[uid]})),
  {table:'recipes',where:'client_id=?',args:[uid]},
  {table:'programme_template_copies',where:'actor_id=?',args:[uid]},
  {table:'replies',where:'author_id=? OR request_id IN (SELECT id FROM requests WHERE user_id=?)',args:[uid,uid]},
  {table:'request_events',where:'actor_id=? OR request_id IN (SELECT id FROM requests WHERE user_id=?)',args:[uid,uid]},
  {table:'audit',where:auditPredicate,args:Array(8).fill(uid)},
  {table:'invoices',where:'user_id=?',args:[uid]},
  {table:'payments',where:'invoice_id IN (SELECT id FROM invoices WHERE user_id=?)',args:[uid]},
  {table:'workspace_backups',where:'1=1',args:[]}];
 for(const spec of specs){
  const count=(db.prepare(`SELECT COUNT(*) n FROM ${spec.table} WHERE ${spec.where}`).get(...spec.args) as any).n;
  ensure(count<=10000,'This account needs an operator-assisted deletion because its record volume exceeds the safe review limit.',409);
  counts[spec.table]=count;hasher.update(spec.table).update('\0');let rowid=0;
  // A page of at most 32 bounded app rows is released before reading the next.
  while(true){
   const rows=db.prepare(`SELECT rowid AS __review_rowid,* FROM ${spec.table} WHERE (${spec.where}) AND rowid>? ORDER BY rowid LIMIT 32`).all(...spec.args,rowid) as any[];
   if(!rows.length)break;
   for(const row of rows){rowid=row.__review_rowid;delete row.__review_rowid;const serialized=JSON.stringify(row);reviewedBytes+=Buffer.byteLength(serialized);ensure(reviewedBytes<=deletionReviewLimit,'This account needs an operator-assisted deletion because its records exceed the safe 8 MiB review limit.',409);hasher.update(serialized).update('\n');}
  }
 }
 return counts;
}
export function deletionPreview(db:DatabaseSync,uid:string){
 ensure(typeof uid==='string'&&uid.length>0&&uid.length<=100,'Choose a client account.');
 const user=db.prepare("SELECT * FROM users WHERE id=? AND role='client'").get(uid) as any;
 ensure(user,'Client account not found.',404);
 const request=db.prepare("SELECT id FROM account_requests WHERE user_id=? AND kind='deletion' AND status='requested' ORDER BY created_at,id LIMIT 1").get(uid) as any;
 ensure(request,'The client must first request account deletion from their Account page.',409);
 const hasher=createHash('sha256').update('form-fire-deletion-v1\0').update(JSON.stringify(user));
 const counts=snapshotCounts(db,uid,hasher);
 const settings=operationsSettings(db);hasher.update(JSON.stringify({settings_version:settings.version,published:!!settings.published,request_id:request.id}));
 const blockers:string[]=[];
 if(!settings.published)blockers.push('Publish the reviewed business, privacy and retention details before processing deletion.');
 if(counts.invoices||counts.payments)blockers.push('This client has financial records. Deletion is blocked until a reviewed financial-retention process is available; invoices and payments will not be silently deleted.');
 return {user:{id:user.id,name:user.name,email:user.email},request_id:request.id,revision:hasher.digest('hex'),counts,blocked:blockers.length>0,blockers,confirmation:'DELETE '+uid,backup_notice:'Downloaded backups and external WhatsApp conversations are not erased by this action. Follow your published retention policy for those copies.'};
}
export function processDeletion(db:DatabaseSync,uid:string,b:any,actor:string){
 ensure(typeof b.revision==='string'&&/^[a-f0-9]{64}$/.test(b.revision),'Review the deletion preview before confirming.');
 ensure(b.confirmation==='DELETE '+uid,'Type the exact account confirmation shown in the preview.');
 ensure(b.backup_handling_confirmed===true,'Confirm that downloaded backups and external conversations will be handled under your retention policy.');
 return transaction(db,()=>{
  const preview=deletionPreview(db,uid);
  ensure(preview.revision===b.revision,'This account changed after the preview. Review the latest records before deleting.',409);
  ensure(!preview.blocked,preview.blockers.join(' '),409);
  // Remove audit identifiers before deleting the entities used by its subqueries.
  db.prepare(`DELETE FROM audit WHERE ${auditPredicate}`).run(...Array(8).fill(uid));
  db.prepare('DELETE FROM replies WHERE author_id=? OR request_id IN (SELECT id FROM requests WHERE user_id=?)').run(uid,uid);
  db.prepare('DELETE FROM request_events WHERE actor_id=? OR request_id IN (SELECT id FROM requests WHERE user_id=?)').run(uid,uid);
  // Shared recipe IDs may be referenced by templates. Keep only an empty archived shell.
  db.prepare("UPDATE recipes SET client_id=NULL,archived=1,title='Archived personal recipe',ingredients='',portions='[]',preparation='',substitutions='',ingredient_items='[]',nutrition=NULL,tags='[]',yield_servings=1,prep_minutes=0,version=version+1 WHERE client_id=?").run(uid);
  // Explicit removals cover original non-cascading tables; later owned tables cascade too.
  for(const table of ['plan_activity','shopping_progress','sessions','tokens','outbox','assignments','checkins','account_requests','requests'])db.prepare(`DELETE FROM ${table} WHERE user_id=?`).run(uid);
  db.prepare('DELETE FROM users WHERE id=?').run(uid);
  // Staged encrypted archives may include this client; do not retain server copies.
  db.prepare('DELETE FROM workspace_backup_media').run();db.prepare('DELETE FROM workspace_backups').run();
  const receiptId=id();
  db.prepare('INSERT INTO deletion_receipts(id,counts) VALUES(?,?)').run(receiptId,JSON.stringify(preview.counts));
  db.prepare('INSERT INTO audit(id,actor_id,action,entity_id) VALUES(?,?,?,?)').run(id(),actor,'account.deletion.completed',receiptId);
  const saved=db.prepare('SELECT * FROM deletion_receipts WHERE id=?').get(receiptId) as any;
  return {receipt:{...saved,counts:JSON.parse(saved.counts)},message:'The account and its active personal records were deleted. Follow the retention policy for downloaded backups and external services.'};
 });
}
