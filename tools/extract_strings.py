# -*- coding: utf-8 -*-
import re, io, sys, json, os
sys.stdout.reconfigure(encoding='utf-8')
base = os.path.join(os.path.dirname(__file__), '..', 'vendor', 'fet', 'functional-ear-trainer-main', 'app')
s = open(os.path.join(base, 'app.js'), encoding='utf-8').read()
pat = re.compile(r"""'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`""")
out = []
seen = set()
for m in pat.finditer(s):
    p = m.group(0)
    body = p[1:-1]
    if len(body) < 2:
        continue
    if not re.search(r'[A-Za-z]{2,}', body):
        continue
    if re.fullmatch(r'[a-z0-9_\-#\.\s\[\]=%]+', body):
        continue
    if re.fullmatch(r'[a-z]+[A-Za-z0-9]*', body) and ' ' not in body:
        continue
    if p in seen:
        continue
    seen.add(p)
    out.append(body.replace('\n', '\\n'))
print('TOTAL', len(out))
for i, o in enumerate(out):
    print(i, '|', o[:200])

print('\n==== HTML text nodes ====')
h = open(os.path.join(base, 'index.html'), encoding='utf-8').read()
h2 = re.sub(r'<script[\s\S]*?</script>', '', h)
for m in re.finditer(r'>([^<>]+)<', h2):
    t = m.group(1).strip()
    if t and re.search(r'[A-Za-z]{2,}', t):
        print('H|', t[:160])
for m in re.finditer(r'(?:placeholder|title|aria-label)="([^"]+)"', h2):
    print('A|', m.group(1)[:160])

print('\n==== curriculum titles ====')
c = open(os.path.join(base, 'curriculum.js'), encoding='utf-8').read()
for key in ['chapterTitle', 'subtitle', 'title', 'description']:
    vals = re.findall(key + r":\s*'((?:[^'\\]|\\.)*)'", c)
    for v in vals:
        print(key[:4] + '|', v)
