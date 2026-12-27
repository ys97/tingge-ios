import zipfile, plistlib, struct, sys

p = sys.argv[1] if len(sys.argv) > 1 else "听歌能弹-v1.2.0-unsigned.ipa"
z = zipfile.ZipFile(p)
names = z.namelist()
app = "Payload/TingGe.app/"
pl = plistlib.loads(z.read(app + "Info.plist"))
import os
print("ipa:", p, "size", round(os.path.getsize(p) / 1048576, 2), "MB")
print("version:", pl["CFBundleShortVersionString"], "build", pl["CFBundleVersion"], "| bundle", pl["CFBundleIdentifier"], "| name", pl["CFBundleDisplayName"])
html = z.read(app + "index.html").decode("utf-8")
print("html: tutor script =", "ios-tutor.js" in html, "| unlock in head =", html.find("ios-unlock.js") < html.find("</head>"), "| title =", "<title>听歌能弹</title>" in html)
tutor = z.read(app + "ios-tutor.js").decode("utf-8")
print("tutor: presets =", tutor.count("degrees: ["), "| demo text =", "示范 " in tutor, "| wrong-demo =", "是这样落到 Do 的" in tutor)
ae = z.read(app + "audio-engine.js").decode("utf-8")
i_start = ae.find("src.start(t);")
i_stop = ae.find("if (duration) src.stop(t + duration + 0.08);")
print("audio-engine: start before stop =", 0 <= i_start < i_stop, "| TG_FIX marker =", "TG_FIX" in ae)
b = z.read(app + "TingGe")[:8]
print("mach-o:", hex(struct.unpack("<I", b[:4])[0]), "cpu:", hex(struct.unpack("<I", b[4:8])[0]), "| has _CodeSignature =", any("_CodeSignature" in n for n in names))
print("files:", len([n for n in names if not n.endswith("/")]))
