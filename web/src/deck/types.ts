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
  /** 背景保留基准色的色相（四季这种颜色本身有意思的页面），风格只调深浅和浓淡 */
  keepHue?: boolean;
  /** 页面内容（不含背景） */
  html: string;
  /** 渲染进 DOM 后调用一次：绑定事件 */
  mount?(el: HTMLElement): void;
  /** 每次翻到这页时调用：跑动画、懒加载内容。dir：1 从上一页翻下来，-1 从下一页翻回来 */
  enter?(el: HTMLElement, dir: 1 | -1): void;
  /**
   * 方向键和点底部提示先问这页：delta 是往后（正）或往前（负）切几张。
   * 这个方向上页内还能切，就切过去（到头为止）并返回 true，这一下不翻页；已经在头上返回 false，照常翻页
   */
  step?(el: HTMLElement, delta: number): boolean;
  /**
   * 拖动和滚轮的连续位移 d（像素，往上、往左为正）先给这页：能横着挪就跟着手挪并返回 true，这一下不翻页；
   * 这个方向已经挪到头返回 false
   */
  pan?(el: HTMLElement, d: number): boolean;
  /**
   * 一次拖动（或一串滚轮）结束：v 是松手时的速度（像素/毫秒，方向同 pan），可以顺势滑一段再停稳。
   * discrete：位移来自滚轮这种一格一格的输入，挪得再少也是想往那边走
   */
  panEnd?(el: HTMLElement, v: number, discrete?: boolean): void;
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
