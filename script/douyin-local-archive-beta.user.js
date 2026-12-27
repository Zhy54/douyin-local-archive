// ==UserScript==
// @name            抖音作品归档助手 Beta
// @namespace       https://github.com/Zhy54/douyin-local-archive/tree/beta
// @version         1.5.15.14-beta.3
// @description     1.5.15.14 Beta 3 · 在抖音网页版混选视频、图集和文章，按集序下载合集，按作者和日期整理到本地目录。
// @author          Zhy54
// @license         MIT
// @homepageURL     https://github.com/Zhy54/douyin-local-archive/tree/beta
// @supportURL      https://github.com/Zhy54/douyin-local-archive/issues
// @updateURL       https://raw.githubusercontent.com/Zhy54/douyin-local-archive/beta/script/douyin-local-archive-beta.meta.js
// @downloadURL     https://raw.githubusercontent.com/Zhy54/douyin-local-archive/beta/script/douyin-local-archive-beta.user.js
// @match           https://*.douyin.com/*
// @run-at          document-start
// @noframes
// @grant           GM_xmlhttpRequest
// @grant           unsafeWindow
// @connect         *
// ==/UserScript==

/*
Source and build instructions: https://github.com/Zhy54/douyin-local-archive/tree/beta
Based on https://github.com/zhzLuke96/douyin-dl-user-js
MIT License

Copyright (c) 2024 len

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

Bundled library: Preact 10.28.2 (core, hooks and JSX runtime)
https://github.com/preactjs/preact/tree/10.28.2
The MIT License (MIT)

Copyright (c) 2015-present Jason Miller

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/

"use strict";
(() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __name = (target2, value) => __defProp(target2, "name", { value, configurable: true });
  var __esm = (fn, res, err) => function __init() {
    if (err) throw err[0];
    try {
      return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
    } catch (e) {
      throw err = [e], e;
    }
  };
  var __export = (target2, all) => {
    for (var name in all)
      __defProp(target2, name, { get: all[name], enumerable: true });
  };

  // src/core/XhrInterceptor.ts
  var _XhrInterceptor, XhrInterceptor;
  var init_XhrInterceptor = __esm({
    "src/core/XhrInterceptor.ts"() {
      "use strict";
      _XhrInterceptor = class _XhrInterceptor {
        constructor() {
          /** 存储注册的回调函数 */
          this.listeners = [];
          this.isHooked = false;
          this.win = typeof unsafeWindow !== "undefined" ? unsafeWindow : window;
          this.originalXhrOpen = this.win.XMLHttpRequest.prototype.open;
          this.originalXhrSend = this.win.XMLHttpRequest.prototype.send;
        }
        /**
         * 启动拦截
         */
        start() {
          if (this.isHooked) return;
          const _this = this;
          const XHR = this.win.XMLHttpRequest;
          const urls2 = /* @__PURE__ */ new WeakMap();
          const observers = /* @__PURE__ */ new WeakMap();
          XHR.prototype.open = function(method, url, ...args) {
            const previous = observers.get(this);
            if (previous) this.removeEventListener("load", previous);
            urls2.set(this, String(url));
            return _this.originalXhrOpen.apply(this, [method, url, ...args]);
          };
          XHR.prototype.send = function(...args) {
            const url = urls2.get(this);
            if (url) {
              const matches2 = _this.listeners.filter((l) => _this._matchUrl(url, l.rule)).map((l) => ({ listener: l, context: l.capture?.(url) }));
              if (matches2.length) {
                const handle = /* @__PURE__ */ __name(() => {
                  let parsedData = null;
                  try {
                    if (this.responseType === "" || this.responseType === "text") {
                      parsedData = JSON.parse(this.responseText);
                    } else if (this.responseType === "json") {
                      parsedData = this.response;
                    }
                  } catch {
                  }
                  for (const { listener, context } of matches2) listener.callback(parsedData, this.response, this, args, context);
                }, "handle");
                observers.set(this, handle);
                this.addEventListener("load", handle, { once: true });
              }
            }
            return _this.originalXhrSend.apply(this, args);
          };
          this.isHooked = true;
        }
        /**
         * 注册拦截规则
         */
        on(rule, callback, capture) {
          this.listeners.push({ rule, callback, capture });
        }
        /**
         * 内部方法：匹配 URL
         */
        _matchUrl(url, rule) {
          if (typeof rule === "function") return rule(url);
          if (rule instanceof RegExp) return rule.test(url);
          return url.includes(rule);
        }
      };
      __name(_XhrInterceptor, "XhrInterceptor");
      XhrInterceptor = _XhrInterceptor;
    }
  });

  // src/utils/string.ts
  function plainName(value) {
    return value.normalize("NFC").replace(/[0-9#*]\uFE0F?\u20E3/gu, "_").replace(/[\uFE0E\uFE0F\u20E3]|[^\p{L}\p{M}\p{N} _-]/gu, "_").replace(/_+/g, "_");
  }
  function getReplacementChar(value) {
    if (typeof value !== "string" || value.length !== 1) return "_";
    if (/[\\/:*?"<>|\x00-\x1f\x7f]/.test(value)) return "_";
    return value;
  }
  function getMaxLength(value) {
    if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return DEFAULT_MAX_LENGTH;
    return Math.floor(value);
  }
  function truncateUtf16(value, maxLength) {
    if (value.length <= maxLength) return value;
    let result = "";
    for (const char of value) {
      if (result.length + char.length > maxLength) break;
      result += char;
    }
    return result;
  }
  function escapeRegExp(value) {
    let result = "";
    for (const char of value) {
      if ("\\^$.*+?()[]{}|".includes(char)) result += "\\";
      result += char;
    }
    return result;
  }
  function cleanSegment(value, options3) {
    let clean = value.replace(ILLEGAL_FILENAME_CHARS, options3.replacementChar);
    if (options3.replaceDots) clean = clean.replace(/\./g, options3.replacementChar);
    clean = clean.trim().replace(/^\.+/, "").replace(/[.\s]+$/, "");
    if (!clean || clean === "." || clean === "..") clean = DEFAULT_FALLBACK;
    if (options3.allowReserved && RESERVED_NAMES.test(clean)) clean = options3.replacementChar + clean;
    clean = clean.replace(new RegExp(`${escapeRegExp(options3.replacementChar)}{2,}`, "g"), options3.replacementChar);
    clean = truncateUtf16(clean, options3.maxLength);
    if (!clean) clean = truncateUtf16(DEFAULT_FALLBACK, options3.maxLength);
    return clean;
  }
  function normalizeOptions(options3) {
    return {
      replacementChar: getReplacementChar(options3.replacementChar),
      maxLength: getMaxLength(options3.maxLength)
    };
  }
  function normalizeFilename(name, options3 = {}) {
    const { replacementChar, maxLength } = normalizeOptions(options3);
    const raw = typeof name === "string" ? name : "";
    const lastDotIndex = raw.lastIndexOf(".");
    const possibleExt = lastDotIndex > 0 && lastDotIndex < raw.length - 1 ? raw.slice(lastDotIndex + 1) : "";
    const hasExtension = /[^\s.]/.test(possibleExt);
    const rawBase = hasExtension ? raw.slice(0, lastDotIndex) : raw;
    const rawExt = hasExtension ? possibleExt : "";
    const cleanExt = rawExt ? cleanSegment(rawExt, { replacementChar, replaceDots: false, allowReserved: false, maxLength }) : "";
    const cleanBase = cleanSegment(rawBase, {
      replacementChar,
      replaceDots: false,
      allowReserved: true,
      maxLength: Math.max(1, maxLength - (cleanExt ? cleanExt.length + 1 : 0))
    });
    if (!cleanBase && !cleanExt) return DEFAULT_FALLBACK;
    if (!cleanExt) return cleanBase;
    if (!cleanBase) return "." + cleanExt;
    return `${cleanBase}.${cleanExt}`;
  }
  function normalizeBasename(name, options3 = {}) {
    const { replacementChar, maxLength } = normalizeOptions(options3);
    const raw = typeof name === "string" ? name : "";
    return cleanSegment(raw, { replacementChar, replaceDots: true, allowReserved: true, maxLength });
  }
  function normalizePathSegment(name, options3 = {}) {
    const { replacementChar, maxLength } = normalizeOptions(options3);
    const raw = typeof name === "string" ? name : "";
    return cleanSegment(raw, { replacementChar, replaceDots: false, allowReserved: true, maxLength });
  }
  function isProfilePagePath(pathname = location.pathname) {
    const segments = pathname.split("/").filter(Boolean);
    return segments.length === 2 && segments[0] === "user";
  }
  var ILLEGAL_FILENAME_CHARS, RESERVED_NAMES, DEFAULT_MAX_LENGTH, DEFAULT_FALLBACK;
  var init_string = __esm({
    "src/utils/string.ts"() {
      "use strict";
      __name(plainName, "plainName");
      ILLEGAL_FILENAME_CHARS = /[\\/:*?"<>|\x00-\x1f\x7f]/g;
      RESERVED_NAMES = /^(CON|PRN|AUX|NUL|COM[0-9]|LPT[0-9])(\..*)?$/i;
      DEFAULT_MAX_LENGTH = 255;
      DEFAULT_FALLBACK = "file";
      __name(getReplacementChar, "getReplacementChar");
      __name(getMaxLength, "getMaxLength");
      __name(truncateUtf16, "truncateUtf16");
      __name(escapeRegExp, "escapeRegExp");
      __name(cleanSegment, "cleanSegment");
      __name(normalizeOptions, "normalizeOptions");
      __name(normalizeFilename, "normalizeFilename");
      __name(normalizeBasename, "normalizeBasename");
      __name(normalizePathSegment, "normalizePathSegment");
      __name(isProfilePagePath, "isProfilePagePath");
    }
  });

  // src/handlers/article/Article.ts
  function articleId(link) {
    try {
      const url = new URL(link);
      if (url.origin === "https://www.douyin.com" && !url.username && !url.password) return url.pathname.match(/^\/article\/([1-9]\d{0,29})\/?$/)?.[1];
    } catch {
    }
  }
  function isArticle(media) {
    return media?.awemeType === 163 || /^[1-9]\d{0,29}$/.test(media?.articleInfo?.articleId ?? "");
  }
  function articleLinks(input) {
    const ids = /* @__PURE__ */ new Set();
    let invalid = 0;
    for (const line of input.split(/\s+/).filter(Boolean)) {
      const id = articleId(line);
      if (id) ids.add(id);
      else invalid++;
    }
    return { ids: [...ids], invalid };
  }
  function optionsFor(value) {
    const codec = value?.codec === "original" || value?.codec === "jpg" ? value.codec : "webp";
    const quality = Number.isInteger(value?.quality) ? Math.min(100, Math.max(10, Number(value?.quality))) : 80;
    const edge = value?.edge && Object.prototype.hasOwnProperty.call(edges, value.edge) ? value.edge : "default";
    return { codec, quality, edge };
  }
  function articleMedia(w) {
    if (!w?.aweme_id) return w;
    const a = w.article_info, author = w.author, stats = w.statistics;
    return {
      awemeId: w.aweme_id,
      awemeType: w.aweme_type,
      desc: w.desc,
      createTime: w.create_time,
      isPrivate: w.status?.is_private || Number(w.status?.private_status) > 0,
      articleInfo: a && { articleId: a.article_id, articleTitle: a.article_title, hasMore: a.has_more, articleContent: a.article_content, feData: a.fe_data },
      authorInfo: author && { nickname: author.nickname, uid: author.uid, secUid: author.sec_uid, uniqueId: author.unique_id, shortId: author.short_id },
      stats: stats && { diggCount: stats.digg_count, collectCount: stats.collect_count, commentCount: stats.comment_count, shareCount: stats.share_count },
      textExtra: w.text_extra?.map?.((x) => ({ hashtagName: x?.hashtag_name }))
    };
  }
  function decode(value) {
    if (typeof value !== "string") return value;
    try {
      return JSON.parse(value);
    } catch {
      throw new Error("文章内容解析失败。");
    }
  }
  function allowedPicture(value) {
    if (typeof value !== "string") return false;
    try {
      const u = new URL(value);
      return u.protocol === "https:" && !u.port && !u.username && !u.password && /(^|\.)(douyinpic\.com|douyin\.com|byteimg\.com|pstatp\.com|bytedance\.com)$/i.test(u.hostname);
    } catch {
      return false;
    }
  }
  function parseArticle(id, media) {
    const a = media?.articleInfo;
    if (!/^[1-9]\d{0,29}$/.test(id) || media?.awemeId !== id || a?.articleId !== id) throw new Error("文章编号与作品不符。");
    if (media.isPrivate) throw new Error("当前文章不可下载。");
    const title = singleLine(a.articleTitle), author = singleLine(media.authorInfo?.nickname);
    const date = new Date(Number(media.createTime) * 1e3 + 8 * 36e5);
    if (!author || !title || !(Number(media.createTime) > 0) || !Number.isFinite(date.getTime())) throw new Error("文章标题、作者或发布时间不完整。");
    const md = decode(a.articleContent)?.markdown, fe = decode(a.feData);
    if (a.hasMore !== false || typeof md !== "string" || !md.trim()) throw new Error("文章正文尚未完整加载。");
    const list = fe?.image_list ?? fe?.imageList ?? [];
    const count = fe?.image_length ?? fe?.imageLength;
    if (!Array.isArray(list) || count !== list.length) throw new Error("文章配图清单不完整。");
    const body = md.replace(/\r\n?/g, "\n").replace(/^\n+|\n+$/g, "");
    const imagesByUrl = /* @__PURE__ */ new Map();
    for (let i = list.length - 1; i >= 0; i--) {
      const row = list[i];
      const url = row?.markdown_url ?? row?.markdownUrl;
      if (typeof url !== "string" || !url) throw new Error("文章配图清单不完整。");
      const matches2 = imagesByUrl.get(url);
      if (matches2) matches2.push(row);
      else imagesByUrl.set(url, [row]);
    }
    const text2 = [], figures = [];
    let offset = 0;
    const pattern = /!\[([^\]\n]*)\]\((https:\/\/[^\s]+?)(?:\s+width=(\d+)\s+height=(\d+))?\)/g;
    for (const match of body.matchAll(pattern)) {
      const row = imagesByUrl.get(match[2])?.pop();
      if (!row) throw new Error("第 " + (figures.length + 1) + " 张配图与清单不符。");
      const urls2 = [
        ...new Set(
          [row.resize_url ?? row.resizeUrl, row.high_image_url ?? row.highImageUrl, row.origin_image_url ?? row.originImageUrl, row.same_url ?? row.sameUrl, match[2]].filter(
            allowedPicture
          )
        )
      ];
      if (!urls2.length) throw new Error("文章图片地址无效。");
      figures.push({ alt: singleLine(match[1]) || "配图 " + String(figures.length + 1).padStart(2, "0"), urls: urls2, width: Number(match[3] || 0), height: Number(match[4] || 0) });
      text2.push(body.slice(offset, match.index));
      offset = match.index + match[0].length;
    }
    text2.push(body.slice(offset));
    if (figures.length !== count || text2.some(
      (s3) => /!\[[^\n]*?\](?:\(|\[)|<\s*\/?\s*(?:img|iframe|script|style|object|embed|link|video|audio|svg|form|base|meta)\b|[?&](?:x-signature|token|x-expires)=|\]\(\s*(?:javascript|data|file):/i.test(
        s3
      )
    ))
      throw new Error("正文仍有未核对的外部内容，未保存。");
    return { id, title, author, stamp: date.toISOString().slice(0, 19).replace("T", " "), media, text: text2, figures };
  }
  function articleStem(doc, plain, prefix = "") {
    const safe = /* @__PURE__ */ __name((s3) => (plain ? plainName(s3) : s3).replace(/[^\p{L}\p{N}\p{M}，、。！×_-]+/gu, "_").replace(/_+/g, "_").replace(/^_+|_+$/g, ""), "safe");
    const name = Array.from(safe(doc.author)).slice(0, 18).join("") || "作者";
    return normalizeBasename(prefix + name + "_" + BigInt(doc.id).toString(36) + "_" + (safe(doc.title) || "文章"), { maxLength: 64 }).replace(/_+$/, "");
  }
  function markdown(doc, stem, files) {
    if (files.length !== doc.figures.length) throw new Error("配图尚未全部保存。");
    const header = "# " + escapeText(doc.title) + "\n\n" + escapeText(doc.author) + "　·　" + doc.stamp + "（北京时间）　·　[抖音原文](" + articleUrl(doc.id) + ")\n\n---\n\n";
    return header + doc.text.map((chunk, i) => chunk + (i < files.length ? "![" + escapeText(doc.figures[i].alt) + "](./" + stem + "/" + files[i] + ")" : "")).join("") + "\n";
  }
  var articleUrl, defaults, edges, singleLine, escapeText;
  var init_Article = __esm({
    "src/handlers/article/Article.ts"() {
      "use strict";
      init_string();
      __name(articleId, "articleId");
      __name(isArticle, "isArticle");
      __name(articleLinks, "articleLinks");
      articleUrl = /* @__PURE__ */ __name((id) => "https://www.douyin.com/article/" + id, "articleUrl");
      defaults = { codec: "webp", quality: 80, edge: "default" };
      edges = { default: "保留尺寸", "2k_max": "2048", "1k_max": "1024", "960_max": "960", "640_max": "640", "512_max": "512" };
      __name(optionsFor, "optionsFor");
      __name(articleMedia, "articleMedia");
      __name(decode, "decode");
      __name(allowedPicture, "allowedPicture");
      singleLine = /* @__PURE__ */ __name((s3) => typeof s3 === "string" ? s3.trim().replace(/[\r\n]+/g, " ") : "", "singleLine");
      escapeText = /* @__PURE__ */ __name((s3) => s3.replace(/[\\\x60*_[\]<>|]/g, "\\$&"), "escapeText");
      __name(parseArticle, "parseArticle");
      __name(articleStem, "articleStem");
      __name(markdown, "markdown");
    }
  });

  // src/handlers/collection/Collection.ts
  function isId(value) {
    return typeof value === "string" && /^[1-9]\d{0,29}$/.test(value);
  }
  function rawVideo(v) {
    if (!v) return void 0;
    const convert = /* @__PURE__ */ __name((row) => {
      const addresses = urls(row.play_addr?.url_list);
      return {
        playApi: addresses[0],
        playAddr: addresses.map((src) => ({ src })),
        width: row.width ?? row.play_addr?.width,
        height: row.height ?? row.play_addr?.height,
        dataSize: row.play_addr?.data_size,
        duration: row.duration,
        isH265: row.is_h265,
        format: row.format,
        gearName: row.gear_name,
        bitRate: row.bit_rate
      };
    }, "convert");
    return {
      ...convert(v),
      bitRateList: Array.isArray(v.bit_rate) ? v.bit_rate.filter(Boolean).map(convert) : [],
      playApiH265: urls(v.play_addr_h265?.url_list)[0],
      originCoverUrlList: urls(v.origin_cover?.url_list)
    };
  }
  function rawMedia(w) {
    if (isArticle({ articleInfo: { articleId: w.article_info?.article_id }, awemeType: w.aweme_type })) return articleMedia(w);
    const a = w.author || {}, s3 = w.statistics || {};
    return {
      awemeId: w.aweme_id,
      desc: w.desc || "",
      createTime: w.create_time,
      authorUserId: a.uid,
      authorInfo: { uid: a.uid, secUid: a.sec_uid, nickname: a.nickname, uniqueId: a.unique_id, shortId: a.short_id },
      textExtra: Array.isArray(w.text_extra) ? w.text_extra.map((t) => ({ hashtagName: t?.hashtag_name })) : [],
      music: w.music && { title: w.music.title, musicName: w.music.title, author: w.music.author },
      shareInfo: { shareUrl: w.share_url },
      stats: { diggCount: s3.digg_count, commentCount: s3.comment_count, collectCount: s3.collect_count, shareCount: s3.share_count },
      images: Array.isArray(w.images) ? w.images.map((i) => ({
        urlList: urls(i?.url_list),
        downloadUrlList: urls(i?.download_url_list),
        width: i?.width,
        height: i?.height,
        video: rawVideo(i?.video)
      })) : [],
      video: rawVideo(w.video)
    };
  }
  function hasVideo(v) {
    return !!(v?.playApi || v?.playApiH265 || v?.playAddr?.some?.((a) => a?.src) || v?.bitRateList?.some?.((br) => br?.format !== "dash" && (br?.playApi || br?.playAddr?.some?.((a) => a?.src))));
  }
  function episode(w) {
    if (!w || typeof w !== "object") return;
    const raw = typeof w.aweme_id !== "undefined";
    const id = raw ? w.aweme_id : w.awemeId;
    const m = raw ? w.mix_info : w.mixInfo;
    const mixId = raw ? m?.mix_id : m?.mixId;
    const index = positive(raw ? m?.statis?.current_episode : m?.currentEpisode);
    if (!isId(id) || !isId(mixId) || !index) return;
    const name = raw ? m.mix_name : m.mixName;
    const total = positive(raw ? m.statis?.updated_to_episode : m.totalEpisode);
    const media = raw ? rawMedia(w) : w;
    const album = Array.isArray(media.images) && media.images.length > 0;
    const available = isArticle(media) ? !media.articleInfo?.articleId || media.articleInfo.articleId === id : album ? media.images.every((i) => i && (i.urlList?.some(Boolean) || i.downloadUrlList?.some(Boolean) || hasVideo(i.video)) && (!i.video || hasVideo(i.video))) : (w.aweme_type ?? w.awemeType) !== 68 && hasVideo(media.video);
    return {
      id,
      mixId,
      index,
      total,
      name: typeof name === "string" ? name.trim() : "",
      media: available && media.authorInfo && !media.isPrivate && !w.status?.is_private ? media : void 0
    };
  }
  function parsePage(kind, mixId, body) {
    if (!isId(mixId) || body?.status_code !== 0 || !Array.isArray(body.aweme_list) || !body.aweme_list.length) throw new Error("未收到可核对的合集列表，请确认页面已正常加载。");
    let mapping = body.item_id_to_episode;
    if (typeof mapping === "string" && mapping) {
      try {
        mapping = JSON.parse(mapping);
      } catch {
        throw new Error("合集集序映射无法解析。");
      }
    }
    const items = body.aweme_list.map((work) => {
      const item = episode(work);
      if (!item || item.mixId !== mixId || mapping && mapping[item.id] != null && positive(mapping[item.id]) !== item.index) throw new Error("合集编号或集序不一致，已忽略本页。");
      return item;
    });
    return { kind, mixId, items, last: body.has_more === 0 || body.has_more === false, next: positive(kind === "series" ? body.max_cursor : body.cursor) };
  }
  function interval(a, b) {
    return a === b ? String(a) : a + "–" + b;
  }
  function selectEpisodes(input, rows) {
    const ranges = input.trim().split(/[,，、\s]+/).map((part) => {
      const match = part.match(/^(\d+)(?:[-–~至](\d+))?$/);
      const start = positive(match?.[1]), end = positive(match?.[2] ?? match?.[1]);
      if (!start || !end || start > end) throw new Error("请填写正序集数，例如 1-4、7、10-12。");
      return { start, end };
    });
    return rows.filter((w) => w.media && ranges.some((r) => w.index >= r.start && w.index <= r.end));
  }
  var positive, urls, _Collection, Collection;
  var init_Collection = __esm({
    "src/handlers/collection/Collection.ts"() {
      "use strict";
      init_Article();
      __name(isId, "isId");
      positive = /* @__PURE__ */ __name((n) => {
        const x = typeof n === "string" && /^\d+$/.test(n) ? Number(n) : n;
        return typeof x === "number" && Number.isSafeInteger(x) && x > 0 ? x : void 0;
      }, "positive");
      urls = /* @__PURE__ */ __name((list) => Array.isArray(list) ? list.filter((url) => typeof url === "string" && /^(?:https?:)?\/\//i.test(url)) : [], "urls");
      __name(rawVideo, "rawVideo");
      __name(rawMedia, "rawMedia");
      __name(hasVideo, "hasVideo");
      __name(episode, "episode");
      __name(parsePage, "parsePage");
      __name(interval, "interval");
      _Collection = class _Collection {
        constructor(current2) {
          this.tail = false;
          this.conflict = "";
          this.entries = /* @__PURE__ */ new Map();
          this.positions = /* @__PURE__ */ new Map();
          this.revision = 0;
          this.mixId = current2.mixId;
          this.name = current2.name;
          this.merge([current2], false);
        }
        // Check a whole page before admitting any of it. A later page can overlap a prior one.
        merge(items, last) {
          if (this.conflict || !items.length || items.some((w) => w.mixId !== this.mixId)) return false;
          let total = this.total;
          const page = /* @__PURE__ */ new Map(), ids = /* @__PURE__ */ new Map();
          for (const item of items) {
            const known = page.get(item.index) ?? this.entries.get(item.index);
            const at = ids.get(item.id) ?? this.positions.get(item.id);
            total ?? (total = item.total);
            if (known && known.id !== item.id || at && at !== item.index || item.total && total !== item.total || total && item.index > total) {
              this.conflict = "合集中出现不同的集序、作品编号或末集，请刷新后重新核对。";
              this.revision++;
              return false;
            }
            page.set(item.index, item);
            ids.set(item.id, item.index);
          }
          if (total && !this.total && [...this.entries.keys(), ...page.keys()].some((index) => index > total)) {
            this.conflict = "末集与已识别的集序不符，请刷新后重新核对。";
            this.revision++;
            return false;
          }
          const before = this.revision;
          if (total !== this.total) {
            this.total = total;
            this.revision++;
          }
          for (const item of page.values()) {
            const prior = this.entries.get(item.index);
            if (!prior || !prior.media && item.media) {
              this.entries.set(item.index, item);
              this.positions.set(item.id, item.index);
              this.revision++;
            }
            if (!this.name && item.name) {
              this.name = item.name;
              this.revision++;
            }
          }
          if (last && total && page.has(total) && !this.tail) {
            this.tail = true;
            this.revision++;
          }
          return before !== this.revision;
        }
        get rows() {
          return [...this.entries.values()].sort((a, b) => a.index - b.index);
        }
        get complete() {
          return !!this.total && this.tail && this.entries.size === this.total && !this.conflict;
        }
        get missing() {
          const spans = [];
          let next = 1;
          for (const { index } of this.rows) {
            if (index > next) spans.push(interval(next, index - 1));
            next = index + 1;
          }
          if (this.total && next <= this.total) spans.push(interval(next, this.total));
          return spans.join("、");
        }
      };
      __name(_Collection, "Collection");
      Collection = _Collection;
      __name(selectEpisodes, "selectEpisodes");
    }
  });

  // src/handlers/collection/CollectionDOM.ts
  function visible(el) {
    return el.offsetWidth > 0 && el.offsetHeight > 0 && getComputedStyle(el).visibility !== "hidden";
  }
  function fiberOf(el) {
    if (!el) return;
    const key2 = Object.keys(el).find((k) => k.startsWith("__reactFiber$"));
    return key2 && el[key2];
  }
  function props(el, limit, stop) {
    const result = [];
    for (let f = fiberOf(el), n = 0; f && n < limit && (!stop || f.stateNode !== stop); f = f.return, n++) {
      if (f.memoizedProps) result.push(f.memoizedProps);
    }
    return result;
  }
  function activeId(url) {
    const work = url.pathname.match(/^\/(?:note|video|article)\/(\d+)\/?$/)?.[1];
    const id = work ?? (/^\/user\/[^/]+\/?$/.test(url.pathname) ? url.searchParams.get("modal_id") : void 0);
    return isId(id) ? id : void 0;
  }
  function current(propsList, id) {
    for (const p of propsList) {
      for (const w of [p.awemeInfo, p.itemInfo?.awemeInfo, p.itemInfo, p.item, p.value?.awemeInfo]) {
        if (w?.awemeId === id && w.mixInfo?.mixId) {
          const result = episode(w);
          if (result) return result;
        }
      }
    }
  }
  function readCollection(id, full) {
    const profile = location.pathname.startsWith("/user/");
    const active = [...document.querySelectorAll('[data-e2e="feed-active-video"]')].filter(visible);
    const owner = active.find((node) => node.getAttribute("data-e2e-vid") === id);
    if ((profile || active.length) && !owner) return;
    const roots = [...(owner ?? document).querySelectorAll(selector)].filter(visible);
    let head = owner && current(props(owner, 18), id);
    if (!head && owner) {
      for (const e of [...owner.querySelectorAll('[data-e2e="video-info"],[data-e2e="video-desc"],[data-e2e*="play"],[data-e2e*="author"],video')].slice(0, 20)) {
        head = current(props(e, 18, owner.parentElement), id);
        if (head) break;
      }
    }
    for (const root of roots) {
      const parents = props(root, 6);
      const anchor = current(parents, id);
      if (!anchor || head && head.mixId !== anchor.mixId) continue;
      const series = root.getAttribute("data-e2e") === "aweme-mix";
      const data = parents.find((p) => series ? Array.isArray(p.videoList) : p.mixId && p.awemeInfo);
      if (data?.mixId && data.mixId !== anchor.mixId) continue;
      const links = root.querySelectorAll('a[href*="/collection/"]');
      if ([...links].some((a) => a.pathname.split("/")[2] !== anchor.mixId)) continue;
      const rows = [];
      let mismatch = false;
      if (full) {
        const videoList = /* @__PURE__ */ new Map();
        if (series) {
          for (const w of data?.videoList ?? []) if (w?.awemeId) videoList.set(w.awemeId, w);
        }
        for (const row of root.querySelectorAll("ul > li")) {
          if (row.closest(selector) !== root) continue;
          const links2 = [...row.querySelectorAll("a[href]")].map((a) => a.pathname.match(/^\/(?:note|video|article)\/(\d+)\/?$/)?.[1]).filter(isId);
          const title = row.querySelector("h3");
          const key2 = fiberOf(row)?.key;
          const index = title?.textContent?.trim().match(/^第\s*(\d+)\s*集/)?.[1];
          const local = props(row, 4, row.parentElement).find((p) => p.itemInfo)?.itemInfo;
          const child = props(title, 6, row).find((p) => p.awemeInfo?.awemeId)?.awemeInfo;
          const w = episode(series ? videoList.get(links2[0]) : local?.awemeInfo ?? local ?? child);
          if (!w) continue;
          if (w.mixId !== anchor.mixId || links2.some((l) => l !== w.id) || isId(key2) && key2.length >= 16 && key2 !== w.id || index && Number(index) !== w.index || child && child.awemeId !== w.id) {
            mismatch = true;
            continue;
          }
          rows.push(w);
        }
      }
      if (!anchor.name)
        anchor.name = root.querySelector("h2,h4")?.textContent?.trim().replace(/^合集\s*·\s*/, "") ?? "";
      return {
        head: anchor,
        kind: series ? "series" : "mix",
        rows,
        last: full && (data?.hasMore === 0 || data?.hasMore === false || !series && root.textContent?.includes("暂时没有更多视频") === true),
        mismatch
      };
    }
    if (head) return { head, kind: "mix", rows: [], last: false, mismatch: false };
  }
  var selector;
  var init_CollectionDOM = __esm({
    "src/handlers/collection/CollectionDOM.ts"() {
      "use strict";
      init_Collection();
      selector = '#related-card-list-container.mixDetail,[data-e2e="aweme-mix"]';
      __name(visible, "visible");
      __name(fiberOf, "fiberOf");
      __name(props, "props");
      __name(activeId, "activeId");
      __name(current, "current");
      __name(readCollection, "readCollection");
    }
  });

  // src/handlers/collection/CollectionObserver.ts
  function source(url) {
    if (!url.includes("/mix/aweme/") && !url.includes("/series/aweme/")) return;
    try {
      const u = new URL(url, location.href);
      if (u.origin !== location.origin) return;
      const kind = u.pathname === paths.mix ? "mix" : u.pathname === paths.series ? "series" : null;
      if (!kind) return;
      const p = u.searchParams;
      const mixId = p.get(kind + "_id");
      if (!isId(mixId)) return;
      const count = Number(p.get("count"));
      const aid = p.get("aid") || "";
      return {
        kind,
        mixId,
        count: Number.isInteger(count) && count > 0 && count <= 30 ? count : 6,
        aid: /^\d{1,8}$/.test(aid) ? aid : void 0,
        platform: p.get("device_platform") === "webapp" ? "webapp" : void 0
      };
    } catch {
      return;
    }
  }
  async function fromFirst(list, src, signal, changed) {
    if (src.mixId !== list.mixId || list.conflict) throw new Error("当前合集已变更。");
    let cursor = 0;
    const seen = /* @__PURE__ */ new Set();
    const pageWindow = typeof unsafeWindow !== "undefined" ? unsafeWindow : window;
    for (let i = 0; i < 300; i++) {
      signal.throwIfAborted();
      const u = new URL(paths[src.kind], location.origin);
      u.searchParams.set(src.kind + "_id", list.mixId);
      u.searchParams.set("cursor", String(cursor));
      u.searchParams.set("count", String(src.count));
      if (src.kind === "series") u.searchParams.set("pull_type", "2");
      if (src.aid) u.searchParams.set("aid", src.aid);
      if (src.platform) u.searchParams.set("device_platform", src.platform);
      const timeout = new AbortController();
      const timer = setTimeout(() => timeout.abort(), 15e3);
      const cancel = /* @__PURE__ */ __name(() => timeout.abort(), "cancel");
      signal.addEventListener("abort", cancel, { once: true });
      let page;
      try {
        const res = await pageWindow.fetch(u.href, { credentials: "same-origin", redirect: "error", signal: timeout.signal });
        if (!res.ok) throw new Error("页面未允许加载合集（" + res.status + "），请在原页面确认访问状态。");
        const data = await res.json().catch(() => null);
        page = parsePage(src.kind, list.mixId, data);
      } finally {
        clearTimeout(timer);
        signal.removeEventListener("abort", cancel);
      }
      signal.throwIfAborted();
      if (i === 0 && !page.items.some((w) => w.index === 1)) throw new Error("页面没有返回第 1 集，已保留原清单。");
      if (page.items.every((row) => seen.has(row.id))) throw new Error("页面重复返回同一段，已停止补齐。");
      for (const row of page.items) seen.add(row.id);
      list.merge(page.items, page.last);
      changed();
      if (list.conflict) throw new Error(list.conflict);
      if (page.last || list.complete && list.rows.every((w) => w.media)) return;
      if (!page.next || page.next <= cursor) throw new Error("分页游标未前进，已停止补齐。");
      cursor = page.next;
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    throw new Error("本次翻页已达到上限，已保留当前清单。");
  }
  var paths, _CollectionObserver, CollectionObserver, collections;
  var init_CollectionObserver = __esm({
    "src/handlers/collection/CollectionObserver.ts"() {
      "use strict";
      init_XhrInterceptor();
      init_Collection();
      init_CollectionDOM();
      paths = { mix: "/aweme/v1/web/mix/aweme/", series: "/aweme/v1/web/series/aweme/" };
      __name(source, "source");
      __name(fromFirst, "fromFirst");
      _CollectionObserver = class _CollectionObserver {
        constructor() {
          this.route = "";
          this.generation = 0;
          this.pending = /* @__PURE__ */ new Map();
          this.lastRevision = -1;
          this.notify = /* @__PURE__ */ __name(() => {
          }, "notify");
          this.expanded = false;
          this.loading = false;
          this.message = "";
        }
        syncRoute() {
          const id = activeId(new URL(location.href));
          const route = id ? location.pathname + "/" + id : "";
          if (route !== this.route) {
            this.route = route;
            this.reset();
          }
          return id;
        }
        reset() {
          this.generation++;
          this.abort?.abort();
          this.abort = void 0;
          this.pending.clear();
          this.paging = void 0;
          this.loading = false;
          this.message = "";
          this.list = void 0;
        }
        listen() {
          const hook = new XhrInterceptor();
          const capture = /* @__PURE__ */ __name((url) => {
            const id = this.syncRoute();
            return id ? { src: source(url), generation: this.generation } : null;
          }, "capture");
          hook.on(
            (url) => !!source(url),
            (data, _body, xhr, _args, token) => {
              if (!token?.src || xhr.status !== 200 || !this.syncRoute() || token.generation !== this.generation) return;
              const src = token.src;
              if (this.list && src.mixId !== this.list.mixId) return;
              try {
                const page = parsePage(src.kind, src.mixId, data);
                const queue = this.pending.get(src.mixId) ?? [];
                if (queue.length === 12) queue.shift();
                queue.push({ src, page });
                this.pending.set(src.mixId, queue);
                if (this.pending.size > 4) this.pending.delete([...this.pending.keys()][0]);
                this.scan();
              } catch {
                if (this.list?.mixId === src.mixId) {
                  this.message = "有一页未通过合集核对，已忽略。";
                  this.notify();
                }
              }
            },
            capture
          );
          hook.start();
          const win = typeof unsafeWindow === "undefined" ? window : unsafeWindow;
          win.navigation?.addEventListener("currententrychange", () => this.syncRoute());
        }
        start(notify) {
          this.notify = notify;
          this.lastList = void 0;
          this.lastRevision = -1;
          this.scan();
          window.setInterval(() => {
            if (!document.hidden) this.scan();
          }, 1200);
          window.addEventListener("pageshow", () => this.scan());
        }
        scan() {
          const id = this.syncRoute();
          const found = id ? readCollection(id, this.expanded) : void 0;
          if (!found) {
            if (this.list) this.reset();
          } else {
            if (this.list && this.list.mixId !== found.head.mixId) this.reset();
            const list = this.list ?? (this.list = new Collection(found.head));
            list.merge([found.head], false);
            if (found.mismatch) {
              this.message = "列表行与作品数据不一致，请刷新页面后核对。";
              if (!list.conflict) {
                list.conflict = this.message;
                list.revision++;
              }
            } else list.merge(found.rows, found.last);
            this.paging ?? (this.paging = { kind: found.kind, mixId: list.mixId, count: 6 });
            for (const item of this.pending.get(list.mixId) ?? []) {
              this.paging = item.src;
              list.merge(item.page.items, item.page.last);
            }
            this.pending.clear();
          }
          if (this.list !== this.lastList || (this.list?.revision ?? -1) !== this.lastRevision) {
            this.lastList = this.list;
            this.lastRevision = this.list?.revision ?? -1;
            this.notify();
          }
          return this.list;
        }
        stop() {
          this.abort?.abort();
        }
        async fill() {
          const list = this.scan();
          if (!list || !this.paging || list.conflict || this.loading) return;
          const request2 = this.abort = new AbortController();
          this.loading = true;
          this.message = "";
          this.notify();
          try {
            await fromFirst(list, this.paging, request2.signal, () => {
              this.syncRoute();
              if (this.list === list) this.notify();
            });
            if (this.list === list && !list.complete) this.message = "已到本次列表末页，仍有集数待核对。";
          } catch (error) {
            if (this.list === list)
              this.message = request2.signal.aborted ? "已停止补齐。" : error instanceof TypeError ? "合集加载受限，请在原页面查看首集或手动加载。" : String(error.message);
          } finally {
            if (this.abort === request2) {
              this.loading = false;
              this.abort = void 0;
              this.notify();
            }
          }
        }
      };
      __name(_CollectionObserver, "CollectionObserver");
      CollectionObserver = _CollectionObserver;
      collections = new CollectionObserver();
    }
  });

  // node_modules/.pnpm/preact@10.28.2/node_modules/preact/src/constants.js
  var MODE_HYDRATE, MODE_SUSPENDED, INSERT_VNODE, MATCHED, RESET_MODE, SVG_NAMESPACE, XHTML_NAMESPACE, MATH_NAMESPACE, NULL, UNDEFINED, EMPTY_OBJ, EMPTY_ARR, IS_NON_DIMENSIONAL;
  var init_constants = __esm({
    "node_modules/.pnpm/preact@10.28.2/node_modules/preact/src/constants.js"() {
      MODE_HYDRATE = 1 << 5;
      MODE_SUSPENDED = 1 << 7;
      INSERT_VNODE = 1 << 2;
      MATCHED = 1 << 1;
      RESET_MODE = ~(MODE_HYDRATE | MODE_SUSPENDED);
      SVG_NAMESPACE = "http://www.w3.org/2000/svg";
      XHTML_NAMESPACE = "http://www.w3.org/1999/xhtml";
      MATH_NAMESPACE = "http://www.w3.org/1998/Math/MathML";
      NULL = null;
      UNDEFINED = void 0;
      EMPTY_OBJ = /** @type {any} */
      {};
      EMPTY_ARR = [];
      IS_NON_DIMENSIONAL = /acit|ex(?:s|g|n|p|$)|rph|grid|ows|mnc|ntw|ine[ch]|zoo|^ord|itera/i;
    }
  });

  // node_modules/.pnpm/preact@10.28.2/node_modules/preact/src/util.js
  function assign(obj, props2) {
    for (let i in props2) obj[i] = props2[i];
    return (
      /** @type {O & P} */
      obj
    );
  }
  function removeNode(node) {
    if (node && node.parentNode) node.parentNode.removeChild(node);
  }
  var isArray, slice;
  var init_util = __esm({
    "node_modules/.pnpm/preact@10.28.2/node_modules/preact/src/util.js"() {
      init_constants();
      isArray = Array.isArray;
      __name(assign, "assign");
      __name(removeNode, "removeNode");
      slice = EMPTY_ARR.slice;
    }
  });

  // node_modules/.pnpm/preact@10.28.2/node_modules/preact/src/diff/catch-error.js
  function _catchError(error, vnode, oldVNode, errorInfo) {
    let component, ctor, handled;
    for (; vnode = vnode._parent; ) {
      if ((component = vnode._component) && !component._processingException) {
        try {
          ctor = component.constructor;
          if (ctor && ctor.getDerivedStateFromError != NULL) {
            component.setState(ctor.getDerivedStateFromError(error));
            handled = component._dirty;
          }
          if (component.componentDidCatch != NULL) {
            component.componentDidCatch(error, errorInfo || {});
            handled = component._dirty;
          }
          if (handled) {
            return component._pendingError = component;
          }
        } catch (e) {
          error = e;
        }
      }
    }
    throw error;
  }
  var init_catch_error = __esm({
    "node_modules/.pnpm/preact@10.28.2/node_modules/preact/src/diff/catch-error.js"() {
      init_constants();
      __name(_catchError, "_catchError");
    }
  });

  // node_modules/.pnpm/preact@10.28.2/node_modules/preact/src/options.js
  var options, options_default;
  var init_options = __esm({
    "node_modules/.pnpm/preact@10.28.2/node_modules/preact/src/options.js"() {
      init_catch_error();
      options = {
        _catchError
      };
      options_default = options;
    }
  });

  // node_modules/.pnpm/preact@10.28.2/node_modules/preact/src/create-element.js
  function createElement(type, props2, children) {
    let normalizedProps = {}, key2, ref, i;
    for (i in props2) {
      if (i == "key") key2 = props2[i];
      else if (i == "ref") ref = props2[i];
      else normalizedProps[i] = props2[i];
    }
    if (arguments.length > 2) {
      normalizedProps.children = arguments.length > 3 ? slice.call(arguments, 2) : children;
    }
    if (typeof type == "function" && type.defaultProps != NULL) {
      for (i in type.defaultProps) {
        if (normalizedProps[i] === UNDEFINED) {
          normalizedProps[i] = type.defaultProps[i];
        }
      }
    }
    return createVNode(type, normalizedProps, key2, ref, NULL);
  }
  function createVNode(type, props2, key2, ref, original) {
    const vnode = {
      type,
      props: props2,
      key: key2,
      ref,
      _children: NULL,
      _parent: NULL,
      _depth: 0,
      _dom: NULL,
      _component: NULL,
      constructor: UNDEFINED,
      _original: original == NULL ? ++vnodeId : original,
      _index: -1,
      _flags: 0
    };
    if (original == NULL && options_default.vnode != NULL) options_default.vnode(vnode);
    return vnode;
  }
  function Fragment(props2) {
    return props2.children;
  }
  var vnodeId;
  var init_create_element = __esm({
    "node_modules/.pnpm/preact@10.28.2/node_modules/preact/src/create-element.js"() {
      init_util();
      init_options();
      init_constants();
      vnodeId = 0;
      __name(createElement, "createElement");
      __name(createVNode, "createVNode");
      __name(Fragment, "Fragment");
    }
  });

  // node_modules/.pnpm/preact@10.28.2/node_modules/preact/src/component.js
  function BaseComponent(props2, context) {
    this.props = props2;
    this.context = context;
  }
  function getDomSibling(vnode, childIndex) {
    if (childIndex == NULL) {
      return vnode._parent ? getDomSibling(vnode._parent, vnode._index + 1) : NULL;
    }
    let sibling;
    for (; childIndex < vnode._children.length; childIndex++) {
      sibling = vnode._children[childIndex];
      if (sibling != NULL && sibling._dom != NULL) {
        return sibling._dom;
      }
    }
    return typeof vnode.type == "function" ? getDomSibling(vnode) : NULL;
  }
  function renderComponent(component) {
    let oldVNode = component._vnode, oldDom = oldVNode._dom, commitQueue = [], refQueue = [];
    if (component._parentDom) {
      const newVNode = assign({}, oldVNode);
      newVNode._original = oldVNode._original + 1;
      if (options_default.vnode) options_default.vnode(newVNode);
      diff(
        component._parentDom,
        newVNode,
        oldVNode,
        component._globalContext,
        component._parentDom.namespaceURI,
        oldVNode._flags & MODE_HYDRATE ? [oldDom] : NULL,
        commitQueue,
        oldDom == NULL ? getDomSibling(oldVNode) : oldDom,
        !!(oldVNode._flags & MODE_HYDRATE),
        refQueue
      );
      newVNode._original = oldVNode._original;
      newVNode._parent._children[newVNode._index] = newVNode;
      commitRoot(commitQueue, newVNode, refQueue);
      oldVNode._dom = oldVNode._parent = null;
      if (newVNode._dom != oldDom) {
        updateParentDomPointers(newVNode);
      }
    }
  }
  function updateParentDomPointers(vnode) {
    if ((vnode = vnode._parent) != NULL && vnode._component != NULL) {
      vnode._dom = vnode._component.base = NULL;
      for (let i = 0; i < vnode._children.length; i++) {
        let child = vnode._children[i];
        if (child != NULL && child._dom != NULL) {
          vnode._dom = vnode._component.base = child._dom;
          break;
        }
      }
      return updateParentDomPointers(vnode);
    }
  }
  function enqueueRender(c2) {
    if (!c2._dirty && (c2._dirty = true) && rerenderQueue.push(c2) && !process._rerenderCount++ || prevDebounce != options_default.debounceRendering) {
      prevDebounce = options_default.debounceRendering;
      (prevDebounce || defer)(process);
    }
  }
  function process() {
    let c2, l = 1;
    while (rerenderQueue.length) {
      if (rerenderQueue.length > l) {
        rerenderQueue.sort(depthSort);
      }
      c2 = rerenderQueue.shift();
      l = rerenderQueue.length;
      if (c2._dirty) {
        renderComponent(c2);
      }
    }
    process._rerenderCount = 0;
  }
  var rerenderQueue, prevDebounce, defer, depthSort;
  var init_component = __esm({
    "node_modules/.pnpm/preact@10.28.2/node_modules/preact/src/component.js"() {
      init_util();
      init_diff();
      init_options();
      init_create_element();
      init_constants();
      __name(BaseComponent, "BaseComponent");
      BaseComponent.prototype.setState = function(update, callback) {
        let s3;
        if (this._nextState != NULL && this._nextState != this.state) {
          s3 = this._nextState;
        } else {
          s3 = this._nextState = assign({}, this.state);
        }
        if (typeof update == "function") {
          update = update(assign({}, s3), this.props);
        }
        if (update) {
          assign(s3, update);
        }
        if (update == NULL) return;
        if (this._vnode) {
          if (callback) {
            this._stateCallbacks.push(callback);
          }
          enqueueRender(this);
        }
      };
      BaseComponent.prototype.forceUpdate = function(callback) {
        if (this._vnode) {
          this._force = true;
          if (callback) this._renderCallbacks.push(callback);
          enqueueRender(this);
        }
      };
      BaseComponent.prototype.render = Fragment;
      __name(getDomSibling, "getDomSibling");
      __name(renderComponent, "renderComponent");
      __name(updateParentDomPointers, "updateParentDomPointers");
      rerenderQueue = [];
      defer = typeof Promise == "function" ? Promise.prototype.then.bind(Promise.resolve()) : setTimeout;
      __name(enqueueRender, "enqueueRender");
      depthSort = /* @__PURE__ */ __name((a, b) => a._vnode._depth - b._vnode._depth, "depthSort");
      __name(process, "process");
      process._rerenderCount = 0;
    }
  });

  // node_modules/.pnpm/preact@10.28.2/node_modules/preact/src/diff/children.js
  function diffChildren(parentDom, renderResult, newParentVNode, oldParentVNode, globalContext, namespace, excessDomChildren, commitQueue, oldDom, isHydrating, refQueue) {
    let i, oldVNode, childVNode, newDom, firstChildDom;
    let oldChildren = oldParentVNode && oldParentVNode._children || EMPTY_ARR;
    let newChildrenLength = renderResult.length;
    oldDom = constructNewChildrenArray(
      newParentVNode,
      renderResult,
      oldChildren,
      oldDom,
      newChildrenLength
    );
    for (i = 0; i < newChildrenLength; i++) {
      childVNode = newParentVNode._children[i];
      if (childVNode == NULL) continue;
      if (childVNode._index == -1) {
        oldVNode = EMPTY_OBJ;
      } else {
        oldVNode = oldChildren[childVNode._index] || EMPTY_OBJ;
      }
      childVNode._index = i;
      let result = diff(
        parentDom,
        childVNode,
        oldVNode,
        globalContext,
        namespace,
        excessDomChildren,
        commitQueue,
        oldDom,
        isHydrating,
        refQueue
      );
      newDom = childVNode._dom;
      if (childVNode.ref && oldVNode.ref != childVNode.ref) {
        if (oldVNode.ref) {
          applyRef(oldVNode.ref, NULL, childVNode);
        }
        refQueue.push(
          childVNode.ref,
          childVNode._component || newDom,
          childVNode
        );
      }
      if (firstChildDom == NULL && newDom != NULL) {
        firstChildDom = newDom;
      }
      let shouldPlace = !!(childVNode._flags & INSERT_VNODE);
      if (shouldPlace || oldVNode._children === childVNode._children) {
        oldDom = insert(childVNode, oldDom, parentDom, shouldPlace);
      } else if (typeof childVNode.type == "function" && result !== UNDEFINED) {
        oldDom = result;
      } else if (newDom) {
        oldDom = newDom.nextSibling;
      }
      childVNode._flags &= ~(INSERT_VNODE | MATCHED);
    }
    newParentVNode._dom = firstChildDom;
    return oldDom;
  }
  function constructNewChildrenArray(newParentVNode, renderResult, oldChildren, oldDom, newChildrenLength) {
    let i;
    let childVNode;
    let oldVNode;
    let oldChildrenLength = oldChildren.length, remainingOldChildren = oldChildrenLength;
    let skew = 0;
    newParentVNode._children = new Array(newChildrenLength);
    for (i = 0; i < newChildrenLength; i++) {
      childVNode = renderResult[i];
      if (childVNode == NULL || typeof childVNode == "boolean" || typeof childVNode == "function") {
        newParentVNode._children[i] = NULL;
        continue;
      } else if (typeof childVNode == "string" || typeof childVNode == "number" || // eslint-disable-next-line valid-typeof
      typeof childVNode == "bigint" || childVNode.constructor == String) {
        childVNode = newParentVNode._children[i] = createVNode(
          NULL,
          childVNode,
          NULL,
          NULL,
          NULL
        );
      } else if (isArray(childVNode)) {
        childVNode = newParentVNode._children[i] = createVNode(
          Fragment,
          { children: childVNode },
          NULL,
          NULL,
          NULL
        );
      } else if (childVNode.constructor === UNDEFINED && childVNode._depth > 0) {
        childVNode = newParentVNode._children[i] = createVNode(
          childVNode.type,
          childVNode.props,
          childVNode.key,
          childVNode.ref ? childVNode.ref : NULL,
          childVNode._original
        );
      } else {
        newParentVNode._children[i] = childVNode;
      }
      const skewedIndex = i + skew;
      childVNode._parent = newParentVNode;
      childVNode._depth = newParentVNode._depth + 1;
      const matchingIndex = childVNode._index = findMatchingIndex(
        childVNode,
        oldChildren,
        skewedIndex,
        remainingOldChildren
      );
      oldVNode = NULL;
      if (matchingIndex != -1) {
        oldVNode = oldChildren[matchingIndex];
        remainingOldChildren--;
        if (oldVNode) {
          oldVNode._flags |= MATCHED;
        }
      }
      const isMounting = oldVNode == NULL || oldVNode._original == NULL;
      if (isMounting) {
        if (matchingIndex == -1) {
          if (newChildrenLength > oldChildrenLength) {
            skew--;
          } else if (newChildrenLength < oldChildrenLength) {
            skew++;
          }
        }
        if (typeof childVNode.type != "function") {
          childVNode._flags |= INSERT_VNODE;
        }
      } else if (matchingIndex != skewedIndex) {
        if (matchingIndex == skewedIndex - 1) {
          skew--;
        } else if (matchingIndex == skewedIndex + 1) {
          skew++;
        } else {
          if (matchingIndex > skewedIndex) {
            skew--;
          } else {
            skew++;
          }
          childVNode._flags |= INSERT_VNODE;
        }
      }
    }
    if (remainingOldChildren) {
      for (i = 0; i < oldChildrenLength; i++) {
        oldVNode = oldChildren[i];
        if (oldVNode != NULL && (oldVNode._flags & MATCHED) == 0) {
          if (oldVNode._dom == oldDom) {
            oldDom = getDomSibling(oldVNode);
          }
          unmount(oldVNode, oldVNode);
        }
      }
    }
    return oldDom;
  }
  function insert(parentVNode, oldDom, parentDom, shouldPlace) {
    if (typeof parentVNode.type == "function") {
      let children = parentVNode._children;
      for (let i = 0; children && i < children.length; i++) {
        if (children[i]) {
          children[i]._parent = parentVNode;
          oldDom = insert(children[i], oldDom, parentDom, shouldPlace);
        }
      }
      return oldDom;
    } else if (parentVNode._dom != oldDom) {
      if (shouldPlace) {
        if (oldDom && parentVNode.type && !oldDom.parentNode) {
          oldDom = getDomSibling(parentVNode);
        }
        parentDom.insertBefore(parentVNode._dom, oldDom || NULL);
      }
      oldDom = parentVNode._dom;
    }
    do {
      oldDom = oldDom && oldDom.nextSibling;
    } while (oldDom != NULL && oldDom.nodeType == 8);
    return oldDom;
  }
  function findMatchingIndex(childVNode, oldChildren, skewedIndex, remainingOldChildren) {
    const key2 = childVNode.key;
    const type = childVNode.type;
    let oldVNode = oldChildren[skewedIndex];
    const matched = oldVNode != NULL && (oldVNode._flags & MATCHED) == 0;
    let shouldSearch = (
      // (typeof type != 'function' || type === Fragment || key) &&
      remainingOldChildren > (matched ? 1 : 0)
    );
    if (oldVNode === NULL && key2 == null || matched && key2 == oldVNode.key && type == oldVNode.type) {
      return skewedIndex;
    } else if (shouldSearch) {
      let x = skewedIndex - 1;
      let y = skewedIndex + 1;
      while (x >= 0 || y < oldChildren.length) {
        const childIndex = x >= 0 ? x-- : y++;
        oldVNode = oldChildren[childIndex];
        if (oldVNode != NULL && (oldVNode._flags & MATCHED) == 0 && key2 == oldVNode.key && type == oldVNode.type) {
          return childIndex;
        }
      }
    }
    return -1;
  }
  var init_children = __esm({
    "node_modules/.pnpm/preact@10.28.2/node_modules/preact/src/diff/children.js"() {
      init_diff();
      init_create_element();
      init_constants();
      init_util();
      init_component();
      __name(diffChildren, "diffChildren");
      __name(constructNewChildrenArray, "constructNewChildrenArray");
      __name(insert, "insert");
      __name(findMatchingIndex, "findMatchingIndex");
    }
  });

  // node_modules/.pnpm/preact@10.28.2/node_modules/preact/src/diff/props.js
  function setStyle(style, key2, value) {
    if (key2[0] == "-") {
      style.setProperty(key2, value == NULL ? "" : value);
    } else if (value == NULL) {
      style[key2] = "";
    } else if (typeof value != "number" || IS_NON_DIMENSIONAL.test(key2)) {
      style[key2] = value;
    } else {
      style[key2] = value + "px";
    }
  }
  function setProperty(dom, name, value, oldValue, namespace) {
    let useCapture;
    o: if (name == "style") {
      if (typeof value == "string") {
        dom.style.cssText = value;
      } else {
        if (typeof oldValue == "string") {
          dom.style.cssText = oldValue = "";
        }
        if (oldValue) {
          for (name in oldValue) {
            if (!(value && name in value)) {
              setStyle(dom.style, name, "");
            }
          }
        }
        if (value) {
          for (name in value) {
            if (!oldValue || value[name] != oldValue[name]) {
              setStyle(dom.style, name, value[name]);
            }
          }
        }
      }
    } else if (name[0] == "o" && name[1] == "n") {
      useCapture = name != (name = name.replace(CAPTURE_REGEX, "$1"));
      const lowerCaseName = name.toLowerCase();
      if (lowerCaseName in dom || name == "onFocusOut" || name == "onFocusIn")
        name = lowerCaseName.slice(2);
      else name = name.slice(2);
      if (!dom._listeners) dom._listeners = {};
      dom._listeners[name + useCapture] = value;
      if (value) {
        if (!oldValue) {
          value._attached = eventClock;
          dom.addEventListener(
            name,
            useCapture ? eventProxyCapture : eventProxy,
            useCapture
          );
        } else {
          value._attached = oldValue._attached;
        }
      } else {
        dom.removeEventListener(
          name,
          useCapture ? eventProxyCapture : eventProxy,
          useCapture
        );
      }
    } else {
      if (namespace == SVG_NAMESPACE) {
        name = name.replace(/xlink(H|:h)/, "h").replace(/sName$/, "s");
      } else if (name != "width" && name != "height" && name != "href" && name != "list" && name != "form" && // Default value in browsers is `-1` and an empty string is
      // cast to `0` instead
      name != "tabIndex" && name != "download" && name != "rowSpan" && name != "colSpan" && name != "role" && name != "popover" && name in dom) {
        try {
          dom[name] = value == NULL ? "" : value;
          break o;
        } catch (e) {
        }
      }
      if (typeof value == "function") {
      } else if (value != NULL && (value !== false || name[4] == "-")) {
        dom.setAttribute(name, name == "popover" && value == true ? "" : value);
      } else {
        dom.removeAttribute(name);
      }
    }
  }
  function createEventProxy(useCapture) {
    return function(e) {
      if (this._listeners) {
        const eventHandler = this._listeners[e.type + useCapture];
        if (e._dispatched == NULL) {
          e._dispatched = eventClock++;
        } else if (e._dispatched < eventHandler._attached) {
          return;
        }
        return eventHandler(options_default.event ? options_default.event(e) : e);
      }
    };
  }
  var CAPTURE_REGEX, eventClock, eventProxy, eventProxyCapture;
  var init_props = __esm({
    "node_modules/.pnpm/preact@10.28.2/node_modules/preact/src/diff/props.js"() {
      init_constants();
      init_options();
      __name(setStyle, "setStyle");
      CAPTURE_REGEX = /(PointerCapture)$|Capture$/i;
      eventClock = 0;
      __name(setProperty, "setProperty");
      __name(createEventProxy, "createEventProxy");
      eventProxy = createEventProxy(false);
      eventProxyCapture = createEventProxy(true);
    }
  });

  // node_modules/.pnpm/preact@10.28.2/node_modules/preact/src/diff/index.js
  function diff(parentDom, newVNode, oldVNode, globalContext, namespace, excessDomChildren, commitQueue, oldDom, isHydrating, refQueue) {
    let tmp, newType = newVNode.type;
    if (newVNode.constructor !== UNDEFINED) return NULL;
    if (oldVNode._flags & MODE_SUSPENDED) {
      isHydrating = !!(oldVNode._flags & MODE_HYDRATE);
      oldDom = newVNode._dom = oldVNode._dom;
      excessDomChildren = [oldDom];
    }
    if (tmp = options_default._diff) tmp(newVNode);
    outer: if (typeof newType == "function") {
      try {
        let c2, isNew, oldProps, oldState, snapshot, clearProcessingException;
        let newProps = newVNode.props;
        const isClassComponent = "prototype" in newType && newType.prototype.render;
        tmp = newType.contextType;
        let provider = tmp && globalContext[tmp._id];
        let componentContext = tmp ? provider ? provider.props.value : tmp._defaultValue : globalContext;
        if (oldVNode._component) {
          c2 = newVNode._component = oldVNode._component;
          clearProcessingException = c2._processingException = c2._pendingError;
        } else {
          if (isClassComponent) {
            newVNode._component = c2 = new newType(newProps, componentContext);
          } else {
            newVNode._component = c2 = new BaseComponent(
              newProps,
              componentContext
            );
            c2.constructor = newType;
            c2.render = doRender;
          }
          if (provider) provider.sub(c2);
          if (!c2.state) c2.state = {};
          c2._globalContext = globalContext;
          isNew = c2._dirty = true;
          c2._renderCallbacks = [];
          c2._stateCallbacks = [];
        }
        if (isClassComponent && c2._nextState == NULL) {
          c2._nextState = c2.state;
        }
        if (isClassComponent && newType.getDerivedStateFromProps != NULL) {
          if (c2._nextState == c2.state) {
            c2._nextState = assign({}, c2._nextState);
          }
          assign(
            c2._nextState,
            newType.getDerivedStateFromProps(newProps, c2._nextState)
          );
        }
        oldProps = c2.props;
        oldState = c2.state;
        c2._vnode = newVNode;
        if (isNew) {
          if (isClassComponent && newType.getDerivedStateFromProps == NULL && c2.componentWillMount != NULL) {
            c2.componentWillMount();
          }
          if (isClassComponent && c2.componentDidMount != NULL) {
            c2._renderCallbacks.push(c2.componentDidMount);
          }
        } else {
          if (isClassComponent && newType.getDerivedStateFromProps == NULL && newProps !== oldProps && c2.componentWillReceiveProps != NULL) {
            c2.componentWillReceiveProps(newProps, componentContext);
          }
          if (newVNode._original == oldVNode._original || !c2._force && c2.shouldComponentUpdate != NULL && c2.shouldComponentUpdate(
            newProps,
            c2._nextState,
            componentContext
          ) === false) {
            if (newVNode._original != oldVNode._original) {
              c2.props = newProps;
              c2.state = c2._nextState;
              c2._dirty = false;
            }
            newVNode._dom = oldVNode._dom;
            newVNode._children = oldVNode._children;
            newVNode._children.some((vnode) => {
              if (vnode) vnode._parent = newVNode;
            });
            for (let i = 0; i < c2._stateCallbacks.length; i++) {
              c2._renderCallbacks.push(c2._stateCallbacks[i]);
            }
            c2._stateCallbacks = [];
            if (c2._renderCallbacks.length) {
              commitQueue.push(c2);
            }
            break outer;
          }
          if (c2.componentWillUpdate != NULL) {
            c2.componentWillUpdate(newProps, c2._nextState, componentContext);
          }
          if (isClassComponent && c2.componentDidUpdate != NULL) {
            c2._renderCallbacks.push(() => {
              c2.componentDidUpdate(oldProps, oldState, snapshot);
            });
          }
        }
        c2.context = componentContext;
        c2.props = newProps;
        c2._parentDom = parentDom;
        c2._force = false;
        let renderHook = options_default._render, count = 0;
        if (isClassComponent) {
          c2.state = c2._nextState;
          c2._dirty = false;
          if (renderHook) renderHook(newVNode);
          tmp = c2.render(c2.props, c2.state, c2.context);
          for (let i = 0; i < c2._stateCallbacks.length; i++) {
            c2._renderCallbacks.push(c2._stateCallbacks[i]);
          }
          c2._stateCallbacks = [];
        } else {
          do {
            c2._dirty = false;
            if (renderHook) renderHook(newVNode);
            tmp = c2.render(c2.props, c2.state, c2.context);
            c2.state = c2._nextState;
          } while (c2._dirty && ++count < 25);
        }
        c2.state = c2._nextState;
        if (c2.getChildContext != NULL) {
          globalContext = assign(assign({}, globalContext), c2.getChildContext());
        }
        if (isClassComponent && !isNew && c2.getSnapshotBeforeUpdate != NULL) {
          snapshot = c2.getSnapshotBeforeUpdate(oldProps, oldState);
        }
        let isTopLevelFragment = tmp != NULL && tmp.type === Fragment && tmp.key == NULL;
        let renderResult = tmp;
        if (isTopLevelFragment) {
          renderResult = cloneNode(tmp.props.children);
        }
        oldDom = diffChildren(
          parentDom,
          isArray(renderResult) ? renderResult : [renderResult],
          newVNode,
          oldVNode,
          globalContext,
          namespace,
          excessDomChildren,
          commitQueue,
          oldDom,
          isHydrating,
          refQueue
        );
        c2.base = newVNode._dom;
        newVNode._flags &= RESET_MODE;
        if (c2._renderCallbacks.length) {
          commitQueue.push(c2);
        }
        if (clearProcessingException) {
          c2._pendingError = c2._processingException = NULL;
        }
      } catch (e) {
        newVNode._original = NULL;
        if (isHydrating || excessDomChildren != NULL) {
          if (e.then) {
            newVNode._flags |= isHydrating ? MODE_HYDRATE | MODE_SUSPENDED : MODE_SUSPENDED;
            while (oldDom && oldDom.nodeType == 8 && oldDom.nextSibling) {
              oldDom = oldDom.nextSibling;
            }
            excessDomChildren[excessDomChildren.indexOf(oldDom)] = NULL;
            newVNode._dom = oldDom;
          } else {
            for (let i = excessDomChildren.length; i--; ) {
              removeNode(excessDomChildren[i]);
            }
            markAsForce(newVNode);
          }
        } else {
          newVNode._dom = oldVNode._dom;
          newVNode._children = oldVNode._children;
          if (!e.then) markAsForce(newVNode);
        }
        options_default._catchError(e, newVNode, oldVNode);
      }
    } else if (excessDomChildren == NULL && newVNode._original == oldVNode._original) {
      newVNode._children = oldVNode._children;
      newVNode._dom = oldVNode._dom;
    } else {
      oldDom = newVNode._dom = diffElementNodes(
        oldVNode._dom,
        newVNode,
        oldVNode,
        globalContext,
        namespace,
        excessDomChildren,
        commitQueue,
        isHydrating,
        refQueue
      );
    }
    if (tmp = options_default.diffed) tmp(newVNode);
    return newVNode._flags & MODE_SUSPENDED ? void 0 : oldDom;
  }
  function markAsForce(vnode) {
    if (vnode && vnode._component) vnode._component._force = true;
    if (vnode && vnode._children) vnode._children.forEach(markAsForce);
  }
  function commitRoot(commitQueue, root, refQueue) {
    for (let i = 0; i < refQueue.length; i++) {
      applyRef(refQueue[i], refQueue[++i], refQueue[++i]);
    }
    if (options_default._commit) options_default._commit(root, commitQueue);
    commitQueue.some((c2) => {
      try {
        commitQueue = c2._renderCallbacks;
        c2._renderCallbacks = [];
        commitQueue.some((cb) => {
          cb.call(c2);
        });
      } catch (e) {
        options_default._catchError(e, c2._vnode);
      }
    });
  }
  function cloneNode(node) {
    if (typeof node != "object" || node == NULL || node._depth && node._depth > 0) {
      return node;
    }
    if (isArray(node)) {
      return node.map(cloneNode);
    }
    return assign({}, node);
  }
  function diffElementNodes(dom, newVNode, oldVNode, globalContext, namespace, excessDomChildren, commitQueue, isHydrating, refQueue) {
    let oldProps = oldVNode.props || EMPTY_OBJ;
    let newProps = newVNode.props;
    let nodeType = (
      /** @type {string} */
      newVNode.type
    );
    let i;
    let newHtml;
    let oldHtml;
    let newChildren;
    let value;
    let inputValue;
    let checked;
    if (nodeType == "svg") namespace = SVG_NAMESPACE;
    else if (nodeType == "math") namespace = MATH_NAMESPACE;
    else if (!namespace) namespace = XHTML_NAMESPACE;
    if (excessDomChildren != NULL) {
      for (i = 0; i < excessDomChildren.length; i++) {
        value = excessDomChildren[i];
        if (value && "setAttribute" in value == !!nodeType && (nodeType ? value.localName == nodeType : value.nodeType == 3)) {
          dom = value;
          excessDomChildren[i] = NULL;
          break;
        }
      }
    }
    if (dom == NULL) {
      if (nodeType == NULL) {
        return document.createTextNode(newProps);
      }
      dom = document.createElementNS(
        namespace,
        nodeType,
        newProps.is && newProps
      );
      if (isHydrating) {
        if (options_default._hydrationMismatch)
          options_default._hydrationMismatch(newVNode, excessDomChildren);
        isHydrating = false;
      }
      excessDomChildren = NULL;
    }
    if (nodeType == NULL) {
      if (oldProps !== newProps && (!isHydrating || dom.data != newProps)) {
        dom.data = newProps;
      }
    } else {
      excessDomChildren = excessDomChildren && slice.call(dom.childNodes);
      if (!isHydrating && excessDomChildren != NULL) {
        oldProps = {};
        for (i = 0; i < dom.attributes.length; i++) {
          value = dom.attributes[i];
          oldProps[value.name] = value.value;
        }
      }
      for (i in oldProps) {
        value = oldProps[i];
        if (i == "children") {
        } else if (i == "dangerouslySetInnerHTML") {
          oldHtml = value;
        } else if (!(i in newProps)) {
          if (i == "value" && "defaultValue" in newProps || i == "checked" && "defaultChecked" in newProps) {
            continue;
          }
          setProperty(dom, i, NULL, value, namespace);
        }
      }
      for (i in newProps) {
        value = newProps[i];
        if (i == "children") {
          newChildren = value;
        } else if (i == "dangerouslySetInnerHTML") {
          newHtml = value;
        } else if (i == "value") {
          inputValue = value;
        } else if (i == "checked") {
          checked = value;
        } else if ((!isHydrating || typeof value == "function") && oldProps[i] !== value) {
          setProperty(dom, i, value, oldProps[i], namespace);
        }
      }
      if (newHtml) {
        if (!isHydrating && (!oldHtml || newHtml.__html != oldHtml.__html && newHtml.__html != dom.innerHTML)) {
          dom.innerHTML = newHtml.__html;
        }
        newVNode._children = [];
      } else {
        if (oldHtml) dom.innerHTML = "";
        diffChildren(
          // @ts-expect-error
          newVNode.type == "template" ? dom.content : dom,
          isArray(newChildren) ? newChildren : [newChildren],
          newVNode,
          oldVNode,
          globalContext,
          nodeType == "foreignObject" ? XHTML_NAMESPACE : namespace,
          excessDomChildren,
          commitQueue,
          excessDomChildren ? excessDomChildren[0] : oldVNode._children && getDomSibling(oldVNode, 0),
          isHydrating,
          refQueue
        );
        if (excessDomChildren != NULL) {
          for (i = excessDomChildren.length; i--; ) {
            removeNode(excessDomChildren[i]);
          }
        }
      }
      if (!isHydrating) {
        i = "value";
        if (nodeType == "progress" && inputValue == NULL) {
          dom.removeAttribute("value");
        } else if (inputValue != UNDEFINED && // #2756 For the <progress>-element the initial value is 0,
        // despite the attribute not being present. When the attribute
        // is missing the progress bar is treated as indeterminate.
        // To fix that we'll always update it when it is 0 for progress elements
        (inputValue !== dom[i] || nodeType == "progress" && !inputValue || // This is only for IE 11 to fix <select> value not being updated.
        // To avoid a stale select value we need to set the option.value
        // again, which triggers IE11 to re-evaluate the select value
        nodeType == "option" && inputValue != oldProps[i])) {
          setProperty(dom, i, inputValue, oldProps[i], namespace);
        }
        i = "checked";
        if (checked != UNDEFINED && checked != dom[i]) {
          setProperty(dom, i, checked, oldProps[i], namespace);
        }
      }
    }
    return dom;
  }
  function applyRef(ref, value, vnode) {
    try {
      if (typeof ref == "function") {
        let hasRefUnmount = typeof ref._unmount == "function";
        if (hasRefUnmount) {
          ref._unmount();
        }
        if (!hasRefUnmount || value != NULL) {
          ref._unmount = ref(value);
        }
      } else ref.current = value;
    } catch (e) {
      options_default._catchError(e, vnode);
    }
  }
  function unmount(vnode, parentVNode, skipRemove) {
    let r;
    if (options_default.unmount) options_default.unmount(vnode);
    if (r = vnode.ref) {
      if (!r.current || r.current == vnode._dom) {
        applyRef(r, NULL, parentVNode);
      }
    }
    if ((r = vnode._component) != NULL) {
      if (r.componentWillUnmount) {
        try {
          r.componentWillUnmount();
        } catch (e) {
          options_default._catchError(e, parentVNode);
        }
      }
      r.base = r._parentDom = NULL;
    }
    if (r = vnode._children) {
      for (let i = 0; i < r.length; i++) {
        if (r[i]) {
          unmount(
            r[i],
            parentVNode,
            skipRemove || typeof vnode.type != "function"
          );
        }
      }
    }
    if (!skipRemove) {
      removeNode(vnode._dom);
    }
    vnode._component = vnode._parent = vnode._dom = UNDEFINED;
  }
  function doRender(props2, state, context) {
    return this.constructor(props2, context);
  }
  var init_diff = __esm({
    "node_modules/.pnpm/preact@10.28.2/node_modules/preact/src/diff/index.js"() {
      init_constants();
      init_component();
      init_create_element();
      init_children();
      init_props();
      init_util();
      init_options();
      __name(diff, "diff");
      __name(markAsForce, "markAsForce");
      __name(commitRoot, "commitRoot");
      __name(cloneNode, "cloneNode");
      __name(diffElementNodes, "diffElementNodes");
      __name(applyRef, "applyRef");
      __name(unmount, "unmount");
      __name(doRender, "doRender");
    }
  });

  // node_modules/.pnpm/preact@10.28.2/node_modules/preact/src/render.js
  function render(vnode, parentDom, replaceNode) {
    if (parentDom == document) {
      parentDom = document.documentElement;
    }
    if (options_default._root) options_default._root(vnode, parentDom);
    let isHydrating = typeof replaceNode == "function";
    let oldVNode = isHydrating ? NULL : replaceNode && replaceNode._children || parentDom._children;
    vnode = (!isHydrating && replaceNode || parentDom)._children = createElement(Fragment, NULL, [vnode]);
    let commitQueue = [], refQueue = [];
    diff(
      parentDom,
      // Determine the new vnode tree and store it on the DOM element on
      // our custom `_children` property.
      vnode,
      oldVNode || EMPTY_OBJ,
      EMPTY_OBJ,
      parentDom.namespaceURI,
      !isHydrating && replaceNode ? [replaceNode] : oldVNode ? NULL : parentDom.firstChild ? slice.call(parentDom.childNodes) : NULL,
      commitQueue,
      !isHydrating && replaceNode ? replaceNode : oldVNode ? oldVNode._dom : parentDom.firstChild,
      isHydrating,
      refQueue
    );
    commitRoot(commitQueue, vnode, refQueue);
  }
  var init_render = __esm({
    "node_modules/.pnpm/preact@10.28.2/node_modules/preact/src/render.js"() {
      init_constants();
      init_diff();
      init_create_element();
      init_options();
      init_util();
      __name(render, "render");
    }
  });

  // node_modules/.pnpm/preact@10.28.2/node_modules/preact/src/clone-element.js
  var init_clone_element = __esm({
    "node_modules/.pnpm/preact@10.28.2/node_modules/preact/src/clone-element.js"() {
      init_util();
      init_create_element();
      init_constants();
    }
  });

  // node_modules/.pnpm/preact@10.28.2/node_modules/preact/src/create-context.js
  var init_create_context = __esm({
    "node_modules/.pnpm/preact@10.28.2/node_modules/preact/src/create-context.js"() {
      init_component();
      init_constants();
    }
  });

  // node_modules/.pnpm/preact@10.28.2/node_modules/preact/src/index.js
  var init_src = __esm({
    "node_modules/.pnpm/preact@10.28.2/node_modules/preact/src/index.js"() {
      init_render();
      init_create_element();
      init_component();
      init_clone_element();
      init_create_context();
      init_children();
      init_options();
    }
  });

  // node_modules/.pnpm/preact@10.28.2/node_modules/preact/hooks/src/index.js
  function getHookState(index, type) {
    if (options2._hook) {
      options2._hook(currentComponent, index, currentHook || type);
    }
    currentHook = 0;
    const hooks = currentComponent.__hooks || (currentComponent.__hooks = {
      _list: [],
      _pendingEffects: []
    });
    if (index >= hooks._list.length) {
      hooks._list.push({});
    }
    return hooks._list[index];
  }
  function useState(initialState) {
    currentHook = 1;
    return useReducer(invokeOrReturn, initialState);
  }
  function useReducer(reducer, initialState, init) {
    const hookState = getHookState(currentIndex++, 2);
    hookState._reducer = reducer;
    if (!hookState._component) {
      hookState._value = [
        !init ? invokeOrReturn(void 0, initialState) : init(initialState),
        (action) => {
          const currentValue = hookState._nextValue ? hookState._nextValue[0] : hookState._value[0];
          const nextValue = hookState._reducer(currentValue, action);
          if (currentValue !== nextValue) {
            hookState._nextValue = [nextValue, hookState._value[1]];
            hookState._component.setState({});
          }
        }
      ];
      hookState._component = currentComponent;
      if (!currentComponent._hasScuFromHooks) {
        let updateHookState = function(p, s3, c2) {
          if (!hookState._component.__hooks) return true;
          const isStateHook = /* @__PURE__ */ __name((x) => !!x._component, "isStateHook");
          const stateHooks = hookState._component.__hooks._list.filter(isStateHook);
          const allHooksEmpty = stateHooks.every((x) => !x._nextValue);
          if (allHooksEmpty) {
            return prevScu ? prevScu.call(this, p, s3, c2) : true;
          }
          let shouldUpdate = hookState._component.props !== p;
          stateHooks.forEach((hookItem) => {
            if (hookItem._nextValue) {
              const currentValue = hookItem._value[0];
              hookItem._value = hookItem._nextValue;
              hookItem._nextValue = void 0;
              if (currentValue !== hookItem._value[0]) shouldUpdate = true;
            }
          });
          return prevScu ? prevScu.call(this, p, s3, c2) || shouldUpdate : shouldUpdate;
        };
        __name(updateHookState, "updateHookState");
        currentComponent._hasScuFromHooks = true;
        let prevScu = currentComponent.shouldComponentUpdate;
        const prevCWU = currentComponent.componentWillUpdate;
        currentComponent.componentWillUpdate = function(p, s3, c2) {
          if (this._force) {
            let tmp = prevScu;
            prevScu = void 0;
            updateHookState(p, s3, c2);
            prevScu = tmp;
          }
          if (prevCWU) prevCWU.call(this, p, s3, c2);
        };
        currentComponent.shouldComponentUpdate = updateHookState;
      }
    }
    return hookState._nextValue || hookState._value;
  }
  function useEffect(callback, args) {
    const state = getHookState(currentIndex++, 3);
    if (!options2._skipEffects && argsChanged(state._args, args)) {
      state._value = callback;
      state._pendingArgs = args;
      currentComponent.__hooks._pendingEffects.push(state);
    }
  }
  function useRef(initialValue) {
    currentHook = 5;
    return useMemo(() => ({ current: initialValue }), []);
  }
  function useMemo(factory, args) {
    const state = getHookState(currentIndex++, 7);
    if (argsChanged(state._args, args)) {
      state._value = factory();
      state._args = args;
      state._factory = factory;
    }
    return state._value;
  }
  function useCallback(callback, args) {
    currentHook = 8;
    return useMemo(() => callback, args);
  }
  function flushAfterPaintEffects() {
    let component;
    while (component = afterPaintEffects.shift()) {
      if (!component._parentDom || !component.__hooks) continue;
      try {
        component.__hooks._pendingEffects.forEach(invokeCleanup);
        component.__hooks._pendingEffects.forEach(invokeEffect);
        component.__hooks._pendingEffects = [];
      } catch (e) {
        component.__hooks._pendingEffects = [];
        options2._catchError(e, component._vnode);
      }
    }
  }
  function afterNextFrame(callback) {
    const done = /* @__PURE__ */ __name(() => {
      clearTimeout(timeout);
      if (HAS_RAF) cancelAnimationFrame(raf);
      setTimeout(callback);
    }, "done");
    const timeout = setTimeout(done, RAF_TIMEOUT);
    let raf;
    if (HAS_RAF) {
      raf = requestAnimationFrame(done);
    }
  }
  function afterPaint(newQueueLength) {
    if (newQueueLength === 1 || prevRaf !== options2.requestAnimationFrame) {
      prevRaf = options2.requestAnimationFrame;
      (prevRaf || afterNextFrame)(flushAfterPaintEffects);
    }
  }
  function invokeCleanup(hook) {
    const comp = currentComponent;
    let cleanup = hook._cleanup;
    if (typeof cleanup == "function") {
      hook._cleanup = void 0;
      cleanup();
    }
    currentComponent = comp;
  }
  function invokeEffect(hook) {
    const comp = currentComponent;
    hook._cleanup = hook._value();
    currentComponent = comp;
  }
  function argsChanged(oldArgs, newArgs) {
    return !oldArgs || oldArgs.length !== newArgs.length || newArgs.some((arg, index) => arg !== oldArgs[index]);
  }
  function invokeOrReturn(arg, f) {
    return typeof f == "function" ? f(arg) : f;
  }
  var currentIndex, currentComponent, previousComponent, currentHook, afterPaintEffects, options2, oldBeforeDiff, oldBeforeRender, oldAfterDiff, oldCommit, oldBeforeUnmount, oldRoot, RAF_TIMEOUT, prevRaf, HAS_RAF;
  var init_src2 = __esm({
    "node_modules/.pnpm/preact@10.28.2/node_modules/preact/hooks/src/index.js"() {
      init_src();
      currentHook = 0;
      afterPaintEffects = [];
      options2 = /** @type {import('./internal').Options} */
      options_default;
      oldBeforeDiff = options2._diff;
      oldBeforeRender = options2._render;
      oldAfterDiff = options2.diffed;
      oldCommit = options2._commit;
      oldBeforeUnmount = options2.unmount;
      oldRoot = options2._root;
      RAF_TIMEOUT = 35;
      options2._diff = (vnode) => {
        currentComponent = null;
        if (oldBeforeDiff) oldBeforeDiff(vnode);
      };
      options2._root = (vnode, parentDom) => {
        if (vnode && parentDom._children && parentDom._children._mask) {
          vnode._mask = parentDom._children._mask;
        }
        if (oldRoot) oldRoot(vnode, parentDom);
      };
      options2._render = (vnode) => {
        if (oldBeforeRender) oldBeforeRender(vnode);
        currentComponent = vnode._component;
        currentIndex = 0;
        const hooks = currentComponent.__hooks;
        if (hooks) {
          if (previousComponent === currentComponent) {
            hooks._pendingEffects = [];
            currentComponent._renderCallbacks = [];
            hooks._list.forEach((hookItem) => {
              if (hookItem._nextValue) {
                hookItem._value = hookItem._nextValue;
              }
              hookItem._pendingArgs = hookItem._nextValue = void 0;
            });
          } else {
            hooks._pendingEffects.forEach(invokeCleanup);
            hooks._pendingEffects.forEach(invokeEffect);
            hooks._pendingEffects = [];
            currentIndex = 0;
          }
        }
        previousComponent = currentComponent;
      };
      options2.diffed = (vnode) => {
        if (oldAfterDiff) oldAfterDiff(vnode);
        const c2 = vnode._component;
        if (c2 && c2.__hooks) {
          if (c2.__hooks._pendingEffects.length) afterPaint(afterPaintEffects.push(c2));
          c2.__hooks._list.forEach((hookItem) => {
            if (hookItem._pendingArgs) {
              hookItem._args = hookItem._pendingArgs;
            }
            hookItem._pendingArgs = void 0;
          });
        }
        previousComponent = currentComponent = null;
      };
      options2._commit = (vnode, commitQueue) => {
        commitQueue.some((component) => {
          try {
            component._renderCallbacks.forEach(invokeCleanup);
            component._renderCallbacks = component._renderCallbacks.filter(
              (cb) => cb._value ? invokeEffect(cb) : true
            );
          } catch (e) {
            commitQueue.some((c2) => {
              if (c2._renderCallbacks) c2._renderCallbacks = [];
            });
            commitQueue = [];
            options2._catchError(e, component._vnode);
          }
        });
        if (oldCommit) oldCommit(vnode, commitQueue);
      };
      options2.unmount = (vnode) => {
        if (oldBeforeUnmount) oldBeforeUnmount(vnode);
        const c2 = vnode._component;
        if (c2 && c2.__hooks) {
          let hasErrored;
          c2.__hooks._list.forEach((s3) => {
            try {
              invokeCleanup(s3);
            } catch (e) {
              hasErrored = e;
            }
          });
          c2.__hooks = void 0;
          if (hasErrored) options2._catchError(hasErrored, c2._vnode);
        }
      };
      __name(getHookState, "getHookState");
      __name(useState, "useState");
      __name(useReducer, "useReducer");
      __name(useEffect, "useEffect");
      __name(useRef, "useRef");
      __name(useMemo, "useMemo");
      __name(useCallback, "useCallback");
      __name(flushAfterPaintEffects, "flushAfterPaintEffects");
      HAS_RAF = typeof requestAnimationFrame == "function";
      __name(afterNextFrame, "afterNextFrame");
      __name(afterPaint, "afterPaint");
      __name(invokeCleanup, "invokeCleanup");
      __name(invokeEffect, "invokeEffect");
      __name(argsChanged, "argsChanged");
      __name(invokeOrReturn, "invokeOrReturn");
    }
  });

  // src/core/Emitter.ts
  var _Emitter, Emitter;
  var init_Emitter = __esm({
    "src/core/Emitter.ts"() {
      "use strict";
      init_src2();
      _Emitter = class _Emitter {
        constructor() {
          this.events = /* @__PURE__ */ new Map();
        }
        on(event, handler) {
          let set = this.events.get(event);
          if (!set) {
            set = /* @__PURE__ */ new Set();
            this.events.set(event, set);
          }
          set.add(handler);
          return () => this.off(event, handler);
        }
        off(event, handler) {
          const set = this.events.get(event);
          if (!set) return;
          set.delete(handler);
          if (set.size === 0) {
            this.events.delete(event);
          }
        }
        emit(event, ...args) {
          const set = this.events.get(event);
          if (!set) return;
          for (const fn of [...set]) {
            fn(...args);
          }
        }
        once(event, handler) {
          const wrap2 = /* @__PURE__ */ __name((...args) => {
            handler(...args);
            this.off(event, wrap2);
          }, "wrap");
          return this.on(event, wrap2);
        }
        /**
         * 清空某个事件或全部
         */
        clear(event) {
          if (event) {
            this.events.delete(event);
          } else {
            this.events.clear();
          }
        }
        useEvent(event, getter) {
          const [state, setState] = useState(null);
          useEffect(() => {
            const off = this.on(event, (...args) => {
              setState(getter ? getter(...args) : args[0]);
            });
            return () => off();
          }, []);
          return state;
        }
      };
      __name(_Emitter, "Emitter");
      Emitter = _Emitter;
    }
  });

  // src/core/Config.ts
  var isPlainObject, getPathValue, deepEqual, _Config, Config;
  var init_Config = __esm({
    "src/core/Config.ts"() {
      "use strict";
      init_Emitter();
      isPlainObject = /* @__PURE__ */ __name((value) => {
        return value !== null && typeof value === "object" && !Array.isArray(value);
      }, "isPlainObject");
      getPathValue = /* @__PURE__ */ __name((obj, path) => {
        return path.split(".").reduce((acc, key2) => acc == null ? void 0 : acc[key2], obj);
      }, "getPathValue");
      deepEqual = /* @__PURE__ */ __name((a, b) => {
        if (a === b) return true;
        if (Array.isArray(a) && Array.isArray(b)) {
          return a.length === b.length && a.every((value, index) => deepEqual(value, b[index]));
        }
        if (isPlainObject(a) && isPlainObject(b)) {
          const keys = [.../* @__PURE__ */ new Set([...Object.keys(a), ...Object.keys(b)])];
          return keys.every((key2) => deepEqual(a[key2], b[key2]));
        }
        return false;
      }, "deepEqual");
      _Config = class _Config {
        constructor(load = true) {
          this.events = new Emitter();
          this.features = {
            /**
             * 是否开启图片转码
             *
             * @deprecated 已经废弃使用 image_convert_codecs 代替
             */
            convert_webp_to_png: true,
            /**
             * 下载视频分辨率策略
             * 可以选默认，最高清晰度，最小清晰度，和一些其他预设分辨率
             */
            download_video_mode: "default",
            /**
             * 文件名模板
             */
            filename_template: _Config.defaults.filename_template,
            /**
             * 最大文件名长度
             */
            filename_max_length: 64,
            plain_names: false,
            save_work_metadata: false,
            /**
             * 视频下载编码偏好
             *
             * 1. 默认，无偏好 "default"
             * 2. 只下载 h264 "h264"
             * 3. 只下载 h265 "h265"
             * 4. 优先 h264 "h264_prefer"
             * 5. 优先 h265 "h265_prefer"
             */
            video_download_codecs: "default",
            /**
             * 图片转码编码偏好
             *
             * 仅浏览器下载流程生效；外部下载器不会执行图片转码。
             *
             * 1. 默认，无偏好 "default"
             * 2. 转码为 png "png"
             * 3. 转码为 jpg "jpg"
             * 4. 转码为 webp "webp"
             */
            image_convert_codecs: "default",
            /**
             * 图片尺寸压缩偏好
             *
             * 仅浏览器下载流程生效；外部下载器不会执行图片压缩。
             *
             * 1. 默认，无偏好 "default"
             * 2. 最大边小于 2k "2k_max"
             * 3. 最大边小于 1k "1k_max"
             * 4. 最大边小于 960 "960_max"
             * 5. 最大边小于 640 "640_max"
             * 5. 最大边小于 512 "512_max"
             */
            image_resize_codecs: "default",
            /**
             * 图片压缩率 必须开启转码或者尺寸压缩才有用
             *
             * 仅浏览器下载流程生效；外部下载器不会执行图片压缩。
             *
             * 默认 80
             * 推荐 60 以上
             */
            image_quality: 80,
            /**
             * 使用什么下载器 默认为使用浏览器下载，可以配置其他下载
             */
            using_downloader: "browser",
            /**
             * 下载器配置
             *
             * 不同下载器有不同的配置
             */
            downloader_config: {
              browser: {
                // 没有配置
              },
              idm: { id: "1" },
              aria2: {
                // 不同类型的下载地址
                dir: { video: "`./douyin/${user_dir}/videos`", image: "`./douyin/${user_dir}/images`", other: "`./douyin/${user_dir}/others`" },
                domain: "http://localhost",
                port: "6800",
                path: "/jsonrpc",
                token: ""
              },
              bc: {
                dir: { video: "`./douyin/${user_dir}/videos`", image: "`./douyin/${user_dir}/images`", other: "`./douyin/${user_dir}/others`" },
                domain: "http://localhost",
                port: "8080",
                path: "/panel/task_add_httpftp_result",
                authName: "",
                authPass: ""
              },
              abdm: {
                // 不同类型的下载地址
                dir: { video: "`./douyin/${user_dir}/videos`", image: "`./douyin/${user_dir}/images`", other: "`./douyin/${user_dir}/others`" },
                domain: "http://localhost",
                port: "15151"
              }
            },
            /**
             * 是否启用下载快捷键
             *
             * 默认开启
             */
            enable_download_shortcut: true,
            /**
             * 下载当前媒体的快捷键
             *
             * 支持 M、Ctrl+M、Alt+M、Shift+M、Ctrl+Shift+M 等组合
             */
            download_shortcut: "m",
            /**
             * 是否开启作者页面下载器
             *
             * 默认关闭
             */
            enable_profile_downloader: false
          };
          this._key = "__douyin-dl-user-js__";
          this._base = this.clone_features();
          this._storage_handler = /* @__PURE__ */ __name((event) => {
            if (event.key !== null && event.key !== this._key) return;
            try {
              this.load();
              this.events.emit("config_change");
            } catch (error) {
              console.error(error);
            }
          }, "_storage_handler");
          if (!load) return;
          try {
            this.load();
          } catch (error) {
            console.error(error);
          }
          if (typeof window !== "undefined") {
            window.addEventListener("storage", this._storage_handler);
          }
        }
        static default_features() {
          return new _Config(false).clone_features();
        }
        toJSON() {
          return { features: this.features };
        }
        static deepMerge(base, patch) {
          if (patch === null || typeof patch !== "object" || Array.isArray(patch)) {
            return patch === void 0 ? base : patch;
          }
          const result = Array.isArray(base) ? [...base] : { ...base };
          for (const key2 of Object.keys(patch)) {
            result[key2] = this.deepMerge(base?.[key2], patch[key2]);
          }
          return result;
        }
        static diff_paths(base, next, prefix = "") {
          const result = [];
          const baseKeys = isPlainObject(base) ? Object.keys(base) : [];
          const nextKeys = isPlainObject(next) ? Object.keys(next) : [];
          const keys = [.../* @__PURE__ */ new Set([...baseKeys, ...nextKeys])];
          for (const key2 of keys) {
            const path = prefix ? `${prefix}.${key2}` : key2;
            const oldValue = isPlainObject(base) ? base[key2] : void 0;
            const newValue = isPlainObject(next) ? next[key2] : void 0;
            if (deepEqual(oldValue, newValue)) continue;
            if (isPlainObject(oldValue) && isPlainObject(newValue)) {
              result.push(...this.diff_paths(oldValue, newValue, path));
            } else {
              result.push(path);
            }
          }
          return result;
        }
        static apply_paths(target2, source2, paths2) {
          const result = JSON.parse(JSON.stringify(target2));
          for (const path of paths2) {
            const parts = path.split(".");
            let current2 = result;
            for (let i = 0; i < parts.length - 1; i++) {
              if (!isPlainObject(current2[parts[i]])) current2[parts[i]] = {};
              current2 = current2[parts[i]];
            }
            current2[parts[parts.length - 1]] = getPathValue(source2, path);
          }
          return result;
        }
        read_stored_features() {
          const raw = localStorage.getItem(this._key);
          if (!raw) return _Config.default_features();
          const data = JSON.parse(raw);
          const savedFeatures = data.features || {};
          const features = _Config.deepMerge(_Config.default_features(), savedFeatures);
          if (typeof savedFeatures.download_shortcut === "string" && !savedFeatures.download_shortcut.trim() && typeof savedFeatures.enable_download_shortcut !== "boolean") {
            features.enable_download_shortcut = false;
          }
          return features;
        }
        load() {
          this.features = this.read_stored_features();
          this._base = this.clone_features();
        }
        save() {
          const latest = this.read_stored_features();
          const patch = _Config.diff_paths(this._base, this.features);
          this.features = _Config.apply_paths(latest, this.features, patch);
          localStorage.setItem(this._key, JSON.stringify(this.toJSON()));
          this._base = this.clone_features();
          this.events.emit("config_change");
        }
        clone_features() {
          return JSON.parse(JSON.stringify(this.features));
        }
      };
      __name(_Config, "Config");
      _Config.defaults = {
        filename_template: "`${nickname}_${short_id}_${tags}_${desc}`"
      };
      _Config.global = new _Config();
      Config = _Config;
    }
  });

  // src/core/download/AuthorRegisterData.ts
  function parseRegisteredAuthors(value) {
    if (value === void 0) return [];
    if (!Array.isArray(value)) throw new Error("作者登记格式有误");
    const seen = /* @__PURE__ */ new Set();
    return value.map((entry) => {
      if (!validSecUid(entry?.secUid) || seen.has(entry.secUid) || !Array.isArray(entry.history) || !entry.history.length) {
        throw new Error("作者登记含有无效或重复的作者");
      }
      seen.add(entry.secUid);
      const history = entry.history.map((event) => {
        if (!event || typeof event.observedAt !== "number" || !Number.isSafeInteger(event.observedAt) || event.observedAt <= 0 || event.observedAt > 864e13 || event.nickname !== void 0 && (typeof event.nickname !== "string" || event.nickname.length > 300) || event.douyinId !== void 0 && (typeof event.douyinId !== "string" || event.douyinId.length > 100)) {
          throw new Error("作者登记含有无效的历史字段");
        }
        return { nickname: event.nickname, douyinId: event.douyinId, observedAt: event.observedAt };
      });
      return { secUid: entry.secUid, history: mergeAuthorHistory([], history) };
    });
  }
  function mergeAuthorHistory(previous, incoming) {
    const events = /* @__PURE__ */ new Map();
    for (const item of [...previous, ...incoming]) {
      events.set(JSON.stringify([item.observedAt, item.nickname ?? "", item.douyinId ?? ""]), item);
    }
    return [...events.values()].sort((a, b) => a.observedAt - b.observedAt);
  }
  var AUTHOR_KEY_PREFIX, validSecUid, authorHome;
  var init_AuthorRegisterData = __esm({
    "src/core/download/AuthorRegisterData.ts"() {
      "use strict";
      AUTHOR_KEY_PREFIX = "downloaded-author:";
      validSecUid = /* @__PURE__ */ __name((id) => typeof id === "string" && /^[\w-]{1,180}$/.test(id) && id !== "self", "validSecUid");
      authorHome = /* @__PURE__ */ __name((secUid) => `https://www.douyin.com/user/${encodeURIComponent(secUid)}`, "authorHome");
      __name(parseRegisteredAuthors, "parseRegisteredAuthors");
      __name(mergeAuthorHistory, "mergeAuthorHistory");
    }
  });

  // src/core/download/ArchiveHistory.ts
  function parseContentSelection(value) {
    return typeof value === "string" && Object.prototype.hasOwnProperty.call(contentSelections, value) ? value : "all";
  }
  function matchesContent(media, selection) {
    if (selection === "all") return true;
    if (selection === "album") return !isArticle(media) && !!media.images?.length;
    return contentParts(media).some(({ kind }) => kind === selection);
  }
  function contentParts(media) {
    if (isArticle(media)) return [{ kind: "article", index: 1 }];
    if (!Array.isArray(media.images) || !media.images.length) return [{ kind: "video", index: 1 }];
    const parts = [];
    for (const [offset, item] of media.images.entries()) {
      const index = offset + 1;
      if (!item?.video || item.urlList?.some(Boolean) || item.downloadUrlList?.some(Boolean)) parts.push({ kind: "image", index });
      if (item?.video) parts.push({ kind: "video", index });
    }
    return parts;
  }
  function browserDownloadKey(workId, type) {
    return `browser-download:${workId}:${type}`;
  }
  function archiveRequest(request2) {
    return new Promise((resolve, reject) => {
      request2.onsuccess = () => resolve(request2.result);
      request2.onerror = () => reject(request2.error);
    });
  }
  function archiveCommit(transaction) {
    return new Promise((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
    });
  }
  function positiveInteger(value) {
    return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
  }
  function validWorkId(id) {
    return typeof id === "string" && /^\d{1,30}$/.test(id);
  }
  function validArchiveName(value) {
    return typeof value === "string" && value.length > 0 && value.length <= 255 && !/[\\/:*?"<>|\x00-\x1f\x7f]|[. ]$|^(?:CON|PRN|AUX|NUL|COM[0-9¹²³]|LPT[0-9¹²³])(?:\.|$)/i.test(value);
  }
  function parseRecord(value) {
    if (!value || typeof value !== "object") throw new Error("历史文件包含无效记录");
    const { workId, kind, index, directoryId, filename, bytes, sha256, savedAt, relativeDirectory, authorSecUid, articleRevision } = value;
    if (!validWorkId(workId) || kind !== "image" && kind !== "video" && kind !== "cover" && kind !== "article" && kind !== "article-image" || kind === "article" && index !== 1 || (kind === "article" || kind === "article-image") && (typeof articleRevision !== "string" || !/^[a-f0-9]{64}$/.test(articleRevision)) || !positiveInteger(index) || typeof directoryId !== "string" || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(directoryId) || !validArchiveName(filename) || relativeDirectory !== void 0 && (!Array.isArray(relativeDirectory) || !relativeDirectory.every(validArchiveName)) || authorSecUid !== void 0 && !validSecUid(authorSecUid) || !positiveInteger(bytes) || typeof sha256 !== "string" || !/^[a-f0-9]{64}$/.test(sha256) || !positiveInteger(savedAt) || savedAt > 864e13) {
      throw new Error("历史文件包含无效记录");
    }
    return {
      workId,
      kind,
      index,
      directoryId,
      filename,
      bytes,
      sha256,
      savedAt,
      ...relativeDirectory && { relativeDirectory },
      ...authorSecUid && { authorSecUid },
      ...(kind === "article" || kind === "article-image") && { articleRevision }
    };
  }
  function parseArchiveBackup(json) {
    let data;
    try {
      data = JSON.parse(json);
    } catch {
      throw new Error("无法读取历史 JSON");
    }
    if (data?.format !== DB_NAME || ![1, 2].includes(data.version) || !Array.isArray(data.files)) {
      throw new Error("历史文件格式或版本不受支持");
    }
    return { files: data.files.map(parseRecord), authors: parseRegisteredAuthors(data.authors) };
  }
  function parseArchiveJSON(json) {
    return parseArchiveBackup(json).files;
  }
  function recordKey(file) {
    return [file.workId, file.kind, file.index, file.directoryId, file.filename];
  }
  function mergeArchiveRecord(existing2, file) {
    const current2 = !existing2 || file.savedAt > existing2.savedAt ? file : existing2;
    const relativeDirectory = current2.relativeDirectory ?? existing2?.relativeDirectory ?? file.relativeDirectory;
    const authorSecUid = current2.authorSecUid ?? existing2?.authorSecUid ?? file.authorSecUid;
    return current2.relativeDirectory === relativeDirectory && current2.authorSecUid === authorSecUid ? current2 : { ...current2, relativeDirectory, authorSecUid };
  }
  var contentSelections, partKey, DB_NAME, HISTORY, DIRECTORIES, SETTINGS, _ArchiveHistory, ArchiveHistory, archiveHistory;
  var init_ArchiveHistory = __esm({
    "src/core/download/ArchiveHistory.ts"() {
      "use strict";
      init_Article();
      init_AuthorRegisterData();
      contentSelections = {
        all: "全部内容",
        video: "只下载视频",
        album: "只下载图集",
        image: "只下载图片",
        article: "只下载文章"
      };
      __name(parseContentSelection, "parseContentSelection");
      __name(matchesContent, "matchesContent");
      __name(contentParts, "contentParts");
      partKey = /* @__PURE__ */ __name(({ kind, index }) => `${kind}:${index}`, "partKey");
      __name(browserDownloadKey, "browserDownloadKey");
      DB_NAME = "dy-dl-local-archive";
      HISTORY = "files";
      DIRECTORIES = "directories";
      SETTINGS = "settings";
      __name(archiveRequest, "archiveRequest");
      __name(archiveCommit, "archiveCommit");
      __name(positiveInteger, "positiveInteger");
      __name(validWorkId, "validWorkId");
      __name(validArchiveName, "validArchiveName");
      __name(parseRecord, "parseRecord");
      __name(parseArchiveBackup, "parseArchiveBackup");
      __name(parseArchiveJSON, "parseArchiveJSON");
      __name(recordKey, "recordKey");
      __name(mergeArchiveRecord, "mergeArchiveRecord");
      _ArchiveHistory = class _ArchiveHistory {
        database() {
          this.connection ?? (this.connection = new Promise((resolve, reject) => {
            const request2 = indexedDB.open(DB_NAME, 1);
            request2.onupgradeneeded = () => {
              const db = request2.result;
              db.createObjectStore(DIRECTORIES, { keyPath: "id" });
              db.createObjectStore(SETTINGS);
              const files = db.createObjectStore(HISTORY, { keyPath: ["workId", "kind", "index", "directoryId", "filename"] });
              files.createIndex("media", ["workId", "kind", "index"]);
            };
            request2.onblocked = () => reject(new Error("本地记录存储正在由其他页面使用"));
            request2.onerror = () => reject(request2.error);
            request2.onsuccess = () => {
              const db = request2.result;
              db.onversionchange = () => {
                db.close();
                this.connection = void 0;
              };
              resolve(db);
            };
          }).catch((error) => {
            this.connection = void 0;
            throw error;
          }));
          return this.connection;
        }
        async directories() {
          const db = await this.database();
          return archiveRequest(db.transaction(DIRECTORIES).objectStore(DIRECTORIES).getAll());
        }
        async directory(id) {
          const db = await this.database();
          return archiveRequest(db.transaction(DIRECTORIES).objectStore(DIRECTORIES).get(id));
        }
        async setting(key2) {
          const db = await this.database();
          return archiveRequest(db.transaction(SETTINGS).objectStore(SETTINGS).get(key2));
        }
        async saveSetting(key2, value) {
          const db = await this.database();
          const tx = db.transaction(SETTINGS, "readwrite");
          tx.objectStore(SETTINGS).put(value, key2);
          await archiveCommit(tx);
        }
        async saveDirectory(directory) {
          const db = await this.database();
          const tx = db.transaction(DIRECTORIES, "readwrite");
          tx.objectStore(DIRECTORIES).put(directory);
          await archiveCommit(tx);
        }
        async forMedia({ workId, kind, index }) {
          const db = await this.database();
          return archiveRequest(db.transaction(HISTORY).objectStore(HISTORY).index("media").getAll([workId, kind, index]));
        }
        async forWorks(workIds) {
          if (!workIds.length) return [];
          const db = await this.database();
          const tx = db.transaction([HISTORY, SETTINGS]);
          const files = tx.objectStore(HISTORY);
          const settings = tx.objectStore(SETTINGS);
          return Promise.all(
            workIds.map(async (workId) => {
              const [records, browserContent, browserCover] = await Promise.all([
                archiveRequest(files.getAll(IDBKeyRange.bound([workId], [workId, []], false, true))),
                archiveRequest(settings.get(browserDownloadKey(workId, "content"))),
                archiveRequest(settings.get(browserDownloadKey(workId, "cover")))
              ]);
              return { workId, records, browserContent, browserCover };
            })
          );
        }
        async recordBrowserDownload(workId, type, parts) {
          if (!validWorkId(workId)) return;
          try {
            await this.saveSetting(browserDownloadKey(workId, type), type === "cover" ? true : parts);
          } catch (error) {
            console.warn("[dy-dl]保存普通下载记录失败", error);
          }
        }
        async record(record) {
          const db = await this.database();
          const tx = db.transaction(HISTORY, "readwrite");
          tx.objectStore(HISTORY).put(record);
          await archiveCommit(tx);
        }
        async count() {
          const db = await this.database();
          return archiveRequest(db.transaction(HISTORY).objectStore(HISTORY).count());
        }
        async associateAuthor(secUid, workIds) {
          if (!validSecUid(secUid) || !workIds.length) return false;
          const db = await this.database();
          const tx = db.transaction(HISTORY, "readwrite");
          const files = tx.objectStore(HISTORY);
          let found = false;
          for (const id of new Set(workIds.filter(validWorkId))) {
            const request2 = files.openCursor(IDBKeyRange.bound([id], [id, []], false, true));
            request2.onsuccess = () => {
              const cursor = request2.result;
              if (!cursor) return;
              const record = cursor.value;
              found = true;
              if (!record.authorSecUid) cursor.update({ ...record, authorSecUid: secUid });
              cursor.continue();
            };
          }
          await archiveCommit(tx);
          return found;
        }
        async registeredAuthors() {
          const db = await this.database();
          const range = IDBKeyRange.bound(AUTHOR_KEY_PREFIX, AUTHOR_KEY_PREFIX + "￿");
          return archiveRequest(db.transaction(SETTINGS).objectStore(SETTINGS).getAll(range));
        }
        async observeAuthor(secUid, observed, hasDownload) {
          const db = await this.database();
          const tx = db.transaction(SETTINGS, "readwrite");
          const settings = tx.objectStore(SETTINGS);
          const key2 = AUTHOR_KEY_PREFIX + secUid;
          const request2 = settings.get(key2);
          let changed = false;
          request2.onsuccess = () => {
            const prior = request2.result;
            if (!prior && !hasDownload) return;
            const latest = prior?.history[prior.history.length - 1];
            if (latest && observed.observedAt < latest.observedAt) return;
            const nickname = observed.nickname || latest?.nickname;
            const douyinId = observed.douyinId || latest?.douyinId;
            if (latest && latest.nickname === nickname && latest.douyinId === douyinId) return;
            changed = true;
            settings.put({ secUid, history: [...prior?.history ?? [], { nickname, douyinId, observedAt: observed.observedAt }] }, key2);
          };
          await archiveCommit(tx);
          return changed;
        }
        async snapshot() {
          const db = await this.database();
          const tx = db.transaction([HISTORY, SETTINGS]);
          const authorRange = IDBKeyRange.bound(AUTHOR_KEY_PREFIX, AUTHOR_KEY_PREFIX + "￿");
          const [files, authors] = await Promise.all([
            archiveRequest(tx.objectStore(HISTORY).getAll()),
            archiveRequest(tx.objectStore(SETTINGS).getAll(authorRange))
          ]);
          return { files: files.map(parseRecord), authors };
        }
        async exportJSON() {
          const { files, authors } = await this.snapshot();
          return JSON.stringify({ format: DB_NAME, version: 2, files, ...authors.length && { authors } });
        }
        async importJSON(json) {
          const backups = (typeof json === "string" ? [json] : json).map(parseArchiveBackup);
          const files = /* @__PURE__ */ new Map();
          const authors = /* @__PURE__ */ new Map();
          for (const backup of backups) {
            for (const file of backup.files) {
              const key2 = JSON.stringify(recordKey(file));
              files.set(key2, mergeArchiveRecord(files.get(key2), file));
            }
            for (const author of backup.authors) {
              authors.set(author.secUid, { secUid: author.secUid, history: mergeAuthorHistory(authors.get(author.secUid)?.history ?? [], author.history) });
            }
          }
          const db = await this.database();
          const tx = db.transaction([HISTORY, SETTINGS], "readwrite");
          const store = tx.objectStore(HISTORY);
          for (const file of files.values()) {
            const key2 = recordKey(file);
            const request2 = store.get(key2);
            request2.onsuccess = () => {
              const existing2 = request2.result;
              const merged = mergeArchiveRecord(existing2, file);
              if (merged !== existing2) store.put(merged);
            };
          }
          const settings = tx.objectStore(SETTINGS);
          for (const author of authors.values()) {
            const key2 = AUTHOR_KEY_PREFIX + author.secUid;
            const request2 = settings.get(key2);
            request2.onsuccess = () => {
              const prior = request2.result;
              settings.put({ secUid: author.secUid, history: mergeAuthorHistory(prior?.history ?? [], author.history) }, key2);
            };
          }
          await archiveCommit(tx);
          return files.size;
        }
      };
      __name(_ArchiveHistory, "ArchiveHistory");
      ArchiveHistory = _ArchiveHistory;
      archiveHistory = new ArchiveHistory();
    }
  });

  // src/utils/authorDirectory.ts
  function formatAuthorDirectory(id, nickname) {
    return normalizePathSegment(`${id}_${nickname}`);
  }
  function archiveAuthorDirectory(media) {
    const { authorInfo, authorUserId } = media;
    const values = [authorInfo?.uid, authorUserId, authorInfo?.secUid];
    const id = values.find(
      (value) => typeof value === "string" && value !== "0" && /^[a-z0-9_-]+$/i.test(value) || typeof value === "number" && Number.isSafeInteger(value) && value > 0
    );
    return id === void 0 ? void 0 : { id: String(id), name: formatAuthorDirectory(id, authorInfo?.nickname || "未命名作者") };
  }
  var init_authorDirectory = __esm({
    "src/utils/authorDirectory.ts"() {
      "use strict";
      init_string();
      __name(formatAuthorDirectory, "formatAuthorDirectory");
      __name(archiveAuthorDirectory, "archiveAuthorDirectory");
    }
  });

  // src/utils/format.ts
  function runInContext(context, template) {
    let text2 = template.trim();
    if (text2.startsWith("`") && text2.endsWith("`")) text2 = text2.slice(1, -1);
    return text2.replace(/\$\{([^{}]*)\}/g, (_, expression) => {
      const name = expression.trim();
      if (!/^[a-zA-Z_]\w*(?:\.[a-zA-Z_]\w*)*$/.test(name)) throw new Error("模板只支持变量名和字段路径");
      let value = context;
      for (const part of name.split(".")) {
        if (value == null || typeof value !== "object" || !Object.prototype.hasOwnProperty.call(value, part)) throw new Error("模板变量不存在");
        value = value[part];
      }
      return value == null ? "" : String(value);
    });
  }
  function formatDate(date, format = "YYYY-MM-DD HH:mm:ss") {
    const o = {
      YYYY: date.getFullYear().toString(),
      MM: ("0" + (date.getMonth() + 1)).slice(-2),
      DD: ("0" + date.getDate()).slice(-2),
      HH: ("0" + date.getHours()).slice(-2),
      mm: ("0" + date.getMinutes()).slice(-2),
      ss: ("0" + date.getSeconds()).slice(-2)
    };
    return format.replace(/YYYY|MM|DD|HH|mm|ss/g, (m) => o[m]);
  }
  var init_format = __esm({
    "src/utils/format.ts"() {
      "use strict";
      __name(runInContext, "runInContext");
      __name(formatDate, "formatDate");
    }
  });

  // src/core/download/ArchivePathTemplate.ts
  function archivePath(template, media = EXAMPLE, plain = false) {
    const path = template.trim();
    if (!path) return [];
    if (/^(?:[\\/]|[a-z]:)/i.test(path)) throw new ArchivePathError("请填写相对于根目录的路径。");
    const author = archiveAuthorDirectory(media);
    const workId = media.awemeId;
    const date = media.createTime ? new Date(media.createTime * 1e3) : void 0;
    const values = {
      user_dir: author?.name,
      uid: author?.id,
      nickname: media.authorInfo?.nickname,
      aweme_id: workId,
      short_id: workId && /^\d+$/.test(workId) ? BigInt(workId).toString(36) : void 0,
      desc: media.desc || "无描述",
      create_date_YYYYMMDD: date && Number.isFinite(date.getTime()) ? formatDate(date, "YYYYMMDD") : void 0
    };
    return path.split(/[\\/]/).map((part) => {
      const text2 = part.trim();
      if (!text2 || text2 === "." || text2 === "..") throw new ArchivePathError("目录层级不能为空，也不能是 . 或 ..。");
      if (text2.replace(VARIABLE, "").includes("${")) throw new ArchivePathError("目录变量应使用 ${变量名} 的写法。");
      const result = text2.replace(VARIABLE, (_, field) => {
        if (!ARCHIVE_PATH_FIELDS.includes(field)) throw new ArchivePathError("目录模板包含不支持的变量。");
        const value = values[field];
        if (!value) throw new ArchivePathError(`作品缺少目录模板所需的字段 ${field}。`);
        return plain && (field === "nickname" || field === "user_dir" || field === "desc") ? plainName(value) : value;
      });
      return normalizePathSegment(result);
    });
  }
  var ARCHIVE_PATH_FIELDS, _ArchivePathError, ArchivePathError, VARIABLE, EXAMPLE;
  var init_ArchivePathTemplate = __esm({
    "src/core/download/ArchivePathTemplate.ts"() {
      "use strict";
      init_authorDirectory();
      init_format();
      init_string();
      ARCHIVE_PATH_FIELDS = ["user_dir", "uid", "nickname", "aweme_id", "short_id", "desc", "create_date_YYYYMMDD"];
      _ArchivePathError = class _ArchivePathError extends Error {
      };
      __name(_ArchivePathError, "ArchivePathError");
      ArchivePathError = _ArchivePathError;
      VARIABLE = /\$\{([a-zA-Z0-9_]+)\}/g;
      EXAMPLE = {
        awemeId: "123",
        desc: "作品示例",
        createTime: new Date(2026, 0, 1).getTime() / 1e3,
        authorInfo: { uid: "100", nickname: "示例作者" }
      };
      __name(archivePath, "archivePath");
    }
  });

  // src/core/download/BatchArchive.ts
  function directoryPicker() {
    const page = typeof unsafeWindow === "undefined" ? window : unsafeWindow;
    return page.showDirectoryPicker?.bind(page);
  }
  function writablePermission(handle) {
    return handle;
  }
  function errorName(error) {
    return error && typeof error === "object" && "name" in error && typeof error.name === "string" ? error.name : void 0;
  }
  function archiveWriteError(error) {
    if (error instanceof ArchiveReferenceUnavailable) return error.message;
    switch (errorName(error)) {
      case "NotAllowedError":
      case "SecurityError":
        return DIRECTORY_PERMISSION_ERROR;
      case "NotFoundError":
        return "保存目录或文件已无法访问，请重新选择目录后重试。";
      case "QuotaExceededError":
        return "写入失败，磁盘空间或浏览器存储配额不足。";
      default:
        return "本地文件写入或下载记录保存失败，请检查目录后重试。";
    }
  }
  async function ensureWritable(handle) {
    if (await writablePermission(handle).queryPermission(READ_WRITE) !== "granted") {
      throw new DOMException(DIRECTORY_PERMISSION_ERROR, "NotAllowedError");
    }
  }
  async function fingerprint(blob) {
    const buffer = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
    return Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, "0")).join("");
  }
  async function fileHandle(directory, name) {
    try {
      return await directory.getFileHandle(name);
    } catch (error) {
      if (errorName(error) === "NotFoundError") return null;
      if (errorName(error) === "TypeMismatchError") return "directory";
      throw error;
    }
  }
  async function matches(handle, bytes, sha256) {
    try {
      const file = await handle.getFile();
      return file.size === bytes && await fingerprint(file) === sha256;
    } catch (error) {
      if (errorName(error) === "NotFoundError") return false;
      throw error;
    }
  }
  function withSuffix(filename, number2) {
    const dot = filename.lastIndexOf(".");
    const suffix = ` (${number2})`;
    const extension = dot > 0 ? filename.slice(dot) : "";
    const shortExtension = Array.from(extension).reduce((result, char) => {
      return result.length + char.length <= 254 - suffix.length ? result + char : result;
    }, "");
    const base = dot > 0 ? filename.slice(0, dot) : filename;
    const shortened = normalizeFilename(base, { maxLength: 255 - shortExtension.length - suffix.length });
    return shortened + suffix + shortExtension;
  }
  async function writeArchiveFile(handle, contents) {
    const stream = await handle.createWritable();
    try {
      await stream.write(contents);
      await stream.close();
    } catch (error) {
      await stream.abort().catch(() => {
      });
      throw error;
    }
  }
  async function registerDirectory(handle, label, history) {
    const entries = await history.directories();
    let id = crypto.randomUUID();
    for (const entry of entries) {
      if (!await handle.isSameEntry(entry.handle)) continue;
      id = entry.id;
      break;
    }
    const directory = { handle, label, id };
    await history.saveDirectory(directory);
    return directory;
  }
  async function handleMatches(directory, record) {
    const file = await fileHandle(directory, record.filename);
    return Boolean(file && file !== "directory" && await matches(file, record.bytes, record.sha256));
  }
  var DESTINATION_KEY, DESTINATION_CHANNEL, LOCK, READ, READ_WRITE, DIRECTORY_PERMISSION_ERROR, REFERENCE_PERMISSION_ERROR, _ArchiveSettingsUnavailable, ArchiveSettingsUnavailable, _ArchiveReferenceUnavailable, ArchiveReferenceUnavailable, _ArchiveLookup, ArchiveLookup, _ArchiveBatch, ArchiveBatch, _BatchDestination, BatchDestination, batchDestination;
  var init_BatchArchive = __esm({
    "src/core/download/BatchArchive.ts"() {
      "use strict";
      init_string();
      init_Config();
      init_Emitter();
      init_ArchiveHistory();
      init_ArchivePathTemplate();
      DESTINATION_KEY = "default-destination";
      DESTINATION_CHANNEL = "dy-dl-archive-destination";
      LOCK = "dy-dl-local-archive";
      READ = { mode: "read" };
      READ_WRITE = { mode: "readwrite" };
      DIRECTORY_PERMISSION_ERROR = "保存目录没有写入权限，请重新授权或选择目录。";
      REFERENCE_PERMISSION_ERROR = "旧存档目录无法读取，请在「本地保存目录」中重新授权或选择目录。";
      _ArchiveSettingsUnavailable = class _ArchiveSettingsUnavailable extends Error {
      };
      __name(_ArchiveSettingsUnavailable, "ArchiveSettingsUnavailable");
      ArchiveSettingsUnavailable = _ArchiveSettingsUnavailable;
      _ArchiveReferenceUnavailable = class _ArchiveReferenceUnavailable extends Error {
      };
      __name(_ArchiveReferenceUnavailable, "ArchiveReferenceUnavailable");
      ArchiveReferenceUnavailable = _ArchiveReferenceUnavailable;
      __name(directoryPicker, "directoryPicker");
      __name(writablePermission, "writablePermission");
      __name(errorName, "errorName");
      __name(archiveWriteError, "archiveWriteError");
      __name(ensureWritable, "ensureWritable");
      __name(fingerprint, "fingerprint");
      __name(fileHandle, "fileHandle");
      __name(matches, "matches");
      __name(withSuffix, "withSuffix");
      __name(writeArchiveFile, "writeArchiveFile");
      __name(registerDirectory, "registerDirectory");
      __name(handleMatches, "handleMatches");
      _ArchiveLookup = class _ArchiveLookup {
        constructor(history, reference, collection) {
          this.history = history;
          this.reference = reference;
          this.collection = collection;
          this.folders = /* @__PURE__ */ new Map();
        }
        folder(path) {
          const key2 = path.join("/");
          let folder = this.folders.get(key2);
          if (!folder) {
            folder = (async () => {
              let directory = this.reference;
              for (const name of path) directory = await directory.getDirectoryHandle(name);
              return directory;
            })().catch((error) => {
              this.folders.delete(key2);
              throw error;
            });
            this.folders.set(key2, folder);
          }
          return folder;
        }
        async scanReference(root) {
          const files = /* @__PURE__ */ new Map();
          const folders = [root];
          for (const folder of folders) {
            try {
              for await (const entry of folder.values()) {
                if (entry.kind === "directory") {
                  folders.push(entry);
                } else {
                  const locations = files.get(entry.name);
                  if (locations) locations.push(folder);
                  else files.set(entry.name, [folder]);
                }
              }
            } catch (error) {
              if (folder === root || errorName(error) !== "NotFoundError") throw new ArchiveReferenceUnavailable(REFERENCE_PERMISSION_ERROR);
            }
          }
          return files;
        }
        async hasFile(media, destination, digest) {
          const records = await this.history.forMedia(media);
          for (const record of records) {
            if (digest && record.sha256 !== digest) continue;
            if (destination && await handleMatches(destination.handle, record)) {
              if (record.directoryId !== destination.id) {
                const local = { ...record, directoryId: destination.id };
                delete local.relativeDirectory;
                await this.history.record(local);
              }
              this.collection?.onReuse(media, "here");
              return true;
            }
          }
          if (this.collection?.localOnly) return false;
          const reused = /* @__PURE__ */ __name(() => {
            this.collection?.onReuse(media, "other");
            return true;
          }, "reused");
          for (const { relativeDirectory, ...record } of records) {
            if (digest && record.sha256 !== digest) continue;
            if (this.reference && relativeDirectory) {
              try {
                if (await handleMatches(await this.folder(relativeDirectory), record)) return reused();
              } catch (error) {
                if (errorName(error) !== "NotFoundError" && errorName(error) !== "TypeMismatchError") throw new ArchiveReferenceUnavailable(REFERENCE_PERMISSION_ERROR);
              }
            }
            if (record.directoryId === destination?.id) continue;
            const registered = await this.history.directory(record.directoryId);
            if (!registered || await writablePermission(registered.handle).queryPermission(READ).catch(() => "denied") !== "granted") continue;
            try {
              if (await handleMatches(registered.handle, record)) return reused();
            } catch (error) {
              if (errorName(error) !== "NotAllowedError" && errorName(error) !== "SecurityError") throw error;
            }
          }
          if (this.reference && records.length) {
            this.referenceFiles ?? (this.referenceFiles = this.scanReference(this.reference));
            const files = await this.referenceFiles;
            for (const record of records) {
              if (digest && record.sha256 !== digest) continue;
              for (const folder of files.get(record.filename) ?? []) {
                if (await handleMatches(folder, record)) return reused();
              }
            }
          }
          return false;
        }
      };
      __name(_ArchiveLookup, "ArchiveLookup");
      ArchiveLookup = _ArchiveLookup;
      _ArchiveBatch = class _ArchiveBatch {
        constructor(directory, force, history = archiveHistory, template = "", lookup = new ArchiveLookup(history)) {
          this.directory = directory;
          this.force = force;
          this.history = history;
          this.template = template;
          this.lookup = lookup;
          this.savedThisBatch = /* @__PURE__ */ new Set();
          this.folderBatches = /* @__PURE__ */ new Map();
        }
        async forMedia(media) {
          const path = archivePath(this.template, media, Config.global.features.plain_names);
          return this.forPath(path);
        }
        async forPath(path) {
          if (path.length === 0) return this;
          const key2 = path.join("/");
          const previous = this.folderBatches.get(key2);
          if (previous) return previous;
          const batch = navigator.locks.request(LOCK, async () => {
            await ensureWritable(this.directory.handle);
            let handle = this.directory.handle;
            for (const name of path) handle = await handle.getDirectoryHandle(name, { create: true });
            const directory = await registerDirectory(handle, [this.directory.label, ...path].join(" / "), this.history);
            return new _ArchiveBatch(directory, this.force, this.history, "", this.lookup);
          }).catch((error) => {
            this.folderBatches.delete(key2);
            throw error;
          });
          this.folderBatches.set(key2, batch);
          return batch;
        }
        async hasFile(media) {
          if (this.force && !this.savedThisBatch.has(this.mediaKey(media))) return false;
          await ensureWritable(this.directory.handle);
          return this.lookup.hasFile(media, this.directory);
        }
        async saveMetadata({ filename, blob, data }) {
          const { handle } = this.directory;
          await navigator.locks.request(LOCK, async () => {
            await ensureWritable(handle);
            for (let number2 = 1; ; number2++) {
              const name = number2 === 1 ? filename : withSuffix(filename, number2);
              const existing2 = await fileHandle(handle, name);
              if (existing2 === "directory") continue;
              if (existing2) {
                const file = await existing2.getFile();
                if (file.size > 4 * 1024 * 1024) continue;
                const raw = await file.text();
                try {
                  const prior = JSON.parse(raw);
                  if (prior?.format === data.format && prior.version === data.version && prior.awemeId === data.awemeId && Array.isArray(prior.parts)) return;
                } catch {
                }
                continue;
              }
              const target2 = await handle.getFileHandle(name, { create: true });
              try {
                await writeArchiveFile(target2, blob);
              } catch (error) {
                if ((await target2.getFile()).size === 0) await handle.removeEntry(name);
                throw error;
              }
              return;
            }
          });
        }
        async save(media, blob, filename) {
          const { handle, id: directoryId } = this.directory;
          const requestedName = normalizeFilename(filename);
          await navigator.locks.request(LOCK, async () => {
            await ensureWritable(handle);
            const bytes = blob.size;
            const sha256 = await fingerprint(blob);
            if (!this.force && await this.lookup.hasFile(media, this.directory, sha256)) return;
            let name = requestedName;
            for (let number2 = 2; ; number2++) {
              const existing2 = await fileHandle(handle, name);
              if (!existing2) {
                const file = await handle.getFileHandle(name, { create: true });
                try {
                  await writeArchiveFile(file, blob);
                } catch (error) {
                  try {
                    if ((await file.getFile()).size === 0) await handle.removeEntry(name);
                  } catch {
                  }
                  throw error;
                }
                break;
              }
              if (!this.force && existing2 !== "directory" && await matches(existing2, bytes, sha256)) break;
              name = withSuffix(requestedName, number2);
            }
            await this.history.record({ ...media, directoryId, filename: name, bytes, sha256, savedAt: Date.now() });
            if (this.force) this.savedThisBatch.add(this.mediaKey(media));
          });
        }
        mediaKey({ workId, kind, index }) {
          return `${workId}/${kind}/${index}`;
        }
      };
      __name(_ArchiveBatch, "ArchiveBatch");
      ArchiveBatch = _ArchiveBatch;
      _BatchDestination = class _BatchDestination extends Emitter {
        constructor(history = archiveHistory) {
          super();
          this.history = history;
          this.forceNextBatch = false;
          this.message = "";
          if (typeof window !== "undefined" && typeof window.BroadcastChannel === "function") {
            this.channel = new window.BroadcastChannel(DESTINATION_CHANNEL);
            this.channel.onmessage = ({ data }) => {
              if (data === "saved") this.destinationSaved();
            };
          }
        }
        get supported() {
          return Boolean(directoryPicker() && navigator.locks);
        }
        async read() {
          const saved = await this.history.setting(DESTINATION_KEY);
          const rootId = saved?.rootId || await this.history.setting("root");
          const root = rootId ? await this.history.directory(rootId) : void 0;
          return { enabled: saved?.enabled ?? false, template: saved?.template ?? "", root, reference: saved?.reference };
        }
        async chooseRoot(previous) {
          const picker = directoryPicker();
          if (!picker || !this.supported) throw new Error("当前浏览器不支持选择本地保存根目录。");
          try {
            const handle = await picker({ mode: "readwrite", startIn: previous?.handle });
            await ensureWritable(handle);
            return await navigator.locks.request(LOCK, () => registerDirectory(handle, handle.name, this.history));
          } catch (error) {
            if (errorName(error) === "AbortError") return;
            throw error;
          }
        }
        async authorize(root) {
          if (await writablePermission(root.handle).requestPermission(READ_WRITE) !== "granted") return false;
          this.message = "";
          this.emit("changed");
          return true;
        }
        async chooseReference(previous) {
          const picker = directoryPicker();
          if (!picker) throw new ArchiveReferenceUnavailable(REFERENCE_PERMISSION_ERROR);
          try {
            return await picker({ mode: "read", startIn: previous });
          } catch (error) {
            if (errorName(error) === "AbortError") return;
            throw new ArchiveReferenceUnavailable(REFERENCE_PERMISSION_ERROR);
          }
        }
        async authorizeReference(reference) {
          try {
            return await writablePermission(reference).requestPermission(READ) === "granted";
          } catch {
            throw new ArchiveReferenceUnavailable(REFERENCE_PERMISSION_ERROR);
          }
        }
        async save({ enabled, template, root, reference }) {
          if (enabled && !root) throw new Error("请先选择并授权保存根目录。");
          archivePath(template);
          await this.history.saveSetting(DESTINATION_KEY, { enabled, template: template.trim(), rootId: root?.id, reference });
          this.channel?.postMessage("saved");
          this.destinationSaved();
        }
        destinationSaved() {
          this.message = "";
          this.emit("saved");
          this.emit("changed");
        }
        async lookup(reference, force = false, collection) {
          if (collection?.localOnly) reference = void 0;
          if (reference && !force) {
            const granted = await writablePermission(reference).queryPermission(READ).catch(() => "denied");
            if (granted !== "granted") throw new ArchiveReferenceUnavailable(REFERENCE_PERMISSION_ERROR);
          }
          return new ArchiveLookup(this.history, reference, collection);
        }
        async ordinaryLookup() {
          const settings = await this.read().catch(() => void 0);
          return settings?.reference ? this.lookup(settings.reference) : void 0;
        }
        async batch(force, collection) {
          const settings = await this.read().catch(() => void 0);
          if (!settings) throw new ArchiveSettingsUnavailable("无法读取本地保存目录设置。");
          const { enabled, template, root, reference } = settings;
          if (!enabled) {
            if (collection?.localOnly) throw new Error("保留完整副本需要先在设置中启用本地保存目录。");
            return;
          }
          const problem = !this.supported ? "当前浏览器不支持本地保存目录。" : !root ? "无法找到已配置的根目录。" : await ensureWritable(root.handle).then(() => "", archiveWriteError);
          if (problem || !root) {
            this.message = problem + " 请在设置的「本地保存目录」中处理。";
            this.emit("changed");
            throw new Error(this.message);
          }
          this.message = "";
          this.emit("changed");
          const batch = new ArchiveBatch(root, force, this.history, template, await this.lookup(reference, force, collection));
          return collection ? batch.forPath(["合集", collection.folder]) : batch;
        }
      };
      __name(_BatchDestination, "BatchDestination");
      BatchDestination = _BatchDestination;
      batchDestination = new BatchDestination();
    }
  });

  // src/handlers/profile/PublicationRange.ts
  function invalidPublicationRange({ from, to }) {
    return Boolean(from && to && from > to);
  }
  function matchesPublicationRange(timestamp, { from, to }) {
    if (!from && !to) return true;
    if (typeof timestamp !== "string" && typeof timestamp !== "number") return false;
    const seconds = Number(timestamp);
    if (!(seconds > 0)) return false;
    const date = new Date(seconds * 1e3);
    if (!Number.isFinite(date.getTime())) return false;
    const day = [String(date.getFullYear()).padStart(4, "0"), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
    return (!from || day >= from) && (!to || day <= to);
  }
  var init_PublicationRange = __esm({
    "src/handlers/profile/PublicationRange.ts"() {
      "use strict";
      __name(invalidPublicationRange, "invalidPublicationRange");
      __name(matchesPublicationRange, "matchesPublicationRange");
    }
  });

  // src/core/download/ArchiveVolumes.ts
  function filenameAuthor(file) {
    const shortId = BigInt(file.workId).toString(36);
    const marker = file.filename.indexOf(`_${shortId}_`);
    if (marker <= 0) return "";
    return file.filename.slice(0, marker).replace(file.kind === "cover" ? /^thumb_/ : /^$/, "");
  }
  function validateArchiveLimit(value) {
    if (!Number.isInteger(value) || value < 1 || value > 100) throw new Error("单个 JSON 上限请输入 1–100 MiB 的整数。");
    return value;
  }
  function filterArchive(snapshot, filter) {
    if (invalidPublicationRange(filter)) throw new Error("下载开始日期不能晚于结束日期。");
    const legacyName = filter.legacyName?.trim();
    if (!filter.from && !filter.to && !filter.author && !legacyName) return snapshot;
    const files = snapshot.files.filter(
      (record) => matchesPublicationRange(record.savedAt / 1e3, filter) && (!filter.author || (filter.author === "unknown" ? !record.authorSecUid : record.authorSecUid === filter.author)) && (!legacyName || !record.authorSecUid && filenameAuthor(record) === legacyName)
    );
    const matchedAuthors = new Set(files.map((file) => file.authorSecUid));
    if (filter.author && filter.author !== "unknown" && !filter.from && !filter.to) matchedAuthors.add(filter.author);
    return { files, authors: snapshot.authors.filter((author) => matchedAuthors.has(author.secUid)) };
  }
  function splitArchive(snapshot, maxBytes) {
    const encoder = new TextEncoder();
    const start = '{"format":"dy-dl-local-archive","version":2,"files":[';
    const middle = '],"authors":[';
    const end = "]}";
    const overhead = start.length + middle.length + end.length;
    if (maxBytes < overhead) throw new Error("单个 JSON 上限太小。");
    const volumes = [];
    let files = [];
    let authors = [];
    let bytes = overhead;
    const flush = /* @__PURE__ */ __name(() => {
      volumes.push(start + files.join(",") + middle + authors.join(",") + end);
      files = [];
      authors = [];
      bytes = overhead;
    }, "flush");
    const append = /* @__PURE__ */ __name((json, section) => {
      const size = encoder.encode(json).byteLength;
      if (overhead + size > maxBytes) throw new Error("一条历史记录已经超过单个 JSON 上限。");
      const current2 = section === "files" ? files : authors;
      if (bytes + size + Number(current2.length > 0) > maxBytes) flush();
      const target2 = section === "files" ? files : authors;
      bytes += size + Number(target2.length > 0);
      target2.push(json);
    }, "append");
    for (const record of snapshot.files) append(JSON.stringify(record), "files");
    for (const author of snapshot.authors) {
      const json = JSON.stringify(author);
      if (encoder.encode(json).byteLength <= maxBytes - overhead) {
        append(json, "authors");
        continue;
      }
      const prefix = `{"secUid":${JSON.stringify(author.secUid)},"history":[`;
      let entries = [];
      let size = overhead + encoder.encode(prefix).byteLength + 2;
      for (const entry of author.history) {
        const item = JSON.stringify(entry);
        const itemSize = encoder.encode(item).byteLength;
        if (entries.length && size + itemSize + 1 > maxBytes) {
          append(prefix + entries.join(",") + "]}", "authors");
          flush();
          entries = [];
          size = overhead + encoder.encode(prefix).byteLength + 2;
        }
        entries.push(item);
        size += itemSize + Number(entries.length > 1);
      }
      if (entries.length) append(prefix + entries.join(",") + "]}", "authors");
    }
    if (files.length || authors.length || volumes.length === 0) flush();
    return volumes;
  }
  var DEFAULT_ARCHIVE_MIB, MIB, ARCHIVE_LIMIT_SETTING;
  var init_ArchiveVolumes = __esm({
    "src/core/download/ArchiveVolumes.ts"() {
      "use strict";
      init_PublicationRange();
      DEFAULT_ARCHIVE_MIB = 10;
      MIB = 1024 * 1024;
      ARCHIVE_LIMIT_SETTING = "archive-json-limit-mib";
      __name(filenameAuthor, "filenameAuthor");
      __name(validateArchiveLimit, "validateArchiveLimit");
      __name(filterArchive, "filterArchive");
      __name(splitArchive, "splitArchive");
    }
  });

  // src/core/download/ArchiveBackup.ts
  function archiveSavePicker() {
    const page = typeof unsafeWindow === "undefined" ? window : unsafeWindow;
    return page.showSaveFilePicker?.bind(page);
  }
  function canChooseArchiveBackup() {
    return Boolean(archiveSavePicker() && navigator.locks);
  }
  function canChooseArchiveFolder() {
    return Boolean(directoryPicker() && navigator.locks);
  }
  async function archiveLimitMiB() {
    return await archiveHistory.setting(ARCHIVE_LIMIT_SETTING) ?? DEFAULT_ARCHIVE_MIB;
  }
  function setArchiveLimitMiB(value) {
    return archiveHistory.saveSetting(ARCHIVE_LIMIT_SETTING, validateArchiveLimit(value));
  }
  async function archiveExportVolumes(filter, limit) {
    return splitArchive(filterArchive(await archiveHistory.snapshot(), filter), validateArchiveLimit(limit) * MIB);
  }
  function volumeName(index) {
    return `下载历史-${String(index + 1).padStart(5, "0")}.json`;
  }
  async function writeVolumes(folder, volumes) {
    for (const [index, json] of volumes.entries()) {
      const handle = await folder.getFileHandle(volumeName(index), { create: true });
      await writeArchiveFile(handle, new Blob([json], { type: JSON_TYPE }));
    }
    const excess = [];
    for await (const entry of folder.values()) {
      const index = VOLUME_NAME.exec(entry.name)?.[1];
      if (entry.kind === "file" && index && Number(index) > volumes.length) excess.push(entry.name);
    }
    for (const name of excess) await folder.removeEntry(name);
  }
  async function exportArchiveFolder(filter, limit) {
    const picker = directoryPicker();
    if (!picker || !canChooseArchiveFolder()) throw new Error("当前浏览器不支持选择导出目录。");
    const root = await picker({ mode: "readwrite" });
    const volumes = await archiveExportVolumes(filter, limit);
    const name = `抖音下载历史-${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}-${crypto.randomUUID().slice(0, 8)}`;
    const folder = await root.getDirectoryHandle(name, { create: true });
    await writeVolumes(folder, volumes);
    return { count: volumes.length, name };
  }
  async function saveFolderBackup(folder) {
    const pointer = await folder.getFileHandle(POINTER, { create: true });
    const active = (await (await pointer.getFile()).text()).trim().split("\n")[0];
    if (active && active !== "A" && active !== "B") throw new Error("备份目录的索引无法读取。");
    const next = active === "A" ? "B" : "A";
    const volumes = await archiveExportVolumes({ from: "", to: "" }, await archiveLimitMiB());
    const slot = await folder.getDirectoryHandle(next, { create: true });
    await writeVolumes(slot, volumes);
    await writeArchiveFile(pointer, new Blob([`${next}
请从该子目录导入本次的全部 ${volumes.length} 个 JSON。
`], { type: "text/plain;charset=utf-8" }));
  }
  async function chooseArchiveBackupFolder() {
    const picker = directoryPicker();
    if (!picker || !canChooseArchiveFolder()) throw new Error("当前浏览器不支持选择备份目录。");
    const root = await picker({ mode: "readwrite" });
    const folder = await root.getDirectoryHandle(`抖音历史自动备份-${crypto.randomUUID().slice(0, 8)}`, { create: true });
    return navigator.locks.request(BACKUP_LOCK, async () => {
      await saveFolderBackup(folder);
      await archiveHistory.saveSetting(BACKUP_FOLDER, folder);
      return folder.name;
    });
  }
  async function saveBackup(handle) {
    const volumes = await archiveExportVolumes({ from: "", to: "" }, await archiveLimitMiB());
    if (volumes.length !== 1) throw new Error("历史超过单个 JSON 上限，请选择自动备份目录。");
    const existing2 = await handle.getFile();
    if (existing2.size) {
      try {
        parseArchiveJSON(await existing2.text());
      } catch {
        throw new Error("备份文件已有其他内容，请选择新的 JSON 文件。");
      }
    }
    await writeArchiveFile(handle, new Blob(volumes, { type: JSON_TYPE }));
  }
  async function chooseArchiveBackup() {
    const picker = archiveSavePicker();
    if (!picker || !canChooseArchiveBackup()) throw new Error("当前浏览器不支持选择自动备份文件。");
    const handle = await picker({ suggestedName: "douyin-local-archive.json", types: [{ description: "JSON", accept: { [JSON_TYPE]: [".json"] } }] });
    return navigator.locks.request(BACKUP_LOCK, async () => {
      await saveBackup(handle);
      await archiveHistory.saveSetting(BACKUP, handle);
      await archiveHistory.saveSetting(BACKUP_FOLDER, null);
      return handle.name;
    });
  }
  async function archiveBackupName() {
    const folder = await archiveHistory.setting(BACKUP_FOLDER);
    return folder?.name ?? (await archiveHistory.setting(BACKUP))?.name;
  }
  async function disableArchiveBackup() {
    await navigator.locks.request(BACKUP_LOCK, async () => {
      await archiveHistory.saveSetting(BACKUP, null);
      await archiveHistory.saveSetting(BACKUP_FOLDER, null);
    });
  }
  async function backupArchiveAfterBatch() {
    if (!navigator.locks) return;
    return navigator.locks.request(BACKUP_LOCK, async () => {
      const folder = await archiveHistory.setting(BACKUP_FOLDER);
      if (folder) {
        if (await writablePermission(folder).queryPermission({ mode: "readwrite" }) !== "granted") return "自动备份目录缺少写入权限，请重新选择目录。";
        await saveFolderBackup(folder);
        return "本地下载记录已分卷备份。";
      }
      const handle = await archiveHistory.setting(BACKUP);
      if (!handle) return;
      if (await writablePermission(handle).queryPermission({ mode: "readwrite" }) !== "granted") {
        return "自动备份缺少写入权限，请在下载历史中重新选择备份文件。";
      }
      await saveBackup(handle);
      return "本地下载记录已自动备份。";
    }).catch((error) => error instanceof Error ? error.message : "自动备份失败，请在下载历史中检查备份位置。");
  }
  var BACKUP, BACKUP_FOLDER, BACKUP_LOCK, JSON_TYPE, POINTER, VOLUME_NAME;
  var init_ArchiveBackup = __esm({
    "src/core/download/ArchiveBackup.ts"() {
      "use strict";
      init_ArchiveHistory();
      init_BatchArchive();
      init_ArchiveVolumes();
      BACKUP = "backup";
      BACKUP_FOLDER = "backup-folder";
      BACKUP_LOCK = "dy-dl-local-archive-backup";
      JSON_TYPE = "application/json";
      POINTER = "最新备份.txt";
      VOLUME_NAME = /^下载历史-(\d{5,})\.json$/;
      __name(archiveSavePicker, "archiveSavePicker");
      __name(canChooseArchiveBackup, "canChooseArchiveBackup");
      __name(canChooseArchiveFolder, "canChooseArchiveFolder");
      __name(archiveLimitMiB, "archiveLimitMiB");
      __name(setArchiveLimitMiB, "setArchiveLimitMiB");
      __name(archiveExportVolumes, "archiveExportVolumes");
      __name(volumeName, "volumeName");
      __name(writeVolumes, "writeVolumes");
      __name(exportArchiveFolder, "exportArchiveFolder");
      __name(saveFolderBackup, "saveFolderBackup");
      __name(chooseArchiveBackupFolder, "chooseArchiveBackupFolder");
      __name(saveBackup, "saveBackup");
      __name(chooseArchiveBackup, "chooseArchiveBackup");
      __name(archiveBackupName, "archiveBackupName");
      __name(disableArchiveBackup, "disableArchiveBackup");
      __name(backupArchiveAfterBatch, "backupArchiveAfterBatch");
    }
  });

  // src/core/download/ImageProcessor.ts
  var _ImageProcessor, ImageProcessor;
  var init_ImageProcessor = __esm({
    "src/core/download/ImageProcessor.ts"() {
      "use strict";
      _ImageProcessor = class _ImageProcessor {
        constructor(config = {}) {
          this.resizeMap = {
            "2k_max": 2048,
            "1k_max": 1024,
            "960_max": 960,
            "640_max": 640,
            "512_max": 512
          };
          this.config = {
            image_convert_codecs: "default",
            image_resize_codecs: "default",
            image_quality: 80,
            ...config
          };
        }
        /**
         * 根据配置判断是否需要压缩转码
         */
        is_need_convert(width, height) {
          const { image_convert_codecs, image_resize_codecs } = this.config;
          const need_format = image_convert_codecs !== "default";
          const resize_target = this.resizeMap[image_resize_codecs] ?? Infinity;
          const need_resize = width > resize_target || height > resize_target;
          return need_format || need_resize;
        }
        /**
         * 主入口
         */
        async process(file) {
          const bitmap = await createImageBitmap(file);
          let { width, height } = bitmap;
          if (!this.is_need_convert(width, height)) {
            bitmap.close();
            return { blob: file };
          }
          ;
          ({ width, height } = this._resize(width, height));
          const canvas = this._createCanvas(width, height);
          const ctx = canvas.getContext("2d");
          const outputType = this._getOutputType(file.type);
          if (outputType === "image/jpeg") {
            ctx.fillStyle = "#fff";
            ctx.fillRect(0, 0, width, height);
          }
          try {
            ctx.drawImage(bitmap, 0, 0, width, height);
          } finally {
            bitmap.close();
          }
          const blob = await this._toBlob(canvas, outputType);
          return { blob, outputType };
        }
        /**
         * resize 逻辑
         * @private
         */
        _resize(width, height) {
          const mode = this.config.image_resize_codecs;
          const maxEdge = this.resizeMap[mode];
          if (!maxEdge) return { width, height };
          const scale = Math.min(1, maxEdge / Math.max(width, height));
          return {
            width: Math.round(width * scale),
            height: Math.round(height * scale)
          };
        }
        /**
         * canvas 创建（兼容 fallback）
         * @private
         */
        _createCanvas(width, height) {
          if (typeof OffscreenCanvas !== "undefined") {
            return new OffscreenCanvas(width, height);
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          return canvas;
        }
        /**
         * 输出格式决策
         * @private
         */
        _getOutputType(inputType) {
          const codec = this.config.image_convert_codecs;
          if (codec === "png") return "image/png";
          if (codec === "jpg") return "image/jpeg";
          if (codec === "webp") return "image/webp";
          if (inputType === "image/png") return "image/png";
          if (inputType === "image/webp") return "image/webp";
          return "image/jpeg";
        }
        /**
         * 质量归一化
         * @private
         */
        _normalizeQuality() {
          const q = this.config.image_quality;
          if (!q) return 0.8;
          return Math.min(1, Math.max(0.1, q / 100));
        }
        /**
         * toBlob 封装（兼容 HTMLCanvas）
         * @private
         */
        _toBlob(canvas, type) {
          const quality = this._normalizeQuality();
          if (canvas.convertToBlob) {
            return canvas.convertToBlob({ type, quality });
          }
          return new Promise((resolve) => {
            ;
            canvas.toBlob((b) => resolve(b), type, quality);
          });
        }
      };
      __name(_ImageProcessor, "ImageProcessor");
      ImageProcessor = _ImageProcessor;
    }
  });

  // src/core/download/AuthorRegister.ts
  function asText(value, max) {
    if (typeof value !== "string") return void 0;
    return value.trim().slice(0, max) || void 0;
  }
  function visibleDouyinId() {
    const header = document.querySelector('[data-e2e="user-info"]');
    const number2 = document.querySelector('[data-e2e="user-info-douyin-number"]');
    const match = (number2 ?? header)?.textContent?.match(/抖音号\s*[:：]\s*([\w.-]+)/);
    return asText(match?.[1], 100);
  }
  function observation(author, visibleId) {
    return {
      nickname: asText(author?.nickname, 300),
      douyinId: visibleId || asText(author?.uniqueId, 100) || asText(author?.unique_id, 100) || asText(author?.user_unique_id, 100),
      observedAt: Date.now()
    };
  }
  async function observeVisitedAuthor(mediaList) {
    try {
      const secUid = location.pathname.match(/^\/user\/([\w-]+)\/?$/)?.[1];
      if (!validSecUid(secUid)) {
        lastProfile = "";
        return;
      }
      const works = mediaList.filter((media) => media.authorInfo?.secUid === secUid);
      const observed = observation(works[0]?.authorInfo, visibleDouyinId());
      if (!observed.nickname && !observed.douyinId) return;
      const workIds = works.map((media) => media.awemeId).filter(validWorkId);
      const signature = JSON.stringify([secUid, observed.nickname, observed.douyinId, workIds]);
      if (signature === lastProfile) return;
      lastProfile = signature;
      const recorded = await archiveHistory.associateAuthor(secUid, workIds);
      if (await archiveHistory.observeAuthor(secUid, observed, recorded)) authorRegisterChanged();
    } catch (error) {
      lastProfile = "";
      console.warn("[dy-dl]读取作者登记失败", error);
    }
  }
  async function registerDownloadedAuthor(media) {
    try {
      const author = media?.authorInfo;
      const secUid = author?.secUid;
      if (!validSecUid(secUid)) return;
      if (validWorkId(media.awemeId)) await archiveHistory.associateAuthor(secUid, [media.awemeId]);
      const isAuthorProfile = typeof location !== "undefined" && location.pathname.replace(/\/$/, "") === "/user/" + secUid;
      if (await archiveHistory.observeAuthor(secUid, observation(author, isAuthorProfile ? visibleDouyinId() : void 0), true)) authorRegisterChanged();
    } catch (error) {
      console.warn("[dy-dl]保存作者登记失败", error);
    }
  }
  function markdownText(value) {
    return value?.replace(/[\r\n]/g, " ").replace(/[&<>|\\`*_[\]]/g, (character) => `&#${character.charCodeAt(0)};`) || "—";
  }
  function authorMarkdown(authors) {
    const rows = authors.flatMap(
      (author) => author.history.map((event, index) => ({ author, event, status: index === author.history.length - 1 ? "当前" : "过时" }))
    );
    rows.sort((a, b) => a.event.observedAt - b.event.observedAt || a.author.secUid.localeCompare(b.author.secUid));
    return [
      MARKDOWN_HEADER,
      "# 抖音已下载作者",
      "",
      "| 登记时间 | 昵称 | 抖音号 | 主页 | 状态 |",
      "| --- | --- | --- | --- | --- |",
      ...rows.map(
        ({ author, event, status }) => `| ${new Date(event.observedAt).toISOString()} | ${markdownText(event.nickname)} | ${markdownText(event.douyinId)} | [打开主页](${authorHome(author.secUid)}) | ${status} |`
      ),
      ""
    ].join("\n");
  }
  function notifyChanged() {
    window.dispatchEvent(new Event(CHANGE));
  }
  function watchAuthorRegister(listener) {
    window.addEventListener(CHANGE, listener);
    return () => window.removeEventListener(CHANGE, listener);
  }
  async function authorMarkdownStatus() {
    const [mirror, error] = await Promise.all([
      archiveHistory.setting(MARKDOWN_KEY),
      archiveHistory.setting(MARKDOWN_ERROR)
    ]);
    return { name: mirror?.handle.name, error };
  }
  function canSyncAuthorMarkdown() {
    return Boolean(archiveSavePicker() && navigator.locks);
  }
  async function writeAuthorMarkdown(handle, prior) {
    const next = authorMarkdown(await archiveHistory.registeredAuthors());
    const existing2 = await (await handle.getFile()).text();
    if (existing2 === next) return next;
    if (existing2 && existing2 !== prior) throw new Error("Markdown 已有其他内容或被手动编辑，请选择新的文件。");
    await writeArchiveFile(handle, new Blob([next], { type: "text/markdown;charset=utf-8" }));
    return next;
  }
  async function chooseAuthorMarkdown() {
    const picker = archiveSavePicker();
    if (!picker || !canSyncAuthorMarkdown()) throw new Error("当前浏览器不支持自动同步 Markdown。");
    const handle = await picker({ suggestedName: MARKDOWN_NAME, types: [{ description: "Markdown", accept: { "text/markdown": [".md"] } }] });
    await navigator.locks.request(MARKDOWN_LOCK, async () => {
      const previous = await archiveHistory.setting(MARKDOWN_KEY);
      const prior = previous && await handle.isSameEntry(previous.handle) ? previous.lastWritten : void 0;
      const lastWritten = await writeAuthorMarkdown(handle, prior);
      await archiveHistory.saveSetting(MARKDOWN_KEY, { handle, lastWritten });
      await archiveHistory.saveSetting(MARKDOWN_ERROR, "");
    });
    notifyChanged();
    channel?.postMessage(null);
  }
  async function disableAuthorMarkdown() {
    await navigator.locks.request(MARKDOWN_LOCK, async () => {
      await archiveHistory.saveSetting(MARKDOWN_KEY, null);
      await archiveHistory.saveSetting(MARKDOWN_ERROR, "");
    });
    notifyChanged();
    channel?.postMessage(null);
  }
  async function syncAuthorMarkdown() {
    if (!navigator.locks) return;
    await navigator.locks.request(MARKDOWN_LOCK, async () => {
      const mirror = await archiveHistory.setting(MARKDOWN_KEY);
      if (!mirror) return;
      try {
        if (await writablePermission(mirror.handle).queryPermission({ mode: "readwrite" }) !== "granted") {
          throw new Error("Markdown 缺少写入权限，请重新授权。");
        }
        const lastWritten = await writeAuthorMarkdown(mirror.handle, mirror.lastWritten);
        if (lastWritten !== mirror.lastWritten) await archiveHistory.saveSetting(MARKDOWN_KEY, { ...mirror, lastWritten });
        await archiveHistory.saveSetting(MARKDOWN_ERROR, "");
      } catch (error) {
        await archiveHistory.saveSetting(MARKDOWN_ERROR, error instanceof Error ? error.message : "Markdown 同步失败。");
      }
    });
  }
  function authorRegisterChanged() {
    notifyChanged();
    channel?.postMessage(null);
    void syncAuthorMarkdown().catch((error) => console.warn("[dy-dl]作者登记 Markdown 同步失败", error)).finally(() => {
      notifyChanged();
      channel?.postMessage(null);
    });
  }
  var MARKDOWN_KEY, MARKDOWN_ERROR, MARKDOWN_LOCK, MARKDOWN_NAME, MARKDOWN_HEADER, CHANGE, channel, lastProfile;
  var init_AuthorRegister = __esm({
    "src/core/download/AuthorRegister.ts"() {
      "use strict";
      init_ArchiveBackup();
      init_ArchiveHistory();
      init_AuthorRegisterData();
      init_BatchArchive();
      MARKDOWN_KEY = "author-register-markdown";
      MARKDOWN_ERROR = "author-register-markdown-error";
      MARKDOWN_LOCK = "dy-dl-author-markdown";
      MARKDOWN_NAME = "抖音已下载作者.md";
      MARKDOWN_HEADER = "<!-- dy-dl-author-register -->";
      CHANGE = "dy-dl-author-register-changed";
      channel = typeof window !== "undefined" && typeof window.BroadcastChannel === "function" ? new window.BroadcastChannel(CHANGE) : void 0;
      __name(asText, "asText");
      __name(visibleDouyinId, "visibleDouyinId");
      __name(observation, "observation");
      lastProfile = "";
      __name(observeVisitedAuthor, "observeVisitedAuthor");
      __name(registerDownloadedAuthor, "registerDownloadedAuthor");
      __name(markdownText, "markdownText");
      __name(authorMarkdown, "authorMarkdown");
      __name(notifyChanged, "notifyChanged");
      if (channel) channel.onmessage = notifyChanged;
      __name(watchAuthorRegister, "watchAuthorRegister");
      __name(authorMarkdownStatus, "authorMarkdownStatus");
      __name(canSyncAuthorMarkdown, "canSyncAuthorMarkdown");
      __name(writeAuthorMarkdown, "writeAuthorMarkdown");
      __name(chooseAuthorMarkdown, "chooseAuthorMarkdown");
      __name(disableAuthorMarkdown, "disableAuthorMarkdown");
      __name(syncAuthorMarkdown, "syncAuthorMarkdown");
      __name(authorRegisterChanged, "authorRegisterChanged");
    }
  });

  // src/handlers/PlayerAdapter.ts
  function hasMediaShape(media) {
    if (!media || typeof media !== "object") return false;
    const hasAwemeId = typeof media.awemeId === "string" || typeof media.awemeId === "number";
    return hasAwemeId && (!!media.articleInfo?.articleId || !!media.video || Array.isArray(media.images));
  }
  function isVideoElement(value) {
    try {
      return Boolean(value && (value.tagName === "VIDEO" || value.localName === "video"));
    } catch {
      return false;
    }
  }
  function getDouyinPlayer() {
    try {
      const isolated = window.player;
      if (isolated) return isolated;
      return typeof unsafeWindow !== "undefined" ? unsafeWindow.player : null;
    } catch {
      return null;
    }
  }
  function isNewPlayer(player) {
    return Boolean(player?._config?._config?.pluginsConfig);
  }
  function readPlayerMedia(player) {
    if (!player) return null;
    try {
      const pluginsConfig = player?._config?._config?.pluginsConfig;
      if (pluginsConfig && typeof pluginsConfig === "object") {
        for (const key2 of NEW_PLAYER_MEDIA_PLUGINS) {
          const awemeInfo = pluginsConfig[key2]?.awemeInfo;
          if (hasMediaShape(awemeInfo)) return awemeInfo;
        }
      }
      if (hasMediaShape(player?.config?.awemeInfo)) return player.config.awemeInfo;
      if (hasMediaShape(player?.controls?.playerConfig?.awemeInfo)) return player.controls.playerConfig.awemeInfo;
    } catch {
      return null;
    }
    return null;
  }
  function readPlayerVideoElement(player) {
    try {
      const directCandidates = [player?.video, player?.controls?.video, player?._video, player?._core?._media];
      for (const candidate of directCandidates) {
        if (isVideoElement(candidate)) return candidate;
      }
    } catch {
    }
    for (const selector2 of ACTIVE_VIDEO_SELECTORS) {
      const video = document.querySelector(selector2);
      if (video) return video;
    }
    return document.querySelector("video");
  }
  function readPlayerVideoSize(player) {
    const media = readPlayerMedia(player);
    const video = media?.video;
    if (video?.width && video?.height) return { width: video.width, height: video.height };
    const videoEl = readPlayerVideoElement(player);
    if (videoEl?.videoWidth && videoEl?.videoHeight) return { width: videoEl.videoWidth, height: videoEl.videoHeight };
    return null;
  }
  function subscribePlayer(player, handler) {
    try {
      if (!player || typeof player.on !== "function") return () => {
      };
      const on = player.on.bind(player);
      const off = typeof player.off === "function" ? player.off.bind(player) : typeof player.removeListener === "function" ? player.removeListener.bind(player) : null;
      const events = ["play", "seeked"];
      for (const event of events) {
        try {
          on(event, handler);
        } catch {
        }
      }
      return () => {
        if (!off) return;
        for (const event of events) off(event, handler);
      };
    } catch {
      return () => {
      };
    }
  }
  var NEW_PLAYER_MEDIA_PLUGINS, ACTIVE_VIDEO_SELECTORS;
  var init_PlayerAdapter = __esm({
    "src/handlers/PlayerAdapter.ts"() {
      "use strict";
      NEW_PLAYER_MEDIA_PLUGINS = ["WatchLaterPlugin", "DanmakuPlugin", "PlayClaritySettingPlugin", "Pip"];
      ACTIVE_VIDEO_SELECTORS = [
        "#sliderVideo video",
        '[data-e2e="feed-active-video"] video',
        ".slider-video video",
        ".douyin-player-video-container video",
        ".xg-video-container video"
      ];
      __name(hasMediaShape, "hasMediaShape");
      __name(isVideoElement, "isVideoElement");
      __name(getDouyinPlayer, "getDouyinPlayer");
      __name(isNewPlayer, "isNewPlayer");
      __name(readPlayerMedia, "readPlayerMedia");
      __name(readPlayerVideoElement, "readPlayerVideoElement");
      __name(readPlayerVideoSize, "readPlayerVideoSize");
      __name(subscribePlayer, "subscribePlayer");
    }
  });

  // src/core/download/WorkMetadata.ts
  function workMetadata(media) {
    const id = media.awemeId;
    if (!validWorkId(id)) throw new Error("缺少作品 ID，无法保存元数据");
    const author = media.authorInfo;
    const secUid = text(author?.secUid);
    const album = Boolean(media.images?.length);
    const type = isArticle(media) ? "article" : album ? "note" : "video";
    const created = Number(media.createTime);
    const timestamp = new Date(created * 1e3);
    const data = {
      format: "dy-dl-work",
      version: 1,
      awemeId: id,
      type,
      url: `https://www.douyin.com/${type}/${id}`,
      desc: text(media.desc),
      title: text(media.articleInfo?.articleTitle),
      createTime: created > 0 && Number.isFinite(timestamp.getTime()) ? created : void 0,
      publishedAt: created > 0 && Number.isFinite(timestamp.getTime()) ? timestamp.toISOString() : void 0,
      author: {
        uid: text(author?.uid) || text(media.authorUserId),
        secUid,
        nickname: text(author?.nickname),
        douyinId: text(author?.uniqueId) || (author?.shortId !== "0" ? text(author?.shortId) : void 0),
        url: secUid ? "https://www.douyin.com/user/" + encodeURIComponent(secUid) : void 0
      },
      hashtags: Array.from(new Set((media.textExtra || []).map((tag) => text(tag?.hashtagName)).filter(Boolean))),
      music: media.music && { title: text(media.music.title) || text(media.music.musicName), author: text(media.music.author) },
      stats: media.stats && {
        diggCount: number(media.stats.diggCount),
        commentCount: number(media.stats.commentCount),
        collectCount: number(media.stats.collectCount),
        shareCount: number(media.stats.shareCount)
      },
      parts: contentParts(media).map(({ kind, index }) => {
        if (kind === "article") return { kind, index };
        const slide = media.images?.[index - 1];
        const item = album ? kind === "image" ? slide : slide?.video : media.video;
        return { index, kind, width: number(item?.width), height: number(item?.height), duration: number(item?.duration), bytes: number(item?.dataSize) };
      }),
      capturedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    return { filename: `作品_${id}.json`, data, blob: new Blob([JSON.stringify(data, null, 2) + "\n"], { type: "application/json;charset=utf-8" }) };
  }
  var text, number;
  var init_WorkMetadata = __esm({
    "src/core/download/WorkMetadata.ts"() {
      "use strict";
      init_Article();
      init_ArchiveHistory();
      text = /* @__PURE__ */ __name((value) => typeof value === "string" ? value : void 0, "text");
      number = /* @__PURE__ */ __name((value) => typeof value === "number" && Number.isFinite(value) ? value : void 0, "number");
      __name(workMetadata, "workMetadata");
    }
  });

  // src/handlers/article/ArticleArchive.ts
  async function hash(blob) {
    const sum = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
    return [...new Uint8Array(sum)].map((x) => x.toString(16).padStart(2, "0")).join("");
  }
  async function existing(dir, name) {
    try {
      return await dir.getFileHandle(name);
    } catch (error) {
      if (error.name === "NotFoundError") return null;
      if (error.name === "TypeMismatchError") return "folder";
      throw error;
    }
  }
  async function write(dir, name, blob, kind, index, doc, revision) {
    const handle = dir.directory.handle;
    if (await existing(handle, name)) throw new Error("文章目录出现同名文件，请重试。");
    const file = await handle.getFileHandle(name, { create: true });
    try {
      await writeArchiveFile(file, blob);
    } catch (e) {
      if ((await file.getFile()).size === 0) await handle.removeEntry(name);
      throw e;
    }
    await archiveHistory.record({
      workId: doc.id,
      kind,
      index,
      directoryId: dir.directory.id,
      filename: name,
      bytes: blob.size,
      sha256: await hash(blob),
      savedAt: Date.now(),
      articleRevision: revision
    });
  }
  async function target(parent, doc, base, revision) {
    const records = (await archiveHistory.forWorks([doc.id]))[0]?.records?.filter((r) => r.articleRevision === revision) ?? [];
    const root = parent.directory.handle;
    for (let suffix = 1; suffix <= 999; suffix++) {
      const stem = suffix === 1 ? base : base + "_" + suffix;
      const name = stem + ".md";
      const file = await existing(root, name);
      if (file === "folder") continue;
      if (file) {
        const record = records.find((r) => r.directoryId === parent.directory.id && r.kind === "article" && r.filename === name);
        if (parent.force || !record || await hash(await file.getFile()) !== record.sha256) continue;
      }
      let handle;
      try {
        handle = await root.getDirectoryHandle(stem);
      } catch (e) {
        if (e.name === "TypeMismatchError") continue;
        if (e.name !== "NotFoundError") throw e;
      }
      const found = /* @__PURE__ */ new Map();
      if (handle) {
        if (parent.force) continue;
        let conflict = false;
        const files = handle;
        for await (const item of files.values()) {
          if (item.kind !== "file") {
            conflict = true;
            break;
          }
          const possible = records.filter(
            (r2) => r2.kind === "article-image" && r2.filename === item.name && r2.index <= doc.figures.length && item.name.startsWith(num(r2.index) + ".") && /^\d+\.(webp|jpg|png|gif|avif)$/.test(item.name)
          );
          if (!possible.length) {
            conflict = true;
            break;
          }
          const saved = await item.getFile();
          const digest = await hash(saved);
          const r = possible.find((entry) => entry.sha256 === digest && entry.bytes === saved.size);
          if (!r || found.has(r.index)) {
            conflict = true;
            break;
          }
          found.set(r.index, item.name);
        }
        if (conflict) continue;
      }
      return { stem, folder: await parent.forPath([stem]), found, hasBody: !!file };
    }
    throw new Error("没有可用的文章文件名。");
  }
  async function saveDocument(doc, job, fetchImage) {
    const archive = job.archive;
    const base = articleStem(doc, job.plain, job.prefix);
    const files = /* @__PURE__ */ new Map();
    const profile = doc.figures.length ? job.settings.codec === "original" ? "original" : job.settings : null;
    const revision = await hash(
      new Blob([
        JSON.stringify([
          doc.title,
          doc.author,
          doc.stamp,
          doc.text,
          doc.figures.map((f) => [f.alt, f.width, f.height, new URL(f.urls[f.urls.length - 1]).pathname.split("~")[0]]),
          profile
        ])
      ])
    );
    const output = archive ? await target(archive, doc, base, revision) : null;
    const stem = output?.stem ?? base;
    const names = [];
    const path = "文章/" + stem;
    if (!archive) files.set(path + "/", new Blob());
    for (let i = 0; i < doc.figures.length; i++) {
      const index = i + 1;
      const prior = output?.found.get(index);
      if (prior) {
        names.push(prior);
        continue;
      }
      job.progress?.("保存配图 " + index + " / " + doc.figures.length);
      const { ext, blob } = await fetchImage(i);
      const name = num(index) + "." + ext;
      if (output) await write(output.folder, name, blob, "article-image", index, doc, revision);
      else files.set(path + "/" + name, blob);
      names.push(name);
    }
    const body = new Blob([markdown(doc, stem, names)], { type: "text/markdown;charset=utf-8" });
    if (job.metadata) {
      const snapshot = workMetadata(doc.media);
      if (archive) await archive.saveMetadata(snapshot);
      else files.set("文章/" + snapshot.filename, snapshot.blob);
    }
    if (archive) {
      if (output?.hasBody) {
        const prior = await (await archive.directory.handle.getFileHandle(stem + ".md")).getFile();
        if (await hash(prior) !== await hash(body)) throw new Error("配图类型或正文发生变化，请保留原件并另存。");
      } else await write(archive, stem + ".md", body, "article", 1, doc, revision);
    } else files.set(path + ".md", body);
    return { files, stem, reused: output?.found.size ?? 0 };
  }
  var num;
  var init_ArticleArchive = __esm({
    "src/handlers/article/ArticleArchive.ts"() {
      "use strict";
      init_ArchiveHistory();
      init_BatchArchive();
      init_WorkMetadata();
      init_Article();
      __name(hash, "hash");
      num = /* @__PURE__ */ __name((index) => String(index).padStart(3, "0"), "num");
      __name(existing, "existing");
      __name(write, "write");
      __name(target, "target");
      __name(saveDocument, "saveDocument");
    }
  });

  // src/handlers/article/ArticleZip.ts
  async function crc32(blob) {
    let value = 4294967295;
    for (const b of new Uint8Array(await blob.arrayBuffer())) value = value >>> 8 ^ table[(value ^ b) & 255];
    return (value ^ 4294967295) >>> 0;
  }
  async function zipArticles(files) {
    if (!files.size || files.size > 65535) throw new Error("请分批导出文章。");
    const entries = [], index = [];
    let offset = 0, indexSize = 0;
    const now = /* @__PURE__ */ new Date();
    const time = now.getHours() << 11 | now.getMinutes() << 5 | now.getSeconds() >> 1;
    const date = now.getFullYear() - 1980 << 9 | now.getMonth() + 1 << 5 | now.getDate();
    for (const [path, blob] of files) {
      const name = new TextEncoder().encode(path);
      if (name.length > 65535 || offset + indexSize + blob.size + 98 + 2 * name.length > 4294967295) throw new Error("压缩包过大，请分批导出文章。");
      const local = new DataView(new ArrayBuffer(30));
      local.setUint32(0, 67324752, true);
      local.setUint16(4, 20, true);
      local.setUint16(6, 2048, true);
      local.setUint16(10, time, true);
      local.setUint16(12, date, true);
      local.setUint32(14, await crc32(blob), true);
      local.setUint32(18, blob.size, true);
      local.setUint32(22, blob.size, true);
      local.setUint16(26, name.length, true);
      const row = new DataView(new ArrayBuffer(46));
      row.setUint32(0, 33639248, true);
      row.setUint16(4, 20, true);
      new Uint8Array(row.buffer, 6, 26).set(new Uint8Array(local.buffer, 4));
      row.setUint32(38, path.endsWith("/") ? 16 : 0, true);
      row.setUint32(42, offset, true);
      entries.push(local.buffer, name, blob);
      index.push(row.buffer, name);
      offset += 30 + name.length + blob.size;
      indexSize += 46 + name.length;
    }
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 101010256, true);
    end.setUint16(8, files.size, true);
    end.setUint16(10, files.size, true);
    end.setUint32(12, indexSize, true);
    end.setUint32(16, offset, true);
    return new Blob([...entries, ...index, end.buffer], { type: "application/zip" });
  }
  var table;
  var init_ArticleZip = __esm({
    "src/handlers/article/ArticleZip.ts"() {
      "use strict";
      table = Uint32Array.from({ length: 256 }, (_, i) => {
        for (let n = 0; n < 8; n++) i = i >>> 1 ^ (i & 1 ? 3988292384 : 0);
        return i;
      });
      __name(crc32, "crc32");
      __name(zipArticles, "zipArticles");
    }
  });

  // src/handlers/article/ArticleDownload.ts
  async function publishArticles(files, ids, downloader2) {
    if (!ids.length) return;
    const name = "抖音文章_" + ids[0] + (ids.length > 1 ? "_等" + ids.length + "篇" : "") + ".zip";
    await downloader2.download_blob(await zipArticles(files), name);
    for (const id of ids) await archiveHistory.recordBrowserDownload(id, "content", "article:1");
  }
  async function request(url, picture2 = false) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 22e3);
    try {
      const win = typeof unsafeWindow === "undefined" ? window : unsafeWindow;
      const response = await win.fetch(url, { signal: ctrl.signal, credentials: picture2 ? "omit" : "same-origin", redirect: "error" });
      if (!response.ok) throw new Error((picture2 ? "配图" : "文章") + "请求失败（" + response.status + "）。");
      return picture2 ? await response.blob() : await response.json();
    } catch (error) {
      if (ctrl.signal.aborted) throw Object.assign(new Error("请求超时，请重试。"), { cause: error });
      if (error instanceof SyntaxError) throw Object.assign(new Error("页面没有提供可读取的文章详情。"), { cause: error });
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }
  async function resolveArticle(id, hint) {
    if (!validWorkId(id)) throw new Error("无效的文章编号。");
    const current2 = articleId(location.href) === id ? readPlayerMedia(getDouyinPlayer()) : null;
    for (const media of [current2, hint]) {
      if (media?.awemeId !== id) continue;
      if (media.isPrivate) throw new Error("当前文章不可下载。");
      if (media.articleInfo?.articleId && media.articleInfo.articleId !== id) throw new Error("当前文章编号不符，已停止。");
      if (media.articleInfo?.hasMore === false && media.articleInfo.articleContent && media.articleInfo.feData) {
        try {
          return parseArticle(id, media);
        } catch {
        }
      }
    }
    const url = new URL("/aweme/v1/web/aweme/detail/", location.origin);
    url.search = new URLSearchParams({ aweme_id: id, aid: "6383", device_platform: "webapp" }).toString();
    const response = await request(url.href);
    if (response?.status_code !== 0 || response?.aweme_detail?.aweme_id !== id) throw new Error("未能取得对应文章，请打开原文确认可访问。");
    return parseArticle(id, articleMedia(response.aweme_detail));
  }
  async function picture(doc, index, options3) {
    const figure = doc.figures[index];
    for (const url of figure.urls) {
      try {
        const source2 = await request(url, true);
        const ext = extByMime[source2.type.split(";")[0].toLowerCase()];
        if (!source2.size || !ext) continue;
        if (options3.codec === "original" || ext === "gif") {
          const bitmap = await createImageBitmap(source2);
          bitmap.close();
          return { blob: source2, ext };
        }
        const converter = new ImageProcessor({ image_convert_codecs: options3.codec, image_quality: options3.quality, image_resize_codecs: options3.edge });
        const { blob } = await converter.process(source2);
        if (blob.size && extByMime[blob.type] === options3.codec) return { blob, ext: options3.codec };
      } catch {
      }
    }
    throw new Error("第 " + (index + 1) + " 张配图下载或转换失败，正文未写入。");
  }
  async function downloadArticle(id, downloader2, options3 = {}) {
    const doc = await resolveArticle(id, options3.media);
    const settings = options3.settings ?? await loadOptions();
    const archive = options3.archive ? await (await options3.archive.forMedia(doc.media)).forPath(options3.prefix ? [] : ["文章"]) : void 0;
    const run = /* @__PURE__ */ __name(() => saveDocument(
      doc,
      { archive, settings, plain: Config.global.features.plain_names, metadata: Config.global.features.save_work_metadata, prefix: options3.prefix, progress: options3.progress },
      (i) => picture(doc, i, settings)
    ), "run");
    const result = archive ? await navigator.locks.request("dy-dl-article-" + doc.id, run) : await run();
    if (archive) await registerDownloadedAuthor(doc.media);
    else if (options3.bundle) {
      for (const name of result.files.keys()) if (options3.bundle.has(name)) throw new Error("批次中有同名文章，请分开导出。");
      for (const [name, blob] of result.files) options3.bundle.set(name, blob);
    } else {
      await downloader2.download_blob(await zipArticles(result.files), result.stem + ".zip");
      await archiveHistory.recordBrowserDownload(id, "content", "article:1");
    }
    return { title: doc.title, count: doc.figures.length, stem: result.stem, reused: result.reused };
  }
  var key, loadOptions, saveOptions, extByMime;
  var init_ArticleDownload = __esm({
    "src/handlers/article/ArticleDownload.ts"() {
      "use strict";
      init_Config();
      init_ArchiveHistory();
      init_ImageProcessor();
      init_AuthorRegister();
      init_PlayerAdapter();
      init_Article();
      init_ArticleArchive();
      init_ArticleZip();
      key = "article-options-v1";
      loadOptions = /* @__PURE__ */ __name(async () => optionsFor(await archiveHistory.setting(key)), "loadOptions");
      saveOptions = /* @__PURE__ */ __name((options3) => archiveHistory.saveSetting(key, optionsFor(options3)), "saveOptions");
      __name(publishArticles, "publishArticles");
      __name(request, "request");
      __name(resolveArticle, "resolveArticle");
      extByMime = { "image/jpeg": "jpg", "image/png": "png", "image/gif": "gif", "image/avif": "avif", "image/webp": "webp" };
      __name(picture, "picture");
      __name(downloadArticle, "downloadArticle");
    }
  });

  // src/ui/collectionStyles.ts
  var panelStyles;
  var init_collectionStyles = __esm({
    "src/ui/collectionStyles.ts"() {
      "use strict";
      panelStyles = `
:host{all:initial;position:fixed;right:16px;bottom:16px;z-index:2147483600;color-scheme:dark;color:#f7f7fa;font:14px/1.45 system-ui,"Microsoft YaHei",sans-serif}
*{box-sizing:border-box}
section,.launch{background:#1c1c23;border:1px solid #ffffff20;box-shadow:0 6px 28px #0006}
section{width:min(408px,calc(100vw - 32px));max-height:calc(100dvh - 32px);display:flex;flex-direction:column;gap:10px;border-radius:15px;padding:16px;overflow:auto;overscroll-behavior:contain}
section>*{flex:none}
header,.line,.actions,.range,.row,label{display:flex;align-items:center;gap:8px}
header,.line{justify-content:space-between;flex-wrap:wrap}
header{border-bottom:1px solid #ffffff18;padding-bottom:10px}
header>div{flex:1;min-width:0}
header small{letter-spacing:2px;color:#ff809c;font-weight:600}
strong{font-size:17px;display:block;white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
button,input{font:inherit;color:inherit}
button{background:#33333d;border:1px solid transparent;padding:6px 11px;cursor:pointer;border-radius:7px;font-size:13px;font-weight:600;white-space:nowrap}
button:hover:not(:disabled){filter:brightness(1.18)}
button:disabled{opacity:.52;cursor:default}
button:focus-visible,a:focus-visible,input:focus-visible{outline:2px solid #ffa6ba;outline-offset:1px}
.launch{border-radius:20px;padding:8px 15px;background:#d91f4a;color:white}
.primary{background:#dd244e;color:white;padding:9px 13px;flex-grow:1;font-size:14px}
.accent{color:#ffb3c4;background:#542c3c}
a,.link{color:#ff91ab;font-size:13px;background:none;text-decoration:none;padding:0 3px}
a:hover,.link:hover{text-decoration:underline}
.actions{flex-wrap:wrap}
.range input{flex:1;min-width:0;background:#141418;border:1px solid #ffffff26;padding:6px 10px;border-radius:6px}
.rows{flex:1 1 auto;max-height:min(39dvh,360px);min-height:76px;overflow:auto;background:#16161c;border-radius:8px;overscroll-behavior:contain;scrollbar-width:thin}
.row{font-size:13px;min-height:40px;padding:8px 10px;gap:6px;border-top:1px solid #ffffff0e}
.row:first-child{border:none}
label{cursor:pointer}
label.row:hover{background:#ffffff0a}
input[type=checkbox]{accent-color:#ef365d;flex:none;width:16px;height:16px;margin:0}
.num{color:#b7b7c8;min-width:2ch;font-variant-numeric:tabular-nums}
.desc{min-width:0;flex:1;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
small,.hint,.ok,.warn{font-size:12px}
small.warn{display:block}
.hint{color:#bebecb;overflow-wrap:anywhere}
.ok{color:#6be4b4}
.warn{color:#ffc77a;overflow-wrap:anywhere}
.line b{font-size:14px}
.line span{font-size:12px;color:#c4c4d0}
.destination{display:grid;gap:5px;font-size:13px}
progress{width:100%;accent-color:#fb4167;height:8px}
@media(max-width:380px){section{padding:10px;gap:8px}.actions{gap:4px}button{padding:6px 8px}.row{padding:8px 6px}}
`;
    }
  });

  // src/ui/ArticleTitle.ts
  function findHeading(id) {
    const groups = document.querySelectorAll('[data-e2e="video-detail"] .leftContainer .semi-image-preview-group');
    const candidates = [];
    for (const group of groups) {
      const body = group.previousElementSibling;
      const header = group.parentElement?.previousElementSibling;
      const title = header?.firstElementChild;
      if (!body || !(header instanceof HTMLElement) || !title || !header.offsetWidth || group.parentElement?.nextElementSibling?.getAttribute("data-e2e") !== "player-container")
        continue;
      const key2 = Object.keys(body).find((key3) => key3.startsWith("__reactFiber$"));
      let media;
      for (let node = key2 && body[key2], n = 0; node && n < 30; node = node.return, n++) {
        const work = node.memoizedProps?.awemeInfo;
        if (work?.articleInfo?.articleId) {
          media = work;
          break;
        }
      }
      media ?? (media = readPlayerMedia(getDouyinPlayer()));
      if (media?.awemeId !== id || media.articleInfo?.articleId !== id || media.isPrivate) continue;
      if (!media.articleInfo.articleTitle || title.textContent?.trim() !== media.articleInfo.articleTitle.trim()) continue;
      candidates.push({ header, media });
    }
    return candidates.length === 1 ? candidates[0] : void 0;
  }
  var styles, _ArticleTitle, ArticleTitle;
  var init_ArticleTitle = __esm({
    "src/ui/ArticleTitle.ts"() {
      "use strict";
      init_Article();
      init_PlayerAdapter();
      styles = [
        ".dy-dl-article-header{display:grid!important;grid-template-columns:minmax(0,1fr) auto;column-gap:14px;align-items:start}",
        ".dy-dl-article-header>:first-child{grid-column:1;grid-row:1;min-width:0;overflow-wrap:anywhere;white-space:normal}",
        ".dy-dl-article-header>:not(:first-child):not(.dy-dl-article-btn){grid-column:1/-1}",
        ".dy-dl-article-header>.dy-dl-article-btn{grid-column:2;grid-row:1;justify-self:end;display:inline-flex;flex:none;align-items:center;justify-content:center;gap:6px;cursor:pointer;white-space:nowrap;font:500 14px/20px system-ui,'Microsoft YaHei',sans-serif;padding:6px 12px;border:0;border-radius:6px;background:color-mix(in srgb,currentColor 10%,transparent);transition:background .15s}",
        ".dy-dl-article-header>.dy-dl-article-btn:hover{background:color-mix(in srgb,currentColor 18%,transparent)}",
        ".dy-dl-article-header>.dy-dl-article-btn:focus-visible{outline:2px solid currentColor;outline-offset:2px}",
        ".dy-dl-article-header>.dy-dl-article-btn:disabled{opacity:.65;cursor:progress}",
        "@media(max-width:560px){.dy-dl-article-header{column-gap:8px}.dy-dl-article-header>.dy-dl-article-btn{font-size:13px;padding:5px 8px}.dy-dl-article-btn svg{display:none}}"
      ].join("\n");
      __name(findHeading, "findHeading");
      _ArticleTitle = class _ArticleTitle {
        constructor(handler) {
          this.handler = handler;
        }
        clear() {
          this.button?.remove();
          this.header?.classList.remove("dy-dl-article-header");
          this.header = void 0;
          this.button = void 0;
        }
        sync(id) {
          const found = id ? findHeading(id) : void 0;
          if (!found || !id) {
            this.clear();
            return false;
          }
          const { header } = found;
          if (this.header === header && this.button?.parentElement === header && this.button.dataset.workId === id) {
            header.classList.add("dy-dl-article-header");
            return true;
          }
          this.clear();
          if (!this.style?.isConnected) {
            this.style = document.createElement("style");
            this.style.textContent = styles;
            document.head.append(this.style);
          }
          const button = document.createElement("button");
          button.type = "button";
          button.className = "LV01TNDE download-button dy-dl-article-btn";
          button.dataset.workId = id;
          button.title = "保存当前文章和配图";
          button.style.color = getComputedStyle(header.firstElementChild).color;
          button.innerHTML = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/></svg>';
          const label = document.createElement("span");
          label.textContent = "下载文章";
          button.append(label);
          button.addEventListener("click", async (e) => {
            e.preventDefault();
            e.stopPropagation();
            const current2 = articleId(location.href);
            const entry = current2 === id ? findHeading(id) : void 0;
            if (!entry || entry.header !== header) {
              this.sync(current2);
              return;
            }
            button.disabled = true;
            label.textContent = "保存中…";
            try {
              await this.handler.download_current_media({ media: entry.media, target: button });
            } finally {
              button.disabled = false;
              label.textContent = "下载文章";
            }
          });
          header.classList.add("dy-dl-article-header");
          header.append(button);
          this.button = button;
          this.header = header;
          return true;
        }
      };
      __name(_ArticleTitle, "ArticleTitle");
      ArticleTitle = _ArticleTitle;
    }
  });

  // node_modules/.pnpm/preact@10.28.2/node_modules/preact/jsx-runtime/src/utils.js
  var init_utils = __esm({
    "node_modules/.pnpm/preact@10.28.2/node_modules/preact/jsx-runtime/src/utils.js"() {
    }
  });

  // node_modules/.pnpm/preact@10.28.2/node_modules/preact/jsx-runtime/src/index.js
  function createVNode2(type, props2, key2, isStaticChildren, __source, __self) {
    if (!props2) props2 = {};
    let normalizedProps = props2, ref, i;
    if ("ref" in normalizedProps) {
      normalizedProps = {};
      for (i in props2) {
        if (i == "ref") {
          ref = props2[i];
        } else {
          normalizedProps[i] = props2[i];
        }
      }
    }
    const vnode = {
      type,
      props: normalizedProps,
      key: key2,
      ref,
      _children: null,
      _parent: null,
      _depth: 0,
      _dom: null,
      _component: null,
      constructor: void 0,
      _original: --vnodeId2,
      _index: -1,
      _flags: 0,
      __source,
      __self
    };
    if (typeof type === "function" && (ref = type.defaultProps)) {
      for (i in ref)
        if (normalizedProps[i] === void 0) {
          normalizedProps[i] = ref[i];
        }
    }
    if (options_default.vnode) options_default.vnode(vnode);
    return vnode;
  }
  var vnodeId2;
  var init_src3 = __esm({
    "node_modules/.pnpm/preact@10.28.2/node_modules/preact/jsx-runtime/src/index.js"() {
      init_src();
      init_utils();
      init_constants();
      vnodeId2 = 0;
      __name(createVNode2, "createVNode");
    }
  });

  // src/ui/ArticlePanel.tsx
  function currentId() {
    return articleId(location.href);
  }
  function description(error) {
    return error instanceof Error ? error.message.slice(0, 180) : "未完成，请重试。";
  }
  function ArticlePanel({ handler, data }) {
    const [current2, setCurrent] = useState(currentId);
    const [inline, setInline] = useState(false);
    const [expanded, setExpanded] = useState(false);
    const [input, setInput] = useState("");
    const [options3, setOptions] = useState(defaults);
    const [target2, setTarget] = useState("");
    const [reports, setReports] = useState([]);
    const [status, setStatus] = useState("");
    const [error, setError] = useState("");
    const [phase, setPhase] = useState("ready");
    const pause = useRef(false);
    const resume = useRef(null);
    const stop = useRef(false);
    const runLock = useRef(false);
    const autoLink = useRef(false);
    const [total, setTotal] = useState(0);
    const busy = phase !== "ready";
    const { ids, invalid } = articleLinks(input);
    const failed = reports.filter((r) => !r.ok);
    const original = options3.codec === "original";
    const editLinks = /* @__PURE__ */ __name((value, automatic = false) => {
      autoLink.current = automatic;
      setInput(value);
      setError("");
      setStatus("");
      setReports([]);
    }, "editLinks");
    const setLinks = /* @__PURE__ */ __name((entries) => editLinks([...new Set(entries)].map(articleUrl).join("\n")), "setLinks");
    const open = /* @__PURE__ */ __name(() => {
      const id = currentId();
      setCurrent(id);
      if (!busy && id && (!input.trim() || autoLink.current && input !== articleUrl(id))) editLinks(articleUrl(id), true);
      setExpanded(true);
    }, "open");
    useEffect(() => {
      const title = new ArticleTitle(handler);
      const sync = /* @__PURE__ */ __name(() => {
        const id = currentId();
        setCurrent(id);
        setInline(title.sync(id));
      }, "sync");
      sync();
      const timer = window.setInterval(sync, 900);
      window.addEventListener("popstate", sync);
      return () => {
        clearInterval(timer);
        window.removeEventListener("popstate", sync);
        title.clear();
      };
    }, []);
    useEffect(() => {
      if (!busy && autoLink.current) {
        const value = current2 ? articleUrl(current2) : "";
        if (value !== input) editLinks(value, true);
      }
    }, [current2, busy]);
    useEffect(() => {
      window.addEventListener("dy-dl-open-articles", open);
      return () => window.removeEventListener("dy-dl-open-articles", open);
    }, [input, busy]);
    useEffect(() => {
      if (!expanded || busy) return;
      let valid = true;
      void Promise.all([loadOptions(), batchDestination.read()]).then(([pref, d]) => {
        if (!valid) return;
        setOptions(pref);
        setTarget(d.enabled ? "本地目录 · " + [d.root ? d.root.label || "已选目录" : "未授权", d.template, "文章"].filter(Boolean).join(" / ") : "浏览器下载 · 本批合为一个 ZIP");
      }).catch(() => {
        if (valid) setError("无法读取保存设置，请检查本地存储。");
      });
      return () => {
        valid = false;
      };
    }, [expanded, busy]);
    const choose = /* @__PURE__ */ __name((change) => {
      setOptions(optionsFor({ ...options3, ...change }));
      setStatus("");
    }, "choose");
    const collect = /* @__PURE__ */ __name(() => {
      const found = data.collectCurrentFeedMedia().filter(isArticle).map((m) => m.awemeId);
      if (!found.length) {
        setError("当前列表还没有识别到文章。可粘贴独立文章链接。");
        return;
      }
      setLinks([...ids, ...found]);
    }, "collect");
    const release = /* @__PURE__ */ __name(() => {
      pause.current = false;
      resume.current?.();
      resume.current = null;
    }, "release");
    const start = /* @__PURE__ */ __name(async (queue) => {
      if (runLock.current || !queue.length) return;
      if (autoLink.current && queue[0] !== currentId()) {
        setCurrent(currentId());
        return;
      }
      if (handler.downloading) {
        setError("请先完成其他下载任务。");
        return;
      }
      runLock.current = true;
      const unlock = handler._flag_start_download();
      setPhase("running");
      setTotal(queue.length);
      setReports([]);
      setError("");
      setStatus("准备保存…");
      stop.current = false;
      pause.current = false;
      const result = [];
      let archive;
      try {
        const settings = optionsFor(options3);
        await saveOptions(settings);
        archive = await batchDestination.batch(false);
        const bundle = archive ? void 0 : /* @__PURE__ */ new Map();
        for (const [i, id] of queue.entries()) {
          if (pause.current && !stop.current) {
            setPhase("paused");
            setStatus("已暂停 · 已处理 " + i + " / " + queue.length);
            await new Promise((resolve) => {
              resume.current = resolve;
            });
            setPhase("running");
          }
          if (stop.current) break;
          const progress = /* @__PURE__ */ __name((msg) => setStatus(i + 1 + " / " + queue.length + " · " + msg), "progress");
          progress("读取文章");
          try {
            const row = await downloadArticle(id, handler.downloader, { media: data.feedMediaCache.get(id), settings, archive, bundle, progress });
            result.push({ id, ok: true, label: row.title + " · " + row.count + " 张图" + (row.reused ? "，复用 " + row.reused + " 张" : "") });
          } catch (e) {
            result.push({ id, ok: false, label: description(e) });
          }
          setReports(result.slice());
          if (i + 1 < queue.length) await new Promise((r) => setTimeout(r, 500));
        }
        const successes = result.filter((r) => r.ok);
        if (bundle?.size) {
          setStatus("正在打包…");
          try {
            await publishArticles(
              bundle,
              successes.map((row) => row.id),
              handler.downloader
            );
          } catch (e) {
            setReports(result.map((r) => r.ok ? { ...r, ok: false, label: "未交给浏览器，请重试或分批保存。" } : r));
            throw e;
          }
        }
        const backup = archive ? await backupArchiveAfterBatch() : "";
        setStatus((stop.current ? "已停止 · " : "") + (archive ? "已保存 " : "已交给浏览器 ") + successes.length + " / " + queue.length + " 篇" + (backup ? " · " + backup : ""));
        if (!archive && !successes.length) setStatus("没有可导出的文章。");
      } catch (e) {
        setError(description(e));
        setStatus("本批未完成。");
      } finally {
        release();
        unlock();
        runLock.current = false;
        setPhase("ready");
      }
    }, "start");
    if (!expanded)
      return current2 || busy ? /* @__PURE__ */ createVNode2("button", { class: "launch", onClick: open, children: busy ? phase === "paused" ? "文章已暂停" : "文章下载中" : inline ? "文章批量下载" : "下载文章" }) : null;
    return /* @__PURE__ */ createVNode2(
      "section",
      {
        "aria-label": "文章下载",
        onKeyDown: (e) => {
          e.stopPropagation();
          if (e.key === "Escape") setExpanded(false);
        },
        children: [
          /* @__PURE__ */ createVNode2("header", { children: [
            /* @__PURE__ */ createVNode2("div", { children: [
              /* @__PURE__ */ createVNode2("small", { children: "文章下载" }),
              /* @__PURE__ */ createVNode2("strong", { children: "Markdown 与同名图片目录" })
            ] }),
            /* @__PURE__ */ createVNode2("button", { onClick: () => setExpanded(false), children: "收起" })
          ] }),
          /* @__PURE__ */ createVNode2("div", { class: "line", children: [
            /* @__PURE__ */ createVNode2("b", { children: [
              "文章链接 · ",
              ids.length,
              " 篇"
            ] }),
            /* @__PURE__ */ createVNode2("div", { class: "actions", children: [
              current2 && /* @__PURE__ */ createVNode2("button", { class: "link", disabled: busy || !!invalid, onClick: () => setLinks([...ids, current2]), children: "加入当前文章" }),
              data.isProfilePage() && /* @__PURE__ */ createVNode2("button", { class: "link", disabled: busy || !!invalid, onClick: collect, children: "加入已加载文章" }),
              /* @__PURE__ */ createVNode2("button", { class: "link", disabled: busy, onClick: () => setLinks([]), children: "清空" })
            ] })
          ] }),
          /* @__PURE__ */ createVNode2(
            "textarea",
            {
              "aria-label": "文章链接",
              rows: 3,
              spellcheck: false,
              disabled: busy,
              value: input,
              placeholder: "每行一个 https://www.douyin.com/article/… 链接，重复编号自动合并",
              onInput: (e) => editLinks(e.currentTarget.value)
            }
          ),
          !!invalid && /* @__PURE__ */ createVNode2("div", { class: "warn", children: [
            "有 ",
            invalid,
            " 项不是完整的抖音文章链接，请修正后再保存。"
          ] }),
          /* @__PURE__ */ createVNode2("div", { class: "line", children: [
            /* @__PURE__ */ createVNode2("b", { children: "配图" }),
            /* @__PURE__ */ createVNode2("select", { disabled: busy, "aria-label": "文章图片格式", value: options3.codec, onChange: (e) => choose({ codec: e.currentTarget.value }), children: [
              /* @__PURE__ */ createVNode2("option", { value: "webp", children: "WebP" }),
              /* @__PURE__ */ createVNode2("option", { value: "jpg", children: "JPEG" }),
              /* @__PURE__ */ createVNode2("option", { value: "original", children: "原始页面图片" })
            ] }),
            /* @__PURE__ */ createVNode2(
              "select",
              {
                disabled: original || busy,
                "aria-label": "文章图片最长边",
                value: original ? "default" : options3.edge,
                onChange: (e) => choose({ edge: e.currentTarget.value }),
                children: Object.entries(edges).map(([value, label]) => /* @__PURE__ */ createVNode2("option", { value, children: value === "default" ? label : "最长边 " + label + " px" }, value))
              }
            )
          ] }),
          !original && /* @__PURE__ */ createVNode2("label", { children: [
            "质量",
            " ",
            /* @__PURE__ */ createVNode2(
              "input",
              {
                type: "range",
                "aria-label": "文章图片质量",
                min: "10",
                max: "100",
                value: options3.quality,
                disabled: busy,
                onInput: (e) => choose({ quality: Number(e.currentTarget.value) })
              }
            ),
            /* @__PURE__ */ createVNode2("output", { children: options3.quality })
          ] }),
          /* @__PURE__ */ createVNode2("div", { class: "line", children: [
            /* @__PURE__ */ createVNode2("span", { children: "下载时记住这些选项" }),
            /* @__PURE__ */ createVNode2(
              "button",
              {
                class: "link",
                disabled: busy,
                onClick: () => void saveOptions(options3).then(() => setStatus("文章选项已保存。")).catch((e) => setError(description(e))),
                children: "只保存选项"
              }
            )
          ] }),
          /* @__PURE__ */ createVNode2("div", { class: "destination", children: [
            /* @__PURE__ */ createVNode2("span", { class: "hint", children: target2 }),
            /* @__PURE__ */ createVNode2(
              "button",
              {
                class: "link",
                disabled: busy,
                onClick: () => {
                  setExpanded(false);
                  void handler.open_config_modal();
                },
                children: "设置保存目录"
              }
            )
          ] }),
          busy && /* @__PURE__ */ createVNode2("progress", { max: total || 1, value: reports.length }),
          /* @__PURE__ */ createVNode2("div", { role: "status", class: "hint", children: status }),
          error && /* @__PURE__ */ createVNode2("div", { role: "alert", class: "warn", children: error }),
          !!reports.length && /* @__PURE__ */ createVNode2("div", { class: "rows", children: reports.map((r) => /* @__PURE__ */ createVNode2("div", { class: "row", children: [
            /* @__PURE__ */ createVNode2("a", { target: "_blank", rel: "noopener noreferrer", href: articleUrl(r.id), children: "原文" }),
            /* @__PURE__ */ createVNode2("span", { class: r.ok ? "desc" : "warn", children: r.label })
          ] }, r.id)) }),
          /* @__PURE__ */ createVNode2("div", { class: "actions", children: busy ? /* @__PURE__ */ createVNode2(Fragment, { children: [
            phase === "paused" ? /* @__PURE__ */ createVNode2("button", { class: "primary", onClick: release, children: "继续" }) : /* @__PURE__ */ createVNode2(
              "button",
              {
                disabled: phase === "pausing",
                onClick: () => {
                  pause.current = true;
                  setPhase("pausing");
                },
                children: phase === "pausing" ? "等待当前文章" : "暂停"
              }
            ),
            /* @__PURE__ */ createVNode2(
              "button",
              {
                onClick: () => {
                  stop.current = true;
                  release();
                  setStatus("正在结束，保留已完成的文章。");
                },
                children: "结束"
              }
            )
          ] }) : /* @__PURE__ */ createVNode2(Fragment, { children: [
            failed.length > 0 && /* @__PURE__ */ createVNode2("button", { onClick: () => void start(failed.map((r) => r.id)), children: [
              "重试失败项 (",
              failed.length,
              ")"
            ] }),
            /* @__PURE__ */ createVNode2("button", { class: "primary", disabled: !ids.length || !!invalid, onClick: () => void start(ids), children: [
              "保存文章 (",
              ids.length,
              ")"
            ] })
          ] }) })
        ]
      }
    );
  }
  function mountArticlePanel(handler, data) {
    const host = document.createElement("div");
    host.id = "dy-dl-article";
    const root = host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = panelStyles + extraStyles;
    const view = document.createElement("div");
    root.append(style, view);
    document.body.append(host);
    render(/* @__PURE__ */ createVNode2(ArticlePanel, { handler, data }), view);
    return host;
  }
  var extraStyles;
  var init_ArticlePanel = __esm({
    "src/ui/ArticlePanel.tsx"() {
      "use strict";
      init_src();
      init_src2();
      init_BatchArchive();
      init_ArchiveBackup();
      init_Article();
      init_ArticleDownload();
      init_collectionStyles();
      init_ArticleTitle();
      init_src3();
      extraStyles = `
:host{z-index:2147483601;pointer-events:none}
section,.launch{pointer-events:auto}
:host([data-collection]) .launch{margin-right:126px}
:host([data-covered]) .launch{display:none}
textarea,select{font:inherit;font-size:13px;line-height:1.45;border-radius:8px;padding:7px;border:1px solid #ffffff26;background:#141418;color:inherit;min-width:0}
textarea{width:100%;resize:vertical;min-height:65px;max-height:25vh}
input[type=range]{min-width:0;flex:1;accent-color:#fa4066}
.destination{grid-template-columns:1fr auto;align-items:center}
[role=status]:empty{display:none}
.actions button{max-width:100%}
.row a{flex:none}
`;
      __name(currentId, "currentId");
      __name(description, "description");
      __name(ArticlePanel, "ArticlePanel");
      __name(mountArticlePanel, "mountArticlePanel");
    }
  });

  // src/core/download/DownloaderLauncher.ts
  function urlFilenameFallback(url) {
    try {
      const pathname = new URL(url).pathname.split("/").pop();
      return pathname ? decodeURIComponent(pathname) : "download";
    } catch {
      return "download";
    }
  }
  var _DownloaderLauncher, DownloaderLauncher;
  var init_DownloaderLauncher = __esm({
    "src/core/download/DownloaderLauncher.ts"() {
      "use strict";
      init_format();
      init_Config();
      init_string();
      init_authorDirectory();
      __name(urlFilenameFallback, "urlFilenameFallback");
      _DownloaderLauncher = class _DownloaderLauncher {
        constructor(config = {}) {
          this._idmSeq = 1;
          this.config = {
            idmList: config.idmList || [{ id: "1" }],
            aria2List: config.aria2List || [{ domain: "http://localhost", port: "6800", path: "/jsonrpc", token: "", dir: "" }],
            bitcometList: config.bitcometList || [{ domain: "http://localhost", port: "8080", path: "/panel/task_add_httpftp_result", authName: "", authPass: "", dir: "" }],
            abdmList: config.abdmList || [{ domain: "http://localhost", port: "15151", dir: "" }],
            curlTerminal: config.curlTerminal || "wc"
          };
        }
        // ==================== Dir Template ====================
        /**
         * 简化入口：解析下载目录模板
         */
        _resolveDirTemplate(input, context, fallback = "") {
          if (typeof input !== "string" || !input.trim()) return fallback;
          try {
            const resolved = runInContext(context, input);
            return typeof resolved === "string" && resolved.trim() ? resolved : fallback;
          } catch {
            return fallback;
          }
        }
        // ==================== invoke_download ====================
        /**
         * 简化入口：调用下载器下载
         */
        async invoke_download(url, dl_name = "abdm", dir_config, options3 = {}) {
          const input_filename = options3.filename_input || urlFilenameFallback(url);
          const media = options3.media;
          const filename = normalizeFilename(input_filename);
          const isVideo = filename.endsWith(".mp4") || filename.endsWith(".webm") || filename.endsWith(".ts");
          const isImage = filename.endsWith(".jpg") || filename.endsWith(".jpeg") || filename.endsWith(".png") || filename.endsWith(".webp");
          const authorInfo = media?.authorInfo || {};
          const userId = authorInfo.uid || media?.authorUserId || authorInfo.secUid || "unknown";
          const rawName = authorInfo.nickname || "unknown";
          const nickname = Config.global.features.plain_names ? plainName(rawName) : rawName;
          const safeUserDir = formatAuthorDirectory(userId, nickname);
          const filename_base = normalizeBasename(filename.replace(/\.[^/.]+$/, ""));
          const mediaType = options3.mediaType || (isVideo ? "video" : isImage ? "image" : "other");
          const defaultDir = mediaType === "video" ? `./douyin/${safeUserDir}/videos` : mediaType === "image" ? `./douyin/${safeUserDir}/images` : `./douyin/${safeUserDir}/others`;
          const dirContext = {
            media,
            filename,
            filename_base,
            user_dir: safeUserDir,
            author_info: { ...authorInfo, nickname },
            uid: userId,
            nickname,
            aweme_id: media?.awemeId || "",
            desc: media?.desc || ""
          };
          const resolvedDir = this._resolveDirTemplate(dir_config?.[mediaType], dirContext, defaultDir);
          switch (dl_name) {
            case "idm":
              return this.launchIDM(url, filename, 0, {}, null);
            case "aria2":
              return this.launchAria2(url, filename, {}, { dir: resolvedDir });
            case "bc":
              return this.launchBitComet(url, filename, {}, { dir: resolvedDir });
            case "abdm":
              return this.launchABDM(url, filename, {}, { dir: resolvedDir });
            default:
              throw new Error(`Unknown download name: ${dl_name}`);
          }
        }
        // ==================== Config helpers ====================
        /**
         * 获取默认配置项
         */
        getDefaultConfig(type) {
          const listMap = {
            idm: this.config.idmList,
            aria2: this.config.aria2List,
            bitcomet: this.config.bitcometList,
            abdm: this.config.abdmList
          };
          const list = listMap[type];
          if (!list) throw new Error(`Unknown type: ${type}`);
          return list.find((item) => item.default) || list[0];
        }
        // ==================== Static utilities ====================
        /**
         * 标准化请求头：转换为对象，添加常用默认头
         */
        static normalizeHeaders(headers = {}, addDefault = false) {
          if (typeof headers === "string") {
            const raw = {};
            headers.split(/[\r\n]+/).forEach((line) => {
              if (!line.trim() || !line.includes(":")) return;
              const [key2, ...parts] = line.split(":");
              raw[key2.trim().toLowerCase()] = parts.join(":").trim();
            });
            headers = raw;
          }
          const newHeaders = {};
          for (const key2 of Object.keys(headers)) {
            if (/^(?:cookie2?|set-cookie2?|authorization|proxy-authorization)$/i.test(key2.trim())) continue;
            let value = headers[key2];
            if (typeof value === "object") value = JSON.stringify(value);
            else value = String(value);
            const normalizedKey = key2.toLowerCase().split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join("-");
            newHeaders[normalizedKey] = value;
          }
          if (addDefault) return newHeaders;
          return {
            Dnt: "",
            "Cache-Control": "no-cache",
            Pragma: "no-cache",
            Expires: "0",
            "User-Agent": navigator.userAgent,
            Origin: location.origin,
            Referer: `${location.origin}/`,
            ...newHeaders
          };
        }
        /**
         * 可跨域 xmlhttpRequest 请求
         * 封装 GreaseMonkey-Compatible xmlhttpRequest 实现的跨域请求，支持回调和 await 两种用法
         */
        static xmlHttpRequest(option) {
          const xhr = typeof GM_xmlhttpRequest === "function" ? GM_xmlhttpRequest : typeof GM?.xmlHttpRequest === "function" ? GM.xmlHttpRequest : null;
          if (!xhr || typeof xhr !== "function") throw new Error("GreaseMonkey 兼容 XMLHttpRequest 不可用。");
          return xhr({ ...option, anonymous: true, withCredentials: false });
        }
        /**
         * 发送HTTP请求，使用 gm-xmlhttpRequest 发起跨域请求
         */
        static request_cors(url, options3 = {}) {
          return new Promise((resolve, reject) => {
            const { method = "GET", headers = {}, body, timeout = 3e4, responseType } = options3;
            _DownloaderLauncher.xmlHttpRequest({
              method,
              url,
              headers,
              data: body,
              timeout,
              responseType,
              onload: /* @__PURE__ */ __name((res) => {
                let data = res.response;
                if (!responseType) {
                  const ct = res.responseHeaders || "";
                  if (ct.includes("application/json")) {
                    try {
                      data = JSON.parse(res.responseText);
                    } catch {
                      data = res.responseText;
                    }
                  } else data = res.responseText;
                }
                resolve({ status: res.status, data, headers: res.responseHeaders });
              }, "onload"),
              onerror: /* @__PURE__ */ __name((err) => reject(err), "onerror"),
              ontimeout: /* @__PURE__ */ __name(() => reject(new Error("Request timeout")), "ontimeout")
            });
          });
        }
        /**
         * 发送HTTP请求，默认用这个请求，不需要权限
         */
        static async request(url, options3 = {}) {
          const response = await fetch(url, options3);
          let data;
          const ct = response.headers.get("content-type");
          if (ct && ct.includes("application/json")) data = await response.json();
          else data = await response.text();
          return { status: response.status, data };
        }
        /**
         * 格式化文件大小（用于调试）
         */
        static formatSize(bytes) {
          if (bytes === 0) return "0 B";
          const k = 1024;
          const sizes = ["B", "KB", "MB", "GB", "TB"];
          const i = Math.floor(Math.log(bytes) / Math.log(k));
          return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
        }
        static commandSafeFilename(filename) {
          return normalizeFilename(filename).replace(/[!&|`"'$%]/g, "_");
        }
        /**
         * 生成cURL命令
         */
        static toCurlCommand(link, filename, headers = {}, terminal = "wc") {
          const curlCmd = terminal !== "wp" ? "curl" : "curl.exe";
          const headerArgs = Object.entries(headers).map(([k, v]) => `-H "${k}: ${v}"`).join(" ");
          const safeFilename = _DownloaderLauncher.commandSafeFilename(filename);
          return `${curlCmd} -L -C - "${link}" -o "${safeFilename}" ${headerArgs}`.trim();
        }
        /**
         * 生成BC链接（比特彗星专用）
         */
        static toBitCometLink(link, filename, headers = {}) {
          const safeFilename = _DownloaderLauncher.commandSafeFilename(filename);
          const query = new URLSearchParams();
          query.append("url", link);
          for (const [k, v] of Object.entries(headers)) query.append(k, v);
          const bcData = `AA/${encodeURIComponent(safeFilename)}/?${query.toString()}ZZ`;
          const base64Data = btoa(unescape(encodeURIComponent(bcData)));
          return `bc://http/${base64Data}`;
        }
        // ==================== Launchers ====================
        /**
         * 发送到 IDM
         */
        async launchIDM(link, filename, filesize, headers = {}, idmConfig = null) {
          filename = normalizeFilename(filename);
          const config = { ...this.getDefaultConfig("idm"), ...idmConfig };
          const clientId = config.id || "1";
          if (!clientId) throw new Error("IDM client id missing");
          const seq = ++this._idmSeq;
          const time = Date.now();
          const url = `http://127.0.0.1:1001/client/${clientId}?seq=${seq}`;
          const ext = filename.split(".").pop()?.toUpperCase() || "";
          const normHeaders = _DownloaderLauncher.normalizeHeaders(headers);
          const headersText = Object.entries(normHeaders).map(([k, v]) => `${k}: ${v}`).join("\n") + "\n";
          const fmt2 = /* @__PURE__ */ __name((key2, val) => {
            const s3 = String(val ?? "");
            return `${key2}=${new Blob([s3]).size}:${s3}`;
          }, "fmt");
          const fields = [fmt2(4, ext), fmt2(6, link), fmt2(7, location.origin), fmt2(11, headersText), fmt2(100, filename), fmt2(122, 4)];
          const data = `MSG#${seq}#13#1#10241:${seq + 1e3}:0:${time}:0:1:2:${filesize}:0,${fields.join(",")};`;
          try {
            const res = await _DownloaderLauncher.request(url, { method: "POST", headers: { "Content-Type": "text/plain" }, body: data });
            return res.data === `${seq}:3;`;
          } catch {
            console.error("IDM launch failed");
            return false;
          }
        }
        /**
         * 发送到 Aria2
         */
        async launchAria2(link, filename, headers = {}, aria2Config = null) {
          filename = normalizeFilename(filename);
          const config = { ...this.getDefaultConfig("aria2"), ...aria2Config };
          const url = `${config.domain}:${config.port}${config.path}`;
          const headerList = Object.entries(_DownloaderLauncher.normalizeHeaders(headers)).map(([k, v]) => `${k}: ${v}`);
          const params = [`token:${config.token}`, [link], { dir: config.dir || void 0, out: filename, header: headerList }];
          const rpcData = { id: Date.now(), jsonrpc: "2.0", method: "aria2.addUri", params };
          try {
            const res = await _DownloaderLauncher.request_cors(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(rpcData) });
            return !!res.data?.result;
          } catch {
            console.error("Aria2 launch failed");
            return false;
          }
        }
        /**
         * 发送到比特彗星 (BitComet)
         */
        async launchBitComet(link, filename, headers = {}, bitcometConfig = null) {
          filename = normalizeFilename(filename);
          const config = { ...this.getDefaultConfig("bitcomet"), ...bitcometConfig };
          const url = `${config.domain}:${config.port}${config.path}`;
          const formData = new URLSearchParams();
          formData.append("url", link);
          if (config.dir) formData.append("save_path", config.dir);
          formData.append("file_name", filename);
          formData.append("connection", "200");
          const normHeaders = _DownloaderLauncher.normalizeHeaders(headers);
          for (const [k, v] of Object.entries(normHeaders)) formData.append(k, v);
          const auth = btoa(`${config.authName}:${config.authPass}`);
          try {
            const res = await _DownloaderLauncher.request(url, {
              method: "POST",
              headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/x-www-form-urlencoded" },
              body: formData
            });
            return !res.data.includes("Add task failed!");
          } catch {
            console.warn("BitComet launch may have succeeded despite error");
            return true;
          }
        }
        /**
         * 发送到 AB Download Manager
         */
        async launchABDM(link, filename, headers = {}, abdmConfig = null) {
          filename = normalizeFilename(filename);
          const config = { ...this.getDefaultConfig("abdm"), ...abdmConfig };
          const url = `${config.domain}:${config.port}/start-headless-download`;
          const normHeaders = _DownloaderLauncher.normalizeHeaders(headers);
          const payload = { downloadSource: { link, headers: normHeaders, downloadPage: normHeaders["Referer"] || location.href }, name: filename };
          if (config.dir) payload.folder = config.dir;
          try {
            const res = await _DownloaderLauncher.request_cors(url, { method: "POST", headers: { "Content-Type": "text/plain;charset=UTF-8" }, body: JSON.stringify(payload) });
            return res.data === "OK";
          } catch {
            console.error("ABDM launch failed");
            return false;
          }
        }
        // ==================== 以下是同步命令生成方法（不实际唤醒）====================
        getCurlCommand(link, filename, headers = {}) {
          return _DownloaderLauncher.toCurlCommand(link, filename, headers, this.config.curlTerminal);
        }
        getBitCometLink(link, filename, headers = {}) {
          return _DownloaderLauncher.toBitCometLink(link, filename, headers);
        }
        getAria2Command(link, filename, headers = {}) {
          const headerArgs = Object.entries(headers).map(([k, v]) => `--header "${k}: ${v}"`).join(" ");
          const safeFilename = _DownloaderLauncher.commandSafeFilename(filename);
          return `aria2c "${link}" --out "${safeFilename}" ${headerArgs}`.trim();
        }
      };
      __name(_DownloaderLauncher, "DownloaderLauncher");
      DownloaderLauncher = _DownloaderLauncher;
    }
  });

  // src/core/download/Downloader.ts
  function parseMimeType(contentType) {
    return contentType.split(";")[0]?.trim().toLowerCase() ?? "";
  }
  function sanitizeFileExtension(ext) {
    return ext.match(/[a-z0-9]+/i)?.[0].toLowerCase() ?? "";
  }
  var _Downloader, Downloader;
  var init_Downloader = __esm({
    "src/core/download/Downloader.ts"() {
      "use strict";
      init_ImageProcessor();
      init_Config();
      init_DownloaderLauncher();
      init_string();
      init_BatchArchive();
      __name(parseMimeType, "parseMimeType");
      __name(sanitizeFileExtension, "sanitizeFileExtension");
      _Downloader = class _Downloader {
        /**
         * 将 WebP 图片转换为 PNG 格式
         */
        async convertWebPToPNG(blob) {
          const img = new Image();
          img.src = URL.createObjectURL(blob);
          await new Promise((resolve, reject) => {
            img.onload = () => resolve();
            img.onerror = reject;
          });
          const canvas = document.createElement("canvas");
          canvas.width = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0);
          URL.revokeObjectURL(img.src);
          return new Promise((resolve) => {
            canvas.toBlob((b) => resolve(b), "image/png");
          });
        }
        /**
         * 获取请求头
         */
        async get_headers(url) {
          try {
            const response = await fetch(url, { method: "HEAD" });
            if (!response.ok) return new Headers();
            return response.headers;
          } catch {
            return new Headers();
          }
        }
        /**
         * 根据请求头猜测完整文件名
         */
        async prepare_filename(dl_url, filename_input = "", options3 = {}) {
          let url = dl_url;
          if (url.startsWith("//")) {
            url = window.location.protocol + url;
          }
          const headers = options3.mediaType === "video" ? new Headers() : await this.get_headers(url);
          const content_disposition = headers.get("content-disposition") || "";
          const content_type = headers.get("content-type") || "";
          const content_length = headers.get("content-length") || "";
          const imagex_fmt = headers.get("Imagex-Fmt") || "";
          const mimeType = parseMimeType(content_type);
          const imagexFmt = imagex_fmt.toLowerCase();
          const isWebP = imagexFmt.includes("webp") || url.toLowerCase().includes(".webp") || mimeType.includes("webp");
          const isImage = options3.mediaType === "image" || options3.mediaType !== "video" && (!!imagex_fmt || mimeType.startsWith("image/") || isWebP);
          const isVideo = options3.mediaType === "video" || mimeType.startsWith("video/");
          let fileExtGuess = mimeType.split("/")[1]?.toLowerCase();
          if (isWebP) fileExtGuess = "webp";
          else if (imagexFmt.includes("png")) fileExtGuess = "png";
          else if (imagexFmt.includes("jpeg") || imagexFmt.includes("jpg")) fileExtGuess = "jpg";
          if (!fileExtGuess && isImage) fileExtGuess = "jpg";
          else if (!fileExtGuess) fileExtGuess = "bin";
          let determinedFileExt = sanitizeFileExtension(fileExtGuess);
          if (options3.mediaType === "video") {
            determinedFileExt = "mp4";
          } else if (content_disposition) {
            const m = content_disposition.match(/filename="(.+)"$/i);
            if (m) {
              const fe = sanitizeFileExtension(m[1].split(".").pop() ?? "");
              if (fe) determinedFileExt = fe;
            }
          }
          let filename = normalizeFilename(filename_input || new URL(url).pathname.split("/").pop() || "download");
          if (filename.endsWith(".image")) filename = filename.slice(0, -".image".length);
          filename = normalizeFilename(filename);
          let filename_base = normalizeBasename(filename.replace(/\.[^/.]+$/, ""));
          const re = new RegExp("\\." + determinedFileExt + "$", "i");
          if (!re.test(filename)) filename = normalizeFilename(filename_base + "." + determinedFileExt);
          filename = normalizeFilename(filename);
          filename_base = normalizeBasename(filename.replace(/\.[^/.]+$/, ""));
          return { filename, ext: determinedFileExt, isImage, isVideo, isWebP, headers, content_length, content_type, filename_base };
        }
        /**
         * 预下载文件
         *
         * PS: 这一步其实没有下载，而是通过浏览器的缓存读取了
         * PSS: 并且如果浏览器没有缓存，似乎会报错，因为server那边会校验cookie，我们没带上
         */
        async prepare_download_file(dl_url, filename_input = "", options3 = {}) {
          const meta = await this.prepare_filename(dl_url, filename_input, options3);
          const response = await fetch(dl_url);
          if (!response.ok) {
            return { ok: false, error_msg: "Failed to fetch the file: " + response.status };
          }
          const blob = await response.blob();
          return {
            blob,
            filename: meta.filename,
            filename_base: meta.filename_base,
            isImage: meta.isImage,
            isWebP: meta.isWebP,
            content_type: meta.content_type,
            fileExt: meta.ext,
            ok: true
          };
        }
        /**
         * 使用浏览器下载 Blob
         */
        async download_blob(blob, filename) {
          const link = document.createElement("a");
          link.style.display = "none";
          link.download = normalizeFilename(filename);
          link.href = URL.createObjectURL(blob);
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          URL.revokeObjectURL(link.href);
        }
        /**
         * 下载后处理：转码、压缩图片
         */
        async download_postprocess(blob, content_type, options3 = {}) {
          const looksLikeImage = parseMimeType(content_type).startsWith("image/") || blob.type.startsWith("image/") || options3.isImage || options3.isWebP;
          if (looksLikeImage) {
            const processor = new ImageProcessor(Config.global.clone_features());
            return processor.process(blob);
          }
          return { blob };
        }
        /**
         * 使用浏览器下载数据
         *
         * 下载文件流程:
         * 1. 预下载为 blob，读取元信息
         * 2. 如果是 webp 图片，尝试转为 png 图片
         * 3. 下载 blob
         */
        async download_using_browser(url, filename_input, options3 = {}) {
          let blob;
          let filename;
          try {
            const result = await this.prepare_download_file(url, filename_input, options3);
            if (!result.ok) return { ok: false, error_msg: result.error_msg || "预下载失败" };
            filename = result.filename;
            blob = result.blob;
            if (options3.archiveSink && (!blob?.size || /^(text\/|application\/(json|xml)(;|$))/i.test(blob.type))) {
              return { ok: false, error_msg: "媒体响应为空或格式无效" };
            }
            const { blob: new_blob, outputType } = await this.download_postprocess(blob, result.content_type ?? "", {
              isImage: result.isImage,
              isWebP: result.isWebP
            });
            blob = new_blob;
            if (outputType === "image/png") filename = result.filename_base + ".png";
            else if (outputType === "image/jpeg") filename = result.filename_base + ".jpeg";
            else if (outputType === "image/webp") filename = result.filename_base + ".webp";
          } catch {
            if (!options3.archiveSink) console.error("[dy-dl]预下载异常");
            return { ok: false, error_msg: "预下载异常" };
          }
          if (blob && filename) {
            try {
              if (options3.archiveSink) await options3.archiveSink(blob, filename);
              else await this.download_blob(blob, filename);
              return { ok: true, error_msg: "" };
            } catch (error) {
              if (options3.archiveSink) return { ok: false, error_msg: archiveWriteError(error), saveFailed: true };
              console.error("[dy-dl]下载blob失败");
              return { ok: false, error_msg: "下载失败" };
            }
          }
          return { ok: false, error_msg: "下载失败" };
        }
        /**
         * 根据配置使用不同的下载器
         */
        async download_one_url(url, filename_input, options3 = {}) {
          if (options3.archiveSink) return this.download_using_browser(url, filename_input, options3);
          const { using_downloader, downloader_config } = Config.global.features;
          switch (using_downloader) {
            case "browser":
              return this.download_using_browser(url, filename_input, options3);
            case "idm":
            case "aria2":
            case "bc":
            case "abdm": {
              let resolvedFilename = filename_input;
              try {
                const meta = await this.prepare_filename(url, filename_input, options3);
                resolvedFilename = meta.filename;
              } catch {
                console.warn("[dy-dl] prepare_filename failed, using input filename");
              }
              const launcher = new DownloaderLauncher({
                idmList: [{ id: downloader_config.idm?.id || "1" }],
                aria2List: [
                  {
                    domain: downloader_config.aria2?.domain || "http://localhost",
                    port: downloader_config.aria2?.port || "6800",
                    path: downloader_config.aria2?.path || "/jsonrpc",
                    token: downloader_config.aria2?.token ?? "",
                    dir: ""
                  }
                ],
                bitcometList: [
                  {
                    domain: downloader_config.bc?.domain || "http://localhost",
                    port: downloader_config.bc?.port || "8080",
                    path: downloader_config.bc?.path || "/panel/task_add_httpftp_result",
                    authName: downloader_config.bc?.authName ?? "",
                    authPass: downloader_config.bc?.authPass ?? "",
                    dir: ""
                  }
                ],
                abdmList: [{ domain: downloader_config.abdm?.domain || "http://localhost", port: downloader_config.abdm?.port || "15151", dir: "" }]
              });
              const ok = await launcher.invoke_download(url, using_downloader, downloader_config[using_downloader]?.dir, {
                filename_input: resolvedFilename,
                media: options3.media,
                mediaType: options3.mediaType
              });
              return { ok: !!ok, error_msg: "" };
            }
            default:
              return { ok: false, error_msg: "未知下载器" };
          }
        }
        /**
         * 下载文件，根据所有 url 逐一尝试下载
         */
        async download_file_with_error(source2, filename_input = "", fallback_src = [], options3 = {}) {
          let url_sources = [source2, ...fallback_src].filter((x) => typeof x === "string" && x.length > 0);
          url_sources = Array.from(new Set(url_sources));
          let error_msg = "";
          for (const url of url_sources) {
            const r = await this.download_one_url(url, filename_input, options3);
            error_msg = error_msg || r.error_msg;
            if (r.ok) return { ok: true, error_msg: "" };
            if (r.saveFailed) return r;
          }
          if (!options3.silent) {
            alert(error_msg && url_sources.length === 1 ? error_msg : "[dy-dl]所有尝试下载都失败，请刷新重试");
          }
          return { ok: false, error_msg };
        }
        async download_file(source2, filename_input = "", fallback_src = [], options3 = {}) {
          return (await this.download_file_with_error(source2, filename_input, fallback_src, options3)).ok;
        }
      };
      __name(_Downloader, "Downloader");
      Downloader = _Downloader;
    }
  });

  // src/ui/TooltipsButton.ts
  function renderHtml(html) {
    const div = document.createElement("div");
    div.innerHTML = html.trim();
    return div.children[0];
  }
  var _TooltipsButton, TooltipsButton;
  var init_TooltipsButton = __esm({
    "src/ui/TooltipsButton.ts"() {
      "use strict";
      __name(renderHtml, "renderHtml");
      _TooltipsButton = class _TooltipsButton {
        constructor(label, items, onclick, playerControlMode = "douyin") {
          this.label = label;
          this.items = items;
          this.onclick = onclick;
          this.playerControlMode = playerControlMode;
        }
        render() {
          const rootTag = this.playerControlMode === "xgplayer" ? "xg-icon" : "dy-icon";
          const settingClass = this.playerControlMode === "xgplayer" ? "xgplayer-playclarity-setting" : "douyin-player-playclarity-setting";
          const htmlStr = "<" + rootTag + '  class="' + settingClass + ' dy-dl-video-btn"  data-state="normal"  data-index="11">  <div class="gear isSmoothSwitchClarityLogin">    <div class="virtual"></div>    <div class="btn" tabindex="0">' + this.label + "</div>  </div></" + rootTag + ">";
          const root = renderHtml(htmlStr);
          const $gear = root.querySelector(".gear");
          const $items_list = root.querySelector(".virtual");
          const $btn = root.querySelector(".btn");
          $gear.addEventListener("mouseenter", () => $gear.classList.add("hover"));
          $gear.addEventListener("mouseleave", () => $gear.classList.remove("hover"));
          for (const item of this.items) {
            if (item.html) {
              $items_list.appendChild(renderHtml(item.html));
              continue;
            }
            if (item.render) {
              $items_list.appendChild(item.render());
              continue;
            }
            const $item = renderHtml('<div class="item">' + item.label + "</div>");
            $item.addEventListener("click", item.callback);
            $items_list.appendChild($item);
          }
          $btn.addEventListener("click", this.onclick);
          return root;
        }
      };
      __name(_TooltipsButton, "TooltipsButton");
      TooltipsButton = _TooltipsButton;
    }
  });

  // src/handlers/profile/ProfileDataService.ts
  var _ProfileDataService, ProfileDataService;
  var init_ProfileDataService = __esm({
    "src/handlers/profile/ProfileDataService.ts"() {
      "use strict";
      init_string();
      init_Article();
      _ProfileDataService = class _ProfileDataService {
        constructor() {
          this.feedMediaCache = /* @__PURE__ */ new Map();
        }
        static findReactFiber(node) {
          let current2 = node;
          while (current2) {
            const fiberKey = Object.keys(current2).find((key2) => key2.startsWith("__reactFiber$"));
            if (fiberKey) return current2[fiberKey];
            current2 = current2.parentElement;
          }
          return null;
        }
        static getAwemeIdFromHref(href = "") {
          const match = href.match(/\/(?:video|note|article)\/(\d+)/);
          return match?.[1] || "";
        }
        _extractFeedMedia(card) {
          const href = card.getAttribute("href") || "";
          const article = href.includes("/article/") ? articleId(card.href || href) : void 0;
          let fiber = _ProfileDataService.findReactFiber(card);
          while (fiber) {
            const props2 = fiber.memoizedProps;
            const candidate = props2?.awemeInfo || props2?.itemInfo?.awemeInfo || (props2?.itemInfo?.awemeId ? props2.itemInfo : null);
            if (candidate?.awemeId && (!article || article === candidate.awemeId)) {
              if (article && !candidate.articleInfo?.articleId) {
                const media = { ...candidate, articleInfo: { articleId: article } };
                this.feedMediaCache.set(article, media);
                return media;
              }
              this.feedMediaCache.set(candidate.awemeId, candidate);
              return candidate;
            }
            fiber = fiber.return;
          }
          if (article) {
            const known = this.feedMediaCache.get(article);
            if (known?.articleInfo?.articleId) return known;
            const media = { awemeId: article, articleInfo: { articleId: article, articleTitle: card.getAttribute("title") || "" } };
            this.feedMediaCache.set(article, media);
            return media;
          }
          const awemeId = _ProfileDataService.getAwemeIdFromHref(href);
          return awemeId ? this.feedMediaCache.get(awemeId) || null : null;
        }
        collectCurrentFeedMedia() {
          const medias = [];
          const seen = /* @__PURE__ */ new Set();
          document.querySelectorAll(_ProfileDataService.FEED_CARD_SELECTOR).forEach((card) => {
            const media = this._extractFeedMedia(card);
            if (!media?.awemeId || seen.has(media.awemeId)) return;
            seen.add(media.awemeId);
            this.feedMediaCache.set(media.awemeId, media);
            medias.push(media);
          });
          return medias;
        }
        isProfilePage() {
          return isProfilePagePath();
        }
        getProfileContext() {
          if (!this.isProfilePage()) return null;
          const secUid = location.pathname.split("/")[2];
          const activeTab = new URLSearchParams(location.search).get("showTab") || "post";
          const personal = secUid === "self";
          const favorites = /^(favorite|favorites|collection|collect|like)$/i.test(activeTab);
          const profileKey = personal || favorites ? secUid + ":" + activeTab : secUid;
          const titleName = document.title.split("的抖音")[0]?.trim() || "";
          const scannedMedia = personal || favorites ? null : this.collectCurrentFeedMedia().find((m) => m?.authorInfo?.secUid === secUid);
          const profileName = favorites ? /^like$/i.test(activeTab) ? "喜欢" : "收藏夹" : scannedMedia?.authorInfo?.nickname || titleName;
          return { secUid, profileName, tabKey: activeTab, profileKey };
        }
        _findScrollContainer() {
          const firstCard = document.querySelector(_ProfileDataService.FEED_CARD_SELECTOR);
          let current2 = firstCard instanceof HTMLElement ? firstCard.parentElement : null;
          while (current2 instanceof HTMLElement) {
            const style = window.getComputedStyle(current2);
            const isScrollable = ["auto", "scroll", "overlay"].includes(style.overflowY) && current2.scrollHeight > current2.clientHeight + 100;
            if (isScrollable) return current2;
            current2 = current2.parentElement;
          }
          return document.querySelector(".route-scroll-container") || document.querySelector(".parent-route-container") || document.scrollingElement || document.documentElement;
        }
        async scrollPageOnce() {
          const container = this._findScrollContainer();
          if (!container) return false;
          const isDoc = container === document.body || container === document.documentElement || container === document.scrollingElement;
          const beforeTop = isDoc ? window.scrollY : container.scrollTop;
          const clientHeight = isDoc ? window.innerHeight : container.clientHeight;
          const scrollHeight = container.scrollHeight;
          const maxTop = Math.max(0, scrollHeight - clientHeight);
          const nextTop = Math.min(beforeTop + Math.max(clientHeight * 0.85, 480), maxTop);
          if (nextTop <= beforeTop + 4) return false;
          if (isDoc) window.scrollTo({ top: nextTop, behavior: "smooth" });
          else container.scrollTo({ top: nextTop, behavior: "smooth" });
          await new Promise((r) => setTimeout(r, 1200));
          return true;
        }
      };
      __name(_ProfileDataService, "ProfileDataService");
      _ProfileDataService.FEED_CARD_SELECTOR = '.waterfall-videoCardContainer[href], [href*="/video/"][target="_blank"], [href*="/note/"][target="_blank"], [href*="/article/"][target="_blank"]';
      ProfileDataService = _ProfileDataService;
    }
  });

  // src/core/DOMPatcher.ts
  function formatFeedFileSize(bytes) {
    if (!bytes || bytes <= 0) return "";
    const units = ["B", "KB", "MB", "GB", "TB"];
    const index = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
    const value = bytes / Math.pow(1024, index);
    return value.toFixed(index === 0 ? 0 : 1) + units[index];
  }
  function formatFeedDuration(duration) {
    if (!duration || duration <= 0) return "";
    const totalSeconds = Math.max(1, Math.round(duration >= 1e3 ? duration / 1e3 : duration));
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor(totalSeconds % 3600 / 60);
    const s3 = totalSeconds % 60;
    return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${String(s3).padStart(2, "0")}` : `${String(m).padStart(2, "0")}:${String(s3).padStart(2, "0")}`;
  }
  function feedStatus(running, failed, downloaded) {
    return FEED_STATUS[running ? "running" : failed ? "failed" : downloaded ? "downloaded" : "pending"];
  }
  function renderFeedStatus(el, label, status) {
    el.textContent = label + status.symbol;
    el.style.color = status.color;
  }
  function getFeedMetaText(media) {
    if (!media) return "";
    if (isArticle(media)) return "文章 · Markdown";
    if (Array.isArray(media.images) && media.images.length > 0) return `图集 ${media.images.length}张`;
    const video = media.video;
    if (!video) return "";
    const candidates = (video.bitRateList || []).filter((item) => item?.format !== "dash" && (item.dataSize || item.width || item.height));
    const best = candidates.slice().sort((a, b) => (b.dataSize || 0) - (a.dataSize || 0))[0] || video;
    const width = best.width || video.width;
    const height = best.height || video.height;
    const size = formatFeedFileSize(best.dataSize || video.dataSize);
    const duration = formatFeedDuration(video.duration);
    const firstLine = width && height ? `视频 ${width}*${height}` : "视频";
    return [firstLine, [size, duration].filter(Boolean).join(" ")].filter(Boolean).join("\n");
  }
  function measureFeedMeta(card) {
    const meta = card.querySelector(".dy-dl-feed-meta");
    const mask = meta?.parentElement;
    if (!meta || !mask) return;
    const box = mask.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const like = card.querySelector(LIKE_SELECTOR);
    const likes = like?.getBoundingClientRect();
    const cover = (like?.parentElement ?? card.querySelector("img, video"))?.getBoundingClientRect();
    const caption = card.querySelector(":scope > p, :scope > .caption")?.getBoundingClientRect();
    const edge = Math.min(box.bottom, cover?.height ? cover.bottom : box.bottom, caption?.height ? caption.top : box.bottom);
    const right = Math.min(box.right, cover?.width ? cover.right : box.right) - 5;
    const bottom = likes?.height ? Math.min(edge, likes.bottom) : edge - 5;
    const left = (likes?.width ? Math.max(box.left, likes.right) : box.left) + 5;
    return () => {
      meta.style.bottom = Math.max(0, box.bottom - bottom) + "px";
      meta.style.right = box.right - right + "px";
      meta.style.maxWidth = Math.max(0, right - left) + "px";
    };
  }
  var FEED_STATUS, LIKE_SELECTOR, PLAYER_CONTROL_SELECTOR, PLAYER_RIGHT_GRID_SELECTOR, PLAYER_CONTROL_TREE_SELECTOR, _DOMPatcher, DOMPatcher;
  var init_DOMPatcher = __esm({
    "src/core/DOMPatcher.ts"() {
      "use strict";
      init_Article();
      init_Config();
      init_TooltipsButton();
      init_ProfileDataService();
      FEED_STATUS = {
        running: { symbol: "…", description: "下载中", color: "#ffd79a" },
        downloaded: { symbol: "√", description: "已下载", color: "#a5d6a7" },
        failed: { symbol: "×", description: "下载失败", color: "#ef9a9a" },
        pending: { symbol: "×", description: "未下载", color: "#fff" }
      };
      __name(formatFeedFileSize, "formatFeedFileSize");
      __name(formatFeedDuration, "formatFeedDuration");
      __name(feedStatus, "feedStatus");
      __name(renderFeedStatus, "renderFeedStatus");
      __name(getFeedMetaText, "getFeedMetaText");
      LIKE_SELECTOR = ".author-card-user-video-like, [data-e2e='video-like-count']";
      __name(measureFeedMeta, "measureFeedMeta");
      PLAYER_CONTROL_SELECTOR = ".douyin-player-controls, xg-controls";
      PLAYER_RIGHT_GRID_SELECTOR = ".douyin-player-controls-right, .xg-right-grid";
      PLAYER_CONTROL_TREE_SELECTOR = `${PLAYER_CONTROL_SELECTOR}, ${PLAYER_RIGHT_GRID_SELECTOR}`;
      _DOMPatcher = class _DOMPatcher {
        /**
         * @param options - 包含各处理器实例的配置对象
         */
        constructor(options3) {
          this.playerControlSyncPending = false;
          this.feedCards = /* @__PURE__ */ new WeakMap();
          this.feedLayout = new ResizeObserver((entries) => {
            const cards = new Set(entries.map(({ target: target2 }) => target2.closest(ProfileDataService.FEED_CARD_SELECTOR)));
            const updates = [];
            for (const card of cards) if (card?.isConnected) updates.push(measureFeedMeta(card));
            for (const update of updates) update?.();
          });
          this.feed_card_selector_cls = "dy-dl-feed-selector";
          this.downloader = options3.downloader;
          this.mediaHandler = options3.mediaHandler;
          this.videoHandler = options3.videoHandler;
          this.danmakuHandler = options3.danmakuHandler;
          this.profilePageHandler = options3.profilePageHandler;
          this.observer = new MutationObserver(this._handleMutations.bind(this));
          this.profilePageHandler.downloadManager.on("stateChanged", (_, changedWorkId) => {
            for (const mask of document.querySelectorAll("." + this.feed_card_selector_cls)) {
              const view = this.feedCards.get(mask);
              if (view && (changedWorkId === void 0 || view.awemeId === changedWorkId)) view.render();
            }
          });
          Config.global.events.on("config_change", this._on_config_change.bind(this));
        }
        /**
         * 渲染 HTML 字符串为 DOM 元素
         */
        static render_html(html) {
          const div = document.createElement("div");
          div.innerHTML = html.trim();
          return div.children[0];
        }
        /** 从节点向上遍历 DOM 树查找 img 元素 */
        static findImage(node) {
          let img;
          let current2 = node;
          while (current2) {
            img = current2.querySelector("img");
            if (img) return img;
            current2 = current2.parentElement instanceof HTMLElement ? current2.parentElement : null;
          }
          return null;
        }
        /** 配置变更时同步卡片选择器和快捷键提示 */
        _on_config_change() {
          this._sync_shortcut_labels();
          this._sync_feed_cards();
        }
        /** 同步播放器菜单中的快捷键提示 */
        _sync_shortcut_labels() {
          const label = this._shortcut_label();
          document.body.querySelectorAll(".dy-dl-video-btn .shortcutKey").forEach((el) => {
            el.textContent = label;
          });
        }
        /** 当前下载快捷键展示文本 */
        _shortcut_label() {
          const features = Config.global.features;
          if (!features.enable_download_shortcut) return "已禁用";
          return features.download_shortcut?.trim() || "未设置";
        }
        /** 同步所有 feed 卡片的选择器状态 */
        _sync_feed_cards() {
          this._handleProfileCards(document.body.querySelectorAll(ProfileDataService.FEED_CARD_SELECTOR));
        }
        /** 处理 DOM 变更 */
        _handleMutations(mutations) {
          const cards = /* @__PURE__ */ new Set();
          mutations.forEach((mutation) => {
            mutation.addedNodes.forEach((node) => {
              if (node.nodeType !== Node.ELEMENT_NODE) return;
              const el = node;
              if (el.childElementCount && el.localName !== "li" && !el.classList.contains(this.feed_card_selector_cls)) {
                for (const mask of el.getElementsByClassName(this.feed_card_selector_cls)) {
                  if (mask.parentElement && this.feedCards.has(mask)) cards.add(mask.parentElement);
                }
              }
              if (el.classList.contains("semi-portal")) {
                const tn = el.querySelector(".semi-tooltip-wrapper");
                if (tn) {
                  setTimeout(() => this._handleTooltip(tn));
                  return;
                }
              }
              if (el.parentElement === document.body && el.classList.length === 0) {
                setTimeout(() => this._handleModal(el));
                return;
              }
              if (this._isPlayerControlNode(el)) {
                this._schedulePlayerControlSync();
                return;
              }
              if (el.matches(ProfileDataService.FEED_CARD_SELECTOR)) {
                cards.add(el);
                return;
              }
              if (el.localName === "li") {
                el.querySelectorAll(ProfileDataService.FEED_CARD_SELECTOR).forEach((card) => cards.add(card));
              }
            });
          });
          if (cards.size) this._handleProfileCards(cards);
        }
        _isPlayerControlNode(node) {
          return node.matches(PLAYER_CONTROL_TREE_SELECTOR) || Boolean(node.querySelector(PLAYER_CONTROL_TREE_SELECTOR)) || Boolean(node.closest(PLAYER_CONTROL_TREE_SELECTOR));
        }
        _schedulePlayerControlSync() {
          if (this.playerControlSyncPending) return;
          this.playerControlSyncPending = true;
          setTimeout(() => {
            this.playerControlSyncPending = false;
            this._sync_player_controls();
          }, 80);
        }
        _sync_player_controls() {
          document.body.querySelectorAll(PLAYER_RIGHT_GRID_SELECTOR).forEach((grid) => this._handleXgControl(grid));
        }
        /** 处理模态框，注入图片下载按钮 */
        _handleModal(modalNode) {
          const close_icon = modalNode.querySelector("#svg_icon_ic_close");
          const img = modalNode.querySelector("img");
          const container = img?.closest(`div[style*="transform: scale(1)"] > div`) || img?.parentElement;
          if (!close_icon || !img || !container) return;
          if (container.querySelector(".dy-dl-modal-btn")) return;
          const btn = document.createElement("div");
          btn.textContent = "下载图片";
          btn.className = "LV01TNDE dy-dl-modal-btn";
          btn.addEventListener("click", (e) => {
            e.stopPropagation();
            this.downloader.download_file(img.src, "douyin_image");
          });
          Object.assign(btn.style, {
            position: "absolute",
            bottom: "35px",
            right: "35px",
            color: "#fff",
            backgroundColor: "rgba(0,0,0,0.5)",
            padding: "5px 10px",
            borderRadius: "4px",
            fontSize: "16px",
            zIndex: "999999",
            cursor: "pointer"
          });
          container.appendChild(btn);
        }
        /** 处理 Tooltip，注入表情下载按钮 */
        _handleTooltip(tooltipNode) {
          const tc = tooltipNode.querySelector(".semi-tooltip-content");
          if (!tc || !tc.textContent?.includes("添加到表情")) return;
          const imgNode = _DOMPatcher.findImage(tooltipNode);
          if (!imgNode?.src) return;
          const existing2 = tc.querySelector(".download-button");
          if (existing2) return;
          const btn = document.createElement("div");
          btn.textContent = "下载表情包";
          btn.className = "LV01TNDE download-button";
          btn.style.cssText = "cursor: pointer; padding-top: 4px;";
          btn.addEventListener("click", (e) => {
            e.stopPropagation();
            this.downloader.download_file(imgNode.src, "douyin_emoticon");
          });
          tc.appendChild(btn);
        }
        /** 处理播放器控件，注入插件菜单 */
        _handleXgControl(controlNode) {
          const rightGrid = controlNode.matches(PLAYER_RIGHT_GRID_SELECTOR) ? controlNode : controlNode.querySelector(PLAYER_RIGHT_GRID_SELECTOR);
          if (!rightGrid) return;
          const rightGridChildren = Array.from(rightGrid.children);
          if (rightGridChildren.some((child) => child.matches(".dy-dl-video-btn"))) return;
          const isXgPlayer = rightGrid.matches(".xg-right-grid");
          const btn = new TooltipsButton(
            "插件",
            [
              {
                render: /* @__PURE__ */ __name(() => {
                  const item = document.createElement("div");
                  item.className = isXgPlayer ? "xgTips item" : "item";
                  const label = document.createElement("span");
                  label.textContent = "快捷键：";
                  const shortcut = document.createElement("span");
                  shortcut.className = "shortcutKey";
                  shortcut.textContent = this._shortcut_label();
                  item.append(label, shortcut);
                  return item;
                }, "render")
              },
              { label: "需求/反馈", callback: /* @__PURE__ */ __name(() => window.open("https://github.com/Zhy54/douyin-local-archive/issues", "_blank", "noopener,noreferrer"), "callback") },
              { label: "设置", callback: /* @__PURE__ */ __name(() => this.mediaHandler.open_config_modal(), "callback") },
              { label: "媒体详情", callback: /* @__PURE__ */ __name(() => this.mediaHandler.show_media_details(), "callback") },
              {
                label: "下载弹幕",
                callback: /* @__PURE__ */ __name(() => {
                  if (!this.mediaHandler.player) {
                    alert("当前没有播放器实例");
                    return;
                  }
                  if (!this.mediaHandler.current_media) {
                    alert("当前没有媒体实例");
                    return;
                  }
                  const content = this.danmakuHandler.getDanmakuAssFileContent(this.mediaHandler.player);
                  if (content) {
                    const fn = this.mediaHandler._build_filename(this.mediaHandler.current_media);
                    this.downloader.download_blob(new Blob([content], { type: "text/plain" }), fn + ".ass");
                  }
                }, "callback")
              },
              { label: "复制视频帧", callback: /* @__PURE__ */ __name(() => this.videoHandler.copy_current_frame(), "callback") },
              { label: "下载视频帧", callback: /* @__PURE__ */ __name(() => this.videoHandler.download_current_frame(), "callback") },
              { label: "下载", callback: /* @__PURE__ */ __name(() => this.mediaHandler.download_current_media(), "callback") }
            ],
            () => {
            },
            isXgPlayer ? "xgplayer" : "douyin"
          );
          const db = btn.render();
          const findAnchor = /* @__PURE__ */ __name((selector2) => rightGridChildren.find((child) => child.matches(selector2)) || null, "findAnchor");
          const qs = findAnchor(".douyin-player-playclarity-setting, .xgplayer-quality-setting");
          const vc = findAnchor(".douyin-player-volume, .xgplayer-volume");
          if (qs && qs.parentNode) qs.parentNode.insertBefore(db, qs);
          else if (vc && vc.parentNode) vc.parentNode.insertBefore(db, vc);
          else rightGrid.appendChild(db);
        }
        /** 先批量读取定位样式，再统一插入卡片控件。 */
        _handleProfileCards(cards) {
          const { dataService } = this.profilePageHandler;
          const enabled = Config.global.features.enable_profile_downloader && dataService.isProfilePage();
          const pending = [];
          for (const card of cards) {
            if (!card.isConnected) continue;
            const dom = card.querySelector("." + this.feed_card_selector_cls);
            if (dom && !enabled) {
              this.feedLayout.unobserve(dom);
              const like = card.querySelector(LIKE_SELECTOR);
              if (like) this.feedLayout.unobserve(like);
              dom.remove();
            } else if (dom) {
              this.feedCards.get(dom)?.render();
            } else if (enabled) {
              const awemeId = dataService._extractFeedMedia(card)?.awemeId;
              if (awemeId) pending.push({ card, awemeId, position: window.getComputedStyle(card).position });
            }
          }
          for (const { card, awemeId, position } of pending) {
            if (!position || position === "static") card.style.position = "relative";
            this._mountProfileCard(card, awemeId);
          }
        }
        _mountProfileCard(card, awemeId) {
          const mask = document.createElement("div");
          mask.className = this.feed_card_selector_cls;
          mask.setAttribute("role", "button");
          mask.setAttribute("aria-label", "切换作品选择");
          Object.assign(mask.style, {
            position: "absolute",
            inset: "0",
            zIndex: "10",
            cursor: "pointer",
            background: "transparent",
            userSelect: "none",
            touchAction: "manipulation"
          });
          const badge = document.createElement("div");
          badge.className = "dy-dl-feed-actions";
          Object.assign(badge.style, {
            position: "relative",
            display: "flex",
            flexWrap: "wrap",
            width: "fit-content",
            maxWidth: "100%",
            alignItems: "center",
            gap: "5px",
            minHeight: "20px",
            padding: "1px 5px",
            boxSizing: "border-box",
            borderRadius: "5px",
            background: "rgba(20,20,22,0.82)",
            color: "#fff",
            fontSize: "11px",
            fontFamily: "sans-serif",
            whiteSpace: "nowrap",
            pointerEvents: "none"
          });
          const cb = document.createElement("input");
          cb.type = "checkbox";
          cb.className = "dy-dl-feed-checkbox";
          cb.style.cssText = "margin: 0; pointer-events: none;";
          const label = document.createElement("span");
          label.className = "dy-dl-feed-select-label";
          label.textContent = "选择";
          const contentBadge = document.createElement("span");
          contentBadge.className = "dy-dl-feed-content-status";
          const coverBadge = document.createElement("span");
          coverBadge.className = "dy-dl-feed-cover-status";
          badge.append(cb, label, contentBadge, coverBadge);
          const metaPanel = document.createElement("div");
          metaPanel.className = "dy-dl-feed-meta";
          Object.assign(metaPanel.style, {
            overflowWrap: "anywhere",
            position: "absolute",
            right: "5px",
            bottom: "5px",
            width: "fit-content",
            maxWidth: "calc(100% - 10px)",
            padding: "2px 5px",
            boxSizing: "border-box",
            borderRadius: "5px",
            background: "rgba(20,20,22,0.82)",
            color: "#fff",
            fontSize: "11px",
            fontFamily: "sans-serif",
            lineHeight: "1.25",
            textAlign: "right",
            whiteSpace: "pre-line",
            pointerEvents: "none"
          });
          const info = document.createElement("div");
          info.style.cssText = "position:absolute;inset:5px 5px auto;pointer-events:none";
          info.append(badge);
          mask.append(info, metaPanel);
          card.appendChild(mask);
          this.feedLayout.observe(mask);
          const like = card.querySelector(LIKE_SELECTOR);
          if (like) this.feedLayout.observe(like);
          let selected;
          let content;
          let cover;
          const renderState = /* @__PURE__ */ __name((status) => {
            if (selected !== status.selected) {
              selected = status.selected;
              cb.checked = selected;
              mask.setAttribute("aria-pressed", selected ? "true" : "false");
              mask.style.boxShadow = selected ? "inset 0 0 0 2px rgba(64,150,255,0.75)" : "none";
            }
            const nextContent = feedStatus(status.running && status.runningType === "content", status.failed, status.contentDownloaded);
            const nextCover = feedStatus(status.running && status.runningType === "cover", status.coverFailed, status.coverDownloaded);
            if (content !== nextContent || cover !== nextCover) {
              if (content !== nextContent) renderFeedStatus(contentBadge, "内容", nextContent);
              if (cover !== nextCover) renderFeedStatus(coverBadge, "封面", nextCover);
              content = nextContent;
              cover = nextCover;
              mask.title = `切换作品选择，内容${content.description}，封面${cover.description}`;
              mask.setAttribute("aria-label", mask.title);
            }
            const media = this.profilePageHandler.dataService.feedMediaCache.get(awemeId);
            const meta = getFeedMetaText(media);
            const hidden = !meta;
            if (metaPanel.hidden !== hidden) metaPanel.hidden = hidden;
            if (metaPanel.textContent !== meta) metaPanel.textContent = meta;
          }, "renderState");
          const toggle = /* @__PURE__ */ __name((ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            const selected2 = !this.profilePageHandler.downloadManager._isFeedSelected(awemeId);
            this.profilePageHandler.downloadManager.markSelect(awemeId, selected2);
          }, "toggle");
          mask.addEventListener("click", toggle);
          mask.addEventListener("mousedown", (ev) => ev.stopPropagation());
          const render2 = /* @__PURE__ */ __name(() => renderState(this.profilePageHandler.downloadManager.getFeedCardStatus(awemeId)), "render");
          this.feedCards.set(mask, { awemeId, render: render2 });
          render2();
        }
        /** 启动 DOM 观察 */
        startObserving() {
          this.observer.observe(document.body, { childList: true, subtree: true });
          this._sync_player_controls();
          this._sync_feed_cards();
        }
      };
      __name(_DOMPatcher, "DOMPatcher");
      DOMPatcher = _DOMPatcher;
    }
  });

  // src/core/HotkeyManager.ts
  function parseShortcut(shortcut) {
    const parts = shortcut.split("+").map((part) => part.trim().toLowerCase()).filter(Boolean);
    if (parts.length === 0) return null;
    const result = { key: "", ctrl: false, alt: false, shift: false, meta: false };
    for (const part of parts) {
      if (part === "ctrl" || part === "control") result.ctrl = true;
      else if (part === "alt" || part === "option") result.alt = true;
      else if (part === "shift") result.shift = true;
      else if (part === "meta" || part === "command" || part === "cmd" || part === "win" || part === "windows") result.meta = true;
      else if (result.key) return null;
      else result.key = part;
    }
    return result.key ? result : null;
  }
  function matchesShortcut(ev, shortcut) {
    return ev.key.toLowerCase() === shortcut.key && ev.ctrlKey === shortcut.ctrl && ev.altKey === shortcut.alt && ev.shiftKey === shortcut.shift && ev.metaKey === shortcut.meta;
  }
  var _HotkeyManager, HotkeyManager;
  var init_HotkeyManager = __esm({
    "src/core/HotkeyManager.ts"() {
      "use strict";
      __name(parseShortcut, "parseShortcut");
      __name(matchesShortcut, "matchesShortcut");
      _HotkeyManager = class _HotkeyManager {
        /**
         * 注册快捷键，支持 M、Ctrl+M、Alt+Shift+M 等写法
         */
        addHotkey(shortcut, fn) {
          const parsed = parseShortcut(shortcut);
          if (!parsed) return { dispose: /* @__PURE__ */ __name(() => {
          }, "dispose") };
          const callback = /* @__PURE__ */ __name((ev) => {
            if (!matchesShortcut(ev, parsed)) return;
            const activeElement = document.activeElement;
            if (activeElement) {
              const tagName = activeElement.tagName;
              const isInputElement = tagName === "INPUT" || tagName === "TEXTAREA" || activeElement.isContentEditable;
              if (isInputElement) return;
            }
            ev.preventDefault();
            fn();
          }, "callback");
          document.addEventListener("keydown", callback);
          const dispose = /* @__PURE__ */ __name(() => document.removeEventListener("keydown", callback), "dispose");
          return { dispose };
        }
      };
      __name(_HotkeyManager, "HotkeyManager");
      HotkeyManager = _HotkeyManager;
    }
  });

  // src/utils/storage.ts
  function trySetLocalStorage(key2, value) {
    try {
      localStorage.setItem(key2, value);
      return true;
    } catch {
      return false;
    }
  }
  var init_storage = __esm({
    "src/utils/storage.ts"() {
      "use strict";
      __name(trySetLocalStorage, "trySetLocalStorage");
    }
  });

  // src/core/download/DownloadHistory.ts
  var _DownloadHistory, DownloadHistory;
  var init_DownloadHistory = __esm({
    "src/core/download/DownloadHistory.ts"() {
      "use strict";
      init_storage();
      _DownloadHistory = class _DownloadHistory {
        // 最多保存50条记录
        static get() {
          try {
            const data = localStorage.getItem(this.STORAGE_KEY);
            return data ? JSON.parse(data) : [];
          } catch {
            return [];
          }
        }
        static add(media, downloadTime = Date.now()) {
          const history = this.get();
          const record = {
            id: media.awemeId || `hist_${Date.now()}_${Math.random()}`,
            desc: media.desc || "(无描述)",
            shareUrl: media.shareInfo?.shareUrl || "",
            downloadTime,
            media: {
              // 只保存必要字段，避免存储过大
              awemeId: media.awemeId,
              desc: media.desc,
              shareUrl: media.shareInfo?.shareUrl,
              authorNickname: media.authorInfo?.nickname
              // 可额外保存封面等，但注意localStorage容量限制
            }
          };
          history.unshift(record);
          if (history.length > this.MAX_ITEMS) history.pop();
          trySetLocalStorage(this.STORAGE_KEY, JSON.stringify(history));
          return record;
        }
        static clear() {
          localStorage.removeItem(this.STORAGE_KEY);
        }
      };
      __name(_DownloadHistory, "DownloadHistory");
      _DownloadHistory.STORAGE_KEY = "__douyin-dl-history__";
      _DownloadHistory.MAX_ITEMS = 50;
      DownloadHistory = _DownloadHistory;
    }
  });

  // src/ui/modals/Modal.ts
  var _Modal, Modal;
  var init_Modal = __esm({
    "src/ui/modals/Modal.ts"() {
      "use strict";
      _Modal = class _Modal {
        constructor(callback, onBeforeClose) {
          this.onBeforeClose = onBeforeClose;
          this.overlay = document.createElement("div");
          Object.assign(this.overlay.style, {
            position: "fixed",
            top: "0",
            left: "0",
            width: "100vw",
            height: "100vh",
            backgroundColor: "rgba(0, 0, 0, 0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: "1000"
          });
          this.root = document.createElement("div");
          Object.assign(this.root.style, {
            backgroundColor: "#fff",
            padding: "20px",
            borderRadius: "8px",
            minWidth: "300px",
            minHeight: "150px",
            boxShadow: "0 4px 20px rgba(0,0,0,0.3)"
          });
          this.root.addEventListener("click", (e) => e.stopPropagation());
          this.overlay.addEventListener("click", () => {
            if (this.onBeforeClose && !this.onBeforeClose()) return;
            this.close();
          });
          this.overlay.appendChild(this.root);
          document.body.appendChild(this.overlay);
          if (typeof callback === "function") {
            callback(this.root, this.overlay);
          }
        }
        close() {
          if (this.onBeforeClose && !this.onBeforeClose()) return;
          this.overlay.remove();
        }
      };
      __name(_Modal, "Modal");
      Modal = _Modal;
    }
  });

  // src/utils/dom.ts
  function createToast(target2, defaultDuration = 2e3) {
    let toastEl = null;
    let timeoutId = null;
    const getTargetElement = /* @__PURE__ */ __name(() => {
      if (!target2) return null;
      if (typeof target2 === "string") return document.querySelector(target2);
      return target2.nodeType === Node.ELEMENT_NODE ? target2 : null;
    }, "getTargetElement");
    const updatePosition = /* @__PURE__ */ __name(() => {
      if (!toastEl) return;
      const targetEl = getTargetElement();
      if (targetEl) {
        const rect = targetEl.getBoundingClientRect();
        const top = rect.top - toastEl.offsetHeight - 5;
        const left = rect.left + (rect.width - toastEl.offsetWidth) / 2;
        toastEl.style.top = `${top}px`;
        toastEl.style.left = `${left}px`;
        toastEl.style.right = "auto";
        toastEl.style.bottom = "auto";
      } else {
        toastEl.style.bottom = "20px";
        toastEl.style.right = "20px";
        toastEl.style.top = "auto";
        toastEl.style.left = "auto";
      }
    }, "updatePosition");
    const close = /* @__PURE__ */ __name(() => {
      if (toastEl) {
        toastEl.remove();
        toastEl = null;
      }
      if (timeoutId) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }
    }, "close");
    const update = /* @__PURE__ */ __name((message, duration = defaultDuration) => {
      if (!toastEl) {
        toastEl = document.createElement("div");
        toastEl.className = "dy-dl-toast";
        Object.assign(toastEl.style, {
          position: "fixed",
          background: "rgba(0,0,0,0.7)",
          color: "#fff",
          padding: "6px 12px",
          borderRadius: "20px",
          fontSize: "12px",
          zIndex: "999999",
          pointerEvents: "none",
          transition: "opacity 0.3s",
          fontFamily: "sans-serif",
          whiteSpace: "nowrap"
        });
        document.body.appendChild(toastEl);
      }
      toastEl.textContent = message;
      updatePosition();
      if (timeoutId) clearTimeout(timeoutId);
      if (duration > 0) {
        timeoutId = setTimeout(close, duration);
      }
    }, "update");
    return { update, close };
  }
  var init_dom = __esm({
    "src/utils/dom.ts"() {
      "use strict";
      __name(createToast, "createToast");
    }
  });

  // src/handlers/douyin/getBestCoverUrl.ts
  function isRootCoverContainer(obj) {
    if (!obj || typeof obj !== "object") return false;
    const candidate = obj;
    return !!(typeof candidate.cover === "string" || Array.isArray(candidate.coverUrlList) || Array.isArray(candidate.originCoverUrlList) || typeof candidate.dynamicCover === "string" || typeof candidate.rawCover === "string");
  }
  function extractFromContainer(container) {
    if (!container) return null;
    if (container.dynamicCover && container.dynamicCover.includes("_large")) {
      return container.dynamicCover;
    }
    if (container.rawCover) {
      return container.rawCover;
    }
    const candidates = [...container.originCoverUrlList || [], ...container.coverUrlList || []];
    const cleanCandidates = candidates.filter(
      (url) => typeof url === "string" && !url.includes("cropcenter") && !url.includes("sh=") && !url.includes("360p") && !url.includes("720p")
    );
    if (cleanCandidates.length > 0) {
      return cleanCandidates[0];
    }
    return container.originCover || container.cover || null;
  }
  function getBestCoverUrl(media) {
    if (media.video) {
      const fromVideo = extractFromContainer(media.video);
      if (fromVideo) return fromVideo;
    }
    if (isRootCoverContainer(media)) {
      const fromRoot = extractFromContainer(media);
      if (fromRoot) return fromRoot;
    }
    return null;
  }
  var init_getBestCoverUrl = __esm({
    "src/handlers/douyin/getBestCoverUrl.ts"() {
      "use strict";
      __name(isRootCoverContainer, "isRootCoverContainer");
      __name(extractFromContainer, "extractFromContainer");
      __name(getBestCoverUrl, "getBestCoverUrl");
    }
  });

  // src/utils/css-in-js.ts
  function createCSS() {
    const style = document.createElement("style");
    document.head.appendChild(style);
    const sheet = style.sheet;
    const cache = /* @__PURE__ */ new Map();
    const kebab = /* @__PURE__ */ __name((s3) => s3.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase()), "kebab");
    const hash2 = /* @__PURE__ */ __name((s3) => {
      let h = 0, i = s3.length;
      while (i) h = h * 31 + s3.charCodeAt(--i) | 0;
      return "c" + (h >>> 0).toString(36);
    }, "hash");
    const merge = /* @__PURE__ */ __name((input) => Array.isArray(input) ? input.filter(Boolean).reduce((a, b) => {
      return Object.assign(a, merge(b));
    }, {}) : input || {}, "merge");
    function build(selector2, obj) {
      let body = "";
      for (const k in obj) {
        const v = obj[k];
        if (v == null || v === false) continue;
        if (typeof v === "object") {
          const sel = k.includes("&") ? k.replace(/&/g, selector2) : `${selector2} ${k}`;
          build(sel, v);
        } else {
          body += `${kebab(k)}:${v};`;
        }
      }
      if (body) {
        sheet.insertRule(`${selector2}{${body}}`, sheet.cssRules.length);
      }
    }
    __name(build, "build");
    return /* @__PURE__ */ __name(function css5(input) {
      const obj = merge(input);
      const key2 = JSON.stringify(obj);
      if (cache.has(key2)) return cache.get(key2);
      const className = hash2(key2);
      build(`.${className}`, obj);
      cache.set(key2, className);
      return className;
    }, "css");
  }
  var init_css_in_js = __esm({
    "src/utils/css-in-js.ts"() {
      "use strict";
      __name(createCSS, "createCSS");
    }
  });

  // src/utils/theme.ts
  var theme;
  var init_theme = __esm({
    "src/utils/theme.ts"() {
      "use strict";
      theme = {
        colors: {
          primary: "#fe2c55",
          primaryLight: "#ff8a80",
          bgOverlay: "rgba(18, 18, 20, 0.94)",
          bgNav: "rgba(0,0,0,0.2)",
          bgFieldset: "rgba(0,0,0,0.2)",
          borderLight: "rgba(255,255,255,0.1)",
          borderMedium: "rgba(255,255,255,0.15)",
          borderInput: "rgba(255,255,255,0.2)",
          textPrimary: "#fff",
          textSecondary: "rgba(255,255,255,0.8)",
          textMuted: "rgba(255,255,255,0.6)",
          textDim: "#999"
        },
        spacing: {
          xs: "4px",
          sm: "8px",
          md: "12px",
          lg: "16px",
          xl: "20px"
        },
        borderRadius: {
          sm: "8px",
          md: "12px",
          lg: "16px",
          full: "20px"
        },
        fontSize: {
          xs: "12px",
          sm: "13px"
        },
        backdropBlur: "blur(10px)"
      };
    }
  });

  // src/ui/modals/MediaDetailModal.tsx
  var MediaDetailModal_exports = {};
  __export(MediaDetailModal_exports, {
    MediaDetailModalApp: () => MediaDetailModalApp
  });
  var css, styles2, navBtnClass, fmt, msToAssTime, KeyValue, Copyable, Table, launchers, LaunchButtons, VideoSection, ImageSection, MusicSection, MediaTab, AuthorTab, PostTab, JsonTab, DanmakuTab, tabs, MediaDetailModalApp;
  var init_MediaDetailModal = __esm({
    "src/ui/modals/MediaDetailModal.tsx"() {
      "use strict";
      init_src2();
      init_css_in_js();
      init_theme();
      init_ArchiveHistory();
      init_WorkMetadata();
      init_Downloader();
      init_DownloaderLauncher();
      init_getBestCoverUrl();
      init_string();
      init_src3();
      css = createCSS();
      styles2 = {
        container: css({
          display: "flex",
          flexDirection: "column",
          height: "80vh",
          overflow: "hidden",
          background: theme.colors.bgOverlay,
          backdropFilter: theme.backdropBlur,
          borderRadius: theme.borderRadius.lg,
          color: theme.colors.textPrimary
        }),
        nav: css({ display: "flex", flexWrap: "wrap", alignItems: "center", borderBottom: "1px solid " + theme.colors.borderLight, background: theme.colors.bgNav, flexShrink: 0 }),
        navBtnBase: css({
          padding: theme.spacing.md + " " + theme.spacing.xl,
          border: "none",
          background: "transparent",
          cursor: "pointer",
          borderBottom: "2px solid transparent",
          fontWeight: "normal",
          color: theme.colors.textSecondary,
          transition: "0.2s"
        }),
        navBtnActive: css({ background: "rgba(255,255,255,0.08)", borderBottomColor: theme.colors.primary, fontWeight: "bold", color: theme.colors.primary }),
        content: css({ flexGrow: 1, overflowY: "auto", padding: theme.spacing.xl }),
        fieldset: css({
          border: "1px solid " + theme.colors.borderMedium,
          borderRadius: theme.borderRadius.md,
          marginBottom: theme.spacing.xl,
          padding: theme.spacing.lg,
          background: theme.colors.bgFieldset
        }),
        legend: css({
          fontWeight: "bold",
          padding: "0 " + theme.spacing.sm,
          color: "rgba(255,255,255,0.9)",
          background: "rgba(18,18,20,0.8)",
          borderRadius: theme.borderRadius.full,
          fontSize: theme.fontSize.sm
        }),
        row: css({ display: "flex", padding: theme.spacing.sm + " 0", fontSize: theme.fontSize.sm, borderBottom: "1px solid rgba(255,255,255,0.08)", alignItems: "center" }),
        label: css({ width: "100px", flexShrink: 0, color: theme.colors.textMuted, fontWeight: 600 }),
        value: css({ flexGrow: 1, color: theme.colors.textSecondary, wordBreak: "break-all" }),
        btn: css({
          padding: theme.spacing.xs + " " + theme.spacing.md,
          fontSize: theme.fontSize.xs,
          cursor: "pointer",
          border: "1px solid rgba(255,255,255,0.3)",
          background: "rgba(255,255,255,0.08)",
          color: theme.colors.textPrimary,
          borderRadius: theme.borderRadius.full,
          marginLeft: theme.spacing.sm,
          transition: "0.2s"
        }),
        img: css({ maxWidth: "100px", maxHeight: "80px", objectFit: "cover", borderRadius: theme.borderRadius.sm, border: "1px solid " + theme.colors.borderInput }),
        table: css({ width: "100%", fontSize: theme.fontSize.xs, borderCollapse: "collapse", background: "rgba(0,0,0,0.2)", borderRadius: theme.borderRadius.sm, overflow: "hidden" }),
        th: css({ border: "1px solid " + theme.colors.borderLight, padding: theme.spacing.sm, background: "rgba(0,0,0,0.4)", textAlign: "left", color: "rgba(255,255,255,0.9)" }),
        td: css({ border: "1px solid " + theme.colors.borderLight, padding: theme.spacing.sm, color: theme.colors.textSecondary }),
        flexRow: css({ display: "flex", gap: "15px", alignItems: "center" }),
        flexWrap: css({ display: "flex", gap: "6px", flexWrap: "wrap" }),
        imgCover: css({ width: "120px", borderRadius: "4px" }),
        authorHeader: css({ display: "flex", gap: "15px", marginBottom: "20px", alignItems: "center" }),
        jsonPre: css({
          background: "rgba(0,0,0,0.3)",
          padding: "10px",
          overflow: "auto",
          maxHeight: "100%",
          fontSize: "12px",
          wordBreak: "break-all",
          whiteSpace: "pre-wrap",
          border: "1px solid " + theme.colors.borderInput,
          borderRadius: theme.borderRadius.sm,
          cursor: "text",
          color: "#ddd"
        }),
        danmakuContainer: css({ display: "flex", flexDirection: "column", gap: theme.spacing.md }),
        danmakuHeader: css({ display: "flex", justifyContent: "space-between", alignItems: "center" }),
        danmakuTitle: css({ margin: 0 }),
        danmakuButtonGroup: css({ display: "flex", gap: theme.spacing.sm }),
        danmakuEmpty: css({ textAlign: "center", padding: theme.spacing.xl, color: theme.colors.textDim }),
        danmakuTableWrapper: css({ maxHeight: "500px", overflowY: "auto", border: "1px solid #ddd", borderRadius: "4px" })
      };
      navBtnClass = /* @__PURE__ */ __name((active) => active ? styles2.navBtnBase + " " + styles2.navBtnActive : styles2.navBtnBase, "navBtnClass");
      fmt = {
        ts: /* @__PURE__ */ __name((ts) => ts ? new Date(ts * 1e3).toLocaleString() : "N/A", "ts"),
        num: /* @__PURE__ */ __name((n) => n ? n > 1e4 ? (n / 1e4).toFixed(1) + " 万" : n : 0, "num"),
        size: /* @__PURE__ */ __name((s3) => s3 ? (s3 / 1024 / 1024).toFixed(2) + " MB" : "-", "size")
      };
      msToAssTime = /* @__PURE__ */ __name((ms) => {
        const h = Math.floor(ms / 36e5);
        const m = Math.floor(ms % 36e5 / 6e4);
        const s3 = Math.floor(ms % 6e4 / 1e3);
        const cs = Math.floor(ms % 1e3 / 10);
        return h.toString().padStart(2, "0") + ":" + m.toString().padStart(2, "0") + ":" + s3.toString().padStart(2, "0") + "." + cs.toString().padStart(2, "0");
      }, "msToAssTime");
      KeyValue = /* @__PURE__ */ __name(({ label, children }) => /* @__PURE__ */ createVNode2("div", { className: styles2.row, children: [
        /* @__PURE__ */ createVNode2("strong", { className: styles2.label, children: label }),
        /* @__PURE__ */ createVNode2("span", { className: styles2.value, children: children ?? "-" })
      ] }), "KeyValue");
      Copyable = /* @__PURE__ */ __name(({ label, value }) => {
        const [c2, sc] = useState(false);
        const h = /* @__PURE__ */ __name(() => {
          navigator.clipboard.writeText(value || "").then(() => {
            sc(true);
            setTimeout(() => sc(false), 2e3);
          });
        }, "h");
        if (!value) return /* @__PURE__ */ createVNode2(KeyValue, { label });
        return /* @__PURE__ */ createVNode2("div", { className: styles2.row, children: [
          /* @__PURE__ */ createVNode2("strong", { className: styles2.label, children: label }),
          /* @__PURE__ */ createVNode2("span", { className: styles2.value, children: value }),
          /* @__PURE__ */ createVNode2("button", { className: styles2.btn, onClick: h, children: c2 ? "已复制" : "复制" })
        ] });
      }, "Copyable");
      Table = /* @__PURE__ */ __name(({ headers, rows }) => /* @__PURE__ */ createVNode2("table", { className: styles2.table, children: [
        /* @__PURE__ */ createVNode2("thead", { children: /* @__PURE__ */ createVNode2("tr", { children: headers.map((h, i) => /* @__PURE__ */ createVNode2("th", { className: styles2.th, children: h }, i)) }) }),
        /* @__PURE__ */ createVNode2("tbody", { children: rows.map((row, i) => /* @__PURE__ */ createVNode2("tr", { children: row.map((cell, j) => /* @__PURE__ */ createVNode2("td", { className: styles2.td, children: cell }, j)) }, i)) })
      ] }), "Table");
      launchers = [
        { key: "browser", label: "打开", buildUrl: /* @__PURE__ */ __name((u) => u, "buildUrl") },
        {
          key: "copy",
          label: "复制",
          buildUrl: /* @__PURE__ */ __name(() => null, "buildUrl"),
          action: /* @__PURE__ */ __name((u) => {
            navigator.clipboard.writeText(u);
            alert("复制成功");
          }, "action")
        },
        { key: "potplayer", label: "PotPlayer", buildUrl: /* @__PURE__ */ __name((u) => "potplayer://" + u, "buildUrl") },
        {
          key: "abdm",
          label: "abdm",
          buildUrl: /* @__PURE__ */ __name(() => null, "buildUrl"),
          action: /* @__PURE__ */ __name(async (u) => {
            const l = new DownloaderLauncher();
            await l.invoke_download(u, "abdm");
          }, "action")
        },
        {
          key: "aria2",
          label: "aria2",
          buildUrl: /* @__PURE__ */ __name(() => null, "buildUrl"),
          action: /* @__PURE__ */ __name(async (u) => {
            const l = new DownloaderLauncher();
            await l.invoke_download(u, "aria2");
          }, "action")
        }
      ];
      LaunchButtons = /* @__PURE__ */ __name(({ url }) => /* @__PURE__ */ createVNode2("div", { className: styles2.flexWrap, children: launchers.map((l) => {
        const h = l.buildUrl?.(url);
        if (l.action)
          return /* @__PURE__ */ createVNode2("button", { className: styles2.btn, onClick: () => l.action(url), children: l.label }, l.key);
        if (h)
          return /* @__PURE__ */ createVNode2("a", { href: h, target: "_blank", children: /* @__PURE__ */ createVNode2("button", { className: styles2.btn, children: l.label }) }, l.key);
        return null;
      }) }), "LaunchButtons");
      VideoSection = /* @__PURE__ */ __name(({ video, media, filenameBase }) => {
        if (!video?.bitRateList?.length) return null;
        const cu = getBestCoverUrl(media) || "#";
        return /* @__PURE__ */ createVNode2(Fragment, { children: [
          /* @__PURE__ */ createVNode2("fieldset", { className: styles2.fieldset, children: [
            /* @__PURE__ */ createVNode2("legend", { className: styles2.legend, children: "视频封面" }),
            /* @__PURE__ */ createVNode2("div", { className: styles2.flexRow, children: [
              /* @__PURE__ */ createVNode2("img", { src: cu, className: styles2.imgCover }),
              /* @__PURE__ */ createVNode2("div", { children: [
                /* @__PURE__ */ createVNode2("p", { children: [
                  /* @__PURE__ */ createVNode2("strong", { children: "分辨率:" }),
                  " ",
                  video.width,
                  "x",
                  video.height
                ] }),
                /* @__PURE__ */ createVNode2("div", { style: { marginTop: 10 }, children: [
                  /* @__PURE__ */ createVNode2("a", { href: cu, target: "_blank", className: styles2.btn, children: "新标签打开" }),
                  /* @__PURE__ */ createVNode2("a", { href: cu, download: normalizeFilename("cover_" + filenameBase + ".jpeg"), className: styles2.btn, children: "下载封面" })
                ] })
              ] })
            ] })
          ] }),
          /* @__PURE__ */ createVNode2("fieldset", { className: styles2.fieldset, children: [
            /* @__PURE__ */ createVNode2("legend", { className: styles2.legend, children: "视频源" }),
            /* @__PURE__ */ createVNode2(
              Table,
              {
                headers: ["清晰度", "分辨率", "编码", "FPS", "码率", "大小", "操作"],
                rows: video.bitRateList.map((v) => [
                  v.gearName,
                  v.width + "x" + v.height,
                  (v.isH265 ? "H.265" : "H.264") + (v.format === "dash" ? " dash" : ""),
                  v.fps,
                  (v.bitRate / 1e3).toFixed(0),
                  fmt.size(v.dataSize),
                  v.playApi ? /* @__PURE__ */ createVNode2(LaunchButtons, { url: v.playApi }) : "-"
                ])
              }
            )
          ] })
        ] });
      }, "VideoSection");
      ImageSection = /* @__PURE__ */ __name(({ images }) => {
        if (!images?.length) return null;
        return /* @__PURE__ */ createVNode2("fieldset", { className: styles2.fieldset, children: [
          /* @__PURE__ */ createVNode2("legend", { className: styles2.legend, children: [
            "图集 (",
            images.length,
            "P)"
          ] }),
          /* @__PURE__ */ createVNode2(
            Table,
            {
              headers: ["#", "类型", "预览", "分辨率", "大小", "下载"],
              rows: contentParts({ images }).map(({ kind, index }) => {
                const img = images[index - 1] || {};
                const iv = kind === "video";
                const still = img.urlList?.find(Boolean) || img.downloadUrlList?.find(Boolean);
                const th = iv ? img.video.originCoverUrlList?.[0] || still : still;
                const dl = iv ? img.video.playAddr?.[0]?.src || img.video.playApi : still;
                return [
                  index,
                  iv ? "视频" : "图片",
                  /* @__PURE__ */ createVNode2("img", { src: th, className: styles2.img, loading: "lazy" }),
                  iv ? img.video.width + "x" + img.video.height : img.width + "x" + img.height,
                  iv ? fmt.size(img.video.dataSize) : "-",
                  dl ? /* @__PURE__ */ createVNode2("a", { href: dl, target: "_blank", children: "链接" }) : "-"
                ];
              })
            }
          )
        ] });
      }, "ImageSection");
      MusicSection = /* @__PURE__ */ __name(({ music }) => {
        if (!music) return null;
        const du = music.playUrl?.urlList?.[0] || "";
        return /* @__PURE__ */ createVNode2("fieldset", { className: styles2.fieldset, children: [
          /* @__PURE__ */ createVNode2("legend", { className: styles2.legend, children: "背景音乐" }),
          /* @__PURE__ */ createVNode2("div", { className: styles2.flexRow, children: [
            /* @__PURE__ */ createVNode2("img", { src: music.coverThumb?.urlList?.[0], style: { width: 60, height: 60, borderRadius: 4 }, loading: "lazy" }),
            /* @__PURE__ */ createVNode2("div", { style: { flex: 1 }, children: [
              /* @__PURE__ */ createVNode2(KeyValue, { label: "标题", children: music.title }),
              /* @__PURE__ */ createVNode2(KeyValue, { label: "作者", children: music.author }),
              /* @__PURE__ */ createVNode2(KeyValue, { label: "时长", children: [
                music.duration,
                "秒"
              ] }),
              du && /* @__PURE__ */ createVNode2("a", { href: du, target: "_blank", className: styles2.btn, children: "下载" }),
              du && /* @__PURE__ */ createVNode2("audio", { controls: true, preload: "metadata", style: { width: "100%" }, children: /* @__PURE__ */ createVNode2("source", { src: du }) })
            ] })
          ] })
        ] });
      }, "MusicSection");
      MediaTab = /* @__PURE__ */ __name(({ media, filenameBase }) => {
        if (!media) return /* @__PURE__ */ createVNode2("div", { children: "无媒体信息" });
        return /* @__PURE__ */ createVNode2("div", { children: [
          /* @__PURE__ */ createVNode2(VideoSection, { media, video: media.video, filenameBase }),
          /* @__PURE__ */ createVNode2(ImageSection, { images: media.images }),
          /* @__PURE__ */ createVNode2(MusicSection, { music: media.music })
        ] });
      }, "MediaTab");
      AuthorTab = /* @__PURE__ */ __name(({ author }) => {
        if (!author) return /* @__PURE__ */ createVNode2("div", { children: "无作者信息" });
        return /* @__PURE__ */ createVNode2(Fragment, { children: [
          /* @__PURE__ */ createVNode2("div", { className: styles2.authorHeader, children: [
            /* @__PURE__ */ createVNode2("img", { src: author.avatarThumb?.urlList?.[0], style: { width: 80, height: 80, borderRadius: "50%" } }),
            /* @__PURE__ */ createVNode2("div", { children: [
              /* @__PURE__ */ createVNode2("h3", { children: author.nickname }),
              /* @__PURE__ */ createVNode2("a", { href: "https://www.douyin.com/user/" + author.secUid, target: "_blank", className: styles2.btn, children: "访问主页" })
            ] })
          ] }),
          /* @__PURE__ */ createVNode2(KeyValue, { label: "认证", children: author.customVerify || author.enterpriseVerifyReason }),
          /* @__PURE__ */ createVNode2(Copyable, { label: "UID", value: author.uid }),
          /* @__PURE__ */ createVNode2(Copyable, { label: "SecUID", value: author.secUid }),
          /* @__PURE__ */ createVNode2(KeyValue, { label: "粉丝数", children: fmt.num(author.followerCount) }),
          /* @__PURE__ */ createVNode2(KeyValue, { label: "获赞数", children: fmt.num(author.totalFavorited) })
        ] });
      }, "AuthorTab");
      PostTab = /* @__PURE__ */ __name(({ media }) => /* @__PURE__ */ createVNode2(Fragment, { children: [
        /* @__PURE__ */ createVNode2("fieldset", { className: styles2.fieldset, children: [
          /* @__PURE__ */ createVNode2("legend", { className: styles2.legend, children: "描述" }),
          /* @__PURE__ */ createVNode2("div", { style: { whiteSpace: "pre-wrap", lineHeight: 1.5 }, children: media.desc || "无描述" })
        ] }),
        /* @__PURE__ */ createVNode2("fieldset", { className: styles2.fieldset, children: [
          /* @__PURE__ */ createVNode2("legend", { className: styles2.legend, children: "数据统计" }),
          /* @__PURE__ */ createVNode2(KeyValue, { label: "发布时间", children: fmt.ts(media.createTime) }),
          /* @__PURE__ */ createVNode2(Copyable, { label: "分享链接", value: media.shareInfo?.shareUrl }),
          /* @__PURE__ */ createVNode2(KeyValue, { label: "点赞", children: fmt.num(media.stats?.diggCount) }),
          /* @__PURE__ */ createVNode2(KeyValue, { label: "评论", children: fmt.num(media.stats?.commentCount) }),
          /* @__PURE__ */ createVNode2(KeyValue, { label: "收藏", children: fmt.num(media.stats?.collectCount) }),
          /* @__PURE__ */ createVNode2(KeyValue, { label: "分享", children: fmt.num(media.stats?.shareCount) })
        ] }),
        /* @__PURE__ */ createVNode2("fieldset", { className: styles2.fieldset, children: [
          /* @__PURE__ */ createVNode2("legend", { className: styles2.legend, children: "ID信息" }),
          /* @__PURE__ */ createVNode2(Copyable, { label: "Aweme ID", value: media.awemeId }),
          /* @__PURE__ */ createVNode2(Copyable, { label: "Group ID", value: media.groupId })
        ] }),
        /* @__PURE__ */ createVNode2("fieldset", { className: styles2.fieldset, children: [
          /* @__PURE__ */ createVNode2("legend", { className: styles2.legend, children: "权限/状态" }),
          /* @__PURE__ */ createVNode2(KeyValue, { label: "允许评论", children: media.awemeControl?.canComment ? "是" : "否" }),
          /* @__PURE__ */ createVNode2(KeyValue, { label: "允许分享", children: media.awemeControl?.canShare ? "是" : "否" }),
          /* @__PURE__ */ createVNode2(KeyValue, { label: "允许下载", children: media.download?.allowDownload ? "是" : "否" }),
          /* @__PURE__ */ createVNode2(KeyValue, { label: "私密视频", children: media.isPrivate ? "是" : "否" })
        ] })
      ] }), "PostTab");
      JsonTab = /* @__PURE__ */ __name(({ data }) => {
        const ref = useRef(null);
        const sel = /* @__PURE__ */ __name(() => {
          const r = document.createRange();
          r.selectNodeContents(ref.current);
          const s3 = window.getSelection();
          s3.removeAllRanges();
          s3.addRange(r);
        }, "sel");
        return /* @__PURE__ */ createVNode2("fieldset", { style: { overflow: "hidden", border: "1px solid #ddd", borderRadius: "4px", padding: 10, maxHeight: "100%" }, children: [
          /* @__PURE__ */ createVNode2("legend", { className: styles2.legend, children: [
            "原始数据",
            /* @__PURE__ */ createVNode2("button", { onClick: sel, className: styles2.btn, children: "全选" }),
            /* @__PURE__ */ createVNode2("button", { onClick: () => console.log(data), className: styles2.btn, children: "Console Log" })
          ] }),
          /* @__PURE__ */ createVNode2("pre", { className: styles2.jsonPre, children: /* @__PURE__ */ createVNode2("code", { ref, children: JSON.stringify(data, null, 2) }) })
        ] });
      }, "JsonTab");
      DanmakuTab = /* @__PURE__ */ __name(() => {
        const [list, setList] = useState([]);
        const [loading, setLoading] = useState(false);
        const fetchDm = /* @__PURE__ */ __name(() => {
          try {
            setLoading(true);
            const p = window.player;
            if (!p?.danmaku?.main) {
              setList([]);
              return;
            }
            const raw = p.danmaku.main.data || [];
            const f = raw.map((item, i) => ({ index: i + 1, startTimeStr: msToAssTime(item.start), text: item.text || "", uid: item.user_id || 0, score: item.score || 0 }));
            setList(f);
          } catch (e) {
            console.error(e);
            setList([]);
          } finally {
            setLoading(false);
          }
        }, "fetchDm");
        useEffect(() => {
          fetchDm();
        }, []);
        const copyAll = /* @__PURE__ */ __name(() => {
          navigator.clipboard.writeText(list.map((i) => i.text).join("\n"));
          alert("已复制" + list.length + "条");
        }, "copyAll");
        return /* @__PURE__ */ createVNode2("div", { className: styles2.danmakuContainer, children: [
          /* @__PURE__ */ createVNode2("div", { className: styles2.danmakuHeader, children: [
            /* @__PURE__ */ createVNode2("h4", { className: styles2.danmakuTitle, children: [
              "弹幕列表(",
              list.length,
              "条)"
            ] }),
            /* @__PURE__ */ createVNode2("div", { className: styles2.danmakuButtonGroup, children: [
              /* @__PURE__ */ createVNode2("button", { className: styles2.btn, onClick: fetchDm, disabled: loading, children: "刷新" }),
              /* @__PURE__ */ createVNode2("button", { className: styles2.btn, onClick: copyAll, disabled: list.length === 0, children: "复制全部" })
            ] })
          ] }),
          loading && /* @__PURE__ */ createVNode2("div", { className: styles2.danmakuEmpty, children: "加载中..." }),
          !loading && list.length === 0 && /* @__PURE__ */ createVNode2("div", { className: styles2.danmakuEmpty, children: "暂无弹幕" }),
          !loading && list.length > 0 && /* @__PURE__ */ createVNode2("div", { className: styles2.danmakuTableWrapper, children: /* @__PURE__ */ createVNode2("table", { className: styles2.table, children: [
            /* @__PURE__ */ createVNode2("thead", { children: /* @__PURE__ */ createVNode2("tr", { children: [
              /* @__PURE__ */ createVNode2("th", { className: styles2.th, children: "#" }),
              /* @__PURE__ */ createVNode2("th", { className: styles2.th, children: "时间" }),
              /* @__PURE__ */ createVNode2("th", { className: styles2.th, children: "UID" }),
              /* @__PURE__ */ createVNode2("th", { className: styles2.th, children: "内容" }),
              /* @__PURE__ */ createVNode2("th", { className: styles2.th, children: "评分" }),
              /* @__PURE__ */ createVNode2("th", { className: styles2.th, children: "操作" })
            ] }) }),
            /* @__PURE__ */ createVNode2("tbody", { children: list.map((item) => /* @__PURE__ */ createVNode2("tr", { children: [
              /* @__PURE__ */ createVNode2("td", { className: styles2.td, children: item.index }),
              /* @__PURE__ */ createVNode2("td", { className: styles2.td, children: item.startTimeStr }),
              /* @__PURE__ */ createVNode2("td", { className: styles2.td, children: item.uid }),
              /* @__PURE__ */ createVNode2("td", { className: styles2.td, children: item.text }),
              /* @__PURE__ */ createVNode2("td", { className: styles2.td, children: item.score.toFixed(2) }),
              /* @__PURE__ */ createVNode2("td", { className: styles2.td, children: /* @__PURE__ */ createVNode2("button", { className: styles2.btn, onClick: () => navigator.clipboard.writeText(item.text), children: "复制" }) })
            ] }, item.index)) })
          ] }) })
        ] });
      }, "DanmakuTab");
      tabs = [
        { id: "media", title: "媒体资源", Comp: MediaTab },
        { id: "author", title: "作者信息", Comp: AuthorTab },
        { id: "post", title: "作品信息", Comp: PostTab },
        { id: "danmaku", title: "弹幕列表", Comp: DanmakuTab },
        { id: "json", title: "JSON", Comp: JsonTab }
      ];
      MediaDetailModalApp = /* @__PURE__ */ __name(({ media, filenameBase }) => {
        const [tab, setTab] = useState("media");
        const t = tabs.find((t2) => t2.id === tab);
        const props2 = /* @__PURE__ */ __name((id) => {
          switch (id) {
            case "author":
              return { author: media.authorInfo };
            case "json":
              return { data: media };
            default:
              return { media, filenameBase };
          }
        }, "props");
        const Comp = t.Comp;
        return /* @__PURE__ */ createVNode2("div", { className: styles2.container, children: [
          /* @__PURE__ */ createVNode2("nav", { className: styles2.nav, children: [
            tabs.map((t2) => /* @__PURE__ */ createVNode2("button", { onClick: () => setTab(t2.id), className: navBtnClass(tab === t2.id), children: t2.title }, t2.id)),
            /* @__PURE__ */ createVNode2(
              "button",
              {
                className: styles2.btn,
                onClick: async () => {
                  try {
                    const snapshot = workMetadata(media);
                    await new Downloader().download_blob(snapshot.blob, snapshot.filename);
                  } catch {
                    alert("无法导出作品元数据，请确认作品已加载。");
                  }
                },
                children: "另存作品元数据"
              }
            )
          ] }),
          /* @__PURE__ */ createVNode2("div", { className: styles2.content, children: /* @__PURE__ */ createVNode2(Comp, { ...props2(tab) }) })
        ] });
      }, "MediaDetailModalApp");
    }
  });

  // src/ui/modals/ConfigModal.tsx
  var ConfigModal_exports = {};
  __export(ConfigModal_exports, {
    ConfigModalApp: () => ConfigModalApp
  });
  var cssFn, c, navCls, toShortId, mockMedia, previewFilename, previewDirPath, SettingsTab, DownloaderConfigTab, archiveFieldLabels, ArchiveDestinationTab, ArchiveHistoryControls, AuthorRegisterControls, HistoryTab, tabs2, ConfigModalApp;
  var init_ConfigModal = __esm({
    "src/ui/modals/ConfigModal.tsx"() {
      "use strict";
      init_src2();
      init_css_in_js();
      init_theme();
      init_DownloadHistory();
      init_ArchiveHistory();
      init_ArchiveBackup();
      init_ArchiveVolumes();
      init_AuthorRegister();
      init_AuthorRegisterData();
      init_Downloader();
      init_BatchArchive();
      init_ArchivePathTemplate();
      init_format();
      init_string();
      init_Config();
      init_src3();
      cssFn = createCSS();
      c = {
        container: cssFn({
          display: "flex",
          flexDirection: "column",
          height: "70vh",
          width: "600px",
          overflow: "hidden",
          background: theme.colors.bgOverlay,
          backdropFilter: theme.backdropBlur,
          color: theme.colors.textPrimary,
          borderRadius: theme.borderRadius.lg
        }),
        header: cssFn({
          display: "flex",
          alignItems: "stretch",
          justifyContent: "space-between",
          borderBottom: "1px solid " + theme.colors.borderLight,
          background: theme.colors.bgNav,
          flexShrink: 0
        }),
        nav: cssFn({ display: "flex", flexWrap: "wrap", minWidth: 0 }),
        actions: cssFn({ display: "flex", alignItems: "center", gap: theme.spacing.sm, padding: theme.spacing.sm + " " + theme.spacing.md }),
        navBtnBase: cssFn({
          padding: theme.spacing.md + " " + theme.spacing.xl,
          border: "none",
          background: "transparent",
          cursor: "pointer",
          borderBottom: "2px solid transparent",
          fontWeight: "normal",
          color: theme.colors.textSecondary,
          transition: "0.2s",
          "&:hover": { background: "rgba(255,255,255,0.05)" }
        }),
        navBtnActive: cssFn({ background: "rgba(255,255,255,0.08)", borderBottomColor: theme.colors.primary, fontWeight: "bold", color: theme.colors.primary }),
        content: cssFn({ flexGrow: 1, overflowY: "auto", padding: theme.spacing.xl }),
        fieldset: cssFn({
          border: "1px solid " + theme.colors.borderMedium,
          borderRadius: theme.borderRadius.md,
          marginBottom: theme.spacing.xl,
          padding: theme.spacing.lg,
          background: theme.colors.bgFieldset
        }),
        legend: cssFn({
          fontWeight: "bold",
          padding: "0 " + theme.spacing.sm,
          color: "rgba(255,255,255,0.9)",
          background: "rgba(18,18,20,0.8)",
          borderRadius: theme.borderRadius.full,
          fontSize: theme.fontSize.sm
        }),
        row: cssFn({ display: "flex", padding: theme.spacing.sm + " 0", fontSize: theme.fontSize.sm, borderBottom: "1px solid rgba(255,255,255,0.08)", alignItems: "center" }),
        label: cssFn({ width: "120px", flexShrink: 0, color: theme.colors.textMuted, fontWeight: 600 }),
        value: cssFn({ flexGrow: 1, color: theme.colors.textSecondary, wordBreak: "break-all" }),
        btn: cssFn({
          padding: theme.spacing.xs + " " + theme.spacing.md,
          fontSize: theme.fontSize.xs,
          cursor: "pointer",
          border: "1px solid rgba(255,255,255,0.3)",
          background: "rgba(255,255,255,0.08)",
          color: theme.colors.textPrimary,
          borderRadius: theme.borderRadius.full,
          marginLeft: theme.spacing.sm,
          transition: "0.2s",
          whiteSpace: "nowrap"
        }),
        btnDanger: cssFn({
          padding: theme.spacing.xs + " " + theme.spacing.md,
          fontSize: theme.fontSize.xs,
          cursor: "pointer",
          border: "1px solid #ff4d4f",
          background: "rgba(255,77,79,0.15)",
          color: "#ff4d4f",
          borderRadius: theme.borderRadius.full,
          transition: "0.2s"
        }),
        select: cssFn({
          background: "rgba(255,255,255,0.1)",
          border: "1px solid rgba(255,255,255,0.2)",
          color: theme.colors.textPrimary,
          borderRadius: theme.borderRadius.sm,
          padding: theme.spacing.xs + " " + theme.spacing.sm,
          fontSize: theme.fontSize.xs,
          "& option": {
            background: "#2c2c2e",
            color: theme.colors.textPrimary,
            padding: theme.spacing.sm
          }
        }),
        input: cssFn({
          background: "rgba(255,255,255,0.08)",
          border: "1px solid rgba(255,255,255,0.15)",
          color: theme.colors.textPrimary,
          borderRadius: theme.borderRadius.sm,
          padding: theme.spacing.sm + " " + theme.spacing.md,
          fontSize: theme.fontSize.sm,
          lineHeight: "20px",
          flexGrow: 1,
          minWidth: 0,
          "&:focus": { borderColor: theme.colors.primary }
        }),
        table: cssFn({ width: "100%", borderCollapse: "collapse", fontSize: theme.fontSize.xs }),
        th: cssFn({ textAlign: "left", padding: theme.spacing.sm, borderBottom: "1px solid " + theme.colors.borderMedium, color: theme.colors.textMuted, fontWeight: 600 }),
        td: cssFn({ padding: theme.spacing.sm, borderBottom: "1px solid " + theme.colors.borderLight, verticalAlign: "top" }),
        range: cssFn({ flexGrow: 1, accentColor: theme.colors.primary, cursor: "pointer" }),
        rangeValue: cssFn({ minWidth: "32px", textAlign: "right", fontSize: theme.fontSize.xs, color: theme.colors.textSecondary }),
        flexBetween: cssFn({ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: theme.spacing.sm }),
        hintText: cssFn({ fontSize: "11px", color: theme.colors.textDim, marginTop: theme.spacing.xs, padding: theme.spacing.xs + " 0", lineHeight: 1.5 }),
        codeBlock: cssFn({
          background: "rgba(0,0,0,0.3)",
          borderRadius: theme.borderRadius.sm,
          padding: "4px " + theme.spacing.sm,
          fontSize: "11px",
          color: theme.colors.textSecondary,
          fontFamily: "monospace",
          wordBreak: "break-all"
        }),
        hr: cssFn({ border: "none", borderTop: "1px solid " + theme.colors.borderLight, margin: theme.spacing.sm + " 0" }),
        btnSave: cssFn({
          padding: theme.spacing.xs + " " + theme.spacing.md,
          fontSize: theme.fontSize.xs,
          cursor: "pointer",
          border: "1px solid rgba(255,255,255,0.3)",
          background: "rgba(255,255,255,0.08)",
          color: theme.colors.textPrimary,
          borderRadius: theme.borderRadius.full,
          marginLeft: theme.spacing.sm,
          transition: "0.2s",
          whiteSpace: "nowrap"
        }),
        btnSaveDirty: cssFn({
          padding: theme.spacing.xs + " " + theme.spacing.md,
          fontSize: theme.fontSize.xs,
          cursor: "pointer",
          border: "2px solid " + theme.colors.primary,
          background: "rgba(64,150,255,0.2)",
          color: theme.colors.primary,
          borderRadius: theme.borderRadius.full,
          marginLeft: theme.spacing.sm,
          transition: "0.2s",
          whiteSpace: "nowrap",
          fontWeight: "bold"
        })
      };
      navCls = /* @__PURE__ */ __name((a) => a ? c.navBtnBase + " " + c.navBtnActive : c.navBtnBase, "navCls");
      toShortId = /* @__PURE__ */ __name((bigintStr) => {
        try {
          return BigInt(bigintStr).toString(36);
        } catch {
          return bigintStr;
        }
      }, "toShortId");
      mockMedia = {
        authorInfo: { nickname: "示例用户" },
        awemeId: "1234567890123456789",
        desc: "这是一个示例视频描述 #tag1 #tag2",
        textExtra: [{ hashtagName: "tag1" }, { hashtagName: "tag2" }],
        authorUserId: "12345",
        createTime: Date.now() / 1e3
      };
      previewFilename = /* @__PURE__ */ __name((template, maxLen, plain) => {
        const {
          authorInfo: { nickname },
          awemeId,
          desc,
          textExtra
        } = mockMedia;
        const short_id = toShortId(awemeId);
        const tag_list = textExtra?.map((x) => x.hashtagName).filter(Boolean) || [];
        const tags = tag_list.map((x) => "#" + x).join("_");
        let rawDesc = desc || "";
        tag_list.forEach((t) => {
          rawDesc = rawDesc.replace(new RegExp("#" + t + "\\s*", "g"), "");
        });
        rawDesc = rawDesc.trim().replace(/[#/?<>\\:*|":]/g, "_");
        const now_date = /* @__PURE__ */ new Date();
        const create_date = new Date(Number(mockMedia.createTime) * 1e3);
        const ctx = {
          nickname,
          short_id,
          tags,
          desc: rawDesc,
          aweme_id: awemeId,
          media: mockMedia,
          author_info: mockMedia.authorInfo,
          uid: mockMedia.authorUserId,
          music_name: "",
          now_date,
          create_date,
          now_YYYYMMDD: formatDate(now_date, "YYYYMMDD"),
          now_YYYYMMDD_HHmmss: formatDate(now_date, "YYYYMMDD_HHmmss"),
          create_date_YYYYMMDD: formatDate(create_date, "YYYYMMDD"),
          create_date_YYYYMMDD_HHmmss: formatDate(create_date, "YYYYMMDD_HHmmss")
        };
        let base;
        try {
          base = runInContext(ctx, template);
        } catch {
          base = runInContext(ctx, "`${nickname}_${short_id}_${tags}_${desc}`");
        }
        return normalizeBasename(plain ? plainName(base) : base, { maxLength: maxLen });
      }, "previewFilename");
      previewDirPath = /* @__PURE__ */ __name((template) => {
        if (!template) return "";
        const {
          authorInfo: { nickname },
          awemeId,
          desc,
          authorUserId
        } = mockMedia;
        const uid = authorUserId;
        const userDir = normalizePathSegment(`${uid}_${nickname}`);
        const ctx = {
          user_dir: userDir,
          nickname,
          uid,
          aweme_id: awemeId,
          desc,
          filename: "example.mp4",
          filename_base: "example",
          media: mockMedia
        };
        let resolved;
        try {
          resolved = runInContext(ctx, template);
        } catch {
          resolved = "(无法解析)";
        }
        return typeof resolved === "string" ? resolved : String(resolved);
      }, "previewDirPath");
      SettingsTab = /* @__PURE__ */ __name(({ cfg, onChange, onResetDefaults }) => {
        const filenamePreview = useMemo(
          () => previewFilename(cfg.filename_template, cfg.filename_max_length, cfg.plain_names),
          [cfg.filename_template, cfg.filename_max_length, cfg.plain_names]
        );
        const update = /* @__PURE__ */ __name((mutate) => {
          mutate();
          onChange();
        }, "update");
        return /* @__PURE__ */ createVNode2("div", { children: [
          /* @__PURE__ */ createVNode2("fieldset", { className: c.fieldset, children: [
            /* @__PURE__ */ createVNode2("legend", { className: c.legend, children: "文件命名与作品元数据" }),
            /* @__PURE__ */ createVNode2("label", { className: c.row, children: [
              /* @__PURE__ */ createVNode2("input", { type: "checkbox", checked: cfg.plain_names, onChange: (e) => update(() => cfg.plain_names = e.currentTarget.checked) }),
              "作者目录和文件名中的特殊符号、表情替换为下划线"
            ] }),
            /* @__PURE__ */ createVNode2("p", { className: c.hintText, children: "保留各语言文字、数字、空格、连字符和下划线。例如「小猫🐾✨日记」会保存为「小猫_日记」。旧文件不改名。" }),
            /* @__PURE__ */ createVNode2("label", { className: c.row, children: [
              /* @__PURE__ */ createVNode2("input", { type: "checkbox", checked: cfg.save_work_metadata, onChange: (e) => update(() => cfg.save_work_metadata = e.currentTarget.checked) }),
              "下载时保存作品元数据（JSON）"
            ] }),
            /* @__PURE__ */ createVNode2("p", { className: c.hintText, children: "本地归档在作品目录保留首份「作品_编号.json」，记录原昵称、文案、发布时间、链接和媒体清单。其他下载方式由浏览器另存 JSON。" }),
            /* @__PURE__ */ createVNode2("div", { className: c.row, children: [
              /* @__PURE__ */ createVNode2("span", { className: c.label, children: "文件名模板" }),
              /* @__PURE__ */ createVNode2("input", { className: c.input, value: cfg.filename_template, onChange: (e) => update(() => cfg.filename_template = e.target.value) })
            ] }),
            /* @__PURE__ */ createVNode2("div", { className: c.hintText, children: [
              "可用变量：",
              /* @__PURE__ */ createVNode2("span", { className: c.codeBlock, children: "nickname" }),
              " ",
              /* @__PURE__ */ createVNode2("span", { className: c.codeBlock, children: "short_id" }),
              " ",
              /* @__PURE__ */ createVNode2("span", { className: c.codeBlock, children: "tags" }),
              " ",
              /* @__PURE__ */ createVNode2("span", { className: c.codeBlock, children: "desc" }),
              " ",
              /* @__PURE__ */ createVNode2("span", { className: c.codeBlock, children: "aweme_id" }),
              " ",
              /* @__PURE__ */ createVNode2("span", { className: c.codeBlock, children: "create_date_YYYYMMDD" }),
              " ",
              /* @__PURE__ */ createVNode2("span", { className: c.codeBlock, children: "now_YYYYMMDD_HHmmss" })
            ] }),
            /* @__PURE__ */ createVNode2("div", { className: c.row, children: [
              /* @__PURE__ */ createVNode2("span", { className: c.label, children: "文件名长度" }),
              /* @__PURE__ */ createVNode2(
                "input",
                {
                  className: c.input,
                  type: "number",
                  value: cfg.filename_max_length,
                  onChange: (e) => update(() => cfg.filename_max_length = Number(e.target.value))
                }
              )
            ] }),
            /* @__PURE__ */ createVNode2("div", { className: c.row, children: [
              /* @__PURE__ */ createVNode2("span", { className: c.label, children: "预览" }),
              /* @__PURE__ */ createVNode2("span", { className: c.codeBlock, children: filenamePreview || "(无法预览)" })
            ] })
          ] }),
          /* @__PURE__ */ createVNode2("fieldset", { className: c.fieldset, children: [
            /* @__PURE__ */ createVNode2("legend", { className: c.legend, children: "视频下载设置" }),
            /* @__PURE__ */ createVNode2("div", { className: c.row, children: [
              /* @__PURE__ */ createVNode2("span", { className: c.label, children: "分辨率策略" }),
              /* @__PURE__ */ createVNode2("select", { className: c.select, value: cfg.download_video_mode, onChange: (e) => update(() => cfg.download_video_mode = e.target.value), children: [
                /* @__PURE__ */ createVNode2("option", { value: "default", children: "默认" }),
                /* @__PURE__ */ createVNode2("option", { value: "max", children: "最高清晰度" }),
                /* @__PURE__ */ createVNode2("option", { value: "min", children: "最低清晰度" }),
                /* @__PURE__ */ createVNode2("option", { value: "1080P", children: "1080P" }),
                /* @__PURE__ */ createVNode2("option", { value: "720P", children: "720P" }),
                /* @__PURE__ */ createVNode2("option", { value: "540P", children: "540P" }),
                /* @__PURE__ */ createVNode2("option", { value: "360P", children: "360P" }),
                /* @__PURE__ */ createVNode2("option", { value: "2K", children: "2K" }),
                /* @__PURE__ */ createVNode2("option", { value: "4K", children: "4K" }),
                /* @__PURE__ */ createVNode2("option", { value: "max_file", children: "最大文件" }),
                /* @__PURE__ */ createVNode2("option", { value: "min_file", children: "最小文件" })
              ] })
            ] }),
            /* @__PURE__ */ createVNode2("div", { className: c.row, children: [
              /* @__PURE__ */ createVNode2("span", { className: c.label, children: "编码偏好" }),
              /* @__PURE__ */ createVNode2("select", { className: c.select, value: cfg.video_download_codecs, onChange: (e) => update(() => cfg.video_download_codecs = e.target.value), children: [
                /* @__PURE__ */ createVNode2("option", { value: "default", children: "默认" }),
                /* @__PURE__ */ createVNode2("option", { value: "h264", children: "H.264" }),
                /* @__PURE__ */ createVNode2("option", { value: "h265", children: "H.265" }),
                /* @__PURE__ */ createVNode2("option", { value: "h264_prefer", children: "优先H.264" }),
                /* @__PURE__ */ createVNode2("option", { value: "h265_prefer", children: "优先H.265" })
              ] })
            ] }),
            /* @__PURE__ */ createVNode2("div", { className: c.hintText, children: "注意：实际下载时根据可用地址匹配，并非所有视频都提供所有编码。" })
          ] }),
          /* @__PURE__ */ createVNode2("fieldset", { className: c.fieldset, children: [
            /* @__PURE__ */ createVNode2("legend", { className: c.legend, children: "快捷键" }),
            /* @__PURE__ */ createVNode2("div", { className: c.row, children: [
              /* @__PURE__ */ createVNode2("span", { className: c.label, children: "启用快捷键" }),
              /* @__PURE__ */ createVNode2("label", { style: { display: "flex", alignItems: "center", gap: theme.spacing.sm, cursor: "pointer" }, children: [
                /* @__PURE__ */ createVNode2("input", { type: "checkbox", checked: cfg.enable_download_shortcut, onChange: (e) => update(() => cfg.enable_download_shortcut = e.target.checked) }),
                /* @__PURE__ */ createVNode2("span", { children: "启用下载快捷键" })
              ] })
            ] }),
            /* @__PURE__ */ createVNode2("div", { className: c.row, children: [
              /* @__PURE__ */ createVNode2("span", { className: c.label, children: "下载快捷键" }),
              /* @__PURE__ */ createVNode2(
                "input",
                {
                  className: c.input,
                  value: cfg.download_shortcut,
                  placeholder: "M / Ctrl+Shift+M",
                  disabled: !cfg.enable_download_shortcut,
                  onChange: (e) => update(() => cfg.download_shortcut = e.target.value)
                }
              )
            ] }),
            /* @__PURE__ */ createVNode2("div", { className: c.hintText, children: "支持单键或组合键，例如 M、Ctrl+M、Alt+M、Shift+M、Ctrl+Shift+M。输入框聚焦时快捷键不触发。" })
          ] }),
          /* @__PURE__ */ createVNode2("fieldset", { className: c.fieldset, children: [
            /* @__PURE__ */ createVNode2("legend", { className: c.legend, children: "重置配置" }),
            /* @__PURE__ */ createVNode2("div", { className: c.hintText, children: "重置会将当前表单所有配置恢复为默认值，保存后覆盖现有全部配置。" }),
            /* @__PURE__ */ createVNode2("button", { className: c.btnDanger, onClick: onResetDefaults, children: "重置配置为默认" })
          ] })
        ] });
      }, "SettingsTab");
      DownloaderConfigTab = /* @__PURE__ */ __name(({ cfg, onChange }) => {
        const [dlType, setDlType] = useState(cfg.using_downloader);
        const [, forceRender] = useState(0);
        useEffect(() => {
          setDlType(cfg.using_downloader);
        }, [cfg.using_downloader]);
        const dc = cfg.downloader_config || {};
        const notify = /* @__PURE__ */ __name(() => {
          forceRender((v) => v + 1);
          onChange();
        }, "notify");
        const setField = /* @__PURE__ */ __name((path, val) => {
          val = val.replace(/\\/g, "/");
          const parts = path.split(".");
          let obj = dc[dlType];
          if (!obj) {
            obj = {};
            dc[dlType] = obj;
          }
          for (let i = 0; i < parts.length - 1; i++) {
            if (typeof obj[parts[i]] !== "object") obj[parts[i]] = {};
            obj = obj[parts[i]];
          }
          obj[parts[parts.length - 1]] = val;
          cfg.downloader_config = { ...dc };
          notify();
        }, "setField");
        const rawDcfg = dc[dlType] || {};
        const downloaderDefaults = Config.default_features().downloader_config[dlType] || {};
        const dcfg = {
          ...downloaderDefaults,
          ...rawDcfg,
          dir: { ...downloaderDefaults.dir || {}, ...rawDcfg.dir || {} }
        };
        const renderBrowserImageFields = /* @__PURE__ */ __name(() => /* @__PURE__ */ createVNode2(Fragment, { children: [
          /* @__PURE__ */ createVNode2("div", { className: c.hintText, children: "以下图片转码/压缩配置仅在“浏览器下载”时生效。使用外部下载器时，脚本只能把原图地址交给下载器，无法自动转码或压缩。" }),
          /* @__PURE__ */ createVNode2("div", { className: c.row, children: [
            /* @__PURE__ */ createVNode2("span", { className: c.label, children: "转码格式" }),
            /* @__PURE__ */ createVNode2(
              "select",
              {
                className: c.select,
                value: cfg.image_convert_codecs,
                onChange: (e) => {
                  cfg.image_convert_codecs = e.target.value;
                  notify();
                },
                children: [
                  /* @__PURE__ */ createVNode2("option", { value: "default", children: "默认" }),
                  /* @__PURE__ */ createVNode2("option", { value: "png", children: "PNG" }),
                  /* @__PURE__ */ createVNode2("option", { value: "jpg", children: "JPG" }),
                  /* @__PURE__ */ createVNode2("option", { value: "webp", children: "WebP" })
                ]
              }
            )
          ] }),
          /* @__PURE__ */ createVNode2("div", { className: c.row, children: [
            /* @__PURE__ */ createVNode2("span", { className: c.label, children: "尺寸限制" }),
            /* @__PURE__ */ createVNode2(
              "select",
              {
                className: c.select,
                value: cfg.image_resize_codecs,
                onChange: (e) => {
                  cfg.image_resize_codecs = e.target.value;
                  notify();
                },
                children: [
                  /* @__PURE__ */ createVNode2("option", { value: "default", children: "默认" }),
                  /* @__PURE__ */ createVNode2("option", { value: "2k_max", children: "2K(2048px)" }),
                  /* @__PURE__ */ createVNode2("option", { value: "1k_max", children: "1K(1024px)" }),
                  /* @__PURE__ */ createVNode2("option", { value: "960_max", children: "960px" }),
                  /* @__PURE__ */ createVNode2("option", { value: "640_max", children: "640px" }),
                  /* @__PURE__ */ createVNode2("option", { value: "512_max", children: "512px" })
                ]
              }
            )
          ] }),
          /* @__PURE__ */ createVNode2("div", { className: c.flexBetween, children: [
            /* @__PURE__ */ createVNode2("span", { className: c.label, children: "图片质量" }),
            /* @__PURE__ */ createVNode2("span", { className: c.rangeValue, children: [
              cfg.image_quality,
              "%"
            ] })
          ] }),
          /* @__PURE__ */ createVNode2(
            "input",
            {
              className: c.range,
              type: "range",
              min: "1",
              max: "100",
              value: cfg.image_quality,
              onChange: (e) => {
                cfg.image_quality = Number(e.target.value);
                notify();
              }
            }
          ),
          /* @__PURE__ */ createVNode2("div", { className: c.hintText, children: "压缩率仅当转码或尺寸压缩开启时生效，推荐 60% 以上。" })
        ] }), "renderBrowserImageFields");
        const defaultDirs = downloaderDefaults.dir || {};
        const renderDirFields = /* @__PURE__ */ __name(() => /* @__PURE__ */ createVNode2(Fragment, { children: [
          /* @__PURE__ */ createVNode2("div", { className: c.row, children: [
            /* @__PURE__ */ createVNode2("span", { className: c.label, children: "视频目录" }),
            /* @__PURE__ */ createVNode2("input", { className: c.input, value: dcfg.dir?.video || defaultDirs.video || "", onChange: (e) => setField("dir.video", e.target.value) })
          ] }),
          /* @__PURE__ */ createVNode2("div", { className: c.row, children: [
            /* @__PURE__ */ createVNode2("span", { className: c.label, children: "图片目录" }),
            /* @__PURE__ */ createVNode2("input", { className: c.input, value: dcfg.dir?.image || defaultDirs.image || "", onChange: (e) => setField("dir.image", e.target.value) })
          ] }),
          /* @__PURE__ */ createVNode2("div", { className: c.row, children: [
            /* @__PURE__ */ createVNode2("span", { className: c.label, children: "其他目录" }),
            /* @__PURE__ */ createVNode2("input", { className: c.input, value: dcfg.dir?.other || defaultDirs.other || "", onChange: (e) => setField("dir.other", e.target.value) })
          ] }),
          /* @__PURE__ */ createVNode2("div", { className: c.hintText, children: [
            "可用变量：",
            /* @__PURE__ */ createVNode2("span", { className: c.codeBlock, children: "${user_dir}" }),
            " ",
            /* @__PURE__ */ createVNode2("span", { className: c.codeBlock, children: "${nickname}" }),
            " ",
            /* @__PURE__ */ createVNode2("span", { className: c.codeBlock, children: "${uid}" }),
            " ",
            /* @__PURE__ */ createVNode2("span", { className: c.codeBlock, children: "${aweme_id}" }),
            " ",
            /* @__PURE__ */ createVNode2("span", { className: c.codeBlock, children: "${desc}" }),
            " ",
            /* @__PURE__ */ createVNode2("span", { className: c.codeBlock, children: "${filename}" }),
            " ",
            /* @__PURE__ */ createVNode2("span", { className: c.codeBlock, children: "${filename_base}" }),
            /* @__PURE__ */ createVNode2("br", {}),
            "使用模板字符串语法，如：",
            /* @__PURE__ */ createVNode2("span", { className: c.codeBlock, children: "`./douyin/${user_dir}/videos`" })
          ] }),
          /* @__PURE__ */ createVNode2("div", { className: c.hintText, children: [
            "预览视频目录：",
            /* @__PURE__ */ createVNode2("span", { className: c.codeBlock, children: previewDirPath(dcfg.dir?.video || defaultDirs.video || "") }),
            /* @__PURE__ */ createVNode2("br", {}),
            "预览图片目录：",
            /* @__PURE__ */ createVNode2("span", { className: c.codeBlock, children: previewDirPath(dcfg.dir?.image || defaultDirs.image || "") }),
            /* @__PURE__ */ createVNode2("br", {}),
            "预览其他目录：",
            /* @__PURE__ */ createVNode2("span", { className: c.codeBlock, children: previewDirPath(dcfg.dir?.other || defaultDirs.other || "") })
          ] })
        ] }), "renderDirFields");
        return /* @__PURE__ */ createVNode2("div", { children: [
          /* @__PURE__ */ createVNode2("fieldset", { className: c.fieldset, children: [
            /* @__PURE__ */ createVNode2("legend", { className: c.legend, children: "下载器" }),
            /* @__PURE__ */ createVNode2("div", { className: c.row, children: [
              /* @__PURE__ */ createVNode2("span", { className: c.label, children: "类型" }),
              /* @__PURE__ */ createVNode2(
                "select",
                {
                  className: c.select,
                  value: dlType,
                  onChange: (e) => {
                    const next = e.target.value;
                    setDlType(next);
                    cfg.using_downloader = next;
                    notify();
                  },
                  children: [
                    /* @__PURE__ */ createVNode2("option", { value: "browser", children: "浏览器" }),
                    /* @__PURE__ */ createVNode2("option", { value: "idm", children: "IDM" }),
                    /* @__PURE__ */ createVNode2("option", { value: "aria2", children: "Aria2" }),
                    /* @__PURE__ */ createVNode2("option", { value: "bc", children: "BitComet" }),
                    /* @__PURE__ */ createVNode2("option", { value: "abdm", children: "AB Download Manager" })
                  ]
                }
              )
            ] }),
            /* @__PURE__ */ createVNode2("div", { className: c.hintText, children: "切换下载器会立即显示对应配置，保存后才会用于实际下载。使用外部下载器时，图片压缩转码不可用。" })
          ] }),
          dlType === "browser" && /* @__PURE__ */ createVNode2("fieldset", { className: c.fieldset, children: [
            /* @__PURE__ */ createVNode2("legend", { className: c.legend, children: "浏览器下载（图片转码压缩）" }),
            renderBrowserImageFields()
          ] }),
          dlType === "abdm" && /* @__PURE__ */ createVNode2("fieldset", { className: c.fieldset, children: [
            /* @__PURE__ */ createVNode2("legend", { className: c.legend, children: "AB Download Manager" }),
            /* @__PURE__ */ createVNode2("div", { className: c.row, children: [
              /* @__PURE__ */ createVNode2("span", { className: c.label, children: "Domain" }),
              /* @__PURE__ */ createVNode2("input", { className: c.input, value: dcfg.domain || "", onChange: (e) => setField("domain", e.target.value) })
            ] }),
            /* @__PURE__ */ createVNode2("div", { className: c.row, children: [
              /* @__PURE__ */ createVNode2("span", { className: c.label, children: "Port" }),
              /* @__PURE__ */ createVNode2("input", { className: c.input, value: dcfg.port || "", onChange: (e) => setField("port", e.target.value) })
            ] }),
            renderDirFields()
          ] }),
          dlType === "aria2" && /* @__PURE__ */ createVNode2("fieldset", { className: c.fieldset, children: [
            /* @__PURE__ */ createVNode2("legend", { className: c.legend, children: "Aria2" }),
            /* @__PURE__ */ createVNode2("div", { className: c.row, children: [
              /* @__PURE__ */ createVNode2("span", { className: c.label, children: "Domain" }),
              /* @__PURE__ */ createVNode2("input", { className: c.input, value: dcfg.domain || "http://localhost", onChange: (e) => setField("domain", e.target.value) })
            ] }),
            /* @__PURE__ */ createVNode2("div", { className: c.row, children: [
              /* @__PURE__ */ createVNode2("span", { className: c.label, children: "Port" }),
              /* @__PURE__ */ createVNode2("input", { className: c.input, value: dcfg.port || "6800", onChange: (e) => setField("port", e.target.value) })
            ] }),
            /* @__PURE__ */ createVNode2("div", { className: c.row, children: [
              /* @__PURE__ */ createVNode2("span", { className: c.label, children: "Path" }),
              /* @__PURE__ */ createVNode2("input", { className: c.input, value: dcfg.path || "/jsonrpc", onChange: (e) => setField("path", e.target.value) })
            ] }),
            /* @__PURE__ */ createVNode2("div", { className: c.row, children: [
              /* @__PURE__ */ createVNode2("span", { className: c.label, children: "Token" }),
              /* @__PURE__ */ createVNode2("input", { className: c.input, value: dcfg.token || "", onChange: (e) => setField("token", e.target.value) })
            ] }),
            renderDirFields()
          ] }),
          dlType === "idm" && /* @__PURE__ */ createVNode2("fieldset", { className: c.fieldset, children: [
            /* @__PURE__ */ createVNode2("legend", { className: c.legend, children: "IDM" }),
            /* @__PURE__ */ createVNode2("div", { className: c.row, children: [
              /* @__PURE__ */ createVNode2("span", { className: c.label, children: "ID" }),
              /* @__PURE__ */ createVNode2("input", { className: c.input, value: dcfg.id || "1", onChange: (e) => setField("id", e.target.value) })
            ] })
          ] }),
          dlType === "bc" && /* @__PURE__ */ createVNode2("fieldset", { className: c.fieldset, children: [
            /* @__PURE__ */ createVNode2("legend", { className: c.legend, children: "BitComet" }),
            /* @__PURE__ */ createVNode2("div", { className: c.row, children: [
              /* @__PURE__ */ createVNode2("span", { className: c.label, children: "Domain" }),
              /* @__PURE__ */ createVNode2("input", { className: c.input, value: dcfg.domain || "http://localhost", onChange: (e) => setField("domain", e.target.value) })
            ] }),
            /* @__PURE__ */ createVNode2("div", { className: c.row, children: [
              /* @__PURE__ */ createVNode2("span", { className: c.label, children: "Port" }),
              /* @__PURE__ */ createVNode2("input", { className: c.input, value: dcfg.port || "8080", onChange: (e) => setField("port", e.target.value) })
            ] }),
            /* @__PURE__ */ createVNode2("div", { className: c.row, children: [
              /* @__PURE__ */ createVNode2("span", { className: c.label, children: "Path" }),
              /* @__PURE__ */ createVNode2("input", { className: c.input, value: dcfg.path || "/panel/task_add_httpftp_result", onChange: (e) => setField("path", e.target.value) })
            ] }),
            /* @__PURE__ */ createVNode2("div", { className: c.row, children: [
              /* @__PURE__ */ createVNode2("span", { className: c.label, children: "Auth Name" }),
              /* @__PURE__ */ createVNode2("input", { className: c.input, value: dcfg.authName || "", onChange: (e) => setField("authName", e.target.value) })
            ] }),
            /* @__PURE__ */ createVNode2("div", { className: c.row, children: [
              /* @__PURE__ */ createVNode2("span", { className: c.label, children: "Auth Pass" }),
              /* @__PURE__ */ createVNode2("input", { className: c.input, type: "password", value: dcfg.authPass || "", onChange: (e) => setField("authPass", e.target.value) })
            ] }),
            renderDirFields()
          ] }),
          /* @__PURE__ */ createVNode2("div", { className: c.hintText, children: "选择下载器后填写对应配置；浏览器下载不需要额外连接配置，但可使用上面的图片转码/压缩设置。" })
        ] });
      }, "DownloaderConfigTab");
      archiveFieldLabels = {
        user_dir: "作者 ID 和昵称，用下划线连接",
        uid: "作者 ID",
        nickname: "作者昵称",
        aweme_id: "作品完整 ID",
        short_id: "作品短 ID",
        desc: "作品描述，空描述显示「无描述」",
        create_date_YYYYMMDD: "作品发布日期，格式为年月日"
      };
      ArchiveDestinationTab = /* @__PURE__ */ __name(() => {
        const [saved, setSaved] = useState();
        const [edits, setDraft] = useState();
        const [busy, setBusy] = useState(false);
        const [message, setMessage] = useState("");
        useEffect(() => {
          let revision = 0;
          const load = /* @__PURE__ */ __name(() => {
            const current2 = ++revision;
            void batchDestination.read().then(
              (settings) => {
                if (current2 === revision) setSaved(settings);
              },
              () => {
                if (current2 === revision) setMessage("无法读取本地保存设置。");
              }
            );
          }, "load");
          const off = batchDestination.on("saved", load);
          load();
          return () => {
            ++revision;
            off();
          };
        }, []);
        const draft = edits ?? saved;
        if (!draft) return /* @__PURE__ */ createVNode2("p", { role: "status", children: message || "正在读取…" });
        let preview = "";
        let invalid = "";
        try {
          preview = [draft.root?.label || "根目录", ...archivePath(draft.template)].join(" / ");
        } catch (error) {
          invalid = error instanceof ArchivePathError ? error.message : "无法预览子目录。";
        }
        const run = /* @__PURE__ */ __name(async (action) => {
          setBusy(true);
          try {
            setMessage(await action());
          } catch (error) {
            setMessage(error instanceof ArchivePathError ? error.message : archiveWriteError(error));
          } finally {
            setBusy(false);
          }
        }, "run");
        return /* @__PURE__ */ createVNode2("div", { children: [
          /* @__PURE__ */ createVNode2("fieldset", { className: c.fieldset, children: [
            /* @__PURE__ */ createVNode2("legend", { className: c.legend, children: "单条与批量下载" }),
            /* @__PURE__ */ createVNode2("label", { children: [
              /* @__PURE__ */ createVNode2("input", { type: "checkbox", checked: draft.enabled, disabled: busy, onChange: (event) => setDraft({ ...draft, enabled: event.currentTarget.checked }) }),
              "启用本地保存目录"
            ] }),
            /* @__PURE__ */ createVNode2("div", { className: c.row, children: [
              /* @__PURE__ */ createVNode2("span", { className: c.label, children: "保存根目录" }),
              /* @__PURE__ */ createVNode2("div", { className: c.value, children: [
                /* @__PURE__ */ createVNode2("span", { children: draft.root?.label || "尚未授权" }),
                " ",
                /* @__PURE__ */ createVNode2(
                  "button",
                  {
                    type: "button",
                    className: c.btn,
                    disabled: busy || !batchDestination.supported,
                    onClick: () => void run(async () => {
                      const root = await batchDestination.chooseRoot(draft.root);
                      if (!root) return "已取消选择，已保存的配置没有变化。";
                      setDraft({ ...draft, root, enabled: true });
                      return "已授权根目录，点击「保存目录设置」启用。";
                    }),
                    children: draft.root ? "更换根目录" : "选择根目录"
                  }
                ),
                draft.root && batchDestination.supported && /* @__PURE__ */ createVNode2(
                  "button",
                  {
                    type: "button",
                    className: c.btn,
                    disabled: busy,
                    onClick: () => void run(async () => await batchDestination.authorize(draft.root) ? "根目录已重新授权。" : "浏览器未授予根目录的写入权限。"),
                    children: "重新授权"
                  }
                )
              ] })
            ] }),
            /* @__PURE__ */ createVNode2("label", { className: c.row, children: [
              /* @__PURE__ */ createVNode2("span", { className: c.label, children: "子目录模板" }),
              /* @__PURE__ */ createVNode2(
                "input",
                {
                  className: c.input,
                  value: draft.template,
                  placeholder: "作者/${user_dir}",
                  disabled: busy,
                  onInput: (event) => setDraft({ ...draft, template: event.currentTarget.value })
                }
              )
            ] }),
            /* @__PURE__ */ createVNode2("div", { className: c.hintText, children: [
              "用 / 或 \\ 分隔层级。填「作者」会建立固定名称的目录，填 ",
              /* @__PURE__ */ createVNode2("code", { className: c.codeBlock, children: "${nickname}" }),
              " 会按作品作者的昵称建立目录。留空时直接保存到根目录。"
            ] }),
            /* @__PURE__ */ createVNode2("div", { className: c.hintText, children: [
              "多层示例 ",
              /* @__PURE__ */ createVNode2("code", { className: c.codeBlock, children: "作者/${user_dir}/${create_date_YYYYMMDD}" })
            ] }),
            /* @__PURE__ */ createVNode2("div", { className: c.row, "aria-live": "polite", children: [
              /* @__PURE__ */ createVNode2("span", { className: c.label, children: "示例去向" }),
              /* @__PURE__ */ createVNode2("span", { className: c.value, children: invalid || /* @__PURE__ */ createVNode2("code", { className: c.codeBlock, children: preview }) })
            ] }),
            edits && saved && /* @__PURE__ */ createVNode2("div", { className: c.hintText, "aria-live": "polite", children: [
              "当前已保存的去向：",
              saved.enabled ? [saved.root?.label || "根目录未授权", saved.template].filter(Boolean).join(" / ") : "原下载方式"
            ] })
          ] }),
          /* @__PURE__ */ createVNode2("fieldset", { className: c.fieldset, children: [
            /* @__PURE__ */ createVNode2("legend", { className: c.legend, children: "旧存档去重" }),
            /* @__PURE__ */ createVNode2("div", { className: c.row, children: [
              /* @__PURE__ */ createVNode2("span", { className: c.label, children: "旧存档根目录" }),
              /* @__PURE__ */ createVNode2("div", { className: c.value, children: [
                /* @__PURE__ */ createVNode2("span", { children: draft.reference?.name || "尚未选择" }),
                " ",
                /* @__PURE__ */ createVNode2(
                  "button",
                  {
                    type: "button",
                    className: c.btn,
                    disabled: busy || !batchDestination.supported,
                    onClick: () => void run(async () => {
                      const reference = await batchDestination.chooseReference(draft.reference);
                      if (!reference) return "已取消选择。";
                      setDraft({ ...draft, reference });
                      return "已选择旧存档根目录，点击「保存目录设置」启用。";
                    }),
                    children: draft.reference ? "更换旧存档目录" : "选择旧存档目录"
                  }
                ),
                draft.reference && /* @__PURE__ */ createVNode2(Fragment, { children: [
                  /* @__PURE__ */ createVNode2(
                    "button",
                    {
                      type: "button",
                      className: c.btn,
                      disabled: busy,
                      onClick: () => void run(async () => await batchDestination.authorizeReference(draft.reference) ? "旧存档目录已重新授权。" : "浏览器未授予读取权限。"),
                      children: "重新授权"
                    }
                  ),
                  /* @__PURE__ */ createVNode2("button", { type: "button", className: c.btn, disabled: busy, onClick: () => setDraft({ ...draft, reference: void 0 }), children: "移除旧存档目录" })
                ] })
              ] })
            ] }),
            /* @__PURE__ */ createVNode2("div", { className: c.hintText, children: "选择生成历史 JSON 时使用的根目录，再到「下载历史」导入 JSON。下载前会逐张核验旧存档里的文件。" })
          ] }),
          /* @__PURE__ */ createVNode2(
            "button",
            {
              className: c.btnSave,
              disabled: busy || Boolean(invalid) || draft.enabled && !draft.root,
              onClick: () => void run(async () => {
                await batchDestination.save(draft);
                setDraft(void 0);
                return "目录设置已保存，单条下载和作者页批量下载都会使用。";
              }),
              children: "保存目录设置"
            }
          ),
          message && /* @__PURE__ */ createVNode2("p", { role: "status", children: message }),
          /* @__PURE__ */ createVNode2("h3", { children: "可用变量" }),
          /* @__PURE__ */ createVNode2("table", { className: c.table, children: [
            /* @__PURE__ */ createVNode2("thead", { children: /* @__PURE__ */ createVNode2("tr", { children: [
              /* @__PURE__ */ createVNode2("th", { className: c.th, scope: "col", children: "模板写法" }),
              /* @__PURE__ */ createVNode2("th", { className: c.th, scope: "col", children: "含义" }),
              /* @__PURE__ */ createVNode2("th", { className: c.th, scope: "col", children: "展开示例" })
            ] }) }),
            /* @__PURE__ */ createVNode2("tbody", { children: ARCHIVE_PATH_FIELDS.map((field) => {
              const expression = "${" + field + "}";
              return /* @__PURE__ */ createVNode2("tr", { children: [
                /* @__PURE__ */ createVNode2("td", { className: c.td, children: /* @__PURE__ */ createVNode2("code", { className: c.codeBlock, children: expression }) }),
                /* @__PURE__ */ createVNode2("td", { className: c.td, children: archiveFieldLabels[field] }),
                /* @__PURE__ */ createVNode2("td", { className: c.td, children: archivePath(expression)[0] })
              ] }, field);
            }) })
          ] })
        ] });
      }, "ArchiveDestinationTab");
      ArchiveHistoryControls = /* @__PURE__ */ __name(() => {
        const [count, setCount] = useState();
        const [backupName, setBackupName] = useState();
        const [busy, setBusy] = useState(false);
        const [message, setMessage] = useState("");
        const [authors, setAuthors] = useState([]);
        const [limit, setLimit] = useState(String(DEFAULT_ARCHIVE_MIB));
        const [filter, setFilter] = useState({ from: "", to: "" });
        const input = useRef(null);
        useEffect(() => {
          let mounted = true;
          void Promise.all([archiveHistory.count(), archiveBackupName(), archiveLimitMiB()]).then(
            ([count2, name, savedLimit]) => {
              if (mounted) {
                setCount(count2);
                setBackupName(name);
                setLimit(String(savedLimit));
              }
            },
            () => {
              if (mounted) setMessage("无法打开本地文件记录。");
            }
          );
          const refreshAuthors = /* @__PURE__ */ __name(() => {
            void archiveHistory.registeredAuthors().then((entries) => {
              if (mounted) setAuthors(entries);
            }).catch(() => {
            });
          }, "refreshAuthors");
          const off = watchAuthorRegister(refreshAuthors);
          refreshAuthors();
          return () => {
            mounted = false;
            off();
          };
        }, []);
        const run = /* @__PURE__ */ __name(async (action, failure) => {
          setBusy(true);
          try {
            setMessage(await action());
          } catch (error) {
            const cancelled = error && typeof error === "object" && "name" in error && error.name === "AbortError";
            setMessage(cancelled ? "已取消。" : error instanceof Error && error.name === "Error" ? error.message : failure);
          } finally {
            setBusy(false);
          }
        }, "run");
        const exportHistory = /* @__PURE__ */ __name(() => run(async () => {
          const volumes = await archiveExportVolumes(filter, Number(limit));
          if (volumes.length > 1 && canChooseArchiveFolder()) return `本次需要 ${volumes.length} 个 JSON，请点「导出到目录」一次保存全部分卷。`;
          const downloader2 = new Downloader();
          const batch = (/* @__PURE__ */ new Date()).toISOString().replace(/[:.]/g, "-");
          for (const [index, volume] of volumes.entries()) {
            const name = volumes.length === 1 ? "douyin-local-archive.json" : `douyin-local-archive-${batch}-${index + 1}-of-${volumes.length}.json`;
            await downloader2.download_blob(new Blob([volume], { type: "application/json" }), name);
          }
          return `已发起 ${volumes.length} 个 JSON 下载。`;
        }, "导出历史失败。"), "exportHistory");
        const importHistory = /* @__PURE__ */ __name((files) => run(async () => {
          const imported = await archiveHistory.importJSON(await Promise.all(files.map((file) => file.text())));
          setCount(await archiveHistory.count());
          authorRegisterChanged();
          return `已处理 ${files.length} 个 JSON 的 ${imported} 条文件记录，并合并了作者登记。`;
        }, "导入失败，请检查 JSON 格式和浏览器存储。"), "importHistory");
        return /* @__PURE__ */ createVNode2("section", { style: { marginBottom: theme.spacing.lg }, children: [
          /* @__PURE__ */ createVNode2("div", { className: c.flexBetween, style: { marginBottom: theme.spacing.md }, children: [
            /* @__PURE__ */ createVNode2("strong", { children: [
              "本地文件记录",
              count === void 0 ? "" : `（${count} 条）`
            ] }),
            /* @__PURE__ */ createVNode2("div", { children: [
              /* @__PURE__ */ createVNode2("button", { className: c.btn, disabled: busy, onClick: exportHistory, children: "导出 JSON" }),
              canChooseArchiveFolder() && /* @__PURE__ */ createVNode2("button", { className: c.btn, disabled: busy, onClick: () => void run(async () => {
                const { count: count2, name } = await exportArchiveFolder(filter, Number(limit));
                return `已将 ${count2} 个 JSON 导出到 ${name}。`;
              }, "导出目录失败。"), children: "导出到目录" }),
              /* @__PURE__ */ createVNode2("button", { className: c.btn, disabled: busy, onClick: () => input.current?.click(), children: "导入 JSON" }),
              /* @__PURE__ */ createVNode2(
                "input",
                {
                  type: "file",
                  accept: ".json,application/json",
                  multiple: true,
                  hidden: true,
                  ref: input,
                  onChange: (event) => {
                    const files = Array.from(event.currentTarget.files ?? []);
                    event.currentTarget.value = "";
                    if (files.length) void importHistory(files);
                  }
                }
              )
            ] })
          ] }),
          /* @__PURE__ */ createVNode2("fieldset", { className: c.fieldset, children: [
            /* @__PURE__ */ createVNode2("legend", { className: c.legend, children: "导出范围和分卷" }),
            /* @__PURE__ */ createVNode2("div", { className: c.row, children: [
              /* @__PURE__ */ createVNode2("label", { children: [
                "下载开始日期 ",
                /* @__PURE__ */ createVNode2("input", { className: c.input, type: "date", value: filter.from, onInput: (event) => setFilter({ ...filter, from: event.currentTarget.value }) })
              ] }),
              /* @__PURE__ */ createVNode2("label", { children: [
                "下载结束日期 ",
                /* @__PURE__ */ createVNode2("input", { className: c.input, type: "date", value: filter.to, onInput: (event) => setFilter({ ...filter, to: event.currentTarget.value }) })
              ] })
            ] }),
            /* @__PURE__ */ createVNode2("div", { className: c.row, children: [
              /* @__PURE__ */ createVNode2("label", { children: [
                "下载作者",
                " ",
                /* @__PURE__ */ createVNode2("select", { className: c.input, value: filter.author ?? "", onChange: (event) => setFilter({ ...filter, author: event.currentTarget.value, legacyName: "" }), children: [
                  /* @__PURE__ */ createVNode2("option", { value: "", children: "全部作者" }),
                  /* @__PURE__ */ createVNode2("option", { value: "unknown", children: "作者待识别" }),
                  authors.map((author) => {
                    const latest = author.history[author.history.length - 1];
                    return /* @__PURE__ */ createVNode2("option", { value: author.secUid, children: latest.nickname || latest.douyinId || author.secUid }, author.secUid);
                  })
                ] })
              ] }),
              /* @__PURE__ */ createVNode2("label", { children: [
                "旧文件作者名 ",
                /* @__PURE__ */ createVNode2("input", { className: c.input, value: filter.legacyName ?? "", placeholder: "按文件名前缀精确匹配", onInput: (event) => setFilter({ ...filter, author: "", legacyName: event.currentTarget.value }) })
              ] })
            ] }),
            /* @__PURE__ */ createVNode2("div", { className: c.row, children: [
              /* @__PURE__ */ createVNode2("label", { children: [
                "单个 JSON 上限 ",
                /* @__PURE__ */ createVNode2("input", { className: c.input, type: "number", min: "1", max: "100", step: "1", value: limit, onInput: (event) => setLimit(event.currentTarget.value) }),
                " MiB"
              ] }),
              /* @__PURE__ */ createVNode2("button", { className: c.btn, disabled: busy, onClick: () => void run(async () => {
                await setArchiveLimitMiB(Number(limit));
                return "已保存分卷上限。";
              }, "无法保存分卷上限。"), children: "保存上限" })
            ] }),
            /* @__PURE__ */ createVNode2("p", { className: c.hintText, children: "日期包含起止当天，旧档按已有的保存时间筛选。旧文件可在访问对应主页后补上作者关联，也可按文件名里的作者名提取。" })
          ] }),
          (canChooseArchiveBackup() || canChooseArchiveFolder()) && /* @__PURE__ */ createVNode2("div", { children: [
            /* @__PURE__ */ createVNode2("span", { children: backupName ? `自动备份到 ${backupName}` : "自动备份已关闭" }),
            " ",
            canChooseArchiveFolder() && /* @__PURE__ */ createVNode2("button", { className: c.btn, disabled: busy, onClick: () => void run(async () => {
              setBackupName(await chooseArchiveBackupFolder());
              return "已启用分卷备份。查看目录中的「最新备份.txt」，并导入其指定子目录中的全部 JSON。";
            }, "无法选择自动备份目录。"), children: "选择自动备份目录" }),
            canChooseArchiveBackup() && /* @__PURE__ */ createVNode2(
              "button",
              {
                className: c.btn,
                disabled: busy,
                onClick: () => void run(async () => {
                  setBackupName(await chooseArchiveBackup());
                  return "已保存备份。单条归档结束、批次结束或暂停后会更新此文件。";
                }, "无法保存备份，请选择可写的新文件或之前的本脚本备份。"),
                children: backupName ? "重选或授权备份文件" : "选择自动备份文件"
              }
            ),
            backupName && /* @__PURE__ */ createVNode2(
              "button",
              {
                className: c.btn,
                disabled: busy,
                onClick: () => void run(async () => {
                  await disableArchiveBackup();
                  setBackupName(void 0);
                  return "已关闭自动备份。";
                }, "无法关闭自动备份。"),
                children: "关闭自动备份"
              }
            )
          ] }),
          message && /* @__PURE__ */ createVNode2("div", { role: "status", children: message })
        ] });
      }, "ArchiveHistoryControls");
      AuthorRegisterControls = /* @__PURE__ */ __name(() => {
        const [authors, setAuthors] = useState([]);
        const [query, setQuery] = useState("");
        const [markdown2, setMarkdown] = useState({});
        const [busy, setBusy] = useState(false);
        const [message, setMessage] = useState("");
        useEffect(() => {
          let request2 = 0;
          const load = /* @__PURE__ */ __name(() => {
            const current2 = ++request2;
            void Promise.all([archiveHistory.registeredAuthors(), authorMarkdownStatus()]).then(
              ([records, status]) => {
                if (current2 !== request2) return;
                setAuthors(records);
                setMarkdown(status);
              },
              () => {
                if (current2 === request2) setMessage("无法读取作者登记。");
              }
            );
          }, "load");
          const off = watchAuthorRegister(load);
          load();
          return () => {
            ++request2;
            off();
          };
        }, []);
        const filtered = useMemo(() => {
          const term = query.trim().toLowerCase();
          const latest = /* @__PURE__ */ __name((author) => author.history[author.history.length - 1].observedAt, "latest");
          return authors.filter(
            (author) => !term || authorHome(author.secUid).toLowerCase().includes(term) || author.history.some((entry) => [entry.nickname, entry.douyinId].some((value) => value?.toLowerCase().includes(term)))
          ).sort((a, b) => latest(b) - latest(a));
        }, [authors, query]);
        const run = /* @__PURE__ */ __name(async (action, success) => {
          setBusy(true);
          try {
            await action();
            setMessage(success);
          } catch (error) {
            setMessage(error instanceof Error && error.name === "AbortError" ? "已取消。" : error instanceof Error ? error.message : "操作失败。");
          } finally {
            setBusy(false);
          }
        }, "run");
        return /* @__PURE__ */ createVNode2("section", { style: { marginBottom: theme.spacing.lg }, children: [
          /* @__PURE__ */ createVNode2("div", { className: c.flexBetween, children: [
            /* @__PURE__ */ createVNode2("strong", { children: [
              "下载过的作者（",
              authors.length,
              "）"
            ] }),
            /* @__PURE__ */ createVNode2("div", { children: [
              /* @__PURE__ */ createVNode2("button", { className: c.btn, disabled: busy, onClick: () => void run(async () => {
                const content = authorMarkdown(await archiveHistory.registeredAuthors());
                await new Downloader().download_blob(new Blob([content], { type: "text/markdown;charset=utf-8" }), "抖音已下载作者.md");
              }, "已发起 Markdown 下载。"), children: "导出 Markdown" }),
              canSyncAuthorMarkdown() && /* @__PURE__ */ createVNode2("button", { className: c.btn, disabled: busy, onClick: () => void run(chooseAuthorMarkdown, "已同步到所选 Markdown 文件。"), children: markdown2.name ? "重选或授权 Markdown" : "选择自动同步的 Markdown" }),
              markdown2.name && /* @__PURE__ */ createVNode2("button", { className: c.btn, disabled: busy, onClick: () => void run(disableAuthorMarkdown, "已关闭 Markdown 同步。"), children: "关闭同步" })
            ] })
          ] }),
          /* @__PURE__ */ createVNode2("p", { className: c.hintText, children: [
            "作者登记随上方 JSON 一起备份。",
            markdown2.name ? `正在同步到 ${markdown2.name}` : "可另存一份 Markdown。",
            " "
          ] }),
          /* @__PURE__ */ createVNode2("input", { className: c.input, type: "search", "aria-label": "搜索下载过的作者", placeholder: "搜索现用或曾用昵称、抖音号、主页链接", value: query, onInput: (event) => setQuery(event.currentTarget.value) }),
          (markdown2.error || message) && /* @__PURE__ */ createVNode2("p", { role: "status", children: markdown2.error || message }),
          filtered.length ? /* @__PURE__ */ createVNode2("table", { className: c.table, children: [
            /* @__PURE__ */ createVNode2("thead", { children: /* @__PURE__ */ createVNode2("tr", { children: [
              /* @__PURE__ */ createVNode2("th", { className: c.th, children: "昵称与历史" }),
              /* @__PURE__ */ createVNode2("th", { className: c.th, children: "抖音号" }),
              /* @__PURE__ */ createVNode2("th", { className: c.th, children: "主页" }),
              /* @__PURE__ */ createVNode2("th", { className: c.th, children: "登记时间" })
            ] }) }),
            /* @__PURE__ */ createVNode2("tbody", { children: filtered.map((author) => {
              const current2 = author.history[author.history.length - 1];
              return /* @__PURE__ */ createVNode2("tr", { children: [
                /* @__PURE__ */ createVNode2("td", { className: c.td, children: [
                  current2.nickname || "—",
                  author.history.length > 1 && /* @__PURE__ */ createVNode2("details", { open: Boolean(query.trim()) || void 0, children: [
                    /* @__PURE__ */ createVNode2("summary", { children: [
                      "曾用资料（",
                      author.history.length - 1,
                      "）"
                    ] }),
                    /* @__PURE__ */ createVNode2("ul", { children: author.history.slice(0, -1).reverse().map((entry, index) => /* @__PURE__ */ createVNode2("li", { children: [
                      "过时 · ",
                      entry.nickname || "—",
                      " · ",
                      entry.douyinId || "—",
                      " · ",
                      new Date(entry.observedAt).toLocaleString()
                    ] }, index)) })
                  ] })
                ] }),
                /* @__PURE__ */ createVNode2("td", { className: c.td, children: current2.douyinId || "—" }),
                /* @__PURE__ */ createVNode2("td", { className: c.td, children: /* @__PURE__ */ createVNode2("a", { href: authorHome(author.secUid), target: "_blank", rel: "noopener noreferrer", children: "主页" }) }),
                /* @__PURE__ */ createVNode2("td", { className: c.td, children: new Date(current2.observedAt).toLocaleString() })
              ] }, author.secUid);
            }) })
          ] }) : /* @__PURE__ */ createVNode2("p", { className: c.hintText, children: query.trim() ? "没有匹配的作者。" : "暂无已登记的作者。" })
        ] });
      }, "AuthorRegisterControls");
      HistoryTab = /* @__PURE__ */ __name(() => {
        const [hist, setHist] = useState([]);
        useEffect(() => {
          setHist(DownloadHistory.get());
        }, []);
        const clearHist = /* @__PURE__ */ __name(() => {
          if (!confirm("确认清空近期下载记录？")) return;
          DownloadHistory.clear();
          setHist([]);
        }, "clearHist");
        return /* @__PURE__ */ createVNode2("div", { children: [
          /* @__PURE__ */ createVNode2(ArchiveHistoryControls, {}),
          /* @__PURE__ */ createVNode2(AuthorRegisterControls, {}),
          /* @__PURE__ */ createVNode2("div", { className: c.flexBetween, style: { marginBottom: theme.spacing.md }, children: [
            /* @__PURE__ */ createVNode2("span", { style: { fontWeight: "bold", fontSize: theme.fontSize.sm }, children: "近期下载记录（最多50条）" }),
            hist.length > 0 && /* @__PURE__ */ createVNode2("button", { className: c.btnDanger, onClick: clearHist, children: "清空" })
          ] }),
          hist.length === 0 ? /* @__PURE__ */ createVNode2("div", { style: { textAlign: "center", padding: theme.spacing.xl, color: theme.colors.textDim }, children: "暂无下载记录" }) : /* @__PURE__ */ createVNode2("table", { className: c.table, children: [
            /* @__PURE__ */ createVNode2("thead", { children: /* @__PURE__ */ createVNode2("tr", { children: [
              /* @__PURE__ */ createVNode2("th", { className: c.th, children: "描述" }),
              /* @__PURE__ */ createVNode2("th", { className: c.th, children: "分享链接" }),
              /* @__PURE__ */ createVNode2("th", { className: c.th, children: "下载时间" })
            ] }) }),
            /* @__PURE__ */ createVNode2("tbody", { children: hist.map((h, i) => /* @__PURE__ */ createVNode2("tr", { children: [
              /* @__PURE__ */ createVNode2("td", { className: c.td, children: h.desc || "(无描述)" }),
              /* @__PURE__ */ createVNode2("td", { className: c.td, children: h.shareUrl ? /* @__PURE__ */ createVNode2("a", { href: h.shareUrl, target: "_blank", rel: "noopener noreferrer", style: { color: theme.colors.primary }, children: "链接" }) : "-" }),
              /* @__PURE__ */ createVNode2("td", { className: c.td, children: h.downloadTime ? new Date(h.downloadTime).toLocaleString() : "-" })
            ] }, i)) })
          ] })
        ] });
      }, "HistoryTab");
      tabs2 = [
        { id: "settings", title: "基本设置", Comp: SettingsTab },
        { id: "downloader", title: "下载器配置", Comp: DownloaderConfigTab },
        { id: "archive", title: "本地保存目录", Comp: ArchiveDestinationTab },
        { id: "history", title: "下载历史", Comp: HistoryTab }
      ];
      ConfigModalApp = /* @__PURE__ */ __name(({ config, modal }) => {
        const [tab, setTab] = useState("settings");
        const [cfg, setCfg] = useState(() => config.clone_features());
        const [original, setOriginal] = useState(() => config.clone_features());
        const originalRef = useMemo(() => JSON.stringify(original), [original]);
        const dirty = useMemo(() => JSON.stringify(cfg) !== originalRef, [cfg, originalRef]);
        const dirtyRef = useRef(false);
        dirtyRef.current = dirty;
        useEffect(() => {
          const refresh = /* @__PURE__ */ __name(() => {
            const latest = config.clone_features();
            if (dirtyRef.current) return;
            setCfg(latest);
            setOriginal(latest);
          }, "refresh");
          return config.events.on("config_change", refresh);
        }, [config]);
        useEffect(() => {
          if (modal) {
            modal.onBeforeClose = dirty ? () => confirm("有未保存的修改，确定放弃？") : void 0;
          }
        }, [dirty, modal]);
        const onSave = /* @__PURE__ */ __name(() => {
          const changedPaths = Config.diff_paths(original, cfg);
          const latest = config.clone_features();
          if (changedPaths.length === 0) {
            setOriginal(latest);
            setCfg(latest);
            alert("配置已保存");
            return;
          }
          const conflictingPaths = changedPaths.filter((path) => Config.diff_paths(original, latest).includes(path));
          if (conflictingPaths.length > 0 && !confirm(`其他标签页已修改：${conflictingPaths.join("、")}。保存会覆盖这些字段，确定继续？`)) return;
          config.features = Config.apply_paths(latest, cfg, changedPaths);
          config.save();
          const saved = config.clone_features();
          setOriginal(saved);
          setCfg(saved);
          alert("配置已保存");
        }, "onSave");
        const onEdit = /* @__PURE__ */ __name(() => setCfg({ ...cfg }), "onEdit");
        const onCancel = /* @__PURE__ */ __name(() => {
          const latest = config.clone_features();
          setCfg(latest);
          setOriginal(latest);
        }, "onCancel");
        const onResetDefaults = /* @__PURE__ */ __name(() => {
          if (!confirm("确定重置为默认配置？此操作会覆盖当前所有配置，包括下载器、图片、文件命名等。")) return;
          setCfg(Config.default_features());
        }, "onResetDefaults");
        const t = tabs2.find((t2) => t2.id === tab);
        const props2 = /* @__PURE__ */ __name((id) => {
          if (id === "settings") return { cfg, onChange: onEdit, onResetDefaults };
          if (id === "downloader") return { cfg, onChange: onEdit };
          return {};
        }, "props");
        const Comp = t.Comp;
        return /* @__PURE__ */ createVNode2("div", { className: c.container, children: [
          /* @__PURE__ */ createVNode2("div", { className: c.header, children: [
            /* @__PURE__ */ createVNode2("nav", { className: c.nav, children: tabs2.map((t2) => /* @__PURE__ */ createVNode2("button", { onClick: () => setTab(t2.id), className: navCls(tab === t2.id), children: t2.title }, t2.id)) }),
            dirty && /* @__PURE__ */ createVNode2("div", { className: c.actions, children: [
              /* @__PURE__ */ createVNode2("button", { className: c.btnDanger, onClick: onCancel, children: "取消" }),
              /* @__PURE__ */ createVNode2("button", { className: c.btnSaveDirty, onClick: onSave, children: "保存" })
            ] })
          ] }),
          /* @__PURE__ */ createVNode2("div", { className: c.content, children: /* @__PURE__ */ createVNode2(Comp, { ...props2(tab) }) })
        ] });
      }, "ConfigModalApp");
    }
  });

  // src/handlers/MediaHandler.tsx
  var escapeRegExp2, _MediaHandler, MediaHandler;
  var init_MediaHandler = __esm({
    "src/handlers/MediaHandler.tsx"() {
      "use strict";
      init_Article();
      init_ArticleDownload();
      init_src();
      init_Config();
      init_DownloadHistory();
      init_BatchArchive();
      init_AuthorRegister();
      init_ArchiveBackup();
      init_ArchiveHistory();
      init_ArchivePathTemplate();
      init_Modal();
      init_dom();
      init_format();
      init_WorkMetadata();
      init_string();
      init_getBestCoverUrl();
      init_PlayerAdapter();
      init_src3();
      escapeRegExp2 = /* @__PURE__ */ __name((value) => {
        let result = "";
        for (const char of value) {
          if ("\\^$.*+?()[]{}|".includes(char)) result += "\\";
          result += char;
        }
        return result;
      }, "escapeRegExp");
      _MediaHandler = class _MediaHandler {
        constructor(downloader2) {
          this.player = null;
          this.current_media = null;
          this.dispose_player_events = null;
          this.downloading = false;
          this.downloader = downloader2;
          this.download_current_media = this._lock_download(this._download_current_media_logic.bind(this));
        }
        static toShortId(bigintStr) {
          try {
            return BigInt(bigintStr).toString(36);
          } catch {
            return bigintStr;
          }
        }
        /** 文件名
         *
         * [nickname] + [short_id] + [tags] + [desc]
         * max length: 64
         */
        _build_filename(media = this.current_media, filename_template = Config.global.features.filename_template || Config.defaults.filename_template, filename_max_length = Config.global.features.filename_max_length || 64, throw_err = false) {
          if (!media) {
            throw new Error("缺少 media");
          }
          const {
            authorInfo: { nickname },
            awemeId,
            desc,
            textExtra
          } = media;
          const short_id = _MediaHandler.toShortId(awemeId);
          const tag_list = textExtra?.map((x) => x.hashtagName).filter(Boolean) || [];
          const tags = tag_list.map((x) => "#" + x).join("_");
          let rawDesc = desc || "";
          tag_list.forEach((t) => {
            rawDesc = rawDesc.replace(new RegExp("#" + escapeRegExp2(t) + "\\s*", "g"), "");
          });
          rawDesc = rawDesc.trim().replace(/[#/?<>\\:*|":]/g, "_");
          const context = {
            nickname,
            short_id,
            tags,
            desc: rawDesc,
            aweme_id: awemeId,
            media,
            author_info: media.authorInfo,
            uid: media.authorUserId,
            music_name: media.music?.musicName || "",
            now_date: /* @__PURE__ */ new Date(),
            create_date: new Date(media.createTime * 1e3)
          };
          context.now_YYYYMMDD = formatDate(context.now_date, "YYYYMMDD");
          context.now_YYYYMMDD_HHmmss = formatDate(context.now_date, "YYYYMMDD_HHmmss");
          context.create_date_YYYYMMDD = formatDate(context.create_date, "YYYYMMDD");
          context.create_date_YYYYMMDD_HHmmss = formatDate(context.create_date, "YYYYMMDD_HHmmss");
          let baseName;
          try {
            baseName = runInContext(context, filename_template);
          } catch (error) {
            if (throw_err) throw error;
            console.error("[dy-dl] Error rendering filename template:", error);
            baseName = runInContext(context, Config.defaults.filename_template);
          }
          return normalizeBasename(Config.global.features.plain_names ? plainName(baseName) : baseName, { maxLength: filename_max_length });
        }
        _bind_player_events() {
          if (!this.player) return;
          this.dispose_player_events?.();
          const update = /* @__PURE__ */ __name(() => {
            const media = readPlayerMedia(this.player);
            if (media) this.current_media = media;
          }, "update");
          update();
          this.dispose_player_events = subscribePlayer(this.player, update);
        }
        /**
         * !!!
         * 此为核心逻辑
         * !!!
         *
         * NOTE: 有可能在某次抖音更新之后就不可用，依赖于 xg-video 对全局状态注入
         */
        async _start_detect_player_change() {
          while (true) {
            const cp = getDouyinPlayer();
            if (this.player !== cp) {
              this.player = cp;
              if (this.player) this._bind_player_events();
            }
            const media = readPlayerMedia(cp);
            if (media) this.current_media = media;
            await new Promise((r) => setTimeout(r, 1e3));
          }
        }
        _flag_start_download() {
          this.downloading = true;
          return () => {
            this.downloading = false;
          };
        }
        _lock_download(fn) {
          return async (...args) => {
            if (this.downloading) {
              alert("[dy-dl]正在下载中...请稍等或刷新页面");
              return;
            }
            const release = this._flag_start_download();
            try {
              await fn(...args);
            } finally {
              await new Promise((r) => setTimeout(r, 300));
              release();
            }
          };
        }
        /**
         * 从 video 对象上取得所有 url，支持分辨率策略 + 编码偏好
         * 先按 codec 筛选，再按分辨率模式筛选
         */
        _get_video_urls(video_obj) {
          if (!video_obj) return [];
          const mode = Config.global.features.download_video_mode || "default";
          const codecPref = Config.global.features.video_download_codecs || "default";
          const isH265 = /* @__PURE__ */ __name((br) => br.isH265 === 1 || (br.gearName || "").toLowerCase().includes("h265") || (br.format || "").toLowerCase().includes("h265"), "isH265");
          const extractUrls = /* @__PURE__ */ __name((br) => {
            const urls2 = [];
            if (br.playApi) urls2.push(br.playApi);
            if (Array.isArray(br.playAddr)) urls2.push(...br.playAddr.map((a) => a.src));
            return urls2.filter(Boolean);
          }, "extractUrls");
          if (!video_obj.bitRateList || video_obj.bitRateList.length === 0) return this._get_video_urls_default(video_obj);
          const bitRateList = video_obj.bitRateList.filter((x) => x.format !== "dash");
          let candidates = [...bitRateList];
          if (codecPref !== "default") {
            const isPrefer = codecPref.endsWith("_prefer");
            const wantH265 = codecPref.includes("h265");
            const matched = candidates.filter((br) => isH265(br) === wantH265);
            if (matched.length > 0) candidates = matched;
            else if (!isPrefer) return this._get_video_urls_default(video_obj);
          }
          if (mode !== "default" && candidates.length > 1) {
            const vsizeof = /* @__PURE__ */ __name((a) => (a?.width || 0) * (a?.height || 0), "vsizeof");
            const fsizeof = /* @__PURE__ */ __name((a) => a.dataSize || 0, "fsizeof");
            if (mode === "max") candidates.sort((a, b) => vsizeof(b) - vsizeof(a));
            else if (mode === "min") candidates.sort((a, b) => vsizeof(a) - vsizeof(b));
            else if (mode === "max_file") candidates.sort((a, b) => fsizeof(b) - fsizeof(a));
            else if (mode === "min_file") candidates.sort((a, b) => fsizeof(a) - fsizeof(b));
            if (["1080P", "720P", "540P", "360P", "2K", "4K"].includes(mode)) {
              const kwMap = { "1080P": ["1080"], "720P": ["720"], "540P": ["540"], "360P": ["360"], "2K": ["2k", "2048"], "4K": ["4K", "4096"] };
              const kws = kwMap[mode] || [];
              const matched = candidates.filter((br) => kws.some((kw) => (br.gearName || "").toLowerCase().includes(kw.toLowerCase())));
              if (matched.length > 0) candidates = matched;
            }
          }
          const allUrls = [];
          candidates.forEach((br) => allUrls.push(...extractUrls(br)));
          if (codecPref === "default" || codecPref.includes("h264")) {
            if (video_obj.playApi) allUrls.push(video_obj.playApi);
          }
          if (codecPref === "default" || codecPref.includes("h265")) {
            if (video_obj.playApiH265) allUrls.push(video_obj.playApiH265);
          }
          const result = Array.from(new Set(allUrls.filter(Boolean)));
          if (result.length === 0) return this._get_video_urls_default(video_obj);
          return result;
        }
        /** 默认的 URL 提取逻辑 */
        _get_video_urls_default(video_obj) {
          const sources = [];
          if (video_obj.playApi) sources.push(video_obj.playApi);
          if (Array.isArray(video_obj.playAddr)) sources.push(...video_obj.playAddr.map((x) => x.src));
          if (video_obj.bitRateList)
            video_obj.bitRateList.filter((x) => x.format !== "dash").forEach((x) => {
              if (x.playApi) sources.push(x.playApi);
            });
          if (video_obj.playApiH265) sources.push(video_obj.playApiH265);
          return Array.from(new Set(sources.filter(Boolean)));
        }
        /**
         * 抖音作品有两种形式：
         * 1. 单图、单视频
         * 2. 图集
         *
         * 如果是图集形式，必须从 images 这个数组里面取字段，其他字段都有可能是 fallback 值
         */
        async _download_part(media, kind, index, urls2, filename, options3) {
          const { archive, lookup, alertOnFail } = options3;
          const workId = media.awemeId;
          if (archive && !validWorkId(workId)) return { ok: false, error_msg: "无法取得稳定作品 ID，未写入本地目录" };
          const part = { workId, kind, index };
          if ((archive || lookup) && validWorkId(workId)) {
            try {
              if (await (archive ? archive.hasFile(part) : lookup?.hasFile(part))) return { ok: true, error_msg: "", reused: true };
            } catch (error) {
              return { ok: false, error_msg: archiveWriteError(error) };
            }
          }
          if (!urls2.length) {
            const label = kind === "cover" ? "封面" : kind === "video" ? "视频" : "图片";
            return { ok: false, error_msg: `未找到${label}地址` };
          }
          return this.downloader.download_file_with_error(urls2[0], filename, urls2, {
            silent: !alertOnFail,
            media,
            mediaType: kind === "video" ? "video" : "image",
            archiveSink: archive ? (blob, savedName) => archive.save(part, blob, savedName) : void 0
          });
        }
        async saveWorkMetadata(media, archive, alertOnFail) {
          if (!Config.global.features.save_work_metadata) return;
          try {
            const snapshot = workMetadata(media);
            if (archive) await archive.saveMetadata(snapshot);
            else await this.downloader.download_blob(snapshot.blob, snapshot.filename);
          } catch (error) {
            const message = "作品元数据保存失败。" + (validWorkId(media.awemeId) ? archiveWriteError(error) : "缺少作品 ID。");
            if (alertOnFail) alert(message);
            return { ok: false, reason: "metadata_failed", message };
          }
        }
        async _download_media_logic(media, options3 = {}) {
          const { toastTarget = null, toast = null, toastPrefix = "", alertOnFail = true, addHistory = true, archive, lookup, contentSelection = "all" } = options3;
          if (!media) {
            if (alertOnFail) alert("[dy-dl]无当前媒体信息");
            return { ok: false, reason: "missing_media", message: "无当前媒体信息" };
          }
          if (isArticle(media)) {
            if (contentSelection !== "all" && contentSelection !== "article") return { ok: false, reason: "no_matching_content", message: "没有符合所选类型的内容。" };
            const notice = toast || createToast(toastTarget, 5e3);
            try {
              const result = await downloadArticle(media.awemeId, this.downloader, {
                media,
                archive,
                prefix: options3.filenamePrefix,
                bundle: options3.articleBundle,
                progress: /* @__PURE__ */ __name((message) => notice.update(message), "progress")
              });
              notice.update((archive ? "已保存文章" : options3.articleBundle ? "已加入压缩包" : "已交给浏览器保存 ZIP") + " · " + result.count + " 张配图");
              return { ok: true };
            } catch (e) {
              const message = e instanceof Error ? e.message : "文章保存失败。";
              notice.update(message);
              return { ok: false, reason: "article_failed", message };
            }
          }
          const { video, images } = media;
          const filename_base = (options3.filenamePrefix || "") + this._build_filename(media);
          const isAlbum = Array.isArray(images) && images.length > 0;
          const parts = contentParts(media);
          const requested = parts.filter(({ kind }) => contentSelection === "all" || contentSelection === "album" && isAlbum || kind === contentSelection);
          const total = requested.length;
          if (!total) return { ok: false, reason: "no_matching_content", message: "没有符合所选类型的内容。" };
          const entireWork = total === parts.length;
          const scopedToast = toast || createToast(toastTarget, 5e3);
          const toastUpdate = /* @__PURE__ */ __name((msg, dur = 5e3) => {
            const p = toastPrefix ? toastPrefix + " " + msg : msg;
            scopedToast.update(p, dur);
          }, "toastUpdate");
          if (isAlbum) {
            let downloadedCount = 0;
            let savedCount = 0;
            let verifiedLocal = false;
            let lastError = "";
            for (const [position, { kind, index }] of requested.entries()) {
              toastUpdate("下载图集 (" + (position + 1) + "/" + total + ")");
              const item = images[index - 1] ?? {};
              const suffix = "_" + index;
              const fn = normalizeBasename(filename_base, { maxLength: 248 - suffix.length }) + suffix;
              const imageUrls = item.urlList?.filter(Boolean);
              const urls2 = kind === "video" ? this._get_video_urls(item.video) : imageUrls?.length ? imageUrls : item.downloadUrlList?.filter(Boolean) || [];
              const dl2 = await this._download_part(media, kind, index, urls2, fn, { archive, lookup, alertOnFail });
              if (dl2.ok) {
                downloadedCount++;
                if (!dl2.reused) savedCount++;
                verifiedLocal || (verifiedLocal = Boolean(archive || dl2.reused));
              } else {
                lastError || (lastError = dl2.error_msg);
              }
            }
            if (savedCount && addHistory) DownloadHistory.add(media);
            if (verifiedLocal) await registerDownloadedAuthor(media);
            if (downloadedCount < total) {
              const message = `图集已确认 ${downloadedCount}/${total} 项。${lastError || "请重试补漏。"}`;
              toastUpdate(message);
              if (alertOnFail && downloadedCount === 0) alert("[dy-dl]图集下载失败");
              return { ok: false, reason: "download_failed", message };
            }
            const metadataError = await this.saveWorkMetadata(media, archive, alertOnFail);
            if (metadataError) return metadataError;
            if (!archive && entireWork && savedCount === total) await archiveHistory.recordBrowserDownload(media.awemeId, "content", parts.map(partKey).join(","));
            toastUpdate(!entireWork ? `已处理所选类型的 ${total} 项` : savedCount === 0 ? "已核验整个图集" : downloadedCount > savedCount ? `已跳过 ${downloadedCount - savedCount} 项，补齐 ${savedCount} 项` : "图集下载完成");
            return { ok: true };
          }
          toastUpdate("正在下载...");
          const dl = await this._download_part(media, "video", 1, this._get_video_urls(video), filename_base, { archive, lookup, alertOnFail });
          if (dl.ok) {
            if (archive || dl.reused) await registerDownloadedAuthor(media);
            const metadataError = await this.saveWorkMetadata(media, archive, alertOnFail);
            if (metadataError) return metadataError;
            if (!archive && !dl.reused) await archiveHistory.recordBrowserDownload(media.awemeId, "content", parts.map(partKey).join(","));
            if (!dl.reused && addHistory) DownloadHistory.add(media);
            toastUpdate(dl.reused ? "已核验本地文件" : "下载完成");
            return { ok: true };
          }
          if (alertOnFail) alert("[dy-dl]无法下载当前媒体");
          return { ok: false, reason: "no_valid_media", message: dl.error_msg || "无法下载当前媒体" };
        }
        async _download_cover_logic(media, options3 = {}) {
          const { alertOnFail = true, archive, lookup } = options3;
          if (!media) {
            if (alertOnFail) alert("[dy-dl]无当前媒体信息");
            return { ok: false, reason: "missing_media", message: "无当前媒体信息" };
          }
          const coverUrl = getBestCoverUrl(media);
          const dl = await this._download_part(media, "cover", 1, coverUrl ? [coverUrl] : [], "thumb_" + this._build_filename(media), { archive, lookup, alertOnFail });
          if (!dl.ok) return { ok: false, reason: coverUrl ? "cover_download_failed" : "no_cover", message: dl.error_msg || "封面下载失败" };
          if (archive || dl.reused) await registerDownloadedAuthor(media);
          const metadataError = await this.saveWorkMetadata(media, archive, alertOnFail);
          if (metadataError) return metadataError;
          if (!archive && !dl.reused) await archiveHistory.recordBrowserDownload(media.awemeId, "cover");
          return { ok: true };
        }
        async _download_current_media_logic(article) {
          const id = articleId(location.href);
          if (article && id !== article.media.awemeId) return;
          const media = article?.media ?? (id ? { awemeId: id, articleInfo: { articleId: id } } : this.current_media);
          const toastTarget = article?.target ?? document.querySelector(id ? ".dy-dl-article-btn" : ".dy-dl-video-btn");
          if (!media) return this._download_media_logic(media, { toastTarget });
          const destination = await batchDestination.batch(false).catch((error) => {
            if (error instanceof ArchiveSettingsUnavailable) {
              return confirm(error.message + "是否仅对本次使用原下载方式？") ? void 0 : false;
            }
            alert(error instanceof Error ? error.message : archiveWriteError(error));
            return false;
          });
          if (destination === false) return;
          if (!destination) {
            try {
              const lookup = await batchDestination.ordinaryLookup();
              return await this._download_media_logic(media, { toastTarget, lookup });
            } catch (error) {
              alert(archiveWriteError(error));
              return;
            }
          }
          let archive;
          try {
            archive = isArticle(media) ? destination : await destination.forMedia(media);
          } catch (error) {
            alert(error instanceof ArchivePathError ? error.message : "无法打开或建立保存子目录。" + archiveWriteError(error));
            return;
          }
          const toast = createToast(toastTarget, 5e3);
          const result = await this._download_media_logic(media, { toast, archive, alertOnFail: false });
          const backupMessage = await backupArchiveAfterBatch();
          if (result.ok) {
            if (backupMessage) toast.update("已核验本地文件。" + backupMessage);
          } else {
            toast.update(result.message || "本地保存失败");
            alert([result.message || "本地保存失败", backupMessage].filter(Boolean).join("\n"));
          }
          return result;
        }
        // 下载封面
        async download_thumb() {
          if (!this.current_media) {
            alert("[dy-dl] 无当前媒体信息");
            return;
          }
          const bestThumb = getBestCoverUrl(this.current_media);
          if (!bestThumb) {
            alert("[dy-dl] 未找到任何可用的封面图");
            return;
          }
          const media = this.current_media;
          const saved = await this.downloader.download_file(bestThumb, "thumb_" + this._build_filename(media), [], { media, mediaType: "image" });
          if (saved && !await this.saveWorkMetadata(media, void 0, true)) await archiveHistory.recordBrowserDownload(media.awemeId, "cover");
        }
        // 显示媒体详情
        async show_media_details() {
          if (!this.current_media) {
            alert("[dy-dl]无当前媒体信息");
            return;
          }
          const modal = new Modal((_root, overlay) => {
            overlay.style.zIndex = "999999";
            if (document.fullscreenElement) document.fullscreenElement.appendChild(overlay);
          });
          modal.root.style.cssText = "width:800px;max-width:90vw;background:transparent;box-shadow:none;border-radius:8px;overflow:hidden";
          const filenameBase = this._build_filename(this.current_media);
          try {
            const { MediaDetailModalApp: MediaDetailModalApp2 } = await Promise.resolve().then(() => (init_MediaDetailModal(), MediaDetailModal_exports));
            render(/* @__PURE__ */ createVNode2(MediaDetailModalApp2, { media: this.current_media, filenameBase }), modal.root);
          } catch (e) {
            console.error("[dy-dl] 媒体详情组件加载失败", e);
            modal.root.textContent = "组件加载失败，请刷新重试";
          }
        }
        async open_config_modal() {
          const modal = new Modal((_root, overlay) => {
            overlay.style.zIndex = "999999";
            if (document.fullscreenElement) document.fullscreenElement.appendChild(overlay);
          });
          modal.root.style.cssText = "width:650px;max-width:90vw;background:transparent;box-shadow:none;border-radius:8px;overflow:hidden";
          try {
            const { ConfigModalApp: ConfigModalApp2 } = await Promise.resolve().then(() => (init_ConfigModal(), ConfigModal_exports));
            render(/* @__PURE__ */ createVNode2(ConfigModalApp2, { config: Config.global, modal }), modal.root);
          } catch (e) {
            console.error("[dy-dl] 配置组件加载失败", e);
            modal.root.textContent = "组件加载失败";
          }
        }
        init() {
          this._start_detect_player_change();
        }
      };
      __name(_MediaHandler, "MediaHandler");
      MediaHandler = _MediaHandler;
    }
  });

  // src/handlers/VideoHandler.ts
  var _VideoHandler, VideoHandler;
  var init_VideoHandler = __esm({
    "src/handlers/VideoHandler.ts"() {
      "use strict";
      init_string();
      init_PlayerAdapter();
      _VideoHandler = class _VideoHandler {
        constructor() {
          this._frameBlob = null;
        }
        /** 获取当前可见的视频元素 */
        getVideoElement() {
          return readPlayerVideoElement(getDouyinPlayer());
        }
        /** 截取当前视频帧，返回 Blob 和 DataURL */
        getCurrentFrame() {
          const video = this.getVideoElement();
          if (!video) return null;
          const canvas = document.createElement("canvas");
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(video, 0, 0);
          const url = canvas.toDataURL("image/png");
          canvas.toBlob((blob) => {
            if (blob) this._frameBlob = blob;
          });
          return { blob: this._frameBlob, url };
        }
        /** 复制当前视频帧到剪贴板 */
        async copy_current_frame() {
          const video = this.getVideoElement();
          if (!video) {
            alert("未找到视频元素");
            return;
          }
          try {
            const canvas = document.createElement("canvas");
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const ctx = canvas.getContext("2d");
            ctx.drawImage(video, 0, 0);
            const blob = await new Promise((r) => canvas.toBlob((b) => r(b), "image/png"));
            await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
          } catch (e) {
            const canvas = document.createElement("canvas");
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const ctx = canvas.getContext("2d");
            ctx.drawImage(video, 0, 0);
            const url = canvas.toDataURL("image/png");
            const img = new Image();
            img.src = url;
            document.body.appendChild(img);
            Object.assign(img.style, { position: "fixed", top: "50%", left: "50%", transform: "translate(-50%,-50%)", zIndex: 999999, maxWidth: "90vw", maxHeight: "90vh" });
            img.onclick = () => img.remove();
            console.error("复制帧失败(已显示图像):", e);
          }
        }
        /** 下载当前视频帧 */
        async download_current_frame() {
          const video = this.getVideoElement();
          if (!video) {
            alert("未找到视频元素");
            return;
          }
          const canvas = document.createElement("canvas");
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(video, 0, 0);
          const blob = await new Promise((r) => canvas.toBlob((b) => r(b), "image/png"));
          const link = document.createElement("a");
          link.download = normalizeFilename("frame_" + Date.now() + ".png");
          link.href = URL.createObjectURL(blob);
          link.click();
          URL.revokeObjectURL(link.href);
        }
      };
      __name(_VideoHandler, "VideoHandler");
      VideoHandler = _VideoHandler;
    }
  });

  // src/handlers/DanmakuHandler.ts
  var _DanmakuHandler, DanmakuHandler;
  var init_DanmakuHandler = __esm({
    "src/handlers/DanmakuHandler.ts"() {
      "use strict";
      init_PlayerAdapter();
      _DanmakuHandler = class _DanmakuHandler {
        /** 获取弹幕列表 */
        getDanmakuList(player) {
          return player?.danmaku?.main?.data || [];
        }
        /** 获取视频宽高 */
        getMediaSize(player) {
          const legacy = { width: player?.sizeInfo?.width, height: player?.sizeInfo?.height };
          if (legacy.width && legacy.height) return { width: legacy.width, height: legacy.height };
          const size = readPlayerVideoSize(player);
          if (size) return size;
          return { width: 1920, height: 1080 };
        }
        /** 毫秒转 ASS 时间格式 */
        msToAssTime(ms) {
          const totalSec = ms / 1e3;
          const h = Math.floor(totalSec / 3600);
          const m = Math.floor(totalSec % 3600 / 60);
          const s3 = totalSec % 60;
          return `${h}:${String(m).padStart(2, "0")}:${s3.toFixed(2).padStart(5, "0")}`.replace(/^0:/, "");
        }
        /** 十六进制颜色转 ASS 颜色格式 */
        hexToAssColor(hex) {
          if (!hex || hex === "transparent") return "&H00FFFFFF";
          const c2 = hex.replace("#", "");
          if (c2.length === 6) return "&H00" + c2.slice(4, 6) + c2.slice(2, 4) + c2.slice(0, 2);
          return "&H00FFFFFF";
        }
        /**
         * 将弹幕数据转换为 ASS 文件内容
         */
        convertDanmakuToAss(list, options3 = {}) {
          const { title = "", playResX = 1920, playResY = 1080 } = options3;
          const header = `[Script Info]
ScriptType: v4.00+
PlayResX: ${playResX}
PlayResY: ${playResY}
Title: ${title}
Collisions: Normal

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Arial,20,&H00FFFFFF,&H000000FF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,2,0,2,10,10,10,0

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text`;
          const events = list.map((d) => {
            const time = d.time ?? 0;
            const content = d.content ?? "";
            const start = this.msToAssTime(time);
            const end = this.msToAssTime(time + 3e3);
            return `Dialogue: 0,${start},${end},Default,,0,0,0,,${content}`;
          }).join("\n");
          return header + "\n" + events;
        }
        /**
         * 获取弹幕 ASS 文件内容
         */
        getDanmakuAssFileContent(player) {
          const list = this.getDanmakuList(player);
          if (!list || list.length === 0) {
            alert(isNewPlayer(player) ? "[dy-dl]新版播放器弹幕功能正在适配中" : "当前视频弹幕为空，或者未加载完成");
            return;
          }
          const size = this.getMediaSize(player);
          return this.convertDanmakuToAss(list, {
            title: "download from https://github.com/Zhy54/douyin-local-archive",
            playResX: size.width,
            playResY: size.height
          });
        }
      };
      __name(_DanmakuHandler, "DanmakuHandler");
      DanmakuHandler = _DanmakuHandler;
    }
  });

  // src/ui/BatchDestinationControls.tsx
  function BatchDestinationControls({ manager }) {
    const [config, setConfig] = useState();
    const [readError, setReadError] = useState(false);
    const [, refresh] = useState(0);
    const destination = manager.destination;
    useEffect(() => {
      let revision = 0;
      const load = /* @__PURE__ */ __name(() => {
        const current2 = ++revision;
        void destination.read().then(
          (saved) => {
            if (current2 === revision) {
              setConfig(saved);
              setReadError(false);
            }
          },
          () => {
            if (current2 === revision) setReadError(true);
          }
        );
      }, "load");
      load();
      const update = /* @__PURE__ */ __name(() => refresh((count) => count + 1), "update");
      const offDestination = destination.on("changed", load);
      const offState = manager.on("stateChanged", update);
      const offConfig = Config.global.events.on("config_change", update);
      return () => {
        ++revision;
        offDestination();
        offState();
        offConfig();
      };
    }, [destination, manager]);
    const downloader2 = Config.global.features.using_downloader;
    const fallback = downloader2 === "browser" ? "浏览器下载设置" : `${downloader2.toUpperCase()} 下载器设置`;
    const path = config?.enabled ? [config.root?.label || "根目录未授权", config.template].filter(Boolean).join(" / ") : fallback;
    return /* @__PURE__ */ createVNode2("div", { className: wrap, children: [
      /* @__PURE__ */ createVNode2("div", { "aria-live": "polite", children: [
        "新下载保存到 ",
        /* @__PURE__ */ createVNode2("strong", { children: readError ? "无法读取保存设置" : config ? path : "正在读取…" })
      ] }),
      destination.message && /* @__PURE__ */ createVNode2("span", { role: "status", children: destination.message }),
      config?.enabled && /* @__PURE__ */ createVNode2("label", { children: [
        /* @__PURE__ */ createVNode2(
          "input",
          {
            type: "checkbox",
            checked: destination.forceNextBatch,
            disabled: manager.jobRunning,
            onChange: (event) => {
              destination.forceNextBatch = event.currentTarget.checked;
              manager.emit("stateChanged", manager);
            }
          }
        ),
        "本批重下并另存副本"
      ] })
    ] });
  }
  var css2, wrap;
  var init_BatchDestinationControls = __esm({
    "src/ui/BatchDestinationControls.tsx"() {
      "use strict";
      init_src2();
      init_Config();
      init_css_in_js();
      init_src3();
      css2 = createCSS();
      wrap = css2({ margin: "8px 0", display: "grid", gap: "6px", minWidth: 0, overflowWrap: "anywhere" });
      __name(BatchDestinationControls, "BatchDestinationControls");
    }
  });

  // src/ui/modals/ProfileJobModal.tsx
  var css3, s, clampConcurrency, formatModalFileSize, formatModalDuration, FAILURE_REASON_LABELS, LazyCover, ProfileJobModalApp;
  var init_ProfileJobModal = __esm({
    "src/ui/modals/ProfileJobModal.tsx"() {
      "use strict";
      init_Article();
      init_src2();
      init_css_in_js();
      init_theme();
      init_ArchiveHistory();
      init_MediaHandler();
      init_getBestCoverUrl();
      init_BatchDestinationControls();
      init_PublicationRange();
      init_src3();
      css3 = createCSS();
      s = {
        overlay: css3({
          position: "fixed",
          top: 0,
          left: 0,
          width: "100vw",
          height: "100vh",
          background: "rgba(0,0,0,0.5)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          zIndex: 999999
        }),
        modal: css3({
          display: "flex",
          flexDirection: "column",
          height: "min(95vh, max(520px, 75vh))",
          width: "960px",
          maxWidth: "95vw",
          overflow: "hidden",
          fontFamily: "sans-serif",
          background: theme.colors.bgOverlay,
          backdropFilter: theme.backdropBlur,
          borderRadius: theme.borderRadius.lg,
          color: theme.colors.textPrimary,
          boxShadow: "0 10px 30px rgba(0,0,0,0.22)"
        }),
        header: css3({
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: theme.spacing.lg,
          borderBottom: "1px solid " + theme.colors.borderLight
        }),
        title: css3({ margin: 0, fontSize: "16px", fontWeight: 600 }),
        closeBtn: css3({ background: "none", border: "none", color: theme.colors.textSecondary, fontSize: "20px", cursor: "pointer" }),
        statsBar: css3({
          display: "flex",
          gap: "24px",
          padding: "0 " + theme.spacing.xl + " " + theme.spacing.md,
          fontSize: "13px",
          color: theme.colors.textMuted,
          borderBottom: "1px solid " + theme.colors.borderLight
        }),
        filterBar: css3({
          display: "flex",
          alignItems: "center",
          gap: theme.spacing.md,
          padding: theme.spacing.md + " " + theme.spacing.xl,
          borderBottom: "1px solid " + theme.colors.borderLight,
          background: theme.colors.bgNav
        }),
        dateFilters: css3({
          display: "flex",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "8px 12px",
          padding: "0 16px 10px",
          colorScheme: "dark",
          fontSize: "12px"
        }),
        searchInput: css3({
          flex: 1,
          padding: "6px 14px",
          borderRadius: theme.borderRadius.full,
          border: "1px solid " + theme.colors.borderInput,
          background: "rgba(255,255,255,0.08)",
          color: theme.colors.textPrimary,
          fontSize: theme.fontSize.sm,
          outline: "none",
          "&:focus": { borderColor: theme.colors.primary }
        }),
        typeFilterSelect: css3({
          padding: "4px 10px",
          borderRadius: theme.borderRadius.full,
          border: "1px solid " + theme.colors.borderInput,
          background: "rgba(255,255,255,0.08)",
          color: theme.colors.textPrimary,
          fontSize: theme.fontSize.sm,
          outline: "none",
          cursor: "pointer",
          "& option": { background: "#2c2c2e", color: theme.colors.textPrimary }
        }),
        tableContainer: css3({
          flexGrow: 1,
          overflowY: "auto",
          padding: "0 " + theme.spacing.xl + " 20px",
          scrollbarWidth: "thin",
          scrollbarColor: "rgba(255,255,255,0.3) rgba(0,0,0,0.2)"
        }),
        table: css3({
          width: "100%",
          fontSize: "12px",
          borderCollapse: "collapse",
          color: theme.colors.textPrimary
        }),
        th: css3({
          position: "sticky",
          top: 0,
          background: "rgba(18,18,20,0.98)",
          backdropFilter: "blur(5px)",
          padding: "10px 8px",
          textAlign: "left",
          borderBottom: "1px solid " + theme.colors.borderMedium,
          fontWeight: 600,
          color: theme.colors.textSecondary,
          whiteSpace: "nowrap"
        }),
        thBtn: css3({
          background: "none",
          border: "none",
          padding: "0",
          color: "inherit",
          font: "inherit",
          cursor: "pointer",
          display: "inline-flex",
          alignItems: "center",
          gap: "4px",
          whiteSpace: "nowrap"
        }),
        thArrow: css3({ fontSize: "10px", opacity: 0.55 }),
        thArrowActive: css3({ color: theme.colors.primary, opacity: 1 }),
        td: css3({
          padding: "10px 8px",
          borderBottom: "1px solid " + theme.colors.borderLight,
          verticalAlign: "middle"
        }),
        checkbox: css3({
          width: "18px",
          height: "18px",
          cursor: "pointer",
          accentColor: theme.colors.primary
        }),
        cover: css3({
          width: "48px",
          height: "64px",
          objectFit: "cover",
          borderRadius: theme.borderRadius.sm,
          background: "rgba(255,255,255,0.05)",
          display: "block"
        }),
        coverHidden: css3({ opacity: 0, visibility: "hidden" }),
        desc: css3({
          maxWidth: "180px",
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis"
        }),
        idText: css3({
          fontSize: "11px",
          color: "rgba(255,255,255,0.5)",
          wordBreak: "break-all",
          lineHeight: 1.4
        }),
        typeBadge: css3({
          display: "inline-block",
          padding: "2px 8px",
          borderRadius: theme.borderRadius.full,
          fontSize: "11px",
          background: "rgba(255,255,255,0.1)",
          color: theme.colors.textPrimary
        }),
        statusBadge: css3({
          display: "inline-block",
          padding: "2px 8px",
          borderRadius: theme.borderRadius.full,
          fontSize: "11px"
        }),
        statusGroup: css3({
          display: "flex",
          gap: "4px",
          flexWrap: "wrap"
        }),
        statusDownloaded: css3({
          background: "rgba(46,125,50,0.25)",
          color: "#81c784",
          border: "1px solid rgba(46,125,50,0.5)"
        }),
        statusFailed: css3({
          background: "rgba(198,40,40,0.25)",
          color: "#ef9a9a",
          border: "1px solid rgba(198,40,40,0.5)"
        }),
        statusPending: css3({
          background: "rgba(254,44,85,0.15)",
          color: "#ff8a80",
          border: "1px solid rgba(254,44,85,0.4)"
        }),
        actionBar: css3({
          flexShrink: 0,
          "& button": { whiteSpace: "nowrap", flexShrink: 0 },
          display: "flex",
          gap: "10px",
          padding: theme.spacing.md + " " + theme.spacing.xl,
          borderTop: "1px solid " + theme.colors.borderLight,
          flexWrap: "wrap"
        }),
        btn: css3({
          padding: "7px 18px",
          borderRadius: theme.borderRadius.full,
          border: "1px solid " + theme.colors.borderInput,
          background: "transparent",
          color: "rgba(255,255,255,0.9)",
          fontSize: "12px",
          cursor: "pointer",
          transition: "0.2s",
          "&:disabled": { opacity: 0.5, cursor: "not-allowed" }
        }),
        btnPrimary: css3({
          padding: "7px 18px",
          borderRadius: theme.borderRadius.full,
          border: "none",
          background: theme.colors.primary,
          color: "#fff",
          fontSize: "12px",
          cursor: "pointer",
          transition: "0.2s",
          fontWeight: 500,
          "&:disabled": { opacity: 0.5, cursor: "not-allowed" }
        }),
        failSection: css3({ marginTop: theme.spacing.lg }),
        failTitle: css3({ margin: "0 0 8px", fontSize: "14px", color: "#ff6b6b" }),
        statRow: css3({
          display: "flex",
          justifyContent: "space-between",
          padding: "6px 0",
          borderBottom: "1px solid rgba(255,255,255,0.06)",
          fontSize: "13px"
        }),
        statLabel: css3({ color: theme.colors.textMuted }),
        statValue: css3({ color: theme.colors.textPrimary, fontWeight: 500 }),
        failTable: css3({ width: "100%", fontSize: "12px", borderCollapse: "collapse", borderRadius: theme.borderRadius.sm, overflow: "hidden" }),
        failTh: css3({ padding: theme.spacing.sm, background: "rgba(255,255,255,0.06)", textAlign: "left", color: theme.colors.textMuted, fontWeight: 600, whiteSpace: "nowrap" }),
        failTd: css3({ padding: theme.spacing.sm, borderBottom: "1px solid " + theme.colors.borderLight, color: theme.colors.textSecondary, verticalAlign: "top" }),
        failId: css3({ wordBreak: "break-all", fontSize: "11px", color: theme.colors.textSecondary }),
        failDesc: css3({ maxWidth: "220px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }),
        failMessage: css3({ wordBreak: "break-all", color: "#ff9c9c" }),
        failEmpty: css3({ padding: "24px", textAlign: "center", color: theme.colors.textDim, fontSize: "12px" }),
        progressBarContainer: css3({
          height: "6px",
          background: "rgba(255,255,255,0.1)",
          borderRadius: "3px",
          overflow: "hidden"
        }),
        progressBarFill: css3({
          height: "100%",
          background: theme.colors.primary,
          borderRadius: "3px",
          transition: "width 0.3s"
        }),
        squareContainer: css3({
          display: "flex",
          flexWrap: "wrap",
          gap: "3px",
          maxHeight: "84px",
          overflowY: "auto",
          padding: "8px",
          marginTop: theme.spacing.sm,
          background: "rgba(0,0,0,0.28)",
          borderRadius: theme.borderRadius.sm
        }),
        square: css3({ width: "12px", height: "12px", borderRadius: "2px", flex: "0 0 12px" }),
        squarePending: css3({ background: "#2a2a2a" }),
        squareRunning: css3({ background: "#ffb74d" }),
        squareSuccess: css3({ background: "#66bb6a" }),
        squareFailed: css3({ background: "#ef5350" }),
        footer: css3({
          padding: "8px 32px",
          fontSize: "11px",
          color: theme.colors.textDim,
          borderTop: "1px solid " + theme.colors.borderLight
        }),
        statusText: css3({
          fontSize: "12px",
          color: theme.colors.textMuted,
          margin: "0 32px 6px"
        }),
        tabs: css3({
          display: "flex",
          gap: "6px",
          padding: "0 " + theme.spacing.xl,
          borderBottom: "1px solid " + theme.colors.borderLight
        }),
        tab: css3({
          padding: "10px 14px",
          background: "none",
          border: "none",
          borderBottom: "2px solid transparent",
          color: theme.colors.textMuted,
          fontSize: "13px",
          cursor: "pointer",
          "&:hover": { color: theme.colors.textPrimary }
        }),
        tabActive: css3({
          color: theme.colors.textPrimary,
          fontWeight: 600,
          borderBottomColor: theme.colors.primary
        }),
        jobContent: css3({
          flexGrow: 1,
          display: "flex",
          flexDirection: "column",
          minHeight: 0,
          overflowY: "auto"
        }),
        jobSummary: css3({
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: theme.spacing.md,
          padding: theme.spacing.md + " " + theme.spacing.xl,
          borderBottom: "1px solid " + theme.colors.borderLight,
          fontSize: "13px",
          color: theme.colors.textMuted,
          flexWrap: "wrap"
        }),
        progressSection: css3({
          padding: theme.spacing.md + " " + theme.spacing.xl + " 0"
        }),
        progressLabel: css3({
          display: "flex",
          justifyContent: "space-between",
          marginBottom: "6px",
          fontSize: "12px",
          color: theme.colors.textMuted
        }),
        logContainer: css3({
          flexGrow: 1,
          minHeight: 0,
          overflowY: "auto",
          margin: theme.spacing.md + " " + theme.spacing.xl,
          padding: theme.spacing.sm,
          background: "rgba(0,0,0,0.28)",
          border: "1px solid " + theme.colors.borderLight,
          borderRadius: theme.borderRadius.sm,
          scrollbarWidth: "thin",
          scrollbarColor: "rgba(255,255,255,0.3) rgba(0,0,0,0.2)"
        }),
        logList: css3({ margin: 0, padding: 0, listStyle: "none" }),
        logItem: css3({
          display: "flex",
          gap: "8px",
          padding: "4px 8px",
          fontSize: "12px",
          lineHeight: 1.5,
          borderBottom: "1px solid rgba(255,255,255,0.04)",
          alignItems: "baseline"
        }),
        logTime: css3({ color: theme.colors.textDim, whiteSpace: "nowrap", fontFamily: "monospace" }),
        logType: css3({ color: theme.colors.textSecondary, whiteSpace: "nowrap" }),
        logDesc: css3({
          flex: 1,
          minWidth: 0,
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap"
        }),
        logStatusInfo: css3({ color: theme.colors.textMuted, whiteSpace: "nowrap" }),
        logStatusRunning: css3({ color: "#ffb74d", whiteSpace: "nowrap" }),
        logStatusSuccess: css3({ color: "#81c784", whiteSpace: "nowrap" }),
        logStatusFailed: css3({ color: "#ef9a9a", whiteSpace: "nowrap" }),
        emptyLog: css3({ padding: "24px", textAlign: "center", color: theme.colors.textDim, fontSize: "12px" })
      };
      clampConcurrency = /* @__PURE__ */ __name((value) => {
        const next = Number.isFinite(value) ? Math.floor(value) : 1;
        return Math.min(Math.max(next, 1), 5);
      }, "clampConcurrency");
      formatModalFileSize = /* @__PURE__ */ __name((bytes) => {
        if (!bytes || bytes <= 0) return "-";
        const units = ["B", "KB", "MB", "GB", "TB"];
        const index = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
        const value = bytes / Math.pow(1024, index);
        return value.toFixed(index === 0 ? 0 : 1) + " " + units[index];
      }, "formatModalFileSize");
      formatModalDuration = /* @__PURE__ */ __name((duration) => {
        if (!duration || duration <= 0) return "-";
        const totalSeconds = Math.max(1, Math.round(duration >= 1e3 ? duration / 1e3 : duration));
        const h = Math.floor(totalSeconds / 3600);
        const m = Math.floor(totalSeconds % 3600 / 60);
        const s3 = totalSeconds % 60;
        return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${String(s3).padStart(2, "0")}` : `${String(m).padStart(2, "0")}:${String(s3).padStart(2, "0")}`;
      }, "formatModalDuration");
      FAILURE_REASON_LABELS = {
        missing_media: "缺少媒体信息",
        no_valid_media: "未找到可下载的媒体资源",
        no_cover: "未找到封面地址",
        cover_download_failed: "封面下载失败",
        download_failed: "下载失败",
        cache_miss: "缓存中未找到作品",
        unexpected_error: "下载任务异常"
      };
      LazyCover = /* @__PURE__ */ __name(({ src }) => {
        const ref = useRef(null);
        const [visible2, setVisible] = useState(false);
        useEffect(() => {
          const el = ref.current;
          if (!el) return;
          if (!("IntersectionObserver" in window)) {
            setVisible(true);
            return;
          }
          const observer = new IntersectionObserver(
            (entries) => {
              if (entries.some((entry) => entry.isIntersecting)) {
                setVisible(true);
                observer.disconnect();
              }
            },
            { rootMargin: "200px 0px" }
          );
          observer.observe(el);
          return () => observer.disconnect();
        }, []);
        return /* @__PURE__ */ createVNode2("img", { ref, src: visible2 ? src : void 0, className: s.cover + (visible2 ? "" : " " + s.coverHidden), loading: "lazy", decoding: "async", alt: "" });
      }, "LazyCover");
      ProfileJobModalApp = /* @__PURE__ */ __name(({ downloadManager, onClose }) => {
        const [snap, setSnap] = useState(() => downloadManager.getSnapshot());
        const { from, to } = snap.publicationRange;
        const hasDateRange = Boolean(from || to);
        const invalidDates = invalidPublicationRange(snap.publicationRange);
        const [searchText, setSearchText] = useState("");
        const [typeFilter, setTypeFilter] = useState("all");
        const [statusFilter, setStatusFilter] = useState("all");
        const [sortMode, setSortMode] = useState("time_desc");
        const [activeTab, setActiveTab] = useState("list");
        const toggleSort = /* @__PURE__ */ __name((field) => {
          setSortMode((prev) => {
            const currentField = prev.replace(/_(asc|desc)$/, "");
            if (currentField === field) return prev.endsWith("_asc") ? `${field}_desc` : `${field}_asc`;
            return `${field}_desc`;
          });
        }, "toggleSort");
        const sortArrow = /* @__PURE__ */ __name((field) => {
          const currentField = sortMode.replace(/_(asc|desc)$/, "");
          if (currentField !== field) return "↕";
          return sortMode.endsWith("_asc") ? "↑" : "↓";
        }, "sortArrow");
        const arrowClass = /* @__PURE__ */ __name((field) => s.thArrow + (sortMode.startsWith(field) ? " " + s.thArrowActive : ""), "arrowClass");
        const [concurrency, setConcurrency] = useState(1);
        const logRef = useRef(null);
        const buildMediaList = useCallback(() => {
          const knownIds = downloadManager.jobState?.knownIds || [];
          return knownIds.map((id) => {
            const media = downloadManager.dataService.feedMediaCache.get(id);
            if (!media) return null;
            const status = downloadManager.getFeedCardStatus(id);
            const downloaded = status.contentDownloaded;
            const failed = status.failed ? downloadManager.jobState?.failedItems?.[id] : void 0;
            const coverDownloaded = status.coverDownloaded;
            const coverFailed = status.coverFailed ? downloadManager.jobState?.coverFailedItems?.[id] : void 0;
            const bitRateList = media.video?.bitRateList || [];
            const maxSize = bitRateList.reduce((max, item) => Math.max(max, item.dataSize || 0), media.video?.dataSize || 0);
            const albumSize = (media.images || []).reduce((sum, img) => sum + (img.video?.dataSize || 0), 0);
            return {
              awemeId: id,
              media,
              downloaded,
              failed,
              coverDownloaded,
              coverFailed,
              selected: downloadManager.selectedIds.has(id),
              type: isArticle(media) ? "article" : media.images && media.images.length > 0 ? "album" : "video",
              sortTime: media.createTime || 0,
              sortSize: Math.max(maxSize, albumSize),
              sortDuration: media.video?.duration || 0,
              sortImages: media.images?.length || 0
            };
          }).filter(Boolean);
        }, [downloadManager]);
        const refresh = useCallback(() => {
          setSnap(downloadManager.getSnapshot());
          setRawMediaList(buildMediaList());
        }, [buildMediaList, downloadManager]);
        const [rawMediaList, setRawMediaList] = useState([]);
        useEffect(() => {
          refresh();
          const offState = downloadManager.on("stateChanged", refresh);
          const offLog = downloadManager.on("jobLog", refresh);
          const timer = setInterval(refresh, 2e3);
          return () => {
            offState();
            offLog();
            clearInterval(timer);
          };
        }, [refresh]);
        useEffect(() => {
          if (snap.jobRunning || snap.jobStatus === "running") setActiveTab("job");
        }, [snap.jobRunning, snap.jobStatus]);
        useEffect(() => {
          const el = logRef.current;
          if (el) el.scrollTop = el.scrollHeight;
        }, [snap.jobLog.length]);
        const filteredList = useMemo(() => {
          if (invalidDates) return [];
          let list = rawMediaList;
          if (hasDateRange) list = list.filter((item) => matchesPublicationRange(item.sortTime, { from, to }));
          if (typeFilter !== "all") list = list.filter((item) => item.type === typeFilter);
          if (statusFilter === "downloaded") list = list.filter((item) => item.downloaded);
          else if (statusFilter === "not_downloaded") list = list.filter((item) => !item.downloaded);
          else if (statusFilter === "cover_downloaded") list = list.filter((item) => item.coverDownloaded);
          else if (statusFilter === "cover_not_downloaded") list = list.filter((item) => !item.coverDownloaded);
          if (searchText.trim()) {
            const q = searchText.toLowerCase().trim();
            list = list.filter((item) => {
              const desc = (item.media.articleInfo?.articleTitle || item.media.desc || "").toLowerCase();
              const shortId = MediaHandler.toShortId(item.awemeId).toLowerCase();
              return desc.includes(q) || item.awemeId.toLowerCase().includes(q) || shortId.includes(q);
            });
          }
          const sortKey = sortMode.replace(/_(asc|desc)$/, "");
          const direction = sortMode.endsWith("_asc") ? 1 : -1;
          const keyMap = { time: "sortTime", size: "sortSize", duration: "sortDuration", images: "sortImages" };
          const sortField = keyMap[sortKey];
          return [...list].sort((a, b) => ((a[sortField] || 0) - (b[sortField] || 0)) * direction);
        }, [rawMediaList, searchText, typeFilter, statusFilter, sortMode, hasDateRange, invalidDates, from, to]);
        const isFilteredAllSelected = filteredList.length > 0 && filteredList.every((item) => item.selected);
        const handleSelectAll = /* @__PURE__ */ __name((checked) => {
          downloadManager.markSelectMany(
            filteredList.map((item) => item.awemeId),
            checked
          );
        }, "handleSelectAll");
        const handleSelectRow = /* @__PURE__ */ __name((awemeId, checked) => {
          downloadManager.markSelect(awemeId, checked);
        }, "handleSelectRow");
        const startJob = /* @__PURE__ */ __name(async (downloadType2 = "content", runConcurrency = concurrency) => {
          try {
            await downloadManager.startJob(downloadType2, runConcurrency);
          } catch (e) {
            alert(e.message || e);
          }
        }, "startJob");
        const updateConcurrency = /* @__PURE__ */ __name((value) => {
          setConcurrency(clampConcurrency(value));
        }, "updateConcurrency");
        const resumeJob = /* @__PURE__ */ __name(async () => {
          try {
            await downloadManager.resumeJob();
          } catch (e) {
            alert(e.message || e);
          }
        }, "resumeJob");
        const activeControls = snap.jobRunning ? /* @__PURE__ */ createVNode2("button", { className: s.btn, onClick: () => downloadManager.pauseJob(), disabled: snap.jobStopRequested, children: snap.jobStopRequested ? snap.statusLabel : "暂停" }) : snap.jobStatus === "paused" ? /* @__PURE__ */ createVNode2("button", { className: s.btnPrimary, onClick: resumeJob, children: "继续" }) : null;
        const isJobView = snap.jobRunning || snap.jobStatus === "running" || snap.jobStatus === "paused" || snap.jobStatus === "completed";
        const downloadType = snap.downloadType;
        const progressCount = Object.values(snap.itemStatuses || {}).filter((status) => status === "success").length;
        const progressTotal = Math.max(Object.keys(snap.itemStatuses).length, 1);
        const failedSections = [
          { title: "内容失败详情", count: snap.counts.failed, items: downloadManager.jobState?.failedItems },
          { title: "封面失败详情", count: snap.counts.coverFailed, items: downloadManager.jobState?.coverFailedItems }
        ].filter((section) => section.count > 0);
        const logStatusClass = /* @__PURE__ */ __name((status) => {
          if (status === "running") return s.logStatusRunning;
          if (status === "success") return s.logStatusSuccess;
          if (status === "failed") return s.logStatusFailed;
          return s.logStatusInfo;
        }, "logStatusClass");
        const logStatusLabel = /* @__PURE__ */ __name((status) => {
          if (status === "running") return "下载中";
          if (status === "success") return "成功";
          if (status === "failed") return "失败";
          return "信息";
        }, "logStatusLabel");
        return /* @__PURE__ */ createVNode2("div", { className: s.overlay, onClick: onClose, children: /* @__PURE__ */ createVNode2("div", { className: s.modal, onClick: (e) => e.stopPropagation(), children: [
          /* @__PURE__ */ createVNode2("div", { className: s.header, children: [
            /* @__PURE__ */ createVNode2("h3", { className: s.title, children: [
              "批量下载 - ",
              snap.profileName
            ] }),
            /* @__PURE__ */ createVNode2("div", { className: s.statusText, children: [
              "状态: ",
              snap.statusLabel || "待命"
            ] }),
            /* @__PURE__ */ createVNode2("button", { className: s.closeBtn, onClick: onClose, children: "x" })
          ] }),
          /* @__PURE__ */ createVNode2("div", { className: s.tabs, children: [
            /* @__PURE__ */ createVNode2("button", { className: s.tab + (activeTab === "list" ? " " + s.tabActive : ""), onClick: () => setActiveTab("list"), children: "作品列表" }),
            /* @__PURE__ */ createVNode2("button", { className: s.tab + (activeTab === "job" ? " " + s.tabActive : ""), onClick: () => setActiveTab("job"), children: "任务进度" }),
            /* @__PURE__ */ createVNode2("button", { className: s.tab + (activeTab === "failed" ? " " + s.tabActive : ""), onClick: () => setActiveTab("failed"), children: [
              "失败详情 (",
              snap.counts.failed + snap.counts.coverFailed,
              ")"
            ] })
          ] }),
          /* @__PURE__ */ createVNode2(BatchDestinationControls, { manager: downloadManager }),
          activeTab === "list" ? /* @__PURE__ */ createVNode2(Fragment, { children: [
            /* @__PURE__ */ createVNode2("div", { className: s.statsBar, children: [
              /* @__PURE__ */ createVNode2("span", { children: [
                "已发现: ",
                snap.counts.known
              ] }),
              /* @__PURE__ */ createVNode2("span", { children: [
                "内容已下载: ",
                snap.counts.downloaded
              ] }),
              /* @__PURE__ */ createVNode2("span", { children: [
                "内容失败: ",
                snap.counts.failed
              ] }),
              /* @__PURE__ */ createVNode2("span", { children: [
                "封面已下载: ",
                snap.counts.coverDownloaded
              ] }),
              /* @__PURE__ */ createVNode2("span", { children: [
                "封面失败: ",
                snap.counts.coverFailed
              ] }),
              /* @__PURE__ */ createVNode2("span", { children: [
                "已选: ",
                snap.counts.selected
              ] })
            ] }),
            /* @__PURE__ */ createVNode2("div", { className: s.filterBar, children: /* @__PURE__ */ createVNode2("input", { type: "text", placeholder: "搜索描述...", className: s.searchInput, value: searchText, onInput: (e) => setSearchText(e.target.value) }) }),
            /* @__PURE__ */ createVNode2("div", { className: s.dateFilters, children: [
              /* @__PURE__ */ createVNode2("label", { children: [
                "发布日期从",
                " ",
                /* @__PURE__ */ createVNode2(
                  "input",
                  {
                    type: "date",
                    className: s.typeFilterSelect,
                    value: from,
                    max: to || void 0,
                    disabled: Boolean(activeControls),
                    onInput: (event) => downloadManager.setPublicationRange({ from: event.currentTarget.value, to })
                  }
                )
              ] }),
              /* @__PURE__ */ createVNode2("label", { children: [
                "至",
                " ",
                /* @__PURE__ */ createVNode2(
                  "input",
                  {
                    type: "date",
                    className: s.typeFilterSelect,
                    value: to,
                    min: from || void 0,
                    disabled: Boolean(activeControls),
                    onInput: (event) => downloadManager.setPublicationRange({ from, to: event.currentTarget.value })
                  }
                )
              ] }),
              hasDateRange && /* @__PURE__ */ createVNode2("button", { className: s.btn, disabled: Boolean(activeControls), onClick: () => downloadManager.setPublicationRange({ from: "", to: "" }), children: "清除日期" }),
              hasDateRange && /* @__PURE__ */ createVNode2("span", { role: "status", children: invalidDates ? "开始日期不能晚于结束日期" : `符合筛选的已加载作品 ${filteredList.length} 项` })
            ] }),
            /* @__PURE__ */ createVNode2("div", { className: s.tableContainer, children: [
              /* @__PURE__ */ createVNode2("table", { className: s.table, children: [
                /* @__PURE__ */ createVNode2("thead", { children: /* @__PURE__ */ createVNode2("tr", { children: [
                  /* @__PURE__ */ createVNode2("th", { className: s.th, style: { width: "40px" }, children: /* @__PURE__ */ createVNode2("input", { type: "checkbox", className: s.checkbox, checked: isFilteredAllSelected, onChange: (e) => handleSelectAll(e.target.checked) }) }),
                  /* @__PURE__ */ createVNode2("th", { className: s.th, style: { width: "60px" }, children: "封面" }),
                  /* @__PURE__ */ createVNode2("th", { className: s.th, children: "描述" }),
                  /* @__PURE__ */ createVNode2("th", { className: s.th, style: { width: "110px" }, children: /* @__PURE__ */ createVNode2("select", { className: s.typeFilterSelect, value: typeFilter, onChange: (e) => setTypeFilter(e.target.value), children: [
                    /* @__PURE__ */ createVNode2("option", { value: "all", children: "类型: 全部" }),
                    /* @__PURE__ */ createVNode2("option", { value: "video", children: "视频" }),
                    /* @__PURE__ */ createVNode2("option", { value: "article", children: "文章" }),
                    /* @__PURE__ */ createVNode2("option", { value: "album", children: "图集" })
                  ] }) }),
                  /* @__PURE__ */ createVNode2("th", { className: s.th, style: { width: "150px" }, children: /* @__PURE__ */ createVNode2("select", { className: s.typeFilterSelect, value: statusFilter, onChange: (e) => setStatusFilter(e.target.value), children: [
                    /* @__PURE__ */ createVNode2("option", { value: "all", children: "状态: 全部" }),
                    /* @__PURE__ */ createVNode2("option", { value: "downloaded", children: "内容已下载" }),
                    /* @__PURE__ */ createVNode2("option", { value: "not_downloaded", children: "内容未下载" }),
                    /* @__PURE__ */ createVNode2("option", { value: "cover_downloaded", children: "封面已下载" }),
                    /* @__PURE__ */ createVNode2("option", { value: "cover_not_downloaded", children: "封面未下载" })
                  ] }) }),
                  /* @__PURE__ */ createVNode2("th", { className: s.th, style: { width: "90px" }, children: /* @__PURE__ */ createVNode2("button", { className: s.thBtn, onClick: () => toggleSort("size"), children: [
                    "文件大小 ",
                    /* @__PURE__ */ createVNode2("span", { className: arrowClass("size"), children: sortArrow("size") })
                  ] }) }),
                  /* @__PURE__ */ createVNode2("th", { className: s.th, style: { width: "90px" }, children: /* @__PURE__ */ createVNode2("button", { className: s.thBtn, onClick: () => toggleSort("duration"), children: [
                    "视频时长 ",
                    /* @__PURE__ */ createVNode2("span", { className: arrowClass("duration"), children: sortArrow("duration") })
                  ] }) }),
                  /* @__PURE__ */ createVNode2("th", { className: s.th, style: { width: "80px" }, children: /* @__PURE__ */ createVNode2("button", { className: s.thBtn, onClick: () => toggleSort("images"), children: [
                    "图集数量 ",
                    /* @__PURE__ */ createVNode2("span", { className: arrowClass("images"), children: sortArrow("images") })
                  ] }) }),
                  /* @__PURE__ */ createVNode2("th", { className: s.th, style: { width: "100px" }, children: /* @__PURE__ */ createVNode2("button", { className: s.thBtn, onClick: () => toggleSort("time"), children: [
                    "发布时间 ",
                    /* @__PURE__ */ createVNode2("span", { className: arrowClass("time"), children: sortArrow("time") })
                  ] }) })
                ] }) }),
                /* @__PURE__ */ createVNode2("tbody", { children: filteredList.map((item) => {
                  const media = item.media;
                  const coverUrl = getBestCoverUrl(media) || "";
                  const desc = media.articleInfo?.articleTitle || media.desc || "(无描述)";
                  const createDate = media.createTime ? new Date(media.createTime * 1e3).toLocaleDateString() : "-";
                  const fileSizeText = formatModalFileSize(item.sortSize);
                  const durationText = formatModalDuration(item.sortDuration);
                  const imageCountText = item.type === "album" ? `${item.sortImages}张` : "-";
                  const typeLabel = item.type === "article" ? "文章" : item.type === "album" ? "图集" : "视频";
                  let contentStatusCls = s.statusPending;
                  let contentStatusText = "内容 待下载";
                  if (item.downloaded) {
                    contentStatusCls = s.statusDownloaded;
                    contentStatusText = "内容 已下载";
                  } else if (item.failed) {
                    contentStatusCls = s.statusFailed;
                    contentStatusText = "内容 失败(" + item.failed.count + ")";
                  }
                  let coverStatusCls = s.statusPending;
                  let coverStatusText = "封面 待下载";
                  if (item.coverDownloaded) {
                    coverStatusCls = s.statusDownloaded;
                    coverStatusText = "封面 已下载";
                  } else if (item.coverFailed) {
                    coverStatusCls = s.statusFailed;
                    coverStatusText = "封面 失败(" + item.coverFailed.count + ")";
                  }
                  return /* @__PURE__ */ createVNode2("tr", { children: [
                    /* @__PURE__ */ createVNode2("td", { className: s.td, children: /* @__PURE__ */ createVNode2(
                      "input",
                      {
                        type: "checkbox",
                        className: s.checkbox,
                        checked: item.selected,
                        onChange: (e) => handleSelectRow(item.awemeId, e.target.checked)
                      }
                    ) }),
                    /* @__PURE__ */ createVNode2("td", { className: s.td, children: coverUrl && /* @__PURE__ */ createVNode2(LazyCover, { src: coverUrl }) }),
                    /* @__PURE__ */ createVNode2("td", { className: s.td, children: [
                      /* @__PURE__ */ createVNode2("div", { className: s.desc, title: desc, children: desc }),
                      /* @__PURE__ */ createVNode2("div", { className: s.idText, children: [
                        "ID: ",
                        item.awemeId
                      ] })
                    ] }),
                    /* @__PURE__ */ createVNode2("td", { className: s.td, children: /* @__PURE__ */ createVNode2("span", { className: s.typeBadge, children: typeLabel }) }),
                    /* @__PURE__ */ createVNode2("td", { className: s.td, children: /* @__PURE__ */ createVNode2("div", { className: s.statusGroup, children: [
                      /* @__PURE__ */ createVNode2("span", { className: s.statusBadge + " " + contentStatusCls, children: contentStatusText }),
                      /* @__PURE__ */ createVNode2("span", { className: s.statusBadge + " " + coverStatusCls, children: coverStatusText })
                    ] }) }),
                    /* @__PURE__ */ createVNode2("td", { className: s.td, children: fileSizeText }),
                    /* @__PURE__ */ createVNode2("td", { className: s.td, children: durationText }),
                    /* @__PURE__ */ createVNode2("td", { className: s.td, children: imageCountText }),
                    /* @__PURE__ */ createVNode2("td", { className: s.td, children: createDate })
                  ] }, item.awemeId);
                }) })
              ] }),
              filteredList.length === 0 && /* @__PURE__ */ createVNode2("div", { style: "text-align:center;padding:40px;color:rgba(255,255,255,0.5);", children: rawMediaList.length === 0 ? "暂无作品数据，请先滚动主页加载作品。" : "没有匹配的搜索结果。" })
            ] }),
            /* @__PURE__ */ createVNode2("div", { className: s.footer, children: "提示：勾选作品后点击“开始下载”下载内容，点击“下载封面”下载封面。使用类型筛选快速定位内容。" }),
            /* @__PURE__ */ createVNode2("div", { className: s.actionBar, children: [
              /* @__PURE__ */ createVNode2("button", { className: s.btn, onClick: () => handleSelectAll(!isFilteredAllSelected), disabled: filteredList.length === 0, children: isFilteredAllSelected ? "取消全选" : hasDateRange ? "选中筛选结果" : "全选" }),
              /* @__PURE__ */ createVNode2(
                "select",
                {
                  className: s.typeFilterSelect,
                  "aria-label": "下载媒体类型",
                  title: "按作者记住选择，收藏夹单独记忆。图集包含实况视频，图片只保留静态图。",
                  value: snap.contentSelection,
                  disabled: Boolean(activeControls),
                  onChange: (event) => downloadManager.setContentSelection(event.currentTarget.value),
                  children: Object.entries(contentSelections).map(([value, label]) => /* @__PURE__ */ createVNode2("option", { value, children: label }, value))
                }
              ),
              snap.contentSelection !== "all" && /* @__PURE__ */ createVNode2("span", { children: [
                "符合类型 ",
                snap.counts.matching
              ] }),
              /* @__PURE__ */ createVNode2("select", { className: s.typeFilterSelect, value: concurrency, disabled: Boolean(activeControls), onChange: (e) => updateConcurrency(Number(e.target.value)), children: [1, 2, 3, 4, 5].map((n) => /* @__PURE__ */ createVNode2("option", { value: n, children: [
                "并发 ",
                n
              ] }, n)) }),
              activeControls || /* @__PURE__ */ createVNode2(Fragment, { children: [
                /* @__PURE__ */ createVNode2("button", { className: s.btnPrimary, onClick: () => startJob("content", concurrency), disabled: snap.counts.matching === 0 || invalidDates, children: "开始下载" }),
                /* @__PURE__ */ createVNode2("button", { className: s.btn, onClick: () => startJob("cover", concurrency), disabled: snap.counts.selected === 0 || invalidDates, children: "下载封面" }),
                /* @__PURE__ */ createVNode2(
                  "button",
                  {
                    className: s.btn,
                    onClick: () => {
                      if (confirm("确定清除当前作者任务的已下载和失败标记吗？")) downloadManager.resetState();
                    },
                    children: "重置"
                  }
                )
              ] }),
              /* @__PURE__ */ createVNode2("button", { className: s.btn, onClick: () => downloadManager.mediaHandler.open_config_modal(), children: "设置" }),
              /* @__PURE__ */ createVNode2("button", { className: s.btn, onClick: onClose, children: "关闭" })
            ] })
          ] }) : activeTab === "job" ? isJobView ? /* @__PURE__ */ createVNode2("div", { className: s.jobContent, children: [
            /* @__PURE__ */ createVNode2("div", { className: s.jobSummary, children: [
              /* @__PURE__ */ createVNode2("span", { children: [
                "下载类型: ",
                downloadType === "cover" ? "封面" : "内容"
              ] }),
              /* @__PURE__ */ createVNode2("span", { children: [
                "并发: ",
                snap.concurrency || concurrency
              ] }),
              /* @__PURE__ */ createVNode2("span", { children: [
                "已选: ",
                snap.counts.selected
              ] }),
              /* @__PURE__ */ createVNode2("span", { children: [
                "成功: ",
                progressCount
              ] }),
              /* @__PURE__ */ createVNode2("span", { children: [
                "失败: ",
                downloadType === "cover" ? snap.counts.coverFailed : snap.counts.failed
              ] })
            ] }),
            /* @__PURE__ */ createVNode2("div", { className: s.progressSection, children: [
              /* @__PURE__ */ createVNode2("div", { className: s.progressLabel, children: [
                /* @__PURE__ */ createVNode2("span", { children: "下载进度" }),
                /* @__PURE__ */ createVNode2("span", { children: [
                  progressCount,
                  "/",
                  progressTotal
                ] })
              ] }),
              /* @__PURE__ */ createVNode2("div", { className: s.progressBarContainer, children: /* @__PURE__ */ createVNode2("div", { className: s.progressBarFill, style: { width: progressCount / progressTotal * 100 + "%" } }) }),
              /* @__PURE__ */ createVNode2("div", { className: s.squareContainer, children: Object.entries(snap.itemStatuses || {}).map(([id, status]) => /* @__PURE__ */ createVNode2(
                "div",
                {
                  className: s.square + (status === "success" ? " " + s.squareSuccess : status === "failed" ? " " + s.squareFailed : status === "running" ? " " + s.squareRunning : " " + s.squarePending),
                  title: id
                },
                id
              )) }),
              /* @__PURE__ */ createVNode2("div", { className: s.progressLabel, children: /* @__PURE__ */ createVNode2("span", { children: "黑=等待 黄=下载中 绿=成功 红=失败" }) })
            ] }),
            /* @__PURE__ */ createVNode2("div", { className: s.logContainer, ref: logRef, children: snap.jobLog.length === 0 ? /* @__PURE__ */ createVNode2("div", { className: s.emptyLog, children: "暂无日志" }) : /* @__PURE__ */ createVNode2("ul", { className: s.logList, children: snap.jobLog.map((log, index) => /* @__PURE__ */ createVNode2("li", { className: s.logItem, children: [
              /* @__PURE__ */ createVNode2("span", { className: s.logTime, children: new Date(log.time).toLocaleTimeString() }),
              /* @__PURE__ */ createVNode2("span", { className: s.logType, children: log.type === "cover" ? "封面" : "内容" }),
              /* @__PURE__ */ createVNode2("span", { className: s.logDesc, children: log.message }),
              /* @__PURE__ */ createVNode2("span", { className: logStatusClass(log.status), children: logStatusLabel(log.status) })
            ] }, index)) }) }),
            /* @__PURE__ */ createVNode2("div", { className: s.actionBar, children: activeControls ? /* @__PURE__ */ createVNode2(Fragment, { children: [
              activeControls,
              /* @__PURE__ */ createVNode2("button", { className: s.btn, onClick: () => downloadManager.endJob(), children: "结束" })
            ] }) : /* @__PURE__ */ createVNode2(Fragment, { children: [
              /* @__PURE__ */ createVNode2("button", { className: s.btn, onClick: () => downloadManager.endJob(), children: "结束" }),
              /* @__PURE__ */ createVNode2("button", { className: s.btn, onClick: onClose, children: "关闭" })
            ] }) }),
            /* @__PURE__ */ createVNode2("div", { className: s.footer, children: "关闭弹窗不会中断后台下载；结束后可回到选择阶段。" })
          ] }) : /* @__PURE__ */ createVNode2("div", { className: s.emptyLog, style: { flexGrow: 1, display: "flex", alignItems: "center", justifyContent: "center" }, children: "暂无任务进度" }) : /* @__PURE__ */ createVNode2("div", { className: s.tableContainer, children: [
            failedSections.length === 0 ? /* @__PURE__ */ createVNode2("div", { className: s.failEmpty, children: "暂无失败记录" }) : failedSections.map((section) => /* @__PURE__ */ createVNode2("div", { className: s.failSection, children: [
              /* @__PURE__ */ createVNode2("h4", { className: s.failTitle, children: section.title }),
              /* @__PURE__ */ createVNode2("table", { className: s.failTable, children: [
                /* @__PURE__ */ createVNode2("thead", { children: /* @__PURE__ */ createVNode2("tr", { children: [
                  /* @__PURE__ */ createVNode2("th", { className: s.failTh, children: "类型" }),
                  /* @__PURE__ */ createVNode2("th", { className: s.failTh, children: "ID" }),
                  /* @__PURE__ */ createVNode2("th", { className: s.failTh, children: "描述" }),
                  /* @__PURE__ */ createVNode2("th", { className: s.failTh, children: "原因" }),
                  /* @__PURE__ */ createVNode2("th", { className: s.failTh, children: "错误信息" }),
                  /* @__PURE__ */ createVNode2("th", { className: s.failTh, children: "次数" }),
                  /* @__PURE__ */ createVNode2("th", { className: s.failTh, children: "时间" })
                ] }) }),
                /* @__PURE__ */ createVNode2("tbody", { children: Object.entries(section.items || {}).sort((a, b) => (b[1].updatedAt || 0) - (a[1].updatedAt || 0)).map(([id, info]) => /* @__PURE__ */ createVNode2("tr", { children: [
                  /* @__PURE__ */ createVNode2("td", { className: s.failTd, children: section.title.includes("封面") ? "封面" : "内容" }),
                  /* @__PURE__ */ createVNode2("td", { className: s.failTd, children: /* @__PURE__ */ createVNode2("div", { className: s.failId, children: id }) }),
                  /* @__PURE__ */ createVNode2("td", { className: s.failTd, children: /* @__PURE__ */ createVNode2("div", { className: s.failDesc, title: info.desc, children: info.desc || "-" }) }),
                  /* @__PURE__ */ createVNode2("td", { className: s.failTd, children: info.reason ? FAILURE_REASON_LABELS[info.reason] || info.reason : "-" }),
                  /* @__PURE__ */ createVNode2("td", { className: s.failTd, children: /* @__PURE__ */ createVNode2("div", { className: s.failMessage, children: info.message || info.reason || "-" }) }),
                  /* @__PURE__ */ createVNode2("td", { className: s.failTd, children: info.count }),
                  /* @__PURE__ */ createVNode2("td", { className: s.failTd, children: info.updatedAt ? new Date(info.updatedAt).toLocaleString() : "-" })
                ] }, id)) })
              ] })
            ] }, section.title)),
            /* @__PURE__ */ createVNode2("div", { className: s.actionBar, children: /* @__PURE__ */ createVNode2("button", { className: s.btn, onClick: onClose, children: "关闭" }) })
          ] })
        ] }) });
      }, "ProfileJobModalApp");
    }
  });

  // src/ui/FloatingPanelUI.tsx
  var css4, s2, PANEL_OPEN_KEY, readPanelOpen, writePanelOpen, FloatingPanelApp;
  var init_FloatingPanelUI = __esm({
    "src/ui/FloatingPanelUI.tsx"() {
      "use strict";
      init_src2();
      init_css_in_js();
      init_Config();
      init_theme();
      init_ProfileJobModal();
      init_BatchDestinationControls();
      init_PublicationRange();
      init_ArchiveHistory();
      init_src3();
      css4 = createCSS();
      s2 = {
        panelClosed: css4({ position: "fixed", right: "24px", bottom: "80px", zIndex: 999999, display: "flex", flexDirection: "column", gap: theme.spacing.md }),
        panelOpen: css4({
          position: "fixed",
          right: "24px",
          bottom: "80px",
          zIndex: 999999,
          display: "flex",
          flexDirection: "column",
          gap: theme.spacing.md,
          width: "min(334px, calc(100vw - 32px))"
        }),
        fab: css4({
          width: "44px",
          height: "44px",
          borderRadius: "50%",
          border: "none",
          background: theme.colors.primary,
          color: "#fff",
          fontSize: "12px",
          cursor: "pointer",
          boxShadow: "0 4px 12px rgba(254,44,85,0.4)",
          alignSelf: "flex-end",
          transition: "0.2s"
        }),
        card: css4({
          background: "rgba(18,18,20,0.94)",
          backdropFilter: "blur(10px)",
          border: "1px solid rgba(255,255,255,0.1)",
          borderRadius: "16px",
          padding: "16px",
          color: "#fff",
          fontSize: "13px",
          fontFamily: "sans-serif",
          boxShadow: "0 8px 32px rgba(0,0,0,0.4)",
          boxSizing: "border-box",
          maxHeight: "calc(100dvh - 155px)",
          display: "flex",
          flexDirection: "column",
          overflowWrap: "anywhere"
        }),
        settings: css4({ overflowY: "auto", minHeight: 0 }),
        actions: css4({ display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "10px", flexShrink: 0 }),
        title: css4({ margin: "0 0 12px", fontSize: "15px", fontWeight: 600 }),
        row: css4({ display: "flex", justifyContent: "space-between", padding: "4px 0", borderBottom: "1px solid rgba(255,255,255,0.06)" }),
        label: css4({ color: "rgba(255,255,255,0.6)" }),
        value: css4({ color: "#fff", fontWeight: 500 }),
        stats: css4({
          display: "flex",
          flexWrap: "wrap",
          gap: "4px 10px",
          marginTop: "8px",
          fontSize: "11px",
          lineHeight: 1.4,
          color: "rgba(255,255,255,0.55)"
        }),
        progressSection: css4({ marginTop: "10px" }),
        progressHeader: css4({
          display: "flex",
          justifyContent: "space-between",
          marginBottom: "6px",
          fontSize: "11px",
          color: "rgba(255,255,255,0.6)"
        }),
        progressBar: css4({
          height: "6px",
          background: "rgba(255,255,255,0.1)",
          borderRadius: "3px",
          overflow: "hidden"
        }),
        progressFill: css4({
          height: "100%",
          background: theme.colors.primary,
          borderRadius: "3px",
          transition: "width 0.3s"
        }),
        select: css4({
          padding: "7px 10px",
          borderRadius: "20px",
          border: "1px solid rgba(255,255,255,0.2)",
          background: "rgba(255,255,255,0.08)",
          color: "#fff",
          fontSize: "12px",
          cursor: "pointer",
          outline: "none",
          minWidth: "max-content",
          flex: "1 0 auto",
          "& option": { background: "#2c2c2e", color: "#fff" },
          "&:disabled": { opacity: 0.5, cursor: "not-allowed" }
        }),
        btnGroup: css4({ display: "flex", gap: "8px", marginTop: "12px", flexWrap: "wrap" }),
        btn: css4({
          flex: "1 0 auto",
          padding: "8px 12px",
          border: "1px solid rgba(255,255,255,0.2)",
          borderRadius: "20px",
          background: "rgba(255,255,255,0.08)",
          color: "#fff",
          cursor: "pointer",
          fontSize: "12px",
          textAlign: "center",
          transition: "0.2s",
          minWidth: "max-content",
          wordBreak: "keep-all",
          whiteSpace: "nowrap"
        }),
        btnPrimary: css4({
          flex: "1 0 auto",
          padding: "8px 12px",
          border: "none",
          borderRadius: "20px",
          background: theme.colors.primary,
          color: "#fff",
          cursor: "pointer",
          fontSize: "12px",
          textAlign: "center",
          transition: "0.2s",
          minWidth: "max-content",
          wordBreak: "keep-all",
          whiteSpace: "nowrap"
        }),
        btnDanger: css4({
          flex: "1 0 auto",
          padding: "8px 12px",
          border: "1px solid rgba(255,77,79,0.5)",
          borderRadius: "20px",
          background: "rgba(255,77,79,0.15)",
          color: "#ff6b6b",
          cursor: "pointer",
          fontSize: "12px",
          textAlign: "center",
          transition: "0.2s",
          minWidth: "max-content",
          wordBreak: "keep-all",
          whiteSpace: "nowrap"
        })
      };
      PANEL_OPEN_KEY = "__douyin-dl-profile-panel-open__";
      readPanelOpen = /* @__PURE__ */ __name(() => {
        try {
          const saved = localStorage.getItem(PANEL_OPEN_KEY);
          if (saved !== null) return saved === "1";
        } catch {
        }
        return Config.global.features.enable_profile_downloader;
      }, "readPanelOpen");
      writePanelOpen = /* @__PURE__ */ __name((open) => {
        try {
          localStorage.setItem(PANEL_OPEN_KEY, open ? "1" : "0");
        } catch {
        }
        Config.global.features.enable_profile_downloader = open;
        Config.global.save();
      }, "writePanelOpen");
      FloatingPanelApp = /* @__PURE__ */ __name(({
        dataService,
        downloadManager,
        onOpenSettings
      }) => {
        const [exp, setExp] = useState(readPanelOpen);
        const [snap, setSnap] = useState(() => downloadManager.getSnapshot());
        const [showJob, setShowJob] = useState(false);
        const [concurrency, setConcurrency] = useState(snap.concurrency || 1);
        useEffect(() => downloadManager.on("stateChanged", () => setSnap(downloadManager.getSnapshot())), [downloadManager]);
        useEffect(() => {
          setConcurrency(snap.concurrency || 1);
        }, [snap.concurrency]);
        if (!dataService.isProfilePage()) return null;
        const progressType = snap.downloadType;
        const progressCount = Object.values(snap.itemStatuses || {}).filter((status) => status === "success").length;
        const progressTotal = Math.max(Object.keys(snap.itemStatuses).length, 1);
        const progressPercent = Math.min(100, Math.round(progressCount / progressTotal * 100));
        const { from, to } = snap.publicationRange;
        const hasDateRange = Boolean(from || to);
        const invalidDates = invalidPublicationRange(snap.publicationRange);
        const toggleAll = /* @__PURE__ */ __name(async () => {
          const select = !downloadManager.isSelectAll();
          if (select) await downloadManager.collect();
          if (!downloadManager.jobRunning) downloadManager.markSelectAll(select);
        }, "toggleAll");
        const startJob = /* @__PURE__ */ __name(async (downloadType = "content") => {
          try {
            if (downloadType === "resume") await downloadManager.resumeJob();
            else await downloadManager.startJob(downloadType, concurrency);
          } catch (e) {
            alert(e.message || e);
          }
        }, "startJob");
        return /* @__PURE__ */ createVNode2("div", { className: exp ? s2.panelOpen : s2.panelClosed, children: [
          /* @__PURE__ */ createVNode2(
            "button",
            {
              className: s2.fab,
              onClick: () => {
                const next = !exp;
                setExp(next);
                writePanelOpen(next);
              },
              children: exp ? "❌" : "插件"
            }
          ),
          exp && /* @__PURE__ */ createVNode2("div", { className: s2.card, children: [
            /* @__PURE__ */ createVNode2("div", { className: s2.settings, children: [
              /* @__PURE__ */ createVNode2("h4", { className: s2.title, children: snap.profileName || "作者主页" }),
              /* @__PURE__ */ createVNode2("div", { className: s2.row, children: [
                /* @__PURE__ */ createVNode2("span", { className: s2.label, children: "状态" }),
                /* @__PURE__ */ createVNode2("span", { className: s2.value, children: snap.statusLabel })
              ] }),
              /* @__PURE__ */ createVNode2("div", { className: s2.stats, children: [
                /* @__PURE__ */ createVNode2("span", { children: [
                  "发现 ",
                  snap.counts.known
                ] }),
                /* @__PURE__ */ createVNode2("span", { children: [
                  "已选 ",
                  snap.counts.selected
                ] }),
                snap.contentSelection !== "all" && /* @__PURE__ */ createVNode2("span", { children: [
                  "符合类型 ",
                  snap.counts.matching
                ] }),
                /* @__PURE__ */ createVNode2("span", { children: [
                  "内容 ",
                  snap.counts.downloaded
                ] }),
                /* @__PURE__ */ createVNode2("span", { children: [
                  "封面 ",
                  snap.counts.coverDownloaded
                ] }),
                /* @__PURE__ */ createVNode2("span", { children: [
                  "失败 ",
                  snap.counts.failed + snap.counts.coverFailed
                ] })
              ] }),
              hasDateRange && /* @__PURE__ */ createVNode2("div", { className: s2.stats, role: "status", children: invalidDates ? "开始日期不能晚于结束日期" : `发布日期 ${from || "不限"} 至 ${to || "不限"}` }),
              /* @__PURE__ */ createVNode2("div", { className: s2.progressSection, children: [
                /* @__PURE__ */ createVNode2("div", { className: s2.progressHeader, children: [
                  /* @__PURE__ */ createVNode2("span", { children: progressType === "cover" ? "封面进度" : "内容进度" }),
                  /* @__PURE__ */ createVNode2("span", { children: [
                    progressCount,
                    "/",
                    progressTotal
                  ] })
                ] }),
                /* @__PURE__ */ createVNode2("div", { className: s2.progressBar, children: /* @__PURE__ */ createVNode2("div", { className: s2.progressFill, style: { width: progressPercent + "%" } }) })
              ] }),
              /* @__PURE__ */ createVNode2(BatchDestinationControls, { manager: downloadManager }),
              /* @__PURE__ */ createVNode2("div", { className: s2.btnGroup, children: [
                /* @__PURE__ */ createVNode2(
                  "select",
                  {
                    className: s2.select,
                    "aria-label": "下载媒体类型",
                    title: "按作者记住选择，收藏夹单独记忆。图集包含实况视频，图片只保留静态图。",
                    value: snap.contentSelection,
                    disabled: snap.jobRunning || snap.jobStatus === "paused",
                    onChange: (event) => downloadManager.setContentSelection(event.currentTarget.value),
                    children: Object.entries(contentSelections).map(([value, label]) => /* @__PURE__ */ createVNode2("option", { value, children: label }, value))
                  }
                ),
                /* @__PURE__ */ createVNode2(
                  "select",
                  {
                    className: s2.select,
                    value: concurrency,
                    disabled: snap.jobRunning || snap.jobStatus === "paused",
                    onChange: (e) => setConcurrency(Number(e.target.value)),
                    children: [1, 2, 3, 4, 5].map((n) => /* @__PURE__ */ createVNode2("option", { value: n, children: [
                      "并发 ",
                      n
                    ] }, n))
                  }
                ),
                /* @__PURE__ */ createVNode2(
                  "button",
                  {
                    className: s2.btn,
                    disabled: invalidDates || snap.jobRunning || snap.jobStatus === "paused",
                    onClick: toggleAll,
                    children: downloadManager.isSelectAll() ? "取消全选" : hasDateRange ? "选择日期范围内作品" : "全选"
                  }
                ),
                /* @__PURE__ */ createVNode2("button", { className: s2.btn, onClick: () => onOpenSettings?.(), children: "设置" }),
                /* @__PURE__ */ createVNode2("button", { className: s2.btn, title: "粘贴文章链接或调整图片格式、尺寸和质量", onClick: () => window.dispatchEvent(new Event("dy-dl-open-articles")), children: "文章链接 / 设置" }),
                /* @__PURE__ */ createVNode2("button", { className: s2.btn, onClick: () => setShowJob(true), children: "详情 / 日期筛选" })
              ] })
            ] }),
            /* @__PURE__ */ createVNode2("div", { className: s2.actions, children: snap.jobRunning ? /* @__PURE__ */ createVNode2("button", { className: s2.btnDanger, disabled: snap.jobStopRequested, onClick: () => downloadManager.pauseJob(), children: snap.jobStopRequested ? snap.statusLabel : "暂停" }) : snap.jobStatus === "paused" ? /* @__PURE__ */ createVNode2(Fragment, { children: [
              /* @__PURE__ */ createVNode2("button", { className: s2.btnPrimary, onClick: () => startJob("resume"), children: "继续" }),
              /* @__PURE__ */ createVNode2("button", { className: s2.btn, onClick: () => downloadManager.endJob(), children: "结束" })
            ] }) : /* @__PURE__ */ createVNode2(Fragment, { children: [
              /* @__PURE__ */ createVNode2("button", { className: s2.btnPrimary, onClick: () => startJob("content"), disabled: snap.counts.matching === 0 || invalidDates, children: "开始下载" }),
              /* @__PURE__ */ createVNode2("button", { className: s2.btn, onClick: () => startJob("cover"), disabled: snap.counts.selected === 0 || invalidDates, children: "下载封面" })
            ] }) })
          ] }),
          showJob && /* @__PURE__ */ createVNode2(ProfileJobModalApp, { downloadManager, onClose: () => setShowJob(false) })
        ] });
      }, "FloatingPanelApp");
    }
  });

  // src/ui/FloatingPanel.tsx
  var PANEL_HIDE_STYLE_ID, PANEL_HIDE_CSS, _FloatingPanel, FloatingPanel;
  var init_FloatingPanel = __esm({
    "src/ui/FloatingPanel.tsx"() {
      "use strict";
      init_src();
      init_FloatingPanelUI();
      init_src3();
      PANEL_HIDE_STYLE_ID = "dy-dl-floating-panel-hide-style";
      PANEL_HIDE_CSS = "body:has(#sliderVideo video) #dy-dl-floating-panel { display: none; }";
      _FloatingPanel = class _FloatingPanel {
        constructor() {
          this.root = null;
          this.mounted = false;
        }
        // 挂载浮动面板到 DOM
        mount({ dataService, downloadManager, onOpenSettings }) {
          this.injectVisibilityStyle();
          this.root = document.createElement("div");
          this.root.id = "dy-dl-floating-panel";
          document.body.appendChild(this.root);
          this.mounted = true;
          try {
            render(/* @__PURE__ */ createVNode2(FloatingPanelApp, { dataService, downloadManager, onOpenSettings }), this.root);
          } catch (e) {
            console.error("[dy-dl] FloatingPanelUI 加载失败", e);
          }
        }
        // 注入面板隐藏规则，重复挂载时不会叠加
        injectVisibilityStyle() {
          if (document.getElementById(PANEL_HIDE_STYLE_ID)) return;
          const style = document.createElement("style");
          style.id = PANEL_HIDE_STYLE_ID;
          style.textContent = PANEL_HIDE_CSS;
          document.head.appendChild(style);
        }
        // 卸载浮动面板
        unmount() {
          if (this.root && this.mounted) {
            render(null, this.root);
            this.root.remove();
            this.root = null;
            this.mounted = false;
          }
        }
      };
      __name(_FloatingPanel, "FloatingPanel");
      FloatingPanel = _FloatingPanel;
    }
  });

  // src/core/download/ProfileDownloadState.ts
  function getProfileStateDB() {
    if (!dbPromise) {
      dbPromise = new Promise((resolve, reject) => {
        try {
          const request2 = indexedDB.open(DB_NAME2, DB_VERSION);
          request2.onupgradeneeded = () => {
            const db = request2.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
              db.createObjectStore(STORE_NAME, { keyPath: "profileKey" });
            }
          };
          request2.onsuccess = () => resolve(request2.result);
          request2.onerror = () => {
            dbPromise = null;
            reject(request2.error);
          };
          request2.onblocked = () => {
            dbPromise = null;
            reject(new Error("IndexedDB blocked"));
          };
        } catch (error) {
          dbPromise = null;
          reject(error);
        }
      });
    }
    return dbPromise;
  }
  function requestResult(request2) {
    return new Promise((resolve, reject) => {
      request2.onsuccess = () => resolve(request2.result);
      request2.onerror = () => reject(request2.error);
    });
  }
  function transactionComplete(transaction) {
    return new Promise((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  }
  var DB_NAME2, DB_VERSION, STORE_NAME, MAX_STORED_PROFILE_STATES, PROFILE_STATE_TTL_MS, dbPromise, _ProfileDownloadState, ProfileDownloadState;
  var init_ProfileDownloadState = __esm({
    "src/core/download/ProfileDownloadState.ts"() {
      "use strict";
      init_ArchiveHistory();
      DB_NAME2 = "dy-dl-profile-download-state";
      DB_VERSION = 1;
      STORE_NAME = "profile-download-state";
      MAX_STORED_PROFILE_STATES = 30;
      PROFILE_STATE_TTL_MS = 90 * 24 * 60 * 60 * 1e3;
      dbPromise = null;
      __name(getProfileStateDB, "getProfileStateDB");
      __name(requestResult, "requestResult");
      __name(transactionComplete, "transactionComplete");
      _ProfileDownloadState = class _ProfileDownloadState {
        static _storage_key(profileKey) {
          return `${this.STORAGE_PREFIX}${profileKey}`;
        }
        // Type preferences survive a task reset and are independent of an in-flight cover download.
        static selection(profileKey) {
          try {
            return parseContentSelection(localStorage.getItem("dy-dl:profile-content:" + profileKey));
          } catch {
            return "all";
          }
        }
        static rememberSelection(profileKey, value) {
          const key2 = "dy-dl:profile-content:" + profileKey;
          try {
            if (value === "all") localStorage.removeItem(key2);
            else localStorage.setItem(key2, value);
          } catch {
            console.warn("[dy-dl]无法保存当前页面的下载类型，仅本次有效。");
          }
        }
        static create_default(profile = {}) {
          return {
            version: 1,
            profileKey: profile.profileKey || "",
            secUid: profile.secUid || "",
            profileName: profile.profileName || "",
            tabKey: profile.tabKey || "post",
            status: "idle",
            createdAt: Date.now(),
            updatedAt: Date.now(),
            lastRunAt: 0,
            completedAt: 0,
            knownIds: [],
            downloadedIds: [],
            failedItems: {},
            coverDownloadedIds: [],
            coverFailedItems: {}
          };
        }
        static async load(profileKey, profile = {}) {
          try {
            const db = await getProfileStateDB();
            const transaction = db.transaction(STORE_NAME, "readonly");
            const stored = await requestResult(transaction.objectStore(STORE_NAME).get(profileKey));
            if (stored) {
              this._remove_legacy(profileKey);
              return this._normalize(stored, profile, profileKey);
            }
            const legacy = this._read_legacy(profileKey);
            if (legacy) {
              const state = this._normalize(legacy, profile, profileKey);
              await this.save(profileKey, state);
              return state;
            }
            return this.create_default({ ...profile, profileKey });
          } catch (error) {
            console.error("[dy-dl]加载作者下载状态失败", error);
            const legacy = this._read_legacy(profileKey);
            if (legacy) return this._normalize(legacy, profile, profileKey);
            return this.create_default({ ...profile, profileKey });
          }
        }
        static async save(profileKey, state) {
          const nextState = { ...state, updatedAt: Date.now() };
          try {
            const db = await getProfileStateDB();
            const transaction = db.transaction(STORE_NAME, "readwrite");
            transaction.objectStore(STORE_NAME).put(nextState);
            await transactionComplete(transaction);
            this._remove_legacy(profileKey);
          } catch (error) {
            console.error("[dy-dl]保存作者下载状态到 IndexedDB 失败", error);
          }
          return nextState;
        }
        static async reset(profileKey) {
          try {
            const db = await getProfileStateDB();
            const transaction = db.transaction(STORE_NAME, "readwrite");
            transaction.objectStore(STORE_NAME).delete(profileKey);
            await transactionComplete(transaction);
          } catch (error) {
            console.error("[dy-dl]删除作者下载状态失败", error);
          }
          this._remove_legacy(profileKey);
        }
        static async downloadMarks() {
          const content = /* @__PURE__ */ new Set();
          const cover = /* @__PURE__ */ new Set();
          const addMarks = /* @__PURE__ */ __name((state) => {
            if (Array.isArray(state.downloadedIds)) state.downloadedIds.forEach((id) => content.add(id));
            if (Array.isArray(state.coverDownloadedIds)) state.coverDownloadedIds.forEach((id) => cover.add(id));
          }, "addMarks");
          try {
            const db = await getProfileStateDB();
            const records = await requestResult(db.transaction(STORE_NAME).objectStore(STORE_NAME).getAll());
            records.forEach(addMarks);
          } catch (error) {
            console.warn("[dy-dl]读取旧批量下载标记失败", error);
          }
          for (let index = 0; index < localStorage.length; index++) {
            const key2 = localStorage.key(index);
            if (!key2?.startsWith(this.STORAGE_PREFIX)) continue;
            const state = this._read_legacy(key2.slice(this.STORAGE_PREFIX.length));
            if (state) addMarks(state);
          }
          return { content, cover };
        }
        static async pruneOldStates() {
          try {
            const db = await getProfileStateDB();
            const readTransaction = db.transaction(STORE_NAME, "readonly");
            const records = await requestResult(readTransaction.objectStore(STORE_NAME).getAll());
            const cutoff = Date.now() - PROFILE_STATE_TTL_MS;
            const toDelete = /* @__PURE__ */ new Set();
            for (const state of records) {
              if (!state.updatedAt || state.updatedAt < cutoff) toDelete.add(state.profileKey);
            }
            const active = records.filter((state) => state.updatedAt && state.updatedAt >= cutoff).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
            for (const state of active.slice(MAX_STORED_PROFILE_STATES)) toDelete.add(state.profileKey);
            if (toDelete.size === 0) return;
            const writeTransaction = db.transaction(STORE_NAME, "readwrite");
            const store = writeTransaction.objectStore(STORE_NAME);
            for (const profileKey of toDelete) store.delete(profileKey);
            await transactionComplete(writeTransaction);
            console.info(`[dy-dl]清理作者下载状态 ${toDelete.size} 条`);
          } catch (error) {
            console.error("[dy-dl]清理作者下载状态失败", error);
          }
        }
        static async migrateLegacyStorage() {
          try {
            const legacyKeys = [];
            for (let i = 0; i < localStorage.length; i++) {
              const key2 = localStorage.key(i);
              if (key2 && key2.startsWith(this.STORAGE_PREFIX)) legacyKeys.push(key2);
            }
            if (legacyKeys.length === 0) return;
            const db = await getProfileStateDB();
            const readTransaction = db.transaction(STORE_NAME, "readonly");
            const storedRecords = await requestResult(readTransaction.objectStore(STORE_NAME).getAll());
            const storedByKey = new Map(storedRecords.map((state) => [state.profileKey, state]));
            const statesToPut = [];
            for (const key2 of legacyKeys) {
              const raw = localStorage.getItem(key2);
              if (!raw) continue;
              let parsed;
              try {
                parsed = JSON.parse(raw);
              } catch {
                continue;
              }
              const profileKey = key2.slice(this.STORAGE_PREFIX.length);
              const state = this._normalize(parsed, {}, profileKey);
              if (!parsed?.updatedAt) state.updatedAt = 0;
              const stored = storedByKey.get(profileKey);
              if (!stored || (stored.updatedAt || 0) < (state.updatedAt || 0)) statesToPut.push(state);
            }
            if (statesToPut.length > 0) {
              const writeTransaction = db.transaction(STORE_NAME, "readwrite");
              const store = writeTransaction.objectStore(STORE_NAME);
              for (const state of statesToPut) store.put(state);
              await transactionComplete(writeTransaction);
            }
            for (const key2 of legacyKeys) localStorage.removeItem(key2);
          } catch (error) {
            console.error("[dy-dl]迁移旧作者下载状态失败", error);
          }
        }
        static _normalize(parsed, profile, profileKey) {
          const source2 = parsed && typeof parsed === "object" ? parsed : {};
          return {
            ...this.create_default({ ...profile, profileKey }),
            ...source2,
            profileKey,
            secUid: profile.secUid || source2.secUid || "",
            profileName: profile.profileName || source2.profileName || "",
            tabKey: profile.tabKey || source2.tabKey || "post",
            activeContentSelection: parseContentSelection(source2.activeContentSelection),
            knownIds: Array.isArray(source2.knownIds) ? source2.knownIds : [],
            downloadedIds: Array.isArray(source2.downloadedIds) ? source2.downloadedIds : [],
            failedItems: source2.failedItems && typeof source2.failedItems === "object" ? source2.failedItems : {},
            coverDownloadedIds: Array.isArray(source2.coverDownloadedIds) ? source2.coverDownloadedIds : [],
            coverFailedItems: source2.coverFailedItems && typeof source2.coverFailedItems === "object" ? source2.coverFailedItems : {}
          };
        }
        static _read_legacy(profileKey) {
          try {
            const raw = localStorage.getItem(this._storage_key(profileKey));
            if (!raw) return null;
            return JSON.parse(raw);
          } catch (error) {
            console.error("[dy-dl]读取旧作者下载状态失败", error);
            return null;
          }
        }
        static _remove_legacy(profileKey) {
          try {
            localStorage.removeItem(this._storage_key(profileKey));
          } catch {
          }
        }
      };
      __name(_ProfileDownloadState, "ProfileDownloadState");
      _ProfileDownloadState.STORAGE_PREFIX = "__douyin-dl-profile-state__:";
      ProfileDownloadState = _ProfileDownloadState;
    }
  });

  // src/core/download/WorkDownloadStatus.ts
  async function readWorkDownloadStatuses(mediaById) {
    const ids = [...mediaById.keys()].filter(validWorkId);
    if (!ids.length) return /* @__PURE__ */ new Map();
    const [archive, legacy] = await Promise.all([
      archiveHistory.forWorks(ids).catch((error) => {
        console.warn("[dy-dl]读取本地归档记录失败", error);
        return [];
      }),
      ProfileDownloadState.downloadMarks()
    ]);
    const recent = DownloadHistory.get();
    if (Array.isArray(recent)) {
      for (const entry of recent) {
        const id = entry?.media?.awemeId || entry?.id;
        if (validWorkId(id)) legacy.content.add(id);
      }
    }
    const statuses = /* @__PURE__ */ new Map();
    const archiveById = new Map(archive.map((entry) => [entry.workId, entry]));
    for (const [workId, media] of mediaById) {
      const { records = [], browserContent, browserCover } = archiveById.get(workId) ?? {};
      const expected = contentParts(media).map(partKey);
      const isAlbum = Array.isArray(media.images) && media.images.length > 0;
      const saved = /* @__PURE__ */ new Set();
      let cover = Boolean(browserCover) || legacy.cover.has(workId);
      for (const record of records) {
        if (record.kind === "cover") {
          cover = true;
          continue;
        }
        saved.add(partKey(record));
      }
      const article = isArticle(media);
      const knownContent = article || isAlbum || Boolean(media.video);
      const content = knownContent && (browserContent === expected.join(",") || expected.every((part) => saved.has(part)) || !article && !isAlbum && legacy.content.has(workId));
      statuses.set(workId, { content, cover });
    }
    return statuses;
  }
  var init_WorkDownloadStatus = __esm({
    "src/core/download/WorkDownloadStatus.ts"() {
      "use strict";
      init_Article();
      init_ArchiveHistory();
      init_DownloadHistory();
      init_ProfileDownloadState();
      __name(readWorkDownloadStatuses, "readWorkDownloadStatuses");
    }
  });

  // src/utils/performance.ts
  function throttle(func, limit) {
    let inThrottle = false;
    return function(...args) {
      if (!inThrottle) {
        func.apply(this, args);
        inThrottle = true;
        setTimeout(() => inThrottle = false, limit);
      }
    };
  }
  var init_performance = __esm({
    "src/utils/performance.ts"() {
      "use strict";
      __name(throttle, "throttle");
    }
  });

  // src/handlers/profile/ProfileDownloadManager.ts
  var _ProfileDownloadManager, ProfileDownloadManager;
  var init_ProfileDownloadManager = __esm({
    "src/handlers/profile/ProfileDownloadManager.ts"() {
      "use strict";
      init_Article();
      init_ArticleDownload();
      init_Emitter();
      init_BatchArchive();
      init_ArchivePathTemplate();
      init_ArchiveBackup();
      init_AuthorRegister();
      init_ArchiveHistory();
      init_ProfileDownloadState();
      init_WorkDownloadStatus();
      init_performance();
      init_PublicationRange();
      _ProfileDownloadManager = class _ProfileDownloadManager extends Emitter {
        constructor({ mediaHandler: mediaHandler2, dataService, collection }) {
          super();
          this.destination = batchDestination;
          this.jobState = null;
          this.jobRunning = false;
          this.jobStopRequested = false;
          this.jobEndRequested = false;
          this.jobLog = [];
          this.currentDownloadType = "content";
          this.contentSelection = "all";
          this.runningContentSelection = "all";
          /** 本次任务并发数，不写入全局配置 */
          this._concurrency = 1;
          /** 本次任务的方块状态，不持久化 */
          this._itemStatus = {};
          /** 选中的媒体 */
          this.selectedIds = /* @__PURE__ */ new Set();
          this.publicationRange = { from: "", to: "" };
          this.collect_timer = null;
          this._loadPromise = null;
          this._loadProfileKey = "";
          this._saveQueue = Promise.resolve();
          this.downloadStatuses = /* @__PURE__ */ new Map();
          this._storageInit = ProfileDownloadState.migrateLegacyStorage().then(() => ProfileDownloadState.pruneOldStates());
          this.mediaHandler = mediaHandler2;
          this.dataService = dataService;
          this.collection = collection;
          if (collection) return;
          const collect = throttle(this.collect.bind(this), 1e3);
          this.collect_timer = setInterval(collect, 5 * 1e3);
          window.addEventListener("wheel", collect, { passive: false });
        }
        context() {
          if (!this.collection) return this.dataService.getProfileContext();
          const { mixId, name } = this.collection;
          return { profileKey: "mix:" + mixId, secUid: "", tabKey: "mix", profileName: name };
        }
        async collect() {
          if (!this.collection && !this.dataService.isProfilePage()) return;
          await this._ensureJobState();
          if (!this.jobState) return;
          if (!this.collection && this.jobRunning && this.context()?.profileKey !== this.jobState.profileKey) return;
          const state = this.jobState;
          const prev = this.jobState.knownIds.length || 0;
          const mediaList = this.collection ? [...this.dataService.feedMediaCache.values()] : this.dataService.collectCurrentFeedMedia();
          if (!this.collection) await observeVisitedAuthor(mediaList);
          if (this.jobState !== state) return;
          this.mergeMediaIntoState(mediaList);
          const changed = this.jobState.knownIds.length - prev;
          if (changed) this.emit("stateChanged", this);
          await this.refreshDownloadStatuses();
        }
        async refreshDownloadStatuses() {
          if (this.statusRefresh) await this.statusRefresh;
          const state = this.jobState;
          if (!state) return;
          if (this.statusRefresh) return this.statusRefresh;
          const mediaById = /* @__PURE__ */ new Map();
          for (const id of state.knownIds) {
            const media = this.dataService.feedMediaCache.get(id);
            if (media) mediaById.set(id, media);
          }
          const refresh = readWorkDownloadStatuses(mediaById).then((statuses) => {
            if (this.jobState !== state) return;
            const changed = statuses.size !== this.downloadStatuses.size || [...statuses].some(([id, value]) => {
              const previous = this.downloadStatuses.get(id);
              return previous?.content !== value.content || previous?.cover !== value.cover;
            });
            this.downloadStatuses = statuses;
            if (changed) this.emit("stateChanged", this);
          }).catch((error) => console.warn("[dy-dl]读取作品下载状态失败", error)).finally(() => {
            this.statusRefresh = void 0;
          });
          this.statusRefresh = refresh;
          return refresh;
        }
        // 确保 jobState 与当前页面 profile 匹配
        async _ensureJobState(profile) {
          const context = profile || this.context();
          if (!context) {
            if (!this.jobRunning) {
              this.jobState = null;
              this._clearSessionState();
            }
            return null;
          }
          const needLoad = !this.jobState || !this.jobRunning && this.jobState.profileKey !== context.profileKey;
          if (!needLoad) return this.jobState;
          if (this._loadProfileKey === context.profileKey && this._loadPromise) {
            return this._loadPromise;
          }
          this._clearSessionState();
          this.jobState = null;
          const loadProfileKey = context.profileKey;
          if (!this.collection) this.contentSelection = ProfileDownloadState.selection(loadProfileKey);
          this._loadProfileKey = loadProfileKey;
          const load = this._storageInit.then(() => ProfileDownloadState.load(loadProfileKey, context)).then((state) => {
            if (this._loadProfileKey === loadProfileKey) {
              if (!this.collection) state.knownIds = [];
              this.jobState = state;
              if (state.status === "paused") this.contentSelection = state.activeContentSelection ?? "all";
            }
            return state;
          }).catch((error) => {
            console.error("[dy-dl]加载作者下载状态失败", error);
            if (this._loadProfileKey === loadProfileKey) this.jobState = ProfileDownloadState.create_default(context);
            return this.jobState;
          }).finally(() => {
            if (this._loadProfileKey === loadProfileKey) {
              this._loadPromise = null;
              this._loadProfileKey = "";
            }
            this.emit("stateChanged", this);
          });
          this._loadPromise = load;
          return load;
        }
        /** 页面跳转后同步当前会话状态 */
        async syncPageState() {
          if (this.dataService.isProfilePage()) await this.collect();
          else {
            await observeVisitedAuthor([]);
            await this._ensureJobState();
          }
          this.emit("stateChanged", this);
        }
        _clearSessionState() {
          this.contentSelection = "all";
          this.pausedArchive = void 0;
          this.jobLog = [];
          this.selectedIds.clear();
          this.publicationRange = { from: "", to: "" };
          this._itemStatus = {};
          this.currentDownloadType = "content";
          this._concurrency = 1;
        }
        _saveJobState() {
          if (!this.jobState?.profileKey) return Promise.resolve(this.jobState);
          const profileKey = this.jobState.profileKey;
          const run = this._saveQueue.then(async () => {
            await this._storageInit;
            const state = this.jobState;
            if (!state?.profileKey || state.profileKey !== profileKey) return state;
            return ProfileDownloadState.save(profileKey, state);
          });
          this._saveQueue = run.then(
            () => void 0,
            () => void 0
          );
          return run;
        }
        _push_log(status, message) {
          this.jobLog.push({
            time: Date.now(),
            type: this.currentDownloadType,
            status,
            message
          });
          if (this.jobLog.length > 200) this.jobLog.splice(0, this.jobLog.length - 200);
          this.emit("jobLog", this.jobLog.slice());
        }
        mergeMediaIntoState(mediaList) {
          if (!this.jobState) return;
          const knownIds = new Set(this.jobState.knownIds || []);
          mediaList.forEach((media) => {
            if (media?.awemeId) knownIds.add(media.awemeId);
          });
          this.jobState.knownIds = Array.from(knownIds);
        }
        markDownloaded(media, downloadType = "content") {
          if (!this.jobState || !media?.awemeId) return;
          if (downloadType === "cover") {
            const downloadedIds = new Set(this.jobState.coverDownloadedIds || []);
            downloadedIds.add(media.awemeId);
            this.jobState.coverDownloadedIds = Array.from(downloadedIds);
            if (this.jobState.coverFailedItems?.[media.awemeId]) delete this.jobState.coverFailedItems[media.awemeId];
          } else {
            const downloadedIds = new Set(this.jobState.downloadedIds || []);
            downloadedIds.add(media.awemeId);
            this.jobState.downloadedIds = Array.from(downloadedIds);
            if (this.jobState.failedItems?.[media.awemeId]) delete this.jobState.failedItems[media.awemeId];
          }
        }
        markFailed(media, reason = "unknown", downloadType = "content", message = reason) {
          if (!this.jobState || !media?.awemeId) return;
          if (downloadType === "cover") {
            const prev = this.jobState.coverFailedItems?.[media.awemeId] || {};
            this.jobState.coverFailedItems = this.jobState.coverFailedItems || {};
            this.jobState.coverFailedItems[media.awemeId] = {
              count: Number(prev.count || 0) + 1,
              reason,
              message: message || reason,
              updatedAt: Date.now(),
              desc: media.desc || prev.desc || ""
            };
          } else {
            const prev = this.jobState.failedItems?.[media.awemeId] || {};
            this.jobState.failedItems = this.jobState.failedItems || {};
            this.jobState.failedItems[media.awemeId] = {
              count: Number(prev.count || 0) + 1,
              reason,
              message: message || reason,
              updatedAt: Date.now(),
              desc: media.desc || prev.desc || ""
            };
          }
        }
        setPublicationRange(range) {
          if (this.jobRunning) return;
          this.publicationRange = range;
          if (!invalidPublicationRange(range)) {
            for (const id of this.selectedIds) {
              if (!this._matchesPublication(id)) this.selectedIds.delete(id);
            }
          }
          this.emit("stateChanged", this);
        }
        _matchesPublication(id) {
          return matchesPublicationRange(this.dataService.feedMediaCache.get(id)?.createTime, this.publicationRange);
        }
        markSelect(awemeId, selected) {
          if (selected && !this._matchesPublication(awemeId)) return;
          const changed = selected ? !this.selectedIds.has(awemeId) : this.selectedIds.has(awemeId);
          if (selected) this.selectedIds.add(awemeId);
          else this.selectedIds.delete(awemeId);
          if (changed) this.emit("stateChanged", this, awemeId);
        }
        markSelectMany(ids, selected) {
          let changed = false;
          for (const awemeId of ids) {
            const has = this.selectedIds.has(awemeId);
            if (selected && !has && this._matchesPublication(awemeId)) {
              this.selectedIds.add(awemeId);
              changed = true;
            } else if (!selected && has) {
              this.selectedIds.delete(awemeId);
              changed = true;
            }
          }
          if (changed) this.emit("stateChanged", this);
        }
        markSelectAll(selected) {
          if (!selected) this.selectedIds.clear();
          else
            this.jobState?.knownIds?.forEach((id) => {
              if (this._matchesPublication(id)) this.selectedIds.add(id);
            });
          this.emit("stateChanged", this);
        }
        isSelectAll() {
          const known = this.jobState?.knownIds;
          if (!known) return false;
          const eligible = this.publicationRange.from || this.publicationRange.to ? known.filter((id) => this._matchesPublication(id)) : known;
          return eligible.length > 0 && eligible.every((id) => this.selectedIds.has(id));
        }
        _isFeedSelected(awemeId) {
          return this.selectedIds.has(awemeId);
        }
        getFeedCardStatus(awemeId) {
          const running = this._itemStatus[awemeId] === "running";
          const downloaded = this.downloadStatuses.get(awemeId);
          return {
            selected: this.selectedIds.has(awemeId),
            contentDownloaded: downloaded?.content || false,
            coverDownloaded: downloaded?.cover || false,
            failed: !downloaded?.content && Boolean(this.jobState?.failedItems?.[awemeId]),
            coverFailed: !downloaded?.cover && Boolean(this.jobState?.coverFailedItems?.[awemeId]),
            running,
            runningType: running ? this.currentDownloadType : null
          };
        }
        getCounts() {
          let downloaded = 0;
          let coverDownloaded = 0;
          let failed = 0;
          let coverFailed = 0;
          for (const id of this.jobState?.knownIds || []) {
            const status = this.getFeedCardStatus(id);
            if (status.contentDownloaded) downloaded++;
            if (status.coverDownloaded) coverDownloaded++;
            if (status.failed) failed++;
            if (status.coverFailed) coverFailed++;
          }
          return {
            known: this.jobState?.knownIds?.length || 0,
            downloaded,
            failed,
            coverDownloaded,
            coverFailed,
            selected: this.selectedIds.size,
            matching: this.contentSelection === "all" ? this.selectedIds.size : [...this.selectedIds].filter((id) => {
              const media = this.dataService.feedMediaCache.get(id);
              return media && matchesContent(media, this.contentSelection);
            }).length,
            is_selected_all: this.isSelectAll()
          };
        }
        _normalizeConcurrency(value) {
          const raw = Number(value);
          const next = Number.isFinite(raw) ? Math.floor(raw) : 1;
          return Math.min(Math.max(next, 1), 5);
        }
        _deriveItemStatuses() {
          const statuses = {};
          if (!this.jobState) return statuses;
          const isCover = this.currentDownloadType === "cover";
          this.selectedIds.forEach((id) => {
            const media = this.dataService.feedMediaCache.get(id);
            if (!isCover && this.contentSelection !== "all" && (!media || !matchesContent(media, this.contentSelection))) return;
            const status = this.getFeedCardStatus(id);
            if (isCover ? status.coverFailed : status.failed) statuses[id] = "failed";
            else if (isCover ? status.coverDownloaded : status.contentDownloaded) statuses[id] = "success";
            else statuses[id] = "pending";
          });
          return statuses;
        }
        getSnapshot(profileNameFallback = "当前作者主页") {
          if (!this.jobState) void this._ensureJobState();
          const profileName = this.jobState?.profileName || !this.jobRunning && this.context()?.profileName || profileNameFallback;
          const statusLabel = this.jobRunning ? this.jobStopRequested ? this.jobEndRequested ? "结束中..." : "暂停中..." : "进行中" : this.jobState?.status === "completed" ? "已完成" : this.jobState?.status === "paused" ? "已暂停" : this.jobState?.status === "idle" ? "已结束" : "待开始";
          const counts = this.getCounts();
          const itemStatuses = Object.keys(this._itemStatus).length > 0 ? this._itemStatus : this._deriveItemStatuses();
          return {
            jobRunning: this.jobRunning,
            jobStopRequested: this.jobStopRequested,
            jobStatus: this.jobState?.status || "idle",
            profileName,
            statusLabel,
            counts,
            publicationRange: { ...this.publicationRange },
            jobLog: this.jobLog.slice(),
            downloadType: this.currentDownloadType,
            contentSelection: this.contentSelection,
            concurrency: this._concurrency,
            itemStatuses: { ...itemStatuses }
          };
        }
        // 重置状态
        async resetState() {
          const profile = this.context();
          if (!profile) return false;
          if (this.jobRunning) await this.endJob();
          await this._storageInit;
          await this._saveQueue;
          this.jobLog = [];
          await ProfileDownloadState.reset(profile.profileKey);
          this.currentDownloadType = "content";
          this._concurrency = 1;
          this._itemStatus = {};
          this.jobState = ProfileDownloadState.create_default(profile);
          this.publicationRange = { from: "", to: "" };
          this._loadPromise = null;
          this._loadProfileKey = "";
          await this.collect();
          this.emit("stateChanged", this);
          return true;
        }
        // 暂停当前下载，循环会在当前项结束后停止
        async pauseJob() {
          if (!this.jobRunning || this.jobStopRequested) return;
          this.jobStopRequested = true;
          if (this.jobState?.profileKey) {
            this.jobState.status = "paused";
            await this._saveJobState();
          }
          this._push_log("info", "已暂停");
          this.emit("jobPaused");
          this.emit("stateChanged", this);
        }
        setContentSelection(selection) {
          if (this.jobRunning || this.jobState?.status === "paused" || this.collection) return;
          const key2 = this.context()?.profileKey;
          if (!key2) return;
          this.contentSelection = selection;
          this._itemStatus = {};
          this.currentDownloadType = "content";
          ProfileDownloadState.rememberSelection(key2, selection);
          this.emit("stateChanged", this);
        }
        // 继续上次暂停的下载
        resumeJob() {
          if (this.jobRunning) return;
          if (this.jobState?.status !== "paused") return;
          return this.startJob(this.currentDownloadType, this._concurrency, true);
        }
        // 结束当前下载阶段，回到选择阶段
        async endJob() {
          this.pausedArchive = void 0;
          if (this.jobRunning) this.jobStopRequested = true;
          this.jobEndRequested = true;
          if (this.jobState?.profileKey) {
            this.jobState.status = "idle";
            await this._saveJobState();
          }
          this._push_log("info", "已结束");
          this.emit("jobEnded");
          this.emit("stateChanged", this);
        }
        // 启动下载循环（由外部调用，这里只做前置准备）
        async startJob(downloadType = this.currentDownloadType, concurrency = 1, resume = false) {
          if (!this.collection && !this.dataService.isProfilePage()) throw new Error("请在作者主页中使用全量下载。");
          await this._ensureJobState();
          if (this.jobRunning) return;
          if (invalidPublicationRange(this.publicationRange)) throw new Error("开始日期不能晚于结束日期。");
          if (this.mediaHandler.downloading) throw new Error("当前已有下载任务在进行中。");
          const releaseLock = this.mediaHandler._flag_start_download();
          const resuming = resume && this.jobState?.status === "paused" && downloadType === this.currentDownloadType;
          if (!resuming) this.jobLog = [];
          this.currentDownloadType = downloadType;
          this.runningContentSelection = resuming ? this.jobState?.activeContentSelection ?? "all" : downloadType === "content" ? this.contentSelection : "all";
          this._concurrency = this._normalizeConcurrency(concurrency);
          this.jobRunning = true;
          this.jobStopRequested = false;
          this.jobEndRequested = false;
          this.emit("stateChanged", this);
          try {
            const pinned = this.collection && resuming;
            const destination = pinned ? this.pausedArchive : await this.destination.batch(this.collection ? false : this.destination.forceNextBatch, this.collection).catch((error) => {
              if (this.collection || !(error instanceof ArchiveSettingsUnavailable)) throw error;
              return confirm(error.message + "是否仅对本批使用原下载方式？") ? void 0 : false;
            });
            if (destination === false) return;
            const prior = this.pausedArchive;
            const currentReference = destination?.lookup.reference;
            const previousReference = prior?.lookup.reference;
            const sameReference = currentReference && previousReference ? await currentReference.isSameEntry(previousReference) : currentReference === previousReference;
            const sameDestination = destination && destination.directory.id === prior?.directory.id && destination.template === prior.template && sameReference;
            const archive = resuming && sameDestination ? this.pausedArchive : destination;
            const lookup = archive ? void 0 : await this.destination.ordinaryLookup();
            if (!resuming || !this.collection && (prior || archive)) this._itemStatus = {};
            this.pausedArchive = archive;
            if (!this.collection) this.destination.forceNextBatch = false;
            this.emit("jobStarted");
            this._push_log("info", resuming ? "继续下载" : "开始下载");
            if (resuming) this.emit("jobResumed");
            try {
              await this._runDownloadLoop({ archive, lookup });
            } finally {
              if (archive) {
                const message = await backupArchiveAfterBatch();
                if (message) this._push_log("info", message);
              }
            }
          } finally {
            if (this.jobState?.status !== "paused") this.pausedArchive = void 0;
            this.jobRunning = false;
            this.jobStopRequested = false;
            this.jobEndRequested = false;
            releaseLock();
            this.emit("stateChanged", this);
          }
        }
        async _runDownloadLoop(storage) {
          const verifiesFiles = Boolean(storage.archive || storage.lookup);
          const profile = this.context();
          if (!profile) throw new Error("无法获取作者信息。");
          await this._ensureJobState(profile);
          if (!this.jobState) return;
          this.jobState.status = "running";
          this.jobState.activeContentSelection = this.runningContentSelection;
          this.jobState.lastRunAt = Date.now();
          this.jobState.completedAt = 0;
          await this._saveJobState();
          this.emit("stateChanged", this);
          const downloadType = this.currentDownloadType;
          const downloadedIds = downloadType === "cover" ? this.jobState.coverDownloadedIds || [] : this.jobState.downloadedIds || [];
          const failedItems = downloadType === "cover" ? this.jobState.coverFailedItems || {} : this.jobState.failedItems || {};
          const downloadedSet = new Set(downloadedIds);
          const failedSet = new Set(Object.keys(failedItems));
          const selection = this.runningContentSelection;
          const selectedIdsArray = [...this.selectedIds].filter((id) => {
            if (this.collection && !this.collection.order.has(id)) return false;
            if (!this._matchesPublication(id)) return false;
            const media = this.dataService.feedMediaCache.get(id);
            return selection === "all" || media && matchesContent(media, selection);
          });
          if (!verifiesFiles) await this.refreshDownloadStatuses();
          const candidates = selectedIdsArray.filter((id) => this._itemStatus[id] !== "success");
          const pendingIds = verifiesFiles ? candidates : candidates.filter((id) => {
            if (!downloadedSet.has(id) || failedSet.has(id)) return true;
            const work = this.dataService.feedMediaCache.get(id);
            if (downloadType === "content" && isArticle(work)) return !this.downloadStatuses.get(id)?.content;
            const images = work?.images;
            return downloadType === "content" && Array.isArray(images) && images.length > 0 && !this.downloadStatuses.get(id)?.content;
          });
          const pending = new Set(pendingIds);
          this._itemStatus = Object.fromEntries(selectedIdsArray.map((id) => [id, pending.has(id) ? "pending" : "success"]));
          this.emit("stateChanged", this);
          if (pendingIds.length === 0) {
            this.jobState.status = this.jobEndRequested ? "idle" : "completed";
            if (this.jobState.status === "completed") this.jobState.completedAt = Date.now();
            await this._saveJobState();
            if (this.jobState.status === "completed") {
              this._push_log("info", selectedIdsArray.length === 0 && selection !== "all" ? "没有符合所选媒体类型的作品" : "没有待下载项，任务完成");
              this.emit("jobCompleted");
            }
            this.emit("stateChanged", this);
            return;
          }
          const concurrency = this._concurrency;
          this._push_log("info", `并发数：${concurrency}`);
          if (!storage.archive && downloadType === "content" && pendingIds.some((id) => isArticle(this.dataService.feedMediaCache.get(id)))) {
            storage.articles = { files: /* @__PURE__ */ new Map(), ids: [] };
          }
          await this._runConcurrentWorkers(pendingIds, downloadType, concurrency, storage);
          if (storage.articles?.ids.length) {
            const { ids, files } = storage.articles;
            try {
              await publishArticles(files, ids, this.mediaHandler.downloader);
              for (const awemeId of ids) {
                this._itemStatus[awemeId] = "success";
                this.markDownloaded({ awemeId }, downloadType);
              }
              this._push_log("success", "已交给浏览器保存 " + ids.length + " 篇文章的 ZIP");
            } catch {
              const message = "文章打包失败，请缩小批次后重试。";
              for (const awemeId of ids) {
                this._itemStatus[awemeId] = "failed";
                this.markFailed({ awemeId }, "article_zip_failed", downloadType, message);
              }
              this._push_log("failed", message);
            }
          }
          await this.refreshDownloadStatuses();
          if (!this.jobState) return;
          if (this.jobStopRequested) {
            this.jobState.status = this.jobEndRequested ? "idle" : "paused";
            await this._saveJobState();
            this.emit("stateChanged", this);
            return;
          }
          this.jobState.status = this.jobEndRequested ? "idle" : "completed";
          if (this.jobState.status === "completed") this.jobState.completedAt = Date.now();
          await this._saveJobState();
          if (this.jobState.status === "completed") {
            this._push_log("info", pendingIds.some((id) => this._itemStatus[id] === "failed") ? "批次结束，仍有失败项，可重新选择后重试。" : "下载完成");
            this.emit("jobCompleted");
          }
          this.emit("stateChanged", this);
        }
        async _downloadOne(awemeId, downloadType, storage) {
          if (this.jobStopRequested) return;
          const media = this.dataService.feedMediaCache.get(awemeId);
          if (!media) {
            const fakeMedia = { awemeId, desc: "未缓存" };
            this._itemStatus[awemeId] = "failed";
            this._push_log("failed", "缓存中未找到作品，已标记失败");
            this.markFailed(fakeMedia, "cache_miss", downloadType, "缓存中未找到作品");
            await this._saveJobState();
            this.emit("stateChanged", this);
            return;
          }
          this._itemStatus[awemeId] = "running";
          this.emit("stateChanged", this);
          this._push_log("running", "开始下载");
          const result = await this._downloadMedia(media, downloadType, storage);
          const reason = result?.reason || (downloadType === "cover" ? "cover_download_failed" : "download_failed");
          const errorMessage = result?.message || reason;
          if (result?.ok && storage.articles && isArticle(media)) {
            storage.articles.ids.push(awemeId);
            this._push_log("info", "文章已整理，等待批量打包。");
          } else if (result?.ok) {
            this._itemStatus[awemeId] = "success";
            if (downloadType === "cover" || this.runningContentSelection === "all" || this.runningContentSelection === "album" || contentParts(media).every(({ kind }) => kind === this.runningContentSelection)) {
              this.markDownloaded(media, downloadType);
            }
            this._push_log("success", "下载成功");
          } else {
            this._itemStatus[awemeId] = "failed";
            this.markFailed(media, reason, downloadType, errorMessage);
            this._push_log("failed", "下载失败：" + errorMessage);
          }
          await this._saveJobState();
          this.emit("stateChanged", this);
          await new Promise((r) => setTimeout(r, 500));
        }
        async _downloadMedia(media, downloadType, { archive, lookup, articles }) {
          if (archive && (downloadType === "cover" || !isArticle(media))) {
            try {
              archive = await archive.forMedia(media);
            } catch (error) {
              const message = error instanceof ArchivePathError ? error.message : "无法打开或建立保存子目录。" + archiveWriteError(error);
              return { ok: false, reason: "download_failed", message };
            }
          }
          return downloadType === "cover" ? this.mediaHandler._download_cover_logic(media, { alertOnFail: false, archive, lookup }) : this.mediaHandler._download_media_logic(media, {
            toastTarget: null,
            toast: { update: /* @__PURE__ */ __name(() => {
            }, "update") },
            toastPrefix: "批量下载",
            alertOnFail: false,
            addHistory: true,
            archive,
            lookup,
            contentSelection: this.runningContentSelection,
            articleBundle: articles?.files,
            filenamePrefix: this.collection ? String(this.collection.order.get(media.awemeId)).padStart(3, "0") + "_" : ""
          });
        }
        async _runConcurrentWorkers(pendingIds, downloadType, concurrency, storage) {
          let cursor = 0;
          const worker = /* @__PURE__ */ __name(async () => {
            while (!this.jobStopRequested) {
              const index = cursor++;
              if (index >= pendingIds.length) return;
              const awemeId = pendingIds[index];
              try {
                await this._downloadOne(awemeId, downloadType, storage);
              } catch {
                const media = this.dataService.feedMediaCache.get(awemeId);
                const fallbackMedia = { awemeId, desc: "下载异常" };
                const errorMessage = "处理作品时发生异常，请重试。";
                this._itemStatus[awemeId] = "failed";
                this._push_log("failed", "下载异常：" + errorMessage);
                this.markFailed(media || fallbackMedia, "unexpected_error", downloadType, errorMessage);
                await this._saveJobState();
                this.emit("stateChanged", this);
              }
            }
          }, "worker");
          const workerCount = Math.min(concurrency, pendingIds.length);
          await Promise.all(Array.from({ length: workerCount }, () => worker()));
        }
      };
      __name(_ProfileDownloadManager, "ProfileDownloadManager");
      ProfileDownloadManager = _ProfileDownloadManager;
    }
  });

  // src/handlers/profile/ProfilePageHandler.ts
  var _ProfilePageHandler, ProfilePageHandler;
  var init_ProfilePageHandler = __esm({
    "src/handlers/profile/ProfilePageHandler.ts"() {
      "use strict";
      init_FloatingPanel();
      init_ProfileDataService();
      init_ProfileDownloadManager();
      _ProfilePageHandler = class _ProfilePageHandler {
        constructor({ mediaHandler: mediaHandler2 }) {
          this.panel = null;
          this.mediaHandler = mediaHandler2;
          this.dataService = new ProfileDataService();
          this.downloadManager = new ProfileDownloadManager({ mediaHandler: mediaHandler2, dataService: this.dataService });
          this.watchPageChanges();
        }
        watchPageChanges() {
          let lastHref = location.href;
          setInterval(() => {
            if (location.href === lastHref) return;
            lastHref = location.href;
            this.downloadManager.syncPageState();
          }, 500);
        }
        mount_ui() {
          if (this.panel) return;
          this.panel = new FloatingPanel();
          this.panel.mount({ dataService: this.dataService, downloadManager: this.downloadManager, onOpenSettings: /* @__PURE__ */ __name(() => this.mediaHandler.open_config_modal(), "onOpenSettings") });
        }
      };
      __name(_ProfilePageHandler, "ProfilePageHandler");
      ProfilePageHandler = _ProfilePageHandler;
    }
  });

  // src/handlers/collection/CollectionRun.ts
  function collectionFolder(list) {
    const name = list.name || "未命名合集";
    return normalizePathSegment(Config.global.features.plain_names ? plainName(name) : name, { maxLength: 62 }) + "_" + list.mixId;
  }
  var _CollectionRun, CollectionRun;
  var init_CollectionRun = __esm({
    "src/handlers/collection/CollectionRun.ts"() {
      "use strict";
      init_Config();
      init_string();
      init_ProfileDataService();
      init_ProfileDownloadManager();
      __name(collectionFolder, "collectionFolder");
      _CollectionRun = class _CollectionRun {
        constructor(list, selection, localOnly, handler, notify) {
          this.list = list;
          this.notify = notify;
          this.hits = /* @__PURE__ */ new Map();
          this.otherWorks = /* @__PURE__ */ new Set();
          this.busy = false;
          this.error = "";
          this.done = false;
          this.name = list.name || list.mixId;
          this.folder = collectionFolder(list);
          this.rows = list.rows.filter((row) => selection.has(row.id) && row.media);
          if (!this.rows.length || list.conflict) throw new Error("请先选择可下载的集数。");
          const dataService = new ProfileDataService();
          for (const row of this.rows) dataService.feedMediaCache.set(row.id, row.media);
          this.manager = new ProfileDownloadManager({
            dataService,
            mediaHandler: handler,
            collection: {
              mixId: list.mixId,
              name: this.name,
              folder: this.folder,
              localOnly,
              order: new Map(this.rows.map((row) => [row.id, row.index])),
              onReuse: /* @__PURE__ */ __name(({ workId, kind, index }, source2) => {
                this.hits.set([workId, kind, index].join("/"), source2);
                if (source2 === "other") this.otherWorks.add(workId);
              }, "onReuse")
            }
          });
        }
        get paused() {
          return !this.done && !this.busy && this.manager.jobState?.status === "paused";
        }
        get reuse() {
          const values = [...this.hits.values()];
          return { here: values.filter((x) => x === "here").length, other: values.filter((x) => x === "other").length };
        }
        reused(id) {
          return this.otherWorks.has(id);
        }
        async run(resume = false) {
          if (this.busy || this.done) return;
          this.busy = true;
          this.error = "";
          this.notify();
          try {
            if (!resume) {
              await this.manager.collect();
              this.manager.markSelectMany(
                this.rows.map((r) => r.id),
                true
              );
              this.off = this.manager.on("stateChanged", this.notify);
              await this.manager.startJob();
            } else await this.manager.resumeJob();
            this.done = this.manager.jobState?.status !== "paused";
          } catch (error) {
            this.error = error instanceof Error ? error.message : "启动失败，请检查保存设置。";
            this.done = true;
          } finally {
            this.busy = false;
            if (this.done) this.off?.();
            this.notify();
          }
        }
        async end() {
          if (!this.paused) return;
          await this.manager.endJob();
          this.off?.();
          this.done = true;
          this.notify();
        }
      };
      __name(_CollectionRun, "CollectionRun");
      CollectionRun = _CollectionRun;
    }
  });

  // src/ui/CollectionPanel.tsx
  function description2(row) {
    return row.media?.articleInfo?.articleTitle || row.media?.desc?.replace(/^第\s*\d+\s*集\s*[|｜:：]?\s*/, "").trim() || "作品 " + row.id;
  }
  function Progress({ job, back }) {
    const manager = job.manager;
    const status = manager.jobState ? manager.getSnapshot().itemStatuses : {};
    const succeeded = job.error ? 0 : job.rows.filter((r) => status[r.id] === "success").length;
    const failed = job.rows.filter((r) => status[r.id] === "failed").map((r) => r.id);
    const reuse = job.reuse;
    const message = job.error ? "批次未完成" : job.done ? succeeded === job.rows.length ? "本批处理完毕" : "本批已结束" : job.paused ? "已暂停" : manager.jobStopRequested ? "正在完成当前作品" : "正在处理";
    return /* @__PURE__ */ createVNode2(Fragment, { children: [
      /* @__PURE__ */ createVNode2("div", { class: "line", children: [
        /* @__PURE__ */ createVNode2("b", { children: message }),
        /* @__PURE__ */ createVNode2("span", { children: [
          succeeded,
          " / ",
          job.rows.length,
          " 集 · 失败 ",
          failed.length
        ] })
      ] }),
      /* @__PURE__ */ createVNode2("progress", { value: succeeded + failed.length, max: job.rows.length }),
      /* @__PURE__ */ createVNode2("div", { class: "hint", children: [
        "核验复用文件 · 合集目录 ",
        reuse.here,
        " 个 · 其他目录 ",
        reuse.other,
        " 个"
      ] }),
      job.error && /* @__PURE__ */ createVNode2("div", { class: "warn", role: "alert", children: job.error }),
      /* @__PURE__ */ createVNode2("div", { class: "rows", children: job.rows.map((row) => {
        const state = status[row.id];
        const reason = manager.jobState?.failedItems?.[row.id]?.message;
        return /* @__PURE__ */ createVNode2("div", { class: "row", children: [
          /* @__PURE__ */ createVNode2("span", { class: "num", children: row.index }),
          /* @__PURE__ */ createVNode2("span", { class: "desc", title: description2(row), children: [
            description2(row),
            state === "failed" && /* @__PURE__ */ createVNode2("small", { class: "warn", children: reason })
          ] }),
          /* @__PURE__ */ createVNode2("span", { class: state === "failed" ? "warn" : state === "success" ? "ok" : "hint", children: job.error ? "未完成" : state === "success" ? job.reused(row.id) ? "含跨目录复用" : "已处理" : state === "running" ? "处理中" : state === "failed" ? "失败" : job.done ? "未处理" : "等待" })
        ] }, row.id);
      }) }),
      /* @__PURE__ */ createVNode2("div", { class: "actions", children: job.done ? /* @__PURE__ */ createVNode2(Fragment, { children: [
        /* @__PURE__ */ createVNode2("button", { onClick: () => back(), children: "返回清单" }),
        !!failed.length && collections.list === job.list && /* @__PURE__ */ createVNode2("button", { class: "primary", onClick: () => back(failed), children: "选择失败项" })
      ] }) : job.paused ? /* @__PURE__ */ createVNode2(Fragment, { children: [
        /* @__PURE__ */ createVNode2("button", { onClick: () => void job.end(), children: "结束本批" }),
        /* @__PURE__ */ createVNode2("button", { class: "primary", onClick: () => void job.run(true), children: "继续下载" })
      ] }) : /* @__PURE__ */ createVNode2("button", { class: "primary", disabled: !manager.jobRunning || manager.jobStopRequested, onClick: () => void manager.pauseJob(), children: "暂停" }) })
    ] });
  }
  function Picker({ list, initial, openSettings, start }) {
    const rows = list.rows;
    const ready = rows.filter((row) => row.media);
    const [manual, change] = useState(() => initial ? new Set(initial) : void 0);
    const [range, setRange] = useState("");
    const [error, setError] = useState("");
    const [local, setLocal] = useState();
    const [independent, setIndependent] = useState(false);
    const [marks, setMarks] = useState(/* @__PURE__ */ new Set());
    const [historyReady, setHistoryReady] = useState(false);
    const revision = list.revision;
    useEffect(() => {
      let current2 = true;
      const refresh = /* @__PURE__ */ __name(() => void batchDestination.read().then((s3) => {
        if (current2) setLocal(!!s3.enabled && !!s3.root);
      }).catch(() => {
        if (current2) setLocal(false);
      }), "refresh");
      const off = batchDestination.on("saved", refresh);
      refresh();
      return () => {
        current2 = false;
        off();
      };
    }, []);
    useEffect(() => {
      let current2 = true;
      setHistoryReady(false);
      const media = new Map(list.rows.filter((w) => w.media).map((w) => [w.id, w.media]));
      void readWorkDownloadStatuses(media).then((status) => {
        if (current2) {
          setMarks(new Set([...status].filter(([, m]) => m.content).map(([id]) => id)));
          setHistoryReady(true);
        }
      }).catch(() => {
        if (current2) setError("下载记录暂时无法读取。");
      });
      return () => {
        current2 = false;
      };
    }, [list, revision]);
    const all = /* @__PURE__ */ __name(() => new Set(ready.map((row) => row.id)), "all");
    const allReady = list.complete && ready.length === rows.length;
    const selected = manual ?? (allReady ? all() : /* @__PURE__ */ new Set());
    const choose = /* @__PURE__ */ __name((ids) => {
      change(ids);
      setError("");
    }, "choose");
    const byRange = /* @__PURE__ */ __name(() => {
      try {
        const picked = selectEpisodes(range, rows);
        choose(new Set(picked.map((r) => r.id)));
        if (!picked.length) setError("范围内没有已取得媒体信息的作品。");
      } catch (e) {
        setError(e.message);
      }
    }, "byRange");
    return /* @__PURE__ */ createVNode2(Fragment, { children: [
      /* @__PURE__ */ createVNode2("div", { class: "line", "aria-live": "polite", children: [
        /* @__PURE__ */ createVNode2("b", { class: list.complete ? "ok" : "", children: [
          list.complete ? "清单已收齐" : "已识别",
          " ",
          rows.length,
          " / ",
          list.total ?? "?",
          " 集"
        ] }),
        /* @__PURE__ */ createVNode2("span", { children: [
          "有记录 ",
          marks.size,
          " 集"
        ] })
      ] }),
      !list.complete && /* @__PURE__ */ createVNode2("div", { class: "warn", children: list.conflict || [list.missing && "缺第 " + list.missing + " 集", !list.total ? "末集待确认" : !list.tail ? "未确认末页" : ""].filter(Boolean).join(" · ") }),
      ready.length < rows.length && /* @__PURE__ */ createVNode2("div", { class: "warn", children: [
        rows.length - ready.length,
        " 集缺少媒体信息，暂不可选。"
      ] }),
      !allReady && /* @__PURE__ */ createVNode2("div", { class: "actions", children: [
        collections.loading ? /* @__PURE__ */ createVNode2("button", { onClick: () => collections.stop(), children: "停止补齐" }) : /* @__PURE__ */ createVNode2("button", { class: "accent", disabled: !!list.conflict, onClick: () => void collections.fill(), children: "从首集补齐" }),
        /* @__PURE__ */ createVNode2("a", { target: "_blank", rel: "noopener noreferrer", href: "/collection/" + list.mixId + "/1", children: "另开首集 ↗" })
      ] }),
      collections.message && /* @__PURE__ */ createVNode2("div", { class: "warn", role: "status", children: collections.message }),
      /* @__PURE__ */ createVNode2("div", { class: "actions", children: [
        /* @__PURE__ */ createVNode2("button", { onClick: () => choose(all()), children: allReady ? "全选" : "全选可用集" }),
        /* @__PURE__ */ createVNode2("button", { onClick: () => choose(/* @__PURE__ */ new Set()), children: "清空" }),
        /* @__PURE__ */ createVNode2("button", { disabled: !historyReady, onClick: () => choose(new Set(ready.filter((w) => !marks.has(w.id)).map((w) => w.id))), children: "只选无记录" })
      ] }),
      /* @__PURE__ */ createVNode2(
        "form",
        {
          class: "range",
          onSubmit: (e) => {
            e.preventDefault();
            byRange();
          },
          children: [
            /* @__PURE__ */ createVNode2("input", { type: "text", "aria-label": "集数范围", placeholder: "例如 1-4、7、10-12", value: range, onInput: (e) => setRange(e.currentTarget.value) }),
            /* @__PURE__ */ createVNode2("button", { type: "submit", children: "按集数选择" })
          ]
        }
      ),
      error && /* @__PURE__ */ createVNode2("div", { role: "alert", class: "warn", children: error }),
      /* @__PURE__ */ createVNode2("div", { class: "rows", children: rows.map((row) => /* @__PURE__ */ createVNode2("label", { class: "row", children: [
        /* @__PURE__ */ createVNode2(
          "input",
          {
            type: "checkbox",
            "aria-label": "第 " + row.index + " 集",
            disabled: !row.media,
            checked: selected.has(row.id),
            onChange: (e) => {
              const set = new Set(selected);
              if (e.currentTarget.checked) set.add(row.id);
              else set.delete(row.id);
              choose(set);
            }
          }
        ),
        /* @__PURE__ */ createVNode2("span", { class: "num", children: row.index }),
        /* @__PURE__ */ createVNode2("span", { class: "desc", title: description2(row), children: description2(row) }),
        /* @__PURE__ */ createVNode2("small", { class: marks.has(row.id) ? "ok" : "hint", children: [
          row.media ? isArticle(row.media) ? "文章" : row.media.images?.length ? row.media.images.length + " 张" : "视频" : "待补",
          marks.has(row.id) ? " · 有记录" : ""
        ] })
      ] }, row.id)) }),
      /* @__PURE__ */ createVNode2("div", { class: "destination", children: [
        /* @__PURE__ */ createVNode2("div", { class: "hint", children: [
          local === void 0 ? "读取保存设置…" : local ? "根目录 / 合集 / " + collectionFolder(list) : "使用当前下载方式，文件名保留集序。",
          " ",
          /* @__PURE__ */ createVNode2("button", { class: "link", onClick: openSettings, children: "设置" })
        ] }),
        /* @__PURE__ */ createVNode2("label", { children: [
          /* @__PURE__ */ createVNode2("input", { type: "checkbox", checked: independent, disabled: !local, onChange: (e) => setIndependent(e.currentTarget.checked) }),
          " 合集目录保留完整副本"
        ] }),
        local && /* @__PURE__ */ createVNode2("div", { class: "hint", children: independent ? "只核验本合集目录中的已有文件。" : "默认核验并复用其他目录中已有的文件。" })
      ] }),
      /* @__PURE__ */ createVNode2(
        "button",
        {
          class: "primary",
          disabled: collections.loading || !selected.size || !!list.conflict || local === void 0,
          onClick: () => {
            if (collections.scan() === list && !list.conflict) start(selected, !!local && independent);
          },
          children: [
            allReady && selected.size === rows.length ? "下载全部" : "下载已选",
            "（",
            selected.size,
            " 集）"
          ]
        }
      )
    ] });
  }
  function mountCollectionPanel(handler, articlePanel2) {
    const host = document.createElement("div");
    host.id = "dy-dl-collection";
    const root = host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = panelStyles;
    const view = document.createElement("div");
    root.append(style, view);
    document.body.append(host);
    let job, initial;
    let last;
    let session = 0;
    const close = /* @__PURE__ */ __name(() => {
      collections.expanded = false;
      draw();
    }, "close");
    function draw() {
      const list = collections.list;
      articlePanel2.toggleAttribute("data-collection", Boolean(list || job));
      articlePanel2.toggleAttribute("data-covered", Boolean((list || job) && collections.expanded));
      if (list !== last) {
        initial = void 0;
        last = list;
        session++;
        if (job?.done) job = void 0;
      }
      if (!list && !job) {
        collections.expanded = false;
        render(null, view);
        return;
      }
      const back = /* @__PURE__ */ __name((failed) => {
        if (job?.list === collections.list) initial = failed;
        job = void 0;
        draw();
      }, "back");
      const start = /* @__PURE__ */ __name((ids, independent) => {
        if (!list || job) return;
        job = new CollectionRun(list, ids, independent, handler, draw);
        void job.run();
      }, "start");
      render(
        collections.expanded ? /* @__PURE__ */ createVNode2(
          "section",
          {
            "aria-label": "合集下载",
            role: "region",
            onKeyDown: (e) => {
              if (e.key === "Escape") {
                e.stopPropagation();
                close();
              } else e.stopPropagation();
            },
            children: [
              /* @__PURE__ */ createVNode2("header", { children: [
                /* @__PURE__ */ createVNode2("div", { children: [
                  /* @__PURE__ */ createVNode2("small", { children: "合集下载" }),
                  /* @__PURE__ */ createVNode2("strong", { children: job?.name || list?.name || list?.mixId })
                ] }),
                /* @__PURE__ */ createVNode2("button", { "aria-label": "收起合集面板", onClick: close, children: "收起" })
              ] }),
              job ? /* @__PURE__ */ createVNode2(Progress, { job, back }) : list ? /* @__PURE__ */ createVNode2(
                Picker,
                {
                  list,
                  initial,
                  start,
                  openSettings: () => {
                    close();
                    void handler.open_config_modal();
                  }
                },
                session
              ) : null
            ]
          }
        ) : /* @__PURE__ */ createVNode2(
          "button",
          {
            class: "launch",
            onClick: () => {
              collections.expanded = true;
              collections.scan();
              draw();
            },
            children: job && !job.done ? job.paused ? "合集已暂停" : "合集下载中" : collections.loading ? "正在补齐" : "下载合集"
          }
        ),
        view
      );
    }
    __name(draw, "draw");
    window.addEventListener("dy-dl-open-articles", close);
    collections.start(draw);
  }
  var init_CollectionPanel = __esm({
    "src/ui/CollectionPanel.tsx"() {
      "use strict";
      init_Article();
      init_src();
      init_src2();
      init_WorkDownloadStatus();
      init_BatchArchive();
      init_CollectionObserver();
      init_CollectionRun();
      init_Collection();
      init_collectionStyles();
      init_src3();
      __name(description2, "description");
      __name(Progress, "Progress");
      __name(Picker, "Picker");
      __name(mountCollectionPanel, "mountCollectionPanel");
    }
  });

  // src/index.ts
  var index_exports = {};
  var downloader, mediaHandler, videoHandler, danmakuHandler, profilePageHandler, domPatcher, hotkeyManager, registerDownloadHotkey, disposeDownloadHotkey, articlePanel;
  var init_index = __esm({
    "src/index.ts"() {
      "use strict";
      init_ArticlePanel();
      init_Downloader();
      init_Config();
      init_DOMPatcher();
      init_HotkeyManager();
      init_MediaHandler();
      init_VideoHandler();
      init_DanmakuHandler();
      init_ProfilePageHandler();
      init_CollectionPanel();
      downloader = new Downloader();
      mediaHandler = new MediaHandler(downloader);
      videoHandler = new VideoHandler();
      danmakuHandler = new DanmakuHandler();
      profilePageHandler = new ProfilePageHandler({ mediaHandler });
      domPatcher = new DOMPatcher({
        downloader,
        mediaHandler,
        videoHandler,
        danmakuHandler,
        profilePageHandler
      });
      hotkeyManager = new HotkeyManager();
      registerDownloadHotkey = /* @__PURE__ */ __name(() => {
        const features = Config.global.features;
        if (!features.enable_download_shortcut) return null;
        const shortcut = features.download_shortcut?.trim();
        if (!shortcut) return null;
        return hotkeyManager.addHotkey(shortcut, () => mediaHandler.download_current_media());
      }, "registerDownloadHotkey");
      disposeDownloadHotkey = registerDownloadHotkey();
      Config.global.events.on("config_change", () => {
        disposeDownloadHotkey?.dispose();
        disposeDownloadHotkey = registerDownloadHotkey();
      });
      mediaHandler.init();
      domPatcher.startObserving();
      profilePageHandler.mount_ui();
      articlePanel = mountArticlePanel(mediaHandler, profilePageHandler.dataService);
      mountCollectionPanel(mediaHandler, articlePanel);
      console.log("[dy-dl]已启动");
    }
  });

  // src/bootstrap.ts
  init_CollectionObserver();

  // src/handlers/profile/ProfileHeader.ts
  init_string();
  var DETAIL = '[data-e2e="user-detail"]';
  var INFO = '[data-e2e="user-info"]';
  function emptyRoute(node) {
    return node.isConnected && node.matches(".page-cache-wrapper") && !node.childElementCount && !node.textContent?.trim();
  }
  __name(emptyRoute, "emptyRoute");
  function copyHeader(detail) {
    let remaining = 400;
    function copy(node, parent) {
      if (--remaining < 0) return;
      if (node.nodeType === Node.TEXT_NODE) {
        parent.append(node.textContent || "");
        return;
      }
      let el;
      if (node instanceof SVGElement && /^(svg|path|g)$/.test(node.localName)) {
        el = document.createElementNS("http://www.w3.org/2000/svg", node.localName);
        for (const key2 of ["viewBox", "width", "height", "d", "fill", "fill-rule", "fill-opacity"]) {
          const value = node.getAttribute(key2);
          if (value && !/url/i.test(value)) el.setAttribute(key2, value);
        }
      } else {
        if (!(node instanceof HTMLElement) || !/^(DIV|SPAN|H1|H2|P|B|STRONG|I|BR|BUTTON|A)$/.test(node.tagName)) return;
        if (node.matches('[data-e2e$="-list"], .waterfall-videoCardContainer, .dy-dl-feed-selector')) return;
        const item = document.createElement(node.localName === "a" ? "span" : node.localName);
        if (item instanceof HTMLButtonElement) item.type = "button";
        item.className = node.className;
        for (const key2 of ["background-image", "background-color", "opacity", "--bg-color", "margin-left", "margin-right", "padding", "height"]) {
          const value = node.style.getPropertyValue(key2);
          if (value) item.style.setProperty(key2, value);
        }
        el = item;
      }
      parent.append(el);
      for (const child of node.childNodes) {
        if (remaining <= 0) break;
        copy(child, el);
      }
    }
    __name(copy, "copy");
    const layer = document.createElement("div");
    layer.id = "dy-dl-profile-preview";
    layer.inert = true;
    layer.setAttribute("aria-hidden", "true");
    layer.setAttribute("data-bytereplay-mask", "");
    copy(detail, layer);
    return layer;
  }
  __name(copyHeader, "copyHeader");
  function preserveProfileHeader(initialUrl) {
    if (location.href !== initialUrl || !isProfilePagePath() || new URL(initialUrl).searchParams.has("modal_id")) return;
    const detail = document.querySelector(DETAIL);
    const info = detail?.querySelector(INFO);
    const name = info?.querySelector("h1");
    if (!detail || !info || !name?.textContent?.trim() || detail.closest(".page-cache-wrapper")) return;
    const parentClasses = detail.parentElement?.className || "";
    const box = detail.getBoundingClientRect();
    const title = name.getBoundingClientRect();
    if (!title.width || !title.height || title.top < 0 || title.bottom > innerHeight) return;
    const bottom = detail.querySelector('[data-e2e="user-post-list"]')?.getBoundingClientRect().top || info.getBoundingClientRect().bottom;
    let preview;
    let slot = null;
    const observer = new MutationObserver(() => {
      if (location.href !== initialUrl) return stop();
      if (slot) {
        if (!emptyRoute(slot) || document.querySelector(DETAIL)) stop();
        return;
      }
      if (detail.isConnected) return;
      observer.disconnect();
      slot = document.elementFromPoint(title.left + title.width / 2, title.top + title.height / 2);
      if (!slot || !emptyRoute(slot) || document.querySelector(DETAIL)) return stop();
      const bounds = slot.getBoundingClientRect();
      const top = Math.max(bounds.top, box.top);
      const height = Math.min(bottom, bounds.bottom) - top;
      if (height < title.bottom - top || Math.abs(bounds.left - box.left) > 2) return stop();
      preview = copyHeader(detail);
      preview.className = parentClasses;
      preview.style.cssText = `position:fixed;pointer-events:none;overflow:hidden;z-index:1;left:${box.left}px;top:${top}px;width:${box.width}px;height:${height}px`;
      const inner = preview.firstElementChild;
      if (!inner?.querySelector("h1")) return stop();
      inner.style.transform = `translateY(${box.top - top}px)`;
      document.body.append(preview);
      watchAncestors(slot);
      window.clearTimeout(timer);
      timer = window.setTimeout(stop, 6e3);
    });
    const cleanup = new AbortController();
    function stop() {
      preview?.remove();
      observer.disconnect();
      window.clearTimeout(timer);
      cleanup.abort();
    }
    __name(stop, "stop");
    let timer = window.setTimeout(stop, 8e3);
    function watchAncestors(start) {
      for (let node = start; node; node = node.parentElement) observer.observe(node, { childList: true });
    }
    __name(watchAncestors, "watchAncestors");
    watchAncestors(detail.parentElement);
    for (const event of ["resize", "pagehide", "popstate", "wheel", "touchmove"]) {
      window.addEventListener(event, stop, { passive: true, signal: cleanup.signal });
    }
    window.navigation?.addEventListener(
      "currententrychange",
      () => {
        if (location.href !== initialUrl) stop();
      },
      { signal: cleanup.signal }
    );
  }
  __name(preserveProfileHeader, "preserveProfileHeader");

  // src/bootstrap.ts
  if (window.top === window.self) {
    try {
      collections.listen();
    } catch {
    }
    const initialUrl = location.href;
    const start = /* @__PURE__ */ __name(() => {
      void Promise.resolve().then(() => (init_index(), index_exports));
      preserveProfileHeader(initialUrl);
    }, "start");
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
    else start();
  }
})();
