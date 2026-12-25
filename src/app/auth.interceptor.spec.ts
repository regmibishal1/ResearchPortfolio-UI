import { TestBed } from '@angular/core/testing'
import { HttpClient, provideHttpClient, withInterceptors, withXhr } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { Router, provideRouter } from '@angular/router'

import { authInterceptor, under } from './auth.interceptor'
import { AuthService } from './pages/auth/auth.service'
import { ToastService } from './shared/toast/toast.service'
import { environment } from '../environments/environment'
import { fakeJwt } from './testing/fake-jwt'
import { unlockedRefresh } from './testing/refresh-lock'

const inAnHour = () => Math.floor(Date.now() / 1000) + 3600

describe('authInterceptor', () => {
  let http: HttpClient
  let httpMock: HttpTestingController
  let auth: AuthService
  const userUrl = `${environment.apiBaseUrl}/user`
  const refreshUrl = `${environment.apiBaseUrl}/auth/refresh-token`
  const access = fakeJwt({ typ: 'access', exp: inAnHour(), n: 1 })
  const newAccess = fakeJwt({ typ: 'access', exp: inAnHour(), n: 2 })

  beforeEach(() => {
    localStorage.clear()
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withXhr(), withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        unlockedRefresh,
      ],
    })
    http = TestBed.inject(HttpClient)
    httpMock = TestBed.inject(HttpTestingController)
    auth = TestBed.inject(AuthService)
    auth.setSession({ access_token: access })
  })

  afterEach(() => {
    httpMock.verify()
    localStorage.clear()
  })

  it('sends the sign-in token to the AuthAPI only', () => {
    http.get(userUrl).subscribe()
    http.get(`${environment.modelApiUrl}/health`).subscribe()
    http.get('https://example.test/feed').subscribe()

    expect(httpMock.expectOne(userUrl).request.headers.get('Authorization')).toBe(
      'Bearer ' + access
    )
    const model = httpMock.expectOne(`${environment.modelApiUrl}/health`).request
    expect(model.headers.has('Authorization')).toBeFalse()
    const other = httpMock.expectOne('https://example.test/feed').request
    expect(other.headers.has('Authorization')).toBeFalse()
    expect(other.headers.has('X-API-Key')).toBeFalse()
  })

  it('sends credentials (the refresh cookie) to the AuthAPI and nowhere else', () => {
    http.get(userUrl).subscribe()
    http.get(`${environment.modelApiUrl}/health`).subscribe()
    expect(httpMock.expectOne(userUrl).request.withCredentials).toBeTrue()
    expect(
      httpMock.expectOne(`${environment.modelApiUrl}/health`).request.withCredentials
    ).toBeFalse()
  })

  it('renews an expired access token once and replays the request', () => {
    let body: unknown
    http.get(userUrl).subscribe((b) => (body = b))
    httpMock.expectOne(userUrl).flush(null, { status: 401, statusText: 'Unauthorized' })

    const renew = httpMock.expectOne(refreshUrl)
    expect(renew.request.withCredentials).toBeTrue()
    renew.flush({ access_token: newAccess })

    const retry = httpMock.expectOne(userUrl)
    expect(retry.request.headers.get('Authorization')).toBe('Bearer ' + newAccess)
    retry.flush({ username: 'me' })
    expect(body).toEqual({ username: 'me' })
    expect(auth.getAuthTokenValue()).toBe(newAccess)
  })

  it('shares one renewal between requests that fail together', () => {
    http.get(userUrl).subscribe()
    http.get(`${userUrl}/other`).subscribe()
    httpMock.expectOne(userUrl).flush(null, { status: 401, statusText: 'Unauthorized' })
    httpMock.expectOne(`${userUrl}/other`).flush(null, { status: 401, statusText: 'Unauthorized' })

    httpMock.expectOne(refreshUrl).flush({ access_token: newAccess })
    httpMock.expectOne(userUrl).flush({})
    httpMock.expectOne(`${userUrl}/other`).flush({})
    expect(auth.getAuthTokenValue()).toBe(newAccess)
  })

  it('ends the session when it cannot be renewed', () => {
    const ended = spyOn(auth, 'endSession')
    let failed = false
    http.get(userUrl).subscribe({ error: () => (failed = true) })
    httpMock.expectOne(userUrl).flush(null, { status: 401, statusText: 'Unauthorized' })
    httpMock.expectOne(refreshUrl).flush(null, { status: 401, statusText: 'Unauthorized' })

    expect(ended).toHaveBeenCalled()
    expect(failed).toBeTrue()
  })

  it('ends the session once when several requests were waiting', () => {
    const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true)
    http.get(userUrl).subscribe({ error: () => {} })
    http.get(userUrl).subscribe({ error: () => {} })
    const refused = { status: 401, statusText: 'Unauthorized' }
    httpMock.match(userUrl).forEach((r) => r.flush(null, refused))
    httpMock.expectOne(refreshUrl).flush(null, refused)
    expect(navigate).toHaveBeenCalledTimes(1)
  })

  it('leaves the visitor alone when a refresh is refused after they signed out', () => {
    const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true)
    const failed = jasmine.createSpy('failed')
    http.get(userUrl).subscribe({ error: failed })
    const refused = { status: 401, statusText: 'Unauthorized' }
    httpMock.expectOne(userUrl).flush(null, refused)
    auth.logout()
    const { toasts } = TestBed.inject(ToastService)
    httpMock.expectOne(refreshUrl).flush(null, refused)
    httpMock.expectOne(`${environment.apiBaseUrl}/auth/logout`).flush({})
    expect(failed).toHaveBeenCalled()
    expect(navigate).not.toHaveBeenCalled()
    expect(toasts()).toEqual([])
  })

  it('keeps the session when the sign-in service cannot be reached', () => {
    const ended = spyOn(auth, 'endSession')
    let failed = false
    http.get(userUrl).subscribe({ error: () => (failed = true) })
    httpMock.expectOne(userUrl).flush(null, { status: 401, statusText: 'Unauthorized' })
    httpMock.expectOne(refreshUrl).flush(null, { status: 502, statusText: 'Bad Gateway' })

    expect(ended).not.toHaveBeenCalled()
    expect(failed).toBeTrue()
    expect(auth.hasSession()).toBeTrue()
  })

  it('holds requests until the session is renewed after a page load', () => {
    // A page load: this browser has a session, but no access token yet.
    ;(auth as unknown as { authToken: { next(v: string): void } }).authToken.next('')
    let body: unknown
    http.get(userUrl).subscribe((b) => (body = b))
    httpMock.expectNone(userUrl)

    httpMock.expectOne(refreshUrl).flush({ access_token: newAccess })
    const req = httpMock.expectOne(userUrl)
    expect(req.request.headers.get('Authorization')).toBe('Bearer ' + newAccess)
    req.flush({ username: 'me' })
    expect(body).toEqual({ username: 'me' })
  })

  it('sends the sign-in token to the FastAPI admin routes and no other FastAPI route', () => {
    http.get(`${environment.modelApiUrl}/manage/health`).subscribe()
    http.get(`${environment.modelApiUrl}/worldcup/latest`).subscribe()

    const manage = httpMock.expectOne(`${environment.modelApiUrl}/manage/health`).request
    expect(manage.headers.get('Authorization')).toBe('Bearer ' + access)
    expect(manage.withCredentials).toBeFalse()
    const open = httpMock.expectOne(`${environment.modelApiUrl}/worldcup/latest`).request
    expect(open.headers.has('Authorization')).toBeFalse()
  })

  it('sends nothing to a look-alike host, and no token to a path that only starts like /manage', () => {
    const lookAlike = `${environment.apiBaseUrl.replace(/(\/\/[^/]+)/, '$1.example.test')}/user`
    http.get(lookAlike).subscribe()
    http.get(`${environment.modelApiUrl}.example.test/manage/health`).subscribe()
    http.get(`${environment.modelApiUrl}/managed/health`).subscribe()

    for (const url of [lookAlike, `${environment.modelApiUrl}.example.test/manage/health`]) {
      const req = httpMock.expectOne(url).request
      expect(req.headers.has('Authorization')).withContext(url).toBeFalse()
      expect(req.headers.has('X-API-Key')).withContext(url).toBeFalse()
      expect(req.withCredentials).withContext(url).toBeFalse()
    }
    const managed = httpMock.expectOne(`${environment.modelApiUrl}/managed/health`).request
    expect(managed.headers.has('Authorization')).toBeFalse()
  })

  it('matches a base URL only at a path boundary', () => {
    const base = 'https://api.example.test'
    expect(under(base, base)).toBeTrue()
    expect(under(`${base}/manage/health`, base)).toBeTrue()
    expect(under(`${base}?q=1`, base)).toBeTrue()
    expect(under(`${base}/x`, `${base}/`)).toBeTrue()
    expect(under(`${base}.evil.test/x`, base)).toBeFalse()
    expect(under(`${base}/managed`, `${base}/manage`)).toBeFalse()
    expect(under('/relative', '')).toBeFalse()
  })

  it('renews an expired token for the FastAPI admin routes too', () => {
    http.get(`${environment.modelApiUrl}/manage/health`).subscribe()
    httpMock
      .expectOne(`${environment.modelApiUrl}/manage/health`)
      .flush(null, { status: 401, statusText: 'Unauthorized' })
    httpMock.expectOne(refreshUrl).flush({ access_token: newAccess })
    const retry = httpMock.expectOne(`${environment.modelApiUrl}/manage/health`)
    expect(retry.request.headers.get('Authorization')).toBe('Bearer ' + newAccess)
    retry.flush({})
  })

  it('leaves a failed sign-in alone instead of trying to renew', () => {
    http.post(`${environment.apiBaseUrl}/auth/authenticate`, {}).subscribe({ error: () => {} })
    httpMock
      .expectOne(`${environment.apiBaseUrl}/auth/authenticate`)
      .flush(null, { status: 401, statusText: 'Unauthorized' })
    httpMock.expectNone(refreshUrl)
    expect(auth.hasSession()).toBeTrue()
  })
})
