/** 分享海报：canvas 画一张 1080×1920 的竖图，全员上镜，配色跟随当前风格 */
import { siteTitle } from "../config";
import { data, member } from "../data";
import { fmt } from "../lib/format";
import type { Bead } from "../deck/types";
import type { PosterPalette } from "../theme/themes";

const W = 1080, H = 1920, LEFT = 90;
const SANS = `-apple-system,"PingFang SC","Microsoft YaHei",sans-serif`;
const SERIF = `"Songti SC","STSong","Noto Serif SC",serif`;

export function drawPoster(p: PosterPalette, beads: Bead[]): string {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const x = canvas.getContext("2d")!;
  const family = p.serif ? SERIF : SANS;
  const font = (size: number, weight = 700) => (x.font = `${weight} ${size}px ${family}`);
  const faded = (alpha: number, draw: () => void) => {
    x.globalAlpha = alpha;
    draw();
    x.globalAlpha = 1;
  };
  const circle = (cx: number, cy: number, r: number) => {
    x.beginPath();
    x.arc(cx, cy, r, 0, Math.PI * 2);
    x.fill();
  };

  // 背景：渐变 + 三团光晕
  const bg = x.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, p.bg[0]);
  bg.addColorStop(0.55, p.bg[1]);
  bg.addColorStop(1, p.bg[2]);
  x.fillStyle = bg;
  x.fillRect(0, 0, W, H);
  ([[p.glow[0], 200, 300, 420], [p.glow[1], 900, 900, 460], [p.glow[2], 250, 1600, 420]] as const).forEach(([color, cx, cy, r]) => {
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, color + p.glowAlpha);
    g.addColorStop(1, `${color}00`);
    x.fillStyle = g;
    x.fillRect(0, 0, W, H);
  });

  // 标题 + 三个大数字
  x.fillStyle = p.ink;
  x.textBaseline = "top";
  font(34, 400);
  faded(0.7, () => x.fillText(`${data.group.name} · ${data.year}`, LEFT, 130));
  font(104, 900);
  x.fillText(siteTitle, LEFT, 190);
  const stats: [string, string][] = [[fmt(data.chat.messages), "条消息"], [String(data.offline.count), "次线下局"], [`${data.temperature}°`, "群聊温度"]];
  stats.forEach(([value, label], i) => {
    const sx = LEFT + i * 310;
    font(76, 900);
    x.fillText(value, sx, 380);
    font(30, 500);
    faded(0.7, () => x.fillText(label, sx, 470));
  });

  // 全员：小圆球 + 名字 + 第一个称号
  const colW = 900 / data.members.length;
  data.members.forEach((m, i) => {
    const cx = LEFT + colW * i + colW / 2, cy = 680;
    x.globalAlpha = m.left ? 0.5 : 1;
    const g = x.createRadialGradient(cx - 18, cy - 22, 6, cx, cy, 62);
    g.addColorStop(0, "#fff");
    g.addColorStop(0.45, m.color);
    g.addColorStop(1, m.color);
    x.fillStyle = g;
    circle(cx, cy, 60);
    x.fillStyle = "#1a1536";
    [-18, 18].forEach((dx) => {
      x.beginPath();
      x.ellipse(cx + dx, cy - 6, 6, 8, 0, 0, Math.PI * 2);
      x.fill();
    });
    x.globalAlpha = 1;
    x.fillStyle = p.ink;
    x.textAlign = "center";
    font(34, 800);
    x.fillText(m.name, cx, cy + 82);
    font(24, 500);
    faded(0.75, () => x.fillText(m.titles[0] ?? "", cx, cy + 128));
    x.textAlign = "left";
  });

  // 颁奖榜（前 6 个奖）
  font(30, 500);
  faded(0.6, () => x.fillText("年度颁奖", LEFT, 920));
  data.awards.slice(0, 6).forEach((a, i) => {
    const ax = LEFT + (i % 2) * 460, ay = 975 + Math.floor(i / 2) * 92;
    const winner = member(a.winner);
    x.fillStyle = winner.color;
    circle(ax + 18, ay + 22, 16);
    x.fillStyle = p.ink;
    font(34, 700);
    x.fillText(a.title, ax + 50, ay + 4);
    const w = x.measureText(a.title).width;
    font(30, 500);
    faded(0.75, () => x.fillText(winner.name, ax + 64 + w, ay + 8));
  });

  // 关键词胶囊
  font(38, 700);
  let kx = LEFT, ky = 1290;
  data.keywords.slice(0, 6).forEach(({ k }) => {
    const w = x.measureText(k).width + 56;
    if (kx + w > 990) {
      kx = LEFT;
      ky += 86;
    }
    x.fillStyle = p.chip;
    x.beginPath();
    x.roundRect(kx, ky, w, 68, 34);
    x.fill();
    x.fillStyle = p.ink;
    x.fillText(k, kx + 28, ky + 13);
    kx += w + 18;
  });

  // 称号
  font(44, 800);
  const tw = x.measureText(data.title).width + 80, ty = ky + 120;
  const badge = x.createLinearGradient(LEFT, 0, LEFT + tw, 0);
  badge.addColorStop(0, p.badge[0]);
  badge.addColorStop(1, p.badge[1]);
  x.fillStyle = badge;
  x.beginPath();
  x.roundRect(LEFT, ty, tw, 88, 44);
  x.fill();
  x.fillStyle = p.badgeInk;
  x.fillText(data.title, 130, ty + 20);

  // 手串：只画收集到的珠子
  const got = beads.filter((b) => b.collected);
  const step = Math.min(78, 840 / Math.max(1, got.length - 1));
  got.forEach(({ color }, i) => {
    const bx = 120 + i * step, by = 1700;
    const g = x.createRadialGradient(bx - 9, by - 10, 4, bx, by, 32);
    g.addColorStop(0, "#fff");
    g.addColorStop(0.4, color);
    g.addColorStop(1, color);
    x.fillStyle = g;
    circle(bx, by, 30);
  });
  font(32, 400);
  x.fillStyle = p.sub;
  x.fillText(data.poem, LEFT, 1790);
  return canvas.toDataURL("image/png");
}
