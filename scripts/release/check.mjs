import {readFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {validateAndroidConfig,reviewLabels} from './config.mjs';
import {appInformation} from '../../src/release.ts';
export function releaseChecks(config,info=appInformation()){
 return [
  ...validateAndroidConfig(config).map(message=>({ok:false,message})),
  {ok:info.channel!=='local-test'&&info.connections.publicHosting===true,message:'Public production service is implemented and deployed; Termux loopback is testing only'},
  {ok:info.connections.email===true,message:'Email delivery and email recovery are connected and verified; saved recovery codes work separately'},
  ...Object.entries(reviewLabels).map(([key,message])=>({ok:config.review?.[key]===true,message}))
 ];
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const file=resolve(process.argv[2]||'android/release.local.json');
 const config=JSON.parse(readFileSync(existsSync(file)?file:resolve('android/release.example.json'),'utf8'));
 const checks=releaseChecks(config),blocked=checks.filter(x=>!x.ok);
 console.log('FORM & FIRE · Google Play release preparation');
 for(const c of checks)console.log(`${c.ok?'REVIEWED':'BLOCKED'} · ${c.message}`);
 console.log(blocked.length?`\nNot ready to submit: ${blocked.length} outstanding requirements. See docs/PLAY_STORE_RELEASE.md.`:'\nEngineering checklist completed. Build/device verification and Google review remain separate; this is not certification.');
 process.exitCode=blocked.length?1:0;
}
