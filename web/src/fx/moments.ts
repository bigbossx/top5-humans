/**
 * 每一屏的专属动效（在页面内容下面）。key 是页面 id。
 * 场景拿到页面元素，可以按里面某个元素的位置放效果；页面通过 signal 通知交互（换月份、选奖项……）。
 */
import { data } from "../data";
import type { FxScene, Stage } from "./engine";
import { drawMeteor, spawnMeteor, stepMeteors } from "./ambient";
import { TAU, centerOf, chance, dot, drawText, glow, heart, leaf, petal, pick, rand, snowflake, type Palette } from "./kit";
import { Sparks } from "./sparks";

type Moment = (stage: Stage, pal: Palette, page: HTMLElement) => FxScene;

const at = (page: HTMLElement, selector: string, stage: Stage) =>
  centerOf(page.querySelector(selector), page) ?? { x: stage.w / 2, y: stage.h / 2 };

/** 封面：光斑缓缓上浮 */
const cover: Moment = (stage, pal) => {
  const orbs = Array.from({ length: 22 }, () => ({ x: rand(0, stage.w), y: rand(0, stage.h), r: rand(8, 30), v: rand(6, 18), c: pick([pal.a, pal.b, pal.c, pal.gold]), ph: rand(0, TAU) }));
  return {
    update(dt) {
      for (const o of orbs) {
        o.y -= o.v * dt;
        o.ph += dt;
        if (o.y < -o.r) { o.y = stage.h + o.r; o.x = rand(0, stage.w); }
      }
    },
    draw(g) {
      if (!pal.light) g.globalCompositeOperation = "lighter";
      for (const o of orbs) {
        const x = o.x + Math.sin(o.ph * 0.7) * 12;
        pal.light ? dot(g, x, o.y, o.r * 0.5, o.c, 0.08) : glow(g, x, o.y, o.r, o.c, 0.35);
      }
    },
  };
};

/** 故事的开始：底部升起星火，天数滚完时在数字处炸开 */
const start: Moment = (stage, pal, page) => {
  const sparks = new Sparks(-30, 0.6, !pal.light);
  let t = 0, popped = false;
  return {
    update(dt) {
      t += dt;
      if (chance(16, dt)) sparks.add({ x: rand(0, stage.w), y: stage.h + 5, vx: rand(-15, 15), vy: rand(-90, -40), life: rand(2, 4), max: 4, size: rand(1, 2.4), color: pick([pal.gold, pal.b]) });
      if (!popped && t > 2.3) {
        popped = true;
        const p = at(page, ".big", stage);
        sparks.burst(p.x, p.y, { count: 60, colors: pal.festive, speed: [80, 300] });
      }
      sparks.update(dt);
    },
    draw: (g) => sparks.draw(g),
  };
};

/** 消息总量 / 最晚一次：聊天气泡往上飘，接着一阵流星雨（深夜） */
const total: Moment = (stage, pal) => {
  let t = 0, meteors: ReturnType<typeof spawnMeteor>[] = [];
  let bubbles: { x: number; y: number; w: number; v: number; life: number; c: string }[] = [];
  return {
    update(dt) {
      t += dt;
      if (chance(t < 3 ? 3 : 0.8, dt)) bubbles.push({ x: rand(20, stage.w - 60), y: stage.h + 20, w: rand(34, 60), v: rand(40, 80), life: 6, c: pick([pal.a, pal.b, pal.c]) });
      bubbles.forEach((b) => { b.y -= b.v * dt; b.life -= dt; });
      bubbles = bubbles.filter((b) => b.life > 0 && b.y > -40);
      const rate = t > 1 && t < 4.5 ? 9 : 0.5;
      if (chance(rate, dt)) meteors.push(spawnMeteor(stage));
      meteors = stepMeteors(meteors, dt);
    },
    draw(g) {
      for (const b of bubbles) {
        const a = Math.min(0.28, b.life / 10);
        g.globalAlpha = a;
        g.fillStyle = b.c;
        g.beginPath();
        g.roundRect(b.x, b.y, b.w, 24, 12);
        g.fill();
        for (let i = 0; i < 3; i++) dot(g, b.x + b.w / 2 - 8 + i * 8, b.y + 12, 2, pal.light ? "#fff" : "#0b0a24", a * 2);
      }
      if (!pal.light) g.globalCompositeOperation = "lighter";
      meteors.forEach((m) => drawMeteor(g, m, pal.light ? pal.ink : pal.c));
    },
  };
};

/** 聊天时刻：太阳 / 月亮沿弧线划过，底部小鱼游过（摸鱼） */
const hours: Moment = (stage, pal) => {
  let t = 0;
  const fish = Array.from({ length: 5 }, () => ({ x: rand(0, stage.w), y: rand(stage.h * 0.82, stage.h * 0.96), v: rand(25, 55) * pick([1, -1]), s: rand(7, 12), ph: rand(0, TAU), c: pick([pal.b, pal.c, pal.gold]) }));
  return {
    update(dt) {
      t += dt;
      for (const f of fish) {
        f.x += f.v * dt;
        f.ph += dt * 6;
        if (f.x > stage.w + 30) f.x = -30;
        if (f.x < -30) f.x = stage.w + 30;
      }
    },
    draw(g) {
      const k = (t % 12) / 12, x = stage.w * (0.05 + 0.9 * k), y = stage.h * 0.28 - Math.sin(k * Math.PI) * stage.h * 0.18;
      const sun = k < 0.5;
      if (!pal.light) g.globalCompositeOperation = "lighter";
      pal.light ? dot(g, x, y, 16, sun ? pal.b : pal.ink, 0.25) : glow(g, x, y, sun ? 60 : 44, sun ? pal.gold : pal.c, 0.55);
      g.globalCompositeOperation = "source-over";
      for (const f of fish) {
        const dir = Math.sign(f.v), yy = f.y + Math.sin(f.ph * 0.3) * 4;
        g.globalAlpha = 0.45;
        g.fillStyle = f.c;
        g.beginPath();
        g.ellipse(f.x, yy, f.s, f.s * 0.55, 0, 0, TAU);
        g.fill();
        const tail = Math.sin(f.ph) * 0.3;
        g.beginPath();
        g.moveTo(f.x - dir * f.s * 0.8, yy);
        g.lineTo(f.x - dir * f.s * 1.6, yy - f.s * (0.55 + tail));
        g.lineTo(f.x - dir * f.s * 1.6, yy + f.s * (0.55 - tail));
        g.fill();
      }
    },
  };
};

/** 关键词：彩虹肥皂泡上浮（点气泡的爆开在顶层做） */
const words: Moment = (stage, pal) => {
  const bubbles = Array.from({ length: 16 }, () => ({ x: rand(0, stage.w), y: rand(0, stage.h), r: rand(6, 20), v: rand(12, 30), ph: rand(0, TAU) }));
  return {
    update(dt) {
      for (const b of bubbles) {
        b.y -= b.v * dt;
        b.ph += dt * 1.5;
        if (b.y < -b.r) { b.y = stage.h + b.r; b.x = rand(0, stage.w); }
      }
    },
    draw(g) {
      for (const b of bubbles) {
        const x = b.x + Math.sin(b.ph) * 8;
        const grad = g.createLinearGradient(x - b.r, b.y - b.r, x + b.r, b.y + b.r);
        grad.addColorStop(0, pal.c);
        grad.addColorStop(0.5, pal.b);
        grad.addColorStop(1, pal.gold);
        g.globalAlpha = 0.45;
        g.strokeStyle = grad;
        g.lineWidth = 1.5;
        g.beginPath();
        g.arc(x, b.y, b.r, 0, TAU);
        g.stroke();
        dot(g, x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.18, "#fff", pal.light ? 0.6 : 0.5);
      }
    },
  };
};

/**
 * 四季飘落物：春天嫩叶和花瓣，夏天萤火，秋天落叶，冬天雪花。
 * 12 个月那屏随选中的月份换季，名场面按章节的季节（页面里的 data-season）
 */
type Season = "spring" | "summer" | "autumn" | "winter";
const seasonOf = (month: number): Season => (month >= 3 && month <= 5 ? "spring" : month <= 8 && month >= 6 ? "summer" : month >= 9 && month <= 11 ? "autumn" : "winter");
const isSeason = (s: string | undefined): s is Season => s === "spring" || s === "summer" || s === "autumn" || s === "winter";

function seasonFall(stage: Stage, pal: Palette, first: Season, count = 26) {
  let season = first;
  let items: { x: number; y: number; vx: number; vy: number; rot: number; vr: number; flip: number; s: number; c: string; ph: number; leaf: boolean }[] = [];
  const colors: Record<Season, string[]> = {
    spring: ["#7cc35a", "#a5d86e", "#5fae45", "#ffb7c5", "#ffd1dc"],
    summer: ["#d8ff6e", "#fff38a"],
    autumn: ["#e8742c", "#c9482b", "#e0a030", "#9c5a2a"],
    winter: pal.light ? ["#9aa5b1", "#c3cbd3"] : ["#ffffff", "#dfe9ff"],
  };
  const spawn = (top: boolean) => {
    const s = season, c = pick(colors[s]);
    items.push({
      x: rand(0, stage.w), y: s === "summer" ? rand(stage.h * 0.3, stage.h) : top ? -10 : rand(0, stage.h),
      vx: s === "summer" ? rand(-10, 10) : rand(-20, 10), vy: s === "summer" ? rand(-6, 6) : s === "winter" ? rand(20, 45) : rand(30, 60),
      rot: rand(0, TAU), vr: rand(-2, 2), flip: rand(0, TAU), s: s === "autumn" ? rand(7, 11) : rand(4, 8), c, ph: rand(0, TAU),
      // 春天里绿色的是叶子、粉色的是花瓣；秋天全是落叶
      leaf: s === "autumn" || (s === "spring" && !c.startsWith("#ff")),
    });
  };
  const fill = () => {
    items = [];
    for (let i = 0; i < count; i++) spawn(false);
  };
  fill();
  return {
    set(next: Season) {
      if (next === season) return;
      season = next;
      fill();
    },
    update(dt: number) {
      for (const p of items) {
        p.ph += dt;
        p.flip += dt * 2.5;
        p.rot += p.vr * dt;
        p.x += (p.vx + (season === "summer" ? Math.sin(p.ph * 1.3) * 18 : Math.sin(p.flip) * 10)) * dt;
        p.y += p.vy * dt;
      }
      items = items.filter((p) => p.y < stage.h + 20 && p.y > -30 && p.x > -30 && p.x < stage.w + 30);
      while (items.length < count) spawn(true);
    },
    draw(g: CanvasRenderingContext2D) {
      for (const p of items) {
        if (season === "summer") {
          if (!pal.light) g.globalCompositeOperation = "lighter";
          const blink = 0.5 + 0.5 * Math.sin(p.ph * 3);
          pal.light ? dot(g, p.x, p.y, 2.5, "#9c8a00", blink * 0.6) : glow(g, p.x, p.y, 10, p.c, blink);
        } else if (season === "winter") {
          snowflake(g, p.x, p.y, p.s, p.rot, p.c, 0.8);
        } else if (p.leaf) {
          leaf(g, p.x, p.y, p.s, p.rot, Math.cos(p.flip), p.c, 0.8);
        } else {
          petal(g, p.x, p.y, p.s * 0.8, p.rot, Math.cos(p.flip), p.c, 0.75);
        }
      }
      g.globalCompositeOperation = "source-over";
    },
  };
}

/** 12 个月：随选中的月份换季节 */
const months: Moment = (stage, pal) => {
  const busiest = data.months.reduce((b, m, i) => (m[1] > data.months[b]![1] ? i : b), 0);
  const fall = seasonFall(stage, pal, seasonOf(parseInt(data.months[busiest]![0], 10)));
  return {
    onSignal(name, payload) {
      if (name === "season") fall.set(seasonOf(payload as number));
    },
    update: (dt) => fall.update(dt),
    draw: (g) => fall.draw(g),
  };
};

/** 最炸的一天：进场彩纸炸开，点「就选它」再大炸一次 */
const best: Moment = (stage, pal) => {
  const confetti = new Sparks(160, 0.9, false);
  const shoot = (x: number, y: number, n: number, angle: [number, number]) =>
    confetti.burst(x, y, { count: n, colors: pal.festive, speed: [200, 520], size: [4, 7], life: [2, 3.5], shape: "confetti", angle });
  shoot(0, stage.h * 0.55, 50, [-1.4, -0.4]);
  shoot(stage.w, stage.h * 0.55, 50, [Math.PI + 0.4, Math.PI + 1.4]);
  return {
    onSignal(name) {
      if (name === "pick") shoot(stage.w / 2, stage.h * 0.45, 120, [0, TAU]);
    },
    update: (dt) => confetti.update(dt),
    draw: (g) => confetti.draw(g),
  };
};

/** 线下局：各标签的表情从格子里往上冒 */
const offline: Moment = (_stage, pal, page) => {
  const sparks = new Sparks(-40, 0.4, !pal.light);
  const icons = [...page.querySelectorAll(".tagGrid i")];
  return {
    update(dt) {
      if (icons.length && chance(4, dt)) {
        const icon = pick(icons), p = centerOf(icon, page);
        if (p) sparks.add({ x: p.x, y: p.y, vx: rand(-25, 25), vy: rand(-80, -40), life: 2.5, max: 2.5, size: rand(18, 28), color: "#fff", shape: "text", text: icon.textContent ?? "✦", vr: rand(-1, 1) });
      }
      sparks.update(dt);
    },
    draw: (g) => sparks.draw(g),
  };
};

/** 名场面：飘当前季节的落叶 / 萤火 / 雪（滑到别的季节就换）；换故事时从当前卡片里蹦出这条故事的标签表情 */
const stories: Moment = (stage, pal, page) => {
  const sparks = new Sparks(220, 1.2, !pal.light);
  const s = page.querySelector<HTMLElement>("[data-season]")?.dataset.season;
  const fall = seasonFall(stage, pal, isSeason(s) ? s : "spring", 22);
  return {
    onSignal(name, payload) {
      if (name === "season") fall.set(seasonOf(payload as number));
      if (name !== "story") return;
      const p = at(page, ".scard.on", stage), icons = payload as string[];
      sparks.burst(p.x, p.y - 40, { count: 14, colors: ["#fff"], shape: "text", texts: icons.length ? icons : ["✦"], size: [20, 30], speed: [160, 320], angle: [-Math.PI * 0.95, -Math.PI * 0.05], life: [1.2, 1.8] });
    },
    update(dt) {
      fall.update(dt);
      sparks.update(dt);
    },
    draw(g) {
      fall.draw(g);
      sparks.draw(g);
    },
  };
};

/** 年度牌桌：金币和麻将牌往下掉 */
const cards: Moment = (stage) => {
  let t = 0;
  let items: { x: number; y: number; vy: number; spin: number; vs: number; s: number; tile: boolean; rot: number }[] = [];
  return {
    update(dt) {
      t += dt;
      if (chance(t < 3 ? 14 : 2, dt)) items.push({ x: rand(10, stage.w - 10), y: -20, vy: rand(140, 260), spin: rand(0, TAU), vs: rand(4, 9), s: rand(9, 14), tile: Math.random() < 0.3, rot: rand(-0.4, 0.4) });
      for (const c of items) {
        c.y += c.vy * dt;
        c.spin += c.vs * dt;
      }
      items = items.filter((c) => c.y < stage.h + 30);
    },
    draw(g) {
      for (const c of items) {
        if (c.tile) {
          drawText(g, "🀄", c.x, c.y, c.s * 2.4, 0.85, c.rot + Math.sin(c.spin) * 0.3);
          continue;
        }
        const sx = Math.max(0.12, Math.abs(Math.cos(c.spin)));
        g.save();
        g.translate(c.x, c.y);
        g.scale(sx, 1);
        g.globalAlpha = 0.9;
        g.fillStyle = "#c9962b";
        g.beginPath();
        g.arc(0, 0, c.s, 0, TAU);
        g.fill();
        g.fillStyle = "#ffd76a";
        g.beginPath();
        g.arc(0, 0, c.s * 0.78, 0, TAU);
        g.fill();
        if (sx > 0.5) {
          g.fillStyle = "#b07d1c";
          g.font = `bold ${c.s}px sans-serif`;
          g.textAlign = "center";
          g.textBaseline = "middle";
          g.fillText("¥", 0, 1);
        }
        g.restore();
      }
    },
  };
};

/** 颁奖典礼：两道追光交叉扫动 + 金色彩带；点奖项时那一行星光迸发 */
const awards: Moment = (stage, pal, page) => {
  const confetti = new Sparks(70, 0.5, false);
  const stars = new Sparks(120, 2, !pal.light);
  return {
    onSignal(name, payload) {
      if (name !== "award") return;
      const p = centerOf(payload as Element, page);
      if (p) stars.burst(p.x, p.y, { count: 36, colors: [pal.gold, "#fff", pal.b], speed: [100, 280], life: [0.6, 1.2] });
    },
    update(dt) {
      if (chance(5, dt)) confetti.add({ x: rand(0, stage.w), y: -10, vx: rand(-20, 20), vy: rand(30, 70), life: 5, max: 5, size: rand(3, 5), color: pick([pal.gold, "#f5d27a", "#fff1c1"]), shape: "confetti" });
      confetti.update(dt);
      stars.update(dt);
    },
    draw(g) {
      const t = performance.now() / 1000;
      if (!pal.light) {
        g.globalCompositeOperation = "lighter";
        [[0, 1], [stage.w, -1]].forEach(([ox, dir], i) => {
          const sway = Math.sin(t * 0.6 + i * 1.7) * 0.5 - 0.6 * dir!;
          const tx = ox! + Math.sin(sway) * stage.h * -dir!, ty = 0;
          const grad = g.createLinearGradient(ox!, stage.h, tx, ty);
          grad.addColorStop(0, "rgba(255,240,200,0.18)");
          grad.addColorStop(1, "rgba(255,240,200,0)");
          g.fillStyle = grad;
          g.beginPath();
          g.moveTo(ox! - 8, stage.h + 10);
          g.lineTo(tx - 90, ty);
          g.lineTo(tx + 90, ty);
          g.lineTo(ox! + 8, stage.h + 10);
          g.fill();
        });
      }
      g.globalCompositeOperation = "source-over";
      confetti.draw(g);
      stars.draw(g);
    },
  };
};

/** 年度卡：成员颜色的光点环绕头像，换人时换色 */
const member: Moment = (stage, pal, page) => {
  let color = pal.b;
  const orbit = Array.from({ length: 28 }, (_, i) => ({ a: (i / 28) * TAU, r: rand(44, 70), v: rand(0.6, 1.4), s: rand(1.5, 3.5), z: rand(0, TAU) }));
  return {
    onSignal(name, payload) {
      if (name === "member") color = payload as string;
    },
    update(dt) {
      orbit.forEach((o) => (o.a += o.v * dt));
    },
    draw(g) {
      const c = at(page, ".mcard .blob", stage);
      if (!pal.light) g.globalCompositeOperation = "lighter";
      for (const o of orbit) {
        const x = c.x + Math.cos(o.a) * o.r, y = c.y + Math.sin(o.a) * o.r * 0.55;
        const front = 0.5 + 0.5 * Math.sin(o.a + o.z);
        pal.light ? dot(g, x, y, o.s * 0.8, color, 0.3 + 0.5 * front) : glow(g, x, y, o.s * 3, color, 0.3 + 0.6 * front);
      }
    },
  };
};

/** 最佳搭子：两种颜色的爱心上浮 + 两颗星互相环绕 */
const pair: Moment = (stage, pal, page) => {
  const colors = data.pair ? [data.members.find((m) => m.key === data.pair!.a)?.color ?? pal.b, data.members.find((m) => m.key === data.pair!.b)?.color ?? pal.c] : [pal.b, pal.c];
  let hearts: { x: number; y: number; v: number; s: number; c: string; ph: number; life: number }[] = [];
  let t = 0;
  return {
    update(dt) {
      t += dt;
      if (chance(5, dt)) hearts.push({ x: rand(0, stage.w), y: stage.h + 10, v: rand(40, 90), s: rand(6, 13), c: pick(colors), ph: rand(0, TAU), life: 6 });
      hearts.forEach((h) => { h.y -= h.v * dt; h.ph += dt * 2; h.life -= dt; });
      hearts = hearts.filter((h) => h.life > 0 && h.y > -20);
    },
    draw(g) {
      for (const h of hearts) heart(g, h.x + Math.sin(h.ph) * 10, h.y, h.s, h.c, Math.min(0.55, h.life / 3));
      const c = at(page, ".heart", stage);
      if (!pal.light) g.globalCompositeOperation = "lighter";
      colors.forEach((col, i) => {
        const a = t * 2.2 + i * Math.PI;
        const x = c.x + Math.cos(a) * 70, y = c.y + Math.sin(a) * 22;
        pal.light ? dot(g, x, y, 5, col, 0.8) : glow(g, x, y, 16, col, 0.9);
      });
    },
  };
};

/** 群聊温度：热浪波纹 + 上升的火星，温度越高越旺；水银升到顶时迸一下 */
const temp: Moment = (stage, pal, page) => {
  const heat = Math.max(0.2, Math.min(1, (data.temperature - 34) / 6));
  const sparks = new Sparks(-60, 0.5, !pal.light);
  let t = 0, popped = false;
  return {
    update(dt) {
      t += dt;
      if (chance(30 * heat, dt)) sparks.add({ x: rand(0, stage.w), y: stage.h + 5, vx: rand(-20, 20), vy: rand(-140, -60), life: rand(1.5, 3), max: 3, size: rand(1.2, 3), color: pick(["#ff6e3a", "#ffb03a", pal.b]) });
      if (!popped && t > 2.4) {
        popped = true;
        const p = at(page, ".tube", stage);
        sparks.burst(p.x, p.y - 100, { count: 50, colors: ["#ff6e3a", "#ffd36e", "#fff"], speed: [80, 260], life: [0.8, 1.6] });
      }
      sparks.update(dt);
    },
    draw(g) {
      g.globalAlpha = 0.12 * heat;
      g.strokeStyle = pal.light ? "#b3261e" : "#ffb070";
      g.lineWidth = 1.5;
      for (let i = 0; i < 7; i++) {
        const y0 = stage.h - ((t * 40 + i * stage.h / 7) % stage.h);
        g.beginPath();
        for (let x = 0; x <= stage.w; x += 12) g.lineTo(x, y0 + Math.sin(x / 26 + t * 3 + i) * 5);
        g.stroke();
      }
      sparks.draw(g);
    },
  };
};

/** 手串：珠子周围星光环绕；集齐时整圈闪一下 */
const ring: Moment = (stage, pal, page) => {
  const sparks = new Sparks(60, 1.5, !pal.light);
  const orbit = Array.from({ length: 36 }, (_, i) => ({ a: (i / 36) * TAU, r: rand(128, 158), v: rand(0.25, 0.6), s: rand(1, 2.6) }));
  let t = 0, flashed = false;
  return {
    update(dt) {
      t += dt;
      orbit.forEach((o) => (o.a += o.v * dt));
      if (!flashed && t > 1.9) {
        flashed = true;
        const c = at(page, "#ring", stage);
        for (let i = 0; i < 48; i++) {
          const a = (i / 48) * TAU;
          sparks.add({ x: c.x + Math.cos(a) * 112, y: c.y + Math.sin(a) * 112, vx: Math.cos(a) * 140, vy: Math.sin(a) * 140, life: 1.2, max: 1.2, size: 2.5, color: pick(pal.festive) });
        }
      }
      sparks.update(dt);
    },
    draw(g) {
      const c = at(page, "#ring", stage);
      if (!pal.light) g.globalCompositeOperation = "lighter";
      for (const o of orbit) {
        const x = c.x + Math.cos(o.a) * o.r, y = c.y + Math.sin(o.a) * o.r;
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 2 + o.a * 3));
        pal.light ? dot(g, x, y, o.s, pal.b, tw * 0.6) : glow(g, x, y, o.s * 3, pal.gold, tw);
      }
      sparks.draw(g);
    },
  };
};

/** 海报：满屏烟花（按风格配色） */
const poster: Moment = (stage, pal) => {
  const shells = new Sparks(0, 0, !pal.light);
  const debris = new Sparks(110, 1.1, !pal.light);
  let rockets: { x: number; y: number; vy: number; top: number; c: string }[] = [];
  let cooldown = 0.2;
  const explode = (x: number, y: number, c: string) => {
    const n = Math.round(rand(60, 90)), speed = rand(150, 260), second = pick(pal.festive);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rand(-0.05, 0.05), v = speed * rand(0.85, 1.05);
      debris.add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(1.2, 1.9), max: 1.9, size: 1.8, color: i % 3 ? c : second, shape: "trail" });
    }
    debris.burst(x, y, { count: 14, colors: ["#fff"], speed: [20, 80], life: [0.3, 0.6], size: [3, 5] });
  };
  return {
    update(dt) {
      cooldown -= dt;
      if (cooldown <= 0) {
        cooldown = rand(0.35, 0.8);
        rockets.push({ x: rand(stage.w * 0.15, stage.w * 0.85), y: stage.h + 10, vy: rand(-620, -480), top: rand(stage.h * 0.12, stage.h * 0.45), c: pick(pal.festive) });
      }
      for (const r of rockets) {
        r.y += r.vy * dt;
        shells.add({ x: r.x + rand(-1, 1), y: r.y + 6, vy: 30, life: 0.35, max: 0.35, size: 1.6, color: r.c });
        if (r.y <= r.top) explode(r.x, r.y, r.c);
      }
      rockets = rockets.filter((r) => r.y > r.top);
      shells.update(dt);
      debris.update(dt);
    },
    draw(g) {
      shells.draw(g);
      debris.draw(g);
    },
  };
};

export const MOMENTS: Record<string, Moment> = { cover, start, total, hours, words, months, best, offline, stories, cards, awards, member, pair, temp, ring, poster };
