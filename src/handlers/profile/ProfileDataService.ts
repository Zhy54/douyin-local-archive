import { isProfilePagePath } from "../../utils/string"
import { articleId } from "../article/Article"

export class ProfileDataService {
  static FEED_CARD_SELECTOR = '.waterfall-videoCardContainer[href], [href*="/video/"][target="_blank"], [href*="/note/"][target="_blank"], [href*="/article/"][target="_blank"]'

  feedMediaCache = new Map<string, any>()

  static findReactFiber(node: HTMLElement): any {
    let current: HTMLElement | null = node
    while (current) {
      const fiberKey = Object.keys(current).find((key) => key.startsWith("__reactFiber$"))
      if (fiberKey) return (current as any)[fiberKey]
      current = current.parentElement
    }
    return null
  }

  static getAwemeIdFromHref(href = ""): string {
    const match = href.match(/\/(?:video|note|article)\/(\d+)/)
    return match?.[1] || ""
  }

  _extractFeedMedia(card: HTMLElement): any {
    const href = card.getAttribute("href") || ""
    const article = href.includes("/article/") ? articleId((card as HTMLAnchorElement).href || href) : undefined
    let fiber = ProfileDataService.findReactFiber(card)
    while (fiber) {
      const props = fiber.memoizedProps
      const candidate = props?.awemeInfo || props?.itemInfo?.awemeInfo || (props?.itemInfo?.awemeId ? props.itemInfo : null)
      if (candidate?.awemeId && (!article || article === candidate.awemeId)) {
        if (article && !candidate.articleInfo?.articleId) {
          const media = { ...candidate, articleInfo: { articleId: article } }
          this.feedMediaCache.set(article, media)
          return media
        }
        this.feedMediaCache.set(candidate.awemeId, candidate)
        return candidate
      }
      fiber = fiber.return
    }
    if (article) {
      // A favorites card may be clickable before React exposes the complete work.
      const known = this.feedMediaCache.get(article)
      if (known?.articleInfo?.articleId) return known
      const media = { awemeId: article, articleInfo: { articleId: article, articleTitle: card.getAttribute("title") || "" } }
      this.feedMediaCache.set(article, media)
      return media
    }
    const awemeId = ProfileDataService.getAwemeIdFromHref(href)
    return awemeId ? this.feedMediaCache.get(awemeId) || null : null
  }

  collectCurrentFeedMedia(): any[] {
    const medias: any[] = []
    const seen = new Set<string>()
    document.querySelectorAll(ProfileDataService.FEED_CARD_SELECTOR).forEach((card) => {
      const media = this._extractFeedMedia(card as HTMLElement)
      if (!media?.awemeId || seen.has(media.awemeId)) return
      seen.add(media.awemeId)
      this.feedMediaCache.set(media.awemeId, media)
      medias.push(media)
    })
    return medias
  }

  isProfilePage(): boolean {
    return isProfilePagePath() // 外部工具函数
  }

  getProfileContext(): { secUid: string; profileName: string; tabKey: string; profileKey: string } | null {
    if (!this.isProfilePage()) return null
    const secUid = location.pathname.split("/")[2]
    const activeTab = new URLSearchParams(location.search).get("showTab") || "post"
    // A mixed favorites list has no author of its own. Scrolling must not switch its profile key.
    const personal = secUid === "self"
    const favorites = /^(favorite|favorites|collection|collect|like)$/i.test(activeTab)
    const profileKey = personal || favorites ? secUid + ":" + activeTab : secUid
    const titleName = document.title.split("的抖音")[0]?.trim() || ""
    const scannedMedia = personal || favorites ? null : this.collectCurrentFeedMedia().find((m) => m?.authorInfo?.secUid === secUid)
    const profileName = favorites ? (/^like$/i.test(activeTab) ? "喜欢" : "收藏夹") : scannedMedia?.authorInfo?.nickname || titleName
    return { secUid, profileName, tabKey: activeTab, profileKey }
  }

  _findScrollContainer(): HTMLElement {
    const firstCard = document.querySelector(ProfileDataService.FEED_CARD_SELECTOR)
    let current = firstCard instanceof HTMLElement ? firstCard.parentElement : null
    while (current instanceof HTMLElement) {
      const style = window.getComputedStyle(current)
      const isScrollable = ["auto", "scroll", "overlay"].includes(style.overflowY) && current.scrollHeight > current.clientHeight + 100
      if (isScrollable) return current
      current = current.parentElement
    }
    return (
      (document.querySelector(".route-scroll-container") as HTMLElement) ||
      (document.querySelector(".parent-route-container") as HTMLElement) ||
      (document.scrollingElement as HTMLElement) ||
      document.documentElement
    )
  }

  async scrollPageOnce(): Promise<boolean> {
    const container = this._findScrollContainer()
    if (!container) return false
    const isDoc = container === document.body || container === document.documentElement || container === document.scrollingElement
    const beforeTop = isDoc ? window.scrollY : container.scrollTop
    const clientHeight = isDoc ? window.innerHeight : container.clientHeight
    const scrollHeight = container.scrollHeight
    const maxTop = Math.max(0, scrollHeight - clientHeight)
    const nextTop = Math.min(beforeTop + Math.max(clientHeight * 0.85, 480), maxTop)
    if (nextTop <= beforeTop + 4) return false
    if (isDoc) window.scrollTo({ top: nextTop, behavior: "smooth" })
    else container.scrollTo({ top: nextTop, behavior: "smooth" })
    await new Promise((r) => setTimeout(r, 1200))
    return true
  }
}
