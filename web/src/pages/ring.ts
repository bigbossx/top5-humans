import { data } from "../data";
import { site } from "../config";
import { $, $$, esc } from "../lib/dom";
import type { PageFactory } from "../deck/types";

/** 收集完成：每页一颗珠子串成手串 */
export const ring: PageFactory = (ctx) => ({
  id: "ring",
  bead: null,
  bg: ["#3b2bb3", "#8a2c6f", "#0f6b6b"],
  html: `
    <div class="kicker rv" style="text-align:center">收集完成</div>
    <h2 class="rv" style="--d:.1;text-align:center">我们的 ${data.year} ${esc(site.ring)}</h2>
    <div class="ring" id="ring"><div class="center"><div style="font-size:14px;color:var(--mute)">一页一颗</div><div id="beadCount" style="font-size:40px;font-weight:900"></div></div></div>
    <p class="t rv" style="--d:.9;text-align:center;margin-top:18px">${esc(data.poem)}</p>`,
  enter(el) {
    const beads = ctx.beads();
    const ringEl = $("#ring", el);
    $("#beadCount", el).textContent = `${beads.filter((b) => b.collected).length}/${beads.length}`;
    $$(".bead", ringEl).forEach((b) => b.remove());
    beads.forEach((b, i) => {
      const bead = document.createElement("i");
      bead.className = `bead${b.collected ? "" : " miss"}`;
      bead.style.cssText = `--r:${(i / beads.length) * 360}deg;--i:${i};background:radial-gradient(circle at 35% 30%,#fff8,${b.color} 45%);color:${b.color}`;
      ringEl.appendChild(bead);
    });
  },
});
