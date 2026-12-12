// The account page: Google sign-in, license requests and, for staff, approvals.
(() => {
  const config = window.BIOSMART_ACCOUNT;
  const $ = (id) => document.getElementById(id);
  const STORE = 'biosmart-token';
  // The sign-in is kept for as long as it is valid (Google sign-ins last about an hour, email sign-ins 7 days),
  // so other tabs and later visits know you are signed in. Sign out removes it.
  const EXP = 'biosmart-token-exp';
  const forget = () => { for (const k of [STORE, EXP, 'biosmart-user']) { localStorage.removeItem(k); sessionStorage.removeItem(k); } };
  const remember = (value) => {
    let expires = Date.now() + 3_600_000;
    if (value.startsWith('sess_')) expires = Date.now() + 7 * 86_400_000 - 3_600_000;
    else { try { expires = JSON.parse(atob(value.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp * 1000; } catch { /* keeps the one hour */ } }
    localStorage.setItem(STORE, value);
    localStorage.setItem(EXP, String(expires));
  };
  let token = localStorage.getItem(STORE);
  if (token && Number(localStorage.getItem(EXP) || 0) && Number(localStorage.getItem(EXP)) <= Date.now()) { forget(); token = null; }

  // The Arabic pages (lang="ar") show customer text in Arabic; the staff panel stays in English.
  const AR = document.documentElement.lang === 'ar';
  const WORDS = {
    'Something went wrong. Please try again.': 'حدث خطأ ما. حاول مرة أخرى.',
    'Waiting for approval': 'بانتظار الموافقة', 'Key ready': 'المفتاح جاهز', 'Not approved': 'لم تتم الموافقة',
    'Copy key': 'نسخ المفتاح', 'Copied': 'تم النسخ',
    'Paste it under Settings > License.': 'الصقه في Settings > License.',
    'No requests yet.': 'لا توجد طلبات بعد.',
    'Your key is ready below.': 'مفتاحك جاهز في الأسفل.',
    'Request received. We will approve it and your key will appear here.': 'استلمنا طلبك. سنوافق عليه ويظهر مفتاحك هنا.',
    'Sign in to your account': 'تسجيل الدخول إلى حسابك', 'Create your account': 'إنشاء حسابك', 'Verify your email': 'تأكيد بريدك الإلكتروني',
    'Reset your password': 'إعادة تعيين كلمة المرور', 'Choose a new password': 'اختر كلمة مرور جديدة',
    'Your BioSMART account': 'حسابك في BioSMART',
    'Get your Free license key, ask for a Pro plan and find your keys again.': 'احصل على مفتاح الترخيص المجاني، واطلب باقة Pro، وارجع إلى مفاتيحك في أي وقت.',
    'Google sign-in could not load. Check your internet connection.': 'تعذّر تحميل تسجيل الدخول عبر Google. تحقق من اتصالك بالإنترنت.',
  };
  const t = (text) => (AR && WORDS[text]) || text;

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
    if (!response.ok) throw new Error(data.error || t('Something went wrong. Please try again.'));
    return data;
  }

  // A saved sign-in hides the login form until it is checked (see the first script in the page), so it does not flash.
  const reveal = () => document.documentElement.classList.remove('has-token');

  function signOut() {
    reveal();
    token = null;
    forget();
    $('signedIn').hidden = true;
    $('signedOut').hidden = false;
  }

  const STATUS = { pending: 'Waiting for approval', issued: 'Key ready', rejected: 'Not approved' };

  function card(request, forStaff) {
    const box = el('div', { className: 'box req' },
      el('div', { className: 'reqhead' },
        el('b', { textContent: `${request.planName} · ${request.installationId}` }),
        el('span', { className: `badge ${request.status}`, textContent: t(STATUS[request.status]) })),
      el('p', { textContent: [request.company, forStaff ? request.email : null, forStaff ? request.phone : null, request.createdAt.slice(0, 10)].filter(Boolean).join(' · ') }),
      forStaff && request.note ? el('p', { textContent: request.note }) : null);
    if (request.key) {
      const copy = el('button', { type: 'button', className: 'btn s', textContent: t('Copy key') });
      copy.onclick = async () => { await navigator.clipboard.writeText(request.key); copy.textContent = t('Copied'); };
      box.append(el('code', { className: 'key', textContent: request.key }),
        el('p', { textContent: request.expires ? (AR ? `صالح حتى ${request.expires}. ` : `Valid until ${request.expires}. `) + t('Paste it under Settings > License.') : t('Paste it under Settings > License.') }), copy);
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
    // Remembered for this tab, so the other pages can say who is signed in.
    localStorage.setItem('biosmart-user', JSON.stringify({ name: me.user.name, email: me.user.email, isAdmin: me.user.isAdmin }));
    reveal();
    $('signedOut').hidden = true;
    $('signedIn').hidden = false;
    $('who').textContent = AR ? `تم تسجيل الدخول: ${me.user.name} (${me.user.email})` : `Signed in as ${me.user.name} (${me.user.email})`;
    $('who').dir = 'auto';
    $('mine').replaceChildren(...(me.requests.length ? me.requests.map((r) => card(r, false)) : [el('p', { className: 'note', textContent: t('No requests yet.') })]));
    $('admin').hidden = !me.user.isAdmin;
    // The staff panel has a side menu and needs the full width; the customer view stays narrow.
    document.querySelector('#signedIn .wrap').classList.toggle('narrow', !me.user.isAdmin);
    $('signedIn').classList.toggle('staffview', me.user.isAdmin);
    // Staff work in the panel; the request form and "my keys" are for customers.
    const own = [$('requestForm').closest('.box'), $('mine'), $('mine').previousElementSibling];
    own.forEach((node) => { node.style.display = me.user.isAdmin ? 'none' : ''; });
    document.querySelector('#signedIn h2').textContent = me.user.isAdmin ? 'BioSMART staff' : t('Your BioSMART account');
    document.querySelector('#signedIn .sub').textContent = me.user.isAdmin ? 'Approve requests, create license keys and see your customers.' : t('Get your Free license key, ask for a Pro plan and find your keys again.');
    if (me.user.isAdmin) await loadStaff(me.canSign);
  }

  // ---------------------------------------------------------------- staff panel

  let staff = { requests: [], customers: [], downloads: [] };
  const endsIn = (r) => (r.expires ? Math.round((Date.parse(r.expires) - Date.now()) / 86400000) : null);

  async function loadStaff(canSign) {
    // The downloads list needs the newest service; if it is not there yet, the rest of the panel still works.
    const [all, people, saved] = await Promise.all([api('/api/admin/requests'), api('/api/admin/customers'), api('/api/admin/downloads').catch(() => ({ downloads: [] }))]);
    staff = { requests: all.requests, customers: people.customers, downloads: saved.downloads };
    document.querySelectorAll('.signs').forEach((n) => { n.hidden = !canSign; });
    document.querySelectorAll('.pastes').forEach((n) => { n.hidden = canSign; });
    $('keyForm').elements.key.required = !canSign;
    const issued = staff.requests.filter((r) => r.status === 'issued');
    const stat = (value, label) => el('div', { className: 'stat' }, el('b', { textContent: value }), el('span', { textContent: label }));
    $('stats').replaceChildren(
      stat(staff.customers.length, 'Customers'),
      stat(staff.downloads.length, 'Downloads'),
      stat(staff.requests.filter((r) => r.status === 'pending').length, 'Waiting'),
      stat(issued.length, 'Keys issued'),
      stat(issued.filter((r) => endsIn(r) !== null && endsIn(r) <= 60).length, 'Ending soon'));
    const open = staff.requests.filter((r) => r.status === 'pending');
    $('all').replaceChildren(...(open.length ? open.map((r) => card(r, true)) : [el('p', { className: 'note', textContent: 'No requests waiting.' })]));
    const waiting = staff.requests.filter((r) => r.status === 'pending').length;
    $('navWaiting').textContent = waiting;
    $('navWaiting').hidden = waiting === 0;
    drawKeys();
    drawCustomers();
    drawDownloads();
    drawResets();
  }

  const matches = (query, ...values) => values.join(' ').toLowerCase().includes(query.trim().toLowerCase());
  const shownKeys = () => staff.requests.filter((r) => r.status === 'issued'
    && matches($('searchKeys').value, r.company, r.installationId, r.email, r.note)
    && (!$('expiring').checked || (endsIn(r) !== null && endsIn(r) <= 60)));
  const shownCustomers = () => staff.customers.filter((c) => matches($('searchCustomers').value, c.name, c.email)).map((c) => {
    const own = staff.requests.filter((r) => r.email === c.email);
    return { ...c, company: [...new Set(own.map((r) => r.company))].join(', '), plans: own.filter((r) => r.status === 'issued').map((r) => r.planName).join(', ') };
  });
  const rows = (id, list, cells) => $(id).replaceChildren(...list.map((item) => el('tr', {}, ...cells(item).map((c) => el('td', {}, c)))));

  function drawKeys() {
    rows('keyRows', shownKeys(), (r) => {
      const copy = el('button', { type: 'button', className: 'btn s small', textContent: 'Copy key' });
      copy.onclick = async () => { await navigator.clipboard.writeText(r.key); copy.textContent = 'Copied'; };
      return [r.company, r.installationId, r.planName, r.expires ?? 'Never', copy];
    });
  }
  const shownDownloads = () => staff.downloads.filter((d) => matches($('searchDownloads').value, d.name, d.company, d.email, d.phone));
  function drawDownloads() {
    rows('downloadRows', shownDownloads(), (d) => [d.at.slice(0, 16).replace('T', ' '), d.name, d.company, d.email, d.phone, d.language === 'ar' ? 'Arabic' : 'English']);
  }
  function drawCustomers() {
    rows('customerRows', shownCustomers(), (c) => [c.name, c.email, c.joined.slice(0, 10), c.company, c.plans]);
  }

  function exportCsv(name, header, list) {
    // A leading = + - @ would be run as a formula by Excel, so it is made plain text.
    const cell = (v) => `"${String(v ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
    const csv = [header, ...list].map((row) => row.map(cell).join(',')).join('\r\n');
    const link = el('a', { href: URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' })), download: name });
    link.click();
    URL.revokeObjectURL(link.href);
  }

  $('searchKeys').oninput = drawKeys;
  $('expiring').onchange = drawKeys;
  $('searchCustomers').oninput = drawCustomers;
  $('searchDownloads').oninput = drawDownloads;

  // Password reset: a customer's challenge code in, a signed reset code out.
  let resetMade = null;
  let lookedAt = '';
  async function lookAtChallenge() {
    const challenge = $('chal').value.trim();
    $('resetErr').hidden = true; $('resetOut').hidden = true;
    if (challenge.length < 20) { $('resetInfo').hidden = true; $('resetGo').hidden = true; return; }
    if (challenge === lookedAt) return;
    lookedAt = challenge;
    try {
      const r = await api('/api/admin/reset/look', { challenge });
      $('resetInfo').replaceChildren(el('div', {}, el('b', { textContent: 'Installation ' }), r.installationId),
        el('div', {}, el('b', { textContent: 'Customer ' }), r.customer || 'Not in your issued keys. Make sure this person is who they say they are.'),
        el('div', {}, el('b', { textContent: 'Valid for ' }), `${r.minutesLeft} more minutes, one use only`));
      $('resetInfo').className = r.customer ? 'msg ok' : 'msg bad';
      $('resetInfo').hidden = false; $('resetGo').hidden = false;
    } catch (err) {
      $('resetInfo').hidden = true; $('resetGo').hidden = true;
      $('resetErr').textContent = err.message; $('resetErr').hidden = false;
    }
  }
  async function drawResets() {
    const { resets } = await api('/api/admin/resets').catch(() => ({ resets: [] }));
    rows('resetRows', resets, (r) => [r.at.slice(0, 16).replace('T', ' '), r.customer || '-', r.installationId, r.note, r.by]);
  }
  $('chal').oninput = lookAtChallenge;
  $('resetGo').onclick = async () => {
    $('resetErr').hidden = true;
    try {
      resetMade = await api('/api/admin/reset/code', { challenge: $('chal').value.trim(), note: $('resetNote').value });
      $('resetCode').textContent = resetMade.code;
      $('resetOut').hidden = false;
      drawResets();
    } catch (err) { $('resetErr').textContent = err.message; $('resetErr').hidden = false; }
  };
  const copyText = async (button, text) => { await navigator.clipboard.writeText(text); const old = button.textContent; button.textContent = 'Copied'; setTimeout(() => { button.textContent = old; }, 1500); };
  $('resetCopy').onclick = (e) => copyText(e.target, resetMade.code);
  $('resetCopyMsg').onclick = (e) => copyText(e.target, `Your BioSMART password reset code:

${resetMade.code}

On the BioSMART sign-in page choose "Forgot password?", then "Ask BioSMART support". Enter your username, paste this code, and choose a new password. The code works once and only on that PC.`);
  $('exportDownloads').onclick = () => exportCsv('biosmart-downloads.csv', ['Date', 'Name', 'Company', 'Email', 'Phone', 'Page'],
    shownDownloads().map((d) => [d.at, d.name, d.company, d.email, d.phone, d.language === 'ar' ? 'Arabic' : 'English']));
  $('exportKeys').onclick = () => exportCsv('biosmart-keys.csv', ['Company', 'Installation ID', 'Plan', 'Valid until', 'Email', 'Phone', 'Note', 'Key'],
    shownKeys().map((r) => [r.company, r.installationId, r.planName, r.expires ?? 'Never', r.email, r.phone, r.note, r.key]));
  $('exportCustomers').onclick = () => exportCsv('biosmart-customers.csv', ['Name', 'Email', 'Joined', 'Company', 'Plans'],
    shownCustomers().map((c) => [c.name, c.email, c.joined.slice(0, 10), c.company, c.plans]));
  document.querySelectorAll('[data-tab]').forEach((tab) => tab.addEventListener('click', () => {
    // Pages differ in height; keep the view where it was so the menu does not jump.
    const y = window.scrollY;
    document.querySelectorAll('[data-tab]').forEach((t) => { t.setAttribute('aria-selected', t === tab); $(t.dataset.tab).hidden = t !== tab; });
    window.scrollTo(0, y);
  }));
  // "Valid until" starts as one year from today, and goes back to that after a key is made.
  const oneYear = () => { const d = new Date(); d.setFullYear(d.getFullYear() + 1); return d.toISOString().slice(0, 10); };
  const untilInput = $('keyForm').elements.expires;
  const neverBox = $('keyForm').elements.never;
  untilInput.defaultValue = oneYear();
  untilInput.value = untilInput.defaultValue;
  neverBox.addEventListener('change', () => { untilInput.disabled = neverBox.checked; });
  $('keyForm').addEventListener('reset', () => setTimeout(() => { untilInput.disabled = false; untilInput.value = oneYear(); }));
  $('keyForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.target;
    const button = form.querySelector('button[type=submit]');
    button.disabled = true;
    try {
      const data = Object.fromEntries(new FormData(form));
      if (data.never) data.expires = 'never';
      const made = await api('/api/admin/keys', data);
      showError('');
      $('newKey').replaceChildren(card(made, false));
      form.reset();
      await load();
    } catch (err) {
      showError(err.message);
    }
    button.disabled = false;
  });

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
    $('title').textContent = t(TITLES[id]);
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
    remember(token);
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
      $('sent').textContent = request.status === 'issued' ? t('Your key is ready below.') : t('Request received. We will approve it and your key will appear here.');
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
    reveal();
    $('notReady').hidden = false;
    return;
  }
  // Until the service can send codes, say so above the email form.
  fetch(config.api + '/api/config').then((r) => r.json()).then((c) => { $('emailSoon').hidden = c.emailEnabled; }).catch(() => {});
  if (token) load().catch((err) => { reveal(); showError(err.message); });
  else reveal();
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
        remember(token);
        load().catch((err) => showError(err.message));
      },
    });
    google.accounts.id.renderButton($('googleButton'), { theme: 'outline', size: 'large', text: 'continue_with' });
  };
  script.onerror = () => showError(t('Google sign-in could not load. Check your internet connection.'));
  document.head.append(script);
})();
