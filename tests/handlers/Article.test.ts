import { describe, it, expect } from "vitest"
import { articleLinks, articleStem, articleMedia, articleUrl, isArticle, optionsFor, markdown, parseArticle } from "../../src/handlers/article/Article"
import { contentParts, matchesContent, parseArchiveJSON, parseContentSelection } from "../../src/core/download/ArchiveHistory"
import { workMetadata } from "../../src/core/download/WorkMetadata"
import { episode } from "../../src/handlers/collection/Collection"
import { zipArticles } from "../../src/handlers/article/ArticleZip"

const id = "7694875090773215739"
const photo = "https://p3-sign.douyinpic.com/item.webp?x-signature=secret"
const body = "**前言**\n\n![](" + photo + " width=600 height=800)\n\n> 后记"
const gallery = { image_length: 1, image_list: [{ markdown_url: photo, resize_url: "https://p5-sign.douyinpic.com/1" }] }
function work(changes: Record<string, unknown> = {}) {
  return {
    aweme_id: id,
    aweme_type: 0,
    create_time: 1700000000,
    author: { nickname: "甲🐾乙" },
    video: { play_addr: { url_list: ["https://example.invalid/video"] } },
    article_info: {
      article_id: id,
      article_title: "标题/testA×B",
      article_content: JSON.stringify({ markdown: body }),
      fe_data: JSON.stringify(gallery),
      has_more: false,
      ...changes,
    },
  }
}
const doc = () => parseArticle(id, articleMedia(work()))
describe("Article Markdown", () => {
  it("accepts canonical links, strips tracking parameters and preserves 64-bit IDs", () => {
    expect(articleLinks(articleUrl(id) + "?q=1\n" + articleUrl(id) + "/\nhttps://www.douyin.com/note/" + id)).toEqual({ ids: [id], invalid: 1 })
    expect(articleLinks("https://www.douyin.com.evil.test/article/1 https://a@www.douyin.com/article/1 file:///article/1").ids).toEqual([])
  })
  it("classifies the article separately from a player video", () => {
    const media = { ...articleMedia(work()), video: { playApi: "https://example.invalid" } }
    expect(isArticle(media)).toBe(true)
    expect(contentParts(media)).toEqual([{ kind: "article", index: 1 }])
    const snapshot = workMetadata(media).data
    expect(snapshot.url).toBe(articleUrl(id))
    expect(JSON.stringify(snapshot)).not.toMatch(/secret|example\.invalid/)
    expect(isArticle({ awemeType: 163 })).toBe(true)
    expect(isArticle({ awemeType: 0 })).toBe(false)
    expect(isArticle({ awemeType: 0, articleInfo: { articleId: "0" } })).toBe(false)
  })
  it("distinguishes all works, whole albums, live components, and articles", () => {
    const video = { playApi: "https://example.invalid/video" }
    const album = { images: [{ urlList: ["https://example.invalid/still"], video }], video }
    const article = { ...articleMedia(work()), video, images: album.images }
    for (const selection of ["all", "album", "video", "image", "article"] as const) {
      expect(matchesContent(article, selection)).toBe(selection === "all" || selection === "article")
      expect(matchesContent(album, selection)).toBe(selection !== "article")
      expect(matchesContent({ video }, selection)).toBe(selection === "all" || selection === "video")
      expect(parseContentSelection(selection)).toBe(selection)
    }
    expect(parseContentSelection("__proto__")).toBe("all")
    expect(parseContentSelection(null)).toBe("all")
  })
  it("keeps the position, short id and original language while dropping temporary URLs", () => {
    const d = doc(),
      stem = articleStem(d, false)
    expect(stem).toBe("甲_乙_1mgmtkfsb35kr_标题_testA×B")
    expect(articleStem(d, true, "037_")).toBe("037_甲_乙_1mgmtkfsb35kr_标题_testA_B")
    expect(d.figures[0].urls[0]).toBe(gallery.image_list[0].resize_url)
    const md = markdown(d, stem, ["001.webp"])
    expect(md).toContain("2023-11-15 06:13:20（北京时间）")
    expect(md).toContain("**前言**\n\n![配图 01](./" + stem + "/001.webp)\n\n> 后记")
    expect(md).not.toContain("x-signature")
    expect(() => markdown(d, stem, [])).toThrow()
  })
  it("numbers pictures in Markdown order when the site's gallery is permuted", () => {
    const rows = [1, 2, 3].map((n) => ({ markdown_url: photo + n, resize_url: "https://p5-sign.douyinpic.com/" + n }))
    const md = "开头\n\n![甲](" + photo + "3 width=1440 height=1918)\n\n![乙](" + photo + "1)\n\n结尾\n\n![丙](" + photo + "2)"
    const media = articleMedia(work({ article_content: { markdown: md }, fe_data: { image_length: 3, image_list: rows } }))
    const article = parseArticle(id, media)
    expect(article.figures.map((f) => f.urls[0])).toEqual([rows[2].resize_url, rows[0].resize_url, rows[1].resize_url])
    expect(article.figures[0]).toMatchObject({ width: 1440, height: 1918, alt: "甲" })
    const result = markdown(article, "test", ["001.webp", "002.webp", "003.webp"])
    expect(result).toContain("开头\n\n![甲](./test/001.webp)\n\n![乙](./test/002.webp)\n\n结尾\n\n![丙](./test/003.webp)")
    expect(result).not.toContain("x-signature")
    expect(parseArticle(id, media).figures).toEqual(article.figures)
  })
  it("consumes matching gallery rows once per occurrence, including duplicate camelCase URLs", () => {
    const a = { markdownUrl: photo, resizeUrl: "https://p5-sign.douyinpic.com/a" }
    const b = { markdownUrl: photo + "2", resizeUrl: "https://p5-sign.douyinpic.com/b" }
    const c = { ...a, resizeUrl: "https://p5-sign.douyinpic.com/c" }
    const md = "![](" + photo + ")\n![](" + photo + ")\n![](" + photo + "2)"
    const read = (imageList: unknown[]) => parseArticle(id, articleMedia(work({ article_content: { markdown: md }, fe_data: { imageLength: 3, imageList } })))
    expect(read([b, a, c]).figures.map((f) => f.urls[0])).toEqual([a.resizeUrl, c.resizeUrl, b.resizeUrl])
    expect(() => read([a, b, b])).toThrow()
    expect(() => read([a, b, null])).toThrow()
  })
  it("does not substitute a near match or fallback URL for a missing Markdown image", () => {
    const other = photo + "-different"
    const md = "![](" + photo + ")\n![](" + other + ")"
    const rows = [{ markdown_url: other }, { markdown_url: photo + "-missing", resize_url: photo }]
    expect(() => parseArticle(id, articleMedia(work({ article_content: { markdown: md }, fe_data: { image_length: 2, image_list: rows } })))).toThrow()
  })
  it("allows a text-only article with a separate cover", () => {
    const a = articleMedia(work({ article_content: { markdown: "正文" }, fe_data: { image_length: 0, head_poster_list: [photo] } }))
    expect(markdown(parseArticle(id, a), "test", [])).toMatch(/正文\n$/)
  })
  it.each([
    { article_id: "123" },
    { has_more: true },
    { has_more: undefined },
    { article_content: "bad" },
    { article_content: { markdown: "" } },
    { article_content: { markdown: "<iframe>" } },
    { fe_data: { image_length: 2, image_list: gallery.image_list } },
    { fe_data: { image_length: 1, image_list: [{ markdown_url: photo + "1" }] } },
    { fe_data: { image_length: 0, image_list: [] } },
  ])("rejects incomplete or inconsistent article data %#", (change) => {
    expect(() => parseArticle(id, articleMedia(work(change)))).toThrow()
  })
  it("does not use article HTML or remote assets outside the verified set", () => {
    const src = "https://localhost/private"
    const other = work({ article_content: { markdown: "![](" + src + ")" }, fe_data: { image_length: 1, image_list: [{ markdown_url: src }] } })
    expect(() => parseArticle(id, articleMedia(other))).toThrow()
    const a = work({ article_content: { markdown: "<img src=x>" }, fe_data: { image_length: 0 } })
    expect(() => parseArticle(id, articleMedia(a))).toThrow()
  })
  it("does not turn a private article into a video fallback", () => {
    const a = articleMedia({ ...work(), status: { private_status: 1 } })
    expect(() => parseArticle(id, a)).toThrow()
  })
  it("supports mixed collection rows with an article instead of preview video", () => {
    const mix_info = { mix_id: "900", statis: { current_episode: 3, updated_to_episode: 5 } }
    const row = episode({ ...work(), mix_info })
    expect(row?.index).toBe(3)
    expect(row?.media?.articleInfo?.articleId).toBe(id)
    expect(episode({ ...work({ article_id: "100" }), mix_info })?.media).toBeUndefined()
  })
  it("clamps conversion settings and rejects unsupported options", () => {
    expect(optionsFor({ codec: "jpg", quality: 123, edge: "1k_max" })).toEqual({ codec: "jpg", quality: 100, edge: "1k_max" })
    expect(optionsFor({ quality: 1 })).toEqual({ codec: "webp", quality: 10, edge: "default" })
    expect(optionsFor()).toEqual({ codec: "webp", quality: 80, edge: "default" })
  })
  it("round trips distinct history records and rejects malformed revisions", () => {
    const base = {
      workId: id,
      index: 1,
      directoryId: "11111111-1111-4111-a111-111111111111",
      filename: "article.md",
      sha256: "0".repeat(64),
      bytes: 12,
      savedAt: 123,
      articleRevision: "1".repeat(64),
    }
    const decode = (files: unknown[]) => parseArchiveJSON(JSON.stringify({ format: "dy-dl-local-archive", version: 2, files }))
    const files = [
      { ...base, kind: "article" },
      { ...base, kind: "article-image", filename: "001.webp" },
    ]
    expect(decode(files)).toEqual(files)
    expect(() => decode([{ ...files[0], articleRevision: "" }])).toThrow()
    expect(() => decode([{ ...files[0], index: 2 }])).toThrow()
  })
  it("writes UTF-8 names, empty directories and the ZIP end record", async () => {
    const files = new Map([
      ["文章/样例/", new Blob()],
      ["文章/样例.md", new Blob(["正文"])],
    ])
    const blob = await zipArticles(files)
    const bytes = new DataView(await blob.arrayBuffer())
    expect(bytes.getUint32(0, true)).toBe(0x04034b50)
    expect(bytes.getUint16(6, true)).toBe(0x800)
    expect(bytes.getUint32(bytes.byteLength - 22, true)).toBe(0x06054b50)
    expect(bytes.getUint16(bytes.byteLength - 12, true)).toBe(2)
    await expect(zipArticles(new Map())).rejects.toThrow()
  })
})
