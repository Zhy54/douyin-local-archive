#!/usr/bin/env node
import * as esbuild from "esbuild"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"

const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8").replace(/\r\n/g, "\n").trim()
const pkg = JSON.parse(read("./package.json"))
const preact = JSON.parse(read("./node_modules/preact/package.json"))
const home = pkg.repository.url.replace(/\.git$/, "")
const watch = process.argv.includes("--watch")
const header = [
  "// ==UserScript==",
  "// @name            抖音作品归档助手",
  "// @namespace       " + home,
  "// @version         " + pkg.userscriptVersion,
  "// @description     在抖音网页版混选视频、图集和文章，按集序下载合集，按作者和日期整理到本地目录。",
  "// @author          Zhy54",
  "// @license         MIT",
  "// @homepageURL     " + home,
  "// @supportURL      " + home + "/issues",
  "// @match           https://*.douyin.com/*",
  "// @run-at          document-start",
  "// @noframes",
  "// @grant           GM_xmlhttpRequest",
  "// @grant           unsafeWindow",
  "// @connect         *",
  "// ==/UserScript==",
  "",
  "/*",
  "Source and build instructions: " + home,
  "Based on https://github.com/zhzLuke96/douyin-dl-user-js",
  read("./LICENSE"),
  "",
  "Bundled library: Preact " + preact.version + " (core, hooks and JSX runtime)",
  "https://github.com/preactjs/preact/tree/" + preact.version,
  read("./licenses/preact.txt"),
  "*/",
  "",
].join("\n")

// Build Preact's published source (including its JSX runtime) as a single readable,
// offline bundle. External updates must not replace a library inside a running page.
const preactSource = (entry) => fileURLToPath(new URL("./node_modules/preact/" + entry + "src/index.js", import.meta.url))
const config = {
  entryPoints: ["src/bootstrap.ts"],
  bundle: true,
  outfile: "script/douyin-local-archive.user.js",
  format: "iife",
  target: "es2020",
  banner: { js: header },
  keepNames: true,
  charset: "utf8",
  minify: false,
  alias: {
    "@": "./src",
    "preact/hooks": preactSource("hooks/"),
    "preact/jsx-runtime": preactSource("jsx-runtime/"),
    preact: preactSource(""),
  },
  define: { "process.env.NODE_ENV": JSON.stringify(watch ? "development" : "production") },
}

if (watch) {
  const ctx = await esbuild.context({ ...config, outfile: "dist/dev.user.js" })
  await ctx.watch()
} else {
  await esbuild.build(config)
  console.log(pkg.name, pkg.userscriptVersion, config.outfile)
}
