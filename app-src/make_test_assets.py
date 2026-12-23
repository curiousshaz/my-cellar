from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent.parent / ".app-test"
ROOT.mkdir(parents=True, exist_ok=True)

def font(path, size):
    try:
        return ImageFont.truetype(path, size)
    except OSError:
        return ImageFont.load_default()

def bottle_photo(filename, bg_top, bg_bottom, glass, foil, label, ink, accent, top_line, name_lines, sub, year):
    W, H = 1200, 900
    img = Image.new("RGB", (W, H))
    px = img.load()
    for y in range(H):
        t = y / (H - 1)
        c = tuple(round(bg_top[i] * (1 - t) + bg_bottom[i] * t) for i in range(3))
        for x in range(W):
            px[x, y] = c
    d = ImageDraw.Draw(img, "RGBA")
    # warm window light
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    for r, a in [(520, 8), (390, 9), (260, 12), (150, 20)]:
        gd.ellipse((850 - r, 210 - r, 850 + r, 210 + r), fill=(255, 221, 169, a))
    img = Image.alpha_composite(img.convert("RGBA"), glow).convert("RGB")
    d = ImageDraw.Draw(img, "RGBA")
    # table top
    d.polygon([(0, 690), (W, 650), (W, H), (0, H)], fill=(69, 43, 32, 110))
    d.rectangle((0, 690, W, H), fill=(35, 22, 19, 75))
    # shadow
    shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.ellipse((390, 740, 840, 835), fill=(0, 0, 0, 120))
    shadow = shadow.filter(ImageFilter.GaussianBlur(22))
    img = Image.alpha_composite(img.convert("RGBA"), shadow).convert("RGB")
    d = ImageDraw.Draw(img, "RGBA")
    cx = 600
    # bottle glass gradient-ish polygons
    d.rounded_rectangle((cx - 28, 154, cx + 28, 330), radius=12, fill=glass)
    d.polygon([(cx - 28, 300), (cx - 108, 390), (cx - 108, 782), (cx + 108, 782), (cx + 108, 390), (cx + 28, 300)], fill=glass)
    d.rounded_rectangle((cx - 102, 394, cx + 102, 782), radius=28, fill=glass)
    d.ellipse((cx - 66, 192, cx - 30, 480), fill=(255, 255, 255, 20))
    # foil
    d.rounded_rectangle((cx - 31, 148, cx + 31, 211), radius=10, fill=foil)
    d.rectangle((cx - 28, 207, cx + 28, 211), fill=(25, 15, 12, 100))
    # label
    lx, ly, lw, lh = cx - 78, 466, 156, 232
    d.rounded_rectangle((lx + 4, ly + 7, lx + lw + 4, ly + lh + 7), radius=5, fill=(0, 0, 0, 65))
    d.rounded_rectangle((lx, ly, lx + lw, ly + lh), radius=4, fill=label, outline=(70, 45, 25, 85), width=2)
    d.rectangle((lx, ly, lx + lw, ly + 8), fill=accent)
    f_top = font("C:/Windows/Fonts/palab.ttf", 10)
    f_name = font("C:/Windows/Fonts/georgia.ttf", 27)
    f_sub = font("C:/Windows/Fonts/palab.ttf", 10)
    f_year = font("C:/Windows/Fonts/georgia.ttf", 16)
    def center(text, y, f, fill):
        tw = d.textlength(text, font=f)
        d.text((cx - tw / 2, y), text, font=f, fill=fill)
    center(top_line, ly + 24, f_top, accent)
    y = ly + 55
    for line in name_lines:
        while d.textlength(line, font=f_name) > lw - 20:
            f_name = font("C:/Windows/Fonts/georgia.ttf", max(14, f_name.size - 1))
        center(line, y, f_name, ink)
        y += f_name.size + 7
    d.line((cx - 24, ly + 170, cx + 24, ly + 170), fill=accent, width=2)
    center(sub, ly + 184, f_sub, ink)
    center(year, ly + 205, f_year, accent)
    # noise/grain via slight blur? save
    img.save(ROOT / filename, quality=90)
    print("wrote", ROOT / filename)

bottle_photo("wine1.jpg", (112, 79, 58), (48, 29, 25), (28, 46, 36), (188, 145, 79), (242, 227, 202), (74, 25, 37), (138, 49, 65), "DOMAINE DES SECRETS", ["Clos des", "Secrets"], "PINOT NOIR · BOURGOGNE", "2019")
bottle_photo("wine2.jpg", (140, 135, 102), (58, 62, 45), (67, 84, 55), (212, 195, 148), (246, 240, 224), (51, 68, 47), (140, 155, 108), "DOMAINE DE LA LUNE", ["Lune", "Blanche"], "SANCERRE · SAUVIGNON BLANC", "2022")
bottle_photo("wine3.jpg", (126, 94, 65), (46, 32, 25), (45, 35, 28), (184, 137, 72), (234, 214, 183), (83, 35, 24), (159, 74, 40), "CELLER DEL NORD", ["Sol de", "Medianoche"], "PRIORAT · GARNACHA", "2020")
