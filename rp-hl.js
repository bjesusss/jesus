/* Reading+ 본문에 손가락 형광펜 붙이기. 칠한 곳은 문단 글자 기준으로 이 기기에 저장돼요. */
(function () {
  'use strict';
  var KEY = 'jw.rp.hl';
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } }
  function save(M) { try { localStorage.setItem(KEY, JSON.stringify(M)); } catch (e) {} }
  function hash(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return 'p' + (h >>> 0).toString(36) + s.length; }
  function words(box) { return box.querySelectorAll('.fl-w'); }
  function apply() {
    var M = load();
    document.querySelectorAll('#rpBody .ovt').forEach(function (box) {
      var W = words(box), txt = '';
      for (var i = 0; i < W.length; i++) { W[i].dataset.hi = i; txt += W[i].textContent + ' '; }
      var k = hash(txt); box.dataset.hk = k;
      var R = M[k] || [];
      for (var j = 0; j < W.length; j++) {
        var on = R.some(function (r) { return j >= r[0] && j <= r[1]; }), end = on && !R.some(function (r) { return j + 1 >= r[0] && j + 1 <= r[1]; });
        W[j].classList.toggle('shl', on); W[j].classList.toggle('shl-end', end);
      }
    });
  }
  function clear() { document.querySelectorAll('#rpBody .shl-pv,#rpBody .shl-er').forEach(function (e) { e.classList.remove('shl-pv', 'shl-er'); }); }
  function box(scope) { return document.querySelector('#rpBody .ovt[data-hk="' + scope + '"]'); }
  SwipeHL.attach({
    word: '#rpBody .ovt .fl-w',
    scope: function (w) { var b = w.closest('.ovt'); return b && b.dataset.hk ? b.dataset.hk : null; },
    index: function (w) { return +w.dataset.hi; },
    preview: function (scope, a, b, mode) {
      clear(); var B = box(scope); if (!B) return;
      words(B).forEach(function (w, i) { if (i >= a && i <= b) w.classList.add(mode === 'paint' ? 'shl-pv' : 'shl-er'); });
    },
    clear: clear,
    commit: function (scope, a, b, mode) {
      var M = load(), R = M[scope] || [];
      R = mode === 'paint' ? SwipeHL.add(R, a, b) : SwipeHL.cut(R, a, b);
      if (R.length) M[scope] = R; else delete M[scope];
      save(M); apply();
    }
  });
  var t = 0;
  function watch() {
    var body = document.getElementById('rpBody');
    if (!body) { setTimeout(watch, 500); return; }
    new MutationObserver(function () { clearTimeout(t); t = setTimeout(apply, 30); }).observe(body, { childList: true, subtree: true });
    apply();
  }
  watch();
})();
