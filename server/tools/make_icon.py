"""Draws the MinRemote icon and writes assets/minremote.ico (+ a 1024px PNG)."""
from pathlib import Path

from PIL import Image, ImageDraw

S = 1024
OUT = Path(__file__).resolve().parent.parent / "assets"


def draw() -> Image.Image:
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((40, 40, S - 40, S - 40), radius=220, fill="#1d2024")
    # phone-shaped trackpad
    d.rounded_rectangle((250, 150, 774, 874), radius=90, outline="#8cc63f", width=48)
    d.line((290, 700, 734, 700), fill="#8cc63f", width=36)
    d.line((512, 700, 512, 834), fill="#8cc63f", width=36)
    # mouse pointer
    pts = [(450, 290), (450, 600), (525, 530), (580, 640), (630, 615), (575, 508), (670, 505)]
    d.polygon(pts, fill="white")
    return img


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    big = draw()
    big.save(OUT / "minremote.png")
    big.save(OUT / "minremote.ico", sizes=[(16, 16), (20, 20), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
    print("wrote", OUT)
