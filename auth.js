import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './supabase-config.js?v=20261216-3';


// Username aliases let Supabase's email/password provider authenticate students
// without collecting an email address. Email confirmation must be disabled
// for this project because these aliases are not real, deliverable addresses.
const AUTH_ALIAS_DOMAIN = 'users.axomprep.app';
const authEmailFor = (username) => `${username.trim().toLowerCase()}@${AUTH_ALIAS_DOMAIN}`;

const clientReady = /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(SUPABASE_URL) &&
  SUPABASE_ANON_KEY && !SUPABASE_ANON_KEY.includes('PASTE_');
const supabase = clientReady ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

const $ = (selector) => document.querySelector(selector);
const modal = $('#authModal');
const signupForm = $('#signupForm');
const loginForm = $('#loginForm');
const message = $('#authMessage');

function showMessage(text, isError = false) {
  message.textContent = text;
  message.classList.toggle('error', isError);
}

function openAuth(tab = 'signup') {
  modal.hidden = false;
  document.body.style.overflow = 'hidden';
  setTab(tab);
}

function closeAuth() {
  modal.hidden = true;
  document.body.style.overflow = '';
}

function setTab(tab) {
  const signup = tab === 'signup';
  signupForm.hidden = !signup;
  loginForm.hidden = signup;
  document.querySelectorAll('[data-auth-tab]').forEach(button => {
    button.classList.toggle('active', button.dataset.authTab === tab);
  });
  $('#authTitle').textContent = signup ? 'Your preparation, your progress.' : 'Welcome back.';
  showMessage(
    clientReady
      ? ''
      : 'Authentication is not connected. Add your Supabase Project URL and public key to supabase-config.js.',
    !clientReady
  );
}

function setSignedIn(user, profile) {
  $('#authOpenBtn').hidden = Boolean(user);
  $('#studentBadge').hidden = !user;
  $('#logoutBtn').hidden = !user;

  if (user) {
    const display = profile?.full_name || profile?.display_name || profile?.username || 'Student';
    $('#studentBadge').textContent = 'Hi, ' + display;
    $('#studentBadge').title = profile?.target_exam ? 'Target: ' + profile.target_exam : '';
    closeAuth();
  } else {
    $('#studentBadge').textContent = '';
  }

  window.dispatchEvent(new CustomEvent('axomprep:authchange', { detail: { user, profile } }));
}

async function loadProfile(user) {
  const { data, error } = await supabase
    .from('profiles')
    .select('full_name,display_name,username,target_exam,phone')
    .eq('id', user.id)
    .maybeSingle();

  if (error) console.warn('Profile lookup:', error.message);
  setSignedIn(user, data || null);
}

function friendlyError(error) {
  const text = error?.message || 'Something went wrong. Please try again.';
  if (/profiles_username_lower_unique|duplicate key/i.test(text)) {
    return 'That username is already taken. Please choose another.';
  }
  if (/invalid login credentials/i.test(text)) {
    return 'Username or password is incorrect.';
  }
  if (/email not confirmed/i.test(text)) {
    return 'Email confirmation is enabled in Supabase. Disable it for username-only accounts.';
  }
  if (/email address/i.test(text) && /invalid/i.test(text)) {
    return 'Supabase rejected the generated login alias. Contact support or check the project authentication settings.';
  }
  return text;
}

$('#authOpenBtn').addEventListener('click', () => openAuth('signup'));
$('#authCloseBtn').addEventListener('click', closeAuth);
modal.addEventListener('click', event => { if (event.target === modal) closeAuth(); });
document.addEventListener('keydown', event => { if (event.key === 'Escape' && !modal.hidden) closeAuth(); });
document.querySelectorAll('[data-auth-tab]').forEach(button => {
  button.addEventListener('click', () => setTab(button.dataset.authTab));
});

$('#logoutBtn').addEventListener('click', async () => {
  if (!supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) return showMessage(friendlyError(error), true);
  setSignedIn(null);
});

signupForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (!supabase) return setTab('signup');

  const values = Object.fromEntries(new FormData(signupForm));
  const username = values.username.trim().toLowerCase();

  if (values.password !== values.confirm_password) {
    return showMessage('The passwords do not match.', true);
  }
  if (!/^[a-z0-9_]{3,24}$/.test(username)) {
    return showMessage('Use 3–24 letters, numbers or underscores for the username.', true);
  }

  const submit = signupForm.querySelector('button[type=submit]');
  submit.disabled = true;
  showMessage('Creating your account…');

  const { data, error } = await supabase.auth.signUp({
    email: authEmailFor(username),
    password: values.password,
    options: {
      data: {
        full_name: values.full_name.trim(),
        username,
        target_exam: values.target_exam,
        phone: values.phone.trim() || null,
        contact_email: values.email.trim() || null
      }
    }
  });

  submit.disabled = false;
  if (error) return showMessage(friendlyError(error), true);

  if (data.session) {
    await loadProfile(data.user);
    showMessage('Account created successfully. Welcome to AxomPrep!');
    signupForm.reset();
  } else {
    showMessage(
      'Account created, but Supabase email confirmation is still enabled. Disable Confirm email in Authentication → Providers → Email, then try again.',
      true
    );
  }
});

loginForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (!supabase) return setTab('login');

  const values = Object.fromEntries(new FormData(loginForm));
  const username = values.username.trim().toLowerCase();

  if (!/^[a-z0-9_]{3,24}$/.test(username)) {
    return showMessage('Enter a valid username (3–24 letters, numbers or underscores).', true);
  }

  const submit = loginForm.querySelector('button[type=submit]');
  submit.disabled = true;
  showMessage('Logging in…');

  const { data, error } = await supabase.auth.signInWithPassword({
    email: authEmailFor(username),
    password: values.password
  });

  submit.disabled = false;
  if (error) return showMessage(friendlyError(error), true);

  await loadProfile(data.user);
  showMessage('You are logged in.');
  loginForm.reset();
});

if (supabase) {
  supabase.auth.onAuthStateChange((_event, session) => {
    if (session?.user) queueMicrotask(() => loadProfile(session.user));
    else setSignedIn(null);
  });
  supabase.auth.getSession().then(({ data }) => {
    if (data.session?.user) loadProfile(data.session.user);
    else setSignedIn(null);
  });
}

window.axomAuth = {
  getClient: () => supabase,
  getUser: async () => (supabase ? (await supabase.auth.getUser()).data.user : null)
};
