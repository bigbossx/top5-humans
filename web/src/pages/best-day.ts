import { data } from "../data";
import { $, esc } from "../lib/dom";
import { flipSwap } from "../ui/flip";
import { toast } from "../ui/toast";
import type { PageFactory } from "../deck/types";

/** 年度最炸的一天：可以「换一个」，选定后自动翻到下一页 */
export const bestDay: PageFactory = (ctx) => {
  let index = 0, locked = false, swapping = false;

  const render = (card: HTMLElement) => {
    const b = data.bestDays[index]!;
    card.innerHTML = `<div class="date">${esc(b.date)}</div><div class="title">${esc(b.title)}</div><p class="t" style="color:var(--ink)">${esc(b.text)}</p>`;
  };

  return {
    id: "best",
    bead: "#ff6e8a",
    bg: ["#8c3a1a", "#5b2a9c", "#0f3a6b"],
    html: `
    <div class="kicker rv">年度最炸的一天</div>
    <h2 class="rv" style="--d:.1">如果只能留下一天</h2>
    <div class="gap"></div>
    <div class="holo best rv" style="--d:.3" id="best"></div>
    <div class="row rv" style="--d:.5">
      <button class="cta ghost" style="margin:0" id="swap">换一个</button>
      <button class="cta" style="margin:0" id="pick">就选它</button>
    </div>`,
    mount(el) {
      const card = $("#best", el);
      $("#swap", el).addEventListener("click", async () => {
        if (locked) return toast("已经选好了哦");
        if (swapping) return;
        swapping = true; // 换卡动画期间不能确认，免得确认的和最后显示的不是同一天
        await flipSwap(card, () => {
          index = (index + 1) % data.bestDays.length;
          render(card);
        }, 300);
        swapping = false;
      });
      $("#pick", el).addEventListener("click", () => {
        if (swapping || locked) return;
        locked = true;
        ctx.fx.signal("pick");
        toast(`就是它了：${data.bestDays[index]!.date}`);
        setTimeout(ctx.next, 900);
      });
    },
    enter(el) {
      const card = $("#best", el);
      if (!card.innerHTML) render(card);
    },
  };
};
