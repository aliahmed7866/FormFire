/* The keyboard gets the space it needs; navigation returns when editing ends. */
function syncMobileKeyboard() {
 const viewport=window.visualViewport,active=document.activeElement;
 const editing=active?.matches('textarea,input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=range]):not([type=hidden])');
 const compressed=viewport&&viewport.scale<=1.05&&window.innerHeight-viewport.height>140;
 document.body.classList.toggle('mobile-keyboard-open',Boolean(editing&&compressed&&window.innerWidth<=760));
}
function initMobileComfort() { syncMobileKeyboard(); }
document.addEventListener('focusin',syncMobileKeyboard);
document.addEventListener('focusout',()=>queueMicrotask(syncMobileKeyboard));
window.visualViewport?.addEventListener('resize',syncMobileKeyboard);
window.addEventListener('resize',syncMobileKeyboard);
