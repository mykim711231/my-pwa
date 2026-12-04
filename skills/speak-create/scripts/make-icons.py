"""아이콘 PNG 3종과 공유 QR svg를 만든다. 사용: python make-icons.py <icons 폴더> <앱 이름> <영문 언어명> <#색> <공개 주소>
필요: Pillow, qrcode. 글꼴은 Windows의 Segoe UI Bold(없으면 기본 글꼴)."""
import os
import sys

from PIL import Image, ImageDraw, ImageFont

out, app, lang, color, url = sys.argv[1:6]
os.makedirs(out, exist_ok=True)
S = 1024
FONT = r'C:\Windows\Fonts\segoeuib.ttf'


def font(size):
    try:
        return ImageFont.truetype(FONT, size)
    except OSError:
        return ImageFont.load_default(size)


def fit(draw, text, max_width, start):
    size = start
    while size > 20:
        f = font(size)
        if draw.textlength(text, font=f) <= max_width:
            return f
        size -= 4
    return font(20)


def draw_icon(scale):
    """scale<1이면 마스커블용으로 글자를 안쪽에 둔다."""
    im = Image.new('RGB', (S, S), color)
    d = ImageDraw.Draw(im)
    max_w = int(S * 0.68 * scale)
    f1, f2 = font(int(230 * scale)), fit(d, lang, max_w, int(170 * scale))
    b1, b2 = d.textbbox((0, 0), 'Speak', font=f1), d.textbbox((0, 0), lang, font=f2)
    h1, h2, gap = b1[3] - b1[1], b2[3] - b2[1], int(70 * scale)
    top = (S - (h1 + gap + h2)) // 2
    d.text(((S - (b1[2] - b1[0])) // 2 - b1[0], top - b1[1]), 'Speak', font=f1, fill='white')
    y2 = top + h1 + gap
    d.text(((S - (b2[2] - b2[0])) // 2 - b2[0], y2 - b2[1]), lang, font=f2, fill='white')
    ry = top + h1 + gap // 2
    d.rectangle([S // 2 - 120 * scale, ry - 3, S // 2 + 120 * scale, ry + 3], fill='white')
    return im


plain, safe = draw_icon(1.0), draw_icon(0.8)
plain.resize((512, 512), Image.LANCZOS).save(os.path.join(out, 'icon-512.png'), optimize=True)
plain.resize((192, 192), Image.LANCZOS).save(os.path.join(out, 'icon-192.png'), optimize=True)
plain.resize((180, 180), Image.LANCZOS).save(os.path.join(out, 'apple-touch-icon.png'), optimize=True)
safe.resize((512, 512), Image.LANCZOS).save(os.path.join(out, 'icon-maskable-512.png'), optimize=True)

import qrcode
import qrcode.image.svg

qr = qrcode.make(url, image_factory=qrcode.image.svg.SvgPathImage, box_size=10, border=1)
qr.save(os.path.join(out, app.lower() + '-qr.svg'))
print('icons ok')
