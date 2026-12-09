import { data } from "../data";
import { esc } from "../lib/dom";
import { fmt } from "../lib/format";
import type { PageFactory } from "../deck/types";

/** 全年消息总量 + 聊得最晚的一次 */
export const total: PageFactory = () => {
  const c = data.chat;
  return {
    id: "total",
    bead: "#5ee0d6",
    bg: ["#0f6b6b", "#2b2a8c", "#5a1f6b"],
    html: `
    <div class="kicker rv">${data.year} 年，群里一共</div>
    <div class="rv" style="--d:.1"><span class="big" data-count="${c.messages}">0</span><span class="unit">条消息</span></div>
    <div class="gap"></div>
    <p class="t rv" style="--d:.3">打了 <span class="hl">${fmt(c.chars)}</span> 个字，扔了 <span class="hl">${fmt(c.stickers)}</span> 个表情，<br>甩了 <span class="hl">${fmt(c.images)}</span> 张图。有 <span class="hl">${c.activeDays}</span> 天，群里有人说话。</p>
    <div class="gap2"></div>
    <div class="holo rv" style="--d:.55">
      <div class="kicker" style="margin-bottom:6px">聊得最晚的一次</div>
      <div><span class="big" style="font-size:50px">${esc(c.latest.time)}</span><span class="unit">${esc(c.latest.date)}</span></div>
      <p class="t" style="margin-top:8px;color:var(--ink)">${esc(c.latest.note)}</p>
      <p class="t" style="font-size:13px">最早的一句在 ${esc(c.earliest.date)} ${esc(c.earliest.time)}，是 ${esc(c.earliest.who)} 说的</p>
    </div>`,
  };
};
