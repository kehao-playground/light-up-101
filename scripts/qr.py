# 產生「點亮 101」QR Code：夜景直接畫在 QR 模組的顏色裡，不遮任何資料格（海報、方形圖、動畫）。
# 用法：uv run --no-project --with segno,pillow,fonttools,brotli python scripts/qr.py
import io, math, pathlib, random
import segno
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

URL = 'https://paul-learning.dev/claude-demo-day/work.html?id=w_edc47dd5f079'
ROOT = pathlib.Path(__file__).parent.parent
OUT = ROOT / 'output' / 'qr'
S = 6                      # 每個 QR 模組切成 6×6 小像素
Q = 4                      # 靜區（模組數），規格要求至少 4
PAPER = (255, 246, 230)    # 靜區底色

qr = segno.make(URL, error='h', micro=False, boost_error=False)
M = [[bool(v) for v in row] for row in qr.matrix]
N = len(M)
C = N / 2


def mix(a, b, t):
    t = max(0, min(1, t))
    return tuple(round(x + (y - x) * t) for x, y in zip(a, b))


def grad(stops, t):
    for (t0, c0), (t1, c1) in zip(stops, stops[1:]):
        if t <= t1:
            return mix(c0, c1, (t - t0) / (t1 - t0))
    return stops[-1][1]


# 深色一律夠暗、淺色一律夠亮；圖案只靠色相分出來
SKY_D = [(0, (20, 18, 62)), (.45, (52, 30, 104)), (.72, (112, 32, 100)), (.86, (150, 44, 70)), (1, (60, 24, 72))]
SKY_L = [(0, (226, 224, 255)), (.45, (240, 222, 255)), (.72, (255, 220, 232)), (.86, (255, 224, 200)), (1, (255, 236, 214))]
TIER0, TIER_H, TIERS = 10.0, 3.0, 8        # 八段塔身，每段三個模組高
BASE = TIER0 + TIER_H * TIERS              # 塔座頂端
GROUND = N - 3.0
BURSTS = [(10.5, 15.5, 6.2, 'pink'), (N - 9.5, 12.5, 5.6, 'mint'), (N - 7, 23.5, 4.6, 'gold'), (5.5, 25.5, 4.0, 'gold')]
HUES = {'pink': ((172, 18, 92), (255, 190, 214)), 'mint': ((0, 98, 92), (160, 246, 214)), 'gold': ((150, 66, 0), (255, 220, 130))}


def tower(x, y):
    """回傳 (段號, 是否為段緣)；段號 0 為最下段、8 為塔尖、-1 為塔座；不在塔上回傳 None。"""
    d = abs(x - C)
    if 2 <= y < 7:
        return (8, False) if d < .5 else None
    if 7 <= y < 8.5:
        return (8, False) if d < 1.5 else None
    if 8.5 <= y < TIER0:
        return (8, False) if d < 2.5 else None
    if TIER0 <= y < BASE:
        i = int((y - TIER0) // TIER_H)
        f = (y - TIER0) % TIER_H / TIER_H       # 每段上寬下窄
        if d < 5.5 - 1.34 * f:
            return TIERS - 1 - i, f < .17
    if BASE <= y < GROUND:
        f = (y - BASE) / (GROUND - BASE)
        if d < 4.5 + 3 * f:
            return -1, f < .06
    return None


rnd = random.Random(101)
CITY, x0 = [], 0
while x0 < N:
    w = rnd.choice([3, 4, 5])
    CITY.append((x0, x0 + w, N - rnd.choice([5, 7, 8, 10, 11])))
    x0 += w


def finder(mx, my):
    return any(ox <= mx < ox + 7 and oy <= my < oy + 7 for ox, oy in ((0, 0), (N - 7, 0), (0, N - 7)))


def color(mx, my, sx, sy, lit, fire):
    dark = M[my][mx]
    x, y = mx + (sx + .5) / S, my + (sy + .5) / S
    edge = sx == 0 or sy == 0
    low = sx == S - 1 or sy == S - 1
    if finder(mx, my):
        c = (24, 18, 66) if dark else PAPER
        return mix(c, (255, 255, 255), .12) if dark and edge else c
    t = tower(x, y)
    if t:
        i, rim = t
        on = i < lit
        if dark:
            c = (0, 74, 92) if on else (18, 52, 92)
            if rim: c = (0, 104, 116)
        else:
            c = (255, 206, 92) if on else (190, 226, 240)
            if rim: c = (150, 240, 226)
            elif on and 1 <= sx <= 4 and 1 <= sy <= 4: c = (255, 226, 140)   # 亮著的窗
    else:
        c = grad(SKY_D if dark else SKY_L, y / N)
        for x1, x2, top in CITY:
            if x1 <= x < x2 and y >= top:
                c = (38, 24, 84) if dark else (255, 196, 128)
                if not dark and not (1 <= sx <= 4 and 1 <= sy <= 4): c = (236, 178, 140)
        if y >= GROUND:
            c = (28, 20, 70) if dark else (255, 214, 160)
        for bx, by, br, hue in BURSTS:
            r, a = math.hypot(x - bx, y - by), math.atan2(y - by, x - bx)
            reach = br * fire
            ray = abs((a / math.tau * 12 + .5) % 1 - .5) * math.tau / 12 * r
            if fire > 0 and r <= reach and (ray < .5 or r < 1):
                c = HUES[hue][0 if dark else 1]
    if dark:                                    # 方塊倒角
        if edge: c = mix(c, (255, 255, 255), .14)
        elif low: c = mix(c, (0, 0, 0), .28)
    return c


def render(lit=9, fire=1.0):
    im = Image.new('RGB', ((N + 2 * Q) * S,) * 2, PAPER)
    px = im.load()
    for my in range(N):
        for mx in range(N):
            for sy in range(S):
                for sx in range(S):
                    px[(mx + Q) * S + sx, (my + Q) * S + sy] = color(mx, my, sx, sy, lit, fire)
    return im


def up(im, k):
    return im.resize((im.width * k, im.height * k), Image.NEAREST)


def font(size):
    f = TTFont(ROOT / 'page' / 'unifont-tc.woff2')
    f.flavor = None
    b = io.BytesIO(); f.save(b); b.seek(0)
    return ImageFont.truetype(b, size)


def poster(art):
    """直式海報：像素全部先畫在小畫布，最後整數倍放大。"""
    W, H = 390, 520
    im = Image.new('RGB', (W, H))
    d = ImageDraw.Draw(im)
    for y in range(H):
        d.line([(0, y), (W, y)], fill=grad([(0, (10, 7, 34)), (.5, (37, 29, 73)), (.85, (110, 40, 100)), (1, (200, 96, 90))], (y // 6 * 6) / H))
    r = random.Random(7)
    for _ in range(70):
        x, y = r.randrange(W), r.randrange(H)
        d.rectangle([x, y, x + r.choice([0, 0, 1]), y + r.choice([0, 0, 1])], fill=(255, 244, 226))
    x = 0
    while x < W:                                 # 底部像素天際線
        w, h = r.choice([18, 24, 30, 36]), r.choice([24, 36, 48, 60])
        d.rectangle([x, H - h, x + w - 1, H], fill=r.choice([(28, 20, 54), (37, 29, 73), (21, 16, 44)]))
        for wy in range(H - h + 5, H - 3, 7):
            for wx in range(x + 4, x + w - 4, 6):
                if r.random() < .5: d.rectangle([wx, wy, wx + 2, wy + 3], fill=(255, 212, 138))
        x += w
    k = 3
    def stamp(mask, x, y, fill, k):
        m = mask.resize((mask.width * k, mask.height * k), Image.NEAREST)
        im.paste((10, 7, 34), (x + k, y + k), m); im.paste(fill, (x, y), m)
    title = Image.new('1', (96, 16)); td = ImageDraw.Draw(title); td.fontmode = '1'
    td.text((0, 0), '點亮１０１', font=font(16), fill=1)
    box = title.getbbox(); title = title.crop((box[0], 0, box[2], 16))
    stamp(title, (W - title.width * k) // 2, 16, (255, 244, 226), k)
    x, y = (W - art.width) // 2, 78
    d.rectangle([x - 8, y - 8, x + art.width + 7, y + art.height + 7], fill=(255, 212, 138))
    d.rectangle([x - 4, y - 4, x + art.width + 3, y + art.height + 3], fill=(59, 49, 104))
    im.paste(art, (x, y))
    line = Image.new('1', (240, 16)); ld = ImageDraw.Draw(line); ld.fontmode = '1'
    ld.text((0, 0), '掃碼放煙火，喜歡就投一票', font=font(16), fill=1)
    box = line.getbbox(); line = line.crop((box[0], 0, box[2], 16))
    stamp(line, (W - line.width) // 2, y + art.height + 18, (255, 212, 138), 1)
    return up(im, 6)


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    print('version', qr.designator, 'modules', N)
    art = render()
    up(art, 5).save(OUT / 'qr-101.png', optimize=True)
    poster(art).save(OUT / 'qr-101-poster.png', optimize=True)
    steps = [(l, 0, 260) for l in range(-1, 10)] + [(9, f, 130) for f in (.25, .5, .75)] + [(9, 1, 2600)]
    frames = [up(render(l, f), 2) for l, f, _ in steps]
    frames[0].save(OUT / 'qr-101.gif', save_all=True, append_images=frames[1:], duration=[t for *_, t in steps], loop=0, disposal=1)
