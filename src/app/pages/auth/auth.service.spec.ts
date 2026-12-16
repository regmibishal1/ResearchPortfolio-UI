import { TestBed } from '@angular/core/testing'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { provideHttpClient, withInterceptors, withXhr } from '@angular/common/http'
import { Router, provideRouter } from '@angular/router'
import { Subject, TimeoutError, firstValueFrom, of } from 'rxjs'
import { AuthService, REFRESH_LOCK, safeNext, tokenRole } from './auth.service'
import { fakeJwt } from '../../testing/fake-jwt'
import { unlockedRefresh } from '../../testing/refresh-lock'
import { authInterceptor } from '../../auth.interceptor'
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
    service.logout().subscribe({ error: () => {} })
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

  it('signs out locally even when the server cannot be reached', async () => {
    const service = create()
    service.setSession({ access_token: 'access' })
    const result = firstValueFrom(service.logout()).catch(() => 'failed')
    TestBed.inject(HttpTestingController)
      .expectOne(`${environment.apiBaseUrl}/auth/logout`)
      .flush(null, { status: 0, statusText: 'Network error' })

    expect(await result).toBe('failed')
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
