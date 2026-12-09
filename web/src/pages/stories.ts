import { data } from "../data";
import { $, $$, esc } from "../lib/dom";
import { flipSwap } from "../ui/flip";
import type { PageFactory } from "../deck/types";

/** 名场面：线下故事卡片，按钮 / 左右滑切换 */
export const stories: PageFactory = (ctx) => {
  const list = data.stories;
  if (!list.length) return null;
  let index = 0;
  const icon = (tag: string) => data.offline.tags.find(([t]) => t === tag)?.[2] ?? "✦";

  const draw = (el: HTMLElement) => {
    const s = list[index]!;
    $("#scard", el).innerHTML = `<div class="date">${esc(s.date)}</div><div class="title">${esc(s.title)}</div>
      <div class="tags">${(s.tags ?? []).map((t) => `<span class="tag gray">${esc(icon(t))} ${esc(t)}</span>`).join("")}</div>
      <p class="t" style="color:var(--ink);margin-top:12px">${esc(s.text)}</p>`;
    $("#sidx", el).textContent = `${index + 1} / ${list.length}`;
    $$("#sdots i", el).forEach((d, j) => d.classList.toggle("on", j === index));
  };
  const show = (el: HTMLElement, i: number) => {
    index = (i + list.length) % list.length;
    ctx.fx.signal("story", (list[index]!.tags ?? []).map(icon)); // 蹦出这条故事的标签表情
    void flipSwap($("#scard", el), () => draw(el));
  };

  return {
    id: "stories",
    bead: "#6ec8ff",
    bg: ["#1f3a8c", "#5b2a9c", "#8c3a1a"],
    html: `
    <div class="kicker rv">名场面</div>
    <h2 class="rv" style="--d:.1">这些事，<br>聊天记录里可没有</h2>
    <div class="holo scard rv" style="--d:.25" id="scard" data-swipe></div>
    <div class="sdots rv" style="--d:.35" id="sdots"></div>
    <div class="row rv" style="--d:.45;align-items:center">
      <button class="cta ghost" style="margin:0;padding:12px 22px" id="sprev">上一个</button>
      <span id="sidx" style="flex:1;text-align:center;color:var(--mute);font-size:14px"></span>
      <button class="cta" style="margin:0;padding:12px 22px" id="snext">下一个</button>
    </div>`,
    mount(el) {
      $("#sprev", el).addEventListener("click", () => show(el, index - 1));
      $("#snext", el).addEventListener("click", () => show(el, index + 1));
      $("#scard", el).addEventListener("swipe", (e) => show(el, index + (e as CustomEvent<number>).detail));
    },
    enter(el) {
      if ($("#scard", el).innerHTML) return;
      $("#sdots", el).innerHTML = list.map((_, i) => `<i data-i="${i}"></i>`).join("");
      draw(el);
    },
  };
};
