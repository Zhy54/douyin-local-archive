import { isArticle } from "../handlers/article/Article"
import { render } from "preact"
import { useEffect, useState } from "preact/hooks"
import { readWorkDownloadStatuses } from "../core/download/WorkDownloadStatus"
import { batchDestination } from "../core/download/BatchArchive"
import type { MediaHandler } from "../handlers/MediaHandler"
import { collections } from "../handlers/collection/CollectionObserver"
import { collectionFolder, CollectionRun } from "../handlers/collection/CollectionRun"
import { selectEpisodes, type Collection, type Episode } from "../handlers/collection/Collection"
import { panelStyles } from "./collectionStyles"

function description(row: Episode) {
  return row.media?.articleInfo?.articleTitle || row.media?.desc?.replace(/^第\s*\d+\s*集\s*[|｜:：]?\s*/, "").trim() || "作品 " + row.id
}

function Progress({ job, back }: { job: CollectionRun; back: (failed?: string[]) => void }) {
  const manager = job.manager
  const status = manager.jobState ? manager.getSnapshot().itemStatuses : {}
  const succeeded = job.error ? 0 : job.rows.filter((r) => status[r.id] === "success").length
  const failed = job.rows.filter((r) => status[r.id] === "failed").map((r) => r.id)
  const reuse = job.reuse
  const message = job.error
    ? "批次未完成"
    : job.done
      ? succeeded === job.rows.length
        ? "本批处理完毕"
        : "本批已结束"
      : job.paused
        ? "已暂停"
        : manager.jobStopRequested
          ? "正在完成当前作品"
          : "正在处理"
  return (
    <>
      <div class="line">
        <b>{message}</b>
        <span>
          {succeeded} / {job.rows.length} 集 · 失败 {failed.length}
        </span>
      </div>
      <progress value={succeeded + failed.length} max={job.rows.length} />
      <div class="hint">
        核验复用文件 · 合集目录 {reuse.here} 个 · 其他目录 {reuse.other} 个
      </div>
      {job.error && (
        <div class="warn" role="alert">
          {job.error}
        </div>
      )}
      <div class="rows">
        {job.rows.map((row) => {
          const state = status[row.id]
          const reason = manager.jobState?.failedItems?.[row.id]?.message
          return (
            <div key={row.id} class="row">
              <span class="num">{row.index}</span>
              <span class="desc" title={description(row)}>
                {description(row)}
                {state === "failed" && <small class="warn">{reason}</small>}
              </span>
              <span class={state === "failed" ? "warn" : state === "success" ? "ok" : "hint"}>
                {job.error
                  ? "未完成"
                  : state === "success"
                    ? job.reused(row.id)
                      ? "含跨目录复用"
                      : "已处理"
                    : state === "running"
                      ? "处理中"
                      : state === "failed"
                        ? "失败"
                        : job.done
                          ? "未处理"
                          : "等待"}
              </span>
            </div>
          )
        })}
      </div>
      <div class="actions">
        {job.done ? (
          <>
            <button onClick={() => back()}>返回清单</button>
            {!!failed.length && collections.list === job.list && (
              <button class="primary" onClick={() => back(failed)}>
                选择失败项
              </button>
            )}
          </>
        ) : job.paused ? (
          <>
            <button onClick={() => void job.end()}>结束本批</button>
            <button class="primary" onClick={() => void job.run(true)}>
              继续下载
            </button>
          </>
        ) : (
          <button class="primary" disabled={!manager.jobRunning || manager.jobStopRequested} onClick={() => void manager.pauseJob()}>
            暂停
          </button>
        )}
      </div>
    </>
  )
}

interface Options {
  list: Collection
  initial?: string[]
  openSettings: () => void
  start: (ids: Set<string>, independent: boolean) => void
}

function Picker({ list, initial, openSettings, start }: Options) {
  const rows = list.rows
  const ready = rows.filter((row) => row.media)
  const [manual, change] = useState<Set<string> | undefined>(() => (initial ? new Set(initial) : undefined))
  const [range, setRange] = useState("")
  const [error, setError] = useState("")
  const [local, setLocal] = useState<boolean>()
  const [independent, setIndependent] = useState(false)
  const [marks, setMarks] = useState(new Set<string>())
  const [historyReady, setHistoryReady] = useState(false)
  const revision = list.revision
  useEffect(() => {
    let current = true
    const refresh = () =>
      void batchDestination
        .read()
        .then((s) => {
          if (current) setLocal(!!s.enabled && !!s.root)
        })
        .catch(() => {
          if (current) setLocal(false)
        })
    const off = batchDestination.on("saved", refresh)
    refresh()
    return () => {
      current = false
      off()
    }
  }, [])
  useEffect(() => {
    let current = true
    setHistoryReady(false)
    const media = new Map(list.rows.filter((w) => w.media).map((w) => [w.id, w.media!]))
    void readWorkDownloadStatuses(media)
      .then((status) => {
        if (current) {
          setMarks(new Set([...status].filter(([, m]) => m.content).map(([id]) => id)))
          setHistoryReady(true)
        }
      })
      .catch(() => {
        if (current) setError("下载记录暂时无法读取。")
      })
    return () => {
      current = false
    }
  }, [list, revision])
  const all = () => new Set(ready.map((row) => row.id))
  const allReady = list.complete && ready.length === rows.length
  const selected = manual ?? (allReady ? all() : new Set<string>())
  const choose = (ids: Set<string>) => {
    change(ids)
    setError("")
  }
  const byRange = () => {
    try {
      const picked = selectEpisodes(range, rows)
      choose(new Set(picked.map((r) => r.id)))
      if (!picked.length) setError("范围内没有已取得媒体信息的作品。")
    } catch (e) {
      setError((e as Error).message)
    }
  }
  return (
    <>
      <div class="line" aria-live="polite">
        <b class={list.complete ? "ok" : ""}>
          {list.complete ? "清单已收齐" : "已识别"} {rows.length} / {list.total ?? "?"} 集
        </b>
        <span>有记录 {marks.size} 集</span>
      </div>
      {!list.complete && (
        <div class="warn">
          {list.conflict || [list.missing && "缺第 " + list.missing + " 集", !list.total ? "末集待确认" : !list.tail ? "未确认末页" : ""].filter(Boolean).join(" · ")}
        </div>
      )}
      {ready.length < rows.length && <div class="warn">{rows.length - ready.length} 集缺少媒体信息，暂不可选。</div>}
      {!allReady && (
        <div class="actions">
          {collections.loading ? (
            <button onClick={() => collections.stop()}>停止补齐</button>
          ) : (
            <button class="accent" disabled={!!list.conflict} onClick={() => void collections.fill()}>
              从首集补齐
            </button>
          )}
          <a target="_blank" rel="noopener noreferrer" href={"/collection/" + list.mixId + "/1"}>
            另开首集 ↗
          </a>
        </div>
      )}
      {collections.message && (
        <div class="warn" role="status">
          {collections.message}
        </div>
      )}
      <div class="actions">
        <button onClick={() => choose(all())}>{allReady ? "全选" : "全选可用集"}</button>
        <button onClick={() => choose(new Set())}>清空</button>
        <button disabled={!historyReady} onClick={() => choose(new Set(ready.filter((w) => !marks.has(w.id)).map((w) => w.id)))}>
          只选无记录
        </button>
      </div>
      <form
        class="range"
        onSubmit={(e) => {
          e.preventDefault()
          byRange()
        }}
      >
        <input type="text" aria-label="集数范围" placeholder="例如 1-4、7、10-12" value={range} onInput={(e) => setRange(e.currentTarget.value)} />
        <button type="submit">按集数选择</button>
      </form>
      {error && (
        <div role="alert" class="warn">
          {error}
        </div>
      )}
      <div class="rows">
        {rows.map((row) => (
          <label class="row" key={row.id}>
            <input
              type="checkbox"
              aria-label={"第 " + row.index + " 集"}
              disabled={!row.media}
              checked={selected.has(row.id)}
              onChange={(e) => {
                const set = new Set(selected)
                if (e.currentTarget.checked) set.add(row.id)
                else set.delete(row.id)
                choose(set)
              }}
            />
            <span class="num">{row.index}</span>
            <span class="desc" title={description(row)}>
              {description(row)}
            </span>
            <small class={marks.has(row.id) ? "ok" : "hint"}>
              {row.media ? (isArticle(row.media) ? "文章" : row.media.images?.length ? row.media.images.length + " 张" : "视频") : "待补"}
              {marks.has(row.id) ? " · 有记录" : ""}
            </small>
          </label>
        ))}
      </div>
      <div class="destination">
        <div class="hint">
          {local === undefined ? "读取保存设置…" : local ? "根目录 / 合集 / " + collectionFolder(list) : "使用当前下载方式，文件名保留集序。"}{" "}
          <button class="link" onClick={openSettings}>
            设置
          </button>
        </div>
        <label>
          <input type="checkbox" checked={independent} disabled={!local} onChange={(e) => setIndependent(e.currentTarget.checked)} /> 合集目录保留完整副本
        </label>
        {local && <div class="hint">{independent ? "只核验本合集目录中的已有文件。" : "默认核验并复用其他目录中已有的文件。"}</div>}
      </div>
      <button
        class="primary"
        disabled={collections.loading || !selected.size || !!list.conflict || local === undefined}
        onClick={() => {
          if (collections.scan() === list && !list.conflict) start(selected, !!local && independent)
        }}
      >
        {allReady && selected.size === rows.length ? "下载全部" : "下载已选"}（{selected.size} 集）
      </button>
    </>
  )
}

export function mountCollectionPanel(handler: MediaHandler, articlePanel: HTMLElement) {
  const host = document.createElement("div")
  host.id = "dy-dl-collection"
  const root = host.attachShadow({ mode: "open" })
  const style = document.createElement("style")
  style.textContent = panelStyles
  const view = document.createElement("div")
  root.append(style, view)
  document.body.append(host)
  let job: CollectionRun | undefined, initial: string[] | undefined
  let last: Collection | undefined
  let session = 0
  const close = () => {
    collections.expanded = false
    draw()
  }
  function draw() {
    const list = collections.list
    articlePanel.toggleAttribute("data-collection", Boolean(list || job))
    articlePanel.toggleAttribute("data-covered", Boolean((list || job) && collections.expanded))
    if (list !== last) {
      initial = undefined
      last = list
      session++
      if (job?.done) job = undefined
    }
    if (!list && !job) {
      collections.expanded = false
      render(null, view)
      return
    }
    const back = (failed?: string[]) => {
      if (job?.list === collections.list) initial = failed
      job = undefined
      draw()
    }
    const start = (ids: Set<string>, independent: boolean) => {
      if (!list || job) return
      job = new CollectionRun(list, ids, independent, handler, draw)
      void job.run()
    }
    render(
      collections.expanded ? (
        <section
          aria-label="合集下载"
          role="region"
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.stopPropagation()
              close()
            } else e.stopPropagation()
          }}
        >
          <header>
            <div>
              <small>合集下载</small>
              <strong>{job?.name || list?.name || list?.mixId}</strong>
            </div>
            <button aria-label="收起合集面板" onClick={close}>
              收起
            </button>
          </header>
          {job ? (
            <Progress job={job} back={back} />
          ) : list ? (
            <Picker
              key={session}
              list={list}
              initial={initial}
              start={start}
              openSettings={() => {
                close()
                void handler.open_config_modal()
              }}
            />
          ) : null}
        </section>
      ) : (
        <button
          class="launch"
          onClick={() => {
            collections.expanded = true
            collections.scan()
            draw()
          }}
        >
          {job && !job.done ? (job.paused ? "合集已暂停" : "合集下载中") : collections.loading ? "正在补齐" : "下载合集"}
        </button>
      ),
      view,
    )
  }
  window.addEventListener("dy-dl-open-articles", close)
  collections.start(draw)
}
