import { data } from "./data";
import type { SiteConfig } from "./types/recap";

/** 通用默认文案；想换成自己群的说法，在 profile 的 site 字段里覆盖 */
const DEFAULTS: SiteConfig = {
  title: ["我们的", "年度回忆录"],
  bead: "回忆珠子",
  ring: "回忆手串",
  hoursKicker: "聊天时刻",
  weekendTail: "。",
};

export const site: SiteConfig = { ...DEFAULTS, ...data.site };

/** 单行标题（网页标题、海报用） */
export const siteTitle = site.title.join("");
