import { ComponentFixture, TestBed } from '@angular/core/testing'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { Router, RouterModule } from '@angular/router'

import { NavbarComponent } from './navbar.component'
import { AuthService } from '../../pages/auth/auth.service'
import { ToastService } from '../toast/toast.service'
import { unlockedRefresh } from '../../testing/refresh-lock'
import { provideHttpClient, withInterceptorsFromDi, withXhr } from '@angular/common/http'

describe('NavbarComponent', () => {
  let component: NavbarComponent
  let fixture: ComponentFixture<NavbarComponent>

  afterEach(() => localStorage.clear())

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NavbarComponent, RouterModule.forRoot([])],
      providers: [
        provideHttpClient(withXhr(), withInterceptorsFromDi()),
        provideHttpClientTesting(),
        unlockedRefresh,
      ],
    }).compileComponents()

    fixture = TestBed.createComponent(NavbarComponent)
    component = fixture.componentInstance
    fixture.detectChanges()
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  it('opens and closes the mobile menu, keeping aria-expanded in step', () => {
    const el: HTMLElement = fixture.nativeElement
    const button = el.querySelector<HTMLButtonElement>('.nav-menu-btn')!
    const panel = el.querySelector<HTMLElement>('#mobile-nav')!

    expect(button.getAttribute('aria-expanded')).toBe('false')
    expect(panel.hidden).toBeTrue()

    button.click()
    fixture.detectChanges()
    expect(button.getAttribute('aria-expanded')).toBe('true')
    expect(panel.hidden).toBeFalse()
  })

  it('closes the menu on Escape and returns focus to the menu button', () => {
    const el: HTMLElement = fixture.nativeElement
    const button = el.querySelector<HTMLButtonElement>('.nav-menu-btn')!
    button.click()
    fixture.detectChanges()

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    fixture.detectChanges()

    expect(component.menuOpen()).toBeFalse()
    expect(document.activeElement).toBe(button)
  })

  it('closes the menu when a link is tapped, even one that leads nowhere new', () => {
    TestBed.inject(AuthService).setSession({ access_token: 'a' })
    // No navigation happens, as when the link is for the page already open.
    spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true)
    fixture.detectChanges()
    const el: HTMLElement = fixture.nativeElement
    const button = el.querySelector<HTMLButtonElement>('.nav-menu-btn')!
    const links = [...el.querySelectorAll<HTMLAnchorElement>('#mobile-nav a')]
    expect(links.length).toBe(6)

    for (const link of links) {
      button.click()
      expect(component.menuOpen()).toBeTrue()
      link.click()
      expect(component.menuOpen()).withContext(link.textContent!.trim()).toBeFalse()
      // The tapped link is hidden now, so focus goes back to the button.
      expect(document.activeElement).toBe(button)
    }
  })

  it('lists the work first and ends with a contact link to the About page', () => {
    const el: HTMLElement = fixture.nativeElement
    const desktop = [...el.querySelectorAll<HTMLAnchorElement>('.desktop-nav a')]
    expect(desktop.map((a) => a.textContent!.trim())).toEqual([
      'Projects',
      'Blog',
      'About',
      'R\u00e9sum\u00e9',
      'Contact',
    ])
    expect(desktop[4].getAttribute('href')).toBe('/about#contact')

    const mobile = [...el.querySelectorAll<HTMLAnchorElement>('#mobile-nav a')]
    expect(mobile.map((a) => a.textContent!.trim())).toEqual([
      'Projects',
      'Blog',
      'About',
      'R\u00e9sum\u00e9',
      'Contact',
    ])
  })

  it('offers sign out in the mobile menu when signed in', () => {
    TestBed.inject(AuthService).setSession({ access_token: 'a' })
    fixture.detectChanges()
    const el: HTMLElement = fixture.nativeElement
    const signOut = [...el.querySelectorAll<HTMLButtonElement>('#mobile-nav button')].find(
      (b) => b.textContent!.trim() === 'Sign out'
    )
    expect(signOut).toBeDefined()
  })

  it('keeps the brand link inside the banner landmark', () => {
    const el: HTMLElement = fixture.nativeElement
    expect(el.querySelector('[role="banner"] .brand-link')).not.toBeNull()
  })

  it('moves focus to the main region from the skip link', () => {
    const el: HTMLElement = fixture.nativeElement
    el.querySelector<HTMLAnchorElement>('.skip-link')!.click()

    expect(document.activeElement).toBe(el.querySelector('main'))
  })

  it('leaves the page on sign-out without waiting for the server', () => {
    const auth = TestBed.inject(AuthService)
    const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true)
    const httpMock = TestBed.inject(HttpTestingController)

    auth.setSession({ access_token: 'access' })
    component.onLogout()
    expect(navigate).toHaveBeenCalledWith(['/'])
    expect(auth.hasSession()).toBeFalse()
    const toasts = TestBed.inject(ToastService).toasts
    expect(toasts()[0].message).toBe('Signed out.')

    httpMock
      .expectOne((r) => r.url.endsWith('/auth/logout'))
      .flush(null, { status: 0, statusText: 'Network error' })
    expect(toasts()[0].message).toContain('could not be reached')
  })
})
