/* Применяет палитру и шрифт студии к странице. Подключается сразу после store.js. */
(function () {
  'use strict';
  function rgb(hex) {
    var h = String(hex || '').replace('#', '');
    if (h.length === 3) h = h.split('').map(function (c) { return c + c; }).join('');
    var n = parseInt(h, 16);
    return isNaN(n) ? [0, 0, 0] : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function lum(hex) {
    var c = rgb(hex).map(function (v) { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); });
    return .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
  }
  function applyTheme(t) {
    if (!t) return;
    var s = document.documentElement.style, c = rgb(t.text);
    s.setProperty('--bg', t.bg); s.setProperty('--surface', t.surface); s.setProperty('--text', t.text);
    s.setProperty('--muted', t.muted); s.setProperty('--accent', t.accent); s.setProperty('--accent2', t.accent2 || t.accent);
    s.setProperty('--on-accent', lum(t.accent) > .179 ? '#0b0b0d' : '#ffffff');
    s.setProperty('--line', 'rgba(' + c.join(',') + ',.14)');
    s.setProperty('--tint', 'rgba(' + c.join(',') + ',.05)');
    s.setProperty('--font-display', "'" + (t.displayFont || 'Unbounded') + "', 'Golos Text', system-ui, sans-serif");
    document.documentElement.setAttribute('data-scheme', lum(t.bg) > .5 ? 'light' : 'dark');
    document.documentElement.setAttribute('data-font', (t.displayFont || 'Unbounded').toLowerCase().replace(/\s+/g, '-'));
    var m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', t.bg);
  }
  window.applyTheme = applyTheme;
  /* Сразу красим страницу значениями по умолчанию, чтобы не мигала чужая палитра. */
  if (window.__CONTENT__ && window.__CONTENT__.theme) applyTheme(window.__CONTENT__.theme);
  if (window.Store) window.Store.ready.then(function (c) { applyTheme(c.theme); });
})();
