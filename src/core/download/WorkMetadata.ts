import { isArticle } from "../../handlers/article/Article"
import type { MediaLite } from "../../types/lite"
import { contentParts, validWorkId } from "./ArchiveHistory"

const text = (value: unknown) => (typeof value === "string" ? value : undefined)
const number = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : undefined)

// Store a portable snapshot, never the raw page object or expiring media URLs.
export function workMetadata(media: MediaLite) {
  const id = media.awemeId
  if (!validWorkId(id)) throw new Error("缺少作品 ID，无法保存元数据")
  const author = media.authorInfo
  const secUid = text(author?.secUid)
  const album = Boolean(media.images?.length)
  const type = isArticle(media) ? "article" : album ? "note" : "video"
  const created = Number(media.createTime)
  const timestamp = new Date(created * 1000)
  const data = {
    format: "dy-dl-work",
    version: 1,
    awemeId: id,
    type,
    url: `https://www.douyin.com/${type}/${id}`,
    desc: text(media.desc),
    title: text(media.articleInfo?.articleTitle),
    createTime: created > 0 && Number.isFinite(timestamp.getTime()) ? created : undefined,
    publishedAt: created > 0 && Number.isFinite(timestamp.getTime()) ? timestamp.toISOString() : undefined,
    author: {
      uid: text(author?.uid) || text(media.authorUserId),
      secUid,
      nickname: text(author?.nickname),
      douyinId: text(author?.uniqueId) || (author?.shortId !== "0" ? text(author?.shortId) : undefined),
      url: secUid ? "https://www.douyin.com/user/" + encodeURIComponent(secUid) : undefined,
    },
    hashtags: Array.from(new Set((media.textExtra || []).map((tag) => text(tag?.hashtagName)).filter(Boolean))),
    music: media.music && { title: text(media.music.title) || text(media.music.musicName), author: text(media.music.author) },
    stats: media.stats && {
      diggCount: number(media.stats.diggCount),
      commentCount: number(media.stats.commentCount),
      collectCount: number(media.stats.collectCount),
      shareCount: number(media.stats.shareCount),
    },
    parts: contentParts(media).map(({ kind, index }) => {
      if (kind === "article") return { kind, index }
      const slide = media.images?.[index - 1]
      const item = album ? (kind === "image" ? slide : slide?.video) : media.video
      return { index, kind, width: number(item?.width), height: number(item?.height), duration: number(item?.duration), bytes: number(item?.dataSize) }
    }),
    capturedAt: new Date().toISOString(),
  }
  return { filename: `作品_${id}.json`, data, blob: new Blob([JSON.stringify(data, null, 2) + "\n"], { type: "application/json;charset=utf-8" }) }
}
