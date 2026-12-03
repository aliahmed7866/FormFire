import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';

test('Mobile typing hides the dock only for an unzoomed compressed viewport and restores it on blur',()=>{
 const classes=new Set<string>();let editing=true;
 const window:any={innerWidth:390,innerHeight:840,visualViewport:{height:840,scale:1,addEventListener(){}},addEventListener(){}};
 const document:any={activeElement:{matches:()=>editing},body:{classList:{toggle:(name:string,on:boolean)=>on?classes.add(name):classes.delete(name)}},addEventListener(){}};
 const ctx=createContext({window,document,queueMicrotask});
 runInContext(readFileSync(new URL('../public/mobile-comfort.js',import.meta.url),'utf8'),ctx);
 const sync=()=>runInContext('initMobileComfort()',ctx);
 sync();assert.equal(classes.has('mobile-keyboard-open'),false);
 window.visualViewport.height=480;sync();assert.equal(classes.has('mobile-keyboard-open'),true);
 editing=false;sync();assert.equal(classes.has('mobile-keyboard-open'),false);
 editing=true;window.visualViewport.scale=1.4;sync();assert.equal(classes.has('mobile-keyboard-open'),false,'Pinch zoom retains navigation');
 window.visualViewport.scale=1;window.innerWidth=1280;sync();assert.equal(classes.has('mobile-keyboard-open'),false,'Desktop remains unchanged');
 window.innerWidth=390;window.visualViewport=undefined;sync();assert.equal(classes.has('mobile-keyboard-open'),false,'Unsupported viewport APIs retain navigation');
});
