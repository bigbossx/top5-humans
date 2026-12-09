/**
 * Web Audio 合成器：没配歌的风格、或者歌加载失败时用。
 * 每首曲子是一个「小节生成器」，调度器提前 1.2 秒把音符排进 AudioContext 的时间轴。
 */
import type { ThemeKey } from "../theme/themes";
import { SYNTH_SONGS } from "./synth-songs";

interface NoteOptions {
  type?: OscillatorType;
  vol?: number;
  /** 起音时间（秒） */
  attack?: number;
}

interface NoiseOptions {
  vol?: number;
  freq?: number;
  type?: BiquadFilterType;
}

/** 给曲子用的乐器 */
export interface Instrument {
  note(t: number, midi: number, dur: number, opts?: NoteOptions): void;
  noise(t: number, dur: number, opts?: NoiseOptions): void;
  kick(t: number, vol?: number): void;
}

export interface SynthSong {
  /** 一小节多长（秒） */
  bar: number;
  /** 安排第 k 小节（从 t 秒开始）的音符 */
  play(play: Instrument, t: number, k: number): void;
}

const midiToHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
const LOOKAHEAD = 1.2;

export class Synth implements Instrument {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private timer = 0;

  get running(): boolean {
    return this.timer !== 0;
  }

  start(key: ThemeKey): void {
    const ctx = (this.ctx ??= new AudioContext());
    void ctx.resume();
    const master = ctx.createGain();
    master.gain.value = 0;
    master.gain.linearRampToValueAtTime(0.2, ctx.currentTime + 1.5);
    master.connect(ctx.destination);
    this.master = master;

    const song = SYNTH_SONGS[key];
    let k = 0;
    let next = ctx.currentTime + 0.1;
    const tick = () => {
      // 定时器被暂停过（切后台等）就跳过已经错过的小节，只排接下来的
      if (next < ctx.currentTime) {
        const missed = Math.ceil((ctx.currentTime - next) / song.bar);
        next += missed * song.bar;
        k += missed;
      }
      while (next < ctx.currentTime + LOOKAHEAD) {
        song.play(this, next, k++);
        next += song.bar;
      }
    };
    tick();
    this.timer = window.setInterval(tick, 250);
  }

  stop(): void {
    if (!this.running || !this.ctx || !this.master) return;
    clearInterval(this.timer);
    this.timer = 0;
    const master = this.master, now = this.ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(0, now + 0.4);
    // 已经排好的音符还会响一会儿，等淡出完再断开
    setTimeout(() => master.disconnect(), 3000);
  }

  suspend(): void {
    void this.ctx?.suspend();
  }

  resume(): void {
    void this.ctx?.resume();
  }

  note(t: number, midi: number, dur: number, { type = "sine", vol = 0.15, attack = 0.01 }: NoteOptions = {}): void {
    const { ctx, master } = this;
    if (!ctx || !master) return;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = midiToHz(midi);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(vol, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  noise(t: number, dur: number, { vol = 0.05, freq = 6000, type = "highpass" }: NoiseOptions = {}): void {
    const { ctx, master } = this;
    if (!ctx || !master) return;
    const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    src.buffer = this.whiteNoise(ctx);
    filter.type = type;
    filter.frequency.value = freq;
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(gain).connect(master);
    src.start(t, Math.random() * 0.4);
    src.stop(t + dur + 0.02);
  }

  kick(t: number, vol = 0.3): void {
    const { ctx, master } = this;
    if (!ctx || !master) return;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.frequency.setValueAtTime(130, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.18);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    osc.connect(gain).connect(master);
    osc.start(t);
    osc.stop(t + 0.34);
  }

  private whiteNoise(ctx: AudioContext): AudioBuffer {
    if (!this.noiseBuffer) {
      this.noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    return this.noiseBuffer;
  }
}
