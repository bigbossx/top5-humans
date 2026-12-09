/**
 * 5 套风格。配色 / 质感在 styles/themes.css 的 [data-theme=xxx] 里，
 * 这里定义背景色怎么换算、海报配色。每套风格配什么 BGM 在 profile 的 site.bgm 里配置。
 * 新增风格时，记得同步 index.html 里 <html data-themes> 的列表，以及 audio/synth-songs.ts。
 */

export type ThemeKey = "holo" | "film" | "museum" | "album" | "ink";

/** [色相 0–360, 饱和度 0–1, 亮度 0–1] */
export type Hsl = [h: number, s: number, l: number];

export interface PosterPalette {
  /** 背景线性渐变的三个色标 */
  bg: [string, string, string];
  /** 三团光晕的颜色 */
  glow: [string, string, string];
  /** 光晕中心的不透明度（两位十六进制，拼在颜色后面） */
  glowAlpha: string;
  ink: string;
  sub: string;
  chip: string;
  badge: [string, string];
  badgeInk: string;
  serif: boolean;
}

export interface ThemeDef {
  name: string;
  /** 把页面背景的基准色换算成这套风格的颜色；不填就用原色 */
  tint?: (hsl: Hsl) => Hsl;
  poster: PosterPalette;
}

export const THEMES: Record<ThemeKey, ThemeDef> = {
  holo: {
    name: "星际镭射", // 深空蓝紫 + 镭射光栅
    poster: {
      bg: ["#1b1650", "#4a1f5e", "#0f3a4b"], glow: ["#7c6cff", "#ff8fb1", "#5ee0d6"], glowAlpha: "88",
      ink: "#fff", sub: "rgba(255,255,255,.7)", chip: "rgba(255,255,255,.14)",
      badge: ["#ffd36e", "#ff8fb1"], badgeInk: "#2a1631", serif: false,
    },
  },
  film: {
    name: "旷野胶片", // 暖色胶片、颗粒、衬线字
    tint: ([h, s, l]) => [h > 170 && h < 290 ? 185 + (h - 170) / 12 : 14 + (h % 90) / 3, s * 0.85, l * 1.3],
    poster: {
      bg: ["#2a1a10", "#4a2a18", "#1c2a28"], glow: ["#c8552e", "#f0a35e", "#7db3a5"], glowAlpha: "77",
      ink: "#f7ecdc", sub: "rgba(247,236,220,.7)", chip: "rgba(255,236,210,.14)",
      badge: ["#ffd08a", "#f0a35e"], badgeInk: "#2a1608", serif: true,
    },
  },
  museum: {
    name: "年度展览", // 暗色展厅、聚光灯、金框展品
    tint: ([h, s, l]) => [32 + h / 40, s * 0.32, l * 0.7],
    poster: {
      bg: ["#1a1611", "#241d15", "#0f0d0a"], glow: ["#e0be7a", "#8a6a3c", "#7d9a94"], glowAlpha: "55",
      ink: "#f3ece0", sub: "rgba(243,236,224,.7)", chip: "rgba(224,190,122,.16)",
      badge: ["#e0be7a", "#c9a46a"], badgeInk: "#1a1208", serif: true,
    },
  },
  album: {
    name: "年度专辑", // 黑胶唱片、粗字、撞色曲目号
    tint: ([h, s, l]) => [h, s * 1.1, l * 0.45],
    poster: {
      bg: ["#0d0d0d", "#171717", "#0d0d0d"], glow: ["#3d5afe", "#ff5a1f", "#c6ff3d"], glowAlpha: "66",
      ink: "#fff", sub: "rgba(255,255,255,.7)", chip: "rgba(255,255,255,.12)",
      badge: ["#c6ff3d", "#c6ff3d"], badgeInk: "#000", serif: false,
    },
  },
  ink: {
    name: "人物小传", // 黑白宣纸、水墨、朱砂印章
    tint: ([h, , l]) => [h, 0.04, 0.4 + l * 0.3],
    poster: {
      bg: ["#f4eee2", "#efe7d6", "#e6dcc8"], glow: ["#1b1b1b", "#b3261e", "#5b6b5e"], glowAlpha: "33",
      ink: "#1b1b1b", sub: "rgba(27,27,27,.7)", chip: "rgba(27,27,27,.08)",
      badge: ["#b3261e", "#b3261e"], badgeInk: "#fff", serif: true,
    },
  },
};

export const THEME_KEYS = Object.keys(THEMES) as ThemeKey[];

export const isThemeKey = (key: unknown): key is ThemeKey => typeof key === "string" && key in THEMES;
