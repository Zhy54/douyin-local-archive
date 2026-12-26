/**
 * XHR 拦截器工具类
 */
export class XhrInterceptor {
  /** 获取真实的 window 对象 */
  private win: Window & typeof globalThis
  private originalXhrOpen: any
  private originalXhrSend: any
  /** 存储注册的回调函数 */
  private listeners: Array<{ rule: RegExp | string | ((url: string) => boolean); callback: Function; capture?: (url: string) => unknown }> = []
  private isHooked = false

  constructor() {
    this.win = typeof unsafeWindow !== "undefined" ? (unsafeWindow as Window & typeof globalThis) : window
    this.originalXhrOpen = this.win.XMLHttpRequest.prototype.open
    this.originalXhrSend = this.win.XMLHttpRequest.prototype.send
  }

  /**
   * 启动拦截
   */
  start() {
    if (this.isHooked) return
    const _this = this
    const XHR = this.win.XMLHttpRequest

    // Keep request context off the page's XHR objects. A reused object needs a fresh listener.
    const urls = new WeakMap<XMLHttpRequest, string>()
    const observers = new WeakMap<XMLHttpRequest, EventListener>()
    XHR.prototype.open = function (this: any, method: any, url: any, ...args: any[]) {
      const previous = observers.get(this)
      if (previous) this.removeEventListener("load", previous)
      urls.set(this, String(url))
      return _this.originalXhrOpen.apply(this, [method, url, ...args])
    } as any

    // 2. 劫持 send 方法，监听 load 事件
    XHR.prototype.send = function (this: any, ...args: any[]) {
      const url = urls.get(this)
      if (url) {
        const matches = _this.listeners.filter((l) => _this._matchUrl(url, l.rule)).map((l) => ({ listener: l, context: l.capture?.(url) }))
        if (matches.length) {
          const handle = () => {
            // 尝试解析 JSON
            let parsedData = null
            try {
              if (this.responseType === "" || this.responseType === "text") {
                parsedData = JSON.parse(this.responseText)
              } else if (this.responseType === "json") {
                parsedData = this.response
              }
            } catch {
              // 非 JSON 数据，保持 null
            }
            // 回调：(解析后的数据, 原始XHR对象, 请求参数)
            for (const { listener, context } of matches) listener.callback(parsedData, this.response, this, args, context)
          }
          observers.set(this, handle)
          this.addEventListener("load", handle, { once: true })
        }
      }
      return _this.originalXhrSend.apply(this, args)
    } as any

    this.isHooked = true
  }

  /**
   * 注册拦截规则
   */
  on(rule: RegExp | string | ((url: string) => boolean), callback: Function, capture?: (url: string) => unknown) {
    this.listeners.push({ rule, callback, capture })
  }

  /**
   * 内部方法：匹配 URL
   */
  private _matchUrl(url: string, rule: RegExp | string | ((url: string) => boolean)): boolean {
    if (typeof rule === "function") return rule(url)
    if (rule instanceof RegExp) return rule.test(url)
    return url.includes(rule)
  }
}
