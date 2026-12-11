import type { Deck } from "./deck";

const SWIPE = 50;
const WHEEL_THRESHOLD = 60;

/**
 * 翻页输入：触摸 / 鼠标拖动上下滑、滚轮 / 触控板、方向键，以及点底部的「上滑继续」。
 * 页面内容超出一屏时先在页内滚动，滚到头才翻页；页面有 step 时先交给它在页内切换。
 * 带 data-swipe 的元素上横滑，会派发 swipe 事件（detail = 1 下一个 / -1 上一个）。
 */
export function bindInput(deck: Deck, onFirstSwipe: () => void): void {
  const app = document.getElementById("app")!;

  /** 往下走一步（dir=1）或往回一步：页内能切就页内切，否则翻页 */
  const move = (dir: 1 | -1) => {
    if (deck.stepWithin(dir)) return;
    if (dir > 0 && deck.current === 0) onFirstSwipe();
    deck.go(deck.current + dir);
  };

  let y0: number | null = null, x0 = 0, scroll0 = 0, draggedAt = 0;
  const begin = (x: number, y: number) => {
    y0 = y;
    x0 = x;
    scroll0 = deck.currentEl?.scrollTop ?? 0;
  };
  const finish = (x: number, y: number, target: EventTarget | null, mouse = false) => {
    if (y0 === null) return;
    const dy = y - y0, dx = x - x0;
    y0 = null;
    // 鼠标拖过一段，松手时浏览器还会补一个 click，别让它再点到别的东西
    if (mouse && Math.max(Math.abs(dx), Math.abs(dy)) > SWIPE) draggedAt = Date.now();
    // 这一下是在页内滚动（或者还没滚到头），就不翻页
    if (Math.abs((deck.currentEl?.scrollTop ?? 0) - scroll0) > 2) return;
    const scrollDir = dy < -SWIPE && deck.canScroll(1) ? 1 : dy > SWIPE && deck.canScroll(-1) ? -1 : 0;
    if (scrollDir) {
      // 手指滑动浏览器会自己滚；鼠标拖动不会，替它在页内滚一段
      if (mouse) deck.scrollWithin(scrollDir);
      return;
    }

    const swipeTarget = target instanceof Element ? target.closest<HTMLElement>("[data-swipe]") : null;
    if (swipeTarget && Math.abs(dx) > SWIPE && Math.abs(dx) > Math.abs(dy)) {
      swipeTarget.dispatchEvent(new CustomEvent("swipe", { detail: dx < 0 ? 1 : -1 }));
      return;
    }
    if (dy < -SWIPE) move(1);
    else if (dy > SWIPE) move(-1);
  };

  app.addEventListener("touchstart", (e) => {
    const t = e.touches[0]!;
    begin(t.clientX, t.clientY);
  }, { passive: true });
  app.addEventListener("touchend", (e) => {
    const t = e.changedTouches[0]!;
    finish(t.clientX, t.clientY, e.target);
  });
  // 电脑上（包括微信、飞书的桌面端）习惯按住鼠标往上拖，和手指滑一样处理
  app.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button === 0) begin(e.clientX, e.clientY);
  });
  addEventListener("pointerup", (e) => {
    if (e.pointerType === "mouse") finish(e.clientX, e.clientY, e.target, true);
  });
  app.addEventListener("click", (e) => {
    if (Date.now() - draggedAt < 400) e.stopPropagation();
  }, true);

  // 底部的「上滑继续」也能点
  document.getElementById("hint")!.addEventListener("click", () => {
    if (deck.canScroll(1)) deck.scrollWithin(1);
    else move(1);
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
      move(dir);
    }
  }, { passive: true });

  addEventListener("keydown", (e) => {
    // 焦点在按钮 / 输入框上时，空格和回车留给它自己；方向键和翻页键照常翻页
    const own = (e.target as Element).closest?.("button,a,input,textarea,[role=button]");
    if (own && (e.key === " " || e.key === "Enter" || own.matches("input,textarea"))) return;
    // 左右键只在页内切换，不翻页
    const side = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (side) {
      deck.stepWithin(side);
      return;
    }
    const dir = ["ArrowDown", "PageDown", " "].includes(e.key) ? 1 : ["ArrowUp", "PageUp"].includes(e.key) ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    if (deck.canScroll(dir)) deck.scrollWithin(dir);
    else move(dir);
  });
}
