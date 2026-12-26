import { Config } from "../../core/Config"
import { archiveHistory, validWorkId } from "../../core/download/ArchiveHistory"
import { ImageProcessor } from "../../core/download/ImageProcessor"
import { registerDownloadedAuthor } from "../../core/download/AuthorRegister"
import type { Downloader } from "../../core/download/Downloader"
import type { ArchiveBatch } from "../../core/download/BatchArchive"
import type { MediaLite } from "../../types/lite"
import { getDouyinPlayer, readPlayerMedia } from "../PlayerAdapter"
import { articleId, articleMedia, parseArticle, optionsFor, type Article, type ArticleOptions } from "./Article"
import { saveDocument } from "./ArticleArchive"
import { zipArticles, type ArticleFiles } from "./ArticleZip"

const key = "article-options-v1"
export const loadOptions = async () => optionsFor(await archiveHistory.setting<ArticleOptions>(key))
export const saveOptions = (options: ArticleOptions) => archiveHistory.saveSetting(key, optionsFor(options))

export async function publishArticles(files: ArticleFiles, ids: string[], downloader: Downloader) {
  if (!ids.length) return
  const name = "抖音文章_" + ids[0] + (ids.length > 1 ? "_等" + ids.length + "篇" : "") + ".zip"
  await downloader.download_blob(await zipArticles(files), name)
  for (const id of ids) await archiveHistory.recordBrowserDownload(id, "content", "article:1")
}

async function request(url: string, picture = false) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 22000)
  try {
    const win = typeof unsafeWindow === "undefined" ? window : unsafeWindow
    const response = await win.fetch(url, { signal: ctrl.signal, credentials: picture ? "omit" : "same-origin", redirect: "error" })
    if (!response.ok) throw new Error((picture ? "配图" : "文章") + "请求失败（" + response.status + "）。")
    return picture ? await response.blob() : await response.json()
  } catch (error) {
    if (ctrl.signal.aborted) throw Object.assign(new Error("请求超时，请重试。"), { cause: error })
    if (error instanceof SyntaxError) throw Object.assign(new Error("页面没有提供可读取的文章详情。"), { cause: error })
    throw error
  } finally {
    clearTimeout(timer)
  }
}

export async function resolveArticle(id: string, hint?: MediaLite): Promise<Article> {
  if (!validWorkId(id)) throw new Error("无效的文章编号。")
  const current = articleId(location.href) === id ? readPlayerMedia(getDouyinPlayer()) : null
  for (const media of [current, hint]) {
    if (media?.awemeId !== id) continue
    if (media.isPrivate) throw new Error("当前文章不可下载。")
    if (media.articleInfo?.articleId && media.articleInfo.articleId !== id) throw new Error("当前文章编号不符，已停止。")
    if (media.articleInfo?.hasMore === false && media.articleInfo.articleContent && media.articleInfo.feData) {
      try {
        return parseArticle(id, media)
      } catch {
        /* A feed card can be missing required fields. Recheck the detail. */
      }
    }
  }
  const url = new URL("/aweme/v1/web/aweme/detail/", location.origin)
  url.search = new URLSearchParams({ aweme_id: id, aid: "6383", device_platform: "webapp" }).toString()
  const response = await request(url.href)
  if (response?.status_code !== 0 || response?.aweme_detail?.aweme_id !== id) throw new Error("未能取得对应文章，请打开原文确认可访问。")
  return parseArticle(id, articleMedia(response.aweme_detail))
}

const extByMime: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/gif": "gif", "image/avif": "avif", "image/webp": "webp" }
async function picture(doc: Article, index: number, options: ArticleOptions) {
  const figure = doc.figures[index]
  for (const url of figure.urls) {
    try {
      const source: Blob = await request(url, true)
      const ext = extByMime[source.type.split(";")[0].toLowerCase()]
      if (!source.size || !ext) continue
      if (options.codec === "original" || ext === "gif") {
        const bitmap = await createImageBitmap(source)
        bitmap.close()
        return { blob: source, ext }
      }
      const converter = new ImageProcessor({ image_convert_codecs: options.codec, image_quality: options.quality, image_resize_codecs: options.edge })
      const { blob } = await converter.process(source)
      if (blob.size && extByMime[blob.type] === options.codec) return { blob, ext: options.codec }
    } catch {
      /* Try the next source listed for this same image. */
    }
  }
  throw new Error("第 " + (index + 1) + " 张配图下载或转换失败，正文未写入。")
}

export async function downloadArticle(
  id: string,
  downloader: Downloader,
  options: {
    media?: MediaLite
    archive?: ArchiveBatch
    prefix?: string
    settings?: ArticleOptions
    progress?: (s: string) => void
    bundle?: ArticleFiles
  } = {},
) {
  const doc = await resolveArticle(id, options.media)
  const settings = options.settings ?? (await loadOptions())
  const archive = options.archive ? await (await options.archive.forMedia(doc.media)).forPath(options.prefix ? [] : ["文章"]) : undefined
  const run = () =>
    saveDocument(
      doc,
      { archive, settings, plain: Config.global.features.plain_names, metadata: Config.global.features.save_work_metadata, prefix: options.prefix, progress: options.progress },
      (i) => picture(doc, i, settings),
    )
  const result = archive ? await navigator.locks.request("dy-dl-article-" + doc.id, run) : await run()
  if (archive) await registerDownloadedAuthor(doc.media)
  else if (options.bundle) {
    for (const name of result.files.keys()) if (options.bundle.has(name)) throw new Error("批次中有同名文章，请分开导出。")
    for (const [name, blob] of result.files) options.bundle.set(name, blob)
  } else {
    await downloader.download_blob(await zipArticles(result.files), result.stem + ".zip")
    await archiveHistory.recordBrowserDownload(id, "content", "article:1")
  }
  return { title: doc.title, count: doc.figures.length, stem: result.stem, reused: result.reused }
}
