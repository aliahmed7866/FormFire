// Shared real-control journey used by the broader client regression suites.
export async function prepareVisualCheckin(page, { progress = '', energy = '4' } = {}) {
 const form = page.locator('[data-form=checkin]');
 await form.waitFor();
 // A restored draft may resume further ahead; revisit Feel to choose this fixture.
 await form.locator('[data-checkin-step-link="0"]').click();
 await form.locator('[data-checkin-question="energy"] input[type=radio][value="'+energy+'"]').check();
 await form.locator('[data-checkin-next]').click();
 await form.locator('[data-checkin-question="goal_reflection"] input[type=radio]').first().check();
 await form.locator('[data-checkin-next]').click();
 await form.locator('[data-checkin-question="next_step"] input[type=radio]').first().check();
 await form.locator('[data-checkin-next]').click();
 await form.locator('[data-checkin-question="support"] input[type=radio][value="keep"]').check();
 if (progress) {
  if(await form.locator('.checkin-options').getAttribute('open')===null)await form.locator('.checkin-options>summary').click();
  await form.locator('[name=progress]').fill(progress);
 }
 return form;
}
