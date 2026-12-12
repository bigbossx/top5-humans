# AGENTS.md

给在这个仓库里工作的 AI 编码助手（Codex 等）和贡献者看的说明。动手前先读完。

## 项目是什么

一个竖屏整屏翻页的 H5「年度回忆录」，给一个朋友群看。前端是 Vite + TypeScript（strict），构建后是纯静态页面。页面内容全部来自**数据源目录**里的 `recap.json`，代码本身不写死任何群的内容。

## 环境和命令

需要 Node.js 20+。只有重新生成数据时才需要 Python 3.9+。

```bash
npm ci              # 安装依赖
npm run dev         # 本地预览 http://127.0.0.1:5173
npm run typecheck   # 类型检查
npm run build       # 构建到 dist/（会先跑类型检查）
npm run demo        # 重新生成虚构的示例数据 examples/demo/recap.json
```

`npm run data` 会用聊天原文重新统计 `data/recap.json`。**聊天原文只在仓库维护者本地**，贡献者跑不了这条命令，也不需要跑。

预览时地址后面可以加参数：`#p=3` 直接打开第 4 页，`#t=film` 指定风格（holo / film / museum / album / ink），`#still` 关掉动画方便截图，可以组合，例如 `#t=ink&p=10&still`。

## 目录

```
data/                数据源：profile.json（手填）+ recap.json（生成）+ assets/bgm/（音乐）
examples/demo/       虚构的示例数据源，结构相同
tools/               生成 recap.json 的 Python 工具（build_data.py + recap/）
prototypes/          2.0 的两套新风格原型（单个 HTML，不参与构建），说明见 prototypes/README.md
web/src/
  main.ts            启动：组装风格、音乐、翻页和各页
  config.ts          站点文案默认值（可被 profile.site 覆盖）
  types/recap.ts     数据结构定义，和 tools/recap/group.py 的输出一一对应
  pages/             每一页一个文件，顺序在 pages/index.ts
  deck/              整屏翻页、手势 / 滚轮 / 键盘
  theme/             5 套风格的定义和切换
  fx/                canvas 动效：风格氛围、每屏专属、翻页转场、收集珠子
  audio/             BGM 播放器和 Web Audio 合成曲
  poster/            分享海报（canvas）
  ui/                小组件
  styles/            base.css（版式）+ themes.css（5 套风格）
```

## 改内容（故事、文案、奖项）

手填内容在 `data/profile.json`，页面读的是由它生成的 `data/recap.json`。贡献者没法重新生成，所以按下面分两种情况：

**可以直接改（`profile.json` 和 `recap.json` 两边同步改成一样）**
- 已有故事的正文：`stories[].text`
- 特别奖的说明：`extraAwards[].desc`（在 recap.json 里叫 `specialAwards[].desc`）
- 站点文案和 BGM 配置：`site`
- 结尾那句话：`poem`
- 线下局备注：`offlineNote`（在 recap.json 里是 `offline.note`）

**只改 `profile.json`，并在 PR 里写明「需要维护者重新生成数据」**
- 新增 / 删除故事，或者改故事的日期、标题、标签。这些会影响线下局次数、标签统计、月份时间线和「故事的开始」页。
- 新增 / 删除特别奖，或者改特别奖的标题、获奖人。这些会影响成员年度卡上的称号。
- 成员信息（名字、颜色）以及其他任何字段。

消息数、关键词、奖项排名、月份统计这些数字都是从聊天原文算出来的，**不要手改 recap.json 里的这些数字**。要调整统计逻辑，就改 `tools/recap/` 里的代码，在 PR 里说明，由维护者重新生成数据。
- 改了 `recap.json` 的结构，要同步改 `web/src/types/recap.ts`。

## 代码约定

- TypeScript strict，不用 `any`，不用 `// @ts-ignore`。
- 新增一页：在 `web/src/pages/` 新建一个文件，导出 `PageFactory`，再加到 `pages/index.ts` 的顺序里；没有数据时返回 `null`，这一页会被跳过。
- 一页里有好几张可以横着看（比如名场面的故事带）：实现 `pan` / `panEnd`（横向拖动、横向滚轮跟手）和 `step`（左右方向键）；`hint` 可以改底部提示的文字。上下滑永远直接翻页，不要拦下来让人先看完——这类页面别多做，一两屏就够，多了会累。
- 数据里的文字放进 HTML 模板前用 `esc()` 转义。
- 颜色用 CSS 变量（`--a --b --c --gold --ink --mute --fg`），不要写死颜色，否则换风格时会不协调。
- 新增风格要同时改：`theme/themes.ts`、`styles/themes.css`、`audio/synth-songs.ts`、`fx/ambient.ts`、`fx/transitions.ts`，以及 `web/index.html` 里 `<html data-themes>` 的列表。
- 动效统一走 `fx/`（canvas），不要在页面里自己开 `requestAnimationFrame`。动效要尊重「减少动态效果」（`Fx` 已经处理，新代码不要绕开它）。
- 不随便加新依赖；页面要秒开，构建产物 JS 压缩后目前约 30KB，加东西前先想想有没有必要。
- 注释用中文，说明「为什么」，不复述代码。

## 隐私和内容规则（必须遵守）

- 仓库里只出现成员的**英文名 / 昵称**，不要出现任何人的真实姓名、手机号、账号 ID。
- 不要提交 `data/chat.json`、`data/*.jsonl`、`data/cards.json`、`data/senders.json`（已在 `.gitignore` 里），也不要在任何文件、提交信息、PR 描述里引用聊天原文。
- 不要新增其他平台的商标、插画、角色或有版权的素材。音乐文件只由维护者添加。

## 提交前自检

1. `npm run typecheck` 和 `npm run build` 都通过。
2. 用 `npm run dev` 打开改动涉及的页面，至少在 375×667（小屏手机）下看一遍，内容不能被截断。
3. 视觉相关的改动，5 套风格都看一遍（`#t=holo`、`#t=film`、`#t=museum`、`#t=album`、`#t=ink`），其中人物小传（ink）是浅色背景，最容易出问题。
4. 翻页、点击等交互改动，手动点一遍。

## 分支和 PR

- **不要直接推 main。** main 一有新提交就会自动部署到线上（Vercel 和自建服务器），所有人立刻能看到。
- 从最新的 main 切分支，命名如 `feat/xxx`、`fix/xxx`、`content/xxx`。
- 一个 PR 只做一件事。
- 提交信息用英文 Conventional Commits，例如 `feat: add a page for ...`、`fix: ...`、`chore(data): ...`。
- PR 描述用中文写清楚：改了什么、为什么、怎么验证的；有视觉改动就附截图（标明是哪套风格）。
- 不要修改 `.github/workflows/`、`vercel.json` 和部署相关配置，除非 PR 就是为了改这些，并在描述里说明。
