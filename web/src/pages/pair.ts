import { data, member } from "../data";
import { esc } from "../lib/dom";
import { avatar } from "../ui/avatar";
import type { PageFactory } from "../deck/types";

/** 年度最佳搭子：2 分钟内前后脚接话最多的一对 */
export const pair: PageFactory = () => {
  const p = data.pair;
  if (!p) return null;
  const a = member(p.a), b = member(p.b);
  return {
    id: "pair",
    bead: "#ff8fb1",
    bg: ["#7a2050", "#5b2a9c", "#8c3a1a"],
    html: `
    <div class="kicker rv">年度最佳搭子</div>
    <h2 class="rv" style="--d:.1">${esc(a.name)} × ${esc(b.name)}</h2>
    <div class="pair rv" style="--d:.25">${avatar(a, 76)}<span class="heart">♥</span>${avatar(b, 76)}</div>
    <div class="gap"></div>
    <div class="rv" style="--d:.45"><span class="big" data-count="${p.count}">0</span><span class="unit">次接话</span></div>
    <p class="t rv" style="--d:.6;margin-top:10px">一个人说完，另一个 2 分钟内就接上。<br>全群最默契的一对，没有之一。</p>`,
  };
};
