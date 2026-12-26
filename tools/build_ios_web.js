// 生成 iOS 包内网页资源：ios-build/web/
// 1) index.html 去掉外部脚本（离线包不能依赖 CDN），并改为先加载 samples-inline.js
// 2) 30 个 Salamander 采样内联为 base64（file:// 下 WKWebView 的 fetch 不可用）
// 3) 复制 styles.css / app.js / icons / manifest
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'ios-build', 'web');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

// 1) index.html
let html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
html = html.replace(/[ \t]*<script[^>]*workbuddy-analytics[^>]*><\/script>\r?\n?/g, '');
if (!html.includes('src="app.js"')) throw new Error('index.html: app.js script tag not found');
html = html.replace('<script src="app.js"></script>', '<script src="samples-inline.js"></script>\n<script src="app.js"></script>');
if (!html.includes('samples-inline.js')) throw new Error('index.html: inline script not injected');
fs.writeFileSync(path.join(OUT, 'index.html'), html, 'utf8');

// 2) 其余静态文件
for (const f of ['styles.css', 'app.js', 'manifest.webmanifest']) {
  fs.copyFileSync(path.join(ROOT, f), path.join(OUT, f));
}
const iconsSrc = path.join(ROOT, 'icons');
const iconsOut = path.join(OUT, 'icons');
fs.mkdirSync(iconsOut, { recursive: true });
for (const f of fs.readdirSync(iconsSrc)) {
  if (f.endsWith('.png')) fs.copyFileSync(path.join(iconsSrc, f), path.join(iconsOut, f));
}

// 3) samples-inline.js
const samplesDir = path.join(ROOT, 'samples');
const files = fs.readdirSync(samplesDir).filter(f => f.endsWith('.mp3')).sort();
if (files.length !== 30) throw new Error('expected 30 samples, got ' + files.length);
const pairs = files.map(f => {
  const name = f.replace(/\.mp3$/, '');
  const b64 = fs.readFileSync(path.join(samplesDir, f)).toString('base64');
  return JSON.stringify(name) + ':"data:audio/mpeg;base64,' + b64 + '"';
});
fs.writeFileSync(path.join(OUT, 'samples-inline.js'), 'window.__TG_SAMPLES__={' + pairs.join(',') + '};', 'utf8');

let total = 0;
for (const f of ['index.html', 'styles.css', 'app.js', 'samples-inline.js']) total += fs.statSync(path.join(OUT, f)).size;
console.log('ios web ready:', fs.readdirSync(OUT).join(', '), '| core bytes:', total);
