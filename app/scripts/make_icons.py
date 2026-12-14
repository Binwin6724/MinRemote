"""Draws the MinRemote phone-app icons into app/assets (same design as the Windows app icon).

    python scripts/make_icons.py
"""
from pathlib import Path

from PIL import Image, ImageDraw

ASSETS = Path(__file__).resolve().parent.parent / "assets"
BG = "#1d2024"
GREEN = "#8cc63f"


def glyph(size: int, scale: float, color_pad=GREEN, color_ptr="white", bg=None) -> Image.Image:
    """Trackpad-with-pointer glyph centred on a size x size canvas, occupying `scale` of it."""
    img = Image.new("RGBA", (size, size), bg or (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    s = size * scale / 724  # glyph was designed in a 724px box (250..974 on a 1024 canvas)
    ox = oy = (size - 724 * s) / 2

    def P(x, y):
        return (ox + (x - 150) * s, oy + (y - 150) * s)

    def W(w):
        return max(1, round(w * s))

    d.rounded_rectangle((*P(250, 150), *P(774, 874)), radius=W(90), outline=color_pad, width=W(48))
    d.line((*P(290, 700), *P(734, 700)), fill=color_pad, width=W(36))
    d.line((*P(512, 700), *P(512, 834)), fill=color_pad, width=W(36))
    pts = [(450, 290), (450, 600), (525, 530), (580, 640), (630, 615), (575, 508), (670, 505)]
    d.polygon([P(x, y) for x, y in pts], fill=color_ptr)
    return img


def main() -> None:
    # iOS / generic icon: full-bleed square (iOS rounds the corners itself; no transparency allowed)
    glyph(1024, 0.70, bg=BG).convert("RGB").save(ASSETS / "icon.png")
    # Android adaptive icon: glyph inside the 66% safe zone, solid background layer
    glyph(512, 0.52).save(ASSETS / "android-icon-foreground.png")
    Image.new("RGBA", (512, 512), BG).save(ASSETS / "android-icon-background.png")
    glyph(432, 0.52, color_pad="white", color_ptr="white").save(ASSETS / "android-icon-monochrome.png")
    # Splash + web favicon
    glyph(1024, 0.6).save(ASSETS / "splash-icon.png")
    glyph(48, 0.9, bg=BG).save(ASSETS / "favicon.png")
    print("icons written to", ASSETS)


if __name__ == "__main__":
    main()
