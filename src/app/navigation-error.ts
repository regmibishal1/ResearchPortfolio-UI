import { NavigationError } from '@angular/router'
import { takeResetToken } from './pages/auth/reset-token'

const MISSING_CHUNK = /dynamically imported module|Importing a module script failed|ChunkLoadError/i

/** The last page loaded fresh, and when, so that a chunk that stays missing is not a reload loop. */
const RELOADED = 'reloaded_for_chunk'
const RETRY_AFTER_MS = 60000

function reloadedJustNow(url: string): boolean {
  try {
    const last = JSON.parse(sessionStorage.getItem(RELOADED) ?? '{}')
    if (last.url === url && Date.now() - last.at < RETRY_AFTER_MS) return true
    sessionStorage.setItem(RELOADED, JSON.stringify({ url, at: Date.now() }))
    return false
  } catch {
    // With no way to remember it, not reloading is the safe side.
    return true
  }
}

function loadFresh(url: string): void {
  if (!url.includes('#token=')) return location.assign(url)
  // Assigning an address that differs only in its fragment would not load
  // anything. Wait until the router has put the old address back.
  setTimeout(() => {
    history.replaceState(null, '', url)
    location.reload()
  })
}

/**
 * After a deploy, a tab opened earlier still asks for the old page chunks,
 * which no longer exist, so a link would seem to do nothing. Load the page
 * fresh instead, which also picks up the new build.
 */
export function reloadOnMissingChunk(
  error: NavigationError,
  load: (url: string) => void = loadFresh
): void {
  const reason = error.error as { message?: unknown } | null
  const message = String(reason?.message ?? reason)
  if (!MISSING_CHUNK.test(message) || reloadedJustNow(error.url)) return
  // The token of a reset link is only in memory by now. Put it back in the
  // link, or the fresh page would call the link incomplete.
  const token = /^\/reset(?:[/?]|$)/.test(error.url) ? takeResetToken() : ''
  load(token ? `/reset#token=${encodeURIComponent(token)}` : error.url)
}
