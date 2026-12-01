"""Generate the application icons from a simple drawn mark (no external art needed)."""

from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "src-tauri" / "icons"
OUT.mkdir(parents=True, exist_ok=True)

SIZES = [32, 128, 256, 512]


def font(size: int) -> ImageFont.FreeTypeFont:
    for candidate in (
        "C:/Windows/Fonts/seguisb.ttf",
        "C:/Windows/Fonts/arialbd.ttf",
        "C:/Windows/Fonts/DejaVuSans-Bold.ttf",
    ):
        try:
            return ImageFont.truetype(candidate, size)
        except OSError:
            continue
    return ImageFont.load_default()


def draw_mark(size: int) -> Image.Image:
    scale = size / 512
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    # rounded gradient tile
    tile = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    td = ImageDraw.Draw(tile)
    pad = int(8 * scale)
    td.rounded_rectangle(
        (pad, pad, size - pad, size - pad),
        radius=int(112 * scale),
        fill=(79, 70, 229, 255),
    )
    for y in range(size):
        t = y / max(size - 1, 1)
        r = int(79 + (15 - 79) * t)
        g = int(70 + (23 - 70) * t)
        b = int(229 + (42 - 229) * t)
        if pad <= y < size - pad:
            td.line((pad, y, size - pad, y), fill=(r, g, b, 255))
    img.alpha_composite(tile)

    d = ImageDraw.Draw(img)
    f = font(int(300 * scale))
    text = "G"
    box = d.textbbox((0, 0), text, font=f)
    tw, th = box[2] - box[0], box[3] - box[1]
    d.text(
        ((size - tw) / 2 - box[0], (size - th) / 2 - box[1] - int(8 * scale)),
        text,
        font=f,
        fill=(255, 255, 255, 255),
    )
    # emerald accent
    r = int(22 * scale)
    cx, cy = int(390 * scale), int(378 * scale)
    d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(16, 185, 129, 255))
    return img


def main() -> None:
    marks = {s: draw_mark(s) for s in SIZES}
    for s in SIZES:
        marks[s].save(OUT / f"{s}x{s}.png")
    marks[512].save(OUT / "icon.png")
    # @2x is a 256px image named for a 128px logical size
    marks[256].save(OUT / "128x128@2x.png")
    marks[256].save(
        OUT / "icon.ico",
        format="ICO",
        sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
    )
    print(f"icons written to {OUT}")


if __name__ == "__main__":
    main()
