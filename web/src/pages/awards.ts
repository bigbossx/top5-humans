import { data, member } from "../data";
import { $, $$, esc } from "../lib/dom";
import type { PageFactory } from "../deck/types";

const MEDALS = ["🥇", "🥈", "🥉"];

/** 年度颁奖：每个人都有一座奖杯，点开看颁奖词和前三名 */
export const awards: PageFactory = (ctx) => {
  let opened = false;

  const select = (el: HTMLElement, i: number) => {
    const a = data.awards[i]!;
    $$(".aw", el).forEach((b, j) => b.classList.toggle("sel", j === i));
    ctx.fx.signal("award", $$(".aw", el)[i]);
    $("#awardDetail", el).innerHTML = `<b class="hl">${esc(a.title)} · ${esc(member(a.winner).name)}</b>　${esc(a.desc)}
    <div class="podium">${a.top.map(([name, value], j) => `<span>${MEDALS[j]} ${esc(name)} ${esc(value)}</span>`).join("")}<span>${esc(a.unit)}</span></div>`;
  };

  const list = data.awards
    .map((a, i) => {
      const m = member(a.winner);
      return `
      <button class="aw rv" style="--d:${0.2 + i * 0.07};--col:${m.color}" data-i="${i}">
        <span class="dot"></span><span class="n">${esc(a.title)}</span><span class="w">${esc(m.name)}<b>${esc(a.value)}</b></span>
      </button>`;
    })
    .join("");

  return {
    id: "awards",
    bead: "#9be36e",
    bg: ["#5b2a9c", "#8c5a1a", "#1f6b3a"],
    html: `
    <div class="kicker rv">年度颁奖典礼</div>
    <h2 class="rv" style="--d:.1">每个人都有一座奖杯</h2>
    <div class="awards">${list}
    </div>
    <div class="award-detail rv" style="--d:.9" id="awardDetail">点开一个奖，看看颁奖词</div>`,
    mount(el) {
      $$(".aw", el).forEach((b, i) => b.addEventListener("click", () => select(el, i)));
    },
    enter(el) {
      if (opened) return;
      opened = true;
      setTimeout(() => select(el, 0), 1400); // 进场动画放完再自动打开第一个奖
    },
  };
};
