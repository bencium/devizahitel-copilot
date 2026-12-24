#!/usr/bin/env python3
"""
Generate realistic binary OCR & Digital PDF test fixtures programmatically:
1. scanned-contract.pdf  (2-page scanned-image PDF, zero text layer, Hungarian diacritics)
2. photographed-page.png (phone-photo simulation with heavy diagonal shadow gradient + blur + grain)
"""
from pathlib import Path
import random
from PIL import Image, ImageDraw, ImageFont, ImageFilter

OUT_DIR = Path(__file__).resolve().parent.parent / "src/web/tests/fixtures"
OUT_DIR.mkdir(parents=True, exist_ok=True)

FONT_PATH = "/System/Library/Fonts/Supplemental/Arial.ttf"
font_title = ImageFont.truetype(FONT_PATH, 42)
font_body = ImageFont.truetype(FONT_PATH, 30)

PAGE1_LINES = [
    "DEVIZAALAPÚ JELZÁLOGKÖLCSÖN-SZERZŐDÉS",
    "",
    "1. Szerződő felek és alapadatok",
    "Hitelező: Erste Bank Hungary Zrt.",
    "Adós: Kovács János (anyja neve: Szabó Mária)",
    "Szerződésszám: CHF-2007/884422",
    "Kölcsön összege: 85 000 CHF",
    "Folyósított forintösszeg: 14 297 000 Ft",
    "Szerződéskötés dátuma: 2007.06.15.",
    "Ügyleti kamat: 4,5%",
    "Futamidő: 20 év",
]

PAGE2_LINES = [
    "2. Árfolyamkockázat és törlesztés",
    "",
    "Az árfolyamkockázatot teljes mértékben az adós viseli.",
    "A bank eltérő vételi és eladási árfolyamot alkalmaz.",
    "Összes befizetés: 24 600 000 Ft",
    "",
    "Kelt: Budapest, 2007.06.15.",
]

PHOTO_LINES = [
    "ELSZÁMOLÓ LEVÉL ÉS FELSZÓLÍTÁS",
    "",
    "Hitelező: OTP Bank Nyrt.",
    "Adós: Nagy Éva",
    "Kölcsön összege: 42 000 EUR",
    "Szerződéskötés dátuma: 2008.01.15.",
    "Ügyleti kamat: 5,2%",
    "Futamidő: 15 év",
    "Összes befizetés: 18 500 000 Ft",
    "2014. évi XL. törvény szerinti elszámoló levél.",
    "Visszatérítés összege: 620 000 Ft készpénzben kifizetve.",
]


def render_page(lines, width=1654, height=2339, bg=(252, 251, 248)):
    img = Image.new("RGB", (width, height), bg)
    draw = ImageDraw.Draw(img)
    y = 140
    for idx, line in enumerate(lines):
        f = font_title if idx == 0 else font_body
        draw.text((120, y), line, fill=(28, 30, 34), font=f)
        y += 72 if idx == 0 else 56
    return img


# 1. Scanned 2-page PDF (pure raster images, slight scanner blur + tiny rotation)
scan1 = render_page(PAGE1_LINES).rotate(0.4, expand=False, fillcolor=(248, 247, 244))
scan2 = render_page(PAGE2_LINES).rotate(-0.3, expand=False, fillcolor=(248, 247, 244))
scan1 = scan1.filter(ImageFilter.GaussianBlur(radius=0.4))
scan2 = scan2.filter(ImageFilter.GaussianBlur(radius=0.4))
scan1.save(
    OUT_DIR / "scanned-contract.pdf",
    "PDF",
    resolution=200.0,
    save_all=True,
    append_images=[scan2],
)

# 2. Photographed page PNG with heavy diagonal lighting shadow + warm paper + grain
photo = render_page(PHOTO_LINES, width=1600, height=1200, bg=(244, 236, 222))
photo = photo.rotate(-0.8, expand=False, fillcolor=(220, 210, 195))
photo = photo.filter(ImageFilter.GaussianBlur(radius=0.6))

# Apply heavy diagonal shadow gradient (left/bottom dark shadow lum ~95, right/top bright ~240)
rng = random.Random(42)
px = photo.load()
w, h = photo.size
for y in range(h):
    for x in range(w):
        # Diagonal shadow factor from 0.42 (bottom-left dark shadow) to 1.0 (top-right bright)
        t = (x / w) * 0.65 + (1.0 - y / h) * 0.35
        shade = 0.42 + 0.58 * t
        noise = rng.randint(-5, 5)
        r, g, b = px[x, y]
        px[x, y] = (
            max(0, min(255, int(r * shade + noise))),
            max(0, min(255, int(g * shade + noise))),
            max(0, min(255, int(b * shade + noise))),
        )

photo.save(OUT_DIR / "photographed-page.png", "PNG")
print("Generated fixtures in", OUT_DIR)
