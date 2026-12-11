import { site } from "../config";
import type { SongConfig } from "../types/recap";
import { THEMES, THEME_KEYS, isThemeKey, type ThemeDef, type ThemeKey } from "./themes";
import { hexToHsl, hslToCss } from "./color";

const STORAGE_KEY = "recap-theme";

/** 当前生效的风格：BGM 配置已经落成具体某首歌（没配就是 undefined，用合成曲） */
export interface ActiveTheme extends ThemeDef {
  key: ThemeKey;
  song?: SongConfig;
}

const pickRandom = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!;

/** site.bgm 里配置的所有歌，供 "random" 挑 */
const SONG_POOL: SongConfig[] = Object.values(site.bgm ?? {}).filter((s): s is SongConfig => typeof s === "object" && !!s);

function songFor(key: ThemeKey): SongConfig | undefined {
  const entry = site.bgm?.[key];
  if (entry === "random") return SONG_POOL.length ? pickRandom(SONG_POOL) : undefined;
  return entry ?? undefined;
}

type Listener = (theme: ActiveTheme) => void;


export class ThemeController {
  private active: ActiveTheme;
  private listeners: Listener[] = [];

  constructor() {
    // index.html 里的内联脚本已经在首屏渲染前选好了风格（避免闪一下默认配色），这里接着用
    const preset = document.documentElement.dataset.theme;
    this.active = this.resolve(isThemeKey(preset) ? preset : "holo");
    this.commit();
  }

  get current(): ActiveTheme {
    return this.active;
  }

  onChange(listener: Listener): void {
    this.listeners.push(listener);
  }

  apply(key: ThemeKey): void {
    this.active = this.resolve(key);
    this.commit();
    this.listeners.forEach((fn) => fn(this.active));
  }

  /** 随机换成另一套 */
  roll(): ActiveTheme {
    this.apply(pickRandom(THEME_KEYS.filter((k) => k !== this.active.key)));
    return this.active;
  }

  /** 页面背景的基准色按当前风格换算 */
  /** 背景基准色换成这套风格的颜色；keepHue 时只借风格的深浅，色相不变、浓度至少留六成 */
  tint(hex: string, keepHue = false): string {
    const tint = this.active.tint;
    if (!tint) return hex;
    const hsl = hexToHsl(hex), [h, s, l] = tint(hsl);
    return hslToCss(keepHue ? [hsl[0], Math.max(s, hsl[1] * 0.6), l] : [h, s, l]);
  }

  private resolve(key: ThemeKey): ActiveTheme {
    const def = THEMES[key];
    return { ...def, key, song: songFor(key) };
  }

  private commit(): void {
    document.documentElement.dataset.theme = this.active.key;
    try {
      localStorage.setItem(STORAGE_KEY, this.active.key);
    } catch {
      /* 隐私模式下 localStorage 不可用，不影响使用 */
    }
  }
}
