/* 손가락 형광펜 — 단어 위를 가로로 슥 그으면 칠하고, 반대로(오른쪽→왼쪽) 그으면 지워요.
   세로로 움직이면 평소처럼 화면이 넘어가요. 단추를 누를 필요가 없어요.
   SwipeHL.attach({ word: '단어 선택자', scope: el => 묶음 이름, index: el => 묶음 안 순서,
                    preview(scope, a, b, mode, words), clear(), commit(scope, a, b, mode) }) */
(function () {
  'use strict';
  var list = [], st = null, quietUntil = 0;
  function find(el) { for (var i = 0; i < list.length; i++) { var w = el && el.closest && el.closest(list[i].word); if (w && list[i].scope(w) != null) return { o: list[i], w: w }; } return null; }
  function at(x, y, o) { var el = document.elementFromPoint(x, y); var w = el && el.closest && el.closest(o.word); return w && o.scope(w) === st.scope ? w : null; }
  document.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    var f = find(e.target); if (!f) { st = null; return; }
    st = { o: f.o, x: e.clientX, y: e.clientY, id: e.pointerId, scope: f.o.scope(f.w), a: f.o.index(f.w), b: f.o.index(f.w), mode: null };
  }, true);
  document.addEventListener('pointermove', function (e) {
    if (!st || e.pointerId !== st.id) return;
    var dx = e.clientX - st.x, dy = e.clientY - st.y;
    if (!st.mode) {
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { st = null; return; } /* 세로: 화면 넘기기 */
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
      st.mode = dx > 0 ? 'paint' : 'erase';
      try { if (navigator.vibrate) navigator.vibrate(8); } catch (_) {}
    }
    e.preventDefault();
    var w = at(e.clientX, e.clientY, st.o); if (w) st.b = st.o.index(w);
    st.o.preview(st.scope, Math.min(st.a, st.b), Math.max(st.a, st.b), st.mode);
  }, { capture: true, passive: false });
  function end(e) {
    if (!st || (e && e.pointerId !== st.id)) return;
    var s = st; st = null;
    if (!s.mode) return;
    s.o.clear();
    if (e && e.type === 'pointercancel') return;
    quietUntil = Date.now() + 450;
    s.o.commit(s.scope, Math.min(s.a, s.b), Math.max(s.a, s.b), s.mode);
  }
  document.addEventListener('pointerup', end, true);
  document.addEventListener('pointercancel', end, true);
  /* 그은 뒤 따라오는 '누르기'(단어 뜻 열기 등)는 막아요 */
  document.addEventListener('click', function (e) { if (Date.now() < quietUntil) { e.preventDefault(); e.stopPropagation(); } }, true);
  /* 긋는 동안 아이폰이 화면을 끌지 않게 */
  document.addEventListener('touchmove', function (e) { if (st && st.mode) e.preventDefault(); }, { capture: true, passive: false });
  window.SwipeHL = { attach: function (o) { list.push(o); }, busy: function () { return !!(st && st.mode); } };

  /* 범위 [a,b] 목록 다루기 */
  window.SwipeHL.add = function (R, a, b) { var out = [], na = a, nb = b; R.forEach(function (r) { if (r[1] < na - 1 || r[0] > nb + 1) out.push(r); else { na = Math.min(na, r[0]); nb = Math.max(nb, r[1]); } }); out.push([na, nb]); return out.sort(function (x, y) { return x[0] - y[0]; }); };
  window.SwipeHL.cut = function (R, a, b) { var out = []; R.forEach(function (r) { if (r[1] < a || r[0] > b) { out.push(r); return; } if (r[0] < a) out.push([r[0], a - 1]); if (r[1] > b) out.push([b + 1, r[1]]); }); return out; };
})();
