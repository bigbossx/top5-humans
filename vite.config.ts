import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vite";

/**
 * 数据源目录：RECAP_DATA 指定；不指定时有 data/ 用 data/，否则用 examples/demo/。
 * 目录里的 recap.json 打包进页面，assets/ 原样发布（音乐等放这里）。
 */
const dataDir = resolve(__dirname, process.env.RECAP_DATA ?? (existsSync(resolve(__dirname, "data/recap.json")) ? "data" : "examples/demo"));
if (!existsSync(resolve(dataDir, "recap.json"))) {
  throw new Error(`${dataDir} 里没有 recap.json，先运行 npm run data（或 npm run demo）`);
}

export default defineConfig({
  root: "web",
  base: "./",
  publicDir: resolve(dataDir, "assets"),
  resolve: { alias: { "@data": dataDir } },
  build: {
    outDir: "../dist",
    emptyOutDir: true,
    target: "es2020",
    assetsInlineLimit: 0,
    // 两个入口：正式的翻页版，和「穿越这一年」原型
    rollupOptions: { input: { main: resolve(__dirname, "web/index.html"), tunnel: resolve(__dirname, "web/tunnel.html"), play: resolve(__dirname, "web/play.html") } },
  },
  server: { host: "127.0.0.1", port: 5173 },
});
