import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { ArchiveHistory, parseArchiveJSON, type ArchiveRecord } from "../../../src/core/download/ArchiveHistory"
import { ArchiveBatch, batchDestination, BatchDestination, DIRECTORY_PERMISSION_ERROR } from "../../../src/core/download/BatchArchive"
import { Downloader } from "../../../src/core/download/Downloader"
import { Config } from "../../../src/core/Config"
import { MediaHandler } from "../../../src/handlers/MediaHandler"
import { plainName } from "../../../src/utils/string"
import { workMetadata } from "../../../src/core/download/WorkMetadata"
import { archivePath } from "../../../src/core/download/ArchivePathTemplate"
import { ProfileDownloadState } from "../../../src/core/download/ProfileDownloadState"
import { ProfileDownloadManager } from "../../../src/handlers/profile/ProfileDownloadManager"
import * as dom from "../../../src/utils/dom"

// The userscript reads saved features when its modules initialize.
vi.hoisted(() => vi.stubGlobal("localStorage", { getItem: () => null }))

const directoryId = "00000000-0000-4000-a000-000000000001"
const image = { workId: "1", kind: "image", index: 1 } as const
const video = { workId: "1", kind: "video", index: 2 } as const
const IMAGE_URL = "https://example.invalid/photo"
const VIDEO_URL = "https://example.invalid/clip"

describe("batch archive", () => {
  let folder: string
  let records: ArchiveRecord[]
  let history: ArchiveHistory
  let root: FileSystemDirectoryHandle
  let subdirectory: FileSystemDirectoryHandle
  let queryPermission: ReturnType<typeof vi.fn>
  let picker: ReturnType<typeof vi.fn>
  let failClose: boolean

  beforeEach(async () => {
    folder = await mkdtemp(join(tmpdir(), "dy-dl-archive-test-"))
    records = []
    failClose = false
    queryPermission = vi.fn().mockResolvedValue("granted")
    const getFileHandle =
      (base: string) =>
      async (name: string, { create = false } = {}) => {
        const path = join(base, name)
        if (!create && !(await readdir(base)).includes(name)) throw new DOMException("missing", "NotFoundError")
        if (create) await writeFile(path, "", { flag: "a" })
        return {
          getFile: async () => new Blob([await readFile(path)]),
          createWritable: async () => {
            let blob: Blob
            return {
              write: async (value: Blob) => {
                blob = value
              },
              close: async () => {
                if (failClose) throw new DOMException("test close", "QuotaExceededError")
                await writeFile(path, Buffer.from(await blob.arrayBuffer()))
              },
              abort: async () => {},
            }
          },
        }
      }
    subdirectory = {
      name: "theme",
      queryPermission,
      requestPermission: queryPermission,
      isSameEntry: async (handle: FileSystemHandle) => handle === subdirectory,
      getFileHandle: getFileHandle(folder),
      removeEntry: async (name: string) => rm(join(folder, name)),
    } as unknown as FileSystemDirectoryHandle
    const children = new Map<string, FileSystemDirectoryHandle>()
    const makeDirectory = (name: string, base: string): FileSystemDirectoryHandle => {
      const directory = {
        ...subdirectory,
        name,
        isSameEntry: async (handle: FileSystemHandle) => handle === directory,
        getFileHandle: getFileHandle(base),
        removeEntry: async (entry: string) => rm(join(base, entry)),
        getDirectoryHandle: async (entry: string) => {
          const path = join(base, entry)
          const prior = children.get(path)
          if (prior) return prior
          await mkdir(path)
          const child = makeDirectory(entry, path)
          children.set(path, child)
          return child
        },
      } as unknown as FileSystemDirectoryHandle
      return directory
    }
    root = makeDirectory("creator", folder)
    const directories = new Map()
    const settings = new Map()
    history = new ArchiveHistory()
    vi.spyOn(history, "directories").mockImplementation(async () => [...directories.values()])
    vi.spyOn(history, "saveDirectory").mockImplementation(async (directory) => {
      directories.set(directory.id, directory)
    })
    vi.spyOn(history, "directory").mockImplementation(async (id) => directories.get(id))
    vi.spyOn(history, "setting").mockImplementation(async (key) => settings.get(key))
    vi.spyOn(history, "saveSetting").mockImplementation(async (key, value) => {
      settings.set(key, value)
    })
    vi.spyOn(history, "record").mockImplementation(async (file) => {
      records.push(file)
    })
    vi.spyOn(history, "forMedia").mockImplementation(async (media) =>
      records.filter((item) => item.workId === media.workId && item.kind === media.kind && item.index === media.index),
    )
    picker = vi.fn()
    vi.stubGlobal("window", { showDirectoryPicker: picker })
    vi.stubGlobal("location", new URL("https://www.douyin.com/note/1"))
    let lock: Promise<unknown> = Promise.resolve()
    vi.stubGlobal("navigator", {
      locks: {
        request: (_name: string, action: () => Promise<unknown>) => {
          const next = lock.then(action)
          lock = next.catch(() => {})
          return next
        },
      },
    })
  })

  afterEach(async () => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    vi.useRealTimers()
    await rm(folder, { recursive: true })
  })

  function batch(force = false) {
    return new ArchiveBatch({ id: directoryId, label: "theme", handle: subdirectory }, force, history)
  }

  it("reuses the configured root and template after a reload without reopening the picker", async () => {
    const destination = new BatchDestination(history)
    await expect(destination.batch(false)).resolves.toBeUndefined()
    picker.mockResolvedValueOnce(root)
    const chosen = await destination.chooseRoot()
    await destination.save({ root: chosen, enabled: true, template: "artists/${user_dir}" })
    const reload = new BatchDestination(history)
    const archive = await reload.batch(false)
    expect(archive?.directory.handle).toBe(root)
    expect(archive?.template).toBe("artists/${user_dir}")
    expect(picker).toHaveBeenCalledTimes(1)
  })

  it("reuses verified external parts by default, and only fills missing parts in complete-copy mode", async () => {
    const destination = new BatchDestination(history)
    const config = { folder: "样例_12345", localOnly: false, onReuse: vi.fn() }
    await expect(destination.batch(false, { ...config, localOnly: true })).rejects.toThrow("本地保存目录")
    picker.mockResolvedValueOnce(root)
    const chosen = (await destination.chooseRoot())!
    await destination.save({ root: chosen, enabled: true, template: "ordinary" })
    const original = (await destination.batch(false))!
    const external = await original.forMedia({ awemeId: "1" })
    const blob = new Blob(["expected"])
    await external.save(image, blob, "original.jpg")
    const normal = (await destination.batch(false, config))!
    expect(await normal.hasFile(image)).toBe(true)
    expect(config.onReuse).toHaveBeenLastCalledWith(image, "other")
    const path = join(folder, "合集", config.folder)
    expect(await readdir(path)).toEqual([])
    const own = (await destination.batch(false, { ...config, localOnly: true }))!
    expect(await own.hasFile(image)).toBe(false)
    await own.save(image, blob, "001_part.jpg")
    await own.save(video, new Blob(["clip"]), "001_part.mp4")
    expect(await own.hasFile(image)).toBe(true)
    expect(config.onReuse).toHaveBeenLastCalledWith(image, "here")
    await writeFile(join(path, "001_part.jpg"), "modified")
    expect(await own.hasFile(image)).toBe(false)
    expect(await own.hasFile(video)).toBe(true)
    await own.save(image, blob, "001_part.jpg")
    expect(await readFile(join(path,"001_part.jpg"),"utf8")).toBe("modified")
    expect(await readFile(join(path,"001_part (2).jpg"),"utf8")).toBe("expected")
    expect(await readFile(join(folder,"ordinary","original.jpg"),"utf8")).toBe("expected")
    expect((await destination.read()).template).toBe("ordinary")
  })

  it("keeps the saved configuration after picker cancellation and blocks unauthorized writes", async () => {
    const destination = new BatchDestination(history)
    picker.mockResolvedValueOnce(root)
    const chosen = (await destination.chooseRoot())!
    const config = { root: chosen, enabled: true, template: "" }
    await destination.save(config)
    picker.mockRejectedValueOnce(new DOMException("cancel", "AbortError"))
    await expect(destination.chooseRoot(chosen)).resolves.toBeUndefined()
    expect(await destination.read()).toEqual(config)
    queryPermission.mockResolvedValue("denied")
    await expect(destination.batch(false)).rejects.toThrow(DIRECTORY_PERMISSION_ERROR)
    await expect(destination.authorize(chosen)).resolves.toBe(false)
    await destination.save({ ...config, enabled: false })
    await expect(destination.batch(false)).resolves.toBeUndefined()
  })

  it("rejects absolute paths, traversal and unsupported variables", () => {
    for (const input of ["D:/elsewhere", "/elsewhere", "ok/../outside", "x//y", "${unknown}", "${nickname.toString()}"]) {
      expect(() => archivePath(input)).toThrow()
    }
    expect(() => archivePath("${uid}", {})).toThrow("uid")
    expect(archivePath("固定目录\\${nickname}", { authorInfo: { nickname: "name/other" } })).toEqual(["固定目录", "name_other"])
  })

  it("continues in the original download mode only with confirmation when archive storage cannot be read", async () => {
    vi.useFakeTimers()
    vi.stubGlobal("window", { showDirectoryPicker: picker, addEventListener() {} })
    vi.spyOn(ProfileDownloadState, "migrateLegacyStorage").mockResolvedValue()
    vi.spyOn(ProfileDownloadState, "pruneOldStates").mockResolvedValue()
    const service = { isProfilePage: () => true, getProfileContext: () => ({ profileKey: "fixture" }) }
    const handler = new MediaHandler(new Downloader())
    const manager = new ProfileDownloadManager({ mediaHandler: handler, dataService: service as never })
    manager.jobState = ProfileDownloadState.create_default(service.getProfileContext())
    const run = vi.spyOn(manager as unknown as { _runDownloadLoop: () => Promise<void> }, "_runDownloadLoop").mockResolvedValue()
    const destination = new BatchDestination(history)
    const destinationBatch = vi.spyOn(manager.destination, "batch").mockImplementation((force) => destination.batch(force))
    vi.mocked(history.setting).mockRejectedValue(new Error("Storage unavailable"))
    const confirm = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true)
    vi.stubGlobal("confirm", confirm)

    await manager.startJob()
    expect(run).not.toHaveBeenCalled()
    expect(handler.downloading).toBe(false)
    await manager.startJob()
    expect(run).toHaveBeenCalledExactlyOnceWith({ archive: undefined, lookup: undefined })
    expect(confirm).toHaveBeenCalledTimes(2)

    destinationBatch.mockRejectedValue(new Error(DIRECTORY_PERMISSION_ERROR))
    await expect(manager.startJob()).rejects.toThrow(DIRECTORY_PERMISSION_ERROR)
    expect(confirm).toHaveBeenCalledTimes(2)
  })

  it("uses the original single-download mode when disabled and stops if the archive directory loses permission", async () => {
    vi.stubGlobal("document", { querySelector: () => null })
    const alert = vi.fn()
    vi.stubGlobal("alert", alert)
    const destination = new BatchDestination(history)
    vi.spyOn(batchDestination, "batch").mockImplementation((force) => destination.batch(force))
    const handler = new MediaHandler(new Downloader())
    handler.current_media = { awemeId: "1" } as typeof handler.current_media
    const download = vi.spyOn(handler, "_download_media_logic").mockResolvedValue({ ok: true })

    await handler._download_current_media_logic()
    expect(download).toHaveBeenCalledExactlyOnceWith(handler.current_media, { toastTarget: null })

    picker.mockResolvedValueOnce(root)
    await destination.save({ root: await destination.chooseRoot(), template: "", enabled: true })
    queryPermission.mockResolvedValue("denied")
    download.mockClear()
    await handler._download_current_media_logic()
    expect(download).not.toHaveBeenCalled()
    expect(alert).toHaveBeenCalledWith(expect.stringContaining(DIRECTORY_PERMISSION_ERROR))
  })

  it("uses the article URL for shortcuts and rejects an old heading after page navigation", async () => {
    vi.stubGlobal("location", new URL("https://www.douyin.com/article/987"))
    vi.stubGlobal("document", { querySelector: () => null })
    vi.spyOn(batchDestination, "batch").mockResolvedValue(undefined)
    vi.spyOn(batchDestination, "ordinaryLookup").mockResolvedValue(undefined)
    const handler = new MediaHandler(new Downloader())
    handler.current_media = { awemeId: "123", video: { playApi: VIDEO_URL } } as typeof handler.current_media
    const download = vi.spyOn(handler, "_download_media_logic").mockResolvedValue({ ok: true })
    await handler._download_current_media_logic()
    expect(download.mock.calls[0][0]).toMatchObject({ awemeId: "987", articleInfo: { articleId: "987" } })
    const button = { media: { awemeId: "987", articleInfo: { articleId: "987" } }, target: {} as HTMLElement }
    await handler._download_current_media_logic(button)
    expect(download.mock.calls[1][1]?.toastTarget).toBe(button.target)
    vi.stubGlobal("location", new URL("https://www.douyin.com/article/988"))
    await handler._download_current_media_logic(button)
    expect(download).toHaveBeenCalledTimes(2)
  })

  it("keeps author and favorites filters independent even without starting a download", () => {
    const preferences = new Map<string, string>()
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => preferences.get(key),
      setItem: (key: string, value: string) => preferences.set(key, value),
      removeItem: (key: string) => preferences.delete(key),
    })
    ProfileDownloadState.rememberSelection("author-a", "article")
    ProfileDownloadState.rememberSelection("author-b", "album")
    expect(ProfileDownloadState.selection("self:favorite")).toBe("all")
    ProfileDownloadState.rememberSelection("self:favorite", "video")
    expect(ProfileDownloadState.selection("author-a")).toBe("article")
    expect(ProfileDownloadState.selection("author-b")).toBe("album")
    ProfileDownloadState.rememberSelection("author-a", "all")
    expect(ProfileDownloadState.selection("author-a")).toBe("all")
    expect(ProfileDownloadState.selection("self:favorite")).toBe("video")
  })

  it("cleans symbols and composite emoji in generated names without modifying author data or fixed folders", () => {
    const nickname = "乐乐👨‍👩‍👧‍👦✨A🇨🇳B1️⃣C⭐️-é"
    const work = { authorInfo: { uid: "88", nickname }, desc: "标签#短片！" }
    expect(plainName(nickname)).toBe("乐乐_A_B_C_-é")
    expect(plainName("猫🐈‍⬛+狗🐶，カナ 한글 2026")).toBe("猫_狗_カナ 한글 2026")
    expect(archivePath("固定！/${nickname}/${user_dir}/${desc}", work, true)).toEqual(["固定！", "乐乐_A_B_C_-é", "88_乐乐_A_B_C_-é", "标签_短片_"])
    expect(archivePath("${nickname}", work)).toEqual([nickname])
    expect(work.authorInfo.nickname).toBe(nickname)
    expect(Config.default_features()).toMatchObject({ plain_names: false, save_work_metadata: false })
  })

  it("keeps one metadata snapshot beside the files, including original text and live slide parts only", async () => {
    const destination = new BatchDestination(history)
    picker.mockResolvedValueOnce(root)
    await destination.save({ root: await destination.chooseRoot(), template: "", enabled: true })
    const archive = (await destination.batch(false))!
    const work = {
      awemeId: "7717416426709520290",
      desc: "原文✨",
      createTime: 1700000000,
      authorInfo: { nickname: "猫🐾", secUid: "test", privateField: "sensitive" },
      images: [{ urlList: [IMAGE_URL], video: { playApi: VIDEO_URL } }],
      textExtra: [{ hashtagName: "作品" }],
    }
    const snapshot = workMetadata(work)
    expect(snapshot.data.parts.map((p) => [p.index, p.kind])).toEqual([
      [1, "image"],
      [1, "video"],
    ])
    expect(snapshot.data.url).toBe("https://www.douyin.com/note/" + work.awemeId)
    expect(snapshot.data.author.nickname).toBe("猫🐾")
    expect(snapshot.data.desc).toBe("原文✨")
    expect(await snapshot.blob.text()).not.toMatch(/example.invalid|sensitive/)
    expect(() => workMetadata({ awemeId: "../test" })).toThrow()
    await writeFile(join(folder, snapshot.filename), "prior")
    await Promise.all([archive.saveMetadata(snapshot), archive.saveMetadata(snapshot)])
    expect(await readFile(join(folder, snapshot.filename), "utf8")).toBe("prior")
    expect(await readdir(folder)).toHaveLength(2)
    expect(await readFile(join(folder, snapshot.filename.replace(".json", " (2).json")), "utf8")).toBe(await snapshot.blob.text())
    expect(records).toHaveLength(0)
  })

  it("reports a failed sidecar write and retries without touching verified media", async () => {
    const destination = new BatchDestination(history)
    picker.mockResolvedValueOnce(root)
    await destination.save({ root: await destination.chooseRoot(), template: "", enabled: true })
    const archive = (await destination.batch(false))!
    const handler = new MediaHandler(new Downloader())
    vi.spyOn(handler, "_build_filename").mockReturnValue("test")
    vi.spyOn(archive, "hasFile").mockResolvedValue(true)
    const run = () => handler._download_media_logic({ awemeId: "774", video: { playApi: VIDEO_URL } }, { archive, alertOnFail: false, toast: { update() {} } })
    const old = Config.global.features.save_work_metadata
    try {
      Config.global.features.save_work_metadata = false
      expect((await run()).ok).toBe(true)
      expect(await readdir(folder)).toEqual([])
      Config.global.features.save_work_metadata = true
      failClose = true
      expect((await run()).reason).toBe("metadata_failed")
      expect(await readdir(folder)).toEqual([])
      failClose = false
      expect((await run()).ok).toBe(true)
      expect(await readdir(folder)).toEqual(["作品_774.json"])
    } finally {
      Config.global.features.save_work_metadata = old
    }
  })

  it("repairs either half of a live slide without changing its index or fetching the other half", async () => {
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: vi.fn() })
    const destination = new BatchDestination(history)
    picker.mockResolvedValueOnce(root)
    await destination.save({ root: await destination.chooseRoot(), template: "", enabled: true })
    const archive = await destination.batch(false)
    const downloader = new Downloader()
    const handler = new MediaHandler(downloader)
    vi.spyOn(handler, "_build_filename").mockReturnValue("artist.v2")
    vi.spyOn(downloader, "download_postprocess").mockImplementation(async (blob) => ({ blob }))
    const fetched: string[] = []
    vi.stubGlobal("fetch", async (url: string, options?: RequestInit) => {
      if (options?.method === "HEAD") return new Response(null, { headers: { "content-type": "image/png" } })
      fetched.push(url)
      return new Response(new Blob([url], { type: url === VIDEO_URL ? "video/mp4" : "image/png" }))
    })
    const work = { awemeId: "1", images: [{ urlList: [IMAGE_URL + "1"] }, { downloadUrlList: [IMAGE_URL], video: { playApi: VIDEO_URL } }] }
    const run = async (contentSelection: "all" | "image" | "video" = "all") => {
      fetched.length = 0
      const result = await handler._download_media_logic(work, { archive, contentSelection, toast: { update() {} }, alertOnFail: false, addHistory: false })
      expect(result.ok).toBe(true)
      return fetched.slice()
    }
    expect(await run("video")).toEqual([VIDEO_URL])
    expect(records[0]).toMatchObject(video)
    expect(await run()).toEqual([IMAGE_URL + "1", IMAGE_URL])
    expect(records[2]).toMatchObject({ ...image, index: 2 })
    expect(await run()).toEqual([])
    expect((await readdir(folder)).sort()).toEqual(["artist_v2_1.png", "artist_v2_2.mp4", "artist_v2_2.png"])
    await rm(join(folder, "artist_v2_2.mp4"))
    expect(await run("image")).toEqual([])
    expect(await run()).toEqual([VIDEO_URL])
    await rm(join(folder, "artist_v2_2.png"))
    expect(await run()).toEqual([IMAGE_URL])
    expect(await run()).toEqual([])
  })

  it("archives a single download and only fetches missing parts in a later author batch", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] })
    vi.stubGlobal("window", { showDirectoryPicker: picker, addEventListener() {} })
    vi.stubGlobal("document", { querySelector: () => null })
    const alert = vi.fn()
    vi.stubGlobal("alert", alert)
    vi.spyOn(dom, "createToast").mockReturnValue({ update: vi.fn(), close: vi.fn() })
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: vi.fn() })
    vi.spyOn(ProfileDownloadState, "migrateLegacyStorage").mockResolvedValue()
    vi.spyOn(ProfileDownloadState, "pruneOldStates").mockResolvedValue()
    vi.spyOn(ProfileDownloadState, "save").mockResolvedValue()
    const destination = new BatchDestination(history)
    picker.mockResolvedValueOnce(root)
    await destination.save({ root: await destination.chooseRoot(), template: "artists/${uid}", enabled: true })
    vi.spyOn(batchDestination, "batch").mockImplementation((force) => destination.batch(force))

    const downloader = new Downloader()
    const anchor = vi.spyOn(downloader, "download_blob")
    const handler = new MediaHandler(downloader)
    const features = Config.global.features
    const previous = features.using_downloader
    features.using_downloader = "aria2"
    vi.spyOn(handler, "_build_filename").mockReturnValue("sample")
    vi.spyOn(downloader, "download_postprocess").mockImplementation(async (blob) => ({ blob }))
    let failVideo = true
    const fetcher = vi.fn(async (url: string, options?: RequestInit) => {
      if (options?.method === "HEAD") return new Response(null, { headers: { "content-type": "image/png" } })
      if (url === VIDEO_URL && failVideo) return new Response(null, { status: 503 })
      return url === IMAGE_URL ? new Response(new Blob(["image"], { type: "image/png" })) : new Response(new Blob(["video"], { type: "video/mp4" }))
    })
    vi.stubGlobal("fetch", fetcher)
    const work = { awemeId: "1", authorInfo: { uid: "10" }, images: [{ urlList: [IMAGE_URL] }, { video: { playApi: VIDEO_URL } }] }
    const subfolder = join(folder, "artists", "10")
    handler.current_media = work as typeof handler.current_media
    try {
      await handler.download_current_media()
      expect(alert).toHaveBeenCalledWith(expect.stringContaining("1/2"))
      expect(records).toEqual([expect.objectContaining(image)])
      expect(await readdir(subfolder)).toEqual(["sample_1.png"])

      const service = {
        isProfilePage: () => true,
        getProfileContext: () => ({ profileKey: "fixture" }),
        feedMediaCache: new Map([[work.awemeId, { ...work }]]),
      }
      const manager = new ProfileDownloadManager({ mediaHandler: handler, dataService: service as never })
      manager.jobState = ProfileDownloadState.create_default(service.getProfileContext())
      manager.selectedIds.add(work.awemeId)
      failVideo = false
      fetcher.mockClear()
      await manager.startJob()
      expect(fetcher.mock.calls).toEqual([[VIDEO_URL]])
      expect(records[1]).toMatchObject(video)
      expect(await readFile(join(subfolder, "sample_2.mp4"), "utf8")).toBe("video")
      expect(manager.jobState.downloadedIds).toEqual([work.awemeId])

      fetcher.mockClear()
      await manager.startJob()
      expect(fetcher).not.toHaveBeenCalled()
      expect(records).toHaveLength(2)
      expect((await readdir(subfolder)).sort()).toEqual(["sample_1.png", "sample_2.mp4"])
      expect(anchor).not.toHaveBeenCalled()
      expect(picker).toHaveBeenCalledTimes(1)
    } finally {
      features.using_downloader = previous
    }
  })

  it("preserves different files with the same name and makes separate copies when forced", async () => {
    const first = new Blob(["one"])
    const second = new Blob(["two"])
    await Promise.all([batch().save(image, first, "sample.png"), batch().save(video, second, "sample.png")])
    expect(await readFile(join(folder, "sample.png"), "utf8")).toBe("one")
    expect(await readFile(join(folder, "sample (2).png"), "utf8")).toBe("two")
    await batch().save(video, second, "sample.png")
    expect(await readdir(folder)).toHaveLength(2)
    const forced = batch(true)
    expect(await forced.hasFile(image)).toBe(false)
    await forced.save(image, first, "sample.png")
    expect(await forced.hasFile(image)).toBe(true)
    expect(await readdir(folder)).toContain("sample (3).png")
    await writeFile(join(folder, "sample (2).png"), "bad")
    expect(await batch().hasFile(video)).toBe(false)
  })

  it("records only a closed file and keeps write errors from falling back", async () => {
    const downloader = new Downloader()
    const anchor = vi.spyOn(downloader, "download_blob")
    const fetcher = vi.fn(async () => new Response(new Blob(["sample"], { type: "video/mp4" })))
    vi.stubGlobal("fetch", fetcher)
    failClose = true
    const result = await downloader.download_file_with_error(VIDEO_URL, "sample", [IMAGE_URL], {
      silent: true,
      mediaType: "video",
      archiveSink: (blob, filename) => batch().save(video, blob, filename),
    })
    expect(result).toMatchObject({ ok: false, saveFailed: true, error_msg: expect.stringContaining("配额") })
    expect(records).toHaveLength(0)
    expect(await readdir(folder)).toEqual([])
    expect(anchor).not.toHaveBeenCalled()
    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  it("projects imported JSON onto the history schema and rejects path traversal", async () => {
    await batch().save(image, new Blob(["sample"]), "sample.png")
    const json = (files: unknown[]) => JSON.stringify({ format: "dy-dl-local-archive", version: 1, files })
    expect(parseArchiveJSON(json([{ ...records[0], extra: "ignored" }]))).toEqual(records)
    expect(() => parseArchiveJSON(json([{ ...records[0], filename: "../outside" }]))).toThrow("无效记录")
    const legacy = { ...records[0], filename: "作者__正文_1.png", relativeDirectory: ["旧档", "作者__别名"] }
    expect(parseArchiveJSON(json([legacy]))).toEqual([legacy])
    expect(() => parseArchiveJSON(json([{ ...legacy, relativeDirectory: ["旧档", ".."] }]))).toThrow("无效记录")
    expect(() => parseArchiveJSON(json([{ ...legacy, relativeDirectory: ["D:"] }]))).toThrow("无效记录")
    expect(() => parseArchiveJSON(json([{ ...records[0], workId: 1 }]))).toThrow("无效记录")
  })

  it("expands template folders by work, keeping both types in the same child folder", async () => {
    const batch = new ArchiveBatch({ id: directoryId, label: "creator", handle: root }, false, history, "by-author/${uid}/${aweme_id}")
    const authorA = { awemeId: "1", authorInfo: { uid: "10", nickname: "name" } }
    const authorB = { awemeId: "2", authorInfo: { uid: "20", nickname: "name" } }
    const [first, same, other] = await Promise.all([batch.forMedia(authorA), batch.forMedia(authorA), batch.forMedia(authorB)])
    expect(first).toBe(same)
    await first.save(image, new Blob(["image"]), "sample.png")
    await same.save(video, new Blob(["video"]), "sample.mp4")
    await other.save({ ...image, workId: "2" }, new Blob(["other"]), "sample.png")
    const refreshed = new ArchiveBatch(batch.directory, false, history, batch.template)
    expect(await (await refreshed.forMedia(authorA)).hasFile(image)).toBe(true)
    expect((await readdir(join(folder, "by-author", "10", "1"))).sort()).toEqual(["sample.mp4", "sample.png"])
    expect(await readFile(join(folder, "by-author", "20", "2", "sample.png"), "utf8")).toBe("other")
  })
})
