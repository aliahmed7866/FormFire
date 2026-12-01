import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createContext,runInContext} from 'node:vm';
import {readFileSync} from 'node:fs';

function ui(user:any=null,mode='cloud-test'){
 const ctx=createContext({session:{user,mode},document:{addEventListener(){}},window:{},esc:(s:any)=>String(s||''),shell:(s:string)=>s,intro:(_a:string,b:string,c:string)=>b+c,empty:(a:string,b:string,c:string)=>a+b+c,link:(p:string,t:string)=>`<a href="#${p}">${t}</a>`,field:(n:string,t:string)=>`<label>${t}<input name="${n}"></label>`,authPage:()=>'<form data-form="login">Normal sign-in</form>',api(){throw Error('Setup status must remain private');}});
 for(const f of ['experience.js','security.js'])runInContext(readFileSync(new URL('../public/'+f,import.meta.url),'utf8'),ctx);
 return ctx;
}

test('Public recovery uses neutral account language with no separate owner sign-in',()=>{
 const html=runInContext('recoveryCodePage()',ui());assert.match(html,/Authenticator code \(if required\)/);assert.ok(!/admin|#\/admin|#\/test-admin/i.test(html));assert.match(html,/#\/login/);
});
test('Private setup guides reveal no setup instructions to visitors or clients',async()=>{
 for(const user of [null,{role:'client'}]){const ctx=ui(user);for(const expression of ['adminTestPage()','googleSetupPage()']){const html=await runInContext(expression,ctx);assert.ok(!html.includes('setup-admin-test'));assert.ok(!html.includes('admin-test@'));assert.ok(!html.includes('FF_GOOGLE_CLIENT_SECRET'));}}
});
test('Connected workspace does not advertise local demo account setup',()=>{
 const html=runInContext('adminTestPage()',ui({role:'admin'}));assert.match(html,/#\/portal/);assert.ok(!html.includes('setup-admin-test'));assert.ok(!html.includes('admin-test@'));
 const local=runInContext('adminTestPage()',ui({role:'admin'},'local-test'));assert.match(local,/setup-admin-test/);
});
test('Lifestyle invitations use the signed-in role without a second dashboard entrance',()=>{
 const owner=runInContext('lifestylePage()',ui({role:'admin'}));assert.match(owner,/#\/portal">Open your workspace/);assert.match(owner,/Review check-ins/);assert.ok(!owner.includes('Tell Alex how'));
 const client=runInContext('lifestylePage()',ui({role:'client'}));assert.match(client,/#\/portal\/today/);assert.match(client,/Tell Alex how/);assert.ok(!client.includes('/admin'));
 const visitor=runInContext('lifestylePage()',ui());assert.match(visitor,/#\/work/);assert.ok(!visitor.includes('/admin'));
});
