import type { Deck } from "./deck";

const SWIPE = 50;
/** 按下后移动超过这么多像素才算开始拖：点按钮时的轻微手抖不算 */
const DRAG_START = 8;
const WHEEL_THRESHOLD = 60;

/**
 * 翻页输入：触摸 / 鼠标拖动上下滑、滚轮 / 触控板、方向键，以及点底部的「上滑继续」。
 * 页面内容超出一屏时先在页内滚动，滚到头才翻页；上下永远是翻页，不会被页面拦下。
 * 页面有 pan 时（名场面的故事带），横向拖动和横向滚轮交给它跟手横着挪；有 step 时，左右方向键在页内切一张。
 * 带 data-swipe 的元素上横滑，会派发 swipe 事件（detail = 1 下一个 / -1 上一个）。
 */
export function bindInput(deck: Deck, onFirstSwipe: () => void): void {
  const app = document.getElementById("app")!;

  /** 往下翻一页（dir=1）或往回一页 */
  const move = (dir: 1 | -1) => {
    if (dir > 0 && deck.current === 0) onFirstSwipe();
    deck.go(deck.current + dir);
  };

  let y0: number | null = null, x0 = 0, scroll0 = 0, draggedAt = 0;
  // 拖动过程：上一个点、时间、速度（像素/毫秒），以及这一下有没有被页面横着挪走
  let lastX = 0, lastT = 0, velocity = 0, panned = false, axis: "x" | "y" | null = null;
  const begin = (x: number, y: number) => {
    y0 = y;
    x0 = lastX = x;
    lastT = performance.now();
    velocity = 0;
    panned = false;
    axis = null;
    scroll0 = deck.currentEl?.scrollTop ?? 0;
  };
  /** 拖动中：横向拖动的这一小段位移交给页面（往左为正），能横着挪的页面会跟着手走 */
  const drag = (x: number, y: number) => {
    if (y0 === null) return;
    // 超过门槛时按这一段的方向定下这次是横拖还是竖滑，之后不再变；
    // lastX 还停在按下的位置，快速一滑可能只有一次 move 事件，这一段不能丢
    if (!axis) {
      if (Math.max(Math.abs(x - x0), Math.abs(y - y0)) < DRAG_START) return;
      axis = Math.abs(x - x0) > Math.abs(y - y0) ? "x" : "y";
    }
    if (axis !== "x") return;
    const d = lastX - x, now = performance.now();
    lastX = x;
    if (d && deck.pan(d)) {
      panned = true;
      velocity = velocity * 0.5 + (d / Math.max(1, now - lastT)) * 0.5;
    }
    lastT = now;
  };
  const finish = (x: number, y: number, target: EventTarget | null, mouse = false) => {
    if (y0 === null) return;
    const dy = y - y0, dx = x - x0;
    y0 = null;
    // 鼠标拖过一段，松手时浏览器还会补一个 click，别让它再点到别的东西
    if (mouse && (panned || Math.max(Math.abs(dx), Math.abs(dy)) > SWIPE)) draggedAt = Date.now();
    // 这一下拖的是页面里的横条：不翻页，松手顺势再滑一段（停住一会儿再松手就没有速度）
    if (panned) {
      deck.panEnd(performance.now() - lastT > 80 ? 0 : velocity);
      return;
    }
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
    // 这一下一开始就是横着拖的（比如故事带到头了还在拖），带了点上下也不算翻页
    if (axis === "x") return;
    if (dy < -SWIPE) move(1);
    else if (dy > SWIPE) move(-1);
  };

  app.addEventListener("touchstart", (e) => {
    const t = e.touches[0]!;
    begin(t.clientX, t.clientY);
  }, { passive: true });
  app.addEventListener("touchmove", (e) => {
    const t = e.touches[0]!;
    drag(t.clientX, t.clientY);
  }, { passive: true });
  app.addEventListener("touchend", (e) => {
    const t = e.changedTouches[0]!;
    finish(t.clientX, t.clientY, e.target);
  });
  // 触摸被系统打断（来电、系统手势）：不翻页，但挪了一半的故事带要停稳
  app.addEventListener("touchcancel", () => {
    if (y0 === null) return;
    y0 = null;
    if (panned) deck.panEnd(0);
  });
  // 电脑上（包括微信、飞书的桌面端）习惯按住鼠标往上拖，和手指滑一样处理
  app.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button === 0) begin(e.clientX, e.clientY);
  });
  addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse" && e.buttons & 1) drag(e.clientX, e.clientY);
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
  let wheelSum = 0, wheelTimer = 0, panEndTimer = 0;
  app.addEventListener("wheel", (e) => {
    const horizontal = Math.abs(e.deltaX) > Math.abs(e.deltaY);
    // Firefox 的普通鼠标滚轮按「行」报位移（deltaMode 1），统一换成像素
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? app.clientHeight : 1;
    const d = (horizontal ? e.deltaX : e.deltaY) * unit, dir = d > 0 ? 1 : -1;
    // 横向滚轮（触控板左右滑）只给页面横着挪，停手一会儿后停稳在最近的一张；不翻页
    if (horizontal) {
      if (d && deck.pan(d)) {
        // 停稳只对发起横移的那一页有效：这期间已经翻走了就不管（回来时页面自己会对齐）
        const page = deck.current;
        clearTimeout(panEndTimer);
        panEndTimer = window.setTimeout(() => {
          if (deck.current === page) deck.panEnd(0, true);
        }, 140);
      }
      return;
    }
    if (deck.canScroll(dir)) {
      wheelSum = 0;
      return;
    }
    if (Math.sign(wheelSum) !== dir) wheelSum = 0;
    wheelSum += d;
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
