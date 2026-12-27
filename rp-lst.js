/* Reading+ 낭독할 때 문장 보기: 문장 한 줄씩 + 아래 한국어 해석, 지금 문장은 연한 초록,
   문장을 누르면 거기서부터 듣기(원래 기능), 길게 누르면 그 문장만 반복. */
(function () {
  'use strict';
  function ov() { return document.getElementById('rp'); }
  function on() { var o = ov(); return !!(o && o.classList.contains('lst')); }
  function sentText(el) { return [].map.call(el.querySelectorAll('.fl-w'), function (w) { return w.textContent; }).join(' '); }
  var asked = false;
  function fill() {
    var o = ov(); if (!o || !on() || !window.RP2 || !RP2.sentKo) return;
    var miss = 0, any = false;
    o.querySelectorAll('#rpBody .rd3 .fl-s').forEach(function (el) {
      if (el.querySelector('.lko')) { any = true; return; }
      var ko = RP2.sentKo(+el.dataset.i, +el.dataset.k, sentText(el));
      if (ko) { var k = document.createElement('span'); k.className = 'lko'; k.textContent = ko; el.appendChild(k); any = true; } else miss++;
    });
    if (miss && !asked && RP2.needKo) { var pr = RP2.needKo(); if (pr && pr.then) { asked = true; pr.then(function () { setTimeout(fill, 50); }); } }
    var row = o.querySelector('#rpBody .ln3');
    if (!row) { var ch = o.querySelector('#rpBody .ch3'); if (ch) { row = document.createElement('div'); row.className = 'ln3 lstrow'; ch.parentNode.insertBefore(row, ch.nextSibling); } }
    if (row && !row.querySelector('.lstx')) { var b = document.createElement('button'); b.type = 'button'; b.className = 'lk lstx'; b.textContent = '문단 보기'; row.insertBefore(b, row.firstChild); }
  }
  function clean() {
    var o = ov(); if (!o) return;
    o.querySelectorAll('.lstx').forEach(function (b) { b.remove(); });
    o.querySelectorAll('.lstrow').forEach(function (b) { b.remove(); });
  }
  document.addEventListener('rp2-lst', function (e) { if (e.detail) { setTimeout(fill, 0); } else clean(); });
  var tm = null;
  function watch() {
    var b = document.getElementById('rpBody'); if (!b) return setTimeout(watch, 400);
    new MutationObserver(function () { if (!on()) return; clearTimeout(tm); tm = setTimeout(fill, 30); }).observe(b, { childList: true, subtree: true });
  }
  watch();

  /* 버튼: 문단 보기로 돌아가기, 보기 바꾸면 문단 보기로 */
  document.addEventListener('click', function (e) {
    if (!on()) return;
    if (e.target.closest('#rp .lstx')) { e.preventDefault(); e.stopPropagation(); RP2.lstOff(); return; }
    if (e.target.closest('#rp .ch3 button')) RP2.lstOff();
  }, true);

  /* 길게 누르면 그 문장만 반복 */
  var lp = null, quiet = 0;
  document.addEventListener('pointerdown', function (e) {
    var s = e.target.closest && e.target.closest('#rp .rd3 .fl-s'); if (!s || (e.pointerType === 'mouse' && e.button !== 0)) return;
    var x = e.clientX, y = e.clientY;
    lp = { x: x, y: y, t: setTimeout(function () { lp = null; quiet = Date.now(); if (navigator.vibrate) try { navigator.vibrate(10); } catch (_) {} RP2.repeat(+s.dataset.p, +s.dataset.s); }, 550) };
  }, true);
  function cancel() { if (lp) { clearTimeout(lp.t); lp = null; } }
  document.addEventListener('pointermove', function (e) { if (lp && Math.hypot(e.clientX - lp.x, e.clientY - lp.y) > 10) cancel(); }, true);
  document.addEventListener('pointerup', cancel, true);
  document.addEventListener('pointercancel', cancel, true);
  document.addEventListener('click', function (e) { if (Date.now() - quiet < 600 && e.target.closest('#rp .rd3')) { e.preventDefault(); e.stopPropagation(); } }, true);
  document.addEventListener('contextmenu', function (e) { if (e.target.closest && e.target.closest('#rp .rd3 .fl-s')) e.preventDefault(); }, true);
})();
