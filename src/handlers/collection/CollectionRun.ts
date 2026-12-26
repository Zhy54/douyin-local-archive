import { Config } from "../../core/Config"
import { normalizePathSegment, plainName } from "../../utils/string"
import type { MediaHandler } from "../MediaHandler"
import { ProfileDataService } from "../profile/ProfileDataService"
import { ProfileDownloadManager } from "../profile/ProfileDownloadManager"
import type { Collection, Episode } from "./Collection"

export function collectionFolder(list: Collection) {
  const name = list.name || "未命名合集"
  return normalizePathSegment(Config.global.features.plain_names ? plainName(name) : name, { maxLength: 62 }) + "_" + list.mixId
}

// A running or paused collection keeps its own cache, controls, status key and target.
// The normal page handler can keep observing the page independently.
export class CollectionRun {
  readonly manager: ProfileDownloadManager
  readonly rows: Episode[]
  readonly name: string
  readonly folder: string
  private hits = new Map<string, "here" | "other">()
  private otherWorks = new Set<string>()
  private off?: () => void
  busy = false
  error = ""
  done = false

  constructor(
    readonly list: Collection,
    selection: ReadonlySet<string>,
    localOnly: boolean,
    handler: MediaHandler,
    private notify: () => void,
  ) {
    this.name = list.name || list.mixId
    this.folder = collectionFolder(list)
    this.rows = list.rows.filter((row) => selection.has(row.id) && row.media)
    if (!this.rows.length || list.conflict) throw new Error("请先选择可下载的集数。")
    const dataService = new ProfileDataService()
    for (const row of this.rows) dataService.feedMediaCache.set(row.id, row.media)
    this.manager = new ProfileDownloadManager({
      dataService,
      mediaHandler: handler,
      collection: {
        mixId: list.mixId,
        name: this.name,
        folder: this.folder,
        localOnly,
        order: new Map(this.rows.map((row) => [row.id, row.index])),
        onReuse: ({ workId, kind, index }, source) => {
          this.hits.set([workId, kind, index].join("/"), source)
          if (source === "other") this.otherWorks.add(workId)
        },
      },
    })
  }

  get paused() {
    return !this.done && !this.busy && this.manager.jobState?.status === "paused"
  }
  get reuse() {
    const values = [...this.hits.values()]
    return { here: values.filter((x) => x === "here").length, other: values.filter((x) => x === "other").length }
  }
  reused(id: string) {
    return this.otherWorks.has(id)
  }

  async run(resume = false) {
    if (this.busy || this.done) return
    this.busy = true
    this.error = ""
    this.notify()
    try {
      if (!resume) {
        await this.manager.collect()
        this.manager.markSelectMany(
          this.rows.map((r) => r.id),
          true,
        )
        this.off = this.manager.on("stateChanged", this.notify)
        await this.manager.startJob()
      } else await this.manager.resumeJob()
      this.done = this.manager.jobState?.status !== "paused"
    } catch (error) {
      this.error = error instanceof Error ? error.message : "启动失败，请检查保存设置。"
      this.done = true
    } finally {
      this.busy = false
      if (this.done) this.off?.()
      this.notify()
    }
  }

  async end() {
    if (!this.paused) return
    await this.manager.endJob()
    this.off?.()
    this.done = true
    this.notify()
  }
}
