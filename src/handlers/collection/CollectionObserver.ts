import { XhrInterceptor } from "../../core/XhrInterceptor"
import { Collection, isId, parsePage, type ListKind, type Page } from "./Collection"
import { activeId, readCollection } from "./CollectionDOM"

const paths = { mix: "/aweme/v1/web/mix/aweme/", series: "/aweme/v1/web/series/aweme/" }
interface PageSource {
  kind: ListKind
  mixId: string
  count: number
  aid?: string
  platform?: string
}

function source(url: string): PageSource | undefined {
  if (!url.includes("/mix/aweme/") && !url.includes("/series/aweme/")) return
  try {
    const u = new URL(url, location.href)
    if (u.origin !== location.origin) return
    const kind = u.pathname === paths.mix ? "mix" : u.pathname === paths.series ? "series" : null
    if (!kind) return
    const p = u.searchParams
    const mixId = p.get(kind + "_id")
    if (!isId(mixId)) return
    const count = Number(p.get("count"))
    const aid = p.get("aid") || ""
    return {
      kind,
      mixId,
      count: Number.isInteger(count) && count > 0 && count <= 30 ? count : 6,
      aid: /^\d{1,8}$/.test(aid) ? aid : undefined,
      platform: p.get("device_platform") === "webapp" ? "webapp" : undefined,
    }
  } catch {
    return
  }
}

// Only user-initiated paging issues requests. Never replay signed URLs or media requests.
export async function fromFirst(list: Collection, src: PageSource, signal: AbortSignal, changed: () => void) {
  if (src.mixId !== list.mixId || list.conflict) throw new Error("当前合集已变更。")
  let cursor = 0
  const seen = new Set<string>()
  const pageWindow = typeof unsafeWindow !== "undefined" ? unsafeWindow : window
  for (let i = 0; i < 300; i++) {
    signal.throwIfAborted()
    const u = new URL(paths[src.kind], location.origin)
    u.searchParams.set(src.kind + "_id", list.mixId)
    u.searchParams.set("cursor", String(cursor))
    u.searchParams.set("count", String(src.count))
    if (src.kind === "series") u.searchParams.set("pull_type", "2")
    if (src.aid) u.searchParams.set("aid", src.aid)
    if (src.platform) u.searchParams.set("device_platform", src.platform)
    const timeout = new AbortController()
    const timer = setTimeout(() => timeout.abort(), 15000)
    const cancel = () => timeout.abort()
    signal.addEventListener("abort", cancel, { once: true })
    let page: Page
    try {
      const res = await pageWindow.fetch(u.href, { credentials: "same-origin", redirect: "error", signal: timeout.signal })
      if (!res.ok) throw new Error("页面未允许加载合集（" + res.status + "），请在原页面确认访问状态。")
      const data = await res.json().catch(() => null)
      page = parsePage(src.kind, list.mixId, data)
    } finally {
      clearTimeout(timer)
      signal.removeEventListener("abort", cancel)
    }
    signal.throwIfAborted()
    if (i === 0 && !page.items.some((w) => w.index === 1)) throw new Error("页面没有返回第 1 集，已保留原清单。")
    if (page.items.every((row) => seen.has(row.id))) throw new Error("页面重复返回同一段，已停止补齐。")
    for (const row of page.items) seen.add(row.id)
    list.merge(page.items, page.last)
    changed()
    if (list.conflict) throw new Error(list.conflict)
    if (page.last || (list.complete && list.rows.every((w) => w.media))) return
    if (!page.next || page.next <= cursor) throw new Error("分页游标未前进，已停止补齐。")
    cursor = page.next
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  throw new Error("本次翻页已达到上限，已保留当前清单。")
}

export class CollectionObserver {
  list?: Collection
  private route = ""
  private generation = 0
  private pending = new Map<string, { src: PageSource; page: Page }[]>()
  private paging?: PageSource
  private abort?: AbortController
  private lastRevision = -1
  private lastList?: Collection
  private notify = () => {}
  expanded = false
  loading = false
  message = ""

  private syncRoute() {
    const id = activeId(new URL(location.href))
    const route = id ? location.pathname + "/" + id : ""
    if (route !== this.route) {
      this.route = route
      this.reset()
    }
    return id
  }

  private reset() {
    this.generation++
    this.abort?.abort()
    this.abort = undefined
    this.pending.clear()
    this.paging = undefined
    this.loading = false
    this.message = ""
    this.list = undefined
  }

  listen() {
    const hook = new XhrInterceptor()
    const capture = (url: string) => {
      const id = this.syncRoute()
      return id ? { src: source(url), generation: this.generation } : null
    }
    hook.on(
      (url) => !!source(url),
      (data: any, _body: unknown, xhr: XMLHttpRequest, _args: unknown, token: ReturnType<typeof capture>) => {
        if (!token?.src || xhr.status !== 200 || !this.syncRoute() || token.generation !== this.generation) return
        const src = token.src
        if (this.list && src.mixId !== this.list.mixId) return
        try {
          const page = parsePage(src.kind, src.mixId, data)
          const queue = this.pending.get(src.mixId) ?? []
          if (queue.length === 12) queue.shift()
          queue.push({ src, page })
          this.pending.set(src.mixId, queue)
          if (this.pending.size > 4) this.pending.delete([...this.pending.keys()][0])
          this.scan()
        } catch {
          if (this.list?.mixId === src.mixId) {
            this.message = "有一页未通过合集核对，已忽略。"
            this.notify()
          }
        }
      },
      capture,
    )
    hook.start()
    const win = typeof unsafeWindow === "undefined" ? window : unsafeWindow
    ;(win as any).navigation?.addEventListener("currententrychange", () => this.syncRoute())
  }

  start(notify: () => void) {
    this.notify = notify
    // A fast response can populate the model before the panel mounts.
    this.lastList = undefined
    this.lastRevision = -1
    this.scan()
    window.setInterval(() => {
      if (!document.hidden) this.scan()
    }, 1200)
    window.addEventListener("pageshow", () => this.scan())
  }

  scan() {
    const id = this.syncRoute()
    const found = id ? readCollection(id, this.expanded) : undefined
    if (!found) {
      if (this.list) this.reset()
    } else {
      if (this.list && this.list.mixId !== found.head.mixId) this.reset()
      const list = (this.list ??= new Collection(found.head))
      list.merge([found.head], false)
      if (found.mismatch) {
        this.message = "列表行与作品数据不一致，请刷新页面后核对。"
        if (!list.conflict) {
          list.conflict = this.message
          list.revision++
        }
      } else list.merge(found.rows, found.last)
      this.paging ??= { kind: found.kind, mixId: list.mixId, count: 6 }
      for (const item of this.pending.get(list.mixId) ?? []) {
        this.paging = item.src
        list.merge(item.page.items, item.page.last)
      }
      this.pending.clear()
    }
    if (this.list !== this.lastList || (this.list?.revision ?? -1) !== this.lastRevision) {
      this.lastList = this.list
      this.lastRevision = this.list?.revision ?? -1
      this.notify()
    }
    return this.list
  }

  stop() {
    this.abort?.abort()
  }

  async fill() {
    const list = this.scan()
    if (!list || !this.paging || list.conflict || this.loading) return
    const request = (this.abort = new AbortController())
    this.loading = true
    this.message = ""
    this.notify()
    try {
      await fromFirst(list, this.paging, request.signal, () => {
        this.syncRoute()
        if (this.list === list) this.notify()
      })
      if (this.list === list && !list.complete) this.message = "已到本次列表末页，仍有集数待核对。"
    } catch (error) {
      if (this.list === list)
        this.message = request.signal.aborted ? "已停止补齐。" : error instanceof TypeError ? "合集加载受限，请在原页面查看首集或手动加载。" : String((error as Error).message)
    } finally {
      if (this.abort === request) {
        this.loading = false
        this.abort = undefined
        this.notify()
      }
    }
  }
}

export const collections = new CollectionObserver()
