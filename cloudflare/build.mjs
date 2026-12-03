import { readFile, readdir, writeFile, mkdir } from 'node:fs/promises';
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
};
const assets = {};
async function collect(dir, prefix = '') {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    // The recording tour uses fictional accounts and belongs to local demos only.
    if (entry.name.startsWith('showcase-')) continue;
    const file = prefix + '/' + entry.name;
    if (entry.isDirectory()) {
      await collect(dir + '/' + entry.name, file);
      continue;
    }
    const type = types[file.slice(file.lastIndexOf('.'))];
    if (type) {
      const bytes = await readFile(dir + '/' + entry.name);
      assets[file] = {
        type,
        body: bytes.toString('base64'),
        etag: '"' + createHash('sha256').update(bytes).digest('hex') + '"',
      };
    }
  }
}
await collect('public');
const migrations = [];
for (const file of (await readdir('migrations')).filter((x) => /^\d+_.*\.sql$/.test(x)).sort()) {
  migrations.push({
    version: Number(file.split('_')[0]),
    sql: await readFile('migrations/' + file, 'utf8'),
  });
}
await writeFile(
  'cloudflare/generated.ts',
  'export const assets=' +
    JSON.stringify(assets) +
    ';\nexport const migrations=' +
    JSON.stringify(migrations) +
    ';\n',
);
await mkdir('cloudflare/dist', { recursive: true });
await build({
  entryPoints: ['cloudflare/worker.ts'],
  outfile: 'cloudflare/dist/worker.mjs',
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  target: 'es2024',
  external: ['node:*', 'cloudflare:*'],
  minify: true,
  metafile: true,
}).then(async (result) => {
  const inputs = Object.keys(result.metafile.inputs);
  // Catch an accidental filesystem/Node-server import before it reaches Workers.
  if (inputs.some((x) => /src\/(db|server|manage|backup)\.ts$/.test(x)))
    throw Error('Local-only code entered the cloud bundle.');
  await writeFile('cloudflare/dist/build.json', JSON.stringify({ inputs }, null, 2));
});
console.log(
  'Cloudflare bundle built with ' +
    Object.keys(assets).length +
    ' public assets and ' +
    migrations.length +
    ' migrations.',
);
