// Turns "Ask for price" into a price and a Buy button, but only for plans that have both a price and a checkout link
// in js/account-config.js. Until then the plans look exactly as before.
(() => {
  const sales = (window.BIOSMART_ACCOUNT || {}).sales || {};
  const arabic = document.documentElement.lang === 'ar';
  // Staff never pay: a signed-in administrator gets "Create key", which opens the staff panel, instead of "Buy".
  let staff = false;
  try { staff = Number(localStorage.getItem('biosmart-token-exp')) > Date.now() && JSON.parse(localStorage.getItem('biosmart-user') || '{}').isAdmin === true; } catch { staff = false; }
  let any = false;
  document.querySelectorAll('.plan[data-plan]').forEach((card) => {
    const offer = (sales.plans || {})[card.dataset.plan];
    if (!offer || !offer.price || !/^https:\/\//.test(offer.link || '')) return;
    any = true;
    const price = document.createElement('div');
    price.className = 'price';
    const amount = document.createElement('b');
    amount.dir = 'ltr';
    amount.textContent = offer.price;
    price.append(amount, arabic ? ' في السنة' : ' per year');
    card.querySelector('.big').after(price);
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
