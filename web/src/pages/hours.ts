import { site } from "../config";
import { data } from "../data";
import { $, esc } from "../lib/dom";
import { WEEKDAY, hourName } from "../lib/format";
import { bars } from "../ui/bars";
import type { PageFactory } from "../deck/types";

/** 聊天时间分布：按小时 / 按工作日 */
export const hours: PageFactory = () => {
  const work = data.weekdays.slice(0, 5);
  const busiest = work.indexOf(Math.max(...work));
  const weekend = data.weekdays[5]! + data.weekdays[6]!;
  return {
    id: "hours",
    bead: "#ffd36e",
    bg: ["#2b2a8c", "#0f6b6b", "#6b4a0f"],
    html: `
    <div class="kicker rv">${esc(site.hoursKicker)}</div>
    <h2 class="rv" style="--d:.1">${hourName(data.peakHour)}，<br>是群里最热闹的时候</h2>
    <div class="bars rv" style="--d:.25" id="hours"></div>
    <p class="t rv" style="--d:.4;margin-top:12px"><span class="hl">${data.workPct}%</span> 的消息发在工作日 9–18 点（午休不算）。</p>
    <div class="bars sm rv" style="--d:.55" id="weeks"></div>
    <p class="t rv" style="--d:.7;margin-top:10px">周${WEEKDAY[busiest]}最能聊；周末一共只说了 <span class="hl">${weekend}</span> 句${esc(site.weekendTail)}</p>`,
    enter(el) {
      bars($("#hours", el), data.hours, data.hours.findIndex(([h]) => h === data.peakHour));
      bars($("#weeks", el), work.map((c, i) => [`周${WEEKDAY[i]}`, c]), busiest);
    },
  };
};
