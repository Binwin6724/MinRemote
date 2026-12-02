"""Composes docs/images/overview.png (README hero) from the captured screenshots."""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

IMG = Path(__file__).resolve().parent / "images"
W, H = 1800, 1000


def rounded(im: Image.Image, r: int) -> Image.Image:
    mask = Image.new("L", im.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, *im.size), r, fill=255)
    out = im.convert("RGBA")
    out.putalpha(mask)
    return out


def shadow(canvas: Image.Image, box, r: int) -> None:
    sh = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle(box, r, fill=(0, 0, 0, 150))
    canvas.alpha_composite(sh.filter(ImageFilter.GaussianBlur(28)))


def main() -> None:
    bg = Image.new("RGBA", (W, H))
    d = ImageDraw.Draw(bg)
    for y in range(H):  # dark diagonal-ish gradient with a hint of the app green
        t = y / H
        d.line((0, y, W, y), fill=(int(22 + 10 * t), int(26 + 18 * (1 - t)), int(30 + 14 * t)))
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse((150, 100, 1050, 1000), fill=(140, 198, 63, 40))
    bg.alpha_composite(glow.filter(ImageFilter.GaussianBlur(160)))

    win = Image.open(IMG / "windows-pairing.png")
    win = win.resize((int(win.width * 1.25), int(win.height * 1.25)), Image.LANCZOS)
    wx, wy = 1020, (H - win.height) // 2
    shadow(bg, (wx, wy + 16, wx + win.width, wy + win.height + 16), 12)
    bg.alpha_composite(rounded(win, 10), (wx, wy))

    for i, (name, x) in enumerate((("phone-media.png", 160), ("phone-trackpad.png", 560))):
        ph = Image.open(IMG / name)
        ph = ph.resize((380, int(ph.height * 380 / ph.width)), Image.LANCZOS)
        frame = Image.new("RGBA", (ph.width + 24, ph.height + 24), (8, 9, 11, 255))
        frame = rounded(frame, 54)
        frame.alpha_composite(rounded(ph, 42), (12, 12))
        y = (H - frame.height) // 2 + (30 if i == 0 else -30)
        shadow(bg, (x, y + 20, x + frame.width, y + frame.height + 20), 54)
        bg.alpha_composite(frame, (x, y))

    bg.convert("RGB").save(IMG / "overview.png", optimize=True)
    print("wrote", IMG / "overview.png")


if __name__ == "__main__":
    main()
