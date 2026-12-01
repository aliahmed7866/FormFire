export { Photo } from './photo.ts';
import { publicDocumentPaths } from '../src/public-site.ts';
import { DurableObject } from 'cloudflare:workers';
import { Buffer } from 'node:buffer';
import { timingSafeEqual } from 'node:crypto';
import { createHandler } from '../src/app.ts';
import { seedContent } from '../src/seed.ts';
import { passwordHash, digest, totpOK } from '../src/auth.ts';
import { id, transaction } from '../src/transactions.ts';
import { durableDatabase } from './sqlite.ts';
import { handleRequest } from './bridge.ts';
import { assets, migrations } from './generated.ts';

type Bindings = Cloudflare.Env & {
  SETUP_TOKEN_HASH?: string;
  FF_GOOGLE_CLIENT_ID?: string;
  FF_GOOGLE_CLIENT_SECRET?: string;
  TRANSITION_ORIGIN?: string;
};
const security = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  'Strict-Transport-Security': 'max-age=31536000',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
};
const json = (value: any, status = 200) => Response.json(value, { status, headers: security });
function configuredOrigin(value: string | undefined, allowLocal = false) {
  try {
    if (!value) return null;
    const url = new URL(value);
    return url.origin === value &&
      (url.protocol === 'https:' ||
        (allowLocal &&
          url.protocol === 'http:' &&
          ['localhost', '127.0.0.1'].includes(url.hostname)))
      ? url
      : null;
  } catch {
    return null;
  }
}
function appOrigins(env: Bindings) {
  const canonical = configuredOrigin(env.APP_ORIGIN, true);
  if (!canonical) return [];
  const transition = configuredOrigin(env.TRANSITION_ORIGIN);
  return [...new Set([canonical.origin, ...(transition ? [transition.origin] : [])])];
}
function validOrigin(request: Request, env: Bindings) {
  return appOrigins(env).includes(new URL(request.url).origin);
}
function originBoundary(request: Request, env: Bindings) {
  const incoming = new URL(request.url),
    canonical = configuredOrigin(env.APP_ORIGIN, true);
  if (!canonical) return json({ error: 'This hostname is not configured.' }, 403);
  if (appOrigins(env).includes(incoming.origin)) return null;
  // Redirect only explicit origins (and their HTTP equivalents), never arbitrary hosts.
  const aliases = [
    canonical,
    ...(env.REDIRECT_ORIGINS || '')
      .split(',')
      .map((value) => configuredOrigin(value.trim()))
      .filter((url): url is URL => url !== null),
  ];
  const allowed = aliases.some((alias) => {
    if (incoming.origin === alias.origin) return true;
    const http = new URL(alias.origin);
    http.protocol = 'http:';
    return alias.protocol === 'https:' && incoming.origin === http.origin;
  });
  if (!allowed) return json({ error: 'This hostname is not configured.' }, 403);
  // Never replay an API call or a submitted form at another origin.
  if (
    !['GET', 'HEAD'].includes(request.method) ||
    incoming.pathname === '/api' ||
    incoming.pathname.startsWith('/api/')
  )
    return json(
      {
        error: `This app has moved to ${canonical.origin}. Open that address and sign in again before retrying.`,
        code: 'origin_moved',
        origin: canonical.origin,
      },
      409,
    );
  const target = new URL(canonical.origin);
  // Assign components: resolving a path beginning // could replace the authority.
  target.pathname = incoming.pathname;
  target.search = incoming.search;
  return new Response(null, { status: 308, headers: { ...security, Location: target.href } });
}
function staticResponse(request: Request) {
  const url = new URL(request.url),
    path = url.pathname;
  if (!['GET', 'HEAD'].includes(request.method)) return json({ error: 'Method not allowed.' }, 405);
  if (path.startsWith('/showcase-') || path.startsWith('/.well-known/'))
    return json({ error: 'Not configured.' }, 404);
  const aliases: Record<string, string> = {
    '/': '/index.html',
    '/privacy': '/privacy.html',
    '/delete-account': '/delete-account.html',
    '/setup': '/cloud-setup.html',
  };
  const key = aliases[path] || path,
    asset = assets[key] || (path.includes('.') ? null : assets['/index.html']);
  if (!asset) return json({ error: 'Not found.' }, 404);
  // Only bundled public assets can be reused, and every use must revalidate.
  // HTML, setup, the service worker and every API/media response stay no-store.
  const reusable = /\.(js|css|svg|png)$/.test(key) && !['/sw.js', '/cloud-setup.js'].includes(key);
  const headers = {
    ...security,
    'Content-Type': asset.type,
    ...(asset.type.startsWith('text/html') ? { 'X-Robots-Tag': 'noindex' } : {}),
    ...(reusable
      ? { 'Cache-Control': 'public, max-age=0, must-revalidate', ETag: asset.etag }
      : {}),
  };
  if (
    reusable &&
    request.headers
      .get('if-none-match')
      ?.split(',')
      .some((value) => {
        const tag = value.trim();
        return tag === '*' || tag.replace(/^W\//, '') === asset.etag;
      })
  )
    return new Response(null, { status: 304, headers });
  return new Response(request.method === 'HEAD' ? null : Buffer.from(asset.body, 'base64'), {
    headers,
  });
}
export default {
  async fetch(request: Request, env: Bindings) {
    const boundary = originBoundary(request, env);
    if (boundary) return boundary;
    const path = new URL(request.url).pathname;
    if (path.startsWith('/api/') || path === '/health' || publicDocumentPaths.includes(path))
      // This name identifies the existing database. Renaming it would open a
      // different workspace, even if the Worker name and hostname stayed the same.
      return env.WORKSPACE.getByName('alex-workspace').respond(request);
    return staticResponse(request);
  },
};
export class Workspace extends DurableObject<Bindings> {
  db: any;
  handlers = new Map<string, ReturnType<typeof createHandler>['handle']>();
  constructor(ctx: DurableObjectState, env: Bindings) {
    super(ctx, env);
    this.db = durableDatabase(ctx.storage);
    // Finish migrations before serving the first request on a fresh object instance.
    ctx.blockConcurrencyWhile(async () => {
      this.db.exec('CREATE TABLE IF NOT EXISTS migrations(version INTEGER PRIMARY KEY)');
      for (const { version, sql } of migrations) {
        if (this.db.prepare('SELECT version FROM migrations WHERE version=?').get(version))
          continue;
        transaction(this.db, () => {
          this.db.exec(sql);
          this.db.prepare('INSERT INTO migrations VALUES(?)').run(version);
        });
      }
      seedContent(this.db);
      this.db.exec(
        'CREATE TABLE IF NOT EXISTS cloud_rates(key TEXT PRIMARY KEY,count INTEGER NOT NULL,until INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS cloud_setup(id INTEGER PRIMARY KEY CHECK(id=1),completed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)',
      );
      // During a staged domain move both exact origins use the same durable data,
      // but each handler retains its own Host, Origin, OAuth and cookie checks.
      for (const origin of appOrigins(env))
        this.handlers.set(
          origin,
          createHandler({
            db: this.db,
            origin,
            cloud: true,
            photoStore: {
              put: (id, bytes) => env.PHOTOS.getByName(id).put(bytes),
              get: (id) => env.PHOTOS.getByName(id).get(),
              remove: (id) => env.PHOTOS.getByName(id).remove(),
            },
            requireVerification: false,
            google: {
              clientId: env.FF_GOOGLE_CLIENT_ID || '',
              clientSecret: env.FF_GOOGLE_CLIENT_SECRET || '',
            },
            readAsset: (file) => {
              const asset = assets['/' + file];
              if (!asset) throw Error('Asset not found.');
              return Buffer.from(asset.body, 'base64');
            },
            rateLimit: (key, max) => this.limit(key, max),
          }).handle,
        );
    });
  }
  limit(key: string, max: number) {
    return transaction(this.db, () => {
      const now = Date.now(),
        hash = digest(key);
      this.db.prepare('DELETE FROM cloud_rates WHERE until<?').run(now);
      const r = this.db.prepare('SELECT * FROM cloud_rates WHERE key=?').get(hash);
      if (!r) {
        if (this.db.prepare('SELECT count(*) n FROM cloud_rates').get().n >= 10000) return false;
        this.db.prepare('INSERT INTO cloud_rates VALUES(?,?,?)').run(hash, 1, now + 900000);
        return true;
      }
      this.db.prepare('UPDATE cloud_rates SET count=count+1 WHERE key=?').run(hash);
      return r.count < max;
    });
  }
  async respond(request: Request) {
    if (!validOrigin(request, this.env)) return json({ error: 'Unexpected host.' }, 403);
    const handle = this.handlers.get(new URL(request.url).origin);
    if (!handle) return json({ error: 'Unexpected host.' }, 403);
    const path = new URL(request.url).pathname;
    if (path === '/api/setup') return this.setup(request);
    const response = await handleRequest(handle, request);
    response.headers.set('Strict-Transport-Security', security['Strict-Transport-Security']);
    return response;
  }
  async setup(request: Request) {
    if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);
    if (request.headers.get('origin') !== new URL(request.url).origin)
      return json({ error: 'Unexpected origin.' }, 403);
    if (!request.headers.get('content-type')?.startsWith('application/json'))
      return json({ error: 'Use JSON.' }, 415);
    if (!this.limit((request.headers.get('cf-connecting-ip') || 'local') + ':setup', 10))
      return json({ error: 'Too many attempts. Try again in 15 minutes.' }, 429);
    if (!this.env.SETUP_TOKEN_HASH) return json({ error: 'Owner setup is not enabled.' }, 404);
    if (
      this.db.prepare('SELECT id FROM cloud_setup WHERE id=1').get() ||
      this.db.prepare("SELECT id FROM users WHERE role='admin'").get()
    )
      return json({ error: 'Owner setup is already complete.' }, 409);
    let b: any;
    try {
      let size = 0,
        parts: Uint8Array[] = [];
      if (request.body)
        for await (const chunk of request.body as any) {
          size += chunk.length;
          if (size > 4096) return json({ error: 'Request too large.' }, 413);
          parts.push(chunk);
        }
      b = JSON.parse(Buffer.concat(parts).toString());
    } catch {
      return json({ error: 'Invalid JSON.' }, 400);
    }
    if (
      typeof b?.key !== 'string' ||
      b.key.length > 128 ||
      !/^([a-f0-9]{64})$/.test(this.env.SETUP_TOKEN_HASH) ||
      !timingSafeEqual(Buffer.from(digest(b.key)), Buffer.from(this.env.SETUP_TOKEN_HASH))
    )
      return json({ error: 'This setup key is invalid.' }, 403);
    const email = typeof b.email === 'string' ? b.email.trim().toLowerCase() : '';
    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      email.length > 254 ||
      typeof b.password !== 'string' ||
      b.password.length < 12 ||
      b.password.length > 128 ||
      !/^([A-Z2-7]{32})$/.test(b.totpSecret) ||
      typeof b.otp !== 'string' ||
      !totpOK(b.totpSecret, b.otp)
    )
      return json(
        {
          error:
            'Use a valid email, a password of 12–128 characters, and the current authenticator code.',
        },
        400,
      );
    const hash = passwordHash(b.password);
    const created = transaction(this.db, () => {
      // Recheck after reading the streamed body: another setup may have completed.
      if (
        this.db.prepare('SELECT id FROM cloud_setup WHERE id=1').get() ||
        this.db.prepare("SELECT id FROM users WHERE role='admin' OR email=?").get(email)
      )
        return false;
      const uid = id();
      this.db
        .prepare(
          "INSERT INTO users(id,email,name,password,role,totp_secret) VALUES(?,?,?,?,'admin',?)",
        )
        .run(uid, email, 'Alex', hash, b.totpSecret);
      this.db.prepare('INSERT INTO cloud_setup(id) VALUES(1)').run();
      this.db
        .prepare('INSERT INTO audit(id,actor_id,action,entity_id) VALUES(?,?,?,?)')
        .run(id(), uid, 'cloud.owner.setup', uid);
      return true;
    });
    return created
      ? json(
          {
            ok: true,
            message: 'Your owner account is ready. Sign in with your password and authenticator.',
          },
          201,
        )
      : json(
          {
            error:
              'Setup has already completed or that email is registered. Contact the workspace owner.',
          },
          409,
        );
  }
}
