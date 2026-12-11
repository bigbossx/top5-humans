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
const SEASONS: { name: string; season: Season; mark: string; icon: string; color: string; bg: BgColors; months: number[]; lines: string[] }[] = [
  { name: "年初", season: "winter", mark: "冬", icon: "❄️", color: "#6f9fd8", bg: ["#3d6fb0", "#8fb8e8", "#b9d4f2"], months: [1, 2], lines: ["年初，\n局已经攒上了", "一开年，\n就停不下来"] },
  { name: "春天", season: "spring", mark: "春", icon: "🌱", color: "#5fae45", bg: ["#3f9e4f", "#94cf45", "#f29bb5"], months: [3, 4, 5], lines: ["春天，\n先从饭桌开始", "春末，\n越聚越近"] },
  { name: "夏天", season: "summer", mark: "夏", icon: "☀️", color: "#16a6c9", bg: ["#0b8fbf", "#14c2a8", "#f5c040"], months: [6, 7, 8], lines: ["夏天，\n一局接着一局", "盛夏，\n热得刚好凑一桌", "夏末，\n还没玩够"] },
  { name: "秋天", season: "autumn", mark: "秋", icon: "🍁", color: "#d9662a", bg: ["#d0601f", "#a8361c", "#e6a530"], months: [9, 10, 11], lines: ["秋天，\n说走就走", "深秋，\n说好的局都兑现了", "入冬前，\n再多见几面"] },
  { name: "年末", season: "winter", mark: "冬", icon: "❄️", color: "#6f9fd8", bg: ["#3d6fb0", "#8fb8e8", "#b9d4f2"], months: [12], lines: ["年末，\n还是要见面", "最后几天，\n把今年见够"] },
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

/** 卡片之间的空隙（像素） */
const GAP = 14;
/** 松手时的速度换算成再滑多远：速度（像素/毫秒）× 这个毫秒数 */
const GLIDE_MS = 200;
/** 挪动超过一张的这么多（比例），停下时就算往那边走了一张 */
const NUDGE = 0.15;

/**
 * 卡片在故事带上的位置：o 是离正中间差几张（可以是小数，拖动时连续变化）。
 * 横排时离中间越远越侧、越小、越淡，像镜头沿着一排卡片平移；竖排是进场前的样子
 */
function place(card: HTMLElement, o: number, vertical: boolean): void {
  const a = Math.abs(o), k = Math.min(a, 1);
  card.style.transform = vertical
    ? `translateY(${o * 62}%) rotateX(${-o * 38}deg) scale(${1 - Math.min(a, 2) * 0.12})`
    : `translateX(calc(${o} * (100% + ${GAP}px))) rotateY(${-Math.max(-1, Math.min(1, o)) * 16}deg) scale(${1 - k * 0.08})`;
  card.style.opacity = a > 2.2 ? "0" : String(1 - k * (vertical ? 0.65 : 0.4));
  card.style.zIndex = String(100 - Math.round(a * 10));
  card.classList.toggle("on", a < 0.5);
  card.setAttribute("aria-hidden", String(a >= 0.5));
}

/**
 * 名场面的一页：这一章的故事排成一条横向的故事带。
 * 上滑、左滑、滚轮都直接带着故事带走，松手顺势滑一段停在最近的一张；挪到最后一张再上滑才翻页。
 * 进场时卡片从竖排转成横排
 */
const chapterPage = (ch: Chapter): PageFactory => (ctx) => {
  const { list } = ch;
  const last = list.length - 1;
  /** pos：故事带停在第几张（拖动时是小数）；index：离正中间最近的那张；pitch：一张卡加空隙的宽度 */
  let pos = 0, index = -1, burst = 0, pitch = 0;
  const icon = (tag: string) => data.offline.tags.find(([t]) => t === tag)?.[2] ?? "✦";
  const clamp = (v: number) => Math.max(0, Math.min(last, v));

  const layout = (el: HTMLElement, vertical = false) => {
    $$(".srail .scard", el).forEach((c, i) => place(c, i - pos, vertical));
    const i = Math.round(pos);
    if (i === index) return;
    index = i;
    $("#sidx", el).textContent = `${index + 1} / ${list.length}`;
    $$(".sdots button", el).forEach((d, j) => {
      d.classList.toggle("on", j === index);
      d.setAttribute("aria-current", String(j === index));
    });
    ctx.refreshHint();
  };
  /** 停稳在第 i 张；换了故事就蹦出它的标签表情 */
  const settle = (el: HTMLElement, i: number) => {
    $(".srail", el).classList.remove("drag");
    pos = clamp(i);
    layout(el);
    if (index !== burst) ctx.fx.signal("story", (list[index]!.tags ?? []).map(icon));
    burst = index;
  };

  return {
    id: "stories", // 几页共用同一套动效，季节看 data-season
    bead: "#6ec8ff",
    bg: ch.season?.bg ?? ["#1f3a8c", "#5b2a9c", "#8c3a1a"],
    keepHue: !!ch.season,
    html: `
    ${ch.season ? `<div class="smark" data-season="${ch.season.season}" style="--season:${ch.season.color}" aria-hidden="true">${ch.season.mark}</div>` : ""}
    <div class="kicker rv">${esc(ch.kicker)}</div>
    <h2 class="rv" style="--d:.1">${esc(ch.line).replace(/\n/g, "<br>")}</h2>
    <div class="srail rv" style="--d:.2">
      ${list.map((s, i) => `<article class="holo scard" data-i="${i}">
        <div class="date">${esc(s.date)}</div><div class="title">${esc(s.title)}</div>
        <div class="tags">${(s.tags ?? []).map((t) => `<span class="tag gray">${esc(icon(t))} ${esc(t)}</span>`).join("")}</div>
        <p class="t" style="color:var(--ink);margin-top:12px">${esc(s.text)}</p>
      </article>`).join("")}
    </div>
    <div class="snav rv" style="--d:.35">
      <div class="sdots">${list.map((s, i) => `<button type="button" aria-label="第 ${i + 1} 个故事：${esc(s.title)}"></button>`).join("")}</div>
      <span id="sidx"></span>
    </div>`,
    mount(el) {
      // 点露出来的那一角，直接滑过去（拖动后的 click 已经在 input 里拦掉了）
      $(".srail", el).addEventListener("click", (e) => {
        const card = (e.target as Element).closest<HTMLElement>(".scard");
        if (card && !card.classList.contains("on")) settle(el, Number(card.dataset.i));
      });
      // 点下面的小圆点直接跳到那一张
      $$(".sdots button", el).forEach((d, i) => d.addEventListener("click", () => settle(el, i)));
      // 卡片的初始位置在 enter 里摆：mount 时翻页器还没建好，不能刷新底部提示
    },
    enter(el, dir) {
      // 从上一页下来从第一张看起；从下一页退回来，停在最后一张，接着往回翻
      pos = burst = dir > 0 ? 0 : last;
      const rail = $(".srail", el);
      rail.classList.remove("drag");
      rail.classList.add("vert");
      layout(el, true);
      void rail.offsetWidth; // 先把竖排的位置定下来，再去掉 vert，过渡才会从竖排开始
      setTimeout(() => {
        rail.classList.remove("vert");
        layout(el);
      }, 320);
    },
    pan(el, d) {
      const rail = $(".srail", el);
      // 每次开始拖时量一下卡片宽度（换风格、转屏后会变）
      if (!rail.classList.contains("drag")) pitch = ($(".scard", el).offsetWidth || 300) + GAP;
      const next = clamp(pos + d / pitch);
      if (next === pos) return false;
      rail.classList.add("drag"); // 拖动时去掉过渡，卡片紧跟着手
      pos = next;
      layout(el);
      return true;
    },
    panEnd(el, v, discrete) {
      let target = Math.round(pos + (v * GLIDE_MS) / (pitch || 300));
      // 往一个方向挪了一小段就至少前进一张，不然每次停顿都会被吸回原地；
      // 滚轮一格挪不了多少（Firefox 一格才 48px），只要动了就算
      const moved = pos - burst;
      if (target === burst && moved && (discrete || Math.abs(moved) > NUDGE)) target = burst + Math.sign(moved);
      settle(el, target);
    },
    // 方向键、点底部提示：往一个方向挪一张，已经在头上才交回去翻页
    step(el, delta) {
      const target = clamp(Math.round(pos) + delta);
      if (target === Math.round(pos) && target === pos) return false;
      settle(el, target);
      return true;
    },
    hint: () => (index < last ? "上滑，接着往后看" : "上滑继续"),
  };
};

/** 名场面：故事少就一页，多了按季节拆成几页 */
export const stories: PageFactory[] = chapters(data.stories).map(chapterPage);
