import { cpSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";

/**
 * 数据源目录：RECAP_DATA 指定；不指定时有 data/ 用 data/，否则用 examples/demo/。
 * 目录里的 recap.json 打包进页面，assets/ 原样发布（音乐等放这里）。
 */
const dataDir = resolve(__dirname, process.env.RECAP_DATA ?? (existsSync(resolve(__dirname, "data/recap.json")) ? "data" : "examples/demo"));
if (!existsSync(resolve(dataDir, "recap.json"))) {
  throw new Error(`${dataDir} 里没有 recap.json，先运行 npm run data（或 npm run demo）`);
}

// 2.0 的两套新风格还是独立的单页原型（prototypes/），构建时原样拷到 dist/v2/，预览和线上都能直接打开看
const copyPrototypes = (): Plugin => ({
  name: "copy-prototypes",
  apply: "build",
  closeBundle() {
    cpSync(resolve(__dirname, "prototypes"), resolve(__dirname, "dist/v2"), { recursive: true, filter: (src) => !src.endsWith(".md") });
  },
});

export default defineConfig({
  plugins: [copyPrototypes()],
  root: "web",
  base: "./",
  publicDir: resolve(dataDir, "assets"),
  resolve: { alias: { "@data": dataDir } },
  build: {
    outDir: "../dist",
    emptyOutDir: true,
    target: "es2020",
    assetsInlineLimit: 0,
  },
  server: { host: "127.0.0.1", port: 5173 },
});
