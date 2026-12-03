/* Installation is optional. Connectivity never reloads a form or replays a save. */
let appInstallPrompt=null;
function appInstalled(){return window.matchMedia?.('(display-mode: standalone)').matches||navigator.standalone===true;}
function setAppConnection(connected){
 const banner=document.querySelector('[data-connection-banner]');if(!banner)return;
 banner.hidden=connected;
 if(!connected)banner.querySelector('[data-connection-message]').textContent=navigator.onLine===false?'Your device appears offline. Keep this page open; saving needs a connection.':'The app is not responding. Keep your edits here while you check the connection.';
}
function refreshInstallButtons(){document.querySelectorAll('[data-install-app]').forEach(button=>{button.hidden=!appInstallPrompt||appInstalled();});}
function appleMobileDevice(){return /iPhone|iPad|iPod/i.test(navigator.userAgent||'')||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;}
function installationInstructions(){
 if(appInstalled())return '<p>You’re using the installed app. Your plans and records use the same account.</p>';
 const apple=appleMobileDevice();
 return `<p>Keep a shortcut on your device so your space is easy to find.</p><details class="install-instructions" ${apple?'open':''}><summary>iPhone or iPad · add with Safari</summary><ol><li>Open this website in <strong>Safari</strong>.</li><li>Open the <strong>Share</strong> menu. Depending on your Safari layout, it may be inside the page menu.</li><li>Choose <strong>Add to Home Screen</strong>.</li><li>If you see <strong>Open as Web App</strong>, leave it switched on, then tap <strong>Add</strong>.</li></ol><p class="micro">If the action is missing, scroll to Edit Actions in the Share menu and add it. If you opened this link inside another app, open it in Safari first.</p><p class="micro">Apple asks you to add it through the browser; this page cannot install it for you. You may need to sign in when you first open the home-screen app.</p><a href="https://support.apple.com/guide/iphone/bookmark-a-website-iph42ab2f3a7/ios" target="_blank" rel="noopener noreferrer">Apple’s home-screen instructions</a></details><details class="install-instructions" ${apple?'':'open'}><summary>Android or computer</summary><p>Use Install app when the button is available, or look for Install app / Add to Home screen in your browser menu. On a Mac using Safari, use File → Add to Dock.</p></details>`;
}
async function installHelpPage(){
 const info=await api('/app-info'),cloud=info.connections?.publicHosting===true||['cloud','cloud-test'].includes(info.channel);
 return shell(`<div class="narrow">${intro('Make a little space for yourself','Your app.<br><span class="serif">One tap away.</span>','Keep training, food and your records close to hand.')}<section class="card"><h2>${appInstalled()?'Your home-screen app is ready.':'Add FORM & FIRE to your home screen'}</h2>${installationInstructions()}<button type="button" data-install-app ${!appInstallPrompt||appInstalled()?'hidden':''}>Install app</button><p class="micro">${cloud?'Your account keeps your saved plans and records on the server. Sign in to the same account on each device.':'A shortcut uses the same server. The Termux edition still needs Termux running on this phone. Installing it does not make it available to other clients.'}</p></section><section class="card"><h2>Connected when it counts.</h2><p>An internet connection is needed to load plans and save records. The home-screen app does not save new records offline or replay a submission for you.</p><div class="actions"><button type="button" class="secondary" data-check-connection>Check connection</button>${link('/contact','Contact Alex','secondary')}</div><p data-connection-result role="status"></p></section><section class="card"><h2>Your information, your choices.</h2><p>Export your records or ask for account deletion from Account. Your request remains visible until reviewed; a recorded request is not a completed deletion.</p><div class="actions">${link('/portal/profile','Open Account','secondary')}<a class="button secondary" href="/delete-account">Deletion help</a><a class="button secondary" href="/privacy">Privacy</a></div></section><p class="micro">Version ${esc(info.version)} · ${cloud?'Web app':'On this device'}. Available in your browser and on your home screen.</p></div>`);
}
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();appInstallPrompt=event;refreshInstallButtons();});
window.addEventListener('appinstalled',()=>{appInstallPrompt=null;refreshInstallButtons();});
window.addEventListener('offline',()=>setAppConnection(false));
window.addEventListener('online',()=>{const msg=document.querySelector('[data-connection-message]');if(msg)msg.textContent='Your device is online again. Check the app connection when you’re ready; your edits stay here.';});
document.addEventListener('click',async event=>{
 const install=event.target.closest('[data-install-app]');
 if(install&&appInstallPrompt){const prompt=appInstallPrompt;appInstallPrompt=null;install.disabled=true;try{await prompt.prompt();await prompt.userChoice;}catch{toast('Use your browser menu to add the app to your home screen.');}finally{install.disabled=false;refreshInstallButtons();}return;}
 const button=event.target.closest('[data-check-connection]');if(!button)return;
 button.disabled=true;const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),8000);
 try{const r=await fetch('/api/app-info',{cache:'no-store',signal:controller.signal});if(!r.ok)throw Error();const info=await r.json();if(!info.version)throw Error();setAppConnection(true);const output=document.querySelector('[data-connection-result]');if(output)output.textContent='Connected. Version '+info.version+'. Your page and edits have stayed in place.';else toast('Connected. Your edits are still here.');}
 catch{setAppConnection(false);const output=document.querySelector('[data-connection-result]');if(output)output.textContent='Still unable to reach the app. Keep your edits here and try again when it is available.';}
 finally{clearTimeout(timeout);button.disabled=false;}
});
if('serviceWorker' in navigator&&!new URLSearchParams(location.search).has('record'))navigator.serviceWorker.register('/sw.js',{scope:'/',updateViaCache:'none'}).catch(()=>{/* Browser installation remains optional. */});
