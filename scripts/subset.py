# 由 Unifont 切出 Big5 常用字子集；其餘字需要時才從 CDN 載完整字型。用法：uv run --with fonttools,brotli python subset.py <unifont.woff2>
import sys, subprocess, pathlib
page = pathlib.Path(__file__).parent.parent / 'page'
cs = set(range(0x3000, 0x3020)) | set(range(0x3105, 0x312A)) | set(range(0xFF01, 0xFF5F)) | {0x2661, 0x2665, 0x2605, 0x2606, 0x266A, 0x4F60, 0x5011}
for hi in range(0xA4, 0xC7):
    for lo in [*range(0x40, 0x7F), *range(0xA1, 0xFF)]:
        try: cs.add(ord(bytes([hi, lo]).decode('big5')))
        except UnicodeDecodeError: pass
r, out = sorted(cs), []
for c in r:
    if out and out[-1][1] == c - 1: out[-1][1] = c
    else: out.append([c, c])
rng = ','.join(f'U+{a:X}' if a == b else f'U+{a:X}-{b:X}' for a, b in out)
subprocess.run([sys.executable, '-m', 'fontTools.subset', sys.argv[1], '--unicodes=' + rng.replace('U+', ''), '--flavor=woff2', f'--output-file={page}/unifont-tc.woff2', '--layout-features='], check=True)
(page / 'fonts.css').write_text("/* GNU Unifont，SIL OFL 1.1 */\n@font-face{font-family:Unifont;src:url(https://cdn.jsdelivr.net/npm/@fontsource/unifont@5.3.1/files/unifont-latin-400-normal.woff2) format('woff2')}\n@font-face{font-family:Unifont;src:url(unifont-tc.woff2) format('woff2');unicode-range:" + rng + "}\n")
