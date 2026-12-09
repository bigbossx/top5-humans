import { data } from "../data";
import { esc } from "../lib/dom";
import type { PageFactory } from "../deck/types";

/** 故事的开始：一起混了多少天 + 里程碑 */
export const start: PageFactory = () => {
  const since = data.since.replace(/-/g, ".");
  const headline = data.sinceTitle ? `${esc(data.sinceTitle)}，<br>这一年开始了` : `${esc(data.group.createdBy)} 拉起了这个群`;
  const milestones = data.milestones
    .filter((m) => m.date !== since)
    .map((m) => `<div><span>${esc(m.date)}</span>${esc(m.text)}</div>`)
    .join("");
  return {
    id: "start",
    bead: "#b3a9ff",
    bg: ["#2c3fb3", "#5b2a9c", "#0f5a6b"],
    html: `
    <div class="kicker rv">故事的开始</div>
    <h2 class="rv" style="--d:.1">${since}<br>${headline}</h2>
    <div class="gap"></div>
    <p class="t rv" style="--d:.3">到今年年底，我们已经一起混了</p>
    <div class="rv" style="--d:.4"><span class="big" data-count="${data.daysTogether}">0</span><span class="unit">天</span></div>
    <div class="tl rv" style="--d:.6">${milestones}</div>`,
  };
};
