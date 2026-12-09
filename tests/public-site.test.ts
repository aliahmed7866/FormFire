import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openDb} from '../src/db.ts';
import {publicDocument} from '../src/public-site.ts';

test('Search documents use published copy, escape HTML and respect both modes and contact visibility',()=>{
 const dir=mkdtempSync(join(tmpdir(),'ff-search-')),db=openDb(dir),template=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
 const page=(path:string)=>publicDocument(db,path,'https://example.test',template);
 try{
  db.prepare('UPDATE site_content SET draft=?,published=? WHERE id=1').run(JSON.stringify({hero_first:'PRIVATE DRAFT'}),JSON.stringify({hero_first:'Published <hello>',hero_description:'A "$&" <script>alert(1)</script> welcome.'}));
  const home=page('/');assert.equal(home.status,200);assert.match(home.body,/<h1>Published &lt;hello&gt;/);assert.doesNotMatch(home.body,/PRIVATE DRAFT|<script>alert\(1\)<\/script>|Making a little space/);assert.match(home.body,/rel="canonical" href="https:\/\/example.test\/"/);assert.match(home.body,/A &quot;\$&amp;&quot;/,'Replacement tokens must stay literal');
  const schema=JSON.parse(home.body.match(/<script type="application\/ld\+json">(.*?)<\/script>/)![1]);assert.equal(schema['@type'],'WebPage');assert.equal(schema.url,'https://example.test/');
  assert.match(page('/sitemap.xml').body,/<loc>https:\/\/example.test\/work<\/loc>/);
  for(const service of db.prepare("SELECT id FROM services WHERE kind<>'chef' AND published=1 AND archived=0").all()){
   assert.ok(page('/work').body.includes('/#/enquire?service='+encodeURIComponent(String(service.id))));
  }
  assert.match(page('/about').body,/<a href="\/about" aria-current="page">/);
  db.prepare("UPDATE contact_settings SET whatsapp_number='+447700900123',whatsapp_visibility='clients',response_note='PRIVATE RESPONSE' WHERE id=1").run();
  assert.doesNotMatch(page('/contact').body,/447700900123|PRIVATE RESPONSE/);
  db.prepare("UPDATE contact_settings SET whatsapp_visibility='public' WHERE id=1").run();assert.match(page('/contact').body,/https:\/\/wa.me\/447700900123/);
  db.prepare("UPDATE site_modes SET active='portfolio',portfolio=? WHERE id=1").run(JSON.stringify({gallery:false,dining:false,registration:false}));
  const folio=page('/');assert.match(folio.body,/Alex’s portfolio/);assert.match(folio.body,/art-business.svg/);assert.doesNotMatch(folio.body,/Published &lt;hello&gt;|PRIVATE DRAFT/);
  for(const path of ['/work','/faq','/creations']){assert.equal(page(path).status,404);assert.match(page(path).body,/content="noindex,follow"/);assert.ok(!page('/sitemap.xml').body.includes(`<loc>https://example.test${path}</loc>`));}
  assert.match(folio.body,/<a hidden href="\/#\/chef"/);assert.match(folio.body,/<a hidden href="\/work"/);assert.match(folio.body,/<a href="\/about"/);
  assert.match(page('/robots.txt').body,/Sitemap: https:\/\/example.test\/sitemap.xml/);
 }finally{db.close();rmSync(dir,{recursive:true,force:true});}
});
