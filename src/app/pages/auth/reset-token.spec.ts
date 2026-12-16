import { captureResetToken, takeResetToken } from './reset-token'

describe('reset token capture', () => {
  const testPage = location.pathname + location.search

  function visit(url: string) {
    history.replaceState(history.state, '', url)
    captureResetToken()
  }

  afterEach(() => {
    takeResetToken()
    history.replaceState(history.state, '', testPage)
  })

  it('moves the token of a fresh link out of the address and into memory', () => {
    visit('/reset#token=abc123')
    expect(location.pathname).toBe('/reset')
    expect(location.hash).toBe('')
    expect(takeResetToken()).toBe('abc123')
  })

  it('hands the token over only once', () => {
    visit('/reset#token=abc123')
    takeResetToken()
    expect(takeResetToken()).toBe('')
  })

  it('finds nothing on a reload, after the token has left the address', () => {
    visit('/reset#token=abc123')
    takeResetToken()
    captureResetToken()
    expect(takeResetToken()).toBe('')
  })

  it('decodes an escaped token and keeps the query string', () => {
    visit('/reset?from=mail#token=a%2Bb')
    expect(location.search).toBe('?from=mail')
    expect(takeResetToken()).toBe('a+b')
  })

  it('reads a mangled token as none, and still clears the address', () => {
    visit('/reset#token=abc%zz')
    expect(location.hash).toBe('')
    expect(takeResetToken()).toBe('')
  })

  it('clears a fragment that has no token', () => {
    visit('/reset#other=1')
    expect(location.hash).toBe('')
    expect(takeResetToken()).toBe('')
  })

  it('leaves the fragment of any other page alone', () => {
    visit('/about#token=abc123')
    expect(location.hash).toBe('#token=abc123')
    expect(takeResetToken()).toBe('')
  })
})
