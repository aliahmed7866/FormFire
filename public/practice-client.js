/* Practice sign-in details live only in the open dialog, never browser storage. */
let practiceEpoch = 0;
function clearPracticeClient() {
 practiceEpoch++;
 document.querySelectorAll('dialog.practice-credentials').forEach(dialog => dialog.close());
}
function practiceClientPanel() {
 return `<details class="card practice-panel" data-practice-panel><summary>Practice client</summary><p>A ready fictional client with a training plan, a meal plan, a check-in and sample progress. Try the same screens your clients use.</p><div data-practice-status role="status">Open this panel to load your practice account.</div><p class="micro">Practice records are saved separately from real clients. Use only fictional details. This account does not represent a paid client or a real result.</p></details>`;
}
function practiceClientNotice() {
 return session.user?.is_practice ? `<aside class="practice-client-notice" aria-label="Practice account"><strong>Practice client · fictional</strong><p>You’re exploring a sample account. Changes are saved here; use fictional information only.</p></aside>` : '';
}
function practiceCurrent(panel, owner, epoch) { return panel.isConnected && session.user?.role === 'admin' && session.user.id === owner && practiceEpoch === epoch; }
async function loadPracticeClient(panel) {
 if (panel.dataset.loading === 'true') return;
 panel.dataset.loading = 'true';
 const owner = session.user?.id, epoch = practiceEpoch, target = panel.querySelector('[data-practice-status]');
 target.textContent = 'Loading your practice account…';
 try {
  const state = await api('/admin/practice-client');
  if (!practiceCurrent(panel, owner, epoch)) return;
  target.innerHTML = state.ready ? `<p><strong>${esc(state.name)}</strong><br><span class="practice-email">${esc(state.email)}</span></p><div class="actions"><button type="button" class="secondary" data-practice-credentials>Get sign-in details</button>${link('/admin/clients?client='+encodeURIComponent(state.id),'Open practice profile','secondary')}</div><p class="micro">A new password signs out this practice account on other devices. Its saved experiments stay in place.</p>` : '<button type="button" class="secondary" data-practice-credentials>Prepare practice client</button>';
  const button = target.querySelector('[data-practice-credentials]');
  button.addEventListener('click', async () => {
   if (button.disabled || !practiceCurrent(panel, owner, epoch)) return;
   button.disabled = true;
   let dialog;
   try {
    // Explain the session boundary before issuing credentials. A normal tab
    // shares cookies and would otherwise replace Alex’s signed-in session.
    dialog = studioDialog(`<div class="practice-dialog"><h2>Try a client’s view</h2><p>Open a private/incognito window or a different browser, then sign in with the practice details. Keep this admin window open to try both sides.</p><p>${state.ready?'Creating a new password signs out existing practice sessions. Your experiments remain saved.':'We’ll create the fictional account and example plans now.'}</p><div class="error" data-practice-error role="alert" tabindex="-1"></div><button type="button" class="lime" data-practice-issue>${state.ready?'Create new practice password':'Create practice account'}</button><div data-practice-details hidden></div></div>`);
    dialog.classList.add('practice-credentials');
    const issue = dialog.querySelector('[data-practice-issue]');
    const valid = () => practiceCurrent(panel, owner, epoch) && dialog.isConnected && dialog.open;
    dialog.addEventListener('close', () => { dialog.querySelectorAll('input').forEach(input => { input.value = ''; input.defaultValue = ''; input.removeAttribute('value'); }); button.disabled = false; if (practiceCurrent(panel, owner, epoch)) loadPracticeClient(panel); }, { once: true });
    issue.addEventListener('click', async () => {
     if (issue.disabled || !valid()) return;
     issue.disabled = true;
     const error = dialog.querySelector('[data-practice-error]'); error.textContent = '';
     try {
      const details = await api('/admin/practice-client', 'POST', { action: state.ready ? 'credentials' : 'prepare', revision: state.revision });
      if (!valid()) return;
      issue.hidden = true;
      const result = dialog.querySelector('[data-practice-details]'); result.hidden = false;
      result.innerHTML = `<p role="status"><strong>Your practice sign-in is ready.</strong> The password is shown only in this window.</p><label>Sign-in page<input readonly autocomplete="off" value="${esc(location.origin+'/#/login')}"></label><label>Practice email<input readonly autocomplete="off" value="${esc(details.email)}"></label><label>Practice password<input readonly type="password" autocomplete="off" value="${esc(details.password)}" data-practice-password></label><button type="button" class="secondary small" data-practice-reveal>Show password</button><p class="micro">Copy these details into your private browser window. If you close this dialog without keeping the password, generate a new one here.</p>`;
      details.password = '';
      result.querySelector('[data-practice-reveal]').addEventListener('click', event => { const input = result.querySelector('[data-practice-password]'); input.type = input.type === 'password' ? 'text' : 'password'; event.target.textContent = input.type === 'password' ? 'Show password' : 'Hide password'; });
      result.querySelector('input').focus();
     } catch (err) {
      if (!valid()) return;
      error.textContent = err.message + ' Close this window and reopen the panel to load the current account details. Saved experiments are kept.';
      error.focus();
      // A lost response might already have changed the password. Require a
      // fresh revision instead of silently replaying a credential rotation.
     }
    });
   } catch (error) { toast(error.message); button.disabled = false; }
  });
 } catch (error) {
  if (practiceCurrent(panel, owner, epoch)) { target.innerHTML = `<p class="error">${esc(error.message)}</p><button type="button" class="secondary small" data-practice-retry>Try again</button>`; target.querySelector('button').onclick = () => loadPracticeClient(panel); }
 } finally { delete panel.dataset.loading; }
}
function initPracticeClient() {
 const panel = document.querySelector('[data-practice-panel]');
 document.querySelectorAll('dialog.practice-credentials').forEach(dialog => dialog.close());
 if (!panel || session.user?.role !== 'admin') return;
 panel.addEventListener('toggle', () => { if (panel.open) loadPracticeClient(panel); });
 if (panel.open) loadPracticeClient(panel);
}
