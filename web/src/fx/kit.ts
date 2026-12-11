/** 动效的小工具：随机数、调色板、预渲染的发光贴图、常用形状 */

export const rand = (min: number, max: number): number => min + Math.random() * (max - min);
export const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!;
export const chance = (perSecond: number, dt: number): boolean => Math.random() < perSecond * dt;
export const TAU = Math.PI * 2;

/** 当前风格的配色，从 CSS 变量里读 */
export interface Palette {
  a: string;
  b: string;
  c: string;
  gold: string;
  ink: string;
  /** 浅色背景（人物小传）：不用叠加发光，改用实色 */
  light: boolean;
  /** 烟花 / 彩纸等多彩场景用的颜色 */
  festive: string[];
}

export function readPalette(): Palette {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string) => css.getPropertyValue(name).trim();
  const light = document.documentElement.dataset.theme === "ink";
  const [a, b, c, gold, ink] = [v("--a"), v("--b"), v("--c"), v("--gold"), v("--ink")];
  return { a, b, c, gold, ink, light, festive: light ? ["#b3261e", "#1b1b1b", "#c9483f", "#5b6b5e"] : [a, b, c, gold, "#ffffff"] };
}

/** 发光圆点贴图（按颜色缓存）：比每帧画径向渐变便宜得多 */
const glowCache = new Map<string, HTMLCanvasElement>();
export function glowSprite(color: string): HTMLCanvasElement {
  let sprite = glowCache.get(color);
  if (!sprite) {
    sprite = document.createElement("canvas");
    sprite.width = sprite.height = 64;
    const g = sprite.getContext("2d")!;
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, "#fff");
    grad.addColorStop(0.25, color);
    grad.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    glowCache.set(color, sprite);
  }
  return sprite;
}

export function glow(g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha = 1): void {
  g.globalAlpha = alpha;
  g.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
}

export function dot(g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha = 1): void {
  g.globalAlpha = alpha;
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
}

/** 表情 / 文字贴图（按内容缓存） */
const textCache = new Map<string, HTMLCanvasElement>();
export function textSprite(text: string, color = "#fff"): HTMLCanvasElement {
  const key = `${text}|${color}`;
  let sprite = textCache.get(key);
  if (!sprite) {
    sprite = document.createElement("canvas");
    sprite.width = sprite.height = 96;
    const g = sprite.getContext("2d")!;
    g.font = `64px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = color;
    g.fillText(text, 48, 52);
    textCache.set(key, sprite);
  }
  return sprite;
}

export function drawText(g: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, alpha = 1, rot = 0, color?: string): void {
  g.save();
  g.globalAlpha = alpha;
  g.translate(x, y);
  g.rotate(rot);
  g.drawImage(textSprite(text, color), -size / 2, -size / 2, size, size);
  g.restore();
}

export function heart(g: CanvasRenderingContext2D, x: number, y: number, s: number, color: string, alpha: number): void {
  g.globalAlpha = alpha;
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x, y + s * 0.35);
  g.bezierCurveTo(x - s, y - s * 0.4, x - s * 0.4, y - s, x, y - s * 0.35);
  g.bezierCurveTo(x + s * 0.4, y - s, x + s, y - s * 0.4, x, y + s * 0.35);
  g.fill();
}

/** 花瓣 / 叶子：旋转的椭圆 */
export function petal(g: CanvasRenderingContext2D, x: number, y: number, s: number, rot: number, flip: number, color: string, alpha: number): void {
  g.save();
  g.globalAlpha = alpha;
  g.translate(x, y);
  g.rotate(rot);
  g.scale(1, Math.max(0.15, Math.abs(flip)));
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(0, 0, s, s * 0.55, 0, 0, TAU);
  g.fill();
  g.restore();
}

/** 叶子：两头尖的叶片加一道叶脉；flip 是翻转时的压扁程度 */
export function leaf(g: CanvasRenderingContext2D, x: number, y: number, s: number, rot: number, flip: number, color: string, alpha: number): void {
  g.save();
  g.globalAlpha = alpha;
  g.translate(x, y);
  g.rotate(rot);
  g.scale(1, Math.max(0.2, Math.abs(flip)));
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(-s, 0);
  g.quadraticCurveTo(0, -s * 0.75, s, 0);
  g.quadraticCurveTo(0, s * 0.75, -s, 0);
  g.fill();
  g.strokeStyle = "rgba(0,0,0,.18)";
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(-s * 0.8, 0);
  g.lineTo(s * 0.9, 0);
  g.stroke();
  g.restore();
}

export function snowflake(g: CanvasRenderingContext2D, x: number, y: number, s: number, rot: number, color: string, alpha: number): void {
  g.save();
  g.globalAlpha = alpha;
  g.translate(x, y);
  g.rotate(rot);
  g.strokeStyle = color;
  g.lineWidth = Math.max(1, s / 6);
  g.lineCap = "round";
  for (let i = 0; i < 6; i++) {
    g.rotate(TAU / 6);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, s);
    g.moveTo(0, s * 0.55);
    g.lineTo(s * 0.25, s * 0.75);
    g.moveTo(0, s * 0.55);
    g.lineTo(-s * 0.25, s * 0.75);
    g.stroke();
  }
  g.restore();
}

/** 元素中心相对于某个容器的坐标 */
export function centerOf(el: Element | null, container: Element): { x: number; y: number } | null {
  if (!el) return null;
  const r = el.getBoundingClientRect(), c = container.getBoundingClientRect();
  return { x: r.left - c.left + r.width / 2, y: r.top - c.top + r.height / 2 };
}
