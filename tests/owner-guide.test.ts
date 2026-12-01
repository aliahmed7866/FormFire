import assert from 'node:assert/strict';
import test from 'node:test';
import {ownerGuide} from '../src/owner-guide.ts';

const ownerPages=new Set(['','setup','requests','clients','checkins','plans','training','nutrition','rhythm','progress','fitness','services','money','creations','website','site-mode','contact','operations','security','audit','adapt','catering']);
const publicPages=new Set(['/','/app','/work','/chef','/creations','/faq','/privacy','/terms','/contact','/recover','/login']);

for(const cloud of [false,true])test(`owner guide is complete and internally navigable in ${cloud?'cloud':'local'} mode`,()=>{
  const guide=ownerGuide(cloud);
  assert.equal(guide.version,'1');
  assert.ok(guide.title.trim());assert.ok(guide.intro.trim());
  assert.ok(guide.articles.length>=22,'The whole-app guide must cover more than setup alone');
  const categories=new Set(guide.categories.map(c=>c.id)),ids=new Set(guide.articles.map(a=>a.id));
  assert.equal(categories.size,guide.categories.length,'Category IDs must be unique');
  assert.equal(ids.size,guide.articles.length,'Article IDs are permanent link targets and must be unique');
  for(const category of guide.categories){
    assert.match(category.id,/^[a-z][a-z0-9-]*$/);assert.ok(category.label.trim());
    assert.ok(guide.articles.some(a=>a.category===category.id),`Empty category: ${category.id}`);
  }
  for(const a of guide.articles){
    assert.match(a.id,/^[a-z][a-z0-9-]*$/);assert.ok(categories.has(a.category),a.id);
    assert.ok(a.title.trim()&&a.summary.trim(),a.id);
    assert.ok(a.steps.length>=3,`${a.id} needs actionable steps`);
    assert.ok(a.notes.length>=2,`${a.id} needs limits and common pitfalls`);
    for(const text of [a.title,a.summary,...a.steps,...a.notes]){
      assert.equal(typeof text,'string');assert.ok(text.trim(),a.id);
      assert.doesNotMatch(text,/<\/?(?:script|iframe|img|a|button)\b/i,'Content is plain text, not active HTML');
    }
    assert.ok(a.links.length>=1,`${a.id} needs a useful screen link`);
    for(const link of a.links){
      assert.ok(link.label.trim(),a.id);assert.match(link.path,/^\/(?!\/)/,a.id);
      assert.doesNotMatch(link.path,/[#\\\s]/,a.id);
      const url=new URL(link.path,'https://guide.invalid');
      assert.equal(url.origin,'https://guide.invalid');
      if(url.pathname==='/admin'||url.pathname.startsWith('/admin/')){
        assert.ok(ownerPages.has(url.pathname.slice('/admin'.length).replace(/^\//,'')),`Unrecognised owner screen: ${link.path}`);
      }else assert.ok(publicPages.has(url.pathname),`Must not link owners into a client-only route: ${link.path}`);
      if(url.search){
        const permitted=url.pathname==='/admin/plans'?new Set(['view']):url.pathname==='/admin/operations'?new Set(['section']):url.pathname==='/admin/creations'?new Set(['edit']):url.pathname==='/admin/requests'?new Set(['status']):new Set();
        for(const key of url.searchParams.keys())assert.ok(permitted.has(key),`Unrecognised navigation parameter: ${link.path}`);
      }
    }
    assert.ok(a.related.length>=1,`${a.id} needs a next task`);
    assert.equal(new Set(a.related).size,a.related.length,`${a.id} repeats related tasks`);
    for(const related of a.related){assert.ok(ids.has(related),`${a.id} links missing article ${related}`);assert.notEqual(related,a.id);}
  }
  assert.ok(guide.quickStart.length>=4);
  for(const step of guide.quickStart){assert.ok(step.title.trim()&&step.description.trim());assert.ok(ids.has(step.article));}
});

test('guide distinguishes cloud onboarding and recovery from local test tools',()=>{
  const cloud=ownerGuide(true),local=ownerGuide(false);
  const content=(guide:ReturnType<typeof ownerGuide>,id:string)=>JSON.stringify(guide.articles.find(a=>a.id===id));
  assert.deepEqual(cloud.articles.map(a=>a.id),local.articles.map(a=>a.id),'Mode changes must not break bookmarks');
  assert.deepEqual(cloud.categories,local.categories);
  assert.match(content(cloud,'business-policies'),/New cloud client registration now opens/);
  assert.match(content(cloud,'business-policies'),/existing accounts could already sign in/i);
  assert.match(content(local,'business-policies'),/Local test registration is not blocked/);
  assert.match(content(cloud,'account-recovery'),/no email reset link/);
  assert.match(content(local,'account-recovery'),/private local outbox/);
  assert.match(content(local,'account-recovery'),/does not request an authenticator code or remove the stored authenticator secret/);
  assert.match(content(local,'account-recovery'),/unavailable on the cloud website/);
  assert.doesNotMatch(content(cloud,'account-recovery'),/operator can use the private local outbox/);
  assert.match(content(local,'connections'),/not a client-facing public server/);
  assert.match(content(local,'privacy'),/live local SQLite database is not encrypted/);
  assert.match(content(cloud,'privacy'),/not a promise of end-to-end encryption or perfect security/);
});

test('guide explains connected workflows without implying missing integrations',()=>{
  const guide=ownerGuide(true),content=(id:string)=>JSON.stringify(guide.articles.find(a=>a.id===id));
  for(const id of ['activate-coaching','publish-plans','recipe-library','manual-payments','chef-proposals','portfolio','workspace-backups','deletion-requests'])assert.ok(guide.articles.some(a=>a.id===id));
  assert.match(content('activate-coaching'),/approval alone|approved coaching request/i);
  assert.match(content('publish-plans'),/Publish new client version/);
  assert.match(content('recipe-library'),/Saving a recipe makes it available to its selected catalogue audience/);
  assert.match(content('recipe-library'),/no separate Publish recipe button/);
  assert.match(content('recipe-swaps'),/Opening that draft alone saves nothing/);
  assert.match(content('recipe-swaps'),/supported unchanged catalogue recipes/);
  assert.match(content('recipe-swaps'),/up to 100 servings/);
  assert.match(content('food-diary'),/does not edit the client’s logged meals/);
  assert.match(content('manual-payments'),/does not process or verify a payment/);
  assert.match(content('manual-payments'),/Online checkout.*not connected/);
  assert.match(content('chef-proposals'),/no automatic deposit schedule/);
  assert.match(content('chef-proposals'),/exact amount and currency/);
  assert.match(content('chef-proposals'),/after refunds/);
  assert.match(content('contact-options'),/not synchronised, backed up, exported or deleted/);
  assert.match(content('portfolio'),/Save draft leaves an existing public version unchanged/);
  assert.match(content('connections'),/offline record saving are not connected/);
  assert.match(content('training-programmes'),/timer pauses when the page is hidden/);
});

test('guide makes recovery and deletion boundaries explicit',()=>{
  const guide=ownerGuide(true),content=(id:string)=>JSON.stringify(guide.articles.find(a=>a.id===id));
  assert.match(content('account-security'),/Generate eight recovery codes/);
  assert.match(content('account-security'),/invalidate all previous codes/);
  assert.match(content('account-security'),/do not replace a lost authenticator/);
  assert.match(content('workspace-backups'),/manual download, not scheduled off-site backup/);
  assert.match(content('workspace-backups'),/Anyone with the archive files and recovery key can read the backup/);
  assert.match(content('workspace-backups'),/server does not store the recovery key/i);
  assert.match(content('restore-backup'),/no web upload that overwrites the live workspace/);
  assert.match(content('restore-backup'),/exclude sign-in sessions.*account recovery codes/);
  assert.match(content('restore-backup'),/does not switch the website/);
  assert.match(content('deletion-requests'),/invoices or payment records are blocked/);
  assert.match(content('deletion-requests'),/cannot be undone in the app/);
  assert.match(content('deletion-requests'),/cannot erase previously downloaded files/);
  assert.match(content('deletion-requests'),/records changed since preview/);
});

test('guide output contains no account state and callers cannot mutate later responses',()=>{
  const first=ownerGuide(true),expected=ownerGuide(true);
  assert.deepEqual(JSON.parse(JSON.stringify(first)),first,'The guide must be safe to send as JSON');
  first.articles[0].steps.push('Changed by a caller');first.articles[0].links[0].path='/changed';
  first.categories[0].label='Changed';first.quickStart[0].article='missing';
  assert.deepEqual(ownerGuide(true),expected);
  assert.doesNotMatch(JSON.stringify(expected),/admin-test@|fictional-password|SESSION_SECRET|FF_GOOGLE_CLIENT_SECRET|[a-f0-9]{64}/i);
});
