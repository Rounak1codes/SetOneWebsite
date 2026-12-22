const params = new URLSearchParams(window.location.search);
const codes = params.getAll('code');
window.history.replaceState(null, '', window.location.pathname);

if (codes.length === 1 && /^[A-Za-z0-9_-]{1,200}$/.test(codes[0]) && !params.has('error')) {
  const button = document.getElementById('open-setone');
  const query = new URLSearchParams({code: codes[0]});
  button.href = /Android/i.test(navigator.userAgent)
    ? `intent://auth/callback?${query}#Intent;scheme=setone;package=com.setone.performance;end`
    : `setone://auth/callback?${query}`;
  button.hidden = false;
  document.getElementById('recovery-status').textContent =
    'Open SetOne on this phone to choose a new password.';
}
