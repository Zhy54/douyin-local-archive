// A store-only ZIP keeps already compressed pictures intact, including UTF-8 paths and empty folders.
const table = Uint32Array.from({ length: 256 }, (_, i) => {
  for (let n = 0; n < 8; n++) i = (i >>> 1) ^ (i & 1 ? 0xedb88320 : 0)
  return i
})
async function crc32(blob: Blob) {
  let value = 0xffffffff
  for (const b of new Uint8Array(await blob.arrayBuffer())) value = (value >>> 8) ^ table[(value ^ b) & 255]
  return (value ^ 0xffffffff) >>> 0
}

export type ArticleFiles = Map<string, Blob>

export async function zipArticles(files: ArticleFiles) {
  if (!files.size || files.size > 65535) throw new Error("请分批导出文章。")
  const entries: BlobPart[] = [],
    index: BlobPart[] = []
  let offset = 0,
    indexSize = 0
  const now = new Date()
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1)
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()
  for (const [path, blob] of files) {
    const name = new TextEncoder().encode(path)
    if (name.length > 65535 || offset + indexSize + blob.size + 98 + 2 * name.length > 0xffffffff) throw new Error("压缩包过大，请分批导出文章。")
    const local = new DataView(new ArrayBuffer(30))
    local.setUint32(0, 0x04034b50, true)
    local.setUint16(4, 20, true)
    local.setUint16(6, 0x800, true)
    local.setUint16(10, time, true)
    local.setUint16(12, date, true)
    local.setUint32(14, await crc32(blob), true)
    local.setUint32(18, blob.size, true)
    local.setUint32(22, blob.size, true)
    local.setUint16(26, name.length, true)
    const row = new DataView(new ArrayBuffer(46))
    row.setUint32(0, 0x02014b50, true)
    row.setUint16(4, 20, true)
    new Uint8Array(row.buffer, 6, 26).set(new Uint8Array(local.buffer, 4))
    row.setUint32(38, path.endsWith("/") ? 16 : 0, true)
    row.setUint32(42, offset, true)
    entries.push(local.buffer, name, blob)
    index.push(row.buffer, name)
    offset += 30 + name.length + blob.size
    indexSize += 46 + name.length
  }
  const end = new DataView(new ArrayBuffer(22))
  end.setUint32(0, 0x06054b50, true)
  end.setUint16(8, files.size, true)
  end.setUint16(10, files.size, true)
  end.setUint32(12, indexSize, true)
  end.setUint32(16, offset, true)
  return new Blob([...entries, ...index, end.buffer], { type: "application/zip" })
}
