import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http'
import { inject } from '@angular/core'
import { Router } from '@angular/router'
import { catchError, switchMap, throwError } from 'rxjs'
import { AuthService, sessionRejected } from './pages/auth/auth.service'
import { environment } from '../environments/environment'

// Requests that manage the session themselves: a 401 from these is an
// answer (wrong password, dead refresh token), not a cue to refresh.
const SESSION_PATHS = [
  '/auth/authenticate',
  '/auth/register',
  '/auth/refresh-token',
  '/auth/logout',
]

// True when url is base itself or a path below it. The match ends at a path
// boundary, so a look-alike host (api.example.com.evil.test) or a sibling
// path (/managed) is not under it. A base URL a build left empty matches no
// request, rather than every one.
export function under(url: string, base: string): boolean {
  const root = base.replace(/\/+$/, '')
  if (root === '') return false
  const rest = url.startsWith(root) ? url.slice(root.length) : null
  return rest !== null && (rest === '' || /^[/?#]/.test(rest))
}

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService)
  const router = inject(Router)
  const toAuthApi = under(req.url, environment.apiBaseUrl)
  // The FastAPI's admin dashboard routes take the same sign-in token.
  const wantsBearer =
    toAuthApi ||
    (environment.modelApiUrl !== '' && under(req.url, environment.modelApiUrl + '/manage'))

  // JWT Bearer: only ever sent to the AuthAPI and the FastAPI's /manage
  // routes, never to another host.
  const withToken = (request: HttpRequest<unknown>, token: string) =>
    wantsBearer && token && !req.headers.has('Authorization')
      ? request.clone({ setHeaders: { Authorization: 'Bearer ' + token } })
      : request

  // API key: attached to every request going to either backend service.
  // The key is embedded in the Angular build at Cloudflare Pages build time;
  // it is not user-specific and not truly secret, so it acts as a lightweight
  // gate against anonymous bot abuse. Real protection is CORS + CF rate limiting.
  const isBackendRequest = toAuthApi || under(req.url, environment.modelApiUrl)
  const withKey =
    isBackendRequest && environment.apiKey
      ? req.clone({ setHeaders: { 'X-API-Key': environment.apiKey } })
      : req
  // The refresh token is an HttpOnly cookie on the AuthAPI's origin, so calls
  // there carry credentials (the cookie is sent and can be set).
  const base = toAuthApi ? withKey.clone({ withCredentials: true }) : withKey

  const managesSession = SESSION_PATHS.some((path) => req.url.includes(path))
  // Only a refused refresh ends the session. When the AuthAPI cannot be
  // reached the request fails, but the cookie may still be good next time.
  // Nothing is left to end after a sign-out, or once the first of several
  // waiting requests has ended it.
  const renewOrEnd = () =>
    authService.refresh().pipe(
      catchError((refreshError: unknown) => {
        if (sessionRejected(refreshError) && authService.hasSession()) {
          authService.endSession(router.url)
        }
        return throwError(() => refreshError)
      })
    )

  // Just after a page load the access token is still being renewed from the
  // cookie; wait for it instead of sending the request without one.
  const token = authService.getAuthTokenValue()
  if (wantsBearer && !managesSession && !token && authService.hasSession()) {
    return renewOrEnd().pipe(switchMap((fresh) => next(withToken(base, fresh))))
  }

  return next(withToken(base, token)).pipe(
    catchError((error: unknown) => {
      const expired =
        error instanceof HttpErrorResponse &&
        error.status === 401 &&
        wantsBearer &&
        !managesSession &&
        authService.hasSession()
      if (!expired) return throwError(() => error)

      // The access token ran out: renew it once and replay the request. If
      // the session cannot be renewed, it is over.
      return renewOrEnd().pipe(switchMap((fresh) => next(withToken(base, fresh))))
    })
  )
}
