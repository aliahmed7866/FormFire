import {readFileSync,writeFileSync} from 'node:fs';
const root=new URL('../public/',import.meta.url);
const art=Object.fromEntries(['outdoors','rest','kitchen','stretch'].map(key=>[key,readFileSync(new URL('art-'+key+'.svg',root),'utf8').replace('<svg ','<svg aria-hidden="true" focusable="false" ')]));
writeFileSync(new URL('lifestyle-art.js',root),'/* Original local illustrations. Regenerate with: node scripts/bundle-art.mjs */\nconst lifestyleScenes='+JSON.stringify(art)+';\n'+String.raw`
// Repeated drawings on one page must not share SVG paint-server IDs.
let lifestyleSceneSerial=0;
function lifestyleScene(key) {
  if(!Object.hasOwn(lifestyleScenes,key))return null;
  const prefix='ff-scene-'+(++lifestyleSceneSerial)+'-';
  return lifestyleScenes[key].replace(/\bid="([^"]+)"/g,(_,id)=>'id="'+prefix+id+'"').replace(/url\(#([^)]+)\)/g,(_,id)=>'url(#'+prefix+id+')');
}
`);
