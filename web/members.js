const $ = id => document.getElementById(id);
const messages = { billing_unavailable: 'Checkout is not available yet. No payment has been taken.', verify_email_first: 'Verify your email before purchasing.', email_delivery_unavailable: 'Email delivery is not available yet.', service_unavailable: 'The service is temporarily unavailable. Please try again.', sign_in_required: 'Please sign in first.', too_many_attempts: 'Please wait a few minutes before trying again.', billing_already_active: 'Use Manage subscription to change your existing plan.' };
async function request(path, body) {
  const r = await fetch(path, { method: 'POST', headers: {'content-type':'application/json'}, body: JSON.stringify(body || {}) });
  const data = await r.json();
  if (!r.ok || !data.ok) throw new Error(messages[data.error] || 'The request could not be completed. Please try again.');
  return data;
}
function action(id, fn) {
  $(id).addEventListener('click', async () => {
    const button = $(id); button.disabled = true;
    try { await fn(); } catch (e) { $('notice').textContent = e.message; }
    finally { button.disabled = false; }
  });
}
async function refresh() {
  const response = await fetch('/api/auth/me');
  const me = await response.json();
  if (!response.ok || !me.ok) throw new Error('Account service unavailable. Please try again.');
  $('notice').textContent = '';
  $('guest').hidden = me.authenticated;
  $('member').hidden = !me.authenticated;
  if (!me.authenticated) return me;
  $('identity').textContent = me.user.email;
  $('verification').textContent = me.user.emailVerified ? 'Email verified.' : me.emailAvailable ? 'Verify your email.' : 'Email verification and password resets are currently unavailable.';
  $('verify').hidden = !me.emailAvailable || me.user.emailVerified;
  $('portal').hidden = !me.billing.customer || !me.billing.portalAvailable;
  return me;
}
action('verify', async () => { await request('/api/auth/action', { purpose:'verify' }); $('notice').textContent = 'Verification email sent. Open the link, then refresh this page.'; });
action('portal', async () => { const r = await request('/api/billing/portal'); location.assign(r.url); });
action('logout', async () => { await request('/api/auth/logout'); location.assign('/login'); });
refresh().catch(e => { $('notice').textContent = e.message; });
