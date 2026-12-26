import { archiveHistory, type ArchiveRecord } from "../../core/download/ArchiveHistory"
import { type ArchiveBatch, writeArchiveFile } from "../../core/download/BatchArchive"
import { workMetadata } from "../../core/download/WorkMetadata"
import { articleStem, markdown, type Article, type ArticleOptions } from "./Article"
import type { ArticleFiles } from "./ArticleZip"

async function hash(blob: Blob) {
  const sum = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer())
  return [...new Uint8Array(sum)].map((x) => x.toString(16).padStart(2, "0")).join("")
}
const num = (index: number) => String(index).padStart(3, "0")

async function existing(dir: FileSystemDirectoryHandle, name: string) {
  try {
    return await dir.getFileHandle(name)
  } catch (error) {
    if ((error as Error).name === "NotFoundError") return null
    if ((error as Error).name === "TypeMismatchError") return "folder"
    throw error
  }
}

async function write(dir: ArchiveBatch, name: string, blob: Blob, kind: ArchiveRecord["kind"], index: number, doc: Article, revision: string) {
  const handle = dir.directory.handle
  if (await existing(handle, name)) throw new Error("文章目录出现同名文件，请重试。")
  const file = await handle.getFileHandle(name, { create: true })
  try {
    await writeArchiveFile(file, blob)
  } catch (e) {
    if ((await file.getFile()).size === 0) await handle.removeEntry(name)
    throw e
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
    articleRevision: revision,
  })
}

interface Target {
  stem: string
  folder: ArchiveBatch
  found: Map<number, string>
  hasBody: boolean
}

// Never mix a different export's pictures into a relative-link tree. Refuse to replace edits.
async function target(parent: ArchiveBatch, doc: Article, base: string, revision: string): Promise<Target> {
  const records = (await archiveHistory.forWorks([doc.id]))[0]?.records?.filter((r) => r.articleRevision === revision) ?? []
  const root = parent.directory.handle
  for (let suffix = 1; suffix <= 999; suffix++) {
    const stem = suffix === 1 ? base : base + "_" + suffix
    const name = stem + ".md"
    const file = await existing(root, name)
    if (file === "folder") continue
    if (file) {
      const record = records.find((r) => r.directoryId === parent.directory.id && r.kind === "article" && r.filename === name)
      if (parent.force || !record || (await hash(await file.getFile())) !== record.sha256) continue
    }
    let handle: FileSystemDirectoryHandle | undefined
    try {
      handle = await root.getDirectoryHandle(stem)
    } catch (e) {
      if ((e as Error).name === "TypeMismatchError") continue
      if ((e as Error).name !== "NotFoundError") throw e
    }
    const found = new Map<number, string>()
    if (handle) {
      if (parent.force) continue
      let conflict = false
      const files = handle as FileSystemDirectoryHandle & { values(): AsyncIterable<FileSystemHandle> }
      for await (const item of files.values()) {
        if (item.kind !== "file") {
          conflict = true
          break
        }
        const possible = records.filter(
          (r) =>
            r.kind === "article-image" &&
            r.filename === item.name &&
            r.index <= doc.figures.length &&
            item.name.startsWith(num(r.index) + ".") &&
            /^\d+\.(webp|jpg|png|gif|avif)$/.test(item.name),
        )
        if (!possible.length) {
          conflict = true
          break
        }
        const saved = await (item as FileSystemFileHandle).getFile()
        const digest = await hash(saved)
        const r = possible.find((entry) => entry.sha256 === digest && entry.bytes === saved.size)
        if (!r || found.has(r.index)) {
          conflict = true
          break
        }
        found.set(r.index, item.name)
      }
      if (conflict) continue
    }
    return { stem, folder: await parent.forPath([stem]), found, hasBody: !!file }
  }
  throw new Error("没有可用的文章文件名。")
}

export interface ArticleJob {
  settings: ArticleOptions
  plain: boolean
  metadata: boolean
  prefix?: string
  archive?: ArchiveBatch
  progress?: (message: string) => void
}

export async function saveDocument(doc: Article, job: ArticleJob, fetchImage: (index: number) => Promise<{ ext: string; blob: Blob }>) {
  const archive = job.archive
  const base = articleStem(doc, job.plain, job.prefix)
  const files: ArticleFiles = new Map()
  const profile = doc.figures.length ? (job.settings.codec === "original" ? "original" : job.settings) : null
  const revision = await hash(
    new Blob([
      JSON.stringify([
        doc.title,
        doc.author,
        doc.stamp,
        doc.text,
        doc.figures.map((f) => [f.alt, f.width, f.height, new URL(f.urls[f.urls.length - 1]).pathname.split("~")[0]]),
        profile,
      ]),
    ]),
  )
  const output = archive ? await target(archive, doc, base, revision) : null
  const stem = output?.stem ?? base
  const names: string[] = []
  const path = "文章/" + stem
  if (!archive) files.set(path + "/", new Blob())
  for (let i = 0; i < doc.figures.length; i++) {
    const index = i + 1
    const prior = output?.found.get(index)
    if (prior) {
      names.push(prior)
      continue
    }
    job.progress?.("保存配图 " + index + " / " + doc.figures.length)
    const { ext, blob } = await fetchImage(i)
    const name = num(index) + "." + ext
    if (output) await write(output.folder, name, blob, "article-image", index, doc, revision)
    else files.set(path + "/" + name, blob)
    names.push(name)
  }
  const body = new Blob([markdown(doc, stem, names)], { type: "text/markdown;charset=utf-8" })
  if (job.metadata) {
    const snapshot = workMetadata(doc.media)
    if (archive) await archive.saveMetadata(snapshot)
    else files.set("文章/" + snapshot.filename, snapshot.blob)
  }
  if (archive) {
    if (output?.hasBody) {
      const prior = await (await archive.directory.handle.getFileHandle(stem + ".md")).getFile()
      if ((await hash(prior)) !== (await hash(body))) throw new Error("配图类型或正文发生变化，请保留原件并另存。")
    } else await write(archive, stem + ".md", body, "article", 1, doc, revision)
  } else files.set(path + ".md", body)
  return { files, stem, reused: output?.found.size ?? 0 }
}
