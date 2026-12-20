(() => {
  const palette = new URLSearchParams(location.search).get('palette');
  document.documentElement.dataset.cinema = ['green', 'paper'].includes(palette) ? palette : 'blue';

  // The toolbar is hidden, so its shortcuts (theme, style, export, presentation) are blocked too.
  window.addEventListener('keydown', event => {
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    const target = event.target;
    if (target instanceof Element && (target.closest('input,textarea,select') || target.isContentEditable)) return;
    if (['t', 's', 'e', 'f'].includes(event.key.toLowerCase())) event.stopImmediatePropagation();
  }, true);
})();
