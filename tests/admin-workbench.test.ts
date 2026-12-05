import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createContext,runInContext} from 'node:vm';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openDb} from '../src/db.ts';
import {workbenchSummary,feedbackRevision,notesRevision} from '../src/admin-workbench.ts';

function ui(hash='#/admin'){
 const c=createContext({document:{addEventListener(){},querySelector(){return null;}},window:{addEventListener(){}},location:{hash},URLSearchParams,crypto:{randomUUID:()=> 'test-key'}});
 for(const file of ['coach-workspace.js','owner-workbench.js','app.js'])runInContext(readFileSync(new URL('../public/'+file,import.meta.url),'utf8').replace(/\nrender\(\);\s*$/,'\n'),c);
 return c;
}
test('Workbench joins saved tasks, separates waiting clients, excludes settled invoices and escapes content',()=>{
 const c=ui();c.d={services:[],requests:[{id:'wait',status:'awaiting_client_response',client_name:'Waiting client'}],checkins:[{id:'c1',week:'2026-11-30',client_name:'<script>alert(1)</script>',feedback:''}],invoices:[{id:'unpaid',client_name:'Sam',description:'Coaching',outstanding_minor:2000,currency:'GBP'},{id:'paid',outstanding_minor:0,currency:'GBP'}],workbench:{guest_count:1,guests:[{id:'g1',name:'Guest',guests:6}],website_draft:true,creation_count:1,creations:[{id:'photo',title:'<img src=x onerror=evil()>',updated_at:'2026-12-01'}]}};
 const q=runInContext('ownerQueue(d)',c);assert.equal(q.items.length,5);assert.equal(q.waiting.length,1);assert.equal(q.items[0].kind,'checkin');assert.ok(q.items.some(i=>i.href==='/admin/money?invoice=unpaid'));assert.ok(!q.items.some(i=>i.key==='invoice:paid'));
 const html=runInContext('ownerWorkbench(d)',c);assert.ok(html.includes('&lt;script&gt;'));assert.ok(!html.includes('<img src=x'));assert.ok(html.includes('data-owner-search'));assert.ok(html.includes('Waiting for a client response (1)'));
});
test('Money keeps currencies separate and missing invoice links do not select another client',()=>{
 const c=ui('#/admin/money?invoice=missing');c.d={requests:[],invoices:[{id:'one',client_name:'Sam',description:'Training',currency:'GBP',amount_minor:10000,paid_minor:3000,refunded_minor:500,outstanding_minor:7000,payments:[]},{id:'two',client_name:'Jamie',description:'Meal plan',currency:'USD',amount_minor:9000,paid_minor:9000,refunded_minor:0,outstanding_minor:0,payments:[]}]};
 const balances=runInContext('ownerBalances(d.invoices)',c);assert.equal(balances.length,2);assert.equal(balances[0].outstanding,7000);assert.equal(balances[1].outstanding,0);
 const html=runInContext('ownerMoneyPage(d)',c);assert.match(html,/no other invoice has been selected/);assert.match(html,/<option value="" selected/);assert.ok(!html.includes('value="70.00"'));
 c.location.hash='#/admin/money?invoice=one';assert.match(runInContext('ownerMoneyPage(d)',c),/<option value="one" selected/);
});
test('Revisions include relevant saved content and record identity',()=>{
 assert.notEqual(notesRevision({id:'a',admin_notes:'one'}),notesRevision({id:'a',admin_notes:'two'}));assert.notEqual(notesRevision({id:'a'}),notesRevision({id:'b'}));
 const checkin={id:'a',week:'2026-11-30',progress:'A good week',energy:3,notes:'',measurements:'',feedback:''};
 for(const key of ['progress','notes','measurements','feedback','week'])assert.notEqual(feedbackRevision(checkin),feedbackRevision({...checkin,[key]:'changed'}));
 const reflection={version:1,goal:{id:'strength',label:'Get stronger'},answers:[{id:'support',question:'What would help?',choice_id:'talk',label:'I would like to talk'}]};
 assert.notEqual(feedbackRevision(checkin),feedbackRevision({...checkin,reflection}));
 assert.equal(feedbackRevision({...checkin,reflection}),feedbackRevision({...checkin,reflection:JSON.stringify(reflection)}));
});
test('Summary reads real saved drafts, ignores archived creations and bounds home queue metadata',()=>{
 const dir=mkdtempSync(join(tmpdir(),'ff-workbench-')),db=openDb(dir);
 try{
  db.prepare('UPDATE site_content SET draft=?,published=? WHERE id=1').run('{"hero_first":"Draft"}','{}');
  for(let i=0;i<11;i++)db.prepare('INSERT INTO portfolio_entries(id,draft,archived) VALUES(?,?,?)').run('entry-'+i,JSON.stringify({title:'Creation '+i}),i===10?1:0);
  db.prepare('INSERT INTO guest_dining(id,name,email,occasion,guests) VALUES(?,?,?,?,?)').run('guest','Guest','private@example.test','Personal message',4);
  const summary=workbenchSummary(db);assert.equal(summary.creation_count,10);assert.equal(summary.creations.length,8);assert.equal(summary.website_draft,true);assert.equal(summary.guest_count,1);assert.equal(summary.guests[0].name,'Guest');assert.ok(!JSON.stringify(summary).includes('private@example.test'));assert.ok(!JSON.stringify(summary).includes('Personal message'));
 }finally{db.close();rmSync(dir,{recursive:true,force:true});}
});

test('Task timestamps accept both API ISO and SQLite timestamps',()=>{const c=ui();assert.equal(runInContext("ownerSavedTime('2026-12-03T09:00:00.123Z')",c),'03/12/2026, 09:00:00 UTC');assert.equal(runInContext("ownerSavedTime('2026-12-03 09:00:00')",c),'03/12/2026, 09:00:00 UTC');});
