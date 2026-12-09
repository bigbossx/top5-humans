/** 收集珠子：珠子在屏幕中间亮起，拖着光点沿弧线飞到进度条那一格，落下时迸一下 */
import type { FxScene, Stage } from "./engine";
import { dot, glow, rand } from "./kit";
import { Sparks } from "./sparks";

const DELAY = 0.55; // 等翻页转场走完一半再出现
const APPEAR = 0.25;
const FLIGHT = 0.75;

export function beadFlight(stage: Stage, color: string, to: { x: number; y: number }, light: boolean, onArrive: () => void): FxScene {
  const from = { x: stage.w / 2, y: stage.h * 0.58 };
  const ctrl = { x: from.x + (to.x > from.x ? -1 : 1) * stage.w * 0.25, y: stage.h * 0.18 };
  const trail = new Sparks(0, 2.2, !light);
  const pop = new Sparks(120, 2.4, !light);
  let t = 0, arrived = false;

  const at = (k: number) => {
    const u = 1 - k;
    return { x: u * u * from.x + 2 * u * k * ctrl.x + k * k * to.x, y: u * u * from.y + 2 * u * k * ctrl.y + k * k * to.y };
  };
  const ease = (k: number) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
  const drawBead = (g: CanvasRenderingContext2D, x: number, y: number, r: number, a: number) => {
    if (light) {
      g.shadowColor = "rgba(0,0,0,.25)";
      g.shadowBlur = 6;
      dot(g, x, y, r, color, a);
      g.shadowBlur = 0;
      dot(g, x - r * 0.35, y - r * 0.35, r * 0.3, "#fff", a * 0.8);
    } else {
      g.globalCompositeOperation = "lighter";
      glow(g, x, y, r * 3.2, color, a * 0.9);
      g.globalCompositeOperation = "source-over";
      dot(g, x, y, r, color, a);
      dot(g, x - r * 0.35, y - r * 0.35, r * 0.3, "#fff", a * 0.9);
    }
  };

  return {
    update(dt) {
      t += dt;
      const k = (t - DELAY - APPEAR) / FLIGHT;
      if (k > 0 && k < 1) {
        const p = at(ease(k));
        trail.add({ x: p.x + rand(-2, 2), y: p.y + rand(-2, 2), vx: rand(-20, 20), vy: rand(-20, 20), life: 0.45, max: 0.45, size: rand(1.2, 2.4), color });
      }
      if (!arrived && k >= 1) {
        arrived = true;
        onArrive();
        pop.burst(to.x, to.y, { count: 18, colors: [color, "#fff"], speed: [40, 140], life: [0.35, 0.7], size: [1.5, 2.5] });
      }
      trail.update(dt);
      pop.update(dt);
    },
    draw(g) {
      trail.draw(g);
      pop.draw(g);
      const k = t - DELAY;
      if (k < 0 || arrived) return;
      if (k < APPEAR) {
        const s = k / APPEAR; // 亮起：从小变大，带一点回弹
        drawBead(g, from.x, from.y, 9 * (s < 0.8 ? s / 0.8 * 1.15 : 1.15 - (s - 0.8) * 0.75), s);
        return;
      }
      const f = ease(Math.min(1, (k - APPEAR) / FLIGHT));
      const p = at(f);
      drawBead(g, p.x, p.y, 9 - f * 5, 1);
    },
    done: () => arrived && trail.list.length === 0 && pop.list.length === 0,
  };
}
