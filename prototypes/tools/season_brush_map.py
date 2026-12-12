# 用法：python season_brush_map.py MaShanZheng-Regular.ttf season-brush-strokes.json ../assets/season-brush.png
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
    # 每一笔用多少时间：长的笔画久一点，但不按长度等比；笔与笔之间稍停
    lens = [float(np.sum(np.hypot(*np.diff(m, axis=0).T))) for m in meds]
    durs = [l ** .6 for l in lens]; pause = np.mean(durs) * .22
    starts, t = [], 0.0
    for du in durs: starts.append(t); t += du + pause
    total = t - pause
    P = np.stack([xs, ys], 1).astype(np.float32)
    K = len(meds); Dk = np.full((K, len(P)), 1e9, np.float32); Tk = np.zeros((K, len(P)), np.float32)
    for si, m in enumerate(meds):
        cum = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(m, axis=0).T))])
        for j in range(len(m) - 1):
            a, b = m[j], m[j + 1]; ab = b - a; L2 = float(ab @ ab) or 1e-6
            u = np.clip(((P - a) @ ab) / L2, 0, 1); proj = a + u[:, None] * ab
            dist = np.hypot(*(P - proj).T)
            # 笔尖沿这一笔走到这里的比例，再换成时间（起笔、收笔慢，中间快）
            frac = (cum[j] + u * math.sqrt(L2)) / max(cum[-1], 1e-6)
            tau = np.arccos(np.clip(1 - 2 * frac, -1, 1)) / math.pi
            tt = (starts[si] + tau * durs[si]) / total
            better = dist < Dk[si]; Dk[si][better] = dist[better]; Tk[si][better] = tt[better]
    # 笔画交叉的地方归先写的那一笔：离得差不多近（差 5 像素以内）的几笔里取最早的，横先写完整，撇再从上面过
    near = Dk <= Dk.min(0) + 5; lab = np.argmax(near, 0)
    best_t = Tk[lab, np.arange(len(P))]
    T = np.full((Q, Q), 255, np.uint8); T[ys, xs] = np.clip(np.round(best_t * 250), 0, 250).astype(np.uint8)
    sheet[:, ci * Q:(ci + 1) * Q, 0] = A.astype(np.uint8); sheet[:, ci * Q:(ci + 1) * Q, 1] = T
Image.fromarray(sheet).save(out, optimize=True)
