import "./styles/base.css";
import "./styles/themes.css";

import { BgmPlayer } from "./audio/player";
import { siteTitle } from "./config";
import { Deck } from "./deck/deck";
import { bindInput } from "./deck/input";
import type { PageContext } from "./deck/types";
import { $ } from "./lib/dom";
import { applyStillMode, debugPage } from "./lib/debug";
import { PAGE_ORDER } from "./pages";
import { ThemeController } from "./theme/controller";
import { paintBackgrounds } from "./ui/background";

document.title = siteTitle;
applyStillMode();

const theme = new ThemeController();
const player = new BgmPlayer(() => theme.current);

let deck: Deck;
const ctx: PageContext = {
  theme,
  player,
  next: () => deck.next(),
  restart: () => deck.go(0, { force: true }),
  beads: () => deck.beads(),
};
deck = new Deck(PAGE_ORDER.map((make) => make(ctx)).filter((p) => p !== null));

paintBackgrounds(document, (hex) => theme.tint(hex));
theme.onChange(() => {
  paintBackgrounds(document, (hex) => theme.tint(hex));
  deck.notifyThemeChange();
  player.restart();
});

const musicButton = $("#music");
musicButton.addEventListener("click", () => player.toggle());
player.onChange((playing) => musicButton.classList.toggle("play", playing));
// 页面加载完、还没点开启时，先在后台把当前风格的歌拉下来
addEventListener("load", () => setTimeout(() => player.prefetch(), 600));

// 封面上滑和点「开启」一样：顺手开始放音乐
bindInput(deck, () => player.start());

const jump = debugPage();
if (jump > 0 && jump < deck.pages.length) {
  deck.collectUpTo(jump);
  deck.go(jump);
} else {
  deck.go(0);
}
