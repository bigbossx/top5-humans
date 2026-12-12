# 用法：python season_brush_map.py MaShanZheng-Regular.ttf season-brush-strokes.json ../assets/season-brush.png [调试：每字笔画归属输出前缀]
# 毛笔字的「下笔时间图」：每个墨迹像素归到离它最近的那一笔（中线照着毛笔字逐笔描好），记下笔尖走到它的时刻
# 输出一张横排四个字的图：R = 墨迹浓淡，G = 这一点被写到的时刻（0–250，越小越早），B 不用
import json, math, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
font_path, strokes_path, out = sys.argv[1], sys.argv[2], sys.argv[3]
Q, EM = 400, 320
font = ImageFont.truetype(font_path, EM)
ST = json.load(open(strokes_path))
sheet = np.zeros((Q, Q * 4, 3), np.uint8)
for ci, ch in enumerate("春夏秋冬"):
    im = Image.new("L", (Q, Q), 0); d = ImageDraw.Draw(im)
    bb = d.textbbox((0, 0), ch, font=font); d.text(((Q - (bb[2] - bb[0])) / 2 - bb[0], (Q - (bb[3] - bb[1])) / 2 - bb[1]), ch, font=font, fill=255)
    A = np.asarray(im).astype(np.float32)
    ys, xs = np.nonzero(A > 8); gb = [xs.min(), ys.min(), xs.max(), ys.max()]
    # 中线是照着这套毛笔字一笔一笔描的（400 像素坐标，按标准笔顺排）
    meds = [np.array(m, np.float32) for m in ST[ch]]
    # 中线两头顺着笔势再伸一小段（最多 10 像素）到笔尖，笔尖才归自己这一笔；伸太长会钻进别的笔画
    def reach(p, d):
        d = d / (np.hypot(*d) or 1); q = p.copy()
        for _ in range(10):
            n = q + d; x, y = int(round(n[0])), int(round(n[1]))
            if not (0 <= x < Q and 0 <= y < Q) or A[y, x] < 40: break
            q = n
        return q
    meds = [np.vstack([reach(m[0], m[0] - m[1]), m[1:-1], reach(m[-1], m[-1] - m[-2])]).astype(np.float32) for m in meds]
    # 每一笔用多少时间：长的笔画久一点，但不按长度等比；笔与笔之间稍停
    lens = [float(np.sum(np.hypot(*np.diff(m, axis=0).T))) for m in meds]
    durs = [l ** .6 for l in lens]; pause = np.mean(durs) * .22
    starts, t = [], 0.0
    for du in durs: starts.append(t); t += du + pause
    total = t - pause
    P = np.stack([xs, ys], 1).astype(np.float32)
    # 每一笔的「笔身」：沿中线取每一点的笔画半宽（离墨迹边缘的距离，取附近最大值），中线加上这个半宽就是这一笔占的地方
    from scipy import ndimage
    ink = A > 8
    dt = ndimage.maximum_filter(ndimage.distance_transform_edt(ink), size=7)
    K = len(meds); Dk = np.full((K, len(P)), 1e9, np.float32); Rk = np.ones((K, len(P)), np.float32); Tk = np.zeros((K, len(P)), np.float32)
    for si, m in enumerate(meds):
        cum = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(m, axis=0).T))])
        for j in range(len(m) - 1):
            a, b = m[j], m[j + 1]; ab = b - a; L2 = float(ab @ ab) or 1e-6
            u = np.clip(((P - a) @ ab) / L2, 0, 1); proj = a + u[:, None] * ab
            dist = np.hypot(*(P - proj).T)
            px, py = np.clip(proj[:, 0].round().astype(int), 0, Q - 1), np.clip(proj[:, 1].round().astype(int), 0, Q - 1)
            rad = np.maximum(dt[py, px], 3)
            # 笔尖沿这一笔走到这里的比例，再换成时间（起笔、收笔慢，中间快）
            frac = (cum[j] + u * math.sqrt(L2)) / max(cum[-1], 1e-6)
            tau = np.arccos(np.clip(1 - 2 * frac, -1, 1)) / math.pi
            tt = (starts[si] + tau * durs[si]) / total
            better = dist < Dk[si]; Dk[si][better] = dist[better]; Rk[si][better] = rad[better]; Tk[si][better] = tt[better]
    # 落在好几笔正中的（交叉处）归最先写的那一笔，其余归中线最近的那一笔
    # 只有落在一笔正中的才算这一笔的笔身（交叉处）；贴着边的按离哪一笔的中线更近来分，免得先写的一笔抢走旁边那一笔的起头
    inside = Dk <= Rk * .75
    lab = np.where(inside.any(0), np.argmax(inside, 0), np.argmin(Dk, 0))
    best_t = Tk[lab, np.arange(len(P))]
    if len(sys.argv) > 4: np.save(f"{sys.argv[4]}-{ci}.npy", np.stack([xs, ys, lab]))
    T = np.full((Q, Q), 255, np.uint8); T[ys, xs] = np.clip(np.round(best_t * 250), 0, 250).astype(np.uint8)
    sheet[:, ci * Q:(ci + 1) * Q, 0] = A.astype(np.uint8); sheet[:, ci * Q:(ci + 1) * Q, 1] = T
Image.fromarray(sheet).save(out, optimize=True)
