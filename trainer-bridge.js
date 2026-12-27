/* 정독 트레이너를 Jesus Way Maker 사이트에서 쓰기 위한 연결 장치.
   claude.ai 안에서는 window.claude가 AI·저장을 맡지만, 사이트에서는 없습니다.
   그래서 단어장 Reading+와 같은 API 키(Gemini 또는 Claude, 이 기기에 저장된 것)로 AI를 부르고,
   기록은 이 기기(localStorage)에만 저장합니다. 소리는 기기 음성, 받아쓰기는 브라우저 음성 인식을 씁니다. */
(function () {
  'use strict';
  if (window.claude && typeof window.claude.use === 'function') return; /* claude.ai 안에서 열리면 그대로 둠 */

  function lsGet(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function gkey() { return lsGet('jw.gemini.key'); }
  function ckey() { return lsGet('jw.claude.key'); }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function askKey() {
    var k = prompt('AI 분석에는 Gemini API 키가 필요해요 (AIza…로 시작, 무료).\naistudio.google.com/apikey 에서 만들어 붙여 넣어 주세요.\n단어장 Reading+에 넣은 키가 있으면 같은 키가 쓰여요.', gkey());
    if (k == null) return false;
    k = k.trim();
    if (!k) return false;
    lsSet('jw.gemini.key', k);
    return true;
  }

  function toB64(img) {
    if (typeof img === 'string') {
      var m = /^data:([^;]+);base64,(.*)$/.exec(img);
      return Promise.resolve(m ? { mime: m[1], data: m[2] } : null);
    }
    if (img && img.data && img.mediaType) return Promise.resolve({ mime: img.mediaType, data: img.data });
    if (img instanceof Blob) {
      return new Promise(function (res) {
        var fr = new FileReader();
        fr.onload = function () { var s = String(fr.result); res({ mime: img.type || 'image/jpeg', data: s.slice(s.indexOf(',') + 1) }); };
        fr.onerror = function () { res(null); };
        fr.readAsDataURL(img);
      });
    }
    return Promise.resolve(null);
  }

  var GMODELS = ['gemini-2.5-flash', 'gemini-flash-latest', 'gemini-2.0-flash', 'gemini-flash-lite-latest'];
  async function gemini(prompt, imgs, opt) {
    var key = gkey(), parts = [{ text: prompt }], last = '';
    imgs.forEach(function (i) { parts.push({ inline_data: { mime_type: i.mime, data: i.data } }); });
    var good = lsGet('jw.trainer.model'), order = good ? [good].concat(GMODELS.filter(function (m) { return m !== good; })) : GMODELS.slice();
    for (var n = 0; n < order.length; n++) {
      var m = order[n], r;
      try {
        r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + m + ':generateContent?key=' + encodeURIComponent(key), {
          method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ contents: [{ role: 'user', parts: parts }], generationConfig: { temperature: 0.3, maxOutputTokens: opt.complex ? 32768 : 16384 } })
        });
      } catch (e) { last = 'network'; continue; }
      if (r.status === 400 || r.status === 403) { var t = await r.text(); if (/API key|API_KEY|permission/i.test(t)) throw { code: 'bad_key' }; last = 'model'; continue; }
      if (r.status === 404) { last = 'model'; continue; }
      if (r.status === 429 || r.status >= 500) { last = 'rate'; await wait(1500); continue; }
      if (!r.ok) { last = 'http'; continue; }
      var j = await r.json(), c = j.candidates && j.candidates[0];
      var out = c && c.content && (c.content.parts || []).map(function (p) { return p.text || ''; }).join('');
      if (!out) { last = 'empty'; continue; }
      lsSet('jw.trainer.model', m);
      return out;
    }
    throw { code: last === 'rate' ? 'rate_limited' : 'ai_failed' };
  }

  var CMODELS = ['claude-sonnet-5-5', 'claude-haiku-5-5'];
  async function claudeApi(prompt, imgs, opt) {
    var key = ckey(), content = [], last = '';
    imgs.forEach(function (i) { content.push({ type: 'image', source: { type: 'base64', media_type: i.mime, data: i.data } }); });
    content.push({ type: 'text', text: prompt });
    for (var n = 0; n < CMODELS.length; n++) {
      var r;
      try {
        r = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
          body: JSON.stringify({ model: CMODELS[n], max_tokens: opt.complex ? 16000 : 8000, messages: [{ role: 'user', content: content }] })
        });
      } catch (e) { last = 'network'; continue; }
      if (r.status === 401 || r.status === 403) throw { code: 'bad_key' };
      if (r.status === 429 || r.status === 529 || r.status >= 500) { last = 'rate'; await wait(2000); continue; }
      if (!r.ok) { last = 'http'; continue; }
      var j = await r.json(), out = (j.content || []).map(function (c) { return c.text || ''; }).join('');
      if (out) return out;
      last = 'empty';
    }
    throw { code: last === 'rate' ? 'rate_limited' : 'ai_failed' };
  }

  async function sample(prompt, opt) {
    opt = opt || {};
    if (!gkey() && !ckey() && !askKey()) throw { code: 'no_key' };
    var imgs = (await Promise.all((opt.images || []).map(toB64))).filter(Boolean);
    var o = { complex: opt.modelTier === 'complex' }, text;
    if (gkey()) {
      try { text = await gemini(String(prompt), imgs, o); }
      catch (e) { if (!ckey() || (e && e.code === 'no_key')) throw e; text = await claudeApi(String(prompt), imgs, o); }
    } else text = await claudeApi(String(prompt), imgs, o);
    if (typeof opt.onText === 'function') { try { opt.onText({ text: text }); } catch (e) {} }
    return { text: text };
  }
  sample.limits = function () { return Promise.resolve({ images: true }); };

  window.claude = {
    use: function (name) {
      if (name === 'sample') return Promise.resolve(sample);
      return Promise.resolve(null); /* tts·db·user·dictation: 기기 음성·이 기기 저장·브라우저 음성 인식으로 대신함 */
    }
  };
})();
