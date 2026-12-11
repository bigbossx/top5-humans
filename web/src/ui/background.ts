import { $$ } from "../lib/dom";

export type BgColors = [string, string, string];

/**
 * 页面背景：只记下三个基准色，真正的颜色由当前风格换算（换风格时重新上色）。
 * keepHue：颜色本身有意思的页面（四季），换算时保留色相，风格只调深浅和浓淡
 */
export const backgroundHtml = ([a, b, c]: BgColors, keepHue = false): string =>
  `<div class="bg" data-c="${a},${b},${c}"${keepHue ? " data-keep" : ""}><i></i></div>`;

export function paintBackgrounds(root: ParentNode, tint: (hex: string, keepHue: boolean) => string): void {
  for (const el of $$(".bg", root)) {
    const keep = el.dataset.keep !== undefined;
    const [a, b, c] = (el.dataset.c ?? "").split(",").map((hex) => tint(hex, keep));
    (el.firstElementChild as HTMLElement).style.background = `radial-gradient(40% 35% at 20% 20%,${a},transparent 70%),
    radial-gradient(45% 40% at 85% 60%,${b},transparent 70%),
    radial-gradient(50% 40% at 30% 95%,${c},transparent 70%),var(--base)`;
  }
}
