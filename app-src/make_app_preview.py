from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
WORK = ROOT.parent
SHOTS = WORK / ".app-test" / "shots"

W, H = 1970, 1168
TOP, BOTTOM = (38, 16, 28), (15, 10, 14)
GOLD, CREAM, MUTED = (226, 183, 109), (255, 246, 230), (201, 177, 150)
img = Image.new("RGB", (W, H), BOTTOM)
d = ImageDraw.Draw(img)
for y in range(H):
    t = y / (H - 1)
    d.line([(0, y), (W, y)], fill=tuple(round(TOP[i] * (1 - t) + BOTTOM[i] * t) for i in range(3)))

def font(path, size):
    try:
        return ImageFont.truetype(path, size)
    except OSError:
        return ImageFont.truetype("C:/Windows/Fonts/msyh.ttc", size)

CN, CNB, SERIF, EN = "C:/Windows/Fonts/msyh.ttc", "C:/Windows/Fonts/msyhbd.ttc", "C:/Windows/Fonts/simsun.ttc", "C:/Windows/Fonts/palab.ttf"
d.line((28, 38, 66, 38), fill=GOLD, width=2)
d.text((78, 26), "MY CELLAR  ·  STANDALONE APP", font=font(EN, 15), fill=GOLD)
d.text((28, 50), "不是展示页，是一本真正能用的私人酒窖", font=font(SERIF, 38), fill=CREAM)
d.text((W - 30, 62), "拖拽取景 · 本机 OCR 预填 · 海报导出 · 盲猜链接 · 备份恢复", font=font(CN, 15), fill=MUTED, anchor="ra")

FRAMES = [
    ("30-clean-home.png", "01", "我的酒窖", "真实照片、回退封面与搜索筛选"),
    ("33-clean-editor.png", "02", "记下这一瓶", "拖拽取景、本机 OCR 预填，保留手改"),
    ("31-clean-passport.png", "03", "风土护照", "从真实记录自动累积邮戳、图鉴与徽章"),
    ("14-share-card.png", "04", "藏宝卡", "1080×1440 真实导出，可隐藏价格与位置"),
]
frame_w, frame_h, gap = 460, 940, 26
start_x = (W - (frame_w * 4 + gap * 3)) // 2
top = 112
mask = Image.new("L", (frame_w, frame_h), 0)
ImageDraw.Draw(mask).rounded_rectangle((0, 0, frame_w - 1, frame_h - 1), radius=34, fill=255)
for i, (filename, num, title, desc) in enumerate(FRAMES):
    x = start_x + i * (frame_w + gap)
    shot = Image.open(SHOTS / filename).convert("RGB")
    crop = shot.crop((490, 50, 490 + frame_w, 50 + frame_h))
    halo = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(halo).rounded_rectangle((x - 9, top - 7, x + frame_w + 9, top + frame_h + 11), radius=42, fill=(0, 0, 0, 85))
    img.paste(Image.alpha_composite(img.convert("RGBA"), halo).convert("RGB"))
    img.paste(crop, (x, top), mask)
    d = ImageDraw.Draw(img)
    d.text((x + 4, top + frame_h + 19), num, font=font(EN, 17), fill=GOLD)
    d.text((x + 36, top + frame_h + 15), title, font=font(CNB, 20), fill=CREAM)
    d.text((x + 4, top + frame_h + 46), desc, font=font(CN, 12), fill=MUTED)
d.text((W - 26, H - 15), "My Cellar app.html · 单文件离线可用 · 无账号、无服务器", font=font(CN, 11), fill=(150, 131, 118), anchor="rb")
out = ROOT / "应用版预览.png"
img.save(out, optimize=True)
print("Saved", out, out.stat().st_size, "bytes")
