from PIL import Image, ImageDraw, ImageFilter

S = 1024
img = Image.new("RGB", (S, S), "#0d0e12")
d = ImageDraw.Draw(img)
for y in range(S):
    t = y / S
    r = int(26 + (11 - 26) * t)
    g = int(28 + (12 - 28) * t)
    b = int(35 + (16 - 35) * t)
    d.line([(0, y), (S, y)], fill=(r, g, b))

glow = Image.new("RGB", (S, S), (0, 0, 0))
gd = ImageDraw.Draw(glow)
gd.ellipse([120, 150, 904, 934], fill=(88, 62, 24))
glow = glow.filter(ImageFilter.GaussianBlur(150))
img = Image.blend(img, Image.blend(img, glow, 0.55), 0.55)
d = ImageDraw.Draw(img)

x0, x1 = 148, 876
ky0, ky1 = 452, 862
n = 7
kw = (x1 - x0) / n
gap = 7
for i in range(n):
    l = x0 + i * kw + gap / 2
    r = x0 + (i + 1) * kw - gap / 2
    key = Image.new("RGB", (int(r - l), int(ky1 - ky0)), "#efe6d2")
    kd = ImageDraw.Draw(key)
    for yy in range(key.height):
        t = yy / key.height
        c = (int(250 - 26 * t), int(243 - 28 * t), int(226 - 30 * t))
        kd.line([(0, yy), (key.width, yy)], fill=c)
    mask = Image.new("L", key.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, key.width - 1, key.height + 30], radius=16, fill=255)
    img.paste(key, (int(l), ky0), mask)
    d.line([(l + 4, ky1 - 3), (r - 4, ky1 - 3)], fill=(196, 184, 160), width=3)

for i in [0, 1, 3, 4, 5]:
    cx = x0 + (i + 1) * kw
    bw = 62
    bl, br = cx - bw / 2, cx + bw / 2
    bl_y, br_y = ky0 - 8, ky0 + 248
    d.rounded_rectangle([bl, bl_y, br, br_y], radius=14, fill="#15171c")
    d.rounded_rectangle([bl + 6, bl_y + 6, br - 6, br_y - 26], radius=10, outline="#2b2f38", width=3)

cx = x0 + kw / 2
cy = ky0 + 96
halo = Image.new("RGB", (S, S), (0, 0, 0))
ImageDraw.Draw(halo).ellipse([cx - 70, cy - 70, cx + 70, cy + 70], fill=(226, 168, 60))
halo = halo.filter(ImageFilter.GaussianBlur(36))
img = Image.blend(img, Image.blend(img, halo, 0.4), 0.55)
d = ImageDraw.Draw(img)
d.ellipse([cx - 26, cy - 26, cx + 26, cy + 26], fill=(238, 184, 78))
d.ellipse([cx - 26, cy - 26, cx + 26, cy + 26], outline=(255, 228, 170), width=4)

d.line([(x0, 392), (x0 + 150, 392)], fill=(232, 180, 84), width=10)
d.ellipse([x0 + 168, 376, x0 + 200, 408], fill=(232, 180, 84))

for size, name in [(512, "icon-512.png"), (192, "icon-192.png"), (180, "apple-touch-icon.png"), (1024, "icon-1024.png")]:
    img.resize((size, size), Image.LANCZOS).save(f"icons/{name}")
print("icons ok")
