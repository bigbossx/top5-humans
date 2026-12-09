/**
 * 动效总控：
 *   底层 canvas（放进当前页、在内容下面）：风格氛围 + 这一屏的专属动效 + 翻页转场
 *   顶层 canvas（盖在整个页面上）：点击迸发、最后一屏的满屏烟花
 * 转场和氛围都不盖住文字，翻页时内容不会被遮一下。
 */
import type { ThemeKey } from "../theme/themes";
import { AMBIENT } from "./ambient";
import { FxLayer, reducedMotion, runLoop, type FxScene } from "./engine";
import { readPalette, type Palette } from "./kit";
import { MOMENTS } from "./moments";
import { burstScene, type BurstOptions } from "./sparks";
import { beadFlight } from "./bead";
import { TRANSITIONS } from "./transitions";

/** 这些屏的专属动效盖在内容上面（满屏烟花不能被海报挡住） */
const OVERLAY_MOMENTS = new Set(["poster"]);

export class Fx {
  private readonly enabled = !reducedMotion();
  private readonly back = new FxLayer("fx fx-back");
  private readonly top = new FxLayer("fx fx-top");
  private palette: Palette = readPalette();
  private theme: ThemeKey;
  private ambient: FxScene | null = null;
  private moment: FxScene | null = null;
  private page: { id: string; el: HTMLElement } | null = null;

  constructor(private readonly app: HTMLElement, theme: ThemeKey) {
    this.theme = theme;
    if (!this.enabled) return;
    app.appendChild(this.top.canvas);
    const resize = () => {
      const { width, height } = app.getBoundingClientRect();
      this.back.resize(width, height);
      this.top.resize(width, height);
      this.restartAmbient();
      this.restartMoment();
    };
    new ResizeObserver(resize).observe(app);
    runLoop([this.back, this.top]);
  }

  /** 翻到新的一屏：底层画布挪进这一页，换上这一屏的动效，顶层播转场 */
  enter(id: string, el: HTMLElement, dir: 1 | -1, withTransition = true): void {
    if (!this.enabled) return;
    this.page = { id, el };
    el.insertBefore(this.back.canvas, el.children[1] ?? null); // 背景之后、内容之前
    // 氛围（星空、浮尘……）跨页连续，不重建；只换这一屏的专属动效
    if (!this.ambient) this.restartAmbient();
    this.restartMoment();
    if (withTransition) this.back.add(TRANSITIONS[this.theme](this.back, this.palette, dir));
  }

  setTheme(theme: ThemeKey): void {
    this.theme = theme;
    this.palette = readPalette();
    if (!this.enabled) return;
    this.restartAmbient();
    this.restartMoment();
  }

  /** 页面交互通知当前屏的动效（换月份、选奖项……） */
  signal(name: string, payload?: unknown): void {
    this.back.signal(name, payload);
  }

  /** 在某个元素位置迸发一下（顶层） */
  burstAt(el: Element, options: Partial<BurstOptions> = {}): void {
    if (!this.enabled) return;
    const r = el.getBoundingClientRect(), app = this.app.getBoundingClientRect();
    this.top.add(burstScene(r.left - app.left + r.width / 2, r.top - app.top + r.height / 2, {
      colors: this.palette.festive, count: 40, ...options, additive: !this.palette.light,
    }));
  }

  /** 收集珠子：飞到 target（进度条那一格），落下时调 onArrive；关了动效就直接点亮 */
  collectBead(color: string, target: Element, onArrive: () => void): void {
    if (!this.enabled) return onArrive();
    const r = target.getBoundingClientRect(), app = this.app.getBoundingClientRect();
    const to = { x: r.left - app.left + r.width / 2, y: r.top - app.top + r.height / 2 };
    this.top.add(beadFlight(this.top, color, to, this.palette.light, onArrive));
  }

  private restartAmbient(): void {
    this.back.remove(this.ambient);
    // 氛围放在最底下，转场和专属动效画在它上面
    this.ambient = this.back.add(AMBIENT[this.theme](this.back, this.palette), true);
  }

  private restartMoment(): void {
    this.back.remove(this.moment);
    this.top.remove(this.moment);
    const make = this.page && MOMENTS[this.page.id];
    if (!make || !this.page) {
      this.moment = null;
      return;
    }
    const layer = OVERLAY_MOMENTS.has(this.page.id) ? this.top : this.back;
    this.moment = layer.add(make(layer, this.palette, this.page.el));
  }
}
