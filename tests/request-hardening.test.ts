import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { openDb } from '../src/db.ts';
import { createHandler } from '../src/app.ts';
import { passwordHash, digest } from '../src/auth.ts';
import { checkRequestEnvelope, checkJsonObject } from '../src/request-security.ts';
import { createPersistentLimiter } from '../cloudflare/rate-limit.ts';

const origin = 'https://form-fire.example';
const password = 'Fictional security test password';
function fixture() {
  const dir = mkdtempSync(join(tmpdir(), 'ff-request-security-')), db = openDb(dir);
  const hash = passwordHash(password);
  for (const [uid, role] of [['alex', 'admin'], ['alice', 'client'], ['bob', 'client']])
    db.prepare('INSERT INTO users(id,email,name,password,role,admin_notes) VALUES(?,?,?,?,?,?)')
      .run(uid, uid + '@example.test', uid, hash, role, 'PRIVATE-' + uid);
  const { handle } = createHandler({ db, origin, dataDir: dir, readAsset: () => Buffer.from('') });
  async function call(path: string, method = 'GET', input?: any, auth: any = {}, overrides: any = {}, raw = false) {
    let status = 200, data: any, reads = 0;
    const headers: Record<string, any> = {};
    const bytes = Buffer.from(raw ? input : input === undefined ? '' : JSON.stringify(input));
    await handle({ url: path, method, socket: { remoteAddress: '127.0.0.1' },
      headers: { host: new URL(origin).host, origin, 'content-type': 'application/json',
        cookie: auth.cookie || '', 'x-csrf-token': auth.csrf || '', ...overrides },
      async *[Symbol.asyncIterator]() { reads++; if (bytes.length) yield bytes; },
    } as any, {
      setHeader(name: string, value: any) { headers[name.toLowerCase()] = value; },
      writeHead(code: number, values: any) { status = code; Object.assign(headers, values); },
      end(value: any) { data = JSON.parse(value); },
    } as any);
    return { status, data, headers, reads };
  }
  async function login(who: string) {
    const r = await call('/api/auth/login', 'POST', { email: who + '@example.test', password });
    assert.equal(r.status, 200);
    return { cookie: r.headers['set-cookie'].split(';')[0], csrf: r.data.csrf };
  }
  return { db, call, login, close() { db.close(); rmSync(dir, { recursive: true, force: true }); } };
}

test('Request envelope guards run before database access or body consumption', async () => {
  const f = fixture();
  try {
    const cases: Array<[string, string, any, number]> = [
      ['/api/profile', 'PUT', { origin: 'https://evil.example' }, 403],
      ['/api/profile', 'PUT', { 'content-type': 'text/plain' }, 415],
      ['/api/profile', 'PUT', { 'content-encoding': 'gzip' }, 415],
      ['/api/profile', 'PUT', { 'content-length': '65537' }, 413],
      ['/api/admin/media', 'POST', { 'content-type': 'image/jpeg', 'content-length': '1000001' }, 413],
      ['/api/admin/website', 'PUT', { 'content-length': '262145' }, 413],
      ['/api/profile', 'PUT', { 'content-length': '-1' }, 400],
      ['/api/profile', 'PUT', { 'content-length': '1e3' }, 400],
      ['/api/session', 'GET', { 'sec-fetch-site': 'cross-site' }, 403],
      ['/api/export', 'GET', { 'sec-fetch-site': 'same-site' }, 403],
      ['/api/session', 'OPTIONS', {}, 405],
      ['/api/session', 'TRACE', {}, 405],
      ['/api/session?q=' + 'a'.repeat(8200), 'GET', {}, 414],
    ];
    const prepare = f.db.prepare;
    let queries = 0;
    f.db.prepare = function (...args: any[]) { queries++; return prepare.apply(this, args as any); } as any;
    for (const [path, method, headers, code] of cases) {
      queries = 0;
      const r = await f.call(path, method, { name: 'No change' }, {}, headers);
      assert.equal(r.status, code, path + ' ' + JSON.stringify(headers));
      assert.equal(r.reads, 0); assert.equal(queries, 0);
    }
    assert.equal((await f.call('/api/session')).status, 200, 'clients without Fetch Metadata remain supported');
    assert.doesNotThrow(() => checkRequestEnvelope('/api/auth/google/callback?state=test', 'GET', origin,
      name => name === 'sec-fetch-site' ? 'cross-site' : undefined));
  } finally { f.close(); }
});

test('Admin mutations are rejected before their bodies are read; streaming byte limits remain enforced', async () => {
  const f = fixture();
  try {
    const alice = await f.login('alice');
    for (const auth of [{}, alice]) {
      const r = await f.call('/api/admin/recipes', 'POST', { title: 'Denied' }, auth);
      assert.equal(r.status, auth === alice ? 403 : 401); assert.equal(r.reads, 0);
    }
    const r = await f.call('/api/profile', 'PUT', { name: 'a'.repeat(65537) }, alice, { 'content-length': '1' });
    assert.equal(r.status, 413, 'a false small Content-Length cannot bypass the streamed limit');
    assert.equal(f.db.prepare('SELECT name FROM users WHERE id=?').get('alice')?.name, 'alice');
  } finally { f.close(); }
});

test('Hostile JSON structure is rejected without blocking ordinary punctuation or nested plans', async () => {
  const f = fixture();
  try {
    const alice = await f.login('alice');
    const bodies = ['null', '[]', '"text"', '{"name":"Alice","__proto__":{"role":"admin"}}',
      '{"name":"Alice","profile":{"constructor":{"prototype":{"role":"admin"}}}}',
      '{"a":'.repeat(40) + '{}' + '}'.repeat(40), '{"values":[' + Array(20001).fill('0').join(',') + ']}'];
    for (const body of bodies) {
      const r = await f.call('/api/profile', 'PUT', body, alice, {}, true);
      assert.equal(r.status, 400); assert.doesNotMatch(JSON.stringify(r.data), /SQLITE|SELECT|stack|node_modules/);
    }
    const valid = { name: "O'Connor", workouts: [{ exercises: [{ notes: 'constructor and __proto__ are fine in text' }] }] };
    assert.equal(checkJsonObject(valid), valid);
    assert.equal(({} as any).role, undefined);
    assert.equal(f.db.prepare('SELECT name FROM users WHERE id=?').get('alice')?.name, 'alice');
  } finally { f.close(); }
});

test('SQL payloads stay data across sign-in, updates, searches and owned records', async () => {
  const f = fixture();
  try {
    const alice = await f.login('alice'), bob = await f.login('bob');
    const attack = "x'; UPDATE users SET role='admin'; --";
    const queries: string[] = [], prepare = f.db.prepare;
    f.db.prepare = function (sql: string) { queries.push(sql); return prepare.call(this, sql); } as any;
    for (const email of ["' OR 1=1 --", "alice@example.test'--", "' UNION SELECT * FROM users --"]) {
      const r = await f.call('/api/auth/login', 'POST', { email, password });
      assert.equal(r.status, 401); assert.equal(r.headers['set-cookie'], undefined);
    }
    assert.equal((await f.call('/api/profile', 'PUT', { name: attack, role: 'admin', id: 'bob' }, alice)).status, 200);
    const enquiry = await f.call('/api/requests', 'POST', { service_id: 'both', idempotency_key: attack, details: { goals: attack } }, alice);
    assert.equal(enquiry.status, 201);
    assert.equal((await f.call('/api/requests/' + enquiry.data.id, 'GET', undefined, bob)).status, 404);
    assert.equal((await f.call('/api/requests/' + encodeURIComponent("' OR 1=1 --"), 'GET', undefined, alice)).status, 404);
    const reply = await f.call('/api/requests/' + enquiry.data.id + '/reply', 'POST', { body: attack }, alice);
    assert.equal(reply.status, 201);
    const own = await f.call('/api/requests/' + enquiry.data.id, 'GET', undefined, alice);
    assert.equal(own.data.details.goals, attack); assert.equal(own.data.replies[0].body, attack);
    assert.equal((await f.call('/api/nutrition/recipes?q=' + encodeURIComponent(attack), 'GET', undefined, alice)).status, 200);
    const session = await f.call('/api/session', 'GET', undefined, alice);
    assert.equal(session.data.user.name, attack); assert.equal(session.data.user.role, 'client');
    for (const path of ['/api/session', '/api/dashboard', '/api/export']) {
      const r = await f.call(path, 'GET', undefined, alice);
      assert.equal(r.status, 200);
      assert.doesNotMatch(JSON.stringify(r.data), /PRIVATE-|totp_secret|\$scrypt\$/);
    }
    assert.equal((await f.call('/api/session', 'GET', undefined, bob)).data.user.name, 'bob');
    assert.equal(f.db.prepare('SELECT count(*) n FROM users').get()?.n, 3);
    assert.ok(queries.every(sql => !sql.includes(attack) && !sql.includes('OR 1=1') && !sql.includes('UNION SELECT * FROM users')));
  } finally { f.close(); }
});

test('Persistent throttles survive restart, expire, bound storage and avoid writes for blocked retries', () => {
  const db = new DatabaseSync(':memory:');
  let now = 1000000;
  try {
    let limit = createPersistentLimiter(db, () => now);
    const key = '192.0.2.1:auth';
    assert.equal(limit(key, 2), true); assert.equal(limit(key, 2), true);
    const changes = () => Number(db.prepare('SELECT total_changes() n').get()?.n);
    const before = changes();
    for (let i = 0; i < 100; i++) assert.equal(limit(key, 2), false);
    assert.equal(changes(), before, 'blocked retries cause no additional row writes');
    assert.equal(db.prepare('SELECT count FROM cloud_rates WHERE key=?').get(digest(key))?.count, 2);
    assert.equal(db.prepare('SELECT key FROM cloud_rates').get()?.key, digest(key));
    limit = createPersistentLimiter(db, () => now);
    assert.equal(limit(key, 2), false, 'a fresh object retains the budget');
    const plan = db.prepare('EXPLAIN QUERY PLAN DELETE FROM cloud_rates WHERE until<=?').all(now);
    assert.match(JSON.stringify(plan), /cloud_rates_expiry/);
    now += 900000; assert.equal(limit(key, 2), true, 'budget resets at exact expiry');
    const insert = db.prepare('INSERT INTO cloud_rates VALUES(?,?,?)');
    for (let i = 0; i < 9999; i++) insert.run('bucket-' + i, 1, now + 900000);
    assert.equal(limit('new-source', 2), false); assert.equal(limit(key, 2), true);
    now += 900000; assert.equal(limit('new-source', 2), true);
    assert.equal(db.prepare('SELECT count(*) n FROM cloud_rates').get()?.n, 1);
  } finally { db.close(); }
});
