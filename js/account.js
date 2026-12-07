// The account page: Google sign-in, license requests and, for staff, approvals.
(() => {
  const config = window.BIOSMART_ACCOUNT;
  const $ = (id) => document.getElementById(id);
  const STORE = 'biosmart-token';
  let token = sessionStorage.getItem(STORE);

  // Everything shown is added as text, never as HTML, because customers type some of it.
  const el = (tag, props = {}, ...children) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children.filter((c) => c !== null && c !== undefined));
    return node;
  };

  function showError(message) {
    $('error').textContent = message;
    $('error').hidden = !message;
  }

  async function api(path, body) {
    const response = await fetch(config.api + path, {
      method: body ? 'POST' : 'GET',
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await response.json().catch(() => ({}));
    if (response.status === 401 && !path.startsWith('/api/auth/')) signOut();
    if (!response.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
    return data;
  }

  function signOut() {
    token = null;
    sessionStorage.removeItem(STORE);
    $('signedIn').hidden = true;
    $('signedOut').hidden = false;
  }

  const STATUS = { pending: 'Waiting for approval', issued: 'Key ready', rejected: 'Not approved' };

  function card(request, forStaff) {
    const box = el('div', { className: 'box req' },
      el('div', { className: 'reqhead' },
        el('b', { textContent: `${request.planName} · ${request.installationId}` }),
        el('span', { className: `badge ${request.status}`, textContent: STATUS[request.status] })),
      el('p', { textContent: [request.company, forStaff ? request.email : null, forStaff ? request.phone : null, request.createdAt.slice(0, 10)].filter(Boolean).join(' · ') }),
      forStaff && request.note ? el('p', { textContent: request.note }) : null);
    if (request.key) {
      const copy = el('button', { type: 'button', className: 'btn s', textContent: 'Copy key' });
      copy.onclick = async () => { await navigator.clipboard.writeText(request.key); copy.textContent = 'Copied'; };
      box.append(el('code', { className: 'key', textContent: request.key }),
        el('p', { textContent: request.expires ? `Valid until ${request.expires}. Paste it under Settings > License.` : 'Paste it under Settings > License.' }), copy);
    }
    if (forStaff && request.status === 'pending') {
      const key = el('textarea', { rows: 2, placeholder: 'Paste the key from the License Generator' });
      const approve = el('button', { type: 'button', className: 'btn p', textContent: 'Approve' });
      const reject = el('button', { type: 'button', className: 'btn s', textContent: 'Reject' });
      const decide = (action) => async () => {
        approve.disabled = reject.disabled = true;
        try { await api(`/api/admin/requests/${request.id}`, { action, key: key.value.trim() }); showError(''); await load(); } catch (err) { showError(err.message); approve.disabled = reject.disabled = false; }
      };
      approve.onclick = decide('approve');
      reject.onclick = decide('reject');
      box.append(key, el('div', { className: 'cta' }, approve, reject));
    }
    return box;
  }

  async function load() {
    const me = await api('/api/me');
    $('signedOut').hidden = true;
    $('signedIn').hidden = false;
    $('who').textContent = `Signed in as ${me.user.name} (${me.user.email})`;
    $('mine').replaceChildren(...(me.requests.length ? me.requests.map((r) => card(r, false)) : [el('p', { className: 'note', textContent: 'No requests yet.' })]));
    $('admin').hidden = !me.user.isAdmin;
    if (me.user.isAdmin) {
      const all = await api('/api/admin/requests');
      $('totals').textContent = `${all.customers} customer accounts, ${all.requests.filter((r) => r.status === 'pending').length} requests waiting.`;
      $('all').replaceChildren(...all.requests.map((r) => card(r, true)));
    }
  }

  $('signOut').onclick = async () => {
    window.google?.accounts.id.disableAutoSelect();
    if (token?.startsWith('sess_')) await api('/api/auth/logout', {}).catch(() => {});
    signOut();
  };

  // Email and password: one form shows at a time. The code is only for proving the address is yours.
  const TITLES = { loginForm: 'Sign in to your account', signupForm: 'Create your account', verifyForm: 'Verify your email', forgotForm: 'Reset your password', resetForm: 'Choose a new password' };
  let pendingEmail = '';
  function show(id) {
    Object.keys(TITLES).forEach((form) => { $(form).hidden = form !== id; });
    $('title').textContent = TITLES[id];
    showError('');
  }
  document.querySelectorAll('[data-show]').forEach((button) => button.addEventListener('click', () => show(button.dataset.show)));

  function onSubmit(id, handler) {
    $(id).addEventListener('submit', async (event) => {
      event.preventDefault();
      const form = event.target;
      const button = form.querySelector('button[type=submit]');
      button.disabled = true;
      try {
        showError('');
        await handler(Object.fromEntries(new FormData(form)), form);
      } catch (err) {
        showError(err.message);
      }
      button.disabled = false;
    });
  }
  async function signedInWith({ token: session }, form) {
    token = session;
    sessionStorage.setItem(STORE, token);
    form.reset();
    await load();
  }
  onSubmit('loginForm', async (data, form) => signedInWith(await api('/api/auth/login', data), form));
  onSubmit('signupForm', async (data) => {
    await api('/api/auth/signup', data);
    pendingEmail = data.email;
    $('sentTo').textContent = data.email;
    show('verifyForm');
  });
  onSubmit('verifyForm', async (data, form) => signedInWith(await api('/api/auth/verify', { ...data, email: pendingEmail }), form));
  onSubmit('forgotForm', async (data) => {
    await api('/api/auth/forgot', data);
    pendingEmail = data.email;
    show('resetForm');
  });
  onSubmit('resetForm', async (data, form) => signedInWith(await api('/api/auth/reset', { ...data, email: pendingEmail }), form));

  $('requestForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.target;
    const button = form.querySelector('button');
    button.disabled = true;
    $('sent').hidden = true;
    try {
      const data = Object.fromEntries(new FormData(form));
      const request = await api('/api/requests', data);
      showError('');
      $('sent').textContent = request.status === 'issued' ? 'Your key is ready below.' : 'Request received. We will approve it and your key will appear here.';
      $('sent').hidden = false;
      form.reset();
      if (request.status === 'pending' && config.notifyKey) {
        // An email to the vendor; the request is saved even if this fails.
        fetch('https://api.staticforms.xyz/submit', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ accessKey: config.notifyKey, subject: `BioSMART license request: ${request.planName}`, name: request.company, message: `${request.company} asked for ${request.planName} for ${request.installationId}. Approve it on the account page.` }),
        }).catch(() => {});
      }
      await load();
    } catch (err) {
      showError(err.message);
    }
    button.disabled = false;
  });

  if (!config.api) {
    $('notReady').hidden = false;
    return;
  }
  // Until the service can send codes, say so above the email form.
  fetch(config.api + '/api/config').then((r) => r.json()).then((c) => { $('emailSoon').hidden = c.emailEnabled; }).catch(() => {});
  if (token) load().catch((err) => showError(err.message));
  if (!config.googleClientId) {
    $('notReady').hidden = false;
    return;
  }
  const script = el('script', { src: 'https://accounts.google.com/gsi/client', async: true });
  script.onload = () => {
    google.accounts.id.initialize({
      client_id: config.googleClientId,
      callback: ({ credential }) => {
        token = credential;
        sessionStorage.setItem(STORE, token);
        load().catch((err) => showError(err.message));
      },
    });
    google.accounts.id.renderButton($('googleButton'), { theme: 'outline', size: 'large', text: 'continue_with' });
  };
  script.onerror = () => showError('Google sign-in could not load. Check your internet connection.');
  document.head.append(script);
})();
