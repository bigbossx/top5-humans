import type { Member, MemberKey, RecapData } from "../types/recap";

/**
 * 数据源目录里的 recap.json（由 tools/build_data.py 生成，目录见 vite.config.ts）。
 * 构建时打包进 JS，打开页面不用再请求数据。
 */
import raw from "@data/recap.json";

// JSON 里的元组会被推断成普通数组，这里显式收窄到契约类型
export const data = raw as unknown as RecapData;

if (data.mode !== "group") throw new Error("recap.json 不是群像版数据，先运行 npm run data");

/** 成员 + 在列表里的序号（序号决定小角色的形状和动画错峰） */
export interface MemberView extends Member {
  index: number;
}

const byKey = new Map<MemberKey, MemberView>(data.members.map((m, index) => [m.key, { ...m, index }]));

export function member(key: MemberKey): MemberView {
  const m = byKey.get(key);
  if (!m) throw new Error(`数据里没有成员 ${key}`);
  return m;
}

export const members: MemberView[] = data.members.map((m) => member(m.key));
