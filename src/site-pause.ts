import type { DatabaseSync } from 'node:sqlite';
import { PublishingError } from './publishing.ts';
import { id, transaction } from './transactions.ts';
export type SitePause = {mode:'open'|'maintenance'|'break';message:string;return_on:string;version:number};
export function pauseSettings(db:DatabaseSync):SitePause {
 const row=db.prepare('SELECT mode,message,return_on,version FROM site_pause WHERE id=1').get() as any;
 return {...row,version:Number(row.version)};
}
export function savePause(db:DatabaseSync,input:any,actor:string) {
 if(!['open','maintenance','break'].includes(input.mode)||!Number.isSafeInteger(input.version))throw new PublishingError('Choose whether your public website is open, being maintained or taking a break.');
 if(typeof input.message!=='string'||input.message.trim().length>600)throw new PublishingError('Keep your visitor message within 600 characters.');
 if(typeof input.return_on!=='string'||(input.return_on!==''&&(!/^\d{4}-\d{2}-\d{2}$/.test(input.return_on)||!Number.isFinite(Date.parse(input.return_on))||new Date(input.return_on).toISOString().slice(0,10)!==input.return_on)))throw new PublishingError('Choose a valid planned return date or leave it blank.');
 return transaction(db,()=>{
  const result=db.prepare('UPDATE site_pause SET mode=?,message=?,return_on=?,version=version+1,updated_at=CURRENT_TIMESTAMP WHERE id=1 AND version=?').run(input.mode,input.message.trim(),input.return_on,input.version);
  if(!result.changes)throw new PublishingError('Availability changed in another tab. Refresh this page to review the saved setting before trying again.',409);
  db.prepare('INSERT INTO audit(id,actor_id,action,entity_id) VALUES(?,?,?,?)').run(id(),actor,'website.availability',input.mode);
  return pauseSettings(db);
 });
}
const escape=(v:unknown)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export function pausedBody(pause:SitePause) {
 const heading=pause.mode==='maintenance'?'A little time to freshen things up.':'Taking a little breathing space.';
 const message=pause.message||(pause.mode==='maintenance'?'Sorry, the public website is taking a short pause for a little care and attention. Thank you for your patience.':'Sorry to miss you. Alex is taking a break from the public website. Thank you for stopping by.');
 const date=pause.return_on?new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(pause.return_on+'T12:00:00Z')):'';
 return `<section class="site-pause wrap" aria-labelledby="pause-heading"><div class="pause-copy"><span class="eyebrow">FORM &amp; FIRE by Alex</span><h1 id="pause-heading">${heading}</h1><p class="pause-message">${escape(message)}</p>${date?`<p class="pause-date">Planned return: ${escape(date)}</p>`:''}<div class="pause-client"><h2>Already part of the crew?</h2><p>Your plans, records and client space are still here.</p><a class="button lime" href="/#/login">Existing client sign in <svg class="ui-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 19 19 5M5 5h14v14"/></svg></a></div></div><figure class="pause-art"><img src="/art-rest.svg" width="800" height="600" alt="An illustrated cup, comfortable chair and a quiet moment to recharge"><figcaption>A little form. A little fire. A little time to recharge.</figcaption></figure></section>`;
}
export function pausedDocument(template:string,pause:SitePause) {
 return template.replace('<html lang="en-GB">','<html lang="en-GB" data-site-paused="true">')
 .replace(/<title>.*?<\/title>/,'<title>Taking a little pause · FORM &amp; FIRE</title>')
 .replace(/<meta name="description" content="[^"]*">/,'<meta name="description" content="The public website is taking a pause. Existing clients can still sign in to their space."><meta name="robots" content="noindex,nofollow">')
 // Keep the ordinary shell inert, ready for an existing client sign-in or reopening.
 .replace(/<nav id="main-menu"[^>]*>[\s\S]*?<\/nav>/,original=>'<nav id="main-menu" class="main-menu" aria-label="Main navigation"></nav><template data-paused-shell>'+original+'</template>')
 .replace(/<main id="main"[^>]*>[\s\S]*?<\/main>/,()=>`<main id="main" tabindex="-1">${pausedBody(pause)}</main>`)
 .replace(/<footer class="site-footer">[\s\S]*?<\/footer>/,original=>'<footer class="site-footer"><p>FORM &amp; FIRE by Alex</p><div><a href="/privacy">Privacy</a> <a href="/delete-account">Account deletion</a></div></footer><template data-paused-shell>'+original+'</template>');
}
// A closed public site still needs the normal account/recovery and rights routes.
export const pausePublicApis=new Set(['/api/session','/api/policies','/api/app-info','/api/auth/login','/api/auth/logout','/api/auth/register','/api/auth/recover','/api/auth/recovery-code','/api/auth/reset','/api/auth/verify','/api/auth/resend','/api/auth/google/status','/api/auth/google/start','/api/auth/google/callback']);
export const pausePolicyPaths=new Set(['/privacy','/privacy.html','/delete-account','/delete-account.html']);
export function isSiteDocument(path:string){return path!=='/health'&&!path.startsWith('/api/')&&(!path.split('/').at(-1)!.includes('.')||/\.html$/i.test(path));}
