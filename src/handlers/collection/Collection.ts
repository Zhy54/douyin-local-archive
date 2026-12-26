import { articleMedia, isArticle } from "../article/Article"
import type { MediaLite } from "../../types/lite"

export interface Episode {
  id: string
  mixId: string
  name: string
  index: number
  total?: number
  media?: MediaLite
}

export type ListKind = "mix" | "series"
export interface Page {
  mixId: string
  kind: ListKind
  items: Episode[]
  last: boolean
  next?: number
}

export function isId(value: unknown): value is string {
  // Douyin IDs are longer than the JavaScript integer precision limit.
  return typeof value === "string" && /^[1-9]\d{0,29}$/.test(value)
}

const positive = (n: unknown): number | undefined => {
  const x = typeof n === "string" && /^\d+$/.test(n) ? Number(n) : n
  return typeof x === "number" && Number.isSafeInteger(x) && x > 0 ? x : undefined
}
const urls = (list: unknown): string[] => (Array.isArray(list) ? list.filter((url) => typeof url === "string" && /^(?:https?:)?\/\//i.test(url)) : [])

// Convert only the fields consumed by the existing downloader, history and metadata.
function rawVideo(v: any) {
  if (!v) return undefined
  const convert = (row: any) => {
    const addresses = urls(row.play_addr?.url_list)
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
      bitRate: row.bit_rate,
    }
  }
  return {
    ...convert(v),
    bitRateList: Array.isArray(v.bit_rate) ? v.bit_rate.filter(Boolean).map(convert) : [],
    playApiH265: urls(v.play_addr_h265?.url_list)[0],
    originCoverUrlList: urls(v.origin_cover?.url_list),
  }
}

function rawMedia(w: any): MediaLite {
  if (isArticle({ articleInfo: { articleId: w.article_info?.article_id }, awemeType: w.aweme_type })) return articleMedia(w)
  const a = w.author || {},
    s = w.statistics || {}
  return {
    awemeId: w.aweme_id,
    desc: w.desc || "",
    createTime: w.create_time,
    authorUserId: a.uid,
    authorInfo: { uid: a.uid, secUid: a.sec_uid, nickname: a.nickname, uniqueId: a.unique_id, shortId: a.short_id },
    textExtra: Array.isArray(w.text_extra) ? w.text_extra.map((t: any) => ({ hashtagName: t?.hashtag_name })) : [],
    music: w.music && { title: w.music.title, musicName: w.music.title, author: w.music.author },
    shareInfo: { shareUrl: w.share_url },
    stats: { diggCount: s.digg_count, commentCount: s.comment_count, collectCount: s.collect_count, shareCount: s.share_count },
    images: Array.isArray(w.images)
      ? w.images.map((i: any) => ({
          urlList: urls(i?.url_list),
          downloadUrlList: urls(i?.download_url_list),
          width: i?.width,
          height: i?.height,
          video: rawVideo(i?.video),
        }))
      : [],
    video: rawVideo(w.video),
  }
}
function hasVideo(v: any) {
  return !!(
    v?.playApi ||
    v?.playApiH265 ||
    v?.playAddr?.some?.((a: any) => a?.src) ||
    v?.bitRateList?.some?.((br: any) => br?.format !== "dash" && (br?.playApi || br?.playAddr?.some?.((a: any) => a?.src)))
  )
}

export function episode(w: any): Episode | undefined {
  if (!w || typeof w !== "object") return
  const raw = typeof w.aweme_id !== "undefined"
  const id = raw ? w.aweme_id : w.awemeId
  const m = raw ? w.mix_info : w.mixInfo
  const mixId = raw ? m?.mix_id : m?.mixId
  const index = positive(raw ? m?.statis?.current_episode : m?.currentEpisode)
  if (!isId(id) || !isId(mixId) || !index) return
  const name = raw ? m.mix_name : m.mixName
  const total = positive(raw ? m.statis?.updated_to_episode : m.totalEpisode)
  const media: MediaLite = raw ? rawMedia(w) : w
  const album = Array.isArray(media.images) && media.images.length > 0
  // For an album the top-level video can be a preview, even when every slide is still.
  const available = isArticle(media)
    ? !media.articleInfo?.articleId || media.articleInfo.articleId === id
    : album
      ? media.images!.every((i) => i && (i.urlList?.some(Boolean) || i.downloadUrlList?.some(Boolean) || hasVideo(i.video)) && (!i.video || hasVideo(i.video)))
      : (w.aweme_type ?? w.awemeType) !== 68 && hasVideo(media.video)
  return {
    id,
    mixId,
    index,
    total,
    name: typeof name === "string" ? name.trim() : "",
    media: available && media.authorInfo && !media.isPrivate && !w.status?.is_private ? media : undefined,
  }
}

export function parsePage(kind: ListKind, mixId: string, body: any): Page {
  if (!isId(mixId) || body?.status_code !== 0 || !Array.isArray(body.aweme_list) || !body.aweme_list.length) throw new Error("未收到可核对的合集列表，请确认页面已正常加载。")
  let mapping = body.item_id_to_episode
  if (typeof mapping === "string" && mapping) {
    try {
      mapping = JSON.parse(mapping)
    } catch {
      throw new Error("合集集序映射无法解析。")
    }
  }
  const items = body.aweme_list.map((work: any) => {
    const item = episode(work)
    if (!item || item.mixId !== mixId || (mapping && mapping[item.id] != null && positive(mapping[item.id]) !== item.index)) throw new Error("合集编号或集序不一致，已忽略本页。")
    return item
  })
  return { kind, mixId, items, last: body.has_more === 0 || body.has_more === false, next: positive(kind === "series" ? body.max_cursor : body.cursor) }
}

function interval(a: number, b: number) {
  return a === b ? String(a) : a + "–" + b
}

export class Collection {
  readonly mixId: string
  name: string
  total?: number
  tail = false
  conflict = ""
  private entries = new Map<number, Episode>()
  private positions = new Map<string, number>()
  revision = 0

  constructor(current: Episode) {
    this.mixId = current.mixId
    this.name = current.name
    this.merge([current], false)
  }

  // Check a whole page before admitting any of it. A later page can overlap a prior one.
  merge(items: Episode[], last: boolean) {
    if (this.conflict || !items.length || items.some((w) => w.mixId !== this.mixId)) return false
    let total = this.total
    const page = new Map<number, Episode>(),
      ids = new Map<string, number>()
    for (const item of items) {
      const known = page.get(item.index) ?? this.entries.get(item.index)
      const at = ids.get(item.id) ?? this.positions.get(item.id)
      total ??= item.total
      if ((known && known.id !== item.id) || (at && at !== item.index) || (item.total && total !== item.total) || (total && item.index > total)) {
        this.conflict = "合集中出现不同的集序、作品编号或末集，请刷新后重新核对。"
        this.revision++
        return false
      }
      page.set(item.index, item)
      ids.set(item.id, item.index)
    }
    if (total && !this.total && [...this.entries.keys(), ...page.keys()].some((index) => index > total!)) {
      this.conflict = "末集与已识别的集序不符，请刷新后重新核对。"
      this.revision++
      return false
    }
    const before = this.revision
    if (total !== this.total) {
      this.total = total
      this.revision++
    }
    for (const item of page.values()) {
      const prior = this.entries.get(item.index)
      if (!prior || (!prior.media && item.media)) {
        this.entries.set(item.index, item)
        this.positions.set(item.id, item.index)
        this.revision++
      }
      if (!this.name && item.name) {
        this.name = item.name
        this.revision++
      }
    }
    if (last && total && page.has(total) && !this.tail) {
      this.tail = true
      this.revision++
    }
    return before !== this.revision
  }

  get rows() {
    return [...this.entries.values()].sort((a, b) => a.index - b.index)
  }
  get complete() {
    return !!this.total && this.tail && this.entries.size === this.total && !this.conflict
  }
  get missing() {
    const spans: string[] = []
    let next = 1
    for (const { index } of this.rows) {
      if (index > next) spans.push(interval(next, index - 1))
      next = index + 1
    }
    if (this.total && next <= this.total) spans.push(interval(next, this.total))
    return spans.join("、")
  }
}

export function selectEpisodes(input: string, rows: Episode[]) {
  const ranges = input
    .trim()
    .split(/[,，、\s]+/)
    .map((part) => {
      const match = part.match(/^(\d+)(?:[-–~至](\d+))?$/)
      const start = positive(match?.[1]),
        end = positive(match?.[2] ?? match?.[1])
      if (!start || !end || start > end) throw new Error("请填写正序集数，例如 1-4、7、10-12。")
      return { start, end }
    })
  return rows.filter((w) => w.media && ranges.some((r) => w.index >= r.start && w.index <= r.end))
}
