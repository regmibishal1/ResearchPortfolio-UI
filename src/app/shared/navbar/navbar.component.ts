import {
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
  inject,
  signal,
  ChangeDetectionStrategy,
  viewChild,
} from '@angular/core'
import { toSignal } from '@angular/core/rxjs-interop'
import { isPlatformBrowser } from '@angular/common'
import { NavigationEnd, Router, RouterModule } from '@angular/router'
import { AuthService } from '../../pages/auth/auth.service'
import { FooterComponent } from '../footer/footer.component'
import { Subscription, filter } from 'rxjs'
import { IconComponent } from '../icon/icon.component'
import { SiteSearchComponent } from '../site-search/site-search.component'
import { ToastOutletComponent } from '../toast/toast-outlet.component'
import { ToastService } from '../toast/toast.service'

@Component({
  selector: 'app-navbar',
  imports: [
    IconComponent,
    RouterModule,
    FooterComponent,
    SiteSearchComponent,
    ToastOutletComponent,
  ],
  templateUrl: './navbar.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './navbar.component.scss',
})
export class NavbarComponent implements OnInit, OnDestroy {
  private authService = inject(AuthService)
  private toasts = inject(ToastService)

  // The logo links home, so the nav starts with the work.
  readonly navLinks = [
    { label: 'Projects', path: '/project' },
    { label: 'Blog', path: '/blog' },
    { label: 'About', path: '/about' },
    { label: 'R\u00e9sum\u00e9', path: '/resume' },
  ]

  readonly isAuthenticated = toSignal(this.authService.getAuthStatus(), { initialValue: false })
  readonly menuOpen = signal(false)

  readonly main = viewChild.required<ElementRef<HTMLElement>>('main')
  readonly menuButton = viewChild<unknown, ElementRef<HTMLElement>>('menuButton', {
    read: ElementRef,
  })

  private subscriptions = new Subscription()
  private isBrowser = isPlatformBrowser(inject(PLATFORM_ID))
  private router = inject(Router)
  private lastPath: string | null = null

  ngOnInit() {
    this.subscriptions.add(
      this.router.events
        .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
        .subscribe((e) => this.onNavigationEnd(e.urlAfterRedirects))
    )
  }

  toggleMenu() {
    this.menuOpen.update((open) => !open)
  }

  // The menu links close it themselves: a link to the page already open
  // starts no navigation.
  closeMenu(returnFocus = false) {
    if (!this.menuOpen()) return
    this.menuOpen.set(false)
    if (returnFocus) this.menuButton()?.nativeElement.focus()
  }

  @HostListener('document:keydown.escape')
  onEscape() {
    this.closeMenu(true)
  }

  // A plain href="#main" would resolve against <base href="/"> and navigate
  // home, so the skip link moves focus itself.
  skipToMain(event: Event) {
    event.preventDefault()
    this.main().nativeElement.focus()
  }

  // After moving to another page, put focus on its heading so keyboard and
  // screen reader users start from the new content instead of the old link.
  private onNavigationEnd(url: string) {
    this.closeMenu()
    const [path, fragment] = url.split('#')
    const cleanPath = path.split('?')[0]
    const isFirst = this.lastPath === null
    const changed = cleanPath !== this.lastPath
    this.lastPath = cleanPath
    if (!this.isBrowser || isFirst || !changed || fragment) return
    setTimeout(() => {
      const main = this.main().nativeElement
      const heading = main.querySelector<HTMLElement>('h1')
      const target = heading ?? main
      if (heading && !heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1')
      target.focus({ preventScroll: true })
    })
  }

  onLogout() {
    this.closeMenu()
    // The local session ends even if the server cannot be reached. Leave the
    // page too, so signed-in content (profile details, admin data, reset
    // links) does not stay on screen.
    this.authService.logout().subscribe({
      next: () => {
        this.toasts.show('Signed out.')
        this.router.navigate(['/'])
      },
      error: () => {
        this.toasts.show(
          'Signed out on this device, but the sign-in service could not be reached.',
          8000
        )
        this.router.navigate(['/'])
      },
    })
  }

  ngOnDestroy() {
    this.subscriptions.unsubscribe()
  }
}
