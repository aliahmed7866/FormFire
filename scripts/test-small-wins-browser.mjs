// Fictional client records exercise the actual preference and habit endpoints.
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {createApp} from '../src/server.ts';
import {setupAdminTest} from '../src/admin-test.ts';
import {passwordHash} from '../src/auth.ts';
const {chromium}=await import(process.env.FF_PLAYWRIGHT_MODULE?pathToFileURL(resolve(process.env.FF_PLAYWRIGHT_MODULE)).href:'playwright');
const packaged=process.env.FF_CHROMIUM_MODULE?(await import(pathToFileURL(resolve(process.env.FF_CHROMIUM_MODULE)).href)).default:null;
const args=packaged?packaged.args.filter(arg=>!arg.includes('disable-web-security')&&!arg.includes('allow-running-insecure-content')&&!arg.includes('disable-site-isolation')&&!arg.startsWith('--disable-features=')):['--no-sandbox'];
const dir=mkdtempSync(join(tmpdir(),'ff-small-wins-')),port=8189,origin=`http://127.0.0.1:${port}`;
const app=createApp({dataDir:dir,origin,requireVerification:false});setupAdminTest(app.db);
const sam=app.db.prepare("SELECT * FROM users WHERE email='example-sam@form-fire.example'").get(),password='Fictional small wins password';
app.db.prepare('UPDATE users SET password=?,profile=? WHERE id=?').run(passwordHash(password),JSON.stringify({timezone:'Europe/London',fitness_goal:'strength',habit_keys:['move','prep','wind_down'],show_milestones:true}),sam.id);
await new Promise(r=>app.server.listen(port,'127.0.0.1',r));let browser;
try{
 browser=await chromium.launch({headless:true,args,...(process.env.FF_BROWSER_EXECUTABLE?{executablePath:process.env.FF_BROWSER_EXECUTABLE}:packaged?{executablePath:await packaged.executablePath()}:{})});
 const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const go=async path=>{await page.evaluate(async path=>{history.replaceState(null,'','#'+path);await render();},path);assert.equal(await page.locator('#main [data-error-code]').count(),0,path);};
 await page.goto(origin);await page.waitForFunction(()=>typeof render==='function');await page.evaluate(async credentials=>api('/auth/login','POST',credentials),{email:sam.email,password});await go('/portal');
 await page.locator('[data-home-section=habits]>summary').click();
 const habit=page.locator('[data-habit=move]');await habit.click();await page.waitForFunction(()=>document.querySelector('[data-habit=move]')?.getAttribute('aria-pressed')==='true');
 assert.equal(app.db.prepare("SELECT completed FROM habit_logs WHERE user_id=? AND habit='move'").get(sam.id).completed,1);
 await page.locator('[data-home-section=small-wins]>summary').click();assert.match(await page.locator('.small-wins-collection').innerText(),/A moment of movement/);
 const screenshots=process.env.FF_UI_SCREENSHOTS;if(screenshots)mkdirSync(screenshots,{recursive:true});
 for(const width of [320,390,1280]){await page.setViewportSize({width,height:844});await page.locator('.client-small-wins').scrollIntoViewIfNeeded();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,'Small wins fit '+width);if(screenshots)await page.screenshot({path:join(screenshots,'small-wins-'+width+'.png'),fullPage:false});}
 await page.setViewportSize({width:390,height:844});await go('/portal/profile');
 await page.locator('.profile-section').filter({hasText:'App preferences'}).locator('summary').first().click();
 await page.getByLabel('Show small wins and check-in celebrations',{exact:true}).uncheck();
 const waitSaved=()=>page.evaluate(()=>new Promise(resolve=>document.addEventListener('ff:form-result',event=>resolve(event.detail.ok),{once:true})));
 let saved=waitSaved();await page.locator('[data-form=profile] button[type=submit]').click();assert.equal(await saved,true);
 assert.equal(JSON.parse(app.db.prepare('SELECT profile FROM users WHERE id=?').get(sam.id).profile).show_milestones,false);
 await go('/portal');assert.equal(await page.locator('.client-small-wins').count(),0);assert.equal(await page.locator('[data-habit=move]').getAttribute('aria-pressed'),'true');assert.equal(await page.locator('.habit-tiles').getAttribute('data-quiet'),'true');
 await page.reload();await page.waitForFunction(()=>typeof session!=='undefined'&&session.user?.profile.show_milestones===false);assert.equal(await page.locator('.client-small-wins').count(),0);
 await go('/portal/profile');await page.locator('.profile-section').filter({hasText:'App preferences'}).locator('summary').first().click();await page.getByLabel('Show small wins and check-in celebrations',{exact:true}).check();saved=waitSaved();await page.locator('[data-form=profile] button[type=submit]').click();assert.equal(await saved,true);
 await go('/portal');assert.equal(await page.locator('.client-small-wins').count(),1);await page.locator('[data-home-section=habits]>summary').click();await page.locator('[data-habit=move]').click();await page.waitForFunction(()=>document.querySelector('[data-habit=move]')?.getAttribute('aria-pressed')==='false');assert.equal(await page.locator('.small-wins-collection').getByText('A moment of movement',{exact:true}).count(),0,'Undo removes the movement stamp from the saved-only collection');assert.equal(await page.locator('.small-wins-collection').getByText('Made space to reflect',{exact:true}).count(),1,'The saved reflection remains when movement is undone');
 assert.deepEqual(errors,[]);console.log('SMALL WINS: SAVED HABIT, QUIET PREFERENCE, RELOAD, RE-ENABLE, UNDO AND 320/390/1280 LAYOUTS PASSED');
}finally{await browser?.close();await new Promise(r=>app.server.close(r));app.db.close();rmSync(dir,{recursive:true,force:true});}
