import { $ } from "../lib/dom";

let timer = 0;

/** 顶部飘一条提示，1.8 秒后消失 */
export function toast(message: string): void {
  const el = $("#toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(timer);
  timer = window.setTimeout(() => el.classList.remove("show"), 1800);
}
