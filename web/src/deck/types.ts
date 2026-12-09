import type { BgmPlayer } from "../audio/player";
import type { Fx } from "../fx";
import type { ThemeController } from "../theme/controller";
import type { BgColors } from "../ui/background";

/** 一页 */
export interface PageDef {
  id: string;
  /** 翻到这页时收集的珠子颜色；null 表示这页不给珠子 */
  bead: string | null;
  /** 背景的三个基准色（会按风格换算） */
  bg: BgColors;
  /** 页面内容（不含背景） */
  html: string;
  /** 渲染进 DOM 后调用一次：绑定事件 */
  mount?(el: HTMLElement): void;
  /** 每次翻到这页时调用：跑动画、懒加载内容 */
  enter?(el: HTMLElement): void;
  /** 换风格后调用 */
  onThemeChange?(el: HTMLElement): void;
}

export interface Bead {
  color: string;
  collected: boolean;
}

/** 页面能用到的应用能力 */
export interface PageContext {
  theme: ThemeController;
  player: BgmPlayer;
  fx: Fx;
  next(): void;
  restart(): void;
  beads(): Bead[];
}

/** 返回 null 表示没有数据，这页跳过 */
export type PageFactory = (ctx: PageContext) => PageDef | null;
