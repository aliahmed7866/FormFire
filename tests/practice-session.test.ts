import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:http';
import { localDate } from '../src/activity.ts';
import { openDb } from '../src/db.ts';
import { createHandler } from '../src/app.ts';
import { passwordHash, totpSecret, totp } from '../src/auth.ts';
import { ensurePracticeClient, practiceClientCredentials, practiceClientStatus } from '../src/practice-client.ts';
import { backupExcludedTables } from '../src/workspace-backup.ts';

async function fixture() {
 const dir = mkdtempSync(join(tmpdir(), 'ff-practice-session-')), db = openDb(dir);
 const password = 'Fictional owner session password', secret = totpSecret(), sessions: any = {};
 for (const [id, role] of [['alex', 'admin'], ['sam', 'client'], ['robin', 'client']]) {
  db.prepare('INSERT INTO users(id,email,name,password,role,verified,totp_secret) VALUES(?,?,?,?,?,1,?)').run(id, id+'@example.test', id, passwordHash(password), role, role === 'admin' ? secret : null);
 }
 ensurePracticeClient(db);
 const practice: any = practiceClientStatus(db);
 const details: any = practiceClientCredentials(db, { action: 'credentials', revision: practice.revision }, 'alex');
 let handle: any;
 const server = createServer((req, res) => handle(req, res));
 await new Promise<void>(r => server.listen(0, '127.0.0.1', r));
 const origin = 'http://127.0.0.1:'+(server.address() as any).port;
 handle = createHandler({ db, origin, cloud: true, requireVerification: false, readAsset: path => readFileSync(new URL('../public/'+path, import.meta.url)), rateLimit: () => true }).handle;
 async function call(who: string, path: string, method = 'GET', body?: any, extra: any = {}) {
  const response = await fetch(origin+'/api'+path, { method, headers: { Connection: 'close', Origin: origin, 'Content-Type': 'application/json', ...sessions[who], ...extra }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: response.status, data: await response.json(), response };
 }
 function adopt(who: string, r: any) {
  sessions[who] = { Cookie: r.response.headers.get('set-cookie')!.split(';')[0], 'X-CSRF-Token': r.data.csrf };
 }
 async function login(who: string, email = 'alex@example.test', pw = password) {
  const r = await call('', '/auth/login', 'POST', { email, password: pw, otp: totp(secret) });
  assert.equal(r.status, 200, JSON.stringify(r.data)); adopt(who, r); return r;
 }
 async function enter(who = 'alex') {
  const r = await call(who, '/admin/practice-client/enter', 'POST', {});
  assert.equal(r.status, 200, JSON.stringify(r.data)); adopt('visit', r); return r;
 }
 await login('alex'); await login('other-admin'); await login('sam', 'sam@example.test'); await login('robin', 'robin@example.test');
 return { db, dir, practice, details, sessions, call, adopt, login, enter, async close() { await new Promise<void>(r => server.close(() => r())); db.close(); rmSync(dir, { recursive: true, force: true }); } };
}

test('One-click practice entry and return keep real client ownership and rotate both session secrets', async () => {
 const f = await fixture();
 try {
  for (const who of ['', 'sam']) assert.equal((await f.call(who, '/admin/practice-client/enter', 'POST', {})).status, who ? 403 : 401);
  for (const headers of [{ Origin: 'https://untrusted.example' }, { 'X-CSRF-Token': 'wrong' }]) assert.equal((await f.call('alex', '/admin/practice-client/enter', 'POST', {}, headers)).status, 403);
  assert.equal((await f.call('alex', '/admin/practice-client/enter', 'POST', { user_id: 'sam' })).status, 400);
  const parent: any = f.db.prepare('SELECT * FROM sessions WHERE user_id=? ORDER BY rowid LIMIT 1').get('alex');
  const entered = await f.enter();
  assert.equal(entered.data.user.id, f.practice.id); assert.equal(entered.data.user.role, 'client'); assert.equal(entered.data.user.is_practice, true);
  assert.deepEqual(entered.data.practice_session, { can_return: true }); assert.equal(entered.response.headers.get('cache-control'), 'no-store');
  assert.match(entered.response.headers.get('set-cookie')!, /HttpOnly; SameSite=Strict; Path=\//);
  assert.notEqual(f.sessions.visit.Cookie, f.sessions.alex.Cookie); assert.notEqual(f.sessions.visit['X-CSRF-Token'], f.sessions.alex['X-CSRF-Token']);
  const child: any = f.db.prepare('SELECT * FROM sessions WHERE user_id=?').get(f.practice.id);
  assert.equal(child.expires, parent.expires);
  assert.deepEqual((await f.call('visit', '/session')).data.practice_session, { can_return: true });
  assert.equal((await f.call('alex', '/session')).data.user, null, 'Old admin cookie is suspended');
  assert.equal((await f.call('alex', '/admin/dashboard')).status, 401);
  assert.equal((await f.call('alex', '/admin/practice-client/enter', 'POST', {})).status, 401, 'No duplicate child from an old tab');
  assert.equal((await f.call('other-admin', '/admin/dashboard')).status, 200, 'Other owner sessions remain independent');
  for (const endpoint of ['/admin/dashboard', '/admin/practice-client']) assert.equal((await f.call('visit', endpoint)).status, 403);
  const dashboard = (await f.call('visit', '/dashboard')).data;
  assert.equal(dashboard.user.id, f.practice.id); assert.equal(dashboard.assignments.length, 2);
  const plan = dashboard.assignments.find((a: any) => a.kind === 'training');
  assert.equal((await f.call('sam', '/assignments/'+plan.id)).status, 404);
  f.db.prepare("INSERT INTO requests(id,user_id,service_id,kind,details,idempotency_key) VALUES('private-request','sam','both','coaching','{}','private-request')").run();
  assert.equal((await f.call('visit', '/requests/private-request')).status, 404);
  assert.equal((await f.call('visit', '/assignments/'+plan.id+'/activity', 'PUT', { item_kind: 'workout', item_index: 0, activity_date: localDate('Europe/London'), timezone: 'Europe/London', completed: true, notes: 'Fictional switch journey', effort: 3 })).status, 200);
  assert.equal((await f.call('visit', '/practice-client/leave', 'POST', {}, { 'X-CSRF-Token': f.sessions.alex['X-CSRF-Token'] })).status, 403);
  assert.equal((await f.call('visit', '/practice-client/leave', 'POST', { user_id: 'sam' })).status, 400);
  const left = await f.call('visit', '/practice-client/leave', 'POST', {}); assert.equal(left.status, 200); f.adopt('returned', left);
  assert.equal(left.data.user.id, 'alex'); assert.equal(left.data.user.role, 'admin'); assert.equal(left.data.practice_session, undefined);
  assert.notEqual(f.sessions.returned.Cookie, f.sessions.alex.Cookie); assert.notEqual(f.sessions.returned.Cookie, f.sessions.visit.Cookie);
  assert.equal(f.db.prepare('SELECT expires FROM sessions WHERE csrf=?').get(left.data.csrf)!.expires, parent.expires, 'Return cannot extend admin lifetime');
  assert.equal((await f.call('returned', '/admin/dashboard')).status, 200);
  for (const who of ['alex', 'visit']) assert.equal((await f.call(who, '/dashboard')).status, 401, 'Old cookies stay revoked');
  assert.equal(f.db.prepare('SELECT COUNT(*) n FROM practice_sessions').get()!.n, 0);
  assert.equal(f.db.prepare('SELECT notes FROM plan_activity WHERE user_id=?').get(f.practice.id)!.notes, 'Fictional switch journey');
  const reopened = openDb(f.dir);
  try { assert.equal(reopened.prepare('SELECT notes FROM plan_activity WHERE user_id=?').get(f.practice.id)!.notes, 'Fictional switch journey'); } finally { reopened.close(); }
 } finally { await f.close(); }
});

test('Ordinary client logins cannot obtain an owner return path', async () => {
 const f = await fixture();
 try {
  await f.login('ordinary', f.details.email, f.details.password);
  assert.equal((await f.call('ordinary', '/session')).data.practice_session, undefined);
  for (const who of ['ordinary', 'sam', 'robin']) {
   assert.equal((await f.call(who, '/practice-client/leave', 'POST', {})).status, 403);
   assert.equal((await f.call(who, '/practice-client/leave', 'POST', { parent_session_id: f.sessions.alex.Cookie })).status, 403);
  }
  assert.equal((await f.call('', '/practice-client/leave', 'POST', {})).status, 401);
  assert.equal(f.db.prepare('SELECT COUNT(*) n FROM practice_sessions').get()!.n, 0);
 } finally { await f.close(); }
});

for (const cause of ['parent revocation', 'parent expiry', 'owner demotion', 'child expiry', 'practice demotion']) test('Practice return fails closed after '+cause, async () => {
 const f = await fixture();
 try {
  await f.enter(); const link: any = f.db.prepare('SELECT * FROM practice_sessions').get();
  if (cause === 'parent revocation') f.db.prepare('DELETE FROM sessions WHERE id=?').run(link.parent_session_id);
  if (cause === 'parent expiry') f.db.prepare('UPDATE sessions SET expires=0 WHERE id=?').run(link.parent_session_id);
  if (cause === 'owner demotion') f.db.prepare("UPDATE users SET role='client' WHERE id='alex'").run();
  if (cause === 'child expiry') f.db.prepare('UPDATE sessions SET expires=0 WHERE id=?').run(link.client_session_id);
  if (cause === 'practice demotion') f.db.prepare("UPDATE users SET role='admin' WHERE id=?").run(f.practice.id);
  const session = (await f.call('visit', '/session')).data;
  assert.equal(session.user, null); assert.equal(session.practice_session, undefined);
  assert.equal((await f.call('visit', '/dashboard')).status, 401);
  assert.equal((await f.call('visit', '/admin/dashboard')).status, 401);
  assert.equal((await f.call('visit', '/practice-client/leave', 'POST', {})).status, 401);
  if (cause === 'parent revocation') assert.equal(f.db.prepare('SELECT COUNT(*) n FROM practice_sessions').get()!.n, 1, 'Revocation keeps the marker so the child never becomes ordinary authenticated client');
 } finally { await f.close(); }
});

for (const cause of ['logout', 'credential rotation', 'password change', 'recovery', 'session revocation']) test('Deleting a practice visit also revokes its old admin cookie: '+cause, async () => {
 const f = await fixture();
 try {
  let recovery: any;
  if (cause === 'recovery') { await f.login('ordinary', f.details.email, f.details.password); recovery = await f.call('ordinary', '/account/recovery-codes', 'POST', { password: f.details.password }); assert.equal(recovery.status, 200); }
  await f.enter(); const link: any = f.db.prepare('SELECT * FROM practice_sessions').get();
  if (cause === 'logout') assert.equal((await f.call('visit', '/auth/logout', 'POST', {})).status, 200);
  if (cause === 'credential rotation') {
   const current = (await f.call('other-admin', '/admin/practice-client')).data;
   assert.equal((await f.call('other-admin', '/admin/practice-client', 'POST', { action: 'credentials', revision: current.revision })).status, 200);
  }
  if (cause === 'password change') assert.equal((await f.call('visit', '/account/password', 'POST', { password: f.details.password, new_password: 'New fictional practice password' })).status, 200);
  if (cause === 'recovery') assert.equal((await f.call('', '/auth/recovery-code', 'POST', { email: f.details.email, code: recovery.data.codes[0], new_password: 'Recovered fictional practice password' })).status, 200);
  if (cause === 'session revocation') { await f.login('ordinary', f.details.email, f.details.password); assert.equal((await f.call('ordinary', '/account/revoke-sessions', 'POST', { password: f.details.password })).status, 200); }
  assert.equal(f.db.prepare('SELECT * FROM sessions WHERE id=?').get(link.parent_session_id), undefined);
  assert.equal(f.db.prepare('SELECT COUNT(*) n FROM practice_sessions').get()!.n, 0);
  for (const who of ['alex', 'visit']) assert.equal((await f.call(who, '/dashboard')).status, 401);
  assert.equal((await f.call('other-admin', '/admin/dashboard')).status, 200);
  assert.equal(f.db.prepare('SELECT COUNT(*) n FROM assignments WHERE user_id=?').get(f.practice.id)!.n, 2);
  assert.deepEqual(f.db.prepare('PRAGMA foreign_key_check').all(), []);
 } finally { await f.close(); }
});

test('Practice switches remain usable during a site pause and are excluded from backups', async () => {
 const f = await fixture();
 try {
  assert.ok(backupExcludedTables.includes('practice_sessions'));
  f.db.prepare("UPDATE site_pause SET mode='break' WHERE id=1").run();
  await f.enter(); assert.equal((await f.call('visit', '/dashboard')).status, 200);
  const left = await f.call('visit', '/practice-client/leave', 'POST', {}); assert.equal(left.status, 200); f.adopt('returned', left);
  assert.equal((await f.call('returned', '/admin/dashboard')).status, 200);
 } finally { await f.close(); }
});
