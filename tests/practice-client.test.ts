import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:http';
import { openDb } from '../src/db.ts';
import { createHandler } from '../src/app.ts';
import { deletionPreview, processDeletion } from '../src/operations.ts';
import { passwordHash, passwordOK, totpSecret, totp } from '../src/auth.ts';
import { ensurePracticeClient, practiceClientCredentials, practiceClientStatus, practiceEmail, isPracticeClient } from '../src/practice-client.ts';

function workspace() {
 const dir = mkdtempSync(join(tmpdir(), 'ff-practice-')), db = openDb(dir);
 return { db, dir, close() { db.close(); rmSync(dir, { recursive: true, force: true }); } };
}
function owner(db: any) { db.prepare("INSERT INTO users(id,email,name,password,role,verified) VALUES('alex','alex@example.test','Alex',?,'admin',1)").run(passwordHash('Private example admin password')); }

test('Practice bootstrap is idempotent, private, independent of edited starter content, and preserves experiments', () => {
 const w = workspace(), { db } = w;
 try {
  ensurePracticeClient(db); assert.equal(db.prepare('SELECT COUNT(*) n FROM users').get()!.n, 0);
  owner(db);
  db.exec("UPDATE templates SET archived=1; UPDATE exercises SET archived=1; UPDATE recipes SET archived=1;");
  ensurePracticeClient(db); const status: any = practiceClientStatus(db);
  assert.equal(status.ready, true); assert.equal(status.email, practiceEmail); assert.equal(status.password, undefined);
  const user = db.prepare('SELECT * FROM users WHERE id=?').get(status.id)!;
  assert.equal(user.role, 'client'); assert.equal(user.verified, 1); assert.ok(isPracticeClient(db, status.id));
  const assignments = db.prepare('SELECT * FROM assignments WHERE user_id=?').all(status.id);
  assert.equal(assignments.length, 2);
  for (const entry of assignments) { const snapshot = JSON.parse(String(entry.snapshot)); assert.equal(snapshot.is_demo, true); assert.match(String(entry.title), /Practice/); assert.match(snapshot.customisation, /Fictional/); }
  assert.equal(db.prepare('SELECT COUNT(*) n FROM exercises WHERE archived=0').get()!.n, 0);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM recipes WHERE archived=0').get()!.n, 0);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM invoices').get()!.n, 0);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM payments').get()!.n, 0);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM fitness_metrics WHERE user_id=?').get(status.id)!.n, 3);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM checkins WHERE user_id=?').get(status.id)!.n, 1);
  db.prepare('UPDATE users SET name=? WHERE id=?').run('Experiment stays saved', status.id);
  ensurePracticeClient(db); assert.equal(practiceClientStatus(db).ready, true);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM users').get()!.n, 2);
  assert.equal(db.prepare('SELECT name FROM users WHERE id=?').get(status.id)!.name, 'Experiment stays saved');
  const issued: any = practiceClientCredentials(db, { action: 'credentials', revision: status.revision }, 'alex');
  assert.match(issued.password, /^[a-f0-9]{32}$/);
  assert.ok(passwordOK(issued.password, String(db.prepare('SELECT password FROM users WHERE id=?').get(status.id)!.password)));
  assert.ok(!JSON.stringify(db.prepare('SELECT * FROM audit').all()).includes(issued.password));
  assert.throws(() => practiceClientCredentials(db, { action: 'credentials', revision: status.revision }, 'alex'), /changed/);
  assert.throws(() => practiceClientCredentials(db, { action: 'prepare' }, 'alex'), /already exists/);
  const reopened = openDb(w.dir); try { assert.equal(practiceClientStatus(reopened).ready, true); assert.equal(reopened.prepare('SELECT COUNT(*) n FROM assignments').get()!.n, 2); } finally { reopened.close(); }
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
 } finally { w.close(); }
});

test('Practice bootstrap never takes over a reserved email or resurrects a removed practice account', () => {
 const w = workspace(), { db } = w;
 try {
  owner(db);
  db.prepare("INSERT INTO users(id,email,name,password,role) VALUES('existing',?,'Existing client',?,'client')").run(practiceEmail, passwordHash('Existing password must remain unchanged'));
  const before = db.prepare('SELECT * FROM users WHERE id=?').get('existing');
  ensurePracticeClient(db); assert.deepEqual(db.prepare('SELECT * FROM users WHERE id=?').get('existing'), before);
  assert.throws(() => practiceClientCredentials(db, { action: 'prepare' }, 'alex'), /already belongs/);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM assignments').get()!.n, 0);
  db.prepare('DELETE FROM users WHERE id=?').run('existing');
  db.prepare("INSERT INTO audit(id,actor_id,action,entity_id) VALUES('removed','alex','practice-client.created','removed-account')").run();
  ensurePracticeClient(db); assert.equal(practiceClientStatus(db).ready, false);
  const created: any = practiceClientCredentials(db, { action: 'prepare' }, 'alex'); assert.equal(created.ready, true);
 } finally { w.close(); }
});

test('Guarded deletion removes practice identity without triggering bootstrap resurrection', () => {
 const w = workspace(), { db } = w;
 try {
  owner(db); ensurePracticeClient(db); const status: any = practiceClientStatus(db);
  db.exec("UPDATE workspace_settings SET published='{}'");
  db.prepare("INSERT INTO account_requests(id,user_id,kind) VALUES('practice-delete',?,'deletion')").run(status.id);
  const preview = deletionPreview(db, status.id);
  processDeletion(db, status.id, { revision: preview.revision, confirmation: preview.confirmation, backup_handling_confirmed: true }, 'alex');
  assert.equal(isPracticeClient(db, status.id), false, 'Personal audit markers are deleted');
  ensurePracticeClient(db); assert.equal(practiceClientStatus(db).ready, false, 'Bootstrap respects completed deletion');
  const reopened = openDb(w.dir); try { ensurePracticeClient(reopened); assert.equal(practiceClientStatus(reopened).ready, false); } finally { reopened.close(); }
  const created: any = practiceClientCredentials(db, { action: 'prepare' }, 'alex'); assert.equal(created.ready, true); assert.notEqual(created.id, status.id, 'A new explicit preparation remains possible');
 } finally { w.close(); }
});

test('Practice credentials use real login and retain server role, ownership, Origin and CSRF boundaries', async t => {
 const w = workspace(), { db } = w, password = 'Private example admin password', secret = totpSecret(), sessions: any = {};
 owner(db); db.prepare('UPDATE users SET totp_secret=? WHERE id=?').run(secret, 'alex');
 db.prepare("INSERT INTO users(id,email,name,password,role,verified) VALUES('other','other@example.test','Other client',?,'client',1)").run(passwordHash(password));
 let handle: any; const server = createServer((req, res) => handle(req, res)); await new Promise<void>(r => server.listen(0, '127.0.0.1', r));
 const origin = 'http://127.0.0.1:' + (server.address() as any).port;
 handle = createHandler({ db, origin, cloud: true, requireVerification: false, readAsset: path => readFileSync(new URL('../public/' + path, import.meta.url)), rateLimit: () => true }).handle;
 async function call(who: string, path: string, method = 'GET', body?: any, headers: any = {}) { const response = await fetch(origin + '/api' + path, { method, headers: { Connection: 'close', Origin: origin, 'Content-Type': 'application/json', ...sessions[who], ...headers }, body: body === undefined ? undefined : JSON.stringify(body) }); return { status: response.status, data: await response.json(), response }; }
 async function login(who: string, email: string, password: string) { const r = await call('', '/auth/login', 'POST', { email, password, otp: totp(secret) }); if (r.status === 200) sessions[who] = { Cookie: r.response.headers.get('set-cookie')!.split(';')[0], 'X-CSRF-Token': r.data.csrf }; return r; }
 try {
  assert.equal((await login('alex', 'alex@example.test', password)).status, 200);
  assert.equal((await login('other', 'other@example.test', password)).status, 200);
  await t.test('unauthorised provisioning and credential access are rejected', async () => {
   for (const who of ['', 'other']) for (const method of ['GET', 'POST']) assert.equal((await call(who, '/admin/practice-client', method, method === 'POST' ? { action: 'prepare' } : undefined)).status, who ? 403 : 401);
   for (const headers of [{ Origin: 'https://untrusted.example' }, { 'X-CSRF-Token': 'wrong' }]) assert.equal((await call('alex', '/admin/practice-client', 'POST', { action: 'prepare' }, headers)).status, 403);
  });
  const before: any = (await call('alex', '/admin/practice-client')).data;
  const issued = await call('alex', '/admin/practice-client', 'POST', before.ready ? { action: 'credentials', revision: before.revision } : { action: 'prepare' });
  assert.equal(issued.status, 200); assert.equal(issued.response.headers.get('cache-control'), 'no-store');
  const uid = issued.data.id, credentials = issued.data.password;
  await t.test('practice sign-in is an ordinary client account with working plans', async () => {
   const logged = await login('practice', issued.data.email, credentials); assert.equal(logged.status, 200); assert.equal(logged.data.user.role, 'client'); assert.equal(logged.data.user.is_practice, true);
   const dashboard = (await call('practice', '/dashboard')).data; assert.equal(dashboard.assignments.length, 2); assert.equal(dashboard.requests[0].active, 1);
   assert.equal((await call('practice', '/admin/dashboard')).status, 403);
   assert.equal((await call('practice', '/admin/practice-client')).status, 403);
   const plan = dashboard.assignments.find((a: any) => a.kind === 'training');
   assert.equal((await call('practice', '/assignments/' + plan.id)).status, 200);
   assert.equal((await call('other', '/assignments/' + plan.id)).status, 404);
   assert.equal((await call('other', '/requests/' + dashboard.requests[0].id)).status, 404);
   assert.ok(!JSON.stringify((await call('other', '/export')).data).includes(uid));
  });
  await t.test('rotation revokes only practice sessions and keeps data', async () => {
   const recovery = await call('practice', '/account/recovery-codes', 'POST', { password: credentials });
   assert.equal(recovery.status, 200); assert.equal(recovery.data.codes.length, 8);
   const current: any = (await call('alex', '/admin/practice-client')).data;
   assert.equal(current.password, undefined);
   const changed = await call('alex', '/admin/practice-client', 'POST', { action: 'credentials', revision: current.revision }); assert.equal(changed.status, 200);
   assert.equal((await call('practice', '/dashboard')).status, 401);
   assert.equal((await call('alex', '/admin/dashboard')).status, 200);
   assert.equal((await call('other', '/dashboard')).status, 200);
   assert.equal((await login('old', practiceEmail, credentials)).status, 401);
   assert.equal((await call('', '/auth/recovery-code', 'POST', { email: practiceEmail, code: recovery.data.codes[0], new_password: 'Old access must not return' })).status, 401);
   assert.equal(db.prepare('SELECT COUNT(*) n FROM recovery_codes WHERE user_id=?').get(uid)!.n, 0);
   assert.equal((await login('practice', practiceEmail, changed.data.password)).status, 200);
   assert.equal((await call('practice', '/dashboard')).data.assignments.length, 2);
   assert.equal((await call('alex', '/admin/practice-client', 'POST', { action: 'credentials', revision: current.revision })).status, 409);
  });
 } finally { await new Promise<void>(r => server.close(() => r())); w.close(); }
});

test('Missing practice catalogue data rolls back every fixture and leaves the workspace usable', () => {
 const w = workspace(), { db } = w;
 try {
  owner(db);
  const exercise = db.prepare("SELECT * FROM exercises WHERE id='starter-push'").get()!;
  db.exec("DELETE FROM exercises WHERE id='starter-push'");
  const counts = () => Object.fromEntries(['users','requests','replies','templates','assignments','checkins','fitness_metrics','audit','content_packs'].map(table => [table, db.prepare('SELECT COUNT(*) n FROM '+table).get()!.n]));
  const before = counts();
  assert.doesNotThrow(() => ensurePracticeClient(db));
  assert.deepEqual(counts(), before, 'Startup must leave no partial practice data');
  assert.equal(practiceClientStatus(db).ready, false);
  assert.throws(() => practiceClientCredentials(db, { action: 'prepare' }, 'alex'), /practice examples are unavailable/);
  assert.deepEqual(counts(), before, 'Explicit preparation must also roll back');
  const keys = Object.keys(exercise); db.prepare('INSERT INTO exercises('+keys.join(',')+') VALUES('+keys.map(() => '?').join(',')+')').run(...Object.values(exercise));
  const ready: any = practiceClientCredentials(db, { action: 'prepare' }, 'alex');
  assert.equal(ready.ready, true); assert.equal(db.prepare('SELECT COUNT(*) n FROM assignments WHERE user_id=?').get(ready.id)!.n, 2);
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
 } finally { w.close(); }
});
