import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';

test('Repeated lifestyle drawings resolve their own paint definitions without duplicate document IDs',()=>{
 const context=createContext({});
 runInContext(readFileSync(new URL('../public/lifestyle-art.js',import.meta.url),'utf8'),context);
 const ids=new Set<string>();
 for(const key of ['outdoors','rest','kitchen','stretch','outdoors','kitchen']){
  const svg=runInContext(`lifestyleScene(${JSON.stringify(key)})`,context) as string;
  const local=[...svg.matchAll(/\bid="([^"]+)"/g)].map(match=>match[1]);
  assert.ok(local.length>0,key+' has paint definitions');
  for(const id of local){assert.equal(ids.has(id),false,'Repeated scene ID: '+id);ids.add(id);}
  for(const [,reference] of svg.matchAll(/url\(#([^)]+)\)/g))assert.ok(local.includes(reference),'Paint stays inside its scene: '+reference);
  assert.match(svg,/<svg aria-hidden="true" focusable="false"/);
 }
 assert.equal(runInContext('lifestyleScene("missing")',context),null);
 assert.equal(runInContext('lifestyleScene("__proto__")',context),null);
});
