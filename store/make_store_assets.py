"""Builds the Google Play listing graphics into store/play/.

    python store/make_store_assets.py

Inputs: docs/images/*.png (captured by app/scripts/screenshots.py) and server/assets/minremote.png.
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
IMG = ROOT / "docs" / "images"
OUT = ROOT / "store" / "play"
GREEN = (140, 198, 63)

SHOTS = [
    ("phone-trackpad.png", "Your phone is the trackpad", "Tap, scroll and drag, and see what you type"),
    ("phone-media.png", "Music and volume", "Play, pause, skip and mute from the couch"),
    ("phone-apps.png", "Switch apps", "Every open window, one tap away"),
    ("phone-fn.png", "Every key a laptop has", "Esc, arrows, F1–F12 and a number pad"),
    ("phone-browser.png", "Browser remote", "Tabs, zoom, reload and your bookmarks"),
    ("phone-power.png", "Power and shortcuts", "Sleep, shut down, lock, Ctrl, Alt and Win"),
    ("phone-computers.png", "Pair in seconds", "Scan the QR code or find your PC on Wi-Fi"),
]


def font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont:
    for name in (("segoeuib.ttf" if bold else "segoeui.ttf"), "arialbd.ttf" if bold else "arial.ttf"):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    return ImageFont.load_default(size)


def gradient(w: int, h: int) -> Image.Image:
    bg = Image.new("RGBA", (w, h))
    d = ImageDraw.Draw(bg)
    for y in range(h):
        t = y / h
        d.line((0, y, w, y), fill=(int(20 + 10 * t), int(24 + 14 * (1 - t)), int(28 + 12 * t)))
    glow = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse((-w * 0.3, -h * 0.2, w * 0.9, h * 0.5), fill=(*GREEN, 45))
    bg.alpha_composite(glow.filter(ImageFilter.GaussianBlur(w // 5)))
    return bg


def rounded(im: Image.Image, r: int) -> Image.Image:
    mask = Image.new("L", im.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, *im.size), r, fill=255)
    out = im.convert("RGBA")
    out.putalpha(mask)
    return out


def phone(shot: Image.Image, width: int) -> Image.Image:
    ph = shot.resize((width, int(shot.height * width / shot.width)), Image.LANCZOS)
    pad = width // 28
    frame = rounded(Image.new("RGBA", (ph.width + 2 * pad, ph.height + 2 * pad), (8, 9, 11, 255)), width // 7)
    frame.alpha_composite(rounded(ph, width // 9), (pad, pad))
    return frame


def centered(d: ImageDraw.ImageDraw, w: int, y: int, text: str, f, fill) -> None:
    tw = d.textlength(text, font=f)
    d.text(((w - tw) / 2, y), text, font=f, fill=fill)


def screenshot(src: str, title: str, sub: str, n: int) -> None:
    W, H = 1080, 1920
    bg = gradient(W, H)
    d = ImageDraw.Draw(bg)
    centered(d, W, 110, title, font(74, True), (245, 246, 248))
    centered(d, W, 210, sub, font(40), (170, 176, 182))
    ph = phone(Image.open(IMG / src), 700)
    x, y = (W - ph.width) // 2, 330
    sh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle((x, y + 30, x + ph.width, y + ph.height + 30), 100, fill=(0, 0, 0, 170))
    bg.alpha_composite(sh.filter(ImageFilter.GaussianBlur(40)))
    bg.alpha_composite(ph, (x, y))  # bottom of the phone runs off the canvas, like most store shots
    bg.convert("RGB").save(OUT / f"screenshot-{n}.png")


def feature_graphic() -> None:
    W, H = 1024, 500
    bg = gradient(W, H)
    d = ImageDraw.Draw(bg)
    icon = Image.open(ROOT / "server" / "assets" / "minremote.png").resize((150, 150), Image.LANCZOS)
    bg.alpha_composite(icon, (60, 90))
    d.text((60, 262), "MinRemote", font=font(72, True), fill=(245, 246, 248))
    d.text((62, 352), "Your phone is the remote", font=font(34), fill=(200, 205, 210))
    d.text((62, 396), "for your computer.", font=font(34), fill=GREEN)
    for i, src in enumerate(("phone-media.png", "phone-trackpad.png")):
        ph = phone(Image.open(IMG / src), 196)
        bg.alpha_composite(ph, (585 + i * 225, 50 + (35 if i == 0 else 0)))
    bg.convert("RGB").save(OUT / "feature-graphic.png")


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    Image.open(ROOT / "app" / "assets" / "icon.png").convert("RGB").resize((512, 512), Image.LANCZOS).save(OUT / "icon-512.png")
    feature_graphic()
    for n, (src, title, sub) in enumerate(SHOTS, 1):
        screenshot(src, title, sub, n)
    print("wrote", sorted(p.name for p in OUT.iterdir()))


if __name__ == "__main__":
    main()
