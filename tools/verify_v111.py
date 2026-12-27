# -*- coding: utf-8 -*-
import sys, zipfile, plistlib, struct
sys.stdout.reconfigure(encoding="utf-8")
ipa = sys.argv[1]
z = zipfile.ZipFile(ipa)
names = z.namelist()
app = "Payload/TingGe.app/"
pl = plistlib.loads(z.read(app + "Info.plist"))
print("version:", pl["CFBundleShortVersionString"], "build", pl["CFBundleVersion"], "| minOS", pl.get("MinimumOSVersion"))
print("zh js:", app + "ios-zh.js" in names, "| unlock:", app + "ios-unlock.js" in names, "| index:", app + "index.html" in names)
html = z.read(app + "index.html").decode("utf-8")
print("html lang zh:", 'lang="zh-CN"' in html, "| title zh:", "<title>听歌能弹</title>" in html)
pos = html.find("ios-unlock.js")
print("unlock in head:", pos > 0 and pos < html.find("<body"))
ul = z.read(app + "ios-unlock.js").decode("utf-8")
print("silent uri embedded:", "data:audio/wav;base64" in ul, "| placeholder left:", "__SILENT_URI__" in ul, "| audioSession:", "navigator.audioSession" in ul)
zh = z.read(app + "ios-zh.js").decode("utf-8")
print("zh dict entries:", zh.count("': '"), "| regex rules:", zh.count("function (m)"))
b = z.read(app + "TingGe")[:8]
print("mach-o magic:", hex(struct.unpack("<I", b[:4])[0]), "| cpu:", hex(struct.unpack("<I", b[4:8])[0]))
print("total files:", len([n for n in names if not n.endswith("/")]), "| size:", round(sum(i.file_size for i in z.infolist()) / 1048576, 2), "MB uncompressed")
