import "./play.css";
import { data, member, members } from "../data";
import { esc } from "../lib/dom";
import { Sky, seasonOf, type Season } from "../tunnel/sky";

/**
 * 原型：把一年做成几关小游戏，每关一种手势，手势跟内容对应——
 * 按住（说了多少话）、转（一年十二个月）、拖（那趟自驾）、翻（麻将牌）。
 * 不用把 55 个故事一张张滑完：故事放在年轮里，想看哪个月转到哪个月
 */

interface Beat {
  html: string;
  /** 渲染后调一次；done() 让这一关的「下一关」出现 */
  mount(el: HTMLElement, done: () => void): void;
  enter?(el: HTMLElement): void;
  leave?(el: HTMLElement): void;
}

const fmt = (n: number) => n.toLocaleString("zh-CN");
const SEASON_NAME: Record<Season, string> = { spring: "春", summer: "夏", autumn: "秋", winter: "冬" };
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

/** 一个只在这一关可见时跑的帧循环 */
function loop(step: (dt: number) => void) {
  let raf = 0, prev = 0;
  const tick = (now: number) => {
    const dt = prev ? Math.min(0.05, (now - prev) / 1000) : 0;
    prev = now;
    step(dt);
    raf = requestAnimationFrame(tick);
  };
  return {
    start: () => {
      if (!raf) raf = requestAnimationFrame(tick);
    },
    stop: () => {
      cancelAnimationFrame(raf);
      raf = 0;
      prev = 0;
    },
  };
}

function fitCanvas(c: HTMLCanvasElement): CanvasRenderingContext2D {
  const g = c.getContext("2d")!, dpr = Math.min(2, devicePixelRatio || 1);
  c.width = Math.round(c.clientWidth * dpr);
  c.height = Math.round(c.clientHeight * dpr);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  return g;
}

// ---------- 第一关：按住不放，消息气泡涨满屏，炸开成总数 ----------
function holdBeat(): Beat {
  const total = data.chat.messages;
  const top = [...members].sort((a, b) => b.messages - a.messages)[0]!;
  let v = 0, holding = false, finished = false;
  let g: CanvasRenderingContext2D | null = null, w = 0, h = 0;
  let bubbles: { x: number; y: number; vx: number; vy: number; bw: number; c: string; a: number }[] = [];
  let el: HTMLElement;
  let done = () => {};
  const spawn = (n: number) => {
    for (let i = 0; i < n; i++) {
      bubbles.push({ x: Math.random() * w, y: h + 20, vx: (Math.random() - 0.5) * 20, vy: -(60 + Math.random() * 140), bw: 26 + Math.random() * 46, c: members[Math.floor(Math.random() * members.length)]!.color, a: 0.9 });
    }
  };
  const burst = () => {
    for (const b of bubbles) {
      const dx = b.x - w / 2, dy = b.y - h / 2, d = Math.hypot(dx, dy) || 1;
      b.vx = (dx / d) * (300 + Math.random() * 400);
      b.vy = (dy / d) * (300 + Math.random() * 400);
    }
  };
  const run = loop((dt) => {
    if (!g) return;
    if (!finished) {
      v = holding ? Math.min(total, v + (total * dt) / 2.4) : Math.max(0, v - (total * dt) / 5);
      if (holding) spawn(Math.ceil(dt * (20 + (v / total) * 90)));
      el.querySelector(".count")!.textContent = fmt(Math.round(v));
      el.style.setProperty("--fill", String(v / total));
      if (v >= total) {
        finished = true;
        holding = false;
        burst();
        el.classList.add("burst");
        done();
      }
    }
    g.clearRect(0, 0, w, h);
    for (const b of bubbles) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (finished) b.a -= dt * 0.8;
      g.globalAlpha = Math.max(0, b.a);
      g.fillStyle = b.c;
      g.beginPath();
      g.roundRect(b.x - b.bw / 2, b.y - 13, b.bw, 26, 13);
      g.fill();
      g.fillStyle = "rgba(0,0,0,.35)";
      for (let k = -1; k <= 1; k++) {
        g.beginPath();
        g.arc(b.x + k * 7, b.y, 2.2, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.globalAlpha = 1;
    bubbles = bubbles.filter((b) => b.y > -40 && b.a > 0 && b.x > -80 && b.x < w + 80);
  });
  return {
    html: `<canvas class="bubbles"></canvas>
      <div class="hold-copy"><p class="ask">这一年，我们在群里<br>说了多少话？</p>
      <div class="count">0</div><p class="unit">条消息</p>
      <p class="reveal">${esc(top.name)} 一个人就说了 ${top.share}%<br>聊得最晚的一次，是 ${esc(data.chat.latest.date)} ${esc(data.chat.latest.time)}</p></div>
      <button class="holdbtn" type="button"><span>按住不放</span></button>`,
    mount(node, d) {
      el = node;
      done = d;
      const btn = el.querySelector<HTMLButtonElement>(".holdbtn")!;
      btn.addEventListener("pointerdown", (e) => {
        if (finished) return;
        holding = true;
        btn.setPointerCapture(e.pointerId);
      });
      for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) btn.addEventListener(t, () => (holding = false));
      btn.addEventListener("contextmenu", (e) => e.preventDefault());
    },
    enter(node) {
      const c = node.querySelector("canvas")!;
      g = fitCanvas(c);
      w = c.clientWidth;
      h = c.clientHeight;
      run.start();
    },
    leave: () => run.stop(),
  };
}

// ---------- 第二关：转年轮，转到哪个月，季节和那个月的故事就出来 ----------
const SKY: [string, string][] = [
  ["#0b1730", "#1d3a66"], ["#0c1a33", "#22406c"], ["#0d2619", "#2a6236"], ["#0f2b1c", "#357a41"], ["#0d2d28", "#2c7a5a"],
  ["#06263a", "#0a6a8a"], ["#05283f", "#0b7ba3"], ["#082a3a", "#128a86"], ["#291507", "#743113"], ["#290f06", "#882d11"],
  ["#1d120e", "#56291a"], ["#0a1426", "#1c3456"],
];
function wheelBeat(): Beat {
  const icon = (tag: string) => data.offline.tags.find(([t]) => t === tag)?.[2] ?? "✦";
  const byMonth = (m: number) => data.stories.filter((s) => Number(s.date.slice(5, 7)) === m);
  const dayOfYear = (d: string) => (Number(d.slice(5, 7)) - 1) * 30.4 + Number(d.slice(8, 10));
  const R = 150;
  const labels = Array.from({ length: 12 }, (_, i) => {
    const a = ((i * 30 + 15 - 90) * Math.PI) / 180;
    return `<text x="${(Math.cos(a) * (R + 26)).toFixed(1)}" y="${(Math.sin(a) * (R + 26)).toFixed(1)}" transform="rotate(${i * 30 + 15} ${(Math.cos(a) * (R + 26)).toFixed(1)} ${(Math.sin(a) * (R + 26)).toFixed(1)})">${i + 1}</text>`;
  }).join("");
  const ticks = Array.from({ length: 12 }, (_, i) => {
    const a = ((i * 30 - 90) * Math.PI) / 180;
    return `<line x1="${(Math.cos(a) * (R - 12)).toFixed(1)}" y1="${(Math.sin(a) * (R - 12)).toFixed(1)}" x2="${(Math.cos(a) * (R + 12)).toFixed(1)}" y2="${(Math.sin(a) * (R + 12)).toFixed(1)}"/>`;
  }).join("");
  const dots = data.stories.map((s) => {
    const a = ((dayOfYear(s.date) / 365) * 360 - 90) * (Math.PI / 180);
    return `<circle class="sd s-${seasonOf(Number(s.date.slice(5, 7)))}" cx="${(Math.cos(a) * R).toFixed(1)}" cy="${(Math.sin(a) * R).toFixed(1)}" r="4.5"/>`;
  }).join("");

  let rot = -(3 * 30 + 15), month = 4, el: HTMLElement, done = () => {};
  const seen = new Set<number>();
  let sky: Sky | null = null, spin = 0;
  const monthAt = (r: number) => (((Math.floor((((-r % 360) + 360) % 360) / 30)) % 12) + 1);
  const paint = (snap: boolean) => {
    const g = el.querySelector<SVGGElement>(".rot")!;
    g.style.transition = snap && !reduced ? "transform .45s cubic-bezier(.2,.8,.2,1)" : "none";
    g.style.transform = `rotate(${rot}deg)`;
    const m = monthAt(rot);
    if (m === month && el.dataset.m) return;
    month = m;
    el.dataset.m = String(m);
    seen.add(m);
    if (seen.size >= 3) done();
    const row = data.months[m - 1];
    const [top, bottom] = SKY[m - 1]!;
    el.style.background = `radial-gradient(90% 60% at 50% 40%, ${bottom}, ${top})`;
    el.querySelector(".w-m")!.textContent = String(m);
    el.querySelector(".w-title")!.textContent = `${m} 月 · ${SEASON_NAME[seasonOf(m)]}`;
    el.querySelector(".w-sub")!.textContent = row ? (row[1] ? `${fmt(row[1])} 条消息 · 见了 ${row[4]} 次面` : row[2]) : "";
    const list = byMonth(m);
    el.querySelector(".w-stories")!.innerHTML = list.length
      ? list.map((s) => `<article><small>${esc(s.date.slice(5).replace(".", "."))}</small><h3>${esc(s.title)}</h3>
          <div class="tags">${(s.tags ?? []).map((t) => `<span>${esc(icon(t))} ${esc(t)}</span>`).join("")}</div><p>${esc(s.text)}</p></article>`).join("")
      : `<article class="empty"><p>这个月没有记下的局</p></article>`;
    el.querySelector(".w-stories")!.scrollLeft = 0;
  };
  const snap = () => {
    rot = Math.round((rot - 15) / 30) * 30 + 15;
    paint(true);
  };
  const run = loop((dt) => {
    if (!sky) return;
    spin *= Math.pow(0.02, dt);
    sky.step(dt, Math.min(3, Math.abs(spin) / 60), seasonOf(month));
    sky.draw();
  });
  return {
    html: `<canvas class="sky"></canvas>
      <div class="w-head"><p class="kick">转一转，这一年</p><h2 class="w-title"></h2><p class="w-sub"></p></div>
      <div class="wheel"><svg viewBox="-200 -200 400 400" aria-hidden="true"><g class="rot">
        <circle class="ring" r="${R}"/>${ticks}${dots}<g class="labels">${labels}</g></g></svg>
        <div class="pin"></div><div class="w-center"><b class="w-m"></b><span>月</span></div></div>
      <div class="w-stories"></div>`,
    mount(node, d) {
      el = node;
      done = d;
      const wheel = el.querySelector<HTMLElement>(".wheel")!;
      let last: number | null = null;
      const angle = (e: PointerEvent) => {
        const r = wheel.getBoundingClientRect();
        return (Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180) / Math.PI;
      };
      wheel.addEventListener("pointerdown", (e) => {
        last = angle(e);
        wheel.setPointerCapture(e.pointerId);
      });
      wheel.addEventListener("pointermove", (e) => {
        if (last === null) return;
        const a = angle(e);
        let delta = a - last;
        if (delta > 180) delta -= 360;
        if (delta < -180) delta += 360;
        last = a;
        rot += delta;
        spin = delta * 60;
        paint(false);
      });
      for (const t of ["pointerup", "pointercancel"]) wheel.addEventListener(t, () => {
        if (last === null) return;
        last = null;
        snap();
      });
      let timer = 0;
      wheel.addEventListener("wheel", (e) => {
        e.preventDefault();
        rot -= e.deltaY * 0.12;
        spin = e.deltaY * 6;
        paint(false);
        clearTimeout(timer);
        timer = window.setTimeout(snap, 160);
      }, { passive: false });
      // 方向键也能转
      el.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        rot += e.key === "ArrowRight" ? -30 : 30;
        snap();
      });
      paint(true);
    },
    enter(node) {
      const c = node.querySelector<HTMLCanvasElement>("canvas")!;
      sky = new Sky(c);
      run.start();
    },
    leave: () => run.stop(),
  };
}

// ---------- 第三关：拖着车，把五一那趟路再开一遍 ----------
/** 原型里先写死这一趟的站点（真做的时候放进 profile.json） */
const TRIP = {
  date: "4.29 – 5.04",
  title: "五一自驾",
  stops: [
    { name: "深圳", x: 300, y: 462, note: "五一前夜，开着 Iris 的车连夜出城" },
    { name: "三水", x: 214, y: 352, note: "第一晚在三水落脚" },
    { name: "荔波", x: 62, y: 128, note: "小七孔。Ariana 挑的酒店，被 V 酱评为住过最好的一家，晚上在房间里开筹码计分打德州" },
    { name: "龙脊", x: 212, y: 64, note: "再拐去广西，看龙脊梯田" },
    { name: "佛山", x: 238, y: 318, note: "从佛山一路吃回去" },
    { name: "到家", x: 318, y: 430, note: "回来后 Ariana 剪了支小 vlog，V 酱说出镜要收费" },
  ],
};
function tripBeat(): Beat {
  const pts = TRIP.stops;
  const d = `M${pts.map((p) => `${p.x} ${p.y}`).join(" L")}`;
  let path: SVGPathElement, on: SVGPathElement, car: SVGGElement, len = 0, p = 0, reached = 0, el: HTMLElement, done = () => {};
  const samples: { x: number; y: number; t: number }[] = [];
  const stopT: number[] = [];
  const place = () => {
    const pt = path.getPointAtLength(len * p);
    car.setAttribute("transform", `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`);
    on.style.strokeDashoffset = String(len * (1 - p));
    while (reached < stopT.length - 1 && p >= stopT[reached + 1]! - 0.005) reached++;
    el.querySelectorAll(".stop").forEach((s, i) => s.classList.toggle("lit", i <= reached));
    const stop = pts[reached]!;
    el.querySelector(".t-note")!.innerHTML = `<b>${esc(stop.name)}</b>${esc(stop.note)}`;
    if (p >= 0.995) done();
  };
  return {
    html: `<div class="t-head"><p class="kick">${esc(TRIP.date)} · ${esc(TRIP.title)}</p><h2>拖着车，把那趟路再开一遍</h2></div>
      <svg class="map" viewBox="0 0 380 520">
        <path class="road" d="${d}"/><path class="road-on" d="${d}"/>
        ${pts.map((s) => `<g class="stop"><circle cx="${s.x}" cy="${s.y}" r="7"/><text x="${s.x + 12}" y="${s.y + 5}">${esc(s.name)}</text></g>`).join("")}
        <g class="car"><circle r="16" class="halo"/><text y="7" text-anchor="middle">🚗</text></g>
      </svg>
      <div class="t-note"></div>`,
    mount(node, dn) {
      el = node;
      done = dn;
      const svg = el.querySelector<SVGSVGElement>(".map")!;
      path = svg.querySelector<SVGPathElement>(".road")!;
      on = svg.querySelector<SVGPathElement>(".road-on")!;
      car = svg.querySelector<SVGGElement>(".car")!;
      len = path.getTotalLength();
      on.style.strokeDasharray = String(len);
      for (let i = 0; i <= 300; i++) {
        const pt = path.getPointAtLength((len * i) / 300);
        samples.push({ x: pt.x, y: pt.y, t: i / 300 });
      }
      for (const s of pts) stopT.push(samples.reduce((b, q) => (Math.hypot(q.x - s.x, q.y - s.y) < Math.hypot(b.x - s.x, b.y - s.y) ? q : b)).t);
      let dragging = false;
      const toSvg = (e: PointerEvent) => {
        const m = svg.getScreenCTM()!.inverse();
        const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(m);
        return { x: q.x, y: q.y };
      };
      svg.addEventListener("pointerdown", (e) => {
        dragging = true;
        svg.setPointerCapture(e.pointerId);
      });
      svg.addEventListener("pointermove", (e) => {
        if (!dragging) return;
        const q = toSvg(e);
        // 只在车附近一段路上找手指最近的点，免得路线交叉时一下跳到别处
        let best = p, bestD = Infinity;
        for (const s of samples) {
          if (Math.abs(s.t - p) > 0.08) continue;
          const dd = Math.hypot(s.x - q.x, s.y - q.y);
          if (dd < bestD) {
            bestD = dd;
            best = s.t;
          }
        }
        p = best;
        place();
      });
      for (const t of ["pointerup", "pointercancel"]) svg.addEventListener(t, () => (dragging = false));
      el.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        p = Math.max(0, Math.min(1, p + (e.key === "ArrowRight" ? 0.04 : -0.04)));
        place();
      });
      place();
    },
  };
}

// ---------- 第四关：翻开四张麻将牌，最后亮出那一把「胡」 ----------
function tilesBeat(): Beat | null {
  const c = data.cards;
  if (!c) return null;
  const big = c.biggest;
  return {
    html: `<div class="m-head"><p class="kick">${c.sessions} 局${esc(c.game)}</p><h2>一人一张，翻开看看</h2></div>
      <div class="tiles">${c.board.map((b) => `<button type="button" class="tile" style="--c:${member(b.key).color}" aria-label="翻开 ${esc(b.name)} 的牌">
        <span class="back"></span>
        <span class="face"><b>${esc(b.name)}</b><i>${b.net >= 0 ? "+" : "−"}¥${Math.round(Math.abs(b.net))}</i><small>${b.played} 局 · ${b.top} 次头名</small></span>
      </button>`).join("")}</div>
      <div class="hu"><div class="stamp">胡</div><small>${esc(big.date.slice(5).replace("-", "."))} · ${esc(big.note)}</small>
        <b>${esc(member(big.who).name)} 一把赢了 ¥${big.v}</b>${big.prev !== null && big.prev < 0 ? `<p>前一局刚输了 ¥${-big.prev}</p>` : ""}</div>`,
    mount(el, done) {
      const tiles = [...el.querySelectorAll<HTMLButtonElement>(".tile")];
      tiles.forEach((t) =>
        t.addEventListener("click", () => {
          t.classList.add("open");
          if (tiles.every((x) => x.classList.contains("open"))) {
            setTimeout(() => el.classList.add("won"), 500);
            done();
          }
        }),
      );
    },
  };
}

// ---------- 终点 ----------
function endBeat(): Beat {
  return {
    html: `<div class="end"><div class="crew">${members.map((m) => `<div style="--c:${m.color}"><b>${esc(m.name)}</b><span>${m.titles.map(esc).join(" · ")}</span></div>`).join("")}</div>
      <p class="poem">${esc(data.poem)}</p><button type="button" class="again">再玩一遍</button></div>`,
    mount() {},
  };
}

// ---------- 关卡切换 ----------
const stage = document.getElementById("stage")!;
const bar = document.getElementById("bar")!;
const beats = [holdBeat(), wheelBeat(), tripBeat(), tilesBeat(), endBeat()].filter((b): b is Beat => b !== null);
const last = beats.length - 1;
stage.innerHTML = beats
  .map((b, i) => `<section class="beat b${i}" tabindex="-1">${b.html}${i < last ? `<button type="button" class="next">下一关 →</button>` : ""}</section>`)
  .join("");
bar.innerHTML = beats.map(() => "<i></i>").join("");
const els = [...stage.querySelectorAll<HTMLElement>(".beat")];
let current = -1;
function go(i: number) {
  if (i === current || i < 0 || i > last) return;
  if (current >= 0) {
    els[current]!.classList.remove("on");
    beats[current]!.leave?.(els[current]!);
  }
  current = i;
  const el = els[i]!;
  el.classList.add("on");
  el.focus({ preventScroll: true });
  [...bar.children].forEach((b, k) => b.classList.toggle("done", k <= i));
  beats[i]!.enter?.(el);
}
beats.forEach((b, i) => {
  const el = els[i]!;
  b.mount(el, () => el.classList.add("cleared"));
  el.querySelector(".next")?.addEventListener("click", () => go(i + 1));
});
stage.querySelector(".again")?.addEventListener("click", () => go(0));
go(0);
