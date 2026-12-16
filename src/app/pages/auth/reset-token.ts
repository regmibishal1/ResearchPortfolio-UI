// A reset link carries its token in the fragment (/reset#token=...), so the
// token never reaches a server log. captureResetToken() runs in main.ts before
// the app starts: it takes the token out of the address bar and history and
// keeps it in memory until the reset page asks for it. A reload after that
// finds no token, and the page says the link is incomplete.

let held = ''

/** A mangled link (a stray %) reads as no token, so the page says the link is incomplete. */
function decodeToken(raw: string): string {
  try {
    return decodeURIComponent(raw)
  } catch {
    return ''
  }
}

/** Moves the token of a reset link from the address into memory. Safe to call on any page. */
export function captureResetToken(): void {
  if (typeof location === 'undefined' || typeof history === 'undefined') return
  if (!/^\/reset\/?$/.test(location.pathname) || !location.hash) return
  const match = /(?:^#|&)token=([^&]+)/.exec(location.hash)
  held = match ? decodeToken(match[1]) : ''
  history.replaceState(history.state, '', location.pathname + location.search)
}

/** Hands the captured token to the reset page, once. */
export function takeResetToken(): string {
  const token = held
  held = ''
  return token
}
