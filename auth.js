'use strict';
(() => {
  const config = window.AXOMPREP_SUPABASE || {};
  const ready = Boolean(config.url && config.anonKey && window.supabase && window.supabase.createClient);
  const client = ready ? window.supabase.createClient(config.url, config.anonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  }) : null;
  const exams = [['adre3','ADRE Grade III'],['adre4','ADRE Grade IV'],['assam-police','Assam Police'],['apsc','APSC'],['assam-tet','Assam TET'],['other','Other']];
  const languages = [['english','English'],['assamese','Assamese'],['hindi','Hindi']];
  const esc = v => String(v || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const options = (items, selected) => items.map(x => '<option value="' + x[0] + '"' + (selected === x[0] ? ' selected' : '') + '>' + x[1] + '</option>').join('');

  function mount() {
    const actions = document.querySelector('.top-actions');
    if (!actions || document.getElementById('axomAccountButton')) return;
    const button = document.createElement('button');
    button.id = 'axomAccountButton'; button.type = 'button';
    button.className = 'btn btn-nav axom-account-button'; button.textContent = 'Sign in';
    actions.insertBefore(button, actions.firstChild);

    const root = document.createElement('div');
    root.innerHTML = '<div class="axom-auth-backdrop" id="axomAuthBackdrop" hidden>' +
      '<section class="axom-auth-dialog" role="dialog" aria-modal="true" aria-labelledby="axomAuthTitle">' +
      '<button class="axom-auth-close" type="button" aria-label="Close">×</button>' +
      '<div class="axom-auth-brand">A<span>xomPrep</span></div><p class="axom-auth-eyebrow">YOUR PERSONAL STUDY SPACE</p>' +
      '<h2 id="axomAuthTitle">Welcome to AxomPrep</h2><p class="axom-auth-subtitle">Sign in to manage your student profile.</p>' +
      '<div class="axom-auth-tabs"><button type="button" data-auth-tab="login" class="active">Sign in</button><button type="button" data-auth-tab="signup">Create account</button></div>' +
      '<form id="axomLoginForm" class="axom-auth-form"><label>Email address<input name="email" type="email" autocomplete="email" required maxlength="254"></label>' +
      '<label>Password<input name="password" type="password" autocomplete="current-password" required minlength="8"></label>' +
      '<button class="axom-auth-submit" type="submit">Sign in securely</button><button class="axom-auth-link" id="axomForgotPassword" type="button">Forgot password?</button></form>' +
      '<form id="axomSignupForm" class="axom-auth-form" hidden>' +
      '<label>Full name<input name="full_name" type="text" autocomplete="name" required maxlength="80"></label>' +
      '<label>Preferred examination<select name="preferred_exam" required><option value="">Choose your exam</option>' + options(exams) + '</select></label>' +
      '<label>Preferred language<select name="preferred_language" required>' + options(languages,'english') + '</select></label>' +
      '<label>Phone number <span class="axom-optional">(optional)</span><input name="phone" type="tel" autocomplete="tel" inputmode="tel" maxlength="20" placeholder="Your phone number"></label>' +
      '<label>Email address<input name="email" type="email" autocomplete="email" required maxlength="254"></label>' +
      '<label>Password <span class="axom-optional">(minimum 8 characters)</span><input name="password" type="password" autocomplete="new-password" required minlength="8"></label>' +
      '<button class="axom-auth-submit" type="submit">Create my account</button><p class="axom-auth-legal">Your phone number is optional.</p></form>' +
      '<form id="axomResetForm" class="axom-auth-form" hidden><label>New password<input name="password" type="password" autocomplete="new-password" required minlength="8"></label><button class="axom-auth-submit" type="submit">Update password</button></form>' +
      '<div id="axomProfilePanel" hidden><div class="axom-profile-avatar" id="axomProfileAvatar">A</div><h3 id="axomProfileName"></h3><p id="axomProfileEmail" class="axom-profile-email"></p>' +
      '<form id="axomProfileForm" class="axom-auth-form"><label>Full name<input name="full_name" required maxlength="80"></label>' +
      '<label>Preferred examination<select name="preferred_exam" required>' + options(exams) + '</select></label>' +
      '<label>Preferred language<select name="preferred_language" required>' + options(languages,'english') + '</select></label>' +
      '<label>Phone number <span class="axom-optional">(optional)</span><input name="phone" type="tel" maxlength="20" inputmode="tel"></label>' +
      '<button class="axom-auth-submit" type="submit">Save profile</button></form><button class="axom-auth-signout" id="axomSignOut" type="button">Sign out</button></div>' +
      '<p class="axom-auth-status" id="axomAuthStatus" role="status" aria-live="polite"></p>' +
      '<p class="axom-auth-setup" id="axomAuthSetup" hidden>Account sign-in is not configured yet. The site owner must connect a Supabase project and add its public project URL and anon key.</p></section></div>';
    document.body.appendChild(root);

    const backdrop = document.getElementById('axomAuthBackdrop');
    const status = document.getElementById('axomAuthStatus');
    const login = document.getElementById('axomLoginForm');
    const signup = document.getElementById('axomSignupForm');
    const resetForm = document.getElementById('axomResetForm');
    const profilePanel = document.getElementById('axomProfilePanel');
    const setup = document.getElementById('axomAuthSetup');
    const tabs = Array.from(root.querySelectorAll('[data-auth-tab]'));
    let currentUser = null;
    function say(text, error) { status.textContent = text; status.classList.toggle('is-error', Boolean(error)); }
    function tab(name) {
      login.hidden = name !== 'login'; signup.hidden = name !== 'signup'; resetForm.hidden = true; profilePanel.hidden = true;
      tabs.forEach(t => t.classList.toggle('active', t.dataset.authTab === name));
      document.getElementById('axomAuthTitle').textContent = name === 'login' ? 'Welcome back' : 'Create your student account';
      document.querySelector('.axom-auth-subtitle').textContent = name === 'login' ? 'Sign in to continue your preparation.' : 'Set up your personal learning profile.';
      say('');
    }
    function showProfile(user, data) {
      currentUser = user; login.hidden = true; signup.hidden = true; resetForm.hidden = true; profilePanel.hidden = false;
      tabs.forEach(t => t.classList.remove('active'));
      document.getElementById('axomAuthTitle').textContent = 'Your student profile';
      document.querySelector('.axom-auth-subtitle').textContent = 'Update your details whenever you need.';
      const name = data.full_name || user.user_metadata.full_name || 'AxomPrep student';
      document.getElementById('axomProfileName').textContent = name;
      document.getElementById('axomProfileEmail').textContent = user.email || '';
      document.getElementById('axomProfileAvatar').textContent = name.trim().charAt(0).toUpperCase();
      const form = document.getElementById('axomProfileForm');
      form.elements.full_name.value = data.full_name || user.user_metadata.full_name || '';
      form.elements.preferred_exam.value = data.preferred_exam || user.user_metadata.preferred_exam || '';
      form.elements.preferred_language.value = data.preferred_language || user.user_metadata.preferred_language || 'english';
      form.elements.phone.value = data.phone || user.user_metadata.phone || '';
      setup.hidden = true;
    }
    async function loadProfile(user) {
      const result = await client.from('profiles').select('full_name,preferred_exam,preferred_language,phone').eq('id',user.id).maybeSingle();
      if (result.error) console.error('AxomPrep profile load:', result.error.message);
      showProfile(user, result.data || {});
    }
    function open() {
      backdrop.hidden = false; document.body.classList.add('axom-auth-open');
      setup.hidden = ready;
      if (currentUser) loadProfile(currentUser); else tab('login');
      root.querySelector('.axom-auth-close').focus();
    }
    function close() { backdrop.hidden = true; document.body.classList.remove('axom-auth-open'); button.focus(); }
    button.addEventListener('click', open);
    root.querySelector('.axom-auth-close').addEventListener('click', close);
    backdrop.addEventListener('click', e => { if (e.target === backdrop) close(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !backdrop.hidden) close(); });
    tabs.forEach(t => t.addEventListener('click', () => tab(t.dataset.authTab)));

    login.addEventListener('submit', async e => {
      e.preventDefault();
      if (!ready) return say('Supabase project settings have not been added yet.', true);
      const data = new FormData(login), submit = login.querySelector('[type=submit]');
      submit.disabled = true; say('Signing you in…');
      const result = await client.auth.signInWithPassword({email:data.get('email').trim(),password:data.get('password')});
      submit.disabled = false;
      if (result.error) return say(result.error.message, true);
      say('Signed in successfully.');
    });
    signup.addEventListener('submit', async e => {
      e.preventDefault();
      if (!ready) return say('Supabase project settings have not been added yet.', true);
      const data = new FormData(signup), submit = signup.querySelector('[type=submit]');
      submit.disabled = true; say('Creating your account…');
      const result = await client.auth.signUp({
        email:data.get('email').trim(), password:data.get('password'),
        options:{emailRedirectTo:window.location.origin+window.location.pathname,
          data:{full_name:data.get('full_name').trim(),preferred_exam:data.get('preferred_exam'),
            preferred_language:data.get('preferred_language'),phone:data.get('phone').trim()||null}}
      });
      submit.disabled = false;
      if (result.error) return say(result.error.message, true);
      signup.reset(); tab('login');
      say('Account created. Check your email to verify your address, then sign in.');
    });
    resetForm.addEventListener('submit', async e => {
      e.preventDefault();
      if (!ready) return say('Supabase project settings have not been added yet.', true);
      const password = new FormData(resetForm).get('password');
      const result = await client.auth.updateUser({password});
      if (result.error) return say(result.error.message, true);
      resetForm.reset(); tab('login'); say('Password updated. You can now sign in.');
    });
    document.getElementById('axomForgotPassword').addEventListener('click', async () => {
      if (!ready) return say('Supabase project settings have not been added yet.', true);
      const email = login.elements.email.value.trim();
      if (!email) return say('Enter your email address first.', true);
      const result = await client.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin+window.location.pathname});
      say(result.error ? result.error.message : 'If an account exists for that email, a password-reset link has been sent.', Boolean(result.error));
    });
    document.getElementById('axomProfileForm').addEventListener('submit', async e => {
      e.preventDefault(); if (!ready || !currentUser) return;
      const data = new FormData(e.currentTarget);
      const profile = {id:currentUser.id,full_name:data.get('full_name').trim(),preferred_exam:data.get('preferred_exam'),
        preferred_language:data.get('preferred_language'),phone:data.get('phone').trim()||null,updated_at:new Date().toISOString()};
      const result = await client.from('profiles').upsert(profile);
      if (result.error) return say(result.error.message,true);
      showProfile(currentUser,profile); say('Your profile has been updated.');
    });
    document.getElementById('axomSignOut').addEventListener('click', async () => {
      const result = await client.auth.signOut();
      if (result.error) return say(result.error.message,true);
      currentUser = null; button.textContent = 'Sign in'; tab('login'); say('You have signed out.');
    });
    if (!ready) { setup.hidden = false; return; }
    client.auth.onAuthStateChange((event,session) => {
      currentUser = session && session.user ? session.user : null;
      if (event === 'PASSWORD_RECOVERY') {
        backdrop.hidden = false; document.body.classList.add('axom-auth-open');
        login.hidden = true; signup.hidden = true; profilePanel.hidden = true; resetForm.hidden = false;
        tabs.forEach(t => t.classList.remove('active'));
        document.getElementById('axomAuthTitle').textContent = 'Choose a new password';
        document.querySelector('.axom-auth-subtitle').textContent = 'Use at least 8 characters for your new password.';
        setup.hidden = true; say('Enter your new password below.');
        return;
      }
      button.textContent = currentUser ? (currentUser.user_metadata.full_name || currentUser.email.split('@')[0] || 'My account') : 'Sign in';
      if (currentUser && !backdrop.hidden) loadProfile(currentUser);
      if (!currentUser && event === 'SIGNED_OUT' && !backdrop.hidden) tab('login');
    });
    client.auth.getSession().then(({data}) => {
      currentUser = data.session ? data.session.user : null;
      button.textContent = currentUser ? (currentUser.user_metadata.full_name || currentUser.email.split('@')[0] || 'My account') : 'Sign in';
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',mount,{once:true}); else mount();
})();