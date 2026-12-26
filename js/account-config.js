// Public settings for the account page. Both are filled in when sign-in goes live; neither is a secret.
window.BIOSMART_ACCOUNT = {
  googleClientId: '430453116777-b3j0n2la15ko8a4uoln17tshigu09lu7.apps.googleusercontent.com',   // ends with .apps.googleusercontent.com
  api: 'https://biosmart-accounts.hafsalhs.workers.dev',
  notifyKey: 'sf_h8gc02d78g0d3i6ccmjjk139', // StaticForms: emails you when a request arrives
  // Live chat for Pro customers, answered in the Zeno dashboard. The service gives out the site code (CHAT_SITE).
  chatApi: 'https://api.zenoapp.bid/api/chat/v1',
  // Selling online with Paddle. Plans show "Buy" only when paddleToken is a live_ token and the plan has a price ID;
  // until then they show "Request", and staff approve by hand. The prices are also written in index.html and account.html.
  sales: {
    paddleToken: '', // Paddle > Developer tools > Authentication > Client-side token (public, not a secret)
    methods: ['Visa', 'Mastercard', 'PayPal'],
    plans: {
      pro5: { price: '$99', priceId: '' },
      pro10: { price: '$169', priceId: '' },
      pro20: { price: '$259', priceId: '' },
      pro50: { price: '$399', priceId: '' },
      pro100: { price: '$599', priceId: '' },
    },
  },
  // Trying it without real money: open the site with ?paytest=1. That tab then uses a separate test service with its
  // own database and a throwaway signing key, and Paddle's sandbox. Keys made there do not work in BioSMART.
  test: {
    api: 'https://biosmart-accounts-test.hafsalhs.workers.dev',
    paddleToken: 'test_355e8939b951bca698434b2599c', // Paddle sandbox, public
    priceIds: {
      pro5: 'pri_01masx046hzp03804vcfb82gjw',
      pro10: 'pri_01masx8x6zhkxb8p01st5wyyhr',
      pro20: 'pri_01masx7bqe13hrkb55mvy9w7jr',
      pro50: 'pri_01masx69t8ggr294b7kbz7v6we',
      pro100: 'pri_01masx50q3yf7nw3601vf7pw4n',
    },
  },
};

(() => {
  const config = window.BIOSMART_ACCOUNT;
  const asked = new URLSearchParams(location.search).get('paytest');
  if (asked === '1') sessionStorage.setItem('paytest', '1');
  if (asked === '0') sessionStorage.removeItem('paytest');
  const testing = sessionStorage.getItem('paytest') === '1';
  if (testing) {
    config.api = config.test.api;
    config.notifyKey = '';
    config.sales.paddleToken = config.test.paddleToken;
    Object.entries(config.test.priceIds).forEach(([plan, id]) => { config.sales.plans[plan].priceId = id; });
    const note = document.createElement('div');
    note.className = 'testnote';
    note.append('TEST MODE: no real money, and keys made here do not work in BioSMART. ');
    const leave = document.createElement('a');
    leave.href = '?paytest=0';
    leave.textContent = 'Leave test mode';
    note.append(leave);
    document.body.append(note);
  }
  // The offer for a plan, or null while it cannot be bought. A test token never sells to normal visitors.
  window.BIOSMART_OFFER = (plan) => {
    const { paddleToken, plans } = config.sales;
    const offer = plans[plan];
    return paddleToken.startsWith(testing ? 'test_' : 'live_') && offer?.price && /^pri_/.test(offer.priceId) ? offer : null;
  };
})();
