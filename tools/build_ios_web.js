// 生成 iOS 包内网页资源：ios-build/web/
// 训练主体 = bunny-house/ear_training 的现成 Vue 源码构建产物（关卡、出题、提示、中文歌曲库全部原样）
// 仅做工程适配：App 风格大字号样式 ios-app-v2.css + 原生发声通道（见 vendor/ear_training/src/utils/audio.js 的 TG_ADAPT）
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'vendor', 'ear_training', 'dist');
const OUT = path.join(ROOT, 'ios-build', 'web');

function rmrf(p) {
  if (!fs.existsSync(p)) return;
  for (const e of fs.readdirSync(p, { withFileTypes: true })) {
    const q = path.join(p, e.name);
    if (e.isDirectory()) rmrf(q); else fs.unlinkSync(q);
  }
  fs.rmdirSync(p);
}
function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const s = path.join(from, e.name), t = path.join(to, e.name);
    if (e.isDirectory()) copyDir(s, t); else fs.copyFileSync(s, t);
  }
}

if (!fs.existsSync(path.join(SRC, 'index.html'))) {
  throw new Error('vendor/ear_training/dist 不存在，请先执行 cd vendor/ear_training && npm ci && npm run build');
}

rmrf(OUT);
copyDir(SRC, OUT);

let html = fs.readFileSync(path.join(OUT, 'index.html'), 'utf8');
html = html.replace('<html lang="en">', '<html lang="zh-CN">');
html = html.replace(/<title>Ear Training<\/title>/, '<title>听歌能弹</title>');
html = html.replace(/<meta name="viewport"[^>]*>/,
  '<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">');
const headInject = `  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
  <meta name="theme-color" content="#0f1013">
  <link rel="icon" href="data:,">
  <link rel="stylesheet" href="ios-app-v2.css">
</head>`;
if (!html.includes('</head>')) throw new Error('</head> not found');
html = html.replace('</head>', headInject);
fs.writeFileSync(path.join(OUT, 'index.html'), html, 'utf8');

fs.copyFileSync(path.join(ROOT, 'tools', 'ios-app-v2.css'), path.join(OUT, 'ios-app-v2.css'));
fs.copyFileSync(path.join(ROOT, 'ATTRIBUTION.md'), path.join(OUT, 'ATTRIBUTION.md'));
// v1.5.0：换成 Splendid Grand Piano（AKAI Steinway，公有领域）精选采样
copyDir(path.join(ROOT, 'piano_samples'), path.join(OUT, 'piano_samples'));

let total = 0, count = 0;
(function walk(d) {
  for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, f.name);
    if (f.isDirectory()) walk(p); else { total += fs.statSync(p).size; count++; }
  }
})(OUT);
console.log('ios web ready:', count, 'files,', (total / 1048576).toFixed(2), 'MB');
