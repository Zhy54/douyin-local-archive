import { articleId } from "../handlers/article/Article"
import type { MediaHandler } from "../handlers/MediaHandler"
import { getDouyinPlayer, readPlayerMedia } from "../handlers/PlayerAdapter"
import type { MediaLite } from "../types/lite"

const styles = [
  ".dy-dl-article-header{display:grid!important;grid-template-columns:minmax(0,1fr) auto;column-gap:14px;align-items:start}",
  ".dy-dl-article-header>:first-child{grid-column:1;grid-row:1;min-width:0;overflow-wrap:anywhere;white-space:normal}",
  ".dy-dl-article-header>:not(:first-child):not(.dy-dl-article-btn){grid-column:1/-1}",
  ".dy-dl-article-header>.dy-dl-article-btn{grid-column:2;grid-row:1;justify-self:end;display:inline-flex;flex:none;align-items:center;justify-content:center;gap:6px;cursor:pointer;white-space:nowrap;font:500 14px/20px system-ui,'Microsoft YaHei',sans-serif;padding:6px 12px;border:0;border-radius:6px;background:color-mix(in srgb,currentColor 10%,transparent);transition:background .15s}",
  ".dy-dl-article-header>.dy-dl-article-btn:hover{background:color-mix(in srgb,currentColor 18%,transparent)}",
  ".dy-dl-article-header>.dy-dl-article-btn:focus-visible{outline:2px solid currentColor;outline-offset:2px}",
  ".dy-dl-article-header>.dy-dl-article-btn:disabled{opacity:.65;cursor:progress}",
  "@media(max-width:560px){.dy-dl-article-header{column-gap:8px}.dy-dl-article-header>.dy-dl-article-btn{font-size:13px;padding:5px 8px}.dy-dl-article-btn svg{display:none}}",
].join("\n")

// Match Douyin's article body, its heading and the work together. Other headings
// in the login layer, comments and related works must never acquire this button.
function findHeading(id: string) {
  const groups = document.querySelectorAll<HTMLElement>('[data-e2e="video-detail"] .leftContainer .semi-image-preview-group')
  const candidates: { header: HTMLElement; media: MediaLite }[] = []
  for (const group of groups) {
    const body = group.previousElementSibling
    const header = group.parentElement?.previousElementSibling
    const title = header?.firstElementChild
    if (!body || !(header instanceof HTMLElement) || !title || !header.offsetWidth || group.parentElement?.nextElementSibling?.getAttribute("data-e2e") !== "player-container")
      continue
    const key = Object.keys(body).find((key) => key.startsWith("__reactFiber$"))
    let media: MediaLite | undefined
    for (let node = key && (body as any)[key], n = 0; node && n < 30; node = node.return, n++) {
      const work = node.memoizedProps?.awemeInfo
      if (work?.articleInfo?.articleId) {
        media = work
        break
      }
    }
    media ??= readPlayerMedia(getDouyinPlayer())
    if (media?.awemeId !== id || media.articleInfo?.articleId !== id || media.isPrivate) continue
    if (!media.articleInfo.articleTitle || title.textContent?.trim() !== media.articleInfo.articleTitle.trim()) continue
    candidates.push({ header, media })
  }
  return candidates.length === 1 ? candidates[0] : undefined
}

export class ArticleTitle {
  private button?: HTMLButtonElement
  private header?: HTMLElement
  private style?: HTMLStyleElement
  constructor(private handler: MediaHandler) {}

  clear() {
    this.button?.remove()
    this.header?.classList.remove("dy-dl-article-header")
    this.header = undefined
    this.button = undefined
  }

  sync(id?: string) {
    const found = id ? findHeading(id) : undefined
    if (!found || !id) {
      this.clear()
      return false
    }
    const { header } = found
    if (this.header === header && this.button?.parentElement === header && this.button.dataset.workId === id) {
      header.classList.add("dy-dl-article-header")
      return true
    }
    this.clear()
    if (!this.style?.isConnected) {
      this.style = document.createElement("style")
      this.style.textContent = styles
      document.head.append(this.style)
    }
    const button = document.createElement("button")
    button.type = "button"
    button.className = "LV01TNDE download-button dy-dl-article-btn"
    button.dataset.workId = id
    button.title = "保存当前文章和配图"
    button.style.color = getComputedStyle(header.firstElementChild!).color
    button.innerHTML =
      '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/></svg>'
    const label = document.createElement("span")
    label.textContent = "下载文章"
    button.append(label)
    button.addEventListener("click", async (e) => {
      e.preventDefault()
      e.stopPropagation()
      const current = articleId(location.href)
      const entry = current === id ? findHeading(id) : undefined
      if (!entry || entry.header !== header) {
        this.sync(current)
        return
      }
      button.disabled = true
      label.textContent = "保存中…"
      try {
        await this.handler.download_current_media({ media: entry.media, target: button })
      } finally {
        button.disabled = false
        label.textContent = "下载文章"
      }
    })
    header.classList.add("dy-dl-article-header")
    header.append(button)
    this.button = button
    this.header = header
    return true
  }
}
