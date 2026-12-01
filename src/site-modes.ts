import type { DatabaseSync } from 'node:sqlite';
import { PublishingError } from './publishing.ts';
import { id, transaction } from './transactions.ts';

type Mode = 'portfolio' | 'business';
type Options = {gallery:boolean, dining:boolean, registration:boolean};
type Settings = {active:Mode, business:Options, portfolio:Options, version:number};

export function modeSettings(db:DatabaseSync):Settings {
 const row=db.prepare('SELECT * FROM site_modes WHERE id=1').get()!;
 return {active:row.active as Mode, business:JSON.parse(String(row.business)),
  portfolio:JSON.parse(String(row.portfolio)), version:Number(row.version)};
}

export function liveMode(db:DatabaseSync) {
 const settings=modeSettings(db);
 return {mode:settings.active, ...settings[settings.active]};
}

export function saveMode(db:DatabaseSync, input:any, actor:string) {
 const {active, options, version}=input;
 if (!['portfolio','business'].includes(active) || !Number.isSafeInteger(version)
     || !options || ['gallery','dining','registration'].some(key=>typeof options[key]!=='boolean')) {
  throw new PublishingError('Choose a website mode and its public options.');
 }
 const {gallery,dining,registration}=options;
 return transaction(db,()=>{
  const column=active==='portfolio'?'portfolio':'business';
  const result=db.prepare('UPDATE site_modes SET active=?, '+column+'=?, version=version+1 WHERE id=1 AND version=?')
   .run(active,JSON.stringify({gallery,dining,registration}),version);
  if (!result.changes) throw new PublishingError('Another tab changed these settings. Reload to see the current mode.',409);
  db.prepare('INSERT INTO audit(id,actor_id,action,entity_id) VALUES(?,?,?,?)').run(id(),actor,'website.mode',active);
  return modeSettings(db);
 });
}
