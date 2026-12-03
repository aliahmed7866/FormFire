/* Bound read-only requests, including a stalled response body. No automatic retries. */
async function readApiResponse(url,options={}) {
 const {signal,...requestOptions}=options;
 if(requestOptions.method&&String(requestOptions.method).toUpperCase()!=='GET')throw new TypeError('readApiResponse only supports GET requests.');
 const controller=new AbortController();
 const abortReason=()=>signal?.reason!==undefined?signal.reason:Object.assign(new Error('The request was cancelled.'),{name:'AbortError'});
 if(signal?.aborted)throw abortReason();
 let timer,rejectStopped;
 const stopped=new Promise((resolve,reject)=>{rejectStopped=reject;});
 const stop=error=>{rejectStopped(error);controller.abort(error);};
 const onAbort=()=>stop(abortReason());
 signal?.addEventListener('abort',onAbort,{once:true});
 timer=setTimeout(()=>stop(Object.assign(new Error('This page is taking too long to load. Check your connection and try again.'),{code:'request_timeout'})),30000);
 try {
  const work=(async()=>{
   const response=await fetch(url,{...requestOptions,method:'GET',signal:controller.signal});
   let data;
   try{data=await response.json();}catch(error){
    if(controller.signal.aborted)throw controller.signal.reason;
    throw Object.assign(new Error('FORM & FIRE returned an unexpected response.'),{code:'unexpected_response'});
   }
   return {response,data};
  })();
  // Racing also settles when a browser, proxy or test transport ignores abort.
  return await Promise.race([work,stopped]);
 }finally{
  clearTimeout(timer);
  signal?.removeEventListener('abort',onAbort);
 }
}
