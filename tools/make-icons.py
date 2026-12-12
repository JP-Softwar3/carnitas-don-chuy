"""Íconos de la app desde el logo (tools/logo-original.webp).

Uso:  python tools/make-icons.py
Escribe en assets/img/: logo.png (círculo con fondo transparente), icon-192.png, icon-512.png,
icon-maskable-512.png, apple-touch-icon.png y badge-96.png (silueta blanca para la barra de Android).
"""
import os

from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), 'assets', 'img')
src = Image.open(os.path.join(HERE, 'logo-original.webp')).convert('RGB')
W, H = src.size

# Borde exterior del aro rojo (para recortar el círculo justo)
def is_red(p):
    r, g, b = p
    return r > 170 and g < 55 and b < 70

cy = H // 2
left = next(x for x in range(W) if is_red(src.getpixel((x, cy))))
right = next(x for x in range(W - 1, -1, -1) if is_red(src.getpixel((x, cy))))
top = next(y for y in range(H) if is_red(src.getpixel((W // 2, y))))
bottom = next(y for y in range(H - 1, -1, -1) if is_red(src.getpixel((W // 2, y))))
cx, cyy = (left + right) / 2, (top + bottom) / 2
r = max(right - left, bottom - top) / 2 + 2
side = round(2 * r)
x0, y0 = round(cx - r), round(cyy - r)
box = (x0, y0, x0 + side, y0 + side)
crop = src.crop(box)
S = crop.size[0]

# Máscara circular suave (4x para bordes limpios)
big = Image.new('L', (S * 4, S * 4), 0)
ImageDraw.Draw(big).ellipse((0, 0, S * 4 - 1, S * 4 - 1), fill=255)
mask = big.resize((S, S), Image.LANCZOS)
logo = crop.convert('RGBA')
logo.putalpha(mask)
logo.resize((512, 512), Image.LANCZOS).save(os.path.join(OUT, 'logo.png'), optimize=True)


def on_white(size, scale):
    bg = Image.new('RGBA', (size, size), (255, 255, 255, 255))
    s = round(size * scale)
    bg.alpha_composite(logo.resize((s, s), Image.LANCZOS), ((size - s) // 2, (size - s) // 2))
    return bg.convert('RGB')


on_white(192, 0.94).save(os.path.join(OUT, 'icon-192.png'), optimize=True)
on_white(512, 0.94).save(os.path.join(OUT, 'icon-512.png'), optimize=True)
on_white(512, 0.80).save(os.path.join(OUT, 'icon-maskable-512.png'), optimize=True)
on_white(180, 0.94).save(os.path.join(OUT, 'apple-touch-icon.png'), optimize=True)
logo.resize((64, 64), Image.LANCZOS).save(os.path.join(OUT, 'favicon.png'), optimize=True)

# Silueta para la barra de estado de Android: el aro y el listón rojos, en blanco
red = Image.new('L', crop.size, 0)
px, rp = crop.load(), red.load()
for y in range(S):
    for x in range(S):
        if is_red(px[x, y]):
            rp[x, y] = 255
red = red.filter(ImageFilter.MaxFilter(5))
badge = Image.new('RGBA', crop.size, (255, 255, 255, 0))
badge.putalpha(red)
badge.resize((96, 96), Image.LANCZOS).save(os.path.join(OUT, 'badge-96.png'), optimize=True)
print('Listo:', OUT, 'círculo', box)
