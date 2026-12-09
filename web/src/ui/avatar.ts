import type { MemberView } from "../data";
import { members } from "../data";
import { esc } from "../lib/dom";

/** 每个人的小圆球角色；形状和眨眼节奏按成员序号错开 */
export function avatar(m: MemberView, size = 54, label = true): string {
  const name = label ? `<b>${esc(m.name)}${m.left ? " · 已离开" : ""}</b>` : "";
  return `<div class="blob s${m.index % 4}${m.left ? " gone" : ""}" style="--col:${m.color};--s:${size}px;animation-delay:${-m.index * 0.55}s"><i></i><i></i>${name}</div>`;
}

/** 全员一排 */
export const cast = (size: number): string => `<div class="cast">${members.map((m) => avatar(m, size)).join("")}</div>`;
