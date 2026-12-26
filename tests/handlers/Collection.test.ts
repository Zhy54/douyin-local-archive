import { describe, expect, it, vi, afterEach } from "vitest"
import { Collection, episode, parsePage, selectEpisodes } from "../../src/handlers/collection/Collection"
import { activeId } from "../../src/handlers/collection/CollectionDOM"
import { fromFirst } from "../../src/handlers/collection/CollectionObserver"

const mixId = "7000000000000000111"
const work = (index: number, total = 4, id = "7000000000000000" + String(index).padStart(3, "0")) => ({
  aweme_id: id,
  mix_info: { mix_id: mixId, mix_name: "样例", statis: { current_episode: index, updated_to_episode: total } },
  aweme_type: 0,
  author: { uid: "21", nickname: "作者" },
  video: { play_addr: { url_list: ["https://fixture.invalid/media/" + id] } },
})
const item = (index: number, total = 4) => episode(work(index, total))!
const range = (start: number, end: number, total = 45) => Array.from({ length: end - start + 1 }, (_, i) => item(start + i, total))
const response = (items: any[], next: number, last = false) => ({
  status_code: 0,
  aweme_list: items,
  item_id_to_episode: JSON.stringify(Object.fromEntries(items.map((x) => [x.aweme_id, x.mix_info.statis.current_episode]))),
  has_more: last ? 0 : 1,
  cursor: next,
  max_cursor: next,
})
const src = { mixId, kind: "series" as const, count: 6 }
afterEach(() => vi.unstubAllGlobals())
describe("collection identity and ordering", () => {
  it("uses the modal id or stable work URL, never vid or the collection redirect", () => {
    const page = (p: string) => activeId(new URL(p, "https://fixture.invalid"))
    expect(page("/user/name?showSubTab=compilation&vid=55&modal_id=77")).toBe("77")
    expect(page("/user/name?showSubTab=compilation&vid=55")).toBeUndefined()
    expect(page("/collection/99/1")).toBeUndefined()
    expect(page("/note/123")).toBe("123")
    expect(page("/video/123")).toBe("123")
    expect(page("/article/123")).toBe("123")
  })
  it("rejects imprecise numeric IDs and missing or invalid episode data", () => {
    expect(episode({ ...work(1), aweme_id: Number(work(1).aweme_id) })).toBeUndefined()
    expect(episode(work(0))).toBeUndefined()
    expect(episode({ ...work(1), mix_info: {} })).toBeUndefined()
    expect(episode({ ...work(1), aweme_type: 68 })?.media).toBeUndefined()
  })
  it("keeps the still and video of a live slide and skips the top-level album preview", () => {
    const slide = { url_list: ["https://fixture.invalid/still.jpg"], video: work(2).video }
    const m = episode({ ...work(1), aweme_type: 68, images: [slide] })!.media!
    expect(m.images?.[0].urlList?.length).toBe(1)
    expect(m.images?.[0].video.playAddr[0].src).toContain(work(2).aweme_id)
    expect(m.authorInfo?.nickname).toBe("作者")
  })
  it("does not infer the last episode from the cursor or first visible episode", () => {
    const list = new Collection(item(36, 45))
    list.merge(range(36, 41), false)
    const p = parsePage(
      "series",
      mixId,
      response(
        [42, 43, 44, 45].map((i) => work(i, 45)),
        47,
        true,
      ),
    )
    list.merge(p.items, p.last)
    expect(list.total).toBe(45)
    expect(list.tail).toBe(true)
    expect(list.complete).toBe(false)
    expect(list.missing).toBe("1–35")
    list.merge(range(1, 6), false)
    expect(list.missing).toBe("7–35")
    list.merge(range(7, 35).reverse(), false)
    expect(list.complete).toBe(true)
    expect(list.rows.map((w) => w.index)).toEqual(range(1, 45).map((w) => w.index))
  })
  it("requires both complete numbering and a confirmed end, and deduplicates overlaps", () => {
    const list = new Collection(item(1))
    list.merge([item(4), item(2), item(2), item(3)], false)
    expect(list.rows).toHaveLength(4)
    expect(list.complete).toBe(false)
    list.merge([item(2), item(3), item(4)], true)
    expect(list.complete).toBe(true)
    expect(list.merge([item(4)], true)).toBe(false)
    const unknown = new Collection({ ...item(1), total: undefined })
    unknown.merge([{ ...item(2), total: undefined }], true)
    expect(unknown.complete).toBe(false)
  })
  it("does not admit a foreign response, even when it includes the current ID or name", () => {
    const q = response([work(1)], 6, true)
    expect(() => parsePage("mix", "99", q)).toThrow()
    expect(() => parsePage("mix", mixId, { ...q, item_id_to_episode: JSON.stringify({ [work(1).aweme_id]: 3 }) })).toThrow()
    expect(() => parsePage("mix", mixId, { ...q, item_id_to_episode: "{" })).toThrow()
    expect(() => parsePage("mix", mixId, { ...q, status_code: 8 })).toThrow()
  })
  it.each([{ ...item(3), index: 1 }, { ...item(3), id: item(1).id }, item(3, 5), item(5, 4)])("blocks a conflicting page atomically", (bad) => {
    const list = new Collection(item(1))
    expect(list.merge([item(2), bad], true)).toBe(false)
    expect(list.rows).toHaveLength(1)
    expect(list.conflict).toBeTruthy()
    expect(list.complete).toBe(false)
  })
  it("selects by original episode and never renumbers or expands a large absent range", () => {
    const rows = range(36, 41)
    expect(selectEpisodes("36-37、40，40, 42-99999999", rows).map((w) => w.index)).toEqual([36, 37, 40])
    expect(() => selectEpisodes("3-2", rows)).toThrow()
    expect(() => selectEpisodes("0", rows)).toThrow()
    expect(selectEpisodes("36", [{ ...rows[0], media: undefined }])).toEqual([])
  })
})
describe("explicit from-first requests", () => {
  function setup(results: any[]) {
    const fake = vi.fn(async () => new Response(JSON.stringify(results.shift())))
    vi.stubGlobal("location", new URL("https://fixture.invalid/video/123"))
    vi.stubGlobal("window", { fetch: fake })
    return fake
  }
  it("starts at zero, follows the server cursor, and stops at the last page", async () => {
    const list = new Collection(item(4))
    const fetch = setup([response([work(1), work(2)], 6), response([work(3), work(4)], 12, true)])
    await fromFirst(list, src, new AbortController().signal, () => {})
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(fetch).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining("/series/aweme/?series_id=" + mixId + "&cursor=0&count=6&pull_type=2"),
      expect.objectContaining({ credentials: "same-origin" }),
    )
    expect(fetch).toHaveBeenNthCalledWith(2, expect.stringContaining("cursor=6"), expect.anything())
    expect(list.complete).toBe(true)
  })
  it("rejects a wrong start or a login response without discarding the visible selection", async () => {
    const list = new Collection(item(4))
    setup([response([work(3)], 6, true)])
    await expect(fromFirst(list, src, new AbortController().signal, () => {})).rejects.toThrow("第 1 集")
    setup([null])
    await expect(fromFirst(list, src, new AbortController().signal, () => {})).rejects.toThrow("合集列表")
    expect(list.rows.map((w) => w.index)).toEqual([4])
  })
  it("ignores responses arriving after cancellation", async () => {
    const list = new Collection(item(4))
    const abort = new AbortController()
    setup([response([work(1)], 6, true)])
    const pending = fromFirst(list, src, abort.signal, () => {})
    abort.abort()
    await expect(pending).rejects.toThrow()
    expect(list.rows).toHaveLength(1)
  })
  it("stops repeated rows even if the cursor keeps advancing", async () => {
    const list = new Collection(item(4))
    const fetch = setup([response([work(1)], 1), response([work(1)], 2)])
    await expect(fromFirst(list, src, new AbortController().signal, () => {})).rejects.toThrow("重复")
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(list.complete).toBe(false)
  })
  it("terminates a stalled cursor without marking the list complete", async () => {
    const list = new Collection(item(4))
    setup([response([work(1)], 0)])
    await expect(fromFirst(list, src, new AbortController().signal, () => {})).rejects.toThrow("游标")
    expect(list.complete).toBe(false)
  })
})
