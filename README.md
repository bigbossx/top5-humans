# 朋友群年度回忆录

把一年的群聊记录做成一份竖屏翻页的 H5 年度回忆录：聊天统计、关键词、月度轨迹、线下故事、年度颁奖、成员年度卡、分享海报。

- 5 套视觉风格，打开时随机一套，封面可以手动切换
- 每一屏都有贴合内容的动效：流星雨、四季、金币雨、追光、满屏烟花……翻页转场和进场动画也按风格区分（系统开启「减少动态效果」时自动关闭）
- 每页收集一颗珠子，最后串成手串
- BGM：可以给每套风格配自己的音乐，没配就用 Web Audio 现场合成
- 统计全部在本地完成，页面里只有统计结果，不包含聊天原文
- 构建后是纯静态页面，可以部署到任意静态托管（如 Vercel）

## 快速开始

需要 Node.js 18+；重新生成数据时需要 Python 3.9+。

```bash
npm install
npm run dev    # 本地预览 http://127.0.0.1:5173
```

## 数据源

页面内容全部来自一个**数据源目录**，换成自己的数据不用改代码：

```
data/                  默认数据源（没有时自动用 examples/demo/）
  profile.json         成员、故事线、特别奖、站点文案、BGM 配置
  recap.json           统计结果，由 npm run data 生成，页面直接打包这个文件
  assets/              原样发布的静态文件，例如 assets/bgm/xxx.m4a
  chat.json            群聊导出（生成 recap.json 时用；几个群合并统计见下文 chats）
  cards.json           牌局记录（可选）
  senders.json         聊天导出里的发送者 → 成员（可选，也可以直接写在 profile.json 的 ids 里）
examples/demo/         虚构的示例数据源，结构相同
```

用其他目录：`RECAP_DATA=path/to/source npm run data && RECAP_DATA=path/to/source npm run build`。

### 做一份自己的

1. 新建 `data/`，参考 `examples/demo/profile.json` 写 `profile.json`：
   - `members`：成员的 key、显示名、颜色，以及他们在聊天导出里的 sender id（`ids`）
   - `stories`：线下故事线；`extraAwards`：手动颁发的奖项
   - `cards`（可选）：牌局记录文件，格式见 `examples/make_demo_chat.py`
   - `site`（可选）：标题等文案、BGM，见下文
2. 把群聊导出放成 `data/chat.json`。支持两种格式：
   - 飞书 / Lark 群聊导出（`lark-cli im +chat-messages-list --format json` 的输出格式）
   - 微信群聊导出：每行一条消息的 `.jsonl`（字段 `sender_username`、`msg_type`、`content`、`create_time`），成员的 `ids` 填 `wxid_…`，`aliases` 填群昵称（用来识别 @）

   几个群想合在一起统计，在 `profile.json` 里写 `"chats": ["chat.json", "wechat.jsonl"]`：`.jsonl` 按微信解析，其他按飞书解析；「接话搭子」只在同一个群里算。
3. 生成并预览：

   ```bash
   npm run data   # → data/recap.json
   npm run dev
   ```

`chat.json`、`*.jsonl`、`cards.json`、`senders.json` 和 `assets/bgm/` 在 `.gitignore` 里；页面只需要 `profile.json` 和 `recap.json`，里面只有统计结果，没有聊天原文。

示例数据可以用 `npm run demo` 重新生成。

### 站点文案和 BGM

`profile.json` 的 `site` 字段可以覆盖默认文案，并给每套风格配音乐：

```json
{
  "site": {
    "title": ["我们的", "年度回忆录"],
    "bead": "回忆珠子",
    "ring": "回忆手串",
    "hoursKicker": "聊天时刻",
    "weekendTail": "。",
    "storyLines": ["春天，\n先从饭桌开始", "夏天，\n一局接着一局"],
    "featuredMember": "momo",
    "bgm": {
      "holo": { "src": "bgm/song-a.m4a", "title": "歌名 A" },
      "film": "random"
    }
  }
}
```

- `storyLines`：名场面每页的标题，按页面顺序一页一句，`\n` 换行。故事超过 8 条时按季节分页（一季太多再拆），连起来读最好像一条故事线；没填的页用通用句
- 音频放在数据源的 `assets/bgm/`。建议压成 64kbps AAC，例如 macOS 上 `afconvert -f m4af -d aac -b 64000 in.m4a data/assets/bgm/song-a.m4a`
- `src` 也可以是完整的网址；`start` 可以指定从第几秒开始播（循环时也从这里开始），例如 `{ "src": "bgm/a.m4a", "title": "A", "start": 14 }`
- 歌曲开头的静音建议先剪掉，例如 `ffmpeg -i in.m4a -af silenceremove=start_periods=1:start_threshold=-45dB out.wav`
- `"random"` 表示每次从已配置的歌里随机挑一首；没配的风格使用合成曲

## 风格

| key | 名称 | 视觉 |
|---|---|---|
| `holo` | 星际镭射 | 深空蓝紫、镭射光栅 |
| `film` | 旷野胶片 | 暖色胶片、颗粒、衬线字 |
| `museum` | 年度展览 | 暗色展厅、聚光灯、金框展品 |
| `album` | 年度专辑 | 黑胶唱片、粗字、撞色曲目号 |
| `ink` | 人物小传 | 黑白宣纸、水墨、朱砂印章 |

## 部署

```bash
npm run build  # → dist/
```

`dist/` 是纯静态文件。仓库里的 `vercel.json` 已配好 Vercel 的构建命令、输出目录和缓存头：带 hash 的静态资源长期缓存，音乐缓存 7 天。

也可以同步到自己的服务器：`.github/workflows/deploy-ssh.yml` 会在 main 有新提交时构建并用 rsync 上传，按文件开头的说明在仓库设置里配好变量和密钥即可；没配置时自动跳过。

合并前想先在服务器上看效果：`.github/workflows/preview-ssh.yml` 会在 `feat/`、`fix/`、`content/`、`ci/` 分支有新提交时构建并上传到 `preview/<分支名>-<6 位哈希>/`（`/` 换成 `-`，例如 `feat/wechat-recap` → `preview/feat-wechat-recap-1a2b3c/`，具体地址看运行结果），分支删除后自动清理。和上面共用同一组变量和密钥，另可配 `PREVIEW_BASE_URL` 在运行结果里显示预览链接。Vercel 不用额外配置，推分支就会生成预览部署。

## 目录

```
data/                  数据源（见上文）
examples/              虚构的示例数据源和生成脚本
tools/                 生成数据的工具（只在更新 recap.json 时用到，网页构建不依赖它）
prototypes/            2.0 的两套新风格原型（电影版、地球谜题），还没接进网站，见 prototypes/README.md
  build_data.py        入口：数据源里的聊天导出 + profile.json → recap.json
  recap/               lark / wechat 解析群聊导出，group 做统计和颁奖
web/                   网页
  index.html
  src/
    main.ts            启动：组装风格、音乐、翻页和各页
    config.ts          站点文案（默认值 + profile.site 覆盖）
    types/recap.ts     数据结构定义（和 tools/recap/group.py 的输出对应）
    data/              读取数据源里的 recap.json
    theme/             风格定义、风格切换、背景配色换算
    audio/             BGM 播放器、Web Audio 合成器和合成曲
    fx/                canvas 动效：风格氛围（ambient）、每屏专属（moments）、翻页转场（transitions）
    deck/              整屏翻页、手势 / 滚轮 / 键盘输入
    pages/             每一页一个文件，按 pages/index.ts 里的顺序排列
    poster/            分享海报（canvas）
    ui/                小角色、柱状图、背景、提示条等组件
    styles/            基础样式和 5 套风格的样式
```

## 参与贡献

Fork 后提 Pull Request，流程见 [CONTRIBUTING.md](CONTRIBUTING.md)；用 AI 编码助手改代码时，它会读 [AGENTS.md](AGENTS.md)。

## 调试

地址后面加参数：`#p=3` 直接打开第 4 页，`#still` 关闭动画，`#t=film` 指定风格，可以组合使用，例如 `#t=ink&p=10&still`。
