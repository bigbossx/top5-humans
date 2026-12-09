import { site } from "../config";
import { data } from "../data";
import { $, esc } from "../lib/dom";
import { fmt } from "../lib/format";
import { cast } from "../ui/avatar";
import { toast } from "../ui/toast";
import type { PageFactory } from "../deck/types";

/** 封面：点开启（同时开始放音乐），下面可以换风格 */
export const cover: PageFactory = (ctx) => {
  const label = (el: HTMLElement) => ($("#theme", el).innerHTML = `🎲 今天的风格：<b>${esc(ctx.theme.current.name)}</b> · 换一个`);
  return {
    id: "cover",
    bead: null,
    bg: ["#3b2bb3", "#8a2c6f", "#123a6b"],
    html: `
    <div class="kicker rv">${esc(data.group.name)} · ${data.year}</div>
    <h1 class="rv" style="--d:.15">${site.title.map(esc).join("<br>")}</h1>
    <div class="gap"></div>
    <p class="t rv" style="--d:.3">群里 ${fmt(data.chat.messages)} 条消息，群外 ${data.offline.count} 次线下局，<br>都被好好收起来了。</p>
    <div class="gap2"></div>
    <div class="rv" style="--d:.45">${cast(50)}</div>
    <button class="cta rv" style="--d:.6;margin-top:46px" id="start">点击开启 ✦</button>
    <button class="theme-btn rv" style="--d:.75" id="theme"></button>`,
    mount(el) {
      label(el);
      $("#start", el).addEventListener("click", (e) => {
        ctx.fx.burstAt(e.currentTarget as Element, { count: 70 });
        ctx.player.start();
        ctx.next();
      });
      $("#theme", el).addEventListener("click", (e) => {
        const t = ctx.theme.roll();
        ctx.fx.burstAt(e.currentTarget as Element, { count: 30 });
        ctx.player.start();
        toast(t.song ? `${t.name} · ♪ ${t.song.title}` : t.name);
      });
    },
    onThemeChange: label,
  };
};
