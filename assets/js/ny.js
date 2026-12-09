/* Новогодний режим: снег, сугробы, гирлянда, искры, поздравление.
   Подключается последним. Работает и без store.js. Наружу отдаёт только window.NY. */
(function () {
  'use strict';

  var win = window, doc = document, root = doc.documentElement;
  var LS_KEY = 'tattoo_ny', SS_GREET = 'tattoo_ny_greet';
  var PI = Math.PI, TAU = PI * 2;

  /* ---------- состояние ---------- */
  var isOn = false;        // режим включён
  var disabled = false;    // студия отключила режим (settings.nyButton === false)
  var layer = null;        // общий контейнер .ny-layer
  var els = {};            // ссылки на части слоя
  var offTimer = 0, glintTimer = 0;
  var reduced = false;     // prefers-reduced-motion
  var light = false;       // светлая палитра
  var colors = { accent: '#c8a96a', accent2: '#7b5cff' };

  /* ---------- мелкие помощники ---------- */
  function lsGet(k) { try { return win.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { win.localStorage.setItem(k, v); } catch (e) {} }
  function ssGet(k) { try { return win.sessionStorage.getItem(k); } catch (e) { return null; } }
  function ssSet(k, v) { try { win.sessionStorage.setItem(k, v); } catch (e) {} }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function now() { return win.performance && performance.now ? performance.now() : Date.now(); }
  function el(tag, cls, html) {
    var n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (html) n.innerHTML = html;
    return n;
  }
  function closest(n, sel) {
    while (n && n.nodeType === 1) {
      var m = n.matches || n.msMatchesSelector || n.webkitMatchesSelector;
      if (m && m.call(n, sel)) return n;
      n = n.parentNode;
    }
    return null;
  }
  function each(list, fn) { for (var i = 0; i < list.length; i++) fn(list[i], i); }
  /* детерминированный генератор случайных чисел — чтобы шапки не «прыгали» при пересборке */
  function rng(seed) {
    var s = (seed * 9301 + 49297) % 233280;
    return function () { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  }

  /* настройки студии: из Store, а если его нет — из window.__CONTENT__ */
  function settings() {
    var c = null;
    try { c = win.Store && typeof win.Store.get === 'function' ? win.Store.get() : null; } catch (e) {}
    if (!c) c = win.__CONTENT__ || null;
    return (c && c.settings) || {};
  }

  /* ---------- иконка-снежинка (SVG, рисуем путём) ---------- */
  function flakePath(r) {
    var d = '', k, a, c, s, b;
    function p(x, y) { return (12 + x).toFixed(2) + ' ' + (12 + y).toFixed(2); }
    for (k = 0; k < 6; k++) {
      a = k * PI / 3 - PI / 2; c = Math.cos(a); s = Math.sin(a);
      d += 'M12 12L' + p(c * r, s * r);
      for (b = -1; b <= 1; b += 2) {
        var a2 = a + b * PI / 3.4;
        d += 'M' + p(c * r * .58, s * r * .58) + 'L' + p(c * r * .58 + Math.cos(a2) * r * .34, s * r * .58 + Math.sin(a2) * r * .34);
      }
    }
    return d;
  }
  var ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="' + flakePath(9.6) + '"/></svg>';

  /* ---------- кнопки-переключатели ---------- */
  function syncButtons() {
    var list;
    try { list = doc.querySelectorAll('[data-ny-toggle]'); } catch (e) { return; }
    each(list, function (b) {
      var ico = b.querySelector('.ny-btn__ico');
      if (ico && !ico.firstChild) ico.innerHTML = ICON;
      b.setAttribute('aria-pressed', isOn ? 'true' : 'false');
      if (disabled) b.setAttribute('hidden', ''); else if (b.hasAttribute('hidden') && b.getAttribute('data-ny-hid') === '1') b.removeAttribute('hidden');
      if (disabled) b.setAttribute('data-ny-hid', '1');
    });
    if (disabled) root.classList.add('ny-disabled'); else root.classList.remove('ny-disabled');
  }

  /* ---------- палитра: светлая/тёмная, акценты ---------- */
  function parseLum(str) {
    var m, r, g, b;
    str = String(str || '').trim();
    if ((m = /^#([0-9a-f]{3,8})$/i.exec(str))) {
      var h = m[1];
      if (h.length < 6) h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
      r = parseInt(h.substr(0, 2), 16); g = parseInt(h.substr(2, 2), 16); b = parseInt(h.substr(4, 2), 16);
    } else if ((m = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i.exec(str))) {
      r = +m[1]; g = +m[2]; b = +m[3];
    } else return -1;
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  }
  function readTheme() {
    var cs, was = light;
    try {
      cs = win.getComputedStyle(root);
      colors.accent = (cs.getPropertyValue('--accent') || '').trim() || colors.accent;
      colors.accent2 = (cs.getPropertyValue('--accent2') || '').trim() || colors.accent;
      var l = parseLum(cs.getPropertyValue('--bg'));
      light = l >= 0 ? l > 0.6 : root.getAttribute('data-scheme') === 'light';
    } catch (e) { light = root.getAttribute('data-scheme') === 'light'; }
    if (root.getAttribute('data-scheme') === 'light') light = true;
    if (was !== light || !sprites) makeSprites();
  }

  /* ======================================================================
     СНЕГ НА CANVAS
     ====================================================================== */
  var cv = null, ctx = null, W = 0, H = 0, dpr = 1;
  var flakes = [], baseCount = 0, parts = [];
  var sprites = null;
  var raf = 0, lastT = 0, time = 0;
  var frames = 0, drawMs = 0;
  var wind = 0, pointerWind = 0, tiltWind = 0, lastPX = null, lastScroll = 0;
  var bliz = 0, blizUntil = 0, blizDir = 1;   // bliz: 0..1 — сила метели

  /* заранее рисуем спрайты: мягкий кружок, резная снежинка, звёздочка */
  function makeSprites() {
    var col = light ? '108,150,205' : '255,255,255';
    function mk(size, fn) {
      var c = doc.createElement('canvas'); c.width = c.height = size;
      var x = c.getContext('2d'); if (x) fn(x, size);
      return c;
    }
    try {
      sprites = {
        soft: mk(48, function (x, s) {
          var g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
          g.addColorStop(0, 'rgba(' + col + ',1)'); g.addColorStop(.38, 'rgba(' + col + ',.85)');
          g.addColorStop(.7, 'rgba(' + col + ',.22)'); g.addColorStop(1, 'rgba(' + col + ',0)');
          x.fillStyle = g; x.fillRect(0, 0, s, s);
        }),
        crisp: mk(32, function (x, s) {
          var g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
          g.addColorStop(0, 'rgba(' + col + ',1)'); g.addColorStop(.62, 'rgba(' + col + ',.95)'); g.addColorStop(1, 'rgba(' + col + ',0)');
          x.fillStyle = g; x.fillRect(0, 0, s, s);
        }),
        star: mk(96, function (x, s) {
          var c = s / 2, R = s / 2 - 6, k, a, b;
          x.translate(c, c); x.strokeStyle = 'rgba(' + col + ',1)'; x.lineCap = 'round';
          x.shadowColor = 'rgba(' + (light ? col : '190,225,255') + ',.8)'; x.shadowBlur = 5;
          for (k = 0; k < 6; k++) {
            a = k * PI / 3;
            x.lineWidth = 4.2; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a) * R, Math.sin(a) * R); x.stroke();
            x.lineWidth = 3.2;
            for (b = -1; b <= 1; b += 2) {
              var a2 = a + b * PI / 3.3;
              x.beginPath(); x.moveTo(Math.cos(a) * R * .5, Math.sin(a) * R * .5);
              x.lineTo(Math.cos(a) * R * .5 + Math.cos(a2) * R * .32, Math.sin(a) * R * .5 + Math.sin(a2) * R * .32); x.stroke();
              x.beginPath(); x.moveTo(Math.cos(a) * R * .78, Math.sin(a) * R * .78);
              x.lineTo(Math.cos(a) * R * .78 + Math.cos(a2) * R * .18, Math.sin(a) * R * .78 + Math.sin(a2) * R * .18); x.stroke();
            }
          }
        }),
        spark: mk(48, function (x, s) {
          var c = s / 2;
          x.translate(c, c); x.fillStyle = 'rgba(' + col + ',1)';
          x.shadowColor = 'rgba(' + col + ',.9)'; x.shadowBlur = 6;
          x.beginPath();
          x.moveTo(0, -c + 5); x.quadraticCurveTo(2.5, -2.5, c - 5, 0); x.quadraticCurveTo(2.5, 2.5, 0, c - 5);
          x.quadraticCurveTo(-2.5, 2.5, -c + 5, 0); x.quadraticCurveTo(-2.5, -2.5, 0, -c + 5); x.fill();
        })
      };
    } catch (e) { sprites = null; }
  }

  function targetCount() {
    if (reduced) return 12;
    return Math.round(clamp(28 + W * H * 1.016e-4, 36, 160));
  }
  /* одна снежинка; z — слой глубины: 0 дальний, 1 средний, 2 ближний, 3 — редкая резная */
  function makeFlake(i, anywhere) {
    var u = Math.random(), z = u < .5 ? 0 : u < .85 ? 1 : 2;
    if (!reduced && i % 19 === 7) z = 3;
    var f = { z: z, x: Math.random() * (W + 40) - 20, y: anywhere ? Math.random() * H : -20 - Math.random() * 60,
      ph: Math.random() * TAU, fr: .5 + Math.random() * 1.1, rot: Math.random() * TAU, vr: (Math.random() - .5) * 1.2, tw: Math.random() * TAU };
    if (z === 0) { f.r = .9 + Math.random() * .8; f.vy = 16 + Math.random() * 14; f.a = .35 + Math.random() * .22; f.amp = 5; }
    else if (z === 1) { f.r = 1.6 + Math.random() * 1.0; f.vy = 30 + Math.random() * 22; f.a = .55 + Math.random() * .25; f.amp = 9; }
    else if (z === 2) { f.r = 2.8 + Math.random() * 1.5; f.vy = 54 + Math.random() * 30; f.a = .7 + Math.random() * .22; f.amp = 14; }
    else { f.r = 6 + Math.random() * 5; f.vy = 26 + Math.random() * 20; f.a = .6 + Math.random() * .3; f.amp = 16; }
    if (light) f.a = Math.min(1, f.a * 1.15);
    if (reduced) f.vy *= .45;
    return f;
  }
  function fillFlakes() {
    baseCount = targetCount();
    while (flakes.length < baseCount) flakes.push(makeFlake(flakes.length, true));
    if (bliz < .01 && flakes.length > baseCount) flakes.length = baseCount;
  }
  function sizeCanvas() {
    if (!cv) return;
    W = win.innerWidth || root.clientWidth || 0; H = win.innerHeight || root.clientHeight || 0;
    dpr = clamp(win.devicePixelRatio || 1, 1, 2);
    var w = Math.round(W * dpr), h = Math.round(H * dpr);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    fillFlakes();
  }

  function step(dt) {
    var i, f, n, k;
    time += dt;
    /* метель плавно нарастает и стихает */
    var want = now() < blizUntil ? 1 : 0;
    bliz += (want - bliz) * Math.min(1, dt * (want ? 2.4 : 1.1));
    if (bliz < .004 && !want) { bliz = 0; if (flakes.length > baseCount) flakes.length = baseCount; }
    /* ветер: медленные синусоиды + реакция на мышь/наклон, которая затухает */
    pointerWind *= Math.pow(.25, dt);
    wind = Math.sin(time * .31) * 11 + Math.sin(time * .113 + 1.7) * 8 + pointerWind + tiltWind
         + bliz * blizDir * (230 + Math.sin(time * 2.3) * 70);
    /* прокрутка страницы слегка сдвигает слои — параллакс */
    var sy = win.pageYOffset || 0, ds = clamp(sy - lastScroll, -80, 80); lastScroll = sy;
    var fall = 1 + bliz * 1.5;
    n = flakes.length;
    for (i = 0; i < n; i++) {
      f = flakes[i]; k = f.z === 3 ? 1.6 : (f.z + 1) * .62;
      f.x += (wind * k * .75 + Math.sin(time * f.fr + f.ph) * f.amp) * dt;
      f.y += f.vy * fall * dt - ds * .05 * k;
      f.rot += f.vr * dt * (1 + bliz * 3);
      if (f.y > H + 14) { f.y = -14 - Math.random() * 20; f.x = Math.random() * (W + 40) - 20; }
      else if (f.y < -90) f.y = H + 10;
      if (f.x > W + 24) f.x = -22; else if (f.x < -24) f.x = W + 22;
    }
    /* искры от кликов */
    for (i = parts.length - 1; i >= 0; i--) {
      f = parts[i]; f.life -= dt;
      if (f.life <= 0) { parts.splice(i, 1); continue; }
      f.vy += 240 * dt; f.vx *= Math.pow(.12, dt); f.vy *= Math.pow(.35, dt);
      f.x += (f.vx + wind * .2) * dt; f.y += f.vy * dt; f.rot += f.vr * dt;
    }
  }

  function draw() {
    if (!ctx || !sprites) return;
    var i, f, s, n = flakes.length, a, c, sn, extraA = Math.min(1, bliz * 1.6);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    for (i = 0; i < n; i++) {
      f = flakes[i]; if (f.z === 3) continue;
      a = f.a * (i >= baseCount ? extraA : 1);
      if (f.z === 2) a *= .86 + .14 * Math.sin(time * 1.7 + f.tw);
      ctx.globalAlpha = a;
      if (f.z === 2) { s = f.r * 3.1; ctx.drawImage(sprites.soft, f.x - s / 2, f.y - s / 2, s, s); }
      else { s = f.r * 2.3; ctx.drawImage(sprites.crisp, f.x - s / 2, f.y - s / 2, s, s); }
    }
    /* редкие резные снежинки — с вращением */
    for (i = 0; i < n; i++) {
      f = flakes[i]; if (f.z !== 3) continue;
      c = Math.cos(f.rot) * dpr; sn = Math.sin(f.rot) * dpr;
      ctx.setTransform(c, sn, -sn, c, f.x * dpr, f.y * dpr);
      ctx.globalAlpha = f.a * (i >= baseCount ? extraA : 1);
      ctx.drawImage(sprites.star, -f.r, -f.r, f.r * 2, f.r * 2);
    }
    /* искры */
    n = parts.length;
    for (i = 0; i < n; i++) {
      f = parts[i]; a = clamp(f.life / f.max * 1.6, 0, 1); s = f.size * (.5 + .5 * a);
      c = Math.cos(f.rot) * dpr; sn = Math.sin(f.rot) * dpr;
      ctx.setTransform(c, sn, -sn, c, f.x * dpr, f.y * dpr);
      ctx.globalAlpha = a;
      if (f.t === 2) { ctx.fillStyle = f.col; ctx.beginPath(); ctx.arc(0, 0, s * .22, 0, TAU); ctx.fill(); }
      else ctx.drawImage(f.t === 1 ? sprites.star : sprites.spark, -s / 2, -s / 2, s, s);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
  }

  /* сноп искр из точки (клик, лампочка, включение режима) */
  function burst(x, y, col, count) {
    if (!isOn || reduced || !ctx) return;
    var i, a, v, n = count || 12;
    for (i = 0; i < n; i++) {
      if (parts.length > 140) parts.shift();
      a = Math.random() * TAU; v = 60 + Math.random() * 170;
      parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 70, rot: Math.random() * TAU, vr: (Math.random() - .5) * 8,
        life: .55 + Math.random() * .5, max: 1.05, size: 7 + Math.random() * 11,
        t: i % 3 === 0 ? 2 : i % 3 === 1 ? 1 : 0,
        col: col || (i % 2 ? colors.accent : colors.accent2) });
    }
  }

  function frame(t) {
    raf = win.requestAnimationFrame(frame);
    var dt = (t - lastT) / 1000;
    if (dt < .012) return;                 // не чаще ~60 кадров/с даже на 120 Гц
    lastT = t;
    var t0 = now();
    step(Math.min(dt, .05));
    draw();
    trackCaps();
    if (time > progAt) nextProg();
    frames++; drawMs += now() - t0;
    api._frames = frames; api._drawMs = drawMs;
  }
  function startLoop() {
    if (raf || !isOn || doc.hidden || !win.requestAnimationFrame) return;
    lastT = now(); lastScroll = win.pageYOffset || 0;
    raf = win.requestAnimationFrame(frame);
  }
  function stopLoop() { if (raf) { win.cancelAnimationFrame(raf); raf = 0; } }

  /* ======================================================================
     СНЕЖНЫЕ ШАПКИ НА ЭЛЕМЕНТАХ [data-ny-snow] И ЛОГОТИПЕ
     Шапки лежат в нашем слое и только «следят» за координатами элемента:
     страницу не трогаем, вёрстка не сдвигается.
     ====================================================================== */
  var caps = [], capSeq = 0, io = null, mo = null, moTimer = 0, capTick = 0;

  /* контур шапки: бугристый верх, волнистый низ с каплями. eave — «карниз» (свисает вниз) */
  function capSVG(w, h, seed, eave) {
    var r = rng(seed), d, i, n, pts = [], x, y, t, id = 'ny-g' + (++capSeq), drip = h >= 8 ? 6 : 3, HH;
    function smooth(p) {
      var s = '', j;
      for (j = 1; j < p.length - 1; j++) {
        s += 'Q' + p[j][0].toFixed(1) + ' ' + p[j][1].toFixed(1) + ' ' +
          ((p[j][0] + p[j + 1][0]) / 2).toFixed(1) + ' ' + ((p[j][1] + p[j + 1][1]) / 2).toFixed(1);
      }
      return s;
    }
    if (eave) {
      HH = h + 9;
      n = Math.max(4, Math.round(w / 26));
      pts.push([w, 0]); pts.push([w, h * .5]);
      for (i = n - 1; i >= 1; i--) {
        t = i / n; y = h * (.45 + r() * .55);
        if (r() < .16) y = h + 3 + r() * 6;
        pts.push([t * w + (r() - .5) * 8, y]);
      }
      pts.push([0, h * .5]); pts.push([0, 0]);
      d = 'M0 0H' + w + 'V' + (h * .5).toFixed(1) + smooth(pts.slice(1)) + 'L0 0Z';
    } else {
      HH = h + drip + 2;
      n = Math.max(3, Math.round(w / 20));
      pts.push([0, h]); pts.push([0, h]);
      for (i = 1; i < n; i++) {
        t = i / n; y = h - h * Math.pow(Math.sin(PI * t), .42) * (.55 + r() * .45);
        pts.push([t * w + (r() - .5) * 6, Math.max(.8, y)]);
      }
      pts.push([w, h]); pts.push([w, h]);
      d = 'M0 ' + h + smooth(pts) + 'L' + w + ' ' + h;
      pts = [[w, h], [w, h]];
      n = Math.max(3, Math.round(w / 15));
      for (i = n - 1; i >= 1; i--) {
        t = i / n; y = h + .6 + r() * 2.2;
        if (r() < .13 && t > .08 && t < .92) y = h + 2.5 + r() * drip;
        pts.push([t * w + (r() - .5) * 5, y]);
      }
      pts.push([0, h]); pts.push([0, h]);
      d += smooth(pts) + 'L0 ' + h + 'Z';
    }
    return {
      h: HH,
      html: '<svg width="' + w + '" height="' + HH + '" viewBox="0 0 ' + w + ' ' + HH + '" aria-hidden="true" focusable="false">' +
        '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/>' +
        '<stop offset=".55" stop-color="#fff"/><stop offset="1" style="stop-color:var(--ny-snow-shade)"/></linearGradient></defs>' +
        '<path class="s" d="' + d + '" fill="url(#' + id + ')"/></svg>'
    };
  }

  function isFixed(n) {
    try {
      while (n && n !== doc.body && n.nodeType === 1) {
        var p = win.getComputedStyle(n).position;
        if (p === 'fixed' || p === 'sticky') return true;
        n = n.parentNode;
      }
    } catch (e) {}
    return false;
  }
  function removeCap(c) {
    if (io) { try { io.unobserve(c.el); } catch (e) {} }
    if (c.wrap.parentNode) c.wrap.parentNode.removeChild(c.wrap);
  }
  /* собрать список целей заново (страница могла перерисовать карточки) */
  function scanCaps() {
    if (!layer || !isOn) return;
    var list, i, j, found, keep = [];
    try { list = doc.querySelectorAll('[data-ny-snow], .logo'); } catch (e) { return; }
    for (i = 0; i < list.length && keep.length < 60; i++) {
      if (closest(list[i], '.ny-layer')) continue;
      found = null;
      for (j = 0; j < caps.length; j++) if (caps[j].el === list[i]) { found = caps[j]; break; }
      if (!found) {
        found = { el: list[i], wrap: el('div', 'ny-cap'), w: -1, x: null, y: null, vis: false, inView: !io, ok: true, seed: 11 + i * 7,
          logo: !list[i].hasAttribute('data-ny-snow'), fixed: false, eave: false };
        found.wrap.style.setProperty('--d', (.15 + (i % 5) * .12).toFixed(2) + 's');
        if (found.logo) found.wrap.className += ' ny-cap--logo';
        if (io) io.observe(found.el);
      }
      found.fixed = isFixed(found.el);
      var host = found.fixed ? els.capsFixed : els.capsDoc;
      if (found.wrap.parentNode !== host) host.appendChild(found.wrap);
      keep.push(found);
    }
    for (j = 0; j < caps.length; j++) if (keep.indexOf(caps[j]) < 0) removeCap(caps[j]);
    caps = keep;
  }
  function onIO(entries) {
    each(entries, function (en) {
      for (var j = 0; j < caps.length; j++) if (caps[j].el === en.target) {
        caps[j].inView = en.isIntersecting;
        if (en.isIntersecting && !reduced) caps[j].wrap.classList.add('is-in');
      }
    });
  }
  function visible(n) {
    try {
      if (n.checkVisibility) return n.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true, opacityProperty: true, visibilityProperty: true });
    } catch (e) {}
    return true;
  }
  /* вызывается каждый кадр: только чтение координат и запись transform своим же элементам */
  function trackCaps() {
    var n = caps.length, i, c, r, w, h, x, y, show, o1, o2, slow;
    if (!n) return;
    slow = (capTick++ % 12) === 0;
    o1 = els.capsDoc.getBoundingClientRect(); o2 = els.capsFixed.getBoundingClientRect();
    for (i = 0; i < n; i++) {
      c = caps[i];
      if (!c.inView) { if (c.vis) { c.vis = false; c.wrap.classList.remove('is-vis'); } continue; }
      r = c.el.getBoundingClientRect();
      if (slow) c.ok = visible(c.el);
      show = c.ok && r.width >= 14 && r.height >= 8;
      if (show !== c.vis) { c.vis = show; if (show) c.wrap.classList.add('is-vis'); else c.wrap.classList.remove('is-vis'); }
      if (!show) continue;
      if (slow || c.w < 0) measureCap(c, r);
      if (!c.built) continue;
      x = r.left + c.dx - (c.fixed ? o2.left : o1.left);
      y = (c.eave ? r.bottom - 1 : r.top + c.dy - c.h + 1) - (c.fixed ? o2.top : o1.top);
      if (c.x === null || Math.abs(x - c.x) > .4 || Math.abs(y - c.y) > .4) {
        c.x = x; c.y = y;
        c.wrap.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)' + (c.logo && c.tilt ? ' rotate(-5deg)' : '');
      }
    }
  }
  /* размеры и форма шапки под конкретный элемент (пересобираем только при смене ширины) */
  function measureCap(c, r) {
    var cs, rad = 0, fs = 16, w, h, dx = 0, dy = 0, eave = false, tilt = false, hasMedia;
    try {
      cs = win.getComputedStyle(c.el);
      rad = parseFloat(cs.borderTopLeftRadius) || 0; fs = parseFloat(cs.fontSize) || 16;
    } catch (e) {}
    if (c.logo) {
      hasMedia = !!c.el.querySelector('img, svg, picture, canvas');
      if (!hasMedia && r.height < fs * 2.4) {          // текстовый логотип: шапочка на первой букве
        w = Math.min(r.width, Math.max(16, fs * 1.05)); h = clamp(fs * .3, 4, 9);
        dx = -fs * .12; dy = r.height / 2 - fs * .40; tilt = true;
      } else { w = Math.min(r.width, Math.max(20, r.width * .5)); h = clamp(w * .16, 4, 9); dx = -1; dy = 1; tilt = true; }
    } else {
      eave = c.fixed && r.top <= 3 && r.width > (W || 300) * .6;   // шапка: сверху некуда — снег свисает с нижней кромки
      if (eave) { w = r.width; h = 5; }
      else {
        dx = Math.min(rad * .45, r.width * .12) + 1.5;
        w = r.width - dx * 2;
        h = r.height < 64 ? clamp(r.height * .2, 4.5, 8) : clamp(w * .05, 9, 16);
      }
    }
    w = Math.round(w);
    c.dx = dx; c.dy = dy; c.tilt = tilt;
    if (w === c.w && eave === c.eave && c.built) return;
    c.w = w; c.eave = eave;
    var s = capSVG(w, h, c.seed, eave);
    c.h = eave ? 0 : h;
    c.wrap.innerHTML = s.html;
    c.wrap.firstChild.style.transformOrigin = eave ? '50% 0' : '50% ' + h + 'px';
    c.built = true; c.x = null;
  }
  function watchDom() {
    if (mo || !win.MutationObserver || !doc.body) return;
    mo = new MutationObserver(function (list) {
      var i, t, mine = true;
      for (i = 0; i < list.length; i++) { t = list[i].target; if (!(layer && (t === layer || layer.contains(t)))) { mine = false; break; } }
      if (mine) return;                                  // свои же правки (таймер, шапки) не считаем
      clearTimeout(moTimer); moTimer = setTimeout(function () { syncButtons(); scanCaps(); }, 250);
    });
    mo.observe(doc.body, { childList: true, subtree: true });
  }
  function unwatchDom() { if (mo) { mo.disconnect(); mo = null; } clearTimeout(moTimer); }

  /* ======================================================================
     ГИРЛЯНДА
     ====================================================================== */
  var progAt = 0, prog = 0, garlandW = -1;
  var BULB_COLORS = ['var(--accent)', '#ffe3a6', '#ff4b5c', 'var(--accent2)', '#35d07f'];

  function buildGarland(instant) {
    var g = els.garland; if (!g) return;
    var w = root.clientWidth || win.innerWidth || 0;
    if (!w || w === garlandW) return;
    garlandW = w;
    var phone = w < 640;
    var swags = Math.max(2, Math.round(w / (phone ? 190 : 250)));
    var count = Math.max(6, Math.round(w / (phone ? 46 : 50)));
    var y0 = 7, seg = w / swags, i, k, t, x, y, depth, d = 'M-12 ' + (y0 - 5), html, a;
    function sag(k) { return (phone ? 15 : 21) + ((k * 7) % 3) * (phone ? 4 : 6); }
    for (k = 0; k < swags; k++) {
      depth = sag(k);
      d += (k === 0 ? 'L0 ' + y0 : '') + 'Q' + ((k + .5) * seg).toFixed(1) + ' ' + (y0 + depth * 2).toFixed(1) + ' ' + ((k + 1) * seg).toFixed(1) + ' ' + y0;
    }
    d += 'L' + (w + 12) + ' ' + (y0 - 5);
    html = '<svg width="' + w + '" height="84" aria-hidden="true" focusable="false"><path class="w" d="' + d + '"/>';
    for (k = 1; k < swags; k++) html += '<circle class="pin" cx="' + (k * seg).toFixed(1) + '" cy="' + y0 + '" r="2.2"/>';
    html += '</svg>';
    for (i = 0; i < count; i++) {
      x = (i + .5) / count * w; k = Math.min(swags - 1, Math.floor(x / seg)); t = (x - k * seg) / seg; depth = sag(k);
      y = y0 + 4 * depth * t * (1 - t);
      a = Math.atan(4 * depth * (1 - 2 * t) / seg) * 180 / PI * .7 + (((i * 37) % 9) - 4) * 1.2;
      html += '<span class="ny-bulb" data-i="' + i + '" style="left:' + x.toFixed(1) + 'px;top:' + y.toFixed(1) + 'px;--a:' + a.toFixed(1) + 'deg;--i:' + i +
        ';--odd:' + (i % 2) + ';--r:' + ((i * 61 % 17) / 17).toFixed(2) + ';--r2:' + ((i * 29 % 23) / 23).toFixed(2) + ';--c:' + BULB_COLORS[i % BULB_COLORS.length] + '">' +
        '<i class="ny-bulb__sock"></i><i class="ny-bulb__body"></i><i class="ny-bulb__pow"><i class="ny-bulb__lit"></i></i></span>';
    }
    if (instant) g.classList.add('is-instant'); else g.classList.remove('is-instant');
    g.innerHTML = html;
  }
  function nextProg() {
    progAt = time + 13;
    if (!els.garland || reduced) return;
    prog = (prog + 1) % 4;
    els.garland.setAttribute('data-prog', String(prog));
  }
  function onBulb(b, e) {
    var r = b.getBoundingClientRect(), i = (+b.getAttribute('data-i') || 0), n;
    n = ((+b.getAttribute('data-c') || i) + 1) % BULB_COLORS.length;   // каждый «дзынь» меняет цвет лампочки
    b.setAttribute('data-c', String(n)); b.style.setProperty('--c', BULB_COLORS[n]);
    if (reduced) return;
    b.classList.remove('is-pop'); void b.offsetWidth; b.classList.add('is-pop');
    var col = '#ffe3a6';
    try { col = win.getComputedStyle(b).getPropertyValue('--c').trim() || col; if (col.indexOf('var(') === 0) col = n === 0 ? colors.accent : colors.accent2; } catch (err) {}
    burst(r.left + r.width / 2, r.top + 14, col, 10);
    setTimeout(function () { b.classList.remove('is-pop'); }, 1050);
    if (e && e.stopPropagation) e.stopPropagation();
  }

  /* ======================================================================
     ПОЗДРАВЛЕНИЕ С ОБРАТНЫМ ОТСЧЁТОМ
     ====================================================================== */
  var toastTimer = 0, tickTimer = 0;
  function plural(n) {
    var a = n % 10, b = n % 100;
    if (a === 1 && b !== 11) return 'день';
    if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return 'дня';
    return 'дней';
  }
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function greeting(d) {
    d = d || new Date();
    if (d.getMonth() === 0 && d.getDate() <= 14) return { title: 'С Новым годом и Рождеством!', line: '', days: 0, time: '' };
    var left = Math.max(0, new Date(d.getFullYear() + 1, 0, 1, 0, 0, 0, 0).getTime() - d.getTime());
    var s = Math.floor(left / 1000), days = Math.floor(s / 86400);
    var hms = two(Math.floor(s % 86400 / 3600)) + ':' + two(Math.floor(s % 3600 / 60)) + ':' + two(s % 60);
    var dd = days > 0 ? days + ' ' + plural(days) + ' ' : '';
    return { title: 'С наступающим Новым годом!', line: 'До Нового года: ' + dd + hms, days: dd, time: hms };
  }
  function tickToast() {
    var g = greeting(), t = els.toast;
    if (!t) return;
    t.querySelector('.ny-toast__t').textContent = g.title;
    t.querySelector('.ny-toast__c').innerHTML = g.line ? 'До Нового года: <b>' + g.days + g.time + '</b>' : '';
  }
  function hideToast() {
    clearTimeout(toastTimer); clearInterval(tickTimer); tickTimer = 0;
    var t = els.toast; if (!t) return;
    t.classList.remove('is-open');
    toastTimer = setTimeout(function () { t.classList.remove('is-mounted'); }, 600);
  }
  function showToast() {
    var t = els.toast; if (!t) return;
    clearTimeout(toastTimer); clearInterval(tickTimer);
    tickToast();
    t.classList.add('is-mounted');
    void t.offsetWidth;
    var cap = t.querySelector('.ny-toast__cap'), w = Math.round(t.offsetWidth - 30);
    if (cap && w > 40) { var s = capSVG(w, 7, 5, false); cap.innerHTML = s.html; cap.style.transform = 'translate(15px,' + (-7 + .5) + 'px)'; }
    t.classList.add('is-open');
    tickTimer = setInterval(tickToast, 1000);
    toastTimer = setTimeout(hideToast, 7000);
  }

  /* ======================================================================
     СБОРКА СЛОЯ
     ====================================================================== */
  function driftSVG() {
    return '<svg viewBox="0 0 1440 46" preserveAspectRatio="none" aria-hidden="true" focusable="false">' +
      '<path class="a" d="M0 46V20C90 6 190 10 300 18S520 30 640 20 860 2 990 10s220 22 300 16 110-14 150-12V46Z"/>' +
      '<path class="b" d="M0 46V32C120 22 220 30 340 34s230-10 360-10 210 16 330 16 210-18 290-16 90 8 120 10V46Z"/></svg>';
  }
  function build() {
    if (layer || !doc.body) return;
    layer = el('div', 'ny-layer');
    layer.setAttribute('aria-hidden', 'true'); layer.setAttribute('hidden', '');
    els.capsDoc = el('div', 'ny-caps');
    els.capsFixed = el('div', 'ny-caps ny-caps--fixed');
    cv = els.canvas = el('canvas', 'ny-canvas');
    els.drift = el('div', 'ny-drift', driftSVG());
    els.garland = el('div', 'ny-garland'); els.garland.setAttribute('data-prog', '0');
    els.toast = el('div', 'ny-toast',
      '<span class="ny-toast__cap"></span><span class="ny-toast__ico">' + ICON + '</span>' +
      '<span class="ny-toast__body"><span class="ny-toast__t"></span><span class="ny-toast__c"></span></span>' +
      '<button class="ny-toast__x" type="button" tabindex="-1" title="Закрыть">×</button>');
    each([els.capsDoc, els.capsFixed, cv, els.drift, els.garland, els.toast], function (n) { layer.appendChild(n); });
    try { ctx = cv.getContext('2d'); } catch (e) { ctx = null; }
    /* единственные интерактивные части слоя: лампочки и тост */
    els.garland.addEventListener('pointerdown', function (e) { var b = closest(e.target, '.ny-bulb'); if (b) onBulb(b, e); });
    els.toast.addEventListener('click', function (e) { if (closest(e.target, '.ny-toast__x')) hideToast(); });
    els.toast.addEventListener('mouseenter', function () { clearTimeout(toastTimer); });
    els.toast.addEventListener('mouseleave', function () { if (els.toast.classList.contains('is-open')) toastTimer = setTimeout(hideToast, 2500); });
    if (win.IntersectionObserver) { try { io = new IntersectionObserver(onIO, { rootMargin: '120px' }); } catch (e) { io = null; } }
    doc.body.appendChild(layer);
  }

  /* ======================================================================
     ВКЛЮЧЕНИЕ / ВЫКЛЮЧЕНИЕ
     ====================================================================== */
  function emit() {
    var ev;
    try { ev = new CustomEvent('ny:change', { detail: { on: isOn } }); }
    catch (e) { try { ev = doc.createEvent('CustomEvent'); ev.initCustomEvent('ny:change', false, false, { on: isOn }); } catch (e2) { return; } }
    doc.dispatchEvent(ev);
  }
  /* показать эффекты; auto — режим включился сам (сохранённый выбор или настройка студии) */
  function mount(auto) {
    if (!doc.body) return;
    build();
    clearTimeout(offTimer);
    layer.removeAttribute('hidden');
    readTheme();
    sizeCanvas();
    garlandW = -1; buildGarland(false);
    progAt = time + 13;
    scanCaps(); watchDom();
    void layer.offsetWidth;                  // чтобы сработал плавный переход
    layer.classList.add('is-on');
    startLoop();
    if (!auto) showToast();
    else if (ssGet(SS_GREET) !== '1') { setTimeout(function () { if (isOn) showToast(); }, 900); }
    ssSet(SS_GREET, '1');
  }
  function unmount() {
    if (!layer) return;
    layer.classList.remove('is-on');
    hideToast(); unwatchDom();
    clearTimeout(offTimer);
    offTimer = setTimeout(function () {       // после затухания — полная остановка
      if (isOn) return;
      stopLoop();
      layer.setAttribute('hidden', '');
      each(caps, removeCap); caps = [];
      parts.length = 0; flakes.length = 0; bliz = 0; blizUntil = 0;
      if (els.garland) els.garland.innerHTML = '';
      if (cv) { cv.width = cv.height = 1; }
    }, 430);
  }
  function setOn(v, opts) {
    opts = opts || {};
    v = !!v && !disabled;
    if (opts.save) lsSet(LS_KEY, v ? '1' : '0');
    if (v === isOn) { syncButtons(); return; }
    isOn = v;
    if (v) root.classList.add('ny'); else root.classList.remove('ny');
    syncButtons();
    if (v) {
      mount(!!opts.auto);
      if (!opts.auto && !reduced) {           // блик по заголовкам — один раз при включении
        root.classList.add('ny-glint'); clearTimeout(glintTimer);
        glintTimer = setTimeout(function () { root.classList.remove('ny-glint'); }, 2000);
      }
    } else { root.classList.remove('ny-glint'); unmount(); }
    emit();
  }

  /* метель на 5 секунд */
  function blizzard() {
    if (!isOn || reduced) return false;
    var extra = Math.min(baseCount * 2, 300), i;
    blizDir = Math.random() < .5 ? -1 : 1;
    for (i = flakes.length; i < baseCount + extra; i++) flakes.push(makeFlake(i, true));
    blizUntil = now() + 5000;
    return true;
  }

  /* ---------- публичный интерфейс ---------- */
  var api = {
    on: function () { setOn(true, { save: true }); },
    off: function () { setOn(false, { save: true }); },
    toggle: function () { setOn(!isOn, { save: true }); },
    isOn: function () { return isOn; },
    blizzard: blizzard,
    _frames: 0, _drawMs: 0,                   // отладочные счётчики для тестов
    _greeting: greeting
  };
  win.NY = api;

  /* ---------- события страницы ---------- */
  doc.addEventListener('click', function (e) {
    var b = closest(e.target, '[data-ny-toggle]');
    if (!b || disabled) return;
    e.preventDefault();
    setOn(!isOn, { save: true });
    if (isOn) { var r = b.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, null, 16); }
  });
  doc.addEventListener('pointerdown', function (e) {
    if (!isOn || reduced || e.button > 0) return;
    if (closest(e.target, '.ny-bulb')) return;
    burst(e.clientX, e.clientY, null, 11);
  }, true);
  win.addEventListener('pointermove', function (e) {
    if (!isOn || reduced || e.pointerType === 'touch') return;
    if (lastPX !== null) pointerWind = clamp(pointerWind + (e.clientX - lastPX) * .35, -70, 70);
    lastPX = e.clientX;
  }, { passive: true });
  doc.addEventListener('visibilitychange', function () { if (doc.hidden) stopLoop(); else startLoop(); });

  var rsT = 0;
  win.addEventListener('resize', function () {
    if (!isOn) return;
    clearTimeout(rsT);
    rsT = setTimeout(function () { if (!isOn) return; sizeCanvas(); buildGarland(true); each(caps, function (c) { c.w = -1; }); }, 140);
  });

  /* пасхалка: набрать «снег» или snow */
  var typed = '';
  doc.addEventListener('keydown', function (e) {
    if (!isOn || !e.key || e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey) return;
    var t = e.target;
    if (t && (/^(input|textarea|select)$/i.test(t.tagName || '') || t.isContentEditable)) return;
    typed = (typed + e.key.toLowerCase()).slice(-4);
    if (typed === 'снег' || typed === 'snow') { typed = ''; blizzard(); }
  });

  /* наклон и встряхивание телефона — только там, где это не требует запроса разрешения */
  try {
    if (win.DeviceOrientationEvent && typeof win.DeviceOrientationEvent.requestPermission !== 'function') {
      win.addEventListener('deviceorientation', function (e) {
        if (!isOn || reduced || e.gamma === null || e.gamma === undefined) return;
        tiltWind = clamp(e.gamma, -45, 45) * 1.1;
      }, { passive: true });
    }
    if (win.DeviceMotionEvent && typeof win.DeviceMotionEvent.requestPermission !== 'function') {
      var lastA = null, hits = 0, hitT = 0, coolT = 0;
      win.addEventListener('devicemotion', function (e) {
        var a = e.accelerationIncludingGravity, t;
        if (!isOn || reduced || !a || a.x === null) return;
        if (lastA) {
          var dlt = Math.abs(a.x - lastA.x) + Math.abs(a.y - lastA.y) + Math.abs(a.z - lastA.z);
          t = now();
          if (dlt > 26) {
            if (t - hitT > 900) hits = 0;
            hits++; hitT = t;
            if (hits >= 3 && t > coolT) { hits = 0; coolT = t + 7000; blizzard(); }
          }
        }
        lastA = { x: a.x, y: a.y, z: a.z };
      }, { passive: true });
    }
  } catch (e) {}

  /* спокойный режим и смена палитры */
  try {
    var mq = win.matchMedia('(prefers-reduced-motion: reduce)');
    reduced = mq.matches;
    var onMq = function () {
      reduced = mq.matches;
      if (!isOn) return;
      flakes.length = 0; parts.length = 0; blizUntil = 0; bliz = 0; fillFlakes();
      if (reduced) each(caps, function (c) { c.wrap.classList.remove('is-in'); });
    };
    if (mq.addEventListener) mq.addEventListener('change', onMq); else if (mq.addListener) mq.addListener(onMq);
  } catch (e) {}
  try {
    if (win.MutationObserver) {
      new MutationObserver(function () { if (isOn) { var was = light; readTheme(); if (was !== light) { flakes.length = 0; fillFlakes(); } } })
        .observe(root, { attributes: true, attributeFilter: ['style', 'data-scheme'] });
    }
  } catch (e) {}

  /* ---------- запуск ---------- */
  function decide(late) {
    var s = settings(), saved = lsGet(LS_KEY);
    disabled = s.nyButton === false;
    if (disabled) { setOn(false); syncButtons(); return; }
    var want = saved === '1' || (saved !== '0' && saved !== '1' && s.nyDefault === true);
    if (late && !want) { syncButtons(); return; }      // после загрузки настроек только включаем, не гасим выбор гостя
    setOn(want, { auto: true });
    syncButtons();
  }
  function init() { decide(false); }
  if (doc.body) init(); else doc.addEventListener('DOMContentLoaded', init);
  doc.addEventListener('DOMContentLoaded', syncButtons);
  win.addEventListener('load', syncButtons);
  try {
    if (win.Store && win.Store.ready && typeof win.Store.ready.then === 'function') {
      win.Store.ready.then(function () { decide(true); }, function () {});
    }
  } catch (e) {}
})();
