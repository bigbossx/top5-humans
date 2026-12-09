import { $$, esc } from "../lib/dom";

export type BarItem = [label: string | number, value: number];

/**
 * 柱状图（月份 / 小时 / 星期共用）。第一次调用时渲染，之后每次调用只重放长高动画。
 * 传了 onPick 就是可选的：点击、回车、空格都能选中。
 */
export function bars(box: HTMLElement, items: BarItem[], selected: number, onPick?: (i: number) => void): void {
  if (!box.childElementCount) {
    const max = Math.max(...items.map(([, v]) => v)) || 1;
    box.innerHTML = items
      .map(([label, v], i) => `<div class="mo" role="button" tabindex="0" data-i="${i}"><div class="bar" data-h="${Math.max(2, (v / max) * 100)}"></div><span>${esc(label)}</span></div>`)
      .join("");
    $$(".mo", box).forEach((el, i) => {
      el.classList.toggle("sel", i === selected);
      if (!onPick) return;
      el.addEventListener("click", () => onPick(i));
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onPick(i);
        }
      });
    });
  }
  setTimeout(() => $$(".bar", box).forEach((b, i) => setTimeout(() => (b.style.height = `${b.dataset.h}%`), i * 50)), 500);
}

/** 只切换高亮 */
export const selectBar = (box: HTMLElement, index: number): void =>
  $$(".mo", box).forEach((el, i) => el.classList.toggle("sel", i === index));
