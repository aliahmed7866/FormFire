import type {DatabaseSync} from 'node:sqlite';
import {digest} from './auth.ts';
import {LibraryError} from './plan-library.ts';
import {id,transaction} from './transactions.ts';

function ensure(value: any, message: string, status=400): asserts value {
  if (!value) throw new LibraryError(message,status);
}
function client(db: DatabaseSync, userId: string) {
  ensure(db.prepare("SELECT id FROM users WHERE id=? AND role='client'").get(userId),'Client not found.',404);
}
function fields(body: any) {
  ensure(typeof body.title==='string' && body.title.trim().length>0 && body.title.length<=300,'Add a next step of up to 300 characters.');
  const day=body.due_on;
  ensure(typeof day==='string' && /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0,10)===day,'Choose a valid follow-up date.');
  return {title:body.title.trim(),due_on:day};
}
function record(db: DatabaseSync, actor: string, action: string, userId: string) {
  // The audit says what changed without copying private reminder text.
  db.prepare('INSERT INTO audit(id,actor_id,action,entity_id) VALUES(?,?,?,?)').run(id(),actor,action,userId);
}
function visible(row: any) {
  const {submission_key,submission_hash,...entry}=row;
  return entry;
}
export function openFollowups(db: DatabaseSync) {
  return db.prepare("SELECT * FROM client_followups WHERE status='open' ORDER BY due_on,id").all().map(visible);
}
export function followupHistory(db: DatabaseSync,userId: string,offset: number) {
  client(db,userId);
  ensure(Number.isSafeInteger(offset) && offset>=0 && offset<=100000,'Choose a valid history page.');
  const rows=db.prepare("SELECT * FROM client_followups WHERE user_id=? AND status<>'open' ORDER BY completed_at DESC,id DESC LIMIT 21 OFFSET ?").all(userId,offset);
  return {entries:rows.slice(0,20).map(visible),offset,has_more:rows.length>20};
}
export function createFollowup(db: DatabaseSync,userId: string,body: any,actor: string) {
  client(db,userId);
  const input=fields(body),key=body.idempotency_key;
  ensure(typeof key==='string' && key.length>=8 && key.length<=100,'A valid submission key is required.');
  const hash=digest(JSON.stringify([userId,input.title,input.due_on]));
  return transaction(db,()=>{
    const existing=db.prepare('SELECT * FROM client_followups WHERE submission_key=?').get(key) as any;
    if (existing) {
      ensure(existing.submission_hash===hash,'This submission was already used for a different follow-up. Refresh and review the saved step.',409);
      return {entry:visible(existing),duplicate:true};
    }
    ensure(!db.prepare("SELECT id FROM client_followups WHERE user_id=? AND status='open'").get(userId),'This client already has a next step. Open it to edit, finish or cancel it first.',409);
    const followupId=id();
    db.prepare('INSERT INTO client_followups(id,user_id,title,due_on,submission_key,submission_hash) VALUES(?,?,?,?,?,?)').run(followupId,userId,input.title,input.due_on,key,hash);
    record(db,actor,'client.followup.created',userId);
    return {entry:visible(db.prepare('SELECT * FROM client_followups WHERE id=?').get(followupId))};
  });
}
export function changeFollowup(db: DatabaseSync,followupId: string,body: any,actor: string) {
  ensure(Number.isSafeInteger(body.version) && body.version>0,'Use the saved follow-up version.');
  ensure(['edit','done','cancelled'].includes(body.action),'Choose a valid follow-up action.');
  const input=body.action==='edit'?fields(body):null;
  return transaction(db,()=>{
    const old=db.prepare('SELECT * FROM client_followups WHERE id=?').get(followupId) as any;
    ensure(old,'Follow-up not found.',404);
    // A lost completion response may be retried, but never revive or overwrite a later edit.
    if (body.action!=='edit' && old.status===body.action && old.version===body.version+1) return {entry:visible(old),duplicate:true};
    ensure(old.version===body.version,'This follow-up changed in another tab. Your words are still here; open the saved client record before trying again.',409);
    ensure(old.status==='open','This step is already finished. Add a new follow-up from the client record.',409);
    if (input) {
      if(old.title===input.title && old.due_on===input.due_on) return {entry:visible(old)};
      db.prepare('UPDATE client_followups SET title=?,due_on=?,version=version+1,updated_at=CURRENT_TIMESTAMP WHERE id=?').run(input.title,input.due_on,followupId);
    } else {
      db.prepare('UPDATE client_followups SET status=?,version=version+1,updated_at=CURRENT_TIMESTAMP,completed_at=CURRENT_TIMESTAMP WHERE id=?').run(body.action,followupId);
    }
    record(db,actor,'client.followup.'+(body.action==='edit'?'updated':body.action),old.user_id);
    return {entry:visible(db.prepare('SELECT * FROM client_followups WHERE id=?').get(followupId))};
  });
}
