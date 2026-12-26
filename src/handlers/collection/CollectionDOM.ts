import { episode, isId, type Episode, type ListKind } from "./Collection"

const selector = '#related-card-list-container.mixDetail,[data-e2e="aweme-mix"]'
function visible(el: HTMLElement) {
  return el.offsetWidth > 0 && el.offsetHeight > 0 && getComputedStyle(el).visibility !== "hidden"
}
function fiberOf(el: Element | null) {
  if (!el) return
  const key = Object.keys(el).find((k) => k.startsWith("__reactFiber$"))
  return key && (el as any)[key]
}
function props(el: Element | null, limit: number, stop?: Element | null) {
  const result: any[] = []
  for (let f = fiberOf(el), n = 0; f && n < limit && (!stop || f.stateNode !== stop); f = f.return, n++) {
    if (f.memoizedProps) result.push(f.memoizedProps)
  }
  return result
}

export function activeId(url: URL): string | undefined {
  const work = url.pathname.match(/^\/(?:note|video|article)\/(\d+)\/?$/)?.[1]
  const id = work ?? (/^\/user\/[^/]+\/?$/.test(url.pathname) ? url.searchParams.get("modal_id") : undefined)
  return isId(id) ? id : undefined
}

function current(propsList: any[], id: string) {
  for (const p of propsList) {
    for (const w of [p.awemeInfo, p.itemInfo?.awemeInfo, p.itemInfo, p.item, p.value?.awemeInfo]) {
      if (w?.awemeId === id && w.mixInfo?.mixId) {
        const result = episode(w)
        if (result) return result
      }
    }
  }
}

export interface Observation {
  head: Episode
  kind: ListKind
  rows: Episode[]
  last: boolean
  mismatch: boolean
}

export function readCollection(id: string, full: boolean): Observation | undefined {
  const profile = location.pathname.startsWith("/user/")
  const active = [...document.querySelectorAll<HTMLElement>('[data-e2e="feed-active-video"]')].filter(visible)
  const owner = active.find((node) => node.getAttribute("data-e2e-vid") === id)
  if ((profile || active.length) && !owner) return
  const roots = [...(owner ?? document).querySelectorAll<HTMLElement>(selector)].filter(visible)
  let head = owner && current(props(owner, 18), id)
  if (!head && owner) {
    for (const e of [...owner.querySelectorAll('[data-e2e="video-info"],[data-e2e="video-desc"],[data-e2e*="play"],[data-e2e*="author"],video')].slice(0, 20)) {
      head = current(props(e, 18, owner.parentElement), id)
      if (head) break
    }
  }
  for (const root of roots) {
    const parents = props(root, 6)
    const anchor = current(parents, id)
    if (!anchor || (head && head.mixId !== anchor.mixId)) continue
    const series = root.getAttribute("data-e2e") === "aweme-mix"
    const data = parents.find((p) => (series ? Array.isArray(p.videoList) : p.mixId && p.awemeInfo))
    if (data?.mixId && data.mixId !== anchor.mixId) continue
    const links = root.querySelectorAll<HTMLAnchorElement>('a[href*="/collection/"]')
    if ([...links].some((a) => a.pathname.split("/")[2] !== anchor.mixId)) continue
    const rows: Episode[] = []
    let mismatch = false
    if (full) {
      const videoList = new Map<string, any>()
      if (series) for (const w of data?.videoList ?? []) if (w?.awemeId) videoList.set(w.awemeId, w)
      for (const row of root.querySelectorAll("ul > li")) {
        if (row.closest(selector) !== root) continue
        const links = [...row.querySelectorAll<HTMLAnchorElement>("a[href]")].map((a) => a.pathname.match(/^\/(?:note|video|article)\/(\d+)\/?$/)?.[1]).filter(isId)
        const title = row.querySelector("h3")
        const key = fiberOf(row)?.key
        const index = title?.textContent?.trim().match(/^第\s*(\d+)\s*集/)?.[1]
        // Never walk up past this li into the player when looking for a row's work.
        const local = props(row, 4, row.parentElement).find((p) => p.itemInfo)?.itemInfo
        const child = props(title, 6, row).find((p) => p.awemeInfo?.awemeId)?.awemeInfo
        const w = episode(series ? videoList.get(links[0]) : (local?.awemeInfo ?? local ?? child))
        if (!w) continue
        if (
          w.mixId !== anchor.mixId ||
          links.some((l) => l !== w.id) ||
          (isId(key) && key.length >= 16 && key !== w.id) ||
          (index && Number(index) !== w.index) ||
          (child && child.awemeId !== w.id)
        ) {
          mismatch = true
          continue
        }
        rows.push(w)
      }
    }
    if (!anchor.name)
      anchor.name =
        root
          .querySelector("h2,h4")
          ?.textContent?.trim()
          .replace(/^合集\s*·\s*/, "") ?? ""
    return {
      head: anchor,
      kind: series ? "series" : "mix",
      rows,
      last: full && (data?.hasMore === 0 || data?.hasMore === false || (!series && root.textContent?.includes("暂时没有更多视频") === true)),
      mismatch,
    }
  }
  if (head) return { head, kind: "mix", rows: [], last: false, mismatch: false }
}
