/* Practice sign-in details live only in the open dialog, never browser storage. */
let practiceEpoch = 0;
let practiceSwitchPending = false;
function clearPracticeClient() {
 practiceEpoch++;
 document.querySelectorAll('dialog.practice-credentials').forEach(dialog => dialog.close());
}
function practiceClientPanel() {
 return `<details class="card practice-panel" data-practice-panel><summary>Practice client</summary><p>A ready fictional client with a training plan, a meal plan, a check-in and sample progress. Try the same screens your clients use.</p><div data-practice-status role="status">Open this panel to load your practice account.</div><p class="micro">Experiments are saved to this fictional account in your workspace. Use only fictional details. This account does not represent a paid client or a real result.</p></details>`;
}
function practiceClientNotice() {
 return session.user?.is_practice ? `<aside class="practice-client-notice" aria-label="Practice account"><div><strong>Practice client · fictional</strong><p>You’re exploring a sample account. Changes are saved here; use fictional information only.</p></div>${session.practice_session?.can_return?`<button type="button" class="secondary small" data-practice-leave ${practiceSwitchPending?'disabled':''}>Back to admin</button>`:''}</aside>` : '';
}
function practiceSwitchMessage(button, message) {
 const container = button.closest('.practice-client-notice, [data-practice-status], .practice-dialog');
 if (!container) return toast(message);
 let status = container.querySelector('[data-practice-switch-status]');
 if (!status) { status = document.createElement('p'); status.className = 'micro practice-switch-status'; status.dataset.practiceSwitchStatus = ''; status.setAttribute('role', 'status'); container.append(status); }
 status.textContent = message;
}
function practiceHasDrafts() {
 return (typeof trainingDraftMemory !== 'undefined' && trainingDraftMemory.size > 0) ||
  (typeof trainingDraftStoredKeys === 'function' && trainingDraftStoredKeys().length > 0) ||
  (typeof recordPageHasDrafts === 'function' && recordPageHasDrafts()) ||
  (typeof coachingDraftMemory !== 'undefined' && coachingDraftMemory.size > 0) ||
  (typeof coachingDraftStoredKeys === 'function' && coachingDraftStoredKeys().length > 0) ||
  (typeof readDraft === 'function' && ['chef', 'coaching'].some(kind => Object.entries(readDraft(kind)).some(([key, value]) => !['_step', 'idempotency_key', 'service_id'].includes(key) && typeof value === 'string' && value.trim())));
}
function clearPracticeSwitchDrafts() {
 if (typeof clearTrainingDrafts === 'function') clearTrainingDrafts();
 if (typeof clearCoachingDrafts === 'function') clearCoachingDrafts();
 if (typeof clearDraft === 'function') for (const kind of ['chef', 'coaching']) clearDraft(kind);
}
async function switchPracticeClient(button, entering) {
 if (practiceSwitchPending || button.disabled) return;
 if (entering ? session.user?.role !== 'admin' : !session.practice_session?.can_return) return;
 if (document.querySelector('form[aria-busy="true"]') ||
     (typeof coachingDraftPending !== 'undefined' && coachingDraftPending.size) ||
     (typeof trainingDraftPending !== 'undefined' && trainingDraftPending.size) ||
     (typeof pendingDailyItems !== 'undefined' && pendingDailyItems.size)) {
  practiceSwitchMessage(button, 'Wait for your current save to finish, then switch accounts.'); return;
 }
 if (practiceHasDrafts() && !confirm('You have unsaved changes. Switch accounts and discard those changes?')) return;
 const owner = session.user.id;
 practiceSwitchPending = true;
 button.disabled = true;
 const main = document.querySelector('#main'); main.inert = true; main.setAttribute('aria-busy', 'true');
 practiceSwitchMessage(button, entering ? 'Opening your practice client…' : 'Returning to admin…');
 let failure;
 try {
  try { await api(entering ? '/admin/practice-client/enter' : '/practice-client/leave', 'POST', {}); }
  catch (error) { failure = error; }
  // A response can disappear after the cookie has changed. Read the actual
  // session before offering another action; never replay an uncertain switch.
  const current = await api('/session');
  const arrived = entering ? current.user?.is_practice && current.practice_session?.can_return : current.user?.role === 'admin';
  if (!arrived && current.user?.id === owner) {
   setWorkspaceSession(current);
   practiceSwitchMessage(button, failure?.code === 'session_changed' ? 'Your session is refreshed. Try the account switch again.' : failure?.message || 'The account switch was not completed. Try again.');
   return;
  }
  clearPracticeSwitchDrafts();
  setWorkspaceSession(current);
  history.replaceState(null, '', '#' + (current.user?.role === 'admin' ? '/portal/clients' : current.user ? '/portal' : '/login'));
  await render({navigation:true});
  if (arrived) toast(entering ? 'You’re in the practice client. Your experiments are saved here.' : 'You’re back in admin. Your practice experiments are saved.');
  else toast(current.user ? 'Your signed-in account changed. You’re now viewing its space.' : 'Your session ended. Sign in to continue.');
 } catch {
  // Hide the old account's controls when the session cannot be confirmed.
  clearPracticeSwitchDrafts(); setWorkspaceSession({});
  history.replaceState(null, '', '#/portal');
  main.innerHTML = shell('<div class="error" role="alert">We couldn’t confirm the account switch. Reload your space to check which account is signed in.</div><button type="button" class="secondary" data-action="retry-page">Reload your space</button>');
 } finally {
  practiceSwitchPending = false;
  main.inert = false; main.removeAttribute('aria-busy');
  for (const control of document.querySelectorAll('[data-practice-enter], [data-practice-leave]')) control.disabled = false;
  if (button.isConnected) button.disabled = false;
 }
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
  target.innerHTML = state.ready ? `<p><strong>${esc(state.name)}</strong><br><span class="practice-email">${esc(state.email)}</span></p><button type="button" class="lime" data-practice-enter ${practiceSwitchPending?'disabled':''}>Open as practice client</button><p class="micro">No password needed. Use Back to admin when you’re finished. Other tabs in this browser switch accounts too.</p><div class="actions"><button type="button" class="secondary small" data-practice-credentials>Get sign-in details</button>${link('/admin/clients?client='+encodeURIComponent(state.id),'Open practice profile','secondary small')}</div><p class="micro">Sign-in details are for a separate private window or another browser.</p>` : '<button type="button" class="secondary" data-practice-credentials>Prepare practice client</button>';
  const button = target.querySelector('[data-practice-credentials]');
  button.addEventListener('click', async () => {
   if (button.disabled || !practiceCurrent(panel, owner, epoch)) return;
   button.disabled = true;
   let dialog;
   try {
    // Explain the session boundary before issuing credentials. A normal tab
    // shares cookies and would otherwise replace Alex’s signed-in session.
    dialog = studioDialog(`<div class="practice-dialog"><h2>Try a client’s view</h2><p>Use a private/incognito window or a different browser. Sign in with these details while keeping your admin window open.</p><p data-practice-action>${state.ready?'Creating a new password signs out existing practice sessions. Your experiments remain saved.':'We’ll create the fictional account and example plans now.'}</p><div class="error" data-practice-error role="alert" tabindex="-1"></div><button type="button" class="lime" data-practice-issue>${state.ready?'Create new practice password':'Create practice account'}</button><div data-practice-details hidden></div></div>`, 'Close sign-in details ×');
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
      dialog.querySelector('[data-practice-action]').hidden = true;
      const result = dialog.querySelector('[data-practice-details]'); result.hidden = false;
      result.innerHTML = `<p role="status"><strong>Your practice sign-in is ready.</strong> The password is shown only in this window.</p><button type="button" class="lime" data-practice-enter>Open as practice client</button><p class="micro">Or use these details in a separate private window.</p><label>Sign-in page<input readonly autocomplete="off" value="${esc(location.origin+'/#/login')}"></label><label>Practice email<input readonly autocomplete="off" value="${esc(details.email)}" data-practice-email></label><button type="button" class="secondary small" data-practice-copy="email">Copy email</button><label>Practice password<input readonly type="password" autocomplete="off" value="${esc(details.password)}" data-practice-password></label><div class="practice-copy-actions"><button type="button" class="secondary small" data-practice-copy="password">Copy password</button><button type="button" class="secondary small" data-practice-reveal>Show password</button></div><p class="micro" data-practice-copy-status role="status" aria-live="polite"></p><p class="micro">Paste these details into your private browser window. If you close this dialog without keeping the password, generate a new one here.</p>`;
      details.password = '';
      result.querySelector('[data-practice-reveal]').addEventListener('click', event => { const input = result.querySelector('[data-practice-password]'); input.type = input.type === 'password' ? 'text' : 'password'; event.target.textContent = input.type === 'password' ? 'Show password' : 'Hide password'; });
      for (const copy of result.querySelectorAll('[data-practice-copy]')) copy.addEventListener('click', async () => {
       if (copy.disabled || !valid()) return;
       const kind = copy.dataset.practiceCopy, input = result.querySelector('[data-practice-'+kind+']'), status = result.querySelector('[data-practice-copy-status]');
       copy.disabled = true;
       try {
        if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
        await navigator.clipboard.writeText(input.value);
        if (valid()) status.textContent = kind === 'email' ? 'Email copied. Paste it into your private window.' : 'Password copied. Paste it into your private window.';
       } catch {
        if (valid()) { input.focus(); input.select(); status.textContent = 'Automatic copying is unavailable. Copy the selected '+kind+' using your browser. '+(kind === 'password' ? 'Use Show password if needed.' : ''); }
       } finally { if (valid()) copy.disabled = false; }
      });
      const ready = result.querySelector('[role=status]'); ready.tabIndex = -1; ready.focus({preventScroll:true}); dialog.scrollTop = 0;
     } catch (err) {
      if (!valid()) return;
      error.textContent = err.message + ' Load the latest account details before trying again. Saved experiments are kept.';
      const reload = document.createElement('button'); reload.type = 'button'; reload.className = 'secondary small'; reload.dataset.practiceReload = ''; reload.textContent = 'Reload practice details'; reload.addEventListener('click', () => dialog.close()); error.after(reload);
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
document.addEventListener('click', event => {
 const button = event.target.closest('[data-practice-enter], [data-practice-leave]');
 if (button) { event.preventDefault(); switchPracticeClient(button, button.hasAttribute('data-practice-enter')); }
});
