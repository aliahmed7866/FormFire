// Optional artwork export only; no new application runtime dependency.
// npm install --no-save sharp, or set CODEX_PRIMARY_RUNTIME_NODE_MODULES.
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
const require=createRequire(import.meta.url);
const sharp=require(require.resolve('sharp',{paths:[process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES||process.cwd()]}));
const svg=readFileSync('public/brand-mark.svg','utf8');
for(const size of [192,512])await sharp(Buffer.from(svg)).resize(size,size).png().toFile(`public/icons/app-${size}.png`);
const body=svg.slice(svg.indexOf('>')+1,svg.lastIndexOf('</svg>'));
const mask=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#242720"/><g transform="translate(20 20) scale(.9375)">${body}</g></svg>`;
writeFileSync('public/icons/maskable.svg',mask+'\n');
await sharp(Buffer.from(mask)).resize(512,512).png().toFile('public/icons/maskable-512.png');
