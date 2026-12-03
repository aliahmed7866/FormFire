import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createContext,runInContext} from 'node:vm';
import {createApp} from '../src/server.ts';
import {androidFiles} from '../scripts/release/prepare-android.mjs';
import {validateAndroidConfig} from '../scripts/release/config.mjs';
import {releaseChecks} from '../scripts/release/check.mjs';
const config={publicOrigin:'https://coaching.formfire-build-fixture.com',packageId:'uk.formfire.fixture',versionCode:1,targetSdk:36,signingCertificateSha256:[Array(32).fill('AB').join(':')],review:{}};

test('Android preparation validates real release inputs and does not call local tests Play-ready',()=>{
 assert.deepEqual(validateAndroidConfig(config),[]);
 for(const publicOrigin of ['http://app.owner.com','https://localhost','https://127.0.0.1','https://[::1]','https://app.local','https://example.com','https://app.owner.com/','https://app.owner.com/path','https://user:password@app.owner.com','https://app.owner.com:8443'])assert.ok(validateAndroidConfig({...config,publicOrigin}).length,publicOrigin);
 for(const packageId of ['', 'com.example.app','com;evil.app','uk.formfire.1bad'])assert.ok(validateAndroidConfig({...config,packageId}).length);
 assert.ok(validateAndroidConfig({...config,signingCertificateSha256:['not a fingerprint']}).length);
 assert.ok(validateAndroidConfig({...config,versionCode:1.5,targetSdk:35}).length>=2);
 const files=androidFiles(config,'0.19.0'),links=JSON.parse(files['assetlinks.json']);
 assert.equal(links[0].target.package_name,config.packageId);
 assert.equal(links[0].target.sha256_cert_fingerprints[0],config.signingCertificateSha256[0]);
 assert.equal(JSON.parse(files['config.json']).startUrl,config.publicOrigin+'/#/portal');
 assert.match(files['strings.xml'],/\\&quot;relation\\&quot;/,'Android resources must preserve JSON quotes');
 assert.doesNotMatch(JSON.stringify(files),/password|privateKey/);
 assert.throws(()=>androidFiles({...config,publicOrigin:''},'0.19.0'));
 const checks=releaseChecks(config);assert.ok(checks.some(c=>!c.ok&&c.message.includes('production')));assert.ok(checks.some(c=>!c.ok&&c.message.includes('recovery')));
});

test('Public app assets, install manifest and privacy/deletion help are served correctly',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'ff-release-')),origin='http://127.0.0.1:8123',app=createApp({dataDir:dir,origin});
 await new Promise<void>(r=>app.server.listen(8123,'127.0.0.1',r));
 try{
  for(const path of ['/manifest.webmanifest','/sw.js','/offline.html','/offline.css','/privacy','/delete-account','/app-install.js','/mobile-app.css','/icons/app-192.png','/icons/app-512.png','/icons/maskable-512.png']){
   const response=await fetch(origin+path);assert.equal(response.status,200,path);assert.equal(response.headers.get('cache-control'),'no-store');
   if(path.endsWith('.png')){assert.equal(response.headers.get('content-type'),'image/png');const bytes=Buffer.from(await response.arrayBuffer());assert.deepEqual([...bytes.subarray(0,8)],[137,80,78,71,13,10,26,10]);}
  }
  const template=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
  for(const path of new Set([...template.matchAll(/(?:href|src)="(\/[^"?]+\.(?:css|js))"/g)].map(match=>match[1]))){
   const response=await fetch(origin+path);assert.equal(response.status,200,path);
   assert.equal(response.headers.get('content-type'),(path.endsWith('.css')?'text/css':'text/javascript')+'; charset=utf-8',path);
   assert.equal(await response.text(),readFileSync(new URL('../public'+path,import.meta.url),'utf8'),path+' must serve its real asset, not an app-shell fallback');
  }
  const manifest=await (await fetch(origin+'/manifest.webmanifest')).json();assert.equal(manifest.display,'standalone');assert.equal(manifest.scope,'/');
  const info=await (await fetch(origin+'/api/app-info')).json();assert.equal(info.version,JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8')).version);assert.equal(info.playReady,false);assert.equal(info.offline,'connection-help-only');assert.equal(info.connections.email,false);
  assert.equal((await fetch(origin+'/.well-known/assetlinks.json')).status,404,'A local SPA fallback must not masquerade as asset links');
  const privacy=await (await fetch(origin+'/privacy')).text();assert.match(privacy,/data-public-policy/);assert.match(privacy,/owner-approved/);assert.match(privacy,/Training programme/);
  const deletion=await (await fetch(origin+'/delete-account')).text();assert.match(deletion,/href="\/#\/portal\/profile"/);assert.match(deletion,/not immediately delete/);
 }finally{await new Promise<void>(r=>app.server.close(()=>r()));app.db.close();rmSync(dir,{recursive:true,force:true});}
});

test('Service worker caches only generic help; private reads and every write bypass it',async()=>{
 const handlers:any={},cached:any[]=[],deleted:any[]=[],offline={html:'offline'},origin='https://coaching.formfire-build-fixture.com';
 const c=createContext({URL,Response,self:{location:{origin},addEventListener:(name:string,fn:any)=>handlers[name]=fn,skipWaiting:async()=>{},clients:{claim:async()=>{}}},caches:{open:async()=>({addAll:async(paths:string[])=>cached.push(...paths)}),keys:async()=>['ff-connection-help-v0','other-app'],delete:async(name:string)=>deleted.push(name),match:async(path:string)=>path==='/offline.html'?offline:null},fetch:async()=>{throw Error('offline');}});
 runInContext(readFileSync('public/sw.js','utf8'),c);let pending:Promise<any>;
 handlers.install({waitUntil:(p:Promise<any>)=>pending=p});await pending!;assert.deepEqual(cached,['/offline.html','/offline.css']);
 handlers.activate({waitUntil:(p:Promise<any>)=>pending=p});await pending!;assert.deepEqual(deleted,['ff-connection-help-v0']);
 for(const request of [{method:'GET',url:origin+'/api/dashboard',mode:'cors'},{method:'POST',url:origin+'/api/training',mode:'cors'},{method:'GET',url:'https://other.example/page',mode:'navigate'},{method:'GET',url:origin+'/app.js',mode:'cors'}]){
  let intercepted=false;handlers.fetch({request,respondWith:()=>intercepted=true});assert.equal(intercepted,false,request.url);
 }
 handlers.fetch({request:{method:'GET',url:origin+'/',mode:'navigate'},respondWith:(p:Promise<any>)=>pending=p});assert.equal(await pending!,offline);
 assert.deepEqual(cached,['/offline.html','/offline.css']);
});

function installUI(navigator:any={},standalone=false){
 const c=createContext({navigator,window:{matchMedia:()=>({matches:standalone}),addEventListener(){}},document:{addEventListener(){},querySelectorAll:()=>[]},location:{search:''},URLSearchParams});
 runInContext(readFileSync(new URL('../public/app-install.js',import.meta.url),'utf8'),c);return c;
}
test('iPhone and touch iPad guidance uses Safari’s supported manual install flow',()=>{
 for(const nav of [{userAgent:'iPhone'},{userAgent:'iPad'},{userAgent:'Macintosh',platform:'MacIntel',maxTouchPoints:5}]){const c=installUI(nav);assert.equal(runInContext('appleMobileDevice()',c),true);const html=runInContext('installationInstructions()',c);assert.match(html,/<details class="install-instructions" open><summary>iPhone/);assert.match(html,/Add to Home Screen/);assert.match(html,/Open as Web App/);assert.match(html,/Edit Actions/);assert.match(html,/may need to sign in/);}
});
test('Installed Apple and standalone apps hide installation instructions; desktop keeps alternatives',()=>{
 for(const c of [installUI({standalone:true}),installUI({},true)]){assert.equal(runInContext('appInstalled()',c),true);assert.doesNotMatch(runInContext('installationInstructions()',c),/Add to Home Screen/);}
 const c=installUI({userAgent:'Desktop',platform:'MacIntel',maxTouchPoints:0});assert.equal(runInContext('appleMobileDevice()',c),false);assert.match(runInContext('installationInstructions()',c),/File → Add to Dock/);
});
