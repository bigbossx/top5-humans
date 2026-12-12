import { site } from "../config";
import { data } from "../data";
import type { Story } from "../types/recap";
import { $, $$, esc } from "../lib/dom";
import { paintBackgrounds, type BgColors } from "../ui/background";
import type { PageFactory } from "../deck/types";

/** 一段故事线最多几个故事：一季太多就再均分成几段，每段一句标题 */
const PER_CHAPTER = 8;
/** 卡片之间的空隙（像素） */
const GAP = 14;
/** 松手时的速度换算成再滑多远：速度（像素/毫秒）× 这个毫秒数 */
const GLIDE_MS = 200;
/** 挪动超过一张的这么多（比例），停下时就算往那边走了一张 */
const NUDGE = 0.15;

type Season = "spring" | "summer" | "autumn" | "winter";

/**
 * 四季：底色、角落的大字、飘落物（fx 里按 data-season 换）都跟着故事的月份走。
 * 标题优先用 site.storyLines（按段的顺序）；没配时用这里的通用句，段数比句子多才回落到「X月」开头
 */
const SEASONS: { name: string; season: Season; mark: string; icon: string; color: string; bg: BgColors; months: number[]; lines: string[] }[] = [
  { name: "年初", season: "winter", mark: "冬", icon: "❄️", color: "#6f9fd8", bg: ["#3d6fb0", "#8fb8e8", "#b9d4f2"], months: [1, 2], lines: ["年初，\n局已经攒上了", "一开年，\n就停不下来"] },
  { name: "春天", season: "spring", mark: "春", icon: "🌱", color: "#5fae45", bg: ["#3f9e4f", "#94cf45", "#f29bb5"], months: [3, 4, 5], lines: ["春天，\n先从饭桌开始", "春末，\n越聚越近"] },
  { name: "夏天", season: "summer", mark: "夏", icon: "☀️", color: "#16a6c9", bg: ["#0b8fbf", "#14c2a8", "#f5c040"], months: [6, 7, 8], lines: ["夏天，\n一局接着一局", "盛夏，\n热得刚好凑一桌", "夏末，\n还没玩够"] },
  { name: "秋天", season: "autumn", mark: "秋", icon: "🍁", color: "#d9662a", bg: ["#d0601f", "#a8361c", "#e6a530"], months: [9, 10, 11], lines: ["秋天，\n说走就走", "深秋，\n说好的局都兑现了", "入冬前，\n再多见几面"] },
  { name: "年末", season: "winter", mark: "冬", icon: "❄️", color: "#6f9fd8", bg: ["#3d6fb0", "#8fb8e8", "#b9d4f2"], months: [12], lines: ["年末，\n还是要见面", "最后几天，\n把今年见够"] },
];

interface Chapter {
  line: string;
  /** 这一段从第几个故事开始 */
  from: number;
  season: (typeof SEASONS)[number];
}

const monthOf = (s: Story) => Number(s.date.slice(5, 7));

/** 按季节分段（一季超过 PER_CHAPTER 个就再均分），每段一句标题 */
function chapters(all: Story[]): Chapter[] {
  const out: Chapter[] = [];
  let from = 0;
  for (const s of SEASONS) {
    const n = all.filter((x) => s.months.includes(monthOf(x))).length;
    if (!n) continue;
    const parts = Math.ceil(n / PER_CHAPTER), size = Math.ceil(n / parts);
    for (let i = 0; i < parts; i++) {
      const range = `${monthOf(all[from + i * size]!)}月`;
      out.push({ line: site.storyLines?.[out.length] ?? s.lines[i] ?? `${range}，\n又凑了一桌`, from: from + i * size, season: s });
    }
    from += n;
  }
  return out;
}

/**
 * 卡片在故事带上的位置：o 是离正中间差几张（拖动时是小数）。
 * 横排时离中间越远越侧、越小、越淡，像镜头沿着一排卡片平移；竖排是进场前的样子
 */
function place(card: HTMLElement, o: number, vertical: boolean): void {
  const a = Math.abs(o), k = Math.min(a, 1);
  card.style.transform = vertical
    ? `translateY(${o * 62}%) rotateX(${-o * 38}deg) scale(${1 - Math.min(a, 2) * 0.12})`
    : `translateX(calc(${o} * (100% + ${GAP}px))) rotateY(${-Math.max(-1, Math.min(1, o)) * 16}deg) scale(${1 - k * 0.08})`;
  card.style.opacity = a > 2.2 ? "0" : String(1 - k * (vertical ? 0.65 : 0.4));
  card.style.visibility = a > 2.5 ? "hidden" : "";
  card.style.zIndex = String(100 - Math.round(a * 10));
  card.classList.toggle("on", a < 0.5);
  card.setAttribute("aria-hidden", String(a >= 0.5));
}

/**
 * 名场面：一整年的故事排成一条横向的时间带，只占一屏。
 * 左右滑 / 拖 / 触控板左右滑跟着手走，季节、标题跟着故事的月份变；底下的月份可以直接跳。
 * 上下滑照常翻页，不用先把故事看完
 */
const storyPage: PageFactory = (ctx) => {
  const list = [...data.stories].sort((a, b) => a.date.localeCompare(b.date));
  const chs = chapters(list);
  const chapterAt = list.map((_, i) => chs.filter((c) => c.from <= i).pop()!);
  const months = [...new Set(list.map(monthOf))];
  const last = list.length - 1;
  const first = chs[0]!;
  /** pos：故事带停在第几张（拖动时是小数）；index：离正中间最近的那张；pitch：一张卡加空隙的宽度 */
  let pos = 0, index = -1, burst = 0, pitch = 0;
  let chapter: Chapter | undefined;
  const icon = (tag: string) => data.offline.tags.find(([t]) => t === tag)?.[2] ?? "✦";
  const clamp = (v: number) => Math.max(0, Math.min(last, v));
  const kicker = (c: Chapter) => `名场面 · ${c.season.icon} ${c.season.name}`;
  const lineHtml = (c: Chapter) => esc(c.line).replace(/\n/g, "<br>");

  /** 走进新的一段：换标题；换了季节就换底色、大字和飘落物 */
  const enterChapter = (el: HTMLElement, c: Chapter, instant: boolean) => {
    if (c === chapter) return;
    const seasonChanged = c.season !== chapter?.season;
    chapter = c;
    const swap = (node: HTMLElement, apply: () => void) => {
      if (instant) return apply();
      node.classList.add("swap");
      setTimeout(() => {
        apply();
        node.classList.remove("swap");
      }, 200);
    };
    swap($(".sline", el), () => {
      $(".sline", el).innerHTML = lineHtml(c);
      $(".skt", el).textContent = kicker(c);
    });
    if (!seasonChanged) return;
    el.style.setProperty("--season", c.season.color);
    const mark = $(".smark", el), bg = $(".bg", el);
    swap(mark, () => {
      mark.textContent = c.season.mark;
      mark.dataset.season = c.season.season;
    });
    bg.dataset.c = c.season.bg.join(",");
    swap(bg, () => paintBackgrounds(el, (hex, keep) => ctx.theme.tint(hex, keep)));
    ctx.fx.signal("season", monthOf(list[c.from]!));
  };

  const layout = (el: HTMLElement, vertical = false, instant = false) => {
    $$(".srail .scard", el).forEach((c, i) => place(c, i - pos, vertical));
    const i = Math.round(pos);
    if (i === index) return;
    index = i;
    $(".sidx", el).textContent = ` · ${index + 1}/${list.length}`;
    const m = monthOf(list[index]!);
    $$(".stl button", el).forEach((b) => {
      const on = Number(b.dataset.m) === m;
      b.classList.toggle("on", on);
      b.setAttribute("aria-current", String(on));
    });
    enterChapter(el, chapterAt[index]!, instant);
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
    id: "stories",
    bead: "#6ec8ff",
    bg: first.season.bg,
    keepHue: true,
    html: `
    <div class="smark" data-season="${first.season.season}" aria-hidden="true">${first.season.mark}</div>
    <div class="kicker rv"><span class="skt">${esc(kicker(first))}</span><span class="sidx"></span></div>
    <h2 class="rv sline" style="--d:.1">${lineHtml(first)}</h2>
    <div class="srail rv" style="--d:.2">
      ${list.map((s, i) => `<article class="holo scard" data-i="${i}">
        <div class="date">${esc(s.date)}</div><div class="title">${esc(s.title)}</div>
        <div class="tags">${(s.tags ?? []).map((t) => `<span class="tag gray">${esc(icon(t))} ${esc(t)}</span>`).join("")}</div>
        <p class="t" style="color:var(--ink);margin-top:12px">${esc(s.text)}</p>
      </article>`).join("")}
    </div>
    <div class="stl rv" style="--d:.35">${months.map((m) => `<button type="button" data-m="${m}" aria-label="跳到 ${m} 月的故事">${m}月</button>`).join("")}</div>`,
    mount(el) {
      el.style.setProperty("--season", first.season.color);
      // 点露出来的那一角，直接滑过去（拖动后的 click 已经在 input 里拦掉了）
      $(".srail", el).addEventListener("click", (e) => {
        const card = (e.target as Element).closest<HTMLElement>(".scard");
        if (card && !card.classList.contains("on")) settle(el, Number(card.dataset.i));
      });
      // 点月份跳到这个月的第一个故事
      $$(".stl button", el).forEach((b) =>
        b.addEventListener("click", () => settle(el, list.findIndex((s) => monthOf(s) === Number(b.dataset.m)))),
      );
      // 卡片的初始位置在 enter 里摆：mount 时翻页器还没建好
    },
    enter(el) {
      // 回到这一屏时停在上次看到的地方（上次拖到一半就翻走了，对齐到最近的一张）；进场时卡片从竖排转成横排
      pos = burst = clamp(Math.round(pos));
      const rail = $(".srail", el);
      rail.classList.remove("drag");
      rail.classList.add("vert");
      layout(el, true, true);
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
    // 左右方向键：挪一张
    step(el, delta) {
      const target = clamp(Math.round(pos) + delta);
      if (target === pos) return false;
      settle(el, target);
      return true;
    },
    hint: () => "左右滑看故事，上滑继续",
  };
};

/** 名场面：没有故事就跳过这一屏 */
export const stories: PageFactory[] = data.stories.length ? [storyPage] : [];
