import { isProfilePagePath } from "../../utils/string"

const DETAIL = '[data-e2e="user-detail"]'
const INFO = '[data-e2e="user-info"]'

function emptyRoute(node: Element) {
  return node.isConnected && node.matches(".page-cache-wrapper") && !node.childElementCount && !node.textContent?.trim()
}

// Rebuild only the static layout. Do not clone IDs, data-e2e markers, links,
// event handlers, form state or work cards into the page.
function copyHeader(detail: HTMLElement) {
  let remaining = 400
  function copy(node: Node, parent: Element) {
    if (--remaining < 0) return
    if (node.nodeType === Node.TEXT_NODE) {
      parent.append(node.textContent || "")
      return
    }
    let el: Element
    if (node instanceof SVGElement && /^(svg|path|g)$/.test(node.localName)) {
      el = document.createElementNS("http://www.w3.org/2000/svg", node.localName)
      for (const key of ["viewBox", "width", "height", "d", "fill", "fill-rule", "fill-opacity"]) {
        const value = node.getAttribute(key)
        if (value && !/url/i.test(value)) el.setAttribute(key, value)
      }
    } else {
      if (!(node instanceof HTMLElement) || !/^(DIV|SPAN|H1|H2|P|B|STRONG|I|BR|BUTTON|A)$/.test(node.tagName)) return
      if (node.matches('[data-e2e$="-list"], .waterfall-videoCardContainer, .dy-dl-feed-selector')) return
      const item = document.createElement(node.localName === "a" ? "span" : node.localName)
      if (item instanceof HTMLButtonElement) item.type = "button"
      item.className = node.className
      for (const key of ["background-image", "background-color", "opacity", "--bg-color", "margin-left", "margin-right", "padding", "height"]) {
        const value = node.style.getPropertyValue(key)
        if (value) item.style.setProperty(key, value)
      }
      el = item
    }
    parent.append(el)
    for (const child of node.childNodes) {
      if (remaining <= 0) break
      copy(child, el)
    }
  }
  const layer = document.createElement("div")
  layer.id = "dy-dl-profile-preview"
  layer.inert = true
  layer.setAttribute("aria-hidden", "true")
  layer.setAttribute("data-bytereplay-mask", "")
  copy(detail, layer)
  return layer
}

// On direct entry Douyin can replace the server-rendered profile with a blank
// route container before mounting the client view. Never disturb either tree.
export function preserveProfileHeader(initialUrl: string) {
  if (location.href !== initialUrl || !isProfilePagePath() || new URL(initialUrl).searchParams.has("modal_id")) return
  const detail = document.querySelector<HTMLElement>(DETAIL)
  const info = detail?.querySelector<HTMLElement>(INFO)
  const name = info?.querySelector("h1")
  if (!detail || !info || !name?.textContent?.trim() || detail.closest(".page-cache-wrapper")) return

  const parentClasses = detail.parentElement?.className || ""
  const box = detail.getBoundingClientRect()
  const title = name.getBoundingClientRect()
  if (!title.width || !title.height || title.top < 0 || title.bottom > innerHeight) return
  const bottom = detail.querySelector('[data-e2e="user-post-list"]')?.getBoundingClientRect().top || info.getBoundingClientRect().bottom
  let preview: HTMLElement | undefined
  let slot: Element | null = null
  const observer = new MutationObserver(() => {
    if (location.href !== initialUrl) return stop()
    if (slot) {
      if (!emptyRoute(slot) || document.querySelector(DETAIL)) stop()
      return
    }
    if (detail.isConnected) return
    observer.disconnect()
    slot = document.elementFromPoint(title.left + title.width / 2, title.top + title.height / 2)
    if (!slot || !emptyRoute(slot) || document.querySelector(DETAIL)) return stop()
    const bounds = slot.getBoundingClientRect()
    const top = Math.max(bounds.top, box.top)
    const height = Math.min(bottom, bounds.bottom) - top
    if (height < title.bottom - top || Math.abs(bounds.left - box.left) > 2) return stop()

    preview = copyHeader(detail)
    preview.className = parentClasses
    preview.style.cssText = `position:fixed;pointer-events:none;overflow:hidden;z-index:1;left:${box.left}px;top:${top}px;width:${box.width}px;height:${height}px`
    const inner = preview.firstElementChild as HTMLElement
    if (!inner?.querySelector("h1")) return stop()
    inner.style.transform = `translateY(${box.top - top}px)`
    document.body.append(preview)
    watchAncestors(slot)
    window.clearTimeout(timer)
    timer = window.setTimeout(stop, 6000)
  })
  const cleanup = new AbortController()
  function stop() {
    preview?.remove()
    observer.disconnect()
    window.clearTimeout(timer)
    cleanup.abort()
  }
  let timer = window.setTimeout(stop, 8000)
  function watchAncestors(start: Element | null) {
    for (let node = start; node; node = node.parentElement) observer.observe(node, { childList: true })
  }
  watchAncestors(detail.parentElement)
  for (const event of ["resize", "pagehide", "popstate", "wheel", "touchmove"]) {
    window.addEventListener(event, stop, { passive: true, signal: cleanup.signal })
  }
  window.navigation?.addEventListener(
    "currententrychange",
    () => {
      if (location.href !== initialUrl) stop()
    },
    { signal: cleanup.signal },
  )
}
