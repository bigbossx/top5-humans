import { data } from "../data";
import { $, esc } from "../lib/dom";
import { drawPoster } from "../poster/draw";
import type { PageFactory } from "../deck/types";

/** 最后一页：生成分享海报（跟随当前风格配色），可以下载或再看一遍 */
export const poster: PageFactory = (ctx) => {
  const render = (el: HTMLElement) => {
    const url = drawPoster(ctx.theme.current.poster, ctx.beads());
    $<HTMLImageElement>("#posterImg", el).src = url;
    $<HTMLAnchorElement>("#dl", el).href = url;
  };
  return {
    id: "poster",
    bead: null,
    bg: ["#2c3fb3", "#7a2050", "#6b4a0f"],
    html: `
    <div class="kicker rv">最后</div>
    <h2 class="rv" style="--d:.1">把这一年存下来</h2>
    <div class="gap"></div>
    <img class="poster-img rv" style="--d:.25" id="posterImg" alt="分享海报">
    <p class="t rv" style="--d:.4;font-size:13px;margin-top:10px;text-align:center">手机上长按图片可以保存</p>
    <div class="row rv" style="--d:.5;justify-content:center">
      <a class="cta" style="margin:0;text-decoration:none" id="dl" download="${esc(data.group.name)}-${data.year}.png">下载海报</a>
      <button class="cta ghost" style="margin:0" id="replay">再看一遍</button>
    </div>`,
    mount(el) {
      $("#replay", el).addEventListener("click", ctx.restart);
    },
    enter: render,
    // 已经生成过海报的话，换风格后按新配色重画
    onThemeChange(el) {
      if ($<HTMLImageElement>("#posterImg", el).getAttribute("src")) render(el);
    },
  };
};
