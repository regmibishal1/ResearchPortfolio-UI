import { TestBed } from '@angular/core/testing'
import {
  ActivatedRouteSnapshot,
  Router,
  RouterStateSnapshot,
  UrlTree,
  provideRouter,
} from '@angular/router'
import { BehaviorSubject, Observable, firstValueFrom } from 'rxjs'
import { authGuard } from './auth.guard'
import { AuthService } from '../pages/auth/auth.service'

describe('authGuard', () => {
  function run(signedIn: boolean, url: string) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: { getAuthStatus: () => new BehaviorSubject(signedIn).asObservable() },
        },
      ],
    })
    const result = TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot)
    )
    return firstValueFrom(result as Observable<boolean | UrlTree>)
  }

  it('lets a signed-in visitor through', async () => {
    expect(await run(true, '/profile')).toBeTrue()
  })

  it('sends a signed-out visitor to sign in, coming back to the same page', async () => {
    const result = await run(false, '/profile?tab=password')
    const router = TestBed.inject(Router)
    expect(router.serializeUrl(result as UrlTree)).toBe(
      router.serializeUrl(
        router.createUrlTree(['/login'], { queryParams: { next: '/profile?tab=password' } })
      )
    )
    expect((result as UrlTree).queryParams['next']).toBe('/profile?tab=password')
  })
})
