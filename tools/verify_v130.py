import zipfile, plistlib, struct, sys, os

p = sys.argv[1] if len(sys.argv) > 1 else "听歌能弹-v1.3.0-unsigned.ipa"
z = zipfile.ZipFile(p)
names = z.namelist()
app = "Payload/TingGe.app/"
pl = plistlib.loads(z.read(app + "Info.plist"))
print("ipa:", p, "size", round(os.path.getsize(p) / 1048576, 2), "MB")
print("version:", pl["CFBundleShortVersionString"], "build", pl["CFBundleVersion"], "| bundle", pl["CFBundleIdentifier"], "| name", pl["CFBundleDisplayName"])
html = z.read(app + "index.html").decode("utf-8")
print("html: native bridge =", "ios-native-audio.js" in html, "| in head =", html.find("ios-native-audio.js") < html.find("</head>"), "| title =", "<title>听歌能弹</title>" in html)
bridge = z.read(app + "ios-native-audio.js").decode("utf-8")
print("bridge: tgAudio =", 'messageHandlers.tgAudio' in bridge, "| playMidiNote hook =", "p.playMidiNote =" in bridge, "| no AudioContext =", "p.init = function () {};" in bridge)
samples = [n for n in names if n.startswith(app + "samples/") and n.endswith(".mp3")]
print("samples:", len(samples), "| size MB =", round(sum(z.getinfo(n).file_size for n in samples) / 1048576, 2))
print("vendor bloat removed =", not any("/vendor/" in n for n in names))
b = z.read(app + "TingGe")[:8]
print("mach-o:", hex(struct.unpack("<I", b[:4])[0]), "cpu:", hex(struct.unpack("<I", b[4:8])[0]), "| has _CodeSignature =", any("_CodeSignature" in n for n in names))
# 确认字符串里有原生引擎标识与采样目录
binary = z.read(app + "TingGe")
print("binary: NativePiano =", b"NativePiano" in binary, "| tgAudio =", b"tgAudio" in binary, "| samples =", b"samples" in binary)
