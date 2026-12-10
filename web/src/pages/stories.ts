import { site } from "../config";
import { data } from "../data";
import type { Story } from "../types/recap";
import { $, $$, esc } from "../lib/dom";
import { flipSwap } from "../ui/flip";
import type { PageFactory } from "../deck/types";

/** 一页最多放几个故事：再多点点会挤成一排，翻起来也累 */
const PER_PAGE = 8;

/**
 * 按季节分章；同一季超过 PER_PAGE 个就再均分成几页。
 * 标题优先用 site.storyLines（按页序）；没配时用这里的通用句，页数比句子多才回落到「X月」开头
 */
const SEASONS: { name: string; months: number[]; lines: string[] }[] = [
  { name: "年初", months: [1, 2], lines: ["年初，\n局已经攒上了", "一开年，\n就停不下来"] },
  { name: "春天", months: [3, 4, 5], lines: ["春天，\n先从饭桌开始", "春末，\n越聚越近"] },
  { name: "夏天", months: [6, 7, 8], lines: ["夏天，\n一局接着一局", "盛夏，\n热得刚好凑一桌", "夏末，\n还没玩够"] },
  { name: "秋天", months: [9, 10, 11], lines: ["秋天，\n说走就走", "深秋，\n说好的局都兑现了", "入冬前，\n再多见几面"] },
  { name: "年末", months: [12], lines: ["年末，\n还是要见面", "最后几天，\n把今年见够"] },
];

interface Chapter {
  kicker: string;
  line: string;
  list: Story[];
}

function chapters(all: Story[]): Chapter[] {
  if (!all.length) return [];
  if (all.length <= PER_PAGE) return [{ kicker: "名场面", line: site.storyLines?.[0] ?? "这些事，\n聊天记录里可没有", list: all }];
  const out: Chapter[] = [];
  for (const s of SEASONS) {
    const list = all.filter((x) => s.months.includes(Number(x.date.slice(5, 7))));
    if (!list.length) continue;
    const parts = Math.ceil(list.length / PER_PAGE), size = Math.ceil(list.length / parts);
    for (let i = 0; i < parts; i++) {
      const range = `${list[i * size]!.date.slice(5, 7).replace(/^0/, "")}月`;
      out.push({
        kicker: `名场面 · ${s.name}${parts > 1 ? ` ${i + 1}/${parts}` : ""}`,
        line: site.storyLines?.[out.length] ?? s.lines[i] ?? `${range}，\n又凑了一桌`,
        list: list.slice(i * size, (i + 1) * size),
      });
    }
  }
  return out;
}

/** 名场面的一页：线下故事卡片，按钮 / 左右滑切换 */
const chapterPage = (ch: Chapter): PageFactory => (ctx) => {
  const { list } = ch;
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
    id: "stories", // 几页共用同一套动效
    bead: "#6ec8ff",
    bg: ["#1f3a8c", "#5b2a9c", "#8c3a1a"],
    html: `
    <div class="kicker rv">${esc(ch.kicker)}</div>
    <h2 class="rv" style="--d:.1">${esc(ch.line).replace(/\n/g, "<br>")}</h2>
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

/** 名场面：故事少就一页，多了按季节拆成几页 */
export const stories: PageFactory[] = chapters(data.stories).map(chapterPage);
