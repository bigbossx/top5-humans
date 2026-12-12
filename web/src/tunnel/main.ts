import "./tunnel.css";
import { data, member, members } from "../data";
import { esc } from "../lib/dom";
import { Sky, seasonOf, type Season } from "./sky";

/**
 * 原型：把一年做成一条往前走的隧道。没有分页，滑动、滚轮、拖动、方向键都是沿着时间往前 / 往后走；
 * 故事、月份、数字按发生的日子悬在路上，迎面飞来，走近了能读，走过就留在身后
 */

type Kind = "intro" | "gate" | "story" | "mile" | "peak" | "stat" | "finale";

interface Spot {
  kind: Kind;
  /** 排序用的日期 YYYY.MM.DD；月份门是 YYYY.MM.00，排在这个月最前 */
  date: string;
  html: string;
}

interface Item extends Spot {
  /** 在路上的位置（第几段） */
  t: number;
  /** 所在的月份（小数，季节和背景色按它插值） */
  month: number;
  x: number;
  y: number;
  el: HTMLElement;
  shown: boolean;
}

/** 每种东西和前一个隔多远 */
const SPACING: Record<Kind, number> = { intro: 0, gate: 1.4, story: 1, mile: 0.75, peak: 1, stat: 1, finale: 1.3 };
/** 一段的纵深（px） */
const DEPTH = 560;
/** 排序时同一天的先后 */
const ORDER: Kind[] = ["gate", "mile", "peak", "stat", "story"];
const SEASON_NAME: Record<Season, string> = { spring: "春", summer: "夏", autumn: "秋", winter: "冬" };
/** 每个月的天色：上、下、光晕 */
const SKY: [string, string, string][] = [
  ["#0b1730", "#1d3a66", "#9fc3f0"], ["#0c1a33", "#22406c", "#b9d4f2"],
  ["#0d2619", "#2a6236", "#f29bb5"], ["#0f2b1c", "#357a41", "#ffd1dc"], ["#0d2d28", "#2c7a5a", "#c9f07a"],
  ["#06263a", "#0a6a8a", "#f5c040"], ["#05283f", "#0b7ba3", "#ffd36e"], ["#082a3a", "#128a86", "#ffb347"],
  ["#291507", "#743113", "#e6a530"], ["#290f06", "#882d11", "#ff8a3d"], ["#1d120e", "#56291a", "#d8a76a"],
  ["#0a1426", "#1c3456", "#e3edff"],
];

const fmt = (n: number) => n.toLocaleString("zh-CN");
const day = (date: string) => `${Number(date.slice(5, 7))}.${date.slice(8, 10)}`;
const icon = (tag: string) => data.offline.tags.find(([t]) => t === tag)?.[2] ?? "✦";
const year = data.year;

function spots(): Spot[] {
  const out: Spot[] = [];
  data.months.forEach(([label, messages, story, , offline]) => {
    if (!messages && !offline) return;
    const m = parseInt(label, 10);
    out.push({
      kind: "gate",
      date: `${year}.${String(m).padStart(2, "0")}.00`,
      html: `<div class="gate"><div class="gnum">${m}<i>月</i></div>
        <p>${messages ? `${fmt(messages)} 条消息` : esc(story)}</p>${offline ? `<p>见了 ${offline} 次面</p>` : ""}</div>`,
    });
  });
  for (const s of data.stories) {
    out.push({
      kind: "story",
      date: s.date,
      html: `<article class="card"><div class="cdate">${esc(day(s.date))}</div><h3>${esc(s.title)}</h3>
        <div class="tags">${(s.tags ?? []).map((t) => `<span>${esc(icon(t))} ${esc(t)}</span>`).join("")}</div>
        <p>${esc(s.text)}</p></article>`,
    });
  }
  for (const m of data.milestones) {
    out.push({ kind: "mile", date: m.date, html: `<div class="mile"><b>${esc(day(m.date))}</b>${esc(m.text)}</div>` });
  }
  for (const b of data.bestDays) {
    out.push({ kind: "peak", date: b.date, html: `<div class="peak"><small>${esc(day(b.date))} · 这一年最热闹的几天</small><b>${esc(b.title)}</b><p>${esc(b.text)}</p></div>` });
  }
  const big = data.cards?.biggest;
  if (big) {
    const who = member(big.who).name;
    out.push({
      kind: "stat",
      date: big.date.replace(/-/g, "."),
      html: `<div class="peak"><small>${esc(day(big.date.replace(/-/g, ".")))} · ${esc(big.note)}</small><b>${esc(who)} 一把赢了 ¥${big.v}</b>
        ${big.prev !== null && big.prev < 0 ? `<p>前一局刚输了 ¥${-big.prev}</p>` : ""}</div>`,
    });
  }
  const rank = (k: Kind) => ORDER.indexOf(k);
  out.sort((a, b) => a.date.localeCompare(b.date) || rank(a.kind) - rank(b.kind));

  const first: Spot = {
    kind: "intro",
    date: "",
    html: `<div class="intro"><div class="yr">${year}</div><h1>${esc(data.group.name)}</h1>
      <p>${fmt(data.chat.messages)} 条消息，见了 ${data.offline.count} 次面</p><p class="cue">往上滑，走进这一年</p></div>`,
  };
  const finale: Spot[] = [
    { kind: "finale", date: "", html: `<div class="fin"><small>这一年，群里一共</small><b>${fmt(data.chat.messages)}</b><p>条消息 · ${data.chat.activeDays} 天有人说话 · 见了 ${data.offline.count} 次面</p></div>` },
    {
      kind: "finale",
      date: "",
      html: `<div class="crew">${members.map((m) => `<div style="--c:${m.color}"><b>${esc(m.name)}</b><span>${m.titles.map(esc).join(" · ")}</span></div>`).join("")}</div>`,
    },
    { kind: "finale", date: "", html: `<div class="end"><p>${esc(data.poem)}</p><button type="button" class="again">再走一遍</button></div>` },
  ];
  return [first, ...out, ...finale];
}

const tunnel = document.getElementById("tunnel")!;
const world = document.getElementById("world")!;
const where = document.getElementById("where")!;
const nav = document.getElementById("months")!;
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---- 摆到路上 ----
const items: Item[] = [];
{
  let t = 0, side = 1, month = 1;
  const GAP_AFTER_INTRO = 1.2;
  for (const s of spots()) {
    t += SPACING[s.kind] + (items.length === 1 ? GAP_AFTER_INTRO : 0);
    if (s.date) month = Number(s.date.slice(5, 7)) + Math.min(Number(s.date.slice(8, 10)), 30) / 31;
    else if (s.kind === "finale") month = 12.9;
    let x = 0, y = 0;
    if (s.kind === "story" || s.kind === "stat") {
      side = -side;
      x = side * 0.36;
      y = 0.02;
    } else if (s.kind === "mile") {
      y = -0.31;
    }
    const el = document.createElement("div");
    el.className = `it ${s.kind}-it`;
    el.innerHTML = s.html;
    el.style.visibility = "hidden";
    world.appendChild(el);
    items.push({ ...s, t, month, x, y, el, shown: false });
  }
  // 开场的月份跟第一个月走
  const firstDated = items.find((i) => i.date);
  if (firstDated) items[0]!.month = Math.floor(firstDated.month);
}
const maxT = items[items.length - 1]!.t;
const gates = items.filter((i) => i.kind === "gate");
nav.innerHTML = gates.map((g) => `<button type="button" data-t="${g.t}">${Math.floor(g.month)}</button>`).join("");

// ---- 相机 ----
let cam = 0, camT = 0, lastInput = 0, holding = false;
const clamp = (v: number) => Math.max(0, Math.min(maxT, v));
const goTo = (t: number) => {
  camT = clamp(t);
  lastInput = performance.now();
};
const nudge = (d: number) => goTo(camT + d);
/** 停手后吸到最近的一个，正对着它就能读 */
const nearest = (t: number) => items.reduce((b, i) => (Math.abs(i.t - t) < Math.abs(b.t - t) ? i : b)).t;
const neighbour = (dir: 1 | -1) => {
  const here = nearest(camT);
  const list = dir > 0 ? items.filter((i) => i.t > here + 0.01) : items.filter((i) => i.t < here - 0.01).reverse();
  return list[0]?.t ?? here;
};

// ---- 输入：上滑 / 滚轮 / 拖动都是往前走 ----
let y0 = 0, ly = 0, lt = 0, vel = 0, moved = 0, suppressClick = 0;
const press = (y: number) => {
  holding = true;
  y0 = ly = y;
  lt = performance.now();
  vel = moved = 0;
};
const slide = (y: number) => {
  if (!holding) return;
  const now = performance.now(), d = (ly - y) / 240;
  moved = Math.max(moved, Math.abs(y - y0));
  vel = vel * 0.6 + (d / Math.max(1, now - lt)) * 0.4;
  ly = y;
  lt = now;
  nudge(d);
};
const release = () => {
  if (!holding) return;
  holding = false;
  if (moved > 8) suppressClick = performance.now();
  // 甩出去的速度再滑一段
  if (performance.now() - lt < 80) nudge(vel * 260);
};
tunnel.addEventListener("touchstart", (e) => press(e.touches[0]!.clientY), { passive: true });
tunnel.addEventListener("touchmove", (e) => slide(e.touches[0]!.clientY), { passive: true });
tunnel.addEventListener("touchend", release);
tunnel.addEventListener("touchcancel", release);
tunnel.addEventListener("pointerdown", (e) => {
  if (e.pointerType === "mouse" && e.button === 0) press(e.clientY);
});
addEventListener("pointermove", (e) => {
  if (e.pointerType === "mouse" && e.buttons & 1) slide(e.clientY);
});
addEventListener("pointerup", (e) => {
  if (e.pointerType === "mouse") release();
});
tunnel.addEventListener("click", (e) => {
  if (performance.now() - suppressClick < 400) e.stopPropagation();
}, true);
tunnel.addEventListener("wheel", (e) => {
  e.preventDefault();
  const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1;
  const d = (Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * unit;
  nudge(d / 380);
}, { passive: false });
addEventListener("keydown", (e) => {
  const next = ["ArrowDown", "ArrowRight", "PageDown", " "].includes(e.key), prev = ["ArrowUp", "ArrowLeft", "PageUp"].includes(e.key);
  if (!next && !prev && e.key !== "Home" && e.key !== "End") return;
  e.preventDefault();
  goTo(e.key === "Home" ? 0 : e.key === "End" ? maxT : neighbour(next ? 1 : -1));
});
nav.addEventListener("click", (e) => {
  const b = (e.target as Element).closest<HTMLButtonElement>("button");
  if (b) goTo(Number(b.dataset.t));
});
world.addEventListener("click", (e) => {
  if ((e.target as Element).closest(".again")) goTo(0);
});

// ---- 每一帧 ----
const sky = new Sky(document.getElementById("sky") as HTMLCanvasElement);
addEventListener("resize", () => sky.resize());

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a: string, b: string, k: number, alpha = 1) => {
  const [r1, g1, b1] = hex(a), [r2, g2, b2] = hex(b);
  const c = (p: number, q: number) => Math.round(p + (q - p) * k);
  return `rgba(${c(r1!, r2!)},${c(g1!, g2!)},${c(b1!, b2!)},${alpha})`;
};
/** 相机所在的月份：在前后两个东西的月份之间插值 */
const monthAt = (t: number) => {
  const i = items.findIndex((it) => it.t > t);
  if (i <= 0) return items[i < 0 ? items.length - 1 : 0]!.month;
  const a = items[i - 1]!, b = items[i]!;
  return a.month + (b.month - a.month) * ((t - a.t) / (b.t - a.t));
};

let prev = performance.now(), lastMonth = -1;
function frame(now: number) {
  const dt = Math.min(0.05, (now - prev) / 1000);
  prev = now;
  if (!holding && now - lastInput > 260) camT = nearest(camT);
  const before = cam;
  cam = reduced ? camT : cam + (camT - cam) * (1 - Math.exp(-dt * 9));
  const speed = (cam - before) / Math.max(dt, 0.001);

  const W = world.clientWidth, H = world.clientHeight;
  for (const it of items) {
    const d = it.t - cam;
    const visible = d > -0.7 && d < 6.5;
    if (visible !== it.shown) {
      it.shown = visible;
      it.el.style.visibility = visible ? "" : "hidden";
      if (!visible) it.el.classList.remove("near");
    }
    if (!visible) continue;
    // 远处的在两边，越近越往中间靠，正对着时在正中间；走过去就从身边掠过、变淡
    const k = Math.pow(Math.min(1, Math.max(0, d)), 0.7);
    const x = it.x * W * k, y = it.y * H * (it.kind === "mile" ? 1 : k);
    const fade = d < 0 ? Math.max(0, 1 + d / 0.55) : d <= 0.5 ? 1 : Math.max(0, Math.min(1 - (d - 0.5) * 0.3, (6.5 - d) / 2));
    it.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,${(-d * DEPTH).toFixed(1)}px) translate(-50%,-50%)`;
    it.el.style.opacity = fade.toFixed(3);
    it.el.style.zIndex = String(Math.round(1000 - d * 100));
    it.el.classList.toggle("near", Math.abs(d) < 0.35);
  }

  const m = Math.max(1, Math.min(12.99, monthAt(cam)));
  const lo = Math.floor(m), k = m - lo, a = SKY[lo - 1]!, b = SKY[Math.min(11, lo)]!;
  tunnel.style.background = `radial-gradient(80% 55% at 50% 44%, ${mix(a[2], b[2], k, 0.28)}, transparent 70%), linear-gradient(180deg, ${mix(a[0], b[0], k)}, ${mix(a[1], b[1], k)})`;
  const here = items.reduce((b, i) => (Math.abs(i.t - cam) < Math.abs(b.t - cam) ? i : b));
  const month = Math.max(1, Math.floor(here.month)), season = seasonOf(month);
  if (month !== lastMonth) {
    lastMonth = month;
    where.textContent = cam < 0.5 ? `${year}` : `${month} 月 · ${SEASON_NAME[season]}`;
    nav.querySelectorAll("button").forEach((btn) => btn.classList.toggle("on", Number(btn.textContent) === month));
  }
  if (!reduced) {
    sky.step(dt, speed, season);
    sky.draw();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
