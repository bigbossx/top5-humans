import { data } from "../data";
import { $ } from "../lib/dom";
import { bars, selectBar } from "../ui/bars";
import type { PageFactory } from "../deck/types";

const MAX_OFFLINE = 4;

/** 12 个月：每月消息量 + 流行语 + 线下局 */
export const months: PageFactory = (ctx) => {
  const busiest = data.months.reduce((best, m, i) => (m[1] > data.months[best]![1] ? i : best), 0);

  const select = (el: HTMLElement, i: number, auto = false) => {
    const [label, count, story, offline = [], offlineCount] = data.months[i]!;
    selectBar($("#months", el), i);
    ctx.fx.signal("season", parseInt(label, 10)); // 换季节
    $("#moLabel", el).textContent = `${label}${auto ? " · 最热闹的月份" : ""}`;
    $("#moText", el).textContent = count ? story : `群里 0 条。${story}`;
    // 局多的月份只列前几个，不然小屏会把卡片撑出屏幕
    const shown = offline.slice(0, MAX_OFFLINE).join(" · ") + (offline.length > MAX_OFFLINE ? " 等" : "");
    $("#moOff", el).textContent = offline.length ? `群外 ${offlineCount || offline.length} 次：${shown}` : "";
  };

  return {
    id: "months",
    bead: "#ff9e6e",
    bg: ["#7a2050", "#2c3fb3", "#123a6b"],
    html: `
    <div class="kicker rv">我们的 ${data.months.length} 个月</div>
    <h2 class="rv" style="--d:.1">群里的流行语，<br>群外的局</h2>
    <div class="bars rv" style="--d:.25" id="months"></div>
    <div class="holo rv" style="--d:.4;margin-top:18px;padding:16px 18px">
      <div class="kicker" style="margin-bottom:4px" id="moLabel"></div>
      <div style="font-size:16px;font-weight:600;line-height:1.6" id="moText"></div>
      <div style="font-size:14px;line-height:1.7;margin-top:8px;color:var(--gold)" id="moOff"></div>
    </div>`,
    enter(el) {
      const box = $("#months", el);
      const first = !box.childElementCount;
      bars(box, data.months.map(([label, count]) => [label, count]), busiest, (i) => select(el, i));
      if (first) select(el, busiest, true);
    },
  };
};
