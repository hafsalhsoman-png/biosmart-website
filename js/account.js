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
    'Thank you. We are waiting for the payment to be confirmed. Your key will appear here by itself.': 'شكرًا لك. ننتظر تأكيد الدفع، وسيظهر مفتاحك هنا تلقائيًا.',
    'The payment is not confirmed yet. Your key will appear here once it is; you can close this page and come back.': 'لم يتأكد الدفع بعد. سيظهر مفتاحك هنا فور تأكيده، ويمكنك إغلاق الصفحة والعودة لاحقًا.',
    'The payment page could not load. Check your internet connection and try again.': 'تعذّر تحميل صفحة الدفع. تحقق من اتصالك بالإنترنت وحاول مرة أخرى.',
    'Payment received. Your key is ready below.': 'تم استلام الدفع. مفتاحك جاهز في الأسفل.',
    'Payment received': 'تم استلام الدفع', 'Tell us which installation it is for, and your key is made at once.': 'أخبرنا بالتثبيت المقصود وسيُنشأ مفتاحك فورًا.',
    'Company': 'الشركة', 'Get my key': 'احصل على مفتاحي', 'Renew': 'تجديد', 'one-time': 'دفعة واحدة', 'Refunded': 'تم استرداد المبلغ',
    'Permanent license': 'ترخيص دائم', 'This key never ends. Paste it under Settings > License.': 'هذا المفتاح لا ينتهي. الصقه في Settings > License.',
    'Permanent license, paid. Install BioSMART 3.60.9 or newer, then paste the key under Settings > License. It activates by itself.': 'ترخيص دائم ومدفوع. ثبّت BioSMART 3.60.9 أو أحدث، ثم الصق المفتاح في Settings > License. يُفعَّل تلقائيًا.',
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

  const STATUS = { pending: 'Waiting for approval', issued: 'Key ready', rejected: 'Not approved', refunded: 'Refunded' };

  // Requests that were bought online: their license is permanent, also while the first key still carries a date.
  let bought = new Set();

  function card(request, forStaff) {
    const permanent = bought.has(request.id);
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
        el('p', { textContent: permanent ? t('Permanent license, paid. Install BioSMART 3.60.9 or newer, then paste the key under Settings > License. It activates by itself.') : request.expires ? (AR ? `صالح حتى ${request.expires}. ` : `Valid until ${request.expires}. `) + t('Paste it under Settings > License.') : t('This key never ends. Paste it under Settings > License.') }), copy);
      if (!forStaff && offers().includes(request.plan) && request.expires && !permanent) {
        const renew = el('button', { type: 'button', className: 'btn s', textContent: t('Renew') });
        renew.style.marginInlineStart = '8px';
        renew.onclick = () => openBuy(request);
        box.append(renew);
      }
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

  // ---------------------------------------------------------------- buying online
  // Everything here stays hidden until js/account-config.js has Paddle's token and a price for a plan.

  const PLAN_NAMES = { pro5: 'Pro 5', pro10: 'Pro 10', pro20: 'Pro 20', pro50: 'Pro 50', pro100: 'Pro 100' };
  const sale = (plan) => window.BIOSMART_OFFER(plan);
  const offers = () => Object.keys(PLAN_NAMES).filter((plan) => sale(plan));
  const ORDER = 'biosmart-order';

  function openBuy({ plan, installationId, company }) {
    const form = $('buyForm').elements;
    if (offers().includes(plan)) form.plan.value = plan;
    if (installationId) form.installationId.value = installationId;
    if (company) form.company.value = company;
    $('buyBox').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function setUpBuying() {
    const select = $('buyForm').elements.plan;
    // From a plan on the home page while it is not sold online: the request form opens with that plan.
    const requested = new URLSearchParams(location.search).get('plan');
    if (PLAN_NAMES[requested] && !setUpBuying.done) { $('requestForm').elements.plan.value = requested; $('requestForm').scrollIntoView({ block: 'center' }); }
    setUpBuying.done = true;
    if (select.options.length || !offers().length) return;
    select.append(...offers().map((plan) => el('option', { value: plan, textContent: `${PLAN_NAMES[plan]} · ${sale(plan).price} ${t('one-time')}` })));
    $('buyBox').hidden = false;
    const wanted = new URLSearchParams(location.search).get('buy');
    if (offers().includes(wanted)) openBuy({ plan: wanted });
  }

  // Paddle's own checkout, loaded only when someone buys. It opens over this page; card details go straight to Paddle.
  let paddle = null;
  const loadPaddle = () => (paddle ??= new Promise((resolve, reject) => {
    const script = el('script', { src: 'https://cdn.paddle.com/paddle/v2/paddle.js' });
    script.onload = () => {
      if (config.sales.paddleToken.startsWith('test_')) window.Paddle.Environment.set('sandbox');
      window.Paddle.Initialize({ token: config.sales.paddleToken });
      resolve(window.Paddle);
    };
    script.onerror = () => { paddle = null; script.remove(); reject(new Error(t('The payment page could not load. Check your internet connection and try again.'))); };
    document.head.append(script);
  }));
  // Links in Paddle's own emails open this page with _ptxn; loading Paddle is enough to show that payment.
  if (config.sales?.paddleToken && new URLSearchParams(location.search).has('_ptxn')) loadPaddle().catch((err) => showError(err.message));

  $('buyForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = event.target.querySelector('button');
    button.disabled = true;
    try {
      showError('');
      const data = Object.fromEntries(new FormData(event.target));
      const checkout = (await loadPaddle()).Checkout;
      const { ref } = await api('/api/orders/start', data);
      localStorage.setItem(ORDER, JSON.stringify({ ref, at: Date.now() }));
      checkout.open({
        items: [{ priceId: sale(data.plan).priceId, quantity: 1 }],
        customer: { email: JSON.parse(localStorage.getItem('biosmart-user')).email },
        customData: { ref },
        settings: { displayMode: 'overlay', locale: AR ? 'ar' : 'en', successUrl: `${location.origin}${location.pathname}?paid=1` },
      });
    } catch (err) {
      showError(err.message);
    }
    button.disabled = false;
  });

  // Paid, but we do not know for which installation: ask once.
  function unfinished(order) {
    const id = el('input', { required: true, placeholder: 'BSM-XXXX-XXXX', maxLength: 13, name: 'installationId', autocomplete: 'off' });
    const company = el('input', { required: true, maxLength: 120, name: 'company' });
    const form = el('form', {}, el('label', {}, 'Installation ID *', id), el('label', {}, `${t('Company')} *`, company),
      el('div', { className: 'full' }, el('button', { className: 'btn p', textContent: t('Get my key') })));
    form.onsubmit = async (event) => {
      event.preventDefault();
      const button = form.querySelector('button');
      button.disabled = true;
      try { await api(`/api/orders/${order.id}/finish`, { installationId: id.value, company: company.value }); showError(''); await load(); } catch (err) { showError(err.message); button.disabled = false; }
    };
    return el('div', { className: 'box' }, el('h3', { textContent: `${t('Payment received')}: ${order.planName}` }),
      el('p', { textContent: t('Tell us which installation it is for, and your key is made at once.') }), form);
  }

  // Back from the checkout (Paddle sends buyers to account.html?paid=1): wait for the confirmation, up to two minutes.
  let waitsLeft = 24;
  function followOrder(orders) {
    if (!new URLSearchParams(location.search).has('paid')) return;
    let ref = null;
    try { ref = JSON.parse(localStorage.getItem(ORDER) || 'null')?.ref; } catch { /* nothing saved */ }
    const order = orders.find((o) => ref && o.ref === ref);
    const done = order?.status === 'issued';
    $('orderNote').hidden = false;
    if (done) {
      $('orderNote').textContent = t('Payment received. Your key is ready below.');
      localStorage.removeItem(ORDER);
      history.replaceState(null, '', location.pathname);
      return;
    }
    waitsLeft -= 1;
    $('orderNote').textContent = t(waitsLeft > 0 ? 'Thank you. We are waiting for the payment to be confirmed. Your key will appear here by itself.' : 'The payment is not confirmed yet. Your key will appear here once it is; you can close this page and come back.');
    if (waitsLeft > 0) setTimeout(() => { if (token) load().catch(() => {}); }, 5000);
  }

  // Staff arriving from a plan on the home page: Create key opens with that plan chosen. No payment is involved.
  function openCreate() {
    const plan = new URLSearchParams(location.search).get('create') ?? new URLSearchParams(location.search).get('buy') ?? new URLSearchParams(location.search).get('plan');
    if (!PLAN_NAMES[plan]) return;
    document.querySelector('[data-tab=tabCreate]').click();
    $('keyForm').elements.plan.value = plan;
    history.replaceState(null, '', location.pathname);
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
    bought = new Set((me.orders ?? []).filter((o) => o.status === 'issued').map((o) => o.requestId));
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
    if (me.user.isAdmin) { $('buyBox').hidden = true; $('unfinished').replaceChildren(); await loadStaff(me.canSign); openCreate(); return; }
    const orders = me.orders ?? [];
    setUpBuying();
    // Not redrawn while someone is typing in it.
    if (!$('unfinished').contains(document.activeElement)) $('unfinished').replaceChildren(...orders.filter((o) => o.status === 'needs_id').map(unfinished));
    followOrder(orders);
  }

  // ---------------------------------------------------------------- staff panel

  let staff = { requests: [], customers: [], downloads: [], orders: [] };
  const endsIn = (r) => (r.expires ? Math.round((Date.parse(r.expires) - Date.now()) / 86400000) : null);

  async function loadStaff(canSign) {
    // The downloads list needs the newest service; if it is not there yet, the rest of the panel still works.
    const [all, people, saved, sold] = await Promise.all([api('/api/admin/requests'), api('/api/admin/customers'), api('/api/admin/downloads').catch(() => ({ downloads: [] })), api('/api/admin/orders').catch(() => ({ orders: [] }))]);
    staff = { requests: all.requests, customers: people.customers, downloads: saved.downloads, orders: sold.orders };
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
    // Orders appears in the menu once you sell online. The badge counts paid orders that still have no key.
    $('navOrders').hidden = !offers().length && !staff.orders.length;
    const stuck = staff.orders.filter((o) => o.status === 'paid' || o.status === 'needs_id').length;
    $('navOrdersCount').textContent = stuck;
    $('navOrdersCount').hidden = stuck === 0;
    drawKeys();
    drawOrders();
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
  const ORDER_STATUS = { paid: 'Paid, no key yet', needs_id: 'Needs Installation ID', issued: 'Key given', refunded: 'Refunded' };
  const money = (o) => { if (o.amount === null || !o.currency) return ''; try { const f = new Intl.NumberFormat('en', { style: 'currency', currency: o.currency }); return f.format(o.amount / 10 ** f.resolvedOptions().maximumFractionDigits); } catch { return `${o.amount} ${o.currency}`; } };
  const shownOrders = () => staff.orders.filter((o) => matches($('searchOrders').value, o.company, o.email, o.installationId, o.providerId));
  function drawOrders() {
    rows('orderRows', shownOrders(), (o) => [(o.paidAt ?? o.createdAt).slice(0, 10), o.company || '-', o.email || '-', o.planName, money(o),
      el('span', { className: `badge ${{ issued: 'issued', refunded: 'rejected' }[o.status] ?? ''}`, textContent: ORDER_STATUS[o.status] ?? o.status }), `${o.provider} ${o.providerId}`]);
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
  $('searchOrders').oninput = drawOrders;
  $('exportOrders').onclick = () => exportCsv('biosmart-orders.csv', ['Paid', 'Company', 'Email', 'Installation ID', 'Plan', 'Amount', 'Status', 'Key ends', 'Provider', 'Order'],
    shownOrders().map((o) => [o.paidAt, o.company, o.email, o.installationId, o.planName, money(o), ORDER_STATUS[o.status] ?? o.status, o.expires, o.provider, o.providerId]));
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
