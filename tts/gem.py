"""Pre-render OneStory chapters with Gemini TTS (voice Kore, the same voice as the app's 자연 음성).
Resumable: stops cleanly on quota (429) and continues on the next scheduled run."""
import base64, json, os, re, subprocess, sys, time, urllib.request, urllib.error
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KEY = os.environ.get('GEMINI_API_KEY', '').strip()
OUT = os.path.join(ROOT, 'audio_nat')
VOICE = os.environ.get('VOICE', 'Kore')
DEADLINE = time.time() + float(os.environ.get('MAX_MIN', '320')) * 60
PROMPT = '다음 한국어 글을 따뜻하고 차분한 목소리로, 오디오북 낭독자처럼 자연스럽게 그대로 읽어 주세요.\n\n'

class Quota(Exception): pass

def api(path, body=None):
    req = urllib.request.Request('https://generativelanguage.googleapis.com/v1beta/' + path,
                                 data=json.dumps(body).encode() if body else None,
                                 headers={'Content-Type': 'application/json', 'x-goog-api-key': KEY})
    with urllib.request.urlopen(req, timeout=300) as r:
        return json.load(r)

def models():
    try:
        L = [m['name'].split('/')[-1] for m in api('models?pageSize=1000').get('models', []) if 'tts' in m['name']]
    except Exception as e:
        print('list failed', e); L = []
    L.sort(key=lambda n: (0 if 'flash' in n else 1, 0 if 'preview' not in n else 1))
    return L + [m for m in ['gemini-2.5-flash-preview-tts', 'gemini-2.5-pro-preview-tts'] if m not in L]

MODELS = None
def tts(text):
    global MODELS
    MODELS = MODELS or models()
    q = 0
    for m in list(MODELS):
        for attempt in range(4):
            body = {'contents': [{'role': 'user', 'parts': [{'text': (PROMPT if attempt < 2 else '') + text}]}],
                    'generationConfig': {'responseModalities': ['AUDIO'],
                                         'speechConfig': {'voiceConfig': {'prebuiltVoiceConfig': {'voiceName': VOICE}}}}}
            try:
                j = api('models/%s:generateContent' % m, body)
                for p in j['candidates'][0]['content']['parts']:
                    d = p.get('inlineData') or p.get('inline_data')
                    if d and d.get('data'):
                        rate = int((re.search(r'rate=(\d+)', d.get('mimeType', '')) or [0, 24000])[1])
                        MODELS.remove(m); MODELS.insert(0, m)
                        return base64.b64decode(d['data']), rate
                print('empty', m)
            except urllib.error.HTTPError as e:
                msg = e.read().decode('utf8', 'ignore')[:200]
                print('http', e.code, m, msg)
                if e.code == 429:
                    q += 1
                    if 'PerDay' in msg or 'per day' in msg.lower() or q >= 3: raise Quota(msg)
                    time.sleep(40); continue
                if e.code in (404,): break
                if e.code == 400 and attempt >= 2: break
                time.sleep(5)
            except Exception as e:
                print('err', m, e); time.sleep(5)
    raise RuntimeError('tts failed')

def chunks(c, lim=1400):
    paras = [c['h'] + '.'] + list(c.get('p', []))
    out, cur = [], ''
    for p in paras:
        if cur and len(cur) + len(p) > lim:
            out.append(cur); cur = p
        else:
            cur = (cur + '\n\n' + p) if cur else p
    if cur: out.append(cur)
    return out

def render(b, i, c, path):
    pcm, rate = b'', 24000
    for k, t in enumerate(chunks(c)):
        a, rate = tts(t)
        pcm += a + b'\x00\x00' * int(rate * 0.45)
    os.makedirs(OUT, exist_ok=True)
    subprocess.run(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-f', 's16le', '-ar', str(rate), '-ac', '1', '-i', '-',
                    '-af', 'loudnorm=I=-18:TP=-2:LRA=9', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '64k', path + '.part.mp3'],
                   input=pcm, check=True)
    os.replace(path + '.part.mp3', path)

def index():
    files = sorted(f for f in os.listdir(OUT) if f.endswith('.mp3')) if os.path.isdir(OUT) else []
    json.dump({'voice': VOICE, 'files': files}, open(os.path.join(OUT, 'index.json'), 'w'))
    return len(files)

if __name__ == '__main__':
    if not KEY:
        print('GEMINI_API_KEY secret is missing'); sys.exit(1)
    done = 0
    try:
        for b in range(1, 6):
            d = json.load(open(os.path.join(ROOT, 'onestory%d.json' % b)))
            for i, c in enumerate(d['c']):
                path = os.path.join(OUT, 'os%d_%02d.mp3' % (b, i + 1))
                if os.path.exists(path): continue
                if time.time() > DEADLINE: raise Quota('time')
                render(b, i, c, path); done += 1; print('done', path, flush=True)
                if done % 5 == 0: index()
    except Quota as e:
        print('stopping for now:', str(e)[:120])
    n = index(); print('total files', n, 'new', done)
