import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDb } from '../src/db.ts';
import { createHandler } from '../src/app.ts';
import { passwordHash, totpSecret, totp } from '../src/auth.ts';
import { checkinInput, reflectionInput } from '../src/checkins.ts';
import { checkinGuide, checkinQuestions, guideGoalOptions } from '../src/checkin-guide.ts';

function reflection(goal = 'strength', optional = true) {
 const questions = checkinQuestions(goal);
 return { version: 1, goal, answers: Object.fromEntries(questions.filter(question => optional || question.required).map(question => [question.id, question.id === 'energy' ? '3' : question.options[0].id])) };
}
function payload(week = '2026-11-30', goal = 'strength') {
 return { week, reflection: reflection(goal), progress: '', notes: 'A private fictional note for Alex.', measurements: '' };
}
async function fixture() {
 const dir = mkdtempSync(join(tmpdir(), 'ff-visual-checkin-')), db = openDb(dir), password = 'Fictional check-in testing password', secret = totpSecret(), sessions: any = {};
 for (const [id, role] of [['alex', 'admin'], ['sam', 'client'], ['robin', 'client'], ['inactive', 'client']]) {
  db.prepare('INSERT INTO users(id,email,name,password,role,verified,totp_secret,profile) VALUES(?,?,?,?,?,1,?,?)').run(id, id+'@example.test', id, passwordHash(password), role, role === 'admin' ? secret : null, JSON.stringify({ fitness_goal: 'strength', timezone: 'Europe/London' }));
  db.prepare('INSERT INTO requests(id,user_id,service_id,kind,details,active,idempotency_key) VALUES(?,?,?,\'coaching\',\'{}\',?,?)').run('request-'+id, id, 'both', id === 'inactive' ? 0 : 1, 'request-'+id);
 }
 let handle: any;
 const server = createServer((req, res) => handle(req, res));
 await new Promise<void>(r => server.listen(0, '127.0.0.1', r));
 const origin = 'http://127.0.0.1:'+(server.address() as any).port;
 handle = createHandler({ db, origin, cloud: true, requireVerification: false, rateLimit: () => true, readAsset: path => readFileSync(new URL('../public/'+path, import.meta.url)) }).handle;
 async function call(who: string, path: string, method = 'GET', body?: any, headers: any = {}) {
  const response = await fetch(origin+'/api'+path, { method, headers: { Connection: 'close', Origin: origin, 'Content-Type': 'application/json', ...sessions[who], ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: response.status, data: await response.json(), response };
 }
 for (const who of ['alex', 'sam', 'robin', 'inactive']) {
  const result = await call('', '/auth/login', 'POST', { email: who+'@example.test', password, otp: totp(secret) });
  assert.equal(result.status, 200);
  sessions[who] = { Cookie: result.response.headers.get('set-cookie')!.split(';')[0], 'X-CSRF-Token': result.data.csrf };
 }
 return { db, dir, call, sessions, async close() { await new Promise<void>(r => server.close(() => r())); db.close(); rmSync(dir, { recursive: true, force: true }); } };
}

test('Each supported goal validates its own visual choices and creates an immutable wording snapshot', () => {
 for (const goal of guideGoalOptions) {
  const input = reflection(goal.id), snapshot = reflectionInput(input);
  assert.equal(snapshot.version, 1); assert.deepEqual(snapshot.goal, goal);
  assert.equal(snapshot.answers.length, 8);
  assert.equal(snapshot.answers.find(answer => answer.id === 'energy')!.label, 'Steady');
  assert.equal(snapshot.answers.find(answer => answer.id === 'goal_reflection')!.choice_id, input.answers.goal_reflection);
  const value = checkinInput({ reflection: input });
  assert.equal(value.energy, 3); assert.ok(value.progress.startsWith(goal.label+': '));
  assert.deepEqual(JSON.parse(value.reflection!), snapshot);
  assert.equal(reflectionInput(reflection(goal.id, false)).answers.length, 4, 'Optional answers can be left out');
 }
 const guide = checkinGuide({ fitness_goal: 'endurance' });
 assert.equal(guide.default_goal, 'endurance'); assert.equal(Object.keys(guide.goal_questions).length, 8);
 assert.equal(checkinGuide({ fitness_goal: 'unrecognised' }).default_goal, 'wellbeing');
 assert.equal(checkinGuide().default_goal, 'wellbeing');
});

test('Visual check-ins reject forged labels, wrong goal options, missing choices and malformed data', () => {
 const valid = reflection();
 for (const input of [null, [], 'choices', { ...valid, version: 2 }, { ...valid, goal: 'admin' }, { ...valid, goal: { id: 'strength' } }, { ...valid, label: 'Forged label' }, { ...valid, answers: [] }, { ...valid, answers: { ...valid.answers, private_client_id: 'robin' } }, { ...valid, answers: { ...valid.answers, energy: 3 } }, { ...valid, answers: { ...valid.answers, energy: '0' } }, { ...valid, answers: { ...valid.answers, goal_reflection: 'everyday' } }, { ...valid, answers: { ...valid.answers, next_step: { id: 'recovery', label: 'Forged' } } }, { ...valid, answers: { ...valid.answers, support: 'x'.repeat(100) } }]) assert.throws(() => reflectionInput(input));
 for (const key of ['energy', 'goal_reflection', 'next_step', 'support']) {
  const missing: any = structuredClone(valid); delete missing.answers[key]; assert.throws(() => reflectionInput(missing), /Choose an answer/);
 }
 assert.throws(() => checkinInput({ reflection: valid, energy: 4 }), /differ/);
 assert.throws(() => checkinInput({ reflection: valid, notes: 'x'.repeat(4001) }), /4000/);
 assert.throws(() => checkinInput({ reflection: valid, progress: 'x'.repeat(4001) }), /4000/);
 assert.throws(() => checkinInput({ reflection: valid, measurements: 'x'.repeat(1001) }), /1000/);
 assert.throws(() => checkinInput({ reflection: valid, notes: { private: true } }), /text/);
 assert.equal(checkinInput({ reflection: valid, progress: ' My own words. ' }).progress, 'My own words.');
});

test('Visual check-ins preserve authorisation, private round trips, exact retries, history and feedback', async t => {
 const f = await fixture();
 try {
  await t.test('Only clients with the appropriate session and active service can write', async () => {
   assert.equal((await f.call('', '/checkins/guide')).status, 401);
   assert.equal((await f.call('alex', '/checkins/guide')).status, 403);
   assert.equal((await f.call('sam', '/checkins/guide')).data.default_goal, 'strength');
   assert.equal((await f.call('sam', '/checkins/guide')).response.headers.get('cache-control'), 'no-store');
   assert.equal((await f.call('', '/checkins', 'POST', payload())).status, 401);
   assert.equal((await f.call('alex', '/checkins', 'POST', payload())).status, 403);
   assert.equal((await f.call('inactive', '/checkins', 'POST', payload())).status, 409);
   f.db.prepare("UPDATE requests SET active=1,kind='chef' WHERE user_id='inactive'").run();
   assert.equal((await f.call('inactive', '/checkins', 'POST', payload())).status, 409, 'An active private-chef request is not coaching access');
   f.db.prepare("UPDATE requests SET kind='coaching',status='withdrawn' WHERE user_id='inactive'").run();
   assert.equal((await f.call('inactive', '/checkins', 'POST', payload())).status, 409, 'A withdrawn request cannot reopen check-ins');
   f.db.prepare("UPDATE requests SET status='declined' WHERE user_id='inactive'").run();
   assert.equal((await f.call('inactive', '/checkins', 'POST', payload())).status, 409, 'A declined request cannot reopen check-ins');
   for (const headers of [{ Origin: 'https://untrusted.example' }, { 'X-CSRF-Token': 'wrong' }]) assert.equal((await f.call('sam', '/checkins', 'POST', payload(), headers)).status, 403);
   for (const week of ['2026-11-31', '2026-12-01']) assert.equal((await f.call('sam', '/checkins', 'POST', payload(week))).status, 400);
  });
  const submitted = payload();
  const saved = await f.call('sam', '/checkins', 'POST', submitted); assert.equal(saved.status, 201); assert.ok(saved.data.id);
  await t.test('An exact retry is safe and a changed retry cannot replace a saved week', async () => {
   const retried = await f.call('sam', '/checkins', 'POST', submitted); assert.equal(retried.status, 201); assert.equal(retried.data.id, saved.data.id); assert.equal(retried.data.already_saved, true);
   assert.equal((await f.call('sam', '/checkins', 'POST', { ...submitted, notes: 'Different private note' })).status, 409);
   assert.equal((await f.call('sam', '/checkins', 'POST', payload('2026-11-30', 'endurance'))).status, 409);
   assert.equal(f.db.prepare('SELECT COUNT(*) n FROM checkins WHERE user_id=?').get('sam')!.n, 1);
  });
  await t.test('Canonical snapshots persist and do not follow later profile changes', async () => {
   const before: any = (await f.call('sam', '/dashboard')).data.checkins.find((row: any) => row.id === saved.data.id);
   assert.equal(typeof before.reflection, 'object'); assert.equal(before.reflection.goal.id, 'strength');
   assert.equal(before.notes, submitted.notes);
   f.db.prepare('UPDATE users SET profile=? WHERE id=?').run('{"fitness_goal":"endurance"}', 'sam');
   assert.equal((await f.call('sam', '/checkins/guide')).data.default_goal, 'endurance');
   const after = (await f.call('sam', '/export')).data.checkins.find((row: any) => row.id === saved.data.id);
   assert.deepEqual(after.reflection, before.reflection);
   const reopened = openDb(f.dir);
   try { assert.deepEqual(JSON.parse(String(reopened.prepare('SELECT reflection FROM checkins WHERE id=?').get(saved.data.id)!.reflection)), before.reflection); } finally { reopened.close(); }
  });
  await t.test('Other clients cannot see or change the private check-in', async () => {
   assert.ok(!(await f.call('robin', '/dashboard')).data.checkins.some((row: any) => row.id === saved.data.id));
   assert.ok(!JSON.stringify((await f.call('robin', '/export')).data).includes(submitted.notes));
   assert.equal((await f.call('robin', '/admin/checkins/'+saved.data.id, 'PUT', { feedback: 'Forged feedback' })).status, 403);
   const separate = await f.call('robin', '/checkins', 'POST', { ...payload(), user_id: 'sam' }); assert.equal(separate.status, 201);
   assert.equal(f.db.prepare('SELECT user_id FROM checkins WHERE id=?').get(separate.data.id)!.user_id, 'robin');
  });
  await t.test('Alex receives the saved choices and can leave feedback through the existing guard', async () => {
   const record = (await f.call('alex', '/admin/dashboard')).data.checkins.find((row: any) => row.id === saved.data.id);
   assert.equal(record.reflection.goal.id, 'strength'); assert.ok(record.feedback_revision);
   assert.equal((await f.call('alex', '/admin/checkins/'+record.id, 'PUT', { feedback_revision: record.feedback_revision, feedback: 'Let’s make the next step manageable.' })).status, 200);
   assert.equal((await f.call('sam', '/dashboard')).data.checkins.find((row: any) => row.id === saved.data.id).feedback, 'Let’s make the next step manageable.');
   assert.equal((await f.call('sam', '/checkins', 'POST', submitted)).status, 201, 'An exact retry after feedback cannot duplicate or erase it');
  });
  await t.test('Older written submissions remain usable with their original duplicate protection', async () => {
   const old = { week: '2026-11-23', progress: 'An older written update.', energy: 4, notes: '', measurements: '' };
   assert.equal((await f.call('sam', '/checkins', 'POST', old)).status, 201);
   assert.equal((await f.call('sam', '/checkins', 'POST', old)).status, 409);
   const legacy = (await f.call('sam', '/dashboard')).data.checkins.find((row: any) => row.week === old.week);
   assert.equal(legacy.progress, old.progress); assert.equal(legacy.reflection, null);
  });
 } finally { await f.close(); }
});

test('Migration 27 keeps existing check-in text and feedback intact', () => {
 const dir = mkdtempSync(join(tmpdir(), 'ff-checkin-upgrade-')), file = join(dir, 'form-fire.sqlite');
 let db = new DatabaseSync(file);
 try {
  db.exec('PRAGMA foreign_keys=ON; CREATE TABLE migrations(version INTEGER PRIMARY KEY)');
  const root = new URL('../migrations/', import.meta.url);
  for (const name of readdirSync(root).filter(name => /^\d+_/.test(name) && Number(name.split('_')[0]) <= 26).sort()) { db.exec(readFileSync(new URL(name, root), 'utf8')); db.prepare('INSERT INTO migrations VALUES(?)').run(Number(name.split('_')[0])); }
  db.prepare("INSERT INTO users(id,email,name,password,role) VALUES('old','old@example.test','Saved client','hash','client')").run();
  db.prepare("INSERT INTO checkins(id,user_id,week,progress,energy,notes,measurements,feedback) VALUES('old-checkin','old','2026-11-23','Original reflection',3,'Private note','Optional words','Original feedback')").run();
  const before = db.prepare('SELECT * FROM checkins').get(); db.close(); db = openDb(dir);
  const after: any = db.prepare('SELECT * FROM checkins WHERE id=?').get('old-checkin');
  assert.equal(after.reflection, null); delete after.reflection; assert.deepEqual(after, before);
  assert.equal(db.prepare('SELECT MAX(version) v FROM migrations').get()!.v, 27);
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
 } finally { db.close(); rmSync(dir, { recursive: true, force: true }); }
});
