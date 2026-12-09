/** 每套风格的合成曲（数字是 MIDI 音高，60 = 中央 C） */
import type { ThemeKey } from "../theme/themes";
import type { SynthSong } from "./synth";

const cycle = <T>(list: readonly T[], k: number): T => list[k % list.length]!;

/** 星际镭射：太空感的柔和铺底 + 星星点点的铃声 */
const holo: SynthSong = {
  bar: 3.2,
  play(p, t, k) {
    const chord = cycle([[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 67]], k);
    chord.forEach((m, j) => p.note(t + j * 0.15, j ? m : m - 12, 3.9, { vol: 0.2, attack: 0.8 }));
    [0, 1].forEach((i) => p.note(t + 0.4 + i * 1.3 + (k % 3) * 0.3, chord[(k + i) % 4]! + 24, 1.6, { vol: 0.03, attack: 0.005 }));
  },
};

/** 旷野胶片：lo-fi 电钢琴七和弦 + 软鼓 + 唱片底噪 */
const film: SynthSong = {
  bar: 3.24,
  play(p, t, k) {
    const beat = this.bar / 4;
    const chord = cycle([[50, 53, 57, 60, 64], [43, 53, 59, 64], [48, 52, 55, 59, 62], [45, 55, 61, 64]], k);
    chord.forEach((m, j) => {
      p.note(t + j * 0.03, m, 3, { type: "triangle", vol: 0.045, attack: 0.02 });
      p.note(t + j * 0.03, m, 2.6, { vol: 0.05, attack: 0.02 });
    });
    p.note(t, chord[0]! - 12, 1.2, { vol: 0.16 });
    p.note(t + beat * 2.5, chord[0]! - 12, 0.8, { vol: 0.12 });
    p.kick(t, 0.26);
    p.kick(t + beat * 2.5, 0.2);
    [1, 3].forEach((b) => p.noise(t + beat * b, 0.18, { vol: 0.05, freq: 1800, type: "bandpass" }));
    for (let i = 0; i < 8; i++) p.noise(t + beat * (Math.floor(i / 2) + (i % 2 ? 0.62 : 0)), 0.04, { vol: 0.016, freq: 8000 });
    for (let i = 0; i < 5; i++) p.noise(t + Math.random() * this.bar, 0.008, { vol: 0.05, freq: 2500 });
    if (k % 2) {
      ([[74, 0.5], [72, 1.5], [69, 2], [67, 3]] as const).forEach(([m, b]) => p.note(t + beat * b, m, 1.1, { vol: 0.035 }));
    }
  },
};

/** 年度展览：八音盒圆舞曲（3/4 拍） */
const museum: SynthSong = {
  bar: 1.875,
  play(p, t, k) {
    const beat = this.bar / 3;
    const chord = cycle([[48, 52, 55], [45, 48, 52], [41, 45, 48], [43, 47, 50]], k);
    const box = (tt: number, m: number, v = 0.07) => {
      p.note(tt, m, 1.5, { vol: v, attack: 0.002 });
      p.note(tt, m + 24, 0.35, { vol: v / 5, attack: 0.002 });
    };
    box(t, chord[0]! + 12, 0.06);
    box(t + beat, chord[1]! + 24);
    box(t + beat * 2, chord[2]! + 24);
    const melody = [76, 79, 81, 79, 77, 76, 74, 72];
    box(t, cycle(melody, k), 0.08);
    if (k % 2) box(t + beat * 1.5, cycle(melody, k + 3), 0.05);
  },
};

/** 年度专辑：合成器流行，四拍底鼓 + 八分音符贝斯 + 和弦切音 */
const album: SynthSong = {
  bar: 2.143,
  play(p, t, k) {
    const beat = this.bar / 4;
    const root = cycle([41, 43, 40, 45], k);
    const triad = cycle([[65, 69, 72], [67, 71, 74], [64, 67, 71], [69, 72, 76]], k);
    for (let b = 0; b < 4; b++) p.kick(t + beat * b, 0.28);
    [1, 3].forEach((b) => p.noise(t + beat * b, 0.16, { vol: 0.07, freq: 1500, type: "bandpass" }));
    for (let i = 0; i < 8; i++) {
      p.note(t + (beat * i) / 2, root - 12 + (i % 2 ? 12 : 0), 0.2, { type: "sawtooth", vol: 0.05, attack: 0.005 });
      if (i % 2) p.noise(t + (beat * i) / 2, 0.05, { vol: 0.025, freq: 9000 });
    }
    [1.5, 3.5].forEach((b) => triad.forEach((m) => p.note(t + beat * b, m, 0.25, { type: "square", vol: 0.018, attack: 0.005 })));
    if (k % 2 === 0) {
      ([[72, 0], [74, 0.5], [76, 1], [74, 2], [72, 2.5], [69, 3]] as const).forEach(([m, b]) =>
        p.note(t + beat * b, m, 0.3, { type: "triangle", vol: 0.06, attack: 0.005 }),
      );
    }
  },
};

/** 人物小传：五声音阶拨弦（古筝感）+ 低音 + 木鱼 */
const ink: SynthSong = {
  bar: 3.64,
  play(p, t, k) {
    const beat = this.bar / 4;
    const scale = [60, 62, 64, 67, 69, 72, 74, 76, 79];
    const pluck = (tt: number, m: number, v = 0.11) => {
      p.note(tt, m, 1.8, { type: "triangle", vol: v, attack: 0.003 });
      p.note(tt, m + 12, 0.5, { vol: v / 4, attack: 0.003 });
    };
    p.note(t, cycle([48, 45, 43, 45], k), 3.4, { vol: 0.1, attack: 0.05 });
    const gliss = k % 4 === 0;
    if (gliss) for (let i = 0; i < 6; i++) pluck(t + i * 0.07, scale[i + 2]!, 0.06); // 刮奏
    const offset = cycle([0, 2, 4, 1], k);
    ([[0, 0], [1, 2], [1.5, 1], [2.5, 3]] as const).forEach(([b, i]) =>
      pluck(t + beat * b + (gliss ? 0.5 : 0), cycle(scale, i + offset)),
    );
    p.noise(t + beat * 3, 0.05, { vol: 0.05, freq: 1200, type: "bandpass" });
  },
};

export const SYNTH_SONGS: Record<ThemeKey, SynthSong> = { holo, film, museum, album, ink };
