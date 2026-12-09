/** 翻页转场：画在新一屏的内容下面（不遮文字），0.6–0.8 秒的一次性效果，按风格区分 */
import type { ThemeKey } from "../theme/themes";
import type { FxScene, Stage } from "./engine";
import { TAU, dot, glow, pick, rand, type Palette } from "./kit";

type Transition = (stage: Stage, pal: Palette, dir: 1 | -1) => FxScene;

const once = (duration: number, draw: (g: CanvasRenderingContext2D, k: number) => void): FxScene => {
  let t = 0;
  return { update: (dt) => (t += dt), draw: (g) => draw(g, Math.min(1, t / duration)), done: () => t >= duration };
};

/** 星际镭射：星光拉伸成穿越 */
const holo: Transition = (stage, pal) => {
  const streaks = Array.from({ length: 70 }, () => ({ a: rand(0, TAU), d: rand(0.05, 0.4), v: rand(1.2, 2.4), c: pick([pal.c, pal.b, "#fff"]) }));
  const cx = stage.w / 2, cy = stage.h / 2, maxR = Math.hypot(cx, cy);
  return once(0.7, (g, k) => {
    g.globalCompositeOperation = "lighter";
    g.lineCap = "round";
    for (const s of streaks) {
      const r0 = (s.d + k * s.v) * maxR, r1 = r0 + 40 + 220 * k;
      g.globalAlpha = Math.sin(k * Math.PI) * 0.8;
      g.strokeStyle = s.c;
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(cx + Math.cos(s.a) * r0, cy + Math.sin(s.a) * r0);
      g.lineTo(cx + Math.cos(s.a) * r1, cy + Math.sin(s.a) * r1);
      g.stroke();
    }
  });
};

/** 旷野胶片：一片暖色漏光从侧面扫过 + 几道淡淡的划痕 */
const film: Transition = (stage, pal, dir) => {
  const scratches = Array.from({ length: 3 }, () => rand(0, stage.w));
  return once(0.8, (g, k) => {
    const x = dir > 0 ? -stage.w * 0.4 + k * stage.w * 1.8 : stage.w * 1.4 - k * stage.w * 1.8;
    g.globalCompositeOperation = "lighter";
    glow(g, x, stage.h * 0.45, stage.w * 0.9, pal.a, Math.sin(k * Math.PI) * 0.45);
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = Math.sin(k * Math.PI) * 0.25;
    g.strokeStyle = "#fff8ea";
    g.lineWidth = 1;
    for (const sx of scratches) {
      g.beginPath();
      g.moveTo(sx, 0);
      g.lineTo(sx + rand(-4, 4), stage.h);
      g.stroke();
    }
  });
};

/** 年度展览：一道顶光从上往下扫过 */
const museum: Transition = (stage) =>
  once(0.75, (g, k) => {
    const y = -stage.h * 0.3 + k * stage.h * 1.6;
    const grad = g.createLinearGradient(0, y - 160, 0, y + 160);
    grad.addColorStop(0, "rgba(255,226,170,0)");
    grad.addColorStop(0.5, "rgba(255,226,170,0.35)");
    grad.addColorStop(1, "rgba(255,226,170,0)");
    g.globalCompositeOperation = "lighter";
    g.fillStyle = grad;
    g.fillRect(0, y - 160, stage.w, 320);
  });

/** 年度专辑：彩色条纹横扫 */
const album: Transition = (stage, pal, dir) => {
  const colors = [pal.c, pal.b, pal.a, pal.c, pal.b];
  return once(0.6, (g, k) => {
    const band = stage.h / colors.length;
    colors.forEach((c, i) => {
      const delay = i * 0.08, p = Math.max(0, Math.min(1, (k - delay) / 0.5));
      const x = dir > 0 ? -stage.w + p * stage.w * 2 : stage.w - p * stage.w * 2;
      g.globalAlpha = 0.5 * Math.sin(p * Math.PI);
      g.fillStyle = c;
      g.fillRect(x, i * band, stage.w, band * 0.6);
    });
  });
};

/** 人物小传：一团墨从底边泼开再散去，带飞溅墨点 */
const ink: Transition = (stage, _pal, dir) => {
  const splats = Array.from({ length: 18 }, () => ({ x: rand(0, stage.w), y: rand(stage.h * 0.2, stage.h), r: rand(3, 14) }));
  const ox = stage.w / 2, oy = dir > 0 ? stage.h + 40 : -40;
  return once(0.8, (g, k) => {
    const grow = Math.min(1, k / 0.45), fade = k < 0.45 ? 1 : 1 - (k - 0.45) / 0.55;
    g.globalAlpha = 0.3 * fade;
    g.fillStyle = "#1b1b1b";
    g.beginPath();
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * TAU, wobble = 1 + 0.12 * Math.sin(a * 5 + k * 4);
      const r = grow * stage.h * 0.75 * wobble;
      i ? g.lineTo(ox + Math.cos(a) * r, oy + Math.sin(a) * r) : g.moveTo(ox + Math.cos(a) * r, oy + Math.sin(a) * r);
    }
    g.fill();
    for (const s of splats) dot(g, s.x, s.y, s.r * grow, "#1b1b1b", 0.35 * fade);
  });
};

export const TRANSITIONS: Record<ThemeKey, Transition> = { holo, film, museum, album, ink };
