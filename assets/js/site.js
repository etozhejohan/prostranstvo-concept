/* Сайт тату-студии: вывод содержимого и эффекты. Всё содержимое приходит из Store (см. store.js). */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function path(o, p) { return p.split('.').reduce(function (a, k) { return a == null ? a : a[k]; }, o); }
  function digits(s) { return String(s || '').replace(/\D/g, ''); }
  function safeUrl(u) { u = String(u || '').trim(); return /^(https?:|mailto:|tel:)/i.test(u) ? u : ''; }

  var ICON = {
    photo: '<svg viewBox="0 0 40 40"><rect x="5" y="10" width="30" height="22" rx="4"/><circle cx="20" cy="21" r="6"/><path d="M14 10l2-4h8l2 4"/></svg>',
    video: '<svg viewBox="0 0 40 40"><rect x="5" y="9" width="30" height="22" rx="4"/><path d="M17 15l8 5-8 5z"/></svg>',
    person: '<svg viewBox="0 0 40 40"><circle cx="20" cy="14" r="7"/><path d="M6 35c1-9 7-13 14-13s13 4 14 13"/></svg>',
    star: '<svg viewBox="0 0 20 20"><path d="M10 1.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L1.6 7.7l5.8-.8z"/></svg>',
    wa: '<svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.8 14.2c-.2.7-1.4 1.3-2 1.4-.5.1-1.2.1-1.9-.1-.4-.1-1-.3-1.8-.7-3.100-1.300-5.100-4.500-5.300-4.700-.2-.2-1.300-1.700-1.300-3.200s.8-2.300 1.100-2.600c.3-.3.6-.4.8-.4h.6c.2 0 .5-.1.700.5l1 2.400c.1.2.1.4 0 .6l-.4.6-.5.5c-.2.2-.3.4-.1.7.2.300.8 1.300 1.700 2.100 1.200 1 2.100 1.400 2.400 1.500.3.1.5.1.7-.1l1-1.200c.2-.3.4-.2.7-.1l2.200 1.100c.3.2.5.2.6.400.1.100.1.700-.200 1.300z"/></svg>',
    tg: '<svg viewBox="0 0 24 24"><path d="M21.900 4.300l-3 14.200c-.2 1-.8 1.200-1.600.8l-4.600-3.400-2.200 2.100c-.200.200-.400.400-.900.4l.3-4.700 8.500-7.700c.4-.3-.1-.5-.6-.2L7.300 12.400l-4.500-1.400c-1-.300-1-1 .2-1.500l17.600-6.800c.8-.3 1.500.2 1.300 1.600z"/></svg>',
    phone: '<svg viewBox="0 0 24 24"><path d="M6.600 10.800a15.100 15.100 0 0 0 6.600 6.600l2.200-2.200c.3-.3.7-.4 1-.2 1.100.4 2.300.6 3.600.6.600 0 1 .4 1 1V20c0 .600-.4 1-1 1A17 17 0 0 1 3 4c0-.600.4-1 1-1h3.500c.600 0 1 .4 1 1 0 1.200.2 2.400.6 3.600.1.300 0 .700-.2 1z"/></svg>'
  };
  var POINT_ICONS = [
    '<svg viewBox="0 0 44 44"><path pathLength="1" d="M22 4l14 6v10c0 9-6 16-14 20C14 36 8 29 8 20V10z"/><path pathLength="1" d="M15 22l5 5 9-10"/></svg>',
    '<svg viewBox="0 0 44 44"><path pathLength="1" d="M8 36l4-12L30 6l8 8-18 18z"/><path pathLength="1" d="M26 10l8 8M8 36l12-4"/></svg>',
    '<svg viewBox="0 0 44 44"><path pathLength="1" d="M6 12h32v22H6z"/><path pathLength="1" d="M6 19h32M12 27h8"/></svg>',
    '<svg viewBox="0 0 44 44"><path pathLength="1" d="M36 22a14 14 0 1 1-5-10.700"/><path pathLength="1" d="M32 4v8h-8"/></svg>'
  ];
  function ph(kind, text) { return '<div class="ph"><div>' + ICON[kind] + esc(text) + '</div></div>'; }

  var C = null;

  /* ---------- ссылки на мессенджеры ---------- */
  function waLink(v, text) { var d = digits(v); if (!d) return ''; if (d.length === 11 && d[0] === '8') d = '7' + d.slice(1); return 'https://wa.me/' + d + (text ? '?text=' + encodeURIComponent(text) : ''); }
  function tgLink(v) { v = String(v || '').trim(); if (!v) return ''; if (/^https?:/i.test(v)) return safeUrl(v); if (/^t\.me\//i.test(v)) return 'https://' + v; if (/^\+?\d[\d\s()-]+$/.test(v)) return 'https://t.me/+' + digits(v); return 'https://t.me/' + encodeURIComponent(v.replace(/^@/, '')); }
  function webLink(v, base) { v = String(v || '').trim(); if (!v) return ''; if (/^https?:/i.test(v)) return safeUrl(v); if (/^[\w-]+\.[a-z]{2,}\//i.test(v)) return 'https://' + v; return base + encodeURIComponent(v.replace(/^@/, '')); }

  /* ---------- видео: файл или ссылка на VK Видео, Rutube, YouTube ---------- */
  function embedUrl(src) {
    var m;
    if ((m = src.match(/(?:vk\.com|vk\.ru|vkvideo\.ru)\/.*?video(-?\d+)_(\d+)/i))) return 'https://vk.com/video_ext.php?oid=' + m[1] + '&id=' + m[2] + '&hd=2&autoplay=1';
    if ((m = src.match(/rutube\.ru\/(?:video|play\/embed|shorts)\/([a-z0-9]+)/i))) return 'https://rutube.ru/play/embed/' + m[1];
    return '';
  }

  /* ---------- вывод ---------- */
  function fillText() {
    $$('[data-t]').forEach(function (el) { var v = path(C, el.getAttribute('data-t')); el.textContent = v == null ? '' : v; });
  }
  function setMeta() {
    var s = C.studio, title = (C.seo && C.seo.title) || (s.name + ' — ' + s.kind.toLowerCase() + ', ' + s.city);
    var desc = (C.seo && C.seo.description) || (s.kind + ' «' + s.name + '», ' + s.city + '. ' + s.tagline + '. Цены, работы мастеров, отзывы и запись на консультацию.');
    document.title = title;
    [['meta[name="description"]', desc], ['meta[property="og:title"]', title], ['meta[property="og:description"]', desc]].forEach(function (p) { var m = $(p[0]); if (m) m.setAttribute('content', p[1]); });
  }
  var NAV = [['about', 'О студии'], ['services', 'Цены'], ['masters', 'Мастера'], ['portfolio', 'Работы'], ['video', 'Видео', 1], ['reviews', 'Отзывы'], ['faq', 'Вопросы', 1], ['booking', 'Контакты']]; /* третий элемент: пункт только для мобильного меню */
  function sectionOn(k) {
    var on = !C.settings.sections || C.settings.sections[k] !== false;
    var lists = { services: C.services, masters: C.masters, portfolio: C.portfolio, video: C.videos, process: C.process, reviews: C.reviews, faq: C.faq };
    if (lists[k] && !lists[k].length) on = false;
    return on;
  }
  function renderNav() {
    $$('[data-sec]').forEach(function (sec) { sec.hidden = !sectionOn(sec.getAttribute('data-sec')); });
    var items = NAV.filter(function (n) { return sectionOn(n[0]); });
    $('#nav').innerHTML = items.filter(function (n) { return !n[2]; }).map(function (n) { return '<a href="#' + n[0] + '">' + n[1] + '</a>'; }).join('');
    $('#mmenuNav').innerHTML = items.map(function (n, i) { return '<a href="#' + n[0] + '" style="--i:' + i + '">' + n[1] + '</a>'; }).join('');
    var c = C.contacts, foot = '';
    if (c.phone) foot += '<a class="btn btn--ghost" href="tel:' + esc(c.phone) + '">' + esc(c.phoneDisplay || c.phone) + '</a>';
    foot += '<a class="btn btn--primary" href="#booking">Записаться</a>';
    $('#mmenuFoot').innerHTML = foot;
    var hp = $('#headerPhone');
    if (c.phone) { hp.href = 'tel:' + c.phone; hp.textContent = c.phoneDisplay || c.phone; } else hp.hidden = true;
  }
  function renderHero() {
    $('#heroKind').innerHTML = '<b>' + esc(C.studio.kind) + '</b>, ' + esc(C.studio.city);
    $('#heroTitle').innerHTML = String(C.hero.title || '').split(/\s+/).map(function (w, i) { return '<span class="ln" style="--i:' + i + '"><span>' + esc(w) + '</span></span>'; }).join(' ');
    window.Art && window.Art.render($('#heroArt'), C.theme.heroArt);
    $('#heroStats').parentElement.hidden = !(C.hero.stats || []).length;
    $('#heroStats').innerHTML = (C.hero.stats || []).map(function (s) { return '<div><dt data-count>' + esc(s.value) + '</dt><dd>' + esc(s.label) + '</dd></div>'; }).join('');
    var list = (C.marquee || []).filter(Boolean);
    $('#marquee').hidden = !list.length;
    var one = list.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('');
    while (list.length && one.length < 2400 && one.split('<span>').length < 16) one += one;
    $('#marqueeTrack').innerHTML = one + one;
  }
  function renderLists() {
    $('#aboutPoints').innerHTML = (C.about.points || []).map(function (p, i) {
      return '<li class="rv" style="--d:' + i + '">' + POINT_ICONS[i % POINT_ICONS.length] + '<div><h3 class="h3">' + esc(p.title) + '</h3><p>' + esc(p.text) + '</p></div></li>';
    }).join('');
    $('#servicesList').innerHTML = (C.services || []).map(function (s, i) {
      return '<li class="rv" style="--d:' + Math.min(i, 5) + '"><h3 class="h3">' + esc(s.title) + '</h3><p>' + esc(s.desc) + '</p><div class="price"><b>' + esc(s.price) + '</b>' + (s.duration ? '<small>' + esc(s.duration) + '</small>' : '') + '</div></li>';
    }).join('');
    $('#stepsList').innerHTML = (C.process || []).map(function (s, i) { return '<li style="--d:' + i + '"><h3 class="h3">' + esc(s.title) + '</h3><p>' + esc(s.text) + '</p></li>'; }).join('');
    $('#stepsList').style.gridTemplateColumns = window.innerWidth > 900 ? 'repeat(' + Math.max(1, (C.process || []).length) + ', minmax(0, 1fr))' : '';
    $('#careList').innerHTML = (C.care || []).map(function (s, i) { return '<li class="rv" style="--d:' + i + '"><h3 class="h3">' + esc(s.title) + '</h3><p>' + esc(s.text) + '</p></li>'; }).join('');
    $('#contraList').innerHTML = (C.contra || []).map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('');
    var careOn = (C.care || []).length || (C.contra || []).length; if (!careOn) $('#care').hidden = true;
    $('#faqList').innerHTML = (C.faq || []).map(function (f, i) {
      return '<div class="faq__item"><h3 style="margin:0"><button class="faq__q" type="button" aria-expanded="' + (i === 0) + '" aria-controls="fa' + i + '"><span>' + esc(f.q) + '</span><i aria-hidden="true"></i></button></h3><div class="faq__a" id="fa' + i + '" role="region"><div><p>' + esc(f.a) + '</p></div></div></div>';
    }).join('');
    $('#reviewsTrack').innerHTML = (C.reviews || []).map(function (r) {
      var stars = ''; for (var i = 1; i <= 5; i++) stars += ICON.star.replace('<svg', '<svg' + (i > (r.rating || 5) ? ' class="off"' : ''));
      var meta = [r.source, fmtDate(r.date)].filter(Boolean).join(', ');
      return '<article class="review"><div class="review__stars" role="img" aria-label="Оценка ' + (r.rating || 5) + ' из 5">' + stars + '</div><blockquote>' + esc(r.text) + '</blockquote><footer><b>' + esc(r.name) + '</b><span>' + esc(meta) + '</span></footer></article>';
    }).join('');
  }
  function fmtDate(d) { if (!d) return ''; var m = String(d).match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[3] + '.' + m[2] + '.' + m[1] : String(d); }

  function renderMasters() {
    $('#mastersList').innerHTML = (C.masters || []).map(function (m, i) {
      return '<li class="master rv" style="--d:' + (i % 4) + '"><div class="master__ph" data-media="' + esc(m.photo) + '" data-alt="' + esc(m.name) + '">' + ph('person', 'Фото мастера') + '</div><h3 class="h3">' + esc(m.name) + '</h3><p class="role">' + esc(m.role) + '</p><p>' + esc([m.styles, m.experience].filter(Boolean).join('. ')) + '</p></li>';
    }).join('');
  }
  /* Подставляем настоящие файлы вместо заглушек */
  function hydrateMedia(root) {
    $$('[data-media]', root).forEach(function (box) {
      var src = box.getAttribute('data-media'); if (!src) return;
      Store.resolveMedia(src).then(function (u) {
        if (!u) return;
        var img = new Image(); img.alt = box.getAttribute('data-alt') || ''; img.loading = 'lazy'; img.decoding = 'async';
        img.onload = function () { var p = $('.ph', box); if (p) p.remove(); };
        img.src = u; box.insertBefore(img, box.firstChild);
      });
    });
  }

  /* ---------- портфолио и лайтбокс ---------- */
  var galItems = [], lbIndex = 0, lbLast = null;
  function renderGallery() {
    var items = C.portfolio || [], styles = [];
    items.forEach(function (p) { if (p.style && styles.indexOf(p.style) < 0) styles.push(p.style); });
    $('#portfolioFilter').innerHTML = styles.length > 1 ? ['Все'].concat(styles).map(function (s, i) { return '<button type="button" class="chip" aria-pressed="' + (i === 0) + '" data-style="' + esc(i ? s : '') + '">' + esc(s) + '</button>'; }).join('') : '';
    $('#gallery').innerHTML = items.map(function (p, i) {
      return '<li class="rv" style="--d:' + (i % 4) + '" data-style="' + esc(p.style) + '"><button type="button" class="tile" data-i="' + i + '" data-media="' + esc(p.src) + '" data-alt="' + esc(p.title || 'Работа студии') + '" aria-label="Открыть: ' + esc(p.title || 'работа') + '">' + ph('photo', 'Здесь будет фото работы') + '<span class="tile__cap"><span>' + esc(p.title) + '</span><span>' + esc(p.style) + '</span></span><span class="tile__glare"></span></button></li>';
    }).join('');
    galItems = items;
  }
  function visibleIdx() { return $$('#gallery li:not(.is-out) .tile').map(function (t) { return +t.getAttribute('data-i'); }); }
  function lbShow(i) {
    lbIndex = i; var p = galItems[i]; if (!p) return;
    var media = $('#lbMedia'); media.innerHTML = ph('photo', 'Здесь будет фото работы'); media.style.animation = 'none'; void media.offsetWidth; media.style.animation = '';
    $('#lbCap').textContent = [p.title, p.style].filter(Boolean).join(', ');
    if (p.src) Store.resolveMedia(p.src).then(function (u) { if (u && lbIndex === i) media.innerHTML = '<img src="' + esc(u) + '" alt="' + esc(p.title || '') + '">'; });
  }
  function lbOpen(i) { lbLast = document.activeElement; $('#lightbox').hidden = false; document.body.classList.add('is-locked'); lbShow(i); $('#lbClose').focus(); }
  function lbClose() { $('#lightbox').hidden = true; document.body.classList.remove('is-locked'); if (lbLast) lbLast.focus(); }
  function lbStep(d) { var v = visibleIdx(), k = v.indexOf(lbIndex); if (!v.length) return; lbShow(v[(k + d + v.length) % v.length]); }
  function bindGallery() {
    $('#portfolioFilter').addEventListener('click', function (e) {
      var b = e.target.closest('.chip'); if (!b) return;
      $$('.chip', this).forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
      var st = b.getAttribute('data-style');
      $$('#gallery li').forEach(function (li) { li.classList.toggle('is-out', !!st && li.getAttribute('data-style') !== st); });
    });
    $('#gallery').addEventListener('click', function (e) { var t = e.target.closest('.tile'); if (t) lbOpen(+t.getAttribute('data-i')); });
    if (fine && !reduce) {
      $('#gallery').addEventListener('pointermove', function (e) {
        var t = e.target.closest('.tile'); if (!t) return;
        var r = t.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        t.style.setProperty('--ry', ((x - .5) * 10).toFixed(2) + 'deg'); t.style.setProperty('--rx', ((.5 - y) * 10).toFixed(2) + 'deg');
        t.style.setProperty('--gx', (x * 100).toFixed(0) + '%'); t.style.setProperty('--gy', (y * 100).toFixed(0) + '%');
      });
      $('#gallery').addEventListener('pointerout', function (e) { var t = e.target.closest('.tile'); if (t && !t.contains(e.relatedTarget)) { t.style.setProperty('--rx', '0deg'); t.style.setProperty('--ry', '0deg'); } });
    }
    $('#lbClose').addEventListener('click', lbClose);
    $('#lbPrev').addEventListener('click', function () { lbStep(-1); });
    $('#lbNext').addEventListener('click', function () { lbStep(1); });
    $('#lightbox').addEventListener('click', function (e) { if (e.target === this || e.target.classList.contains('lightbox__fig')) lbClose(); });
    document.addEventListener('keydown', function (e) {
      if ($('#lightbox').hidden) return;
      if (e.key === 'Escape') lbClose(); if (e.key === 'ArrowLeft') lbStep(-1); if (e.key === 'ArrowRight') lbStep(1);
      if (e.key === 'Tab') { var f = $$('#lightbox button'), i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); }
    });
    var sx = 0; $('#lightbox').addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true });
    $('#lightbox').addEventListener('touchend', function (e) { var dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) lbStep(dx < 0 ? 1 : -1); }, { passive: true });
  }

  /* ---------- видео ---------- */
  function renderVideos() {
    $('#videosList').innerHTML = (C.videos || []).map(function (v, i) {
      return '<li class="vid rv" style="--d:' + (i % 3) + '"><div class="vid__box" data-v="' + i + '">' + ph('video', 'Здесь будет видео') + '</div><h3>' + esc(v.title) + '</h3></li>';
    }).join('');
    (C.videos || []).forEach(function (v, i) {
      if (!v.src) return;
      var box = $('.vid__box[data-v="' + i + '"]'), emb = embedUrl(v.src);
      function poster() { if (v.poster) Store.resolveMedia(v.poster).then(function (u) { if (u) { var im = new Image(); im.alt = ''; im.src = u; box.insertBefore(im, box.firstChild); } }); }
      if (emb) {
        box.innerHTML = '<button type="button" class="vid__play" aria-label="Смотреть видео: ' + esc(v.title) + '"><i></i></button>'; poster();
        box.firstChild.addEventListener('click', function () { box.innerHTML = '<iframe src="' + esc(emb) + '" title="' + esc(v.title) + '" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe>'; });
      } else if (/^https?:\/\//i.test(v.src) && !/\.(mp4|webm|mov)(\?|$)/i.test(v.src)) {
        /* Другие площадки (например, YouTube) не встраиваем: открываем в новой вкладке */
        box.innerHTML = '<a class="vid__play" target="_blank" rel="noopener" href="' + esc(safeUrl(v.src)) + '" aria-label="Смотреть видео: ' + esc(v.title) + '"><i></i></a>'; poster();
      } else {
        Store.resolveMedia(v.src).then(function (u) {
          if (!u || !/^(blob:|https?:|uploads\/|\.?\/?[\w%./-]+$)/i.test(u)) return;
          var vd = document.createElement('video'); vd.controls = true; vd.preload = 'metadata'; vd.playsInline = true; vd.src = u;
          box.innerHTML = ''; box.appendChild(vd);
          if (v.poster) Store.resolveMedia(v.poster).then(function (p) { if (p) vd.poster = p; });
        });
      }
    });
  }

  /* ---------- калькулятор ---------- */
  var calcText = '';
  function renderCalc() {
    var k = C.calculator, groups = [['sizes', 'Размер'], ['styles', 'Стиль'], ['colors', 'Цвет']];
    $('#calcGroups').innerHTML = groups.filter(function (g) { return (k[g[0]] || []).length; }).map(function (g) {
      return '<fieldset><legend>' + g[1] + '</legend><div class="opts">' + k[g[0]].map(function (o, i) { return '<label><input type="radio" name="calc_' + g[0] + '" value="' + i + '"' + (i === 0 ? ' checked' : '') + '><span>' + esc(o.label) + '</span></label>'; }).join('') + '</div></fieldset>';
    }).join('');
    var out = $('#calcPrice'), cur = 0, raf = 0;
    function calc() {
      var total = +k.base || 0, parts = [];
      groups.forEach(function (g) { var r = $('input[name="calc_' + g[0] + '"]:checked'); if (r) { var o = k[g[0]][+r.value]; total *= (+o.k || 1); parts.push(o.label.toLowerCase()); } });
      total = Math.round(total / 100) * 100;
      calcText = 'Расчёт с сайта: ' + parts.join(', ') + ' — от ' + total.toLocaleString('ru-RU') + ' ₽';
      cancelAnimationFrame(raf);
      var from = cur, t0 = performance.now();
      (function step(t) { var p = reduce ? 1 : Math.min(1, (t - t0) / 500), e = 1 - Math.pow(1 - p, 3); cur = Math.round(from + (total - from) * e); out.textContent = cur.toLocaleString('ru-RU'); if (p < 1) raf = requestAnimationFrame(step); })(t0);
    }
    $('#calcGroups').addEventListener('change', calc); calc();
    $('#calcCta').addEventListener('click', function () {
      var form = $('#bookingForm'), idea = form.elements.idea;
      var notes = idea.value.split('\n').filter(function (line) {
        return !line.startsWith('Расчёт с сайта: ');
      }).join('\n').trimEnd();
      idea.value = [notes, calcText].filter(Boolean).join('\n');
      $('#formDone').hidden = true;
      form.hidden = false;
    });
  }

  /* ---------- контакты, подвал ---------- */
  function renderContacts() {
    var c = C.contacts, rows = [];
    if (c.phone) rows.push(['Телефон', '<a href="tel:' + esc(c.phone) + '">' + esc(c.phoneDisplay || c.phone) + '</a>']);
    if (c.address) rows.push(['Адрес', esc(c.address) + (c.addressNote ? '<small>' + esc(c.addressNote) + '</small>' : '') + (safeUrl(c.mapLink) ? '<small><a href="' + esc(safeUrl(c.mapLink)) + '" target="_blank" rel="noopener">Открыть на карте</a></small>' : '')]);
    if (c.hours) rows.push(['Режим работы', esc(c.hours)]);
    if (c.email) rows.push(['Почта', '<a href="mailto:' + esc(c.email) + '">' + esc(c.email) + '</a>']);
    $('#contactsList').innerHTML = rows.map(function (r) { return '<div><dt>' + r[0] + '</dt><dd>' + r[1] + '</dd></div>'; }).join('');
    var soc = [['WhatsApp', waLink(c.whatsapp)], ['Telegram', tgLink(c.telegram)], ['ВКонтакте', webLink(c.vk, 'https://vk.com/')], ['Max', safeUrl(c.max)], ['Онлайн-запись', safeUrl(c.bookingUrl)]];
    $('#socials').innerHTML = soc.filter(function (s) { return s[1]; }).map(function (s) { return '<a class="social" href="' + esc(s[1]) + '" target="_blank" rel="noopener">' + s[0] + '</a>'; }).join('');
    var fab = $('#fab'), link = waLink(c.whatsapp) || tgLink(c.telegram) || (c.phone ? 'tel:' + c.phone : '');
    if (link) { fab.hidden = false; fab.innerHTML = '<a href="' + esc(link) + '"' + (link.indexOf('tel:') ? ' target="_blank" rel="noopener"' : '') + ' aria-label="Связаться со студией">' + (waLink(c.whatsapp) ? ICON.wa : tgLink(c.telegram) ? ICON.tg : ICON.phone) + '</a>'; }
  }
  function renderFooter() {
    $('#footerAddr').textContent = C.contacts.address;
    $('#footerCopy').textContent = 'Концепт сайта «' + C.studio.name + '»';
    var age = $('#ageMark');
    age.textContent = C.legal.ageMark;
    age.hidden = !C.legal.ageMark;
  }

  /* ---------- форма записи в концепте ---------- */
  function bindForm() {
    var form = $('#bookingForm'), done = $('#formDone');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      form.hidden = true;
      done.hidden = false;
      done.focus();
    });
    form.querySelector('button[type="submit"]').disabled = false;
    $('#formAgain').addEventListener('click', function () {
      form.reset();
      done.hidden = true;
      form.hidden = false;
      form.elements.idea.focus();
    });
  }

  /* ---------- эффекты ---------- */
  function effects() {
    /* появление при прокрутке */
    var targets = $$('.rv, .sec__head, .about__head, .steps, .calc, .faq, .booking, .care');
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }); }, { rootMargin: '0px 0px -8% 0px', threshold: .08 });
      targets.forEach(function (t) { io.observe(t); });
      /* подсветка пункта меню */
      var links = {}; $$('#nav a').forEach(function (a) { links[a.getAttribute('href').slice(1)] = a; });
      var so = new IntersectionObserver(function (es) { es.forEach(function (e) { var a = links[e.target.id]; if (a) a.classList.toggle('is-active', e.isIntersecting); }); }, { rootMargin: '-45% 0px -50% 0px' });
      $$('main section[id]').forEach(function (s) { so.observe(s); });
    } else targets.forEach(function (t) { t.classList.add('is-in'); });

    /* шапка и полоса прогресса */
    var header = $('#header'), bar = $('#progressBar'), lastY = 0, tick = false, art = $('#heroArt');
    function onScroll() {
      var y = window.scrollY, max = document.documentElement.scrollHeight - window.innerHeight;
      header.classList.toggle('is-stuck', y > 20);
      header.classList.toggle('is-hidden', y > 600 && y > lastY && $('#mobileMenu').hidden);
      bar.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, y / max) : 0) + ')';
      if (art && !reduce && y < window.innerHeight) art.style.transform = 'translate3d(0,' + (y * .12).toFixed(1) + 'px,0)';
      /* гирлянда новогоднего режима висит под шапкой, где бы та ни была */
      var hidden = header.classList.contains('is-hidden');
      document.documentElement.style.setProperty('--header-shift', (hidden ? -header.offsetHeight : Math.max(0, Math.round(header.getBoundingClientRect().top))) + 'px');
      lastY = y; tick = false;
    }
    window.addEventListener('scroll', function () { if (!tick) { tick = true; requestAnimationFrame(onScroll); } }, { passive: true });
    onScroll();

    /* мобильное меню */
    var burger = $('#burger'), menu = $('#mobileMenu');
    function setMenu(open) { menu.hidden = !open; burger.setAttribute('aria-expanded', open); burger.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню'); document.body.classList.toggle('is-locked', open); }
    burger.addEventListener('click', function () { setMenu(menu.hidden); });
    menu.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); burger.focus(); } });
    window.addEventListener('resize', function () { if (window.innerWidth > 1180 && !menu.hidden) setMenu(false); });

    /* вопросы-ответы */
    $('#faqList').addEventListener('click', function (e) { var b = e.target.closest('.faq__q'); if (!b) return; b.setAttribute('aria-expanded', b.getAttribute('aria-expanded') !== 'true'); });

    /* отзывы: стрелки и автопрокрутка */
    var track = $('#reviewsTrack'), hold = false;
    function slide(d) { var card = $('.review', track); if (!card) return; var w = card.getBoundingClientRect().width + 20, max = track.scrollWidth - track.clientWidth; var x = track.scrollLeft + d * w; if (x > max + 10) x = 0; if (x < -10) x = max; track.scrollTo({ left: x, behavior: reduce ? 'auto' : 'smooth' }); }
    $('#revPrev').addEventListener('click', function () { slide(-1); }); $('#revNext').addEventListener('click', function () { slide(1); });
    track.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') slide(1); if (e.key === 'ArrowLeft') slide(-1); });
    ['pointerenter', 'focusin', 'touchstart'].forEach(function (ev) { track.addEventListener(ev, function () { hold = true; }, { passive: true }); });
    ['pointerleave', 'focusout'].forEach(function (ev) { track.addEventListener(ev, function () { hold = false; }); });
    if (!reduce) setInterval(function () { var r = track.getBoundingClientRect(); if (!hold && !document.hidden && r.top < window.innerHeight && r.bottom > 0 && track.scrollWidth > track.clientWidth + 20) slide(1); }, 5200);

    /* счётчики на первом экране */
    $$('[data-count]').forEach(function (el) {
      var m = el.textContent.match(/^(\d+)(\D.*)?$/); if (!m || reduce || +m[1] < 2) return;
      var to = +m[1], tail = m[2] || '', t0 = performance.now() + 1100;
      el.textContent = '0' + tail;
      (function step(t) { var p = Math.max(0, Math.min(1, (t - t0) / 1400)); el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))) + tail; if (p < 1) requestAnimationFrame(step); })(performance.now());
    });

    /* «магнитные» кнопки и всплеск краски при нажатии */
    if (fine && !reduce) $$('[data-magnetic]').forEach(function (b) {
      b.addEventListener('pointermove', function (e) { var r = b.getBoundingClientRect(); b.style.transform = 'translate(' + ((e.clientX - r.left - r.width / 2) * .22).toFixed(1) + 'px,' + ((e.clientY - r.top - r.height / 2) * .3).toFixed(1) + 'px)'; });
      b.addEventListener('pointerleave', function () { b.style.transform = ''; });
    });
    document.addEventListener('pointerdown', function (e) {
      var b = e.target.closest && e.target.closest('.btn'); if (!b || reduce) return;
      var r = b.getBoundingClientRect(), s = document.createElement('span'); s.className = 'splash'; s.style.left = (e.clientX - r.left) + 'px'; s.style.top = (e.clientY - r.top) + 'px';
      b.appendChild(s); setTimeout(function () { s.remove(); }, 750);
    });

    /* рисунок на первом экране слегка следует за курсором */
    if (fine && !reduce && art) $('#hero').addEventListener('pointermove', function (e) { var svg = art.firstElementChild; if (svg) svg.style.transform = 'translate(' + ((e.clientX / window.innerWidth - .5) * -18).toFixed(1) + 'px,' + ((e.clientY / window.innerHeight - .5) * -14).toFixed(1) + 'px)'; });

    if (C.settings.cursorInk !== false && fine && !reduce) inkTrail();
  }

  /* след краски за курсором */
  function inkTrail() {
    var cv = $('#inkCanvas'), ctx = cv.getContext('2d'), dpr = Math.min(2, window.devicePixelRatio || 1), ps = [], run = false, lx = 0, ly = 0;
    var col = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#fff';
    function size() { cv.width = window.innerWidth * dpr; cv.height = window.innerHeight * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    size(); window.addEventListener('resize', size);
    function add(x, y, r, life, vx, vy) { if (ps.length < 140) ps.push({ x: x, y: y, r: r, l: life, m: life, vx: vx || 0, vy: vy || 0 }); if (!run) { run = true; requestAnimationFrame(loop); } }
    function loop() {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight); ctx.fillStyle = col;
      for (var i = ps.length - 1; i >= 0; i--) { var p = ps[i]; p.l--; if (p.l <= 0) { ps.splice(i, 1); continue; } p.x += p.vx; p.y += p.vy; p.vy += .04; p.vx *= .96; var k = p.l / p.m; ctx.globalAlpha = k * .5; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (.4 + k * .6), 0, 6.283); ctx.fill(); }
      if (ps.length) requestAnimationFrame(loop); else { run = false; ctx.clearRect(0, 0, window.innerWidth, window.innerHeight); }
    }
    window.addEventListener('pointermove', function (e) { var dx = e.clientX - lx, dy = e.clientY - ly, d = Math.sqrt(dx * dx + dy * dy); if (d < 14) return; lx = e.clientX; ly = e.clientY; add(e.clientX, e.clientY, Math.min(5, 1.5 + d * .04), 26); }, { passive: true });
    window.addEventListener('pointerdown', function (e) { for (var i = 0; i < 12; i++) { var a = Math.random() * 6.283, s = 1 + Math.random() * 3.5; add(e.clientX, e.clientY, 1.5 + Math.random() * 3.5, 30 + Math.random() * 20, Math.cos(a) * s, Math.sin(a) * s); } }, { passive: true });
    document.addEventListener('ny:change', function () { setTimeout(function () { col = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || col; }, 50); });
  }

  function misc() {
    if (C.settings.demoBanner && !sessionGet('demo_hidden')) { $('#demoBar').hidden = false; }
    $('#demoBarClose').addEventListener('click', function () { $('#demoBar').hidden = true; window.dispatchEvent(new Event('scroll')); try { sessionStorage.setItem('demo_hidden', '1'); } catch (e) {} });
  }
  function sessionGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }

  function start() {
    var done = false;
    function show() { if (done) return; done = true; document.body.classList.remove('is-loading'); }
    if (C.settings.preloader === false || reduce) { document.documentElement.classList.add('no-preloader'); }
    var min = (C.settings.preloader === false || reduce) ? 0 : 1150;
    var fonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    Promise.all([fonts, new Promise(function (r) { setTimeout(r, min); })]).then(show);
    setTimeout(show, 3000);
    var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { $('#stepsList').style.gridTemplateColumns = window.innerWidth > 900 ? 'repeat(' + Math.max(1, (C.process || []).length) + ', minmax(0, 1fr))' : ''; }, 120); });
  }

  Store.ready.then(function (content) {
    C = content;
    fillText(); setMeta(); renderNav(); renderHero(); renderLists(); renderMasters(); renderGallery(); renderVideos(); renderCalc(); renderContacts(); renderFooter();
    hydrateMedia(document); bindGallery(); bindForm(); effects(); misc(); start();
  }).catch(function (e) { document.body.classList.remove('is-loading'); if (window.console) console.error(e); });
})();
