import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {digest,totpSecret,totp} from '../src/auth.ts';
const directory=await mkdtemp(join(tmpdir(),'form-fire-cloud-'));
const canonical='https://form-fire.example',legacy='https://legacy.example',www='https://www.form-fire.example',key=randomBytes(32).toString('hex'),secret=totpSecret(),pw='Fictional-cloud-test-password-2026';
let origin=legacy;
const releaseScript=await readFile('cloudflare/dist/worker.mjs','utf8');
const options={name:'form-fire',modules:true,script:process.env.FF_CLOUD_UPGRADE_FROM?await readFile(process.env.FF_CLOUD_UPGRADE_FROM,'utf8'):releaseScript,compatibilityDate:'2026-11-16',compatibilityFlags:['nodejs_compat'],bindings:{APP_ORIGIN:origin,REDIRECT_ORIGINS:`${www},${legacy}`,SETUP_TOKEN_HASH:digest(key)},durableObjects:{WORKSPACE:{className:'Workspace',useSQLite:true},PHOTOS:{className:'Photo',useSQLite:true}},durableObjectsPersist:directory};
let mf=new Miniflare({...convertV4MiniflareOptions(options),resourcePersistencePath:directory}),checks=0;
async function callAt(at,path,method='GET',body,client={},override={}){const res=await mf.dispatchFetch(at+path,{method,redirect:'manual',headers:{Origin:at,'Content-Type':'application/json',...(client.cookie?{Cookie:client.cookie}:{}),...(client.csrf?{'X-CSRF-Token':client.csrf}:{}),...override},body:body===undefined?undefined:JSON.stringify(body)});const raw=await res.text();let data;try{data=JSON.parse(raw);}catch{data=raw;}if(res.headers.get('set-cookie'))client.cookie=res.headers.get('set-cookie').split(';')[0];if(data.csrf)client.csrf=data.csrf;return {status:res.status,data,headers:res.headers};}
function call(...args){return callAt(origin,...args);}
function status(result,code){assert.equal(result.status,code,JSON.stringify(result.data));checks++;return result.data;}
try{
 const health=status(await call('/health'),200);assert.equal(health.mode,'cloud');
 const publicHome=status(await call('/'),200);assert.match(publicHome,/<h1>Build strength/);assert.doesNotMatch(publicHome,/Making a little space/);
 assert.match(status(await call('/about'),200),/data-public-render="true"/);
 assert.match(status(await call('/sitemap.xml'),200),/<loc>https:\/\/legacy.example\/about<\/loc>/);
 assert.match(status(await call('/robots.txt'),200),/Sitemap:/);
 assert.equal(status(await call('/about','HEAD'),200),'');
 for(const asset of ['/art-spices.svg','/art-strength.svg','/art-business.svg'])assert.match(status(await call(asset),200),/<svg/);
 status(await call('/api/setup','POST',{key,email:'owner@example.test',password:pw,totpSecret:secret,otp:totp(secret)}, {},{Origin:'https://evil.example'}),403);
 status(await call('/api/setup','POST',{key:'incorrect',email:'owner@example.test',password:pw,totpSecret:secret,otp:totp(secret)}),403);
 status(await call('/api/setup','POST',{key,email:'owner@example.test',password:pw,totpSecret:secret,otp:totp(secret)}),201);
 status(await call('/api/setup','POST',{key,email:'owner2@example.test',password:pw,totpSecret:secret,otp:totp(secret)}),409);
 const admin={};status(await call('/api/auth/login','POST',{email:'owner@example.test',password:pw},admin),401);
 const login=await call('/api/auth/login','POST',{email:'owner@example.test',password:pw,otp:totp(secret)},admin);status(login,200);assert.match(login.headers.get('set-cookie'),/Secure/);assert.match(login.headers.get('set-cookie'),/HttpOnly/);
 const movementLibrary=status(await call('/api/admin/dashboard','GET',undefined,admin),200).exercises;
 assert.equal(movementLibrary.length,60);assert.equal(new Set(movementLibrary.map(e=>e.animation)).size,60);checks+=2;
 for(const animation of ['knee-push-up','seated-cable-row','seated-biceps-curl','seated-knee-extension','standing-hip-extension','side-lying-leg-raise','single-leg-bridge','heel-slide','seated-march','supported-mini-squat','reverse-clamshell','straight-leg-raise','cable-triceps-pressdown','band-pull-apart','supported-single-leg-balance','sideways-step','seated-toe-raise','wall-calf-stretch','kneeling-hip-flexor-stretch','seated-ankle-mobility']){
  const exercise=movementLibrary.find(e=>e.animation===animation);assert.ok(exercise?.guidance?.sources?.length,animation+' has connected guidance');checks++;
 }
 assert.match(status(await call('/exercise-catalog-expanded.js'),200),/expandedExerciseMotions/);
 const functionalAsset=await call('/exercise-catalog-functional.js');
 assert.match(status(functionalAsset,200),/functionalExerciseMotions/);
 assert.match(functionalAsset.headers.get('content-type'),/javascript/);checks++;
 status(await call('/api/admin/meal-presets'),401);
 const presets=status(await call('/api/admin/meal-presets','GET',undefined,admin),200);assert.equal(presets.presets.length,3);assert.equal(presets.presets[0].meals.length,28);
 const mealPreset=presets.presets[0],mealCopyPath='/api/admin/meal-presets/'+mealPreset.id+'/template',mealCopyBody={idempotency_key:'cloud-meal-preset',revision:mealPreset.revision};
 status(await call(mealCopyPath,'POST',mealCopyBody,{cookie:admin.cookie}),403);
 const mealCopy=status(await call(mealCopyPath,'POST',mealCopyBody,admin),201);assert.equal(status(await call(mealCopyPath,'POST',mealCopyBody,admin),201).id,mealCopy.id);
 status(await call(mealCopyPath,'POST',{...mealCopyBody,idempotency_key:'cloud-stale',revision:'stale'},admin),409);
 assert.equal(status(await call('/api/nutrition/guidance','GET',undefined,admin),200).topics.length,6);
 const training=status(await call('/api/admin/training','GET',undefined,admin),200);assert.equal(training.programmes.length,5);
 status(await call('/api/admin/training/strength-builder-6/template','POST',{idempotency_key:'cloud-three-days'},admin),201);
 assert.match(status(await call('/preset-plans.js'),200),/presetPlansPage/);
 const pending=status(await call('/api/policies'),200);assert.equal(pending.published,false);
 assert.equal(status(await call('/api/session'),200).onboarding.open,false);
 status(await call('/api/auth/register','POST',{name:'Closed signup',email:'closed@example.test',password:pw}),409);
 status(await call('/api/admin/operations'),401);
 status(await call('/api/admin/guide'),401);
 const guideResponse=await call('/api/admin/guide','GET',undefined,admin);const ownerGuide=status(guideResponse,200);assert.ok(ownerGuide.articles.length>=22);assert.equal(guideResponse.headers.get('cache-control'),'no-store');checks++;
 const care=status(await call('/api/admin/operations','GET',undefined,admin),200);
 const policy={business_name:'Fictional integration studio',operating_country:'Test jurisdiction',support_email:'support@example.test',privacy_email:'privacy@example.test',privacy_text:'Fictional policy for isolated automated tests only.',retention_text:'Fictional retention details for isolated automated tests only.',terms_text:'Fictional service terms for isolated automated tests only.'};
 status(await call('/api/admin/operations/settings','PUT',{version:care.settings.version,action:'publish',document:policy,approved:true,password:pw,otp:totp(secret)},admin),200);
 assert.equal(status(await call('/api/policies'),200).document.business_name,policy.business_name);
 assert.equal(status(await call('/api/session'),200).onboarding.open,true);
 const modes=status(await call('/api/admin/site-mode','GET',undefined,admin),200);
 status(await call('/api/admin/site-mode','PUT',{version:modes.version,active:'business',options:{...modes.business,registration:false}},admin),200);
 const guestId=crypto.randomUUID(),guestPath='/api/admin/guest-dining/'+guestId;
 status(await call('/api/guest-dining','POST',{id:guestId,name:'Cloud guest',email:'guest@example.test',occasion:'Fictional gathering',guests:4}),201);
 status(await call(guestPath,'PUT',{version:1,status:'contacted'}),401);
 const guestSave=status(await call(guestPath,'PUT',{version:1,status:'contacted'},admin),200);assert.equal(guestSave.entry.version,2);
 status(await call(guestPath,'PUT',{version:1,status:'closed'},admin),409);
 status(await call(guestPath,'DELETE',{version:1},admin),409);
 assert.equal(status(await call('/api/admin/dashboard','GET',undefined,admin),200).workbench.guest_contacted_count,1);
 status(await call('/api/admin/site-mode','PUT',{version:modes.version+1,active:'business',options:modes.business},admin),200);
 const alice={},bob={};for(const [name,client] of [['alice',alice],['bob',bob]]){status(await call('/api/auth/register','POST',{name,email:name+'@example.test',password:pw}),201);status(await call('/api/auth/login','POST',{email:name+'@example.test',password:pw},client),200);}
 // Exercise hostile input in workerd against disposable SQLite storage.
 for(const email of ["' OR 1=1 --", "alice@example.test'--", "' UNION SELECT * FROM users --"]){
  const denied=await call('/api/auth/login','POST',{email,password:pw});status(denied,401);assert.equal(denied.headers.get('set-cookie'),null);checks++;
 }
 for(const site of ['cross-site','same-site'])status(await call('/api/export','GET',undefined,alice,{'Sec-Fetch-Site':site}),403);
 status(await call('/api/profile','PUT',{name:'Rejected'},alice,{'Content-Type':'application/json-bogus'}),415);
 status(await call('/api/profile','PUT',{name:'Rejected'},alice,{'Content-Encoding':'gzip'}),415);
 status(await call('/api/session','OPTIONS'),405);
 status(await call('/api/session?q='+'x'.repeat(8200)),414);
 for(const raw of ['null','[]','{"name":"Rejected","__proto__":{"role":"admin"}}','{"a":'.repeat(40)+'{}'+'}'.repeat(40)]){
  const res=await mf.dispatchFetch(origin+'/api/profile',{method:'PUT',headers:{Origin:origin,'Content-Type':'application/json',Cookie:alice.cookie,'X-CSRF-Token':alice.csrf},body:raw});assert.equal(res.status,400);checks++;
 }
 const unchanged=status(await call('/api/session','GET',undefined,alice),200);assert.equal(unchanged.user.name,'alice');assert.equal(unchanged.user.role,'client');checks+=2;
 status(await call('/api/nutrition/recipes?q='+encodeURIComponent("'; DROP TABLE users; --"),'GET',undefined,alice),200);
 // The shopping UI uses the confirmed revision returned by the deployed SQLite adapter.
 const foodDay='2026-10-05';
 const catalogue=status(await call('/api/nutrition/recipes?limit=20','GET',undefined,alice),200);
 const shoppingRecipe=catalogue.recipes.find(r=>r.nutrition);assert.ok(shoppingRecipe);
 const groceryMeal=status(await call('/api/planner','POST',{recipe_id:shoppingRecipe.id,day:foodDay,slot:'dinner',quantity:1,idempotency_key:'worker-shopping-revision'},alice),201);
 const groceries=status(await call('/api/planner?day='+foodDay,'GET',undefined,alice),200),ingredient=groceries.shopping[0];
 const tick={week:groceries.week,food_id:ingredient.food_id,quantity:ingredient.grams,version:ingredient.version,purchased:true};
 const firstPick=status(await call('/api/planner/shopping','PUT',tick,alice),200);assert.deepEqual(firstPick,{ok:true,version:1,purchased:true});
 status(await call('/api/planner/shopping','PUT',tick,alice),409);
 const undoPick=status(await call('/api/planner/shopping','PUT',{...tick,version:firstPick.version,purchased:false},alice),200);assert.deepEqual(undoPick,{ok:true,version:2,purchased:false});
 status(await call('/api/planner/'+groceryMeal.id,'DELETE',{version:groceryMeal.version},alice),200);
 // Recent activity choices use the client's saved journal and carry no notes into a new entry.
 const journalDay=status(await call('/api/movement','GET',undefined,alice),200).today;
 const activity={day:journalDay,title:'A park walk',minutes:16,intensity:'gentle',notes:'Fixture journal note',idempotency_key:'movement-mobile-retry'};
 const movementRecord=status(await call('/api/movement','POST',activity,alice),201);
 assert.equal(status(await call('/api/movement','POST',activity,alice),201).id,movementRecord.id);
 const personalJournal=status(await call('/api/movement?day='+journalDay,'GET',undefined,alice),200);
 assert.deepEqual(personalJournal.recent,[{title:'A park walk',minutes:16,intensity:'gentle'}]);
 assert.deepEqual(status(await call('/api/movement?day='+journalDay,'GET',undefined,bob),200).recent,[]);
 const coachJournal=status(await call('/api/admin/rhythm/'+unchanged.user.id+'?day='+journalDay,'GET',undefined,admin),200).movement;
 assert.equal(coachJournal.entries[0].id,movementRecord.id);assert.equal('recent' in coachJournal,false);
 status(await call('/api/movement/'+movementRecord.id,'DELETE',{version:1},alice),200);
 assert.deepEqual(status(await call('/api/movement?day='+journalDay,'GET',undefined,alice),200).recent,[]);
 status(await call('/api/requests/'+encodeURIComponent("' OR 1=1 --"),'GET',undefined,bob),404);
 status(await call('/api/admin/dashboard','GET',undefined,alice),403);
 status(await call('/api/admin/guide','GET',undefined,alice),403);
 status(await call('/api/profile','PUT',{name:'CSRF rejected'},{cookie:alice.cookie}),403);
 status(await call('/api/profile','PUT',{name:'Origin rejected'},alice,{Origin:'https://evil.example'}),403);
 const payload={service_id:'both',idempotency_key:'cloud-test-enquiry',details:{goals:'Enjoy training again'}};
 const request=status(await call('/api/requests','POST',payload,alice),201);status(await call('/api/requests/'+request.id,'GET',undefined,bob),404);
 const duplicate=status(await call('/api/requests','POST',payload,alice),200);assert.equal(duplicate.id,request.id);
 const changedRetry=status(await call('/api/requests','POST',{...payload,details:{goals:'Edited after an interrupted send'}},alice),409);assert.equal(changedRetry.code,'request_already_submitted');assert.equal(changedRetry.request_id,request.id);
 assert.equal(status(await call('/api/requests/'+request.id,'GET',undefined,alice),200).details.goals,payload.details.goals);
 status(await call('/api/requests/'+request.id,'GET',undefined,admin),200);
 const workbench=status(await call('/api/admin/dashboard','GET',undefined,admin),200);assert.ok(workbench.workbench.generated_at);const ownerClient=workbench.clients.find(c=>c.name==='alice');assert.match(ownerClient.notes_revision,/^[a-f0-9]{64}$/);
 status(await call('/api/admin/clients/'+ownerClient.id,'PUT',{admin_notes:'Cloud private note',notes_revision:ownerClient.notes_revision},alice),403);
 status(await call('/api/admin/clients/'+ownerClient.id,'PUT',{admin_notes:'Cloud private note',notes_revision:ownerClient.notes_revision},admin),200);
 status(await call('/api/admin/clients/'+ownerClient.id,'PUT',{admin_notes:'Stale overwrite',notes_revision:ownerClient.notes_revision},admin),409);
 assert.ok(!JSON.stringify(status(await call('/api/dashboard','GET',undefined,alice),200)).includes('Cloud private note'));
 if(process.env.FF_CLOUD_UPGRADE_FROM){
  // Upgrade an existing Durable Object database, including live sessions and saved client records.
  await mf.dispose();options.script=releaseScript;
  mf=new Miniflare({...convertV4MiniflareOptions(options),resourcePersistencePath:directory});
  const upgraded=status(await call('/api/admin/dashboard','GET',undefined,admin),200);
  assert.equal(upgraded.clients.find(c=>c.id===ownerClient.id).admin_notes,'Cloud private note');
  assert.equal(upgraded.requests.find(r=>r.id===request.id).details.goals,payload.details.goals);
  assert.deepEqual(upgraded.followups,[]);checks+=3;
 }
 assert.match(status(await call('/client-followups.js'),200),/function coachFollowupPanel/);
 const followupPath='/api/admin/clients/'+ownerClient.id+'/followups',followupBody={title:'Cloud private next step',due_on:'2026-12-12',idempotency_key:'cloud-followup'};
 status(await call(followupPath,'POST',followupBody,alice),403);
 status(await call(followupPath,'POST',followupBody,{cookie:admin.cookie}),403);
 const followup=status(await call(followupPath,'POST',followupBody,admin),201).entry;
 assert.equal(status(await call(followupPath,'POST',followupBody,admin),201).entry.id,followup.id);checks++;
 status(await call('/api/admin/followups/'+followup.id,'PUT',{version:1,action:'edit',title:'Updated cloud private step',due_on:'2026-12-13'},admin),200);
 status(await call('/api/admin/followups/'+followup.id,'PUT',{version:1,action:'done'},admin),409);
 status(await call('/api/admin/followups/'+followup.id,'PUT',{version:2,action:'done'},admin),200);
 assert.equal(status(await call('/api/admin/followups/'+followup.id,'PUT',{version:2,action:'done'},admin),200).duplicate,true);checks++;
 assert.equal(status(await call(followupPath,'GET',undefined,admin),200).entries[0].status,'done');checks++;
 status(await call(followupPath,'GET',undefined,bob),403);
 assert.ok(!JSON.stringify(status(await call('/api/export','GET',undefined,alice),200)).includes('cloud private step'));checks++;

 for(const state of ['under_review','approved'])status(await call('/api/requests/'+request.id+'/status','POST',{status:state},admin),200);
 status(await call('/api/requests/'+request.id+'/activate','POST',{active:true,package:'Fictional agreed plan'},admin),200);
 // Preview is read-only, owner-only, and the reviewed version survives retry and restart.
 const publicationInput={request_id:request.id,template_id:mealCopy.id,customisation:'Fictional reviewed client week'};
 status(await call('/api/admin/assignments/preview','POST',publicationInput,alice),403);
 status(await call('/api/admin/assignments/preview','POST',publicationInput,{cookie:admin.cookie}),403);
 const planPreview=status(await call('/api/admin/assignments/preview','POST',publicationInput,admin),200);
 assert.equal(planPreview.client.id,ownerClient.id);assert.equal(planPreview.snapshot.meals.length,28);
 const publicationBody={...publicationInput,idempotency_key:'cloud-reviewed-plan',review_revision:planPreview.revision};
 status(await call('/api/admin/assignments','POST',{...publicationBody,review_revision:'0'.repeat(64)},admin),409);
 const publishedPlan=status(await call('/api/admin/assignments','POST',publicationBody,admin),201);
 assert.equal(status(await call('/api/admin/assignments','POST',publicationBody,admin),201).id,publishedPlan.id);
 status(await call('/api/admin/assignments','POST',{...publicationBody,customisation:'Different intent'},admin),409);
 assert.match(status(await call('/plan-workflow.js'),200),/submitPlanPublication/);
 for(const asset of ['/plan-comfort.js','/page-transitions.js','/comfortable-use.css'])status(await call(asset),200);
 status(await call('/api/checkins','POST',{week:'2026-11-30',progress:'Test week',energy:3,notes:'',measurements:''},alice),201);
 const cloudCheckin=status(await call('/api/admin/dashboard','GET',undefined,admin),200).checkins[0];
 status(await call('/api/admin/checkins/'+cloudCheckin.id,'PUT',{feedback:'Cloud feedback',feedback_revision:cloudCheckin.feedback_revision},admin),200);
 status(await call('/api/admin/checkins/'+cloudCheckin.id,'PUT',{feedback:'Stale feedback',feedback_revision:cloudCheckin.feedback_revision},admin),409);
 status(await call('/api/admin/checkins/'+cloudCheckin.id,'PUT',{feedback:'Intrusion',feedback_revision:cloudCheckin.feedback_revision},bob),403);
 // Visual answers are canonical, goal-specific snapshots, not client-provided labels.
 status(await call('/api/checkins/guide'),401);status(await call('/api/checkins/guide','GET',undefined,admin),403);
 const visualGuide=status(await call('/api/checkins/guide','GET',undefined,alice),200);
 assert.equal(visualGuide.goals.length,8);assert.equal(visualGuide.steps.length,4);checks+=2;
 for(const goal of visualGuide.goals)assert.equal(visualGuide.goal_questions[goal.id].length,8);checks++;
 const visualReflection={version:1,goal:'strength',answers:{energy:'3',goal_reflection:'technique',next_step:'practise_movement',support:'simplify',recovery:'mixed',win:'rest',barrier:'time',confidence:'need_support'}};
 const visualBody={week:'2026-11-23',reflection:visualReflection,notes:'Private fictional coaching note',progress:'',measurements:''};
 status(await call('/api/checkins','POST',visualBody,{cookie:alice.cookie}),403);
 status(await call('/api/checkins','POST',visualBody,admin),403);
 status(await call('/api/checkins','POST',{...visualBody,reflection:{...visualReflection,answers:{...visualReflection.answers,support:'made-up'}}},alice),400);
 status(await call('/api/checkins','POST',{...visualBody,reflection:{...visualReflection,label:'Forged words'}},alice),400);
 const visualSaved=status(await call('/api/checkins','POST',visualBody,alice),201);
 assert.equal(status(await call('/api/checkins','POST',visualBody,alice),201).id,visualSaved.id);checks++;
 status(await call('/api/checkins','POST',{...visualBody,notes:'Different intent'},alice),409);
 const visualRow=status(await call('/api/dashboard','GET',undefined,alice),200).checkins.find(c=>c.id===visualSaved.id);
 assert.equal(visualRow.reflection.goal.id,'strength');assert.equal(visualRow.energy,3);assert.equal(visualRow.reflection.answers.length,8);assert.equal(visualRow.notes,visualBody.notes);checks+=4;
 assert.equal(status(await call('/api/admin/dashboard','GET',undefined,admin),200).checkins.find(c=>c.id===visualSaved.id).reflection.answers.find(a=>a.id==='support').label,'Help me simplify');checks++;
 assert.ok(!JSON.stringify(status(await call('/api/export','GET',undefined,bob),200)).includes('Private fictional coaching note'));checks++;
 const visualOwner=status(await call('/api/session','GET',undefined,alice),200).user;
 status(await call('/api/profile','PUT',{name:visualOwner.name,profile_version:visualOwner.profile_version,fitness_goal:'endurance',show_milestones:false},alice),200);
 assert.equal(status(await call('/api/checkins/guide','GET',undefined,alice),200).default_goal,'endurance');checks++;
 assert.equal(status(await call('/api/dashboard','GET',undefined,alice),200).checkins.find(c=>c.id===visualSaved.id).reflection.goal.id,'strength');checks++;
 for(const asset of ['/checkin-journey.js','/checkin-journey.css'])status(await call(asset),200);


 const foods=status(await call('/api/nutrition/foods?all=1','GET',undefined,alice),200);assert.equal(foods.foods.length,2767);
 status(await call('/api/nutrition/diary','POST',{kind:'food',source_id:foods.foods[0].id,day:'2026-11-16',slot:'lunch',quantity:100,idempotency_key:'cloud-food'},alice),201);
 status(await call('/api/profile','PUT',{name:'Saved across restarts'},alice),200);
 status(await call('/api/auth/recover','POST',{email:'alice@example.test'}),503);
 status(await call('/api/profile','PUT',{name:'a'.repeat(70000)},alice),413);
 assert.equal((await mf.dispatchFetch('https://evil.example/api/session')).status,403);checks++;
 for(const path of ['/','/setup','/cloud-setup.js','/manifest.webmanifest','/privacy','/sw.js','/api/session']){const res=await mf.dispatchFetch(origin+path,{headers:{'If-None-Match':'*'}});assert.equal(res.status,200,path);assert.equal(res.headers.get('cache-control'),'no-store');assert.equal(res.headers.get('etag'),null);checks++;}
 for(const path of ['/app.js','/style.css','/hero.svg','/icons/app-512.png','/owner-guide.js','/owner-guide.css','/site-design.js','/website-studio.js','/website-studio.css','/owner-mobile.css','/owner-workbench.js','/owner-workbench.css']){
  const res=await mf.dispatchFetch(origin+path);assert.equal(res.status,200,path);const tag=res.headers.get('etag');assert.match(tag,/^"[a-f0-9]{64}"$/);assert.equal(res.headers.get('cache-control'),'public, max-age=0, must-revalidate');checks++;
  const repeat=await mf.dispatchFetch(origin+path,{headers:{'If-None-Match':'"old", W/'+tag}});assert.equal(repeat.status,304);assert.equal(await repeat.text(),'');assert.equal(repeat.headers.get('etag'),tag);assert.equal(repeat.headers.get('cache-control'),res.headers.get('cache-control'));checks++;
  const changed=await mf.dispatchFetch(origin+path,{headers:{'If-None-Match':'"old"'}});assert.equal(changed.status,200);assert.equal(await changed.text(),await res.text());checks++;
  const head=await mf.dispatchFetch(origin+path,{method:'HEAD',headers:{'If-None-Match':tag}});assert.equal(head.status,304);assert.equal(await head.text(),'');checks++;
 }
 status(await call('/showcase-player.js'),404);
 // Real binary upload and publish workflow on workerd's SQLite adapter.
 const photo=await readFile('tests/fixtures/portfolio-test.jpg');
 async function upload(client,bytes=photo){const r=await mf.dispatchFetch(origin+'/api/admin/media',{method:'POST',headers:{Origin:origin,'Content-Type':'image/jpeg',Cookie:client.cookie,'X-CSRF-Token':client.csrf},body:bytes});return {status:r.status,data:await r.json()};}
 status(await upload(alice),403);const media=status(await upload(admin),201);
 status(await call('/api/portfolio/media/'+media.id),404);
 const doc={title:'Fictional cloud photo',summary:'Test-only creation',story:'Private studio draft',alt:'Green test rectangle',category:'Food',media_id:media.id,credit:'Fixture',position:0,featured:true};
 const entry=status(await call('/api/admin/portfolio','POST',{version:0,action:'save',document:doc},admin),201);
 status(await call('/api/admin/portfolio/'+entry.id,'PUT',{version:1,action:'publish',document:doc,rights_confirmed:true},admin),200);
 const livePhoto=await mf.dispatchFetch(origin+'/api/portfolio/media/'+media.id);assert.equal(livePhoto.status,200);assert.equal(livePhoto.headers.get('content-type'),'image/jpeg');const publishedPhoto=Buffer.from(await livePhoto.arrayBuffer());assert.ok(publishedPhoto.byteLength>0);checks++;
 const mediaBudget=status(await call('/api/admin/portfolio','GET',undefined,admin),200).usage;assert.equal(mediaBudget.limits.total,1000000000);checks++;
 const highDetail=Buffer.concat([photo.subarray(0,-2),Buffer.alloc(900000-photo.length,43),photo.subarray(-2)]);
 const largeMedia=status(await upload(admin,highDetail),201);assert.ok(largeMedia.size>300*1024);checks++;
 status(await call('/api/portfolio/media/'+largeMedia.id),404);
 const backupKey=randomBytes(32).toString('base64');
 const snapshot=status(await call('/api/admin/backups','POST',{password:pw,otp:totp(secret),recovery_key:backupKey},admin),201);assert.equal(snapshot.photo_parts,1);
 status(await call('/api/admin/backups/'+snapshot.id+'/photos/1','POST',{recovery_key:backupKey},alice),403);
 status(await call('/api/admin/backups/'+snapshot.id+'/photos/1','POST',{recovery_key:backupKey},admin,{'X-CSRF-Token':'wrong'}),403);
 status(await call('/api/admin/backups/'+snapshot.id+'/photos/1','POST',{recovery_key:randomBytes(32).toString('base64')},admin),400);
 const photoPack=status(await call('/api/admin/backups/'+snapshot.id+'/photos/1','POST',{recovery_key:backupKey},admin),200);assert.ok(photoPack.frames.length>4);assert.ok(JSON.stringify(photoPack).length<16*1024*1024);checks++;
 status(await call('/api/admin/media/'+largeMedia.id,'DELETE',{},admin),409);
 status(await call('/api/admin/backups/'+snapshot.id+'/finish','POST',{},admin),200);
 status(await call('/api/admin/media/'+largeMedia.id,'DELETE',{},admin),200);
 const site=status(await call('/api/admin/website','GET',undefined,admin),200);
 const design={...site.draft.presentation,palette:'ink',hero_art:'business',about_art:'spices',shape:'rounded',business_sections:['about','steps']};
 const edited={...site.draft,hero_first:'Cloud copy persisted',presentation:design};
 const draftPayload={version:site.version,action:'save',document:edited};
 status(await call('/api/admin/website','PUT',draftPayload),401);
 status(await call('/api/admin/website','PUT',draftPayload,alice),403);
 status(await call('/api/admin/website','PUT',draftPayload,{cookie:admin.cookie}),403);
 status(await call('/api/admin/website','PUT',{...draftPayload,document:{...edited,presentation:{...design,hero_art:'https://example.test/art.svg'}}},admin),400);
 const savedSite=status(await call('/api/admin/website','PUT',draftPayload,admin),200);
 assert.equal(status(await call('/api/website'),200).presentation.palette,'herb');
 assert.doesNotMatch(status(await call('/'),200),/data-site-palette="ink"/);
 status(await call('/api/admin/website','PUT',{version:savedSite.version,action:'publish',document:edited},admin),200);
 const designedHome=status(await call('/'),200);
 assert.match(designedHome,/data-site-palette="ink"/);assert.match(designedHome,/src="\/art-business.svg"/);
 assert.doesNotMatch(designedHome,/data-public-section="services"/);assert.ok(designedHome.indexOf('data-public-section="about"')<designedHome.indexOf('data-public-section="steps"'));
 const codes=status(await call('/api/account/recovery-codes','POST',{password:pw},bob),200);assert.equal(codes.codes.length,8);
 // Exhaust and persist a rate limit, then restart the actual workerd process.
 for(let i=0;i<12;i++)await call('/api/setup','POST',{});
 await mf.dispose();mf=new Miniflare({...convertV4MiniflareOptions(options),resourcePersistencePath:directory});
 assert.equal(status(await call('/api/admin/assignments','POST',publicationBody,admin),201).id,publishedPlan.id);
 const session=status(await call('/api/session','GET',undefined,alice),200);assert.equal(session.user.name,'Saved across restarts');
 status(await call('/api/requests/'+request.id,'GET',undefined,alice),200);
 const diary=status(await call('/api/nutrition/diary?day=2026-11-16','GET',undefined,alice),200);assert.equal(diary.entries.length,1);
 status(await call('/api/setup','POST',{}),429);
 assert.equal(status(await call('/api/website'),200).hero_first,'Cloud copy persisted');
 assert.deepEqual(status(await call('/api/website'),200).presentation,design);
 assert.equal(status(await call('/api/portfolio'),200).entries[0].id,entry.id);
 assert.equal(status(await call('/api/account/security','GET',undefined,bob),200).recovery_codes,8);
 const persistedVisual=status(await call('/api/export','GET',undefined,alice),200);
 assert.equal(persistedVisual.checkins.find(c=>c.id===visualSaved.id).reflection.goal.id,'strength');assert.equal(persistedVisual.user.profile.show_milestones,false);checks+=2;

 status(await call('/api/admin/portfolio/'+entry.id,'PUT',{version:2,action:'unpublish',document:doc},admin),200);
 status(await call('/api/portfolio/media/'+media.id),404);
 status(await call('/api/auth/recovery-code','POST',{email:'bob@example.test',code:codes.codes[0],new_password:pw}),200);
 assert.equal(status(await call('/api/session','GET',undefined,bob),200).user,null);

 // First deploy: the old app remains usable while the new domain is attached.
 // Both origins must see the existing object, accounts, media and setup marker.
 const finalBindings={...options.bindings,APP_ORIGIN:canonical};
 await mf.dispose();mf=new Miniflare({...convertV4MiniflareOptions({...options,bindings:{...finalBindings,TRANSITION_ORIGIN:legacy}}),resourcePersistencePath:directory});
 for(const at of [legacy,canonical]){
  assert.equal((await mf.dispatchFetch(at+'/')).status,200);checks++;
  assert.equal(status(await callAt(at,'/health'),200).mode,'cloud');
  status(await callAt(at,'/api/setup','POST',{}, {},{Origin:at===legacy?canonical:legacy}),403);
 }
 assert.equal(status(await call('/api/session','GET',undefined,alice),200).user.name,'Saved across restarts');
 status(await call('/api/profile','PUT',{name:'Available throughout domain move'},alice),200);
 assert.equal(status(await callAt(canonical,'/api/session'),200).user,null);
 const migratedClient={};
 const movedLogin=await callAt(canonical,'/api/auth/login','POST',{email:'alice@example.test',password:pw},migratedClient);status(movedLogin,200);
 assert.doesNotMatch(movedLogin.headers.get('set-cookie'),/Domain=/i);
 assert.match(movedLogin.headers.get('set-cookie'),/Secure/);
 assert.match(movedLogin.headers.get('set-cookie'),/HttpOnly/);
 assert.equal(status(await callAt(canonical,'/api/session','GET',undefined,migratedClient),200).user.name,'Available throughout domain move');
 status(await callAt(canonical,'/api/requests/'+request.id,'GET',undefined,migratedClient),200);
 assert.equal(status(await callAt(canonical,'/api/nutrition/diary?day=2026-11-16','GET',undefined,migratedClient),200).entries.length,1);
 assert.equal(status(await callAt(canonical,'/api/website'),200).hero_first,'Cloud copy persisted');
 status(await callAt(canonical,'/api/profile','PUT',{name:'Cross-origin rejected'},migratedClient,{Origin:legacy}),403);
 status(await call('/api/profile','PUT',{name:'Cross-origin rejected'},alice,{Origin:canonical}),403);
 status(await callAt(canonical,'/api/profile','PUT',{name:'Missing CSRF rejected'},{cookie:migratedClient.cookie}),403);
 const migratedAdmin={};status(await callAt(canonical,'/api/auth/login','POST',{email:'owner@example.test',password:pw,otp:totp(secret)},migratedAdmin),200);
 assert.equal(status(await callAt(canonical,'/api/admin/guest-dining','GET',undefined,migratedAdmin),200).entries.find(e=>e.id===guestId).status,'contacted');
 status(await callAt(canonical,guestPath,'PUT',{version:2,status:'closed'},migratedAdmin),200);
 status(await callAt(canonical,guestPath,'PUT',{version:3,status:'new'},migratedAdmin),200);
 status(await callAt(canonical,'/api/admin/portfolio/'+entry.id,'PUT',{version:3,action:'publish',document:doc,rights_confirmed:true},migratedAdmin),200);
 for(const at of [legacy,canonical]){const r=await mf.dispatchFetch(at+'/api/portfolio/media/'+media.id);assert.equal(r.status,200);assert.deepEqual(Buffer.from(await r.arrayBuffer()),publishedPhoto);checks++;}

 // Second deploy: removing the transition origin closes the old API without
 // touching data, and only safe public navigations redirect to the new site.
 await mf.dispose();mf=new Miniflare({...convertV4MiniflareOptions({...options,bindings:finalBindings}),resourcePersistencePath:directory});
 origin=canonical;
 assert.equal(status(await call('/api/session','GET',undefined,migratedClient),200).user.name,'Available throughout domain move');
 status(await call('/api/requests/'+request.id,'GET',undefined,migratedClient),200);
 assert.equal(status(await call('/api/portfolio'),200).entries[0].id,entry.id);
 status(await call('/api/setup','POST',{}),429);
 status(await call('/api/profile','PUT',{name:'Wrong Origin rejected'},migratedClient,{Origin:legacy}),403);
 status(await call('/api/profile','PUT',{name:'Wrong CSRF rejected'},{cookie:migratedClient.cookie}),403);
 status(await call('/api/profile','PUT',{name:'New domain saved'},migratedClient),200);
 const redirectFrom=[legacy,www,legacy.replace('https:','http:'),www.replace('https:','http:'),canonical.replace('https:','http:')];
 for(const at of redirectFrom){
  for(const path of ['/setup?from=bookmark&next=%2Fportal','/icons/app-512.png?v=2','//untrusted.example/path?return=https%3A%2F%2Funtrusted.example']){
   const res=await mf.dispatchFetch(at+path,{redirect:'manual'});assert.equal(res.status,308);
   assert.equal(res.headers.get('location'),canonical+path);assert.equal(new URL(res.headers.get('location')).origin,canonical);
   assert.equal(res.headers.get('cache-control'),'no-store');assert.equal(res.headers.get('set-cookie'),null);checks++;
  }
  const head=await mf.dispatchFetch(at+'/manifest.webmanifest?install=1',{method:'HEAD',redirect:'manual'});
  assert.equal(head.status,308);assert.equal(head.headers.get('location'),canonical+'/manifest.webmanifest?install=1');assert.equal(await head.text(),'');checks++;
  for(const [path,method]of [['/api/session','GET'],['/api/website','GET'],['/api/auth/google/callback?code=private&state=private','GET'],['/api','GET'],['/api/profile','PUT'],['/api/setup','POST'],['/','POST'],['/','DELETE'],['/api/session','OPTIONS']]){
   const res=await callAt(at,path,method,['GET','HEAD'].includes(method)?undefined:{name:'Must not replay'},alice);
   const data=status(res,409);assert.equal(data.code,'origin_moved');assert.equal(data.origin,canonical);assert.equal(res.headers.get('location'),null);assert.equal(res.headers.get('set-cookie'),null);assert.ok(!data.error.includes('private'));
  }
 }
 for(const at of ['https://unknown.example','http://unknown.example',canonical+':8443','https://form-fire.example.attacker.example']){
  for(const method of ['GET','POST']){const res=await mf.dispatchFetch(at+'/api/session',{method,redirect:'manual',headers:{Origin:canonical}});assert.equal(res.status,403);assert.equal(res.headers.get('location'),null);checks++;}
 }
 assert.equal(status(await call('/api/session','GET',undefined,migratedClient),200).user.name,'New domain saved');
 // Owner care uses the same strict role, origin, CSRF and durable transaction boundary.
 status(await call('/api/admin/operations','GET',undefined,migratedClient),403);
 const carol={};status(await call('/api/auth/register','POST',{name:'Delete fixture',email:'delete@example.test',password:pw}),201);
 status(await call('/api/auth/login','POST',{email:'delete@example.test',password:pw},carol),200);
 const carolId=status(await call('/api/session','GET',undefined,carol),200).user.id;
 status(await call('/api/account/deletion','POST',{},carol),201);
 const deletionPath='/api/admin/operations/deletion/'+carolId;
 const review=status(await call(deletionPath,'GET',undefined,migratedAdmin),200);assert.equal(review.blocked,false);
 status(await call('/api/profile','PUT',{name:'Changed after preview'},carol),200);
 status(await call(deletionPath,'POST',{revision:review.revision,confirmation:review.confirmation,password:pw,otp:totp(secret),backup_handling_confirmed:true},migratedAdmin),409);
 const latest=status(await call(deletionPath,'GET',undefined,migratedAdmin),200);
 const removed=status(await call(deletionPath,'POST',{revision:latest.revision,confirmation:latest.confirmation,password:pw,otp:totp(secret),backup_handling_confirmed:true},migratedAdmin),200);assert.ok(removed.receipt.id);
 assert.equal(status(await call('/api/session','GET',undefined,carol),200).user,null);
 status(await call(deletionPath,'GET',undefined,migratedAdmin),404);
 // The ready fictional client signs in through the same boundary as a real client.
 const practice=status(await call('/api/admin/practice-client','GET',undefined,migratedAdmin),200);assert.equal(practice.ready,true);checks++;
 status(await call('/api/admin/practice-client','GET',undefined,migratedClient),403);
 status(await call('/api/admin/practice-client','POST',{action:'credentials',revision:practice.revision},{cookie:migratedAdmin.cookie}),403);
 const practiceLogin=status(await call('/api/admin/practice-client','POST',{action:'credentials',revision:practice.revision},migratedAdmin),200),practiceSession={};
 status(await call('/api/auth/login','POST',{email:practiceLogin.email,password:practiceLogin.password},practiceSession),200);
 const practiceDashboard=status(await call('/api/dashboard','GET',undefined,practiceSession),200);assert.equal(practiceDashboard.user.is_practice,true);assert.equal(practiceDashboard.assignments.length,2);checks+=2;
 status(await call('/api/admin/dashboard','GET',undefined,practiceSession),403);
 status(await call('/api/requests/'+request.id,'GET',undefined,practiceSession),404);
 status(await call('/api/admin/practice-client','POST',{action:'credentials',revision:practiceLogin.revision},migratedAdmin),200);
 assert.equal(status(await call('/api/session','GET',undefined,practiceSession),200).user,null);checks++;
 status(await call('/api/dashboard','GET',undefined,migratedClient),200);
 // One-click practice uses a real client session and a server-bound return path.
 status(await call('/api/admin/practice-client/enter','POST',{}),401);
 status(await call('/api/admin/practice-client/enter','POST',{},migratedClient),403);
 status(await call('/api/admin/practice-client/enter','POST',{},{cookie:migratedAdmin.cookie}),403);
 status(await call('/api/practice-client/leave','POST',{},migratedClient),403);
 const parentBeforePractice={...migratedAdmin};
 const practiceEntry=status(await call('/api/admin/practice-client/enter','POST',{},migratedAdmin),200);
 assert.equal(practiceEntry.user.id,practice.id);assert.equal(practiceEntry.user.role,'client');assert.equal(practiceEntry.practice_session.can_return,true);checks+=3;
 assert.notEqual(migratedAdmin.cookie,parentBeforePractice.cookie);assert.notEqual(migratedAdmin.csrf,parentBeforePractice.csrf);checks+=2;
 status(await call('/api/admin/dashboard','GET',undefined,migratedAdmin),403);
 status(await call('/api/admin/dashboard','GET',undefined,parentBeforePractice),401);
 status(await call('/api/requests/'+request.id,'GET',undefined,migratedAdmin),404);
 status(await call('/api/practice-client/leave','POST',{},{cookie:migratedAdmin.cookie,csrf:parentBeforePractice.csrf}),403);
 const practicePlan=practiceDashboard.assignments.find(a=>a.kind==='training');
 status(await call('/api/assignments/'+practicePlan.id+'/activity','PUT',{item_kind:'workout',item_index:0,activity_date:new Date().toISOString().slice(0,10),timezone:'Europe/London',completed:true,notes:'Fictional one-click practice activity',effort:3},migratedAdmin),200);
 await mf.dispose();mf=new Miniflare({...convertV4MiniflareOptions({...options,bindings:finalBindings}),resourcePersistencePath:directory});
 const resumedPractice=status(await call('/api/session','GET',undefined,migratedAdmin),200);assert.equal(resumedPractice.practice_session.can_return,true);assert.equal(resumedPractice.user.id,practice.id);checks+=2;
 assert.ok(JSON.stringify(status(await call('/api/export','GET',undefined,migratedAdmin),200).activity).includes('Fictional one-click practice activity'));checks++;
 const childBeforeReturn={...migratedAdmin};
 const returnedOwner=status(await call('/api/practice-client/leave','POST',{},migratedAdmin),200);assert.equal(returnedOwner.user.role,'admin');assert.equal(returnedOwner.practice_session,undefined);checks+=2;
 status(await call('/api/admin/dashboard','GET',undefined,migratedAdmin),200);
 status(await call('/api/dashboard','GET',undefined,childBeforeReturn),401);
 status(await call('/api/admin/dashboard','GET',undefined,parentBeforePractice),401);
 // A public pause is enforced on direct documents and APIs while account access survives.
 const availability=status(await call('/api/admin/site-pause','GET',undefined,migratedAdmin),200);
 status(await call('/api/admin/site-pause','PUT',{...availability,mode:'break',message:'A little space to recharge.',return_on:'2027-01-15'},migratedClient),403);
 const pause=status(await call('/api/admin/site-pause','PUT',{...availability,mode:'break',message:'A little space to recharge.',return_on:'2027-01-15'},migratedAdmin),200);
 for(const path of ['/','/about','/index.html','/setup','/cloud-setup.html','/portal/food','/unknown-page']){
  const response=await mf.dispatchFetch(origin+path);assert.equal(response.status,503,path);const html=await response.text();assert.match(html,/Taking a little breathing space/);assert.match(html,/<template data-paused-shell>/);assert.ok(!html.includes('data-public-render'));assert.equal(response.headers.get('cache-control'),'no-store');checks++;
 }
 for(const path of ['/api/website','/api/services','/api/portfolio','/api/portfolio/media/'+media.id,'/api/contact'])status(await call(path),503);
 status(await call('/api/guest-dining','POST',{}),503);
 status(await call('/api/auth/register','POST',{name:'Blocked by pause',email:'pause-new@example.test',password:pw}),409);
 assert.equal(status(await call('/api/session'),200).onboarding.open,false);
 status(await call('/health'),200);status(await call('/api/policies'),200);
 const resetAttempt=await call('/api/auth/recovery-code','POST',{email:'alice@example.test',code:'invalid',password:pw});assert.notEqual(resetAttempt.status,503);checks++;
 const duringPause={};status(await call('/api/auth/login','POST',{email:'alice@example.test',password:pw},duringPause),200);status(await call('/api/dashboard','GET',undefined,duringPause),200);
 status(await call('/api/admin/dashboard','GET',undefined,duringPause),403);
 status(await call('/api/admin/practice-client/enter','POST',{},migratedAdmin),200);
 assert.equal(status(await call('/api/dashboard','GET',undefined,migratedAdmin),200).user.id,practice.id);checks++;
 status(await call('/api/practice-client/leave','POST',{},migratedAdmin),200);
 status(await call('/api/admin/dashboard','GET',undefined,migratedAdmin),200);
 const headDuringPause=await mf.dispatchFetch(origin+'/about',{method:'HEAD',headers:{Cookie:duringPause.cookie}});assert.equal(headDuringPause.status,200);assert.equal(await headDuringPause.text(),'');checks++;
 await mf.dispose();mf=new Miniflare({...convertV4MiniflareOptions({...options,bindings:finalBindings}),resourcePersistencePath:directory});
 assert.equal(status(await call('/api/admin/site-pause','GET',undefined,migratedAdmin),200).mode,'break');
 assert.equal((await mf.dispatchFetch(origin+'/index.html')).status,503);checks++;
 status(await call('/api/dashboard','GET',undefined,duringPause),200);
 status(await call('/api/admin/site-pause','PUT',{...pause,mode:'open'},migratedAdmin),200);
 assert.equal((await mf.dispatchFetch(origin+'/')).status,200);checks++;
 status(await call('/api/website'),200);
 console.log(`${checks} Cloudflare checks passed, including policy-gated onboarding, guarded deletion, staged domain migration, safe redirects, shared data, client/admin access, MFA, CSRF and persistence across process restart.`);
}finally{await mf.dispose();await rm(directory,{recursive:true,force:true});}
