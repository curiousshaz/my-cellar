from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parent.parent
SHOTS = ROOT / "_shots"

# Four key moments from the interactive prototype, assembled as one overview.
FRAMES = [
    ("03-scan-viewfinder.png", "01", "拍下酒标", "相机取景 · 等待你的快门"),
    ("07-note-filled.png", "02", "写下这一口", "时间、场合、配餐、醒酒方式都能记下"),
    ("08-celebration.png", "03", "新宝藏入库", "新产区与新葡萄，各盖一枚邮戳"),
    ("11-share-card.png", "04", "生成藏宝卡", "价格与位置，由你决定露多少"),
]

W, H = 1818, 1060
BG_TOP = (38, 16, 28)
BG_BOTTOM = (15, 10, 14)
img = Image.new("RGB", (W, H), BG_BOTTOM)
draw = ImageDraw.Draw(img)

# subtle vertical wine gradient
for y in range(H):
    t = y / max(1, H - 1)
    c = tuple(round(BG_TOP[i] * (1 - t) + BG_BOTTOM[i] * t) for i in range(3))
    draw.line([(0, y), (W, y)], fill=c)

# soft top glow
glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
gd = ImageDraw.Draw(glow)
for r, a in [(620, 5), (500, 6), (380, 8), (260, 12), (150, 18)]:
    gd.ellipse((W * 0.66 - r, 60 - r * 0.55, W * 0.66 + r, 60 + r * 0.55), fill=(153, 67, 88, a))
img = Image.alpha_composite(img.convert("RGBA"), glow).convert("RGB")
draw = ImageDraw.Draw(img)

FONT_CN = "C:/Windows/Fonts/msyh.ttc"
FONT_CN_B = "C:/Windows/Fonts/msyhbd.ttc"
FONT_SERIF = "C:/Windows/Fonts/simsun.ttc"
FONT_EN = "C:/Windows/Fonts/palab.ttf"

def font(path, size):
    try:
        return ImageFont.truetype(path, size)
    except OSError:
        return ImageFont.truetype(FONT_CN, size)

GOLD = (226, 183, 109)
CREAM = (255, 246, 230)
MUTED = (201, 177, 150)

draw.line((26, 38, 64, 38), fill=GOLD, width=2)
draw.text((76, 26), "MY CELLAR  ·  CORE FLOWS", font=font(FONT_EN, 15), fill=GOLD)
draw.text((26, 50), "四个瞬间，走完一圈寻宝", font=font(FONT_SERIF, 38), fill=CREAM)
draw.text((W - 30, 62), "My Cellar · 可交互原型关键界面", font=font(FONT_CN, 15), fill=MUTED, anchor="ra")

phone_w, phone_h = 422, 868
gap = 26
start_x = (W - (phone_w * 4 + gap * 3)) // 2
phone_y = 112
radius = 58
mask = Image.new("L", (phone_w, phone_h), 0)
ImageDraw.Draw(mask).rounded_rectangle((0, 0, phone_w - 1, phone_h - 1), radius=radius, fill=255)

for i, (filename, num, title, desc) in enumerate(FRAMES):
    x = start_x + i * (phone_w + gap)
    shot = Image.open(SHOTS / filename).convert("RGB")
    crop = shot.crop((217, 74, 217 + phone_w, 74 + phone_h))
    # warm shadow / halo behind the device
    halo = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(halo).rounded_rectangle((x - 9, phone_y - 7, x + phone_w + 9, phone_y + phone_h + 11), radius=radius + 8, fill=(0, 0, 0, 80))
    img.paste(Image.alpha_composite(img.convert("RGBA"), halo).convert("RGB"))
    img.paste(crop, (x, phone_y), mask)
    draw = ImageDraw.Draw(img)
    draw.text((x + 4, phone_y + phone_h + 19), num, font=font(FONT_EN, 17), fill=GOLD)
    draw.text((x + 36, phone_y + phone_h + 15), title, font=font(FONT_CN_B, 20), fill=CREAM)
    draw.text((x + 4, phone_y + phone_h + 46), desc, font=font(FONT_CN, 12), fill=MUTED)

draw.text((W - 26, H - 16), "概念原型 · 酒款与人物均为虚构", font=font(FONT_CN, 11), fill=(150, 131, 118), anchor="rb")
out = ROOT / "核心交互预览.png"
img.save(out, optimize=True)
print(f"Saved {out} ({out.stat().st_size} bytes)")


# Two-panel close-up of the newly added tasting-context fields.
W2, H2 = 922, 1050
img2 = Image.new("RGB", (W2, H2), BG_BOTTOM)
d2 = ImageDraw.Draw(img2)
for y in range(H2):
    t = y / max(1, H2 - 1)
    c = tuple(round(BG_TOP[i] * (1 - t) + BG_BOTTOM[i] * t) for i in range(3))
    d2.line([(0, y), (W2, y)], fill=c)
d2.line((26, 38, 64, 38), fill=GOLD, width=2)
d2.text((76, 26), "MY CELLAR  ·  TASTING CONTEXT", font=font(FONT_EN, 15), fill=GOLD)
d2.text((26, 50), "这一瓶的现场，随时补全", font=font(FONT_SERIF, 38), fill=CREAM)
d2.text((W2 - 30, 62), "收藏详情与编辑", font=font(FONT_CN, 15), fill=MUTED, anchor="ra")

context_frames = [
    ("10b-detail-context.png", "01", "收藏详情", "时间、场合、配餐、醒酒方式一目了然"),
    ("10c-edit-context.png", "02", "随时修改", "保存后立即更新，刷新与重开仍在"),
]
W_CTX = 922
gap2 = 26
start_x2 = (W_CTX - (phone_w * 2 + gap2)) // 2
for i, (filename, num, title, desc) in enumerate(context_frames):
    x = start_x2 + i * (phone_w + gap2)
    shot = Image.open(SHOTS / filename).convert("RGB")
    crop = shot.crop((217, 74, 217 + phone_w, 74 + phone_h))
    halo = Image.new("RGBA", (W2, H2), (0, 0, 0, 0))
    ImageDraw.Draw(halo).rounded_rectangle((x - 9, phone_y - 7, x + phone_w + 9, phone_y + phone_h + 11), radius=radius + 8, fill=(0, 0, 0, 80))
    img2.paste(Image.alpha_composite(img2.convert("RGBA"), halo).convert("RGB"))
    img2.paste(crop, (x, phone_y), mask)
    d2 = ImageDraw.Draw(img2)
    d2.text((x + 4, phone_y + phone_h + 19), num, font=font(FONT_EN, 17), fill=GOLD)
    d2.text((x + 36, phone_y + phone_h + 15), title, font=font(FONT_CN_B, 20), fill=CREAM)
    d2.text((x + 4, phone_y + phone_h + 46), desc, font=font(FONT_CN, 12), fill=MUTED)
d2.text((W2 - 26, H2 - 16), "概念原型 · 酒款与人物均为虚构", font=font(FONT_CN, 11), fill=(150, 131, 118), anchor="rb")
out2 = ROOT / "品鉴现场预览.png"
img2.save(out2, optimize=True)
print(f"Saved {out2} ({out2.stat().st_size} bytes)")
