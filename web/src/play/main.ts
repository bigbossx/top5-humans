import "./play.css";
import { data, member, members } from "../data";
import { esc } from "../lib/dom";
import { fitCanvas, loop, type Beat } from "./beat";
import { seasonBeat } from "./seasons";
import { SEASONS } from "./seasons-copy";

/**
 * 原型：把一年做成几关小游戏，每关一种手势，手势跟内容对应——
 * 按住（说了多少话）、春夏秋冬四季各一种（种芽、开花、晃树枝、擦霜）、开车（那趟自驾）、翻（麻将牌）。
 * 故事不做成卡片，写成四季的故事线，一句一句长出来
 */

const fmt = (n: number) => n.toLocaleString("zh-CN");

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
    cls: "hold",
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

/** 3D 场景按需加载：翻到这一关才下载 three.js，第一关照样秒开 */
interface Lazy3D {
  start(): void;
  stop(): void;
  resize(): void;
}
function lazyScene(el: HTMLElement, load: () => Promise<Lazy3D>) {
  let scene: Lazy3D | null = null, loading = false;
  addEventListener("resize", () => scene?.resize());
  return {
    enter() {
      if (scene) return scene.start();
      if (loading) return;
      loading = true;
      void load().then((s) => {
        scene = s;
        el.classList.add("ready");
        if (el.classList.contains("on")) s.start();
      });
    },
    leave: () => scene?.stop(),
  };
}

// ---------- 春天里那趟五一自驾：3D，往上滑就往前开 ----------
/** 原型里先写死这一趟的站点（真做的时候放进 profile.json） */
const TRIP = {
  date: "4.29 – 5.04",
  title: "五一自驾",
  stops: [
    { name: "深圳", x: 300, y: 462, note: "五一前夜，开着 Iris 的车连夜出城" },
    { name: "三水", x: 214, y: 352, note: "第一晚在三水落脚" },
    { name: "荔波", x: 62, y: 128, note: "小七孔。Ariana 挑的酒店，被 V 酱评为住过最好的一家，晚上在房间里开筹码计分打德州", land: "karst" as const },
    { name: "龙脊", x: 212, y: 64, note: "再拐去广西，看龙脊梯田", land: "terrace" as const },
    { name: "佛山", x: 238, y: 318, note: "从佛山一路吃回去" },
    { name: "到家", x: 318, y: 430, note: "回来后 Ariana 剪了支小 vlog，V 酱说出镜要收费" },
  ],
};
function tripBeat(): Beat {
  let el: HTMLElement, lazy: ReturnType<typeof lazyScene>;
  const note = (i: number) => {
    const s = TRIP.stops[i]!;
    el.querySelector(".t-note")!.innerHTML = `<b>${esc(s.name)}</b>${esc(s.note)}`;
    if (i > 0) el.classList.add("driving");
  };
  return {
    cls: "trip",
    html: `<div class="t-head"><p class="kick">${esc(TRIP.date)} · ${esc(TRIP.title)}</p><h2>往上滑，把那趟路再开一遍</h2></div>
      <div class="stage3d"><canvas aria-label="五一自驾的路线，往上滑往前开"></canvas><div class="loading">正在铺路…</div><div class="drive-cue">↑ 往上滑开车</div></div>
      <div class="t-note"></div>`,
    mount(node, done) {
      el = node;
      lazy = lazyScene(el, () => import("./trip3d").then(({ createTrip }) => createTrip(el.querySelector("canvas")!, TRIP.stops, note, done)));
      note(0);
    },
    enter: () => lazy.enter(),
    leave: () => lazy.leave(),
  };
}

// ---------- 年度牌桌：翻开四张麻将牌，最后亮出那一把「胡」 ----------
function tilesBeat(): Beat | null {
  const c = data.cards;
  if (!c) return null;
  const big = c.biggest;
  return {
    cls: "table",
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
    cls: "fin",
    html: `<div class="end"><div class="crew">${members.map((m) => `<div style="--c:${m.color}"><b>${esc(m.name)}</b><span>${m.titles.map(esc).join(" · ")}</span></div>`).join("")}</div>
      <p class="poem">${esc(data.poem)}</p><button type="button" class="again">再玩一遍</button></div>`,
    mount() {},
  };
}

// ---------- 关卡切换 ----------
const stage = document.getElementById("stage")!;
const bar = document.getElementById("bar")!;
// 春 → 五一自驾 → 夏 → 秋 → 冬，前后是开场和收尾
const [spring, ...rest] = SEASONS.map(seasonBeat);
const beats = [holdBeat(), spring!, tripBeat(), ...rest, tilesBeat(), endBeat()].filter((b): b is Beat => b !== null);
const last = beats.length - 1;
stage.innerHTML = beats
  .map((b, i) => `<section class="beat ${b.cls ?? ""}" tabindex="-1">${b.html}${i < last ? `<button type="button" class="next">下一关 →</button>` : ""}</section>`)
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
