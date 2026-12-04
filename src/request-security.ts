// These checks run before database lookups, and are shared by HTTP and Workers.
// They constrain the request envelope; SQL values still need bound parameters.
export class RequestSecurityError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
const reject = (status: number, message: string): never => {
  throw new RequestSecurityError(status, message);
};
export function requestBodyLimit(path: string, method: string) {
  if (path === '/api/setup') return 4096;
  if (path === '/api/admin/media' && method === 'POST') return 1000000;
  if (path === '/api/admin/website' && method === 'PUT') return 256 * 1024;
  return 65536;
}
export function checkRequestEnvelope(
  target: string,
  method: string,
  origin: string,
  header: (name: string) => string | undefined | null,
) {
  if (target.length > 8192) reject(414, 'This address is too long.');
  const url = new URL(target, origin);
  if (url.origin !== origin) reject(403, 'Unexpected host.');
  const api = url.pathname === '/api' || url.pathname.startsWith('/api/');
  const methods = api ? ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] : ['GET', 'HEAD'];
  if (!methods.includes(method)) reject(405, 'Method not allowed.');
  if (!api) return;

  // Google returns by cross-site navigation. Every other API request should be
  // made by this app; older clients without Fetch Metadata retain Origin/CSRF checks.
  const oauthReturn = url.pathname === '/api/auth/google/callback' && method === 'GET';
  const site = header('sec-fetch-site');
  if (!oauthReturn && (site === 'cross-site' || site === 'same-site'))
    reject(403, 'Open this app directly and try again.');
  if (method === 'GET') return;
  if (header('origin') !== origin) reject(403, 'Refresh this page and try again (origin mismatch).');
  const type = (header('content-type') || '').split(';')[0].trim().toLowerCase();
  const expected = url.pathname === '/api/admin/media' && method === 'POST' ? 'image/jpeg' : 'application/json';
  if (type !== expected) reject(415, 'Use the supported request format.');
  if (header('content-encoding') && header('content-encoding') !== 'identity')
    reject(415, 'Compressed requests are not supported.');
  const length = header('content-length');
  if (length != null) {
    if (!/^\d+$/.test(length)) reject(400, 'Invalid request length.');
    const size = Number(length);
    if (!Number.isSafeInteger(size) || size > requestBodyLimit(url.pathname, method))
      reject(413, 'Request is too large.');
  }
}

export function checkJsonObject(value: any) {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    reject(400, 'Expected an object.');
  // Walk iteratively so hostile nesting cannot exhaust the JavaScript stack.
  const pending = [{ value, depth: 0 }];
  let nodes = 0;
  while (pending.length) {
    const current = pending.pop()!;
    if (++nodes > 20000 || current.depth > 32) reject(400, 'This request is too complex.');
    if (current.value && typeof current.value === 'object') {
      for (const [key, child] of Object.entries(current.value)) {
        if (['__proto__', 'prototype', 'constructor'].includes(key))
          reject(400, 'This request contains an unsupported field.');
        pending.push({ value: child, depth: current.depth + 1 });
      }
    }
  }
  return value;
}
