/** Expand local filename and downloader templates without executing page-supplied JavaScript. */
export function runInContext(context: Record<string, unknown>, template: string): string {
  let text = template.trim()
  if (text.startsWith("`") && text.endsWith("`")) text = text.slice(1, -1)
  return text.replace(/\$\{([^{}]*)\}/g, (_, expression: string) => {
    const name = expression.trim()
    if (!/^[a-zA-Z_]\w*(?:\.[a-zA-Z_]\w*)*$/.test(name)) throw new Error("模板只支持变量名和字段路径")
    let value: unknown = context
    for (const part of name.split(".")) {
      if (value == null || typeof value !== "object" || !Object.prototype.hasOwnProperty.call(value, part)) throw new Error("模板变量不存在")
      value = (value as Record<string, unknown>)[part]
    }
    return value == null ? "" : String(value)
  })
}

/**
 * 日期格式化函数
 */
export function formatDate(date: Date, format = "YYYY-MM-DD HH:mm:ss"): string {
  const o: Record<string, string> = {
    YYYY: date.getFullYear().toString(),
    MM: ("0" + (date.getMonth() + 1)).slice(-2),
    DD: ("0" + date.getDate()).slice(-2),
    HH: ("0" + date.getHours()).slice(-2),
    mm: ("0" + date.getMinutes()).slice(-2),
    ss: ("0" + date.getSeconds()).slice(-2),
  }
  return format.replace(/YYYY|MM|DD|HH|mm|ss/g, (m) => o[m])
}
