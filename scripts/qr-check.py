# 驗證 QR Code：各圖檔 × 劣化條件（縮小、模糊、傾斜、偏暗、灰階、JPEG）用 zxing 與 OpenCV 解碼，並逐格檢查動畫。
# 用法：uv run --no-project --with pillow,zxing-cpp,opencv-python-headless,numpy python scripts/qr-check.py
import io, pathlib
import cv2, numpy as np, zxingcpp
from PIL import Image, ImageEnhance, ImageFilter, ImageSequence
URL = 'https://paul-learning.dev/claude-demo-day/work.html?id=w_edc47dd5f079'
OUT = pathlib.Path(__file__).parent.parent / 'output' / 'qr'
def zx(im): return any(r.text == URL for r in zxingcpp.read_barcodes(im))
def cv(im): return cv2.QRCodeDetector().detectAndDecode(np.array(im)[:, :, ::-1].copy())[0] == URL
def fit(im, w): return im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
def tilt(im):
    a = np.array(im); h, w = a.shape[:2]
    m = cv2.getPerspectiveTransform(np.float32([[0,0],[w,0],[w,h],[0,h]]), np.float32([[w*.12,h*.06],[w*.92,0],[w,h],[0,h*.93]]))
    return Image.fromarray(cv2.warpPerspective(a, m, (w, h), borderValue=(90, 90, 90)))
def jpeg(im):
    b = io.BytesIO(); im.save(b, 'JPEG', quality=35); return Image.open(b).convert('RGB')
CASES = {'原尺寸 900': lambda i: fit(i, 900), '縮到 400': lambda i: fit(i, 400), '縮到 250': lambda i: fit(i, 250),
  '模糊': lambda i: fit(i, 700).filter(ImageFilter.GaussianBlur(3)), '傾斜': lambda i: tilt(fit(i, 900)),
  '偏暗 35%': lambda i: ImageEnhance.Brightness(fit(i, 700)).enhance(.35), '灰階': lambda i: fit(i, 700).convert('L').convert('RGB'),
  '低對比': lambda i: ImageEnhance.Contrast(fit(i, 700)).enhance(.4), 'JPEG 35': lambda i: jpeg(fit(i, 600))}
for f in ('qr-101.png', 'qr-101-poster.png'):
    im = Image.open(OUT / f).convert('RGB'); print(f, im.size)
    for n, fn in CASES.items(): t = fn(im); print(f'  {n:10} zxing={zx(t)} opencv={cv(t)}')
fr = [f.convert('RGB') for f in ImageSequence.Iterator(Image.open(OUT / 'qr-101.gif'))]
print('gif', fr[0].size, len(fr), '格 zxing', sum(map(zx, fr)), 'opencv', sum(map(cv, fr)))
