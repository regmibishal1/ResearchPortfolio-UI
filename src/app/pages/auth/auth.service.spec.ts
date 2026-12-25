import { TestBed } from '@angular/core/testing'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { provideHttpClient, withInterceptors, withXhr } from '@angular/common/http'
import { Router, provideRouter } from '@angular/router'
import { Observable, Subject, TimeoutError, firstValueFrom, of } from 'rxjs'
import { AuthService, REFRESH_LOCK, SignedOutError, safeNext, tokenRole } from './auth.service'
import { fakeJwt } from '../../testing/fake-jwt'
import { unlockedRefresh } from '../../testing/refresh-lock'
import { authInterceptor } from '../../auth.interceptor'
import { ToastService } from '../../shared/toast/toast.service'
import { environment } from '../../../environments/environment'

describe('AuthService', () => {
  const refreshUrl = `${environment.apiBaseUrl}/auth/refresh-token`

  function create(): AuthService {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withXhr()),
        provideHttpClientTesting(),
        unlockedRefresh,
      ],
    })
    return TestBed.inject(AuthService)
  }

  const signedIn = (service: AuthService) => {
    let value = false
    service.getAuthStatus().subscribe((v) => (value = v))
    return value
  }

  afterEach(() => localStorage.clear())

  it('only follows next= to a path on this site', () => {
    expect(safeNext('/profile')).toBe('/profile')
    expect(safeNext('/project/showupmd?tab=1')).toBe('/project/showupmd?tab=1')
    expect(safeNext('//evil.example')).toBe('/')
    expect(safeNext('https://evil.example')).toBe('/')
    expect(safeNext('/\\evil.example')).toBe('/')
    expect(safeNext(null)).toBe('/')
  })

  it('reads the role from an access token, and nothing from a broken one', () => {
    expect(tokenRole(fakeJwt({ role: 'ADMIN', sub: 'me' }))).toBe('ADMIN')
    expect(tokenRole(fakeJwt({ sub: 'me' }))).toBeNull()
    expect(tokenRole('not-a-token')).toBeNull()
  })

  it('knows the role while signed in and forgets it on sign-out', () => {
    const service = create()
    service.setSession({ access_token: fakeJwt({ role: 'ADMIN' }) })
    expect(service.role()).toBe('ADMIN')
    service.logout()
    TestBed.inject(HttpTestingController)
      .expectOne(`${environment.apiBaseUrl}/auth/logout`)
      .flush(null, { status: 204, statusText: 'No Content' })
    expect(service.role()).toBeNull()
  })

  it('keeps no token in browser storage, only a flag that a session exists', () => {
    const service = create()
    service.setSession({ access_token: 'access' })
    expect(service.getAuthTokenValue()).toBe('access')
    expect(Object.values({ ...localStorage })).not.toContain('access')
    expect(localStorage.getItem('signed_in')).toBe('1')
  })

  describe('start-up', () => {
    it('stays signed out, without a request, when this browser had no session', () => {
      const service = create()
      expect(signedIn(service)).toBeFalse()
      TestBed.inject(HttpTestingController).expectNone(refreshUrl)
    })

    it('renews the session from the refresh cookie when this browser was signed in', async () => {
      localStorage.setItem('signed_in', '1')
      const service = create()
      expect(signedIn(service)).toBeTrue()
      await Promise.resolve()
      TestBed.inject(HttpTestingController).expectOne(refreshUrl).flush({ access_token: 'fresh' })
      expect(service.getAuthTokenValue()).toBe('fresh')
    })

    it('signs out quietly when the cookie no longer works', async () => {
      localStorage.setItem('signed_in', '1')
      const service = create()
      await Promise.resolve()
      TestBed.inject(HttpTestingController)
        .expectOne(refreshUrl)
        .flush(null, { status: 401, statusText: 'Unauthorized' })
      expect(signedIn(service)).toBeFalse()
      expect(localStorage.getItem('signed_in')).toBeNull()
    })

    it('stays signed in when the sign-in service cannot be reached', async () => {
      localStorage.setItem('signed_in', '1')
      const service = create()
      await Promise.resolve()
      TestBed.inject(HttpTestingController)
        .expectOne(refreshUrl)
        .flush(null, { status: 503, statusText: 'Service Unavailable' })
      expect(signedIn(service)).toBeTrue()
      expect(localStorage.getItem('signed_in')).toBe('1')
    })

    it('stays signed in when only the API key is refused, as around a deploy', async () => {
      localStorage.setItem('signed_in', '1')
      const service = create()
      await Promise.resolve()
      TestBed.inject(HttpTestingController)
        .expectOne(refreshUrl)
        .flush(null, { status: 403, statusText: 'Forbidden' })
      expect(signedIn(service)).toBeTrue()
      expect(localStorage.getItem('signed_in')).toBe('1')
    })

    it('starts, signs in and signs out where the browser blocks site data', () => {
      const blocked = spyOnProperty(window, 'localStorage').and.throwError(
        new DOMException('Access is denied', 'SecurityError')
      )
      const service = create()
      expect(service.hasSession()).toBeFalse()
      service.setSession({ access_token: 'access' })
      expect(service.getAuthTokenValue()).toBe('access')
      service.logout()
      expect(service.hasSession()).toBeFalse()
      expect(blocked).toHaveBeenCalled()
      blocked.and.callThrough()
    })

    it('renews through the real interceptor, which itself needs this service', async () => {
      localStorage.setItem('signed_in', '1')
      TestBed.configureTestingModule({
        providers: [
          provideRouter([]),
          provideHttpClient(withXhr(), withInterceptors([authInterceptor])),
          provideHttpClientTesting(),
          unlockedRefresh,
        ],
      })
      const service = TestBed.inject(AuthService)
      await Promise.resolve()
      const req = TestBed.inject(HttpTestingController).expectOne(refreshUrl)
      expect(req.request.withCredentials).toBeTrue()
      req.flush({ access_token: 'fresh' })
      expect(service.getAuthTokenValue()).toBe('fresh')
      expect(localStorage.getItem('signed_in')).toBe('1')
    })

    it('drops tokens left in storage by the old sign-in', () => {
      localStorage.setItem('access_token', 'old')
      localStorage.setItem('refresh_token', 'old')
      create()
      expect(localStorage.getItem('access_token')).toBeNull()
      expect(localStorage.getItem('refresh_token')).toBeNull()
    })
  })

  describe('other tabs', () => {
    const otherTab = (key: string | null) =>
      window.dispatchEvent(new StorageEvent('storage', { key, newValue: null }))

    it('signs this tab out and leaves the page when another tab signs out', () => {
      const service = create()
      const router = TestBed.inject(Router)
      const navigate = spyOn(router, 'navigateByUrl').and.resolveTo(true)
      service.setSession({ access_token: fakeJwt({ role: 'ADMIN' }) })
      localStorage.removeItem('signed_in')
      otherTab('signed_in')
      expect(signedIn(service)).toBeFalse()
      expect(service.getAuthTokenValue()).toBe('')
      expect(service.role()).toBeNull()
      expect(navigate).toHaveBeenCalledWith('/')
    })

    it('ignores other keys, and a sign-out while the flag is still set', () => {
      const service = create()
      const navigate = spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true)
      service.setSession({ access_token: 'access' })
      otherTab('signed_in')
      localStorage.removeItem('signed_in')
      otherTab('theme')
      expect(signedIn(service)).toBeTrue()
      expect(service.getAuthTokenValue()).toBe('access')
      expect(navigate).not.toHaveBeenCalled()
    })

    it('does nothing in a tab that was not signed in', () => {
      create()
      const navigate = spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true)
      otherTab(null)
      expect(navigate).not.toHaveBeenCalled()
    })
  })

  it('gives up on a refresh that does not answer within 15 seconds', () => {
    jasmine.clock().install()
    try {
      const service = create()
      let failure: unknown
      service.refresh().subscribe({ error: (e: unknown) => (failure = e) })
      TestBed.inject(HttpTestingController).expectOne(refreshUrl)
      jasmine.clock().tick(15001)
      expect(failure).toBeInstanceOf(TimeoutError)
    } finally {
      jasmine.clock().uninstall()
    }
  })

  it('still takes the answer of a refresh nobody waited for, as the old cookie is spent', () => {
    jasmine.clock().install()
    try {
      const service = create()
      service.setSession({ access_token: 'old' })
      service.refresh().subscribe({ error: () => {} })
      const req = TestBed.inject(HttpTestingController).expectOne(refreshUrl)
      jasmine.clock().tick(20000)
      expect(req.cancelled).toBeFalse()

      // Asking again waits for the same request instead of spending the cookie twice.
      let token = ''
      service.refresh().subscribe((t) => (token = t))
      req.flush({ access_token: 'fresh' })
      expect(token).toBe('fresh')
      expect(service.getAuthTokenValue()).toBe('fresh')
    } finally {
      jasmine.clock().uninstall()
    }
  })

  it('gives up a refresh that never answers, so another can start', () => {
    jasmine.clock().install()
    try {
      const service = create()
      const httpMock = TestBed.inject(HttpTestingController)
      service.refresh().subscribe({ error: () => {} })
      const req = httpMock.expectOne(refreshUrl)
      jasmine.clock().tick(120001)
      expect(req.cancelled).toBeTrue()
      service.refresh().subscribe({ error: () => {} })
      httpMock.expectOne(refreshUrl).flush({ access_token: 'fresh' })
      expect(service.getAuthTokenValue()).toBe('fresh')
    } finally {
      jasmine.clock().uninstall()
    }
  })

  describe('a refresh that answers after the session changed', () => {
    const logoutUrl = `${environment.apiBaseUrl}/auth/logout`

    function refreshing() {
      const service = create()
      service.setSession({ access_token: 'old' })
      const outcome: { token?: string; error?: unknown } = {}
      service.refresh().subscribe({
        next: (token) => (outcome.token = token),
        error: (error: unknown) => (outcome.error = error),
      })
      const httpMock = TestBed.inject(HttpTestingController)
      return { service, outcome, httpMock, req: httpMock.expectOne(refreshUrl) }
    }

    it('does not sign the visitor back in after a sign-out', () => {
      const { service, outcome, httpMock, req } = refreshing()
      service.logout()
      httpMock.expectOne(logoutUrl).flush(null, { status: 204, statusText: 'No Content' })
      req.flush({ access_token: 'fresh' })
      expect(service.hasSession()).toBeFalse()
      expect(service.getAuthTokenValue()).toBe('')
      expect(localStorage.getItem('signed_in')).toBeNull()
      expect(outcome.error).toBeInstanceOf(SignedOutError)
    })

    for (const status of [200, 401]) {
      it(`leaves a new sign-in alone when the old session answers ${status}`, () => {
        const { service, outcome, req } = refreshing()
        service.setSession({ access_token: 'new sign-in' })
        if (status === 200) req.flush({ access_token: 'old session' })
        else req.flush(null, { status, statusText: 'Unauthorized' })
        expect(service.getAuthTokenValue()).toBe('new sign-in')
        expect(outcome).toEqual({ token: 'new sign-in' })
      })
    }
  })

  describe('signing out', () => {
    const logoutUrl = `${environment.apiBaseUrl}/auth/logout`
    const loginUrl = `${environment.apiBaseUrl}/auth/authenticate`

    it('sends the request after a refresh that is under way, with the cookie it brings', async () => {
      TestBed.configureTestingModule({
        providers: [provideRouter([]), provideHttpClient(withXhr()), provideHttpClientTesting()],
      })
      // The real cross-tab lock, which the browser grants a moment later.
      const service = TestBed.inject(AuthService)
      const httpMock = TestBed.inject(HttpTestingController)
      const soon = async (url: string) => {
        for (let i = 0; i < 100; i++) {
          const [match] = httpMock.match(url)
          if (match) return match
          await new Promise((resolve) => setTimeout(resolve, 10))
        }
        throw new Error('No request to ' + url)
      }
      service.setSession({ access_token: 'old' })
      service.refresh().subscribe({ error: () => {} })
      const refresh = await soon(refreshUrl)
      service.logout()
      await new Promise((resolve) => setTimeout(resolve, 30))
      httpMock.expectNone(logoutUrl)

      refresh.flush({ access_token: 'fresh' })
      const logout = await soon(logoutUrl)
      expect(logout.request.headers.get('Authorization')).toBe('Bearer old')
      logout.flush(null, { status: 204, statusText: 'No Content' })
      expect(service.hasSession()).toBeFalse()
    })

    it('holds a new sign-in until the server has dealt with the sign-out', () => {
      const service = create()
      const httpMock = TestBed.inject(HttpTestingController)
      service.setSession({ access_token: 'old' })
      service.logout()
      service.login({ username: 'me', password: 'pw' }).subscribe()
      httpMock.expectNone(loginUrl)
      httpMock.expectOne(logoutUrl).flush(null, { status: 204, statusText: 'No Content' })
      httpMock.expectOne(loginUrl).flush({ access_token: 'new' })
      expect(service.getAuthTokenValue()).toBe('new')

      // Nothing to wait for the next time.
      service.login({ username: 'me', password: 'pw' }).subscribe()
      httpMock.expectOne(loginUrl)
    })

    describe('behind a refresh that is stuck', () => {
      // Hands out the lock only when the test says so.
      function stuck() {
        const waiting: (() => void)[] = []
        TestBed.overrideProvider(REFRESH_LOCK, {
          useValue: (work: () => Observable<unknown>) =>
            new Observable((out) => {
              waiting.push(() => out.add(work().subscribe(out)))
            }),
        })
        const service = create()
        service.setSession({ access_token: 'old' })
        service.logout()
        return { service, waiting, httpMock: TestBed.inject(HttpTestingController) }
      }

      beforeEach(() => jasmine.clock().install())
      afterEach(() => jasmine.clock().uninstall())

      it('still tells the server once it can', () => {
        const { waiting, httpMock } = stuck()
        jasmine.clock().tick(60000)
        httpMock.expectNone(logoutUrl)
        waiting[0]()
        httpMock.expectOne(logoutUrl)
      })

      it('leaves a sign-in made meanwhile alone', () => {
        const { service, waiting, httpMock } = stuck()
        service.login({ username: 'me', password: 'pw' }).subscribe()
        jasmine.clock().tick(15001)
        httpMock.expectOne(loginUrl).flush({ access_token: 'new' })
        waiting[0]()
        httpMock.expectNone(logoutUrl)
        expect(service.getAuthTokenValue()).toBe('new')
      })
    })

    it('stops waiting for a server that does not answer, and says so', () => {
      jasmine.clock().install()
      try {
        const service = create()
        const show = spyOn(TestBed.inject(ToastService), 'show')
        const httpMock = TestBed.inject(HttpTestingController)
        service.setSession({ access_token: 'old' })
        service.logout()
        expect(service.hasSession()).toBeFalse()
        service.login({ username: 'me', password: 'pw' }).subscribe()
        jasmine.clock().tick(15001)
        expect(show.calls.mostRecent().args[0]).toContain('could not be reached')
        httpMock.expectOne(loginUrl)
      } finally {
        jasmine.clock().uninstall()
      }
    })
  })

  it('lets one tab refresh at a time', async () => {
    TestBed.configureTestingModule({})
    const lock = TestBed.inject(REFRESH_LOCK)
    const started: string[] = []
    const first = new Subject<string>()
    const firstStarted = new Promise<void>((resolve) => {
      lock(() => {
        started.push('first')
        resolve()
        return first
      }).subscribe()
    })
    const second = firstValueFrom(
      lock(() => {
        started.push('second')
        return of('done')
      })
    )
    // Wait for the first holder itself, however long the browser takes to grant
    // the lock, then give the second a moment in which it must not start.
    await firstStarted
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(started).toEqual(['first'])

    first.complete()
    expect(await second).toBe('done')
    expect(started).toEqual(['first', 'second'])
  })

  it('signs out locally even when the server cannot be reached, and says so', () => {
    const service = create()
    const show = spyOn(TestBed.inject(ToastService), 'show')
    service.setSession({ access_token: 'access' })
    service.logout()
    TestBed.inject(HttpTestingController)
      .expectOne(`${environment.apiBaseUrl}/auth/logout`)
      .flush(null, { status: 0, statusText: 'Network error' })

    expect(show.calls.mostRecent().args[0]).toContain('could not be reached')
    expect(service.getAuthTokenValue()).toBe('')
    expect(localStorage.getItem('signed_in')).toBeNull()
  })

  it('asks for a reset email with just the address', () => {
    const service = create()
    service.forgotPassword('me@example.test').subscribe()
    const req = TestBed.inject(HttpTestingController).expectOne(
      `${environment.apiBaseUrl}/auth/forgot-password`
    )
    expect(req.request.body).toEqual({ email: 'me@example.test' })
    req.flush(null, { status: 204, statusText: 'No Content' })
  })

  it('sends the reset token and new password, and forgets any local session', () => {
    const service = create()
    service.setSession({ access_token: 'a' })
    service.resetPassword('link-token', 'new-password-1').subscribe()
    const req = TestBed.inject(HttpTestingController).expectOne(
      `${environment.apiBaseUrl}/auth/reset-password`
    )
    expect(req.request.body).toEqual({ token: 'link-token', newPassword: 'new-password-1' })
    req.flush(null, { status: 204, statusText: 'No Content' })
    expect(service.hasSession()).toBeFalse()
  })
})
