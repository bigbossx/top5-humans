# 怎么参与改这个项目

GitHub 上的「合并请求」叫 **Pull Request（PR）**，就是 GitLab 里的 MR。流程是：把仓库 **Fork** 到你自己的账号 → 在你自己的仓库里改 → 提一个 PR 回来 → 维护者看过后合并。合并之后几分钟内自动上线。

改代码可以交给 Codex，项目根目录的 `AGENTS.md` 写了它需要知道的一切，它会自己读。

## 第一次：Fork 和准备环境

1. 打开 https://github.com/bigbossx/top5-humans ，点右上角 **Fork** → **Create fork**。你的账号下会多出一个同名仓库。
2. 把你的 Fork clone 到电脑上（把 `你的用户名` 换掉）：

   ```bash
   git clone https://github.com/你的用户名/top5-humans.git
   cd top5-humans
   git remote add upstream https://github.com/bigbossx/top5-humans.git
   npm ci
   ```

   需要先装好 [Node.js 20+](https://nodejs.org/)。
3. 用 Codex 打开这个文件夹。

## 每次改动

1. **先同步最新代码**。在你的 Fork 页面点 **Sync fork** → **Update branch**，或者在本地运行：

   ```bash
   git checkout main
   git pull upstream main
   ```

2. **让 Codex 改**。直接说要改什么，最后加一句让它按规矩收尾，例如：

   > 把 11.15 那条故事的正文改成……
   > 改完按 AGENTS.md 的要求自检，新建一个分支提交，推到我的 Fork（origin），然后告诉我怎么开 PR。

   想自己动手的话，命令是这样的：

   ```bash
   git checkout -b content/fix-story-1115   # 新建分支，名字随意但要说明改了什么
   npm run dev                              # 本地预览 http://127.0.0.1:5173
   npm run build                            # 确认能构建
   git add -A
   git commit -m "chore(data): update the 11.15 story"
   git push -u origin content/fix-story-1115
   ```

3. **开 PR**。推送后打开你的 Fork 页面，会出现黄色提示条 **Compare & pull request**，点它：
   - 确认上方是 `bigbossx/top5-humans` 的 `main` ← 你的分支；
   - 标题写清楚改了什么，描述里说为什么改、怎么验证的，有视觉改动就附截图（写明是哪套风格）；
   - 点 **Create pull request**。

   如果装了 GitHub CLI（`gh`），也可以让 Codex 直接运行 `gh pr create --repo bigbossx/top5-humans --base main`。

4. **把 PR 链接发到群里**，等维护者看。要改的话在同一个分支上继续提交、推送，PR 会自动更新，不用重新开。

## 注意

- 不要提交任何人的真实姓名、聊天原文；新增、删除故事这类需要重新统计数据的改动，只改 `data/profile.json`，在 PR 里写明「需要重新生成数据」。具体规则见 `AGENTS.md`。
- PR 合并后会自动上线，所以 PR 里附的截图很重要，方便在合并前确认效果。
