import { site } from "../config";
import { data, member, members } from "../data";
import type { MemberView } from "../data";
import { $, $$, esc } from "../lib/dom";
import { fmt } from "../lib/format";
import { avatar } from "../ui/avatar";
import { flipSwap } from "../ui/flip";
import type { PageFactory } from "../deck/types";

function cardHtml(m: MemberView): string {
  const since = !m.messages ? "今年没在群里说话" : m.left ? `${m.first} – ${m.last} 在群里` : `${m.first} 起在群里`;
  return `<div class="head">${avatar(m, 64, false)}<div>
        <div style="font-size:24px;font-weight:800">${esc(m.name)}</div>
        <div class="tags">${m.titles.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}${m.left ? `<span class="tag gray">已离开</span>` : ""}</div>
      </div></div>
      <div class="grid">
        <div>发了<b>${fmt(m.messages)}<small>条 · ${m.share}%</small></b></div>
        <div>口头禅<b>${m.catchphrase ? `「${esc(m.catchphrase)}」` : "—"}</b></div>
        <div>表情<b>${fmt(m.stickers)}<small>个</small></b></div>
        <div>被 @<b>${fmt(m.atMe)}<small>次</small></b></div>
        <div>最活跃<b>${m.topHour === null ? "—" : `${m.topHour}:00<small>前后</small>`}</b></div>
        <div>来群里说话<b>${m.activeDays}<small>天</small></b></div>
      </div>
      <p class="t" style="font-size:13px;margin-top:14px">${since}${m.note ? `。${esc(m.note)}` : ""}</p>`;
}

/** 每个人的年度卡：点名字切换 */
export const memberCard: PageFactory = (ctx) => {
  const select = (el: HTMLElement, key: string, instant = false) => {
    const card = $("#mcard", el), m = member(key);
    $$(".chip", el).forEach((c) => c.classList.toggle("sel", c.dataset.k === key));
    ctx.fx.signal("member", m.color); // 环绕光点换成这个人的颜色
    if (instant) card.innerHTML = cardHtml(m);
    else void flipSwap(card, () => (card.innerHTML = cardHtml(m)));
  };

  return {
    id: "member",
    bead: "#c58cff",
    bg: ["#2c3fb3", "#7a2050", "#0f6b6b"],
    html: `
    <div class="kicker rv">每个人的年度卡</div>
    <h2 class="rv" style="--d:.1">选一个人看看</h2>
    <div class="chips rv" style="--d:.2">${members.map((m) => `<button class="chip" style="--col:${m.color}" data-k="${m.key}">${esc(m.name)}</button>`).join("")}</div>
    <div class="holo mcard rv" style="--d:.35" id="mcard"></div>`,
    mount(el) {
      $$(".chip", el).forEach((c) => c.addEventListener("click", () => select(el, c.dataset.k!)));
    },
    enter(el) {
      if ($("#mcard", el).innerHTML) return;
      select(el, (data.members.find((m) => m.key === site.featuredMember) ?? data.members[0]!).key, true);
    },
  };
};
