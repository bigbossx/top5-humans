/**
 * 背景音乐：当前风格配了歌就播歌（循环、边下边播），没配歌或者歌加载失败就用合成曲。
 * 移动端只有用户手势之后才能出声，所以 start() 要在点击 / 滑动的回调里同步调用。
 */
import type { ActiveTheme } from "../theme/controller";
import { Synth } from "./synth";

const SONG_VOLUME = 0.85;

export class BgmPlayer {
  private synth = new Synth();
  private audio: HTMLAudioElement | null = null;
  private songOn = false;
  private fadeTimer = 0;
  private listeners: ((playing: boolean) => void)[] = [];
  private _playing = false;

  constructor(private readonly theme: () => ActiveTheme) {
    // 切到后台时暂停，回来接着放
    document.addEventListener("visibilitychange", () => {
      if (!this._playing) return;
      if (this.synth.running) document.hidden ? this.synth.suspend() : this.synth.resume();
      if (this.songOn && this.audio) document.hidden ? this.audio.pause() : this.audio.play().catch(() => {});
    });
  }

  get playing(): boolean {
    return this._playing;
  }

  onChange(listener: (playing: boolean) => void): void {
    this.listeners.push(listener);
  }

  start(): void {
    if (this._playing) return;
    this.setPlaying(true);
    const { song, key } = this.theme();
    if (song) this.startSong(song.src, key);
    else this.synth.start(key);
  }

  stop(): void {
    if (!this._playing) return;
    this.setPlaying(false);
    this.synth.stop();
    this.stopSong();
  }

  toggle(): void {
    this._playing ? this.stop() : this.start();
  }

  /** 换风格后：正在播就换成新风格的音乐，没在播就预加载新风格的歌 */
  restart(): void {
    if (this._playing) {
      this.stop();
      this.start();
    } else {
      this.prefetch();
    }
  }

  /** 还没开始播时，先在后台把当前风格的歌拉下来，点开启时能马上出声 */
  prefetch(): void {
    const { song } = this.theme();
    if (this._playing || !song) return;
    const audio = this.ensureAudio();
    const url = new URL(song.src, location.href).href;
    if (audio.src !== url) {
      audio.src = url;
      audio.load();
    }
  }

  private startSong(src: string, key: string): void {
    const audio = this.ensureAudio();
    const url = new URL(src, location.href).href;
    if (audio.src !== url) audio.src = url;
    if (audio.paused) audio.volume = 0;
    this.songOn = true;
    audio.play().catch((e: DOMException) => {
      // 被新的 src 打断（AbortError）不算失败；其他错误退回合成曲
      if (e.name !== "AbortError" && this.songOn && this.theme().key === key) this.fallbackToSynth();
    });
    this.fade(SONG_VOLUME, 1200);
  }

  private stopSong(): void {
    if (!this.songOn || !this.audio) return;
    this.songOn = false;
    const audio = this.audio;
    this.fade(0, 400, () => audio.pause());
  }

  private fallbackToSynth(): void {
    this.songOn = false;
    this.synth.start(this.theme().key);
  }

  private ensureAudio(): HTMLAudioElement {
    if (!this.audio) {
      this.audio = new Audio();
      this.audio.loop = true;
      this.audio.preload = "auto";
      this.audio.addEventListener("error", () => this.songOn && this.fallbackToSynth());
    }
    return this.audio;
  }

  /** 音量渐变（iOS 不允许网页改音量，那边就是直接开 / 停） */
  private fade(to: number, ms: number, done?: () => void): void {
    const audio = this.audio;
    if (!audio) return;
    clearInterval(this.fadeTimer);
    const from = audio.volume, t0 = performance.now();
    this.fadeTimer = window.setInterval(() => {
      const p = Math.min(1, (performance.now() - t0) / ms);
      audio.volume = from + (to - from) * p;
      if (p >= 1) {
        clearInterval(this.fadeTimer);
        done?.();
      }
    }, 40);
  }

  private setPlaying(playing: boolean): void {
    this._playing = playing;
    this.listeners.forEach((fn) => fn(playing));
  }
}
