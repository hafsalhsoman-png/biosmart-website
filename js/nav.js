// Shows who is signed in: when this browser holds a sign-in, the "Sign in" links say "My account" (or your name).
// Pages call this right after the header, so the text is right from the first paint.
(() => {
  // Signed in: a saved sign-in that has not run out (Google ones last about an hour, email ones 7 days).
  const expires = Number(localStorage.getItem('biosmart-token-exp') || 0);
  if (!localStorage.getItem('biosmart-token') || (expires && expires <= Date.now())) return;
  const arabic = document.documentElement.lang === 'ar';
  let who = null;
  try { who = JSON.parse(localStorage.getItem('biosmart-user') || 'null'); } catch { who = null; }
  const first = who?.name ? String(who.name).split(/\s+/)[0].slice(0, 16) : '';
  const label = first || (arabic ? 'حسابي' : 'My account');
  const apply = () => document.querySelectorAll('a[href$="account.html"]:not(.signedin)').forEach((link) => {
    const text = link.textContent.trim();
    if (!/^(Sign in|تسجيل الدخول)/.test(text)) return;
    const inFooter = Boolean(link.closest('footer'));
    link.textContent = inFooter ? (arabic ? 'حسابي' : 'My account') : label;
    link.classList.add('signedin');
    link.title = who?.email || '';
  });
  apply();
  // The footer is not on the page yet when this runs, so it is done again once the page is loaded.
  document.addEventListener('DOMContentLoaded', apply);
})();
