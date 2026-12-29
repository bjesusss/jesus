/* 기본 지문 만들기: builtin/src/*.txt (Claude가 직접 쓴 지문·분석) → Reading+용 rp-builtin.js, 정독 트레이너용 tr-builtin.js
   실행: node builtin/build.js  (틀린 곳이 있으면 어디가 틀렸는지 알려 주고 멈춰요) */
'use strict';
const fs = require('fs'), path = require('path');
const SRC = path.join(__dirname, 'src');
const LET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
/* rp2.js의 splitSent와 똑같아야 해요 */
function splitSent(p){var m=String(p).replace(/\s+/g,' ').match(/[^.!?]+(?:[.!?]+["'”’)\]]*|$)/g)||[];var out=[];m.forEach(function(s){s=s.trim();if(!s)return;if(out.length&&(/^[a-z]/.test(s)||/\b(?:Mr|Mrs|Ms|Dr|St|vs|etc|e\.g|i\.e|U\.S|No)\.$/i.test(out[out.length-1])||s.length<3))out[out.length-1]+=' '+s;else out.push(s)});return out}
const sp = s => String(s).replace(/\s+/g, ' ').trim();
const errs = [];
const fail = (f, m) => errs.push(f + ': ' + m);
const ROLE_RP = { S: 'S', V: 'V', O: 'O', C: 'C', M: 'M', J: 'CONJ', R: 'M' };
const QROLE = { S: '주어', V: '동사', O: '목적어', C: '보어', M: '수식어', J: '연결어', B: '빈칸', VO: '동사+목적어', VC: '동사+보어' };
const QT = { TFNG: 'TFNG', YNNG: 'YNNG', SENT: '문장 완성', SUM: '요약 완성', INFO: '정보 찾기' };
function joinQ(parts) { /* 덩어리를 문장으로: 문장부호 앞에는 띄어쓰지 않음 */
  let s = ''; parts.forEach(t => { if (!s) s = t; else if (/^[.,;:?!)]/.test(t)) s += t; else s += ' ' + t; }); return s;
}
function parse(file) {
  const L = fs.readFileSync(file, 'utf8').replace(/\r/g, '').split('\n');
  const P = { paras: [], words: [], groups: [], rel: [] };
  let mode = 'head', para = null, sent = null, grp = null, q = null;
  for (let raw of L) {
    const line = raw.replace(/\s+$/, '');
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (line.startsWith('== ')) {
      const h = line.slice(3).trim(); sent = null; q = null;
      if (h === 'WORDS') { mode = 'words'; continue; }
      if (h.startsWith('Q ')) { mode = 'q'; grp = { title: h.slice(2).trim(), inst: [], items: [], sum: '' }; P.groups.push(grp); continue; }
      mode = 'para'; para = { id: h, sents: [] }; P.paras.push(para); continue;
    }
    if (line.trim() === '--') { if (mode === 'para') { sent = {}; para.sents.push(sent); } else if (mode === 'q') { q = { c: [] }; grp.items.push(q); } continue; }
    if (mode === 'words') { const f = line.split(' | ').map(x => x.trim()); P.words.push({ w: f[0], p: f[1], k: f[2], syn: f[3], para: f[4], ex: f[5], lv: f[6], awl: f[7] === '1' }); continue; }
    const m = line.match(/^([a-z]+):\s?(.*)$/); if (!m) { fail(file, '읽을 수 없는 줄: ' + line); continue; }
    const k = m[1], v = m[2];
    if (mode === 'head') { if (k === 'rel') P.rel = v.split(' ; ').map(x => { const mm = x.match(/^([A-Z])>([A-Z])\s+(.*)$/); return mm ? { from: mm[1], to: mm[2], label: mm[3] } : null; }).filter(Boolean); else P[k] = v; continue; }
    if (mode === 'para') { if (sent) sent[k] = v; else para[k] = v; continue; }
    if (mode === 'q') { if (!q) { if (k === 'inst') grp.inst.push(v); else grp[k] = v; continue; } if (k === 'c') q.c.push(v); else q[k] = v; }
  }
  return P;
}
function build(file) {
  const f = path.basename(file), P = parse(file);
  const paraText = {}, out = { rp: null, tr: null };
  /* 문단 */
  const pa = {}, gr = {}, krt = {}, trParas = [];
  P.paras.forEach((p, pi) => {
    if (p.id !== LET[pi]) fail(f, '문단 이름 순서: ' + p.id);
    const sents = p.sents.map((s, si) => {
      const ch = String(s.s || '').split(' | ').map(c => { const mm = c.match(/^\s*([SVOCMJR])\s*:(.*)$/); if (!mm) fail(f, p.id + (si + 1) + ' 덩어리 역할 없음: ' + c); return { r: mm ? mm[1] : 'M', t: mm ? sp(mm[2]) : sp(c) }; });
      const en = sp(ch.map(c => c.t).join(' '));
      const kk = String(s.k || '').split(' | ').map(sp);
      if (kk.length !== ch.length) fail(f, p.id + (si + 1) + ' 직독직해 수(' + kk.length + ')와 덩어리 수(' + ch.length + ')가 달라요');
      const gp = String(s.gp || '').split(' ;; ').filter(x => x.trim()).map(x => { const mm = x.match(/^(.*?)\s*=\s*(.*?)\s*::\s*(.*)$/); if (!mm) { fail(f, p.id + (si + 1) + ' 문법 형식: ' + x); return null; } if (en.indexOf(mm[1]) < 0) fail(f, p.id + (si + 1) + ' 문법 조각이 문장에 없어요: ' + mm[1]); return { t: mm[1], name: mm[2], n: mm[3] }; }).filter(Boolean);
      if (!s.ko) fail(f, p.id + (si + 1) + ' 해석 없음');
      if (!s.pat) fail(f, p.id + (si + 1) + ' 문장 형식 없음');
      const main = {}; ch.forEach(c => { if (['S', 'V', 'O', 'C'].includes(c.r) && !main[c.r]) main[c.r] = c.t.replace(/[,.;:]+$/, ''); });
      return { en, ch, kk, gp, ko: s.ko, pat: s.pat, n: s.n || '' };
    });
    const text = sents.map(s => s.en).join(' ');
    paraText[p.id] = text;
    const ss = splitSent(text);
    if (ss.length !== sents.length || ss.some((x, i) => x !== sents[i].en)) fail(f, p.id + ' 문장 나누기가 앱과 달라요: ' + JSON.stringify(ss.map(x => x.slice(0, 30))));
    sents.forEach((s, si) => { krt[(pi + 1) + '.' + (si + 1)] = s.ko; });
    const kw = String(p.memo || '').split(' / ').map(sp).filter(Boolean), kko = String(p.kko || '').split(' / ').map(sp).filter(Boolean);
    pa[pi] = { v: 2, h: p.h || '', kw, kko, gist: p.gist || '',
      sents: sents.map(s => ({ en: s.en, pat: s.pat, chunks: s.ch.map((c, i) => ({ t: c.t, r: ROLE_RP[c.r], k: s.kk[i] || '' })), gp: s.gp, ko: s.ko })),
      words: [] };
    gr[pi] = { v: 2, s: sents.map(s => { const main = {}; s.ch.forEach(c => { if (['S', 'V', 'O', 'C'].includes(c.r) && !main[c.r]) main[c.r] = c.t.replace(/[,.;:]+$/, ''); }); return { en: s.en, pat: s.pat, main, chunks: s.ch.map((c, i) => ({ t: c.t, r: ROLE_RP[c.r], k: s.kk[i] || '' })), gp: s.gp, ko: s.ko }; }) };
    const [func, funcLong] = String(p.func || '').split(' | ');
    trParas.push({ id: p.id, func: func || '', funcLong: funcLong || func || '', text, gist: p.gist || '', memo: kw.join('\n'), signals: String(p.sig || '').split(' / ').map(sp).filter(Boolean),
      sentences: sents.map(s => { const g = s.gp[0]; const o = { s: s.ch.map(c => c.r + ':' + c.t).join(' | '), ko: s.kk.join(' / '), n: (s.n ? s.n + ' ' : '') + '해석: ' + s.ko + (g ? '  ·  ' + g.t + ' = ' + g.name : '') }; return o; }) });
  });
  /* 단어 */
  const words = P.words.map(w => {
    const pt = paraText[w.para]; if (!pt) fail(f, '단어 문단 없음: ' + w.w);
    else { if (pt.toLowerCase().indexOf(w.w.toLowerCase()) < 0) fail(f, '단어가 문단 ' + w.para + '에 없어요: ' + w.w); if (w.ex && pt.indexOf(w.ex) < 0) fail(f, '단어 예시 구가 문단에 없어요: ' + w.ex); }
    return { w: w.w, para: LET.indexOf(w.para), p: w.p, k: w.k, syn: w.syn, ex: w.ex, lv: w.lv, awl: w.awl };
  });
  words.forEach(w => { if (pa[w.para]) pa[w.para].words.push({ w: w.w, p: w.p, k: w.k, syn: w.syn, ex: w.ex, awl: w.awl }); });
  /* 문제 */
  const qs = [], items = [], trQs = [];
  P.groups.forEach(g => {
    let block = g.title + '\n' + g.inst.join('\n');
    if (g.sum) block += '\n\n' + g.sum;
    g.items.forEach(q => {
      const type = q.type, no = q.no, pt = paraText[q.para];
      if (!QT[type]) fail(f, no + '번 유형: ' + type);
      if (!pt) fail(f, no + '번 문단 없음');
      const ch = q.c.map(c => { const x = c.split(' |').map(y => sp(y.replace(/^ /, ''))); while (x.length < 5) x.push(''); if (!x[1]) fail(f, no + '번 덩어리 칸 수: ' + c); const P2 = (x[2] || '').split(' ; ').filter(Boolean).map(y => { const mm = y.match(/^([A-Z]):(.*)$/); if (!mm) { fail(f, no + '번 본문 짝 형식: ' + y); return null; } const t2 = paraText[mm[1]]; if (!t2 || t2.indexOf(mm[2]) < 0) fail(f, no + '번 본문 짝이 문단 ' + mm[1] + '에 없어요: ' + mm[2]); return [mm[1], mm[2]]; }).filter(Boolean); return { r: x[0], t: x[1], p: P2, k: x[3], w: x[4] }; });
      const qq = joinQ(ch.map(c => c.t));
      if (sp(qq) !== sp(q.q)) fail(f, no + '번 덩어리를 이으면 문제 문장과 달라요:\n   ' + qq + '\n   ' + q.q);
      if (q.ev && pt && pt.indexOf(q.ev) < 0) fail(f, no + '번 근거 문장이 문단에 없어요');
      if ((type === 'SENT' || type === 'SUM') && pt && pt.toLowerCase().indexOf(String(q.a).toLowerCase()) < 0) fail(f, no + '번 답이 본문에 그대로 없어요: ' + q.a);
      if (type !== 'SUM') block += '\n' + no + ' ' + q.q;
      items.push({ no: String(no), q: q.q, para: q.para, ev: q.ev || '', qtype: QT[type], limit: g.limit || '', a: q.a, why: q.why || '',
        pairs: ch.filter(c => /[A-Za-z_]/.test(c.t)).map(c => ({ role: QROLE[c.r] || '', q: c.t.replace(/^[,;:]\s*/, ''), p: c.p.map(x => x[1]).join(' … '), type: c.k, k: c.w })) });
      const tq = { id: +no, type: type === 'TFNG' || type === 'YNNG' ? type : 'OTHER', answer: q.a, ev: q.para, why: q.why || '',
        chunks: [] };
      if (tq.type === 'OTHER') tq.text = q.q;
      ch.forEach((c, i) => { if (i) { if (!/^[.,;:?!)]/.test(c.t)) tq.chunks.push({ t: ' ' }); } if (!/[A-Za-z_]/.test(c.t)) { tq.chunks.push({ t: c.t }); return; } const o = { t: c.t, p: c.p, k: c.k, w: c.w }; if (['S', 'V', 'O', 'C', 'M', 'J', 'VO', 'VC'].includes(c.r)) o.r = c.r; tq.chunks.push(o); });
      trQs.push(tq);
    });
    qs.push(block);
  });
  const id = P.id;
  out.rp = { id, bi: 1, title: P.title, date: P.date || '2026-12-29T00:00:00.000Z', paras: P.paras.map(p => paraText[p.id]), qs, pa, gr, pp: { items, v2: 1 }, wds: { v: 1, w: words }, kr: { t: krt, g: [] } };
  out.tr = { id, builtin: true, title: P.title, note: P.note || '', thesis: P.thesis || '', paragraphs: trParas, relations: P.rel, vocab: words.map(w => [w.w, w.k, w.syn]), questions: trQs };
  return out;
}
const files = fs.readdirSync(SRC).filter(x => /\.txt$/.test(x)).sort();
const RP = [], TR = [];
files.forEach(x => { const o = build(path.join(SRC, x)); RP.push(o.rp); TR.push(o.tr); });
if (errs.length) { console.error(errs.join('\n')); console.error('\n틀린 곳 ' + errs.length + '개'); process.exit(1); }
const hdr = '/* 기본 지문 (Claude가 직접 쓴 연습용 지문과 분석). builtin/src를 고친 뒤 node builtin/build.js로 다시 만들어요. */\n';
const esc = o => JSON.stringify(o).replace(/</g, '\\u003c');
fs.writeFileSync(path.join(__dirname, 'rp-builtin.js'), hdr + 'window.JWM_RP_BUILTIN=' + esc(RP) + ';\n');
fs.writeFileSync(path.join(__dirname, 'tr-builtin.js'), hdr + 'window.JWM_TR_BUILTIN=' + esc(TR) + ';\n');
console.log('지문 ' + RP.length + '개, 문장 ' + RP.reduce((n, d) => n + Object.keys(d.kr.t).length, 0) + '개, 문제 ' + RP.reduce((n, d) => n + d.pp.items.length, 0) + '개, 단어 ' + RP.reduce((n, d) => n + d.wds.w.length, 0) + '개');
