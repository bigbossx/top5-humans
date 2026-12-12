import { TAU, leaf, pick, rand } from "../fx/kit";
import { esc } from "../lib/dom";
import { fitCanvas, loop, reducedMotion, type Beat } from "./beat";
import type { SeasonCopy } from "./seasons-copy";

/**
 * 四季四屏。第一次进来时用这个季节的东西转场：春天小草长满整屏又退回地面、夏天满屏的花一齐开、
 * 秋天一阵风卷着落叶扫过、冬天一阵大雪刷白再结霜。
 * 故事是一句一句长出来的：春天点地面种芽、夏天点一下开花、秋天晃树枝落叶、冬天擦掉窗上的霜
 */

const INTRO = 1.9; // 转场秒数
const ease = (x: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);

interface Painter {
  /** p：转场进度 0–1（没有转场时是 1） */
  draw(g: CanvasRenderingContext2D, dt: number, t: number, p: number): void;
  /** 一次点击 / 滑动 */
  act(x: number, y: number, t: number): void;
}

// ---------- 春：小草和新芽 ----------
function spring(w: number, h: number): Painter {
  const ground = h * 0.86;
  const blades = Array.from({ length: Math.round(w / 3.4) }, (_, i) => ({
    x: (i / Math.round(w / 3.4)) * w + rand(-3, 3), h: rand(16, 46), ph: rand(0, TAU), c: `hsl(${rand(88, 118)} ${rand(45, 65)}% ${rand(30, 46)}%)`,
  }));
  const sprouts: { x: number; born: number; tall: number; lean: number }[] = [];
  return {
    draw(g, _dt, t, p) {
      // 转场：草先疯长盖住整屏，再缩回地面
      const k = p >= 1 ? 1 : p < 0.5 ? 1 + 22 * ease(p / 0.5) : 1 + 22 * (1 - ease((p - 0.5) / 0.5));
      const soil = g.createLinearGradient(0, ground - 10, 0, h);
      soil.addColorStop(0, "#7fbf5a");
      soil.addColorStop(1, "#4f8a3a");
      g.fillStyle = soil;
      g.fillRect(0, ground, w, h - ground);
      g.lineCap = "round";
      for (const b of blades) {
        const sway = Math.sin(t * 1.6 + b.ph) * 5;
        const top = ground - b.h * k;
        g.strokeStyle = b.c;
        g.lineWidth = k > 2 ? 5 : 2.4;
        g.beginPath();
        g.moveTo(b.x, ground + 2);
        g.quadraticCurveTo(b.x + sway * 0.3, (ground + top) / 2, b.x + sway * Math.min(k, 3), top);
        g.stroke();
      }
      for (const s of sprouts) {
        const gr = ease((t - s.born) / 1.1), stem = s.tall * gr, sway = Math.sin(t * 1.3 + s.x) * 2;
        const tx = s.x + s.lean * gr + sway, ty = ground - stem;
        g.strokeStyle = "#3f8a2e";
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(s.x, ground + 2);
        g.quadraticCurveTo(s.x, ground - stem * 0.5, tx, ty);
        g.stroke();
        const lf = ease((t - s.born - 0.4) / 0.8) * 14;
        if (lf > 0) {
          g.fillStyle = "#8fd35f";
          for (const side of [-1, 1]) {
            g.save();
            g.translate(tx, ty + 4);
            g.rotate(side * 0.9);
            g.beginPath();
            g.ellipse(side * lf * 0.55, -lf * 0.2, lf * 0.6, lf * 0.28, 0, 0, TAU);
            g.fill();
            g.restore();
          }
          g.fillStyle = "#c9f29b";
          g.beginPath();
          g.arc(tx, ty - 2, lf * 0.22, 0, TAU);
          g.fill();
        }
      }
    },
    act(x, _y, t) {
      sprouts.push({ x: Math.max(16, Math.min(w - 16, x)), born: t, tall: rand(46, 84), lean: rand(-10, 10) });
    },
  };
}

// ---------- 夏：遍地开花 ----------
const PETALS = ["#ff8fb1", "#ffd36e", "#ffffff", "#ff7a5c", "#c58cff", "#ffb3c7"];
function bloom(g: CanvasRenderingContext2D, x: number, y: number, r: number, c: string, spin: number, alpha = 1) {
  if (r <= 0.5) return;
  g.globalAlpha = alpha;
  g.fillStyle = c;
  for (let i = 0; i < 6; i++) {
    const a = spin + (i / 6) * TAU;
    g.beginPath();
    g.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.55, r * 0.3, a, 0, TAU);
    g.fill();
  }
  g.fillStyle = "#f5b300";
  g.beginPath();
  g.arc(x, y, r * 0.28, 0, TAU);
  g.fill();
  g.globalAlpha = 1;
}
function summer(w: number, h: number): Painter {
  const ground = h * 0.84;
  const meadow = Array.from({ length: 70 }, () => ({ x: rand(0, w), y: rand(ground + 6, h - 4), r: rand(4, 9), c: pick(PETALS), ph: rand(0, TAU) }));
  const burst = Array.from({ length: 70 }, () => ({ x: rand(0, w), y: rand(0, h), r: rand(14, 34), c: pick(PETALS), delay: rand(0, 0.55), spin: rand(0, TAU) }));
  const flowers: { x: number; y: number; r: number; c: string; born: number; spin: number }[] = [];
  return {
    draw(g, _dt, t, p) {
      const grass = g.createLinearGradient(0, ground, 0, h);
      grass.addColorStop(0, "#8ccf5c");
      grass.addColorStop(1, "#5aa643");
      g.fillStyle = grass;
      g.fillRect(0, ground, w, h - ground);
      for (const m of meadow) {
        g.strokeStyle = "#4f9a3a";
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(m.x, m.y + m.r);
        g.lineTo(m.x, m.y + m.r + 8);
        g.stroke();
        bloom(g, m.x + Math.sin(t * 1.4 + m.ph) * 1.5, m.y, m.r, m.c, m.ph);
      }
      for (const f of flowers) {
        const k = ease((t - f.born) / 0.7);
        g.strokeStyle = "#4f9a3a";
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(f.x, f.y);
        g.lineTo(f.x, Math.min(h, f.y + 60 * k));
        g.stroke();
        bloom(g, f.x, f.y, f.r * k, f.c, f.spin + (1 - k) * 2);
      }
      // 转场：满屏的花一齐开，再落进花田里
      if (p < 1) {
        for (const b of burst) {
          const open = ease((p * INTRO - b.delay) / 0.5);
          const fall = Math.max(0, (p - 0.6) / 0.4);
          bloom(g, b.x, b.y + fall * fall * (h - b.y), b.r * open * (1 - fall * 0.6), b.c, b.spin + open, 1 - fall);
        }
      }
    },
    act(x, _y, t) {
      // 花开在花田里，不压到上面的字
      flowers.push({ x, y: rand(ground - 64, ground - 18), r: rand(16, 26), c: pick(PETALS), born: t, spin: rand(0, TAU) });
    },
  };
}

// ---------- 秋：树枝和落叶 ----------
const LEAVES = ["#e8742c", "#c9482b", "#e0a030", "#b8592a", "#f0b33a"];
function autumn(w: number, h: number): Painter {
  const ground = h * 0.88;
  const branch = (s: number) => ({ x: w * 1.02 - s * w * 0.72, y: h * 0.07 + Math.sin(s * 2.2) * h * 0.05 + s * h * 0.06 });
  let hang = Array.from({ length: 34 }, () => {
    const s = rand(0.05, 0.98), b = branch(s);
    return { x: b.x + rand(-14, 14), y: b.y + rand(-6, 18), c: pick(LEAVES), rot: rand(0, TAU), s: rand(7, 11) };
  });
  const falling: { x: number; y: number; vx: number; vy: number; rot: number; vr: number; flip: number; s: number; c: string; rest: boolean; restY: number }[] = [];
  let shake = 0;
  const drop = (x: number, y: number, c: string, s: number, gust = 0) =>
    falling.push({ x, y, vx: gust || rand(-20, 20), vy: rand(30, 70), rot: rand(0, TAU), vr: rand(-2, 2), flip: rand(0, TAU), s, c, rest: false, restY: ground + rand(-4, h - ground - 6) });
  let gusted = false;
  return {
    draw(g, dt, t, p) {
      // 转场：一阵风从左边卷着落叶扫过整屏
      if (p < 1 && !gusted) {
        gusted = true;
        for (let i = 0; i < 160; i++) drop(rand(-w * 1.2, -10), rand(-20, h), pick(LEAVES), rand(8, 14), rand(520, 900));
      }
      g.fillStyle = "#5a3418";
      g.fillRect(0, ground, w, h - ground);
      shake *= Math.pow(0.02, dt);
      const off = Math.sin(t * 26) * shake * 6;
      g.strokeStyle = "#3a2213";
      g.lineCap = "round";
      g.lineWidth = 9;
      g.beginPath();
      for (let i = 0; i <= 20; i++) {
        const b = branch(i / 20);
        g[i ? "lineTo" : "moveTo"](b.x + off * (i / 20), b.y);
      }
      g.stroke();
      for (const l of hang) leaf(g, l.x + off, l.y, l.s, l.rot + Math.sin(t * 2 + l.x) * 0.15, 1, l.c, 1);
      for (const f of falling) {
        if (!f.rest) {
          f.flip += dt * 3;
          f.rot += f.vr * dt;
          f.x += (f.vx + Math.sin(f.flip) * 30) * dt;
          f.y += f.vy * dt;
          f.vx += (0 - f.vx) * Math.min(1, dt * 0.6);
          if (f.y >= f.restY && f.x > 0 && f.x < w) f.rest = true;
        }
        if (f.x > -40 && f.x < w + 40 && f.y < h + 20) leaf(g, f.x, f.y, f.s, f.rot, f.rest ? 0.5 : Math.cos(f.flip), f.c, 1);
      }
    },
    act(_x, _y) {
      shake = 1;
      const n = Math.min(hang.length, Math.round(rand(6, 10)));
      for (const l of hang.splice(0, n)) drop(l.x, l.y, l.c, l.s);
      if (!hang.length) for (let i = 0; i < 8; i++) drop(rand(w * 0.3, w), -10, pick(LEAVES), rand(7, 11));
      hang = hang.sort(() => Math.random() - 0.5);
    },
  };
}

// ---------- 冬：雪 ----------
function winter(w: number, h: number): Painter {
  const flakes = Array.from({ length: 150 }, () => ({ x: rand(0, w), y: rand(0, h), r: rand(1, 3.2), v: rand(18, 50), ph: rand(0, TAU) }));
  const storm = Array.from({ length: 320 }, () => ({ x: rand(-w, w), y: rand(-h, h), r: rand(2, 5) }));
  let drift = 0;
  return {
    draw(g, dt, t, p) {
      drift = Math.min(h * 0.06, drift + dt * 1.2);
      g.fillStyle = "#ffffff";
      for (const f of flakes) {
        f.y += f.v * dt;
        f.x += Math.sin(t + f.ph) * 10 * dt;
        if (f.y > h) {
          f.y = -4;
          f.x = rand(0, w);
        }
        g.globalAlpha = 0.85;
        g.beginPath();
        g.arc(f.x, f.y, f.r, 0, TAU);
        g.fill();
      }
      // 地上慢慢积起一层雪
      g.globalAlpha = 0.95;
      g.beginPath();
      g.moveTo(0, h);
      for (let x = 0; x <= w; x += 12) g.lineTo(x, h - 8 - drift - Math.sin(x * 0.03) * 5);
      g.lineTo(w, h);
      g.fill();
      // 转场：一阵大雪刷白屏幕
      if (p < 1) {
        const white = p < 0.45 ? ease(p / 0.45) : 1 - ease((p - 0.45) / 0.55);
        for (const s of storm) {
          const x = s.x + p * w * 1.6, y = s.y + p * h * 1.4;
          g.globalAlpha = 0.9;
          g.beginPath();
          g.arc(x, y, s.r, 0, TAU);
          g.fill();
        }
        g.globalAlpha = white * 0.92;
        g.fillRect(0, 0, w, h);
      }
      g.globalAlpha = 1;
    },
    act() {},
  };
}

const PAINTERS = { spring, summer, autumn, winter };

export function seasonBeat(copy: SeasonCopy): Beat {
  let el: HTMLElement, done = () => {};
  let g: CanvasRenderingContext2D | null = null, painter: Painter | null = null;
  let introAt = -1, now = 0, shown = 0, finished = false;
  const frosted = copy.key === "winter";
  const reveal = () => {
    if (finished) return;
    const lines = [...el.querySelectorAll<HTMLElement>(".lines p")];
    if (shown < copy.lines.length) {
      lines[shown]!.classList.add("on");
      lines.forEach((l, i) => l.classList.toggle("last", i === shown));
      shown++;
    }
    if (shown >= copy.lines.length) {
      finished = true;
      setTimeout(() => el.querySelector(".close")!.classList.add("on"), 500);
      done();
    }
  };
  const run = loop((dt, t) => {
    now = t;
    if (!g || !painter) return;
    const c = g.canvas;
    g.clearRect(0, 0, c.width, c.height);
    const p = introAt < 0 ? 1 : Math.min(1, (t - introAt) / INTRO);
    if (p >= 0.7) el.classList.remove("intro");
    if (p >= 1) introAt = -1;
    painter.draw(g, dt, t, p);
  });

  // 冬天：窗上结一层霜，手指擦开才能读到下面的字
  const frost = () => {
    const fc = el.querySelector<HTMLCanvasElement>(".frost")!;
    const fg = fitCanvas(fc);
    const W = fc.clientWidth, H = fc.clientHeight;
    fg.fillStyle = "rgba(226,236,248,.94)";
    fg.fillRect(0, 0, W, H);
    for (let i = 0; i < 900; i++) {
      fg.fillStyle = `rgba(255,255,255,${rand(0.1, 0.5).toFixed(2)})`;
      fg.fillRect(rand(0, W), rand(0, H), rand(1, 3), rand(1, 3));
    }
    fg.globalCompositeOperation = "destination-out";
    let last: { x: number; y: number } | null = null, checkAt = 0;
    const wipe = (e: PointerEvent) => {
      const r = fc.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      fg.lineCap = "round";
      fg.lineWidth = 46;
      fg.beginPath();
      fg.moveTo(last?.x ?? x, last?.y ?? y);
      fg.lineTo(x, y);
      fg.stroke();
      last = { x, y };
      if (performance.now() - checkAt > 200) {
        checkAt = performance.now();
        const data = fg.getImageData(0, 0, fc.width, fc.height).data;
        let clear = 0, n = 0;
        for (let i = 3; i < data.length; i += 4 * 37) {
          n++;
          if (data[i]! < 60) clear++;
        }
        // 每擦开一块，按擦掉的比例把下面的句子一句句点亮
        const want = Math.min(copy.lines.length, Math.floor((clear / n) * copy.lines.length * 2.2));
        while (shown < want) reveal();
        if (clear / n > 0.42 && !finished) {
          fc.classList.add("melt");
          while (!finished) reveal();
        }
      }
    };
    fc.addEventListener("pointerdown", (e) => {
      fc.setPointerCapture(e.pointerId);
      last = null;
      wipe(e);
    });
    fc.addEventListener("pointermove", (e) => {
      if (e.buttons || e.pointerType !== "mouse") wipe(e);
    });
    fc.addEventListener("pointerup", () => (last = null));
  };

  return {
    html: `<canvas class="scene"></canvas>
      <div class="s-text"><p class="kick">${esc(copy.name)} · ${esc(copy.months)}</p>
        <h2>${esc(copy.title).replace(/\n/g, "<br>")}</h2>
        <div class="lines">${copy.lines.map(([d, s]) => `<p><time>${esc(d)}</time>${esc(s)}</p>`).join("")}${frosted ? `<canvas class="frost"></canvas>` : ""}</div>
        <p class="close">${esc(copy.close)}</p></div>
      <p class="s-cue">${esc(copy.cue)}</p>`,
    mount(node, d) {
      el = node;
      done = d;
      el.classList.add("season", `s-${copy.key}`, "intro");
      if (frosted) el.querySelectorAll(".lines p").forEach((l) => l.classList.add("under"));
      // 点 / 滑一下：画面里长出东西，同时多读一句
      let down: { x: number; y: number } | null = null;
      el.addEventListener("pointerdown", (e) => {
        if ((e.target as Element).closest("button,.frost")) return;
        down = { x: e.clientX, y: e.clientY };
      });
      el.addEventListener("pointerup", (e) => {
        if (!down || frosted || el.classList.contains("intro")) return;
        const r = el.getBoundingClientRect();
        painter?.act(e.clientX - r.left, e.clientY - r.top, now);
        down = null;
        reveal();
      });
    },
    enter(node) {
      if (!g) {
        const c = node.querySelector<HTMLCanvasElement>(".scene")!;
        g = fitCanvas(c);
        painter = PAINTERS[copy.key](c.clientWidth, c.clientHeight);
        if (frosted) frost();
        // 第一次进这一季才放转场
        if (reducedMotion()) el.classList.remove("intro");
        else introAt = 0;
      }
      run.start();
    },
    leave: () => run.stop(),
  };
}
