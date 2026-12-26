import type { MediaLite } from "../../types/lite"
import { normalizeBasename, plainName } from "../../utils/string"

export function articleId(link: string): string | undefined {
  try {
    const url = new URL(link)
    if (url.origin === "https://www.douyin.com" && !url.username && !url.password) return url.pathname.match(/^\/article\/([1-9]\d{0,29})\/?$/)?.[1]
  } catch {
    /* Ignore non-links when collecting page candidates. */
  }
}

export function isArticle(media?: Pick<MediaLite, "articleInfo" | "awemeType"> | null) {
  return media?.awemeType === 163 || /^[1-9]\d{0,29}$/.test(media?.articleInfo?.articleId ?? "")
}

export function articleLinks(input: string) {
  const ids = new Set<string>()
  let invalid = 0
  for (const line of input.split(/\s+/).filter(Boolean)) {
    const id = articleId(line)
    if (id) ids.add(id)
    else invalid++
  }
  return { ids: [...ids], invalid }
}

export const articleUrl = (id: string) => "https://www.douyin.com/article/" + id
export type ArticleCodec = "original" | "webp" | "jpg"
export interface ArticleOptions {
  codec: ArticleCodec
  quality: number
  edge: "default" | "2k_max" | "1k_max" | "960_max" | "640_max" | "512_max"
}
export const defaults: ArticleOptions = { codec: "webp", quality: 80, edge: "default" }
export const edges = { default: "保留尺寸", "2k_max": "2048", "1k_max": "1024", "960_max": "960", "640_max": "640", "512_max": "512" }
export function optionsFor(value?: Partial<ArticleOptions>): ArticleOptions {
  const codec = value?.codec === "original" || value?.codec === "jpg" ? value.codec : "webp"
  const quality = Number.isInteger(value?.quality) ? Math.min(100, Math.max(10, Number(value?.quality))) : 80
  const edge = value?.edge && Object.prototype.hasOwnProperty.call(edges, value.edge) ? value.edge : "default"
  return { codec, quality, edge }
}

export function articleMedia(w: any): MediaLite {
  if (!w?.aweme_id) return w
  const a = w.article_info,
    author = w.author,
    stats = w.statistics
  return {
    awemeId: w.aweme_id,
    awemeType: w.aweme_type,
    desc: w.desc,
    createTime: w.create_time,
    isPrivate: w.status?.is_private || Number(w.status?.private_status) > 0,
    articleInfo: a && { articleId: a.article_id, articleTitle: a.article_title, hasMore: a.has_more, articleContent: a.article_content, feData: a.fe_data },
    authorInfo: author && { nickname: author.nickname, uid: author.uid, secUid: author.sec_uid, uniqueId: author.unique_id, shortId: author.short_id },
    stats: stats && { diggCount: stats.digg_count, collectCount: stats.collect_count, commentCount: stats.comment_count, shareCount: stats.share_count },
    textExtra: w.text_extra?.map?.((x: any) => ({ hashtagName: x?.hashtag_name })),
  }
}

interface Figure {
  alt: string
  urls: string[]
  width: number
  height: number
}
export interface Article {
  id: string
  title: string
  author: string
  stamp: string
  media: MediaLite
  text: string[]
  figures: Figure[]
}

function decode(value: unknown) {
  if (typeof value !== "string") return value
  try {
    return JSON.parse(value)
  } catch {
    throw new Error("文章内容解析失败。")
  }
}
function allowedPicture(value: unknown): value is string {
  if (typeof value !== "string") return false
  try {
    const u = new URL(value)
    return u.protocol === "https:" && !u.port && !u.username && !u.password && /(^|\.)(douyinpic\.com|douyin\.com|byteimg\.com|pstatp\.com|bytedance\.com)$/i.test(u.hostname)
  } catch {
    return false
  }
}
const singleLine = (s: unknown) => (typeof s === "string" ? s.trim().replace(/[\r\n]+/g, " ") : "")
const escapeText = (s: string) => s.replace(/[\\\x60*_[\]<>|]/g, "\\$&")

export function parseArticle(id: string, media: MediaLite): Article {
  const a = media?.articleInfo
  if (!/^[1-9]\d{0,29}$/.test(id) || media?.awemeId !== id || a?.articleId !== id) throw new Error("文章编号与作品不符。")
  // Player download fields describe the video resource. Only the public article's own Markdown is used.
  if (media.isPrivate) throw new Error("当前文章不可下载。")
  const title = singleLine(a.articleTitle),
    author = singleLine(media.authorInfo?.nickname)
  const date = new Date(Number(media.createTime) * 1000 + 8 * 3600000)
  if (!author || !title || !(Number(media.createTime) > 0) || !Number.isFinite(date.getTime())) throw new Error("文章标题、作者或发布时间不完整。")
  const md = decode(a.articleContent)?.markdown,
    fe = decode(a.feData)
  if (a.hasMore !== false || typeof md !== "string" || !md.trim()) throw new Error("文章正文尚未完整加载。")
  const list = fe?.image_list ?? fe?.imageList ?? []
  const count = fe?.image_length ?? fe?.imageLength
  if (!Array.isArray(list) || count !== list.length) throw new Error("文章配图清单不完整。")
  const body = md.replace(/\r\n?/g, "\n").replace(/^\n+|\n+$/g, "")
  // The gallery can arrive out of Markdown order. Match exact URLs and consume
  // each row once, keeping the original order for repeated occurrences of a URL.
  const imagesByUrl = new Map<string, (typeof list)[number][]>()
  for (let i = list.length - 1; i >= 0; i--) {
    const row = list[i]
    const url = row?.markdown_url ?? row?.markdownUrl
    if (typeof url !== "string" || !url) throw new Error("文章配图清单不完整。")
    const matches = imagesByUrl.get(url)
    if (matches) matches.push(row)
    else imagesByUrl.set(url, [row])
  }
  const text: string[] = [],
    figures: Figure[] = []
  let offset = 0
  const pattern = /!\[([^\]\n]*)\]\((https:\/\/[^\s]+?)(?:\s+width=(\d+)\s+height=(\d+))?\)/g
  for (const match of body.matchAll(pattern)) {
    const row = imagesByUrl.get(match[2])?.pop()
    if (!row) throw new Error("第 " + (figures.length + 1) + " 张配图与清单不符。")
    const urls = [
      ...new Set(
        [row.resize_url ?? row.resizeUrl, row.high_image_url ?? row.highImageUrl, row.origin_image_url ?? row.originImageUrl, row.same_url ?? row.sameUrl, match[2]].filter(
          allowedPicture,
        ),
      ),
    ]
    if (!urls.length) throw new Error("文章图片地址无效。")
    figures.push({ alt: singleLine(match[1]) || "配图 " + String(figures.length + 1).padStart(2, "0"), urls, width: Number(match[3] || 0), height: Number(match[4] || 0) })
    text.push(body.slice(offset, match.index))
    offset = match.index! + match[0].length
  }
  text.push(body.slice(offset))
  if (
    figures.length !== count ||
    text.some((s) =>
      /!\[[^\n]*?\](?:\(|\[)|<\s*\/?\s*(?:img|iframe|script|style|object|embed|link|video|audio|svg|form|base|meta)\b|[?&](?:x-signature|token|x-expires)=|\]\(\s*(?:javascript|data|file):/i.test(
        s,
      ),
    )
  )
    throw new Error("正文仍有未核对的外部内容，未保存。")
  return { id, title, author, stamp: date.toISOString().slice(0, 19).replace("T", " "), media, text, figures }
}

export function articleStem(doc: Article, plain: boolean, prefix = "") {
  const safe = (s: string) =>
    (plain ? plainName(s) : s)
      .replace(/[^\p{L}\p{N}\p{M}，、。！×_-]+/gu, "_")
      .replace(/_+/g, "_")
      .replace(/^_+|_+$/g, "")
  const name = Array.from(safe(doc.author)).slice(0, 18).join("") || "作者"
  return normalizeBasename(prefix + name + "_" + BigInt(doc.id).toString(36) + "_" + (safe(doc.title) || "文章"), { maxLength: 64 }).replace(/_+$/, "")
}
export function markdown(doc: Article, stem: string, files: string[]) {
  if (files.length !== doc.figures.length) throw new Error("配图尚未全部保存。")
  const header = "# " + escapeText(doc.title) + "\n\n" + escapeText(doc.author) + "　·　" + doc.stamp + "（北京时间）　·　[抖音原文](" + articleUrl(doc.id) + ")\n\n---\n\n"
  return header + doc.text.map((chunk, i) => chunk + (i < files.length ? "![" + escapeText(doc.figures[i].alt) + "](./" + stem + "/" + files[i] + ")" : "")).join("") + "\n"
}
