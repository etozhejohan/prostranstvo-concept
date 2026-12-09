/* Публичный концепт загружает содержимое из data/content.js. */
(function () {
  'use strict';
  var content = window.__CONTENT__;
  window.Store = {
    get: function () { return content; },
    ready: Promise.resolve(content),
    resolveMedia: function (src) { return Promise.resolve(src); }
  };
})();
