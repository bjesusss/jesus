"""Pre-render OneStory chapters with Supertonic 3 (OpenRAIL-M weights, Supertone Inc.) on GitHub Actions.
usage: python gen.py sample  |  python gen.py book N VOICE STEPS
"""
import json, os, re, sys, subprocess, unicodedata, urllib.request
import numpy as np, onnxruntime as ort

BASES = ['https://huggingface.co/Supertone/supertonic-3/resolve/main',
         'https://huggingface.co/supertone-oss-archive/supertonic-3/resolve/main']
CACHE = os.path.expanduser('~/.cache/supertonic3')
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def fetch(rel):
    p = os.path.join(CACHE, rel)
    if os.path.exists(p) and os.path.getsize(p) > 0:
        return p
    os.makedirs(os.path.dirname(p), exist_ok=True)
    last = None
    for b in BASES:
        try:
            urllib.request.urlretrieve(b + '/' + rel, p + '.part'); os.replace(p + '.part', p); return p
        except Exception as e:
            last = e
    raise last

REPL = {'–': '-', '‑': '-', '—': '-', '_': ' ', '\u201C': '"', '\u201D': '"', '\u2018': "'", '\u2019': "'",
        '´': "'", '`': "'", '[': ' ', ']': ' ', '|': ' ', '/': ' ', '#': ' ', '→': ' ', '←': ' ', '·': ', ', '…': '.'}

def prep(text, lang='ko'):
    text = unicodedata.normalize('NFKD', text)
    for k, v in REPL.items():
        text = text.replace(k, v)
    text = re.sub(r'[♥☆♡©\\*]', '', text)
    for a, b in ((' ,', ','), (' .', '.'), (' !', '!'), (' ?', '?'), (' ;', ';'), (' :', ':')):
        text = text.replace(a, b)
    while '""' in text: text = text.replace('""', '"')
    while "''" in text: text = text.replace("''", "'")
    text = re.sub(r'\s+', ' ', text).strip()
    if not re.search(r'[.!?;:,\'")\]}…。」』】〉》›»]$', text):
        text += '.'
    return '<%s>%s</%s>' % (lang, text, lang)

def chunk(text, maxlen=120):
    out = []
    for para in [p.strip() for p in re.split(r'\n\s*\n+', text.strip()) if p.strip()]:
        sents = re.split(r'(?<=[.!?])\s+', para)
        cur = ''
        for s in sents:
            while len(s) > maxlen:  # very long sentence: split at commas/spaces
                cut = max(s.rfind(',', 0, maxlen), s.rfind(' ', 0, maxlen))
                if cut < 20: cut = maxlen
                if cur: out.append(cur); cur = ''
                out.append(s[:cut + 1].strip()); s = s[cut + 1:].strip()
            if len(cur) + len(s) + 1 <= maxlen:
                cur = (cur + ' ' + s).strip()
            else:
                if cur: out.append(cur)
                cur = s
        if cur: out.append(cur)
        out.append('\n')  # paragraph marker
    return out

class TTS:
    def __init__(self):
        o = ort.SessionOptions(); o.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
        o.intra_op_num_threads = os.cpu_count() or 2
        s = lambda n: ort.InferenceSession(fetch('onnx/' + n), o, providers=['CPUExecutionProvider'])
        self.dp, self.enc, self.ve, self.voc = s('duration_predictor.onnx'), s('text_encoder.onnx'), s('vector_estimator.onnx'), s('vocoder.onnx')
        self.cfg = json.load(open(fetch('onnx/tts.json')))
        self.idx = json.load(open(fetch('onnx/unicode_indexer.json')))
        self.sr = self.cfg['ae']['sample_rate']
        self.rng = np.random.default_rng(7)

    def style(self, name):
        j = json.load(open(fetch('voice_styles/%s.json' % name)))
        f = lambda k: np.array(j[k]['data'], dtype=np.float32).reshape(j[k]['dims'])
        return f('style_ttl'), f('style_dp')

    def infer(self, text, st, steps, speed):
        t = prep(text)
        ids = np.array([[self.idx[ord(c)] if ord(c) < len(self.idx) else -1 for c in t]], dtype=np.int64)
        mask = np.ones((1, 1, ids.shape[1]), dtype=np.float32)
        ttl, dpst = st
        dur = self.dp.run(['duration'], {'text_ids': ids, 'style_dp': dpst, 'text_mask': mask})[0].astype(np.float32) / speed
        emb = self.enc.run(['text_emb'], {'text_ids': ids, 'style_ttl': ttl, 'text_mask': mask})[0]
        cs = self.cfg['ae']['base_chunk_size'] * self.cfg['ttl']['chunk_compress_factor']
        wl = int(float(dur[0]) * self.sr); ll = (wl + cs - 1) // cs
        ld = self.cfg['ttl']['latent_dim'] * self.cfg['ttl']['chunk_compress_factor']
        lmask = np.ones((1, 1, ll), dtype=np.float32)
        xt = self.rng.standard_normal((1, ld, ll)).astype(np.float32)
        tot = np.array([steps], dtype=np.float32)
        for k in range(steps):
            xt = self.ve.run(['denoised_latent'], {'noisy_latent': xt, 'text_emb': emb, 'style_ttl': ttl, 'latent_mask': lmask,
                                                   'text_mask': mask, 'current_step': np.array([k], dtype=np.float32), 'total_step': tot})[0]
        wav = self.voc.run(['wav_tts'], {'latent': xt})[0].reshape(-1)
        return wav[:wl] if wl < len(wav) else wav

    def speak(self, text, voice, steps=10, speed=1.0):
        st = self.style(voice); parts = []
        for c in chunk(text):
            if c == '\n':
                parts.append(np.zeros(int(0.45 * self.sr), np.float32)); continue
            parts.append(self.infer(c, st, steps, speed)); parts.append(np.zeros(int(0.22 * self.sr), np.float32))
        return np.concatenate(parts) if parts else np.zeros(1, np.float32)

def save_mp3(wav, sr, path, kbps=64):
    pcm = (np.clip(wav, -1, 1) * 32767).astype('<i2').tobytes()
    os.makedirs(os.path.dirname(path), exist_ok=True)
    subprocess.run(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-f', 's16le', '-ar', str(sr), '-ac', '1', '-i', '-',
                    '-af', 'highpass=f=60,loudnorm=I=-18:TP=-2:LRA=9', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '%dk' % kbps, path],
                   input=pcm, check=True)

def chapter_text(c):
    return c['h'] + '.\n\n' + '\n\n'.join(c.get('p', []))

if __name__ == '__main__':
    mode = sys.argv[1]; tts = TTS()
    if mode == 'sample':
        d = json.load(open(os.path.join(ROOT, 'onestory1.json')))
        text = d['c'][1]['h'] + '.\n\n' + '\n\n'.join(d['c'][1]['p'][:2])
        text = text[:420]
        for v in ['M1', 'M2', 'M3', 'M4', 'M5', 'F1', 'F2', 'F3', 'F4', 'F5']:
            try:
                save_mp3(tts.speak(text, v, 12), tts.sr, os.path.join(ROOT, 'tts/samples/%s.mp3' % v)); print('ok', v, flush=True)
            except Exception as e:
                print('skip', v, e, flush=True)
    elif mode == 'book':
        b, voice, steps = int(sys.argv[2]), sys.argv[3], int(sys.argv[4])
        d = json.load(open(os.path.join(ROOT, 'onestory%d.json' % b)))
        for i, c in enumerate(d['c']):
            out = os.path.join(ROOT, 'audio_nat/os%d_%02d.mp3' % (b, i + 1))
            if os.path.exists(out): continue
            save_mp3(tts.speak(chapter_text(c), voice, steps), tts.sr, out); print('done', out, flush=True)
