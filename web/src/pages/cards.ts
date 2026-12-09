import { data, member } from "../data";
import { esc } from "../lib/dom";
import { money, monthDay } from "../lib/format";
import type { PageFactory } from "../deck/types";

/** 年度牌桌：输赢榜 + 最大的一把 + 全勤 */
export const cards: PageFactory = () => {
  const g = data.cards;
  if (!g) return null;
  const max = Math.max(...g.board.map((b) => Math.abs(b.net))) || 1;
  const allUp = g.board.every((b) => b.net > 0);
  const regular = g.board.find((b) => b.key === g.regular)!;
  const big = g.biggest;

  const board = g.board
    .map((b, i) => `
      <div class="rv" style="--d:${0.3 + i * 0.08};--col:${member(b.key).color}">
        <span class="dot"></span><span class="nm">${esc(b.name)}</span>
        <span class="track"><i data-w="${(Math.abs(b.net) / max) * 100}" class="${b.net < 0 ? "neg" : ""}"></i></span>
        <b>${money(b.net)}</b><small>${b.played} 局 · ${b.top} 次头名</small>
      </div>`)
    .join("");
  const bigLine = `${esc(member(big.who).name)} ${big.v > 0 ? "一把赢了" : "这一把输得最少，"} <span class="hl">${money(big.v)}</span>${
    big.prev !== null && big.prev < 0 ? `，前一局刚输了 ¥${Math.abs(big.prev)}` : ""}`;
  const regularLine = `${esc(regular.name)} ${regular.played}/${g.sessions} 局${regular.played === g.sessions ? "全勤" : ""}${
    regular.lost > regular.won && regular.net > 0 ? `，输了 ${regular.lost} 局赢了 ${regular.won} 局，最后还是正收益：赢一把顶十把` : ""}。`;

  return {
    id: "cards",
    bead: "#7cf0a0",
    bg: ["#1f6b3a", "#2b2a8c", "#6b4a0f"],
    html: `
    <div class="kicker rv">年度${g.game === "麻将" ? "麻将" : "牌桌"}</div>
    <h2 class="rv" style="--d:.1">${g.sessions} 局${esc(g.game)}，<br>${allUp ? `群里 ${g.board.length} 个人全部赢钱` : "有人欢喜有人愁"}</h2>
    ${allUp ? `<p class="t rv" style="--d:.2;font-size:14px">钱从哪来？问问那 ${g.outsiders} 位牌友。</p>` : ""}
    <div class="board">${board}
    </div>
    <div class="holo rv" style="--d:.8;margin-top:16px;padding:16px 18px">
      <div class="kicker" style="margin-bottom:4px">最大的一把 · ${monthDay(big.date)}${big.note ? `「${esc(big.note)}」` : ""}</div>
      <div style="font-size:16px;font-weight:700;line-height:1.6">${bigLine}</div>
      <p class="t" style="font-size:13px;margin-top:6px">${regularLine}</p>
    </div>`,
  };
};
