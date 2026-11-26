"""Exports chosen logos from variants.html to 4K PNG and builds the site images in img/.

Run: python3 brand/export.py   (needs Google Chrome; emblem-4k.png must exist, see render.sh)
"""
import re
import subprocess
from pathlib import Path

from PIL import Image

BRAND = Path(__file__).parent
IMG = BRAND.parent / "img"
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
FONTS = ("https://fonts.googleapis.com/css2?family=Marck+Script&family=Montserrat:wght@600;700;800;900"
         "&family=Playfair+Display:ital,wght@0,600;1,700&family=Unbounded:wght@500;700&display=swap")
LOGOS = {"v2": "logo-stamp-4k.png", "v3": "logo-horizontal-4k.png"}
WIDTH = 4096


def svg_of(card_id, html):
    m = re.search(rf'id="{card_id}">\s*(<svg.*?</svg>)', html, re.S)
    return m.group(1)


def render(card_id, out):
    html = (BRAND / "variants.html").read_text()
    style = re.search(r"<style>(.*?)</style>", html, re.S).group(1)
    svg = svg_of(card_id, html)
    x, y, w, h = map(float, re.search(r'viewBox="([^"]+)"', svg).group(1).split())
    height = round(WIDTH * h / w)
    page = BRAND / "_export.html"
    page.write_text(f'<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="{FONTS}">'
                    f'<style>{style} html,body{{margin:0;padding:0;background:transparent}}'
                    f'svg{{display:block;width:{WIDTH}px;height:{height}px}}</style></head><body>{svg}</body></html>')
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--virtual-time-budget=8000",
                    "--default-background-color=00000000", f"--window-size={WIDTH},{height}",
                    f"--screenshot={BRAND / out}", f"file://{page}"], check=True, stderr=subprocess.DEVNULL)
    page.unlink()
    im = Image.open(BRAND / out)
    box = im.getchannel("A").point(lambda v: 255 if v > 4 else 0).getbbox()
    pad = WIDTH // 40
    im = im.crop((box[0] - pad, box[1] - pad, box[2] + pad, box[3] + pad))
    im.save(BRAND / out, optimize=True)
    print(out, im.size)
    return im


def fit(im, size, bg=None):
    """Scales `im` into a size x size square (optionally on a solid background)."""
    canvas = Image.new("RGBA", (size, size), bg or (0, 0, 0, 0))
    t = im.copy()
    t.thumbnail((size, size), Image.LANCZOS)
    canvas.alpha_composite(t, ((size - t.width) // 2, (size - t.height) // 2))
    return canvas


if __name__ == "__main__":
    stamp = render("v2", LOGOS["v2"])
    horiz = render("v3", LOGOS["v3"])
    emblem = Image.open(BRAND / "emblem-4k.png")
    emblem = emblem.crop(emblem.getchannel("A").getbbox())
    fit(emblem, 256).save(IMG / "emblem-256.png", optimize=True)
    fit(emblem, 640).save(IMG / "emblem-640.png", optimize=True)
    fit(emblem, 64).save(IMG / "favicon.png", optimize=True)
    cream = (255, 248, 236, 255)
    icon = fit(emblem, 150)
    apple = Image.new("RGBA", (180, 180), cream)
    apple.alpha_composite(icon, (15, 15))
    apple.convert("RGB").save(IMG / "apple-touch-icon.png", optimize=True)
    fit(stamp, 640).save(IMG / "logo-stamp-640.png", optimize=True)
    og = Image.new("RGBA", (1200, 630), cream)
    s = stamp.copy(); s.thumbnail((560, 560), Image.LANCZOS)
    og.alpha_composite(s, ((1200 - s.width) // 2, (630 - s.height) // 2))
    og.convert("RGB").save(IMG / "og-image.jpg", quality=90)
    h = horiz.copy(); h.thumbnail((900, 900), Image.LANCZOS); h.save(IMG / "logo-horizontal-900.png", optimize=True)
    print("site images updated in", IMG)
