# 从 GitHub 现成公有领域音源 sfzinstruments/SplendidGrandPiano (AKAI Steinway, 4 力度层)
# 精选练耳音域 MIDI 48..96 的 MF 力度层，转成 iOS AVAudioPlayer 可直接播放的高码率 M4A。
import json
import os
import re
import ssl
import subprocess
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import imageio_ffmpeg

ROOT = Path(__file__).resolve().parent.parent
RAW = 'https://raw.githubusercontent.com/sfzinstruments/SplendidGrandPiano/master/'
OUT = ROOT / 'piano_samples'
SRC = ROOT / 'vendor' / 'splendid_piano' / 'flac'
OUT.mkdir(parents=True, exist_ok=True)
SRC.mkdir(parents=True, exist_ok=True)
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
CTX = ssl._create_unverified_context()
LO, HI = 48, 96  # C3 .. C7，覆盖练耳全部题目音域

# 同一力度层按 pitch_keycenter 为每半音选最近录音，尽量不变速
def parse_regions(txt):
    regions = []
    for line in txt.splitlines():
        if not line.startswith('<region>'):
            continue
        lo = int(re.search(r'lokey=(\d+)', line).group(1))
        hi = int(re.search(r'hikey=(\d+)', line).group(1))
        center = int(re.search(r'pitch_keycenter=(\d+)', line).group(1))
        sample = re.search(r'sample=(.+?)\.\$EXT', line).group(1)
        regions.append((lo, hi, center, sample))
    return regions

def fetch(url, dest):
    if dest.exists() and dest.stat().st_size > 10000:
        return dest.read_bytes()
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    with urllib.request.urlopen(req, context=CTX, timeout=60) as r:
        data = r.read()
    dest.write_bytes(data)
    return data

def main():
    mf_txt = fetch(RAW + 'Data/MF.txt', ROOT / 'vendor' / 'splendid_piano' / 'MF.txt').decode('utf-8')
    regions = parse_regions(mf_txt)
    # 选覆盖练耳音域的所有 region
    used = [r for r in regions if r[1] >= LO and r[0] <= HI]
    names = sorted(set(r[3] for r in used))
    print('regions:', len(used), 'unique flac:', len(names))

    tree = json.loads(fetch('https://api.github.com/repos/sfzinstruments/SplendidGrandPiano/git/trees/master?recursive=1',
                            ROOT / 'vendor' / 'splendid_piano' / 'tree.json').decode('utf-8'))
    paths = {Path(x['path']).name: x['path'] for x in tree.get('tree', []) if x['path'].endswith('.flac')}
    missing = [n for n in names if n + '.flac' not in paths]
    print('missing flac:', missing)
    assert not missing, missing

    def dl(name):
        p = paths[name + '.flac']
        return len(fetch(RAW + urllib.parse.quote(p), SRC / (name + '.flac')))

    with ThreadPoolExecutor(max_workers=6) as ex:
        sizes = list(ex.map(dl, names))
    print('downloaded flac:', len(sizes), 'total MB:', round(sum(sizes) / 1048576, 1))

    # 转码 FLAC -> M4A (AAC-LC 192k 48kHz)，并生成 midi -> (文件, 偏移半音) 表
    by_center = {c: (lo, hi, name) for lo, hi, c, name in used}
    table = {}
    used_files = set()
    for midi in range(LO, HI + 1):
        best = min(by_center.keys(), key=lambda c: (abs(c - midi), c))
        name = by_center[best][2]
        used_files.add(name)
        safe = name.replace('#', 's').replace(' ', '_')
        table[midi] = {'file': f'{safe}.m4a', 'shift': midi - best}

    def conv(name):
        src = SRC / (name + '.flac')
        safe = name.replace('#', 's').replace(' ', '_')
        dst = OUT / (safe + '.m4a')
        # 预留 3 dB 余量，避免 AAC 编码 overshoot 造成削波杂音
        cmd = [FFMPEG, '-y', '-loglevel', 'error', '-i', str(src),
               '-af', 'volume=0.7', '-ar', '48000', '-ac', '2',
               '-c:a', 'aac', '-b:a', '192k', str(dst)]
        subprocess.run(cmd, check=True)
        return dst.stat().st_size

    with ThreadPoolExecutor(max_workers=4) as ex:
        csizes = list(ex.map(conv, sorted(used_files)))
    print('converted m4a:', len(csizes), 'total MB:', round(sum(csizes) / 1048576, 1))

    exact = sum(1 for v in table.values() if v['shift'] == 0)
    print('midi coverage:', LO, '..', HI, '| exact =', exact, '/', len(table),
          '| shift>0 =', len(table) - exact)
    (OUT / 'mapping.json').write_text(json.dumps(table, ensure_ascii=False, indent=2), encoding='utf-8')

if __name__ == '__main__':
    main()
