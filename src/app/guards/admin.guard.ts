import { inject } from '@angular/core'
import { CanActivateFn, Router } from '@angular/router'
import { catchError, map, of } from 'rxjs'
import { AuthService, sessionRejected } from '../pages/auth/auth.service'

/**
 * Lets only signed-in admins open the dashboard. Just after a page load the
 * access token (and with it the role) is still being renewed from the
 * cookie, so the guard waits for that first.
 *
 * When the sign-in service cannot be reached the visitor is still signed in,
 * so the guard keeps them where they were (or sends a fresh page load home)
 * next to the toast the refresh already showed, instead of to the sign-in form.
 *
 * Like authGuard this is a convenience: the AuthAPI and the FastAPI check
 * the role on every admin request.
 */
export const adminGuard: CanActivateFn = (_route, state) => {
  const authService = inject(AuthService)
  const router = inject(Router)
  const signIn = router.createUrlTree(['/login'], { queryParams: { next: state.url } })

  if (!authService.hasSession()) return signIn

  const unreachable = router.navigated ? false : router.createUrlTree(['/'])
  const role$ = authService.getAuthTokenValue()
    ? of(authService.role())
    : authService.refresh().pipe(
        map(() => authService.role()),
        catchError((error: unknown) => of(sessionRejected(error) ? null : undefined))
      )

  return role$.pipe(
    map((role) => {
      if (role === 'ADMIN') return true
      if (role === undefined) return unreachable
      return role === null ? signIn : router.createUrlTree(['/profile'])
    })
  )
}
