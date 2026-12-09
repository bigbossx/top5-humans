import { data } from "../data";
import { $, $$, esc } from "../lib/dom";
import type { PageFactory } from "../deck/types";

interface Placed {
  x: number;
  y: number;
  size: number;
}

/** 在 width × height 里随机摆不重叠的圆；放不下就逐步缩小 */
function layoutBubbles(width: number, height: number, sizes: number[]): Placed[] {
  const placed: Placed[] = [];
  for (const initial of sizes) {
    let size = initial, x = 0, y = 0, tries = 0;
    const overlaps = () =>
      placed.some((p) => Math.hypot(p.x + p.size / 2 - x - size / 2, p.y + p.size / 2 - y - size / 2) < (p.size + size) / 2 + 4);
    do {
      if (tries && tries % 150 === 0) size *= 0.9;
      x = Math.random() * (width - size);
      y = Math.random() * (height - size);
      tries++;
    } while (tries < 900 && overlaps());
    placed.push({ x, y, size });
  }
  return placed;
}

/** 群聊关键词气泡，点开看是谁说得最多 */
export const words: PageFactory = (ctx) => ({
  id: "words",
  bead: "#ff8fb1",
  bg: ["#6b4a0f", "#2b2a8c", "#7a2050"],
  html: `
    <div class="kicker rv">群聊关键词</div>
    <h2 class="rv" style="--d:.1">这一年，群里最常说的是……</h2>
    <div class="bubbles rv" style="--d:.3" id="bubbles"></div>
    <div class="story rv" style="--d:.5" id="story">点一点气泡，看看是谁说的最多</div>`,
  enter(el) {
    const box = $("#bubbles", el);
    if (box.childElementCount) return;
    // 矮屏样式会把容器改矮，按实际高度摆
    const spots = layoutBubbles(box.clientWidth, box.clientHeight || 320, data.keywords.map((kw) => 46 + kw.w * 7));
    data.keywords.forEach((kw, i) => {
      const { x, y, size } = spots[i]!;
      const b = document.createElement("button");
      b.className = "bub";
      b.textContent = kw.k;
      b.style.cssText = `left:${x}px;top:${y}px;width:${size}px;height:${size}px;font-size:${Math.min(21, size / 4.6)}px;animation-delay:${-i * 0.7}s`;
      b.addEventListener("click", () => {
        $$(".bub", box).forEach((x) => x.classList.remove("sel"));
        b.classList.add("sel");
        ctx.fx.burstAt(b, { count: 28, speed: [80, 220], life: [0.5, 1] });
        $("#story", el).innerHTML = `<b class="hl">「${esc(kw.k)}」</b> ${esc(kw.s)}`;
      });
      box.appendChild(b);
    });
  },
});
