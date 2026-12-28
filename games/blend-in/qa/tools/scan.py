"""verdict.js가 찍은 사진으로 따로 계산한다. python3 scan.py bg|states|gone 폴더
bg: 갈 수 있는 모든 중심, 두 자세에서 아무 색이나 칠했을 때의 최고 %를 훑어 맞는 자리가 하나뿐인지 보고, 가장 아까운 가짜 자리를 fakes.json에 쓴다.
몸 윤곽은 게임과 같은 식을 다시 쓴 것이고, 색 거리와 점수는 design.md의 정의(OKLab, 4 이하 1점, 12 이상 0점)로 새로 짰다."""
import sys, json, glob, numpy as np
from PIL import Image
mode, d = sys.argv[1:3]
def lab(a):
    c = a.astype(np.float64) / 255; c = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
    M1 = np.array([[.4122214708, .5363325363, .0514459929], [.2119034982, .6806995451, .1073969566], [.0883024619, .2817188376, .6299787005]])
    M2 = np.array([[.2104542553, .7936177850, -.0040720468], [1.9779984951, -2.4285922050, .4505937099], [.0259040371, .7827717662, -.8086757660]])
    return 100 * np.cbrt(c @ M1.T) @ M2.T
score = lambda e: np.clip((12 - e) / 8, 0, 1)
WA = [(.25, .5), (.36, .48), (.47, .44), (.58, .434), (.7, .456), (.81, .484), (.88, .484)]
def halfw(v):
    if v < .055: w = 0
    elif v < .25: w = .5 * max(0, 1 - ((.25 - v) / .195) ** 2.7) ** (1 / 2.7)
    elif v < .88:
        i = next(i for i in range(6) if v <= WA[i + 1][0]); a, b = WA[i], WA[i + 1]; t = (v - a[0]) / (b[0] - a[0]); t = t * t * (3 - 2 * t); w = a[1] + (b[1] - a[1]) * t
    else: w = .26 + .224 * max(0, 1 - ((v - .88) / .12) ** 2.6) ** (1 / 2.6)
    return max(w, .010 + .085 * (v / .09) ** .8 if v < .12 else 0)
def mask(H):
    """칸 번호가 든 (H+8)칸 네모: 0 밖, 1 머리, 2 배, 3 발. 가장자리 2px은 뺀다"""
    n = H + 8; W = round(H * .83); m = np.zeros((n, n), np.int8)
    for j in range(n):
        v = (j + .5 - n / 2) / H + .5
        if 0 <= v < 1:
            lean = .03 * (1 - v / .075) if v < .075 else 0; x = (np.arange(n) + .5 - n / 2) / W - lean; m[j, np.abs(x) <= halfw(v)] = 1 if v < .3 else 2 if v < .7 else 3
    e = m > 0
    for _ in range(2): p = np.pad(e, 1); e = e & p[2:, 1:-1] & p[:-2, 1:-1] & p[1:-1, 2:] & p[1:-1, :-2]
    return m * e
rot = lambda m: np.rot90(m, -1)          # 누우면 머리가 오른쪽
img = lambda f: np.asarray(Image.open(f).convert('RGB'))
if mode == 'bg':
    out = {}; stripes = json.load(open(d + '/stripes.json'))          # 줄무늬 두 색(sRGB)
    for q in sum((json.load(open(f)) for f in sorted(glob.glob(d + '/bg-*.json'))), []):
        a = img(f"{d}/{q['id']}.png"); h, w = a.shape[:2]; L = lab(a); H = q['H']; G = q['G']
        px = L[2::4, 2::4].reshape(-1, 3); pal = []; left = np.ones(len(px), bool)          # 큰 색부터 묶는다
        while left.sum() > len(px) * .004 and len(pal) < 26:
            c = px[left]; k = np.round(c / 3); u, n = np.unique(k, axis=0, return_counts=True); s = u[n.argmax()] * 3; near = np.hypot.reduce(c - s, axis=1) < 4
            if near.any(): s = c[near].mean(0)
            hit = np.hypot.reduce(px - s, axis=1) < 4; pal.append(s) if (hit & left).sum() > len(px) * .004 else None
            if not (hit & left).any(): break
            left &= ~hit
        fh, fw = h + H + 8, w + H + 8; FF = lambda z: np.fft.rfft2(z, (fh, fw)); n = H + 8; best = {}
        for pose in ([0, 1] if q['turn'] else [0]):
            m = mask(H); m = rot(m) if pose else m; K = [np.conj(FF((m == p).astype(float))) for p in (1, 2, 3)]; ar = [(m == p).sum() for p in (1, 2, 3)]
            cor = lambda F, p: np.roll(np.fft.irfft2(F * K[p], (fh, fw)), (n // 2, n // 2), (0, 1))[:h, :w] / ar[p]          # [cy, cx]
            top = [np.zeros((h, w)) for _ in range(3)]
            for c in pal:
                F = FF(score(np.hypot.reduce(L - c, axis=2)))
                for p in range(3): top[p] = np.maximum(top[p], cor(F, p))
            for P in q['pats']:
                ax = P['axis']; per = P['px']; pos = np.arange(w if ax == 'x' else h) + .5
                A, B = (lab(np.array(c)) for c in stripes[P['name']])
                sa, sb = score(np.hypot.reduce(L - A, axis=2)), score(np.hypot.reduce(L - B, axis=2))
                for c0 in range(int(np.ceil(per))):
                    first = ((pos - c0) / per) % 1 < .5; T = np.where(first[None, :] if ax == 'x' else first[:, None], sa, sb); F = FF(T); sel = (np.abs((np.arange(len(pos)) - c0 + per / 2) % per - per / 2) < .51)
                    for p in range(3):
                        r = cor(F, p)
                        if ax == 'x': top[p][:, sel] = np.maximum(top[p][:, sel], r[:, sel])
                        else: top[p][sel] = np.maximum(top[p][sel], r[sel])
            tot = sum(top[p] * ar[p] for p in range(3)) / sum(ar) * 100; y, x = np.mgrid[:h, :w]; a0, b0 = (H / 2, .415 * H) if pose else (.415 * H, H / 2)
            okay = (x >= G['fx'] + a0) & (x <= G['fx'] + 2.05 * H - a0) & (y >= G['fy'] + b0) & (y <= G['fy'] + 2.4 * H - b0) & (np.hypot(x - G['snack']['x'], y - G['snack']['y']) <= G['R']); best[pose] = np.where(okay, tot, -1)
        z, axx, ayy = q['answer']; X, Y = G['fx'] + axx * H, G['fy'] + ayy * H; peaks = []; B = {k: v.copy() for k, v in best.items()}
        for _ in range(40):
            k = max(B, key=lambda k: B[k].max()); v = B[k].max(); y, x = np.unravel_index(B[k].argmax(), B[k].shape); yy, xx = np.mgrid[:h, :w]; B[k][np.hypot(xx - x, yy - y) < .12 * H] = -1; peaks.append(dict(pose=k, x=int(x), y=int(y), v=round(float(v), 1)))
            if v < 74: break
        on = best[z] >= 90; c = np.zeros_like(on); c[max(0, int(Y) - 8):int(Y) + 9, max(0, int(X) - 8):int(X) + 9] = 1; c &= on; seen = -1          # 맞는 자리와 이어진 90% 넘는 넓이는 같은 자리로 본다
        while c.sum() != seen: seen = c.sum(); e = np.pad(c, 1); c = on & (c | e[2:, 1:-1] | e[:-2, 1:-1] | e[1:-1, 2:] | e[1:-1, :-2])
        ans = [p for p in peaks if p['pose'] == z and (np.hypot(p['x'] - X, p['y'] - Y) < .15 * H or c[p['y'], p['x']])]; fake = [p for p in peaks if p not in ans]; n90 = sum((v >= 90).sum() for v in best.values()); area = n90 / sum((v >= 0).sum() for v in best.values()) * 100
        out[q['id']] = fake[:2]; print(q['id'].ljust(3), '맞는 자리', ans[0]['v'] if ans else '없음', '| 나머지 최고', [(p['v'], '누움' if p['pose'] else '섬', p['x'], p['y']) for p in fake[:3]], f'| 90% 넓이 {area:.2f}%', '' if ans and fake[0]['v'] < 90 else '<<<', flush=True)
    json.dump(out, open(d + '/fakes.json', 'w'))
if mode == 'states':
    R = sum((json.load(open(f)) for f in sorted(glob.glob(d + '/states-*.json'))), []); off = []; wrong = []; fk = {}
    for r in R:
        a, b = lab(img(f"{d}/{r['n']}-a.png")), lab(img(f"{d}/{r['n']}-b.png")); m = mask(r['H']); m = rot(m) if r['pose'] else m; n = m.shape[0]; y0, x0 = r['y'] - n // 2, r['x'] - n // 2; ys, xs = np.nonzero(m); yy, xx = ys + y0, xs + x0; k = (yy >= 0) & (xx >= 0) & (yy < a.shape[0]) & (xx < a.shape[1])
        r['mine'] = float(score(np.hypot.reduce(a[yy[k], xx[k]] - b[yy[k], xx[k]], axis=1)).sum() / len(ys) * 100); off.append(abs(r['mine'] - r['shown'] - .5))
        if (r['verdict'] == 'eat') != (r['shown'] >= 90) or r['ice'] and r['blocked'] != (r['shown'] < 90): wrong.append(r)
        if r['kind'].startswith('fake'): fk.setdefault(r['id'], []).append(r['shown'])
        if off[-1] > 2: print('  차이 큼', r['n'], r['kind'], '막대', r['shown'], '사진', round(r['mine'], 1), r['full'])
    print(len(R), '상태. 막대와 사진 계산 차이: 평균 %.2f, 최대 %.2f %%p' % (np.mean(off), max(off))); print('판정과 막대가 어긋난 경우', len(wrong), wrong[:3]); print('통과', sum(r['verdict'] == 'eat' for r in R), '들킴', sum(r['verdict'] == 'caught' for r in R), '; 80~89%', sum(80 <= r['shown'] < 90 for r in R), '; 90~95%', sum(90 <= r['shown'] < 96 for r in R)); print('가짜 자리에서 실제 터치', fk, '통과한 것', [r['n'] for r in R if r['kind'].startswith('fake') and r['verdict'] == 'eat'])
if mode == 'gone':
    R = sum((json.load(open(f)) for f in sorted(glob.glob(d + '/gone-*.json'))), []); bad = 0
    for r in R:
        if r['at'][0] != 'gaze': bad += 1; print('  못 숨음', r['id'], r['shown']); continue
        a, b = img(f"{d}/{r['n']}-a.png").astype(int), img(f"{d}/{r['n']}-b.png").astype(int); n = int((np.abs(a - b).max(2) > 0).sum())
        if n or r['at'][0] != 'gaze': bad += 1; print('  다름', r['n'], n, r['at'], r['shown'])
    print(len(R), '장면, 몸 없는 화면과 다른 장면', bad)
