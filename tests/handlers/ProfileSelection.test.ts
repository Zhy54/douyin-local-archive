import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { ProfileDownloadState } from "../../src/core/download/ProfileDownloadState"
import type { MediaHandler } from "../../src/handlers/MediaHandler"
import { ProfileDataService } from "../../src/handlers/profile/ProfileDataService"
import { ProfileDownloadManager } from "../../src/handlers/profile/ProfileDownloadManager"

vi.hoisted(() => vi.stubGlobal("localStorage", { getItem: () => null }))

describe("profile selection updates", () => {
  let manager: ProfileDownloadManager
  const profile = { profileKey: "example", secUid: "example", profileName: "示例", tabKey: "post" }

  beforeEach(async () => {
    vi.useFakeTimers()
    vi.stubGlobal("window", new EventTarget())
    vi.spyOn(ProfileDownloadState, "migrateLegacyStorage").mockResolvedValue()
    vi.spyOn(ProfileDownloadState, "pruneOldStates").mockResolvedValue()
    const dataService = new ProfileDataService()
    dataService.feedMediaCache.set("11", { awemeId: "11", createTime: 1577880000 })
    dataService.feedMediaCache.set("12", { awemeId: "12", createTime: 1735732800 })
    vi.spyOn(dataService, "getProfileContext").mockReturnValue(profile)
    manager = new ProfileDownloadManager({ dataService, mediaHandler: {} as MediaHandler })
    manager.jobState = ProfileDownloadState.create_default(profile)
    manager.mergeMediaIntoState([...dataService.feedMediaCache.values()])
    await Promise.resolve()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it("announces a changed work once, with no repeated count pass", () => {
    const changes: (string | undefined)[] = []
    const counts = vi.spyOn(manager, "getCounts")
    manager.on("stateChanged", (_, id) => changes.push(id))
    manager.markSelect("11", true)
    manager.markSelect("11", true)
    manager.markSelect("11", false)
    expect(changes).toEqual(["11", "11"])
    expect(counts).not.toHaveBeenCalled()
  })

  it("refreshes every card for bulk and date changes, preserving the date filter", () => {
    const updates: [string | undefined, number][] = []
    manager.on("stateChanged", (state, id) => updates.push([id, state.getSnapshot().counts.selected]))
    manager.markSelectMany(["11", "12"], true)
    manager.setPublicationRange({ from: "2023-01-01", to: "" })
    manager.markSelect("11", true)
    manager.markSelectAll(false)
    manager.markSelectAll(true)
    expect(updates).toEqual([
      [undefined, 2],
      [undefined, 1],
      [undefined, 0],
      [undefined, 1],
    ])
    expect([...manager.selectedIds]).toEqual(["12"])
  })

  it("reads the profile only for a missing name", () => {
    expect(manager.getSnapshot().profileName).toBe("示例")
    expect(manager.dataService.getProfileContext).not.toHaveBeenCalled()
    manager.jobState!.profileName = ""
    expect(manager.getSnapshot().profileName).toBe("示例")
    expect(manager.dataService.getProfileContext).toHaveBeenCalledOnce()
  })
})
