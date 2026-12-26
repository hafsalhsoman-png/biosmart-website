// Turns "Request" into "Buy" on the plans that can be bought online (see js/account-config.js).
(() => {
  const sales = (window.BIOSMART_ACCOUNT || {}).sales || {};
  const arabic = document.documentElement.lang === 'ar';
  // Staff never pay: a signed-in administrator gets "Create key", which opens the staff panel, instead of "Buy".
  let staff = false;
  try { staff = Number(localStorage.getItem('biosmart-token-exp')) > Date.now() && JSON.parse(localStorage.getItem('biosmart-user') || '{}').isAdmin === true; } catch { staff = false; }
  let any = false;
  document.querySelectorAll('.plan[data-plan]').forEach((card) => {
    const offer = window.BIOSMART_OFFER(card.dataset.plan);
    if (!offer) return;
    any = true;
    const button = card.querySelector('a.btn');
    button.textContent = staff ? (arabic ? 'إنشاء مفتاح' : 'Create key') : (arabic ? 'اشترِ' : 'Buy');
    button.className = 'btn p';
    button.href = `account.html?${staff ? 'create' : 'buy'}=${card.dataset.plan}`;
  });
  if (!any) return;
  const note = document.createElement('div');
  note.className = 'paynote';
  (sales.methods || []).forEach((name) => { const badge = document.createElement('span'); badge.textContent = name; note.append(badge); });
  const text = document.createElement('p');
  text.textContent = arabic ? 'تدفع في صفحة مزوّد الدفع الآمنة. لا نرى رقم بطاقتك أبدًا.' : 'You pay on the payment provider\'s secure page. We never see your card number.';
  note.append(text);
  document.querySelector('.plans').after(note);
})();
