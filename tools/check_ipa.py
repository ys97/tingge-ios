import struct, plistlib, os, sys, zipfile

ipa = sys.argv[1]
out = os.path.join(os.environ.get("TEMP", "/tmp"), "tgcheck")
import shutil
shutil.rmtree(out, ignore_errors=True)
with zipfile.ZipFile(ipa) as z:
    z.extractall(out)

app = os.path.join(out, "Payload", "TingGe.app")
print("app dir exists:", os.path.isdir(app))
with open(os.path.join(app, "TingGe"), "rb") as f:
    magic, cputype, cpusub = struct.unpack("<IIi", f.read(12))
print("mach-o magic=%08x cputype=%08x (arm64=%08x) sub=%d" % (magic, cputype, 0x0100000C, cpusub))
with open(os.path.join(app, "Info.plist"), "rb") as f:
    pl = plistlib.load(f)
for k in ["CFBundleIdentifier", "CFBundleExecutable", "CFBundleDisplayName", "CFBundleShortVersionString",
          "CFBundleVersion", "MinimumOSVersion", "UIDeviceFamily", "UISupportedInterfaceOrientations",
          "UIRequiresFullScreen", "UIStatusBarHidden", "UIViewControllerBasedStatusBarAppearance",
          "CFBundleIcons", "DTPlatformName", "DTSDKName", "DTXcode"]:
    print("  %s: %s" % (k, pl.get(k)))
print("has _CodeSignature:", os.path.exists(os.path.join(app, "_CodeSignature")))
print("files:", sorted(os.listdir(app)))
html = open(os.path.join(app, "index.html"), encoding="utf-8").read()
print("analytics removed:", "workbuddy-analytics" not in html, "| inline script:", 'src="samples-inline.js"' in html)
