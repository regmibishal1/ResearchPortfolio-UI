import { NavigationError } from '@angular/router'
import { reloadOnMissingChunk } from './navigation-error'
import { captureResetToken, takeResetToken } from './pages/auth/reset-token'

describe('reloadOnMissingChunk', () => {
  const failed = (error: unknown, url = '/project/mri') => new NavigationError(1, url, error)
  const chunkGone = new TypeError('Failed to fetch dynamically imported module: /chunk-ABC.js')

  const toasts = { show: jasmine.createSpy('show') }

  beforeEach(() => {
    sessionStorage.clear()
    toasts.show.calls.reset()
  })
  afterEach(() => sessionStorage.clear())

  it('loads the page fresh when a page chunk is gone after a deploy', () => {
    const load = jasmine.createSpy('load')
    reloadOnMissingChunk(failed(chunkGone), toasts, load)
    expect(load).toHaveBeenCalledWith('/project/mri')
  })

  it('does not load the same page over and over when its chunk stays missing', () => {
    jasmine.clock().install().mockDate(new Date('2026-12-24T12:00:00Z'))
    try {
      const load = jasmine.createSpy('load')
      reloadOnMissingChunk(failed(chunkGone), toasts, load)
      reloadOnMissingChunk(failed(chunkGone), toasts, load)
      expect(load).toHaveBeenCalledTimes(1)
      expect(toasts.show).toHaveBeenCalledTimes(1)
      // Another page, or this one after a later deploy, is a new case.
      reloadOnMissingChunk(failed(chunkGone, '/about'), toasts, load)
      reloadOnMissingChunk(failed(chunkGone), toasts, load)
      jasmine.clock().tick(61000)
      reloadOnMissingChunk(failed(chunkGone), toasts, load)
      expect(load.calls.allArgs()).toEqual([['/project/mri'], ['/about'], ['/project/mri']])
    } finally {
      jasmine.clock().uninstall()
    }
  })

  it('stays put where the browser blocks site data, as it could not stop a loop', () => {
    const blocked = spyOnProperty(window, 'sessionStorage').and.throwError('denied')
    const load = jasmine.createSpy('load')
    reloadOnMissingChunk(failed(chunkGone), toasts, load)
    blocked.and.callThrough()
    expect(load).not.toHaveBeenCalled()
  })

  it('keeps the token of a reset link when its page has to be loaded again', () => {
    const testPage = location.pathname + location.search
    history.replaceState(null, '', '/reset#token=abc%2B1')
    captureResetToken()
    history.replaceState(null, '', testPage)
    const load = jasmine.createSpy('load')
    reloadOnMissingChunk(failed(chunkGone, '/reset'), toasts, load)
    expect(load).toHaveBeenCalledOnceWith('/reset#token=abc%2B1')
    takeResetToken()
  })

  it('leaves other navigation errors alone', () => {
    const load = jasmine.createSpy('load')
    reloadOnMissingChunk(failed(new Error('Cannot match any routes')), toasts, load)
    reloadOnMissingChunk(failed(null), toasts, load)
    expect(load).not.toHaveBeenCalled()
  })
})
