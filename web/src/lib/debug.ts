/**
 * 调试参数（写在地址的 # 后面）：
 *   #p=3     直接打开第 4 页
 *   #still   关掉所有动画（截图用）
 *   #t=film  指定风格（index.html 里的内联脚本处理）
 */
export const debugPage = (): number => Number(location.hash.match(/p=(\d+)/)?.[1] ?? 0);

export function applyStillMode(): void {
  if (!/still/.test(location.hash)) return;
  document.head.insertAdjacentHTML(
    "beforeend",
    "<style>*,*::before,*::after{transition:none!important;animation:none!important}</style>",
  );
}
