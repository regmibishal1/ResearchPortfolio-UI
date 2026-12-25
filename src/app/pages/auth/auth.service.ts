import { DestroyRef, Injectable, InjectionToken, PLATFORM_ID, inject, signal } from '@angular/core'
import { isPlatformBrowser } from '@angular/common'
import { BehaviorSubject, Observable, Subscription, defer, of, throwError } from 'rxjs'
import { HttpClient, HttpErrorResponse } from '@angular/common/http'
import { Router } from '@angular/router'
import { ToastService } from '../../shared/toast/toast.service'
import { catchError, finalize, map, shareReplay, switchMap, tap, timeout } from 'rxjs/operators'
import { environment } from '../../../environments/environment'

/**
 * Where to go after signing in: only a same-site path, so a crafted
 * ?next= link cannot send someone to another site.
 */
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.includes('\\')) return '/'
  return next
}

/**
 * The role an access token carries ("USER" or "ADMIN"), or null when it
 * cannot be read. Only decides what the site shows; the servers check the
 * role themselves on every admin request.
 */
export function tokenRole(token: string): string | null {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const role = JSON.parse(atob(part.padEnd(Math.ceil(part.length / 4) * 4, '='))).role
    return typeof role === 'string' ? role : null
  } catch {
    return null
  }
}

/**
 * True when the AuthAPI turned the session down (401). Anything else, such
 * as no connection, a timeout or a 5xx while the server restarts, says
 * nothing about the session, so the visitor stays signed in. That includes a
 * 403: it is about this site's API key, which can be out of step with the
 * server's for a few minutes around a deploy.
 */
export function sessionRejected(error: unknown): boolean {
  return error instanceof HttpErrorResponse && error.status === 401
}

/** The visitor signed out while something was waiting for a new access token. */
export class SignedOutError extends Error {
  override name = 'SignedOutError'
}

/** A non-secret flag: this browser had a session, so try the refresh cookie on load. */
const SESSION_HINT = 'signed_in'

// Reading localStorage throws where the browser blocks site data, and this
// service runs on every page. There the session lasts until the page closes.
function storage<T>(use: (store: Storage) => T): T | null {
  try {
    return use(localStorage)
  } catch {
    return null
  }
}

/** How long a request to the AuthAPI may keep the visitor waiting. */
const ANSWER_TIMEOUT_MS = 15000

/** When to abandon a refresh that never answers, and let other tabs try. */
const REFRESH_GIVE_UP_MS = 120000

/** Runs one refresh at a time, across every tab of this site. */
export type RefreshLock = <T>(work: () => Observable<T>) => Observable<T>

/**
 * Tabs share the refresh cookie, and the server retires it on use, so two
 * tabs refreshing together would spend the same cookie twice. The Web Locks
 * API queues them: the second tab waits, then sends the cookie the first one
 * received. Browsers without it refresh unqueued.
 */
export const REFRESH_LOCK = new InjectionToken<RefreshLock>('REFRESH_LOCK', {
  providedIn: 'root',
  factory: () => webLock('auth-refresh'),
})

function webLock(name: string): RefreshLock {
  return <T>(work: () => Observable<T>) =>
    new Observable<T>((subscriber) => {
      const locks = typeof navigator === 'undefined' ? undefined : navigator.locks
      if (!locks) return work().subscribe(subscriber)
      let inner: Subscription | undefined
      let cancelled = false
      locks
        .request(
          name,
          () =>
            new Promise<void>((release) => {
              if (cancelled) return release()
              inner = work().pipe(finalize(release)).subscribe(subscriber)
            })
        )
        .catch((error: unknown) => subscriber.error(error))
      return () => {
        cancelled = true
        inner?.unsubscribe()
      }
    })
}

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private http = inject(HttpClient)
  private router = inject(Router)
  private toasts = inject(ToastService)
  private refreshLock = inject(REFRESH_LOCK)

  private isAuthenticated = new BehaviorSubject<boolean>(false)
  /** The access token lives only in memory; the refresh token is an HttpOnly cookie. */
  private authToken = new BehaviorSubject<string>('')
  private apiURL: string = environment.apiBaseUrl + '/auth'
  /** One refresh at a time: parallel 401s all wait on the same request. */
  private refreshing: Observable<string> | null = null
  /** Changes whenever a session starts or ends, so a late answer about the last one is spotted. */
  private sessionId = 0
  /** The sign-out still on its way to the server, if any. */
  private signingOut: Observable<unknown> | null = null
  /** The signed-in user's role, from the current access token. */
  readonly role = signal<string | null>(null)

  constructor() {
    this.checkInitialAuth()
  }

  // Prerendering always renders signed out. In the browser, a page load has
  // no access token yet; if this browser was signed in, the refresh cookie
  // (which scripts cannot read) gets a new one, and if that fails the
  // session is over.
  private checkInitialAuth() {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return
    // Tokens were kept in localStorage before they moved to a cookie.
    storage((s) => s.removeItem('access_token'))
    storage((s) => s.removeItem('refresh_token'))
    this.followSignOutInOtherTabs()
    if (!storage((s) => s.getItem(SESSION_HINT))) return
    this.isAuthenticated.next(true)
    // Started once this constructor returns: the request goes through the
    // auth interceptor, which injects this service.
    queueMicrotask(() =>
      this.refresh().subscribe({
        error: (error: unknown) => {
          if (sessionRejected(error)) this.clearSession()
        },
      })
    )
  }

  // Signing out in one tab removes the session flag; the storage event tells
  // every other open tab, which then drops its in-memory token and leaves the
  // page it was showing.
  private followSignOutInOtherTabs() {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== SESSION_HINT && event.key !== null) return
      if (storage((s) => s.getItem(SESSION_HINT)) || !this.hasSession()) return
      this.clearSession()
      this.router.navigateByUrl('/')
    }
    window.addEventListener('storage', onStorage)
    inject(DestroyRef).onDestroy(() => window.removeEventListener('storage', onStorage))
  }

  getAuthStatus(): Observable<boolean> {
    return this.isAuthenticated.asObservable()
  }

  getAuthToken(): Observable<string> {
    return this.authToken.asObservable()
  }

  getAuthTokenValue(): string {
    return this.authToken.value
  }

  /** True while this browser has a session the refresh cookie may renew. */
  hasSession(): boolean {
    return this.isAuthenticated.value
  }

  setSession(response: AuthResponse) {
    // Only a flag, never a token: it tells the next page load to try the cookie.
    storage((s) => s.setItem(SESSION_HINT, '1'))
    this.sessionId++
    this.refreshing = null
    this.authToken.next(response.access_token)
    this.role.set(tokenRole(response.access_token))
    this.isAuthenticated.next(true)
  }

  private clearSession() {
    storage((s) => s.removeItem(SESSION_HINT))
    this.sessionId++
    this.refreshing = null
    this.authToken.next('')
    this.role.set(null)
    this.isAuthenticated.next(false)
  }

  register(data: RegisterModel) {
    return this.afterSignOut(() =>
      this.http.post<AuthResponse>(`${this.apiURL}/register`, data)
    ).pipe(
      tap((response: AuthResponse) => this.setSession(response)),
      catchError(this.handleError)
    )
  }

  login(data: LoginModel) {
    return this.afterSignOut(() =>
      this.http.post<AuthResponse>(`${this.apiURL}/authenticate`, data)
    ).pipe(
      tap((response: AuthResponse) => this.setSession(response)),
      catchError(this.handleError)
    )
  }

  // The server signs out whichever session the cookie belongs to when the
  // request arrives, so a sign-in waits for a sign-out that is still going.
  private afterSignOut<T>(work: () => Observable<T>): Observable<T> {
    return defer(() => this.signingOut ?? of(null)).pipe(
      timeout({ each: ANSWER_TIMEOUT_MS, with: () => of(null) }),
      switchMap(work)
    )
  }

  /**
   * Swaps the refresh cookie for a new access token (and a new cookie). The
   * server retires the old refresh token, so concurrent callers share one
   * request instead of each spending it, and other tabs wait their turn.
   *
   * A caller stops waiting after a while, but the request goes on: cancelling
   * it would throw away the new cookie after the server retired the old one,
   * and the next refresh would end the session in every tab.
   */
  refresh(): Observable<string> {
    this.refreshing ??= this.startRefresh()
    return this.refreshing.pipe(
      timeout(ANSWER_TIMEOUT_MS),
      tap({
        error: (error: unknown) => {
          if (!sessionRejected(error) && !(error instanceof SignedOutError)) {
            this.toasts.show('Could not reach the sign-in service. Try again in a moment.', 6000)
          }
        },
      })
    )
  }

  private startRefresh(): Observable<string> {
    const session = this.sessionId
    // Signed out, or signed in anew, while this was on its way: its answer is
    // about a session that is over.
    const current = () => {
      const token = this.authToken.value
      if (!token) throw new SignedOutError()
      return token
    }
    const request: Observable<string> = this.refreshLock(() =>
      this.http
        .post<AuthResponse>(`${this.apiURL}/refresh-token`, null)
        .pipe(timeout(REFRESH_GIVE_UP_MS))
    ).pipe(
      map((response) => {
        if (session === this.sessionId) this.setSession(response)
        return current()
      }),
      catchError((error: unknown) =>
        session === this.sessionId || error instanceof SignedOutError
          ? throwError(() => error)
          : defer(() => of(current()))
      ),
      finalize(() => {
        if (this.refreshing === request) this.refreshing = null
      }),
      shareReplay(1)
    )
    return request
  }

  /**
   * The session could not be renewed: forget it locally, say so, and send
   * the visitor to sign in, coming back here afterwards.
   */
  endSession(returnTo: string) {
    this.clearSession()
    this.toasts.show('Your session ended. Sign in again.', 6000)
    this.router.navigate(['/login'], { queryParams: { next: safeNext(returnTo) } })
  }

  /**
   * Ends the session here at once, then tells the server in the background
   * and says so if that fails. The request waits for a refresh already on its
   * way, in any tab, so that it carries the newest cookie.
   */
  logout(): void {
    // Without a cookie the server goes by the access token.
    const token = this.authToken.value
    const headers: Record<string, string> = token ? { Authorization: 'Bearer ' + token } : {}
    this.clearSession()
    const session = this.sessionId
    const request = this.refreshLock(() =>
      // After a long wait the cookie may already belong to a new sign-in.
      session === this.sessionId
        ? this.http.post(`${this.apiURL}/logout`, {}, { headers }).pipe(timeout(ANSWER_TIMEOUT_MS))
        : of(null)
    ).pipe(
      catchError(() => {
        this.toasts.show(
          'Signed out on this device, but the sign-in service could not be reached.',
          8000
        )
        return of(null)
      }),
      finalize(() => {
        if (this.signingOut === request) this.signingOut = null
      }),
      shareReplay(1)
    )
    this.signingOut = request
    request.subscribe()
  }

  /** Asks for a reset link by email; the answer is the same whether or not the address has an account. */
  forgotPassword(email: string, turnstileToken?: string) {
    return this.http
      .post<void>(
        `${this.apiURL}/forgot-password`,
        turnstileToken ? { email, turnstileToken } : { email }
      )
      .pipe(catchError(this.handleError))
  }

  resetPassword(token: string, newPassword: string) {
    return this.http.post<void>(`${this.apiURL}/reset-password`, { token, newPassword }).pipe(
      tap(() => this.clearSession()),
      catchError(this.handleError)
    )
  }

  // Turns an HTTP failure into one plain sentence for the form. The server's
  // own message is clearer than a generic one when it sends one.
  private handleError(error: HttpErrorResponse) {
    const serverMessage = typeof error.error?.message === 'string' ? error.error.message : ''
    let errorMessage: string
    if (error.status === 0 || error.error instanceof ErrorEvent) {
      errorMessage = 'Could not reach the sign-in service. Check your connection and try again.'
    } else if (error.status === 401) {
      errorMessage = 'That username and password do not match.'
    } else if ([400, 403, 429].includes(error.status) && serverMessage) {
      errorMessage = serverMessage
    } else {
      errorMessage = 'Something went wrong. Try again in a moment.'
    }
    console.warn(`Auth request failed with status ${error.status}`)
    return throwError(() => new Error(errorMessage))
  }
}

/** The refresh token is not in the body; it arrives as an HttpOnly cookie. */
export class AuthResponse {
  access_token: string

  constructor() {
    this.access_token = ''
  }
}

export class RegisterModel {
  firstname: string
  lastname: string
  email: string
  username: string
  password: string

  constructor() {
    this.firstname = ''
    this.lastname = ''
    this.email = ''
    this.username = ''
    this.password = ''
  }
}

export class LoginModel {
  username: string
  password: string
  /** Cloudflare Turnstile token, when the check is on. */
  turnstileToken?: string

  constructor() {
    this.username = ''
    this.password = ''
  }
}
