// Runs before the page paints so the saved theme never flashes. It is a file,
// not an inline script, because the server's CSP only allows scripts from 'self'.
(function () {
  var theme;
  try { theme = localStorage.getItem('sb-theme'); } catch (e) { /* storage blocked */ }
  if (theme !== 'dark' && theme !== 'light') {
    theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  document.documentElement.setAttribute('data-theme', theme);
})();
