/* 정독 트레이너: 손가락으로 가로로 슥 그으면 형광펜, 반대로 그으면 지우기 (형광펜 단추를 켜지 않아도 돼요).
   트레이너의 형광펜 기록(hlList · hlSave · hlText)을 그대로 써서 모아보기·메모와 같이 보여요. */
(function () {
  'use strict';
  if (!window.SwipeHL || typeof hlList !== 'function') return;
  var SEP = '\u0001';
  function say(m) { var t = document.getElementById('toast'); if (!t) return; t.textContent = m; t.classList.add('show'); clearTimeout(say.h); say.h = setTimeout(function () { t.classList.remove('show'); }, 1800); }
  function parts(scope) { var i = scope.indexOf(SEP); return [scope.slice(0, i), scope.slice(i + 1)]; }
  function words(sc, p) { var box = document.querySelector('[data-hscope="' + CSS.escape(sc) + '"]'); return box ? box.querySelectorAll('[data-p="' + CSS.escape(p) + '"][data-k]') : []; }
  function clear() { document.querySelectorAll('.shl-pv,.shl-er').forEach(function (e) { e.classList.remove('shl-pv', 'shl-er'); }); }
  SwipeHL.attach({
    word: '[data-hscope] [data-p][data-k]',
    scope: function (w) { var b = w.closest('[data-hscope]'); return b ? b.dataset.hscope + SEP + w.dataset.p : null; },
    index: function (w) { return +w.dataset.k; },
    preview: function (scope, a, b, mode) {
      clear(); var q = parts(scope);
      words(q[0], q[1]).forEach(function (w) { var k = +w.dataset.k; if (k >= a && k <= b) w.classList.add(mode === 'paint' ? 'shl-pv' : 'shl-er'); });
    },
    clear: clear,
    commit: function (scope, a, b, mode) {
      var q = parts(scope), sc = q[0], p = q[1], L = hlList(sc, true), out = [], c = (typeof HL !== 'undefined' && HL.c) || 'y';
      if (mode === 'paint') {
        var na = a, nb = b, note = '';
        L.forEach(function (h) { if (h.p !== p || h.b < a - 1 || h.a > b + 1) out.push(h); else { na = Math.min(na, h.a); nb = Math.max(nb, h.b); if (h.n && !note) note = h.n; } });
        var nh = { p: p, a: na, b: nb, c: c, t: hlText(sc, p, na, nb), at: Date.now() }; if (note) nh.n = note; out.push(nh);
      } else {
        L.forEach(function (h) {
          if (h.p !== p || h.b < a || h.a > b) { out.push(h); return; }
          if (h.a < a) out.push(Object.assign({}, h, { b: a - 1, t: hlText(sc, p, h.a, a - 1) }));
          if (h.b > b) out.push(Object.assign({}, h, { a: b + 1, t: hlText(sc, p, b + 1, h.b) }));
        });
      }
      L.splice.apply(L, [0, L.length].concat(out)); hlSave(sc);
      if (typeof HL !== 'undefined') { HL.skip = Date.now(); HL.anchor = null; }
      render();
      if (!localStorage.getItem('jw.trainer.swipeTold')) { try { localStorage.setItem('jw.trainer.swipeTold', '1'); } catch (_) {} say(mode === 'paint' ? '반대로 그으면 지워져요' : '형광펜을 지웠어요'); }
    }
  });
})();
