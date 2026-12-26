import { collections } from "./handlers/collection/CollectionObserver"
import { preserveProfileHeader } from "./handlers/profile/ProfileHeader"

// Observe the first list request before hydration. Existing UI modules need document.head and body.
if (window.top === window.self) {
  try {
    collections.listen()
  } catch {
    // Rows already present in the current page remain usable without the optional XHR hook.
  }
  const initialUrl = location.href
  const start = () => {
    void import("./index")
    preserveProfileHeader(initialUrl)
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true })
  else start()
}
