import type { PageFactory } from "../deck/types";
import { awards } from "./awards";
import { bestDay } from "./best-day";
import { cards } from "./cards";
import { cover } from "./cover";
import { hours } from "./hours";
import { memberCard } from "./member-card";
import { months } from "./months";
import { offline } from "./offline";
import { pair } from "./pair";
import { poster } from "./poster";
import { ring } from "./ring";
import { start } from "./start";
import { stories } from "./stories";
import { temperature } from "./temperature";
import { total } from "./total";
import { words } from "./words";

/** 页面顺序。返回 null 的页（没有搭子、没有牌局……）会被跳过；名场面按故事多少展开成一到几页 */
export const PAGE_ORDER: PageFactory[] = [
  cover,
  start,
  total,
  hours,
  words,
  months,
  bestDay,
  offline,
  ...stories,
  cards,
  awards,
  memberCard,
  pair,
  temperature,
  ring,
  poster,
];
