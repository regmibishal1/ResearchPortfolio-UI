import {
  ChangeDetectorRef,
  Component,
  ElementRef,
  Injector,
  ChangeDetectionStrategy,
  afterNextRender,
  inject,
  viewChild,
} from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { ActivatedRoute, NavigationEnd, NavigationSkipped, Router } from '@angular/router'
import { AuthService, RegisterModel, LoginModel, safeNext } from './auth.service'
import { FormsModule, NgForm } from '@angular/forms'
import { ToastService } from '../../shared/toast/toast.service'
import { MatProgressBarModule } from '@angular/material/progress-bar'
import { finalize } from 'rxjs/operators'
import { SeoService } from '../../services/seo.service'
import { environment } from '../../../environments/environment'
import { TurnstileComponent } from '../../shared/turnstile/turnstile.component'
import { IconComponent } from '../../shared/icon/icon.component'
import { captureResetToken, takeResetToken } from './reset-token'

type Mode = 'login' | 'register' | 'reset' | 'forgot'

const MIN_PASSWORD_LENGTH = 8

@Component({
  selector: 'app-auth',
  imports: [IconComponent, FormsModule, MatProgressBarModule, TurnstileComponent],
  templateUrl: './auth.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './auth.component.scss',
})
export class AuthComponent {
  private router = inject(Router)
  private route = inject(ActivatedRoute)
  private authService = inject(AuthService)
  private toasts = inject(ToastService)
  private seo = inject(SeoService)

  /** Accounts are by invitation; sign-up only appears when this is switched on. */
  readonly registrationOpen = environment.features.registration
  /** Reset links by email; off until the AuthAPI can send mail. */
  resetByEmail = environment.features.passwordResetEmail

  mode: Mode = 'login'
  registerObj: RegisterModel = new RegisterModel()
  loginObj: LoginModel = new LoginModel()
  isLoading = false
  showPassword = false
  submitted = false
  formError = ''

  /** From a reset link's fragment; empty when the link was cut short. */
  resetToken = ''
  newPassword = ''
  confirmPassword = ''
  resetDone = false
  forgotEmail = ''
  forgotSent = false
  readonly minPasswordLength = MIN_PASSWORD_LENGTH

  readonly errorSummary = viewChild<ElementRef<HTMLElement>>('errorSummary')

  private cdr = inject(ChangeDetectorRef)
  private injector = inject(Injector)
  private host = inject<ElementRef<HTMLElement>>(ElementRef)
  // Runs after each request's next/error handler, so one call re-renders
  // whatever they changed.
  private settle = () => {
    this.isLoading = false
    // A Turnstile token works once, so each attempt gets a fresh check.
    this.turnstile()?.reset()
    this.cdr.markForCheck()
  }

  /** Cloudflare Turnstile; off when no site key is configured. */
  readonly turnstileSiteKey = environment.turnstileSiteKey.startsWith('%%')
    ? ''
    : environment.turnstileSiteKey
  private turnstileToken = ''
  private readonly turnstile = viewChild(TurnstileComponent)

  onTurnstile(token: string) {
    this.turnstileToken = token
  }

  /** False, with the reason shown, while the Turnstile check is still unanswered. */
  private passedCheck(): boolean {
    if (!this.turnstileSiteKey || this.turnstileToken) return true
    this.showError(
      this.turnstile()?.failed()
        ? 'The security check could not load. Use its "Try again" button first.'
        : 'Complete the security check first.'
    )
    return false
  }

  constructor() {
    // /login, /register and /reset share this component; pick the initial
    // form from the route so deep links land on the right view.
    const url = this.router.url
    if (url.startsWith('/reset')) {
      this.readResetToken()
      this.setMode('reset')
      this.followPastedLinks()
    } else {
      const wantsRegister = url.startsWith('/register')
      this.setMode(this.registrationOpen && wantsRegister ? 'register' : 'login')
    }
  }

  // main.ts took the token out of the address before the app started. The
  // capture runs again here for a reset link opened from inside the app.
  private readResetToken() {
    captureResetToken()
    this.resetToken = takeResetToken()
  }

  // A reset link pasted into the address bar while this page is open changes
  // only the fragment, so nothing loads and this component stays. The router
  // rewrites the address while it follows the link, so the token is taken out
  // once it is done, or has skipped a link it already followed.
  private followPastedLinks() {
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      const done = event instanceof NavigationEnd || event instanceof NavigationSkipped
      if (!done || !this.router.url.startsWith('/reset') || !location.hash) return
      this.readResetToken()
      this.resetDone = false
      this.newPassword = ''
      this.confirmPassword = ''
      this.openPanel('reset')
      this.cdr.markForCheck()
    })
  }

  /**
   * Shows another panel at the visitor's request. The control they pressed
   * goes away with the old panel, so focus moves to the new panel's heading.
   */
  openPanel(mode: Mode) {
    this.setMode(mode)
    this.focusAfterRender('.auth-title')
  }

  /**
   * Moves focus to what replaced the control that had it. Without this the
   * focus falls back to the page body, and a screen reader says nothing.
   */
  private focusAfterRender(selector: string) {
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(selector)?.focus(), {
      injector: this.injector,
    })
  }

  setMode(mode: Mode) {
    this.mode = mode
    this.submitted = false
    this.formError = ''
    this.forgotSent = false
    this.showPassword = false
    const titles: Record<Mode, string> = {
      login: 'Sign in | Bishal Regmi',
      register: 'Create your account | Bishal Regmi',
      reset: 'Choose a new password | Bishal Regmi',
      forgot: 'Reset your password | Bishal Regmi',
    }
    this.seo.setNoIndex(titles[mode])
  }

  onLogin(form: NgForm) {
    if (!this.validate(form) || !this.passedCheck()) return
    this.isLoading = true
    this.authService
      .login({ ...this.loginObj, turnstileToken: this.turnstileToken || undefined })
      .pipe(finalize(this.settle))
      .subscribe({
        next: () => {
          this.toasts.show('Signed in.')
          this.router.navigateByUrl(safeNext(this.route.snapshot.queryParamMap.get('next')))
        },
        error: (error: Error) => this.showError(error.message),
      })
  }

  onRegister(form: NgForm) {
    if (!this.validate(form)) return
    this.isLoading = true
    this.authService
      .register(this.registerObj)
      .pipe(finalize(this.settle))
      .subscribe({
        next: () => {
          this.toasts.show('Account created. You are signed in.')
          this.router.navigate(['/'])
        },
        error: (error: Error) => this.showError(error.message),
      })
  }

  onForgot(form: NgForm) {
    if (!this.validate(form) || !this.passedCheck()) return
    this.isLoading = true
    this.authService
      .forgotPassword(this.forgotEmail.trim(), this.turnstileToken || undefined)
      .pipe(finalize(this.settle))
      .subscribe({
        next: () => {
          this.forgotSent = true
          // The form is replaced by the outcome, which is what should be read out.
          this.focusAfterRender('[role="status"]')
        },
        error: (error: Error) => this.showError(error.message),
      })
  }

  onReset(form: NgForm) {
    if (!this.validate(form)) return
    if (this.newPassword !== this.confirmPassword) {
      this.showError('The two passwords do not match.')
      return
    }
    this.isLoading = true
    this.authService
      .resetPassword(this.resetToken, this.newPassword)
      .pipe(finalize(this.settle))
      .subscribe({
        next: () => {
          this.resetDone = true
          this.newPassword = ''
          this.confirmPassword = ''
          this.focusAfterRender('[role="status"]')
        },
        error: (error: Error) => this.showError(error.message),
      })
  }

  // Fields are checked on submit rather than by disabling the button, so the
  // form always explains what is missing.
  private validate(form: NgForm): boolean {
    this.submitted = true
    this.formError = ''
    if (this.isLoading) return false
    if (form.invalid) {
      this.focusSummary()
      return false
    }
    return true
  }

  private showError(message: string) {
    this.formError = message
    this.focusSummary()
  }

  private focusSummary() {
    afterNextRender(() => this.errorSummary()?.nativeElement.focus(), { injector: this.injector })
  }
}
