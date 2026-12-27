import { isArticle } from "../handlers/article/Article"
import { Config } from "./Config"
import { TooltipsButton } from "../ui/TooltipsButton"
import { ProfileDataService } from "../handlers/profile/ProfileDataService"
import type { Downloader } from "./download/Downloader"
import type { MediaHandler } from "../handlers/MediaHandler"
import type { VideoHandler } from "../handlers/VideoHandler"
import type { DanmakuHandler } from "../handlers/DanmakuHandler"
import type { ProfilePageHandler } from "../handlers/profile/ProfilePageHandler"
import type { FeedCardStatus } from "../handlers/profile/ProfileDownloadManager"

const FEED_STATUS = {
  running: { symbol: "…", description: "下载中", color: "#ffd79a" },
  downloaded: { symbol: "√", description: "已下载", color: "#a5d6a7" },
  failed: { symbol: "×", description: "下载失败", color: "#ef9a9a" },
  pending: { symbol: "×", description: "未下载", color: "#fff" },
}

function formatFeedFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return ""
  const units = ["B", "KB", "MB", "GB", "TB"]
  const index = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)))
  const value = bytes / Math.pow(1024, index)
  return value.toFixed(index === 0 ? 0 : 1) + units[index]
}

function formatFeedDuration(duration?: number): string {
  if (!duration || duration <= 0) return ""
  const totalSeconds = Math.max(1, Math.round(duration >= 1000 ? duration / 1000 : duration))
  const h = Math.floor(totalSeconds / 3600)
  const m = Math.floor((totalSeconds % 3600) / 60)
  const s = totalSeconds % 60
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
}

function feedStatus(running: boolean, failed: boolean, downloaded: boolean) {
  return FEED_STATUS[running ? "running" : failed ? "failed" : downloaded ? "downloaded" : "pending"]
}

function renderFeedStatus(el: HTMLElement, label: string, status: ReturnType<typeof feedStatus>) {
  el.textContent = label + status.symbol
  el.style.color = status.color
}

function getFeedMetaText(media: any): string {
  if (!media) return ""
  if (isArticle(media)) return "文章 · Markdown"
  if (Array.isArray(media.images) && media.images.length > 0) return `图集 ${media.images.length}张`
  const video = media.video
  if (!video) return ""
  const candidates = (video.bitRateList || []).filter((item: any) => item?.format !== "dash" && (item.dataSize || item.width || item.height))
  const best = candidates.slice().sort((a: any, b: any) => (b.dataSize || 0) - (a.dataSize || 0))[0] || video
  const width = best.width || video.width
  const height = best.height || video.height
  const size = formatFeedFileSize(best.dataSize || video.dataSize)
  const duration = formatFeedDuration(video.duration)
  const firstLine = width && height ? `视频 ${width}*${height}` : "视频"
  return [firstLine, [size, duration].filter(Boolean).join(" ")].filter(Boolean).join("\n")
}

const LIKE_SELECTOR = ".author-card-user-video-like, [data-e2e='video-like-count']"

// The link can include the caption. Align to the native likes row inside the cover.
function measureFeedMeta(card: HTMLElement) {
  const meta = card.querySelector<HTMLElement>(".dy-dl-feed-meta")
  const mask = meta?.parentElement
  if (!meta || !mask) return

  const box = mask.getBoundingClientRect()
  if (!box.width || !box.height) return
  const like = card.querySelector<HTMLElement>(LIKE_SELECTOR)
  const likes = like?.getBoundingClientRect()
  const cover = (like?.parentElement ?? card.querySelector("img, video"))?.getBoundingClientRect()
  const caption = card.querySelector(":scope > p, :scope > .caption")?.getBoundingClientRect()
  const edge = Math.min(box.bottom, cover?.height ? cover.bottom : box.bottom, caption?.height ? caption.top : box.bottom)
  const right = Math.min(box.right, cover?.width ? cover.right : box.right) - 5
  const bottom = likes?.height ? Math.min(edge, likes.bottom) : edge - 5
  const left = (likes?.width ? Math.max(box.left, likes.right) : box.left) + 5
  return () => {
    meta.style.bottom = Math.max(0, box.bottom - bottom) + "px"
    meta.style.right = box.right - right + "px"
    meta.style.maxWidth = Math.max(0, right - left) + "px"
  }
}

const PLAYER_CONTROL_SELECTOR = ".douyin-player-controls, xg-controls"
const PLAYER_RIGHT_GRID_SELECTOR = ".douyin-player-controls-right, .xg-right-grid"
const PLAYER_CONTROL_TREE_SELECTOR = `${PLAYER_CONTROL_SELECTOR}, ${PLAYER_RIGHT_GRID_SELECTOR}`

/**
 * DOM Patcher - 负责DOM监听、注入下载按钮及相关UI元素
 */
export class DOMPatcher {
  downloader: Downloader
  mediaHandler: MediaHandler
  videoHandler: VideoHandler
  danmakuHandler: DanmakuHandler
  profilePageHandler: ProfilePageHandler
  private observer: MutationObserver
  private playerControlSyncPending = false
  private readonly feedCards = new WeakMap<Element, { awemeId: string; render: () => void }>()
  private readonly feedLayout = new ResizeObserver((entries) => {
    const cards = new Set(entries.map(({ target }) => target.closest<HTMLElement>(ProfileDataService.FEED_CARD_SELECTOR)))
    // Measure the entire row before any style write can invalidate layout.
    const updates = []
    for (const card of cards) if (card?.isConnected) updates.push(measureFeedMeta(card))
    for (const update of updates) update?.()
  })
  feed_card_selector_cls = "dy-dl-feed-selector"

  /**
   * @param options - 包含各处理器实例的配置对象
   */
  constructor(options: { downloader: Downloader; mediaHandler: MediaHandler; videoHandler: VideoHandler; danmakuHandler: DanmakuHandler; profilePageHandler: ProfilePageHandler }) {
    this.downloader = options.downloader
    this.mediaHandler = options.mediaHandler
    this.videoHandler = options.videoHandler
    this.danmakuHandler = options.danmakuHandler
    this.profilePageHandler = options.profilePageHandler
    this.observer = new MutationObserver(this._handleMutations.bind(this))
    // The live DOM owns each mask. Avoid retaining detached lists through per-card event handlers.
    this.profilePageHandler.downloadManager.on("stateChanged", (_, changedWorkId) => {
      for (const mask of document.querySelectorAll("." + this.feed_card_selector_cls)) {
        const view = this.feedCards.get(mask)
        if (view && (changedWorkId === undefined || view.awemeId === changedWorkId)) view.render()
      }
    })
    Config.global.events.on("config_change", this._on_config_change.bind(this))
  }

  /**
   * 渲染 HTML 字符串为 DOM 元素
   */
  static render_html(html: string): HTMLElement {
    const div = document.createElement("div")
    div.innerHTML = html.trim()
    return div.children[0] as HTMLElement
  }

  /** 从节点向上遍历 DOM 树查找 img 元素 */
  static findImage(node: HTMLElement): HTMLImageElement | null {
    let img: HTMLImageElement | null
    let current: HTMLElement | null = node
    while (current) {
      img = current.querySelector("img")
      if (img) return img
      current = current.parentElement instanceof HTMLElement ? current.parentElement : null
    }
    return null
  }

  /** 配置变更时同步卡片选择器和快捷键提示 */
  private _on_config_change() {
    this._sync_shortcut_labels()
    this._sync_feed_cards()
  }

  /** 同步播放器菜单中的快捷键提示 */
  private _sync_shortcut_labels() {
    const label = this._shortcut_label()
    document.body.querySelectorAll(".dy-dl-video-btn .shortcutKey").forEach((el) => {
      el.textContent = label
    })
  }

  /** 当前下载快捷键展示文本 */
  private _shortcut_label(): string {
    const features = Config.global.features
    if (!features.enable_download_shortcut) return "已禁用"
    return features.download_shortcut?.trim() || "未设置"
  }

  /** 同步所有 feed 卡片的选择器状态 */
  private _sync_feed_cards() {
    this._handleProfileCards(document.body.querySelectorAll<HTMLElement>(ProfileDataService.FEED_CARD_SELECTOR))
  }

  /** 处理 DOM 变更 */
  private _handleMutations(mutations: MutationRecord[]) {
    const cards = new Set<HTMLElement>()
    mutations.forEach((mutation) => {
      mutation.addedNodes.forEach((node) => {
        if (node.nodeType !== Node.ELEMENT_NODE) return
        const el = node as HTMLElement
        // A cached route can remount a whole list without an added-node record for each card.
        if (el.childElementCount && el.localName !== "li" && !el.classList.contains(this.feed_card_selector_cls)) {
          for (const mask of el.getElementsByClassName(this.feed_card_selector_cls)) {
            if (mask.parentElement && this.feedCards.has(mask)) cards.add(mask.parentElement)
          }
        }
        if (el.classList.contains("semi-portal")) {
          const tn = el.querySelector(".semi-tooltip-wrapper")
          if (tn) {
            setTimeout(() => this._handleTooltip(tn as HTMLElement))
            return
          }
        }
        if (el.parentElement === document.body && el.classList.length === 0) {
          setTimeout(() => this._handleModal(el))
          return
        }
        if (this._isPlayerControlNode(el)) {
          this._schedulePlayerControlSync()
          return
        }
        if (el.matches(ProfileDataService.FEED_CARD_SELECTOR)) {
          cards.add(el)
          return
        }
        if (el.localName === "li") {
          el.querySelectorAll<HTMLElement>(ProfileDataService.FEED_CARD_SELECTOR).forEach((card) => cards.add(card))
        }
      })
    })
    if (cards.size) this._handleProfileCards(cards)
  }

  private _isPlayerControlNode(node: HTMLElement): boolean {
    return node.matches(PLAYER_CONTROL_TREE_SELECTOR) || Boolean(node.querySelector(PLAYER_CONTROL_TREE_SELECTOR)) || Boolean(node.closest(PLAYER_CONTROL_TREE_SELECTOR))
  }

  private _schedulePlayerControlSync() {
    if (this.playerControlSyncPending) return
    this.playerControlSyncPending = true
    setTimeout(() => {
      this.playerControlSyncPending = false
      this._sync_player_controls()
    }, 80)
  }

  private _sync_player_controls() {
    document.body.querySelectorAll(PLAYER_RIGHT_GRID_SELECTOR).forEach((grid) => this._handleXgControl(grid as HTMLElement))
  }

  /** 处理模态框，注入图片下载按钮 */
  private _handleModal(modalNode: HTMLElement) {
    const close_icon = modalNode.querySelector("#svg_icon_ic_close")
    const img = modalNode.querySelector("img")
    const container = img?.closest(`div[style*="transform: scale(1)"] > div`) || img?.parentElement
    if (!close_icon || !img || !container) return
    if (container.querySelector(".dy-dl-modal-btn")) return
    const btn = document.createElement("div")
    btn.textContent = "下载图片"
    btn.className = "LV01TNDE dy-dl-modal-btn"
    btn.addEventListener("click", (e) => {
      e.stopPropagation()
      this.downloader.download_file(img!.src, "douyin_image")
    })
    Object.assign(btn.style, {
      position: "absolute",
      bottom: "35px",
      right: "35px",
      color: "#fff",
      backgroundColor: "rgba(0,0,0,0.5)",
      padding: "5px 10px",
      borderRadius: "4px",
      fontSize: "16px",
      zIndex: "999999",
      cursor: "pointer",
    })
    container.appendChild(btn)
  }

  /** 处理 Tooltip，注入表情下载按钮 */
  private _handleTooltip(tooltipNode: HTMLElement) {
    const tc = tooltipNode.querySelector(".semi-tooltip-content") as HTMLElement
    if (!tc || !tc.textContent?.includes("添加到表情")) return
    const imgNode = DOMPatcher.findImage(tooltipNode)
    if (!imgNode?.src) return
    const existing = tc.querySelector(".download-button")
    if (existing) return
    const btn = document.createElement("div")
    btn.textContent = "下载表情包"
    btn.className = "LV01TNDE download-button"
    btn.style.cssText = "cursor: pointer; padding-top: 4px;"
    btn.addEventListener("click", (e) => {
      e.stopPropagation()
      this.downloader.download_file(imgNode!.src, "douyin_emoticon")
    })
    tc.appendChild(btn)
  }

  /** 处理播放器控件，注入插件菜单 */
  private _handleXgControl(controlNode: HTMLElement) {
    const rightGrid = controlNode.matches(PLAYER_RIGHT_GRID_SELECTOR) ? controlNode : (controlNode.querySelector(PLAYER_RIGHT_GRID_SELECTOR) as HTMLElement | null)
    if (!rightGrid) return
    const rightGridChildren = Array.from(rightGrid.children)
    if (rightGridChildren.some((child) => child.matches(".dy-dl-video-btn"))) return
    const isXgPlayer = rightGrid.matches(".xg-right-grid")
    const btn = new TooltipsButton(
      "插件",
      [
        {
          render: () => {
            const item = document.createElement("div")
            item.className = isXgPlayer ? "xgTips item" : "item"
            const label = document.createElement("span")
            label.textContent = "快捷键："
            const shortcut = document.createElement("span")
            shortcut.className = "shortcutKey"
            shortcut.textContent = this._shortcut_label()
            item.append(label, shortcut)
            return item
          },
        },
        { label: "需求/反馈", callback: () => window.open("https://github.com/Zhy54/douyin-local-archive/issues", "_blank", "noopener,noreferrer") },
        { label: "设置", callback: () => this.mediaHandler.open_config_modal() },
        { label: "媒体详情", callback: () => this.mediaHandler.show_media_details() },
        {
          label: "下载弹幕",
          callback: () => {
            if (!this.mediaHandler.player) {
              alert("当前没有播放器实例")
              return
            }
            if (!this.mediaHandler.current_media) {
              alert("当前没有媒体实例")
              return
            }
            const content = this.danmakuHandler.getDanmakuAssFileContent(this.mediaHandler.player)
            if (content) {
              const fn = this.mediaHandler._build_filename(this.mediaHandler.current_media)
              this.downloader.download_blob(new Blob([content], { type: "text/plain" }), fn + ".ass")
            }
          },
        },
        { label: "复制视频帧", callback: () => this.videoHandler.copy_current_frame() },
        { label: "下载视频帧", callback: () => this.videoHandler.download_current_frame() },
        { label: "下载", callback: () => this.mediaHandler.download_current_media() },
      ],
      () => {},
      isXgPlayer ? "xgplayer" : "douyin",
    )
    const db = btn.render()
    const findAnchor = (selector: string) => rightGridChildren.find((child) => child.matches(selector)) || null
    const qs = findAnchor(".douyin-player-playclarity-setting, .xgplayer-quality-setting")
    const vc = findAnchor(".douyin-player-volume, .xgplayer-volume")
    if (qs && qs.parentNode) qs.parentNode.insertBefore(db, qs)
    else if (vc && vc.parentNode) vc.parentNode.insertBefore(db, vc)
    else rightGrid.appendChild(db)
  }

  /** 先批量读取定位样式，再统一插入卡片控件。 */
  private _handleProfileCards(cards: Iterable<HTMLElement>) {
    const { dataService } = this.profilePageHandler
    const enabled = Config.global.features.enable_profile_downloader && dataService.isProfilePage()
    const pending = []
    for (const card of cards) {
      if (!card.isConnected) continue
      const dom = card.querySelector("." + this.feed_card_selector_cls)
      if (dom && !enabled) {
        this.feedLayout.unobserve(dom)
        const like = card.querySelector(LIKE_SELECTOR)
        if (like) this.feedLayout.unobserve(like)
        dom.remove()
      } else if (dom) {
        this.feedCards.get(dom)?.render()
      } else if (enabled) {
        const awemeId = dataService._extractFeedMedia(card)?.awemeId
        if (awemeId) pending.push({ card, awemeId, position: window.getComputedStyle(card).position })
      }
    }
    for (const { card, awemeId, position } of pending) {
      if (!position || position === "static") card.style.position = "relative"
      this._mountProfileCard(card, awemeId)
    }
  }

  private _mountProfileCard(card: HTMLElement, awemeId: string) {
    const mask = document.createElement("div")
    mask.className = this.feed_card_selector_cls
    mask.setAttribute("role", "button")
    mask.setAttribute("aria-label", "切换作品选择")
    Object.assign(mask.style, {
      position: "absolute",
      inset: "0",
      zIndex: "10",
      cursor: "pointer",
      background: "transparent",
      userSelect: "none",
      touchAction: "manipulation",
    })

    const badge = document.createElement("div")
    badge.className = "dy-dl-feed-actions"
    Object.assign(badge.style, {
      position: "relative",
      display: "flex",
      flexWrap: "wrap",
      width: "fit-content",
      maxWidth: "100%",
      alignItems: "center",
      gap: "5px",
      minHeight: "20px",
      padding: "1px 5px",
      boxSizing: "border-box",
      borderRadius: "5px",
      background: "rgba(20,20,22,0.82)",
      color: "#fff",
      fontSize: "11px",
      fontFamily: "sans-serif",
      whiteSpace: "nowrap",
      pointerEvents: "none",
    })
    const cb = document.createElement("input")
    cb.type = "checkbox"
    cb.className = "dy-dl-feed-checkbox"
    cb.style.cssText = "margin: 0; pointer-events: none;"
    const label = document.createElement("span")
    label.className = "dy-dl-feed-select-label"
    label.textContent = "选择"
    const contentBadge = document.createElement("span")
    contentBadge.className = "dy-dl-feed-content-status"
    const coverBadge = document.createElement("span")
    coverBadge.className = "dy-dl-feed-cover-status"
    badge.append(cb, label, contentBadge, coverBadge)

    const metaPanel = document.createElement("div")
    metaPanel.className = "dy-dl-feed-meta"
    Object.assign(metaPanel.style, {
      overflowWrap: "anywhere",
      position: "absolute",
      right: "5px",
      bottom: "5px",
      width: "fit-content",
      maxWidth: "calc(100% - 10px)",
      padding: "2px 5px",
      boxSizing: "border-box",
      borderRadius: "5px",
      background: "rgba(20,20,22,0.82)",
      color: "#fff",
      fontSize: "11px",
      fontFamily: "sans-serif",
      lineHeight: "1.25",
      textAlign: "right",
      whiteSpace: "pre-line",
      pointerEvents: "none",
    })

    const info = document.createElement("div")
    info.style.cssText = "position:absolute;inset:5px 5px auto;pointer-events:none"
    info.append(badge)
    mask.append(info, metaPanel)
    card.appendChild(mask)
    this.feedLayout.observe(mask)
    const like = card.querySelector(LIKE_SELECTOR)
    if (like) this.feedLayout.observe(like)

    let selected: boolean | undefined
    let content: ReturnType<typeof feedStatus> | undefined
    let cover: ReturnType<typeof feedStatus> | undefined
    const renderState = (status: FeedCardStatus) => {
      if (selected !== status.selected) {
        selected = status.selected
        cb.checked = selected
        mask.setAttribute("aria-pressed", selected ? "true" : "false")
        mask.style.boxShadow = selected ? "inset 0 0 0 2px rgba(64,150,255,0.75)" : "none"
      }

      const nextContent = feedStatus(status.running && status.runningType === "content", status.failed, status.contentDownloaded)
      const nextCover = feedStatus(status.running && status.runningType === "cover", status.coverFailed, status.coverDownloaded)
      if (content !== nextContent || cover !== nextCover) {
        if (content !== nextContent) renderFeedStatus(contentBadge, "内容", nextContent)
        if (cover !== nextCover) renderFeedStatus(coverBadge, "封面", nextCover)
        content = nextContent
        cover = nextCover
        mask.title = `切换作品选择，内容${content.description}，封面${cover.description}`
        mask.setAttribute("aria-label", mask.title)
      }

      const media = this.profilePageHandler.dataService.feedMediaCache.get(awemeId)
      const meta = getFeedMetaText(media)
      const hidden = !meta
      if (metaPanel.hidden !== hidden) metaPanel.hidden = hidden
      if (metaPanel.textContent !== meta) metaPanel.textContent = meta
    }

    const toggle = (ev: Event) => {
      ev.preventDefault()
      ev.stopPropagation()
      const selected = !this.profilePageHandler.downloadManager._isFeedSelected(awemeId)
      this.profilePageHandler.downloadManager.markSelect(awemeId, selected)
    }
    mask.addEventListener("click", toggle)
    mask.addEventListener("mousedown", (ev) => ev.stopPropagation())

    const render = () => renderState(this.profilePageHandler.downloadManager.getFeedCardStatus(awemeId))
    this.feedCards.set(mask, { awemeId, render })
    render()
  }

  /** 启动 DOM 观察 */
  startObserving() {
    this.observer.observe(document.body, { childList: true, subtree: true })
    this._sync_player_controls()
    this._sync_feed_cards()
  }
}
