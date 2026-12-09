export const WEEKDAY = "一二三四五六日";

/** 12403 → "12,403" */
export const fmt = (n: number): string => n.toLocaleString("zh-CN");

/** 带正负号的人民币，取整：279.21 → "+¥279" */
export const money = (v: number): string =>
  (v >= 0 ? "+¥" : "-¥") + Math.abs(v).toLocaleString("zh-CN", { maximumFractionDigits: 0 });

/** "2026-07-11" → "7月11日" */
export const monthDay = (iso: string): string => `${+iso.slice(5, 7)}月${+iso.slice(8, 10)}日`;

/** 16 → "下午 4 点" */
export function hourName(h: number): string {
  const part = h < 6 ? "凌晨" : h < 12 ? "上午" : h < 13 ? "中午" : h < 18 ? "下午" : "晚上";
  return `${part} ${h > 12 ? h - 12 : h} 点`;
}

/** 数字从 0 滚到目标值（ease-out） */
export function countUp(el: HTMLElement, to: number, duration = 1600, decimals = 0): void {
  const t0 = performance.now();
  const step = (now: number) => {
    const p = Math.max(0, Math.min(1, (now - t0) / duration));
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = decimals ? (to * eased).toFixed(decimals) : fmt(Math.round(to * eased));
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
