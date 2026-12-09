import { data } from "../data";
import { $, esc } from "../lib/dom";
import { countUp } from "../lib/format";
import type { PageFactory } from "../deck/types";

/** 温度计刻度：30°C 到 42°C */
const SCALE = [30, 42] as const;

/** 群聊温度 + 称号 */
export const temperature: PageFactory = () => ({
  id: "temp",
  bead: "#ff6e6e",
  bg: ["#8c1a3a", "#8c5a1a", "#2b2a8c"],
  html: `
    <div class="kicker rv">群聊温度</div>
    <div class="thermo">
      <div class="tube rv" style="--d:.2"><i id="mercury"></i></div>
      <div>
        <div class="rv" style="--d:.3"><span class="big" id="temp">36.0</span><span class="unit">°C</span></div>
        <div class="badge rv" style="--d:.6">${esc(data.title)}</div>
        <p class="t rv" style="--d:.75;margin-top:14px">${esc(data.titleDesc)}</p>
      </div>
    </div>`,
  enter(el) {
    setTimeout(() => {
      const ratio = (data.temperature - SCALE[0]) / (SCALE[1] - SCALE[0]);
      $("#mercury", el).style.height = `${Math.min(100, ratio * 100)}%`;
      countUp($("#temp", el), data.temperature, 2000, 1);
    }, 500);
  },
});
