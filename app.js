/* Jesus Way Maker — 앱 본체 (한 파일)
   구조: 저장소 → 설정 → 아이콘 → 소리 → 데이터 → 화면 이동 → 화면들 → 시작
   예전 버전의 학습 기록(내 단어장, 통독 기록, 원스토리 위치, Reading+ 본문)은 같은 저장 키를 그대로 읽습니다. */
(function () {
'use strict';

/* ================= 기본 도구 ================= */
var CFG = window.JWM || {};
var APP = CFG.app === 'onestory' ? 'onestory' : 'vocab'; /* 단어장 앱 · 원스토리 앱 */
var STORY_URL = CFG.storyUrl || 'story.html';
var LIFE_URL = 'https://bjesusss.github.io/21c-bible-life/'; /* 원스토리 앱 → 21세기 말씀의 삶 */
var LOOK = CFG.look === 'classic' ? 'classic' : 'clean';  /* 처음 디자인(classic) · 새 디자인(clean) */
if (LOOK === 'classic') document.documentElement.classList.add('classic');
if (APP === 'onestory') document.documentElement.classList.add('story');         /* 단어장 앱에서 원스토리 앱으로 가는 주소 */
var ASSET = CFG.assetBase || '';
function HERE_() { return location.pathname + location.search; } var HERE = '';            /* 원스토리 페이지·PDF 위치 (배포 사이트에서는 빈 값) */
var VERSION = '2.23.0';
function $(s, el) { return (el || document).querySelector(s); }
function $$(s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function pad2(n) { return (n < 10 ? '0' : '') + n; }
function todayKey(d) { d = d || new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
function dayIndex() { var d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); }

var store = {
  get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  raw: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } },
  set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { toast('저장 공간이 부족해요'); } }
};

/* ================= 설정 ================= */
var DEF = {
  top: { home: true, bible: true, theme: true, speed: true, font: true, share: true },
  pic: { pw: true, pm: true, pc: false, pck: false, pe: false, pek: false, sw: true, sc: true, sd: false, scol: false, scolk: false },
  homeRows: { practice: true, picture: true, mywords: true, reading: true, trainer: true, story: true },
  pitch: 1,
  theme: 'auto', scale: 100, rate: 1, gap: 0.4, autoSpeak: true, rail: true,
  voice: { en: '', ko: '' },
  front: { word: true, collocations: true },
  back: { meaning: true, synonyms: true, synColl: false, example: true, paraphrase: true, korean: true },
  tabs: ['bible', 'plan', 'books', 'life'],
  pos: { day: 1, i: 0 }
};
var SKEY = APP === 'onestory' ? 'jwm2.os.settings' : 'jwm2.settings'; /* 두 앱 설정을 따로 저장 */
var S = (function () {
  var s = store.get(SKEY, null) || (APP === 'onestory' ? store.get('jwm2.settings', null) : null);
  if (!s) { /* 예전 버전 설정을 처음 한 번 옮겨 옵니다 */
    s = JSON.parse(JSON.stringify(DEF));
    var th = store.raw('ielts-study-theme', ''); if (th === 'dark' || th === 'light') s.theme = th;
    var r = parseFloat(store.raw('ielts.rate', '')); if (r >= 0.5 && r <= 2) s.rate = Math.round(r * 20) / 20;
    var as = store.raw('ielts.autoSpeak', ''); if (as === '0' || as === 'false') s.autoSpeak = false;
    var rl = store.raw('ielts.rail', ''); if (rl === '0' || rl === 'false') s.rail = false;
    var f = store.get('ielts.fields', null);
    if (f && typeof f === 'object') { ['word', 'collocations'].forEach(function (k) { if (k in f) s.front[k] = !!f[k]; }); ['meaning', 'synonyms', 'synColl', 'example', 'paraphrase', 'korean'].forEach(function (k) { if (k in f) s.back[k] = !!f[k]; }); }
    var nav = store.get('jw.nav', null);
    if (nav && nav.on && nav.order) { var map = { bible: 'bible', td: 'plan', os: 'books', life: 'life', readp: 'reading', words: 'words', practice: 'practice', photo: 'picture', goods: 'goods' }; var t = nav.order.filter(function (k) { return nav.on.indexOf(k) >= 0 && map[k]; }).map(function (k) { return map[k]; }); if (t.length) s.tabs = t.slice(0, 4); }
  }
  for (var k in DEF) if (!(k in s)) s[k] = JSON.parse(JSON.stringify(DEF[k]));
  ['voice', 'front', 'back', 'pos', 'top', 'pic', 'homeRows'].forEach(function (k) { for (var j in DEF[k]) if (!(j in s[k])) s[k][j] = DEF[k][j]; });
  return s;
})();
function saveS() { store.set(SKEY, S); }
function applyLook() {
  var mode = S.theme === 'auto' ? (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : S.theme;
  document.documentElement.setAttribute('data-theme', mode);
  document.documentElement.style.setProperty('--scale', String(S.scale / 100));
  if (mode === 'dark') document.body.classList.add('night'); else document.body.classList.remove('night');
}
try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () { if (S.theme === 'auto') applyLook(); }); } catch (e) {}

/* 학습 표시: 'u' = 외울 단어, 'k' = 외운 단어 (예전 키 그대로) */
var MARK = store.get('hc.note.v2', null);
if (!MARK || typeof MARK !== 'object') { MARK = {}; var old = store.get('hc.know.v1', {}); for (var oid in old) MARK[oid] = { v: old[oid], t: 0 }; }
function mark(id) { return MARK[id] && MARK[id].v; }
function setMark(id, v) { if (v) MARK[id] = { v: v, t: Date.now() }; else delete MARK[id]; store.set('hc.note.v2', MARK); }
var WEAK = new Set(store.get('ielts.weak', []));
function saveWeak() { store.set('ielts.weak', Array.from(WEAK)); }

/* ================= 아이콘 (한 벌) ================= */
var P = {
  back: '<path d="M15 5l-7 7 7 7"/>',
  chev: '<path d="M9 5l7 7-7 7"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  home: '<path d="M4 11l8-7 8 7"/><path d="M6 9.5V20h12V9.5"/>',
  cards: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9h8M8 12.5h8M8 16h5"/>',
  pencil: '<path d="M4 20l1-4L15.5 5.5a2.1 2.1 0 0 1 3 3L8 19z"/><path d="M13.5 7.5l3 3"/>',
  photo: '<rect x="3.5" y="5" width="17" height="14" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="M20.5 16l-5-5-8 8"/>',
  read: '<path d="M2.5 5.5h6a3.5 3.5 0 0 1 3.5 3.5v11a2.5 2.5 0 0 0-2.5-2.5h-7z"/><path d="M21.5 5.5h-6A3.5 3.5 0 0 0 12 9v11a2.5 2.5 0 0 1 2.5-2.5h7z"/>',
  cross: '<path d="M12 3v18M6.5 8.5h11"/>',
  plan: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M8 3v4M16 3v4M3.5 10h17M8.5 15l2.2 2 4.8-4.5"/>',
  books: '<rect x="4" y="4" width="4" height="16" rx="1"/><rect x="9.5" y="4" width="4" height="16" rx="1"/><path d="M15.5 5.2l3.6-.9 2.6 15-3.6.9z"/>',
  play: '<path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none"/>',
  pause: '<path d="M8 5h3v14H8zM13 5h3v14h-3z" fill="currentColor" stroke="none"/>',
  video: '<rect x="3" y="5.5" width="18" height="13" rx="3.5"/><path d="M10.5 9.5v5l4.5-2.5z" fill="currentColor"/>',
  shirt: '<path d="M8 4l-4 3 2 4 2-1v10h8V10l2 1 2-4-4-3c-.5 1.5-2 2.5-4 2.5S8.5 5.5 8 4z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/>',
  focus: '<path d="M6 3.5h8l4 4v6"/><path d="M18 20.5H6v-17"/><path d="M9 9h5M9 12.5h3"/><circle cx="15.5" cy="16.5" r="2.5"/><path d="M17.4 18.4 20 21"/>',
  sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  share: '<path d="M12 3.5v11M8 7.5l4-4 4 4"/><path d="M7 11H5.5v9.5h13V11H17"/>',
  speaker: '<path d="M4 9.5v5h3.5l4.5 4V5.5l-4.5 4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
  loop: '<path d="M17 2l3 3-3 3"/><path d="M4 11V9a4 4 0 0 1 4-4h12"/><path d="M7 22l-3-3 3-3"/><path d="M20 13v2a4 4 0 0 1-4 4H4"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9 6.8 19.6l1-5.8L3.5 9.7l5.9-.9z"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.4 2.5 3.5 5.5 3.5 8.5s-1.1 6-3.5 8.5c-2.4-2.5-3.5-5.5-3.5-8.5s1.1-6 3.5-8.5z"/>',
  ext: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  sheet: '<path d="M12 7c-2-1.5-5-2-8.5-1.5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5v-13C17 5 14 5.5 12 7z"/><path d="M12 7v13"/>',
  swap: '<path d="M7 4L3 8l4 4"/><path d="M3 8h14"/><path d="M17 20l4-4-4-4"/><path d="M21 16H7"/>',
  puzzle: '<path d="M10 4h4v3a2 2 0 1 0 4 0V4h2v6h-3a2 2 0 1 0 0 4h3v6h-6v-3a2 2 0 1 0-4 0v3H4v-6h3a2 2 0 1 0 0-4H4V4z"/>',
  retry: '<path d="M4 12a8 8 0 1 0 3-6.2"/><path d="M4 4v4h4"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  up: '<path d="M6 15l6-6 6 6"/>'
};
function icon(n, cls) { return '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[n] || '') + '</svg>'; }

/* ================= 알림 · 시트 ================= */
var toastT = 0;
function toast(msg) { var t = $('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); } t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(function () { t.hidden = true; }, 2200); }
function sheet(title, html, onMount) {
  closeSheet();
  var bg = document.createElement('div'); bg.className = 'sheet-bg'; bg.id = 'sheetBg';
  bg.innerHTML = '<div class="sheet" role="dialog" aria-modal="true" aria-label="' + esc(title) + '"><div class="sheet-h"><b>' + esc(title) + '</b><button class="icb" data-x aria-label="닫기">' + icon('x') + '</button></div><div class="scroll">' + html + '</div></div>';
  bg.addEventListener('click', function (e) { if (e.target === bg || e.target.closest('[data-x]')) closeSheet(); });
  document.body.appendChild(bg);
  if (onMount) onMount($('.sheet', bg));
  return bg;
}
function closeSheet() { var b = $('#sheetBg'); if (b) b.remove(); }
function confirmSheet(title, msg, okLabel, fn) {
  sheet(title, '<p style="margin:0 4px 16px;color:var(--ink-2)">' + esc(msg) + '</p><button class="btn bad wide" data-ok>' + esc(okLabel) + '</button><button class="btn wide" style="margin-top:8px" data-x>취소</button>', function (el) { $('[data-ok]', el).onclick = function () { closeSheet(); fn(); }; });
}

/* ================= 소리 (기기 음성 한 가지 엔진) =================
   예전 버전은 인터넷 음성 → 외부 서비스 → 기기 음성 순으로 시도하느라, 실패할 때마다 8~12초씩 기다렸고,
   그사이 아이폰이 '사용자 터치 밖의 재생'을 막아 소리가 안 나는 일이 잦았습니다.
   이제는 기기 음성(Siri 음성 포함)만 쓰고, 첫 터치에서 바로 소리를 열어 둡니다. */
var Voice = (function () {
  var ss = window.speechSynthesis, ok = !!ss && 'SpeechSynthesisUtterance' in window;
  var voices = [], token = 0, keep = new Set(), unlocked = false, speaking = false;
  var BAD = /Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Good News|Jester|Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox|Fred|Junior|Ralph|Kathy|Grandma|Grandpa|Eddy|Flo\b|Reed|Rocko|Sandy|Shelley|Deranged|Hysterical|Princess|Novelty/i;
  function load() { try { voices = ss.getVoices() || []; } catch (e) { voices = []; } }
  if (ok) { load(); try { ss.addEventListener('voiceschanged', load); } catch (e) { ss.onvoiceschanged = load; } }
  function langOf(v) { return String(v.lang || '').replace('_', '-').toLowerCase(); }
  function score(v, lang) {
    var n = v.name || '', l = langOf(v), s = 0;
    if (l.indexOf(lang) !== 0 || BAD.test(n)) return -1;
    if (/Premium/i.test(n)) s += 60; else if (/Enhanced|Neural|Natural|향상/i.test(n)) s += 40;
    if (lang === 'en') {
      if (l === 'en-us') s += 14; else if (l === 'en-gb' || l === 'en-au') s += 8;
      if (/Ava|Zoe|Samantha|Allison|Evan|Nathan|Susan|Aria|Jenny|Google US English/i.test(n)) s += 20;
      else if (/Daniel|Karen|Serena|Moira|Tessa|Kate|Google UK English Female/i.test(n)) s += 10;
    } else if (/Yuna|Sora|Jian|Suhyun|Google 한국|SunHi|Heami|InJoon/i.test(n)) s += 20;
    if (v.localService) s += 2;
    return s;
  }
  function list(lang) { return voices.filter(function (v) { return score(v, lang) >= 0; }).sort(function (a, b) { return score(b, lang) - score(a, lang); }); }
  function pick(lang) {
    var want = S.voice[lang];
    if (want) for (var i = 0; i < voices.length; i++) if (voices[i].voiceURI === want || voices[i].name === want) return voices[i];
    return list(lang)[0] || null;
  }
  function unlock() {
    if (unlocked || !ok) return;
    try { var u = new SpeechSynthesisUtterance(' '); u.volume = 0; ss.speak(u); unlocked = true; } catch (e) {}
  }
  ['touchend', 'click', 'keydown'].forEach(function (ev) { document.addEventListener(ev, unlock, { passive: true, capture: true }); });
  function clean(t) {
    return String(t || '').replace(/\{([^}]*)\}(\([A-Z]\))?/g, '$1').replace(/\[([^\]]*)\](\([A-Z]\))?/g, '$1').replace(/<([^>]*)>(\([A-Z]\))?/g, '$1')
      .replace(/[~～]/g, ' ').replace(/\s*\/\s*/g, ', ').replace(/\s+/g, ' ').trim();
  }
  function chunks(t) {
    var parts = t.match(/[^.!?;]+[.!?;]*\s*/g) || [t], out = [], c = '';
    parts.forEach(function (x) { if (c && (c + x).length > 170) { out.push(c.trim()); c = x; } else c += x; });
    if (c.trim()) out.push(c.trim());
    return out;
  }
  function one(text, lang, rate, my, again) {
    /* 아이폰 사파리는 멈춤(cancel) 바로 뒤에 말하라고 하면 소리를 삼키고 아무 신호도 주지 않을 때가 있어요.
       시작 신호가 없으면 한 번 정리하고 다시 말하게 해서, 카드를 넘기거나 누른 뒤에도 재생이 멈추지 않게 합니다. */
    return new Promise(function (res) {
      var u = new SpeechSynthesisUtterance(text), done = false, started = false, t1, t2;
      keep.add(u);
      var v = pick(lang); if (v) { u.voice = v; u.lang = v.lang; } else u.lang = lang === 'ko' ? 'ko-KR' : 'en-US';
      u.rate = Math.max(0.5, Math.min(2, rate)); u.pitch = Math.max(0.5, Math.min(2, S.pitch || 1)); u.volume = 1;
      function end(r) { if (done) return; done = true; clearTimeout(t1); clearInterval(t2); keep.delete(u); res(r); }
      u.onstart = function () { started = true; };
      u.onend = function () { if (started || again) end('ok'); else end('retry'); };
      u.onerror = function (e) { var er = e && e.error; if (er === 'interrupted' || er === 'canceled') end(my !== token ? 'cancel' : (started ? 'cancel' : 'retry')); else end(started || again ? 'fail' : 'retry'); };
      try { ss.resume && ss.resume(); ss.speak(u); } catch (e) { end('fail'); return; }
      t1 = setTimeout(function () { if (!started) end(again ? 'fail' : 'retry'); }, again ? 5000 : 2500);
      var limit = Date.now() + Math.max(7000, text.length * 180 / u.rate + 5000);
      t2 = setInterval(function () {
        if (my !== token) { end('cancel'); return; }
        if (Date.now() > limit) { end('ok'); return; }
        if (started && !ss.speaking && !ss.pending) end('ok');
      }, 250);
    }).then(function (r) {
      if (r !== 'retry') return r;
      if (my !== token) return 'cancel';
      try { ss.cancel(); } catch (e) {}
      return wait(250).then(function () { if (my !== token) return 'cancel'; return one(text, lang, rate, my, true); });
    });
  }
  function stop() { token++; speaking = false; try { ss && ss.cancel(); } catch (e) {} }
  function say(text, lang, opt) {
    opt = opt || {};
    text = clean(text);
    if (!text) return Promise.resolve('ok');
    if (!ok) { toast('이 브라우저는 소리 재생을 지원하지 않아요'); return Promise.resolve('fail'); }
    var my = opt.keep ? token : ++token;
    var busy = false; try { busy = ss.speaking || ss.pending; if (busy && !opt.keep) ss.cancel(); } catch (e) {}
    try { ss.resume && ss.resume(); } catch (e) {}
    speaking = true;
    var rate = (opt.rate || S.rate) * (lang === 'ko' ? 1.05 : 0.95);
    var list2 = chunks(text);
    return (busy && !opt.keep ? wait(220) : Promise.resolve()).then(function loop(i) {
      i = i || 0;
      if (my !== token) return 'cancel';
      if (i >= list2.length) { speaking = false; return 'ok'; }
      return one(list2[i], lang || 'en', rate, my).then(function (r) {
        if (r === 'fail' && i === 0 && !unlocked) toast('소리가 나지 않으면 휴대폰의 무음 스위치와 음량을 확인해 주세요');
        if (r !== 'ok') { speaking = false; return r; }
        return loop(i + 1);
      });
    });
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); });
  return { say: say, stop: stop, list: list, pick: pick, clean: clean, ok: ok, get busy() { return speaking; }, get token() { return token; } };
})();

/* ================= 데이터 ================= */
var DATA = [], BYID = {}, DAYS = [];
function byDay(d) { return DAYS[d] || []; }
function maxDay() { return DAYS.length - 1; }
function parseMarked(s) { /* {핵심}(A) [명사구](B) <수식어>(C) 표시를 조각으로 나눕니다 */
  var re = /\{([^}]*)\}\(([A-Z])\)|\[([^\]]*)\]\(([A-Z])\)|<([^>]*)>\(([A-Z])\)|\{([^}]*)\}/g, out = [], last = 0, m;
  s = String(s || '');
  while ((m = re.exec(s))) {
    if (m.index > last) out.push({ t: s.slice(last, m.index) });
    var t = m[1] != null ? m[1] : m[3] != null ? m[3] : m[5] != null ? m[5] : m[7];
    var k = m[2] || m[4] || m[6] || 'A';
    out.push({ t: t, k: k });
    last = re.lastIndex;
  }
  if (last < s.length) out.push({ t: s.slice(last) });
  return out;
}
function plain(s) { return parseMarked(s).map(function (p) { return p.t; }).join('').replace(/\s+/g, ' ').trim(); }
function marked(s, cls) { return parseMarked(s).map(function (p) { return p.k ? '<span class="' + (cls ? p.k : 'hl') + '">' + esc(p.t) + '</span>' : esc(p.t); }).join(''); }
function firstPart(s) { return String(s || '').split(' : ')[0].trim(); }
function collSpeak(s) { return firstPart(s).replace(/\s*\[[^\]]*\]/g, '').trim(); }
function collHtml(s) { return esc(firstPart(s)).replace(/\s*\[([^\]]*)\]/g, ' <span class="prep">+ $1</span>'); }
function secondPart(s) { var i = String(s || '').indexOf(' : '); return i < 0 ? '' : s.slice(i + 3).trim(); }
function chunkA(s) { var p = parseMarked(s).filter(function (x) { return x.k === 'A'; })[0]; return p ? p.t.trim() : ''; }
function fit(el, max, min) { /* 긴 단어를 줄이지 않고 한 줄에 맞게 글자 크기를 줄입니다 */
  if (!el) return; var size = max; el.style.fontSize = size + 'px';
  var box = el.parentNode; var w = box ? box.clientWidth : 0; if (!w) return;
  while (el.scrollWidth > w && size > min) { size -= 2; el.style.fontSize = size + 'px'; }
  if (el.scrollWidth > w) { el.style.whiteSpace = 'normal'; el.style.overflowWrap = 'anywhere'; }
}
function rateLabel() { return (+S.rate.toFixed(2)) + 'x'; }
function shortMean(m) { return String(m || '').split(/[;；]/)[0].trim(); }

function loadData() {
  return fetch('data.json').then(function (r) { if (!r.ok) throw new Error('data ' + r.status); return r.json(); }).then(function (d) {
    DATA = d; DAYS = [];
    d.forEach(function (x) { BYID[x.id] = x; (DAYS[x.day] = DAYS[x.day] || []).push(x); });
    for (var i = 1; i < DAYS.length; i++) DAYS[i] = DAYS[i] || [];
  });
}

/* ================= 화면 이동 ================= */
var app, VIEWS = {}, cur = { name: '', params: {} }, depth = 0, cleanup = null;
var TOP = APP === 'onestory' ? { home: 1, bible: 1, plan: 1 } : { home: 1 };
/* ================= 상단 메뉴 (예전 앱의 맨 위 도구 줄) =================
   홈 · 성경 · 밤낮 · 속도 · 글씨 크기 · 공유 · 설정. 설정 › 상단 메뉴에서 켜고 끌 수 있어요(설정은 항상 보임). */
function tbRate() { var r = S.rate; return (Math.round(r * 100) % 10 ? r.toFixed(2) : r.toFixed(1)) + 'x'; }
function themeNow() { return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'; }
function topbar(active) {
  var t = document.createElement('div'); t.className = 'tbar'; t.setAttribute('role', 'toolbar'); t.setAttribute('aria-label', '상단 메뉴');
  var T = S.top, h = '';
  if (T.home) h += '<button data-tb="home" aria-label="홈"' + (active === 'home' ? ' class="on"' : '') + '>' + icon('home') + '</button>';
  if (T.theme) h += '<button data-tb="theme" aria-label="밤낮 전환">' + icon(themeNow() === 'dark' ? 'moon' : 'sun') + '</button>';
  if (T.speed) h += '<button data-tb="speed" class="tx" aria-label="재생 속도">' + tbRate() + '</button>';
  if (T.font) h += '<button data-tb="font" class="tx ko" aria-label="글씨 크기">가</button>';
  if (T.share) h += '<button data-tb="share" aria-label="앱 주소 공유">' + icon('share') + '</button>';
  h += '<button data-tb="settings" aria-label="설정"' + (active === 'settings' ? ' class="on"' : '') + '>' + icon('gear') + '</button>';
  t.innerHTML = h;
  t.addEventListener('click', function (e) {
    var b = e.target.closest('[data-tb]'); if (!b) return; var k = b.dataset.tb;
    if (k === 'home') { if (cur.name !== 'home') go('home', {}, { replace: true }); }
    else if (k === 'bible') { Voice.stop(); location.href = STORY_URL + (STORY_URL.indexOf('#') < 0 ? '#bible' : ''); }
    else if (k === 'theme') { S.theme = themeNow() === 'dark' ? 'light' : 'dark'; saveS(); applyLook(); b.innerHTML = icon(themeNow() === 'dark' ? 'moon' : 'sun'); toast(themeNow() === 'dark' ? '어두운 화면' : '밝은 화면'); }
    else if (k === 'speed') { var R = [0.7, 0.85, 1, 1.2, 1.5], i = R.indexOf(S.rate); S.rate = R[(i + 1) % R.length]; saveS(); b.textContent = tbRate(); toast('말하기 속도 ' + S.rate + '배'); var sp = $('[data-speed]'); if (sp) sp.textContent = rateLabel(); }
    else if (k === 'font') { var F = [90, 100, 110, 120], j = F.indexOf(S.scale); S.scale = F[(j + 1) % F.length]; saveS(); applyLook(); toast('글자 크기 ' + S.scale + '%'); go(cur.name, cur.params, { replace: true, anim: false }); }
    else if (k === 'share') { var url = location.href.split('#')[0].split('?')[0]; if (navigator.share) navigator.share({ title: 'Jesus Way Maker', url: url }).catch(function () {}); else if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { toast('앱 주소를 복사했어요'); }, function () { toast(url); }); else toast(url); }
    else if (k === 'settings') { if (cur.name !== 'settings') go('settings', {}); }
  });
  return t;
}
function go(name, params, opt) {
  opt = opt || {};
  Voice.stop();
  if (cleanup) { try { cleanup(); } catch (e) {} cleanup = null; }
  closeSheet();
  cur = { name: name, params: params || {} };
  var v = document.createElement('section'); v.className = 'view' + (opt.anim === false ? '' : ' enter'); v.dataset.view = name;
  app.innerHTML = ''; if (APP === 'vocab' && LOOK === 'clean') { document.documentElement.classList.add('hastb'); app.appendChild(topbar(name)); } app.appendChild(v);
  VIEWS[name](v, cur.params);
  if (TOP[name] && !v.querySelector('.tabbar')) v.appendChild(tabbar(name));
  if (!opt.fromHash) { if (opt.replace || name === 'home') { history.replaceState({ d: depth }, '', HERE_() + '#' + name); } else { depth++; history.pushState({ d: depth }, '', HERE_() + '#' + name); } }
}
function back() { if (depth > 0) history.back(); else go('home', {}, { replace: true }); }
window.addEventListener('popstate', function (e) {
  depth = (e.state && e.state.d) || 0;
  var n = (location.hash || '#home').slice(1);
  if (!VIEWS[n]) n = 'home';
  go(n, n === cur.name ? cur.params : (HIST[n] || {}), { fromHash: true, anim: false });
});
var HIST = {}; /* 같은 화면으로 돌아올 때 쓰는 마지막 매개변수 */
function remember(name, params) { HIST[name] = params; }

function nav(title, opts) {
  opts = opts || {};
  var left = opts.noBack ? (opts.left || '') : '<button class="nb" data-back aria-label="뒤로">' + icon('back') + '<span>' + esc(opts.backLabel || '') + '</span></button>';
  var h = '<header class="nav' + (opts.line ? ' line' : '') + (opts.cls ? ' ' + opts.cls : '') + '"><div class="l">' + left + '</div>' + (opts.center || '<h1>' + esc(title) + '</h1>') + '<div class="r">' + (opts.right || '') + '</div></header>';
  return h;
}
function bindBack(v) { $$('[data-back]', v).forEach(function (b) { b.onclick = back; }); }

var TABS = {
  home: ['홈', 'home'], words: ['단어장', 'cards'], practice: ['연습', 'pencil'], picture: ['그림 기억', 'photo'], reading: ['Reading+', 'read'],
  bible: ['성경', 'cross'], plan: ['통독', 'plan'], books: ['원스토리', 'books'], life: ['말씀의 삶', 'video'], goods: ['굿즈', 'shirt'], mywords: ['내 단어장', 'star']
};
function tabbar(active) {
  if (APP === 'vocab') return document.createDocumentFragment();
  var n = document.createElement('nav'); n.className = 'tabbar'; n.setAttribute('aria-label', '아래 메뉴');
  var items = ['home', 'plan', 'bible', 'life'];
  n.innerHTML = items.map(function (k) { return '<button data-tab="' + k + '"' + (k === active ? ' class="on" aria-current="page"' : '') + '>' + icon(TABS[k][1]) + '<span>' + TABS[k][0] + '</span></button>'; }).join('');
  n.addEventListener('click', function (e) { var b = e.target.closest('[data-tab]'); if (b) open(b.dataset.tab); });
  return n;
}
var LINKS = {
  life: LIFE_URL, /* 21세기 말씀의 삶 앱 */
  hntd: 'https://hntd.schana.or.kr/',
  qt: 'https://sum.su.or.kr:8888/bible/today',
  qtHome: 'https://www.su.or.kr/',
  qtApp: 'https://apps.apple.com/KR/app/id821689528'
};
function openExt(url) { var a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove(); }
function open(k) {
  if (k === 'life') return openExt(LINKS.life);
  if (k === 'reading') return openReading();
  if (k === 'trainer') { Voice.stop(); location.href = 'trainer.html?t=' + Math.floor(Date.now() / 600000); return; }
  if (k === 'words') return go('words', { day: S.pos.day, i: S.pos.i });
  if (k === cur.name && TOP[k]) return;
  go(k, HIST[k] || {}, TOP[k] && TOP[cur.name] ? { replace: true } : {});
}
function openReading() {
  if (window.RP2 && window.RP2.open) { Voice.stop(); window.RP2.open(); }
  else toast('Reading+를 준비하고 있어요. 잠시 뒤에 다시 눌러 주세요');
}

/* ================= 홈 ================= */
/* 저작권이 끝난 번역만 써요: 영어 KJV, 한국어 개역한글 (성경 탭과 같은 자료) */
var VERSES = [
  ['Trust in the LORD with all thine heart; and lean not unto thine own understanding.', 'Proverbs 3:5', '너는 마음을 다하여 여호와를 의뢰하고 네 명철을 의지하지 말라', '잠언 3:5'],
  ['The LORD is my shepherd; I shall not want.', 'Psalm 23:1', '여호와는 나의 목자시니 내가 부족함이 없으리로다', '시편 23:1'],
  ['I can do all things through Christ which strengtheneth me.', 'Philippians 4:13', '내게 능력 주시는 자 안에서 내가 모든 것을 할 수 있느니라', '빌립보서 4:13'],
  ['Fear thou not; for I am with thee: be not dismayed; for I am thy God.', 'Isaiah 41:10', '두려워 말라 내가 너와 함께 함이니라 놀라지 말라 나는 네 하나님이 됨이니라', '이사야 41:10'],
  ['Be still, and know that I am God.', 'Psalm 46:10', '너희는 가만히 있어 내가 하나님 됨을 알찌어다', '시편 46:10'],
  ['Commit thy works unto the LORD, and thy thoughts shall be established.', 'Proverbs 16:3', '너의 행사를 여호와께 맡기라 그리하면 너의 경영하는 것이 이루리라', '잠언 16:3'],
  ['The joy of the LORD is your strength.', 'Nehemiah 8:10', '여호와를 기뻐하는 것이 너희의 힘이니라', '느헤미야 8:10'],
  ['Let all your things be done with charity.', '1 Corinthians 16:14', '너희 모든 일을 사랑으로 행하라', '고린도전서 16:14'],
  ['Thy word is a lamp unto my feet, and a light unto my path.', 'Psalm 119:105', '주의 말씀은 내 발에 등이요 내 길에 빛이니이다', '시편 119:105'],
  ['And let us not be weary in well doing: for in due season we shall reap, if we faint not.', 'Galatians 6:9', '우리가 선을 행하되 낙심하지 말찌니 피곤하지 아니하면 때가 이르매 거두리라', '갈라디아서 6:9'],
  ['Casting all your care upon him; for he careth for you.', '1 Peter 5:7', '너희 염려를 다 주께 맡겨 버리라 이는 저가 너희를 권고하심이니라', '베드로전서 5:7'],
  ['This is the day which the LORD hath made; we will rejoice and be glad in it.', 'Psalm 118:24', '이 날은 여호와의 정하신 것이라 이 날에 우리가 즐거워하고 기뻐하리로다', '시편 118:24']
];
function verseOf(en) { var x = VERSES[dayIndex() % VERSES.length]; return en ? { t: x[0], r: x[1] + ' · KJV', l: 'en' } : { t: x[2], r: x[3] + ' · 개역한글', l: 'ko' }; }
var OS_KO = ['떠나는 길', '비를 기다리는 땅', '진정한 가나안을 찾아', '가나안이 되어 오신 분', '본향을 향하는 나그네'];
var OS_EN = ['The Road Away', 'A Land Waiting for Rain', 'In Search of the True Canaan', 'The One Who Came as Canaan', 'Pilgrims Bound for Home'];
function osLink(b, en) { return ASSET + 'onestory.html?b=' + b + (en ? '&lang=en' : ''); }

VIEWS.home = function (v) {
  if (LOOK === 'classic') return APP === 'onestory' ? storyClassic(v) : vocabClassic(v);
  if (APP === 'onestory') return VIEWS.books(v);
  var pd = S.pos.day, list = byDay(pd), pi = Math.min(S.pos.i, Math.max(0, list.length - 1)), w = list[pi] || DATA[0];
  var now = new Date(), WD = '일월화수목금토';
  var pct = Math.round((pi + 1) / Math.max(1, list.length) * 100);
  var cu = 0; for (var id in MARK) if (MARK[id].v === 'u') cu++;
  v.innerHTML = '<div class="home">'
  +  '<header class="lt"><small>' + (now.getMonth() + 1) + '월 ' + now.getDate() + '일 ' + WD[now.getDay()] + '요일</small><div><h1>단어장</h1></div></header>'
  +  '<button class="now" data-go="words" aria-label="Day ' + pd + ' 이어서 공부하기, 지금 단어 ' + esc(w.word) + '"><span class="top"><span class="fn">Day ' + pd + ' · ' + (pi + 1) + ' / ' + list.length + '</span><span class="sp" data-say="word" role="button" aria-label="단어 듣기">' + icon('speaker') + '</span></span>'
  +   '<span class="nwbox"><b class="nw">' + esc(w.word) + '</b></span><span class="nm">' + esc(shortMean(w.meaning)) + '</span><span class="nex">' + esc(plain(w.example)) + '</span>'
  +   '<span class="bar"><i style="width:' + pct + '%"></i></span><span class="go">이어서 공부하기' + icon('chev') + '</span></button>'
  +  (Object.keys(S.homeRows).some(function (k) { return k !== 'story' && S.homeRows[k]; }) ? '<div class="glist">' : '<div class="glist" hidden>')
  +   (S.homeRows.practice ? row('practice', 'pencil', '단어 연습', '') : '') + (S.homeRows.picture ? row('picture', 'photo', '그림 기억', '') : '') + (S.homeRows.mywords ? row('mywords', 'star', '내 단어장', cu + WEAK.size ? '외울 단어 ' + cu + ' · 틀린 ' + WEAK.size : '') : '') + (S.homeRows.reading ? row('reading', 'read', 'Reading+', '지문 분석 · 낭독') : '') + (S.homeRows.trainer ? row('trainer', 'focus', '정독 트레이너', '20회 정독 · 라이팅') : '')
  +  '</div>'

  + '</div>';
  function row(k, ic, t, sub) { return '<button class="row" data-go="' + k + '"><span class="ic">' + icon(ic) + '</span><span class="tx"><b>' + t + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</span><span class="chev">' + icon('chev') + '</span></button>'; }
  requestAnimationFrame(function () { fit($('.nw', v), 34 * S.scale / 100, 18); });
  v.addEventListener('click', function (e) {
    var s = e.target.closest('[data-say]'); if (s) { e.stopPropagation(); Voice.say(w.word, 'en'); return; }
    var g = e.target.closest('[data-go]'); if (g) { open(g.dataset.go); return; }
  });
};


/* ================= 처음 디자인(classic) 홈 =================
   예전 앱의 좋은 점(단어·말씀 나란히, 앱 아이콘, 원스토리 표지 띠)을 살리고 한 화면에 맞췄어요. */
function vocabClassic(v) {
  var vs = VERSES[dayIndex() % VERSES.length];
  var pd = S.pos.day, list = byDay(pd), pi = Math.min(S.pos.i, Math.max(0, list.length - 1)), w = list[pi] || DATA[0];
  var pct = Math.round((pi + 1) / Math.max(1, list.length) * 100);
  v.innerHTML = '<div class="ch">'
  + '<header class="chh"><span class="brandname">Jesus Way Maker</span><button class="nb" data-go="settings" aria-label="설정">' + icon('gear') + '</button></header>'
  + '<section class="cpanel">'
  +  '<div class="cptitle"><h2>오늘의 영어</h2><button class="lnk" data-day>Day 바꾸기 ›</button></div>'
  +  '<div class="cduo">'
  +   '<div class="cvs"><span class="kicker">오늘의 영어 성경</span><q>' + esc(vs[0]) + '</q><small>' + esc(vs[1]) + ' · KJV</small><div class="pills"><button class="pill" data-say="verse" aria-label="말씀 듣기">' + icon('speaker') + '</button></div></div>'
  +   '<div class="cwd"><span class="kicker">지금 단어 · Day ' + pd + '</span><div class="cwbox"><b class="cw">' + esc(w.word) + '</b></div><span class="cm">' + esc(shortMean(w.meaning)) + '</span><div class="pills"><button class="pill" data-say="word" aria-label="단어 듣기">' + icon('speaker') + '</button><button class="pill txt" data-ex>예문</button></div></div>'
  +  '</div>'
  +  '<div class="capps">' + app('picture', 'photo', '그림 기억', 1) + app('words', 'cards', 'Day ' + pd, 2) + app('practice', 'pencil', '단어 연습', 3) + app('reading', 'read', 'Reading+', 4) + '</div>'
  + '</section>'
  + '<button class="ccont" data-go="words"><span class="cic">' + icon('play') + '</span><span class="tx"><small>이어서 공부하기</small><b>Day ' + pd + ' · ' + (pi + 1) + ' / ' + list.length + ' 단어</b></span><span class="cbar"><i style="width:' + pct + '%"></i></span></button>'
  + '<button class="cmine" data-go="mywords">' + icon('star') + '<span>내 단어장</span>' + icon('chev') + '</button>'
  + '<a class="ctray" href="' + esc(STORY_URL) + '"' + (/^https?:/.test(STORY_URL) ? ' target="_blank" rel="noopener"' : '') + '><span class="covers">' + [1, 2, 3, 4, 5].map(function (b) { return '<img src="onestory' + b + '.jpg" alt="" onerror="this.style.visibility=\'hidden\'">'; }).join('') + '</span><span class="tt">원스토리 앱<small>하영이의 한 이야기</small></span></a>'
  + '</div>';
  function app(k, ic, t, n) { return '<button class="capp" data-go="' + k + '"><span class="cai c' + n + '">' + icon(ic) + '</span><b>' + esc(t) + '</b></button>'; }
  requestAnimationFrame(function () { fit($('.cw', v), 28 * S.scale / 100, 15); });
  v.addEventListener('click', function (e) {
    var s = e.target.closest('[data-say]'); if (s) { Voice.say(s.dataset.say === 'word' ? w.word : vs[0], 'en'); return; }
    if (e.target.closest('[data-ex]')) { sheet(w.word, '<div class="card"><div class="tw-meta">' + esc(w.pos) + (w.ipa ? ' · ' + esc(w.ipa) : '') + '</div><div class="tw-mean">' + esc(w.meaning) + '</div><div class="tw-ex"><span class="sent">' + marked(w.example) + '</span><small>' + esc(w.ko) + '</small></div></div><button class="btn pri wide" style="margin-top:12px" data-sx>' + icon('speaker') + '예문 듣기</button>', function (el) { $('[data-sx]', el).onclick = function () { Voice.say(w.example, 'en'); }; }); return; }
    if (e.target.closest('[data-day]')) { dayPicker(pd, function (d) { S.pos = { day: d, i: 0 }; saveS(); go('home', {}, { replace: true, anim: false }); }); return; }
    var g = e.target.closest('[data-go]'); if (g) { open(g.dataset.go); return; }
  });
}
function storyClassic(v) {
  var L = store.get('jw.os.last', null) || { b: 1, en: 0, c: 0, n: 35, h: '들어가며: 아빠의 성경', fresh: 1 };
  var en = !!L.en, vs = verseOf(en);
  function covers(en) { return [1, 2, 3, 4, 5].map(function (b) { return '<a href="' + esc(osLink(b, en)) + '" aria-label="' + (en ? 'Book ' + b : '제' + b + '권') + '"><img src="' + (en ? 'onestory_en' : 'onestory') + b + '.jpg" alt="" onerror="this.style.visibility=\'hidden\'"><small>' + (en ? 'Book ' + b : b + '권') + '</small></a>'; }).join(''); }
  v.innerHTML = '<div class="ch">'
  + '<header class="chh"><span class="brandname">원스토리</span><button class="nb" data-set aria-label="설정">' + icon('gear') + '</button></header>'
  + '<a class="cread" href="' + esc(osLink(L.b, L.en)) + '"><img src="' + (L.en ? 'onestory_en' : 'onestory') + L.b + '.jpg" alt="" onerror="this.style.visibility=\'hidden\'"><span class="tx"><small>' + (L.fresh ? '원스토리 시작하기' : '이어 읽기') + '</small><b>' + (L.en ? 'Book ' + L.b + ' · ' + esc(OS_EN[L.b - 1]) : '제' + L.b + '권 · ' + esc(OS_KO[L.b - 1])) + '</b><em>' + esc(L.h || '') + '</em></span><span class="cplay">' + icon('play') + '</span></a>'
  + '<section class="cshelf"><div class="csh"><b>하영이의 한 이야기</b><div class="cseg"><button data-sl="ko"' + (en ? '' : ' class="on"') + '>한국어</button><button data-sl="en"' + (en ? ' class="on"' : '') + '>English</button></div></div><div class="ccovers" id="ccov">' + covers(en) + '</div></section>'
  + '<div class="capps">' + app('oneday', 'speaker', '하루 원스토리', 1) + app('audio', 'play', '원스토리 음성', 2) + app('goods', 'shirt', '굿즈', 3) + '</div>'
  + '<button class="cverse" data-say="verse"><span class="kicker">오늘의 말씀 · ' + esc(vs.r) + '</span><q>' + esc(vs.t) + '</q></button>'
  + '</div>';
  function app(k, ic, t, n) { return '<button class="capp" data-k="' + k + '"><span class="cai g' + n + '">' + icon(ic) + '</span><b>' + t + '</b></button>'; }
  v.addEventListener('click', function (e) {
    var sl = e.target.closest('[data-sl]'); if (sl) { $$('[data-sl]', v).forEach(function (x) { x.classList.toggle('on', x === sl); }); $('#ccov', v).innerHTML = covers(sl.dataset.sl === 'en'); vs = verseOf(sl.dataset.sl === 'en'); $('.cverse .kicker', v).textContent = '오늘의 말씀 · ' + vs.r; $('.cverse q', v).textContent = vs.t; return; }
    if (e.target.closest('[data-set]')) { go('settings', {}); return; }
    if (e.target.closest('[data-say]')) { Voice.say(vs.t, vs.l); return; }
    var a = e.target.closest('[data-k]'); if (!a) return;
    var k = a.dataset.k;
    if (k === 'oneday') location.href = ASSET + 'oneday.html';
    else if (k === 'audio') sheet('원스토리 음성', '<p style="margin:0 4px 8px;color:var(--ink-2)">원스토리 책을 소리로 들을 수 있는 화면을 준비하고 있어요.</p>');
    else if (k === 'goods') go('goods', {});
    else if (k === 'hntd') openExt(LINKS.hntd);
  });
  v.appendChild(tabbar('home'));
}

/* ================= 기본 단어장 (카드) ================= */
function dayPicker(curDay, onPick, title) {
  var h = '<div class="daygrid">';
  for (var d = 1; d <= maxDay(); d++) h += '<button class="chip' + (d === curDay ? ' on' : '') + '" data-d="' + d + '">' + d + '</button>';
  h += '</div><p class="help">Day를 누르면 바로 바뀌어요.</p>';
  sheet(title || 'Day 고르기', h, function (el) { el.addEventListener('click', function (e) { var b = e.target.closest('[data-d]'); if (b) { closeSheet(); onPick(+b.dataset.d); } }); });
}
VIEWS.words = function (v, p) {
  var custom = p.ids && p.ids.length ? p.ids.map(function (id) { return BYID[id]; }).filter(Boolean) : null;
  var day = custom ? 0 : (p.day || S.pos.day || 1);
  var list = custom || byDay(day);
  var i = Math.max(0, Math.min(p.i || 0, list.length - 1));
  var showBack = false, playing = false, looping = false, playTok = 0, cont = false, navTok = 0;
  var PHONE = !!(window.matchMedia && matchMedia('(max-width:340px)').matches), railOpen = PHONE ? false : S.rail;
  remember('words', p);
  var titleBtn = custom ? '<h1>' + esc(p.title || '내 단어') + '</h1>' : '<button class="navtitle" data-day>Day ' + pad2(day) + icon('down') + '</button>';
  v.innerHTML = nav('', { center: titleBtn, right: (PHONE ? '<button class="nb" data-rail aria-label="단어 목록">' + icon('list') + '</button>' : '') + '<button class="nb" data-opts aria-label="카드 설정">' + icon('sliders') + '</button>' })
  + '<div class="prog"><i></i></div>'
  + '<div class="study"><div class="cardwrap"><article class="wcard" aria-live="polite"><span class="count"></span><button class="icb acc say" data-sayone aria-label="이 단어 듣기">' + icon('speaker') + '</button><div class="in"></div></article>'
  + '<div class="knowbar"><button class="btn bad" data-mark="u">' + icon('x') + '몰라요</button><button class="btn good" data-mark="k">' + icon('check') + '알아요</button></div></div>'
  + '<aside class="rail" aria-label="단어 목록"><div class="rail-h"><span>단어 ' + list.length + '</span><button data-rail aria-label="단어 목록 접기">' + icon('chev') + '</button></div><ol></ol></aside>'
  + '<button class="railopen" data-rail aria-label="단어 목록 펴기" hidden>' + icon('list') + '</button></div>'
  + '<div class="toolbar wtools"><button class="icb" data-prev aria-label="이전 단어">' + icon('back') + '</button><button class="icb" data-loop aria-label="끝나면 처음부터 반복" aria-pressed="false">' + icon('loop') + '</button><button class="play" data-play aria-label="이 카드 재생">' + icon('play') + '</button><button class="contbtn" data-cont aria-pressed="false">' + icon('play') + '<span>연속재생</span></button><button class="icb" data-next aria-label="다음 단어">' + icon('chev') + '</button></div>';
  bindBack(v);
  var card = $('.wcard', v), inner = $('.in', card), ol = $('.rail ol', v), rail = $('.rail', v), railBtn = $('.railopen', v);
  ol.innerHTML = list.map(function (x, k) { return '<li><button data-i="' + k + '"><i>' + (k + 1) + '</i><span>' + esc(x.word) + '</span></button></li>'; }).join('');
  function applyRail() { rail.hidden = !railOpen; railBtn.hidden = PHONE || railOpen; v.classList.toggle('railover', PHONE && railOpen); if (PHONE && railOpen) { var on = $('button.on', ol); if (on) ol.scrollTop = on.offsetTop - ol.clientHeight / 2; } }
  $('.study', v).addEventListener('click', function (e) { if (PHONE && railOpen && !e.target.closest('.rail')) { railOpen = false; applyRail(); e.stopPropagation(); e.preventDefault(); } }, true);
  applyRail();
  function itemsFor(x, side) {
    var it = [];
    if (side !== 'back') {
      if (S.front.word) it.push({ t: x.word, l: 'en', side: 'front' });
      if (S.front.collocations) x.collocations.slice(0, 4).forEach(function (c) { it.push({ t: collSpeak(c), l: 'en', side: 'front' }); });
    }
    if (side !== 'front') {
      if (S.back.meaning) it.push({ t: x.meaning, l: 'ko', side: 'back' });
      if (S.back.synonyms) x.synonyms.forEach(function (s) { it.push({ t: s[1], l: 'en', side: 'back' }); });
      if (S.back.synColl) x.synonyms.forEach(function (s) { if (s[3]) it.push({ t: s[3], l: 'en', side: 'back' }); });
      if (S.back.example) it.push({ t: x.example, l: 'en', side: 'back' });
      if (S.back.paraphrase) it.push({ t: x.oldp || x.paraphrase, l: 'en', side: 'back' });
      if (S.back.korean) it.push({ t: x.ko, l: 'ko', side: 'back' });
    }
    return it.filter(function (a) { return a.t; });
  }
  function render() {
    var x = list[i]; if (!x) { inner.innerHTML = '<p style="text-align:center;color:var(--ink-2);padding:40px 0">단어가 없어요.</p>'; return; }
    $('.count', card).textContent = (i + 1) + ' / ' + list.length;
    $('.prog i', v).style.width = ((i + 1) / list.length * 100) + '%';
    var m = mark(x.id);
    $('[data-mark="u"]', v).classList.toggle('sel', m === 'u'); $('[data-mark="k"]', v).classList.toggle('sel', m === 'k');
    if (!showBack) {
      inner.innerHTML = '<div class="front"><div class="w">' + esc(x.word) + '</div><div class="meta"><span class="pos">' + esc(x.pos) + '</span>' + esc(x.ipa) + '</div>'
        + (S.front.collocations && x.collocations.length ? '<ul class="colls">' + x.collocations.map(function (c) { return '<li>' + collHtml(c) + '</li>'; }).join('') + '</ul>' : '')
        + '<div class="tapnote">카드를 누르면 뜻이 보여요</div></div>';
    } else {
      var h = '<div class="back"><div class="bh"><span class="w">' + esc(x.word) + '</span><span class="pos">' + esc(x.pos) + '</span><span style="color:var(--ink-2);font-size:14px">' + esc(x.ipa) + '</span></div>';
      if (S.back.meaning) h += '<div class="blk"><h3>뜻</h3><div class="mean">' + esc(x.meaning) + '</div></div>';
      if (S.front.collocations && x.collocations.length) h += '<div class="blk"><h3>자주 쓰는 표현</h3><ul class="colls" style="margin:0">' + x.collocations.map(function (c) { return '<li>' + collHtml(c) + (secondPart(c) ? '<small>' + esc(secondPart(c)) + '</small>' : '') + '</li>'; }).join('') + '</ul></div>';
      if (S.back.synonyms && x.synonyms.length) h += '<div class="blk"><h3>동의어</h3>' + x.synonyms.map(function (s) { return '<div class="syn"><b>' + esc(s[1]) + '</b><span class="nu">' + esc(s[2]) + '</span>' + (s[3] ? '<p>' + esc(s[3]) + (s[4] ? ' · ' + esc(s[4]) : '') + '</p>' : '') + '</div>'; }).join('') + '</div>';
      if (S.back.example) h += '<div class="blk"><h3>예문</h3><div class="sent">' + marked(x.example) + '</div>' + (S.back.korean ? '<div class="ko">' + esc(x.ko) + '</div>' : '') + '</div>';
      if (S.back.paraphrase && (x.oldp || x.paraphrase)) h += '<div class="blk"><h3>바꿔 쓰기</h3><div class="sent">' + marked(x.oldp || x.paraphrase) + '</div></div>';
      inner.innerHTML = h + '</div>';
    }
    inner.scrollTop = 0;
    if (!showBack) fit($('.front .w', inner), 44 * S.scale / 100, 20);
    $$('button', ol).forEach(function (b, k) { var mm = mark(list[k].id); b.classList.toggle('on', k === i); b.classList.toggle('u', mm === 'u'); b.classList.toggle('k', mm === 'k'); });
    var on = $('button.on', ol); if (on && railOpen && !PHONE) { var top = on.offsetTop - ol.clientHeight / 2 + on.offsetHeight / 2; ol.scrollTo({ top: top, behavior: 'smooth' }); }
    if (!custom) { S.pos = { day: day, i: i }; saveS(); remember('words', { day: day, i: i }); }
  }
  function goTo(k, speak) {
    if (k < 0 || k >= list.length) { if (k >= list.length && !custom && day < maxDay()) { toast('Day ' + day + ' 끝! 다음 Day로 넘어가요'); day++; list = byDay(day); i = 0; go('words', { day: day, i: 0 }, { replace: true, anim: false }); } return; }
    i = k; showBack = false; render();
    if (speak && S.autoSpeak && !playing && !cont) Voice.say(list[i].word, 'en');
  }
  function setBtns() {
    var pb = $('[data-play]', v), cb = $('[data-cont]', v); if (!pb || !cb) return;
    pb.innerHTML = icon(playing && !cont ? 'pause' : 'play'); pb.setAttribute('aria-label', playing && !cont ? '멈춤' : '이 카드 재생');
    cb.classList.toggle('on', cont); cb.setAttribute('aria-pressed', String(cont)); cb.innerHTML = icon(cont ? 'pause' : 'play') + '<span>' + (cont ? '연속 멈춤' : '연속재생') + '</span>';
  }
  function stopPlay() { playing = false; cont = false; playTok++; Voice.stop(); setBtns(); }
  /* 손으로 넘김: 연속재생 중이면 멈추지 않고 넘긴 카드부터 이어 읽기 */
  function manualNav(k) {
    if (cont) { navTok++; Voice.stop(); goTo(k, false); return; }
    if (playing) stopPlay();
    goTo(k, true);
  }
  async function readCard(my, nt) {
    var x = list[i], items = itemsFor(x);
    for (var n = 0; n < items.length; n++) {
      if (my !== playTok || nt !== navTok) return 'nav';
      if (items[n].side === 'back' && !showBack) { showBack = true; render(); }
      var r = await Voice.say(items[n].t, items[n].l);
      if (r === 'fail') { toast('소리를 낼 수 없어요. 설정 > 소리에서 목소리를 바꿔 보세요'); stopPlay(); return 'fail'; }
      if (my !== playTok || nt !== navTok) return 'nav';
      await wait(S.gap * 1000);
    }
    return 'ok';
  }
  /* 재생/멈춤: 지금 카드 하나만 */
  async function playOne() {
    if (playing) { stopPlay(); return; }
    playing = true; cont = false; var my = ++playTok; setBtns();
    var r = await readCard(my, navTok);
    if (my === playTok && r !== 'fail') { playing = false; setBtns(); }
  }
  /* 연속재생: 카드를 이어서 끝까지, 손으로 넘겨도 계속 */
  async function playCont() {
    if (cont) { stopPlay(); return; }
    Voice.stop(); playing = true; cont = true; var my = ++playTok; setBtns();
    while (cont && my === playTok) {
      var nt = navTok, r = await readCard(my, nt);
      if (r === 'fail' || my !== playTok) return;
      if (nt !== navTok) { await wait(150); continue; }
      if (i < list.length - 1) { i++; showBack = false; render(); await wait(250); }
      else if (looping) { i = 0; showBack = false; render(); await wait(400); }
      else { stopPlay(); toast('끝까지 들었어요'); return; }
    }
  }
  render();
  if (S.autoSpeak && p.speak) Voice.say(list[i].word, 'en');

  card.addEventListener('click', function (e) {
    if (e.target.closest('[data-sayone]')) { var x = list[i]; var its = itemsFor(x, showBack ? 'back' : 'front'); if (!its.length) its = [{ t: x.word, l: 'en' }]; (async function () { var my = Voice.token + 1; for (var n = 0; n < its.length; n++) { var r = await Voice.say(its[n].t, its[n].l, n ? { keep: true } : {}); if (r !== 'ok') return; await wait(S.gap * 1000); } })(); return; }
    if (window.getSelection && String(window.getSelection()).length) return;
    showBack = !showBack; if (playing && !cont) stopPlay(); render();
  });
  /* 좌우로 밀어 넘기기 */
  var sx = 0, sy = 0, st = 0;
  card.addEventListener('touchstart', function (e) { var t = e.touches[0]; sx = t.clientX; sy = t.clientY; st = Date.now(); }, { passive: true });
  card.addEventListener('touchend', function (e) {
    var t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5 && Date.now() - st < 700) { e.preventDefault(); manualNav(i + (dx < 0 ? 1 : -1)); }
  });
  v.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || card.contains(b)) return;
    if (b.dataset.i != null) { if (PHONE) { railOpen = false; applyRail(); } manualNav(+b.dataset.i); }
    else if (b.hasAttribute('data-prev')) manualNav(i - 1);
    else if (b.hasAttribute('data-next')) manualNav(i + 1);
    else if (b.hasAttribute('data-play')) playOne();
    else if (b.hasAttribute('data-cont')) playCont();
    else if (b.hasAttribute('data-loop')) { looping = !looping; b.classList.toggle('on', looping); b.setAttribute('aria-pressed', String(looping)); toast(looping ? '반복 재생을 켰어요' : '반복 재생을 껐어요'); }
    else if (b.hasAttribute('data-speed')) { var R = [0.7, 0.85, 1, 1.2, 1.5], k = R.indexOf(S.rate); S.rate = R[(k + 1) % R.length]; saveS(); b.textContent = rateLabel(); if (!playing) Voice.say(list[i].word, 'en'); }
    else if (b.hasAttribute('data-rail')) { if (PHONE) { railOpen = !railOpen; applyRail(); } else { S.rail = !S.rail; railOpen = S.rail; saveS(); applyRail(); render(); } }
    else if (b.dataset.mark) { var x = list[i], m = mark(x.id) === b.dataset.mark ? null : b.dataset.mark; setMark(x.id, m); if (m) { toast(m === 'u' ? '외울 단어에 넣었어요' : '외운 단어로 표시했어요'); if (i < list.length - 1) setTimeout(function () { goTo(i + 1, true); }, 160); else render(); } else render(); }
    else if (b.hasAttribute('data-day')) dayPicker(day, function (d) { if (playing) stopPlay(); go('words', { day: d, i: 0 }, { replace: true, anim: false }); });
    else if (b.hasAttribute('data-opts')) cardOptions(function () { render(); });
  });
  function key(e) { if (e.target.closest('input,textarea,select')) return; if (e.key === 'ArrowRight') manualNav(i + 1); else if (e.key === 'ArrowLeft') manualNav(i - 1); else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); showBack = !showBack; render(); } }
  document.addEventListener('keydown', key);
  cleanup = function () { playing = false; cont = false; playTok++; document.removeEventListener('keydown', key); };
};
function cardOptions(after) {
  var F = [['front', 'word', '앞면 · 단어'], ['front', 'collocations', '앞면 · 자주 쓰는 표현'], ['back', 'meaning', '뒷면 · 뜻'], ['back', 'synonyms', '뒷면 · 동의어'], ['back', 'synColl', '뒷면 · 동의어 예시'], ['back', 'example', '뒷면 · 예문'], ['back', 'paraphrase', '뒷면 · 바꿔 쓰기'], ['back', 'korean', '뒷면 · 예문 해석']];
  var h = '<div class="list">' + F.map(function (f) { return '<button class="row" data-f="' + f[0] + '.' + f[1] + '"><span class="tx"><b>' + f[2] + '</b></span><span class="switch' + (S[f[0]][f[1]] ? ' on' : '') + '" role="switch" aria-checked="' + !!S[f[0]][f[1]] + '"></span></button>'; }).join('') + '</div><p class="help">켠 항목만 카드에 보이고, 전체 재생 때 읽어 줘요.</p>'
  + '<div class="list" style="margin-top:16px"><button class="row" data-f="autoSpeak"><span class="tx"><b>넘길 때 단어 발음</b></span><span class="switch' + (S.autoSpeak ? ' on' : '') + '" role="switch"></span></button><button class="row" data-f="rail"><span class="tx"><b>오른쪽 단어 목록</b></span><span class="switch' + (S.rail ? ' on' : '') + '" role="switch"></span></button></div>';
  sheet('카드 설정', h, function (el) {
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-f]'); if (!b) return;
      var f = b.dataset.f.split('.'), val;
      if (f.length === 2) { S[f[0]][f[1]] = !S[f[0]][f[1]]; val = S[f[0]][f[1]]; } else { S[f[0]] = !S[f[0]]; val = S[f[0]]; }
      saveS(); var sw = $('.switch', b); sw.classList.toggle('on', val); sw.setAttribute('aria-checked', String(val));
      if (f[0] === 'rail') { var r = $('.rail'), ro = $('.railopen'); if (r) { r.hidden = !S.rail; ro.hidden = S.rail; } }
      after && after();
    });
  });
}

/* ================= 단어 연습 ================= */
var PR = store.get('jwm2.practice', { n: 20, type: 'mix', dir: 'en2ko', sec: 0, sound: true, days: [] });
function savePR() { store.set('jwm2.practice', PR); }
VIEWS.practice = function (v, p) {
  if (!PR.days || !PR.days.length) PR.days = [S.pos.day];
  remember('practice', p);
  var weakOnly = false;
  var MODES = [['quiz', 'check', '단어 테스트', '뜻 · 동의어 맞히기'], ['build', 'puzzle', '예문 맞추기', '조각을 순서대로 놓기'], ['para', 'swap', '패러프레이징', '같은 뜻, 다른 표현 찾기']];
  function pool() { if (weakOnly) return Array.from(WEAK).map(function (id) { return BYID[id]; }).filter(Boolean); var a = []; PR.days.forEach(function (d) { a = a.concat(byDay(d)); }); return a; }
  function dayText() { var d = PR.days.slice().sort(function (a, b) { return a - b; }); return weakOnly ? '틀린 단어 ' + WEAK.size + '개' : d.length === maxDay() ? '전체 Day' : d.length > 3 ? 'Day ' + d[0] + ' 외 ' + (d.length - 1) + '개' : 'Day ' + d.join(', '); }
  function paint() {
    var cu = 0; for (var id in MARK) if (MARK[id].v === 'u') cu++;
    v.innerHTML = nav('', { center: '<span></span>' })
      + '<div class="fill"><h1 class="ltitle">단어 연습</h1>'
      + '<div class="modes">' + MODES.map(function (m) { return '<button class="mode" data-mode="' + m[0] + '"><span class="ic">' + icon(m[1]) + '</span><span class="tx"><b>' + m[2] + '</b><small>' + m[3] + '</small></span><span class="chev">' + icon('chev') + '</span></button>'; }).join('') + '</div>'
      + '<button class="setrow" data-set><span class="tx"><small>범위 · 문항 · 시간</small><b>' + esc(dayText()) + ' · ' + (PR.n ? PR.n + '문항' : '전부') + ' · ' + (PR.sec ? PR.sec + '초' : '시간 제한 없음') + '</b></span><span class="lnk">바꾸기</span></button>'
      + '<button class="setrow" data-go2="mywords"><span class="tx"><small>내 단어장</small><b>외울 단어 ' + cu + '개 · 틀린 단어 ' + WEAK.size + '개</b></span><span class="chev">' + icon('chev') + '</span></button>'
      + '</div>';
    bindBack(v);
  }
  function settings() {
    var h = '<div class="field" style="margin-top:0"><b>Day (여러 개 가능)</b><div class="daygrid" id="pDays"></div><div class="chips" style="margin-top:10px"><button class="chip" data-dq="cur">이어 하던 Day</button><button class="chip" data-dq="all">전체</button><button class="chip" data-dq="none">비우기</button></div><p class="help" id="pCount"></p></div>'
      + '<div class="field"><b>문항 수</b><div class="seg" id="pN">' + [10, 20, 50, 100].map(function (n) { return '<button data-n="' + n + '">' + n + '</button>'; }).join('') + '<button data-n="0">전부</button></div></div>'
      + '<div class="field"><b>단어 테스트 문제</b><div class="seg" id="pT"><button data-t="mix">섞어서</button><button data-t="word">뜻</button><button data-t="syn">동의어</button></div><div class="seg" id="pD" style="margin-top:8px"><button data-d="en2ko">영어 → 한국어</button><button data-d="ko2en">한국어 → 영어</button></div></div>'
      + '<div class="field"><b>제한 시간</b><div class="seg" id="pS"><button data-s="0">없음</button><button data-s="5">5초</button><button data-s="8">8초</button><button data-s="15">15초</button></div></div>'
      + '<div class="list" style="margin-top:16px"><button class="row" id="pSnd"><span class="tx"><b>문제 단어 읽어 주기</b></span><span class="switch"></span></button><button class="row" id="pWeak"><span class="tx"><b>틀린 단어만 풀기</b></span><span class="switch"></span></button></div>'
      + '<button class="btn pri wide" style="margin-top:16px" data-x>완료</button>';
    sheet('연습 설정', h, function (el) {
      function sp() {
        $('#pDays', el).innerHTML = Array.from({ length: maxDay() }, function (_, k) { var d = k + 1; return '<button class="chip' + (PR.days.indexOf(d) >= 0 ? ' on' : '') + '" data-pd="' + d + '">' + d + '</button>'; }).join('');
        $('#pCount', el).textContent = dayText() + ' · 단어 ' + pool().length + '개';
        $$('#pN button', el).forEach(function (b) { b.classList.toggle('on', +b.dataset.n === PR.n); });
        $$('#pT button', el).forEach(function (b) { b.classList.toggle('on', b.dataset.t === PR.type); });
        $$('#pD button', el).forEach(function (b) { b.classList.toggle('on', b.dataset.d === PR.dir); });
        $$('#pS button', el).forEach(function (b) { b.classList.toggle('on', +b.dataset.s === PR.sec); });
        $('#pSnd .switch', el).classList.toggle('on', PR.sound); $('#pWeak .switch', el).classList.toggle('on', weakOnly);
      }
      sp();
      el.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b || b.hasAttribute('data-x')) return;
        if (b.dataset.pd) { var d = +b.dataset.pd, k = PR.days.indexOf(d); if (k >= 0) PR.days.splice(k, 1); else PR.days.push(d); }
        else if (b.dataset.dq) PR.days = b.dataset.dq === 'all' ? Array.from({ length: maxDay() }, function (_, k) { return k + 1; }) : b.dataset.dq === 'cur' ? [S.pos.day] : [];
        else if (b.dataset.n != null) PR.n = +b.dataset.n;
        else if (b.dataset.t) PR.type = b.dataset.t;
        else if (b.dataset.d) PR.dir = b.dataset.d;
        else if (b.dataset.s != null) PR.sec = +b.dataset.s;
        else if (b.id === 'pSnd') PR.sound = !PR.sound;
        else if (b.id === 'pWeak') weakOnly = !weakOnly;
        else return;
        savePR(); sp(); paint();
      });
    });
  }
  paint();
  v.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || b.closest('.tabbar')) return;
    if (b.hasAttribute('data-set')) settings();
    else if (b.dataset.go2) go(b.dataset.go2, {});
    else if (b.dataset.mode) { var pl = pool(); if (pl.length < 4) { toast(weakOnly ? '틀린 단어가 4개 이상 있어야 해요' : 'Day를 하나 이상 골라 주세요'); settings(); return; } savePR(); go(b.dataset.mode, { ids: pl.map(function (x) { return x.id; }), weak: weakOnly }); }
  });
};
function distractors(correct, pool, getter, n) {
  var seen = {}, out = []; seen[correct.toLowerCase()] = 1;
  shuffle(pool).some(function (x) { var t = getter(x); if (!t) return false; var key = t.toLowerCase(); if (!seen[key]) { seen[key] = 1; out.push(t); } return out.length >= n; });
  return out;
}
VIEWS.quiz = function (v, p) {
  var items = p.ids.map(function (id) { return BYID[id]; }).filter(Boolean), all = items.length >= 12 ? items : DATA;
  var qs = shuffle(items); if (PR.n) qs = qs.slice(0, PR.n);
  var k = 0, score = 0, wrong = [], tmr = 0, answered = false;
  qs = qs.map(function (x) {
    var type = PR.type === 'mix' ? (x.synonyms.length && Math.random() < 0.45 ? 'syn' : 'word') : (PR.type === 'syn' && !x.synonyms.length ? 'word' : PR.type);
    if (type === 'syn') {
      var syn = x.synonyms[Math.floor(Math.random() * x.synonyms.length)][1], own = x.synonyms.map(function (s) { return s[1].toLowerCase(); }).concat([x.word.toLowerCase()]);
      var ds = distractors(syn, all.filter(function (y) { return y.id !== x.id; }), function (y) { var s = y.synonyms[0] && y.synonyms[Math.floor(Math.random() * y.synonyms.length)]; var t = s ? s[1] : y.word; return own.indexOf(t.toLowerCase()) >= 0 ? '' : t; }, 3);
      return { x: x, type: 'syn', q: x.word, qs: '같은 뜻의 단어는?', a: syn, opts: shuffle([syn].concat(ds)), say: x.word };
    }
    if (PR.dir === 'ko2en') {
      var dw = distractors(x.word, all.filter(function (y) { return y.word !== x.word; }), function (y) { return y.word; }, 3);
      return { x: x, type: 'word', q: shortMean(x.meaning), qs: '뜻에 맞는 영어 단어는?', a: x.word, opts: shuffle([x.word].concat(dw)), say: '' };
    }
    var a = shortMean(x.meaning), dm = distractors(a, all.filter(function (y) { return y.word !== x.word; }), function (y) { return shortMean(y.meaning); }, 3);
    return { x: x, type: 'word', q: x.word, qs: x.pos + (x.ipa ? ' · ' + x.ipa : ''), a: a, opts: shuffle([a].concat(dm)), say: x.word };
  });
  v.innerHTML = nav('', { center: '<h1>단어 테스트</h1>', right: '<span class="nb ink" id="qN" style="font-size:15px;font-variant-numeric:tabular-nums"></span>' }) + '<div class="qwrap" id="qB"></div>';
  bindBack(v);
  var B = $('#qB', v);
  function show() {
    clearInterval(tmr); answered = false;
    if (k >= qs.length) return finish();
    var q = qs[k];
    $('#qN', v).textContent = (k + 1) + ' / ' + qs.length;
    B.innerHTML = '<div class="card qcard"><div class="q">' + esc(q.q) + '</div><div class="qs">' + esc(q.qs) + '</div></div>'
      + (PR.sec ? '<div class="timer"><i></i></div>' : '<div style="height:12px"></div>')
      + '<div class="opts">' + q.opts.map(function (o, n) { return '<button class="opt" data-o="' + n + '"><i>' + (n + 1) + '</i><span>' + esc(o) + '</span></button>'; }).join('') + '<button class="opt skip" data-o="-1">모르겠어요</button></div><div id="qF"></div>';
    if (PR.sound && q.say) Voice.say(q.say, 'en');
    if (PR.sec) { var t0 = Date.now(), bar = $('.timer i', B); tmr = setInterval(function () { var r = 1 - (Date.now() - t0) / (PR.sec * 1000); bar.style.transform = 'scaleX(' + Math.max(0, r) + ')'; if (r <= 0) { clearInterval(tmr); answer(-2); } }, 50); }
  }
  function answer(n) {
    if (answered) return; answered = true; clearInterval(tmr);
    var q = qs[k], good = n >= 0 && q.opts[n] === q.a;
    $$('.opt', B).forEach(function (b) { b.disabled = true; var o = +b.dataset.o; if (o >= 0 && q.opts[o] === q.a) b.classList.add('ok'); else if (o === n) b.classList.add('no'); });
    if (good) { score++; if (p.weak) { WEAK.delete(q.x.id); saveWeak(); } setTimeout(function () { k++; show(); }, 650); }
    else {
      wrong.push(q); WEAK.add(q.x.id); saveWeak(); if (mark(q.x.id) !== 'u') setMark(q.x.id, 'u');
      $('#qF', B).innerHTML = '<div class="card qfb"><span class="kicker">' + (n === -2 ? '시간이 다 됐어요' : '정답') + '</span><div style="font-weight:600;margin-top:4px">' + esc(q.x.word) + ' · ' + esc(q.x.meaning) + '</div><div class="ko qfx">' + marked(q.x.example) + '</div></div><button class="btn pri wide qnext" data-next>다음</button>';
      if (PR.sound) Voice.say(q.x.word, 'en');
    }
  }
  function finish() {
    $('#qN', v).textContent = '';
    var pct = qs.length ? Math.round(score / qs.length * 100) : 0;
    B.innerHTML = '<div class="score"><div class="big">' + pct + '점</div><small>' + qs.length + '문제 중 ' + score + '개 맞혔어요</small></div>'
      + (wrong.length ? '<div class="list wrong">' + wrong.map(function (q) { return '<button class="row" data-sayw="' + esc(q.x.word) + '"><span class="tx"><b>' + esc(q.x.word) + '</b><small>' + esc(q.x.meaning) + '</small></span><span class="chev">' + icon('speaker') + '</span></button>'; }).join('') + '</div><p class="help">틀린 단어는 내 단어장의 ‘틀린 단어’와 ‘외울 단어’에 넣었어요.</p>' : '<p class="help" style="text-align:center">모두 맞혔어요!</p>')
      + '<div style="display:grid;gap:8px;margin-top:16px">' + (wrong.length ? '<button class="btn pri wide" data-again="wrong">' + icon('retry') + '틀린 단어 다시 풀기</button>' : '') + '<button class="btn wide" data-again="all">새로 풀기</button></div>';
  }
  B.addEventListener('click', function (e) {
    var o = e.target.closest('[data-o]'); if (o) { answer(+o.dataset.o); return; }
    if (e.target.closest('[data-next]')) { k++; show(); return; }
    var s = e.target.closest('[data-sayw]'); if (s) { Voice.say(s.dataset.sayw, 'en'); return; }
    var a = e.target.closest('[data-again]'); if (a) { var ids = a.dataset.again === 'wrong' ? wrong.map(function (q) { return q.x.id; }) : p.ids; if (ids.length < 4) ids = ids.concat(shuffle(p.ids).slice(0, 4 - ids.length)); go('quiz', { ids: ids, weak: a.dataset.again === 'wrong' || p.weak }, { replace: true }); }
  });
  function key(e) { var n = parseInt(e.key, 10); if (n >= 1 && n <= 4) answer(n - 1); else if (e.key === 'Enter' && answered) { k++; show(); } }
  document.addEventListener('keydown', key);
  cleanup = function () { clearInterval(tmr); document.removeEventListener('keydown', key); };
  show();
};

/* 예문 맞추기 */
var BREAK = /^(to|of|in|on|at|for|with|by|from|that|which|who|whom|whose|because|while|and|but|or|as|than|when|if|via|through|into|across|between|among|during|without|despite|although|since|until|where|whether|after|before|over|under|within|against)$/i;
function chunkSentence(s) {
  var w = plain(s).split(' ').filter(Boolean), out = [], c = [];
  w.forEach(function (t, n) { var bare = t.replace(/[^A-Za-z']/g, ''); if (c.length && (c.length >= 3 || (BREAK.test(bare) && c.length >= 1))) { out.push(c.join(' ')); c = []; } c.push(t); });
  if (c.length) out.push(c.join(' '));
  while (out.length > 8) { var j = 0, best = 1e9; for (var n = 0; n < out.length - 1; n++) { var L = out[n].length + out[n + 1].length; if (L < best) { best = L; j = n; } } out.splice(j, 2, out[j] + ' ' + out[j + 1]); }
  return out;
}
VIEWS.build = function (v, p) {
  var items = shuffle(p.ids.map(function (id) { return BYID[id]; }).filter(function (x) { return x && x.example; }));
  if (PR.n) items = items.slice(0, PR.n);
  var k = 0, score = 0, parts = [], placed = [], tried = false;
  v.innerHTML = nav('', { center: '<h1>예문 맞추기</h1>', right: '<span class="nb ink" id="bN" style="font-size:15px"></span>' }) + '<div class="qwrap" id="bB"></div>';
  bindBack(v);
  var B = $('#bB', v);
  function show() {
    if (k >= items.length) { B.innerHTML = '<div class="score"><div class="big">' + score + ' / ' + items.length + '</div><small>한 번에 맞힌 예문</small></div><button class="btn pri wide" data-restart>새로 풀기</button>'; $('#bN', v).textContent = ''; return; }
    var x = items[k]; parts = chunkSentence(x.example); placed = []; tried = false;
    $('#bN', v).textContent = (k + 1) + ' / ' + items.length;
    var pieces = shuffle(parts.map(function (t, n) { return { t: t, n: n }; }));
    if (pieces.every(function (q, n) { return q.n === n; }) && pieces.length > 1) pieces.reverse();
    B.innerHTML = '<div class="card"><span class="kicker">우리말 뜻에 맞게 예문을 완성하세요</span><p style="margin:6px 0 0;font-size:17px;line-height:1.55">' + esc(x.ko) + '</p><p class="help" style="margin:8px 0 0">핵심 단어: <b>' + esc(x.word) + '</b> · ' + esc(shortMean(x.meaning)) + '</p></div>'
      + '<div class="slots" id="bS" style="margin-top:12px" aria-label="완성한 문장"></div>'
      + '<div class="pieces" id="bP">' + pieces.map(function (q) { return '<button class="piece" data-n="' + q.n + '">' + esc(q.t) + '</button>'; }).join('') + '</div>'
      + '<div id="bF" style="margin-top:16px"></div>';
  }
  function check() {
    var S2 = $('#bS', B), good = placed.every(function (n, j) { return parts[n] === parts[j]; });
    S2.classList.toggle('ok', good); S2.classList.toggle('no', !good);
    var x = items[k];
    if (good) { if (!tried) score++; $('#bF', B).innerHTML = '<button class="btn pri wide" data-next>다음</button>'; Voice.say(x.example, 'en'); }
    else { tried = true; $('#bF', B).innerHTML = '<p class="help" style="margin:0 4px 8px">순서가 조금 달라요. 조각을 눌러 빼고 다시 놓아 보세요.</p><button class="btn wide" data-show>정답 보기</button>'; }
  }
  B.addEventListener('click', function (e) {
    var pc = e.target.closest('.piece');
    if (pc) {
      var S2 = $('#bS', B), P2 = $('#bP', B); S2.classList.remove('ok', 'no'); $('#bF', B).innerHTML = '';
      if (pc.parentNode === P2) { S2.appendChild(pc); } else { P2.appendChild(pc); }
      placed = $$('.piece', S2).map(function (b) { return +b.dataset.n; });
      if (!P2.children.length) check();
      return;
    }
    if (e.target.closest('[data-next]')) { k++; show(); return; }
    if (e.target.closest('[data-show]')) { var x = items[k]; $('#bF', B).innerHTML = '<div class="card"><div class="sent">' + marked(x.example) + '</div></div><button class="btn pri wide" style="margin-top:12px" data-next>다음</button>'; Voice.say(x.example, 'en'); return; }
    if (e.target.closest('[data-restart]')) go('build', p, { replace: true });
  });
  show();
};

/* 패러프레이징: 밑줄 친 말 바꾸기 → 문장 전체가 어떻게 바뀌었는지 색으로 맞춰 보기 */
VIEWS.para = function (v, p) {
  var items = shuffle(p.ids.map(function (id) { return BYID[id]; }).filter(function (x) { return x && (x.oldp || x.paraphrase); }));
  if (PR.n) items = items.slice(0, PR.n);
  var k = 0, score = 0;
  var pool = DATA.filter(function (x) { return x.oldp || x.psyn; });
  function target(x) { return (x.oldp && chunkA(x.oldp)) || x.psyn || chunkA(x.paraphrase); }
  v.innerHTML = nav('', { center: '<h1>패러프레이징</h1>', right: '<span class="nb ink" id="rN" style="font-size:15px"></span>' }) + '<div class="qwrap" id="rB"></div>';
  bindBack(v);
  var B = $('#rB', v);
  function show() {
    if (k >= items.length) { B.innerHTML = '<div class="score"><div class="big">' + score + ' / ' + items.length + '</div><small>바로 맞힌 문제</small></div><button class="btn pri wide" data-restart>새로 풀기</button>'; $('#rN', v).textContent = ''; return; }
    var x = items[k], src = x.oldx || x.example, a = target(x), head = chunkA(src) || x.word;
    var ds = distractors(a, pool.filter(function (y) { return y.id !== x.id && y.pos === x.pos; }).concat(pool.filter(function (y) { return y.id !== x.id; })), function (y) { var t = target(y); return t && t.toLowerCase() !== head.toLowerCase() ? t : ''; }, 3);
    var opts = shuffle([a].concat(ds));
    $('#rN', v).textContent = (k + 1) + ' / ' + items.length;
    B.innerHTML = '<div class="card"><span class="kicker">표시한 말과 뜻이 같은 표현을 고르세요</span><p class="sent" style="margin:8px 0 0;font-size:17px">' + parseMarked(src).map(function (q) { return q.k === 'A' ? '<mark>' + esc(q.t) + '</mark>' : esc(q.t); }).join('') + '</p><p class="ko">' + esc(x.ko) + '</p></div>'
      + '<div class="opts">' + opts.map(function (o, n) { return '<button class="opt" data-o="' + esc(o) + '"><i>' + (n + 1) + '</i><span>' + esc(o) + '</span></button>'; }).join('') + '</div><div id="rF"></div>';
    B.dataset.a = a;
    Voice.say(plain(src), 'en');
  }
  function reveal(chosen) {
    var x = items[k], a = B.dataset.a, good = chosen === a;
    if (good) score++;
    $$('.opt', B).forEach(function (b) { b.disabled = true; if (b.dataset.o === a) b.classList.add('ok'); else if (b.dataset.o === chosen) b.classList.add('no'); });
    var src = x.oldx || x.example, dst = x.oldp || x.paraphrase;
    var hasBC = /\]\(B\)|>\(C\)/.test(src + dst);
    $('#rF', B).innerHTML = '<div class="card" style="margin-top:12px"><span class="kicker">원래 문장</span><p class="align" style="margin:4px 0 10px">' + marked(src, true) + '</p><span class="kicker">바꾼 문장</span><p class="align" style="margin:4px 0 0">' + marked(dst, true) + '</p>'
      + (hasBC ? '<div class="legend"><span><i style="background:rgba(255,196,0,.5)"></i>핵심 단어</span><span><i style="background:rgba(52,120,246,.4)"></i>명사 덩어리</span><span><i style="background:rgba(52,199,89,.45)"></i>꾸미는 말</span></div>' : '')
      + '<div style="display:flex;gap:8px;margin-top:12px"><button class="btn sm" data-say="src">' + icon('speaker') + '원래 문장</button><button class="btn sm" data-say="dst">' + icon('speaker') + '바꾼 문장</button></div></div>'
      + '<button class="btn pri wide" style="margin-top:12px" data-next>다음</button>';
    if (!good) { WEAK.add(x.id); saveWeak(); }
    Voice.say(plain(dst), 'en');
  }
  B.addEventListener('click', function (e) {
    var o = e.target.closest('[data-o]'); if (o && !o.disabled) { reveal(o.dataset.o); return; }
    var s = e.target.closest('[data-say]'); if (s) { var x = items[k]; Voice.say(plain(s.dataset.say === 'src' ? (x.oldx || x.example) : (x.oldp || x.paraphrase)), 'en'); return; }
    if (e.target.closest('[data-next]')) { k++; show(); return; }
    if (e.target.closest('[data-restart]')) go('para', p, { replace: true });
  });
  show();
};

/* ================= 그림 기억 ================= */
var HC = null, HCcache = {};
function loadHC() { if (HC) return Promise.resolve(HC); return fetch('hc-idx.json').then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) { HC = j; return j; }); }
var HCB = {};
function hcCard(n) {
  if (HCcache[n]) return HCcache[n];
  if (CFG.hcBundle) { /* 시험판: 그림 카드를 100장씩 묶은 파일에서 꺼냅니다 */
    var b = Math.floor(n / CFG.hcBundle);
    HCB[b] = HCB[b] || fetch('hcb/b' + b + '.json').then(function (r) { if (!r.ok) throw 0; return r.json(); }).catch(function (e) { delete HCB[b]; throw e; });
    HCcache[n] = HCB[b].then(function (a) { return a[n % CFG.hcBundle]; }).catch(function (e) { delete HCcache[n]; throw e; });
    return HCcache[n];
  }
  HCcache[n] = fetch('hc/c' + n + '.json').then(function (r) { if (!r.ok) throw 0; return r.json(); }).catch(function (e) { delete HCcache[n]; throw e; });
  return HCcache[n];
}
VIEWS.picture = function (v, p) {
  remember('picture', p);
  v.innerHTML = nav('', { center: '<button class="navtitle" data-day>그림 기억' + icon('down') + '</button>', right: '<button class="nb" data-mean aria-label="뜻 보이기·숨기기">뜻</button>' }) + '<div class="qwrap pfit" id="hB"><p style="text-align:center;color:var(--ink-2);padding:40px 0">그림을 불러오는 중…</p></div>'
    + '<div class="toolbar"><button class="icb" data-prev aria-label="이전">' + icon('back') + '</button><span id="hN" style="font-size:14px;color:var(--ink-2);font-variant-numeric:tabular-nums"></span><button class="play" data-play aria-label="읽어 주기">' + icon('play') + '</button><span style="width:44px"></span><button class="icb" data-next aria-label="다음">' + icon('chev') + '</button></div>';
  bindBack(v);
  var B = $('#hB', v), day = p.day || S.pos.day || 1, list = [], i = p.i || 0, showMean = store.get('jwm2.picMean', true), tok = 0, playing = false, runNo = 0;
  loadHC().then(function () { setDay(day, i); }).catch(function () { B.innerHTML = '<p style="text-align:center;color:var(--ink-2);padding:40px 16px">그림 파일을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.</p>'; });
  function daysWithPics() { var s = {}; DATA.forEach(function (x) { if (HC.map[x.id] != null) s[x.day] = 1; }); return Object.keys(s).map(Number).sort(function (a, b) { return a - b; }); }
  function setDay(d, start) {
    var ds = daysWithPics(); if (ds.indexOf(d) < 0) d = ds[0];
    day = d; list = byDay(d).filter(function (x) { return HC.map[x.id] != null; }); i = Math.max(0, Math.min(start || 0, list.length - 1));
    $('[data-day]', v).innerHTML = 'Day ' + pad2(d) + ' · 그림' + icon('down'); render();
  }
  function render() {
    var x = list[i]; if (!x) return; var my = ++tok;
    $('#hN', v).textContent = (i + 1) + ' / ' + list.length;
    remember('picture', { day: day, i: i });
    B.innerHTML = '<div class="card"><div class="picbox"><p style="color:var(--ink-3)">불러오는 중…</p></div></div>';
    hcCard(HC.map[x.id]).then(function (c) {
      if (my !== tok) return;
      B.innerHTML = '<div class="pcard"><button class="pimg" data-zoom aria-label="그림 크게 보기"><img src="' + esc(c.img) + '" alt="' + esc(c.w) + ' 그림"></button>'
        + '<div class="ptext">' + picText(x, c) + '</div>'
        + '</div>';
      fitText();
      [1, -1].forEach(function (d) { var y = list[i + d]; if (y) hcCard(HC.map[y.id]).catch(function () {}); });
    }).catch(function () { if (my === tok) B.innerHTML = '<div class="card"><p style="text-align:center;color:var(--ink-2)">이 그림을 불러오지 못했어요.</p></div>'; });
  }
  /* 설정 → 그림 기억에서 켠 항목만 화면에 보이고, 재생할 때도 같은 항목을 읽습니다 */
  function picText(x, c) {
    var Q = S.pic, hid = showMean ? '' : ' hidden', ko = function (t) { return '<small' + hid + ' data-m>' + esc(t) + '</small>'; };
    var say = function (cls, t, inner) { return '<button class="' + cls + '" data-sayw="' + esc(t) + '">' + inner + '</button>'; };
    var h = Q.pw ? '<div class="pw">' + esc(c.w) + '</div><div class="pmeta">' + esc(c.i || x.ipa) + (c.k ? ' · ' + esc(c.k) : '') + '</div>' : '';
    if (Q.pm) h += '<div class="pmean"' + hid + ' data-m>' + esc(c.m || x.meaning) + '</div>';
    var cl = (Q.pc || Q.pck) ? (x.collocations || []).slice(0, 3).map(function (t) {
      var k = Q.pck ? secondPart(t) : ''; return (Q.pc ? say('pline', collSpeak(t), '<b>' + collHtml(t) + '</b>' + (k ? ko(k) : '')) : k ? '<div class="pline">' + ko(k) + '</div>' : '');
    }).join('') : '';
    if (cl) h += '<div class="pgrp">' + cl + '</div>';
    var ex = (Q.pe && x.example ? say('pline', plain(x.example), '<b>' + marked(x.example) + '</b>' + (Q.pek && x.ko ? ko(x.ko) : '')) : Q.pek && x.ko ? '<div class="pline">' + ko(x.ko) + '</div>' : '');
    if (ex) h += '<div class="pgrp">' + ex + '</div>';
    var sy = picSyn(x, c).map(function (s) {
      var top = (Q.sw ? '<b>' + esc(s.w) + '</b>' : '') + (Q.sc && s.core ? '<span' + hid + ' data-m>' + esc(s.core) + '</span>' : '');
      var sub = (Q.sd && s.desc ? ko(s.desc) : '') + (Q.scol && s.col ? '<em>' + esc(s.col) + '</em>' : '') + (Q.scolk && s.colk ? ko(s.colk) : '');
      return top || sub ? say('prow', s.w, (top ? '<i class="ptop">' + top + '</i>' : '') + sub) : '';
    }).join('');
    if (sy) h += '<div class="psyn">' + sy + '</div>';
    return h;
  }
  function picSyn(x, c) {
    return ((c && c.s) || []).slice(0, 4).map(function (s) {
      var d = (x.synonyms || []).filter(function (z) { return String(z[1]).toLowerCase() === String(s[0]).toLowerCase(); })[0] || [];
      return { w: s[0], core: s[2], desc: s[3], col: d[3], colk: d[4] };
    });
  }
  function fitText() { /* 항목을 많이 켜면 글자와 줄 간격을 줄여 한 화면에 맞춥니다 */
    var card = $('.pcard', B), t = $('.ptext', B); if (!t) return;
    for (var z = 1; z >= 0.66; z -= 0.04) { t.style.setProperty('--pz', z.toFixed(2)); card.classList.toggle('dense', z < 0.95); if (t.scrollHeight <= t.clientHeight + 1) return; }
  }
  function svgIcon(k) { var s = HC.icons && HC.icons[k]; if (!s) return ''; return '<svg viewBox="0 0 120 80" width="40" height="40" aria-hidden="true">' + s + '</svg>'; }
  function stopPlay() { playing = false; Voice.stop(); $('[data-play]', v).innerHTML = icon('play'); }
  async function play() {
    if (playing) { stopPlay(); return; }
    playing = true; var run = ++runNo; $('[data-play]', v).innerHTML = icon('pause');
    var x = list[i], c = await hcCard(HC.map[x.id]).catch(function () { return null; });
    var Q = S.pic, seq = [];
    if (Q.pw) seq.push([x.word, 'en']);
    if (Q.pm) seq.push([shortMean(x.meaning), 'ko']);
    (x.collocations || []).slice(0, 3).forEach(function (cl) { if (Q.pc) seq.push([collSpeak(cl), 'en']); if (Q.pck && secondPart(cl)) seq.push([secondPart(cl), 'ko']); });
    if (Q.pe && x.example) seq.push([x.example, 'en']);
    if (Q.pek && x.ko) seq.push([x.ko, 'ko']);
    picSyn(x, c).forEach(function (s) {
      if (Q.sw) seq.push([s.w, 'en']);
      if (Q.sc && s.core) seq.push([s.core, 'ko']);
      if (Q.sd && s.desc) seq.push([s.desc, 'ko']);
      if (Q.scol && s.col) seq.push([s.col, 'en']);
      if (Q.scolk && s.colk) seq.push([s.colk, 'ko']);
    });
    if (!seq.length) seq.push([x.word, 'en']);
    for (var n = 0; n < seq.length && playing && run === runNo; n++) { var r = await Voice.say(seq[n][0], seq[n][1]); if (r !== 'ok') break; await wait(S.gap * 1000); }
    if (playing && run === runNo) stopPlay();
  }
  function move(d) { var k = i + d; if (k < 0 || k >= list.length) return; stopPlay(); i = k; render(); if (S.autoSpeak) Voice.say(list[i].word, 'en'); }
  v.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.hasAttribute('data-prev')) move(-1); else if (b.hasAttribute('data-next')) move(1);
    else if (b.hasAttribute('data-play')) play();
    else if (b.hasAttribute('data-mean')) { showMean = !showMean; store.set('jwm2.picMean', showMean); $$('[data-m]', v).forEach(function (m) { m.hidden = !showMean; }); fitText(); }
    else if (b.dataset.sayw) Voice.say(b.dataset.sayw, 'en');
    else if (b.hasAttribute('data-zoom')) { var z = document.createElement('div'); z.className = 'zoom'; z.innerHTML = '<img alt="" src="' + $('img', b).src + '">'; z.onclick = function () { z.remove(); }; document.body.appendChild(z); }
    else if (b.hasAttribute('data-day') && HC) { var ds = daysWithPics(); var h = '<div class="daygrid">' + ds.map(function (d) { return '<button class="chip' + (d === day ? ' on' : '') + '" data-d="' + d + '">' + d + '</button>'; }).join('') + '</div><p class="help">그림이 있는 Day만 보여요.</p>'; sheet('그림 기억 · Day', h, function (el) { el.addEventListener('click', function (e2) { var c = e2.target.closest('[data-d]'); if (c) { closeSheet(); stopPlay(); setDay(+c.dataset.d, 0); } }); }); }
  });
  var sx = 0, sy = 0;
  B.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  B.addEventListener('touchend', function (e) { var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) move(dx < 0 ? 1 : -1); });
  cleanup = function () { playing = false; tok++; };
};

/* ================= 내 단어장 ================= */
VIEWS.mywords = function (v, p) {
  var tab = p.tab || 'u';
  remember('mywords', p);
  function ids(t) { if (t === 'w') return Array.from(WEAK).filter(function (id) { return BYID[id]; }); return Object.keys(MARK).filter(function (id) { return MARK[id].v === t && BYID[id]; }).sort(function (a, b) { return (MARK[b].t || 0) - (MARK[a].t || 0); }); }
  function paint() {
    var L = ids(tab);
    v.innerHTML = nav('', { center: '<h1>내 단어장</h1>' }) + '<div class="scroll"><div class="pad">'
      + '<div class="seg" style="margin:8px 0 16px"><button data-t="u"' + (tab === 'u' ? ' class="on"' : '') + '>외울 단어 ' + ids('u').length + '</button><button data-t="k"' + (tab === 'k' ? ' class="on"' : '') + '>외운 단어 ' + ids('k').length + '</button><button data-t="w"' + (tab === 'w' ? ' class="on"' : '') + '>틀린 단어 ' + WEAK.size + '</button></div>'
      + (L.length ? '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px"><button class="btn pri" data-study>' + icon('cards') + '카드로 보기</button><button class="btn" data-test' + (L.length < 4 ? ' disabled' : '') + '>' + icon('check') + '테스트</button></div>'
        + '<div class="list">' + L.map(function (id) { var x = BYID[id]; return '<div class="row"><button style="all:unset;flex:1;cursor:pointer" data-say="' + id + '"><b style="display:block;font-weight:600">' + esc(x.word) + '</b><small style="color:var(--ink-2);font-size:14px">Day ' + x.day + ' · ' + esc(shortMean(x.meaning)) + '</small></button><button class="icb" data-del="' + id + '" aria-label="목록에서 빼기">' + icon('x') + '</button></div>'; }).join('') + '</div>'
        + '<button class="btn wide" style="margin-top:16px;color:var(--bad)" data-clear>이 목록 비우기</button>'
        : '<div class="card" style="text-align:center;color:var(--ink-2);padding:32px 16px">' + (tab === 'w' ? '단어 테스트에서 틀린 단어가 여기에 모여요.' : tab === 'u' ? '단어 카드에서 ‘몰라요’를 누른 단어가 여기에 모여요.' : '단어 카드에서 ‘알아요’를 누른 단어가 여기에 모여요.') + '</div>')
      + '</div></div>';
    bindBack(v);
  }
  paint();
  v.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || b.closest('.tabbar')) return;
    var L = ids(tab), names = { u: '외울 단어', k: '외운 단어', w: '틀린 단어' };
    if (b.dataset.t) { tab = b.dataset.t; remember('mywords', { tab: tab }); paint(); }
    else if (b.dataset.say) Voice.say(BYID[b.dataset.say].word, 'en');
    else if (b.dataset.del) { if (tab === 'w') { WEAK.delete(b.dataset.del); saveWeak(); } else setMark(b.dataset.del, null); paint(); }
    else if (b.hasAttribute('data-study')) go('words', { ids: L, title: names[tab] });
    else if (b.hasAttribute('data-test')) go('quiz', { ids: L, weak: tab === 'w' });
    else if (b.hasAttribute('data-clear')) confirmSheet(names[tab] + ' 비우기', names[tab] + ' ' + L.length + '개를 목록에서 모두 뺄까요? 단어 자체는 지워지지 않아요.', '모두 빼기', function () { if (tab === 'w') { WEAK.clear(); saveWeak(); } else L.forEach(function (id) { setMark(id, null); }); paint(); });
  });
};

/* ================= 성경 읽기 ================= */
var BOOKS = [['Genesis','창세기','GEN',50],['Exodus','출애굽기','EXO',40],['Leviticus','레위기','LEV',27],['Numbers','민수기','NUM',36],['Deuteronomy','신명기','DEU',34],['Joshua','여호수아','JOS',24],['Judges','사사기','JDG',21],['Ruth','룻기','RUT',4],['1 Samuel','사무엘상','1SA',31],['2 Samuel','사무엘하','2SA',24],['1 Kings','열왕기상','1KI',22],['2 Kings','열왕기하','2KI',25],['1 Chronicles','역대상','1CH',29],['2 Chronicles','역대하','2CH',36],['Ezra','에스라','EZR',10],['Nehemiah','느헤미야','NEH',13],['Esther','에스더','EST',10],['Job','욥기','JOB',42],['Psalm','시편','PSA',150],['Proverbs','잠언','PRO',31],['Ecclesiastes','전도서','ECC',12],['Song of Songs','아가','SNG',8],['Isaiah','이사야','ISA',66],['Jeremiah','예레미야','JER',52],['Lamentations','예레미야애가','LAM',5],['Ezekiel','에스겔','EZK',48],['Daniel','다니엘','DAN',12],['Hosea','호세아','HOS',14],['Joel','요엘','JOL',3],['Amos','아모스','AMO',9],['Obadiah','오바댜','OBA',1],['Jonah','요나','JON',4],['Micah','미가','MIC',7],['Nahum','나훔','NAM',3],['Habakkuk','하박국','HAB',3],['Zephaniah','스바냐','ZEP',3],['Haggai','학개','HAG',2],['Zechariah','스가랴','ZEC',14],['Malachi','말라기','MAL',4],['Matthew','마태복음','MAT',28],['Mark','마가복음','MRK',16],['Luke','누가복음','LUK',24],['John','요한복음','JHN',21],['Acts','사도행전','ACT',28],['Romans','로마서','ROM',16],['1 Corinthians','고린도전서','1CO',16],['2 Corinthians','고린도후서','2CO',13],['Galatians','갈라디아서','GAL',6],['Ephesians','에베소서','EPH',6],['Philippians','빌립보서','PHP',4],['Colossians','골로새서','COL',4],['1 Thessalonians','데살로니가전서','1TH',5],['2 Thessalonians','데살로니가후서','2TH',3],['1 Timothy','디모데전서','1TI',6],['2 Timothy','디모데후서','2TI',4],['Titus','디도서','TIT',3],['Philemon','빌레몬서','PHM',1],['Hebrews','히브리서','HEB',13],['James','야고보서','JAS',5],['1 Peter','베드로전서','1PE',5],['2 Peter','베드로후서','2PE',3],['1 John','요한일서','1JN',5],['2 John','요한이서','2JN',1],['3 John','요한삼서','3JN',1],['Jude','유다서','JUD',1],['Revelation','요한계시록','REV',22]];
var BV = { ko: [['GAE', '개역개정'], ['SAENEW', '새번역']], en: [['ESV', 'ESV'], ['NIV', 'NIV'], ['NLT', 'NLT'], ['NKJV', 'NKJV'], ['KJV', 'KJV'], ['WEB', 'WEB']] };
VIEWS.bible = function (v) {
  var st = store.get('jwm2.bible', { l: 'ko', ko: 'KRV', en: 'KJV', b: 42, c: 1 });
  if (st.ko !== 'KRV') st.ko = 'KRV';
  if (st.en !== 'KJV' && st.en !== 'WEB') st.en = 'KJV';
  function save() { store.set('jwm2.bible', st); }
  /* 앱 안에서 바로 보여 주는 번역은 저작권이 끝난 것만: 개역한글 · KJV · WEB.
     개역개정 · 새번역 · ESV 같은 번역은 저작권 때문에 그 출판사 화면으로 엽니다. */
  var EXT = { ko: [['NKRV', '개역개정'], ['RNKSV', '새번역']], en: [['ESV', 'ESV'], ['NIV', 'NIV'], ['NLT', 'NLT']] };
  function extUrl(code) { var b = BOOKS[st.b]; return st.l === 'ko' ? 'https://bible.bskorea.or.kr/bible/' + code + '/' + b[2] + '.' + st.c : 'https://www.biblegateway.com/passage/?search=' + encodeURIComponent(b[0] + ' ' + st.c) + '&version=' + code; }
  function title() { var b = BOOKS[st.b]; return st.l === 'ko' ? b[1] + ' ' + st.c + '장' : b[0] + ' ' + st.c; }
  var cache = {}, want = '';
  function key() { return (st.l === 'ko' ? 'KRV' : st.en) + ':' + st.b + ':' + st.c; }
  function clean(t) { return String(t || '').replace(/<S>\d+<\/S>/g, '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(); }
  async function load(k) {
    if (cache[k]) return cache[k];
    try { var c0 = JSON.parse(localStorage.getItem('jwm2.bt.' + k) || 'null'); if (c0 && c0.length) return (cache[k] = c0); } catch (e) {}
    var b = BOOKS[st.b], vs;
    if (st.l === 'ko') {
      var r = await fetch('https://bolls.life/get-text/KRV/' + (st.b + 1) + '/' + st.c + '/');
      var j = await r.json();
      vs = j.map(function (o) { return [o.verse, clean(o.text)]; });
    } else {
      var r2 = await fetch('https://bible-api.com/' + encodeURIComponent(b[0] + ' ' + st.c) + '?translation=' + st.en.toLowerCase());
      var j2 = await r2.json();
      vs = (j2.verses || []).map(function (o) { return [o.verse, clean(o.text)]; });
    }
    vs = vs.filter(function (x) { return x[1]; });
    if (!vs.length) throw new Error('empty');
    cache[k] = vs;
    try { localStorage.setItem('jwm2.bt.' + k, JSON.stringify(vs)); } catch (e) {}
    return vs;
  }
  async function fill() {
    var k = key(); want = k;
    var box = $('.btext', v); if (!box) return;
    box.innerHTML = '<p class="bnote">불러오는 중…</p>';
    try {
      var vs = await load(k);
      if (want !== k || !box.isConnected) return;
      box.innerHTML = '<h2 class="bttl">' + esc(title()) + '</h2>'
        + vs.map(function (x) { return '<p class="bv"><sup>' + x[0] + '</sup>' + esc(x[1]) + '</p>'; }).join('')
        + '<p class="bsrc">' + (st.l === 'ko' ? '개역한글 · 저작권이 끝난 번역' : st.en === 'KJV' ? 'King James Version · public domain' : 'World English Bible · public domain') + '</p>';
      box.scrollTop = 0;
    } catch (e) {
      if (want !== k) return;
      box.innerHTML = '<p class="bnote">본문을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.</p>';
    }
  }
  function paint() {
    var ins = st.l === 'ko' ? [['KRV', '개역한글']] : [['KJV', 'KJV'], ['WEB', 'WEB']], cur = st.l === 'ko' ? 'KRV' : st.en;
    v.innerHTML = nav('', { noBack: true, center: '<button class="navtitle" data-pick>' + esc(title()) + icon('down') + '</button>', right: '<button class="nb" data-ext aria-label="다른 번역 보기">' + icon('ext') + '</button>' })
      + '<div class="bhead"><div class="seg"><button data-l="ko"' + (st.l === 'ko' ? ' class="on"' : '') + '>한</button><button data-l="en"' + (st.l === 'en' ? ' class="on"' : '') + '>EN</button></div><div class="hchips">'
      + ins.map(function (x) { return '<button class="chip' + (x[0] === cur ? ' on' : '') + '" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('')
      + EXT[st.l].map(function (x) { return '<button class="chip ext" data-x="' + x[0] + '">' + x[1] + icon('ext') + '</button>'; }).join('') + '</div></div>'
      + '<div class="btext" lang="' + st.l + '"></div>'
      + '<div class="toolbar"><button class="icb" data-c="-1" aria-label="이전 장">' + icon('back') + '</button><button class="btn sm" data-listen>' + icon('speaker') + '듣기</button><button class="btn sm" data-more>함께 보기</button><button class="icb" data-c="1" aria-label="다음 장">' + icon('chev') + '</button></div>';
    v.appendChild(tabbar('bible'));
    fill();
  }
  function fitFrame() {}
  var listening = false;
  async function listen(btn) {
    if (listening) { listening = false; Voice.stop(); btn.innerHTML = icon('speaker') + '듣기'; return; }
    listening = true; btn.innerHTML = icon('pause') + '멈춤';
    var verses = null;
    try { verses = (await load(key())).map(function (x) { return x[1]; }); } catch (e) { verses = null; }
    if (!verses || !verses.length) { listening = false; btn.innerHTML = icon('speaker') + '듣기'; toast('본문 소리를 불러오지 못했어요. 인터넷 연결을 확인해 주세요'); return; }
    var ps = $$('.btext .bv', v);
    for (var n = 0; n < verses.length && listening; n++) {
      ps.forEach(function (p, i) { p.classList.toggle('on', i === n); });
      if (ps[n]) ps[n].scrollIntoView({ block: 'center', behavior: 'smooth' });
      var res = await Voice.say(verses[n], st.l === 'ko' ? 'ko' : 'en', n ? { keep: true } : {});
      if (res !== 'ok') break;
    }
    ps.forEach(function (p) { p.classList.remove('on'); });
    listening = false; if (btn.isConnected) btn.innerHTML = icon('speaker') + '듣기';
  }
  paint();
  v.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || b.closest('.tabbar')) return;
    if (b.dataset.l) { st.l = b.dataset.l; save(); Voice.stop(); listening = false; paint(); }
    else if (b.dataset.v) { if (st.l === 'en') st.en = b.dataset.v; save(); Voice.stop(); listening = false; paint(); }
    else if (b.dataset.x) openExt(extUrl(b.dataset.x));
    else if (b.dataset.c) { var c = st.c + (+b.dataset.c); if (c < 1) { if (st.b > 0) { st.b--; c = BOOKS[st.b][3]; } else c = 1; } else if (c > BOOKS[st.b][3]) { if (st.b < 65) { st.b++; c = 1; } else c = BOOKS[st.b][3]; } st.c = c; save(); Voice.stop(); listening = false; paint(); }
    else if (b.hasAttribute('data-ext')) openExt(extUrl(EXT[st.l][0][0]));
    else if (b.hasAttribute('data-listen')) listen(b);
    else if (b.hasAttribute('data-more')) sheet('함께 보기', '<div class="list">' + [['qt', 'sheet', '매일성경 오늘 본문', '성서유니온 · 본문과 해설'], ['life', 'video', '21세기 말씀의 삶', '앱 열기']].map(function (x) { return '<button class="row" data-l2="' + x[0] + '"><span class="ic">' + icon(x[1]) + '</span><span class="tx"><b>' + x[2] + '</b><small>' + x[3] + '</small></span><span class="chev">' + icon('ext') + '</span></button>'; }).join('') + '</div>', function (el) { el.addEventListener('click', function (e2) { var r = e2.target.closest('[data-l2]'); if (r) { closeSheet(); openExt(LINKS[r.dataset.l2]); } }); });
    else if (b.hasAttribute('data-pick')) {
      var h = '<div class="seg" style="margin-bottom:12px"><button data-t="o" class="on">구약</button><button data-t="n">신약</button></div><div class="chips" id="bkList"></div><div id="chList" style="margin-top:16px"></div>';
      sheet('성경 고르기', h, function (el) {
        function books(t) { $('#bkList', el).innerHTML = BOOKS.map(function (bk, n) { return (t === 'o' ? n < 39 : n >= 39) ? '<button class="chip' + (n === st.b ? ' on' : '') + '" data-bk="' + n + '">' + (st.l === 'ko' ? bk[1] : bk[0]) + '</button>' : ''; }).join(''); }
        function chapters(n) { var hh = '<div class="field" style="margin-top:0"><b>' + (st.l === 'ko' ? BOOKS[n][1] : BOOKS[n][0]) + '</b></div><div class="daygrid">'; for (var c = 1; c <= BOOKS[n][3]; c++) hh += '<button class="chip" data-ch="' + c + '" data-bn="' + n + '">' + c + '</button>'; $('#chList', el).innerHTML = hh + '</div>'; }
        books(st.b < 39 ? 'o' : 'n'); if (st.b >= 39) { $$('.seg button', el)[0].classList.remove('on'); $$('.seg button', el)[1].classList.add('on'); }
        chapters(st.b);
        el.addEventListener('click', function (e2) {
          var t = e2.target.closest('[data-t]'), bk = e2.target.closest('[data-bk]'), ch = e2.target.closest('[data-ch]');
          if (t) { $$('.seg button', el).forEach(function (x) { x.classList.toggle('on', x === t); }); books(t.dataset.t); }
          else if (bk) { $$('[data-bk]', el).forEach(function (x) { x.classList.toggle('on', x === bk); }); chapters(+bk.dataset.bk); }
          else if (ch) { st.b = +ch.dataset.bn; st.c = +ch.dataset.ch; save(); closeSheet(); paint(); }
        });
      });
    }
  });
  cleanup = function () { listening = false; window.removeEventListener('resize', fitFrame); };
};

/* ================= 원스토리 통독 (90일) — 예전 기록(jw.td) 그대로 ================= */
VIEWS.plan = function (v, p) {
  var BK = BOOKS.map(function (b) { return b[1]; }), CH = BOOKS.map(function (b) { return b[3]; });
  var KN = [[1,0,17],[2,0,27],[3,0,38],[4,0,48],[5,1,11],[6,1,24],[7,1,36],[8,2,8],[9,2,19],[10,3,2],[13,3,34],[14,4,8],[15,4,22],[16,4,34],[17,5,12],[18,5,24],[19,6,10],[20,6,21],[21,8,10],[22,8,19],[23,8,31],[26,10,7],[27,10,15],[28,11,2],[29,11,11],[30,11,23],[31,12,9],[32,12,24],[33,13,8],[34,13,23],[35,13,34],[36,15,1],[37,15,12],[80,43,28],[81,44,11],[82,45,9],[83,46,7],[84,48,3],[85,51,5],[86,55,3],[87,57,13],[88,61,1],[89,65,8],[90,65,22]];
  var AB = []; CH.forEach(function (n, b) { for (var c = 1; c <= n; c++) AB.push([b, c]); });
  function idx(b, c) { var i = 0; for (var k = 0; k < b; k++) i += CH[k]; return i + c - 1; }
  var PL = [], prevEnd = -1, prevDay = 0;
  KN.forEach(function (k) { var e = idx(k[1], k[2]), n = k[0] - prevDay, tot = e - prevEnd; for (var j = 1; j <= n; j++) PL.push([prevEnd + Math.round(tot * (j - 1) / n) + 1, prevEnd + Math.round(tot * j / n)]); prevEnd = e; prevDay = k[0]; });
  function lab(q) { var a = AB[q[0]], b = AB[q[1]]; return a[0] === b[0] ? BK[a[0]] + ' ' + (a[1] === b[1] ? a[1] : a[1] + '-' + b[1]) + '장' : BK[a[0]] + ' ' + a[1] + '장 ~ ' + BK[b[0]] + ' ' + b[1] + '장'; }
  function cnt(q) { return q[1] - q[0] + 1; }
  var S2 = store.get('jw.td', null) || { start: todayKey(), done: {}, qt: {}, tab: 'today' }; S2.done = S2.done || {}; S2.qt = S2.qt || {};
  if (!S2.tab || ['today', 'cal', 'qt', 'set'].indexOf(S2.tab) < 0) S2.tab = 'today';
  function save() { store.set('jw.td', S2); }
  function d0(s) { var a = s.split('-'); return new Date(+a[0], a[1] - 1, +a[2]); }
  function today() { var t = new Date(); return new Date(t.getFullYear(), t.getMonth(), t.getDate()); }
  function dayDate(n) { var d = d0(S2.start); d.setDate(d.getDate() + n - 1); return d; }
  function todayN() { return Math.round((today() - d0(S2.start)) / 864e5) + 1; }
  var WD = '일월화수목금토';
  function md(d) { return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + WD[d.getDay()] + ')'; }
  function nDone() { var c = 0; for (var i = 1; i <= 90; i++) if (S2.done[i]) c++; return c; }
  function streak() { var t = Math.min(todayN(), 90), c = 0, i = S2.done[t] ? t : t - 1; while (i >= 1 && S2.done[i]) { c++; i--; } return c; }
  var CM = null;
  function body() {
    var t = S2.tab, n = todayN(), h = '';
    if (t === 'today') {
      var pct = Math.round(nDone() / 90 * 100), r = 38, C = 2 * Math.PI * r, st = streak();
      h += '<div class="hero"><span class="kicker">90일 1독 · ' + (dayDate(90).getMonth() + 1) + '월 ' + dayDate(90).getDate() + '일 완주</span><div class="dn">Day ' + Math.max(1, Math.min(n, 90)) + '<small> / 90</small></div><p>' + (st ? st + '일 연속 · ' : '') + nDone() + '일 읽음</p>'
        + '<svg class="ring" viewBox="0 0 92 92"><circle cx="46" cy="46" r="' + r + '" stroke="rgba(255,255,255,.25)" stroke-width="8" fill="none"/><circle cx="46" cy="46" r="' + r + '" stroke="currentColor" stroke-width="8" fill="none" stroke-linecap="round" stroke-dasharray="' + (C * pct / 100) + ' ' + C + '" transform="rotate(-90 46 46)"/><text x="46" y="51" text-anchor="middle" font-size="16" font-weight="700" fill="currentColor">' + pct + '%</text></svg></div>';
      if (n < 1) h += '<div class="card" style="margin-top:12px">' + md(d0(S2.start)) + '에 시작해요.</div>';
      else if (n > 90) h += '<div class="card" style="margin-top:12px">90일 일정이 끝났어요 · ' + nDone() + '/90일 읽음</div>';
      else { var q = PL[n - 1], dn = S2.done[n]; h += '<div class="card" style="margin-top:12px"><div class="cardhead"><span class="kicker">오늘의 진도 · ' + cnt(q) + '장</span><button class="btn sm" data-tab2="cal">진도표</button></div><div class="big">' + lab(q) + '</div><div style="display:grid;grid-template-columns:1fr;gap:8px;margin-top:12px"><button class="btn ' + (dn ? 'good' : 'pri') + '" data-tog="' + n + '">' + icon('check') + (dn ? '읽음' : '읽기 완료') + '</button></div></div>'; }
      var late = []; for (var i = 1; i < Math.min(n, 91); i++) if (!S2.done[i]) late.push(i);
      var qq = S2.qt[todayKey()];
      h += '<div class="list" style="margin-top:12px">' + (late.length ? '<button class="row" data-tab2="cal"><span class="ic" style="background:var(--bad-soft);color:var(--bad)">' + icon('plan') + '</span><span class="tx"><b>밀린 진도 ' + late.length + '일</b><small>가장 오래된 날: Day ' + late[0] + ' · ' + lab(PL[late[0] - 1]) + '</small></span><span class="chev">' + icon('chev') + '</span></button>' : '') + '<button class="row" data-tab2="qt"><span class="ic">' + icon('sheet') + '</span><span class="tx"><b>매일성경 큐티</b><small>' + (qq && qq.ok ? '오늘 큐티를 마쳤어요' : '오늘 본문 읽고 묵상 노트 쓰기') + '</small></span><span class="chev">' + icon('chev') + '</span></button></div>';
    } else if (t === 'cal') {
      h += '<div class="tiles" style="grid-template-columns:repeat(3,minmax(0,1fr));margin-top:0">' + [['읽은 날', nDone() + '일'], ['연속', streak() + '일'], ['남은 날', (90 - nDone()) + '일']].map(function (x) { return '<div class="card" style="padding:12px;text-align:center"><span class="kicker">' + x[0] + '</span><div style="font-size:22px;font-weight:700">' + x[1] + '</div></div>'; }).join('') + '</div>';
      if (!CM) { var tt = today(); CM = [tt.getFullYear(), tt.getMonth()]; }
      var f = new Date(CM[0], CM[1], 1), last = new Date(CM[0], CM[1] + 1, 0).getDate();
      h += '<div class="card" style="margin-top:12px"><div class="cardhead"><button class="icb" data-m="-1" aria-label="이전 달">' + icon('back') + '</button><b>' + CM[0] + '년 ' + (CM[1] + 1) + '월</b><button class="icb" data-m="1" aria-label="다음 달">' + icon('chev') + '</button></div><div class="cal" style="margin-top:8px">';
      for (var w = 0; w < 7; w++) h += '<em>' + WD[w] + '</em>';
      for (var e = 0; e < f.getDay(); e++) h += '<span></span>';
      for (var d = 1; d <= last; d++) { var k = Math.round((new Date(CM[0], CM[1], d) - d0(S2.start)) / 864e5) + 1, c = ''; if (k >= 1 && k <= 90) c = S2.done[k] ? 'rd' : (k === n ? 'td' : (k < n ? 'lt' : 'fu')); h += '<span><button class="' + c + '"' + (c ? ' data-tog="' + k + '" aria-label="Day ' + k + '"' : ' disabled') + '>' + d + '</button></span>'; }
      h += '</div><div class="legend" style="margin-top:10px"><span><i style="background:var(--accent)"></i>읽음</span><span><i style="background:var(--bad-soft)"></i>밀린 날</span><span><i style="background:var(--fill)"></i>읽을 날</span></div></div>';
      h += '<h3 class="sect">전체 진도표</h3><div class="list">' + PL.map(function (q, i) { var k2 = i + 1; return '<button class="row" data-tog="' + k2 + '"' + (k2 === n ? ' data-now' : '') + '><span class="tx"><b' + (k2 === n ? ' style="color:var(--accent)"' : '') + '>Day ' + k2 + ' · ' + lab(q) + '</b><small>' + md(dayDate(k2)) + ' · ' + cnt(q) + '장</small></span><span class="chev' + (S2.done[k2] ? ' done' : '') + '">' + icon(S2.done[k2] ? 'check' : 'chev') + '</span></button>'; }).join('') + '</div>';
    } else if (t === 'qt') {
      var key = todayKey(), qn = S2.qt[key] || {};
      h += '<div class="card qtgo"><span class="kicker">' + md(today()) + ' 매일성경</span><b class="qtt">오늘 본문과 해설</b><small class="help" style="margin:2px 0 0">성서유니온 매일성경 홈페이지에서 그대로 열려요</small><button class="btn wide pri" style="margin-top:12px" data-l2="qt">' + icon('sheet') + '오늘 본문 · 해설 보기</button><div class="qtsub"><button class="btn sm" data-l2="qtHome">매일성경 홈</button><button class="btn sm" data-l2="qtApp">매일성경 앱</button></div></div>'
        + '<div class="card" style="margin-top:12px"><span class="kicker">' + md(today()) + ' 묵상 노트</span>'
        + [['ref', '본문', '예) 요한복음 3:1-15'], ['see', '관찰 · 깨달음', '본문에서 보이는 하나님, 사람, 반복되는 말'], ['do', '적용', '오늘 내 삶에서 할 한 가지'], ['pr', '기도', '짧은 기도']].map(function (fq) { return '<label class="lbl">' + fq[1] + '<textarea class="note" id="qt-' + fq[0] + '" data-q="' + fq[0] + '" rows="' + (fq[0] === 'ref' ? 1 : 3) + '" placeholder="' + fq[2] + '">' + esc(qn[fq[0]]) + '</textarea></label>'; }).join('')
        + '<button class="btn wide ' + (qn.ok ? 'good' : 'pri') + '" style="margin-top:12px" data-qok>' + icon('check') + (qn.ok ? '큐티 완료 · 취소하려면 누르기' : '큐티 완료') + '</button><p class="help">쓰는 즉시 이 기기에 저장돼요.</p></div>';
      var ks = Object.keys(S2.qt).filter(function (k3) { return k3 !== key && (S2.qt[k3].ref || S2.qt[k3].see || S2.qt[k3].do); }).sort().reverse().slice(0, 20);
      if (ks.length) h += '<h3 class="sect">지난 묵상</h3><div class="list">' + ks.map(function (k3) { var x = S2.qt[k3]; return '<details class="row" style="display:block"><summary style="cursor:pointer"><b>' + k3.slice(5).replace('-', '/') + '</b> ' + esc(x.ref || '') + (x.ok ? ' ✓' : '') + '</summary>' + (x.see ? '<p class="ko">깨달음 · ' + esc(x.see) + '</p>' : '') + (x.do ? '<p class="ko">적용 · ' + esc(x.do) + '</p>' : '') + (x.pr ? '<p class="ko">기도 · ' + esc(x.pr) + '</p>' : '') + '</details>'; }).join('') + '</div>';
    } else {
      h += '<div class="list"><label class="row"><span class="tx"><b>시작일 (Day 1)</b></span><input type="date" id="tdStart" value="' + esc(S2.start) + '" style="border:0;background:none;color:var(--ink-2);font-size:16px"></label></div>'
        + '<p class="help">Day 11–13, 24–26, 38–79는 원래 진도표 사진에서 보이지 않아 장 수를 고르게 나눠 채웠어요. 정확한 진도표가 있으면 바꿔 드릴게요.</p>'
        + '<button class="btn wide" style="margin-top:16px;color:var(--bad)" data-reset>읽은 기록 모두 지우기</button>';
    }
    return h;
  }
  function paint(keepScroll) {
    var sc = keepScroll && $('.scroll', v) ? $('.scroll', v).scrollTop : 0;
    v.innerHTML = nav('', { noBack: true, center: '<h1>원스토리 통독</h1>', right: '' })
      + '<div style="padding:0 16px 12px"><div class="seg">' + [['today', '오늘'], ['cal', '달력'], ['qt', '큐티'], ['set', '설정']].map(function (x) { return '<button data-tab2="' + x[0] + '"' + (S2.tab === x[0] ? ' class="on"' : '') + '>' + x[1] + '</button>'; }).join('') + '</div></div>'
      + '<div class="scroll"><div class="pad">' + body() + '</div></div>';
    v.appendChild(tabbar('plan'));
    var s = $('.scroll', v); if (keepScroll) s.scrollTop = sc; else if (S2.tab === 'cal') { var nw = $('[data-now]', v); if (nw) setTimeout(function () { nw.scrollIntoView({ block: 'center' }); }, 30); }
  }
  paint();
  v.addEventListener('click', function (e) {
    var b = e.target.closest('[data-tab2],[data-tog],[data-m],[data-l2],[data-qok],[data-reset]'); if (!b || b.closest('.tabbar')) return;
    if (b.dataset.tab2) { S2.tab = b.dataset.tab2; if (S2.tab === 'cal') CM = null; save(); paint(); }
    else if (b.dataset.tog) { var n = +b.dataset.tog; if (S2.done[n]) delete S2.done[n]; else { S2.done[n] = Date.now(); toast('Day ' + n + ' 읽기 완료'); } save(); paint(true); }
    else if (b.dataset.m) { CM[1] += +b.dataset.m; if (CM[1] < 0) { CM[1] = 11; CM[0]--; } if (CM[1] > 11) { CM[1] = 0; CM[0]++; } paint(true); }
    else if (b.dataset.l2) openExt(LINKS[b.dataset.l2]);
    else if (b.hasAttribute('data-qok')) { var k = todayKey(); S2.qt[k] = S2.qt[k] || {}; S2.qt[k].ok = !S2.qt[k].ok; save(); paint(true); }
    else if (b.hasAttribute('data-reset')) confirmSheet('통독 기록 지우기', '읽기 완료 표시를 모두 지울까요? 묵상 노트는 남아요.', '모두 지우기', function () { S2.done = {}; save(); paint(); });
  });
  v.addEventListener('input', function (e) { var q = e.target.dataset && e.target.dataset.q; if (!q) return; var k = todayKey(); S2.qt[k] = S2.qt[k] || {}; S2.qt[k][q] = e.target.value; save(); });
  v.addEventListener('change', function (e) { if (e.target.id === 'tdStart' && e.target.value) { S2.start = e.target.value; save(); toast('시작일을 바꿨어요'); } });
};

/* ================= 원스토리 책 ================= */
VIEWS.books = function (v) {
  function shelf(en) { return '<div class="shelf grid">' + [1, 2, 3, 4, 5].map(function (b) { return '<a href="' + esc(osLink(b, en)) + '"><img src="' + (en ? 'onestory_en' : 'onestory') + b + '.jpg" alt="" loading="lazy" onerror="this.style.visibility=\'hidden\'"><b>' + (en ? 'Book ' + b : '제' + b + '권') + '</b><small>' + esc(en ? OS_EN[b - 1] : OS_KO[b - 1]) + '</small></a>'; }).join('') + '</div>'; }
  var L = store.get('jw.os.last', null) || { b: 1, en: 0, c: 0, n: 35, h: '들어가며: 아빠의 성경', t: '떠나는 길', fresh: 1 };
  var osPct = Math.round(((L.c || 0) + 1) / (L.n || 1) * 100);
  var vs = verseOf(!!L.en);
  v.innerHTML = '<div class="osh" style="padding-top:calc(var(--safe-t) + 10px)"><div class="pad"><div class="lthead"><h1 class="ltitle">원스토리</h1>' + (APP === 'onestory' ? '<span class="lthr"><button class="nb" data-set aria-label="설정">' + icon('gear') + '</button></span>' : '') + '</div>'
    + '<a class="cta" href="' + esc(osLink(L.b, L.en)) + '"><img class="cover" src="' + (L.en ? 'onestory_en' : 'onestory') + L.b + '.jpg" alt="" onerror="this.style.visibility=\'hidden\'"><span class="tx"><b>' + (L.fresh ? '원스토리 시작하기' : '이어 읽기') + '</b><small>' + (L.en ? 'Book ' + L.b : '제' + L.b + '권') + ' · ' + esc(L.h) + '</small></span><span class="ring2" style="--p:' + osPct + '"></span></a>'
    + '<div class="shelfhead"><h3 class="sect">하영이의 한 이야기</h3><div class="seg sm"><button data-sl="ko"' + (L.en ? '' : ' class="on"') + '>한국어</button><button data-sl="en"' + (L.en ? ' class="on"' : '') + '>English</button></div></div>'
    + '<div id="shelfBox">' + shelf(!!L.en) + '</div>'
    + '<div class="list" style="margin-top:12px"><a class="row" href="' + esc(ASSET + 'oneday.html') + '" style="color:inherit"><span class="ic">' + icon('speaker') + '</span><span class="tx"><b>하루 원스토리</b><small>하루 10~20분 · 79일</small></span><span class="chev">' + icon('chev') + '</span></a><button class="row" data-audio><span class="ic">' + icon('play') + '</span><span class="tx"><b>원스토리 음성</b><small>준비 중</small></span><span class="chev">' + icon('chev') + '</span></button><button class="row" data-goods><span class="ic">' + icon('shirt') + '</span><span class="tx"><b>굿즈</b></span><span class="chev">' + icon('chev') + '</span></button></div>'
    + (APP === 'onestory' ? '<button class="vrs" data-say="verse" style="margin-top:8px" aria-label="오늘의 말씀 듣기"><span class="top"><span class="fn">오늘의 말씀 · ' + esc(vs.r) + '</span>' + icon('speaker') + '</span><q>' + esc(vs.t) + '</q></button>' : '')
    + '</div></div>';
  v.addEventListener('click', function (e) {
    if (e.target.closest('[data-goods]')) { go('goods', {}); return; }
    if (e.target.closest('[data-set]')) { go('settings', {}); return; }
    if (e.target.closest('[data-audio]')) { sheet('원스토리 음성', '<p style="margin:0 4px 8px;color:var(--ink-2)">원스토리 책을 소리로 들을 수 있는 화면을 준비하고 있어요.</p>'); return; }
    if (e.target.closest('[data-say]')) { Voice.say(vs.t, vs.l); return; }
    var sl = e.target.closest('[data-sl]'); if (sl) { $$('[data-sl]', v).forEach(function (x) { x.classList.toggle('on', x === sl); }); $('#shelfBox', v).innerHTML = shelf(sl.dataset.sl === 'en'); vs = verseOf(sl.dataset.sl === 'en'); var vb = $('.vrs', v); if (vb) { $('.fn', vb).textContent = '오늘의 말씀 · ' + vs.r; $('q', vb).textContent = vs.t; } }
  });
  v.appendChild(tabbar(APP === 'onestory' ? 'home' : 'books'));
};

/* ================= 굿즈 ================= */
VIEWS.goods = function (v) {
  var G = [['s1', 'ONE STORY 맨투맨 · 샌드', '앞면'], ['s2', 'ONE STORY 맨투맨 · 샌드', '뒷면'], ['s3', 'ONE STORY 맨투맨 · 블랙', '앞면'], ['s4', 'ONE STORY 맨투맨 · 블랙', '뒷면 · GOD REIGNS GOD WORKS GOD FULFILLS'], ['s5', 'ONE STORY 티셔츠', '앞 · 뒤'], ['s7', 'JESUS SAVED ME FROM MYSELF', 'Jesus Way Maker']];
  v.innerHTML = nav('', { center: '<h1>굿즈</h1>' }) + '<div class="scroll"><div class="pad"><div class="goods">' + G.map(function (g) { return '<figure><img src="goods/' + g[0] + '.jpg" alt="' + esc(g[1]) + '" loading="lazy"><figcaption>' + esc(g[1]) + '<small>' + esc(g[2]) + '</small></figcaption></figure>'; }).join('') + '</div></div></div>';
  bindBack(v);
};

/* ================= 설정 ================= */
VIEWS.settings = function (v) {
  function vopts(lang) {
    var L = Voice.list(lang), cur = S.voice[lang];
    return '<option value="">자동</option>' + L.map(function (x) { return '<option value="' + esc(x.voiceURI) + '"' + (x.voiceURI === cur ? ' selected' : '') + '>' + esc(x.name) + ' · ' + esc(x.lang) + '</option>'; }).join('');
  }
  function sw(on) { return '<span class="switch' + (on ? ' on' : '') + '" role="switch" aria-checked="' + !!on + '"></span>'; }
  var sec = null;
  var HELP = '목소리가 기계음 같으면 아이폰 설정 → 손쉬운 사용 → 읽기 및 말하기 → 음성 → 영어에서 ‘Ava(향상됨)’이나 ‘Zoe(프리미엄)’을 내려받은 뒤, 위에서 고르세요. 소리가 안 나면 무음 스위치와 음량을 확인해 주세요.';
  function paint() {
    var allTabs = ['words', 'practice', 'picture', 'reading', 'mywords', 'bible', 'plan', 'books', 'life', 'goods'];
    var order = S.tabs.concat(allTabs.filter(function (k) { return S.tabs.indexOf(k) < 0; }));
    var TT = { screen: '화면', sound: '소리', card: '단어 카드', pic: '그림 기억', prac: '단어 연습', top: '상단 메뉴', homeset: '홈 화면', data: '학습 기록' };
    var screenH = ''
      + '<div class="field" style="margin-top:8px"><b>화면</b><div class="list">'
      + '<div class="row"><span class="tx"><b>화면 모드</b></span><div class="seg" style="width:190px">' + [['auto', '자동'], ['light', '밝게'], ['dark', '어둡게']].map(function (x) { return '<button data-theme="' + x[0] + '"' + (S.theme === x[0] ? ' class="on"' : '') + '>' + x[1] + '</button>'; }).join('') + '</div></div>'
      + '<div class="row" style="display:block"><div style="display:flex;justify-content:space-between"><b style="font-weight:600">글자 크기</b><span class="val" id="scV">' + S.scale + '%</span></div><input class="range" type="range" min="85" max="125" step="5" value="' + S.scale + '" id="sc" aria-label="글자 크기"></div>'
      + '</div></div>';
    var soundH = ''
      + '<div class="field"><b>소리</b><div class="list">'
      + '<label class="row"><span class="tx"><b>영어 목소리</b></span><select id="vEn">' + vopts('en') + '</select></label>'
      + '<label class="row"><span class="tx"><b>한국어 목소리</b></span><select id="vKo">' + vopts('ko') + '</select></label>'
      + '<div class="row" style="display:block"><div style="display:flex;justify-content:space-between"><b style="font-weight:600">말하기 속도</b><span class="val" id="rtV">' + S.rate.toFixed(2) + 'x</span></div><input class="range" type="range" min="0.6" max="1.6" step="0.05" value="' + S.rate + '" id="rt" aria-label="말하기 속도"></div>'
      + '<div class="row" style="display:block"><div style="display:flex;justify-content:space-between"><b style="font-weight:600">목소리 높낮이</b><span class="val" id="ptV">' + (S.pitch || 1).toFixed(2) + '</span></div><input class="range" type="range" min="0.8" max="1.3" step="0.05" value="' + (S.pitch || 1) + '" id="pt" aria-label="목소리 높낮이"></div>'
      + '<label class="row"><span class="tx"><b>항목 사이 쉬는 시간</b></span><select id="gp">' + [[0.2, '짧게'], [0.4, '보통'], [0.8, '길게']].map(function (x) { return '<option value="' + x[0] + '"' + (Math.abs(S.gap - x[0]) < 0.01 ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></label>'
      + '<button class="row" data-sw="autoSpeak"><span class="tx"><b>단어 넘길 때 발음</b></span>' + sw(S.autoSpeak) + '</button>'
      + '<button class="row" data-test><span class="ic">' + icon('speaker') + '</span><span class="tx"><b>소리 시험</b><small>지금 고른 목소리로 들어 보기</small></span></button>'
      + '<button class="row" data-vhelp><span class="tx"><b>더 자연스러운 목소리 받기</b></span><span class="chev">' + icon('chev') + '</span></button></div></div>';
    function grid(g, items) { return '<div class="tgrid">' + items.map(function (x) { var on = g === 'pr' ? !!PR[x[0]] : !!S[g][x[0]]; return '<button class="tg' + (on ? ' on' : '') + '" data-tg="' + g + '.' + x[0] + '" aria-pressed="' + on + '">' + icon('check') + '<span>' + x[1] + '</span></button>'; }).join('') + '</div>'; }
    function segp(k, opts) { return '<div class="seg">' + opts.map(function (o) { return '<button data-pr="' + k + ':' + o[0] + '"' + (String(PR[k]) === String(o[0]) ? ' class="on"' : '') + '>' + o[1] + '</button>'; }).join('') + '</div>'; }
    var cardH = APP === 'onestory' ? '' : ''
      + '<div class="field"><b>앞면 · 보이고 읽어 줄 항목</b>' + grid('front', [['word', '표제어 영어'], ['collocations', '콜로케이션']]) + '</div>'
      + '<div class="field"><b>뒷면 · 보이고 읽어 줄 항목</b>' + grid('back', [['meaning', '한국어 뜻'], ['synonyms', '동의어'], ['synColl', '동의어 콜로케이션'], ['example', '예문 영어'], ['paraphrase', '패러프레이징'], ['korean', '예문 한국어']]) + '</div>'
      + '<div class="field"><b>단어 화면</b><div class="list"><button class="row" data-sw="rail"><span class="tx"><b>오른쪽 단어 목록</b></span>' + sw(S.rail) + '</button><button class="row" data-sw="autoSpeak"><span class="tx"><b>단어 넘길 때 자동 발음</b></span>' + sw(S.autoSpeak) + '</button></div></div>';
    var picH = APP === 'onestory' ? '' : ''
      + '<div class="field"><b>화면에 보이고 읽어 줄 항목</b>' + grid('pic', [['pw', '표제어 영어'], ['pm', '표제어 한국어 뜻'], ['pc', '표제어 콜로케이션'], ['pck', '콜로케이션 한국어 뜻'], ['pe', '표제어 예문'], ['pek', '예문 한국어 뜻'], ['sw', '동의어 영어'], ['sc', '동의어 핵심 한 줄'], ['sd', '동의어 설명 문장'], ['scol', '동의어 콜로케이션'], ['scolk', '동의어 콜로케이션 뜻']]) + '</div>'
      + '<div class="list" style="margin-top:12px"><button class="row" data-picmean><span class="tx"><b>뜻 보이기</b></span>' + sw(store.get('jwm2.picMean', true)) + '</button></div>';
    var pracH = APP === 'onestory' ? '' : ''
      + '<div class="field"><b>문항 수</b>' + segp('n', [[10, '10'], [20, '20'], [50, '50'], [100, '100'], [0, '전부']]) + '</div>'
      + '<div class="field"><b>단어 테스트 문제</b>' + segp('type', [['mix', '섞어서'], ['word', '뜻'], ['syn', '동의어']]) + segp('dir', [['en2ko', '영어 → 한국어'], ['ko2en', '한국어 → 영어']]) + '</div>'
      + '<div class="field"><b>제한 시간</b>' + segp('sec', [[0, '없음'], [5, '5초'], [8, '8초'], [15, '15초']]) + '</div>'
      + '<div class="list" style="margin-top:12px"><button class="row" data-prsound><span class="tx"><b>문제 단어 읽어 주기</b></span>' + sw(PR.sound) + '</button></div>';
    var topH = APP === 'onestory' ? '' : ''
      + '<div class="field"><b>맨 위에 보일 단추</b>' + grid('top', [['home', '홈'], ['theme', '밤낮 전환'], ['speed', '재생 속도'], ['font', '글씨 크기'], ['share', '앱 주소 공유']]) + '<p class="help">설정 단추는 항상 보여요.</p></div>';
    var homeH = APP === 'onestory' ? '' : ''
      + '<div class="field"><b>홈에 보일 줄</b>' + grid('homeRows', [['practice', '단어 연습'], ['picture', '그림 기억'], ['mywords', '내 단어장'], ['reading', 'Reading+'], ['trainer', '정독 트레이너']]) + '</div>';
    var dataH = ''
      + (APP === 'onestory' ? '' : '<div class="field"><b>학습 기록</b><div class="list"><button class="row" data-wipe="marks"><span class="tx"><b style="color:var(--bad)">내 단어장 비우기</b><small>외울 · 외운 · 틀린 단어 표시를 모두 지워요</small></span></button></div><p class="help">학습 기록은 이 기기의 브라우저에만 저장돼요. 다른 기기와는 이어지지 않아요.</p></div>');
    var footH = ''
      + '<p class="foot">' + (APP === 'onestory' ? 'One Story · Jesus Way Maker' : 'Jesus Way Maker 단어장') + ' v' + VERSION + '<br>단어 ' + DATA.length + '개 · Day ' + maxDay() + '개</p>';
    var vname = S.voice.en ? (Voice.list('en').filter(function (x) { return x.voiceURI === S.voice.en; })[0] || {}).name : '';
    var menu = '<div class="list setmenu">'
      + '<button class="row" data-sec="screen"><span class="ic">' + icon('sun') + '</span><span class="tx"><b>화면</b><small>' + ({ auto: '자동', light: '밝게', dark: '어둡게' }[S.theme] || '자동') + ' · 글자 ' + S.scale + '%</small></span><span class="chev">' + icon('chev') + '</span></button>'
      + '<button class="row" data-sec="sound"><span class="ic">' + icon('speaker') + '</span><span class="tx"><b>소리</b><small>' + esc(vname || '자동 목소리') + ' · ' + S.rate.toFixed(2) + 'x</small></span><span class="chev">' + icon('chev') + '</span></button>'
      + (APP === 'onestory' ? '' : '<button class="row" data-sec="card"><span class="ic">' + icon('cards') + '</span><span class="tx"><b>단어 카드</b><small>앞면 · 뒷면 · 옆 목록</small></span><span class="chev">' + icon('chev') + '</span></button>'
      + '<button class="row" data-sec="pic"><span class="ic">' + icon('photo') + '</span><span class="tx"><b>그림 기억</b><small>재생 항목 · 뜻</small></span><span class="chev">' + icon('chev') + '</span></button>'
      + '<button class="row" data-sec="prac"><span class="ic">' + icon('pencil') + '</span><span class="tx"><b>단어 연습</b><small>' + (PR.n ? PR.n + '문항' : '전부') + ' · ' + (PR.sec ? PR.sec + '초' : '시간 제한 없음') + '</small></span><span class="chev">' + icon('chev') + '</span></button>'
      + '<button class="row" data-sec="top"><span class="ic">' + icon('list') + '</span><span class="tx"><b>상단 메뉴</b><small>맨 위 단추 고르기</small></span><span class="chev">' + icon('chev') + '</span></button>'
      + '<button class="row" data-sec="homeset"><span class="ic">' + icon('home') + '</span><span class="tx"><b>홈 화면</b><small>홈에 보일 줄</small></span><span class="chev">' + icon('chev') + '</span></button>'
      + '<button class="row" data-sec="data"><span class="ic">' + icon('star') + '</span><span class="tx"><b>학습 기록</b><small>내 단어장 비우기</small></span><span class="chev">' + icon('chev') + '</span></button>')
      + '</div>';
    var body = !sec ? menu + footH : sec === 'screen' ? screenH : sec === 'sound' ? soundH : sec === 'card' ? cardH : sec === 'pic' ? picH : sec === 'prac' ? pracH : sec === 'top' ? topH : sec === 'homeset' ? homeH : dataH;
    v.innerHTML = nav('', { center: '<h1>' + (sec ? TT[sec] : '설정') + '</h1>' }) + '<div class="scroll"><div class="pad' + (sec ? ' setsub' : '') + '">' + body + '</div></div>';
    bindBack(v);
    if (sec) $('[data-back]', v).onclick = function () { sec = null; paint(); };
  }
  paint();
  v.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.sec) { sec = b.dataset.sec; paint(); return; }
    if (b.dataset.tg) { var tg = b.dataset.tg.split('.'), obj = tg[0] === 'pr' ? PR : S[tg[0]]; obj[tg[1]] = !obj[tg[1]]; if (tg[0] === 'pr') savePR(); else saveS(); if (tg[0] === 'top') { var ob = $('.tbar'); if (ob) ob.replaceWith(topbar('settings')); } b.classList.toggle('on', !!obj[tg[1]]); b.setAttribute('aria-pressed', String(!!obj[tg[1]])); return; }
    if (b.dataset.pr) { var pv = b.dataset.pr.split(':'); PR[pv[0]] = /^\d+$/.test(pv[1]) ? +pv[1] : pv[1]; savePR(); paint(); return; }
    if (b.hasAttribute('data-prsound')) { PR.sound = !PR.sound; savePR(); paint(); return; }
    if (b.hasAttribute('data-picmean')) { store.set('jwm2.picMean', !store.get('jwm2.picMean', true)); paint(); return; }
    if (b.hasAttribute('data-vhelp')) { sheet('더 자연스러운 목소리', '<p style="margin:0 4px 8px;line-height:1.6;color:var(--ink-2)">' + esc(HELP) + '</p>'); return; }
    if (b.dataset.theme) { S.theme = b.dataset.theme; saveS(); applyLook(); paint(); }
    else if (b.dataset.sw) { S[b.dataset.sw] = !S[b.dataset.sw]; saveS(); paint(); }
    else if (b.hasAttribute('data-test')) Voice.say('This is how your study words will sound.', 'en').then(function (r) { if (r === 'ok') Voice.say('한국어 뜻은 이렇게 들려요.', 'ko', { keep: true }); });
    else if (b.hasAttribute('data-cardopts')) cardOptions(function () { paint(); });
    else if (b.dataset.tabk) { var k = b.dataset.tabk, i = S.tabs.indexOf(k); if (i >= 0) S.tabs.splice(i, 1); else { if (S.tabs.length >= 4) { toast('아래 메뉴는 홈 말고 4개까지예요. 하나를 끈 뒤 켜 주세요'); return; } S.tabs.push(k); } saveS(); paint(); }
    else if (b.dataset.up) { var j = S.tabs.indexOf(b.dataset.up); if (j > 0) { S.tabs.splice(j, 1); S.tabs.splice(j - 1, 0, b.dataset.up); saveS(); paint(); } }
    else if (b.dataset.wipe) confirmSheet('내 단어장 비우기', '외울 단어 · 외운 단어 · 틀린 단어 표시를 모두 지울까요? 되돌릴 수 없어요.', '모두 지우기', function () { MARK = {}; store.set('hc.note.v2', MARK); WEAK.clear(); saveWeak(); toast('내 단어장을 비웠어요'); });
  });
  v.addEventListener('input', function (e) {
    if (e.target.id === 'sc') { S.scale = +e.target.value; $('#scV', v).textContent = S.scale + '%'; applyLook(); saveS(); }
    if (e.target.id === 'rt') { S.rate = Math.round(+e.target.value * 100) / 100; $('#rtV', v).textContent = S.rate.toFixed(2) + 'x'; saveS(); }
    if (e.target.id === 'pt') { S.pitch = Math.round(+e.target.value * 100) / 100; $('#ptV', v).textContent = S.pitch.toFixed(2); saveS(); }
  });
  v.addEventListener('change', function (e) {
    if (e.target.id === 'vEn') { S.voice.en = e.target.value; saveS(); Voice.say('Hello! This is my voice.', 'en'); }
    if (e.target.id === 'vKo') { S.voice.ko = e.target.value; saveS(); Voice.say('안녕하세요, 이 목소리예요.', 'ko'); }
    if (e.target.id === 'gp') { S.gap = +e.target.value; saveS(); }
    if (e.target.id === 'rt') Voice.say('This is the speaking speed.', 'en');
    if (e.target.id === 'pt') Voice.say('This is how high my voice sounds.', 'en');
  });
  try { speechSynthesis.addEventListener('voiceschanged', function rv() { if (cur.name === 'settings' && !$('#vEn option:nth-child(2)')) paint(); }); } catch (e) {}
};

/* ================= 시작 ================= */
function boot() {
  app = document.getElementById('app');
  var fm = /[?&]frame=(\d+)x(\d+)/.exec(location.search); /* 점검용: 아이폰 크기 흉내 */
  if (fm) { document.documentElement.classList.add('framed'); app.style.width = fm[1] + 'px'; app.style.height = fm[2] + 'px'; }
  var sf = /[?&]safe=(\d+)x(\d+)/.exec(location.search); /* 점검용: 홈 화면 앱의 위·아래 안전 영역 흉내 */
  if (sf) { document.documentElement.style.setProperty('--safe-t', sf[1] + 'px'); document.documentElement.style.setProperty('--safe-b', sf[2] + 'px'); }
  applyLook();
  loadData().then(function () {
    if (S.pos.day > maxDay() || S.pos.day < 1) S.pos = { day: 1, i: 0 };
    var n = (location.hash || '#home').slice(1);
    if (n === 'os') n = 'books'; /* 원스토리 페이지의 ‘‹ 앱’ 버튼이 #os로 돌아옵니다 */
    if (!VIEWS[n] || ['quiz', 'build', 'para'].indexOf(n) >= 0) n = 'home';
    if (n !== 'home') { history.replaceState({ d: 0 }, '', HERE_() + '#home'); go(n, n === 'words' ? { day: S.pos.day, i: S.pos.i } : {}, { anim: false }); }
    else go('home', {}, { replace: true, anim: false });
  }).catch(function (e) {
    app.innerHTML = '<div style="padding:40px 24px;text-align:center"><p style="font-size:17px;font-weight:600">단어 파일을 불러오지 못했어요</p><p style="color:var(--ink-2)">인터넷 연결을 확인한 뒤 다시 열어 주세요.</p><button class="btn pri" onclick="location.reload()">다시 시도</button></div>';
  });
}
window.JWMApp = { go: go, Voice: Voice, get data() { return DATA; }, version: VERSION };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
