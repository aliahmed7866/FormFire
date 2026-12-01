'use strict';
const setupForm=document.querySelector('#owner-setup'),setupResult=document.querySelector('#setup-result');
const setupKey=new URLSearchParams(location.hash.slice(1)).get('key');
if(setupKey)setupForm.elements.key.value=setupKey;
history.replaceState(null,'',location.pathname);
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
setupForm.elements.totpSecret.value=Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>alphabet[v%32]).join('');
setupForm.addEventListener('submit',async event=>{event.preventDefault();const button=setupForm.querySelector('button');button.disabled=true;setupResult.textContent='Creating your workspace…';try{const response=await fetch('/api/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(setupForm)))});const data=await response.json();if(!response.ok)throw Error(data.error||'Setup could not finish.');setupForm.reset();setupForm.replaceChildren(Object.assign(document.createElement('p'),{textContent:data.message}),Object.assign(document.createElement('a'),{href:'/#/login',textContent:'Sign in to your owner account ↗'}));}catch(error){setupResult.textContent=error.message;button.disabled=false;}});
