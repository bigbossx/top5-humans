/** 通用粒子：迸发、彩纸、火花、烟花碎片都用它 */
import type { FxScene } from "./engine";
import { TAU, dot, drawText, glow, pick, rand } from "./kit";

export type SparkShape = "glow" | "dot" | "confetti" | "text" | "trail";

export interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  shape: SparkShape;
  rot: number;
  vr: number;
  text?: string;
  px?: number;
  py?: number;
}

export interface BurstOptions {
  count?: number;
  colors: string[];
  speed?: [number, number];
  size?: [number, number];
  life?: [number, number];
  shape?: SparkShape;
  texts?: string[];
  /** 发射角范围，默认一整圈 */
  angle?: [number, number];
}

export class Sparks implements FxScene {
  list: Spark[] = [];

  constructor(
    private gravity = 260,
    private drag = 1.6,
    /** 深色背景用叠加发光；浅色背景用实色 */
    private additive = true,
  ) {}

  add(s: Partial<Spark> & Pick<Spark, "x" | "y" | "color">): void {
    this.list.push({ vx: 0, vy: 0, life: 1, max: 1, size: 3, shape: "glow", rot: rand(0, TAU), vr: rand(-6, 6), ...s });
  }

  burst(x: number, y: number, o: BurstOptions): void {
    const [a0, a1] = o.angle ?? [0, TAU];
    for (let i = 0; i < (o.count ?? 40); i++) {
      const a = rand(a0, a1), v = rand(...(o.speed ?? [120, 360])), life = rand(...(o.life ?? [0.8, 1.6]));
      this.add({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, max: life, size: rand(...(o.size ?? [2, 4])),
        color: pick(o.colors), shape: o.shape ?? "glow", text: o.texts ? pick(o.texts) : undefined,
      });
    }
  }

  update(dt: number): void {
    const k = Math.exp(-this.drag * dt);
    for (const s of this.list) {
      s.px = s.x;
      s.py = s.y;
      s.vx *= k;
      s.vy = s.vy * k + this.gravity * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.rot += s.vr * dt;
      s.life -= dt;
    }
    this.list = this.list.filter((s) => s.life > 0);
  }

  draw(g: CanvasRenderingContext2D): void {
    if (this.additive) g.globalCompositeOperation = "lighter";
    for (const s of this.list) {
      const a = Math.min(1, (s.life / s.max) * 1.6);
      switch (s.shape) {
        case "glow":
          this.additive ? glow(g, s.x, s.y, s.size * 3, s.color, a) : dot(g, s.x, s.y, s.size, s.color, a);
          break;
        case "dot":
          dot(g, s.x, s.y, s.size, s.color, a);
          break;
        case "trail":
          g.globalAlpha = a;
          g.strokeStyle = s.color;
          g.lineWidth = s.size;
          g.lineCap = "round";
          g.beginPath();
          g.moveTo(s.px ?? s.x, s.py ?? s.y);
          g.lineTo(s.x, s.y);
          g.stroke();
          if (this.additive) glow(g, s.x, s.y, s.size * 2.5, s.color, a * 0.8);
          break;
        case "confetti":
          g.save();
          g.globalAlpha = a;
          g.globalCompositeOperation = "source-over";
          g.translate(s.x, s.y);
          g.rotate(s.rot);
          g.scale(1, Math.cos(s.rot * 1.7));
          g.fillStyle = s.color;
          g.fillRect(-s.size, -s.size * 0.45, s.size * 2, s.size * 0.9);
          g.restore();
          break;
        case "text":
          drawText(g, s.text ?? "✦", s.x, s.y, s.size, a, s.rot * 0.15);
          break;
      }
    }
  }
}

/** 一次性迸发：粒子都消失后自动移除 */
export function burstScene(x: number, y: number, o: BurstOptions & { gravity?: number; additive?: boolean }): FxScene {
  const sparks = new Sparks(o.gravity ?? 180, 1.8, o.additive ?? true);
  sparks.burst(x, y, o);
  return { update: (dt) => sparks.update(dt), draw: (g) => sparks.draw(g), done: () => sparks.list.length === 0 };
}
