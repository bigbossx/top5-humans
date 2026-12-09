/**
 * 动效引擎：一层 canvas + 若干「场景」。每帧清空后按顺序 update / draw 所有场景。
 * 场景返回 done() = true 时自动移除（一次性的迸发、转场）。
 */

export interface FxScene {
  update(dt: number, t: number): void;
  draw(g: CanvasRenderingContext2D): void;
  /** 一次性场景结束时返回 true，引擎会把它移除 */
  done?(): boolean;
  /** 页面发来的事件，例如换了月份、点了某个奖 */
  onSignal?(name: string, payload: unknown): void;
}

/** 场景工厂拿到的画布尺寸（CSS 像素，随窗口变化实时更新） */
export interface Stage {
  readonly w: number;
  readonly h: number;
}

const MAX_DPR = 2;

export class FxLayer implements Stage {
  readonly canvas = document.createElement("canvas");
  private readonly g: CanvasRenderingContext2D;
  private scenes: FxScene[] = [];
  w = 0;
  h = 0;

  constructor(className: string) {
    this.canvas.className = className;
    this.canvas.setAttribute("aria-hidden", "true");
    this.g = this.canvas.getContext("2d")!;
  }

  /** 按挂载点的大小重设画布 */
  resize(width: number, height: number): void {
    const dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
    this.w = width;
    this.h = height;
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /** bottom = true 时放到最底下先画 */
  add(scene: FxScene, bottom = false): FxScene {
    bottom ? this.scenes.unshift(scene) : this.scenes.push(scene);
    return scene;
  }

  remove(scene: FxScene | null | undefined): void {
    if (scene) this.scenes = this.scenes.filter((s) => s !== scene);
  }

  signal(name: string, payload: unknown): void {
    this.scenes.forEach((s) => s.onSignal?.(name, payload));
  }

  get idle(): boolean {
    return this.scenes.length === 0;
  }

  frame(dt: number, t: number): void {
    this.g.clearRect(0, 0, this.w, this.h);
    for (const s of this.scenes) {
      s.update(dt, t);
      this.g.save();
      s.draw(this.g);
      this.g.restore();
    }
    this.scenes = this.scenes.filter((s) => !s.done?.());
  }
}

/** 统一的 requestAnimationFrame 循环；切到后台自动停，dt 封顶防止回来时跳帧 */
export function runLoop(layers: FxLayer[]): void {
  let last = performance.now(), t = 0, raf = 0;
  const tick = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    t += dt;
    layers.forEach((l) => l.frame(dt, t));
    raf = requestAnimationFrame(tick);
  };
  const start = () => {
    last = performance.now();
    raf = requestAnimationFrame(tick);
  };
  document.addEventListener("visibilitychange", () => (document.hidden ? cancelAnimationFrame(raf) : start()));
  start();
}

/** 系统开了「减少动态效果」就不跑动效 */
export const reducedMotion = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;
