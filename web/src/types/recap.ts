/**
 * 页面数据契约：由 tools/build_data.py（tools/recap/group.py）生成，写在数据源目录的 recap.json。
 * 改了 Python 输出结构，这里要同步改。
 */

/** 成员 key，例如 "iris" */
export type MemberKey = string;

export interface Member {
  key: MemberKey;
  name: string;
  color: string;
  left: boolean;
  /** 第一次 / 最后一次发言，格式 2026.06.12；今年没发言时为空串 */
  first: string;
  last: string;
  messages: number;
  /** 占全群消息的百分比 */
  share: number;
  stickers: number;
  laughs: number;
  atMe: number;
  activeDays: number;
  /** 最常说话的整点；没发言时为 null */
  topHour: number | null;
  catchphrase: string;
  /** 拿到的奖项标题 */
  titles: string[];
  note: string;
}

export interface ChatStats {
  messages: number;
  stickers: number;
  images: number;
  voiceMsgs: number;
  chars: number;
  activeDays: number;
  latest: { time: string; date: string; note: string };
  earliest: { time: string; date: string; who: string };
}

export interface Keyword {
  /** 关键词 */
  k: string;
  /** 权重，越大气泡越大 */
  w: number;
  /** 点开后的说明 */
  s: string;
}

/** [月份标签, 消息数, 说明, 线下局标题, 线下局次数] */
export type MonthRow = [label: string, messages: number, story: string, offline: string[], offlineCount: number];

export interface DayCard {
  date: string;
  title: string;
  text: string;
}

export interface Award {
  key: string;
  title: string;
  winner: MemberKey;
  value: string;
  unit: string;
  desc: string;
  /** 前三名：[名字, 数值] */
  top: [name: string, value: string][];
}

export interface Story {
  date: string;
  title: string;
  tags?: string[];
  text: string;
}

export interface SpecialAward {
  title: string;
  winner: MemberKey;
  desc: string;
}

export interface CardsBoardRow {
  key: MemberKey;
  name: string;
  net: number;
  played: number;
  top: number;
  won: number;
  lost: number;
}

export interface CardsStats {
  sessions: number;
  from: string;
  to: string;
  /** 群外牌友人数 */
  outsiders: number;
  board: CardsBoardRow[];
  biggest: { who: MemberKey; v: number; date: string; note: string; prev: number | null };
  regular: MemberKey;
  source: string;
  game: string;
}

/** 一首歌，src 相对站点根目录，例如 "bgm/song.m4a" */
export interface SongConfig {
  src: string;
  title: string;
  /** 从第几秒开始播（循环时也回到这里），例如跳过很长的前奏；默认 0 */
  start?: number;
}

/**
 * 站点个性化配置：来自 profile 的 site 字段，全部可选，没填就用 web/src/config.ts 里的默认值。
 */
export interface SiteConfig {
  /** 标题，数组每项一行，例如 ["我们的", "年度回忆录"] */
  title: string[];
  /** 每页收集的纪念物叫什么 */
  bead: string;
  /** 收集完成后串成的东西叫什么 */
  ring: string;
  /** 聊天时间分布那一页的小标题 */
  hoursKicker: string;
  /** 「周末一共只说了 N 句」后面接的话 */
  weekendTail: string;
  /**
   * 名场面每一页的标题，按页面顺序一页一句，用 \n 换行；连起来读最好是一条故事线。
   * 故事超过 8 条才会分页（按季节，一季太多再拆），没填或不够的页用通用句
   */
  storyLines?: string[];
  /** 年度卡默认先展示谁（成员 key） */
  featuredMember?: string;
  /** 每套风格的 BGM：一首歌，或者 "random"（从配置的歌里随机挑）；没配的风格用合成曲 */
  bgm?: Partial<Record<string, SongConfig | "random">>;
}

export interface RecapData {
  mode: "group";
  year: number;
  group: { name: string; created: string; createdBy: string };
  members: Member[];
  since: string;
  sinceTitle: string;
  daysTogether: number;
  chat: ChatStats;
  /** [小时, 消息数] */
  hours: [hour: number, count: number][];
  /** 周一到周日的消息数 */
  weekdays: number[];
  peakHour: number;
  workPct: number;
  keywords: Keyword[];
  topEmoji: [name: string, count: number][];
  months: MonthRow[];
  bestDays: DayCard[];
  awards: Award[];
  stories: Story[];
  offline: {
    count: number;
    /** [标签, 次数, 图标] */
    tags: [tag: string, count: number, icon: string][];
    note: string;
  };
  specialAwards: SpecialAward[];
  cards: CardsStats | null;
  pair: { a: MemberKey; b: MemberKey; count: number; desc: string } | null;
  milestones: { date: string; text: string }[];
  temperature: number;
  title: string;
  titleDesc: string;
  poem: string;
  site?: Partial<SiteConfig>;
}
