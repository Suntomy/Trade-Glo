const API = '/v1';
const state = { mode: 'login', token: sessionStorage.getItem('gpt_access_token') || null, user: null };
const $ = (id) => document.getElementById(id);

function message(text, good = false) {
  const el = $('authMessage');
  if (el) { el.textContent = text; el.style.color = good ? '#26836c' : '#a05b35'; }
}
function toast(text) {
  const el = $('toast'); el.textContent = text; el.classList.add('show');
  window.setTimeout(() => el.classList.remove('show'), 2600);
}
async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  const response = await fetch(`${API}${path}`, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || data.message || `Request failed (${response.status})`);
  return data;
}
function setMode(mode) {
  state.mode = mode;
  document.querySelectorAll('.auth-tab').forEach(btn => btn.classList.toggle('selected', btn.dataset.mode === mode));
  $('nameWrap').hidden = mode !== 'register';
  $('extraFields').hidden = mode !== 'register';
  $('forgotBtn').hidden = mode !== 'login';
  $('authSubmit').innerHTML = mode === 'login' ? 'Sign in securely <span>→</span>' : 'Submit registration <span>→</span>';
  $('authForm').elements.password.autocomplete = mode === 'login' ? 'current-password' : 'new-password';
  message('');
}
async function showDashboard(user) {
  state.user = user;
  $('authPanel').hidden = true;
  $('dashboard').hidden = false;
  $('logoutBtn').hidden = false;
  $('welcomeTitle').textContent = `Welcome${user.full_name || user.fullName ? `, ${(user.full_name || user.fullName).split(' ')[0]}` : ''}.`;
  $('profileName').textContent = user.full_name || user.fullName || '—';
  $('profileEmail').textContent = user.email || '—';
  $('profileRole').textContent = user.role || 'customer';
  $('profileStatus').textContent = user.account_status || 'active';
  $('kycValue').textContent = user.kyc_status || user.kycStatus || 'pending';
  $('accountState').textContent = String(user.account_status || 'ACTIVE').toUpperCase();
}
async function restoreSession() {
  if (!state.token) return;
  try {
    const result = await api('/auth/me');
    await showDashboard(result.user);
  } catch {
    state.token = null;
    sessionStorage.removeItem('gpt_access_token');
  }
}
$('authForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const button = $('authSubmit');
  button.disabled = true; message('Contacting account service…', true);
  try {
    let result;
    if (state.mode === 'login') {
      result = await api('/auth/login', { method: 'POST', body: JSON.stringify({ email: form.get('email'), password: form.get('password') }) });
      state.token = result.accessToken;
      sessionStorage.setItem('gpt_access_token', state.token);
      await showDashboard({ ...result.user, account_status: 'active' });
      toast('Signed in successfully');
    } else {
      const payload = {
        email: form.get('email'), password: form.get('password'), fullName: form.get('fullName'),
        ...(form.get('dob') ? { dob: form.get('dob') } : {}),
        ...(form.get('countryCode') ? { countryCode: form.get('countryCode').toUpperCase() } : {}),
        ...(form.get('phoneE164') ? { phoneE164: form.get('phoneE164') } : {})
      };
      result = await api('/auth/register', { method: 'POST', body: JSON.stringify(payload) });
      message('Registration received. Your account remains pending email/KYC and compliance review.', true);
      event.currentTarget.reset();
    }
  } catch (error) { message(error.message); }
  finally { button.disabled = false; }
});
document.querySelectorAll('.auth-tab').forEach(btn => btn.addEventListener('click', () => setMode(btn.dataset.mode)));
$('forgotBtn').addEventListener('click', async () => {
  const email = $('authForm').elements.email.value.trim();
  if (!email) return message('Enter your email address first.');
  try {
    const result = await api('/auth/password/forgot', { method: 'POST', body: JSON.stringify({ email }) });
    message(result.message, true);
  } catch (error) { message(error.message); }
});
$('logoutBtn').addEventListener('click', () => {
  state.token = null; state.user = null; sessionStorage.removeItem('gpt_access_token');
  $('dashboard').hidden = true; $('authPanel').hidden = false; $('logoutBtn').hidden = true;
  $('authForm').reset(); setMode('login'); toast('Signed out');
});
$('menuBtn').addEventListener('click', () => $('sidebar').classList.toggle('open'));
document.querySelectorAll('.nav-link').forEach(link => link.addEventListener('click', () => {
  document.querySelectorAll('.nav-link').forEach(x => x.classList.remove('active'));
  link.classList.add('active'); $('crumb').textContent = link.textContent.trim();
  $('sidebar').classList.remove('open');
}));
$('avatarBtn').addEventListener('click', () => {
  if (state.user) document.getElementById('account').scrollIntoView({ behavior: 'smooth' });
  else document.getElementById('authPanel').scrollIntoView({ behavior: 'smooth' });
});
$('todayLabel').textContent = new Intl.DateTimeFormat(undefined, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' }).format(new Date());
$('year').textContent = new Date().getFullYear();
setMode('login');
restoreSession();
