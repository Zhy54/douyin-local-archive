import { describe, expect, it } from "vitest"
import { runInContext } from "../../src/utils/format"
import { DownloaderLauncher } from "../../src/core/download/DownloaderLauncher"

describe("Archive templates and media headers", () => {
  it("substitutes simple variables and nested work fields without evaluating the data", () => {
    const ctx = { nickname: "林", media: { awemeId: "123", desc: "${nickname}" } }
    expect(runInContext(ctx, "`${nickname}_${media.awemeId}`")).toBe("林_123")
    expect(runInContext(ctx, "${media.desc}")).toBe("${nickname}")
    expect(runInContext({ user_dir: "123_林" }, "作品/${user_dir}")).toBe("作品/123_林")
    expect(() => runInContext(ctx, "${nickname.trim()}")).toThrow()
    expect(() => runInContext(ctx, "${media.toString}")).toThrow()
  })
  it("excludes credentials when normalizing outgoing media headers", () => {
    expect(DownloaderLauncher.normalizeHeaders({ Cookie: "sample", Authorization: "sample", Accept: "video/mp4" }, true)).toEqual({ Accept: "video/mp4" })
    expect(DownloaderLauncher.normalizeHeaders("COOKIE: sample\nProxy-Authorization: sample\nAccept: image/*", true)).toEqual({ Accept: "image/*" })
  })
})
