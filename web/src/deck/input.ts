import type { Deck } from "./deck";

const SWIPE = 50;
const WHEEL_THRESHOLD = 60;

/**
 * 翻页输入：触摸上下滑、滚轮 / 触控板、方向键。
 * 页面内容超出一屏时先在页内滚动，滚到头才翻页。
 * 带 data-swipe 的元素上横滑，会派发 swipe 事件（detail = 1 下一个 / -1 上一个）。
 */
export function bindInput(deck: Deck, onFirstSwipe: () => void): void {
  const app = document.getElementById("app")!;

  let y0: number | null = null, x0 = 0, scroll0 = 0;
  app.addEventListener("touchstart", (e) => {
    const t = e.touches[0]!;
    y0 = t.clientY;
    x0 = t.clientX;
    scroll0 = deck.currentEl?.scrollTop ?? 0;
  }, { passive: true });

  app.addEventListener("touchend", (e) => {
    if (y0 === null) return;
    const t = e.changedTouches[0]!;
    const dy = t.clientY - y0, dx = t.clientX - x0;
    y0 = null;
    // 这一下是在页内滚动（或者还没滚到头），就不翻页
    if (Math.abs((deck.currentEl?.scrollTop ?? 0) - scroll0) > 2) return;
    if ((dy < -SWIPE && deck.canScroll(1)) || (dy > SWIPE && deck.canScroll(-1))) return;

    const swipeTarget = (e.target as Element).closest<HTMLElement>("[data-swipe]");
    if (swipeTarget && Math.abs(dx) > SWIPE && Math.abs(dx) > Math.abs(dy)) {
      swipeTarget.dispatchEvent(new CustomEvent("swipe", { detail: dx < 0 ? 1 : -1 }));
      return;
    }
    if (dy < -SWIPE) {
      if (deck.current === 0) onFirstSwipe();
      deck.next();
    } else if (dy > SWIPE) {
      deck.prev();
    }
  });

  // 触控板慢慢滑时每次 deltaY 很小：累计够一段距离再翻页，停手 300ms 清零
  let wheelSum = 0, wheelTimer = 0;
  app.addEventListener("wheel", (e) => {
    const dir = e.deltaY > 0 ? 1 : -1;
    if (deck.canScroll(dir)) {
      wheelSum = 0;
      return;
    }
    if (Math.sign(wheelSum) !== dir) wheelSum = 0;
    wheelSum += e.deltaY;
    clearTimeout(wheelTimer);
    wheelTimer = window.setTimeout(() => (wheelSum = 0), 300);
    if (Math.abs(wheelSum) > WHEEL_THRESHOLD) {
      wheelSum = 0;
      deck.go(deck.current + dir);
    }
  }, { passive: true });

  addEventListener("keydown", (e) => {
    // 焦点在按钮 / 输入框上时，空格和回车留给它自己；方向键和翻页键照常翻页
    const own = (e.target as Element).closest?.("button,a,input,textarea,[role=button]");
    if (own && (e.key === " " || e.key === "Enter" || own.matches("input,textarea"))) return;
    const dir = ["ArrowDown", "PageDown", " "].includes(e.key) ? 1 : ["ArrowUp", "PageUp"].includes(e.key) ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    if (deck.canScroll(dir)) deck.scrollWithin(dir);
    else deck.go(deck.current + dir);
  });
}
