#!/usr/bin/env node
import * as esbuild from "esbuild"
import { copyFileSync, readFileSync, writeFileSync } from "node:fs"
import { fileURLToPath } from "node:url"

const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8").replace(/\r\n/g, "\n").trim()
const pkg = JSON.parse(read("./package.json"))
const preact = JSON.parse(read("./node_modules/preact/package.json"))
const home = pkg.repository.url.replace(/\.git$/, "")
const watch = process.argv.includes("--watch")
const stageBeta = process.argv.includes("--stage-beta")
const beta = pkg.userscriptVersion.match(/^(\d+\.\d+\.\d+\.\d+)-beta\.([1-9]\d*)$/)
if (!beta && !/^\d+\.\d+\.\d+\.\d+$/.test(pkg.userscriptVersion)) throw new Error("Invalid userscript version")
if (stageBeta && (!beta || watch)) throw new Error("Only a numbered Beta build may update the Beta channel")

// Keep the installation identity constant across Beta versions. Stable retains
// the update source chosen at installation (Greasy Fork or GitHub Releases).
const betaPath = "script/douyin-local-archive-beta"
const betaURL = `https://raw.githubusercontent.com/Zhy54/douyin-local-archive/beta/${betaPath}`
const metadata = [
  "// ==UserScript==",
  "// @name            抖音作品归档助手" + (beta ? " Beta" : ""),
  "// @namespace       " + home + (beta ? "/tree/beta" : ""),
  "// @version         " + pkg.userscriptVersion,
  "// @description     " + (beta ? `${beta[1]} Beta ${beta[2]} · ` : "") + "在抖音网页版混选视频、图集和文章，按集序下载合集，按作者和日期整理到本地目录。",
  "// @author          Zhy54",
  "// @license         MIT",
  "// @homepageURL     " + home + (beta ? "/tree/beta" : ""),
  "// @supportURL      " + home + "/issues",
  ...(beta ? ["// @updateURL       " + betaURL + ".meta.js", "// @downloadURL     " + betaURL + ".user.js"] : []),
  "// @match           https://*.douyin.com/*",
  "// @run-at          document-start",
  "// @noframes",
  "// @grant           GM_xmlhttpRequest",
  "// @grant           unsafeWindow",
  "// @connect         *",
  "// ==/UserScript==",
].join("\n")
const header = [
  metadata,
  "",
  "/*",
  "Source and build instructions: " + home + (beta ? "/tree/beta" : ""),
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
  outfile: beta ? `dist/douyin-local-archive-${pkg.userscriptVersion}.user.js` : "script/douyin-local-archive.user.js",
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
  if (stageBeta) {
    copyFileSync(config.outfile, betaPath + ".user.js")
    writeFileSync(betaPath + ".meta.js", metadata + "\n")
    console.log("Staged locally:", betaPath + ".user.js", betaPath + ".meta.js")
  }
}
