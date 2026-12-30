"""Decode one bounded JPEG, write only the decoded colour pixels to a fresh JPEG."""
import io
import sys

from PIL import Image


def clean(raw):
    if not 0 < len(raw) <= 96 * 1024:
        raise ValueError
    with Image.open(io.BytesIO(raw), formats=["JPEG"]) as image:
        short, long = sorted(image.size)
        if short > 540 or long > 960:
            raise ValueError
        pixels = Image.frombytes("RGB", image.size, image.convert("RGB").tobytes())
    out = io.BytesIO()
    pixels.save(out, "JPEG", quality=85, optimize=True)
    return out.getvalue()


if __name__ == "__main__":
    try:
        sys.stdout.buffer.write(clean(sys.stdin.buffer.read(96 * 1024 + 1)))
    except (ValueError, OSError, SyntaxError, Image.DecompressionBombError):
        sys.exit(2)
