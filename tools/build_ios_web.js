// 生成 iOS 包内网页资源：ios-build/web/
// 训练内容 = functional-ear-trainer 前端（vendor/fet，GPL-3.0，随包附带 LICENSE）
// 附 iOS 适配补丁样式（tools/ios-patch.css）与头部 meta 注入
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'vendor', 'fet', 'functional-ear-trainer-main', 'app');
const OUT = path.join(ROOT, 'ios-build', 'web');

function rmrf(p) {
  if (!fs.existsSync(p)) return;
  for (const e of fs.readdirSync(p, { withFileTypes: true })) {
    const q = path.join(p, e.name);
    if (e.isDirectory()) rmrf(q); else fs.unlinkSync(q);
  }
  fs.rmdirSync(p);
}
function copyDir(from, to, skip) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    if (skip && skip(e.name)) continue;
    const s = path.join(from, e.name), t = path.join(to, e.name);
    if (e.isDirectory()) copyDir(s, t, skip); else fs.copyFileSync(s, t);
  }
}

rmrf(OUT);
copyDir(SRC, OUT, name => name === 'proto');

let html = fs.readFileSync(path.join(OUT, 'index.html'), 'utf8');
if (!/<meta name="viewport"[^>]*>/.test(html)) throw new Error('viewport meta not found');
html = html.replace(/<meta name="viewport"[^>]*>/, '<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">');
const headInject = `  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
  <meta name="theme-color" content="#131315">
  <link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
  <link rel="stylesheet" href="ios-patch.css">
</head>`;
if (!html.includes('</head>')) throw new Error('</head> not found');
html = html.replace('</head>', headInject);
if (html.includes('<script src="app.js"></script>')) {
  html = html.replace('<script src="app.js"></script>', '<script src="app.js"></script>\n  <script src="ios-unlock.js"></script>');
}
fs.writeFileSync(path.join(OUT, 'index.html'), html, 'utf8');

fs.copyFileSync(path.join(ROOT, 'tools', 'ios-patch.css'), path.join(OUT, 'ios-patch.css'));
fs.copyFileSync(path.join(ROOT, 'tools', 'ios-unlock.js'), path.join(OUT, 'ios-unlock.js'));

fs.mkdirSync(path.join(OUT, 'icons'), { recursive: true });
for (const f of fs.readdirSync(path.join(ROOT, 'icons'))) {
  if (f.endsWith('.png')) fs.copyFileSync(path.join(ROOT, 'icons', f), path.join(OUT, 'icons', f));
}

fs.copyFileSync(
  path.join(ROOT, 'vendor', 'fet', 'functional-ear-trainer-main', 'LICENSE'),
  path.join(OUT, 'LICENSE-fet.txt')
);

let total = 0, count = 0;
(function walk(d) {
  for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, f.name);
    if (f.isDirectory()) walk(p); else { total += fs.statSync(p).size; count++; }
  }
})(OUT);
console.log('ios web ready:', count, 'files,', (total / 1048576).toFixed(2), 'MB');
