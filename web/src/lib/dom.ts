/** 取元素：找不到直接抛错，调用方不用再判空（页面结构是自己渲染的，找不到就是 bug） */
export function $<T extends HTMLElement = HTMLElement>(selector: string, root: ParentNode = document): T {
  const el = root.querySelector<T>(selector);
  if (!el) throw new Error(`找不到元素：${selector}`);
  return el;
}

export function $$<T extends HTMLElement = HTMLElement>(selector: string, root: ParentNode = document): T[] {
  return [...root.querySelectorAll<T>(selector)];
}

const ESC: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

/** 把数据里的文本塞进 HTML 模板前转义 */
export const esc = (value: unknown): string => String(value).replace(/[&<>"']/g, (c) => ESC[c] ?? c);

export const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
