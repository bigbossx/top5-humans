import { data, member } from "../data";
import { esc } from "../lib/dom";
import type { PageFactory } from "../deck/types";

/** 群外的我们：线下局次数、按标签统计、特别奖 */
export const offline: PageFactory = () => {
  const o = data.offline;
  if (!o.count) return null;
  const tags = o.tags.map(([tag, n, icon]) => `<div><i>${esc(icon)}</i><b>${n}</b><span>${esc(tag)}</span></div>`).join("");
  const special = data.specialAwards
    .map((a) => {
      const m = member(a.winner);
      return `<div style="--col:${m.color}"><span class="dot"></span><b>${esc(a.title)}</b><span>${esc(m.name)}</span></div>`;
    })
    .join("");
  return {
    id: "offline",
    bead: "#ffb86e",
    bg: ["#8c5a1a", "#7a2050", "#1f3a8c"],
    html: `
    <div class="kicker rv">群外的我们</div>
    <h2 class="rv" style="--d:.1">群里聊不够，<br>就线下接着聊</h2>
    <div class="rv" style="--d:.25;margin-top:14px"><span class="big" data-count="${o.count}">0</span><span class="unit">次线下局</span></div>
    <div class="tagGrid rv" style="--d:.4">${tags}</div>
    ${o.note ? `<p class="t rv" style="--d:.55;margin-top:14px;font-size:14px">${esc(o.note)}</p>` : ""}
    <div class="special rv" style="--d:.7">${special}</div>`,
  };
};
