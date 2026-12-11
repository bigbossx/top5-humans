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
  /** 每次翻到这页时调用：跑动画、懒加载内容。dir：1 从上一页翻下来，-1 从下一页翻回来 */
  enter?(el: HTMLElement, dir: 1 | -1): void;
  /**
   * 上下滑 / 滚轮 / 方向键先问这页：页内还有下一张（dir=1）或上一张（-1）就自己换过去并返回 true，
   * 这一下就不翻页；到头了返回 false，照常翻页
   */
  step?(el: HTMLElement, dir: 1 | -1): boolean;
  /** 底部提示的文字，默认「上滑继续」；页内还有下一张时可以换成别的 */
  hint?(): string;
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
  /** 页内切换后刷新底部提示的文字（见 PageDef.hint） */
  refreshHint(): void;
}

/** 返回 null 表示没有数据，这页跳过 */
export type PageFactory = (ctx: PageContext) => PageDef | null;
