import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  inject,
  signal,
} from '@angular/core'
import { DatePipe } from '@angular/common'
import { FormsModule } from '@angular/forms'
import { finalize } from 'rxjs'
import {
  AllowedEmail,
  ManageService,
  RegistrationAttempt,
  ResetLink,
  UserSummary,
} from '../../../services/manage.service'
import { ToastService } from '../../../shared/toast/toast.service'
import { focusAfterRender } from '../focus'
import { Section, describeError } from '../section'
import { SectionStatusComponent } from '../section-status/section-status.component'

/** Users, the addresses allowed to register, and recent registration attempts. */
@Component({
  selector: 'app-admin-accounts',
  imports: [DatePipe, FormsModule, SectionStatusComponent],
  templateUrl: './admin-accounts.component.html',
  styleUrl: './admin-accounts.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminAccountsComponent {
  private manage = inject(ManageService)
  private toasts = inject(ToastService)
  private host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  private injector = inject(Injector)

  readonly users = new Section<UserSummary[]>()
  readonly allowed = new Section<AllowedEmail[]>()
  readonly attempts = new Section<RegistrationAttempt[]>()

  /** Links created here, by username, until they expire or the page is refreshed. */
  readonly resetLinks = signal<ReadonlyMap<string, ResetLink>>(new Map())
  /** Usernames whose link is being created. */
  readonly creatingLinks = signal<ReadonlySet<string>>(new Set())
  private readonly expiries = new Map<string, ReturnType<typeof setTimeout>>()
  readonly newEmail = signal('')

  constructor() {
    this.refresh()
    inject(DestroyRef).onDestroy(() => this.expiries.forEach((timer) => clearTimeout(timer)))
  }

  refresh(): void {
    // A link may have been used since; only the server knows.
    for (const username of this.resetLinks().keys()) this.dropLink(username)
    this.users.load(this.manage.users())
    this.allowed.load(this.manage.allowedEmails())
    this.attempts.load(this.manage.registrationAttempts())
  }

  // Admin accounts are refused here (403 with the reason); their links come
  // from the admin-token API only, so the table offers no button for them.
  createResetLink(username: string): void {
    // Each request makes another valid link, and another email.
    if (this.creatingLinks().has(username)) return
    this.creatingLinks.update((all) => new Set(all).add(username))
    this.manage
      .resetLink(username)
      .pipe(
        finalize(() =>
          this.creatingLinks.update((all) => new Set([...all].filter((name) => name !== username)))
        )
      )
      .subscribe({
        next: (link) => {
          this.dropLink(username)
          this.resetLinks.update((all) => new Map(all).set(username, link))
          const left = Date.parse(link.expiresAt) - Date.now()
          this.expiries.set(
            username,
            setTimeout(() => this.dropLink(username), left)
          )
        },
        error: (err: unknown) => this.toasts.show(describeError(err), 6000),
      })
  }

  private dropLink(username: string): void {
    clearTimeout(this.expiries.get(username))
    this.expiries.delete(username)
    this.resetLinks.update((all) => new Map([...all].filter(([name]) => name !== username)))
  }

  // Deleting a user asks first, in the row. The server refuses your own
  // account and the last admin (409 with the reason).
  readonly confirmingUser = signal<string | null>(null)
  readonly deletingUser = signal(false)

  // Focus follows the buttons: to Cancel when the question appears, back to
  // Delete when it is withdrawn, and to the table once the row is gone.
  askDeleteUser(username: string): void {
    this.confirmingUser.set(username)
    this.focus('.confirm .btn-secondary')
  }

  cancelDeleteUser(): void {
    const username = this.confirmingUser()
    this.confirmingUser.set(null)
    if (username) this.focus(`[data-delete="${CSS.escape(username)}"]`)
  }

  private focus(selector: string): void {
    focusAfterRender(this.host, selector, this.injector)
  }

  deleteUser(username: string): void {
    this.deletingUser.set(true)
    this.manage.deleteUser(username).subscribe({
      next: () => {
        this.deletingUser.set(false)
        this.confirmingUser.set(null)
        this.dropLink(username)
        this.toasts.show(`Deleted ${username}.`)
        this.focus('[data-users]')
        this.users.load(this.manage.users())
      },
      error: (err: unknown) => {
        this.deletingUser.set(false)
        this.toasts.show(describeError(err), 6000)
      },
    })
  }

  async copy(text: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text)
      this.toasts.show('Copied.')
    } catch {
      this.toasts.show('Copy failed; select the link instead.', 6000)
    }
  }

  addEmail(): void {
    const email = this.newEmail().trim()
    if (!email) return
    this.manage.allowEmail(email).subscribe({
      next: () => {
        this.newEmail.set('')
        this.toasts.show(`${email} can now register.`)
        this.allowed.load(this.manage.allowedEmails())
      },
      error: (err: unknown) => this.toasts.show(describeError(err), 6000),
    })
  }

  removeEmail(email: string): void {
    this.manage.removeAllowedEmail(email).subscribe({
      next: () => this.allowed.load(this.manage.allowedEmails()),
      error: (err: unknown) => this.toasts.show(describeError(err), 6000),
    })
  }

  unblock(ip: string): void {
    this.manage.unblock(ip).subscribe({
      next: () => this.attempts.load(this.manage.registrationAttempts()),
      error: (err: unknown) => this.toasts.show(describeError(err), 6000),
    })
  }
}
