import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';

function harness(fetch:any){
 const timers=new Map<number,()=>void>();let next=0;
 const context=createContext({fetch,AbortController,setTimeout:(fn:()=>void,ms:number)=>{assert.equal(ms,30000);timers.set(++next,fn);return next;},clearTimeout:(id:number)=>timers.delete(id)});
 runInContext(readFileSync(new URL('../public/read-request.js',import.meta.url),'utf8'),context);
 return {read:(url:string,options:any={})=>context.readApiResponse(url,options),timers,expire:()=>{for(const fn of [...timers.values()])fn();}};
}
function trackedSignal(){
 const controller=new AbortController(),signal=controller.signal;
 const add=signal.addEventListener.bind(signal),remove=signal.removeEventListener.bind(signal);let listeners=0;
 signal.addEventListener=((...args:any[])=>{listeners++;add(...args as [any,any,any]);}) as typeof signal.addEventListener;
 signal.removeEventListener=((...args:any[])=>{listeners--;remove(...args as [any,any,any]);}) as typeof signal.removeEventListener;
 return {controller,signal,get listeners(){return listeners;}};
}
test('Read response preserves options, response status and JSON while cleaning up its timer and listener',async()=>{
 const external=trackedSignal(),response={ok:false,status:401,json:async()=>({error:'Sign in'})};let received:any;
 const h=harness(async(url:any,options:any)=>{received={url,options};return response;});
 const result=await h.read('/api/session',{headers:{Accept:'application/json'},credentials:'same-origin',signal:external.signal});
 assert.equal(result.response,response);assert.equal(result.data.error,'Sign in');
 assert.equal(received.url,'/api/session');assert.equal(received.options.method,'GET');assert.equal(received.options.credentials,'same-origin');assert.equal(received.options.headers.Accept,'application/json');
 assert.notEqual(received.options.signal,external.signal);assert.equal(h.timers.size,0);assert.equal(external.listeners,0);
});
test('A stalled fetch times out even if the transport ignores abort; a later response cannot resolve the rejected read',async()=>{
 let resolveFetch:any,requestSignal:any;const h=harness((url:any,options:any)=>{requestSignal=options.signal;return new Promise(resolve=>{resolveFetch=resolve;});});
 const pending=h.read('/api/dashboard');const failed=assert.rejects(pending,(error:any)=>error.code==='request_timeout');
 h.expire();await failed;assert.equal(requestSignal.aborted,true);assert.equal(h.timers.size,0);
 resolveFetch({json:async()=>({later:true})});await Promise.resolve();
 await assert.rejects(pending,(error:any)=>error.code==='request_timeout');
});
test('The same deadline covers a response whose JSON body never finishes',async()=>{
 let markBodyStarted:any,requestSignal:any;const bodyStarted=new Promise(resolve=>{markBodyStarted=resolve;});const h=harness(async(url:any,options:any)=>{requestSignal=options.signal;return {json:()=>{markBodyStarted();return new Promise(()=>{});}};});
 const pending=h.read('/api/dashboard');const failed=assert.rejects(pending,(error:any)=>error.code==='request_timeout');
 await bodyStarted;h.expire();await failed;assert.equal(requestSignal.aborted,true);assert.equal(h.timers.size,0);
});
test('External cancellation settles an ignored abort immediately and removes listeners',async()=>{
 const external=trackedSignal(),reason=new Error('Navigation cancelled');let requestSignal:any;
 const h=harness((url:any,options:any)=>{requestSignal=options.signal;return new Promise(()=>{});});
 const pending=h.read('/api/dashboard',{signal:external.signal});const failed=assert.rejects(pending,error=>error===reason);
 external.controller.abort(reason);await failed;assert.equal(requestSignal.reason,reason);assert.equal(external.listeners,0);assert.equal(h.timers.size,0);
});
test('Already cancelled reads and non-GET requests never reach the network',async()=>{
 let calls=0;const h=harness(async()=>{calls++;});const external=new AbortController(),reason=new Error('Already cancelled');external.abort(reason);
 await assert.rejects(h.read('/api/session',{signal:external.signal}),error=>error===reason);
 await assert.rejects(h.read('/api/assignments',{method:'POST'}),/only supports GET/);
 assert.equal(calls,0);assert.equal(h.timers.size,0);
});
test('A malformed response is distinguishable from a network failure and both clean up',async()=>{
 const malformed=harness(async()=>({json:async()=>{throw new SyntaxError('Bad JSON');}}));
 await assert.rejects(malformed.read('/api/session'),(error:any)=>error.code==='unexpected_response');assert.equal(malformed.timers.size,0);
 const reason=new TypeError('Network unavailable'),failed=harness(async()=>{throw reason;});
 await assert.rejects(failed.read('/api/session'),error=>error===reason);assert.equal(failed.timers.size,0);
});
