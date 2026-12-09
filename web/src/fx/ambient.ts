/** 每套风格的常驻氛围：在页面内容下面，轻、慢、不抢戏 */
import type { ThemeKey } from "../theme/themes";
import type { FxScene, Stage } from "./engine";
import { TAU, chance, dot, drawText, glow, petal, pick, rand, type Palette } from "./kit";

type Ambient = (stage: Stage, pal: Palette) => FxScene;

interface Meteor {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  len: number;
}

/** 流星：从右上往左下划，头亮尾淡 */
export function drawMeteor(g: CanvasRenderingContext2D, m: Meteor, color: string): void {
  const speed = Math.hypot(m.vx, m.vy);
  const tx = m.x - (m.vx / speed) * m.len, ty = m.y - (m.vy / speed) * m.len;
  const grad = g.createLinearGradient(m.x, m.y, tx, ty);
  grad.addColorStop(0, "rgba(255,255,255,0.95)");
  grad.addColorStop(0.3, color);
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.globalAlpha = Math.min(1, m.life * 2);
  g.strokeStyle = grad;
  g.lineWidth = 2;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(m.x, m.y);
  g.lineTo(tx, ty);
  g.stroke();
  glow(g, m.x, m.y, 6, color, Math.min(1, m.life * 2));
}

export function spawnMeteor(stage: Stage): Meteor {
  const speed = rand(520, 820), angle = rand(2.3, 2.6); // 往左下
  return { x: rand(stage.w * 0.3, stage.w * 1.2), y: rand(-40, stage.h * 0.35), vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: rand(0.8, 1.3), len: rand(80, 160) };
}

export function stepMeteors(list: Meteor[], dt: number): Meteor[] {
  for (const m of list) {
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    m.life -= dt;
  }
  return list.filter((m) => m.life > 0);
}

/** 星际镭射：闪烁的星空 + 偶尔一颗流星 */
const holo: Ambient = (stage, pal) => {
  const stars = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), r: rand(0.6, 1.8), phase: rand(0, TAU), speed: rand(0.8, 2.4) }));
  let meteors: Meteor[] = [];
  return {
    update(dt) {
      if (chance(0.25, dt)) meteors.push(spawnMeteor(stage));
      meteors = stepMeteors(meteors, dt);
    },
    draw(g) {
      g.globalCompositeOperation = "lighter";
      const t = performance.now() / 1000;
      for (const s of stars) dot(g, s.x * stage.w, s.y * stage.h, s.r, "#fff", 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase)));
      meteors.forEach((m) => drawMeteor(g, m, pal.c));
    },
  };
};

/** 旷野胶片：暖色浮尘 + 偶尔从边角漏光 */
const film: Ambient = (stage, pal) => {
  const motes = Array.from({ length: 40 }, () => ({ x: Math.random() * stage.w, y: Math.random() * stage.h, r: rand(0.8, 2.4), vx: rand(-6, 6), vy: rand(-10, -2), a: rand(0.2, 0.6) }));
  let leak: { x: number; y: number; t: number; r: number } | null = null;
  return {
    update(dt) {
      for (const m of motes) {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.y < -5) { m.y = stage.h + 5; m.x = Math.random() * stage.w; }
      }
      if (!leak && chance(0.12, dt)) leak = { x: pick([0, stage.w]), y: rand(0, stage.h), t: 0, r: rand(stage.w * 0.6, stage.w) };
      if (leak && (leak.t += dt) > 2.4) leak = null;
    },
    draw(g) {
      g.globalCompositeOperation = "lighter";
      motes.forEach((m) => glow(g, m.x, m.y, m.r * 3, pal.gold, m.a * 0.6));
      if (leak) glow(g, leak.x, leak.y, leak.r, pal.a, Math.sin((leak.t / 2.4) * Math.PI) * 0.35);
    },
  };
};

/** 年度展览：一道聚光灯来回摆动，光柱里有浮尘 */
const museum: Ambient = (stage, pal) => {
  const motes = Array.from({ length: 36 }, () => ({ x: Math.random(), y: Math.random(), r: rand(0.6, 1.8), v: rand(4, 12) }));
  return {
    update(dt) {
      for (const m of motes) {
        m.y -= (m.v * dt) / stage.h;
        if (m.y < 0) { m.y = 1; m.x = Math.random(); }
      }
    },
    draw(g) {
      const t = performance.now() / 1000;
      const sway = Math.sin(t * 0.35) * 0.35, top = { x: stage.w / 2, y: -20 };
      const spread = stage.h * 0.38, cx = top.x + Math.sin(sway) * stage.h, cy = stage.h * 1.05;
      g.globalCompositeOperation = "lighter";
      const grad = g.createLinearGradient(top.x, top.y, cx, cy);
      grad.addColorStop(0, "rgba(255,230,180,0.22)");
      grad.addColorStop(1, "rgba(255,230,180,0)");
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(top.x - 10, top.y);
      g.lineTo(cx - spread, cy);
      g.lineTo(cx + spread, cy);
      g.lineTo(top.x + 10, top.y);
      g.fill();
      // 浮尘在光柱里更亮
      for (const m of motes) {
        const x = m.x * stage.w, y = m.y * stage.h;
        const beamX = top.x + ((cx - top.x) * (y - top.y)) / (cy - top.y);
        const inBeam = Math.abs(x - beamX) < spread * ((y - top.y) / (cy - top.y)) ? 1 : 0.25;
        glow(g, x, y, m.r * 3, pal.gold, 0.5 * inBeam);
      }
    },
  };
};

/** 年度专辑：底部跳动的均衡器 + 往上飘的音符 */
const album: Ambient = (stage, pal) => {
  const bars = Array.from({ length: 22 }, () => ({ h: rand(0.1, 0.6), target: rand(0.1, 0.9) }));
  let notes: { x: number; y: number; vx: number; life: number; ch: string; size: number }[] = [];
  return {
    update(dt) {
      for (const b of bars) {
        if (chance(4, dt)) b.target = rand(0.08, 1);
        b.h += (b.target - b.h) * Math.min(1, dt * 10);
      }
      if (chance(1.2, dt)) notes.push({ x: rand(0, stage.w), y: stage.h - 30, vx: rand(-12, 12), life: rand(2.5, 4), ch: pick(["♪", "♫", "♬"]), size: rand(16, 28) });
      for (const n of notes) {
        n.y -= 38 * dt;
        n.x += n.vx * dt;
        n.life -= dt;
      }
      notes = notes.filter((n) => n.life > 0);
    },
    draw(g) {
      const bw = stage.w / bars.length, maxH = stage.h * 0.12;
      bars.forEach((b, i) => {
        g.globalAlpha = 0.35;
        g.fillStyle = i % 3 === 0 ? pal.b : pal.c;
        g.fillRect(i * bw + 2, stage.h - b.h * maxH, bw - 4, b.h * maxH);
      });
      notes.forEach((n) => drawText(g, n.ch, n.x, n.y, n.size, Math.min(0.7, n.life / 1.5), 0, pal.c));
    },
  };
};

/** 人物小传：墨滴落下晕开 + 飘落的朱红花瓣 */
const ink: Ambient = (stage, pal) => {
  let drops: { x: number; y: number; t: number; r: number }[] = [];
  const petals = Array.from({ length: 12 }, () => ({ x: Math.random() * stage.w, y: Math.random() * stage.h, rot: rand(0, TAU), vr: rand(-1, 1), flip: rand(0, TAU), vx: rand(-14, 6), vy: rand(14, 30), s: rand(4, 7) }));
  return {
    update(dt) {
      if (chance(0.6, dt)) drops.push({ x: rand(0, stage.w), y: rand(0, stage.h), t: 0, r: rand(30, 90) });
      drops.forEach((d) => (d.t += dt));
      drops = drops.filter((d) => d.t < 4);
      for (const p of petals) {
        p.x += p.vx * dt + Math.sin(p.flip) * 0.4;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        p.flip += dt * 2;
        if (p.y > stage.h + 10) { p.y = -10; p.x = Math.random() * stage.w; }
      }
    },
    draw(g) {
      for (const d of drops) {
        const k = d.t / 4;
        dot(g, d.x, d.y, d.r * Math.sqrt(k) + 2, "#1b1b1b", 0.07 * (1 - k));
        dot(g, d.x, d.y, (d.r * Math.sqrt(k)) / 3 + 1, "#1b1b1b", 0.1 * (1 - k));
      }
      petals.forEach((p) => petal(g, p.x, p.y, p.s, p.rot, Math.cos(p.flip), pal.b, 0.55));
    },
  };
};

export const AMBIENT: Record<ThemeKey, Ambient> = { holo, film, museum, album, ink };
