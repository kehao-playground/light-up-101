# INMU KING.mid（nc512234，ジュッセン）→ page/score.js。取第 12–68 拍，旋轉成從副歌（第 36 拍）開始的 56 拍循環
# 用法：uv run --no-project --with mido python scripts/midi2score.py <in.mid>
import mido, sys, json, pathlib
A, B, DROP = 12, 68, 36
m = mido.MidiFile(sys.argv[1]); out = {}
for t in m.tracks:
    now, on, N = 0, {}, []
    for e in t:
        now += e.time
        if e.type == 'note_on' and e.velocity: on[e.note] = (now, e.velocity)
        elif e.type in ('note_off', 'note_on') and e.note in on:
            s, v = on.pop(e.note); b, d = s / m.ticks_per_beat, (now - s) / m.ticks_per_beat
            if A <= b < B: N.append([round((b - DROP) % (B - A), 3), round(d, 3), e.note, round(v / 127, 2)])
    if N: out[t.name] = sorted(N)
js = ',\n'.join(f'  {k}: {json.dumps(v, separators=(",", ":"))}' for k, v in out.items())
(pathlib.Path(__file__).parent.parent / 'page/score.js').write_text(f'// INMU KING / YAJU-MC（作者：やじゅまん，非營利二次利用可，nc499430）\n// 8-bit MIDI：ジュッセン（nc512234）。格式：[拍, 長度, 音高, 力度]\nexport const SCORE = {{\n{js}\n}};\n')
print({k: len(v) for k, v in out.items()})
