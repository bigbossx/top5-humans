import { $, $$ } from "../lib/dom";
import { countUp } from "../lib/format";
import { backgroundHtml } from "../ui/background";
import type { Bead, PageDef } from "./types";

const TRANSITION_MS = 950;
/** 页内切一张的冷却：触控板惯性会连着来好几下滚轮，不冷却会一口气划过好几张 */
const STEP_MS = 220;

/** 竖向整屏翻页：渲染所有页、切页、收集珠子、键盘焦点只留在当前页 */
export class Deck {
  readonly els: HTMLElement[];
  private index = -1;
  private locked = false;
  private stepLocked = false;
  private readonly collected = new Set<number>();
  private readonly pagesEl = $("#pages");
  private readonly progressEl = $("#progress");
  private readonly hintEl = $("#hint");
  private readonly changeListeners: ((index: number, from: number) => void)[] = [];
  private readonly beadListeners: ((color: string, segment: HTMLElement) => void)[] = [];

  constructor(readonly pages: PageDef[]) {
    this.pagesEl.innerHTML = pages
      .map((p, i) => `<section class="page" style="top:${i * 100}%">${backgroundHtml(p.bg, p.keepHue)}${p.html}</section>`)
      .join("");
    this.progressEl.innerHTML = pages.map(() => "<i></i>").join("");
    this.els = $$(".page", this.pagesEl);
    pages.forEach((p, i) => p.mount?.(this.els[i]!));
  }

  /** 收集到珠子时回调：color 是珠子颜色，segment 是顶部进度条上这一页的那一格 */
  onBead(listener: (color: string, segment: HTMLElement) => void): void {
    this.beadListeners.push(listener);
  }

  /** 切页时（页面自己的 enter 之前）回调 */
  onChange(listener: (index: number, from: number) => void): void {
    this.changeListeners.push(listener);
  }

  get current(): number {
    return this.index;
  }

  get currentEl(): HTMLElement | undefined {
    return this.els[this.index];
  }

  next(): void {
    this.go(this.index + 1);
  }

  prev(): void {
    this.go(this.index - 1);
  }

  /** force：不等上一次切页动画结束（「再看一遍」用） */
  go(n: number, { force = false } = {}): void {
    if (n < 0 || n >= this.pages.length || n === this.index || (this.locked && !force)) return;
    this.locked = true;
    setTimeout(() => (this.locked = false), TRANSITION_MS);
    const from = this.index;
    this.index = n;
    this.pagesEl.style.transform = `translateY(${-n * 100}%)`;

    // 只有当前页可以被 Tab 聚焦；焦点留在旧页里就先移走
    const focused = document.activeElement;
    if (focused instanceof HTMLElement && this.els.some((el, i) => i !== n && el.contains(focused))) focused.blur();
    this.els.forEach((el, i) => {
      el.classList.toggle("on", i === n);
      el.inert = i !== n;
    });
    [...this.progressEl.children].forEach((b, i) => b.classList.toggle("done", i <= n));
    const hideHint = n === 0 || n === this.pages.length - 1;
    this.hintEl.style.opacity = hideHint ? "0" : "1";
    this.hintEl.style.pointerEvents = hideHint ? "none" : "";
    // 看不见的时候也不能被 Tab 选中、被读屏读到；焦点正好在它上面就移走
    if (hideHint && document.activeElement === this.hintEl) this.hintEl.blur();
    this.hintEl.inert = hideHint;

    const page = this.pages[n]!, el = this.els[n]!;
    el.scrollTop = 0;
    if (page.bead && !this.collected.has(n)) {
      this.collected.add(n);
      const segment = this.segment(n, page.bead);
      this.beadListeners.forEach((fn) => fn(page.bead!, segment));
    }
    setTimeout(() => {
      $$("[data-count]", el).forEach((c) => countUp(c, Number(c.dataset.count)));
      $$(".track i", el).forEach((t) => (t.style.width = `${t.dataset.w}%`));
    }, 600);
    this.changeListeners.forEach((fn) => fn(n, from));
    page.enter?.(el, n >= from ? 1 : -1);
    this.updateHint();
  }

  /** 先让当前页自己往 dir 切 count 张；切了（或正在切）返回 true，这一下不翻页 */
  stepWithin(dir: 1 | -1, count = 1): boolean {
    const page = this.pages[this.index], el = this.currentEl;
    if (!page?.step || !el) return false;
    if (this.locked || this.stepLocked) return true;
    if (!page.step(el, dir * count)) return false;
    this.stepLocked = true;
    setTimeout(() => (this.stepLocked = false), STEP_MS);
    this.updateHint();
    return true;
  }

  /** 拖动 / 滚轮的位移先交给当前页横着挪（见 PageDef.pan）；挪了返回 true，这一下不翻页 */
  pan(d: number): boolean {
    const page = this.pages[this.index], el = this.currentEl;
    if (!page?.pan || !el || this.locked) return false;
    return page.pan(el, d);
  }

  panEnd(v: number, discrete = false): void {
    const page = this.pages[this.index], el = this.currentEl;
    if (page?.panEnd && el) page.panEnd(el, v, discrete);
  }

  /** 页面自己切了张（横滑、点击），底部提示跟着换字 */
  updateHint(): void {
    this.hintEl.textContent = this.pages[this.index]?.hint?.() ?? "上滑继续";
  }

  /** 调试跳页时把前面几页的珠子也算上 */
  collectUpTo(n: number): void {
    for (let i = 1; i <= n; i++) {
      const bead = this.pages[i]?.bead;
      if (!bead) continue;
      this.collected.add(i);
      this.segment(i, bead).classList.add("lit");
    }
  }

  /** 进度条上第 n 格，并记下这一页珠子的颜色（点亮时用） */
  private segment(n: number, color: string): HTMLElement {
    const el = this.progressEl.children[n] as HTMLElement;
    el.style.setProperty("--bead", color);
    return el;
  }

  beads(): Bead[] {
    return this.pages.flatMap((p, i) => (p.bead ? [{ color: p.bead, collected: this.collected.has(i) }] : []));
  }

  /** 当前页还能往 dir 方向（1 向下 / -1 向上）滚动吗 */
  canScroll(dir: 1 | -1): boolean {
    const el = this.currentEl;
    if (!el) return false;
    return dir > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 4 : el.scrollTop > 4;
  }

  /** 在当前页内滚动大约 0.7 屏 */
  scrollWithin(dir: 1 | -1): void {
    const el = this.currentEl;
    el?.scrollBy({ top: dir * el.clientHeight * 0.7, behavior: "smooth" });
  }

  notifyThemeChange(): void {
    this.pages.forEach((p, i) => p.onThemeChange?.(this.els[i]!));
  }
}
