#!/usr/bin/env python3
"""Generate app/icon.png (80x80, required by appinfo.json) without any deps.

The icon is kept out of git (binary); scripts/package-install.sh runs this
automatically when app/icon.png is missing.
"""
import os
import struct
import zlib

W = H = 80
OUT = os.path.join(os.path.dirname(__file__), "..", "app", "icon.png")


def px(x, y):
    # dark slate background, cyan play-triangle
    in_tri = 24 <= x <= 60 and abs(y - 40) <= (x - 24) * 0.55
    return (94, 194, 255, 255) if in_tri else (16, 20, 24, 255)


def chunk(tag, data):
    c = struct.pack(">I", len(data)) + tag + data
    return c + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)


raw = b"".join(
    b"\x00" + b"".join(bytes(px(x, y)) for x in range(W)) for y in range(H)
)
png = (
    b"\x89PNG\r\n\x1a\n"
    + chunk(b"IHDR", struct.pack(">IIBBBBB", W, H, 8, 6, 0, 0, 0))
    + chunk(b"IDAT", zlib.compress(raw, 9))
    + chunk(b"IEND", b"")
)
with open(OUT, "wb") as f:
    f.write(png)
print(f"wrote {OUT} ({len(png)} bytes)")
