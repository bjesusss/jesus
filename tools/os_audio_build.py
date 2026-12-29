#!/usr/bin/env python3
"""Build the One Story Sulafat audio site for Cloudflare Pages.
Downloads the 183 public 320kbps mp3 from Drive (ids in audio/sf.json),
splits any file over the 25 MiB Pages limit at silent points with
`-c copy` (no re-encode, quality untouched), writes parts.json and _headers."""
import json, math, os, re, subprocess, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor

OUT = sys.argv[1] if len(sys.argv) > 1 else 'out'
LIMIT = 24_500_000          # stay under 25 MiB (26,214,400 bytes)
TARGET = 22_000_000         # aim for parts around this size
ids = json.load(open('audio/sf.json'))
os.makedirs(OUT, exist_ok=True)
raw = os.path.join('build_raw'); os.makedirs(raw, exist_ok=True)

def fetch(item):
    nm, fid = item
    dst = os.path.join(raw, nm + '.mp3')
    if os.path.exists(dst) and os.path.getsize(dst) > 1_000_000:
        return nm
    url = f'https://drive.usercontent.google.com/download?id={fid}&export=download&confirm=t'
    for attempt in range(6):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
            with urllib.request.urlopen(req, timeout=300) as r, open(dst + '.part', 'wb') as f:
                while True:
                    b = r.read(1 << 20)
                    if not b: break
                    f.write(b)
            head = open(dst + '.part', 'rb').read(4)
            if os.path.getsize(dst + '.part') > 1_000_000 and (head[:3] == b'ID3' or head[0] == 0xFF):
                os.replace(dst + '.part', dst); return nm
            print('not mp3, retry', nm, head, flush=True)
        except Exception as e:
            print('retry', nm, e, flush=True)
        time.sleep(5 * (attempt + 1))
    raise SystemExit('download failed: ' + nm)

with ThreadPoolExecutor(4) as ex:
    for nm in ex.map(fetch, sorted(ids.items())):
        print('ok', nm, flush=True)

def dur(p):
    return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p]).strip())

def silences(p):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', p, '-af', 'silencedetect=noise=-35dB:d=0.3', '-f', 'null', '-'], capture_output=True, text=True)
    s = [float(x) for x in re.findall(r'silence_start: ([\d.]+)', r.stderr)]
    e = [float(x) for x in re.findall(r'silence_end: ([\d.]+)', r.stderr)]
    return [(a + b) / 2 for a, b in zip(s, e)]

parts = {}
for nm in sorted(ids):
    src = os.path.join(raw, nm + '.mp3')
    size = os.path.getsize(src)
    if size <= LIMIT:
        subprocess.check_call(['cp', src, os.path.join(OUT, nm + '.mp3')]); continue
    n = math.ceil(size / TARGET); D = dur(src); mids = silences(src)
    cuts = []
    for k in range(1, n):
        t = D * k / n
        near = [m for m in mids if abs(m - t) < 90]
        cuts.append(min(near, key=lambda m: abs(m - t)) if near else t)
    pat = os.path.join(OUT, nm + '_%d.mp3')
    subprocess.check_call(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', src, '-map', '0:a', '-c', 'copy',
                           '-f', 'segment', '-segment_times', ','.join(f'{c:.3f}' for c in cuts),
                           '-segment_start_number', '1', '-reset_timestamps', '1', pat])
    ds = []
    for k in range(1, n + 1):
        p = pat % k
        assert os.path.getsize(p) < 26_214_400, (p, os.path.getsize(p))
        ds.append(round(dur(p), 3))
    parts[nm] = ds
    print('split', nm, size, ds, flush=True)

json.dump(parts, open(os.path.join(OUT, 'parts.json'), 'w'), separators=(',', ':'))
open(os.path.join(OUT, '_headers'), 'w').write(
    '/*\n  Access-Control-Allow-Origin: *\n  Cache-Control: public, max-age=31536000, immutable\n'
    '/parts.json\n  Cache-Control: public, max-age=300\n')
open(os.path.join(OUT, 'index.html'), 'w').write('<!doctype html><meta charset=utf-8><title>One Story audio</title>')
big = [f for f in os.listdir(OUT) if os.path.getsize(os.path.join(OUT, f)) >= 26_214_400]
assert not big, big
print('files', len(os.listdir(OUT)), 'split chapters', len(parts))
