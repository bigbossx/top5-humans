import { site } from "../config";
import { data } from "../data";
import type { Story } from "../types/recap";
import { $, $$, esc } from "../lib/dom";
import type { BgColors } from "../ui/background";
import type { PageFactory } from "../deck/types";

/** 一页最多放几个故事：再多点点会挤成一排，翻起来也累 */
const PER_PAGE = 8;

type Season = "spring" | "summer" | "autumn" | "winter";

/**
 * 按季节分章；同一季超过 PER_PAGE 个就再均分成几页。
 * 标题优先用 site.storyLines（按页序）；没配时用这里的通用句，页数比句子多才回落到「X月」开头。
 * 每季有自己的底色、角落里的大字和飘落物（fx 里按 data-season 换），让翻过一季能看出来换了季节
 */
const SEASONS: { name: string; season: Season; mark: string; icon: string; bg: BgColors; months: number[]; lines: string[] }[] = [
  { name: "年初", season: "winter", mark: "冬", icon: "❄️", bg: ["#3d5f9c", "#8fb4e0", "#c9d8ee"], months: [1, 2], lines: ["年初，\n局已经攒上了", "一开年，\n就停不下来"] },
  { name: "春天", season: "spring", mark: "春", icon: "🌱", bg: ["#2f8a4c", "#8cc63f", "#f29bb5"], months: [3, 4, 5], lines: ["春天，\n先从饭桌开始", "春末，\n越聚越近"] },
  { name: "夏天", season: "summer", mark: "夏", icon: "☀️", bg: ["#0b7fa6", "#16b39a", "#f5c040"], months: [6, 7, 8], lines: ["夏天，\n一局接着一局", "盛夏，\n热得刚好凑一桌", "夏末，\n还没玩够"] },
  { name: "秋天", season: "autumn", mark: "秋", icon: "🍁", bg: ["#c4531c", "#8a2c18", "#e0a032"], months: [9, 10, 11], lines: ["秋天，\n说走就走", "深秋，\n说好的局都兑现了", "入冬前，\n再多见几面"] },
  { name: "年末", season: "winter", mark: "冬", icon: "❄️", bg: ["#3d5f9c", "#8fb4e0", "#c9d8ee"], months: [12], lines: ["年末，\n还是要见面", "最后几天，\n把今年见够"] },
];

interface Chapter {
  kicker: string;
  line: string;
  list: Story[];
  season?: (typeof SEASONS)[number];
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
        kicker: `名场面 · ${s.icon} ${s.name}${parts > 1 ? ` ${i + 1}/${parts}` : ""}`,
        line: site.storyLines?.[out.length] ?? s.lines[i] ?? `${range}，\n又凑了一桌`,
        list: list.slice(i * size, (i + 1) * size),
        season: s,
      });
    }
  }
  return out;
}

/** 卡片在轨道上的位置：o 是离当前这张差几张。横排像镜头往旁边移，竖排是进场前的样子 */
function place(card: HTMLElement, o: number, vertical: boolean): void {
  const a = Math.abs(o), scale = 1 - Math.min(a, 2) * 0.12;
  card.style.transform = vertical
    ? `translateY(${o * 62}%) rotateX(${-o * 38}deg) scale(${scale})`
    : `translateX(${o * 84}%) rotateY(${-o * 32}deg) scale(${scale})`;
  card.style.opacity = a === 0 ? "1" : a === 1 ? (vertical ? ".35" : ".5") : "0";
  card.style.zIndex = String(10 - a);
  card.classList.toggle("on", a === 0);
  card.setAttribute("aria-hidden", String(a !== 0));
}

/**
 * 名场面的一页：这一章的故事排成一条横向轨道。
 * 上滑 / 滚轮 / 方向键先在轨道上往后切，切到最后一张再翻页；进场时卡片从竖排转成横排。
 */
const chapterPage = (ch: Chapter): PageFactory => (ctx) => {
  const { list } = ch;
  let index = 0, swipedAt = 0;
  const icon = (tag: string) => data.offline.tags.find(([t]) => t === tag)?.[2] ?? "✦";

  const layout = (el: HTMLElement, vertical = false) => {
    $$(".srail .scard", el).forEach((c, i) => place(c, i - index, vertical));
    $("#sidx", el).textContent = `${index + 1} / ${list.length}`;
    $$(".sdots i", el).forEach((d, j) => d.classList.toggle("on", j === index));
  };
  const show = (el: HTMLElement, i: number): boolean => {
    if (i < 0 || i >= list.length || i === index) return false;
    index = i;
    layout(el);
    ctx.fx.signal("story", (list[index]!.tags ?? []).map(icon)); // 蹦出这条故事的标签表情
    return true;
  };

  return {
    id: "stories", // 几页共用同一套动效，季节看 data-season
    bead: "#6ec8ff",
    bg: ch.season?.bg ?? ["#1f3a8c", "#5b2a9c", "#8c3a1a"],
    html: `
    ${ch.season ? `<div class="smark" data-season="${ch.season.season}" aria-hidden="true">${ch.season.mark}</div>` : ""}
    <div class="kicker rv">${esc(ch.kicker)}</div>
    <h2 class="rv" style="--d:.1">${esc(ch.line).replace(/\n/g, "<br>")}</h2>
    <div class="srail rv" style="--d:.2" data-swipe>
      ${list.map((s, i) => `<article class="holo scard" data-i="${i}">
        <div class="date">${esc(s.date)}</div><div class="title">${esc(s.title)}</div>
        <div class="tags">${(s.tags ?? []).map((t) => `<span class="tag gray">${esc(icon(t))} ${esc(t)}</span>`).join("")}</div>
        <p class="t" style="color:var(--ink);margin-top:12px">${esc(s.text)}</p>
      </article>`).join("")}
    </div>
    <div class="snav rv" style="--d:.35">
      <div class="sdots">${list.map(() => "<i></i>").join("")}</div>
      <span id="sidx"></span>
    </div>`,
    mount(el) {
      const rail = $(".srail", el);
      rail.addEventListener("swipe", (e) => {
        swipedAt = Date.now();
        show(el, index + (e as CustomEvent<number>).detail);
      });
      // 点露出来的那一角，直接切过去（鼠标拖完松手也会触发 click，刚横滑过就不算）
      rail.addEventListener("click", (e) => {
        const card = (e.target as Element).closest<HTMLElement>(".scard");
        if (card && !card.classList.contains("on") && Date.now() - swipedAt > 400) show(el, Number(card.dataset.i));
      });
      layout(el);
    },
    enter(el, dir) {
      // 从上一页下来从第一张看起；从下一页退回来，停在最后一张，接着往回翻
      index = dir > 0 ? 0 : list.length - 1;
      const rail = $(".srail", el);
      rail.classList.add("vert");
      layout(el, true);
      void rail.offsetWidth; // 先把竖排的位置定下来，再去掉 vert，过渡才会从竖排开始
      setTimeout(() => {
        rail.classList.remove("vert");
        layout(el);
      }, 320);
    },
    step: (el, dir) => show(el, index + dir),
    hint: () => (index < list.length - 1 ? "上滑，下一个故事" : "上滑继续"),
  };
};

/** 名场面：故事少就一页，多了按季节拆成几页 */
export const stories: PageFactory[] = chapters(data.stories).map(chapterPage);
