/* Reading+ v2 — 문단 단위 · 사진 여러 장 · 요약/구문/단어/패러프레이징/낭독 */
(function(){
'use strict';
var $=function(id){return document.getElementById(id)};
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function lsg(k,d){try{var v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}}
function lss(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}}
function zz(ms){return new Promise(function(r){setTimeout(r,ms)})}
function gkey(){try{return localStorage.getItem('jw.gemini.key')||''}catch(e){return ''}}
var LET='ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/* ---------- 저장 ---------- */
var DB=lsg('jw.rp2',null);
if(!DB||!Array.isArray(DB.docs)){DB={docs:[],cur:null};
 var old=lsg('jw.scan.lib',null);
 if(old&&Array.isArray(old.docs))old.docs.slice(0,30).forEach(function(o){var P=splitParas(o.text||'');if(P.length)DB.docs.push({id:'r'+(o.id||Date.now()),title:o.title||autoTitle(P[0]),date:o.date||new Date().toISOString(),paras:P,qs:[],pa:{},pp:null,best:{}})});
 DB.cur=DB.docs[0]?DB.docs[0].id:null;save()}
function save(){if(!lss('jw.rp2',DB)){/* 용량 초과: 오래된 분석부터 비움 */for(var i=DB.docs.length-1;i>0;i--){DB.docs[i].pa={};DB.docs[i].pp=null;if(lss('jw.rp2',DB))return}toast('저장 공간이 부족해요. 본문 목록에서 안 쓰는 본문을 지워 주세요.')}}
function doc(){for(var i=0;i<DB.docs.length;i++)if(DB.docs[i].id===DB.cur)return DB.docs[i];return null}
function autoTitle(t){var w=String(t||'').replace(/\s+/g,' ').trim().split(' ').slice(0,6).join(' ');return w?(w.length>42?w.slice(0,42)+'…':w):'새 본문'}
function splitParas(t){return String(t||'').replace(/\r/g,'').split(/\n\s*\n/).map(function(p){return p.replace(/-\n(?=[a-z])/g,'').replace(/\s+/g,' ').trim()}).filter(function(p){return /[A-Za-z]{3}/.test(p)})}
function splitSent(p){var m=String(p).replace(/\s+/g,' ').match(/[^.!?]+(?:[.!?]+["'”’)\]]*|$)/g)||[];var out=[];m.forEach(function(s){s=s.trim();if(!s)return;if(out.length&&(/^[a-z]/.test(s)||/\b(?:Mr|Mrs|Ms|Dr|St|vs|etc|e\.g|i\.e|U\.S|No)\.$/i.test(out[out.length-1])||s.length<3))out[out.length-1]+=' '+s;else out.push(s)});return out}
function fmtDate(iso){try{var d=new Date(iso);return d.getFullYear()+'.'+String(d.getMonth()+1).padStart(2,'0')+'.'+String(d.getDate()).padStart(2,'0')+' '+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')}catch(e){return ''}}

/* ---------- Gemini ---------- */
var MODELS=['gemini-flash-latest','gemini-2.5-flash','gemini-flash-lite-latest','gemini-2.0-flash'],gLast=0,gChain=Promise.resolve();
function parseJSON(t){t=String(t||'').replace(/```(?:json)?/gi,'').trim();var a=Math.min.apply(null,[t.indexOf('{'),t.indexOf('[')].filter(function(x){return x>=0}).concat([1e9]));if(a===1e9)throw new Error('AI 응답을 읽지 못했어요');var b=Math.max(t.lastIndexOf('}'),t.lastIndexOf(']'));var j=t.slice(a,b+1);try{return JSON.parse(j)}catch(e){return JSON.parse(j.replace(/,\s*([}\]])/g,'$1').replace(/[\u0000-\u001f]+/g,' '))}}
var GQ=[],GRUN=0,GMAX=3;function gpump(){while(GRUN<GMAX&&GQ.length){var j=GQ.shift();GRUN++;(function(j){gemRun(j.parts,j.opt).then(j.res,j.rej).then(function(){GRUN--;gpump()})})(j)}}
function gem(parts,opt){return new Promise(function(res,rej){GQ.push({parts:parts,opt:opt||{},res:res,rej:rej});gpump()})}
async function gemRun(parts,opt){try{return await gemRun0(parts,opt)}catch(e){var m=String(e&&e.message);if(ckey()&&m!=='AUDIO'&&!/^API 키가 맞지/.test(m)||ckey()&&m==='NOKEY'){try{return await claudeRun(parts,opt)}catch(e2){if(String(e2.message)!=='AUDIO')throw new Error(m==='NOKEY'?e2.message:m+' / Claude: '+e2.message)}}throw e}}
async function gemRun0(parts,opt){var key=gkey();if(!key)throw new Error('NOKEY');
 var good=lsg('jw.rp2.model',null),order=opt.models?opt.models.slice():good?[good].concat(MODELS.filter(function(m){return m!==good})):MODELS.slice(),last='';
 var mkBody=function(m){var gc=Object.assign({temperature:opt.temp==null?0.2:opt.temp,maxOutputTokens:opt.max||8192},opt.json===false?{}:{responseMimeType:'application/json'});if(opt.think!=null&&/^gemini-2\.5-flash/.test(m))gc.thinkingConfig={thinkingBudget:opt.think};return JSON.stringify({contents:[{role:'user',parts:parts}],generationConfig:gc})};
 for(var i=0;i<order.length;i++){var m=order[i];
  for(var t=0;t<4;t++){var wait=gLast+(opt.gap==null?700:opt.gap)-Date.now();if(wait>0)await zz(wait);gLast=Date.now();var body=mkBody(m);
   var r,txt='';
   try{var ctl=window.AbortController?new AbortController():null;var to=setTimeout(function(){try{ctl&&ctl.abort()}catch(e){}},opt.timeout||110000);
    r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+m+':generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},body:body,signal:ctl?ctl.signal:undefined});clearTimeout(to);txt=await r.text()}
   catch(e){last='인터넷 연결이 불안정해요';await zz(2000);continue}
   if(r.status===429&&opt.fast429&&i<order.length-1){last='사용량';break}
   if(r.status===429){last='무료 사용량이 잠깐 찼어요';if(t===0){if(opt.onWait)opt.onWait(t);await zz(6000);continue}break}
   if(r.status===503||r.status===500){last='AI 서버가 바빠요';await zz(4000*(t+1));continue}
   if(r.status===400&&/api[_ ]?key/i.test(txt)||r.status===403){throw new Error('API 키가 맞지 않아요. 홈 화면 설정이나 위 "키 넣기"에서 다시 넣어 주세요.')}
   if(r.status===404||r.status===400){last='모델 '+m+' 사용 불가';break}
   if(!r.ok){last='오류 '+r.status;await zz(2000);continue}
   try{var j=JSON.parse(txt);var c=(j.candidates||[])[0];var out=((c&&c.content&&c.content.parts)||[]).map(function(x){return x.text||''}).join('');
    if(!out){last=(c&&c.finishReason)?'AI가 답을 비웠어요 ('+c.finishReason+')':'빈 응답';continue}
    if(!opt.models)lss('jw.rp2.model',m);return opt.json===false?out:parseJSON(out)}catch(e){last=e.message||'응답 형식 오류';continue}}}
 throw new Error(last||'AI에 연결하지 못했어요')}
/* ================= Claude 대신 쓰기 (Gemini가 안 될 때) ================= */
function ckey(){try{return localStorage.getItem('jw.claude.key')||''}catch(e){return ''}}
function hasAI(){return !!(gkey()||ckey())}
var CMOD=['claude-sonnet-5-5','claude-haiku-5-5'];
async function claudeRun(parts,opt){var key=ckey();if(!key)throw new Error('NOCLAUDE');var content=[];
 parts.forEach(function(p){if(p.text)content.push({type:'text',text:p.text});var id=p.inline_data||p.inlineData;if(id){var mt=id.mime_type||id.mimeType||'';if(!/^image\//.test(mt))throw new Error('AUDIO');content.push({type:'image',source:{type:'base64',media_type:mt,data:id.data}})}});
 var last='';for(var i=0;i<CMOD.length;i++){var r,txt='';
  try{r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'content-type':'application/json','x-api-key':key,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},body:JSON.stringify({model:CMOD[i],max_tokens:Math.min(opt.max||8192,16000),temperature:opt.temp==null?0.2:opt.temp,system:opt.json===false?'Answer exactly as asked.':'Return only one valid JSON object, no markdown, no extra words.',messages:[{role:'user',content:content}]})});txt=await r.text()}catch(e){last='Claude 연결 실패';continue}
  if(r.status===401||r.status===403)throw new Error('Claude 키가 맞지 않아요');
  if(r.status===404||r.status===400){last='Claude 모델 '+CMOD[i]+' 사용 불가';continue}
  if(r.status===429||r.status===529||r.status>=500){last='Claude가 바빠요';await zz(3000);continue}
  if(!r.ok){last='Claude 오류 '+r.status;continue}
  var j=JSON.parse(txt),out=(j.content||[]).map(function(c){return c.text||''}).join('');if(!out){last='Claude 빈 응답';continue}
  return opt.json===false?out:parseJSON(out)}
 throw new Error(last||'Claude 실패')}
function errText(e){var m=String(e&&e.message||e||'');return m==='NOKEY'||m==='NOCLAUDE'?'API 키를 먼저 넣어 주세요 (위 "키 넣기").':m}

/* ---------- 사진 ---------- */
function shrink(file){return new Promise(function(res){var u=URL.createObjectURL(file),im=new Image();im.onload=function(){var k=Math.min(1,1900/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');c.width=Math.round(im.naturalWidth*k);c.height=Math.round(im.naturalHeight*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);var o=c.toDataURL('image/jpeg',.86);c.width=c.height=0;im.src='';res(o)};im.onerror=function(){URL.revokeObjectURL(u);res(null)};im.src=u})}
var OCRP='This is a photo of one page of an English reading test or textbook (it may contain the reading passage, the questions, or both).\n'
+'Transcribe the printed English text EXACTLY. Ignore handwriting, pencil marks, underlines, page numbers, headers/footers.\n'
+'Return JSON only: {"title":"passage title or empty","passage":["paragraph 1","paragraph 2",...],"questions":["question block 1",...],"cont":true|false}\n'
+'Rules: keep the paragraph breaks exactly as printed (one array item per printed paragraph; a paragraph label letter like A, B at the start is removed). Join words broken by end-of-line hyphens. "cont" is true if the first paragraph continues a sentence from the previous page. Put ALL question text on the page (headers like "Questions 1-8", instructions, every numbered item, options, summary/table completion) into "questions" as ONE block per question set, keeping line breaks and question numbers (e.g. one item for the whole "Questions 1-8" set, another for "Questions 9-13"). If the page has no passage, passage is []. If no questions, questions is [].';

/* ---------- 말하기 (TTS) ---------- */
var VO=null;function pickVoice(){var vs=[];try{vs=speechSynthesis.getVoices().filter(function(v){return /^en/i.test(v.lang)})}catch(e){}if(!vs.length)return null;var sc=function(v){var k=v.name+' '+(v.voiceURI||'');return (/premium|프리미엄/i.test(k)?40:0)+(/enhanced|고품질|neural|natural/i.test(k)?25:0)+(/google/i.test(k)?15:0)+(/en[-_]US/i.test(v.lang)?5:0)+(/samantha|ava|zoe|allison|daniel/i.test(k)?3:0)-(/eloquence|novelty|albert|bahh|bells|boing|bubbles|cellos|zarvox|whisper|wobble|trinoids|jester|organ|superstar|fred|junior|ralph|kathy/i.test(k)?100:0)};vs.sort(function(a,b){return sc(b)-sc(a)});return vs[0]}
try{speechSynthesis.onvoiceschanged=function(){VO=pickVoice()}}catch(e){}
var RATE=lsg('jw.rp2.rate',1);var sayTok=0;
function stopSay(){sayTok++;try{speechSynthesis.cancel()}catch(e){}}
function say(t){var my=++sayTok;return new Promise(function(res){try{speechSynthesis.cancel()}catch(e){}if(!t){res();return}var u=new SpeechSynthesisUtterance(t);u.lang='en-US';VO=VO||pickVoice();if(VO)u.voice=VO;u.rate=Math.max(.5,Math.min(2,.95*RATE));var done=false,fin=function(){if(done)return;done=true;res()};u.onend=fin;u.onerror=fin;setTimeout(fin,Math.min(30000,2500+t.split(/\s+/).length*600/RATE));try{speechSynthesis.speak(u)}catch(e){fin()}})}

/* ---------- 화면 ---------- */
var ov=document.createElement('div');ov.id='rp';ov.hidden=true;
ov.innerHTML='<header class="rp-h"><div class="rp-t"><b id="rpTitle">Reading+</b><small id="rpDate"></small><button type="button" id="rpVoice" class="rp-vchip" data-a="vretry" hidden></button></div><button type="button" class="rp-tm2" id="rpTimer" data-a="tm">20:00</button><button type="button" class="rp-ic" data-a="camsheet" aria-label="사진">'+icon('cam')+'</button><button type="button" class="rp-ic" id="rpLib" aria-label="본문 목록">'+icon('lib')+'</button><button type="button" class="rp-ic" id="rpX" aria-label="닫기">'+icon('x')+'</button></header>'
+'<nav class="rp-tabs" id="rpTabs">'+[['txt','본문'],['sum','요약'],['ana','구문'],['wd','단어'],['pp','패러프레이징'],['vc','낭독']].map(function(t){return '<button type="button" data-t="'+t[0]+'">'+t[1]+'</button>'}).join('')+'</nav>'
+'<div class="rp-key" id="rpKey" hidden><p>사진 읽기·요약·구문·단어·패러프레이징은 구글 Gemini <b>무료</b> API 키가 있어야 해요.<br><a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a> → Create API key → 복사</p><div class="rp-kbs"><button type="button" class="rp-b pri" id="rpKeyBtn">Gemini 키</button><button type="button" class="rp-b" data-a="ckey">Claude 키</button></div></div>'
+'<main class="rp-body" id="rpBody"></main>'
+'<input type="file" id="rpFile" accept="image/*" multiple hidden>'
+'<div class="rp-sheet" id="rpSheet" hidden><div class="rp-sh"><div class="rp-grab"></div><div id="rpSheetIn"></div></div></div>'
+'<div class="rp-toast" id="rpToast"></div>';
document.body.appendChild(ov);
function icon(n){var P={lib:'<path d="M5 4h4v16H5zM10 4h4v16h-4zM15.5 4.5l3.8 1 -3.6 14.5 -3.8-1z"/>',x:'<path d="M6 6l12 12M18 6L6 18"/>',play:'<path d="M8 5v14l11-7z" fill="currentColor"/>',stop:'<rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor"/>',cam:'<path d="M4 8h3l2-2h6l2 2h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',plus:'<path d="M12 5v14M5 12h14"/>',spk:'<path d="M4 10v4h4l5 4V6L8 10z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/>',retry:'<path d="M4 12a8 8 0 1 0 3-6.2"/><path d="M4 4v4h4"/>'};return '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+(P[n]||'')+'</svg>'}
var TAB=lsg('jw.rp2.tab','txt');if(TAB==='fl'||TAB==='vc'){TAB='txt';try{var _o=lsg('jw.rp2.ov',{});_o.rd=true;lss('jw.rp2.ov',_o)}catch(e){}}
function toast(t){var d=$('rpToast');d.textContent=t;d.classList.add('on');clearTimeout(d._t);d._t=setTimeout(function(){d.classList.remove('on')},2400)}
function hdrVoice(){var e=$('rpVoice');if(!e)return;var nat=natOn()&&Date.now()>=TTSOFF&&VS.ok!==false;e.className='rp-vchip '+(tVoice()==='dev'?'dev':nat?'nat':'dev');e.hidden=!!nat||tVoice()==='dev'||!gkey();e.textContent=tVoice()==='dev'?'기기 목소리':!gkey()?'기기 목소리 · 키 없음':nat?'원어민 목소리':'기기 목소리 · '+(VS.why||'준비 실패')+' · 다시 시도'}
function placeTop(){var t=document.getElementById('jwTop'),top=0;try{if(t){var r=t.getBoundingClientRect(),cs=getComputedStyle(t);if(cs.display!=='none'&&cs.visibility!=='hidden'&&r.height>0&&r.top<60)top=Math.round(r.bottom)}}catch(e){}ov.style.top=top+'px';ov.classList.toggle('rp-under',top>0)}
window.addEventListener('resize',function(){if(!ov.hidden)placeTop()});
document.addEventListener('click',function(e){if(ov.hidden)return;if(e.target.closest&&e.target.closest('#jwHome')){close()}},true);
function open(){try{sessionStorage.setItem('jw.rp2.open','1')}catch(e){}ov.hidden=false;placeTop();setTimeout(placeTop,300);document.documentElement.classList.add('rp-open');render();try{prepVoice(doc())}catch(e){}}
function close(){try{sessionStorage.removeItem('jw.rp2.open')}catch(e){}try{flStop()}catch(e){}stopSay();vcStop();ov.hidden=true;document.documentElement.classList.remove('rp-open')}
$('rpX').onclick=close;
$('rpLib').onclick=function(){libSheet()};$('rpTitle').onclick=function(){libSheet()};
$('rpKeyBtn').onclick=function(){var k=prompt('Gemini API 키를 붙여 넣어 주세요 (AIza…로 시작)',gkey());if(k==null)return;k=k.trim();try{localStorage.setItem('jw.gemini.key',k)}catch(e){}render();if(k)toast('키를 넣었어요')};
$('rpTabs').onclick=function(e){var b=e.target.closest('button');if(!b)return;if(TAB==='vc'&&b.dataset.t!=='vc'){vcStop();flStop()}if(TAB==='fl')flStop();stopSay();TAB=b.dataset.t;lss('jw.rp2.tab',TAB);render();$('rpBody').scrollTop=0};
$('rpFile').onchange=function(){var fs=Array.prototype.slice.call(this.files||[]);this.value='';if(fs.length)readPhotos(fs,ov._addTo||null);ov._addTo=null};
function pick(addTo){ov._addTo=addTo||null;$('rpFile').click()}

function render(){var d=doc();$('rpTitle').textContent=d?d.title:'Reading+';$('rpDate').textContent=d?fmtDate(d.date)+' · 문단 '+d.paras.length+'개'+(d.qs&&d.qs.length?' · 문제 '+d.qs.length+'묶음':''):'';
 $('rpKey').hidden=hasAI();try{tmPaint()}catch(e){}try{hdrVoice()}catch(e){}ov.classList.toggle('rp-dark',TAB==='fl');var dk=$('flDock');if(dk)dk.hidden=!(TAB==='txt'&&d&&ovGet().rd);
 [].forEach.call($('rpTabs').children,function(b){b.classList.toggle('on',b.dataset.t===TAB)});
 var B=$('rpBody');
 if(!d&&TAB!=='txt'){B.innerHTML=emptyHTML();return}
 try{({txt:rTxt,fl:rFl,sum:rSum,ana:rAna,wd:rWd,pp:rPP,vc:rVc}[TAB]||rTxt)(B,d);if(TAB!=='txt'&&d){var T0={sum:'요약',ana:'구문',wd:'단어장',pp:'패러프레이징'}[TAB]||'';B.insertAdjacentHTML('afterbegin','<div class="rp-backrow"><button type="button" class="rp-back" data-a="back">‹ 본문</button><b>'+T0+'</b></div>')}}catch(e){try{console.error(e)}catch(_){}B.innerHTML='<div class="rp-err">이 화면을 그리다 문제가 생겼어요. 다른 탭을 눌렀다가 다시 와 주세요.<br><small>'+esc(e&&e.message)+'</small></div>'}}
function emptyHTML(){return '<div class="rp-empty"><div class="rp-em-ic">'+icon('cam')+'</div><b>본문을 찍어 주세요</b><p>지문과 문제 사진을 한 번에 여러 장(최대 15장) 골라도 돼요.<br>문단은 사진에 있는 그대로 나눠져요.</p><button type="button" class="rp-b pri" data-a="pick">사진 찍기 · 고르기</button><button type="button" class="rp-b" data-a="paste">글로 붙여 넣기</button></div>'}

/* ----- 본문 ----- */
function rTxt(B,d){if(!d){B.innerHTML=emptyHTML();return}
 var h=''
 +'<div class="rp-prog" id="rpProg" hidden><i></i><span></span></div>';
 h+=ovBar(d);var O=ovGet(),PL=O.pp?ovPP(d):[];if(O.rd)h+=glHTML();if(FL.id!==d.id){FL.id=d.id;FL.p=0;FL.s=0}
 d.paras.forEach(function(p,i){var a=d.pa[i],WL=O.wd?ovWords(d,i):[];h+='<article class="rp-p" data-i="'+i+'"><div class="rp-ph"><span class="rp-lab">'+LET[i%26]+'</span>'+(O.sum&&okA(a)&&a.h?'<b class="rp-hd">'+esc(a.h)+'</b>':'')+'<button type="button" class="rp-mini" data-a="sayp" data-i="'+i+'">'+icon('spk')+'</button></div>'+(O.sum&&okA(a)?memoHTML(a,'ovm'):'')+'<div class="rp-pt ovt">'+splitSent(p).map(function(s,k){return ovSentHTML(d,i,k,s,O,WL,PL)}).join(' ')+'</div></article>'});
 if(d.qs&&d.qs.length){var G=groupQs(d.qs);if(G.length!==d.qs.length){d.qs=G;save()}h+='<div class="rp-sec">문제</div>'+G.map(function(q){var ls=q.split('\n');return '<div class="rp-q"><b class="rp-qh">'+esc(ls[0])+'</b>'+(ls.length>1?'<br>'+esc(ls.slice(1).join('\n')).replace(/\n/g,'<br>'):'')+'</div>'}).join('')}
 h+='<details class="rp-edit"><summary>본문 글자 고치기</summary><textarea id="rpEditT" rows="10">'+esc(d.paras.join('\n\n'))+'</textarea><p class="rp-note">문단 사이는 빈 줄로 나눠요.</p><button type="button" class="rp-b pri" data-a="saveedit">저장</button></details>';
 B.innerHTML=h;if(O.rd){FLcur=null;flMark(FL.p,FL.s,-1,true,true);flUI()}}
/* ----- 요약 ----- */
function okA(a){return !!(a&&!a.err&&a.v===2)}
function anaBar(d,label){var n=d.paras.length,ok=0;d.paras.forEach(function(p,i){if(okA(d.pa[i]))ok++});return '<div class="rp-bar"><button type="button" class="rp-b pri" data-a="anaall">'+(ok>=n?'모두 다시 분석':ok?'남은 문단 분석 ('+ok+'/'+n+')':label)+'</button></div><div class="rp-prog" id="rpProg" hidden><i></i><span></span></div>'}
function paStat(d,i){var a=d.pa[i];if(BUSY[i])return '<div class="rp-wait"><i class="rp-spin"></i>분석하는 중…</div>';if(a&&a.err)return '<div class="rp-err">'+esc(a.err)+'<button type="button" class="rp-mini" data-a="anaone" data-i="'+i+'">'+icon('retry')+'다시</button></div>';if(!okA(a))return '<button type="button" class="rp-b sm" data-a="anaone" data-i="'+i+'">'+(a?'새 방식으로 다시 분석':'이 문단 분석하기')+'</button>';return ''}
/* 요약 = 시험지 여백에 적는 키워드 메모 */
var SUMTIP='<details class="rp-tip"><summary>요약 요령 (시험장에서 문단 메모하는 법)</summary><ol>'
+'<li><b>첫 문장과 마지막 문장</b>을 먼저 읽어요. 주제는 대부분 여기에 있어요.</li>'
+'<li><b>However / But / Yet</b> 뒤가 진짜 핵심이에요. 앞부분은 버려요.</li>'
+'<li>문장으로 쓰지 말고 <b>단어 2~4개 + 기호</b>로 써요. 한 문단 10초 안에.</li>'
+'<li>기호를 정해 두면 빨라요: <code>→</code> 원인·결과 · <code>=</code> 정의 · <code>↑↓</code> 증가·감소 · <code>≠</code> 반대 · <code>+</code> 추가 · <code>ex)</code> 예시</li>'
+'<li><b>숫자·연도·사람 이름·고유명사</b>는 꼭 적어요. 문제에서 그대로 찾을 때 쓰여요.</li>'
+'<li>예시·부연 설명은 적지 않아요. "이 문단이 왜 있나?"에 답하는 말만 남겨요.</li>'
+'<li>예) <i>Leonardo&#39;s ideal city was centuries ahead of its time…</i> → <code>Leonardo city = ahead of time</code></li></ol></details>';
function sumLang(){return lsg('jw.rp2.sumlang','en')}
function noEmo(x){return String(x||'').replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}\u{20E3}]/gu,'').replace(/\s{2,}/g,' ').trim()}
function memoHTML(a,cls){var L=sumLang(),h='';if(L!=='ko'&&(a.kw||[]).length)h+='<div class="rp-memo '+(cls||'')+'">'+a.kw.map(function(x){return '<div class="rp-ml">'+esc(noEmo(x))+'</div>'}).join('')+'</div>';if(L!=='en'&&(a.kko||[]).length)h+='<div class="rp-memo ko '+(cls||'')+'">'+a.kko.map(function(x){return '<div class="rp-ml">'+esc(noEmo(x))+'</div>'}).join('')+'</div>';return h}
function langSeg(){return '<div class="rp-seg sm3">'+[['en','English 메모'],['ko','한국어 메모'],['both','둘 다']].map(function(f){return '<button type="button" data-a="slang" data-v="'+f[0]+'" class="'+(sumLang()===f[0]?'on':'')+'">'+f[1]+'</button>'}).join('')+'</div>'}
function rSum(B,d){var h=SUMTIP+langSeg()+anaBar(d,'문단별 요약 메모 만들기');d.my=d.my||{};
 d.paras.forEach(function(p,i){var a=d.pa[i],ok=okA(a);h+='<article class="rp-p sum2"><div class="rp-ph"><span class="rp-lab">'+LET[i%26]+'</span>'+(ok&&a.h?'<b class="rp-hd">'+esc(a.h)+'</b>':'')+'</div>';
  h+=ok?memoHTML(a):paStat(d,i);
  h+='<div class="rp-pt sm-src">'+esc(p)+'</div>';
  h+='<details class="sm-prac"'+(d.my[i]?' open':'')+'><summary>내 메모로 연습하기</summary><div class="sm-my"><textarea id="smy'+i+'" rows="2" placeholder="단어 2~4개 + 기호 (예: city = ahead of time)">'+esc(d.my[i]||'')+'</textarea><button type="button" class="rp-b sm pri" data-a="summy" data-i="'+i+'">저장</button></div></details>';
  h+='</article>'});
 B.innerHTML=h}
/* 구문 = 문장 형식 + 문법 포인트 */
var ROLE={S:'주어',V:'동사',O:'목적어',IO:'간접목적어',DO:'직접목적어',C:'보어',OC:'목적격보어',M:'수식어',CONJ:'접속사'};
var CIRC='①②③④⑤⑥⑦⑧⑨⑩';
function gpMark(en,gp){var s=esc(en);(gp||[]).forEach(function(g,k){if(!g||!g.t)return;var e=esc(g.t).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');try{s=s.replace(new RegExp('('+e+')'),'<mark class="gp">$1<sup>'+(k+1)+'</sup></mark>')}catch(_){}});return s}
/* ----- 단어 ----- */
var MK=lsg('jw.rp2.marks',{});var WF=lsg('jw.rp2.wf','all');

/* ----- 패러프레이징 ----- */
function rPP(B,d){var I=ppItems(d);if(I.length&&!d.pp.v2&&!BUSY.pp&&hasAI()&&!d._pptry){d._pptry=1;toast('패러프레이징을 새 방식(문장 전체 덩어리)으로 다시 찾아요');ppRun(d);return rPPAll(B,d)}
 if(!d.qs||!d.qs.length||BUSY.pp||!I.length){return rPPAll(B,d)}
 var top='<div class="rp-seg big">'+[['study','공부 모드'],['all','한눈에 보기']].map(function(f){return '<button type="button" data-a="ppm" data-v="'+f[0]+'" class="'+(PPM===f[0]?'on':'')+'">'+f[1]+'</button>'}).join('')+'</div>';
 if(PPM==='all'){rPPAll(B,d);B.insertAdjacentHTML('afterbegin',top);return}
 B.innerHTML=top+'<div class="rp-intro">문제 문장의 <b>모든 덩어리(주어·동사·목적어…)</b>가 본문의 어떤 말에서 바뀌었는지 하나씩 직접 찾아보세요. 본문 단어를 눌러 고른 뒤 <b>확인</b>을 누르면 돼요.</div>';rPPStudy(B,d)}
function rPPAll(B,d){var h='<div class="rp-intro">답을 찾는 게 목적이 아니에요. 문제 문장의 <b>주어·동사·목적어·수식어까지 모든 단어</b>가 본문의 어떤 말에서 어떻게 바뀌었는지 같은 번호와 색으로 짝지어 보여 줘요.</div>';
 if(!d.qs||!d.qs.length){h+='<div class="rp-empty sm"><p>문제가 아직 없어요. 문제 페이지를 <b>사진 더하기</b>로 찍거나, 아래에 붙여 넣어 주세요.</p><button type="button" class="rp-b pri" data-a="add">'+icon('cam')+'<span>문제 사진 더하기</span></button><textarea id="rpQs" rows="6" placeholder="예) 1. Leonardo designed the city to prevent disease.  TRUE / FALSE / NOT GIVEN"></textarea><button type="button" class="rp-b" data-a="saveqs">문제 저장</button></div>';B.innerHTML=h;return}
 h+='<div class="rp-bar"><button type="button" class="rp-b pri" data-a="ppgo">'+(d.pp&&d.pp.items?'다시 찾기':'패러프레이징 찾기')+'</button><button type="button" class="rp-b" data-a="editqs">문제 고치기</button></div>';
 if(BUSY.pp)h+='<div class="rp-wait"><i class="rp-spin"></i>문제와 본문을 한 단어씩 맞춰 보는 중… (20~60초)</div>';
 else if(d.pp&&d.pp.err)h+='<div class="rp-err">'+esc(d.pp.err)+'</div>';
 if(d.pp&&d.pp.items)d.pp.items.forEach(function(it){var P=(it.pairs||[]).map(function(x){return Array.isArray(x)?{q:x[0],p:x[1]}:x}).filter(function(x){return x&&(x.q||x.p)});
  h+='<article class="rp-pp"><div class="rp-pph"><span class="rp-ppn">'+esc(it.no||'')+'</span>'+(it.a?'<span class="rp-ans">정답 '+esc(it.a)+'</span>':'')+'</div>'
  +qtypeHTML(it)+'<div class="rp-ppr"><span class="rp-tag q">문제</span><div>'+pmark(it.q,P,'q')+'</div></div>'
  +'<div class="rp-ppr"><span class="rp-tag p">본문'+(it.para?' '+esc(it.para):'')+'</span><div class="rp-ser">'+pmark(it.ev,P,'p')+'</div></div>'
  +(P.length?'<div class="rp-pairs">'+P.map(function(x,k){return '<div class="rp-pr"><span class="rp-no c'+(k%5)+'">'+(k+1)+'</span><div class="rp-prm"><span class="rp-pq c'+(k%5)+'">'+esc(x.q||'—')+'</span><i>⇄</i><span class="rp-pp2 c'+(k%5)+'">'+esc(x.p||'—')+'</span></div><div class="rp-prs">'+(x.role?'<span class="rp-ro">'+esc(x.role)+'</span>':'')+(x.type?'<span class="rp-ty">'+esc(x.type)+'</span>':'')+esc(x.k||'')+'</div></div>'}).join('')+'</div>':'')
  +(it.why?'<p class="rp-why">'+esc(it.why)+'</p>':'')+'</article>'});
 B.innerHTML=h}
function pmark(t,P,side){var s=esc(t||'');P.forEach(function(x,k){var w=x[side];if(!w)return;var e=esc(w).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');try{s=s.replace(new RegExp('(^|[^\\w>])('+e+')(?![\\w<])','i'),'$1<mark class="c'+(k%5)+'">$2<sup>'+(k+1)+'</sup></mark>')}catch(_){}});return s}
/* ---------- 동작 ---------- */
var BUSY={};
ov.addEventListener('click',function(e){var b=e.target.closest('[data-a]');var s=e.target.closest('.rp-s');
 if(s&&!b){var i=+s.dataset.i,k=+s.dataset.k;if(FL.on&&!FL.one&&!FL.rep){flJump(i,k);return}flOnce(i,k);return}
 if(!b)return;var a=b.dataset.a,d=doc();
 if(a==='pick')return pick(null);
 if(a==='add')return pick(d?d.id:null);
 if(a==='paste'){var t=prompt('영어 본문을 붙여 넣어 주세요 (문단 사이는 빈 줄)');if(t&&/[A-Za-z]{3}/.test(t)){var nd=newDoc(splitParas(t),[],'');render()}return}
 if(a==='readall'){var O2=ovGet();if(!O2.rd){O2.rd=true;lss('jw.rp2.ov',O2)}lss('jw.rp2.flmode','c');FL.p=0;FL.s=0;render();flRun();return}
 if(a==='camsheet'){$('rpSheetIn').innerHTML='<div class="rp-shh"><b>본문 넣기</b></div><button type="button" class="rp-li rp-vo" data-a="libnew"><span class="rp-lim"><b>새 본문 사진</b><small>지문과 문제를 한 번에 15장까지</small></span></button>'+(d?'<button type="button" class="rp-li rp-vo" data-a="addph"><span class="rp-lim"><b>이 본문에 사진 더하기</b><small>뒷장이나 문제 페이지</small></span></button>':'')+'<button type="button" class="rp-li rp-vo" data-a="libpaste"><span class="rp-lim"><b>글로 붙여 넣기</b><small>문단 사이는 빈 줄</small></span></button>';$('rpSheet').hidden=false;return}
 if(a==='addph'){closeSheet();pick(d?d.id:null);return}
 if(a==='gotab'){if(FL.on)flStop();TAB=b.dataset.t;lss('jw.rp2.tab',TAB);render();$('rpBody').scrollTop=0;return}
 if(a==='back'){vcStop();TAB='txt';lss('jw.rp2.tab',TAB);render();return}
 if(a==='sayp'){stopSay();return readFrom(+b.dataset.i,0,true)}
 if(a==='say'){stopSay();say(b.dataset.t);return}
 if(a==='saveedit'){var v=$('rpEditT').value;var P=splitParas(v);if(!P.length)return toast('본문이 비었어요');d.paras=P;d.pa={};d.pp=null;d.kr=null;delete KRT[d.id];save();prepVoice(d);render();toast('저장했어요');return}
 if(a==='anaall')return anaAll(d);
 if(a==='anaone')return anaOne(d,+b.dataset.i,true);
 if(a==='wf'){WF=b.dataset.f;lss('jw.rp2.wf',WF);render();return}
 if(a==='mk'){var w=b.dataset.w.toLowerCase();MK[w]=MK[w]===b.dataset.m?'':b.dataset.m;lss('jw.rp2.marks',MK);
  var art=b.closest('.rp-w');if(art){art.classList.remove('m-u','m-k','pop');void art.offsetWidth;art.classList.add('pop');if(MK[w])art.classList.add('m-'+MK[w]);try{var arts=ov.querySelectorAll('.rp-w'),cu=0,ck=0,cn=0;[].forEach.call(arts,function(x){if(x.classList.contains('m-u'))cu++;else if(x.classList.contains('m-k'))ck++;else cn++});var st=ov.querySelector('.wd-stat');if(st&&WF==='all'){st.children[1].firstChild.textContent=cu;st.children[2].firstChild.textContent=ck;st.children[3].firstChild.textContent=cn}}catch(_){}[].forEach.call(art.querySelectorAll('.rp-mk button'),function(x){x.classList.toggle('on',x.dataset.m===MK[w])})}
  var segs=[];if(false){var arts=ov.querySelectorAll('.rp-w'),cu=0,ck=0;if(WF==='all'){[].forEach.call(arts,function(x){if(x.classList.contains('m-u'))cu++;if(x.classList.contains('m-k'))ck++})}else{return}
   [].forEach.call(segs,function(x){if(x.dataset.f==='u')x.textContent='외울 단어 '+cu;if(x.dataset.f==='k')x.textContent='아는 단어 '+ck})}
  return}
 if(a==='saveqs'){var q=($('rpQs').value||'').trim();if(!q)return toast('문제를 붙여 넣어 주세요');d.qs=groupQs([q]);d.pp=null;save();render();return}
 if(a==='editqs'){var q2=prompt('문제를 고쳐 주세요',(d.qs||[]).join('\n\n'));if(q2==null)return;d.qs=groupQs([q2]);d.pp=null;save();render();return}
 if(a==='ppgo')return ppRun(d);
 if(a&&a.indexOf('vc')===0)return vcAct(a,b);
 if(a&&a.indexOf('fl')===0)return flAct(a,b);
 if(a==='ppm'){PPM=b.dataset.v;lss('jw.rp2.ppm',PPM);render();return}
 if(['ppsmv','ppt','ppw','ppfull','pphint','ppskip','ppans','ppreset','ppchk'].indexOf(a)>=0)return ppStudyAct(a,b);
 if(a==='sjmode'){var nx={c:'r',r:'m',m:'c'}[flMode()];var was=FL.on;if(was)flStop();lss('jw.rp2.flmode',nx);flUI();toast({c:'듣기: 본문을 쭉 읽어 줘요',r:'따라 말하기: 한 문장 듣고 따라 말할 시간을 줘요',m:'내가 낭독: 내가 읽으면 다음 문장으로 넘어가고 점수가 붙어요'}[nx]);if(was)flRun();return}
 if(a==='t3'){if(FL.on)flStop();vcStop();V3.tab=b.dataset.t;V3.dict=false;v3save();render();$('rpBody').scrollTop=0;return}
 if(a==='lib3'){if(FL.on)flStop();vcStop();V3.scr='lib';v3save();render();return}
 if(a==='open3'){DB.cur=b.dataset.id;save();V3.scr='doc';v3save();render();prepVoice(doc());$('rpBody').scrollTop=0;return}
 if(a==='rm3'){V3.rm=b.dataset.v;v3save();render();return}
 if(a==='rdt'){var Ro=rdOv();Ro[b.dataset.k]=!Ro[b.dataset.k];lss('jw.rp3.ov',Ro);render();return}
 if(a==='go3'){V3.tab=b.dataset.t;v3save();render();$('rpBody').scrollTop=0;return}
 if(a==='dict3'){if(FL.on)flStop();V3.dict=true;DC.i=0;DC.inp='';DC.res=null;render();return}
 if(a==='dictx'){V3.dict=false;render();return}
 if(a&&a.indexOf('dc')===0)return dictAct(a);
 if(a==='wquiz')return wqOpen();
 if(a==='wqx'||a==='wqp')return wqAct(a,b);
 if(a==='tssub'||a==='tsreset'||a==='tsch')return testAct(a,b);
 if(a==='ovt')return ovAct(b);
 if(a==='tm'){if(!TM.on&&TM.left===lsg('jw.rp2.tmset',20)*60)toast('실전처럼 지문 하나를 20분 안에 풀어 보세요. 다시 누르면 멈춰요');tmToggle();return}
 if(a==='ckey'){var ck=prompt('Claude API 키를 붙여 넣어 주세요 (sk-ant-…로 시작). console.anthropic.com에서 만들 수 있어요. 지우려면 비워 두세요.',ckey());if(ck==null)return;try{localStorage.setItem('jw.claude.key',ck.trim())}catch(e){}toast(ck.trim()?'Claude 키를 넣었어요':'Claude 키를 지웠어요');if(!$('rpSheet').hidden)libSheet();render();return}
 if(a==='gkey'){$('rpKeyBtn').click();if(!$('rpSheet').hidden)libSheet();return}
 if(a==='summy'){var mi=+b.dataset.i;d.my=d.my||{};d.my[mi]=($('smy'+mi)||{}).value||'';save();toast('내 메모를 저장했어요');return}
 if(a==='slangc'){var nx={en:'ko',ko:'both',both:'en'}[sumLang()];lss('jw.rp2.sumlang',nx);render();return}
 if(a==='slang'){lss('jw.rp2.sumlang',b.dataset.v);render();return}
 if(a==='sumshow'){d._shw=d._shw||{};d._shw[+b.dataset.i]=!d._shw[+b.dataset.i];render();return}
 if(a==='vretry'){if(tVoice()==='dev'||!gkey()){toast('본문 탭의 목소리 설정은 낭독 탭에서 바꿀 수 있어요');return}TTSOFF=0;VS.ok=null;VS.why='';for(var kk in PREP)delete PREP[kk];vsSet.__=0;Object.keys(vsSet).forEach(function(q){if(q.charAt(0)==='_')delete vsSet[q]});hdrVoice();toast('원어민 목소리를 다시 만들어요');prepVoice(d);return}
 if(a&&a.indexOf('sh')===0)return shAct(a,b);
 if(a==='glset'||a==='glcal'||a==='calmv')return glAct(a,b);
 if(a==='vcm'){shStop();vcStop();VCM=b.dataset.v;lss('jw.rp2.vcm',VCM);render();return}
 if(a==='gramall')return gramAll(d);
 if(a==='gramone')return gramOne(d,+b.dataset.i);
 if(a==='grampro'){d._pro=d._pro||{};d._pro[+b.dataset.i]=1;toast('Pro 모델로 검토해요. 조금 더 걸려요');return gramOne(d,+b.dataset.i)}
 if(a==='wv'){WV=b.dataset.v;lss('jw.rp2.wv',WV);render();return}
 if(a==='wdrun')return wdRun(d);
 if(a==='wcard')return wcOpen();
 if(a==='wcx'){WC=null;wcPaint();render();return}
 if(a==='wcflip'){WC.flip=!WC.flip;wcPaint();return}
 if(a==='wcm'){var ww=String(WC.L[WC.i].w).toLowerCase();MK[ww]=b.dataset.m;lss('jw.rp2.marks',MK);if(b.dataset.m==='k')WC.known++;WC.i++;WC.flip=false;wcPaint();return}
 if(a==='libopen'){DB.cur=b.dataset.id;save();closeSheet();vcStop();render();prepVoice(doc());return}
 if(a==='libdel'){if(!confirm('이 지문을 지울까요?'))return;DB.docs=DB.docs.filter(function(x){return x.id!==b.dataset.id});if(DB.cur===b.dataset.id)DB.cur=DB.docs[0]?DB.docs[0].id:null;save();if(!$('rpSheet').hidden)libSheet();render();return}
 if(a==='libren'){var x=DB.docs.filter(function(y){return y.id===b.dataset.id})[0];var nt=prompt('제목',x.title);if(nt&&nt.trim()){x.title=nt.trim();save();if(!$('rpSheet').hidden)libSheet();render()}return}
 if(a==='libnew'){closeSheet();pick(null);return}
 if(a==='libpaste'){closeSheet();var t2=prompt('영어 본문을 붙여 넣어 주세요 (문단 사이는 빈 줄)');if(t2&&/[A-Za-z]{3}/.test(t2)){newDoc(splitParas(t2),[],'');render()}return}
});
function groupQs(arr){var t=(arr||[]).map(function(x){return String(x||'').replace(/\r/g,'').trim()}).filter(Boolean).join('\n');if(!t)return [];
 var L=t.split('\n'),out=[],cur=[],re=/^\s*(?:Questions?|문제)\s*\d+\s*(?:[-–—~]|to|and)\s*\d+/i;
 L.forEach(function(l){if(re.test(l)&&cur.join('').trim()){out.push(cur.join('\n').trim());cur=[]}cur.push(l)});if(cur.join('').trim())out.push(cur.join('\n').trim());return out}
function newDoc(paras,qs,title){try{V3.scr='doc';V3.tab='read';v3save()}catch(e){}var d={id:'r'+Date.now(),title:title||autoTitle(paras[0]||''),date:new Date().toISOString(),paras:paras,qs:qs||[],pa:{},pp:null,best:{}};DB.docs.unshift(d);DB.cur=d.id;save();return d}
function prog(f,t){var w=$('rpProg');if(!w)return;if(f==null){w.hidden=true;return}w.hidden=false;w.querySelector('i').style.width=Math.round(f*100)+'%';w.querySelector('span').textContent=t||''}

/* 사진 읽기 */
async function readPhotos(fs,addTo){fs=fs.slice(0,15);if(!hasAI()){toast('먼저 API 키를 넣어 주세요');$('rpKey').hidden=false;return}
 TAB='txt';lss('jw.rp2.tab',TAB);
 var target=addTo?DB.docs.filter(function(x){return x.id===addTo})[0]:null;
 if(!target)target=newDoc([],[],'');DB.cur=target.id;render();
 var bad=[],why='';
 for(var i=0;i<fs.length;i++){prog(i/fs.length,fs.length+'장 중 '+(i+1)+'번째 사진을 읽는 중… 화면을 켜 두세요');
  try{var du=await shrink(fs[i]);if(!du)throw new Error('사진을 열 수 없어요');
   var m=du.match(/^data:([^;]+);base64,(.*)$/);
   var j=await gem([{text:OCRP},{inline_data:{mime_type:m[1],data:m[2]}}],{timeout:120000,onWait:function(){prog(i/fs.length,'무료 사용량이 잠깐 찼어요. 조금 기다렸다 이어서 읽어요…')}});
   var P=(Array.isArray(j.passage)?j.passage:[]).map(function(x){return String(x||'').replace(/\s+/g,' ').trim()}).filter(function(x){return /[A-Za-z]{3}/.test(x)});
   var Q=(Array.isArray(j.questions)?j.questions:[]).map(function(x){return String(x||'').trim()}).filter(Boolean);
   if(P.length&&target.paras.length&&(j.cont||/^[a-z]/.test(P[0])||!/[.!?"”’)]$/.test(target.paras[target.paras.length-1]))){target.paras[target.paras.length-1]+=' '+P.shift()}
   target.paras=target.paras.concat(P);target.qs=groupQs((target.qs||[]).concat(Q));
   if(j.title&&(!target.title||target.title==='새 본문'||target._autoT!==false)&&String(j.title).trim()){target.title=String(j.title).trim();target._autoT=false}
   if(!target.title||target.title==='새 본문')target.title=autoTitle(target.paras[0]||'');
   target.pa={};target.pp=null;target.kr=null;delete KRT[target.id];save();render();prog((i+1)/fs.length,(i+1)+'장 읽었어요')}
  catch(e){bad.push(i+1);why=errText(e)}}
 prog(null);
 if(!target.paras.length&&!target.qs.length){DB.docs=DB.docs.filter(function(x){return x!==target});DB.cur=DB.docs[0]?DB.docs[0].id:null;save();render();toast('글자를 읽지 못했어요. '+why);return}
 render();toast(fs.length+'장 중 '+(fs.length-bad.length)+'장을 읽었어요'+(bad.length?' (못 읽은 사진: '+bad.join(', ')+'번 · '+why+')':'')+(target.qs&&target.qs.length&&target.paras.length?' · 문제를 찾아 패러프레이징을 준비해요':''));prepVoice(target);if(target.qs&&target.qs.length&&target.paras.length&&!(target.pp&&target.pp.items))ppRun(target);if(target.paras.length){setTimeout(function(){anaAll(target).catch(function(){});gramAll(target)},400)}}

/* 문단 분석 (요약·구문·단어 한 번에) */
var ANAP='You are an expert IELTS Reading teacher for Korean learners. Analyse this ONE paragraph and return JSON only:\n{"h":"short English heading (Matching Headings style, 3-7 words)","kw":["3-5 exam-style margin notes in English: keywords only, NO full sentences, use arrows and symbols (→ = ↑ ↓ ≠ +), like a student writes beside the passage during the test, e.g. \\"Leonardo = genius symbol\\", \\"ideal city → never built\\", \\"canals: transport + clean\\""],"kko":["the same notes as short Korean keyword memos, e.g. \\"다빈치 = 천재 상징\\""],"sents":[{"en":"the exact sentence","pat":"문장 형식과 뼈대 (예: 2형식 S+V+C / 주절 + 관계사절)","chunks":[{"t":"English chunk","r":"S|V|O|IO|DO|C|OC|M|CONJ","k":"직독직해"}],"gp":[{"t":"exact fragment from the sentence","name":"문법 이름 (예: 관계대명사 계속적 용법, to부정사 형용사적 용법, 수동태, 현재완료, 분사구문, 동명사 주어, 가주어-진주어, 도치, 비교급, 조동사+have p.p.)","n":"이 문장에서 어떤 역할인지 한국어로 한 줄"}],"ko":"자연스러운 한국어 해석"}],"words":[{"w":"word as in text","p":"품사","k":"한국어 뜻","syn":"1-2 IELTS paraphrase synonyms","ex":"short phrase from the paragraph","awl":true if it is in the Academic Word List}]}\nRules: sents cover every sentence in order, copied exactly. gp: 1-4 most important grammar points per sentence, every fragment copied exactly. chunks: 3-8 units. words: list EVERY word, phrasal verb or collocation in the paragraph at IELTS band 5.5 or above (CEFR B2, C1, C2: academic, topic-specific or less common). NEVER include basic CEFR A1-B1 words such as people, city, time, make, use, work, important, began, many, large. Do not skip any; no maximum. Paragraph:\n';
async function anaOne(d,i,single){if(BUSY[i])return;BUSY[i]=1;if(single)render();
 try{var j=await gem([{text:ANAP+d.paras[i]}],{max:16384,think:0});if(!j||!Array.isArray(j.sents))throw new Error('AI 응답이 불완전해요. 다시 눌러 주세요');j.v=2;d.pa[i]=j}
 catch(e){d.pa[i]={err:errText(e)}}
 delete BUSY[i];save();if(doc()===d&&!ov.hidden)render()}
var ANARUN=false;
async function anaAll(d){if(ANARUN)return;if(!hasAI()){toast('먼저 API 키를 넣어 주세요');return}ANARUN=true;
 var todo=[];var allOk=d.paras.every(function(p,i){return okA(d.pa[i])});d.paras.forEach(function(p,i){if(allOk||!okA(d.pa[i]))todo.push(i)});
 var dn=0;prog(0,'문단 '+todo.length+'개를 한꺼번에 분석 중…');await Promise.all(todo.map(function(i){return anaOne(d,i).then(function(){dn++;prog(dn/todo.length,dn+' / '+todo.length+' 문단 끝')})}))
 ANARUN=false;prog(null);var bad=d.paras.filter(function(p,i){return d.pa[i]&&d.pa[i].err}).length;toast(bad?bad+'개 문단은 실패했어요. 그 문단의 "다시"를 눌러 주세요':'분석을 마쳤어요')}

/* 패러프레이징 */
var PPP='You are an IELTS Reading expert teaching Korean learners HOW every word of a question is paraphrased from the passage. Below is the passage (paragraphs labelled) and the test questions.\nFor EACH numbered question (statement, gap sentence, heading, option), find the passage sentence it is based on. Then split the WHOLE question sentence into consecutive chunks that cover EVERY word in order (subject, verb, object, complement, modifiers, the gap) and match each chunk to the passage words it was rewritten from.\nReturn JSON only: {"items":[{"no":"question number","q":"the question sentence exactly","para":"paragraph letter","ev":"the exact passage sentence(s)","pairs":[{"role":"주어|동사|목적어|보어|수식어|빈칸","q":"question chunk exactly","p":"matching passage words exactly (empty if nothing)","type":"같은 말 | 동의어 | 숙어 | 품사 변환 | 능동↔수동 | 반의어+부정 | 상위어/하위어 | 풀어쓰기 | 구조 변환 | 본문에 없음","k":"한국어로 뜻과 어떻게 바뀌었는지"}],"qtype":"TFNG | YNNG | 제목 고르기 | 정보 찾기 | 문장 완성 | 요약 완성 | 표·도표 완성 | 객관식 | 짝짓기 | 단답형","limit":"word limit from the instructions, e.g. NO MORE THAN TWO WORDS, or empty","a":"the answer (for completion questions copy the exact words from the passage)","why":"한국어 2문장 이내 요약"}]}\nRules: the q chunks joined in order must reproduce the whole question sentence (4-10 chunks). Every "q" and "p" copied exactly so they can be highlighted. Keep question order.\n';
async function ppRun(d){if(BUSY.pp)return;if(!hasAI())return toast('먼저 API 키를 넣어 주세요');BUSY.pp=1;d.pp=null;render();
 var passage=d.paras.map(function(p,i){return LET[i%26]+'. '+p}).join('\n\n');
 try{var j=await gem([{text:PPP+'\nPASSAGE:\n'+passage+'\n\nQUESTIONS:\n'+d.qs.join('\n\n')}],{max:16384,timeout:150000});if(!j||!Array.isArray(j.items))throw new Error('AI 응답이 불완전해요. 다시 눌러 주세요');d.pp={items:j.items,v2:1}}
 catch(e){d.pp={err:errText(e)}}
 delete BUSY.pp;save();if(doc()===d&&!ov.hidden)render()}

/* 본문 듣기 (문장 하이라이트) */
var RD={on:false,tok:0};
async function readFrom(i,k,onlyPara){var d=doc();if(!d)return;var my=++RD.tok;RD.on=true;
 var L=[];for(var p=i;p<d.paras.length;p++){var S=splitSent(d.paras[p]);for(var s=(p===i?k:0);s<S.length;s++)L.push({p:p,s:s,t:S[s]});if(onlyPara)break}
 var x=0;
 while(x<L.length){if(my!==RD.tok||ov.hidden)return;var it=L[x],co=chunkOf(d,it.p,it.s),c=co?await readyClip(d,co.ch):null;if(my!==RD.tok)return;
  if(c){var a=co.ix,b=a;while(x+(b-a)+1<L.length&&b+1<co.ch.S.length&&co.ch.S[b+1].p===L[x+(b-a)+1].p&&co.ch.S[b+1].s===L[x+(b-a)+1].s)b++;
   var pm=++PL.tok,seen=-1;hl(it.p,it.s);
   var r=await rangePlay(c,a,b,pm,function(ct){for(var j=b;j>=a;j--){if(ct>=c.segs[j][0]){if(j!==seen){seen=j;hl(co.ch.S[j].p,co.ch.S[j].s)}break}}});
   if(my!==RD.tok)return;
   if(r==='blocked'){hl(-1,-1);RD.on=false;toast('아이폰이 소리를 막았어요. ▶ 전체 듣기를 한 번 더 눌러 주세요');return}
   if(r==='stall'){var at=Math.max(a,seen);x+=(at-a);hl(L[x].p,L[x].s);var pm2=++PL.tok;await devSay(L[x].t,pm2);if(my!==RD.tok)return;x++;continue}
   if(r===false)return;x+=(b-a)+1}
  else{hl(it.p,it.s);var pm3=++PL.tok;var ok=await devSay(it.t,pm3);if(my!==RD.tok||ok===false)return;x++}}
 hl(-1,-1);RD.on=false}
function hl(p,s){[].forEach.call(ov.querySelectorAll('.rp-s.cur'),function(x){x.classList.remove('cur')});var e=ov.querySelector('.rp-s[data-i="'+p+'"][data-k="'+s+'"]');if(e){e.classList.add('cur');var r=e.getBoundingClientRect();if(r.top<120||r.bottom>innerHeight-40)e.scrollIntoView({block:'center',behavior:'smooth'})}}
var _stop=stopSay;stopSay=function(){RD.tok++;_stop();hl(-1,-1)};

/* 목록 시트 */
function libSheet(){var h='<div class="rp-shh"><b>본문 목록</b><button type="button" class="rp-b sm pri" data-a="libnew">'+icon('cam')+'<span>새 사진</span></button><button type="button" class="rp-b sm" data-a="libpaste">붙여 넣기</button></div>';
 h+='<div class="rp-keys"><button type="button" class="rp-mini" data-a="glcal">스티커 달력</button><button type="button" class="rp-mini" data-a="gkey">Gemini 키 '+(gkey()?'✓':'넣기')+'</button><button type="button" class="rp-mini" data-a="ckey">Claude 키 '+(ckey()?'✓':'넣기')+'</button><small>Gemini가 안 될 때 Claude가 대신 분석해요</small></div>';if(!DB.docs.length)h+='<p class="rp-note">아직 저장한 본문이 없어요.</p>';
 DB.docs.forEach(function(x){h+='<div class="rp-li'+(x.id===DB.cur?' cur':'')+'"><button type="button" class="rp-lim" data-a="libopen" data-id="'+x.id+'"><b>'+esc(x.title)+'</b><small>'+fmtDate(x.date)+' · 문단 '+x.paras.length+'개</small></button><button type="button" class="rp-mini" data-a="libren" data-id="'+x.id+'">이름</button><button type="button" class="rp-mini del" data-a="libdel" data-id="'+x.id+'">삭제</button></div>'});
 $('rpSheetIn').innerHTML=h;$('rpSheet').hidden=false}
function closeSheet(){$('rpSheet').hidden=true}
$('rpSheet').addEventListener('click',function(e){if(e.target===$('rpSheet'))closeSheet()});

/* ================= 낭독 연습 ================= */
var VC={i:0,auto:false,phase:'idle',cyc:0,sel:[],pick:false,res:{}};
var MX={st:null,ac:null,an:null,buf:null,raf:0,turn:0,q:[],busy:false};
function vcS(){var d=doc();if(!d)return [];var o=[];d.paras.forEach(function(p){splitSent(p).forEach(function(s){o.push(s)})});return o}
function vcMode(){return lsg('jw.rp2.vcmode','s')}function vcGap(){return lsg('jw.rp2.vcgap',0.5)}function vcSec(){return lsg('jw.rp2.vcsec',0)}
function vcList(){var n=vcS().length,L=VC.sel.filter(function(k){return k<n}).sort(function(a,b){return a-b});if(!L.length)for(var k=0;k<n;k++)L.push(k);return L}
function vcNext(){var L=vcList();for(var j=0;j<L.length;j++)if(L[j]>VC.i)return L[j];return -1}
function rVc(B,d){if(!vcS().length){B.innerHTML='<div class="rp-empty sm"><p>본문이 없어요.</p></div>';return}
 B.innerHTML=glHTML()+'<div id="vcIn"></div>';rFl($('vcIn'),d)}
function rVcRec(B,d){var S=vcS(),n=S.length;if(!n){B.innerHTML='<div class="rp-empty sm"><p>본문이 없어요.</p></div>';return}if(VC.i>=n)VC.i=0;var i=VC.i,best=d.best||{},R=VC.res[i];
 var dot=function(k,sz){if(k<0||k>=n)return '<i class="vc-d '+sz+' e"></i>';var v=best[S[k]];return '<i class="vc-d '+sz+(k===i?' cur':v!=null?(v>=70?' ok':' lo'):'')+'" data-a="vcgo" data-k="'+k+'">'+(k!==i&&v!=null?v:'')+'</i>'};
 var ph=VC.auto?VC.phase:'idle',md=vcMode(),sec=vcSec(),gap=vcGap();
 var st=ph==='listen'?'원어민 듣는 중…':ph==='rec'?'따라 읽어 보세요':ph==='next'?'✓ 다음 문장으로':ph==='tap'?'마이크를 켜지 못했어요 · 버튼을 다시 눌러 주세요':(VC.sel.length?'고른 문장만 이어서 해요':'버튼을 누르면 끝 문장까지 이어서 해요');
 B.innerHTML='<div class="vc">'
 +'<div class="vc-dots">'+dot(i-2,'s')+dot(i-1,'m')+dot(i,'l')+dot(i+1,'m')+dot(i+2,'s')+'</div>'
 +'<div class="vc-cnt">'+n+'문장 중 '+(i+1)+'번'+(VC.sel.length?' · 고른 '+vcList().length+'개':'')+'</div>'
 +'<div class="vc-s" data-a="vcsay"><span>'+(R?R.html:esc(S[i]))+'</span></div>'
 +(R?'<div class="vc-sc'+(R.score>=70?' ok':'')+'">'+R.score+'점</div>':'')
 +'<div class="vc-st">'+(ph==='rec'?'<span class="vc-wave">'+new Array(22).join('<b></b>')+'</span>':'')+'<span>'+st+'</span><span class="vc-cd" id="vcCd"></span></div>'
 +'<button type="button" class="vc-rec'+(VC.auto?' on':'')+'" data-a="vcgo2" aria-label="시작/멈춤"><i></i></button>'
 +'<div class="vc-seg">'+[['l','듣기만'],['s','말하기만'],['ls','듣고 말하기']].map(function(x){return '<button type="button" data-a="vcmode" data-m="'+x[0]+'" class="'+(md===x[0]?'on':'')+'">'+x[1]+'</button>'}).join('')+'</div>'
 +'<div class="vc-row"><span>듣고 쉬는 시간</span><button type="button" data-a="vcgap" data-d="-1">−</button><b>'+gap+'초</b><button type="button" data-a="vcgap" data-d="1">+</button></div>'
 +'<div class="vc-row"><span>말하는 시간</span><button type="button" data-a="vcsec" data-d="-1">−</button><b>'+(sec?sec+'초':'자동')+'</b><button type="button" data-a="vcsec" data-d="1">+</button></div>'
 +'<div class="vc-row"><span>읽기 속도</span><button type="button" data-a="vcrate" data-d="-1">−</button><b>'+RATE.toFixed(2).replace(/0$/,'')+'x</b><button type="button" data-a="vcrate" data-d="1">+</button></div>'
 +'<div class="vc-opt"><button type="button" class="vc-chip" data-a="vcsay">'+icon('spk')+'<span>이 문장 듣기</span></button><button type="button" class="vc-chip g" data-a="vcpick">'+(VC.sel.length?'고른 문장 '+VC.sel.length+'개':'문장 고르기')+'</button></div>'
 +(VC.pick?'<div class="vc-grid">'+S.map(function(x,k){var v=best[x];return '<button type="button" data-a="vcsel" data-k="'+k+'" class="'+(VC.sel.indexOf(k)>=0?'on':'')+(v!=null?' done':'')+'">'+(k+1)+'</button>'}).join('')+'<button type="button" data-a="vcselall" class="w">전체</button><button type="button" data-a="vcpickok" class="w ok">완료</button></div>':'')
 +'</div>'}
function vcAct(a,b){var S=vcS();
 if(a==='vcgo2'){if(VC.auto){vcStop();render()}else{var L=vcList();if(L.indexOf(VC.i)<0)VC.i=L[0]||0;VC.pick=false;VC.auto=true;vcCycle()}return}
 if(a==='vcgo'){var k=+b.dataset.k;var was=VC.auto;vcHaltTurn();VC.i=k;render();if(was){VC.auto=true;vcTurn()}return}
 if(a==='vcsay'){if(VC.auto)return;stopSay();say(S[VC.i]);return}
 if(a==='vcmode'){lss('jw.rp2.vcmode',b.dataset.m);var was2=VC.auto;if(was2){vcHaltTurn();VC.auto=true;if(b.dataset.m!=='l'&&!mxReady()){vcCycle()}else vcTurn()}render();return}
 if(a==='vcgap'){var G=[0,0.5,1,2,3,4,5,7,10],gi=G.indexOf(vcGap());gi=Math.max(0,Math.min(G.length-1,(gi<0?1:gi)+(+b.dataset.d)));lss('jw.rp2.vcgap',G[gi]);render();return}
 if(a==='vcsec'){var Q=[0,2,3,4,5,6,7,8,10,12,15,20],qi=Q.indexOf(vcSec());qi=Math.max(0,Math.min(Q.length-1,(qi<0?0:qi)+(+b.dataset.d)));lss('jw.rp2.vcsec',Q[qi]);render();return}
 if(a==='vcrate'){var RT=[0.6,0.7,0.8,0.9,1,1.1,1.2,1.35,1.5],ri=RT.indexOf(RATE);ri=Math.max(0,Math.min(RT.length-1,(ri<0?4:ri)+(+b.dataset.d)));RATE=RT[ri];lss('jw.rp2.rate',RATE);render();return}
 if(a==='vcpick'){VC.pick=!VC.pick;render();return}
 if(a==='vcpickok'){VC.pick=false;var L2=vcList();if(L2.indexOf(VC.i)<0)VC.i=L2[0]||0;render();return}
 if(a==='vcselall'){VC.sel=[];render();return}
 if(a==='vcsel'){var kk=+b.dataset.k,ix=VC.sel.indexOf(kk);if(ix>=0)VC.sel.splice(ix,1);else VC.sel.push(kk);render();return}}
/* 스와이프로 문장 넘기기 */
(function(){var x0=null,y0=null;ov.addEventListener('touchstart',function(e){if(!e.target.closest('.vc')||e.target.closest('button,.vc-grid')){x0=null;return}x0=e.touches[0].clientX;y0=e.touches[0].clientY},{passive:true});
 ov.addEventListener('touchend',function(e){if(x0==null)return;var dx=e.changedTouches[0].clientX-x0,dy=e.changedTouches[0].clientY-y0;x0=null;if(Math.abs(dx)<50||Math.abs(dx)<Math.abs(dy)*1.3)return;var n=vcS().length,k=VC.i+(dx<0?1:-1);if(k<0||k>=n)return;var was=VC.auto;vcHaltTurn();VC.i=k;render();if(was){VC.auto=true;vcTurn()}},{passive:true})})();
function mxReady(){return !!(MX.st&&MX.st.active&&MX.ac)}
async function mxOpen(){if(mxReady())return true;try{MX.st=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}})}catch(e){toast('마이크를 쓸 수 없어요. 설정 → Safari → 마이크 → 허용으로 바꿔 주세요.');return false}
 try{var AC=window.AudioContext||window.webkitAudioContext;MX.ac=new AC();var src=MX.ac.createMediaStreamSource(MX.st);MX.an=MX.ac.createAnalyser();MX.an.fftSize=1024;src.connect(MX.an);MX.buf=new Float32Array(MX.an.fftSize)}catch(e){}return true}
function mxClose(){cancelAnimationFrame(MX.raf);try{MX.st&&MX.st.getTracks().forEach(function(t){t.stop()})}catch(e){}MX.st=null;try{MX.ac&&MX.ac.close()}catch(e){}MX.ac=null}
function mxLevel(){if(!MX.an)return 0;try{MX.an.getFloatTimeDomainData(MX.buf)}catch(e){return 0}var s=0;for(var k=0;k<MX.buf.length;k++)s+=MX.buf[k]*MX.buf[k];return Math.sqrt(s/MX.buf.length)}
function mxMime(){var c=['audio/mp4','audio/webm;codecs=opus','audio/webm','audio/aac'];for(var k=0;k<c.length;k++){try{if(window.MediaRecorder&&MediaRecorder.isTypeSupported(c[k]))return c[k]}catch(e){}}return ''}
function vcHaltTurn(){VC.auto=false;VC.phase='idle';VC.cyc++;MX.turn++;cancelAnimationFrame(MX.raf);stopSay()}
function vcStop(){vcHaltTurn();mxClose();try{SH.tok++;SH.on=false}catch(e){}}
async function vcCycle(){if(vcMode()!=='l'){var ok=await mxOpen();if(!ok){VC.auto=false;VC.phase='idle';render();return}try{if(MX.ac&&MX.ac.state==='suspended')await MX.ac.resume()}catch(e){}}vcTurn()}
async function vcTurn(){var S=vcS();if(!S.length||!VC.auto)return;var idx=VC.i,my=++VC.cyc,md=vcMode();
 if(md!=='s'){VC.phase='listen';render();await say(S[idx]);if(my!==VC.cyc||!VC.auto)return;await zz(Math.max(150,vcGap()*1000));if(my!==VC.cyc||!VC.auto)return}
 if(md==='l'){vcAdvance(my,200);return}
 if(!mxReady()){var ok=await mxOpen();if(!ok||my!==VC.cyc){VC.phase='tap';render();return}}
 try{if(MX.ac&&MX.ac.state==='suspended')MX.ac.resume()}catch(e){}
 VC.phase='rec';render();
 mxRecord(idx,my,function(blob){if(my!==VC.cyc||!VC.auto)return;if(blob)vcGrade(idx,blob);VC.phase='next';render();vcAdvance(my,450)})}
function vcAdvance(my,ms){setTimeout(function(){if(my!==VC.cyc||!VC.auto)return;var nx=vcNext();if(nx>=0){VC.i=nx;vcTurn()}else{VC.auto=false;VC.phase='idle';mxClose();render();addRound()}},ms)}
function mxRecord(idx,my,done){var mime=mxMime(),mr=null,ch=[];var tt=++MX.turn;
 try{mr=new MediaRecorder(MX.st,mime?{mimeType:mime}:undefined);mr.ondataavailable=function(e){if(e.data&&e.data.size)ch.push(e.data)};mr.start(250)}catch(e){mr=null}
 var t0=Date.now(),floor=0,nf=0,spoke=false,speakMs=0,quietMs=0,last=t0,S=vcS(),SEC=vcSec(),CAP=Math.max(4000,2000+(S[idx]||'').split(/\s+/).length*700);
 function stop(skip){cancelAnimationFrame(MX.raf);var fin=function(){done(skip?null:new Blob(ch,{type:(mr&&mr.mimeType)||mime||'audio/mp4'}))};if(mr&&mr.state!=='inactive'){mr.onstop=fin;try{mr.stop()}catch(e){fin()}}else fin()}
 (function loop(){if(tt!==MX.turn||my!==VC.cyc||!VC.auto){try{mr&&mr.state!=='inactive'&&mr.stop()}catch(e){}return}
  var now=Date.now(),dt=now-last;last=now;var v=mxLevel();
  if(now-t0<300){floor+=v;nf++;MX.raf=requestAnimationFrame(loop);return}
  var th=Math.max(0.018,(nf?floor/nf:0.005)*3.2);
  var bars=ov.querySelectorAll('.vc-wave b');if(bars.length){var hh=Math.min(28,4+v*420);for(var k=0;k<bars.length;k++)bars[k].style.height=Math.max(4,hh*(0.55+0.45*Math.sin(now/90+k)))+'px'}
  if(v>th){speakMs+=dt;quietMs=0;if(speakMs>180)spoke=true}else quietMs+=dt;
  var cd=$('vcCd');
  if(SEC>0){var left=Math.ceil((SEC*1000-(now-t0))/1000);if(cd)cd.textContent=left>0?left:'';if(now-t0>=SEC*1000)return stop(!spoke)}
  else{if(spoke&&quietMs>1100)return stop(false);if(!spoke&&now-t0>10000)return stop(true);if(now-t0>CAP)return stop(!spoke)}
  MX.raf=requestAnimationFrame(loop)})()}
function words(s){return String(s||'').toLowerCase().replace(/[’']/g,"'").match(/[a-z0-9']+/g)||[]}
function align(T,H){var n=T.length,m=H.length,D=[];for(var i=0;i<=n;i++){D.push(new Array(m+1).fill(0))}for(i=1;i<=n;i++)for(var j=1;j<=m;j++)D[i][j]=T[i-1]===H[j-1]?D[i-1][j-1]+1:Math.max(D[i-1][j],D[i][j-1]);var ok=new Array(n).fill(false);i=n;j=m;while(i>0&&j>0){if(T[i-1]===H[j-1]){ok[i-1]=true;i--;j--}else if(D[i-1][j]>=D[i][j-1])i--;else j--}return ok}
function b64(blob){return new Promise(function(res,rej){var fr=new FileReader();fr.onload=function(){res(String(fr.result).split(',')[1]||'')};fr.onerror=rej;fr.readAsDataURL(blob)})}
function vcGrade(idx,blob){if(!gkey())return;MX.q.push([idx,blob,vcS()[idx],DB.cur]);if(!MX.busy)vcPump()}
async function vcPump(){MX.busy=true;while(MX.q.length){var it=MX.q.shift(),idx=it[0],blob=it[1],s=it[2];
  try{var data=await b64(blob),mt=(blob.type||'audio/mp4').split(';')[0];
   var heard=await gem([{text:'Transcribe exactly the English words spoken in this recording, word for word, including mistakes. Output only the words. If nothing is said, output nothing. (The speaker tried to read: "'+s+'")'},{inline_data:{mime_type:mt,data:data}}],{json:false,temp:0,gap:1500,timeout:60000});
   var T=words(s),tw=String(s).split(/\s+/),ok=align(T,words(heard)),sc=T.length?Math.round(ok.filter(Boolean).length*100/T.length):0;
   var k=0,html=tw.map(function(w){var has=/[A-Za-z0-9]/.test(w);var good=has?ok[k++]:true;return '<span class="'+(good?'g':'b')+'">'+esc(w)+'</span>'}).join(' ');
   VC.res[idx]={score:sc,html:html};var d=DB.docs.filter(function(x){return x.id===it[3]})[0];if(d){d.best=d.best||{};if(d.best[s]==null||sc>d.best[s]){d.best[s]=sc;save()}}
   if(TAB==='vc'&&!ov.hidden)flScore(idx)}catch(e){}}
 MX.busy=false}

/* ================= 자연 음성 (Gemini TTS) + 따라 읽기 ================= */
/* 이 키로 쓸 수 있는 음성(TTS) 모델을 구글에 직접 물어봐서 고르기 */
var TTSD=null;function ttsModels(key){if(TTSD)return TTSD;TTSD=(async function(){var found=[];try{var url='https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000',tok='';for(var pg=0;pg<5;pg++){var r=await fetch(url+(tok?'&pageToken='+encodeURIComponent(tok):''),{headers:{'x-goog-api-key':key}});if(!r.ok)break;var j=await r.json();(j.models||[]).forEach(function(m){var n=String(m.name||'').replace(/^models\//,'');if(/tts/i.test(n)&&(!m.supportedGenerationMethods||m.supportedGenerationMethods.indexOf('generateContent')>=0))found.push(n)});tok=j.nextPageToken;if(!tok)break}}catch(e){}
 var sc=function(n){return (/flash/.test(n)?0:10)+(/preview/.test(n)?1:0)+(/lite/.test(n)?3:0)-(parseFloat((n.match(/(\d+(?:\.\d+)?)/)||[])[1])||0)};found.sort(function(a,b){return sc(a)-sc(b)});return found})();TTSD.then(function(L){if(!L.length)TTSD=null});return TTSD}
var TTSERR='';
var TTSM=['gemini-2.5-flash-preview-tts','gemini-2.5-flash-tts','gemini-flash-tts-latest','gemini-3-flash-preview-tts','gemini-2.5-pro-preview-tts','gemini-2.5-pro-tts'];
var VS={ok:null,why:''};function vsSet(ok,why){var ch=VS.ok!==ok||VS.why!==why;VS.ok=ok;VS.why=why||'';if(ch){try{if(!ov.hidden)hdrVoice()}catch(e){}if(ok===false&&why&&!vsSet['_'+why]){vsSet['_'+why]=1;toast('원어민 목소리를 쓸 수 없어 기기 목소리로 읽어요: '+why)}}}
var VOICES=[['Kore','여성 · 차분하고 또렷함'],['Aoede','여성 · 밝고 부드러움'],['Leda','여성 · 젊고 산뜻함'],['Charon','남성 · 낮고 안정감'],['Puck','남성 · 경쾌함'],['dev','기기 목소리 (인터넷 없이)']];
function tVoice(){return lsg('jw.rp2.voice','Kore')}
function natOn(){return tVoice()!=='dev'&&!!gkey()}
var IDB=null;function idb(){if(IDB)return IDB;IDB=new Promise(function(res){try{var r=indexedDB.open('jw-rp2-audio',1);r.onupgradeneeded=function(){r.result.createObjectStore('a')};r.onsuccess=function(){res(r.result)};r.onerror=function(){res(null)}}catch(e){res(null)}});return IDB}
async function idbGet(k){var db=await idb();if(!db)return null;return new Promise(function(res){try{var q=db.transaction('a').objectStore('a').get(k);q.onsuccess=function(){res(q.result||null)};q.onerror=function(){res(null)}}catch(e){res(null)}})}
async function idbPut(k,v){var db=await idb();if(!db)return;try{db.transaction('a','readwrite').objectStore('a').put(v,k)}catch(e){}}
function hsh(s){var h=5381;for(var i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))|0;return (h>>>0).toString(36)+'_'+s.length}
var TTSOFF=0,tChain=Promise.resolve(),CL={},CLR={},PREP={};
function prepVoice(d){if(!d||!natOn()||Date.now()<TTSOFF)return;var key=d.id+'|'+tVoice()+'|'+d.paras.join('').length;if(PREP[key])return;PREP[key]=1;chunks(d).forEach(function(ch){clip(ch).catch(function(){delete PREP[key]})})}
function ttsQ(t,v){var p=tChain.then(function(){return ttsCall(t,v)});tChain=p.catch(function(){});return p}
async function ttsCall(text,voice){var key=gkey();if(!key)throw new Error('NOKEY');
 var disc=await ttsModels(key),base=disc.length?disc.concat(TTSM.filter(function(m){return disc.indexOf(m)<0})):TTSM.slice(),good=lsg('jw.rp2.ttsm',null),order=good&&base.indexOf(good)>=0?[good].concat(base.filter(function(m){return m!==good})):base,last='',q429=0,plain=false;
 var body=JSON.stringify({contents:[{role:'user',parts:[{text:text}]}],generationConfig:{responseModalities:['AUDIO'],speechConfig:{voiceConfig:{prebuiltVoiceConfig:{voiceName:voice}}}}});
 for(var i=0;i<order.length;i++){var m=order[i];
  for(var t=0;t<3;t++){var r,txt='';
   try{var ctl=window.AbortController?new AbortController():null,to=setTimeout(function(){try{ctl&&ctl.abort()}catch(e){}},150000);
    r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+m+':generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},body:body,signal:ctl?ctl.signal:undefined});clearTimeout(to);txt=await r.text()}
   catch(e){last='net';await zz(1500);continue}
   if(r.status===429){q429++;last='quota';break}
   if(r.status===403||(r.status===400&&/api[_ ]?key/i.test(txt))){vsSet(false,'API 키 확인 필요');throw new Error('KEY')}
   if(r.status===400&&!plain&&!/not found|not supported|unknown/i.test(txt)){plain=true;body=JSON.stringify({contents:[{role:'user',parts:[{text:text}]}],generationConfig:{responseModalities:['AUDIO'],speechConfig:{voiceConfig:{prebuiltVoiceConfig:{voiceName:voice}}}}});t--;continue}
   if(!r.ok){try{TTSERR=r.status+' '+(((JSON.parse(txt)||{}).error||{}).message||'').slice(0,90)}catch(_){TTSERR=String(r.status)}}
   if(r.status===404||r.status===400){last='model';break}
   if(r.status>=500){await zz(3000);continue}
   if(!r.ok){last='http'+r.status;break}
   try{var j=JSON.parse(txt),P=((((j.candidates||[])[0]||{}).content||{}).parts)||[],dat=null,mt='';
    P.forEach(function(x){var id=x.inlineData||x.inline_data;if(id&&id.data){dat=id.data;mt=id.mimeType||id.mime_type||''}});
    if(!dat){last='empty';continue}
    lss('jw.rp2.ttsm',m);vsSet(true,'');return {b64:dat,rate:+((mt.match(/rate=(\d+)/)||[])[1]||24000)}}catch(e){last='parse';continue}}}
 if(last==='quota'){TTSOFF=Date.now()+30*60000;vsSet(false,'오늘 무료 사용량 초과 (오후 5시쯤 다시 채워져요)');throw new Error('QUOTA')}
 vsSet(false,last==='net'?'인터넷 연결 불안정':'음성 모델 거절'+(TTSERR?' ('+TTSERR+')':''));throw new Error(last||'TTS')}
function b64u8(b){var s=atob(b),u=new Uint8Array(s.length);for(var i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u}
function wav(u8,rate){var n=u8.length&~1,h=new ArrayBuffer(44),v=new DataView(h);function w(o,s){for(var i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i))}w(0,'RIFF');v.setUint32(4,36+n,true);w(8,'WAVE');w(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,n,true);return new Blob([h,u8.subarray(0,n)],{type:'audio/wav'})}
/* 소리 사이 쉼을 찾아 문장 구간 나누기 */
function segs(u8,rate,S){var pcm=new Int16Array(u8.buffer,0,u8.length>>1),F=Math.round(rate*0.02),nF=Math.floor(pcm.length/F),E=new Float32Array(nF),mx=0,f,k;
 for(f=0;f<nF;f++){var s=0;for(k=f*F;k<(f+1)*F;k+=2)s+=pcm[k]*pcm[k];E[f]=Math.sqrt(s/(F/2));if(E[f]>mx)mx=E[f]}
 var th=Math.max(200,mx*0.035),a=0;while(a<nF&&E[a]<th)a++;var b=nF-1;while(b>a&&E[b]<th)b--;
 var gaps=[],run=-1;for(f=a;f<=b;f++){if(E[f]<th){if(run<0)run=f}else if(run>=0){if(f-run>=6)gaps.push({s:run*.02,e:f*.02,t:(run+f)*.01,len:(f-run)*.02});run=-1}}
 var t0=a*.02,t1=(b+1)*.02,L=S.map(function(x){return x.length+10}),tot=L.reduce(function(x,y){return x+y},0),cum=0,prev=t0,bd=[];
 for(var i=0;i<S.length-1;i++){cum+=L[i];var ex=t0+(t1-t0)*cum/tot,best=null,bs=1e9;
  gaps.forEach(function(g){if(g.t<=prev+0.4)return;var dd=Math.abs(g.t-ex);if(dd>Math.max(2.5,(t1-t0)*0.15))return;var sc=dd-0.8*g.len;if(sc<bs){bs=sc;best=g}});
  var g=best||{s:ex,e:ex,t:ex};bd.push(g);prev=g.t}
 var out=[];for(i=0;i<S.length;i++)out.push([Math.max(0,i?bd[i-1].e-0.06:t0-0.08),i<S.length-1?bd[i].s+0.1:t1+0.2]);return out}
function chunks(d){var out=[],cur=null,lim=280;d.paras.forEach(function(p,pi){splitSent(p).forEach(function(t,si){if(!cur||(cur.len+t.length>lim&&cur.S.length)){cur={ps:[],S:[],len:0};out.push(cur);if(out.length>1)lim=900}cur.S.push({p:pi,s:si,t:t});cur.len+=t.length+1;if(cur.ps.indexOf(pi)<0)cur.ps.push(pi)})});return out}
function clipKey(ch){return hsh('v2|'+tVoice()+'|'+ch.ps.length+'|'+ch.S.map(function(x){return x.t}).join(' '))}
function clip(ch){var k=clipKey(ch);if(CL[k])return CL[k];
 CL[k]=(async function(){var c=await idbGet(k);if(!c){if(Date.now()<TTSOFF)throw new Error('QUOTA');var r=await ttsQ(ch.S.map(function(x){return x.t}).join(' '),tVoice());c=r;idbPut(k,c);flNote('')}
  var u=b64u8(c.b64),o={url:URL.createObjectURL(wav(u,c.rate)),segs:segs(u,c.rate,ch.S.map(function(x){return x.t}))};CLR[k]=o;return o})();
 CL[k].catch(function(){delete CL[k];flNote('')});return CL[k]}
var AU=new Audio();AU.preload='auto';try{AU.setAttribute('playsinline','');AU.preservesPitch=true;AU.webkitPreservesPitch=true}catch(e){}
var PL={tok:0},SIL=null;
function unlock(){if(AU._ok)return;AU._ok=1;try{if(!SIL)SIL=URL.createObjectURL(wav(new Uint8Array(4800),24000));AU.src=SIL;AU._u=SIL;var p=AU.play();if(p&&p.then)p.then(function(){if(AU._u===SIL)AU.pause()}).catch(function(){AU._ok=0})}catch(e){AU._ok=0}}
ov.addEventListener('touchend',unlock,true);ov.addEventListener('click',unlock,true);
/* 구간 재생: a~b 문장을 끊지 않고 이어서 (멈춤 감지 포함) */
function rangePlay(c,a,b,my,onTick){return new Promise(function(res){var s0=c.segs[a],s1=c.segs[b];if(!s0||!s1){res(true);return}
 var done=false,iv=0,started=false,last=-1,lastMove=0,retried=false,fin=function(v){if(done)return;done=true;clearInterval(iv);try{AU.pause()}catch(e){}res(v)};
 var go=function(){if(done)return;if(my!==PL.tok)return fin(false);started=true;try{AU.currentTime=s0[0]}catch(e){}AU.defaultPlaybackRate=RATE;AU.playbackRate=RATE;
  var p=AU.play();if(p&&p.catch)p.catch(function(){fin('blocked')});lastMove=Date.now();
  iv=setInterval(function(){if(my!==PL.tok)return fin(false);var ct=AU.currentTime;
   if(ct!==last){last=ct;lastMove=Date.now()}
   else if(Date.now()-lastMove>3500){if(!retried){retried=true;lastMove=Date.now();try{var q=AU.play();if(q&&q.catch)q.catch(function(){})}catch(e){}}else return fin('stall')}
   if(onTick)onTick(ct);if(ct>=s1[1]-0.02||AU.ended)fin(true)},40)};
 if(AU._u!==c.url){AU.src=c.url;AU._u=c.url;var once=function(){AU.removeEventListener('loadedmetadata',once);go()};AU.addEventListener('loadedmetadata',once);try{AU.load()}catch(e){}setTimeout(function(){if(!started)go()},2500)}else go()})}
function segPlay(c,ix,my,onProg){var sg=c.segs[ix];if(!sg)return Promise.resolve(true);return rangePlay(c,ix,ix,my,function(ct){if(onProg)onProg(Math.max(0,Math.min(1,(ct-sg[0])/(sg[1]-sg[0])+0.03)))})}
function chunkOf(d,pi,si){var C=chunks(d);for(var k=0;k<C.length;k++)for(var m=0;m<C[k].S.length;m++)if(C[k].S[m].p===pi&&C[k].S[m].s===si)return {ch:C[k],ix:m};return null}
async function readyClip(d,ch){if(!natOn()||Date.now()<TTSOFF)return null;prepVoice(d);var c=CLR[clipKey(ch)];if(c)return c;var pr=clip(ch);pr.catch(function(){});return await Promise.race([pr.catch(function(){return null}),zz(1200).then(function(){return null})])}
function devSay(t,my,onProg){return new Promise(function(res){try{speechSynthesis.cancel()}catch(e){}if(!t){res(true);return}var u=new SpeechSynthesisUtterance(t);u.lang='en-US';VO=VO||pickVoice();if(VO)u.voice=VO;u.rate=Math.max(.5,Math.min(2,.95*RATE));
 var done=false,b=false,t0=Date.now(),est=Math.max(1500,t.length*65/RATE),fin=function(v){if(done)return;done=true;clearInterval(iv);res(v)};
 var iv=setInterval(function(){if(my!==PL.tok){try{speechSynthesis.cancel()}catch(e){}return fin(false)}if(onProg&&!b)onProg(Math.min(.98,(Date.now()-t0)/est))},60);
 u.onboundary=function(e){b=true;if(onProg&&e.charIndex!=null)onProg(e.charIndex/t.length+0.02)};u.onend=function(){fin(true)};u.onerror=function(){fin(my===PL.tok)};
 setTimeout(function(){fin(my===PL.tok)},Math.min(40000,4000+est*2));try{speechSynthesis.speak(u)}catch(e){fin(true)}})}
async function speak(d,pi,si,onProg){var my=++PL.tok,S=splitSent(d.paras[pi]||''),t=S[si]||'';
 if(natOn()&&Date.now()>=TTSOFF){try{var C=chunks(d),ch=null,ix=-1;for(var k=0;k<C.length&&!ch;k++)for(var m=0;m<C[k].S.length;m++)if(C[k].S[m].p===pi&&C[k].S[m].s===si){ch=C[k];ix=m;break}
   if(ch){prepVoice(d);var c=CLR[clipKey(ch)];if(!c){var pr=clip(ch);pr.catch(function(){});c=await Promise.race([pr,zz(1200).then(function(){return null})])}
    if(my!==PL.tok)return false;if(c){var rr=await segPlay(c,ix,my,onProg);if(rr!=='stall')return rr;my=++PL.tok}}}
  catch(e){if(my!==PL.tok)return false;var em=String(e&&e.message);if(em==='QUOTA'){TTSOFF=Math.max(TTSOFF,Date.now()+10*60000);toast('오늘 자연 음성 무료 사용량이 찼어요. 잠시 기기 목소리로 읽어요')}else if(!speak._w){speak._w=1;toast('자연 음성을 만들지 못해 기기 목소리로 읽어요')}}}
 return await devSay(t,my,onProg)}
/* 모든 문장 재생을 자연 음성으로 */
var _dev0=say;say=function(t){t=String(t||'');var d=doc();if(d&&/\s/.test(t.trim())){for(var pi=0;pi<d.paras.length;pi++){var si=splitSent(d.paras[pi]).indexOf(t);if(si>=0)return speak(d,pi,si)}}var my=++PL.tok;return devSay(t,my)};
var _stop2=stopSay;stopSay=function(){PL.tok++;try{AU.pause()}catch(e){}_stop2()};

/* ---------- 따라 읽기 화면 ---------- */
var FL={on:false,p:0,s:0,tok:0,id:null},KRT={},FLcur=null;
function flMode(){return lsg('jw.rp2.flmode','c')}
var KRP='Translate each numbered English sentence into natural, fluent Korean. Also choose up to 2 words or short phrases per sentence that an IELTS band 6 learner may not know, and give a very short Korean meaning.\nReturn JSON only: {"t":{"1.1":"한국어 번역",...},"g":[{"w":"word or phrase exactly as in the text","k":"짧은 뜻"}]}\nSentences:\n';
async function krRun(d){if(KRT[d.id])return;KRT[d.id]=1;flNote('문장마다 한국어 해석을 붙이는 중…');var L=[];d.paras.forEach(function(p,pi){splitSent(p).forEach(function(t,si){L.push((pi+1)+'.'+(si+1)+' '+t)})});
 try{var j=await gem([{text:KRP+L.join('\n')}],{max:16384,timeout:150000});d.kr={t:(j&&j.t)||{},g:Array.isArray(j&&j.g)?j.g:[]};save()}catch(e){toast('해석을 붙이지 못했어요: '+errText(e))}
 flNote('');if((TAB==='fl'||TAB==='vc'||TAB==='txt')&&doc()===d&&!ov.hidden&&!FL.on)render()}
function cw(w){return String(w).toLowerCase().replace(/[’]/g,"'").replace(/^[^a-z0-9']+|[^a-z0-9']+$/g,'')}
function flG(d){return ((d.kr&&d.kr.g)||[]).map(function(x){return {w:String(x.w||'').split(/\s+/).map(cw).filter(Boolean),k:String(x.k||'')}}).filter(function(x){return x.w.length&&x.k}).sort(function(a,b){return b.w.length-a.w.length})}
function wsp(w,i){return '<span class="fl-w" data-w="'+i+'">'+esc(w)+'</span>'}
function sentHTML(t,G){var W=t.split(/\s+/).filter(Boolean),o='',i=0,used={};while(i<W.length){var hit=null;
 for(var g=0;g<G.length&&!hit;g++){var gw=G[g].w;if(used[g]||i+gw.length>W.length)continue;var ok=true;for(var j=0;j<gw.length;j++)if(cw(W[i+j])!==gw[j]){ok=false;break}if(ok){hit=G[g];used[g]=1}}
 if(hit){o+='<span class="fl-g">';for(j=0;j<hit.w.length;j++)o+=(j?' ':'')+wsp(W[i+j],i+j);o+='<small>'+esc(hit.k)+'</small></span> ';i+=hit.w.length}else{o+=wsp(W[i],i)+' ';i++}}return o}
function flNoteDef(){return natOn()?(Date.now()<TTSOFF?'기기 목소리로 읽는 중 · 자연 음성 사용량 대기':'자연 음성 · '+tVoice()):'기기 목소리'+(gkey()?'':' · API 키를 넣으면 자연스러운 원어민 목소리')}
function flNote(t){var e=$('flNote');if(e)e.textContent=t||flNoteDef()}
function rFl(B,d){var G=flG(d),kt=(d.kr&&d.kr.t)||{},h='<div class="fl"><div class="fl-note" id="flNote">'+esc(flNoteDef())+'</div>';
 if(FL.id!==d.id){FL.id=d.id;FL.p=0;FL.s=0}
 var gg=0;d.paras.forEach(function(p,pi){h+='<section class="fl-p"><div class="fl-lab">'+LET[pi%26]+'</div>';splitSent(p).forEach(function(t,si){var k=kt[(pi+1)+'.'+(si+1)],R=VC.res[gg];h+='<div class="fl-s" data-a="flgo" data-g="'+(gg++)+'" data-p="'+pi+'" data-s="'+si+'">'+(R?'<span class="fl-sc'+(R.score>=70?' ok':'')+'">'+R.score+'점</span>':'')+'<div class="fl-en">'+sentHTML(t,G)+'</div>'+(k?'<div class="fl-ko">'+esc(k)+'</div>':'')+'<div class="fl-bar"><i></i><span>따라 읽어 보세요</span></div></div>'});h+='</section>'});
 B.innerHTML=h+'<div class="fl-pad"></div></div>';FLcur=null;flMark(FL.p,FL.s,-1,true,true);flUI();
 if(!d.kr&&hasAI())krRun(d)}
function flMark(p,s,f,force,noScroll){var el=ov.querySelector('.fl-s[data-p="'+p+'"][data-s="'+s+'"]');if(!el)return;
 if(FLcur!==el||force){[].forEach.call(ov.querySelectorAll('.fl-s'),function(x){var pp=+x.dataset.p,ss=+x.dataset.s;x.classList.remove('cur','wait');x.classList.toggle('done',pp<p||(pp===p&&ss<s))});el.classList.add('cur');FLcur=el;
  if(!noScroll){var r=el.getBoundingClientRect();if(ov.classList.contains('lst')||r.top<150||r.bottom>innerHeight-230)el.scrollIntoView({block:'center',behavior:'smooth'})}}
 var W=el.querySelectorAll('.fl-w'),old=el.querySelector('.fl-w.cw');if(f==null||f<0){if(old)old.classList.remove('cw');return}
 var L=[].map.call(W,function(w){return w.textContent.length+1}),tot=L.reduce(function(a,b){return a+b},0),c=0,ix=W.length-1;for(var i=0;i<L.length;i++){c+=L[i];if(c/tot>f){ix=i;break}}
 if(old!==W[ix]){if(old)old.classList.remove('cw');if(W[ix])W[ix].classList.add('cw')}}
function flWait(p,s,ms){var el=ov.querySelector('.fl-s[data-p="'+p+'"][data-s="'+s+'"]');if(!el)return;flMark(p,s,-1);el.classList.add('wait');var i=el.querySelector('.fl-bar i');if(!i)return;i.style.transition='none';i.style.width='0';void i.offsetWidth;i.style.transition='width '+ms+'ms linear';i.style.width='100%'}
function flUI(){var b=$('flPlay');if(!b)return;b.innerHTML=FL.on?'<svg viewBox="0 0 24 24" width="30" height="30"><rect x="6" y="5" width="4" height="14" rx="1.2" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1.2" fill="currentColor"/></svg>':'<svg viewBox="0 0 24 24" width="30" height="30"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>';
 var m=flMode();[].forEach.call(ov.querySelectorAll('[data-a=flmode]'),function(x){x.classList.toggle('on',x.dataset.m===m)});
 var r=$('flRate');if(r)r.textContent=(Math.round(RATE*100)/100)+'x';var v=$('flVoice');if(v)v.textContent=tVoice()==='dev'?'기기 목소리':tVoice();var k=$('flKo');if(k)k.classList.toggle('on',lsg('jw.rp2.flko',true));var lp=$('flLoop');if(lp)lp.classList.toggle('on',shLoop());ov.classList.toggle('fl-noko',!lsg('jw.rp2.flko',true))}
function flStop(){FL.tok++;FL.on=false;FL.rep=0;FL.one=0;ov.classList.remove('rep');stopSay();if(VC.auto||MX.st){VC.auto=false;VC.cyc++;MX.turn++;try{mxClose()}catch(e){}}flUI()}
function gIdx(d,p,si){var g=0;for(var i=0;i<p;i++)g+=splitSent(d.paras[i]).length;return g+si}
function flScore(gi){var el=ov.querySelector('.fl-s[data-g="'+gi+'"]'),R=VC.res[gi];if(!el||!R)return;var b=el.querySelector('.fl-sc');if(!b){b=document.createElement('span');b.className='fl-sc';el.insertBefore(b,el.firstChild)}b.textContent=R.score+'점';b.classList.toggle('ok',R.score>=70)}
async function flRun(){var d=doc();if(!d)return;var my=++FL.tok;FL.on=true;FL.rep=0;FL.one=0;ov.classList.remove('rep');lstOn();flUI();var md=flMode();
 if(md==='m'){VC.auto=true;VC.cyc++;var okm=await mxOpen();if(my!==FL.tok)return;if(!okm){FL.on=false;VC.auto=false;flUI();return}try{if(MX.ac&&MX.ac.state==='suspended')await MX.ac.resume()}catch(e){}}
 while(true){
  for(;FL.p<d.paras.length;FL.p++,FL.s=0){var S=splitSent(d.paras[FL.p]);
   for(;FL.s<S.length;FL.s++){if(my!==FL.tok)return;var P=FL.p,Si=FL.s;flMark(P,Si,0);
    if(md==='m'){var gi=gIdx(d,P,Si),cyc=VC.cyc;var el=ov.querySelector('.fl-s.cur');if(el)el.classList.add('rec');
     var blob=await new Promise(function(res){mxRecord(gi,cyc,res)});if(el)el.classList.remove('rec');if(my!==FL.tok)return;if(blob)vcGrade(gi,blob);continue}
    var ok=await speak(d,P,Si,function(f){if(my===FL.tok)flMark(P,Si,f)});
    if(my!==FL.tok)return;
    if(ok==='blocked'){FL.on=false;flUI();toast('▶를 한 번 더 눌러 주세요');return}
    if(!ok){FL.on=false;flUI();return}
    flMark(P,Si,-1);
    if(md==='r'){var ms=Math.round((600+S[Si].split(/\s+/).length*430/RATE)*shMul());flWait(P,Si,ms);await zz(ms);if(my!==FL.tok)return;var we=ov.querySelector('.fl-s.wait');if(we)we.classList.remove('wait')}
    else await zz(220);if(my!==FL.tok)return}}
  addRound();FL.p=0;FL.s=0;
  var x=days()[today()]||{n:0};
  if(!shLoop()||x.n>=goal()){FL.on=false;if(md==='m'){VC.auto=false;mxClose()}flUI();try{var bd=$('rpBody');if(bd)bd.scrollTop=0}catch(e){}return}
  flMark(0,0,-1,true);await zz(800);if(my!==FL.tok)return}}
function flMove(dir){var d=doc();if(!d)return;var p=FL.p,s=FL.s+dir;if(s<0){p--;if(p<0)return;s=splitSent(d.paras[p]).length-1}else if(s>=splitSent(d.paras[p]).length){p++;s=0;if(p>=d.paras.length)return}flJump(p,s)}
function flJump(p,s){var was=FL.on;FL.tok++;stopSay();FL.p=p;FL.s=s;flMark(p,s,-1,true);if(was)flRun();else flUI()}
function flAct(a,b){
 if(a==='flplay'){if(FL.on)flStop();else flRun();return}
 if(a==='flgo'){flJump(+b.dataset.p,+b.dataset.s);if(!FL.on)flRun();return}
 if(a==='flprev')return flMove(-1);if(a==='flnext')return flMove(1);
 if(a==='flmode'){var was=FL.on;if(was)flStop();lss('jw.rp2.flmode',b.dataset.m);flUI();if(b.dataset.m==='m')toast('문장이 표시되면 소리 내어 읽으세요. 말을 멈추면 다음 문장으로 넘어가고 점수가 붙어요');if(was)flRun();return}
 if(a==='flloop'){lss('jw.rp2.shloop',!shLoop());flUI();toast(shLoop()?'목표 횟수까지 처음부터 계속 반복해요':'한 번 끝까지 하면 멈춰요');return}
 if(a==='flko'){lss('jw.rp2.flko',!lsg('jw.rp2.flko',true));flUI();return}
 if(a==='flrate'){var R=[0.7,0.8,0.9,1,1.1,1.25],i=R.indexOf(RATE);RATE=R[(i+1)%R.length];lss('jw.rp2.rate',RATE);if(FL.on){try{AU.playbackRate=RATE}catch(e){}}flUI();return}
 if(a==='flvoice'){var h='<div class="rp-shh"><b>목소리</b></div>';VOICES.forEach(function(v){h+='<button type="button" class="rp-li rp-vo'+(tVoice()===v[0]?' cur':'')+'" data-a="flsetv" data-v="'+v[0]+'"><span class="rp-lim"><b>'+(v[0]==='dev'?'기기 목소리':v[0])+'</b><small>'+v[1]+'</small></span></button>'});
  h+='<p class="rp-note">자연 음성은 Gemini 무료 키로 만들어요. 한 번 만든 음성은 이 폰에 저장돼서 다음부터는 바로 나오고, 사용량도 다시 쓰지 않아요.<br>기기 목소리를 고를 때는 아이폰 설정 → 손쉬운 사용 → 읽기 및 말하기 → 음성 → 영어에서 <b>Ava (프리미엄)</b>을 내려받으면 훨씬 자연스러워요.</p>';
  $('rpSheetIn').innerHTML=h;$('rpSheet').hidden=false;return}
 if(a==='flsetv'){var was=FL.on;flStop();lss('jw.rp2.voice',b.dataset.v);closeSheet();flUI();flNote('');toast(b.dataset.v==='dev'?'기기 목소리로 바꿨어요':b.dataset.v+' 목소리로 바꿨어요');if(was)flRun();return}}
var dock=document.createElement('div');dock.className='fl-dock';dock.id='flDock';dock.hidden=true;
dock.innerHTML='<div class="fl-seg"><button type="button" data-a="flmode" data-m="c">연속 듣기</button><button type="button" data-a="flmode" data-m="r">듣고 따라 말하기</button><button type="button" data-a="flmode" data-m="m">내가 낭독</button></div>'
+'<div class="fl-ctl"><button type="button" class="fl-sk" data-a="flprev" aria-label="이전 문장"><svg viewBox="0 0 24 24" width="26" height="26"><path d="M6 5v14M19 5.5v13L9 12z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg></button><button type="button" class="fl-play" id="flPlay" data-a="flplay" aria-label="재생"></button><button type="button" class="fl-sk" data-a="flnext" aria-label="다음 문장"><svg viewBox="0 0 24 24" width="26" height="26"><path d="M18 5v14M5 5.5v13L15 12z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg></button></div>'
+'<div class="fl-opt"><button type="button" id="flLoop" data-a="flloop">반복</button><button type="button" id="flKo" data-a="flko">해석</button><button type="button" id="flRate" data-a="flrate">1x</button><button type="button" id="flVoice" data-a="flvoice">Kore</button></div>';
ov.appendChild(dock);

/* ================= 정밀 구문 분석 ================= */
var GMOD=['gemini-2.5-flash','gemini-flash-latest','gemini-2.5-pro'],GPRO=['gemini-2.5-pro','gemini-pro-latest','gemini-2.5-flash'];
var GRP='You are a meticulous English grammar teacher, expert in Korean 수능 구문독해 and IELTS. Analyse each numbered sentence EXACTLY as given. Method: (1) find the MAIN clause and its main verb first (not a verb inside a relative/that/when clause, not a to-infinitive, not a participle); (2) find the main subject; (3) decide the sentence pattern (1~5형식); (4) bracket the whole sentence; (5) list the key grammar points.\nReturn JSON only: {"s":[{"n":1,"pat":"...","br":"the whole sentence with every word inside brackets [ROLE words] in order; ROLE is one of S V O IO DO C OC M CONJ","kk":["직독직해 for each bracket in order"],"main":{"S":"","V":"","O":"","C":""},"gp":[{"t":"exact fragment","name":"문법 이름","n":"이 문장에서의 역할 (한국어 한 줄)"}],"ko":"자연스러운 한국어 해석"}]}\n\nEXAMPLE input:\n1. He began to work on an ideal city project, which would remain unfulfilled.\n2. It is widely believed that the plague killed a third of the population.\nEXAMPLE output:\n{"s":[{"n":1,"pat":"3형식 S+V+O(to부정사) + 계속적 용법 관계사절","br":"[S He] [V began] [O to work on an ideal city project], [M which would remain unfulfilled].","kk":["그는","시작했다","이상 도시 프로젝트를 작업하는 것을","그런데 그것은 실현되지 않은 채로 남았다"],"main":{"S":"He","V":"began","O":"to work on an ideal city project","C":""},"gp":[{"t":"to work on","name":"to부정사 명사적 용법 (목적어)","n":"began의 목적어 역할"},{"t":", which would remain unfulfilled","name":"관계대명사 계속적 용법","n":"which = an ideal city project, 앞말을 보충 설명"},{"t":"remain unfulfilled","name":"2형식 동사 remain + 형용사 보어","n":"~한 상태로 남다"}],"ko":"그는 이상 도시 프로젝트를 작업하기 시작했지만, 그것은 결국 실현되지 못했다."},{"n":2,"pat":"가주어 It + 수동태 + 진주어 that절","br":"[S It] [V is widely believed] [S that the plague killed a third of the population].","kk":["(가주어)","널리 믿어진다","흑사병이 인구의 3분의 1을 죽였다는 것이"],"main":{"S":"It (진주어: that절)","V":"is widely believed","O":"","C":""},"gp":[{"t":"It is widely believed that","name":"가주어-진주어 + 수동태","n":"It은 가주어, that절이 진짜 주어 (사람들이 ~라고 널리 믿는다)"},{"t":"a third of the population","name":"분수 표현","n":"a third = 3분의 1"}],"ko":"흑사병이 인구의 3분의 1을 죽였다고 널리 알려져 있다."}]}\n\nRules: every word of the sentence must appear inside brackets exactly once, in the original order (punctuation may stay outside). Subordinate clauses, relative clauses and adverbial phrases are M unless they are the subject/object/complement. gp: 1-4 most important points; every "t" copied exactly. Now analyse:\n';
var GRV='You are a strict senior English grammar examiner. Below are sentences and a student-teacher analysis in JSON. Check every item carefully: Is the MAIN verb right (not a verb inside a subordinate clause)? Is the main subject right? Are the bracket roles (S V O IO DO C OC M CONJ) correct? Is the 형식 right? Are the grammar point names correct and the Korean explanations accurate? Fix every mistake. Return the full corrected JSON in exactly the same format (keep correct parts unchanged).\n';
function nrm(s){return String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'')}
var BUSYG={};
function parseBr(t,x){var ch=[],re=/\[(S|V|O|IO|DO|C|OC|M|CONJ)\s+([^\]]+)\]/g,m,kk=Array.isArray(x.kk)?x.kk:[];while((m=re.exec(String(x.br||'')))){ch.push({r:m[1],t:m[2].trim(),k:kk[ch.length]||''})}
 if(!ch.length&&Array.isArray(x.chunks))ch=x.chunks;return ch.length&&nrm(ch.map(function(c){return c.t}).join(''))===nrm(t)?ch:[]}
function gramClean(S,arr){return S.map(function(t,k){var x=arr.filter(function(y){return +y.n===k+1})[0]||arr[k]||{};
  var gp=(Array.isArray(x.gp)?x.gp:[]).filter(function(g){return g&&g.t&&t.indexOf(g.t)>=0});
  var mn=x.main||{};['S','V','O','C'].forEach(function(r){if(mn[r]&&t.indexOf(String(mn[r]).replace(/\s*\(.*\)\s*$/,''))<0)mn[r]=''});
  return {en:t,pat:x.pat||'',main:mn,chunks:parseBr(t,x),gp:gp,ko:x.ko||''}})}
async function gramOne(d,i){if(BUSYG[i])return;BUSYG[i]=1;if(TAB==='ana')render();var S=splitSent(d.paras[i]),list=S.map(function(t,k){return (k+1)+'. '+t}).join('\n');
 try{var j=await gem([{text:GRP+list}],{max:16384,models:GMOD,fast429:true,timeout:150000,temp:0,think:1536});
  var arr=(j&&Array.isArray(j.s))?j.s:[];if(!arr.length)throw new Error('AI 응답이 불완전해요. 다시 눌러 주세요');
  if(d._pro&&d._pro[i]){try{var v=await gem([{text:GRV+'SENTENCES:\n'+list+'\n\nANALYSIS:\n'+JSON.stringify({s:arr})}],{max:16384,models:GPRO,fast429:true,timeout:150000,temp:0});if(v&&Array.isArray(v.s)&&v.s.length===arr.length)arr=v.s}catch(e2){}}
  d.gr=d.gr||{};d.gr[i]={v:2,s:gramClean(S,arr)}}
 catch(e){d.gr=d.gr||{};d.gr[i]={err:errText(e)}}
 delete BUSYG[i];save();if(doc()===d&&!ov.hidden&&TAB==='ana')render()}
var GRRUN=false;
async function gramAll(d){if(GRRUN)return;if(!hasAI())return toast('먼저 API 키를 넣어 주세요');GRRUN=true;d.gr=d.gr||{};
 var all=d.paras.every(function(p,i){return d.gr[i]&&d.gr[i].v===2});var todo=[];d.paras.forEach(function(p,i){if(all||!(d.gr[i]&&d.gr[i].v===2))todo.push(i)});
 var dn=0;prog(0,'문단 '+todo.length+'개를 한꺼번에 문법 분석 중…');await Promise.all(todo.map(function(i){return gramOne(d,i).then(function(){dn++;prog(dn/todo.length,dn+' / '+todo.length+' 문단 끝')})}))
 GRRUN=false;prog(null);toast('구문 분석을 마쳤어요')}
function rAna(B,d){d.gr=d.gr||{};var n=d.paras.length,ok=0;d.paras.forEach(function(p,i){if(d.gr[i]&&d.gr[i].v===2)ok++});
 var h='<div class="rp-intro">문장마다 <b>주절의 주어·동사</b>를 먼저 찾고, 문장 형식과 핵심 문법을 번호로 표시해요. 사진을 읽자마자 모든 문단을 <b>한꺼번에</b> 분석해 둬요. 더 정확하게 보고 싶은 문단은 아래 <b>Pro로 한 번 더 검토</b>를 누르세요. 문장과 글자가 안 맞는 분석은 보여 주지 않아요.</div><div class="rp-bar"><button type="button" class="rp-b pri" data-a="gramall">'+(ok>=n?'모두 다시 분석':ok?'남은 문단 분석 ('+ok+'/'+n+')':'구문 분석 시작')+'</button></div><div class="rp-prog" id="rpProg" hidden><i></i><span></span></div>';
 d.paras.forEach(function(p,i){var g=d.gr[i];h+='<div class="rp-sec">문단 '+LET[i%26]+'</div>';
  if(!(g&&g.v===2)){h+='<article class="rp-p"><div class="rp-pt">'+esc(p)+'</div>'+(BUSYG[i]?'<div class="rp-wait"><i class="rp-spin"></i>문법 분석하는 중…</div>':g&&g.err?'<div class="rp-err">'+esc(g.err)+'<button type="button" class="rp-mini" data-a="gramone" data-i="'+i+'">'+icon('retry')+'다시</button></div>':'<button type="button" class="rp-b sm" data-a="gramone" data-i="'+i+'">이 문단 분석하기</button>')+'</article>';return}
  g.s.forEach(function(s,k){var mn=s.main||{};h+='<article class="rp-p"><div class="rp-en"><span class="rp-n">'+(k+1)+'</span><span>'+gpMark(s.en,s.gp)+'</span><button type="button" class="rp-mini" data-a="say" data-t="'+esc(s.en)+'">'+icon('spk')+'</button></div>'
   +(s.pat?'<div class="rp-pat">'+esc(s.pat)+'</div>':'')
   +((mn.S||mn.V)?'<div class="rp-main">'+['S','V','O','C'].filter(function(r){return mn[r]}).map(function(r){return '<span class="r-'+r+'"><u>'+ROLE[r]+'</u>'+esc(mn[r])+'</span>'}).join('')+'</div>':'')
   +((s.chunks||[]).length?'<div class="rp-chunks">'+s.chunks.map(function(c){var r=String(c.r||'M').toUpperCase();return '<div class="rp-ch r-'+esc(r)+'"><u>'+esc(ROLE[r]||r)+'</u><span>'+esc(c.t)+'</span>'+(c.k?'<em>'+esc(c.k)+'</em>':'')+'</div>'}).join('')+'</div>':'')
   +((s.gp||[]).length?'<div class="rp-gps">'+s.gp.map(function(x,j){return '<div class="rp-gp"><b>'+(CIRC[j]||j+1)+'</b><div><span class="rp-gpt">'+esc(x.t||'')+'</span>'+(x.name?'<span class="rp-gpn">'+esc(x.name)+'</span>':'')+'<p>'+esc(x.n||'')+'</p></div></div>'}).join('')+'</div>':'')
   +(s.ko?'<div class="rp-ko"><span class="rp-kol">해석</span>'+esc(s.ko)+'</div>':'')+'</article>'});h+='<button type="button" class="rp-mini pro" data-a="grampro" data-i="'+i+'">'+(d._pro&&d._pro[i]?'✓ Pro 검토 완료 · 다시':'이 문단 Gemini Pro로 한 번 더 검토')+'</button>'});
 B.innerHTML=h}

/* ================= 단어: 전체 누적 단어장 ================= */
var WV=lsg('jw.rp2.wv','doc');
var WDP='You are an IELTS vocabulary teacher for a Korean learner at band 5.5 who wants band 7+. From the passage below, list EVERY word, phrasal verb and collocation at IELTS band 5.5 or above (CEFR B2, C1, C2: academic, topic-specific or less common). NEVER include basic CEFR A1-B1 words (e.g. people, city, time, make, use, work, important, began, many, large, help, place). Do not skip any qualifying word; there is no maximum. Keep passage order.\nReturn JSON only: {"w":[{"w":"word or phrase exactly as in the passage","para":"paragraph letter","p":"품사","k":"한국어 뜻 (짧게)","syn":"1-2 IELTS paraphrase synonyms","ex":"the short phrase from the passage where it appears","lv":"B2|C1|C2","awl":true or false}]}\nPASSAGE:\n';
var WDB=false;async function wdRun(d){if(WDB)return;if(!hasAI())return toast('먼저 API 키를 넣어 주세요');WDB=true;if(TAB==='wd')render();
 try{var j=await gem([{text:WDP+d.paras.map(function(p,i){return LET[i%26]+'. '+p}).join('\n\n')}],{max:16384,think:0,timeout:150000});var L=(j&&Array.isArray(j.w))?j.w:[];if(!L.length)throw new Error('단어를 찾지 못했어요. 다시 눌러 주세요');
  d.wds={v:1,w:L.map(function(w){var pi=LET.indexOf(String(w.para||'').trim().toUpperCase().charAt(0));return Object.assign({},w,{para:pi<0?0:pi})})};save()}
 catch(e){toast('단어 정리 실패: '+errText(e))}
 WDB=false;if(TAB==='wd'&&doc()===d&&!ov.hidden)render()}
function docWords(d){if(d.wds&&d.wds.w)return d.wds.w;var L=[],seen={};d.paras.forEach(function(p,i){var a=d.pa[i];if(okA(a))(a.words||[]).forEach(function(w){var k=String(w.w||'').toLowerCase();if(k&&!seen[k]){seen[k]=1;L.push(Object.assign({para:i},w))}})});return L}
function allWords(){var M={},L=[];DB.docs.forEach(function(x){docWords(x).forEach(function(w){var k=String(w.w||'').toLowerCase();if(!k)return;if(M[k]){if(M[k].src.indexOf(x.title)<0)M[k].src.push(x.title);return}M[k]=Object.assign({src:[x.title]},w);L.push(M[k])})});return L}
function wordsHTML(L,showSrc){var c={all:L.length,u:0,k:0,n:0};L.forEach(function(w){var m=MK[String(w.w).toLowerCase()];if(m==='u')c.u++;else if(m==='k')c.k++;else c.n++});
 var h='<div class="wd-stat"><div><b>'+c.all+'</b><small>전체</small></div><div class="u"><b>'+c.u+'</b><small>몰라요</small></div><div class="k"><b>'+c.k+'</b><small>알아요</small></div><div><b>'+c.n+'</b><small>안 고름</small></div></div>';
 h+='<button type="button" class="rp-b pri wide" data-a="wcard" '+(c.u+c.n?'':'disabled')+'>카드로 외우기 (몰라요 + 안 고른 단어 '+(c.u+c.n)+'개)</button>';
 h+='<div class="rp-seg">'+[['all','전체'],['n','안 고름'],['u','몰라요'],['k','알아요']].map(function(f){return '<button type="button" data-a="wf" data-f="'+f[0]+'" class="'+(WF===f[0]?'on':'')+'">'+f[1]+'</button>'}).join('')+'</div>';
 L.filter(function(w){var m=MK[String(w.w).toLowerCase()]||'';return WF==='all'||(WF==='n'?!m:m===WF)}).forEach(function(w){var m=MK[String(w.w).toLowerCase()]||'';
  h+='<article class="rp-w'+(m?' m-'+m:'')+'"><button type="button" class="rp-say" data-a="say" data-t="'+esc(w.w)+'">'+icon('spk')+'</button><div class="rp-wt"><b>'+esc(w.w)+'</b>'+(w.lv?'<span class="lv lv-'+esc(w.lv)+'">'+esc(w.lv)+'</span>':'')+(w.awl?'<span class="awl">AWL</span>':'')+(w.p?'<small>'+esc(w.p)+'</small>':'')+'<small class="rp-wl">'+(showSrc?esc((w.src||[]).join(', ')):'문단 '+LET[(w.para||0)%26])+'</small><div class="rp-wk">'+esc(w.k||'')+'</div>'+(w.syn?'<div class="rp-wsyn">≈ '+esc(w.syn)+'</div>':'')+(w.ex?'<div class="rp-wex">'+esc(w.ex)+'</div>':'')+'</div><div class="rp-mk"><button type="button" data-a="mk" data-w="'+esc(w.w)+'" data-m="u" class="'+(m==='u'?'on':'')+'">몰라요</button><button type="button" data-a="mk" data-w="'+esc(w.w)+'" data-m="k" class="'+(m==='k'?'on':'')+'">알아요</button></div></article>'});return h}

function rWd(B,d){var h='<div class="rp-seg big">'+[['doc','이 본문'],['all','전체 단어장']].map(function(f){return '<button type="button" data-a="wv" data-v="'+f[0]+'" class="'+(WV===f[0]?'on':'')+'">'+f[1]+'</button>'}).join('')+'</div>';
 if(WV==='all'){var A=allWords();A.sort(function(a,b){return String(a.w).localeCompare(String(b.w))});h+=A.length?wordsHTML(A,true):'<div class="rp-empty sm"><p>아직 모인 단어가 없어요.</p></div>';B.innerHTML=h;return}
 var L=docWords(d);
 h+='<div class="rp-bar"><button type="button" class="rp-b" data-a="wdrun">'+(WDB?'<i class="rp-spin"></i> 단어 찾는 중…':d.wds?'단어 다시 찾기':'IELTS 5.5+ 단어 모두 찾기')+'</button></div>';
 h+=L.length?wordsHTML(L,false):'<div class="rp-empty sm"><p>'+(WDB?'본문 전체에서 IELTS 5.5 이상 단어를 모두 찾고 있어요…':'위 버튼을 누르면 본문 전체에서 IELTS 5.5 이상 단어를 빠짐없이 찾아요.')+'</p></div>';B.innerHTML=h;
 if(!d.wds&&!WDB&&hasAI()&&!d._wtry){d._wtry=1;wdRun(d)}}
/* 카드로 외우기 */
var WC=null;function wcOpen(){var d=doc(),L=(WV==='all'?allWords():docWords(d)).filter(function(w){return MK[String(w.w).toLowerCase()]!=='k'});if(!L.length)return;WC={L:L,i:0,flip:false,known:0};wcPaint()}
function wcPaint(){var c=document.getElementById('wcBox');if(!WC){if(c)c.remove();return}if(!c){c=document.createElement('div');c.id='wcBox';c.className='wc';ov.appendChild(c)}c.style.top=ov.style.top||'0px';
 if(WC.i>=WC.L.length){c.innerHTML='<div class="wc-card done"><span>✓</span><b>다 봤어요!</b><small>알아요 '+WC.known+'개 · 몰라요 '+(WC.L.length-WC.known)+'개</small><button type="button" class="rp-b pri wide" data-a="wcx">닫기</button></div>';return}
 var w=WC.L[WC.i];c.innerHTML='<div class="wc-top"><span>'+(WC.i+1)+' / '+WC.L.length+'</span><button type="button" data-a="wcx" aria-label="닫기">✕</button></div><div class="wc-card'+(WC.flip?' flip':'')+'" data-a="wcflip"><b>'+esc(w.w)+'</b>'+(WC.flip?'<div class="wc-k">'+esc(w.k||'')+'</div>'+(w.syn?'<div class="rp-wsyn">≈ '+esc(w.syn)+'</div>':'')+(w.ex?'<div class="rp-wex">'+esc(w.ex)+'</div>':''):'<small>눌러서 뜻 보기</small>')+'</div><div class="wc-btns"><button type="button" class="u" data-a="wcm" data-m="u">몰라요</button><button type="button" class="k" data-a="wcm" data-m="k">알아요</button></div>';
 if(!WC.flip)try{say(w.w)}catch(e){}}


/* ================= 낭독: 따라 말하기 + 하루 목표 + 스티커 달력 ================= */
var VCM=lsg('jw.rp2.vcm','sh');
var STK=['🌟','🌸','🍀','🐥','🍓','🌈','🦋','🍊','🐳','🌻','🎈','🧸','🍒','🐰','🌙','🍩'];
function today(){var t=new Date();return t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0')+'-'+String(t.getDate()).padStart(2,'0')}
function days(){return lsg('jw.rp2.days',{})}
function goal(){return lsg('jw.rp2.goal',10)}
function addRound(){var D=days(),k=today(),x=D[k]||{n:0};x.n++;x.g=goal();var hit=!x.st&&x.n>=x.g;if(hit){var dd=new Date();x.st=STK[(dd.getDate()*7+dd.getMonth()*3)%STK.length]}D[k]=x;lss('jw.rp2.days',D);
 if(hit)celebrate(x.st);else toast('1회 완료! 오늘 '+x.n+' / '+x.g+'회');var e=$('glBox');if(e)e.outerHTML=glHTML()}
function celebrate(st){var c=document.createElement('div');c.className='rp-cele';c.innerHTML='<div><span>'+st+'</span><b>오늘 목표 달성!</b><small>달력에 스티커를 붙였어요</small></div>';ov.appendChild(c);setTimeout(function(){c.classList.add('out')},2300);setTimeout(function(){c.remove()},2800)}
function glHTML(){var x=days()[today()]||{n:0},g=goal(),n=x.n,p=Math.min(1,n/g);
 return '<div class="gl" id="glBox"><div class="gl-ring" style="--p:'+(p*360)+'deg"><span>'+(x.st&&n>=g?x.st:n)+'</span></div><div class="gl-t"><b>오늘 '+n+' / '+g+'회</b><small>본문을 끝까지 한 번 = 1회</small><div class="gl-ch">'+[10,15,20].map(function(v){return '<button type="button" data-a="glset" data-v="'+v+'" class="'+(g===v?'on':'')+'">'+v+'회</button>'}).join('')+'</div></div><button type="button" class="gl-cal" data-a="glcal" aria-label="스티커 달력"><small>달력</small></button></div>'}
var CALM=null;
function calSheet(){var t=new Date();if(!CALM)CALM=[t.getFullYear(),t.getMonth()];var y=CALM[0],m=CALM[1],D=days(),first=new Date(y,m,1).getDay(),nd=new Date(y,m+1,0).getDate(),cnt=0;
 var h='<div class="cal-h"><button type="button" data-a="calmv" data-d="-1">‹</button><b>'+y+'년 '+(m+1)+'월</b><button type="button" data-a="calmv" data-d="1">›</button></div><div class="cal-g">'+['일','월','화','수','목','금','토'].map(function(w){return '<i>'+w+'</i>'}).join('');
 for(var k=0;k<first;k++)h+='<span></span>';
 for(var dd=1;dd<=nd;dd++){var key=y+'-'+String(m+1).padStart(2,'0')+'-'+String(dd).padStart(2,'0'),x=D[key],isT=key===today();if(x&&x.st)cnt++;
  h+='<span class="'+(isT?'t ':'')+(x&&x.st?'st':'')+'"><em>'+dd+'</em>'+(x&&x.st?'<b>'+x.st+'</b>':x&&x.n?'<small>'+x.n+'회</small>':'')+'</span>'}
 h+='</div><p class="cal-sum">이번 달 스티커 <b>'+cnt+'개</b></p>';$('rpSheetIn').innerHTML=h;$('rpSheet').hidden=false}
var SH={on:false,i:0,tok:0};
function shMul(){return lsg('jw.rp2.shmul',1.4)}function shRep(){return lsg('jw.rp2.shrep',1)}function shLoop(){return lsg('jw.rp2.shloop',true)}
function shSet(ph,ms){var st=$('shSt');if(st)st.textContent=ph==='listen'?'원어민 듣는 중…':ph==='speak'?'따라 말해 보세요':ph==='wait'?'목소리 준비 중…':'';var b=$('shBar');if(!b)return;var i=b.querySelector('i');if(ph==='speak'){b.classList.add('on');i.style.transition='none';i.style.width='0';void i.offsetWidth;i.style.transition='width '+ms+'ms linear';i.style.width='100%'}else{b.classList.remove('on')}}
function shStop(){SH.tok++;SH.on=false;stopSay()}
async function shRun(){var S=vcS();if(!S.length)return;var my=++SH.tok;SH.on=true;var L=vcList();if(L.indexOf(SH.i)<0)SH.i=L[0];render();
 while(true){for(var j=L.indexOf(SH.i);j>=0&&j<L.length;j++){SH.i=L[j];if(TAB==='vc')render();
   for(var r=0;r<shRep();r++){if(my!==SH.tok)return;shSet('listen');var ok=await say(S[SH.i]);if(my!==SH.tok)return;
    if(ok==='blocked'){SH.on=false;render();toast('아이폰이 소리를 막았어요. ▶를 한 번 더 눌러 주세요');return}
    var ms=Math.round((600+S[SH.i].split(/\s+/).length*420/RATE)*shMul());shSet('speak',ms);await zz(ms);if(my!==SH.tok)return}}
  addRound();SH.i=L[0];if(!shLoop()){SH.on=false;render();return}
  var x=days()[today()]||{n:0};if(x.n>=goal()&&!SH._past){SH._past=1;SH.on=false;render();return}}}
function rSh(B,d){var S=vcS(),n=S.length;if(SH.i>=n)SH.i=0;var i=SH.i;
 var dot=function(k,sz){if(k<0||k>=n)return '<i class="vc-d '+sz+' e"></i>';return '<i class="vc-d '+sz+(k===i?' cur':'')+'" data-a="shgo" data-k="'+k+'"></i>'};
 var L=vcList(),pos=L.indexOf(i);
 B.innerHTML='<div class="vc">'
 +'<div class="vc-dots">'+dot(i-2,'s')+dot(i-1,'m')+dot(i,'l')+dot(i+1,'m')+dot(i+2,'s')+'</div>'
 +'<div class="vc-cnt">'+(pos>=0?(pos+1)+' / '+L.length+' 문장':'')+'</div>'
 +'<div class="vc-s" data-a="shsay"><span>'+esc(S[i])+'</span></div>'
 +'<div class="vc-st"><span id="shSt">'+(SH.on?'':'▶를 누르면 듣고 → 따라 말하기를 끝까지 이어서 해요')+'</span><div class="sh-bar" id="shBar"><i></i></div></div>'
 +'<button type="button" class="sh-play'+(SH.on?' on':'')+'" data-a="shplay" aria-label="시작/멈춤">'+(SH.on?'<svg viewBox="0 0 24 24" width="34" height="34"><rect x="6" y="5" width="4" height="14" rx="1.3" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1.3" fill="currentColor"/></svg>':'<svg viewBox="0 0 24 24" width="36" height="36"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>')+'</button>'
 +'<div class="vc-row"><span>따라 말할 시간</span><div class="vc-seg sm">'+[[1,'짧게'],[1.4,'보통'],[1.9,'넉넉히']].map(function(x){return '<button type="button" data-a="shmul" data-v="'+x[0]+'" class="'+(shMul()===x[0]?'on':'')+'">'+x[1]+'</button>'}).join('')+'</div></div>'
 +'<div class="vc-row"><span>문장마다 반복</span><div class="vc-seg sm">'+[1,2,3].map(function(x){return '<button type="button" data-a="shrep" data-v="'+x+'" class="'+(shRep()===x?'on':'')+'">'+x+'번</button>'}).join('')+'</div></div>'
 +'<div class="vc-row"><span>읽기 속도</span><button type="button" data-a="vcrate" data-d="-1">−</button><b>'+RATE.toFixed(2).replace(/0$/,'')+'x</b><button type="button" data-a="vcrate" data-d="1">+</button></div>'
 +'<div class="vc-row"><span>목표까지 계속</span><button type="button" class="sw'+(shLoop()?' on':'')+'" data-a="shloop" aria-label="계속 반복"><i></i></button></div>'
 +'<div class="vc-opt"><button type="button" class="vc-chip g" data-a="vcpick">'+(VC.sel.length?'고른 문장 '+VC.sel.length+'개':'문장 고르기')+'</button></div>'
 +(VC.pick?'<div class="vc-grid">'+S.map(function(x,k){return '<button type="button" data-a="vcsel" data-k="'+k+'" class="'+(VC.sel.indexOf(k)>=0?'on':'')+'">'+(k+1)+'</button>'}).join('')+'<button type="button" data-a="vcselall" class="w">전체</button><button type="button" data-a="vcpickok" class="w ok">완료</button></div>':'')
 +'</div>'}
function shAct(a,b){
 if(a==='shplay'){if(SH.on){shStop();render()}else{SH._past=0;VC.pick=false;shRun()}return}
 if(a==='shgo'){var was=SH.on;shStop();SH.i=+b.dataset.k;render();if(was)shRun();return}
 if(a==='shsay'){if(SH.on)return;stopSay();say(vcS()[SH.i]);return}
 if(a==='shmul'){lss('jw.rp2.shmul',+b.dataset.v);render();return}
 if(a==='shrep'){lss('jw.rp2.shrep',+b.dataset.v);render();return}
 if(a==='shloop'){lss('jw.rp2.shloop',!shLoop());render();return}}
function glAct(a,b){
 if(a==='glset'){lss('jw.rp2.goal',+b.dataset.v);var D=days(),x=D[today()];if(x){x.g=+b.dataset.v;if(!x.st&&x.n>=x.g){x.st=STK[new Date().getDate()%STK.length];lss('jw.rp2.days',D);celebrate(x.st)}else lss('jw.rp2.days',D)}var e=$('glBox');if(e)e.outerHTML=glHTML();return}
 if(a==='glcal'){CALM=null;calSheet();return}
 if(a==='calmv'){var m=CALM[1]+(+b.dataset.d),y=CALM[0];if(m<0){m=11;y--}if(m>11){m=0;y++}CALM=[y,m];calSheet();return}}

/* ===== 패러프레이징 공부 모드: 질문의 단어·숙어를 본문에서 직접 찾기 ===== */
var PPM=lsg('jw.rp2.ppm','study'),PPS={i:0,cur:-1,sel:[],full:lsg('jw.rp2.ppfull',false),hint:{},msg:''};
function ppItems(d){return (d.pp&&d.pp.items)||[]}
function ppPairs(it){return (it.pairs||[]).map(function(x){return Array.isArray(x)?{q:x[0],p:x[1]}:x}).filter(function(x){return x&&x.q})}
function ppSt(d,ix){d.pp.st=d.pp.st||{};return d.pp.st[ix]=d.pp.st[ix]||{f:[],rv:false}}
function ppParaIx(d,it){var L=String(it.para||'').trim().toUpperCase().charAt(0),k=LET.indexOf(L);if(k>=0&&k<d.paras.length)return k;var ev=nrm(it.ev);for(var i=0;i<d.paras.length;i++)if(ev&&nrm(d.paras[i]).indexOf(ev.slice(0,40))>=0)return i;return -1}
function ppTokens(d,it){var out=[],pis=[];var pi=ppParaIx(d,it);if(PPS.full||pi<0){d.paras.forEach(function(p,i){pis.push(i)})}else pis=[pi];
 pis.forEach(function(i){var p=d.paras[i];p.split(/\s+/).filter(Boolean).forEach(function(w){out.push({w:w,p:i})})});return out}
function ppSpan(T,phrase){var P=String(phrase||'').split(/\s+/).map(cw).filter(Boolean);if(!P.length)return null;
 for(var i=0;i+P.length<=T.length;i++){var ok=true;for(var j=0;j<P.length;j++)if(cw(T[i+j].w)!==P[j]){ok=false;break}if(ok){var r=[];for(j=0;j<P.length;j++)r.push(i+j);return r}}
 /* 부분 일치: 핵심 단어가 가장 많이 겹치는 구간 */
 var best=null,bs=0;for(i=0;i<T.length;i++){var hit=[];for(j=i;j<Math.min(T.length,i+P.length+3);j++)if(P.indexOf(cw(T[j].w))>=0)hit.push(j);if(hit.length>bs){bs=hit.length;best=hit}}return bs>=Math.ceil(P.length*0.6)?best:null}
function ppQHTML(it,P,st){var s=esc(it.q||'');P.forEach(function(x,k){var e=esc(x.q).replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),f=st.f.indexOf(k)>=0||st.rv,cls='ppt'+(f?' f c'+(k%5):'')+(PPS.cur===k&&!f?' cur':'');
  try{s=s.replace(new RegExp('(^|[^\\w>])('+e+')(?![\\w<])','i'),'$1<span class="'+cls+'" data-a="ppt" data-k="'+k+'">$2<sup>'+(k+1)+'</sup></span>')}catch(_){}});return s}
function rPPStudy(B,d){var I=ppItems(d);if(PPS.i>=I.length)PPS.i=0;var ix=PPS.i,it=I[ix],P=ppPairs(it),st=ppSt(d,ix),T=ppTokens(d,it);P.forEach(function(x,k){if(!x.p&&st.f.indexOf(k)<0)st.f.push(k)});
 if(PPS.cur<0||st.f.indexOf(PPS.cur)>=0){PPS.cur=-1;for(var k=0;k<P.length;k++)if(st.f.indexOf(k)<0){PPS.cur=k;break}}
 var spans=P.map(function(x){return ppSpan(T,x.p)}),mark={};P.forEach(function(x,k){if((st.f.indexOf(k)>=0||st.rv)&&spans[k])spans[k].forEach(function(t){mark[t]=k})});
 var all=st.rv||P.every(function(x,k){return st.f.indexOf(k)>=0}),cur=P[PPS.cur];
 var h='<div class="pps-nav"><button type="button" data-a="ppsmv" data-d="-1" '+(ix?'':'disabled')+'>‹</button><b>문제 '+esc(it.no||ix+1)+'<small>'+(ix+1)+' / '+I.length+'</small></b><button type="button" data-a="ppsmv" data-d="1" '+(ix<I.length-1?'':'disabled')+'>›</button></div>';
 h+='<article class="rp-pp pps"><div class="pps-prog"><span>찾은 표현</span><b>'+st.f.length+' / '+P.length+'</b><div class="pps-bar"><i style="width:'+(P.length?st.f.length/P.length*100:0)+'%"></i></div></div>';
 h+=qtypeHTML(it)+'<div class="rp-ppr"><span class="rp-tag q">문제</span><div class="pps-q">'+ppQHTML(it,P,st)+'</div></div>';
 if(!all&&cur){h+='<div class="pps-ask">밑줄 친 <b class="c'+(PPS.cur%5)+'">'+esc(cur.q)+'</b> 와 같은 뜻의 말을 아래 본문에서 찾아 <b>단어를 눌러</b> 고르세요.</div>';
  var hl=PPS.hint[ix+'_'+PPS.cur]||0;if(hl)h+='<div class="pps-hint">'+(cur.type?'<b>'+esc(cur.type)+'</b> · ':'')+esc(cur.k||'')+(hl>1&&cur.p?' · 첫 단어: <b>'+esc(cur.p.split(/\s+/)[0])+'</b>':'')+'</div>'}
 if(PPS.msg)h+='<div class="pps-msg '+(PPS.msg.charAt(0)==='✓'?'ok':'no')+'">'+esc(PPS.msg)+'</div>';
 var lastP=-1;h+='<div class="pps-pass">';T.forEach(function(t,j){if(t.p!==lastP){if(lastP>=0)h+='</p>';h+='<p><span class="rp-lab sm">'+LET[t.p%26]+'</span> ';lastP=t.p}var m=mark[j];h+='<span class="ppw'+(m!=null?' f c'+(m%5):'')+(PPS.sel.indexOf(j)>=0?' sel':'')+'" data-a="ppw" data-j="'+j+'">'+esc(t.w)+'</span> '});h+='</p></div>';
 h+='<label class="pps-full"><input type="checkbox" data-a="ppfull" '+(PPS.full?'checked':'')+'> 전체 본문에서 찾기 (어렵게)</label>';
 if(!all)h+='<div class="pps-btns"><button type="button" class="rp-b pri" data-a="ppchk">확인</button><button type="button" class="rp-b" data-a="pphint">힌트</button><button type="button" class="rp-b" data-a="ppskip">정답 보기</button></div>';
 else{h+='<div class="rp-pairs">'+P.map(function(x,k){return '<div class="rp-pr"><span class="rp-no c'+(k%5)+'">'+(k+1)+'</span><div class="rp-prm"><span class="rp-pq c'+(k%5)+'">'+esc(x.q)+'</span><i>⇄</i><span class="rp-pp2 c'+(k%5)+'">'+esc(x.p)+'</span></div><div class="rp-prs">'+(x.role?'<span class="rp-ro">'+esc(x.role)+'</span>':'')+(x.type?'<span class="rp-ty">'+esc(x.type)+'</span>':'')+esc(x.k||'')+'</div></div>'}).join('')+'</div>';
  h+=(st.ans?'<div class="pps-ans"><span class="rp-ans">정답 '+esc(it.a||'')+'</span>'+(it.why?'<p class="rp-why">'+esc(it.why)+'</p>':'')+'</div>':'<button type="button" class="rp-b pri wide" data-a="ppans">'+(st.rv?'':'다 찾았어요! ')+'정답 확인</button>');
  if(ix<I.length-1)h+='<button type="button" class="rp-b wide" data-a="ppsmv" data-d="1">다음 문제 →</button>';
  h+='<button type="button" class="rp-mini pps-reset" data-a="ppreset">이 문제 다시 풀기</button>'}
 h+='</article>';B.insertAdjacentHTML('beforeend',h)}
function ppStudyAct(a,b){var d=doc();if(!d||!d.pp||!d.pp.items)return;var ix=PPS.i,it=ppItems(d)[ix],P=ppPairs(it),st=ppSt(d,ix);
 if(a==='ppsmv'){PPS.i=Math.max(0,Math.min(ppItems(d).length-1,ix+(+b.dataset.d)));PPS.cur=-1;PPS.sel=[];PPS.msg='';render();$('rpBody').scrollTop=0;return}
 if(a==='ppt'){var k=+b.dataset.k;if(st.f.indexOf(k)<0){PPS.cur=k;PPS.sel=[];PPS.msg='';render()}return}
 if(a==='ppw'){var j=+b.dataset.j,q=PPS.sel.indexOf(j);if(q>=0)PPS.sel.splice(q,1);else PPS.sel.push(j);b.classList.toggle('sel');return}
 if(a==='ppfull'){PPS.full=!PPS.full;lss('jw.rp2.ppfull',PPS.full);PPS.sel=[];render();return}
 if(a==='pphint'){var hk=ix+'_'+PPS.cur;PPS.hint[hk]=Math.min(2,(PPS.hint[hk]||0)+1);render();return}
 if(a==='ppskip'){st.rv=true;save();PPS.msg='';render();return}
 if(a==='ppans'){st.ans=true;save();render();return}
 if(a==='ppreset'){d.pp.st[ix]={f:[],rv:false};save();PPS.cur=-1;PPS.sel=[];PPS.msg='';render();return}
 if(a==='ppchk'){var cur=P[PPS.cur];if(!cur)return;if(!PPS.sel.length){PPS.msg='✗ 본문에서 단어를 먼저 눌러 고르세요';render();return}
  var T=ppTokens(d,it),sp=ppSpan(T,cur.p);var ok;
  if(!sp)ok=true;else{var hit=PPS.sel.filter(function(j){return sp.indexOf(j)>=0}).length,extra=PPS.sel.length-hit;ok=hit>=Math.ceil(sp.length*0.6)&&extra<=Math.max(1,Math.floor(sp.length/2))}
  if(ok){st.f.push(PPS.cur);save();PPS.msg='✓ 맞아요! '+cur.q+' ⇄ '+cur.p+(cur.type?' ('+cur.type+')':'');PPS.sel=[];PPS.cur=-1}
  else{PPS.msg='✗ 아직 아니에요. 다시 찾아보거나 힌트를 눌러 보세요';}
  render();return}}

/* ================= 본문 한눈에 보기 (요약·해석·구문·단어·패러프레이징을 본문 위에) ================= */
function ovGet(){return Object.assign({sum:true,ko:true,gr:false,wd:true,pp:true,rd:false},lsg('jw.rp2.ov',{}))}
function ovSentKo(d,i,k,t){var g=d.gr&&d.gr[i];if(g&&g.v===2&&g.s[k]&&g.s[k].en===t&&g.s[k].ko)return g.s[k].ko;var a=d.pa[i];if(okA(a)){for(var j=0;j<(a.sents||[]).length;j++)if(nrm(a.sents[j].en)===nrm(t)&&a.sents[j].ko)return a.sents[j].ko}var kt=d.kr&&d.kr.t;return kt?kt[(i+1)+'.'+(k+1)]||'':''}
function ovSentHTML(d,i,k,t,O,WL,PL){var W=t.split(/\s+/).filter(Boolean),N=W.length,C=W.map(cw),role=new Array(N),gl=new Array(N),pt=new Array(N),j,q;
 if(O.gr){var g=d.gr&&d.gr[i],s=g&&g.v===2&&g.s[k];if(s&&s.en===t&&(s.chunks||[]).length){var pos=0;s.chunks.forEach(function(c){var n=String(c.t).split(/\s+/).filter(Boolean).length;for(q=0;q<n&&pos<N;q++,pos++)role[pos]=String(c.r||'M').toUpperCase()})}}
 if(O.wd)WL.forEach(function(w){for(j=0;j+w.P.length<=N;j++){var ok=true;for(q=0;q<w.P.length;q++)if(C[j+q]!==w.P[q]||gl[j+q]){ok=false;break}if(ok){for(q=0;q<w.P.length;q++)gl[j+q]={k:q===w.P.length-1?w.k:'',first:q===0,last:q===w.P.length-1}}}});
 if(O.pp)PL.forEach(function(x){for(j=0;j+x.P.length<=N;j++){var ok=true;for(q=0;q<x.P.length;q++)if(C[j+q]!==x.P[q]){ok=false;break}if(ok){for(q=0;q<x.P.length;q++)pt[j+q]={c:x.c,no:q===x.P.length-1?x.no:''};break}}});
 var h='',cur=null;
 for(j=0;j<N;j++){var r=role[j]||null;
  if(j===0){if(r)h+='<span class="ovc r-'+r+'"><u>'+(ROLE[r]||r)+'</u>';cur=r}
  else if(r!==cur){if(cur)h+='</span>';h+=' ';if(r)h+='<span class="ovc r-'+r+'"><u>'+(ROLE[r]||r)+'</u>';cur=r}
  else h+=' ';
  var w='<span class="fl-w">'+esc(W[j])+'</span>';if(pt[j])w='<mark class="ovp c'+pt[j].c+'">'+w+(pt[j].no?'<sup>Q'+esc(pt[j].no)+'</sup>':'')+'</mark>';
  if(gl[j])w='<span class="ovw'+(gl[j].k?' has':'')+'">'+w+(gl[j].k?'<small>'+esc(gl[j].k)+'</small>':'')+'</span>';
  h+=w}
 if(cur)h+='</span>';
 var ko=O.ko?ovSentKo(d,i,k,t):'',gx='';
 if(O.gr){var g2=d.gr&&d.gr[i],s2=g2&&g2.v===2&&g2.s[k];if(s2&&s2.en===t&&(s2.pat||(s2.gp||[]).length))gx='<div class="ovg">'+(s2.pat?'<b>'+esc(s2.pat)+'</b>':'')+(s2.gp||[]).map(function(x){return '<span>'+esc(x.name||'')+' · <i>'+esc(x.t)+'</i></span>'}).join('')+'</div>'}
 var gi=gIdx(d,i,k),RR=VC.res[gi];return '<span class="rp-s ovs fl-s" data-i="'+i+'" data-k="'+k+'" data-p="'+i+'" data-s="'+k+'" data-g="'+gi+'">'+(RR?'<span class="fl-sc'+(RR.score>=70?' ok':'')+'">'+RR.score+'점</span>':'')+h+'</span>'+(ko?'<span class="ovk">'+esc(ko)+'</span>':'')+gx}
function ovLinks(d,O,has){var L=[];if(O.sum)L.push(['sum','요약 연습']);if(O.gr)L.push(['ana','구문 자세히']);if(O.wd)L.push(['wd','단어장']);if(O.pp&&d.qs&&d.qs.length)L.push(['pp','패러프레이징 공부']);if(O.rd)L.push(['cal','스티커 달력']);
 return L.map(function(x){return '<button type="button" class="lk" data-a="'+(x[0]==='cal'?'glcal':'gotab')+'" data-t="'+x[0]+'">'+x[1]+' ›</button>'}).join('')}
function ovBar(d){var O=ovGet(),has={sum:d.paras.some(function(p,i){return okA(d.pa[i])}),ko:d.paras.some(function(p,i){return okA(d.pa[i])||(d.gr&&d.gr[i]&&d.gr[i].v===2)}),gr:d.paras.some(function(p,i){return d.gr&&d.gr[i]&&d.gr[i].v===2}),wd:d.paras.some(function(p,i){return okA(d.pa[i])}),pp:!!(d.pp&&d.pp.items)};
 return '<div class="ovbar">'+[['rd','낭독'],['sum','요약'],['ko','해석'],['gr','구문'],['wd','단어'],['pp','패러프레이징']].map(function(x){return '<button type="button" data-a="ovt" data-k="'+x[0]+'" class="'+(O[x[0]]?'on':'')+(x[0]==='rd'||has[x[0]]?'':' no')+'">'+x[1]+'</button>'}).join('')+(O.sum&&has.sum?'<button type="button" class="lk" data-a="slangc">요약 '+({en:'EN',ko:'한',both:'EN+한'}[sumLang()])+' ⇄</button>':'')+ovLinks(d,O,has)+'</div>'}
function ovAct(b){var d=doc(),O=ovGet(),k=b.dataset.k;O[k]=!O[k];lss('jw.rp2.ov',O);if(k==='rd'){if(!O.rd)flStop();else toast('▶는 끝까지 자동으로 읽고, 문장을 누르면 그 문장만 읽어요');render();return}
 if(O[k]&&d){var need={sum:!d.paras.some(function(p,i){return okA(d.pa[i])}),wd:!d.paras.some(function(p,i){return okA(d.pa[i])}),ko:!d.paras.some(function(p,i){return okA(d.pa[i])}),gr:!d.paras.some(function(p,i){return d.gr&&d.gr[i]&&d.gr[i].v===2}),pp:!(d.pp&&d.pp.items)&&d.qs&&d.qs.length};
  if(need[k]){if(!hasAI()){toast('먼저 API 키를 넣어 주세요')}else{toast('분석을 시작했어요. 끝나는 대로 본문에 표시돼요');if(k==='gr')gramAll(d).then(function(){if(TAB==='txt')render()});else if(k==='pp')ppRun(d);else anaAll(d).then(function(){if(TAB==='txt')render()})}}}
 render()}

/* ================= IELTS 실전 요소: 타이머 · 문제 유형 전략 · 단어 수 제한 ================= */
var QTIP={'TFNG':'TRUE=본문과 같은 뜻 · FALSE=본문과 반대 · NOT GIVEN=본문에 없음. 내 상식으로 판단하지 말고 본문만 봐요.','YNNG':'작가의 의견·주장을 묻는 문제예요. YES=작가 생각과 같음 · NO=반대 · NOT GIVEN=작가가 말하지 않음.','제목 고르기':'문단의 첫·마지막 문장과 요약 메모로 주제를 잡아요. 예시에 나온 단어가 들어간 제목은 함정일 때가 많아요.','정보 찾기':'답이 문단 순서대로 나오지 않아요. 문제의 핵심어를 바꿔 쓴 말(패러프레이징)을 본문 전체에서 찾아요.','문장 완성':'단어 수 제한을 꼭 지키고, 본문의 단어를 철자 그대로 옮겨요. 빈칸 앞뒤 문법(품사·단수/복수)이 맞는지 확인해요.','요약 완성':'요약문은 본문의 한 부분을 순서대로 바꿔 쓴 거예요. 첫 빈칸 위치를 찾으면 나머지는 그 근처에 있어요.','표·도표 완성':'표 제목과 칸 이름으로 본문 위치를 찾고, 단어 수 제한과 철자를 지켜요.','객관식':'보기마다 본문 근거를 확인해요. 본문 단어가 그대로 나온 보기는 오히려 함정일 수 있어요.','짝짓기':'사람·이론 이름을 먼저 본문에서 표시하고, 그 주변의 패러프레이징을 비교해요.','단답형':'질문의 의문사(who/what/when)에 맞는 말을 단어 수 제한 안에서 그대로 옮겨요.'};
function qtypeHTML(it){var q=String(it.qtype||'').trim();if(!q)return '';var key=Object.keys(QTIP).filter(function(k){return q.toUpperCase().indexOf(k.toUpperCase())>=0})[0];
 var lim='';if(it.limit&&it.a){var n=String(it.a).trim().split(/\s+/).filter(Boolean).length,m=(String(it.limit).match(/\b(ONE|TWO|THREE|FOUR|\d)\b/i)||[])[1],mx={ONE:1,TWO:2,THREE:3,FOUR:4}[String(m||'').toUpperCase()]||+m||0;lim='<span class="qt-lim'+(mx&&n>mx?' bad':'')+'">'+esc(it.limit)+(mx?' · 정답 '+n+'단어 '+(n<=mx?'✓':'✗'):'')+'</span>'}
 return '<div class="qt"><span class="qt-t">'+esc(q)+'</span>'+lim+(key?'<p>'+esc(QTIP[key])+'</p>':'')+'</div>'}
var TM={left:lsg('jw.rp2.tmset',20)*60,on:false,iv:0};
function tmText(){var m=Math.floor(TM.left/60),s=TM.left%60;return ''+m+':'+String(s).padStart(2,'0')}
function tmPaint(){var e=$('rpTimer');if(e){e.textContent=tmText();e.classList.toggle('on',TM.on);e.classList.toggle('low',TM.left<=180)}}
function tmToggle(){if(TM.on){TM.on=false;clearInterval(TM.iv)}else{if(TM.left<=0)TM.left=lsg('jw.rp2.tmset',20)*60;TM.on=true;TM.iv=setInterval(function(){TM.left--;if(TM.left<=0){TM.left=0;TM.on=false;clearInterval(TM.iv);toast('시간 끝! 실제 시험에서는 지문 하나에 20분이에요')}tmPaint()},1000)}tmPaint()}


/* 본문 위주: 아래로 내리면 위쪽 메뉴를 숨기고, 위로 올리면 다시 보여 줌 */
(function(){var last=0,busy=false;var B=document.getElementById('rpBody');B.addEventListener('scroll',function(){if(busy)return;var y=B.scrollTop,dy=y-last;if(Math.abs(dy)<10)return;last=y;var f=ov.classList.contains('rp-focus');
 if(dy>0&&y>90&&!f){busy=true;ov.classList.add('rp-focus');ov.style.top='0px';setTimeout(function(){busy=false;last=B.scrollTop},250)}
 else if((dy<0||y<40)&&f){busy=true;ov.classList.remove('rp-focus');placeTop();setTimeout(function(){busy=false;last=B.scrollTop},250)}},{passive:true})})();
/* ===================== Reading+ v3: 앱 구조 (목록 → 지문 · 아래 탭 5개) ===================== */
var V3={scr:lsg('jw.rp3.scr','lib'),tab:lsg('jw.rp3.tab','read'),rm:lsg('jw.rp3.rm','orig')};
function v3save(){lss('jw.rp3.scr',V3.scr);lss('jw.rp3.tab',V3.tab);lss('jw.rp3.rm',V3.rm)}
var TABS3_ALL=[['read','읽기','<path d="M4 5.5C6.5 4.5 9.5 4.5 12 6c2.5-1.5 5.5-1.5 8-.5V19c-2.5-1-5.5-1-8 .5-2.5-1.5-5.5-1.5-8-.5z"/><path d="M12 6v13.5"/>'],['listen','듣기','<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3.5" y="13.5" width="4" height="6" rx="1.5"/><rect x="16.5" y="13.5" width="4" height="6" rx="1.5"/>'],['words','단어','<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9h8M8 13h5"/>'],['para','패러프레이징','<path d="M4 8h12l-3-3M20 16H8l3 3"/>'],['test','시험','<path d="M9 4h6l1 2h3v14H5V6h3z"/><path d="M9 12l2 2 4-4"/>']];
var TABS3=TABS3_ALL.filter(function(t){return ['read','listen','test'].indexOf(t[0])>=0});
(function(){var nav=document.createElement('nav');nav.id='rpTab3';nav.className='tb3';nav.innerHTML=TABS3.map(function(t){return '<button type="button" data-a="t3" data-t="'+t[0]+'"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+t[2]+'</svg><span>'+t[1]+'</span></button>'}).join('');ov.appendChild(nav);
 var h=ov.querySelector('.rp-h'),bk=document.createElement('button');bk.type='button';bk.id='rpBack3';bk.className='rp-back3';bk.setAttribute('data-a','lib3');bk.innerHTML='‹ 목록';h.insertBefore(bk,h.firstChild)})();
function v3TabSync(){TAB=V3.tab==='read'?'txt':V3.tab==='listen'?(V3.dict?'dict':'vc'):V3.tab==='words'?'wd':V3.tab==='para'?'pp':'test'}
function render(){var d=doc();if(!d)V3.scr='lib';var lib=V3.scr==='lib';ov.classList.toggle('v3-lib',lib);ov.classList.add('v3');
 $('rpTitle').textContent=lib?'Reading+':d.title;$('rpKey').hidden=hasAI();try{hdrVoice();tmPaint()}catch(e){}
 [].forEach.call(ov.querySelectorAll('#rpTab3 button'),function(b){b.classList.toggle('on',b.dataset.t===V3.tab||(b.dataset.t==='read'&&(V3.tab==='words'||V3.tab==='para')))});
 var B=$('rpBody'),dk=$('flDock');if(dk)dk.hidden=lib||V3.tab!=='listen'||!!V3.dict;
 try{if(lib){TAB='lib';rLib(B)}else{if(V3.tab==='read'&&(V3.rm==='gr'||V3.rm==='sum'||V3.rm==='ko'))V3.rm='orig';v3TabSync();({read:rRead,listen:rListen,words:rWords3,para:rPP,test:rTest}[V3.tab]||rRead)(B,d);if(V3.tab==='words'||V3.tab==='para')B.insertAdjacentHTML('afterbegin','<div class="rp-backrow"><button type="button" class="rp-back" data-a="go3" data-t="read">‹ 읽기</button><b>'+(V3.tab==='words'?'단어 외우기':'패러프레이징 직접 찾기')+'</b></div>')}}
 catch(e){try{console.error(e)}catch(_){}B.innerHTML='<div class="rp-err">화면을 그리다 문제가 생겼어요. 아래 탭을 다시 눌러 주세요.<br><small>'+esc(e&&e.message)+'</small></div>'}}
/* --- 목록 --- */
function rLib(B){var h='<div class="lib3-hero"><button type="button" class="rp-b pri wide" data-a="camsheet">'+icon('cam')+'<span>새 지문 넣기</span></button><p class="rp-note">지문과 문제 사진을 한 번에 15장까지 올릴 수 있어요.</p></div>';
 if(!DB.docs.length)h+='<div class="rp-empty sm"><p>아직 저장한 지문이 없어요.</p></div>';
 h+=DB.docs.map(function(x){var nw=(x.wds&&x.wds.w?x.wds.w.length:0),nq=(x.pp&&x.pp.items?x.pp.items.length:0),T=x.test;return '<div class="lib3-c"><button type="button" class="lib3-m" data-a="open3" data-id="'+x.id+'"><b>'+esc(x.title)+'</b><small>'+fmtDate(x.date)+' · 문단 '+x.paras.length+'개'+(nw?' · 단어 '+nw:'')+(nq?' · 문제 '+nq:'')+(T&&T.sub?' · 시험 '+T.score+'/'+T.total:'')+'</small></button><button type="button" class="rp-mini" data-a="libren" data-id="'+x.id+'">이름</button><button type="button" class="rp-mini del" data-a="libdel" data-id="'+x.id+'">삭제</button></div>'}).join('');
 h+='<div class="rp-keys">'+'<button type="button" class="rp-mini" data-a="gkey">Gemini 키 '+(gkey()?'✓':'넣기')+'</button><button type="button" class="rp-mini" data-a="ckey">Claude 키 '+(ckey()?'✓':'넣기')+'</button><small>Gemini가 안 될 때 Claude가 대신 분석해요</small></div>';B.innerHTML=h}
/* --- 읽기 --- */
/* --- 읽기: 본문 위에 해석·요약·단어·패러프레이징을 켜고 끄기 --- */
function rdOv(){return Object.assign({ko:false,sum:false,wd:false,pp:false,q:false},lsg('jw.rp3.ov',{}))}
function ovWords(d,i){var M={};docWords(d).forEach(function(w){if(w.para!=null&&+w.para!==i&&d.wds)return;var P=String(w.w||'').split(/\s+/).map(cw).filter(Boolean);if(P.length&&w.k)M[P.join(' ')]={P:P,k:w.k}});var a=d.pa[i];if(okA(a))(a.words||[]).forEach(function(w){var P=String(w.w||'').split(/\s+/).map(cw).filter(Boolean);if(P.length&&w.k&&!M[P.join(' ')])M[P.join(' ')]={P:P,k:w.k}});return Object.keys(M).map(function(k){return M[k]}).sort(function(a,b){return b.P.length-a.P.length})}
function ovPP(d){var out=[];((d.pp&&d.pp.items)||[]).forEach(function(it,n){ppPairs(it).forEach(function(x,k){if(!x.p)return;var P=String(x.p).split(/\s+/).map(cw).filter(Boolean);if(P.length)out.push({P:P,no:(it.no||n+1)+'·'+(k+1),c:k%5})})});return out}
function ppCard(it){var P=ppPairs(it);return '<div class="ppc3"><div class="ppc3-h"><b>Q'+esc(it.no||'')+'</b>'+(it.qtype?'<span>'+esc(it.qtype)+'</span>':'')+(it.a?'<em>정답 '+esc(it.a)+'</em>':'')+'</div><p>'+pmark(it.q,P,'q')+'</p>'
 +'<div class="ppc3-l">'+P.map(function(x,k){return '<div><i class="rp-no c'+(k%5)+'">'+(k+1)+'</i><span class="rp-pq c'+(k%5)+'">'+esc(x.q)+'</span><b>⇄</b><span class="'+(x.p?'rp-pp2 c'+(k%5):'ppc3-none')+'">'+esc(x.p||'본문에 없음')+'</span><small>'+(x.role?esc(x.role)+' · ':'')+(x.type?esc(x.type)+' · ':'')+esc(x.k||'')+'</small></div>'}).join('')+'</div></div>'}
function rRead(B,d){var O=rdOv(),need=[];
 var has={ko:d.paras.some(function(p,i){return okA(d.pa[i])||(d.gr&&d.gr[i]&&d.gr[i].v===2)})||!!(d.kr&&Object.keys(d.kr.t||{}).length),sum:d.paras.some(function(p,i){return okA(d.pa[i])}),wd:!!(d.wds&&d.wds.w&&d.wds.w.length)||d.paras.some(function(p,i){return okA(d.pa[i])&&(d.pa[i].words||[]).length}),pp:!!(d.pp&&d.pp.items&&d.pp.v2)};
 var h='<div class="ch3">'+[['ko','해석'],['sum','요약'],['wd','단어'],['pp','패러프레이징'],['q','문제 풀기']].map(function(x){return '<button type="button" data-a="rdt" data-k="'+x[0]+'" class="'+(O[x[0]]?'on':'')+'">'+x[1]+'</button>'}).join('')+'</div>';
 var L=[];if(O.sum&&has.sum)L.push('<button type="button" data-a="slangc">요약 '+({en:'EN',ko:'한',both:'EN+한'}[sumLang()])+' ⇄</button>');if(O.wd&&has.wd)L.push('<button type="button" data-a="wcard">카드로 외우기</button><button type="button" data-a="wquiz">뜻 맞히기 퀴즈</button>');
 if(L.length)h+='<div class="ln3">'+L.join('')+'</div>';
 var wait=[];if(O.ko&&!has.ko)wait.push('해석');if(O.sum&&!has.sum)wait.push('요약');if(O.wd&&!has.wd)wait.push('단어');if(O.pp&&!has.pp)wait.push(d.qs&&d.qs.length?'패러프레이징':'');
 wait=wait.filter(Boolean);if(wait.length)h+='<div class="rp-wait"><i class="rp-spin"></i>'+wait.join('·')+' 준비 중… 끝나면 본문에 바로 나타나요</div>';
 if(O.pp&&!(d.qs&&d.qs.length))h+='<div class="rp-note">패러프레이징은 문제가 있어야 해요. 위쪽 사진 단추에서 문제 사진을 더해 주세요.</div>';
 var OO={ko:O.ko,gr:false,wd:O.wd,pp:O.pp},PL=O.pp?ovPP(d):[],I=O.pp?ppItems(d):[],byP={};I.forEach(function(it){var k=ppParaIx(d,it);(byP[k<0?d.paras.length-1:k]=byP[k<0?d.paras.length-1:k]||[]).push(it)});
 d.paras.forEach(function(p,i){var a=d.pa[i],WL=O.wd?ovWords(d,i):[];h+='<article class="rp-p rd3"><div class="rd3-h"><span class="rp-lab">'+LET[i%26]+'</span>'+(O.sum&&okA(a)&&a.h?'<b class="rp-hd">'+esc(a.h)+'</b>':'')+'</div>'+(O.sum&&okA(a)?memoHTML(a,'ovm'):'')+'<div class="ovt">'+splitSent(p).map(function(s,k){return ovSentHTML(d,i,k,s,OO,WL,PL)}).join(' ')+'</div>'+((byP[i]||[]).map(ppCard).join(''))+'</article>'});
 if(d.qs&&d.qs.length)h+='<details class="rp-edit"><summary>문제 보기 ('+d.qs.length+'세트)</summary>'+d.qs.map(function(q){var ls=q.split('\n');return '<div class="rp-q"><b class="rp-qh">'+esc(ls[0])+'</b><br>'+esc(ls.slice(1).join('\n')).replace(/\n/g,'<br>')+'</div>'}).join('')+'</details>';
 h+='<details class="rp-edit"><summary>본문 글자 고치기</summary><textarea id="rpEditT" rows="10">'+esc(d.paras.join('\n\n'))+'</textarea><p class="rp-note">문단 사이는 빈 줄로 나눠요.</p><button type="button" class="rp-b pri" data-a="saveedit">저장</button></details>';
 B.innerHTML=h;
 if(hasAI()){if(O.ko&&!has.ko&&!KRT[d.id])krRun(d);if(O.sum&&!has.sum&&!ANARUN)anaAll(d).then(function(){if(V3.tab==='read')render()});if(O.wd&&!has.wd&&!WDB&&!d._wtry){d._wtry=1;wdRun(d).then(function(){if(V3.tab==='read')render()})}if(O.pp&&!has.pp&&d.qs&&d.qs.length&&!BUSY.pp&&!d._pptry2){d._pptry2=1;ppRun(d).then(function(){if(V3.tab==='read')render()})}}}

/* --- 듣기 (전체 낭독 + 받아쓰기) --- */
function rListen(B,d){if(V3.dict)return rDict(B,d);B.innerHTML='<div class="ls3-top">'+glHTML()+'<button type="button" class="rp-b wide" data-a="dict3">받아쓰기 연습</button></div><div id="vcIn"></div>';rFl($('vcIn'),d)}
var DC={i:0};
function rDict(B,d){var S=vcS(),n=S.length;if(DC.i>=n)DC.i=0;var R=DC.res;
 var h='<div class="rp-backrow"><button type="button" class="rp-back" data-a="dictx">‹ 듣기</button><b>받아쓰기 '+(DC.i+1)+' / '+n+'</b></div>';
 h+='<article class="rp-p dc3"><div class="dc3-btns"><button type="button" class="dc3-play" data-a="dcplay" aria-label="듣기">'+icon('play')+'</button><button type="button" class="rp-mini" data-a="dcslow">천천히</button></div>';
 h+='<textarea id="dcIn" rows="3" placeholder="들은 문장을 영어로 적어 보세요" autocapitalize="off" autocomplete="off" spellcheck="false">'+esc(DC.inp||'')+'</textarea>';
 if(R)h+='<div class="dc3-res"><b class="'+(R.sc>=80?'ok':'')+'">'+R.sc+'점</b><p>'+R.html+'</p></div>';
 h+='<div class="pps-btns"><button type="button" class="rp-b pri" data-a="dcchk">확인</button><button type="button" class="rp-b" data-a="dcshow">정답 보기</button><button type="button" class="rp-b" data-a="dcnext">다음 ›</button></div></article>';
 B.innerHTML=h}
function dictAct(a){var S=vcS(),t=S[DC.i];var inp=$('dcIn');if(inp)DC.inp=inp.value;
 if(a==='dcplay'){stopSay();var r0=RATE;say(t);return}
 if(a==='dcslow'){stopSay();var r=RATE;RATE=Math.max(.6,RATE*.75);var p=say(t);Promise.resolve(p).then(function(){RATE=r});return}
 if(a==='dcchk'||a==='dcshow'){var T=words(t),ok=align(T,words(a==='dcshow'?t:DC.inp)),k=0,sc=T.length?Math.round(ok.filter(Boolean).length*100/T.length):0;
  DC.res={sc:a==='dcshow'?'정답':sc,html:t.split(/\s+/).map(function(w){var has=/[A-Za-z0-9]/.test(w),g=has?ok[k++]:true;return '<span class="'+(g?'g':'b')+'">'+esc(w)+'</span>'}).join(' ')};if(a==='dcshow')DC.res.sc='정답';render();return}
 if(a==='dcnext'){DC.i=(DC.i+1)%S.length;DC.inp='';DC.res=null;render();setTimeout(function(){stopSay();say(vcS()[DC.i])},250);return}}
/* --- 단어 (+퀴즈) --- */
function rWords3(B,d){rWd(B,d);var L=(WV==='all'?allWords():docWords(d)).filter(function(w){return w.k});if(L.length>=4){var c=B.querySelector('[data-a=wcard]');if(c)c.insertAdjacentHTML('afterend','<button type="button" class="rp-b wide" data-a="wquiz">뜻 맞히기 퀴즈 (4지선다)</button>')}}
var WQ=null;function wqOpen(){var d=doc(),A=(WV==='all'?allWords():docWords(d)).filter(function(w){return w.k}),L=A.slice().sort(function(){return Math.random()-.5}).slice(0,Math.min(15,A.length));WQ={A:A,L:L,i:0,ok:0,pick:null};wqPaint()}
function wqPaint(){var c=$('wcBox');if(!WQ){if(c)c.remove();return}if(!c){c=document.createElement('div');c.id='wcBox';c.className='wc';ov.appendChild(c)}c.style.top=ov.style.top||'0px';
 if(WQ.i>=WQ.L.length){c.innerHTML='<div class="wc-card done"><span>'+(WQ.ok/WQ.L.length>=.8?'✓':'·')+'</span><b>'+WQ.ok+' / '+WQ.L.length+'</b><small>틀린 단어는 몰라요로 표시했어요</small><button type="button" class="rp-b pri wide" data-a="wqx">닫기</button></div>';return}
 var w=WQ.L[WQ.i];if(!WQ.opts){var o=[w].concat(WQ.A.filter(function(x){return x!==w&&x.k!==w.k}).sort(function(){return Math.random()-.5}).slice(0,3));WQ.opts=o.sort(function(){return Math.random()-.5})}
 c.innerHTML='<div class="wc-top"><span>'+(WQ.i+1)+' / '+WQ.L.length+' · 맞힘 '+WQ.ok+'</span><button type="button" data-a="wqx" aria-label="닫기">✕</button></div><div class="wc-card" data-a="say" data-t="'+esc(w.w)+'"><b>'+esc(w.w)+'</b>'+(w.ex?'<div class="rp-wex">'+esc(w.ex)+'</div>':'')+'</div><div class="wq-opts">'+WQ.opts.map(function(o,j){var cls=WQ.pick==null?'':(o===w?' ok':(j===WQ.pick?' no':''));return '<button type="button" class="wq-o'+cls+'" data-a="wqp" data-j="'+j+'">'+esc(o.k)+'</button>'}).join('')+'</div>';
 if(WQ.pick==null)try{say(w.w)}catch(e){}}
function wqAct(a,b){if(a==='wqx'){WQ=null;wqPaint();render();return}if(a==='wqp'&&WQ.pick==null){var j=+b.dataset.j,w=WQ.L[WQ.i];WQ.pick=j;if(WQ.opts[j]===w)WQ.ok++;else{MK[String(w.w).toLowerCase()]='u';lss('jw.rp2.marks',MK)}wqPaint();setTimeout(function(){if(!WQ)return;WQ.i++;WQ.pick=null;WQ.opts=null;wqPaint()},900)}}
/* --- 시험 --- */
function band40(r){var t=[[39,9],[37,8.5],[35,8],[33,7.5],[30,7],[27,6.5],[23,6],[19,5.5],[15,5],[13,4.5],[10,4],[8,3.5],[6,3],[4,2.5],[0,2]];for(var i=0;i<t.length;i++)if(r>=t[i][0])return t[i][1];return 2}
function normA(s){s=String(s||'').toLowerCase().replace(/[’']/g,"'").replace(/[^a-z0-9' ]+/g,' ').replace(/\s+/g,' ').trim();if(s==='ng'||s==='not given'||s==='notgiven')return 'not given';if(s==='t')return 'true';if(s==='f')return 'false';if(s==='y')return 'yes';if(s==='n')return 'no';return s}
function aMatch(user,ans){var u=normA(user),a=normA(ans);if(!u)return false;if(u===a)return true;return a.split(/\s*\/\s*|\s+or\s+/).some(function(x){return normA(x)===u})}
function rTest(B,d){var I=ppItems(d);d.test=d.test||{ans:{},sub:false};var T=d.test;
 if(!d.qs||!d.qs.length){B.innerHTML='<div class="rp-empty sm"><p>문제가 없어요. 위쪽 사진 단추에서 <b>이 지문에 사진 더하기</b>로 문제 페이지를 찍어 주세요.</p></div>';return}
 if(!I.length){B.innerHTML='<div class="rp-empty sm"><p>'+(BUSY.pp?'<i class="rp-spin"></i> 문제를 정리하는 중이에요…':'문제를 시험지로 정리할게요.')+'</p>'+(BUSY.pp?'':'<button type="button" class="rp-b pri" data-a="ppgo">시험지 만들기</button>')+'</div>';if(!BUSY.pp&&hasAI()&&!d._pptry){d._pptry=1;ppRun(d)}return}
 var h='<div class="ts3-head"><div><b>실전 시험</b><small>'+I.length+'문항 · 실제 시험은 지문 하나에 20분</small></div><button type="button" class="rp-tm3'+(TM.on?' on':'')+'" data-a="tm">'+tmText()+'</button></div>';
 if(T.sub){var b=band40(Math.round(T.score/T.total*40));h+='<div class="ts3-score"><b>'+T.score+' / '+T.total+'</b><span>예상 밴드 '+b.toFixed(1)+'</span><small>40문항으로 환산한 대략적인 점수예요</small><button type="button" class="rp-b wide" data-a="tsreset">다시 풀기</button></div>'}
 h+='<details class="rp-edit"><summary>문제 지시문 보기</summary>'+d.qs.map(function(q){return '<div class="rp-q">'+esc(q).replace(/\n/g,'<br>')+'</div>'}).join('')+'</details>';
 I.forEach(function(it,ix){var q=String(it.qtype||''),u=T.ans[ix]||'',ch=/TFNG|TRUE/i.test(q)?['TRUE','FALSE','NOT GIVEN']:/YNNG|YES/i.test(q)?['YES','NO','NOT GIVEN']:null,ok=T.sub?aMatch(u,it.a):null;
  h+='<article class="rp-p ts3-q'+(T.sub?(ok?' ok':' no'):'')+'"><div class="ts3-n">'+esc(it.no||ix+1)+(q?'<span>'+esc(q)+'</span>':'')+(it.limit?'<span class="lim">'+esc(it.limit)+'</span>':'')+'</div><p>'+esc(it.q||'')+'</p>';
  if(ch)h+='<div class="ts3-ch">'+ch.map(function(c){return '<button type="button" data-a="tsch" data-i="'+ix+'" data-v="'+c+'" class="'+(normA(u)===normA(c)?'on':'')+'" '+(T.sub?'disabled':'')+'>'+c+'</button>'}).join('')+'</div>';
  else h+='<input class="ts3-in" data-i="'+ix+'" value="'+esc(u)+'" placeholder="답 쓰기" autocapitalize="off" autocomplete="off" spellcheck="false" '+(T.sub?'disabled':'')+'>';
  if(T.sub)h+='<div class="ts3-a">'+(ok?'✓ 정답':'✗ 정답: <b>'+esc(it.a||'')+'</b>')+(it.why?'<p>'+esc(it.why)+'</p>':'')+(it.ev?'<p class="ev">본문'+(it.para?' '+esc(it.para):'')+': '+esc(it.ev)+'</p>':'')+'</div>';
  h+='</article>'});
 if(!T.sub)h+='<button type="button" class="rp-b pri wide" data-a="tssub">제출하고 채점</button>';
 B.innerHTML=h;[].forEach.call(B.querySelectorAll('.ts3-in'),function(x){x.oninput=function(){T.ans[x.dataset.i]=x.value;save()}})}
function testAct(a,b){var d=doc(),T=d.test=d.test||{ans:{},sub:false},I=ppItems(d);
 if(a==='tsch'){T.ans[b.dataset.i]=b.dataset.v;save();[].forEach.call(ov.querySelectorAll('[data-a=tsch][data-i="'+b.dataset.i+'"]'),function(x){x.classList.toggle('on',x===b)});return}
 if(a==='tssub'){var n=0;I.forEach(function(it,ix){if(aMatch(T.ans[ix],it.a))n++});T.sub=true;T.score=n;T.total=I.length;save();if(TM.on)tmToggle();render();$('rpBody').scrollTop=0;return}
 if(a==='tsreset'){d.test={ans:{},sub:false};save();render();return}}

/* ===================== 한 화면 (스티브 잡스식): 본문 하나 + 켜고 끄는 버튼 + 아래 재생 막대 ===================== */
var MODES={c:'듣기',r:'따라 말하기',m:'내가 낭독'};
function render(){var d=doc();ov.classList.add('v3','sj');ov.classList.remove('v3-lib');
 $('rpTitle').innerHTML=(d?esc(d.title):'Reading+')+' <span class="sj-caret">▾</span>';$('rpKey').hidden=hasAI();try{hdrVoice();tmPaint()}catch(e){}
 var B=$('rpBody'),dk=$('flDock');if(dk)dk.hidden=!d;TAB='txt';V3.tab='read';
 try{if(!d){B.innerHTML='<div class="sj-empty"><div class="rp-em-ic">'+icon('cam')+'</div><b>지문을 찍어 주세요</b><p>지문과 문제 사진을 한 번에 15장까지</p><button type="button" class="rp-b pri wide" data-a="libnew">사진 고르기</button><button type="button" class="rp-b wide" data-a="libpaste">글로 붙여 넣기</button></div>';return}
  rRead(B,d);var O=rdOv();if(O.q)B.insertAdjacentHTML('beforeend','<div id="sjTest"></div>');if(O.q){var T=document.getElementById('sjTest');rTest(T,d)}
  if(FL.id!==d.id){FL.id=d.id;FL.p=0;FL.s=0}FLcur=null;flMark(FL.p,FL.s,-1,true,true);flUI()}
 catch(e){try{console.error(e)}catch(_){}B.innerHTML='<div class="rp-err">화면을 그리다 문제가 생겼어요. 다시 열어 주세요.<br><small>'+esc(e&&e.message)+'</small></div>'}}
dock.innerHTML='<div class="sj-bar"><button type="button" class="sj-mode" id="flMode" data-a="sjmode">듣기</button><button type="button" class="fl-sk" data-a="flprev" aria-label="이전 문장"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M6 5v14M19 5.5v13L9 12z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg></button><button type="button" class="fl-play" id="flPlay" data-a="flplay" aria-label="재생"></button><button type="button" class="fl-sk" data-a="flnext" aria-label="다음 문장"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M18 5v14M5 5.5v13L15 12z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg></button><button type="button" class="sj-rate" id="flRate" data-a="flrate">1x</button></div><div class="sj-goal" id="sjGoal" data-a="glcal"></div>';
var _flUI0=flUI;flUI=function(){_flUI0();var m=$('flMode');if(m)m.textContent=MODES[flMode()]||'듣기';var g=$('sjGoal');if(g){var x=days()[today()]||{n:0};g.textContent='오늘 '+x.n+' / '+goal()+'회'+(x.st?' '+x.st:'')}};

/* ---------- 열기 연결 ---------- */
async function flOnce(p,s){var d=doc();if(!d)return;var my=++FL.tok;stopSay();FL.p=p;FL.s=s;FL.on=true;FL.one=1;FL.rep=0;ov.classList.remove('rep');lstOn();flUI();flMark(p,s,-1,true);
 var ok=await speak(d,p,s,function(f){if(my===FL.tok)flMark(p,s,f)});if(my!==FL.tok)return;
 FL.on=false;FL.one=0;flMark(p,s,-1);flUI();
 if(ok==='blocked'){toast('문장을 한 번 더 눌러 주세요');return}
 if(ok&&!lsg('jw.rp2.onceTold',false)){lss('jw.rp2.onceTold',true);toast('누른 문장만 읽었어요. 끝까지 쭉 들으려면 ▶')}}
function lstOn(){if(!ov.classList.contains('lst')){ov.classList.add('lst');try{document.dispatchEvent(new CustomEvent('rp2-lst',{detail:true}))}catch(e){}}}
function lstOff(){if(ov.classList.contains('lst')){ov.classList.remove('lst');try{document.dispatchEvent(new CustomEvent('rp2-lst',{detail:false}))}catch(e){}}}
async function flRepeat(p,s){var d=doc();if(!d)return;var my=++FL.tok;stopSay();FL.p=p;FL.s=s;FL.on=true;FL.rep=1;lstOn();ov.classList.add('rep');flUI();flMark(p,s,-1,true);
 var S=splitSent(d.paras[p]||'');if(!S[s]){FL.on=false;flUI();return}
 while(my===FL.tok){var ok=await speak(d,p,s,function(f){if(my===FL.tok)flMark(p,s,f)});if(my!==FL.tok)return;
  if(ok==='blocked'){FL.on=false;FL.rep=0;ov.classList.remove('rep');flUI();toast('▶를 한 번 더 눌러 주세요');return}
  if(!ok){FL.on=false;FL.rep=0;ov.classList.remove('rep');flUI();return}
  flMark(p,s,-1);var ms=Math.round((700+S[s].split(/\s+/).length*430/RATE)*shMul());flWait(p,s,ms);await zz(ms);if(my!==FL.tok)return;var we=ov.querySelector('.fl-s.wait');if(we)we.classList.remove('wait')}}
window.RP2={open:open,close:close,
 sentKo:function(i,k,t){var d=doc();return d?ovSentKo(d,i,k,t):''},
 needKo:function(){var d=doc();if(!d||!hasAI()||(d.kr&&d.kr.t)||KRT[d.id])return null;return krRun(d)},
 repeat:function(p,s){toast('이 문장만 계속 들려줘요. 따라 말해 보세요. 멈추려면 ■');return flRepeat(p,s)},
 lstOn:lstOn,lstOff:function(){lstOff()},
 playing:function(){return !!FL.on}};
function RPOPEN(ev){if(ev){ev.preventDefault();ev.stopImmediatePropagation()}open()}
function hook(){['h3r','jwTileReadP'].forEach(function(id){var e=$(id);if(e&&e.onclick!==RPOPEN){e.onclick=RPOPEN}if(e&&!e._rp){e._rp=1;e.addEventListener('click',function(ev){ev.preventDefault();ev.stopImmediatePropagation();open()},true)}})}
hook();setInterval(hook,1500);
/* 아이폰이 페이지를 새로 고쳐도(사진 고르기 중 메모리 부족 등) 보던 Reading+ 화면으로 돌아오기 */
try{if(sessionStorage.getItem('jw.rp2.open')==='1')setTimeout(function(){if(ov.hidden)open()},600)}catch(e){}
document.addEventListener('visibilitychange',function(){if(document.hidden){stopSay();if(VC.auto){vcStop();if(!ov.hidden&&TAB==='vc')render()}}});
})();
