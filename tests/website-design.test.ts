import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openDb} from '../src/db.ts';
import {siteContent,saveSite} from '../src/publishing.ts';
import {publicDocument} from '../src/public-site.ts';
import {designInput,designDefaults} from '../src/website-design.ts';

test('Appearance accepts only built-in art, palettes and unique mode-appropriate sections',()=>{
 const valid={...designDefaults,palette:'paprika',hero_art:'business',business_sections:['steps','about']};
 assert.deepEqual(designInput(valid,{}),valid);
 for(const bad of [{palette:'url(https://evil.test)'},{shape:'<script>'},{hero_art:'https://evil.test/photo.svg'},{about_art:'__proto__'},{business_sections:['about','about']},{portfolio_sections:['services']},{portfolio_sections:'subjects'},{business_sections:Array(20).fill('about')}])assert.throws(()=>designInput({...valid,...bad},{}));
 assert.deepEqual(designInput(undefined,valid),valid);
});
test('Website design drafts, publication, old editors and server rendering stay consistent',()=>{
 const dir=mkdtempSync(join(tmpdir(),'ff-design-')),db=openDb(dir),template=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
 const state=()=>siteContent(db,true) as any;
 const page=(path='/')=>publicDocument(db,path,'https://example.test',template).body;
 try{
  db.prepare("INSERT INTO users(id,email,name,password,role) VALUES('owner','owner@example.test','Alex','fixture','admin')").run();
  const initial=state(),doc={...initial.draft,nav_about:'My story <hello>',footer_tagline:'A footer <hello>',presentation:{...designDefaults,palette:'paprika',hero_art:'spices',about_art:'strength',shape:'rounded',business_sections:['steps','about'],portfolio_sections:['gallery']}};
  saveSite(db,{version:initial.version,document:doc,action:'save'},'owner');
  assert.equal((siteContent(db) as any).presentation.palette,'herb');assert.doesNotMatch(page(),/data-site-palette="paprika"/);
  const older={...state().draft};delete older.presentation;
  assert.throws(()=>saveSite(db,{version:state().version,document:older,action:'publish'},'owner'),/review all sections/);
  saveSite(db,{version:state().version,document:older,action:'save'},'owner');assert.equal(state().draft.presentation.palette,'paprika');
  saveSite(db,{version:state().version,document:state().draft,action:'publish'},'owner');
  const html=page();assert.match(html,/data-site-palette="paprika"/);assert.match(html,/src="\/art-spices.svg"/);assert.match(html,/data-art-shape="rounded"/);
  assert.ok(html.indexOf('data-public-section="steps"')<html.indexOf('data-public-section="about"'));assert.doesNotMatch(html,/data-public-section="services"|data-public-section="everyday"/);
  assert.match(html,/My story &lt;hello&gt;/);assert.match(html,/A footer &lt;hello&gt;<\/small><\/footer>/);assert.match(html,/>Privacy<\/a>/,'Footer links survive custom copy');assert.match(html,/BY ALEX/,'Brand survives footer copy');
  assert.match(page('/about'),/src="\/art-strength.svg"/);assert.match(page('/work'),/service-grid/,'Homepage hiding does not disable a page');
  db.prepare("UPDATE site_modes SET active='portfolio',portfolio=? WHERE id=1").run(JSON.stringify({gallery:false,dining:false,registration:false}));
  assert.doesNotMatch(page(),/data-public-section="subjects"|data-public-section="gallery"|data-public-section="dining"/);
  assert.equal(publicDocument(db,'/creations','https://example.test',template).status,404);
  assert.equal(state().draft.presentation.palette,'paprika');
 }finally{db.close();rmSync(dir,{recursive:true,force:true});}
});

test('Cooking introduction and chef art match server rendering, keep custom copy and escape owner text',()=>{
 const dir=mkdtempSync(join(tmpdir(),'ff-signature-')),db=openDb(dir),template=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
 try{
  db.prepare("UPDATE site_modes SET active='portfolio' WHERE id=1").run();
  const html=publicDocument(db,'/','https://example.test',template).body;
  assert.match(html,/What’s cooking\?/);assert.match(html,/class="cooking-intro"/);assert.match(html,/art-chef-mascot.webp/);assert.match(html,/signature-ui.css/);
  const copy={...(siteContent(db) as any),subjects_heading:'A fresh <idea>',subjects_intro:'Notes & <plans>'};
  const fragment=(globalThis as any).FormFireSite.subjectsHeader(copy);assert.match(fragment,/A fresh &lt;idea&gt;/);assert.match(fragment,/Notes &amp; &lt;plans&gt;/);assert.doesNotMatch(fragment,/<idea>|<plans>/);
  const design=designInput({...designDefaults,hero_art:'chef'},{});assert.equal(design.hero_art,'chef');
  const art=(globalThis as any).FormFireSite.art({...copy,presentation:design});assert.match(art,/data-art-kind="chef"/);assert.match(art,/height="1200"/);
 }finally{db.close();rmSync(dir,{recursive:true,force:true});}
});
test('Signature copy migration updates only the original default and invalidates stale editor versions',()=>{
 const dir=mkdtempSync(join(tmpdir(),'ff-signature-migration-')),db=openDb(dir),sql=readFileSync(new URL('../migrations/022_signature_copy.sql',import.meta.url),'utf8');
 try{
  const draft={subjects_heading:'My custom studio',food_intro:'A draft to keep'},published={subjects_heading:'What I’m working on',folio_welcome:'My welcome'};
  db.prepare('UPDATE site_content SET draft=?,published=?,version=8 WHERE id=1').run(JSON.stringify(draft),JSON.stringify(published));
  db.prepare("INSERT INTO content_versions(id,entity_id,version,document) VALUES('saved','website',8,?)").run(JSON.stringify(published));
  db.exec(sql);let row=db.prepare('SELECT * FROM site_content WHERE id=1').get() as any;
  assert.deepEqual(JSON.parse(row.draft),draft);assert.deepEqual(JSON.parse(row.published),{...published,subjects_heading:'What’s cooking?'});assert.equal(row.version,9);
  assert.equal((db.prepare("SELECT document FROM content_versions WHERE id='saved'").get() as any).document,JSON.stringify(published));
  db.exec(sql);row=db.prepare('SELECT * FROM site_content WHERE id=1').get() as any;assert.equal(row.version,9,'Applying again does not modify custom or migrated text');
 }finally{db.close();rmSync(dir,{recursive:true,force:true});}
});
