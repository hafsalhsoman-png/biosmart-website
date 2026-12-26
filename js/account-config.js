// Public settings for the account page. Both are filled in when sign-in goes live; neither is a secret.
window.BIOSMART_ACCOUNT = {
  googleClientId: '430453116777-b3j0n2la15ko8a4uoln17tshigu09lu7.apps.googleusercontent.com',   // ends with .apps.googleusercontent.com
  api: 'https://biosmart-accounts.hafsalhs.workers.dev',
  notifyKey: 'sf_h8gc02d78g0d3i6ccmjjk139', // StaticForms: emails you when a request arrives
  // Selling online. A plan shows a Buy button only when it has BOTH a price and a checkout link; empty means "Ask for price".
  // In the link, {ref} is replaced by the order reference (required), {email} and {company} by the buyer's details.
  sales: {
    methods: [], // shown under the plans, e.g. ['Visa', 'Mastercard', 'PayPal']
    plans: {
      pro5: { price: '', link: '' },
      pro10: { price: '', link: '' },
      pro20: { price: '', link: '' },
      pro50: { price: '', link: '' },
      pro100: { price: '', link: '' },
    },
  },
};
