// The customer's side of the account page: a side menu with Home, My licenses, Get a license, Live chat, My issues and
// Setup guide; and the Issues page of the staff panel. account.js signs people in and calls this with its helpers.
window.BIOSMART_PORTAL = ({ $, el, api, showError, reload, config, newToken }) => {
  const AR = document.documentElement.lang === 'ar';
  const L = (en, ar) => (AR ? ar : en);
  const svg = (paths) => {
    const holder = document.createElement('span');
    holder.className = 'ic';
    // Fixed drawings from this file, never anything a customer typed.
    holder.innerHTML = `<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
    return holder;
  };
  const ICONS = {
    home: '<path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/>',
    licenses: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>',
    get: '<circle cx="9" cy="20" r="1.4"/><circle cx="17" cy="20" r="1.4"/><path d="M3 4h2l2.5 11h10L20 7H6"/>',
    payments: '<path d="M3 6h18v12H3zM3 10h18M7 15h4"/>',
    chat: '<path d="M4 5h16v11H9l-5 4z"/>',
    issues: '<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/>',
    guide: '<path d="M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3z"/><path d="M5 17a3 3 0 013-3h11"/>',
    profile: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>',
    out: '<path d="M14 4h5v16h-5M10 8l-4 4 4 4M6 12h9"/>',
  };
  const TOPICS = {
    terminal: L('Terminal does not connect', 'الجهاز لا يتصل'), reports: L('Punches or reports', 'البصمات أو التقارير'),
    license: L('License or payment', 'الترخيص أو الدفع'), install: L('Installing BioSMART', 'تثبيت BioSMART'), other: L('Something else', 'شيء آخر'),
  };
  const RANK = ['free', 'pro5', 'pro10', 'pro20', 'pro30', 'pro40', 'pro50', 'pro100'];
  const SIZE = { free: [2, 200], pro5: [5, 500], pro10: [10, 1000], pro20: [20, 2000], pro30: [30, 3000], pro40: [40, 4000], pro50: [50, 5000], pro100: [100, 10000] };
  const REPLY_TIME = L('Reply in about 7 working days.', 'الرد خلال نحو 7 أيام عمل.');
  const button = (text, onclick, main = true) => el('button', { type: 'button', className: `btn ${main ? 'p' : 's'}`, textContent: text, onclick });
  const day = (iso) => iso.slice(0, 10);

  // ---------------------------------------------------------------- the menu and its pages

  const pages = {};
  const items = {};
  let current = 'home';
  let me = null;

  function open(name, remember = true) {
    current = pages[name] ? name : 'home';
    for (const [key, page] of Object.entries(pages)) {
      page.hidden = key !== current;
      if (key === current) items[key].setAttribute('aria-current', 'page'); else items[key].removeAttribute('aria-current');
    }
    // On a phone the menu is one sliding row: keep the chosen page in view, without moving the page itself.
    const row = menu.parentElement;
    if (row && row.scrollWidth > row.clientWidth) row.scrollTo({ left: row.scrollLeft + items[current].getBoundingClientRect().left - row.getBoundingClientRect().left - 60, behavior: 'smooth' });
    if (remember) history.replaceState(null, '', `${location.pathname}${location.search}#${current}`);
    if (current === 'chat') chatShown();
  }

  const LABELS = {
    home: L('Home', 'الرئيسية'), licenses: L('My licenses', 'تراخيصي'), get: L('Get a license', 'احصل على ترخيص'), payments: L('Payments', 'المدفوعات'),
    chat: L('Live chat', 'محادثة مباشرة'), issues: L('My issues', 'طلبات الدعم'), guide: L('Setup guide', 'دليل الإعداد'), profile: L('Profile', 'الملف الشخصي'),
  };
  const who = el('button', { type: 'button', className: 'pwho', title: L('Open my profile', 'افتح ملفي الشخصي'), onclick: () => open('profile') });
  const menu = el('div', { className: 'pmenu', role: 'navigation', ariaLabel: L('Your account', 'حسابك') });
  const main = el('div', { className: 'pmain' });
  for (const [name, label] of Object.entries(LABELS)) {
    items[name] = el('button', { type: 'button', onclick: () => open(name) }, svg(ICONS[name]), el('span', { textContent: label }), el('em', { hidden: true }));
    pages[name] = el('div', { className: 'ppage', hidden: true });
    if (name !== 'home') pages[name].append(el('h3', { className: 'ptitle', textContent: label }));
    menu.append(items[name]);
    main.append(pages[name]);
  }
  const badge = (name, count) => { const mark = items[name].querySelector('em'); mark.textContent = count; mark.hidden = !count; };
  $('customer').append(el('div', { className: 'pside' }, menu, el('div', { className: 'pfoot' }, who,
    el('button', { type: 'button', onclick: () => $('signOut').click() }, svg(ICONS.out), el('span', { textContent: L('Sign out', 'تسجيل الخروج') })))), main);

  // The forms and lists that account.js looks after move into their page.
  const homeBody = el('div');
  pages.home.append(homeBody);
  pages.licenses.append($('orderNote'), $('unfinished'), $('mine'));
  pages.get.append($('buyBox'), $('requestForm').closest('.box'));

  const step = (n, title, text, link, href) => el('div', { className: 'box pstep' }, el('b', { className: 'n', textContent: n }),
    el('div', {}, el('h4', { textContent: title }), el('p', { textContent: text }), el('a', { className: 'btn s small', textContent: link, href })));
  pages.guide.append(
    step(1, L('Install BioSMART', 'ثبّت BioSMART'), L('Download it and open it on the PC that stays on.', 'حمّله وافتحه على الحاسوب الذي يبقى يعمل.'), L('Download', 'تحميل'), 'download.html'),
    step(2, L('Add your license key', 'أضف مفتاح الترخيص'), L('Copy your key from My licenses, then paste it in BioSMART under Settings > License.', 'انسخ مفتاحك من صفحة تراخيصي، ثم الصقه في BioSMART تحت Settings > License.'), L('How to do it', 'طريقة العمل'), 'guide.html#license'),
    step(3, L('Connect your terminal', 'اربط جهاز البصمة'), L('Enter your PC\'s address on the terminal, then approve it in BioSMART.', 'أدخل عنوان حاسوبك في الجهاز، ثم وافق عليه من BioSMART.'), L('How to do it', 'طريقة العمل'), 'guide.html#connect'),
    step(4, L('See the first report', 'شاهد أول تقرير'), L('Confirm your people, set the working hours and run the daily time card.', 'أكّد موظفيك، وحدّد ساعات العمل، وشغّل بطاقة الدوام اليومية.'), L('How to do it', 'طريقة العمل'), 'guide.html#first'));

  // ---------------------------------------------------------------- home

  const statusSteps = (status) => {
    const at = { new: 1, working: 2, solved: 3 }[status] ?? 1;
    return el('div', { className: 'psteps' }, ...[L('Received', 'استلمناه'), L('We\'re on it', 'نعمل عليه'), L('Solved', 'تم الحل')].map((text, i) => el('span', { className: i < at ? 'done' : '', textContent: text })));
  };
  const needsReading = (issue) => issue.status !== 'solved' && issue.messages.at(-1)?.staff;

  function drawHome() {
    const active = me.requests.filter((r) => r.status === 'issued' && (!r.expires || r.expires >= new Date().toISOString().slice(0, 10)));
    const best = [...active].sort((a, b) => RANK.indexOf(b.plan) - RANK.indexOf(a.plan))[0];
    const pro = Boolean(me.support?.pro);
    const online = new Set((me.orders ?? []).filter((o) => o.status === 'issued').map((o) => o.requestId));
    const waiting = me.requests.some((r) => r.status === 'pending');
    const card = el('div', { className: 'plic' });
    if (best) {
      const permanent = !best.expires || online.has(best.id);
      const [terminals, people] = SIZE[best.plan] ?? [];
      card.append(el('div', { className: 'ptop' },
        el('div', {}, el('strong', { textContent: `BioSMART ${best.planName}` }), el('p', { textContent: permanent ? L('Permanent license', 'ترخيص دائم') + (online.has(best.id) ? L(', paid', '، مدفوع') : '') : L(`Valid until ${best.expires}`, `صالح حتى ${best.expires}`) })),
        el('span', { className: 'ppill', textContent: pro ? L('Priority support', 'دعم ذو أولوية') : L('Free plan', 'الباقة المجانية') })),
      el('div', { className: 'prow' }, el('span', { textContent: L(`${terminals} terminals, ${people?.toLocaleString('en')} employees`, `${terminals} أجهزة، ${people?.toLocaleString('en')} موظف`) }), el('span', { dir: 'ltr', textContent: best.installationId })));
    } else {
      card.append(el('strong', { textContent: waiting ? L('Your request is with us', 'طلبك لدينا') : L('Welcome to BioSMART', 'أهلًا بك في BioSMART') }),
        el('p', { textContent: waiting ? L('We will approve it, and your key appears under My licenses.', 'سنوافق عليه ويظهر مفتاحك في صفحة تراخيصي.') : L('Start with a free key for 2 terminals and 200 employees, or choose a Pro plan.', 'ابدأ بمفتاح مجاني لجهازين و200 موظف، أو اختر باقة Pro.') }),
        waiting ? null : el('div', { className: 'prow' }, el('button', { type: 'button', className: 'plight', textContent: L('Get my license', 'احصل على ترخيصي'), onclick: () => open('get') })));
    }
    const talk = pro
      ? el('div', { className: 'box' }, el('h4', { textContent: L('Your support team', 'فريق الدعم الخاص بك') }), el('p', { textContent: L('Talk to a person who knows BioSMART, right here.', 'تحدث مع شخص يعرف BioSMART، من هنا مباشرة.') }), button(L('Start a private chat', 'ابدأ محادثة خاصة'), () => open('chat')))
      : el('div', { className: 'box' }, el('h4', { textContent: L('Live chat with Pro', 'محادثة مباشرة مع Pro') }), el('p', { textContent: L('Every Pro plan includes live chat with us, from $99 once.', 'كل باقة Pro تشمل محادثة مباشرة معنا، ابتداءً من $99 دفعة واحدة.') }), button(L('See Pro plans', 'شاهد باقات Pro'), () => open('get'), false));
    const report = el('div', { className: 'box' }, el('h4', { textContent: L('Report an issue', 'أبلغ عن مشكلة') }), el('p', {}, L('Send the details and follow the answer step by step.', 'أرسل التفاصيل وتابع الرد خطوة بخطوة.'), el('br'), el('b', { textContent: REPLY_TIME })), button(L('Report an issue', 'أبلغ عن مشكلة'), () => { open('issues'); issueForm.elements.title.focus(); }, !pro));
    const last = me.support?.issues.find((i) => i.status !== 'solved') ?? me.support?.issues[0];
    homeBody.replaceChildren(card, el('div', { className: 'pgrid' }, talk, report),
      ...(last ? [el('button', { type: 'button', className: 'box pissue', onclick: () => { opened = last.id; open('issues'); drawIssues(true); } }, el('span', { className: 'phead' }, el('b', { dir: 'auto', textContent: last.title }), el('small', { textContent: `#${last.number} · ${day(last.updatedAt)}` })), statusSteps(last.status))] : []));
  }

  // ---------------------------------------------------------------- profile

  const field = (label, name, props = {}, hint = null) => el('label', {}, label, el('input', { name, ...props }), hint ? el('small', { textContent: hint }) : null);
  const saved = () => el('div', { className: 'full msg ok', role: 'status', hidden: true });
  const profileForm = el('form', { className: 'box' },
    field(L('Your name', 'اسمك'), 'name', { required: true, maxLength: 80, autocomplete: 'name' }),
    field(L('Email', 'البريد الإلكتروني'), 'email', { type: 'email', disabled: true }, L('This is how you sign in, so it cannot be changed here.', 'تستخدمه لتسجيل الدخول، لذلك لا يمكن تغييره هنا.')),
    field(L('Company', 'الشركة'), 'company', { maxLength: 120, autocomplete: 'organization' }),
    field(L('Phone', 'الهاتف'), 'phone', { type: 'tel', maxLength: 30, autocomplete: 'tel' }),
    field(L('Country', 'الدولة'), 'country', { maxLength: 60, autocomplete: 'country-name' }),
    el('div', { className: 'full' }, el('button', { className: 'btn p', textContent: L('Save profile', 'حفظ') })), saved());
  const passwordForm = el('form', { className: 'box' }, el('h4', { className: 'full', textContent: L('Change password', 'تغيير كلمة المرور') }),
    field(L('Current password', 'كلمة المرور الحالية'), 'current', { type: 'password', required: true, autocomplete: 'current-password' }),
    field(L('New password', 'كلمة المرور الجديدة'), 'next', { type: 'password', required: true, minLength: 8, maxLength: 128, autocomplete: 'new-password' }, L('At least 8 characters.', '8 أحرف على الأقل.')),
    el('div', { className: 'full' }, el('button', { className: 'btn p', textContent: L('Change password', 'تغيير كلمة المرور') })), saved());
  const profileSince = el('p', { className: 'note' });
  pages.profile.append(profileForm, passwordForm, profileSince);
  const saves = (form, message, work) => {
    form.onsubmit = async (event) => {
      event.preventDefault();
      const go = form.querySelector('button');
      const note = form.querySelector('.msg');
      go.disabled = true;
      note.hidden = true;
      try { await work(Object.fromEntries(new FormData(form))); showError(''); note.textContent = message; note.hidden = false; } catch (err) { showError(err.message); }
      go.disabled = false;
    };
  };
  saves(profileForm, L('Your profile is saved.', 'تم حفظ ملفك الشخصي.'), async (data) => { await api('/api/profile', data); await reload(); });
  saves(passwordForm, L('Your password is changed. Other devices were signed out.', 'تم تغيير كلمة المرور، وسُجّل الخروج من الأجهزة الأخرى.'), async (data) => { newToken((await api('/api/profile/password', data)).token); passwordForm.reset(); });
  function drawProfile() {
    const profile = me.profile ?? { name: me.user.name, company: '', phone: '', country: '' };
    if (!profileForm.contains(document.activeElement) || document.activeElement.tagName === 'BUTTON') for (const [name, value] of Object.entries({ ...profile, email: me.user.email })) if (profileForm.elements[name]) profileForm.elements[name].value = value ?? '';
    passwordForm.hidden = !profile.password;
    profileSince.textContent = `${profile.password ? '' : L('You sign in with Google. ', 'تسجّل الدخول عبر Google. ')}${profile.since ? L(`Customer since ${day(profile.since)}.`, `عميل منذ ${day(profile.since)}.`) : ''}`;
    // The license forms start with these details, so nobody types them twice.
    for (const form of [$('buyForm'), $('requestForm')]) for (const name of ['company', 'phone']) { const input = form.elements[name]; if (input && !input.value && profile[name]) input.value = profile[name]; }
  }

  // ---------------------------------------------------------------- payments

  const PAYMENT = {
    paid: L('Paid, key on its way', 'مدفوع، المفتاح في الطريق'), needs_id: L('Paid, needs your Installation ID', 'مدفوع، بانتظار معرّف التثبيت'),
    issued: L('Paid', 'مدفوع'), refunded: L('Refunded', 'تم الاسترداد'),
  };
  const money = (o) => {
    if (o.amount === null || o.amount === undefined || !o.currency) return '';
    try {
      const f = new Intl.NumberFormat('en', { style: 'currency', currency: o.currency });
      return f.format(o.amount / 10 ** f.resolvedOptions().maximumFractionDigits);
    } catch { return `${o.amount} ${o.currency}`; }
  };
  const paymentList = el('div');
  pages.payments.append(paymentList);
  function drawPayments() {
    const paid = (me.orders ?? []).filter((o) => PAYMENT[o.status]);
    if (!paid.length) {
      paymentList.replaceChildren(el('div', { className: 'box' }, el('h4', { textContent: L('No payments yet', 'لا توجد مدفوعات بعد') }),
        el('p', { textContent: L('When you buy a Pro plan here, the payment appears on this page.', 'عندما تشتري باقة Pro من هنا، تظهر الدفعة في هذه الصفحة.') }), button(L('See Pro plans', 'شاهد باقات Pro'), () => open('get'))));
      return;
    }
    paymentList.replaceChildren(...paid.map((o) => el('div', { className: 'box ppay' },
      el('div', { className: 'phead' }, el('b', { textContent: `BioSMART ${o.planName}`.trim() }), el('b', { dir: 'ltr', textContent: money(o) })),
      el('div', { className: 'phead' }, el('small', { textContent: [day(o.paidAt ?? o.createdAt), o.company].filter(Boolean).join(' · ') }), el('span', { className: `badge ${o.status === 'refunded' ? 'refunded' : 'issued'}`, textContent: PAYMENT[o.status] })),
      el('dl', {}, el('dt', { textContent: L('Installation', 'التثبيت') }), el('dd', { dir: 'ltr', textContent: o.installationId || '-' }),
        el('dt', { textContent: L('Payment number', 'رقم الدفعة') }), el('dd', { dir: 'ltr', textContent: o.providerId })))),
    el('p', { className: 'note' }, L('Amounts include tax. Paddle, our payment partner, emailed your receipt and invoice. To get them again, use ', 'المبالغ تشمل الضريبة. أرسل إليك Paddle، شريك الدفع لدينا، الإيصال والفاتورة بالبريد. وللحصول عليهما مرة أخرى استخدم '),
      el('a', { href: 'https://paddle.net', target: '_blank', rel: 'noopener', textContent: 'paddle.net', style: 'text-decoration:underline' }), '.'));
  }

  // ---------------------------------------------------------------- issues

  let opened = null;
  const issueForm = el('form', { className: 'box' },
    el('label', { className: 'full' }, L('What is it about?', 'ما موضوع المشكلة؟'), el('select', { name: 'topic' }, ...Object.entries(TOPICS).map(([value, textContent]) => el('option', { value, textContent })))),
    el('label', { className: 'full' }, L('Short title', 'عنوان قصير'), el('input', { name: 'title', required: true, minLength: 3, maxLength: 120, placeholder: L('Terminal 3 is offline', 'الجهاز 3 غير متصل') })),
    el('label', { className: 'full' }, L('What happened?', 'ماذا حدث؟'), el('textarea', { name: 'body', rows: 4, required: true, minLength: 5, maxLength: 3000, placeholder: L('What you did, what you saw, and since when', 'ماذا فعلت، وماذا رأيت، ومنذ متى') })),
    el('div', { className: 'full' }, el('button', { className: 'btn p', textContent: L('Send issue', 'إرسال') }), el('p', { className: 'note', textContent: `${REPLY_TIME} ${L('We answer here and by email. Please do not send passwords.', 'نرد هنا وبالبريد الإلكتروني. من فضلك لا ترسل كلمات مرور.')}` })),
    el('div', { className: 'full msg ok', role: 'status', hidden: true }));
  const issueList = el('div');
  pages.issues.append(issueForm, issueList);
  issueForm.onsubmit = async (event) => {
    event.preventDefault();
    const send = issueForm.querySelector('button');
    const note = issueForm.querySelector('.msg');
    send.disabled = true;
    try {
      const { number } = await api('/api/issues', Object.fromEntries(new FormData(issueForm)));
      showError('');
      issueForm.reset();
      note.textContent = L(`Thank you. Your issue is #${number}. We answer here and by email, in about 7 working days.`, `شكرًا لك. رقم طلبك #${number}. سنرد هنا وبالبريد الإلكتروني خلال نحو 7 أيام عمل.`);
      note.hidden = false;
      await reload();
      drawIssues(true);
    } catch (err) { showError(err.message); }
    send.disabled = false;
  };

  const talkLines = (messages, mine) => el('div', { className: 'ptalk' }, ...messages.map((m) => el('div', { className: `pm ${m.staff === mine ? 'me' : 'them'}` },
    el('span', { dir: 'auto', textContent: m.body }), el('small', { textContent: `${m.staff ? 'BioSMART' : ''} ${m.at.slice(0, 16).replace('T', ' ')}`.trim() }))));
  const replyBox = (label, send) => {
    const text = el('textarea', { rows: 2, maxLength: 3000, required: true, ariaLabel: label, placeholder: label });
    const go = el('button', { className: 'btn p', textContent: L('Send', 'إرسال') });
    const form = el('form', { className: 'stack' }, text, el('div', {}, go));
    form.onsubmit = async (event) => { event.preventDefault(); go.disabled = true; try { await send(text.value); showError(''); } catch (err) { showError(err.message); } go.disabled = false; };
    return form;
  };

  function drawIssues(force = false) {
    const issues = me.support?.issues ?? [];
    badge('issues', issues.filter(needsReading).length);
    if (!force && issueList.contains(document.activeElement)) return; // not while someone is writing
    issueList.replaceChildren(...issues.map((issue) => {
      const isOpen = opened === issue.id;
      const head = el('button', { type: 'button', className: 'pissue', ariaExpanded: String(isOpen), onclick: () => { opened = isOpen ? null : issue.id; drawIssues(true); } },
        el('span', { className: 'phead' }, el('b', { dir: 'auto', textContent: issue.title }), el('small', { textContent: `#${issue.number} · ${day(issue.updatedAt)}` })), statusSteps(issue.status));
      return el('div', { className: 'box' }, head, isOpen ? talkLines(issue.messages, false) : null,
        isOpen ? replyBox(issue.status === 'solved' ? L('Not solved? Write to us again', 'لم تُحل؟ اكتب لنا مرة أخرى') : L('Add a message', 'أضف رسالة'), async (body) => { await api(`/api/issues/${issue.id}/reply`, { body }); await reload(); drawIssues(true); }) : null);
    }));
  }

  // ---------------------------------------------------------------- live chat (the Zeno gateway answers it)

  const chatBody = el('div', { className: 'box pchat' });
  pages.chat.append(chatBody);
  const lines = el('div', { className: 'ptalk', role: 'log', ariaLive: 'polite' });
  const state = el('p', { className: 'pstate' });
  const chatText = el('textarea', { rows: 2, maxLength: 2000, required: true, placeholder: L('Write a message', 'اكتب رسالة'), ariaLabel: L('Write a message', 'اكتب رسالة') });
  const chatForm = el('form', { className: 'pwrite' }, chatText, el('button', { className: 'btn p', textContent: L('Send', 'إرسال') }));
  chatText.onkeydown = (event) => { if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) { event.preventDefault(); chatForm.requestSubmit(); } };
  let chat = null; // { site, conversation, key, name }
  let seen = 0; // the last message we have
  let unread = 0;
  let listening = 0; // changes when the loop must stop

  const gateway = async (path, body) => {
    const [name, query = ''] = path.split('?');
    const response = await fetch(`${config.chatApi}/${name}?s=${encodeURIComponent(chat.site)}${query ? `&${query}` : ''}`, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new Error(data.error ?? 'chat'), { status: response.status });
    return data;
  };
  const showState = (online) => {
    state.className = `pstate${online ? ' on' : ''}`;
    state.textContent = online ? L('Online now', 'متصلون الآن') : L('Leave a message. We answer here as soon as we are back.', 'اترك رسالة. نرد هنا فور عودتنا.');
  };
  const addLine = (m) => {
    if (m.id && m.id <= seen) return;
    if (m.id) seen = m.id;
    const mine = m.role === 'visitor';
    lines.append(el('div', { className: `pm ${mine ? 'me' : 'them'}` }, el('span', { dir: 'auto', textContent: m.body }), el('small', { textContent: mine ? '' : m.role === 'ai' ? L('AI assistant', 'مساعد ذكي') : 'BioSMART' })));
    lines.scrollTop = lines.scrollHeight;
  };

  async function listen() {
    const mine = ++listening;
    let first = true;
    while (mine === listening && chat?.conversation) {
      if (document.hidden) { await new Promise((r) => setTimeout(r, 1500)); continue; }
      let wait = 1000;
      try {
        const got = await gateway(`poll?id=${encodeURIComponent(chat.conversation)}&k=${encodeURIComponent(chat.key)}&after=${seen}`);
        if (mine !== listening) return;
        for (const m of got.messages) { addLine(m); if (!first && m.role !== 'visitor' && current !== 'chat') unread += 1; }
        badge('chat', unread);
        showState(got.online);
        first = false;
      } catch (err) {
        // The conversation was removed at our side: the next message starts a new one.
        if (err.status === 404) { chat.conversation = null; return; }
        wait = 6000;
      }
      await new Promise((r) => setTimeout(r, wait));
    }
  }

  let sending = false;
  chatForm.onsubmit = async (event) => {
    event.preventDefault();
    const message = chatText.value.trim();
    if (!message || sending) return;
    sending = true;
    chatForm.querySelector('button').disabled = true;
    try {
      const start = async () => {
        const key = [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, '0')).join('');
        const { id } = await gateway('start', { message, key, name: chat.name, email: me.user.email, page: 'BioSMART account' });
        Object.assign(chat, { conversation: id, key });
        lines.replaceChildren();
        seen = 0;
        await api('/api/chat', { conversation: id, key });
        listen();
      };
      if (!chat.conversation) await start();
      else await gateway('send', { id: chat.conversation, key: chat.key, message }).catch((err) => { if (err.status === 404) return start(); throw err; });
      chatText.value = '';
      showError('');
    } catch (err) {
      showError(err.status === 429 ? L('Too many messages. Please wait a little.', 'رسائل كثيرة. انتظر قليلًا من فضلك.') : L('Your message could not be sent. Please try again, or report an issue.', 'تعذّر إرسال رسالتك. حاول مرة أخرى أو أبلغ عن مشكلة.'));
    }
    sending = false;
    chatForm.querySelector('button').disabled = false;
    chatText.focus();
  };

  function chatShown() {
    unread = 0;
    badge('chat', 0);
    lines.scrollTop = lines.scrollHeight;
    if (chat && !chat.conversation) gateway('config').then((c) => showState(c.online)).catch(() => showState(false));
  }

  let chatFor = null;
  function drawChat() {
    const given = me.support?.chat ?? null;
    const now = given ? `${me.user.email} ${given.site}` : `${me.user.email} ${Boolean(me.support?.pro)}`;
    if (now === chatFor) return; // already there: never disturb a running chat
    chatFor = now;
    listening += 1;
    seen = 0;
    unread = 0;
    lines.replaceChildren();
    chat = given && { ...given };
    if (chat) {
      showState(false);
      lines.append(el('div', { className: 'pm them' }, el('span', { textContent: L('Hello, how can we help you today?', 'مرحبًا، كيف نساعدك اليوم؟') }), el('small', { textContent: 'BioSMART' })));
      chatBody.replaceChildren(state, lines, chatForm);
      if (chat.conversation) { lines.replaceChildren(); listen(); }
      return;
    }
    const report = button(L('Report an issue', 'أبلغ عن مشكلة'), () => open('issues'), Boolean(me.support?.pro));
    chatBody.replaceChildren(...(me.support?.pro
      ? [el('h4', { textContent: L('Live chat is not open right now', 'المحادثة المباشرة غير متاحة الآن') }), el('p', { textContent: L('Send us an issue instead. We answer you here and by email.', 'أرسل لنا المشكلة بدلًا من ذلك. نرد عليك هنا وبالبريد الإلكتروني.') }), report]
      : [el('h4', { textContent: L('Included with every Pro plan', 'مشمولة في كل باقة Pro') }), el('p', { textContent: L('Chat with us live, directly from this page. On the Free plan, send us an issue and we answer you here.', 'تحدث معنا مباشرة من هذه الصفحة. في الباقة المجانية أرسل لنا المشكلة ونرد عليك هنا.') }),
        el('div', { className: 'cta' }, button(L('See Pro plans', 'شاهد باقات Pro'), () => open('get')), report)]));
  }

  // ---------------------------------------------------------------- staff: Issues

  const STATUS = { new: 'New', working: 'Answered', solved: 'Solved' };
  let staffOpen = null;
  let staffList = [];
  async function drawStaffIssues() {
    ({ issues: staffList } = await api('/api/admin/issues').catch(() => ({ issues: staffList })));
    const fresh = staffList.filter((i) => i.status === 'new').length;
    $('navIssuesCount').textContent = fresh;
    $('navIssuesCount').hidden = !fresh;
    paintStaffIssues();
  }
  function paintStaffIssues() {
    const query = $('searchIssues').value.trim().toLowerCase();
    const list = staffList.filter((i) => [i.title, i.company, i.name, i.email, `#${i.number}`].join(' ').toLowerCase().includes(query));
    $('issueRows').replaceChildren(...(list.length ? list.map((issue) => {
      const isOpen = staffOpen === issue.id;
      const change = async (body) => { await api(`/api/admin/issues/${issue.id}`, body); await drawStaffIssues(); };
      return el('div', { className: 'box' }, el('button', { type: 'button', className: 'pissue', ariaExpanded: String(isOpen), onclick: () => { staffOpen = isOpen ? null : issue.id; paintStaffIssues(); } },
        el('span', { className: 'phead' }, el('b', { dir: 'auto', textContent: `#${issue.number} ${issue.title}` }), el('span', { className: `badge ${issue.status === 'new' ? '' : 'issued'}`, textContent: STATUS[issue.status] })),
        el('small', { textContent: [issue.company || issue.name, issue.email, issue.plan, TOPICS_EN[issue.topic], day(issue.updatedAt)].join(' · ') })),
      isOpen ? talkLines(issue.messages, true) : null,
      isOpen ? replyBox('Your answer. The customer also gets it by email', (body) => change({ body })) : null,
      isOpen ? el('p', { className: 'note' }, el('button', { type: 'button', className: 'btn s small', textContent: issue.status === 'solved' ? 'Open again' : 'Mark as solved', onclick: () => change({ status: issue.status === 'solved' ? 'working' : 'solved' }).catch((err) => showError(err.message)) })) : null);
    }) : [el('p', { className: 'note', textContent: query ? 'Nothing found.' : 'No issues.' })]));
  }
  const TOPICS_EN = { terminal: 'Terminal', reports: 'Reports', license: 'License', install: 'Installing', other: 'Other' };
  $('searchIssues').oninput = paintStaffIssues;

  // ---------------------------------------------------------------- what account.js calls

  let placed = false;
  return {
    open,
    drawStaffIssues,
    signedOut() { listening += 1; chatFor = null; chat = null; placed = false; },
    draw(data) {
      me = data;
      who.replaceChildren(el('b', { dir: 'auto', textContent: me.user.name }), el('small', { dir: 'ltr', textContent: me.user.email }));
      drawHome();
      drawProfile();
      drawPayments();
      drawIssues();
      drawChat();
      if (placed) return;
      placed = true;
      const asked = new URLSearchParams(location.search);
      open(asked.has('paid') ? 'licenses' : asked.has('buy') || asked.has('plan') ? 'get' : location.hash.slice(1) || 'home', false);
      window.addEventListener('hashchange', () => { if (pages[location.hash.slice(1)]) open(location.hash.slice(1), false); });
    },
  };
};
