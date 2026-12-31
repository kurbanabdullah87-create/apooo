from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "artifacts" / "play-store"
OUT.mkdir(parents=True, exist_ok=True)
S = 2
W, H = 1024, 500
canvas = Image.new("RGB", (W * S, H * S))
pixels = canvas.load()
for y in range(H * S):
    for x in range(W * S):
        t = min(1, (x / (W * S)) * .78 + (y / (H * S)) * .22)
        pixels[x, y] = tuple(round(a + (b - a) * t) for a, b in zip((8, 17, 32), (17, 64, 69)))
draw = ImageDraw.Draw(canvas)
def box(coords):
    return tuple(round(v * S) for v in coords)
def font(size, bold=False):
    name = "DejaVuSans-Bold.ttf" if bold else "DejaVuSans.ttf"
    return ImageFont.truetype(str(ROOT / "public" / "fonts" / name), size * S)
def label(x, y, value, size, color, bold=False):
    draw.text((x*S, y*S), value, font=font(size, bold), fill=color)
for x in range(0, W, 32):
    draw.line(box((x, 0, x, H)), fill=(23, 47, 59), width=1)
for y in range(0, H, 32):
    draw.line(box((0, y, W, y)), fill=(23, 47, 59), width=1)
draw.rounded_rectangle(box((48, 62, 227, 68)), radius=3*S, fill="#5be0c1")
label(48, 102, "Yevmiyelerim", 57, "#f1f8fa", True)
label(50, 190, "Saha işleri ve finans", 30, "#a9e9dc", True)
label(50, 254, "İşlerinizi, müşterilerinizi ve", 21, "#c1d3dc")
label(50, 288, "tahsilatlarınızı takip edin.", 21, "#c1d3dc")
draw.rounded_rectangle(box((49, 375, 424, 427)), radius=25*S, fill="#153e45", outline="#3c8e85", width=2*S)
label(70, 385, "İşler  ·  Cari  ·  Raporlar", 19, "#96f1db", True)
draw.rounded_rectangle(box((644, 57, 970, 443)), radius=36*S, fill="#101f32", outline="#407078", width=2*S)
icon = Image.open(ROOT / "public" / "icon-512.png").convert("RGBA").resize((266*S, 266*S), Image.Resampling.LANCZOS)
canvas.paste(icon, (674*S, 87*S), icon)
label(688, 368, "Saha yönetimi", 21, "#d1e7e7", True)
canvas.resize((W, H), Image.Resampling.LANCZOS).save(OUT / "feature-graphic.png", optimize=True)
original = Image.open(ROOT / "public" / "icon-512.png").convert("RGBA")
original.resize((512, 512), Image.Resampling.LANCZOS).save(OUT / "play-icon.png", optimize=True)
