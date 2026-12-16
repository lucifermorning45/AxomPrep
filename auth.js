'use strict';
(() => {
  const config = window.AXOMPREP_SUPABASE || {};
  const ready = Boolean(config.url && config.anonKey && window.supabase && window.supabase.createClient);
  const client = ready ? window.supabase.createClient(config.url, config.anonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
  }) : null;
  const exams = [['adre3','ADRE Grade III'],['adre4','ADRE Grade IV'],['assam-police','Assam Police'],['apsc','APSC'],['assam-tet','Assam TET'],['other','Other']];
  const languages = [['english','English'],['assamese','Assamese'],['hindi','Hindi']];
  const options = (items, selected) => items.map(x => '<option value="' + x[0] + '"' + (selected === x[0] ? ' selected' : '') + '>' + x[1] + '</option>').join('');
  const internalEmail = username => username.trim().toLowerCase() + '@login.axomprep.invalid';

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
      '<h2 id="axomAuthTitle">Welcome to AxomPrep</h2><p class="axom-auth-subtitle">Sign in with your username.</p>' +
      '<div class="axom-auth-tabs"><button type="button" data-auth-tab="login" class="active">Sign in</button><button type="button" data-auth-tab="signup">Create account</button></div>' +
      '<form id="axomLoginForm" class="axom-auth-form"><label>Username<input name="username" type="text" autocomplete="username" required minlength="3" maxlength="24" pattern="[A-Za-z0-9_.-]+" autocapitalize="none" spellcheck="false"></label>' +
      '<label>Password<input name="password" type="password" autocomplete="current-password" required minlength="8"></label>' +
      '<button class="axom-auth-submit" type="submit">Sign in securely</button></form>' +
      '<form id="axomSignupForm" class="axom-auth-form" hidden>' +
      '<label>Username <span class="axom-optional">(3–24 letters, numbers, dots, underscores or hyphens)</span><input name="username" type="text" autocomplete="username" required minlength="3" maxlength="24" pattern="[A-Za-z0-9_.-]+" autocapitalize="none" spellcheck="false"></label>' +
      '<label>Password <span class="axom-optional">(minimum 8 characters)</span><input name="password" type="password" autocomplete="new-password" required minlength="8"></label>' +
      '<label>Full name<input name="full_name" type="text" autocomplete="name" required maxlength="80"></label>' +
      '<label>Preferred examination<select name="preferred_exam" required><option value="">Choose your exam</option>' + options(exams) + '</select></label>' +
      '<label>Preferred language<select name="preferred_language" required>' + options(languages,'english') + '</select></label>' +
      '<label>Phone number <span class="axom-optional">(optional)</span><input name="phone" type="tel" autocomplete="tel" inputmode="tel" maxlength="20" placeholder="Your phone number"></label>' +
      '<button class="axom-auth-submit" type="submit">Create my account</button><p class="axom-auth-legal">No email address is required. Keep your password safe. Password recovery needs a separately configured recovery method.</p></form>' +
      '<div id="axomProfilePanel" hidden><div class="axom-profile-avatar" id="axomProfileAvatar">A</div><h3 id="axomProfileName"></h3><p id="axomProfileUsername" class="axom-profile-email"></p>' +
      '<form id="axomProfileForm" class="axom-auth-form"><label>Full name<input name="full_name" required maxlength="80"></label>' +
      '<label>Preferred examination<select name="preferred_exam" required>' + options(exams) + '</select></label>' +
      '<label>Preferred language<select name="preferred_language" required>' + options(languages,'english') + '</select></label>' +
      '<label>Phone number <span class="axom-optional">(optional)</span><input name="phone" type="tel" maxlength="20" inputmode="tel"></label>' +
      '<button class="axom-auth-submit" type="submit">Save profile</button></form><button class="axom-auth-signout" id="axomSignOut" type="button">Sign out</button></div>' +
      '<p class="axom-auth-status" id="axomAuthStatus" role="status" aria-live="polite"></p>' +
      '<p class="axom-auth-setup" id="axomAuthSetup" hidden>Account sign-in is not configured yet. The site owner must deploy the username registration function and connect Supabase.</p></section></div>';
    document.body.appendChild(root);

    const backdrop = document.getElementById('axomAuthBackdrop');
    const status = document.getElementById('axomAuthStatus');
    const login = document.getElementById('axomLoginForm');
    const signup = document.getElementById('axomSignupForm');
    const profilePanel = document.getElementById('axomProfilePanel');
    const setup = document.getElementById('axomAuthSetup');
    const tabs = Array.from(root.querySelectorAll('[data-auth-tab]'));
    let currentUser = null;
    function say(text, error) { status.textContent = text; status.classList.toggle('is-error', Boolean(error)); }
    function tab(name) {
      login.hidden = name !== 'login'; signup.hidden = name !== 'signup'; profilePanel.hidden = true;
      tabs.forEach(t => t.classList.toggle('active', t.dataset.authTab === name));
      document.getElementById('axomAuthTitle').textContent = name === 'login' ? 'Welcome back' : 'Create your student account';
      document.querySelector('.axom-auth-subtitle').textContent = name === 'login' ? 'Sign in with your username.' : 'Choose a username and set up your learning profile.';
      say('');
    }
    function showProfile(user, data) {
      currentUser = user; login.hidden = true; signup.hidden = true; profilePanel.hidden = false;
      tabs.forEach(t => t.classList.remove('active'));
      document.getElementById('axomAuthTitle').textContent = 'Your student profile';
      document.querySelector('.axom-auth-subtitle').textContent = 'Update your details whenever you need.';
      const name = data.full_name || user.user_metadata.full_name || 'AxomPrep student';
      document.getElementById('axomProfileName').textContent = name;
      document.getElementById('axomProfileUsername').textContent = '@' + (data.username || user.user_metadata.username || '');
      document.getElementById('axomProfileAvatar').textContent = name.trim().charAt(0).toUpperCase();
      const form = document.getElementById('axomProfileForm');
      form.elements.full_name.value = data.full_name || user.user_metadata.full_name || '';
      form.elements.preferred_exam.value = data.preferred_exam || user.user_metadata.preferred_exam || '';
      form.elements.preferred_language.value = data.preferred_language || user.user_metadata.preferred_language || 'english';
      form.elements.phone.value = data.phone || user.user_metadata.phone || '';
      setup.hidden = true;
    }
    async function loadProfile(user) {
      const result = await client.from('profiles').select('username,full_name,preferred_exam,preferred_language,phone').eq('id',user.id).maybeSingle();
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
      const username = String(data.get('username')).trim().toLowerCase();
      submit.disabled = true; say('Signing you in…');
      const result = await client.auth.signInWithPassword({email:internalEmail(username),password:data.get('password')});
      submit.disabled = false;
      if (result.error) return say('Username or password is incorrect.', true);
      say('Signed in successfully.');
    });
    signup.addEventListener('submit', async e => {
      e.preventDefault();
      if (!ready) return say('Supabase project settings have not been added yet.', true);
      const data = new FormData(signup), submit = signup.querySelector('[type=submit]');
      submit.disabled = true; say('Creating your account securely…');
      const result = await client.functions.invoke('register-username', {body:{
        username:String(data.get('username')).trim().toLowerCase(),
        password:data.get('password'),
        full_name:String(data.get('full_name')).trim(),
        preferred_exam:data.get('preferred_exam'),
        preferred_language:data.get('preferred_language'),
        phone:String(data.get('phone')).trim() || null
      }});
      if (result.error || !result.data?.ok) {
        submit.disabled = false;
        return say(result.data?.error || 'Could not create this account. Try another username or try again later.', true);
      }
      const signedIn = await client.auth.signInWithPassword({
        email:internalEmail(String(data.get('username')).trim().toLowerCase()),
        password:data.get('password')
      });
      submit.disabled = false;
      if (signedIn.error) return say('Your account was created. Please sign in with your username and password.', true);
      signup.reset(); say('Your account is ready. Welcome to AxomPrep!');
    });
    document.getElementById('axomProfileForm').addEventListener('submit', async e => {
      e.preventDefault(); if (!ready || !currentUser) return;
      const data = new FormData(e.currentTarget);
      const profile = {id:currentUser.id,full_name:String(data.get('full_name')).trim(),preferred_exam:data.get('preferred_exam'),
        preferred_language:data.get('preferred_language'),phone:String(data.get('phone')).trim()||null,updated_at:new Date().toISOString()};
      const result = await client.from('profiles').update(profile).eq('id',currentUser.id);
      if (result.error) return say(result.error.message,true);
      showProfile(currentUser,{...profile,username:currentUser.user_metadata.username}); say('Your profile has been updated.');
    });
    document.getElementById('axomSignOut').addEventListener('click', async () => {
      const result = await client.auth.signOut();
      if (result.error) return say(result.error.message,true);
      currentUser = null; button.textContent = 'Sign in'; tab('login'); say('You have signed out.');
    });
    if (!ready) { setup.hidden = false; return; }
    client.auth.onAuthStateChange((event,session) => {
      currentUser = session && session.user ? session.user : null;
      button.textContent = currentUser ? (currentUser.user_metadata.full_name || currentUser.user_metadata.username || 'My account') : 'Sign in';
      if (currentUser && !backdrop.hidden) loadProfile(currentUser);
      if (!currentUser && event === 'SIGNED_OUT' && !backdrop.hidden) tab('login');
    });
    client.auth.getSession().then(({data}) => {
      currentUser = data.session ? data.session.user : null;
      button.textContent = currentUser ? (currentUser.user_metadata.full_name || currentUser.user_metadata.username || 'My account') : 'Sign in';
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',mount,{once:true}); else mount();
})();