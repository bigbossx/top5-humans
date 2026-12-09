import { $$ } from "../lib/dom";

export type BgColors = [string, string, string];

/** 页面背景：只记下三个基准色，真正的颜色由当前风格换算（换风格时重新上色） */
export const backgroundHtml = ([a, b, c]: BgColors): string =>
  `<div class="bg" data-c="${a},${b},${c}"><i></i></div>`;

export function paintBackgrounds(root: ParentNode, tint: (hex: string) => string): void {
  for (const el of $$(".bg", root)) {
    const [a, b, c] = (el.dataset.c ?? "").split(",").map(tint);
    (el.firstElementChild as HTMLElement).style.background = `radial-gradient(40% 35% at 20% 20%,${a},transparent 70%),
    radial-gradient(45% 40% at 85% 60%,${b},transparent 70%),
    radial-gradient(50% 40% at 30% 95%,${c},transparent 70%),var(--base)`;
  }
}
