import { TAU, dot, glow, leaf, petal, pick, rand, snowflake } from "../fx/kit";

export type Season = "spring" | "summer" | "autumn" | "winter";

export const seasonOf = (month: number): Season =>
  month >= 3 && month <= 5 ? "spring" : month >= 6 && month <= 8 ? "summer" : month >= 9 && month <= 11 ? "autumn" : "winter";

const COLORS: Record<Season, string[]> = {
  spring: ["#7cc35a", "#a5d86e", "#5fae45", "#ffb7c5", "#ffd1dc"],
  summer: ["#d8ff6e", "#fff38a", "#ffe08a"],
  autumn: ["#e8742c", "#c9482b", "#e0a030", "#9c5a2a"],
  winter: ["#ffffff", "#dfe9ff", "#c9dcff"],
};

interface Drift {
  season: Season;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  flip: number;
  s: number;
  c: string;
  ph: number;
}

interface Star {
  x: number;
  y: number;
  z: number;
  pz: number;
}

/**
 * 隧道的天空：一层随季节换的飘落物（嫩叶花瓣 / 萤火 / 落叶 / 雪），
 * 一层往前走时从中心往外拉长的光点——走得越快拉得越长，有穿越的感觉
 */
export class Sky {
  private readonly g: CanvasRenderingContext2D;
  private w = 0;
  private h = 0;
  private drifts: Drift[] = [];
  private readonly stars: Star[] = [];

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.g = canvas.getContext("2d")!;
    this.resize();
    for (let i = 0; i < 90; i++) this.stars.push(this.newStar(rand(0.05, 1)));
  }

  resize(): void {
    const dpr = Math.min(2, devicePixelRatio || 1);
    this.w = this.canvas.clientWidth;
    this.h = this.canvas.clientHeight;
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private newStar(z = 1): Star {
    return { x: rand(-1, 1), y: rand(-1, 1), z, pz: z };
  }

  private spawn(season: Season, top: boolean): Drift {
    const c = pick(COLORS[season]);
    return {
      season,
      x: rand(0, this.w),
      y: season === "summer" ? rand(this.h * 0.2, this.h) : top ? -12 : rand(0, this.h),
      vx: season === "summer" ? rand(-10, 10) : rand(-22, 10),
      vy: season === "summer" ? rand(-6, 6) : season === "winter" ? rand(22, 48) : rand(32, 62),
      rot: rand(0, TAU),
      vr: rand(-2, 2),
      flip: rand(0, TAU),
      s: season === "autumn" ? rand(7, 12) : rand(4, 8),
      c,
      ph: rand(0, TAU),
    };
  }

  /** speed：每秒往前走多少段（可正可负） */
  step(dt: number, speed: number, season: Season): void {
    // 换季时新飘下来的是新季节的，旧的自己飘走
    const want = 30;
    for (const p of this.drifts) {
      p.ph += dt;
      p.flip += dt * 2.5;
      p.rot += p.vr * dt;
      p.x += (p.vx + (p.season === "summer" ? Math.sin(p.ph * 1.3) * 18 : Math.sin(p.flip) * 10)) * dt;
      // 往前走时飘落物也往两边、往下散开一点，像从身边掠过
      const cx = p.x - this.w / 2;
      p.x += cx * speed * dt * 0.35;
      p.y += p.vy * dt + Math.abs(speed) * dt * 40;
    }
    this.drifts = this.drifts.filter((p) => p.y < this.h + 24 && p.y > -40 && p.x > -40 && p.x < this.w + 40);
    if (!this.drifts.length) for (let i = 0; i < want; i++) this.drifts.push(this.spawn(season, false));
    while (this.drifts.length < want) this.drifts.push(this.spawn(season, true));

    for (const s of this.stars) {
      s.pz = s.z;
      s.z -= speed * dt * 0.45;
      if (s.z <= 0.04 || s.z > 1) Object.assign(s, this.newStar(s.z <= 0.04 ? 1 : 0.05));
    }
  }

  draw(): void {
    const g = this.g, cx = this.w / 2, cy = this.h * 0.45, f = Math.min(this.w, this.h) * 0.5;
    g.clearRect(0, 0, this.w, this.h);
    g.globalCompositeOperation = "lighter";
    g.lineCap = "round";
    for (const s of this.stars) {
      const x = cx + (s.x / s.z) * f, y = cy + (s.y / s.z) * f;
      const px = cx + (s.x / s.pz) * f, py = cy + (s.y / s.pz) * f;
      const a = Math.min(1, (1 - s.z) * 1.4);
      g.strokeStyle = `rgba(255,255,255,${(a * 0.7).toFixed(3)})`;
      g.lineWidth = Math.max(0.6, (1 - s.z) * 2.2);
      g.beginPath();
      g.moveTo(px, py);
      g.lineTo(x + 0.01, y);
      g.stroke();
    }
    for (const p of this.drifts) {
      if (p.season === "summer") glow(g, p.x, p.y, 10, p.c, 0.5 + 0.5 * Math.sin(p.ph * 3));
    }
    g.globalCompositeOperation = "source-over";
    for (const p of this.drifts) {
      if (p.season === "winter") snowflake(g, p.x, p.y, p.s, p.rot, p.c, 0.85);
      else if (p.season === "autumn" || (p.season === "spring" && !p.c.startsWith("#ff"))) leaf(g, p.x, p.y, p.s, p.rot, Math.cos(p.flip), p.c, 0.85);
      else if (p.season === "spring") petal(g, p.x, p.y, p.s * 0.8, p.rot, Math.cos(p.flip), p.c, 0.8);
      else dot(g, p.x, p.y, 1, p.c, 0.6);
    }
  }
}
