/** 一关 */
export interface Beat {
  /** 这一关的样式名（场景色等） */
  cls?: string;
  html: string;
  /** 渲染后调一次；done() 让这一关的「下一关」出现 */
  mount(el: HTMLElement, done: () => void): void;
  enter?(el: HTMLElement): void;
  leave?(el: HTMLElement): void;
}

/** 一个只在这一关可见时跑的帧循环；t 是从开始算的秒数 */
export function loop(step: (dt: number, t: number) => void) {
  let raf = 0, prev = 0, t = 0;
  const tick = (now: number) => {
    const dt = prev ? Math.min(0.05, (now - prev) / 1000) : 0;
    prev = now;
    t += dt;
    step(dt, t);
    raf = requestAnimationFrame(tick);
  };
  return {
    start: () => {
      if (!raf) raf = requestAnimationFrame(tick);
    },
    stop: () => {
      cancelAnimationFrame(raf);
      raf = 0;
      prev = 0;
    },
  };
}

export function fitCanvas(c: HTMLCanvasElement): CanvasRenderingContext2D {
  const g = c.getContext("2d")!, dpr = Math.min(2, devicePixelRatio || 1);
  c.width = Math.round(c.clientWidth * dpr);
  c.height = Math.round(c.clientHeight * dpr);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  return g;
}

export const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
