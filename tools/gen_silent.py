# -*- coding: utf-8 -*-
import struct, base64, os

sr = 8000
n = int(sr * 0.25)  # 0.25s 静音
data = bytes([128] * n)  # 8-bit unsigned PCM 中值 = 静音
hdr = b'RIFF' + struct.pack('<I', 36 + len(data)) + b'WAVEfmt ' + struct.pack('<IHHIIHH', 16, 1, 1, sr, sr, 1, 8) + b'data' + struct.pack('<I', len(data))
wav = hdr + data
b64 = base64.b64encode(wav).decode('ascii')
out = os.path.join(os.path.dirname(__file__), '..', 'tools', 'silent-wav.b64')
with open(out, 'w', encoding='ascii') as f:
    f.write('data:audio/wav;base64,' + b64)
print('bytes', len(wav), 'b64 len', len(b64))
