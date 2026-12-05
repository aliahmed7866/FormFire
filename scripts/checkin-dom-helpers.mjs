import assert from 'node:assert/strict';

// Use the same native radio controls and Next actions as a client; never write
// the hidden reflection JSON or bypass step validation in integration tests.
export function fillFormControl(form,name,value) {
 const control=form.elements.namedItem(name),window=form.ownerDocument.defaultView;
 assert.ok(control,'Expected field '+name);
 if(control instanceof window.RadioNodeList){
  const radio=[...control].find(input=>input.type==='radio'&&input.value===String(value));
  assert.ok(radio,'Expected choice '+name+'='+value);radio.click();assert.equal(radio.checked,true);return radio;
 }
 control.value=value;control.dispatchEvent(new window.Event('input',{bubbles:true}));control.dispatchEvent(new window.Event('change',{bubbles:true}));return control;
}
function currentStep(form){return Number(form.querySelector('[data-checkin-step]:not([hidden])')?.dataset.checkinStep);}
export function reviewVisualCheckinDom(form) {
 assert.ok(form.hasAttribute('data-checkin-journey'),'Expected graphical check-in');
 for(let index=currentStep(form);index<3;index++){
  form.querySelector('[data-checkin-next]').click();assert.equal(currentStep(form),index+1,'Saved choices allow review of the next step');
 }
 assert.equal(form.querySelector('[type=submit]').hidden,false,'The final send remains an explicit action');
}
export function prepareVisualCheckinDom(form,{energy='3',goal_reflection='mixed',next_step='recovery',support='keep'}={}) {
 form.querySelector('[data-checkin-step-link="0"]').click();assert.equal(currentStep(form),0);
 for(const [index,name,value] of [[0,'energy',energy],[1,'checkin_goal_reflection',goal_reflection],[2,'checkin_next_step',next_step],[3,'checkin_support',support]]){
  assert.equal(currentStep(form),index);fillFormControl(form,name,value);
  if(index<3)form.querySelector('[data-checkin-next]').click();
 }
 assert.equal(form.querySelector('[type=submit]').hidden,false);
}
