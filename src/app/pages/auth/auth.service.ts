import { DestroyRef, Injectable, InjectionToken, PLATFORM_ID, inject, signal } from '@angular/core'
import { isPlatformBrowser } from '@angular/common'
import { BehaviorSubject, Observable, Subscription, throwError } from 'rxjs'
import { HttpClient, HttpErrorResponse } from '@angular/common/http'
import { Router } from '@angular/router'
import { ToastService } from '../../shared/toast/toast.service'
import { catchError, finalize, map, shareReplay, tap, timeout } from 'rxjs/operators'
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
 * True when the AuthAPI turned the session down (401 or 403). Anything else,
 * such as no connection, a timeout or a 5xx while the server restarts, says
 * nothing about the session, so the visitor stays signed in.
 */
export function sessionRejected(error: unknown): boolean {
  return error instanceof HttpErrorResponse && (error.status === 401 || error.status === 403)
}

/** A non-secret flag: this browser had a session, so try the refresh cookie on load. */
const SESSION_HINT = 'signed_in'

/** A refresh that has not answered by then has failed. */
const REFRESH_TIMEOUT_MS = 15000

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
    localStorage.removeItem('access_token')
    localStorage.removeItem('refresh_token')
    this.followSignOutInOtherTabs()
    if (!localStorage.getItem(SESSION_HINT)) return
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
      if (localStorage.getItem(SESSION_HINT) || !this.hasSession()) return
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
    localStorage.setItem(SESSION_HINT, '1')
    this.authToken.next(response.access_token)
    this.role.set(tokenRole(response.access_token))
    this.isAuthenticated.next(true)
  }

  private clearSession() {
    localStorage.removeItem(SESSION_HINT)
    this.authToken.next('')
    this.role.set(null)
    this.isAuthenticated.next(false)
  }

  register(data: RegisterModel) {
    return this.http.post<AuthResponse>(`${this.apiURL}/register`, data).pipe(
      tap((response: AuthResponse) => this.setSession(response)),
      catchError(this.handleError)
    )
  }

  login(data: LoginModel) {
    return this.http.post<AuthResponse>(`${this.apiURL}/authenticate`, data).pipe(
      tap((response: AuthResponse) => this.setSession(response)),
      catchError(this.handleError)
    )
  }

  /**
   * Swaps the refresh cookie for a new access token (and a new cookie). The
   * server retires the old refresh token, so concurrent callers share one
   * request instead of each spending it, and other tabs wait their turn.
   */
  refresh(): Observable<string> {
    if (!this.refreshing) {
      this.refreshing = this.refreshLock(() =>
        this.http
          .post<AuthResponse>(`${this.apiURL}/refresh-token`, null)
          .pipe(timeout(REFRESH_TIMEOUT_MS))
      ).pipe(
        tap({
          next: (response) => this.setSession(response),
          error: (error: unknown) => {
            if (!sessionRejected(error)) {
              this.toasts.show('Could not reach the sign-in service. Try again in a moment.', 6000)
            }
          },
        }),
        map((response) => response.access_token),
        finalize(() => (this.refreshing = null)),
        shareReplay(1)
      )
    }
    return this.refreshing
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

  // The local session ends whether or not the server call gets through, so
  // signing out always works.
  logout() {
    return this.http.post(`${this.apiURL}/logout`, {}).pipe(
      finalize(() => this.clearSession()),
      catchError(this.handleError)
    )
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
