import "./styles/base.css";
import "./styles/themes.css";

import { BgmPlayer } from "./audio/player";
import { Fx } from "./fx";
import { site, siteTitle } from "./config";
import { Deck } from "./deck/deck";
import { bindInput } from "./deck/input";
import type { PageContext } from "./deck/types";
import { $ } from "./lib/dom";
import { applyStillMode, debugPage } from "./lib/debug";
import { PAGE_ORDER } from "./pages";
import { ThemeController } from "./theme/controller";
import { paintBackgrounds } from "./ui/background";
import { toast } from "./ui/toast";

document.title = siteTitle;
applyStillMode();

const theme = new ThemeController();
const player = new BgmPlayer(() => theme.current);
const fx = new Fx($("#app"), theme.current.key);

let deck: Deck;
const ctx: PageContext = {
  theme,
  player,
  fx,
  next: () => deck.next(),
  restart: () => deck.go(0, { force: true }),
  beads: () => deck.beads(),
  refreshHint: () => deck.updateHint(),
};
deck = new Deck(PAGE_ORDER.map((make) => make(ctx)).filter((p) => p !== null));

paintBackgrounds(document, (hex, keep) => theme.tint(hex, keep));
// 收集珠子：珠子从屏幕中间飞到顶部进度条这一页的那一格，落下时点亮
// 第一颗落下时说一句这是什么，不然最后看到手串会不明白
let firstBead = true;
deck.onBead((color, segment) => fx.collectBead(color, segment, () => {
  segment.classList.add("lit");
  if (firstBead) toast(`收到第一颗${site.bead} · 每翻一页收一颗`);
  firstBead = false;
}));
// 每次翻页：动效跟着换到这一屏（第一屏不播转场）
deck.onChange((index, from) => fx.enter(deck.pages[index]!.id, deck.els[index]!, index >= from ? 1 : -1, from >= 0));
theme.onChange((t) => {
  fx.setTheme(t.key);
  paintBackgrounds(document, (hex, keep) => theme.tint(hex, keep));
  deck.notifyThemeChange();
  player.restart();
});

const musicButton = $("#music");
musicButton.addEventListener("click", () => player.toggle());
player.onChange((playing) => musicButton.classList.toggle("play", playing));
// 还没点开启时就先在后台下载当前风格的歌（边下边播的格式），点开启时能马上出声
player.prefetch();

// 封面上滑和点「开启」一样：顺手开始放音乐
bindInput(deck, () => player.start());

const jump = debugPage();
if (jump > 0 && jump < deck.pages.length) {
  deck.collectUpTo(jump);
  deck.go(jump);
} else {
  deck.go(0);
}
