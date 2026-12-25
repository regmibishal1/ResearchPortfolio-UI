import { ChangeDetectorRef } from '@angular/core'
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing'
import { provideHttpClientTesting } from '@angular/common/http/testing'
import { Title } from '@angular/platform-browser'
import { AuthComponent } from './auth.component'
import { AuthResponse, AuthService } from './auth.service'
import { ActivatedRoute, Router, provideRouter } from '@angular/router'
import { NgForm } from '@angular/forms'
import { BehaviorSubject, of } from 'rxjs'
import { provideHttpClient, withInterceptorsFromDi, withXhr } from '@angular/common/http'
import { captureResetToken, takeResetToken } from './reset-token'
import { environment as prodEnvironment } from '../../../environments/environment.prod'

describe('AuthComponent', () => {
  let component: AuthComponent
  let fixture: ComponentFixture<AuthComponent>
  let el: HTMLElement

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AuthComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(withXhr(), withInterceptorsFromDi()),
        provideHttpClientTesting(),
      ],
    }).compileComponents()

    fixture = TestBed.createComponent(AuthComponent)
    component = fixture.componentInstance
    el = fixture.nativeElement
    fixture.detectChanges()
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  it('titles the page and keeps it out of search', () => {
    expect(TestBed.inject(Title).getTitle()).toBe('Sign in | Bishal Regmi')
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe(
      'noindex'
    )
  })

  it('labels every field and offers autocomplete hints', () => {
    const username = el.querySelector<HTMLInputElement>('#login-username')!
    const password = el.querySelector<HTMLInputElement>('#login-password')!
    expect(el.querySelector('label[for="login-username"]')?.textContent?.trim()).toBe('Username')
    expect(el.querySelector('label[for="login-password"]')?.textContent?.trim()).toBe('Password')
    expect(username.getAttribute('autocomplete')).toBe('username')
    expect(password.getAttribute('autocomplete')).toBe('current-password')
  })

  it('has no Turnstile check unless a site key is configured', () => {
    expect(component.turnstileSiteKey).toBe('')
    expect(el.querySelector('app-turnstile')).toBeNull()
  })

  it('waits for the Turnstile check, then sends its token with the sign-in', () => {
    const login = spyOn(TestBed.inject(AuthService), 'login').and.returnValue(
      of({ access_token: 'a' } as AuthResponse)
    )
    const form = { invalid: false } as NgForm
    ;(component as unknown as { turnstileSiteKey: string }).turnstileSiteKey = 'site-key'
    component.loginObj = { username: 'me', password: 'pw' }

    component.onLogin(form)
    expect(login).not.toHaveBeenCalled()
    expect(component.formError).toBe('Complete the security check first.')

    component.onTurnstile('cf-token')
    component.onLogin(form)
    expect(login).toHaveBeenCalledWith({
      username: 'me',
      password: 'pw',
      turnstileToken: 'cf-token',
    })
  })

  it('does not offer sign-up while accounts are invitation only', () => {
    expect(component.registrationOpen).toBeFalse()
    expect(el.querySelector('.link-button')).toBeNull()
  })

  it('explains missing fields on submit instead of sending the request', fakeAsync(() => {
    const login = spyOn(TestBed.inject(AuthService), 'login')
    el.querySelector<HTMLButtonElement>('.auth-submit')!.click()
    fixture.detectChanges()
    tick()

    expect(login).not.toHaveBeenCalled()
    expect(el.querySelector('.error-summary')?.getAttribute('role')).toBe('alert')
    expect(el.querySelector('#login-username-error')?.textContent?.trim()).toBe(
      'Enter your username.'
    )
    expect(el.querySelector('#login-username')?.getAttribute('aria-describedby')).toBe(
      'login-username-error'
    )
  }))

  it('goes back to the page that asked for sign-in, but never off the site', fakeAsync(() => {
    const router = TestBed.inject(Router)
    const go = spyOn(router, 'navigateByUrl').and.resolveTo(true)
    spyOn(TestBed.inject(AuthService), 'login').and.returnValue(of(new AuthResponse()))
    const route = (component as unknown as { route: ActivatedRoute }).route
    spyOn(route.snapshot.queryParamMap, 'get').and.returnValue('//evil.example')

    component.loginObj = { username: 'me', password: 'pw' }
    fixture.detectChanges()
    tick()
    el.querySelector<HTMLButtonElement>('.auth-submit')!.click()
    tick()
    expect(go).toHaveBeenCalledWith('/')
  }))
})

describe('AuthComponent forgot password', () => {
  let fixture: ComponentFixture<AuthComponent>
  let component: AuthComponent
  let el: HTMLElement

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AuthComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(withXhr(), withInterceptorsFromDi()),
        provideHttpClientTesting(),
      ],
    }).compileComponents()
    fixture = TestBed.createComponent(AuthComponent)
    component = fixture.componentInstance
    el = fixture.nativeElement
    fixture.detectChanges()
  })

  it('stays hidden until mail is set up', () => {
    expect(component.resetByEmail).toBeFalse()
    expect(el.textContent).not.toContain('Forgot your password?')
  })

  it('is on in the production build', () => {
    expect(prodEnvironment.features.passwordResetEmail).toBeTrue()
  })

  it('sends the address and answers the same way for any address', fakeAsync(() => {
    component.resetByEmail = true
    fixture.componentRef.injector.get(ChangeDetectorRef).markForCheck()
    fixture.detectChanges()
    const link = [...el.querySelectorAll<HTMLButtonElement>('.link-button')].find((b) =>
      b.textContent!.includes('Forgot your password?')
    )!
    // Nothing takes focus until the visitor asks for another panel.
    expect(document.activeElement).not.toBe(el.querySelector('.auth-title'))
    link.click()
    fixture.detectChanges()
    tick()
    expect(component.mode).toBe('forgot')
    expect(el.querySelector('#forgot-email')?.getAttribute('autocomplete')).toBe('email')
    expect(document.activeElement).toBe(el.querySelector('.auth-title'))

    const forgot = spyOn(TestBed.inject(AuthService), 'forgotPassword').and.returnValue(
      of(undefined)
    )
    component.forgotEmail = 'me@example.test'
    fixture.componentRef.injector.get(ChangeDetectorRef).markForCheck()
    fixture.detectChanges()
    tick()
    el.querySelector<HTMLButtonElement>('.auth-submit')!.click()
    fixture.detectChanges()
    tick()
    expect(forgot).toHaveBeenCalledWith('me@example.test', undefined)
    expect(el.querySelector('[role="status"]')?.textContent).toContain(
      'If that address has an account'
    )
    // The form went away, so focus is on the outcome that replaced it.
    expect(document.activeElement).toBe(el.querySelector('[role="status"]'))

    const back = [...el.querySelectorAll<HTMLButtonElement>('button')].find(
      (b) => b.textContent!.trim() === 'Back to sign in'
    )!
    back.click()
    fixture.detectChanges()
    tick()
    expect(component.mode).toBe('login')
    expect(document.activeElement).toBe(el.querySelector('.auth-title'))
    expect(document.activeElement!.textContent).toContain('Sign in')
  }))
})

describe('AuthComponent on a reset link', () => {
  let fixture: ComponentFixture<AuthComponent>
  let component: AuthComponent
  let el: HTMLElement
  let fragment: BehaviorSubject<string | null>

  async function open(hash: string, beforeBoot = true) {
    fragment = new BehaviorSubject<string | null>(hash.slice(1) || null)
    await TestBed.configureTestingModule({
      imports: [AuthComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(withXhr(), withInterceptorsFromDi()),
        provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { fragment } },
      ],
    }).compileComponents()
    spyOnProperty(TestBed.inject(Router), 'url').and.returnValue('/reset')
    history.replaceState(history.state, '', '/reset' + hash)
    if (beforeBoot) captureResetToken()
    fixture = TestBed.createComponent(AuthComponent)
    component = fixture.componentInstance
    el = fixture.nativeElement
    fixture.detectChanges()
  }

  const testPage = location.pathname + location.search

  afterEach(() => {
    takeResetToken()
    history.replaceState(history.state, '', testPage)
  })

  it('gets the token that was taken from the link before the app started', async () => {
    await open('#token=abc123')
    expect(component.mode).toBe('reset')
    expect(component.resetToken).toBe('abc123')
    expect(location.pathname).toBe('/reset')
    expect(location.hash).toBe('')
    expect(TestBed.inject(Title).getTitle()).toBe('Choose a new password | Bishal Regmi')
    expect(el.querySelector('#reset-password')?.getAttribute('autocomplete')).toBe('new-password')
  })

  it('takes the token itself when the link is opened inside the running app', async () => {
    await open('#token=abc123', false)
    expect(component.resetToken).toBe('abc123')
    expect(location.hash).toBe('')
  })

  it('takes a link pasted into the address bar while the page is open', async () => {
    await open('')
    expect(el.textContent).toContain('This reset link is incomplete')
    component.setMode('forgot')

    // What the browser does: the address changes and the router is told.
    const paste = (hash: string) => {
      history.replaceState(history.state, '', '/reset' + hash)
      fragment.next(hash.slice(1))
      fixture.detectChanges()
    }
    paste('#token=abc123')
    await fixture.whenStable()
    expect(component.mode).toBe('reset')
    expect(component.resetToken).toBe('abc123')
    expect(location.hash).toBe('')
    expect(el.querySelector('#reset-password')).not.toBeNull()
    expect(document.activeElement).toBe(el.querySelector('.auth-title'))

    // A second link replaces the first, also after a finished reset.
    component.resetDone = true
    paste('#token=def456')
    expect(component.resetToken).toBe('def456')
    expect(component.resetDone).toBeFalse()
  })

  it('says the link is incomplete after a reload, when the token is gone', async () => {
    await open('#token=abc123')
    fixture.destroy()
    TestBed.resetTestingModule()
    await open('')
    expect(component.resetToken).toBe('')
    expect(el.querySelector('form')).toBeNull()
    expect(el.textContent).toContain('This reset link is incomplete')
  })

  it('says the link is incomplete when it has no token', async () => {
    await open('')
    expect(el.querySelector('form')).toBeNull()
    expect(el.textContent).toContain('This reset link is incomplete')
  })

  it('offers a new link and the way back to sign-in when the link is incomplete', async () => {
    await open('')
    const button = (label: string) =>
      [...el.querySelectorAll<HTMLButtonElement>('button')].find(
        (b) => b.textContent!.trim() === label
      )
    // Links are only sent where mail is set up, so nothing is offered elsewhere.
    expect(button('Ask for a new link')).toBeUndefined()

    component.resetByEmail = true
    fixture.componentRef.injector.get(ChangeDetectorRef).markForCheck()
    fixture.detectChanges()
    button('Ask for a new link')!.click()
    fixture.detectChanges()
    expect(component.mode).toBe('forgot')
    expect(el.querySelector('#forgot-email')).not.toBeNull()
    // The button went away with its panel, so focus is on the new heading.
    await fixture.whenStable()
    expect(document.activeElement).toBe(el.querySelector('.auth-title'))
    expect(document.activeElement!.textContent).toContain('Reset your password')

    component.setMode('reset')
    fixture.componentRef.injector.get(ChangeDetectorRef).markForCheck()
    fixture.detectChanges()
    button('Back to sign in')!.click()
    expect(component.mode).toBe('login')
    fixture.detectChanges()
    await fixture.whenStable()
    expect(document.activeElement).toBe(el.querySelector('.auth-title'))
  })

  it('says the link is incomplete when its token is mangled', async () => {
    await open('#token=abc%zz')
    expect(component.resetToken).toBe('')
    expect(location.hash).toBe('')
    expect(el.textContent).toContain('This reset link is incomplete')
  })

  it('checks the two passwords match before sending anything', fakeAsync(async () => {
    await open('#token=abc123')
    const reset = spyOn(TestBed.inject(AuthService), 'resetPassword')
    component.newPassword = 'first-password'
    component.confirmPassword = 'second-password'
    fixture.detectChanges()
    tick()
    el.querySelector<HTMLButtonElement>('.auth-submit')!.click()
    fixture.detectChanges()
    tick()
    expect(reset).not.toHaveBeenCalled()
    expect(el.querySelector('.error-summary')?.textContent).toContain('do not match')
  }))

  it('sets the new password with the token and confirms', fakeAsync(async () => {
    await open('#token=abc123')
    const reset = spyOn(TestBed.inject(AuthService), 'resetPassword').and.returnValue(of(undefined))
    component.newPassword = 'a-new-password'
    component.confirmPassword = 'a-new-password'
    fixture.detectChanges()
    tick()
    el.querySelector<HTMLButtonElement>('.auth-submit')!.click()
    fixture.detectChanges()
    tick()
    expect(reset).toHaveBeenCalledWith('abc123', 'a-new-password')
    expect(el.querySelector('[role="status"]')?.textContent).toContain('Password changed')
    expect(document.activeElement).toBe(el.querySelector('[role="status"]'))
  }))
})
