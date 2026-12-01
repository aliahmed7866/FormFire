import { createServer } from 'node:http';
import { createServer as createSecureServer } from 'node:https';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { openDb } from './db.ts';
import { createHandler } from './app.ts';
import { transportConfig } from './transport.ts';
import type { GoogleConfig } from './google-auth.ts';
import type { Showcase } from './showcase.ts';
export function createApp(
  options: {
    dataDir?: string;
    origin?: string;
    google?: GoogleConfig;
    googleFetch?: typeof fetch;
    requireVerification?: boolean;
    showcase?: Showcase;
    resumeShowcase?: boolean;
  } = {},
) {
  if ((process.env.FF_MODE || 'local-test') !== 'local-test')
    throw Error('Only local-test mode is implemented; do not use real client data.');
  const transport = transportConfig(process.env, options.origin),
    { origin } = transport;
  const dataDir = options.dataDir || process.env.FF_DATA_DIR || 'data',
    db = openDb(dataDir);
  const { handle } = createHandler({
    ...options,
    db,
    origin,
    dataDir,
    requireVerification: options.requireVerification ?? process.env.FF_REQUIRE_VERIFICATION === '1',
    readAsset: (file) => readFileSync(new URL('../public/' + file, import.meta.url)),
  });
  const serverOptions = { headersTimeout: 10000, requestTimeout: 15000, maxHeaderSize: 8192 };
  let server;
  try {
    server = transport.tls
      ? createSecureServer({ ...serverOptions, ...transport.tls }, handle)
      : createServer(serverOptions, handle);
  } catch (error) {
    db.close();
    throw error;
  }
  server.setTimeout(15000, (socket) => socket.destroy());
  server.maxHeadersCount = 50;
  return { server, db, origin };
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const { host, port } = transportConfig();
  const { server, origin } = createApp();
  server.listen(port, host, () =>
    console.log(`FORM & FIRE local test: ${origin} — no real client data`),
  );
}
