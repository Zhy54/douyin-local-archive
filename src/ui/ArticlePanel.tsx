import { render } from "preact"
import { useEffect, useRef, useState } from "preact/hooks"
import { batchDestination } from "../core/download/BatchArchive"
import { backupArchiveAfterBatch } from "../core/download/ArchiveBackup"
import type { MediaHandler } from "../handlers/MediaHandler"
import type { ProfileDataService } from "../handlers/profile/ProfileDataService"
import { articleId, articleLinks, articleUrl, defaults, edges, isArticle, optionsFor, type ArticleOptions } from "../handlers/article/Article"
import { downloadArticle, loadOptions, publishArticles, saveOptions } from "../handlers/article/ArticleDownload"
import type { ArticleFiles } from "../handlers/article/ArticleZip"
import { panelStyles } from "./collectionStyles"
import { ArticleTitle } from "./ArticleTitle"

const extraStyles = `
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
`
interface Report {
  id: string
  ok: boolean
  label: string
}
interface Props {
  handler: MediaHandler
  data: ProfileDataService
}
function currentId() {
  return articleId(location.href)
}
function description(error: unknown) {
  return error instanceof Error ? error.message.slice(0, 180) : "未完成，请重试。"
}
function ArticlePanel({ handler, data }: Props) {
  const [current, setCurrent] = useState(currentId)
  const [inline, setInline] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [input, setInput] = useState("")
  const [options, setOptions] = useState<ArticleOptions>(defaults)
  const [target, setTarget] = useState("")
  const [reports, setReports] = useState<Report[]>([])
  const [status, setStatus] = useState("")
  const [error, setError] = useState("")
  const [phase, setPhase] = useState<"ready" | "running" | "pausing" | "paused">("ready")
  const pause = useRef(false)
  const resume = useRef<(() => void) | null>(null)
  const stop = useRef(false)
  const runLock = useRef(false)
  const autoLink = useRef(false)
  const [total, setTotal] = useState(0)
  const busy = phase !== "ready"
  const { ids, invalid } = articleLinks(input)
  const failed = reports.filter((r) => !r.ok)
  const original = options.codec === "original"
  const editLinks = (value: string, automatic = false) => {
    autoLink.current = automatic
    setInput(value)
    setError("")
    setStatus("")
    setReports([])
  }
  const setLinks = (entries: string[]) => editLinks([...new Set(entries)].map(articleUrl).join("\n"))
  const open = () => {
    const id = currentId()
    setCurrent(id)
    if (!busy && id && (!input.trim() || (autoLink.current && input !== articleUrl(id)))) editLinks(articleUrl(id), true)
    setExpanded(true)
  }
  useEffect(() => {
    const title = new ArticleTitle(handler)
    const sync = () => {
      const id = currentId()
      setCurrent(id)
      setInline(title.sync(id))
    }
    sync()
    const timer = window.setInterval(sync, 900)
    window.addEventListener("popstate", sync)
    return () => {
      clearInterval(timer)
      window.removeEventListener("popstate", sync)
      title.clear()
    }
  }, [])
  useEffect(() => {
    // Follow page navigation only until the user edits the queue. Never change an active batch.
    if (!busy && autoLink.current) {
      const value = current ? articleUrl(current) : ""
      if (value !== input) editLinks(value, true)
    }
  }, [current, busy])
  useEffect(() => {
    window.addEventListener("dy-dl-open-articles", open)
    return () => window.removeEventListener("dy-dl-open-articles", open)
  }, [input, busy])
  useEffect(() => {
    if (!expanded || busy) return
    let valid = true
    void Promise.all([loadOptions(), batchDestination.read()])
      .then(([pref, d]) => {
        if (!valid) return
        setOptions(pref)
        setTarget(d.enabled ? "本地目录 · " + [d.root ? d.root.label || "已选目录" : "未授权", d.template, "文章"].filter(Boolean).join(" / ") : "浏览器下载 · 本批合为一个 ZIP")
      })
      .catch(() => {
        if (valid) setError("无法读取保存设置，请检查本地存储。")
      })
    return () => {
      valid = false
    }
  }, [expanded, busy])
  const choose = (change: Partial<ArticleOptions>) => {
    setOptions(optionsFor({ ...options, ...change }))
    setStatus("")
  }
  const collect = () => {
    const found = data
      .collectCurrentFeedMedia()
      .filter(isArticle)
      .map((m) => m.awemeId)
    if (!found.length) {
      setError("当前列表还没有识别到文章。可粘贴独立文章链接。")
      return
    }
    setLinks([...ids, ...found])
  }
  const release = () => {
    pause.current = false
    resume.current?.()
    resume.current = null
  }
  const start = async (queue: string[]) => {
    if (runLock.current || !queue.length) return
    if (autoLink.current && queue[0] !== currentId()) {
      setCurrent(currentId())
      return
    }
    if (handler.downloading) {
      setError("请先完成其他下载任务。")
      return
    }
    runLock.current = true
    const unlock = handler._flag_start_download()
    setPhase("running")
    setTotal(queue.length)
    setReports([])
    setError("")
    setStatus("准备保存…")
    stop.current = false
    pause.current = false
    const result: Report[] = []
    let archive
    try {
      const settings = optionsFor(options)
      await saveOptions(settings)
      archive = await batchDestination.batch(false)
      const bundle: ArticleFiles | undefined = archive ? undefined : new Map()
      for (const [i, id] of queue.entries()) {
        if (pause.current && !stop.current) {
          setPhase("paused")
          setStatus("已暂停 · 已处理 " + i + " / " + queue.length)
          await new Promise<void>((resolve) => {
            resume.current = resolve
          })
          setPhase("running")
        }
        if (stop.current) break
        const progress = (msg: string) => setStatus(i + 1 + " / " + queue.length + " · " + msg)
        progress("读取文章")
        try {
          const row = await downloadArticle(id, handler.downloader, { media: data.feedMediaCache.get(id), settings, archive, bundle, progress })
          result.push({ id, ok: true, label: row.title + " · " + row.count + " 张图" + (row.reused ? "，复用 " + row.reused + " 张" : "") })
        } catch (e) {
          result.push({ id, ok: false, label: description(e) })
        }
        setReports(result.slice())
        if (i + 1 < queue.length) await new Promise((r) => setTimeout(r, 500))
      }
      const successes = result.filter((r) => r.ok)
      if (bundle?.size) {
        setStatus("正在打包…")
        try {
          await publishArticles(
            bundle,
            successes.map((row) => row.id),
            handler.downloader,
          )
        } catch (e) {
          setReports(result.map((r) => (r.ok ? { ...r, ok: false, label: "未交给浏览器，请重试或分批保存。" } : r)))
          throw e
        }
      }
      const backup = archive ? await backupArchiveAfterBatch() : ""
      setStatus((stop.current ? "已停止 · " : "") + (archive ? "已保存 " : "已交给浏览器 ") + successes.length + " / " + queue.length + " 篇" + (backup ? " · " + backup : ""))
      if (!archive && !successes.length) setStatus("没有可导出的文章。")
    } catch (e) {
      setError(description(e))
      setStatus("本批未完成。")
    } finally {
      release()
      unlock()
      runLock.current = false
      setPhase("ready")
    }
  }
  if (!expanded)
    return current || busy ? (
      <button class="launch" onClick={open}>
        {busy ? (phase === "paused" ? "文章已暂停" : "文章下载中") : inline ? "文章批量下载" : "下载文章"}
      </button>
    ) : null
  return (
    <section
      aria-label="文章下载"
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.key === "Escape") setExpanded(false)
      }}
    >
      <header>
        <div>
          <small>文章下载</small>
          <strong>Markdown 与同名图片目录</strong>
        </div>
        <button onClick={() => setExpanded(false)}>收起</button>
      </header>
      <div class="line">
        <b>文章链接 · {ids.length} 篇</b>
        <div class="actions">
          {current && (
            <button class="link" disabled={busy || !!invalid} onClick={() => setLinks([...ids, current])}>
              加入当前文章
            </button>
          )}
          {data.isProfilePage() && (
            <button class="link" disabled={busy || !!invalid} onClick={collect}>
              加入已加载文章
            </button>
          )}
          <button class="link" disabled={busy} onClick={() => setLinks([])}>
            清空
          </button>
        </div>
      </div>
      <textarea
        aria-label="文章链接"
        rows={3}
        spellcheck={false}
        disabled={busy}
        value={input}
        placeholder="每行一个 https://www.douyin.com/article/… 链接，重复编号自动合并"
        onInput={(e) => editLinks(e.currentTarget.value)}
      />
      {!!invalid && <div class="warn">有 {invalid} 项不是完整的抖音文章链接，请修正后再保存。</div>}
      <div class="line">
        <b>配图</b>
        <select disabled={busy} aria-label="文章图片格式" value={options.codec} onChange={(e) => choose({ codec: e.currentTarget.value as ArticleOptions["codec"] })}>
          <option value="webp">WebP</option>
          <option value="jpg">JPEG</option>
          <option value="original">原始页面图片</option>
        </select>
        <select
          disabled={original || busy}
          aria-label="文章图片最长边"
          value={original ? "default" : options.edge}
          onChange={(e) => choose({ edge: e.currentTarget.value as ArticleOptions["edge"] })}
        >
          {Object.entries(edges).map(([value, label]) => (
            <option key={value} value={value}>
              {value === "default" ? label : "最长边 " + label + " px"}
            </option>
          ))}
        </select>
      </div>
      {!original && (
        <label>
          质量{" "}
          <input
            type="range"
            aria-label="文章图片质量"
            min="10"
            max="100"
            value={options.quality}
            disabled={busy}
            onInput={(e) => choose({ quality: Number(e.currentTarget.value) })}
          />
          <output>{options.quality}</output>
        </label>
      )}
      <div class="line">
        <span>下载时记住这些选项</span>
        <button
          class="link"
          disabled={busy}
          onClick={() =>
            void saveOptions(options)
              .then(() => setStatus("文章选项已保存。"))
              .catch((e) => setError(description(e)))
          }
        >
          只保存选项
        </button>
      </div>
      <div class="destination">
        <span class="hint">{target}</span>
        <button
          class="link"
          disabled={busy}
          onClick={() => {
            setExpanded(false)
            void handler.open_config_modal()
          }}
        >
          设置保存目录
        </button>
      </div>
      {busy && <progress max={total || 1} value={reports.length} />}
      <div role="status" class="hint">
        {status}
      </div>
      {error && (
        <div role="alert" class="warn">
          {error}
        </div>
      )}
      {!!reports.length && (
        <div class="rows">
          {reports.map((r) => (
            <div key={r.id} class="row">
              <a target="_blank" rel="noopener noreferrer" href={articleUrl(r.id)}>
                原文
              </a>
              <span class={r.ok ? "desc" : "warn"}>{r.label}</span>
            </div>
          ))}
        </div>
      )}
      <div class="actions">
        {busy ? (
          <>
            {phase === "paused" ? (
              <button class="primary" onClick={release}>
                继续
              </button>
            ) : (
              <button
                disabled={phase === "pausing"}
                onClick={() => {
                  pause.current = true
                  setPhase("pausing")
                }}
              >
                {phase === "pausing" ? "等待当前文章" : "暂停"}
              </button>
            )}
            <button
              onClick={() => {
                stop.current = true
                release()
                setStatus("正在结束，保留已完成的文章。")
              }}
            >
              结束
            </button>
          </>
        ) : (
          <>
            {failed.length > 0 && <button onClick={() => void start(failed.map((r) => r.id))}>重试失败项 ({failed.length})</button>}
            <button class="primary" disabled={!ids.length || !!invalid} onClick={() => void start(ids)}>
              保存文章 ({ids.length})
            </button>
          </>
        )}
      </div>
    </section>
  )
}

export function mountArticlePanel(handler: MediaHandler, data: ProfileDataService) {
  const host = document.createElement("div")
  host.id = "dy-dl-article"
  const root = host.attachShadow({ mode: "open" })
  const style = document.createElement("style")
  style.textContent = panelStyles + extraStyles
  const view = document.createElement("div")
  root.append(style, view)
  document.body.append(host)
  render(<ArticlePanel handler={handler} data={data} />, view)
  return host
}
