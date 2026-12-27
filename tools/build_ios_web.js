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
// iOS 版发声改由 Swift NativePiano 播放 samples/*.mp3，
// 不再加载 WebAudioFont / MIDI.js 的 4.7MB 采样表，启动更快、包更小。
copyDir(SRC, OUT, name => name === 'proto' || name === 'vendor');

let html = fs.readFileSync(path.join(OUT, 'index.html'), 'utf8');
if (!/<meta name="viewport"[^>]*>/.test(html)) throw new Error('viewport meta not found');
html = html.replace(/<meta name="viewport"[^>]*>/, '<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">');
html = html.replace('<html lang="en">', '<html lang="zh-CN">');
html = html.replace(/\s*<script src="vendor\/[^"]+"><\/script>/g, '');
html = html.replace(/<title>Functional Ear Trainer<\/title>/, '<title>听歌能弹</title>');
const headInject = `  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
  <meta name="theme-color" content="#131315">
  <link rel="icon" href="icons/icon-192.png">
  <link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
  <link rel="stylesheet" href="ios-patch.css">
  <link rel="stylesheet" href="ios-app.css">
  <script src="ios-unlock.js"></script>
  <script src="ios-native-audio.js"></script>
  <script src="ios-zh.js"></script>
</head>`;
if (!html.includes('</head>')) throw new Error('</head> not found');
html = html.replace('</head>', headInject);
// 旧版把解锁脚本放在 app.js 之后，改为在 <head> 最前面（才能先打补丁再建 AudioContext）
html = html.replace(/\s*<script src="ios-unlock.js"><\/script>\s*(?=<\/body>)/, '');
// 教学层必须排在 app.js 之后（它要包 earTrainerApp 的方法）
if (!html.includes('<script src="app.js"></script>')) throw new Error('app.js script tag not found');
html = html.replace(
  '<script src="app.js"></script>',
  '<script src="app.js"></script>\n  <script src="ios-tutor.js"></script>\n  <script src="ios-guide.js"></script>'
);
fs.writeFileSync(path.join(OUT, 'index.html'), html, 'utf8');

fs.copyFileSync(path.join(ROOT, 'tools', 'ios-patch.css'), path.join(OUT, 'ios-patch.css'));
fs.copyFileSync(path.join(ROOT, 'tools', 'ios-app.css'), path.join(OUT, 'ios-app.css'));
const silentUri = fs.readFileSync(path.join(ROOT, 'tools', 'silent-wav.b64'), 'utf8').trim();
const unlockSrc = fs.readFileSync(path.join(ROOT, 'tools', 'ios-unlock.js'), 'utf8').replace('__SILENT_URI__', silentUri);
fs.writeFileSync(path.join(OUT, 'ios-unlock.js'), unlockSrc, 'utf8');
fs.copyFileSync(path.join(ROOT, 'tools', 'ios-native-audio.js'), path.join(OUT, 'ios-native-audio.js'));
fs.copyFileSync(path.join(ROOT, 'tools', 'ios-zh.js'), path.join(OUT, 'ios-zh.js'));
fs.copyFileSync(path.join(ROOT, 'tools', 'ios-tutor.js'), path.join(OUT, 'ios-tutor.js'));
fs.copyFileSync(path.join(ROOT, 'tools', 'ios-guide.js'), path.join(OUT, 'ios-guide.js'));

// 原生 AVAudioEngine 使用的 Salamander 真实钢琴采样（30 个 MP3，约 2MB）
copyDir(path.join(ROOT, 'samples'), path.join(OUT, 'samples'));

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
