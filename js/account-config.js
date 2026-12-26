// Public settings for the account page. Both are filled in when sign-in goes live; neither is a secret.
window.BIOSMART_ACCOUNT = {
  googleClientId: '430453116777-b3j0n2la15ko8a4uoln17tshigu09lu7.apps.googleusercontent.com',   // ends with .apps.googleusercontent.com
  api: 'https://biosmart-accounts.hafsalhs.workers.dev',
  notifyKey: 'sf_h8gc02d78g0d3i6ccmjjk139', // StaticForms: emails you when a request arrives
  // Selling online with Paddle. A plan shows a Buy button only when it has BOTH a price text and a Paddle price ID,
  // and paddleToken is filled in; otherwise it says "Ask for price".
  sales: {
    paddleToken: '', // Paddle > Developer tools > Authentication > Client-side token: test_... or live_... (public, not a secret)
    methods: [], // shown under the plans, e.g. ['Visa', 'Mastercard', 'PayPal']
    plans: {
      pro5: { price: '', priceId: '' }, // e.g. { price: '$99', priceId: 'pri_01...' }
      pro10: { price: '', priceId: '' },
      pro20: { price: '', priceId: '' },
      pro50: { price: '', priceId: '' },
      pro100: { price: '', priceId: '' },
    },
  },
};

// The offer for a plan, or null while it cannot be bought. With a test_ token only someone who opened the site with
// ?paytest=1 in this tab sees the Buy buttons, so visitors never meet Paddle's pretend payments.
window.BIOSMART_OFFER = (plan) => {
  const { paddleToken: token = '', plans = {} } = window.BIOSMART_ACCOUNT.sales || {};
  const offer = plans[plan];
  if (new URLSearchParams(location.search).get('paytest') === '1') sessionStorage.setItem('paytest', '1');
  if (!token.startsWith('live_') && !(token.startsWith('test_') && sessionStorage.getItem('paytest'))) return null;
  return offer && offer.price && /^pri_/.test(offer.priceId || '') ? offer : null;
};
