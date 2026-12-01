import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {validateAndroidConfig} from './config.mjs';
export function androidFiles(config,version){
 const issues=validateAndroidConfig(config);if(issues.length)throw Error(issues.join('\n'));
 const origin=config.publicOrigin,host=new URL(origin).hostname;
 const xml=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','\\&quot;').replaceAll("'",'\\\'');
 const statements=JSON.stringify([{relation:['delegate_permission/common.handle_all_urls'],target:{namespace:'web',site:origin}}]);
 return {
  'config.json':JSON.stringify({...config,versionName:version,host,startUrl:origin+'/#/portal'},null,2)+'\n',
  'assetlinks.json':JSON.stringify([{relation:['delegate_permission/common.handle_all_urls'],target:{namespace:'android_app',package_name:config.packageId,sha256_cert_fingerprints:[...new Set(config.signingCertificateSha256.map(s=>s.toUpperCase()))]}}],null,2)+'\n',
  'strings.xml':`<?xml version="1.0" encoding="utf-8"?>\n<resources><string name="app_name">FORM &amp; FIRE</string><string name="asset_statements" translatable="false">${xml(statements)}</string></resources>\n`
 };
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{
  const path=resolve(process.argv[2]||'android/release.local.json');
  const config=JSON.parse(readFileSync(path,'utf8')),version=JSON.parse(readFileSync('package.json','utf8')).version;
  const output=resolve('android/generated');mkdirSync(output,{recursive:true});
  for(const [name,content]of Object.entries(androidFiles(config,version)))writeFileSync(resolve(output,name),content,{mode:0o600});
  copyFileSync('public/icons/maskable-512.png',resolve(output,'launcher.png'));
  console.log('Android inputs prepared in android/generated. Publish assetlinks.json on the owned HTTPS origin; see docs/PLAY_STORE_RELEASE.md. No bundle was built or signed.');
 }catch(e){console.error('Android preparation stopped: '+e.message);process.exitCode=1;}
}
